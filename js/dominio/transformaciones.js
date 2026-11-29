(function () {
  // Operaciones sobre un solo grafo (CLAUDE.md 5.19): insertar y borrar un
  // vértice o una arista, fusionar dos vértices, fusionar (contraer) una
  // arista y el complemento. Lista aprobada por el usuario el 2026-11-24. No
  // hay material del docente: **al fusionar queda un grafo simple** —los
  // lazos y las paralelas se descartan y se dice—, pendiente de confirmar.
  //
  // **Dirigido y con pesos** (pedido del docente, 2026-11-29). En un dirigido
  // una arista es un par ordenado: «1 2» y «2 1» son dos arcos, al fusionar
  // cada arco conserva su sentido y el complemento son todos los pares
  // ordenados que faltan, n(n − 1) − |A|. Los pesos van aparte, en
  // `grafo.pesos[clave]`: se heredan donde no hay duda —lo que se inserta lo
  // trae escrito, lo que pasa al fusionar lleva el suyo— y el complemento no
  // tiene de dónde sacarlos, así que sale sin pesos.
  const { ordenNatural, leerOperando, claveDeArista } = window.CC2.dominio.operaciones;

  const TRANSFORMACIONES = Object.freeze({
    INSERTAR_VERTICE: 'insertar-vertice',
    BORRAR_VERTICE: 'borrar-vertice',
    INSERTAR_ARISTA: 'insertar-arista',
    BORRAR_ARISTA: 'borrar-arista',
    FUSIONAR_VERTICES: 'fusionar-vertices',
    CONTRAER_ARISTA: 'contraer-arista',
    COMPLEMENTO: 'complemento'
  });

  const VERTICES_MAXIMOS = 8;
  const VERTICE = /^[0-9]{1,2}$|^[a-zA-Z][0-9]?$/;

  const leer = (texto, opciones = {}) => leerOperando(texto, 'G', VERTICES_MAXIMOS, { dirigido: opciones.dirigido, pesos: true });
  // Sin `dirigido`, los dos sentidos valen.
  const mismos = ([a, b], [c, d], dirigido = false) => (a === c && b === d) || (!dirigido && a === d && b === c);
  const tiene = (grafo, u, v) => grafo.aristas.some((a) => mismos(a, [u, v], grafo.dirigido));
  const pesoDe = (grafo, arista) => (grafo.pesos ? grafo.pesos[claveDeArista(arista, grafo.dirigido)] : undefined);
  const partir = (texto) => String(texto || '').split(/[\s,;\-–>]+/).filter(Boolean);
  const vecinosDe = (grafo, v) => grafo.vertices.filter((w) => w !== v && (tiene(grafo, v, w) || tiene(grafo, w, v)));
  const incidentes = (grafo, v) => grafo.aristas.filter((a) => a.includes(v));
  const error = (mensaje) => ({ valido: false, mensaje });
  const noEstan = (lista) => `${lista.join(', ')} no ${lista.length === 1 ? 'está' : 'están'} en G.`;

  // El vértice que se inserta (uno que no esté) o se borra (uno que esté).
  function leerVertice(texto, grafo, operacion) {
    const partes = partir(texto);
    if (partes.length !== 1) return error('Escriba un solo vértice.');
    const [v] = partes;
    if (!VERTICE.test(v)) return error(`«${v}» no es un vértice: use un número de hasta dos cifras o una letra.`);
    const esta = grafo.vertices.includes(v);
    if (operacion === TRANSFORMACIONES.INSERTAR_VERTICE) {
      return esta ? error(`El vértice ${v} ya está en G; elija uno que no esté.`) : { valido: true, vertice: v };
    }
    if (!esta) return error(`El vértice ${v} no está en G.`);
    if (grafo.vertices.length === 1) return error('G tiene un solo vértice: borrarlo lo dejaría sin ninguno.');
    return { valido: true, vertice: v };
  }

  // Un vecino del vértice que se inserta: «3», «<3» (en un dirigido, el arco
  // llega desde 3) y «3:5» (con peso 5).
  function leerVecino(ficha) {
    const m = /^(<?)([^:<]+)(?::([0-9]{1,3}))?$/.exec(ficha);
    if (!m) return null;
    return { vertice: m[2], llega: m[1] === '<', peso: m[3] === undefined ? null : Number(m[3]) };
  }

  // Los vecinos del vértice que se inserta. Vacío es aislado.
  function leerVecinos(texto, grafo) {
    const fichas = String(texto || '').split(/[\s,;]+/).filter(Boolean);
    const leidos = [];
    for (const ficha of fichas) {
      const vecino = leerVecino(ficha);
      if (!vecino) return error(`«${ficha}» no es un vecino: escriba el vértice, «<3» si el arco llega desde él y «3:5» para darle peso.`);
      if (vecino.llega && !grafo.dirigido) return error(`«${ficha}»: «<» marca un arco que llega, y G no es dirigido.`);
      if (vecino.peso !== null && !grafo.pesos) return error(`«${ficha}»: G no tiene pesos; quite el «:${vecino.peso}».`);
      if (leidos.some((x) => x.vertice === vecino.vertice && x.llega === vecino.llega)) continue;
      leidos.push(vecino);
    }
    const fuera = [...new Set(leidos.map((x) => x.vertice).filter((v) => !grafo.vertices.includes(v)))];
    if (fuera.length) return error(noEstan(fuera));
    leidos.sort((a, b) => ordenNatural(a.vertice, b.vertice) || (a.llega - b.llega));
    const comoFicha = (x) => `${x.llega ? '<' : ''}${x.vertice}${x.peso !== null ? `:${x.peso}` : ''}`;
    return { valido: true, vecinos: leidos.map(comoFicha) };
  }

  // Los dos vértices de una arista, o los que se fusionan. Al insertar en un
  // grafo con pesos, el tercero es su peso.
  function leerPar(texto, grafo, operacion) {
    const partes = partir(texto);
    const conPeso = operacion === TRANSFORMACIONES.INSERTAR_ARISTA && grafo.pesos && partes.length === 3;
    if (conPeso && !/^[0-9]{1,3}$/.test(partes[2])) return error('El peso es un entero de 0 a 999.');
    const peso = conPeso ? partes.pop() : null;
    if (partes.length !== 2) return error(`Escriba dos vértices, por ejemplo «1 2»${operacion === TRANSFORMACIONES.INSERTAR_ARISTA && grafo.pesos ? ', y si quiere su peso: «1 2 5»' : ''}.`);
    const [u, v] = partes;
    const fuera = [...new Set(partes.filter((x) => !grafo.vertices.includes(x)))];
    if (fuera.length) return error(noEstan(fuera));
    if (u === v) return error('Son el mismo vértice: escriba dos distintos.');
    const hay = tiene(grafo, u, v);
    const escrita = grafo.dirigido ? `${u}→${v}` : `${u}–${v}`;
    if (operacion === TRANSFORMACIONES.INSERTAR_ARISTA && hay) return error(`La arista ${escrita} ya está en G.`);
    if ([TRANSFORMACIONES.BORRAR_ARISTA, TRANSFORMACIONES.CONTRAER_ARISTA].includes(operacion) && !hay) {
      return error(`La arista ${escrita} no está en G.`);
    }
    // En un dirigido el orden es el sentido; al fusionar no importa.
    const conservaOrden = grafo.dirigido && operacion !== TRANSFORMACIONES.FUSIONAR_VERTICES;
    const par = conservaOrden ? [u, v] : [u, v].sort(ordenNatural);
    return { valido: true, par: peso === null ? par : par.concat(peso) };
  }

  // Un grafo resultado con su tipo y sus pesos.
  function conPesosDe(grafo, vertices, aristas, pesosNuevos = {}) {
    if (!grafo.pesos) return { vertices, aristas, dirigido: grafo.dirigido, pesos: null };
    const pesos = {};
    for (const a of aristas) {
      const k = claveDeArista(a, grafo.dirigido);
      pesos[k] = k in pesosNuevos ? pesosNuevos[k] : (pesoDe(grafo, a) ?? 1);
    }
    return { vertices, aristas, dirigido: grafo.dirigido, pesos };
  }

  // Fundir u y v en uno solo, que se llama «u,v». Cada arista que tocaba a
  // alguno se revisa: pasa al vértice nuevo, sería un lazo (la que unía a los
  // dos) o sería paralela (de un vecino que ya quedó unido; en un dirigido,
  // en el mismo sentido). La que pasa conserva su sentido y su peso.
  function fusionar(grafo, u, v) {
    const nuevo = `${u},${v}`;
    const unidos = new Set();
    const tocadas = grafo.aristas.filter((a) => a.includes(u) || a.includes(v));
    const une = (a) => mismos(a, [u, v]);
    // Primero la que une a los dos, después las de u y después las de v.
    const orden = tocadas.filter(une)
      .concat(tocadas.filter((a) => a.includes(u) && !a.includes(v)))
      .concat(tocadas.filter((a) => a.includes(v) && !a.includes(u)));
    const pesosNuevos = {};
    const cambios = orden.map((arista) => {
      if (une(arista)) return { arista, tipo: 'lazo', peso: pesoDe(grafo, arista) };
      const extremo = arista.includes(u) ? u : v;
      const otro = arista[0] === extremo ? arista[1] : arista[0];
      // En un dirigido, con su sentido; si no, como siempre, el fundido primero.
      const nueva = !grafo.dirigido || arista[0] === extremo ? [nuevo, otro] : [otro, nuevo];
      const clave = grafo.dirigido ? `${nueva[0]}>${nueva[1]}` : otro;
      if (unidos.has(clave)) return { arista, extremo, otro, nueva, tipo: 'paralela', peso: pesoDe(grafo, arista) };
      unidos.add(clave);
      if (grafo.pesos) pesosNuevos[claveDeArista(nueva, grafo.dirigido)] = pesoDe(grafo, arista);
      return { arista, extremo, otro, tipo: 'pasa', nueva, peso: pesoDe(grafo, arista) };
    });
    const vertices = grafo.vertices.filter((x) => x !== u && x !== v).concat(nuevo);
    const baseAristas = grafo.aristas.filter((a) => !tocadas.includes(a));
    const todas = baseAristas.concat(cambios.filter((c) => c.tipo === 'pasa').map((c) => c.nueva));
    return {
      nuevo,
      cambios,
      base: conPesosDe(grafo, vertices, baseAristas),
      resultado: conPesosDe(grafo, vertices, todas, pesosNuevos)
    };
  }

  // Las aristas que le faltan al grafo, por el primero de sus vértices; en un
  // dirigido, todos los arcos que salen de cada uno. Sin pesos: no hay de
  // dónde sacarlos.
  function complemento(grafo) {
    const grupos = grafo.vertices.map((u, i) => ({
      vertice: u,
      aristas: (grafo.dirigido ? grafo.vertices.filter((v) => v !== u) : grafo.vertices.slice(i + 1))
        .filter((v) => !tiene(grafo, u, v)).map((v) => [u, v])
    })).filter((g, i) => grafo.dirigido || i < grafo.vertices.length - 1);
    return {
      grupos,
      resultado: { vertices: grafo.vertices.slice(), aristas: grupos.flatMap((g) => g.aristas), dirigido: grafo.dirigido, pesos: null }
    };
  }

  // Los arcos nuevos de un vértice que se inserta, con sus pesos.
  function arcosDe(vertice, fichas) {
    const pesos = {};
    const arcos = fichas.map((ficha) => {
      const { vertice: w, llega, peso } = leerVecino(ficha);
      const arco = llega ? [w, vertice] : [vertice, w];
      if (peso !== null) pesos[arco.join('>')] = peso;
      return arco;
    });
    return { arcos, pesos };
  }

  function transformar(grafo, operacion, datos = {}) {
    const { vertices, aristas } = grafo;
    const clave = (a) => claveDeArista(a, grafo.dirigido);
    switch (operacion) {
      case TRANSFORMACIONES.INSERTAR_VERTICE: {
        const { arcos, pesos } = arcosDe(datos.vertice, datos.vecinos);
        const nuevos = {};
        for (const a of arcos) nuevos[clave(a)] = pesos[a.join('>')] ?? 1;
        return conPesosDe(grafo, vertices.concat(datos.vertice).sort(ordenNatural), aristas.concat(arcos), nuevos);
      }
      case TRANSFORMACIONES.BORRAR_VERTICE:
        return conPesosDe(grafo, vertices.filter((v) => v !== datos.vertice), aristas.filter((a) => !a.includes(datos.vertice)));
      case TRANSFORMACIONES.INSERTAR_ARISTA: {
        const par = datos.par.slice(0, 2);
        return conPesosDe(grafo, vertices.slice(), aristas.concat([par]), { [clave(par)]: datos.par[2] !== undefined ? Number(datos.par[2]) : 1 });
      }
      case TRANSFORMACIONES.BORRAR_ARISTA:
        return conPesosDe(grafo, vertices.slice(), aristas.filter((a) => !mismos(a, datos.par, grafo.dirigido)));
      case TRANSFORMACIONES.COMPLEMENTO:
        return complemento(grafo).resultado;
      default:
        return fusionar(grafo, ...datos.par.slice(0, 2)).resultado;
    }
  }

  window.CC2.dominio.transformaciones = {
    TRANSFORMACIONES, VERTICES_MAXIMOS, leer, leerVertice, leerVecinos, leerVecino, leerPar, arcosDe,
    transformar, fusionar, complemento, vecinosDe, incidentes, tiene, mismos, pesoDe
  };
})();
