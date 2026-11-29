const test = require('node:test');
const assert = require('node:assert/strict');
const CC2 = require('./apoyo.js');

const pareamientos = CC2.dominio.pareamientos;
const { recorrer } = CC2.algoritmos.pareamientos;
const { MODOS } = pareamientos;

// Los ejemplos de las hojas del docente (docs/Inf. Pareamientos 29-10-26/).
const leer = (texto) => pareamientos.leerGrafo(texto).grafo;
const ultimo = (pasos) => pasos[pasos.length - 1];
// Hojas 9 y 10: el ejemplo central, con vértices letra.
const HOJA_9 = leer('a I E\nb I M\nc M E\nd M S\ne E G\nf F G\ng S G\nh S L\ni S A\nj G A\nk L A');
// Hojas 4 y 5.
const SEIS = leer('a 1 2\nb 1 3\nc 2 3\nd 2 4\ne 3 5\nf 4 5\ng 4 6');

test('el grafo admite letras o números, y nombra las aristas si no se escriben', () => {
  assert.deepEqual(HOJA_9.vertices, ['I', 'E', 'M', 'S', 'G', 'F', 'L', 'A']);
  const sin = leer('I E\nz I M\nM E');
  assert.deepEqual(sin.aristas.map((a) => a.nombre), ['a', 'z', 'b']);
  assert.match(pareamientos.leerGrafo('1 1').mensaje, /lazos/);
  assert.match(pareamientos.leerGrafo('1 2\n2 1').mensaje, /ya está en el renglón 1/);
  assert.equal(pareamientos.leerGrafo(pareamientos.comoTexto(HOJA_9)).grafo.aristas.length, 11);
});

test('hojas 9 y 10: los tres caminos del docente llevan de {b} a {a, d, f, k}', () => {
  const pasos = recorrer(HOJA_9, {
    modo: MODOS.MAXIMO, pareamiento: ['b'],
    caminos: [['a', 'b', 'd'], ['e', 'a', 'b', 'd', 'h'], ['f', 'e', 'a', 'b', 'd', 'h', 'k']]
  });
  const tras = pasos.filter((p) => p.fase === 'invertido').map((p) => p.M.join(' '));
  assert.deepEqual(tras, ['a d', 'b e h', 'a d f k']);
  assert.deepEqual(pasos.find((p) => p.fase === 'camino').camino.vertices, ['E', 'I', 'M', 'S']);
  const final = ultimo(pasos);
  assert.equal(final.nu, 4);
  assert.deepEqual(final.propiedades.map((p) => p.valor), [true, true, true, true]);
  assert.match(final.mensaje, /es perfecto, máximo y maximal\. ν\(G\) = 4/);
});

test('sin escribir caminos también llega al máximo, por el más corto', () => {
  for (const pareamiento of [[], ['b'], ['a', 'd']]) {
    assert.equal(ultimo(recorrer(HOJA_9, { modo: MODOS.MAXIMO, pareamiento })).M.length, 4);
  }
  assert.equal(pareamientos.caminosAumentados(HOJA_9, ['b']).length / 2, 8, 'cada camino se halla en los dos sentidos');
});

test('un ciclo impar no esconde caminos: hace falta recorrer caminos simples', () => {
  // El triángulo 3-4-5 con M = {2–3, 4–5}. El único camino M-aumentado entra
  // por 3, da la vuelta 3-4-5 y sale a 6: una búsqueda por niveles que marque
  // el 5 al llegar por 3–5 ya no puede salir por él.
  const flor = leer('a 1 2\nb 2 3\nc 3 5\nd 3 4\ne 4 5\nf 5 6');
  const caminos = pareamientos.caminosAumentados(flor, ['b', 'e']);
  assert.ok(caminos.some((c) => c.aristas.join(' ') === 'a b d e f'));
  assert.equal(ultimo(recorrer(flor, { modo: MODOS.MAXIMO, pareamiento: ['b', 'e'] })).M.length, 3);
});

test('un camino escrito se revisa: alterna, y va de libre a libre', () => {
  const c = (nombres, M = ['b']) => pareamientos.comprobarCamino(HOJA_9, M, nombres);
  assert.deepEqual(c(['a', 'b', 'd']).camino.vertices, ['E', 'I', 'M', 'S']);
  assert.deepEqual(c(['d', 'b', 'a']).camino.vertices, ['S', 'M', 'I', 'E'], 'en los dos sentidos');
  assert.match(c(['a', 'b']).mensaje, /cantidad impar/);
  assert.match(c(['a', 'c', 'd']).mensaje, /no alterna/);
  assert.match(c(['b', 'c', 'e'], ['b']).mensaje, /no alterna/);
  assert.match(c(['a', 'j', 'd']).mensaje, /no sigue/);
});

test('hoja 5: {a, e, g} es máximo y perfecto, {b, d} es maximal y no máximo', () => {
  const a = pareamientos.clasificar(SEIS, ['a', 'e', 'g']);
  assert.ok(a.maximo && a.perfecto && a.maximal);
  assert.deepEqual(a.aristasLibres, ['b', 'c', 'd', 'f']);
  const b = pareamientos.clasificar(SEIS, ['b', 'd']);
  assert.ok(b.maximal && !b.maximo);
  assert.deepEqual(b.libres, ['5', '6']);
  assert.equal(b.nu, 3);
});

test('hoja 4: desde {b, f} el camino M-aumentado es a, b, e, f, g', () => {
  const [camino] = pareamientos.caminosAumentados(SEIS, ['b', 'f']);
  assert.deepEqual(camino.aristas, ['a', 'b', 'e', 'f', 'g']);
  assert.deepEqual(pareamientos.invertir(['b', 'f'], camino).sort(), ['a', 'e', 'g']);
});

