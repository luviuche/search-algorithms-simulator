const test = require('node:test');
const assert = require('node:assert/strict');
const CC2 = require('./apoyo.js');

// Búsqueda externa por transformación de claves (CLAUDE.md 5.23). N = 23:
// 5 bloques de 5, el último de 3. H(k) = k mod 5 + 1 da el bloque.
const { buscar, insertar, eliminar, DENTRO } = CC2.algoritmos.hashExterna;
const modulo = CC2.algoritmos.hash.modulo.direccionModulo;
const direccionDe = (clave, n) => modulo(clave, n);
const N = 23;

// Aplica los efectos de una traza sobre el arreglo, como la pantalla.
function aplicar(claves, pasos) {
  const uno = (e) => {
    if (e.tipo === 'lote') e.efectos.forEach(uno);
    else if (e.tipo === 'colocar') { assert.equal(claves[e.casilla - 1], undefined, `casilla ${e.casilla} libre`); claves[e.casilla - 1] = e.clave; }
    else if (e.tipo === 'retirar') { assert.notEqual(claves[e.casilla - 1], undefined); claves[e.casilla - 1] = undefined; }
  };
  pasos.filter((p) => p.efecto).forEach((p) => uno(p.efecto));
}
function archivo(dentro, lista) {
  const claves = new Array(N);
  const parametros = { funcion: 'modulo', dentro };
  for (const clave of lista) aplicar(claves, insertar({ claves, n: N, clave, direccionDe, parametros }));
  return { claves, parametros };
}
const bloques = (claves) => [0, 1, 2, 3, 4].map((b) => Array.from(claves.slice(b * 5, Math.min(b * 5 + 5, N)), (c) => (c === undefined ? '·' : c)).join(' '));

test('secuencial dentro: cada clave a su bloque, en orden de llegada', () => {
  const { claves } = archivo(DENTRO.SECUENCIAL, [12, 7, 30, 17, 2]);
  // 12, 7, 17 y 2 dan 2 mod 5 = 2 → B3; 30 da B1.
  assert.deepEqual(bloques(claves), ['30 · · · ·', '· · · · ·', '12 7 17 2 ·', '· · · · ·', '· · ·']);
});

test('binaria dentro: el bloque queda ordenado y la búsqueda parte por la mitad', () => {
  const { claves, parametros } = archivo(DENTRO.BINARIA, [12, 7, 32, 17, 2]);
  assert.equal(bloques(claves)[2], '2 7 12 17 32');
  const pasos = buscar({ claves, n: N, objetivo: 17, direccionDe, parametros });
  const fin = pasos[pasos.length - 1];
  assert.equal(fin.tipo, 'encontrada');
  assert.equal(fin.casilla, 14, 'renglón 4 del bloque 3');
  assert.equal(fin.accesos, 1);
  assert.equal(fin.comparaciones, 2, '12 y después 17');
});

test('hash dentro: H′(k) con r = 5 da el renglón, y si choca el siguiente', () => {
  // 12: B3, H′ = 12 mod 5 + 1 = 3. 17: B3, H′ = 3, ocupado → 4.
  const { claves } = archivo(DENTRO.HASH, [12, 17]);
  assert.equal(bloques(claves)[2], '· · 12 17 ·');
});

test('bloque lleno: la clave pasa al siguiente, y la búsqueda la sigue', () => {
  const { claves, parametros } = archivo(DENTRO.SECUENCIAL, [2, 7, 12, 17, 22, 27]);
  assert.equal(bloques(claves)[2], '2 7 12 17 22');
  assert.equal(bloques(claves)[3], '27 · · · ·', '27 se desbordó al B4');
  const pasos = buscar({ claves, n: N, objetivo: 27, direccionDe, parametros });
  const fin = pasos[pasos.length - 1];
  assert.equal(fin.tipo, 'encontrada');
  assert.equal(fin.accesos, 2);
  // Una ausente del B3 lleno también sigue al B4, que tiene espacio: ahí para.
  const ausente = buscar({ claves, n: N, objetivo: 32, direccionDe, parametros });
  assert.equal(ausente[ausente.length - 1].tipo, 'no-encontrada');
  assert.equal(ausente[ausente.length - 1].accesos, 2);
});

test('borrar en el bloque lleno no pierde la que se desbordó', () => {
  for (const dentro of Object.values(DENTRO)) {
    const { claves, parametros } = archivo(dentro, [2, 7, 12, 17, 22, 27]);
    aplicar(claves, eliminar({ claves, n: N, clave: 7, direccionDe, parametros }));
    const pasos = buscar({ claves, n: N, objetivo: 27, direccionDe, parametros });
    assert.equal(pasos[pasos.length - 1].tipo, 'encontrada', dentro);
    for (const queda of [2, 12, 17, 22]) {
      const p = buscar({ claves, n: N, objetivo: queda, direccionDe, parametros });
      assert.equal(p[p.length - 1].tipo, 'encontrada', `${dentro}: ${queda}`);
    }
  }
});

test('al azar: todo lo insertado se encuentra, y lo borrado ya no', () => {
  let semilla = 7;
  const azar = (m) => { semilla = (semilla * 1103515245 + 12345) % 2147483648; return semilla % m; };
  for (const dentro of Object.values(DENTRO)) {
    for (let ronda = 0; ronda < 30; ronda++) {
      const claves = new Array(N);
      const parametros = { funcion: 'modulo', dentro };
      const vivas = new Set();
      for (let i = 0; i < 40; i++) {
        const clave = 10 + azar(90);
        if (!vivas.has(clave) && vivas.size < N && azar(3)) {
          aplicar(claves, insertar({ claves, n: N, clave, direccionDe, parametros }));
          vivas.add(clave);
        } else if (vivas.has(clave)) {
          aplicar(claves, eliminar({ claves, n: N, clave, direccionDe, parametros }));
          vivas.delete(clave);
        }
        for (let k = 10; k < 100; k++) {
          const p = buscar({ claves, n: N, objetivo: k, direccionDe, parametros });
          assert.equal(p[p.length - 1].tipo, vivas.has(k) ? 'encontrada' : 'no-encontrada', `${dentro}, ronda ${ronda}, clave ${k}`);
        }
        assert.equal(claves.filter((c) => c !== undefined).length, vivas.size);
      }
    }
  }
});
