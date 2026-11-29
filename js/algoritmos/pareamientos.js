(function () {
  const { TIPOS_PASO, crearPaso } = window.CC2.algoritmos.traza;
  const pareamientos = window.CC2.dominio.pareamientos;
  const { MODOS } = pareamientos;

  // Pareamientos (CLAUDE.md 5.17): la traza, como las hojas 9 y 10 del
  // docente. Para llegar al máximo, cada vuelta son dos pasos: se muestra el
  // camino M-aumentado, y se invierte «para saturar más vértices». Termina
  // cuando ya no hay camino, que es lo que prueba que M es máximo.
  //
  // Los caminos pueden venir escritos, para reproducir una hoja: desde {b} hay
  // ocho, y el docente elige uno de tres aristas sin una regla que se pueda
  // deducir. Sin escribirlos, la aplicación toma el más corto.

  const lista = (cosas) => (cosas.length === 1 ? String(cosas[0])
    : `${cosas.slice(0, -1).join(', ')} y ${cosas[cosas.length - 1]}`);
  const llaves = (cosas) => `{${cosas.join(', ')}}`;
  const ordenadas = (grafo, M) => grafo.aristas.map((a) => a.nombre).filter((n) => M.includes(n));

  function recorrer(grafo, { modo, pareamiento = [], caminos = [] }) {
    if (modo === MODOS.TODOS) return pasosDeTodos(grafo);
    return modo === MODOS.COMPROBAR
      ? pasosDeComprobar(grafo, ordenadas(grafo, pareamiento))
      : pasosDelMaximo(grafo, ordenadas(grafo, pareamiento), caminos);
  }

  // ── Todos los pareamientos (2026-11-28) ─────────────────────────────────
  // Como los circuitos del árbol de expansión (CLAUDE.md 5.22): un paso por
  // pareamiento, señalado en el grafo y con su fila en la matriz —1 en sus
  // aristas—, y al lado si es maximal, máximo y perfecto. Al terminar, un clic
  // en una fila lo vuelve a dibujar (`marcasPorFila`).
  function pasosDeTodos(grafo) {
    const { lista: filas, nu } = pareamientos.todos(grafo);
    // **Una columna «Es»** (pedido del usuario, 2026-11-29): perfecto implica
    // máximo y máximo implica maximal, así que basta el más fuerte que cumple;
    // tres columnas de «sí» sueltos, con huecos, se veían raras.
    const es = (m) => (m.perfecto ? 'perfecto' : m.maximo ? 'máximo' : m.maximal ? 'maximal' : '');
    const r = {
      titulo: 'Pareamientos',
      filas: filas.map((m) => ({ clave: m.nombre, etiqueta: m.nombre, clase: 'pareamiento' })),
      columnas: grafo.aristas.map((a) => ({ clave: a.nombre, etiqueta: a.nombre })),
      valores: filas.map((m) => grafo.aristas.map((a) => (m.aristas.includes(a) ? 1 : 0))),
      extras: [{ etiqueta: 'Es', valores: filas.map(es), etiquetas: true }],
      sinEstructura: true
    };
    const marcasDe = (m) => ({
      estados: Object.fromEntries(m.vertices.map((v) => [v, 'encontrada'])),
      marcadas: Object.fromEntries(m.aristas.map((a) => [a.nombre, 'emparejada']))
    });
    const marcasPorFila = filas.map(marcasDe);
    const calculoDe = (m) => {
      const es = [m.maximal && 'maximal', m.maximo && 'máximo', m.perfecto && 'perfecto'].filter(Boolean);
      return [
        { etiqueta: m.nombre, expresion: llaves(m.aristas.map((a) => a.nombre)), resultado: String(m.aristas.length), activa: true },
        { etiqueta: 'Saturados', expresion: llaves(m.vertices), resultado: '', activa: false },
        ...(es.length ? [{ etiqueta: 'Es', expresion: lista(es), resultado: '', activa: false }] : [])
      ];
    };
    const calculoPorFila = filas.map(calculoDe);
    const maximos = filas.filter((m) => m.maximo).length;
    const perfectos = filas.filter((m) => m.perfecto).length;
    const mensajeDe = (m) => {
      const es = [m.maximal && 'maximal', m.maximo && 'máximo', m.perfecto && 'perfecto'].filter(Boolean);
      return `${m.nombre} = ${llaves(m.aristas.map((a) => a.nombre))}${es.length ? `: ${lista(es)}.` : '.'}${m.maximal ? '' : ` No es maximal: le cabe ${m.cabe}.`}`;
    };
    const mensajePorFila = filas.map(mensajeDe);
    const comun = { modo: MODOS.TODOS, representacion: r, total: filas.length, marcasPorFila, calculoPorFila, mensajePorFila, nu };
    const pasos = [crearPaso(TIPOS_PASO.CALCULO, {
      ...comun, filasLlenas: 0, marcas: { estados: {}, marcadas: {} }, calculo: [], tituloCalculo: 'Pareamientos',
      mensaje: `Este grafo tiene ${filas.length} pareamientos, de los más chicos a los más grandes; cada uno es una fila de la matriz.`
    })];
    filas.forEach((m, i) => {
      pasos.push(crearPaso(TIPOS_PASO.CALCULO, {
        ...comun, filasLlenas: i + 1, filaActual: i, marcas: marcasPorFila[i], actual: m.nombre,
        calculo: calculoPorFila[i], tituloCalculo: 'Pareamientos', mensaje: mensajePorFila[i]
      }));
    });
    // El resultado, solo el resumen (2026-11-28).
    pasos.push(crearPaso(TIPOS_PASO.CONSTRUIDO, {
      ...comun, filasLlenas: filas.length, marcas: { estados: {}, marcadas: {} },
      calculo: [
        { etiqueta: 'Pareamientos', expresion: '', resultado: String(filas.length), activa: false },
        { etiqueta: 'Máximos', expresion: `ν(G) = ${nu}`, resultado: String(maximos), activa: true },
        { etiqueta: 'Perfectos', expresion: '', resultado: String(perfectos), activa: false }
      ],
      tituloCalculo: 'Pareamientos',
      mensaje: `${filas.length} pareamientos; ${maximos} ${maximos === 1 ? 'máximo' : 'máximos'}, de ν(G) = ${nu} ${nu === 1 ? 'arista' : 'aristas'}${perfectos ? `, y ${perfectos} ${perfectos === 1 ? 'perfecto' : 'perfectos'}` : ''}.`
    }));
    return pasos;
  }

  // ── Comprobar: arista por arista, con quién comparte, como la hoja 5 ─────
  function pasosDeComprobar(grafo, M) {
    const tabla = M.map((nombre) => {
      const a = pareamientos.arista(grafo, nombre);
      const vecinas = grafo.aristas.filter((b) => b.nombre !== nombre && pareamientos.comparten(a, b).length).map((b) => b.nombre);
      return { arista: nombre, extremos: `${a.origen}–${a.destino}`, comparte: vecinas, choca: vecinas.filter((n) => M.includes(n)) };
    });
    const comun = { modo: MODOS.COMPROBAR, M, tabla };
    const pasos = [crearPaso(TIPOS_PASO.CALCULO, {
      ...comun, filasLlenas: 0, saturadosHasta: [],
      mensaje: `M = ${llaves(M)}: se revisa cada arista.`
    })];
    const vistos = [];
    tabla.forEach((fila, i) => {
      vistos.push(...fila.extremos.split('–'));
      pasos.push(crearPaso(TIPOS_PASO.CALCULO, {
        ...comun, filasLlenas: i + 1, saturadosHasta: vistos.slice(), actual: fila.arista,
        calculo: [
          { etiqueta: `${fila.arista} –`, expresion: llaves(fila.comparte), resultado: fila.choca.length ? 'choca' : 'bien', activa: true }
        ],
        tituloCalculo: 'Con quién comparte vértice',
        mensaje: fila.choca.length
          ? `${fila.arista} (${fila.extremos}) comparte vértice con ${lista(fila.choca)}, que ${fila.choca.length === 1 ? 'está' : 'están'} en M.`
          : `${fila.arista} (${fila.extremos}) satura ${lista(fila.extremos.split('–'))}. Comparte vértice con ${fila.comparte.length ? lista(fila.comparte) : 'ninguna'}, y ninguna de ellas está en M.`
      }));
    });
    pasos.push(conclusion(grafo, comun, { filasLlenas: tabla.length }));
    return pasos;
  }

  // ── Máximo: invertir caminos M-aumentados hasta que no quede ninguno ─────
  function pasosDelMaximo(grafo, inicial, escritos) {
    const tabla = [];
    const pasos = [];
    let M = inicial;
    const comun = () => ({ modo: MODOS.MAXIMO, M: M.slice(), tabla: tabla.slice() });
    pasos.push(crearPaso(TIPOS_PASO.CALCULO, {
      ...comun(),
      mensaje: M.length
        ? `Pareamiento inicial: M = ${llaves(M)}. Se busca un camino M-aumentado.`
        : 'Se empieza sin ninguna arista en M. Se busca un camino M-aumentado.'
    }));
    for (let vuelta = 0; ; vuelta++) {
      const camino = vuelta < escritos.length
        ? pareamientos.comprobarCamino(grafo, M, escritos[vuelta]).camino
        : pareamientos.primerCamino(grafo, M);
      if (!camino) break;
      const entran = camino.aristas.filter((n) => !M.includes(n));
      const salen = camino.aristas.filter((n) => M.includes(n));
      pasos.push(crearPaso(TIPOS_PASO.CALCULO, {
        ...comun(), camino, fase: 'camino',
        calculo: [
          { etiqueta: 'Vértices', expresion: camino.vertices.join(', '), resultado: '', activa: false },
          { etiqueta: 'Aristas', expresion: camino.aristas.join(', '), resultado: `${camino.aristas.length}`, activa: true }
        ],
        tituloCalculo: `Camino ${vuelta + 1}`,
        mensaje: `Camino M-aumentado ${llaves(camino.vertices)} → ${llaves(camino.aristas)}: va de ${camino.vertices[0]} a ${camino.vertices[camino.vertices.length - 1]}, los dos libres, y alterna. Se invierte para saturar más vértices.`
      }));
      const nuevo = ordenadas(grafo, pareamientos.invertir(M, camino));
      tabla.push({ camino: camino.aristas, entran, salen, resultado: nuevo });
      M = nuevo;
      pasos.push(crearPaso(TIPOS_PASO.CALCULO, {
        ...comun(), camino, fase: 'invertido', entran, salen,
        calculo: [
          { etiqueta: 'Salen', expresion: salen.join(', ') || 'ninguna', resultado: '', activa: false },
          { etiqueta: 'Entran', expresion: entran.join(', '), resultado: '', activa: false },
          { etiqueta: 'M', expresion: llaves(M), resultado: `${M.length}`, activa: true }
        ],
        tituloCalculo: `Camino ${vuelta + 1} invertido`,
        mensaje: `Se invierte: ${salen.length ? `sale${salen.length === 1 ? '' : 'n'} ${lista(salen)}, y ` : ''}entra${entran.length === 1 ? '' : 'n'} ${lista(entran)}. M = ${llaves(M)}: una arista más.`
      }));
    }
    pasos.push(conclusion(grafo, comun(), {}));
    return pasos;
  }

  // Al terminar: qué es M, propiedad por propiedad, y ν(G).
  function conclusion(grafo, comun, extra) {
    const { M, modo } = comun;
    const c = pareamientos.clasificar(grafo, M);
    const aplica = (valor) => (c.esPareamiento ? valor : null);
    const propiedades = [
      {
        nombre: 'Pareamiento', valor: c.esPareamiento,
        detalle: c.esPareamiento ? 'ningún par de aristas comparte vértice'
          : c.choques.map((x) => `${x.aristas[0]} y ${x.aristas[1]} comparten ${x.vertice}`).join('; ')
      },
      {
        nombre: 'Maximal', valor: aplica(c.maximal),
        detalle: !c.esPareamiento ? 'no es pareamiento' : c.maximal ? 'inextensible: no le cabe ninguna arista más' : `le cabe la arista ${c.cabe}`
      },
      {
        nombre: 'Máximo', valor: aplica(c.maximo),
        detalle: !c.esPareamiento ? 'no es pareamiento' : c.maximo ? 'no hay ningún camino M-aumentado' : `tiene ${M.length} y ν(G) = ${c.nu}`
      },
      {
        nombre: 'Perfecto', valor: aplica(c.perfecto),
        detalle: !c.esPareamiento ? 'no es pareamiento' : c.perfecto ? 'satura todos los vértices: también es óptimo' : `quedan libres ${lista(c.libres)}`
      }
    ];
    const que = [c.perfecto && 'perfecto', c.maximo && 'máximo', c.maximal && 'maximal'].filter(Boolean);
    return crearPaso(TIPOS_PASO.CONSTRUIDO, {
      ...comun, ...extra, propiedades, nu: c.nu,
      vs: c.saturados, vl: c.libres, al: c.aristasLibres,
      calculo: [
        { etiqueta: 'Saturados', expresion: llaves(c.saturados), resultado: '', activa: false },
        { etiqueta: 'Libres', expresion: llaves(c.libres), resultado: '', activa: false },
        { etiqueta: 'ν(G)', expresion: '', resultado: String(c.nu), activa: true }
      ],
      tituloCalculo: 'Conclusión',
      mensaje: !c.esPareamiento
        ? `M = ${llaves(M)} no es un pareamiento: ${propiedades[0].detalle}.`
        : `${modo === MODOS.MAXIMO ? 'No hay más caminos M-aumentados. ' : ''}M = ${llaves(M)}, ${M.length} ${M.length === 1 ? 'arista' : 'aristas'}: ${que.length ? `es ${lista(que)}` : 'no es maximal'}. ν(G) = ${c.nu}.`
    });
  }

  window.CC2 = window.CC2 || {};
  window.CC2.algoritmos = window.CC2.algoritmos || {};
  window.CC2.algoritmos.pareamientos = { recorrer };
})();