test('hoja 6: {c} es maximal sin ser máximo, y el inextensible de cardinalidad 2 no es máximo', () => {
  const estrella = leer('a 1 2\nb 1 3\nc 2 3\nd 2 4\ne 2 5\nf 2 6');
  const c = pareamientos.clasificar(estrella, ['c']);
  assert.ok(c.maximal && !c.maximo);
  assert.equal(c.nu, 2);
  const inextensible = leer('a 1 4\nb 1 5\nc 2 4\nd 2 5\ne 2 6\nf 3 5\ng 3 6');
  const i = pareamientos.clasificar(inextensible, ['b', 'e']);
  assert.ok(i.maximal && !i.maximo);
  assert.equal(i.nu, 3);
});

test('comprobar sigue la hoja 5: con quién comparte cada arista, y la conclusión', () => {
  const pasos = recorrer(SEIS, { modo: MODOS.COMPROBAR, pareamiento: ['b', 'd'] });
  assert.equal(pasos.length, 1 + 2 + 1);
  assert.deepEqual(pasos[1].tabla[0].comparte, ['a', 'c', 'e']);
  const final = ultimo(pasos);
  assert.deepEqual(final.vl, ['5', '6']);
  assert.match(final.mensaje, /M = \{b, d\}, 2 aristas: es maximal\. ν\(G\) = 3/);
  assert.equal(final.propiedades.find((p) => p.nombre === 'Máximo').detalle, 'tiene 2 y ν(G) = 3');
});

test('si dos aristas comparten vértice no es pareamiento, y se dice cuáles', () => {
  const final = ultimo(recorrer(SEIS, { modo: MODOS.COMPROBAR, pareamiento: ['a', 'b'] }));
  assert.equal(final.propiedades[0].valor, false);
  assert.equal(final.propiedades[1].valor, null);
  assert.match(final.mensaje, /a y b comparten 1/);
});

// **Todos los pareamientos** (2026-11-28): de los más chicos a los más
// grandes, con si es maximal, máximo y perfecto, y al terminar cada uno se
// puede volver a dibujar (`marcasPorFila`).
test('todos los pareamientos del camino 1–2–3–4: {a}, {b}, {c} y {a, c}', () => {
  const camino = CC2.dominio.pareamientos.leerGrafo('1 2\n2 3\n3 4').grafo;
  const { lista, nu, demasiados } = CC2.dominio.pareamientos.todos(camino);
  assert.equal(demasiados, false);
  assert.equal(nu, 2);
  assert.deepEqual(lista.map((m) => m.aristas.map((a) => a.nombre).join('')), ['a', 'b', 'c', 'ac']);
  assert.deepEqual(lista.map((m) => [m.maximal, m.maximo, m.perfecto]), [
    [false, false, false], [true, false, false], [false, false, false], [true, true, true]
  ]);
  const pasos = CC2.algoritmos.pareamientos.recorrer(camino, { modo: 'todos' });
  assert.equal(pasos.length, 1 + 4 + 1);
  assert.match(pasos[2].mensaje, /M₂ = \{b\}: maximal\./);
  assert.equal(pasos[5].mensaje, '4 pareamientos; 1 máximo, de ν(G) = 2 aristas, y 1 perfecto.');
  assert.deepEqual(Object.keys(pasos[5].marcasPorFila[3].marcadas), ['a', 'c']);
  // Una sola columna, con el más fuerte que cumple.
  assert.deepEqual(pasos[5].representacion.extras[0].valores, ['', 'maximal', '', 'perfecto']);
});

test('todos los pareamientos: el triángulo tiene tres, y uno completo de 7 son demasiados', () => {
  const { pareamientos } = CC2.dominio;
  assert.equal(pareamientos.todos(pareamientos.leerGrafo('1 2\n2 3\n1 3').grafo).lista.length, 3);
  const lineas = [];
  for (let i = 1; i <= 7; i++) for (let j = i + 1; j <= 7; j++) lineas.push(`${i} ${j}`);
  assert.equal(pareamientos.todos(pareamientos.leerGrafo(lineas.join('\n')).grafo).demasiados, true);
});

// **Dirigido y con pesos** (2026-11-29): un pareamiento sigue siendo aristas
// sin vértices en común; «1 2» y «2 1» son dos arcos, y el peso va al final.
test('dirigido y ponderado: se lee, y el máximo no cambia', () => {
  const { leerGrafo, maximo, comoTexto } = CC2.dominio.pareamientos;
  const g = leerGrafo('1 2 3\n2 1 4\n2 3 5\n3 4 2\n4 1 6', 'dirigido').grafo;
  assert.equal(g.tipo, 'dirigido');
  assert.equal(g.conPesos, true);
  assert.deepEqual(g.aristas.map((a) => `${a.nombre}${a.origen}${a.destino}:${a.peso}`), ['a12:3', 'b21:4', 'c23:5', 'd34:2', 'e41:6']);
  assert.equal(maximo(g).length, 2);
  assert.equal(comoTexto(g).split('\n')[0], 'a 1 2 3', 'el peso se guarda');
  assert.equal(leerGrafo('1 2\n2 1', 'no-dirigido').valido, false, 'sin direcciones, 2 1 repite 1 2');
  assert.deepEqual(leerGrafo('a I M 4', 'no-dirigido').grafo.aristas.map((a) => [a.nombre, a.origen, a.destino, a.peso]), [['a', 'I', 'M', 4]]);
  assert.deepEqual(leerGrafo('a 1 2', 'no-dirigido').grafo.aristas.map((a) => a.peso), [1], 'una minúscula delante es el nombre');
});
