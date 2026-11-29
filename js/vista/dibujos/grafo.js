(function () {
  const dominio = window.CC2.dominio;

  // Grafos (CLAUDE.md 5.12 y 6.10): séptima orientación de la pantalla. El
  // lienzo pone lado a lado **el grafo y la matriz de distancias**, que es lo
  // que el docente tiene en la hoja, y al final la matriz suma las columnas
  // de los conceptos por vértice (maquetas B, C y D, elegidas por el usuario
  // el 2026-10-22).
  //
  // Todo sale del paso: la matriz viaja copiada en cada uno (ver
  // `algoritmos/floyd.js`), así que dibujar es leer, y retroceder no tiene
  // nada que deshacer. Fuera de la traza se dibuja la matriz inicial.
  //
  // Los colores son los estados de siempre (CLAUDE.md 8.2) y nada más:
  // naranja lo que se está usando —el intermedio j y D_ij—, azul la fila i,
  // verde lo que cambió o lo que el concepto elige, gris lo que queda fuera.
  function crearDibujoGrafo({ estado, dom, config, comunes }) {
    const NS_SVG = 'http://www.w3.org/2000/svg';
    // Radio del vértice: el del nodo de los árboles (`--diametro-nodo`), para
    // que hablen el mismo idioma visual (CLAUDE.md 6.7).
    const RADIO = 22;
    const MARGEN = 40;

    function esGrafo() {
      return config.orientacion === 'grafo';
    }

    // El grafo de la estructura, leído de su parámetro. Se guarda leído y se
    // vuelve a leer solo si el texto cambió.
    let leido = { texto: null, tipo: null, algoritmo: null, grafo: null };
    function grafoDeLaEstructura() {
      const p = (estado.estructura && estado.estructura.parametros) || {};
      if (!p.aristas) return null;
      if (leido.texto !== p.aristas || leido.tipo !== p.tipo || leido.algoritmo !== p.algoritmo || leido.hallar !== p.hallar) {
        // Sin tipo —el coloreado no lo pide— es no dirigido, como en app.js.
        // Un tema puede leer su grafo a su manera: pareamientos, con vértices
        // letra; los caminos mínimos, según el algoritmo.
        const lectura = config.leerGrafo
          ? config.leerGrafo(p.aristas, p)
          : dominio.grafo.leerGrafo(p.aristas, p.tipo || dominio.grafo.TIPOS.NO_DIRIGIDO,
            config.verticesMaximos ? { verticesMaximos: config.verticesMaximos } : undefined);
        leido = { texto: p.aristas, tipo: p.tipo, algoritmo: p.algoritmo, hallar: p.hallar, grafo: lectura.valido ? lectura.grafo : null };
      }
      return leido.grafo;
    }

    // **Con 4 y 5 vértices, el cuadrado del docente**: 1 y 2 arriba, 3 y 4
    // abajo, y el 5 a la derecha, a media altura. Así dibuja la hoja de Floyd,
    // el grafo verde de la representación y la hoja 1 del coloreado; en
    // círculo, el 3 caía abajo a la derecha y sus diagonales se cruzaban
    // (2026-10-24). **Con los demás, en círculo**, el 1 arriba a la izquierda
    // y los demás en el sentido del reloj. Calcar cada dibujo exacto queda
    // para cuando se puedan arrastrar los vértices.
    const CUADRADO = { 0: [0, 0], 1: [1, 0], 2: [0, 1], 3: [1, 1], 4: [1.6, 0.5] };
    function posiciones(vertices) {
      const n = vertices.length;
      if (n === 4 || n === 5) {
        const lado = 190;
        const ancho = (n === 5 ? 1.6 : 1) * lado + 2 * MARGEN;
        const alto = lado + 2 * MARGEN;
        const mapa = new Map(vertices.map((v, i) => [v, { x: MARGEN + CUADRADO[i][0] * lado, y: MARGEN + CUADRADO[i][1] * lado }]));
        return { mapa, ancho, alto, centro: { x: ancho / 2, y: alto / 2 } };
      }
      // Más de 8 solo en los conjuntos (hasta 12): el círculo se cierra un
      // poco para que quepa con su tabla.
      const radio = n <= 2 ? 80 : n <= 8 ? 50 + n * 12 : 60 + n * 9;
      const inicio = -Math.PI / 2 - Math.PI / n;
      const centro = radio + MARGEN;
      const mapa = new Map();
      vertices.forEach((v, i) => {
        const angulo = inicio + (2 * Math.PI * i) / n;
        mapa.set(v, { x: centro + radio * Math.cos(angulo), y: centro + radio * Math.sin(angulo) });
      });
      return { mapa, ancho: 2 * centro, alto: 2 * centro, centro: { x: centro, y: centro } };
    }

    function svg(etiqueta, atributos, padre) {
      const el = document.createElementNS(NS_SVG, etiqueta);
      for (const [nombre, valor] of Object.entries(atributos)) el.setAttribute(nombre, valor);
      if (padre) padre.appendChild(el);
      return el;
    }

    // Qué resalta el paso en el grafo: { vertices: Map(v → estado),
    // aristas: (arista) → estado | undefined, apagarResto }.
    function resaltadoDelGrafo(paso, grafo) {
      const vertices = new Map();
      let aristas = () => undefined;
      let apagarResto = false;
      if (!paso) return { vertices, aristas, apagarResto };
      const v = grafo.vertices;
      if (paso.j !== undefined) {
        const vj = v[paso.j];
        const vi = v[paso.i];
        for (const c of paso.cambiadas || []) vertices.set(v[c.columna], 'encontrada');
        vertices.set(vi, 'rango');
        vertices.set(vj, 'evaluacion');
        // La arista de i a j, si la hay: es D_ij cuando todavía vale lo que
        // vale la arista, y el primer tramo del camino que se prueba.
        aristas = (a) => (unen(a, vi, vj, grafo) ? 'evaluacion' : undefined);
      }
      // Circuitos y conjuntos de corte (CLAUDE.md 5.22): lo que el paso marca.
      if (paso.marcas) {
        for (const [vertice, estadoVertice] of Object.entries(paso.marcas.estados)) vertices.set(vertice, estadoVertice);
        aristas = (a) => paso.marcas.marcadas[a.nombre];
      }
      // Dijkstra y Bellman: lo que el paso diga de cada vértice y arista.
      if (paso.caminos) {
        for (const [vertice, estadoVertice] of Object.entries(paso.estados)) vertices.set(vertice, estadoVertice);
        aristas = (a) => paso.marcadas[a.nombre];
      }
      // Representación matricial: la fila que se llena en azul —un vértice o
      // una arista— y lo que lleva 1 o −1 en ella en naranja, igual que en la
      // matriz. En la adyacencia de vértices se resaltan también las aristas
      // que los unen, que son las que ponen esos unos.
      if (paso.representacion && paso.filaActual !== undefined && !paso.marcas) {
        const r = paso.representacion;
        const fila = r.filas[paso.filaActual];
        const valores = r.valores[paso.filaActual];
        const relacionados = new Set(r.columnas.filter((_, k) => valores[k] !== 0).map((c) => c.clave));
        if (fila.clase === 'vertice') {
          vertices.set(fila.clave, 'rango');
          if (r.columnas[0] && r.columnas[0].clase === 'vertice') {
            for (const otro of relacionados) vertices.set(otro, 'evaluacion');
            aristas = (a) => ((a.origen === fila.clave && relacionados.has(a.destino))
              || (a.destino === fila.clave && relacionados.has(a.origen)) ? 'evaluacion' : undefined);
          } else {
            aristas = (a) => (relacionados.has(a.nombre) ? 'evaluacion' : undefined);
          }
        } else {
          aristas = (a) => (a.nombre === fila.clave ? 'rango' : relacionados.has(a.nombre) ? 'evaluacion' : undefined);
        }
      }
      // Conjuntos: las aristas del vértice del paso que la fase mira —a sus
      // vecinos dentro de S′, o a los que domina—, en naranja.
      if (paso.conjunto && paso.actual !== undefined && paso.tabla) {
        const fila = paso.tabla.find((f) => f.vertice === paso.actual);
        const otros = new Set(paso.fase === 'independencia' ? fila.enS : fila.domina);
        aristas = (a) => ((a.origen === paso.actual && otros.has(a.destino))
          || (a.destino === paso.actual && otros.has(a.origen)) ? 'evaluacion' : undefined);
      }
      if (paso.resaltar) {
        const { tipo, vertices: elegidos } = paso.resaltar;
        const estadoElegido = tipo === 'diametro' || tipo === 'dijkstra' ? 'evaluacion' : 'encontrada';
        for (const e of elegidos) vertices.set(e, estadoElegido);
        // Centro y mediana son subgrafos inducidos (hoja del docente): se ven
        // los vértices y sus aristas, y lo demás se apaga.
        if (tipo === 'centro' || tipo === 'mediana') {
          apagarResto = true;
          const dentro = new Set(elegidos);
          // Sobre un árbol de expansión solo cuentan sus ramas.
          aristas = (a) => (dentro.has(a.origen) && dentro.has(a.destino)
            && (!config.expansion || paso.T.includes(a.nombre)) ? 'encontrada' : 'descartada');
          if (config.expansion) {
            apagarResto = false;
            const delSubgrafo = aristas;
            aristas = (a) => (delSubgrafo(a) === 'encontrada' ? 'encontrada' : undefined);
          }
        }
      }
      return { vertices, aristas, apagarResto };
    }

    // Una arista une i con j en el sentido de i a j; en un no dirigido, en
    // cualquiera.
    function unen(arista, desde, hasta, grafo) {
      if (arista.origen === desde && arista.destino === hasta) return true;
      return grafo.tipo !== dominio.grafo.TIPOS.DIRIGIDO && arista.origen === hasta && arista.destino === desde;
    }

    function crearGrafo(grafo, paso) {
      const { mapa, ancho, alto, centro: medio } = posiciones(grafo.vertices);
      const dibujo = svg('svg', {
        class: 'grafo',
        width: ancho,
        height: alto,
        viewBox: `0 0 ${ancho} ${alto}`,
        role: 'img',
        'aria-label': `Grafo ${grafo.tipo === dominio.grafo.TIPOS.DIRIGIDO ? 'dirigido' : 'no dirigido'} de ${grafo.vertices.length} vértices`
      });
      const dirigido = grafo.tipo === dominio.grafo.TIPOS.DIRIGIDO;
      const resaltado = resaltadoDelGrafo(paso, grafo);

      // Una punta por estado: el color de la punta no se hereda de la línea.
      const defs = svg('defs', {}, dibujo);
      for (const estadoPunta of ['normal', 'evaluacion', 'encontrada', 'descartada', 'rango']) {
        const marcador = svg('marker', {
          id: `grafo-punta-${estadoPunta}`,
          viewBox: '0 0 10 10', refX: 10, refY: 5,
          markerWidth: 12, markerHeight: 12, markerUnits: 'userSpaceOnUse',
          orient: 'auto-start-reverse'
        }, defs);
        svg('path', { d: 'M0,0 L10,5 L0,10 z', class: `grafo__punta grafo__punta--${estadoPunta}` }, marcador);
      }

      const PUNTA_DE = { emparejada: 'encontrada', 'del-camino': 'evaluacion', cuerda: 'rango', 'en-camino': 'evaluacion' };
      const aristas = svg('g', { class: 'grafo__aristas' }, dibujo);
      const pesos = svg('g', { class: 'grafo__pesos' }, dibujo);
      // **Dos diagonales que se cruzan a la mitad** —las del cuadrado del
      // docente, 1–4 y 2–3— ponían su rótulo en el mismo punto. Las que
      // comparten punto medio lo llevan más cerca de su origen.
      const medioRecto = (x) => {
        const a = mapa.get(x.origen);
        const b = mapa.get(x.destino);
        return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      };
      const conMedioCompartido = new Set(grafo.aristas.filter((x) => grafo.aristas.some((y) => y !== x
        && Math.hypot(medioRecto(x).x - medioRecto(y).x, medioRecto(x).y - medioRecto(y).y) < 6)));
      for (const arista of grafo.aristas) {
        const a = mapa.get(arista.origen);
        const b = mapa.get(arista.destino);
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const largo = Math.hypot(dx, dy);
        const ux = dx / largo;
        const uy = dy / largo;
        // **La ida y la vuelta se curvan**, cada una a su lado: rectas, las
        // dos flechas de 1→2 y 2→1 serían la misma raya.
        const deVuelta = dirigido && grafo.aristas.some((otra) => otra.origen === arista.destino && otra.destino === arista.origen);
        const curva = deVuelta ? 22 : 0;
        const mx = (a.x + b.x) / 2 - uy * curva;
        const my = (a.y + b.y) / 2 + ux * curva;
        // Los extremos, en el borde del círculo y apuntando hacia el control.
        const hacia = (desde, punto, separacion) => {
          const ex = punto.x - desde.x;
          const ey = punto.y - desde.y;
          const l = Math.hypot(ex, ey);
          return { x: desde.x + (ex / l) * separacion, y: desde.y + (ey / l) * separacion };
        };
        const control = { x: mx * 2 - (a.x + b.x) / 2, y: my * 2 - (a.y + b.y) / 2 };
        const p1 = hacia(a, curva ? control : b, RADIO);
        const p2 = hacia(b, curva ? control : a, RADIO + (dirigido ? 1 : 0));
        const estadoArista = resaltado.aristas(arista) || (resaltado.apagarResto ? 'descartada' : null);
        const trazo = curva ? `M${p1.x},${p1.y} Q${control.x},${control.y} ${p2.x},${p2.y}` : `M${p1.x},${p1.y} L${p2.x},${p2.y}`;
        // En el coloreado de aristas, la del paso lleva un halo naranja
        // debajo: el naranja de «en evaluación» encima taparía su color.
        const colorArista = colorDe(paso, arista.nombre, MODOS_COLOREADO.ARISTAS);
        if (paso && paso.modo === MODOS_COLOREADO.ARISTAS && paso.actual === arista.nombre) {
          svg('path', { d: trazo, class: 'grafo__arista-halo' }, aristas);
        }
        svg('path', {
          d: trazo,
          class: 'grafo__arista' + (estadoArista ? ` grafo__arista--${estadoArista}` : '')
            + (colorArista ? ` grafo__arista--color grafo__color--${colorArista}` : '')
            + papelDeAristaEnPareamiento(paso, arista.nombre) + papelDeAristaEnExpansion(paso, arista.nombre),
          // Los estados sin punta propia —los de circuitos y cortes— usan la
          // de su color.
          'marker-end': dirigido ? `url(#grafo-punta-${PUNTA_DE[estadoArista] || estadoArista || 'normal'})` : ''
        }, aristas);
        // Al lado de la mitad y hacia afuera de la curva: el peso, o en la
        // representación matricial el nombre de la arista, que es el rótulo
        // de su columna.
        const conNombre = config.nombresDeAristas;
        if (conNombre || grafo.conPesos || config.expansion) {
          const t = curva === 0 && conMedioCompartido.has(arista) ? 0.32 : 0.5;
          const lx = curva === 0 ? a.x + dx * t : mx;
          const ly = curva === 0 ? a.y + dy * t : my;
          const px = lx - uy * 13;
          const py = ly + ux * 13;
          const texto = svg('text', {
            x: px, y: py,
            class: (conNombre ? 'grafo__nombre' : 'grafo__peso') + (estadoArista ? ` grafo__peso--${estadoArista}` : ''),
            'text-anchor': 'middle', 'dominant-baseline': 'central'
          }, pesos);
          texto.textContent = conNombre ? arista.nombre + (colorArista ? ` ${colorArista}` : '') : arista.peso;
          // El árbol de expansión dice las ramas y las cuerdas por su nombre:
          // va delante del peso, en cursiva como lo escribe el docente.
          // Y con pesos, los temas que dicen el nombre —coloreado, la
          // matricial— dicen también el peso (pedido del docente, 2026-11-29:
          // que se vea la ponderación aunque el tema no la use).
          if (config.expansion || (conNombre && grafo.conPesos)) {
            texto.textContent = '';
            const nombre = svg('tspan', { class: 'grafo__nombre-en-peso' }, texto);
            nombre.textContent = arista.nombre;
            if (grafo.conPesos) texto.appendChild(document.createTextNode(` ${arista.peso}`));
            if (conNombre && colorArista) texto.appendChild(document.createTextNode(` ${colorArista}`));
          }
          if (colorArista) texto.classList.add('grafo__nombre--color', `grafo__color--${colorArista}`);
        }
      }

      const nodos = svg('g', { class: 'grafo__vertices' }, dibujo);
      for (const vertice of grafo.vertices) {
        const { x, y } = mapa.get(vertice);
        const estadoVertice = resaltado.vertices.get(vertice) || (resaltado.apagarResto ? 'descartada' : null);
        // **Coloreado: el vértice pintado de su color, con su letra al lado**
        // (opción B de las maquetas, elegida por el usuario el 2026-10-24); el
        // del paso, con un anillo naranja, y sus vecinos con uno azul.
        const colorVertice = paso && paso.modo !== MODOS_COLOREADO.ARISTAS ? colorDe(paso, vertice) : null;
        const enColoreo = config.coloreado && paso && paso.modo && paso.modo !== MODOS_COLOREADO.ARISTAS;
        const papelEnColoreo = enColoreo && paso.actual === vertice ? ' grafo__vertice--actual'
          : enColoreo && (paso.vecinos || []).includes(vertice) && paso.actual !== undefined ? ' grafo__vertice--vecino' : '';
        const grupo = svg('g', {
          class: 'grafo__vertice' + (estadoVertice ? ` grafo__vertice--${estadoVertice}` : '')
            + (colorVertice ? ` grafo__vertice--color grafo__color--${colorVertice}` : '') + papelEnColoreo
            + papelEnConjunto(paso, vertice) + papelEnPareamiento(paso, grafo, vertice) + papelEnExpansion(paso, grafo, vertice),
          'data-vertice': vertice
        }, nodos);
        svg('circle', { cx: x, cy: y, r: RADIO }, grupo);
        const texto = svg('text', { x, y, 'text-anchor': 'middle', 'dominant-baseline': 'central' }, grupo);
        texto.textContent = vertice;
        // El papel del vértice en el paso, escrito a su lado: j e i son las
        // variables de la hoja, y el color solo no se lee proyectado.
        const papel = paso && paso.j !== undefined
          ? (vertice === grafo.vertices[paso.j] ? 'j' : vertice === grafo.vertices[paso.i] ? 'i' : null)
          : null;
        // Hacia afuera del grafo, en la dirección del vértice: por dentro es
        // donde llegan las aristas.
        if (papel) {
          const dx = x - medio.x;
          const dy = y - medio.y;
          const largo = Math.hypot(dx, dy) || 1;
          const rotulo = svg('text', {
            x: x + (dx / largo) * (RADIO + 13), y: y + (dy / largo) * (RADIO + 13),
            class: `grafo__papel grafo__papel--${papel}`, 'text-anchor': 'middle', 'dominant-baseline': 'central'
          }, grupo);
          rotulo.textContent = papel;
        }
        if (colorVertice) {
          const dx = x - medio.x;
          const dy = y - medio.y;
          const largo = Math.hypot(dx, dy) || 1;
          const letraEl = svg('text', {
            x: x + (dx / largo) * (RADIO + 15), y: y + (dy / largo) * (RADIO + 15),
            class: `grafo__letra grafo__color--${colorVertice}`, 'text-anchor': 'middle', 'dominant-baseline': 'central'
          }, grupo);
          letraEl.textContent = colorVertice;
        }
      }
      return dibujo;
    }

    // Conjuntos (CLAUDE.md 5.16): S′ en verde y lo dominado en rosa, como en
    // la hoja; el vértice del paso, con el anillo naranja del coloreado.
    function papelEnConjunto(paso, vertice) {
      if (!config.conjuntos || !paso || !paso.conjunto) return '';
      const clases = [];
      if (paso.conjunto.includes(vertice)) clases.push('grafo__vertice--elegido');
      else if ((paso.dominados || []).includes(vertice)) clases.push('grafo__vertice--dominado');
      if (paso.actual === vertice) clases.push('grafo__vertice--actual');
      return clases.map((c) => ` ${c}`).join('');
    }

    // Pareamientos (CLAUDE.md 5.17): como en la hoja, M con trazo grueso y lo
    // del camino que no está en M, punteado. Los vértices saturados en verde
    // y los dos libres del camino con el anillo naranja.
    function papelDeAristaEnPareamiento(paso, nombre) {
      if (!config.pareamientos || !paso || !paso.M) return '';
      const enCamino = paso.camino && paso.camino.aristas.includes(nombre);
      if (paso.M.includes(nombre)) return ` grafo__arista--emparejada${enCamino ? ' grafo__arista--en-camino' : ''}`;
      if (paso.actual) {
        const fila = paso.tabla.find((f) => f.arista === paso.actual);
        if (fila.comparte.includes(nombre)) return ' grafo__arista--evaluacion';
      }
      return enCamino ? ' grafo__arista--del-camino' : '';
    }

    function papelEnPareamiento(paso, grafo, vertice) {
      if (!config.pareamientos || !paso || !paso.M) return '';
      const clases = [];
      const llenos = paso.saturadosHasta || [...dominio.pareamientos.saturados(grafo, paso.M)];
      if (llenos.includes(vertice)) clases.push('grafo__vertice--elegido');
      if (paso.camino && [paso.camino.vertices[0], paso.camino.vertices[paso.camino.vertices.length - 1]].includes(vertice)) {
        clases.push('grafo__vertice--actual');
      }
      return clases.map((c) => ` ${c}`).join('');
    }

    // Árbol de expansión (CLAUDE.md 5.18): el árbol con el trazo grueso verde
    // de M en los pareamientos; la arista del paso en naranja —si entra, gruesa;
    // si Kruskal la descarta, punteada, con el camino del árbol que cerraría
    // el ciclo también en naranja—; las candidatas de Prim en azul, y lo que
    // ya no puede entrar, gris punteado.
    function papelDeAristaEnExpansion(paso, nombre) {
      if (!config.expansion || !paso || !paso.T) return '';
      const enArbol = paso.T.includes(nombre);
      // Centro, bicentro y mediana: el árbol en trazo normal, para que se vea
      // lo elegido; el camino del diámetro, en naranja. Las cuerdas, apagadas.
      if (paso.conceptos) {
        if (!enArbol) return ' grafo__arista--descartada';
        if ((paso.caminoDiametro || []).includes(nombre)) return ' grafo__arista--evaluacion';
        return paso.resaltar ? '' : ' grafo__arista--emparejada';
      }
      const delPaso = paso.actual === nombre && !paso.propiedades;
      if (enArbol) {
        const resaltada = delPaso || (paso.ciclo || []).includes(nombre);
        return ` grafo__arista--emparejada${resaltada ? ' grafo__arista--en-camino' : ''}`;
      }
      if (delPaso) return ' grafo__arista--del-camino';
      if ((paso.candidatas || []).includes(nombre)) return ' grafo__arista--rango';
      // Las cuerdas, el complemento del árbol, en azul punteado.
      if ((paso.cuerdas || []).includes(nombre)) return ' grafo__arista--cuerda';
      if ((paso.descartadas || []).includes(nombre)) return ' grafo__arista--descartada';
      return '';
    }

    function papelEnExpansion(paso, grafo, vertice) {
      if (!config.expansion || !paso || !paso.T || paso.conceptos) return '';
      const clases = [];
      const tocados = paso.dentro
        || grafo.aristas.filter((a) => paso.T.includes(a.nombre)).flatMap((a) => [a.origen, a.destino]);
      if (tocados.includes(vertice)) clases.push('grafo__vertice--elegido');
      const actual = !paso.propiedades && grafo.aristas.find((a) => a.nombre === paso.actual);
      if (actual && (paso.nuevo !== undefined ? paso.nuevo === vertice : [actual.origen, actual.destino].includes(vertice))) {
        clases.push('grafo__vertice--actual');
      }
      return clases.map((c) => ` ${c}`).join('');
    }

    // La letra del color de un vértice o una arista en el paso, o nada.
    const MODOS_COLOREADO = dominio.coloreado.MODOS;
    function colorDe(paso, clave, modo) {
      if (!paso || !paso.colores || (modo && paso.modo !== modo)) return null;
      const indice = paso.colores[clave];
      return indice === undefined ? null : dominio.coloreado.COLORES[indice].letra;
    }

    const valor = (numero) => (Number.isFinite(numero) ? String(numero) : '∞');

    // La matriz de distancias, con lo que el paso está usando: la fila i en
    // azul, D_ij en naranja y lo que cambió en verde con su valor anterior
    // tachado encima, como lo corrige el docente sobre la hoja.
    function crearMatriz(grafo, paso, matriz) {
      const v = grafo.vertices;
      const tabla = document.createElement('table');
      tabla.className = 'matriz-grafo';
      const titulo = document.createElement('caption');
      titulo.className = 'matriz-grafo__titulo';
      titulo.textContent = paso && paso.tituloMatriz ? paso.tituloMatriz : paso && paso.fase === 'conceptos'
        ? 'Distancias mínimas'
        : (paso && paso.j !== undefined ? `Matriz de distancias D (j = ${v[paso.j]})` : 'Matriz de distancias D');
      tabla.appendChild(titulo);

      const enFloyd = paso && paso.j !== undefined;
      const cambiadas = new Map((enFloyd ? paso.cambiadas : []).map((c) => [`${c.fila},${c.columna}`, c.antes]));
      const filasDestacadas = filasDeConceptos(paso, grafo);

      // **Los conceptos por vértice, como columnas al final de su fila**: la
      // distancia es la suma de la fila y la excentricidad su mayor valor, y
      // escritas al lado se lee de dónde salen. Iban en una tabla aparte
      // (maqueta C), que en una ventana chica no cabía junto a todo lo demás.
      const columnas = columnasDeConceptos(paso);
      const cabecera = document.createElement('tr');
      cabecera.appendChild(document.createElement('th'));
      v.forEach((vertice, k) => {
        const th = document.createElement('th');
        th.scope = 'col';
        th.textContent = vertice;
        if (enFloyd && k === paso.j) th.className = 'matriz-grafo__cabecera--evaluacion';
        cabecera.appendChild(th);
      });
      for (const columna of columnas) {
        const th = document.createElement('th');
        th.scope = 'col';
        th.className = 'matriz-grafo__cabecera--concepto';
        th.innerHTML = `${columna.titulo}<span>${columna.ayuda}</span>`;
        cabecera.appendChild(th);
      }
      tabla.appendChild(cabecera);

      matriz.forEach((fila, i) => {
        const tr = document.createElement('tr');
        const th = document.createElement('th');
        th.scope = 'row';
        th.textContent = v[i];
        if (enFloyd && i === paso.i) th.className = 'matriz-grafo__cabecera--rango';
        tr.appendChild(th);
        fila.forEach((distancia, k) => {
          const td = document.createElement('td');
          const clases = ['matriz-grafo__celda'];
          if (i === k) clases.push('matriz-grafo__celda--diagonal');
          // Con Dijkstra desde cada vértice, las filas que faltan van vacías.
          if (distancia === null) clases.push('matriz-grafo__celda--pendiente');
          else if (!Number.isFinite(distancia)) clases.push('matriz-grafo__celda--infinita');
          const clave = `${i},${k}`;
          if (enFloyd) {
            if (cambiadas.has(clave)) clases.push('matriz-grafo__celda--cambio');
            else if (i === paso.i && k === paso.j) clases.push('matriz-grafo__celda--operando');
            else if (i === paso.i) clases.push('matriz-grafo__celda--fila');
          } else if (filasDestacadas.has(i)) {
            clases.push(`matriz-grafo__celda--${filasDestacadas.get(i)}`);
          }
          td.className = clases.join(' ');
          if (cambiadas.has(clave)) {
            const antes = document.createElement('span');
            antes.className = 'matriz-grafo__antes';
            antes.textContent = valor(cambiadas.get(clave));
            td.appendChild(antes);
          }
          td.appendChild(document.createTextNode(distancia === null ? '' : valor(distancia)));
          tr.appendChild(td);
        });
        for (const columna of columnas) {
          const td = document.createElement('td');
          td.className = 'matriz-grafo__concepto'
            + (filasDestacadas.has(i) ? ` matriz-grafo__concepto--${filasDestacadas.get(i)}` : '');
          td.textContent = columna.valores[i];
          tr.appendChild(td);
        }
        tabla.appendChild(tr);
      });
      return tabla;
    }

    function columnasDeConceptos(paso) {
      if (!paso || !paso.conceptos) return [];
      const c = paso.conceptos;
      const columnas = [];
      // Sin la regla debajo del título (sin definiciones, 2026-11-28).
      if (c.mostrar.includes('distancia')) columnas.push({ titulo: 'Distancia', ayuda: '', valores: c.distancias });
      if (c.mostrar.includes('excentricidad')) columnas.push({ titulo: 'Excentr.', ayuda: '', valores: c.excentricidades });
      return columnas;
    }

    // Las filas que un concepto elige, con su color.
    function filasDeConceptos(paso, grafo) {
      const filas = new Map();
      if (!paso || !paso.resaltar) return filas;
      // La fila que llena Dijkstra va en naranja, como el diámetro.
      const estadoFila = paso.resaltar.tipo === 'diametro' || paso.resaltar.tipo === 'dijkstra' ? 'evaluacion' : 'encontrada';
      for (const vertice of paso.resaltar.vertices) filas.set(grafo.vertices.indexOf(vertice), estadoFila);
      return filas;
    }

    // ── Representación matricial (CLAUDE.md 5.13) ──────────────────────────
    // La matriz y, debajo, su estructura de adyacencia, llenándose una fila
    // por paso (maqueta A, elegida por el usuario el 2026-10-23): son la
    // misma información escrita de dos formas, y se ve al llenarse juntas.
    const valorConSigno = (v) => (v < 0 ? `−${-v}` : String(v));

    function crearMatrizRepresentacion(r, paso) {
      const llenas = paso ? paso.filasLlenas : 0;
      const actual = paso && paso.filaActual !== undefined ? paso.filaActual : null;
      const tabla = document.createElement('table');
      tabla.className = 'matriz-grafo matriz-grafo--representacion';
      const titulo = document.createElement('caption');
      titulo.className = 'matriz-grafo__titulo';
      titulo.textContent = r.titulo || (config.tituloRepresentacion ? config.tituloRepresentacion(r) : '');
      tabla.appendChild(titulo);
      const cabecera = document.createElement('tr');
      cabecera.appendChild(document.createElement('th'));
      r.columnas.forEach((columna, k) => {
        const th = document.createElement('th');
        th.scope = 'col';
        th.textContent = columna.etiqueta;
        if (actual !== null && r.valores[actual][k] !== 0) th.className = 'matriz-grafo__cabecera--evaluacion';
        cabecera.appendChild(th);
      });
      tabla.appendChild(cabecera);
      // Columnas después de las aristas que dicen algo de la fila: en los
      // pareamientos, si es maximal, máximo o perfecto.
      for (const extra of r.extras || []) {
        const th = document.createElement('th');
        th.scope = 'col';
        th.className = 'matriz-grafo__cabecera--extra';
        th.textContent = extra.etiqueta;
        cabecera.appendChild(th);
      }
      r.filas.forEach((fila, i) => {
        const tr = document.createElement('tr');
        const th = document.createElement('th');
        th.scope = 'row';
        th.textContent = fila.etiqueta;
        if (i === actual) th.className = 'matriz-grafo__cabecera--rango';
        tr.appendChild(th);
        tr.dataset.fila = String(i);
        r.valores[i].forEach((v) => {
          const td = document.createElement('td');
          const clases = ['matriz-grafo__celda'];
          if (i >= llenas) {
            clases.push('matriz-grafo__celda--pendiente');
          } else {
            if (i === actual) clases.push(v !== 0 ? 'matriz-grafo__celda--operando' : 'matriz-grafo__celda--fila');
            td.textContent = valorConSigno(v);
          }
          td.className = clases.join(' ');
          tr.appendChild(td);
        });
        for (const extra of r.extras || []) {
          const td = document.createElement('td');
          td.className = 'matriz-grafo__extra';
          // Con `etiquetas`, el valor va en una etiqueta de su clase
          // (pareamientos: maximal, máximo, perfecto); vacío, una raya.
          const valor = i < llenas ? extra.valores[i] : null;
          if (valor && extra.etiquetas) {
            const etiqueta = document.createElement('span');
            etiqueta.className = `matriz-grafo__etiqueta matriz-grafo__etiqueta--${valor === 'máximo' ? 'maximo' : valor}`;
            etiqueta.textContent = valor;
            td.appendChild(etiqueta);
          } else if (valor !== null) {
            td.textContent = valor || (extra.etiquetas ? '—' : '');
          }
          tr.appendChild(td);
        }
        tabla.appendChild(tr);
      });
      return tabla;
    }

    // **Revisar cada fila al terminar** (pedido del usuario, 2026-11-28): con
    // la matriz completa, un clic en una fila —o ↑ ↓— dibuja en el grafo ese
    // circuito, corte o pareamiento, sin mover el paso; otro clic en la misma
    // vuelve a la vista final. Vale para el paso que se está viendo: al
    // cambiar de paso, se olvida.
    const revision = { paso: null, fila: null };
    const terminado = (paso) => Boolean(paso && paso.marcasPorFila && paso.filasLlenas === paso.total);
    function conRevision(paso) {
      if (!terminado(paso) || revision.paso !== paso || revision.fila === null) return paso;
      return { ...paso, marcas: paso.marcasPorFila[revision.fila], filaActual: revision.fila };
    }

    // La matriz por filas, con su estructura de adyacencia si la lleva, y lo
    // que hace falta para revisarla.
    function crearColumnaDeFilas(paso, redibujar) {
      const visto = conRevision(paso);
      const columna = document.createElement('div');
      columna.className = 'estructura-grafo__columna circuitos-columna';
      const matrices = document.createElement('div');
      matrices.className = 'circuitos-matrices';
      const matriz = crearMatrizRepresentacion(paso.representacion, visto);
      matrices.appendChild(matriz);
      if (paso.porVertices) {
        const porVertices = crearMatrizRepresentacion(paso.porVertices, visto);
        porVertices.classList.add('matriz-grafo--por-vertices');
        matrices.appendChild(porVertices);
      }
      columna.appendChild(matrices);
      if (!paso.representacion.sinEstructura) columna.appendChild(crearEstructuraDeAdyacencia(paso.representacion, visto));
      if (terminado(paso)) {
        matriz.classList.add('matriz-grafo--revisable');
        matriz.tabIndex = 0;
        matriz.setAttribute('aria-label', `${paso.representacion.titulo}: clic en una fila, o flechas, para verla en el grafo`);
        const elegir = (fila) => {
          revision.paso = paso;
          revision.fila = fila;
          redibujar();
          // El panel del cálculo acompaña: dice la fila elegida, o vuelve a
          // la última (pedido del usuario, 2026-11-28).
          if (dom.calculo && paso.calculoPorFila) {
            dom.calculo.actualizar(fila === null ? paso.calculo : paso.calculoPorFila[fila], null, paso.tituloCalculo);
          }
          // Y el aviso también.
          if (paso.mensajePorFila && dom.avisarRevision) {
            if (fila === null) dom.volverAlAviso();
            else dom.avisarRevision(paso.mensajePorFila[fila]);
          }
          const nueva = dom.estructuraEl.querySelector('.matriz-grafo--revisable');
          if (nueva) nueva.focus({ preventScroll: true });
        };
        matriz.addEventListener('click', (evento) => {
          const tr = evento.target.closest('tr[data-fila]');
          if (!tr) return;
          const fila = Number(tr.dataset.fila);
          elegir(revision.paso === paso && revision.fila === fila ? null : fila);
        });
        matriz.addEventListener('keydown', (evento) => {
          const paso_ = { ArrowDown: 1, ArrowUp: -1 }[evento.key];
          if (!paso_) return;
          evento.preventDefault();
          const actual = revision.paso === paso && revision.fila !== null ? revision.fila : (paso_ > 0 ? -1 : paso.total);
          elegir(Math.max(0, Math.min(paso.total - 1, actual + paso_)));
        });
        // Dicho en el título de la matriz y no en un renglón aparte, que
        // ocupaba su propia columna (visto por el usuario, 2026-11-28).
        const titulo = matriz.querySelector('caption');
        if (titulo) {
          const pista = document.createElement('span');
          pista.className = 'circuitos-pista';
          pista.textContent = ' · clic en una fila para verla';
          titulo.appendChild(pista);
        }
      }
      return columna;
    }

    // La estructura de adyacencia: un arreglo principal —las filas— y de cada
    // una, enlazados, los que llevan 1 o −1 en su fila (el −1 con su signo).
    function crearEstructuraDeAdyacencia(r, paso) {
      const llenas = paso ? paso.filasLlenas : 0;
      const actual = paso && paso.filaActual !== undefined ? paso.filaActual : null;
      const tabla = document.createElement('table');
      tabla.className = 'adyacencia-grafo';
      const titulo = document.createElement('caption');
      titulo.className = 'matriz-grafo__titulo';
      titulo.textContent = 'Estructura de adyacencia';
      tabla.appendChild(titulo);
      r.filas.forEach((fila, i) => {
        const tr = document.createElement('tr');
        if (i === actual) tr.className = 'adyacencia-grafo__fila--actual';
        const th = document.createElement('th');
        th.scope = 'row';
        th.textContent = fila.etiqueta;
        tr.appendChild(th);
        const td = document.createElement('td');
        if (i < llenas) {
          r.valores[i].forEach((v, k) => {
            if (v === 0) return;
            const nodo = document.createElement('span');
            nodo.className = 'adyacencia-grafo__nodo' + (v < 0 ? ' adyacencia-grafo__nodo--negativo' : '');
            const caja = document.createElement('span');
            caja.className = 'adyacencia-grafo__caja';
            caja.textContent = (v < 0 ? '−' : '') + r.columnas[k].etiqueta;
            nodo.appendChild(caja);
            td.appendChild(nodo);
          });
        }
        tr.appendChild(td);
        tabla.appendChild(tr);
      });
      return tabla;
    }

    // ── Coloreado (CLAUDE.md 5.14) ─────────────────────────────────────────
    // La tabla en orden, como la lista del docente: «V3 → color Azul → es
    // adyacente con V1 y V2». Las filas que faltan se ven vacías.
    function pastilla(indice) {
      const color = dominio.coloreado.COLORES[indice];
      const el = document.createElement('span');
      el.className = 'coloreo-tabla__color';
      el.innerHTML = `<span class="coloreo-pastilla grafo__color--${color.letra}">${color.letra}</span> ${color.nombre}`;
      return el;
    }

    function crearTablaDeColoreo(paso) {
      const deAristas = paso.modo === MODOS_COLOREADO.ARISTAS;
      const tabla = document.createElement('table');
      tabla.className = 'coloreo-tabla';
      tabla.innerHTML = `<caption class="matriz-grafo__titulo">Coloreado en orden (R, N, A, V)</caption>
        <tr><th scope="col">${deAristas ? 'Arista' : 'Vértice'}</th><th scope="col">${deAristas ? 'Vecinas ya coloreadas' : 'Vecinos ya coloreados'}</th><th scope="col">Color</th></tr>`;
      paso.tabla.forEach((fila, i) => {
        const tr = document.createElement('tr');
        if (paso.actual === fila.clave) tr.className = 'coloreo-tabla__fila--actual';
        const llena = i < paso.filasLlenas;
        tr.innerHTML = `<td>${fila.clave}</td><td>${llena ? fila.vecinos : ''}</td><td></td>`;
        // Con el coloreado de χ colores, la columna dice el de ese coloreado.
        if (llena) tr.lastElementChild.appendChild(pastilla(paso.optimo ? paso.colores[fila.clave] : fila.color));
        tabla.appendChild(tr);
      });
      return tabla;
    }

    // El polinomio: la tabla de cᵢ y, al sumar, la fórmula.
    function crearTablaDelPolinomio(paso) {
      const tabla = document.createElement('table');
      tabla.className = 'coloreo-tabla';
      tabla.innerHTML = `<caption class="matriz-grafo__titulo">Formas de colorear con exactamente i colores</caption>
        <tr><th scope="col">i</th><th scope="col">cᵢ</th><th scope="col">C(λ, i)</th><th scope="col">cᵢ · C(λ, i)</th></tr>`;
      const caida = (i) => Array.from({ length: i }, (_, k) => (k === 0 ? 'λ' : `(λ−${k})`)).join('');
      paso.tabla.forEach((fila, k) => {
        const tr = document.createElement('tr');
        if (k === paso.filasLlenas - 1 && !paso.polinomio) tr.className = 'coloreo-tabla__fila--actual';
        const llena = k < paso.filasLlenas;
        const termino = fila.ci === 0 ? '0' : `${fila.mi === 1 ? '' : `${fila.mi} · `}${caida(fila.i)}`;
        tr.innerHTML = `<td>${fila.i}</td><td>${llena ? fila.ci : ''}</td><td>${caida(fila.i)}${fila.i > 1 ? `/${fila.i}!` : ''}</td><td>${llena ? termino : ''}</td>`;
        tabla.appendChild(tr);
      });
      return tabla;
    }

    function crearFormula(polinomio) {
      const tarjeta = document.createElement('div');
      tarjeta.className = 'coloreo-formula';
      for (const linea of [polinomio.suma, polinomio.factorizado, polinomio.expandido, polinomio.evaluado].filter(Boolean)) {
        const p = document.createElement('p');
        p.textContent = linea;
        if (linea === polinomio.evaluado) p.className = 'coloreo-formula__resultado';
        tarjeta.appendChild(p);
      }
      return tarjeta;
    }

    // ── Dijkstra y Bellman (CLAUDE.md 5.20) ───────────────────────────────
    // Junto a cada vértice, lo que el docente escribe a su lado: la etiqueta
    // [d, n], el número de la función ordinal o su λ. Hacia afuera del grafo,
    // que por dentro es donde llegan las aristas, y el dibujo crece lo que
    // haga falta para abarcarlas.
    const ANCHO_LETRA = 9.2;
    function agregarEtiquetas(dibujo, grafo, paso) {
      const { mapa, ancho, alto, centro } = posiciones(grafo.vertices);
      const caja = { x0: 0, y0: 0, x1: ancho, y1: alto };
      for (const [vertice, { texto, clase }] of Object.entries(paso.etiquetas)) {
        const { x, y } = mapa.get(vertice);
        const dx = x - centro.x;
        const dy = y - centro.y;
        const largo = Math.hypot(dx, dy) || 1;
        const px = x + (dx / largo) * (RADIO + 8);
        const py = y + (dy / largo) * (RADIO + 15);
        const ancla = dx / largo > 0.3 ? 'start' : dx / largo < -0.3 ? 'end' : 'middle';
        svg('text', {
          x: px, y: py, class: `grafo__etiqueta grafo__etiqueta--${clase}`, 'data-de': vertice,
          'text-anchor': ancla, 'dominant-baseline': 'central'
        }, dibujo).textContent = texto;
        const w = texto.length * ANCHO_LETRA;
        const desde = ancla === 'start' ? px : ancla === 'end' ? px - w : px - w / 2;
        caja.x0 = Math.min(caja.x0, desde - 4);
        caja.x1 = Math.max(caja.x1, desde + w + 4);
        caja.y0 = Math.min(caja.y0, py - 14);
        caja.y1 = Math.max(caja.y1, py + 14);
      }
      dibujo.setAttribute('viewBox', `${caja.x0} ${caja.y0} ${caja.x1 - caja.x0} ${caja.y1 - caja.y0}`);
      dibujo.setAttribute('width', caja.x1 - caja.x0);
      dibujo.setAttribute('height', caja.y1 - caja.y0);
      return dibujo;
    }

    function crearTablaDeCaminos({ cabecera, filas }) {
      const tabla = document.createElement('table');
      tabla.className = 'coloreo-tabla caminos-tabla';
      const encabezado = document.createElement('tr');
      for (const texto of cabecera) {
        const th = document.createElement('th');
        th.scope = 'col';
        th.textContent = texto;
        encabezado.appendChild(th);
      }
      tabla.appendChild(encabezado);
      for (const fila of filas) {
        const tr = document.createElement('tr');
        if (fila.actual) tr.className = 'coloreo-tabla__fila--actual';
        for (const celda of fila.celdas) {
          const td = document.createElement('td');
          if (!Array.isArray(celda)) td.textContent = celda;
          else {
            for (const e of celda) {
              const el = document.createElement(e.tachada ? 's' : 'span');
              el.className = `caminos-etiqueta caminos-etiqueta--${e.tachada ? 'tachada' : e.clase}`;
              el.textContent = e.texto + (e.clase === 'permanente' && !e.tachada ? '*' : '');
              td.appendChild(el);
            }
          }
          tr.appendChild(td);
        }
        tabla.appendChild(tr);
      }
      return tabla;
    }

    function crearRuta(paso) {
      const tarjeta = document.createElement('div');
      tarjeta.className = 'coloreo-formula';
      const renglones = paso.ruta
        ? [`Ruta: ${paso.ruta.join(' → ')}`, `d(${paso.inicio}, ${paso.fin}) = ${paso.suma}${paso.distancia}`]
        : [`De ${paso.inicio} a ${paso.fin} no hay camino`];
      renglones.forEach((texto, i) => {
        const p = document.createElement('p');
        p.textContent = texto;
        if (i === 1) p.className = 'coloreo-formula__resultado';
        tarjeta.appendChild(p);
      });
      return tarjeta;
    }

    function renderizarCaminos(paso) {
      const grafo = grafoDeLaEstructura();
      dom.estructuraEl.className = 'estructura-grafo';
      dom.estructuraEl.removeAttribute('style');
      dom.estructuraEl.innerHTML = '';
      if (!grafo) return;
      const dibujo = crearGrafo(grafo, paso);
      dom.estructuraEl.appendChild(dibujo);
      if (paso && paso.caminos) {
        agregarEtiquetas(dibujo, grafo, paso);
        const columna = document.createElement('div');
        columna.className = 'estructura-grafo__columna';
        columna.appendChild(crearTablaDeCaminos(paso.tabla));
        if (paso.ruta !== undefined) columna.appendChild(crearRuta(paso));
        dom.estructuraEl.appendChild(columna);
      }
      ajustarGrafo();
    }

    // ── Operaciones entre grafos (CLAUDE.md 5.15) ─────────────────────────
    // Los dos operandos chicos a la izquierda, con el símbolo entre ellos, y
    // el resultado en una cuadrícula: una fila por vértice de G₁ y una
    // columna por vértice de G₂ (maquetas aprobadas el 2026-10-26). G₁ va en
    // vertical y G₂ en horizontal, como las filas y las columnas.
    const operaciones = dominio.operaciones;
    const combinaciones = dominio.combinaciones;
    const libres = window.CC2.vista.dibujos.grafosLibres({ svg, trazoEntre, abarcarCurvas, posiciones });
    const envolventes = window.CC2.vista.dibujos.envolventes({ svg, crearConjuntos: libres.crearConjuntos });
    function operandosDeLaEstructura() {
      // El tema los lee con su tipo (2026-11-29).
      if (config.operandosDe) return config.operandosDe(estado.estructura);
      const p = (estado.estructura && estado.estructura.parametros) || {};
      if (combinaciones.es(p.operacion)) {
        const a = combinaciones.leer(p.aristas1, 'G₁');
        const b = combinaciones.leer(p.aristas2, 'G₂');
        return a.valido && b.valido ? { g1: a.grafo, g2: b.grafo, operacion: p.operacion } : null;
      }
      const g1 = operaciones.leerOperando(p.aristas1, 'G₁');
      const g2 = operaciones.leerOperando(p.aristas2, 'G₂');
      return g1.valido && g2.valido ? { g1: g1.grafo, g2: g2.grafo, operacion: p.operacion } : null;
    }

    // Una arista recta, salvo que pase por encima de otro vértice: entonces
    // se curva hacia afuera de la figura, más cuanto más larga —en la misma
    // columna, la de 1 a 3 y la de 1 a 4 no quedan encimadas—, y nunca hasta
    // meterse en la columna de al lado. Devuelve el trazo y el punto más
    // salido de la curva, que el dibujo tiene que abarcar.
    const CURVA_MAXIMA = 44;
    // Tapa el que queda a menos de `holgura`: el radio del vértice, y un poco.
    function trazoEntre(a, b, otros, medio, holgura = 22) {
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const largo = Math.hypot(dx, dy);
      const tapa = otros.some((o) => {
        if (o === a || o === b) return false;
        const t = ((o.x - a.x) * dx + (o.y - a.y) * dy) / (largo * largo);
        if (t <= 0 || t >= 1) return false;
        return Math.hypot(a.x + t * dx - o.x, a.y + t * dy - o.y) < holgura;
      });
      if (!tapa) return { d: `M${a.x},${a.y} L${b.x},${b.y}`, pico: null };
      const mx = (a.x + b.x) / 2;
      const my = (a.y + b.y) / 2;
      let nx = -dy / largo;
      let ny = dx / largo;
      if ((mx - medio.x) * nx + (my - medio.y) * ny < 0) { nx = -nx; ny = -ny; }
      const curva = Math.min(CURVA_MAXIMA, 10 + largo * 0.12);
      return {
        d: `M${a.x},${a.y} Q${mx + nx * curva * 2},${my + ny * curva * 2} ${b.x},${b.y}`,
        pico: { x: mx + nx * curva, y: my + ny * curva }
      };
    }

    // El dibujo crece lo que salgan las curvas: dibujadas fuera de su caja,
    // `ajustarGrafo` no las medía y quedaban recortadas.
    function abarcarCurvas(dibujo, ancho, alto, picos) {
      const holgura = 6;
      const x0 = Math.min(0, ...picos.map((p) => p.x - holgura));
      const y0 = Math.min(0, ...picos.map((p) => p.y - holgura));
      const x1 = Math.max(ancho, ...picos.map((p) => p.x + holgura));
      const y1 = Math.max(alto, ...picos.map((p) => p.y + holgura));
      dibujo.setAttribute('viewBox', `${x0} ${y0} ${x1 - x0} ${y1 - y0}`);
      dibujo.setAttribute('width', x1 - x0);
      dibujo.setAttribute('height', y1 - y0);
    }

    const juntas = (lista, a, b) => lista.some(([p, q]) => (p === a && q === b) || (p === b && q === a));

    // Un operando: G₁ hacia abajo, G₂ hacia la derecha. Lo que el paso usa
    // de él, resaltado: el vértice que se fija en azul, las aristas en naranja.
    // `deOperando`, al terminar: sus aristas en el color del operando, como
    // las que salen de ellas en el resultado.
    // **Flechas y pesos en los productos** (2026-11-29). Las puntas van en el
    // borde de lo que tocan —círculo o pastilla—: `borde(dx, dy)` dice a qué
    // distancia del centro, en esa dirección, está ese borde.
    function puntasDe(dibujo) {
      const defs = svg('defs', {}, dibujo);
      for (const estado of ['normal', 'evaluacion']) {
        const marcador = svg('marker', {
          id: `op-punta-${estado}`, viewBox: '0 0 10 10', refX: 10, refY: 5,
          markerWidth: 11, markerHeight: 11, markerUnits: 'userSpaceOnUse', orient: 'auto-start-reverse'
        }, defs);
        svg('path', { d: 'M0,0 L10,5 L0,10 z', class: `grafo__punta grafo__punta--${estado}` }, marcador);
      }
    }
    function trazoConFlecha(a, b, pico, bordeA, bordeB) {
      const control = pico ? { x: 2 * pico.x - (a.x + b.x) / 2, y: 2 * pico.y - (a.y + b.y) / 2 } : null;
      const recortar = (desde, hacia, borde) => {
        const dx = hacia.x - desde.x;
        const dy = hacia.y - desde.y;
        const l = Math.hypot(dx, dy) || 1;
        const r = borde(dx / l, dy / l);
        return { x: desde.x + (dx / l) * r, y: desde.y + (dy / l) * r };
      };
      const p1 = recortar(a, control || b, bordeA);
      const p2 = recortar(b, control || a, bordeB);
      return control ? `M${p1.x},${p1.y} Q${control.x},${control.y} ${p2.x},${p2.y}` : `M${p1.x},${p1.y} L${p2.x},${p2.y}`;
    }
    function rotularPeso(capa, a, b, pico, peso, clase = '') {
      const donde = pico || { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      const l = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      svg('text', {
        x: donde.x - ((b.y - a.y) / l) * 10, y: donde.y + ((b.x - a.x) / l) * 10,
        class: 'grafo__peso' + clase, 'text-anchor': 'middle', 'dominant-baseline': 'central'
      }, capa).textContent = peso;
    }

    function crearOperando(grafo, titulo, horizontal, usa, deOperando = null) {
      const PASO_OPERANDO = 78;
      const n = grafo.vertices.length;
      const ancho = horizontal ? 2 * MARGEN + (n - 1) * PASO_OPERANDO : 2 * MARGEN + 20;
      const alto = horizontal ? 2 * MARGEN + 20 : 2 * MARGEN + 20 + (n - 1) * PASO_OPERANDO;
      const posicion = (i) => (horizontal
        ? { x: MARGEN + i * PASO_OPERANDO, y: MARGEN + 20 }
        : { x: MARGEN + 10, y: MARGEN + 20 + i * PASO_OPERANDO });
      const mapa = new Map(grafo.vertices.map((v, i) => [v, posicion(i)]));
      const medio = { x: ancho / 2, y: alto / 2 + (horizontal ? -40 : 0) };
      const dibujo = svg('svg', {
        class: 'grafo grafo--operando', width: ancho, height: alto, viewBox: `0 0 ${ancho} ${alto}`,
        role: 'img', 'aria-label': `${titulo}: ${n} vértices, ${grafo.aristas.length} aristas`
      });
      svg('text', { x: 4, y: 16, class: 'grafo__titulo' }, dibujo).textContent = titulo;
      if (grafo.dirigido) puntasDe(dibujo);
      const lineas = svg('g', { class: 'grafo__aristas' }, dibujo);
      const rotulos = svg('g', { class: 'grafo__pesos' }, dibujo);
      const picos = [];
      for (const [p, q] of grafo.aristas) {
        const usada = usa && juntas(usa.aristas, p, q);
        const a = mapa.get(p);
        const b = mapa.get(q);
        let { d, pico } = trazoEntre(a, b, [...mapa.values()], medio);
        if (pico) picos.push(pico);
        if (grafo.dirigido) d = trazoConFlecha(a, b, pico, () => 20, () => 21);
        svg('path', {
          d,
          class: 'grafo__arista' + (usada ? ' grafo__arista--evaluacion' : '') + (deOperando ? ` grafo__arista--de-${deOperando}` : ''),
          'marker-end': grafo.dirigido ? `url(#op-punta-${usada ? 'evaluacion' : 'normal'})` : ''
        }, lineas);
        if (grafo.pesos) rotularPeso(rotulos, a, b, pico, grafo.pesos[operaciones.claveDeArista([p, q], grafo.dirigido)]);
      }
      abarcarCurvas(dibujo, ancho, alto, picos);
      const nodos = svg('g', { class: 'grafo__vertices' }, dibujo);
      for (const v of grafo.vertices) {
        const { x, y } = mapa.get(v);
        const fijo = usa && usa.vertices.includes(v);
        const grupo = svg('g', { class: 'grafo__vertice' + (fijo ? ' grafo__vertice--rango' : ''), 'data-vertice': v }, nodos);
        svg('circle', { cx: x, cy: y, r: 20 }, grupo);
        svg('text', { x, y, 'text-anchor': 'middle', 'dominant-baseline': 'central' }, grupo).textContent = v;
      }
      return dibujo;
    }

    function crearOperandos({ g1, g2, operacion }, usa, pintar = false) {
      const caja = document.createElement('div');
      caja.className = 'operacion-grafos__operandos';
      const simbolo = document.createElement('span');
      simbolo.className = 'operacion-grafos__simbolo'
        + (operacion === operaciones.OPERACIONES.COMPOSICION ? ' operacion-grafos__simbolo--largo' : '');
      simbolo.textContent = { cartesiano: '×', tensorial: '⊗', composicion: 'G₁[G₂]' }[operacion] || '';
      if (g1) caja.appendChild(crearOperando(g1, 'G₁', false, usa && usa.g1, pintar ? 'g1' : null));
      caja.appendChild(simbolo);
      if (g2) caja.appendChild(crearOperando(g2, 'G₂', true, usa && usa.g2, pintar ? 'g2' : null));
      return caja;
    }

    // El resultado: los pares en pastillas, las aristas hechas, en naranja
    // las de este paso y punteadas las que faltan. Las filas y las columnas
    // llevan su vértice escrito al borde, que es como las nombra el aviso.
    function crearResultado(paso) {
      const { g1, g2 } = paso;
      const etiqueta = ([u, v]) => operaciones.par(u, v);
      const anchoPastilla = Math.max(...paso.resultado.vertices.map((p) => 18 + 9.5 * etiqueta(p).length));
      const columna = anchoPastilla + 64;
      const fila = 96;
      const izquierda = MARGEN + 24 + anchoPastilla / 2;
      const arriba = MARGEN + 44;
      const ancho = izquierda + (g2.vertices.length - 1) * columna + anchoPastilla / 2 + MARGEN;
      const alto = arriba + (g1.vertices.length - 1) * fila + 18 + MARGEN;
      const posicion = ([u, v]) => ({ x: izquierda + g2.vertices.indexOf(v) * columna, y: arriba + g1.vertices.indexOf(u) * fila });
      const mapa = new Map(paso.resultado.vertices.map((p) => [etiqueta(p), posicion(p)]));
      const medio = { x: (izquierda + ancho - MARGEN) / 2, y: (arriba + alto - MARGEN) / 2 };
      const simbolo = window.CC2.algoritmos.operaciones.SIMBOLOS[paso.operacion];
      const dibujo = svg('svg', {
        class: 'grafo grafo--resultado', width: ancho, height: alto, viewBox: `0 0 ${ancho} ${alto}`,
        role: 'img', 'aria-label': `${simbolo}: ${mapa.size} vértices, ${paso.hechas} aristas`
      });
      svg('text', { x: 4, y: 16, class: 'grafo__titulo' }, dibujo).textContent = simbolo;
      g2.vertices.forEach((v, k) => {
        svg('text', { x: izquierda + k * columna, y: arriba - 34, class: 'grafo__rotulo', 'text-anchor': 'middle' }, dibujo).textContent = v;
      });
      g1.vertices.forEach((u, k) => {
        svg('text', { x: 12, y: arriba + k * fila, class: 'grafo__rotulo', 'dominant-baseline': 'central' }, dibujo).textContent = u;
      });
      const otros = [...mapa.values()];
      const dirigido = Boolean(paso.resultado.dirigido);
      if (dirigido) puntasDe(dibujo);
      const lineas = svg('g', { class: 'grafo__aristas' }, dibujo);
      const rotulos = svg('g', { class: 'grafo__pesos' }, dibujo);
      // El borde de la pastilla: medio ancho por los lados, 18 arriba y abajo.
      const pastilla = (ux, uy) => Math.min(Math.abs(ux) > 1e-6 ? (anchoPastilla / 2) / Math.abs(ux) : Infinity, Math.abs(uy) > 1e-6 ? 18 / Math.abs(uy) : Infinity) + 1;
      // Primero las que faltan, debajo de todo; las nuevas, encima.
      const orden = paso.resultado.aristas.map((a, i) => ({ a, i }))
        .sort((x, y) => rango(x.i) - rango(y.i));
      function rango(i) {
        return i >= paso.hechas ? 0 : i >= paso.nuevasDesde ? 2 : 1;
      }
      const picos = [];
      const pintar = seColorea(paso);
      for (const { a: [p, q], i } of orden) {
        const estadoArista = i >= paso.hechas ? 'pendiente' : i >= paso.nuevasDesde ? 'evaluacion' : null;
        const origen = pintar ? paso.resultado.origenes[i] : null;
        const a = mapa.get(etiqueta(p));
        const b = mapa.get(etiqueta(q));
        let { d, pico } = trazoEntre(a, b, otros, medio);
        if (pico) picos.push(pico);
        if (dirigido) d = trazoConFlecha(a, b, pico, pastilla, pastilla);
        svg('path', {
          d,
          class: 'grafo__arista' + (estadoArista ? ` grafo__arista--${estadoArista}` : '') + (origen ? ` grafo__arista--de-${origen}` : ''),
          'marker-end': dirigido && estadoArista !== 'pendiente' ? `url(#op-punta-${estadoArista === 'evaluacion' ? 'evaluacion' : 'normal'})` : ''
        }, lineas);
        // El peso, solo de las que ya están.
        if (paso.resultado.pesos && estadoArista !== 'pendiente') {
          rotularPeso(rotulos, a, b, pico, paso.resultado.pesos[i], estadoArista ? ` grafo__peso--${estadoArista}` : '');
        }
      }
      abarcarCurvas(dibujo, ancho, alto, picos);
      const resaltados = new Set((paso.paresResaltados || []).map(etiqueta));
      const nodos = svg('g', { class: 'grafo__vertices' }, dibujo);
      for (const [texto, { x, y }] of mapa) {
        const grupo = svg('g', {
          class: 'operacion-grafos__par' + (resaltados.has(texto) ? ' operacion-grafos__par--evaluacion' : ''),
          'data-par': texto
        }, nodos);
        svg('rect', { x: x - anchoPastilla / 2, y: y - 18, width: anchoPastilla, height: 36, rx: 18 }, grupo);
        svg('text', { x, y, 'text-anchor': 'middle', 'dominant-baseline': 'central' }, grupo).textContent = texto;
      }
      return dibujo;
    }

    // Se pinta por operando al terminar, salvo el tensorial, donde cada
    // arista sale de una de G₁ y una de G₂ a la vez.
    const seColorea = (paso) => Boolean(paso && paso.cuenta && paso.resultado.origenes
      && paso.resultado.origenes.some(Boolean));

    // La leyenda de los dos colores, con una muestra del trazo.
    function crearLeyenda(paso) {
      const leyenda = document.createElement('p');
      leyenda.className = 'operacion-grafos__leyenda';
      const textos = {
        g2: 'Aristas de G₂ (u fijo)',
        g1: paso.operacion === operaciones.OPERACIONES.COMPOSICION ? 'De cada arista de G₁: fila con fila' : 'Aristas de G₁ (v fijo)'
      };
      for (const origen of ['g2', 'g1']) {
        const item = document.createElement('span');
        const muestra = svg('svg', { width: 34, height: 10, 'aria-hidden': 'true' });
        svg('path', { d: 'M2,5 L32,5', class: `grafo__arista grafo__arista--de-${origen}` }, muestra);
        item.append(muestra, textos[origen]);
        leyenda.appendChild(item);
      }
      return leyenda;
    }

    // Al terminar, la cuenta: |V| y |A| con su fórmula y sus números. Los
    // dos términos de |A| van en el color de su operando: el primero cuenta
    // las copias de G₂, el segundo lo que sale de G₁.
    function crearCuenta(paso) {
      const tarjeta = document.createElement('div');
      tarjeta.className = 'coloreo-formula';
      const n1 = paso.g1.vertices.length;
      const n2 = paso.g2.vertices.length;
      const c = paso.cuenta;
      for (const [texto, clase] of [
        [`|V| = |V₁| · |V₂| = ${n1} · ${n2} = ${n1 * n2}`, ''],
        [null, 'coloreo-formula__resultado']
      ]) {
        const p = document.createElement('p');
        if (texto) p.textContent = texto;
        else p.append('|A| = ', ...terminos(c.formula, seColorea(paso)), ' = ', ...terminos(c.numeros, seColorea(paso)), ` = ${c.valor}`);
        if (clase) p.className = clase;
        tarjeta.appendChild(p);
      }
      return tarjeta;
    }

    // «a + b» con a en el color de G₂ y b en el de G₁.
    function terminos(texto, pintar) {
      const partes = texto.split(' + ');
      if (!pintar || partes.length !== 2) return [texto];
      const tramo = (contenido, origen) => {
        const el = document.createElement('span');
        el.className = `operacion-grafos__termino--${origen}`;
        el.textContent = contenido;
        return el;
      };
      return [tramo(partes[0], 'g2'), ' + ', tramo(partes[1], 'g1')];
    }

    function renderizarOperacion(paso) {
      dom.estructuraEl.className = 'estructura-grafo';
      dom.estructuraEl.removeAttribute('style');
      dom.estructuraEl.innerHTML = '';
      const operandos = paso && paso.resultado ? paso : operandosDeLaEstructura();
      if (!operandos) return;
      // Las que no son productos se dibujan aparte (`grafos-libres.js`).
      if (combinaciones.es(operandos.operacion)) {
        libres.llenarCombinacion(dom.estructuraEl, operandos, paso);
        ajustarGrafo();
        return;
      }
      dom.estructuraEl.appendChild(crearOperandos(operandos, paso && paso.usa, seColorea(paso)));
      if (paso && paso.resultado) {
        const columna = document.createElement('div');
        columna.className = 'estructura-grafo__columna';
        columna.appendChild(crearResultado(paso));
        if (seColorea(paso)) columna.appendChild(crearLeyenda(paso));
        if (paso.cuenta) columna.appendChild(crearCuenta(paso));
        dom.estructuraEl.appendChild(columna);
      }
      ajustarGrafo();
    }

    // La tabla de la hoja: por vértice de S′, sus vecinos dentro de S′ y a
    // quién domina. Las columnas se llenan con su fase.
    function crearTablaDeConjunto(paso) {
      const tabla = document.createElement('table');
      tabla.className = 'coloreo-tabla conjunto-tabla';
      tabla.innerHTML = `<caption class="matriz-grafo__titulo">S′ = {${paso.conjunto.join(', ')}}</caption>
        <tr><th scope="col">Vértice de S′</th><th scope="col">Vecinos en S′</th><th scope="col">Domina a</th></tr>`;
      paso.tabla.forEach((fila, i) => {
        const tr = document.createElement('tr');
        if (paso.actual === fila.vertice) tr.className = 'coloreo-tabla__fila--actual';
        const enS = i < paso.filasIndep ? (fila.enS.join(', ') || 'ninguno') : '';
        const domina = i < paso.filasDom ? `{${fila.domina.join(', ')}}` : '';
        tr.innerHTML = `<td>${fila.vertice}</td><td${fila.enS.length && enS ? ' class="conjunto-tabla__adyacente"' : ''}>${enS}</td><td>${domina}</td>`;
        tabla.appendChild(tr);
      });
      return tabla;
    }

    // La lista S del docente, con S′ en verde y los dominados en rosa.
    function crearListaS(grafo, paso) {
      const fila = document.createElement('p');
      fila.className = 'conjunto-s';
      fila.append('S = {');
      grafo.vertices.forEach((v) => {
        const el = document.createElement('span');
        el.className = 'conjunto-s__vertice'
          + (paso.conjunto.includes(v) ? ' conjunto-s__vertice--elegido'
            : (paso.dominados || []).includes(v) ? ' conjunto-s__vertice--dominado' : '');
        el.textContent = v;
        fila.appendChild(el);
      });
      fila.append('}');
      return fila;
    }

    // La línea de la hoja, «A_E = {a, d}», con V_S y V_L al terminar.
    function crearResumenDePareamiento(paso) {
      const caja = document.createElement('div');
      caja.className = 'pareamiento-resumen';
      const renglon = (rotulo, cosas) => {
        const p = document.createElement('p');
        p.innerHTML = `<span>${rotulo}</span> = {${cosas.join(', ')}}`;
        return p;
      };
      caja.appendChild(renglon('A<sub>E</sub>', paso.M));
      if (paso.propiedades) {
        caja.append(renglon('A<sub>L</sub>', paso.al), renglon('V<sub>S</sub>', paso.vs), renglon('V<sub>L</sub>', paso.vl));
      }
      return caja;
    }

    // La tabla de la hoja: con quién comparte cada arista, o los caminos.
    function crearTablaDePareamiento(paso) {
      const tabla = document.createElement('table');
      tabla.className = 'coloreo-tabla conjunto-tabla';
      if (paso.modo === dominio.pareamientos.MODOS.COMPROBAR) {
        tabla.innerHTML = '<tr><th scope="col">Arista</th><th scope="col">Une</th><th scope="col">Comparte con</th></tr>';
        paso.tabla.forEach((fila, i) => {
          const tr = document.createElement('tr');
          if (paso.actual === fila.arista) tr.className = 'coloreo-tabla__fila--actual';
          const llena = i < paso.filasLlenas;
          tr.innerHTML = `<td>${fila.arista}</td><td>${fila.extremos}</td><td${llena && fila.choca.length ? ' class="conjunto-tabla__adyacente"' : ''}>${llena ? fila.comparte.join(', ') || '—' : ''}</td>`;
          tabla.appendChild(tr);
        });
        return tabla;
      }
      tabla.innerHTML = '<tr><th scope="col">Camino M-aumentado</th><th scope="col">Salen</th><th scope="col">Entran</th><th scope="col">A<sub>E</sub></th></tr>';
      for (const fila of paso.tabla) {
        const tr = document.createElement('tr');
        tr.innerHTML = `<td>{${fila.camino.join(', ')}}</td><td>${fila.salen.join(', ') || '—'}</td><td>${fila.entran.join(', ')}</td><td>{${fila.resultado.join(', ')}}</td>`;
        tabla.appendChild(tr);
      }
      return tabla;
    }

    // «T = {…}» y su peso como suma, como la línea de A_E de los pareamientos.
    function crearResumenDeExpansion(paso, grafo) {
      const caja = document.createElement('div');
      caja.className = 'pareamiento-resumen';
      const enArbol = paso.T.map((n) => grafo.aristas.find((a) => a.nombre === n));
      const t = document.createElement('p');
      t.innerHTML = `<span>T</span> = {${enArbol.map(dominio.expansion.etiqueta).join(', ')}}`;
      const p = document.createElement('p');
      const total = enArbol.reduce((suma, a) => suma + a.peso, 0);
      p.innerHTML = `<span>Peso</span> = ${paso.suma || (enArbol.length > 1 ? `${enArbol.map((a) => a.peso).join(' + ')} = ${total}` : total)}`;
      caja.append(t, p);
      // Como el documento de apoyo: «Ramas = {a, b, e, f}   Rango = 4».
      const renglon = (rotulo, cosas, otro, valor) => {
        const r = document.createElement('p');
        r.className = 'expansion-resumen__concepto';
        r.innerHTML = `<span>${rotulo}</span> = {${cosas.join(', ')}}<span class="expansion-resumen__numero"><span>${otro}</span> = ${valor}</span>`;
        return r;
      };
      // Con la matriz de distancias, lo que se lee de ella: ramas y cuerdas ya
      // se dijeron, y las dos cosas no caben de alto.
      if (paso.conceptos) {
        const c = paso.conceptos;
        if (c.mostrar.includes('radio')) {
          const r = document.createElement('p');
          r.className = 'expansion-resumen__concepto';
          r.innerHTML = `<span>Radio</span> = ${c.radio}<span class="expansion-resumen__numero"><span>Diámetro</span> = ${c.diametro}</span>`;
          caja.appendChild(r);
        }
        if (c.mostrar.includes('centro')) {
          const r = document.createElement('p');
          r.className = 'expansion-resumen__concepto';
          r.innerHTML = `<span>${c.esBicentro ? 'Bicentro' : 'Centro'}</span> = {${c.centro.join(', ')}}`
            + (c.mostrar.includes('mediana') ? `<span class="expansion-resumen__numero"><span>Mediana</span> = {${c.mediana.join(', ')}}</span>` : '');
          caja.appendChild(r);
        }
        return caja;
      }
      if (paso.ramas) caja.appendChild(renglon('Ramas', paso.ramas, 'Rango', paso.rango));
      if (paso.cuerdas) caja.appendChild(renglon('Cuerdas', paso.cuerdas, 'Nulidad', paso.nulidad));
      return caja;
    }

    // Kruskal: la lista ordenada por peso, que se va decidiendo. Prim: una
    // fila por arista que entra, con desde dónde salió.
    function crearTablaDeExpansion(paso) {
      const tabla = document.createElement('table');
      tabla.className = 'coloreo-tabla expansion-tabla';
      if (paso.metodo === dominio.expansion.METODOS.KRUSKAL) {
        // **La lista se parte en dos mitades** que, juntas, se ven como una
        // sola tabla; en una ventana baja `encajar` prueba ponerlas una al
        // lado de la otra (`--partida`): con 9 vértices y 14 aristas, a
        // 1280 × 633 la lista entera no cabía ni a la mitad.
        const textos = { entra: 'entra', ciclo: 'ciclo', sobra: '—' };
        const mitad = Math.ceil(paso.tabla.length / 2);
        const tablas = document.createElement('div');
        tablas.className = 'expansion-tablas';
        [paso.tabla.slice(0, mitad), paso.tabla.slice(mitad)].filter((filas) => filas.length).forEach((filas, parte) => {
          const t = document.createElement('table');
          t.className = `coloreo-tabla expansion-tabla expansion-tabla--parte-${parte + 1}`;
          t.innerHTML = '<tr><th scope="col"></th><th scope="col">Arista</th><th scope="col">Peso</th><th scope="col">Decisión</th></tr>';
          for (const fila of filas) {
            const tr = document.createElement('tr');
            const clases = [];
            if (paso.actual === fila.arista && !paso.propiedades) clases.push('coloreo-tabla__fila--actual');
            if (fila.decision) clases.push(`expansion-tabla__fila--${fila.decision}`);
            tr.className = clases.join(' ');
            tr.innerHTML = `<td class="expansion-tabla__nombre">${fila.arista}</td><td>${fila.etiqueta}</td><td>${fila.peso}</td><td>${fila.decision ? textos[fila.decision] : ''}</td>`;
            t.appendChild(tr);
          }
          tablas.appendChild(t);
        });
        return tablas;
      }
      tabla.innerHTML = '<tr><th scope="col">Desde</th><th scope="col"></th><th scope="col">Arista</th><th scope="col">Peso</th><th scope="col">Entra</th></tr>';
      paso.tabla.forEach((fila, i) => {
        const tr = document.createElement('tr');
        tr.className = 'expansion-tabla__fila--entra'
          + (i === paso.tabla.length - 1 && !paso.propiedades ? ' coloreo-tabla__fila--actual' : '');
        tr.innerHTML = `<td>{${fila.dentro.join(', ')}}</td><td class="expansion-tabla__nombre">${fila.arista}</td><td>${fila.etiqueta}</td><td>${fila.peso}</td><td>${fila.nuevo}</td>`;
        tabla.appendChild(tr);
      });
      return tabla;
    }

    // Al final, lo que es S′: propiedad por propiedad, y el óptimo.
    function crearPropiedades(paso) {
      const tabla = document.createElement('table');
      tabla.className = 'conjunto-propiedades';
      const marca = (valor) => (valor === null ? '—' : valor ? 'sí' : 'no');
      for (const p of paso.propiedades) {
        const tr = document.createElement('tr');
        tr.className = p.valor === null ? 'conjunto-propiedades--no-aplica' : p.valor ? 'conjunto-propiedades--si' : 'conjunto-propiedades--no';
        // **Sin definiciones** (pedido del docente, 2026-11-28): cuando se
        // cumple, el «sí» basta —el docente sabe qué es maximal—; cuando no,
        // el motivo en este grafo, «quedan libres 3».
        tr.innerHTML = `<th scope="row">${p.nombre}</th><td class="conjunto-propiedades__marca">${marca(p.valor)}</td><td>${p.valor === true ? '' : p.detalle}</td>`;
        tabla.appendChild(tr);
      }
      for (const o of paso.optimos || []) {
        const tr = document.createElement('tr');
        tr.className = 'conjunto-propiedades--optimo';
        tr.innerHTML = `<th scope="row">${o.simbolo}</th><td class="conjunto-propiedades__marca">${o.valor}</td><td>${o.detalle}</td>`;
        tabla.appendChild(tr);
      }
      return tabla;
    }

    function renderizarGrafo(paso) {
      if (config.expansion) {
        const grafo = grafoDeLaEstructura();
        dom.estructuraEl.className = 'estructura-grafo';
        dom.estructuraEl.removeAttribute('style');
        dom.estructuraEl.innerHTML = '';
        if (!grafo) return;
        dom.estructuraEl.appendChild(crearGrafo(grafo, paso));
        // **Circuitos y conjuntos de corte** (CLAUDE.md 5.22): el circuito o
        // el corte señalado en el grafo, y al lado su matriz, llenándose una
        // fila por paso, con su estructura de adyacencia (y, en los circuitos
        // fundamentales, la matriz por vértices, como en el taller).
        if (paso && paso.representacion) {
          dom.estructuraEl.lastChild.replaceWith(crearGrafo(grafo, conRevision(paso)));
          dom.estructuraEl.appendChild(crearColumnaDeFilas(paso, () => renderizarGrafo(paso)));
          ajustarGrafo();
          return;
        }
        if (paso && paso.T) {
          const columna = document.createElement('div');
          columna.className = 'estructura-grafo__columna conjunto-columna';
          const cuerpo = document.createElement('div');
          cuerpo.className = 'conjunto-cuerpo';
          if (paso.conceptos) {
            const matriz = crearMatriz(grafo, paso, paso.matriz);
            matriz.classList.add('matriz-grafo--compacta');
            cuerpo.appendChild(matriz);
          } else {
            if (paso.tabla.length) cuerpo.appendChild(crearTablaDeExpansion(paso));
            if (paso.propiedades) cuerpo.appendChild(crearPropiedades(paso));
          }
          columna.append(crearResumenDeExpansion(paso, grafo), cuerpo);
          dom.estructuraEl.appendChild(columna);
        }
        ajustarGrafo();
        return;
      }
      // Las envolventes van en el tema de pareamientos: puntos y no grafo.
      if (config.deEnvolvente && config.deEnvolvente(estado.estructura)) {
        dom.estructuraEl.className = 'estructura-grafo';
        dom.estructuraEl.removeAttribute('style');
        dom.estructuraEl.innerHTML = '';
        envolventes.llenar(dom.estructuraEl, config.puntosDe(estado.estructura), paso);
        ajustarGrafo();
        return;
      }
      if (config.pareamientos) {
        const grafo = grafoDeLaEstructura();
        dom.estructuraEl.className = 'estructura-grafo';
        dom.estructuraEl.removeAttribute('style');
        dom.estructuraEl.innerHTML = '';
        if (!grafo) return;
        // Todos los pareamientos: como los circuitos, por filas.
        if (paso && paso.representacion) {
          dom.estructuraEl.append(crearGrafo(grafo, conRevision(paso)), crearColumnaDeFilas(paso, () => renderizarGrafo(paso)));
          ajustarGrafo();
          return;
        }
        dom.estructuraEl.appendChild(crearGrafo(grafo, paso));
        if (paso && paso.M) {
          const columna = document.createElement('div');
          columna.className = 'estructura-grafo__columna conjunto-columna';
          const cuerpo = document.createElement('div');
          cuerpo.className = 'conjunto-cuerpo';
          if (paso.tabla.length) cuerpo.appendChild(crearTablaDePareamiento(paso));
          if (paso.propiedades) cuerpo.appendChild(crearPropiedades(paso));
          columna.append(crearResumenDePareamiento(paso), cuerpo);
          dom.estructuraEl.appendChild(columna);
        }
        ajustarGrafo();
        return;
      }
      if (config.conjuntos) {
        const grafo = grafoDeLaEstructura();
        dom.estructuraEl.className = 'estructura-grafo';
        dom.estructuraEl.removeAttribute('style');
        dom.estructuraEl.innerHTML = '';
        if (!grafo) return;
        dom.estructuraEl.appendChild(crearGrafo(grafo, paso));
        if (paso && paso.conjunto && paso.conjunto.length) {
          // La lista S arriba; debajo la tabla y las conclusiones, que bajas
          // de alto van una al lado de la otra (`--extendida`): con 12
          // vértices, apiladas no cabían a 1280 × 633 ni a la mitad.
          const columna = document.createElement('div');
          columna.className = 'estructura-grafo__columna conjunto-columna';
          const cuerpo = document.createElement('div');
          cuerpo.className = 'conjunto-cuerpo';
          cuerpo.appendChild(crearTablaDeConjunto(paso));
          if (paso.propiedades) cuerpo.appendChild(crearPropiedades(paso));
          columna.append(crearListaS(grafo, paso), cuerpo);
          dom.estructuraEl.appendChild(columna);
        }
        ajustarGrafo();
        return;
      }
      if (config.operaciones) {
        renderizarOperacion(paso);
        return;
      }
      // Floyd dibuja su matriz; los otros dos, etiquetas y tabla.
      if (config.deUnVertice && config.deUnVertice(estado.estructura)) {
        renderizarCaminos(paso);
        return;
      }
      if (config.transformaciones) {
        const deUno = grafoDeLaEstructura();
        dom.estructuraEl.className = 'estructura-grafo';
        dom.estructuraEl.removeAttribute('style');
        dom.estructuraEl.innerHTML = '';
        if (!deUno) return;
        libres.llenarTransformacion(dom.estructuraEl, deUno, paso);
        ajustarGrafo();
        return;
      }
      const grafo = grafoDeLaEstructura();
      dom.estructuraEl.className = 'estructura-grafo';
      dom.estructuraEl.removeAttribute('style');
      dom.estructuraEl.innerHTML = '';
      if (!grafo) return;
      if (config.coloreado) {
        dom.estructuraEl.appendChild(crearGrafo(grafo, paso));
        if (paso && paso.tabla) {
          const columna = document.createElement('div');
          columna.className = 'estructura-grafo__columna';
          if (paso.modo === MODOS_COLOREADO.POLINOMIO) {
            columna.appendChild(crearTablaDelPolinomio(paso));
            if (paso.polinomio) columna.appendChild(crearFormula(paso.polinomio));
          } else {
            columna.appendChild(crearTablaDeColoreo(paso));
          }
          dom.estructuraEl.appendChild(columna);
        }
        ajustarGrafo();
        return;
      }
      if (config.representacionDe) {
        const r = paso && paso.representacion ? paso.representacion : config.representacionDe(estado.estructura, grafo);
        dom.estructuraEl.appendChild(crearGrafo(grafo, paso));
        const columna = document.createElement('div');
        columna.className = 'estructura-grafo__columna';
        columna.append(crearMatrizRepresentacion(r, paso), crearEstructuraDeAdyacencia(r, paso));
        dom.estructuraEl.appendChild(columna);
        ajustarGrafo();
        return;
      }
      // Antes del primer paso, la matriz con la que se empieza: la de las
      // aristas en Floyd, vacía con Dijkstra desde cada vértice.
      const matriz = paso && paso.matriz ? paso.matriz
        : (config.matrizAntes && config.matrizAntes(estado.estructura, grafo)) || dominio.grafo.matrizInicial(grafo);
      dom.estructuraEl.appendChild(crearGrafo(grafo, paso));
      dom.estructuraEl.appendChild(crearMatriz(grafo, paso, matriz));
      ajustarGrafo();
    }

    // **Cabe en el lienzo sin desplazarse**: en una ventana chica —1280 × 633
    // con el zoom al 150 %, un proyector XGA— el grafo, la matriz y el panel
    // del cálculo no caben en una fila. Se prueba el grafo al lado de la
    // matriz y el grafo encima, se queda la disposición que deja la letra más
    // grande, y se encoge lo justo, nunca por debajo de `ENCOGIMIENTO_MINIMO`.
    const ENCOGIMIENTO_MINIMO = 0.5;
    // **El panel del cálculo se puede soltar donde el tema lo declara**
    // (`calculoPrescindible`, la representación matricial): ahí repite lo
    // que ya dice el aviso, y en una ventana chica —un proyector XGA— se
    // llevaba la mitad del ancho y la matriz no cabía ni a la mitad. Si con
    // él la estructura quedaría por debajo de `ENCOGIMIENTO_SIN_CALCULO`, se
    // oculta. En Floyd no: su panel tiene las comparaciones.
    const ENCOGIMIENTO_SIN_CALCULO = 0.8;
    function ajustarGrafo() {
      const caja = dom.estructuraEl;
      if (!caja.isConnected || !caja.firstChild) return;
      if (dom.escenario) dom.escenario.classList.remove('lienzo__escenario--sin-calculo');
      const factor = encajar(caja);
      // Dijkstra y Bellman sí lo sueltan: su panel repite la tabla.
      const prescindible = config.calculoPrescindible || (config.deUnVertice && config.deUnVertice(estado.estructura));
      if (prescindible && dom.escenario && factor < ENCOGIMIENTO_SIN_CALCULO) {
        dom.escenario.classList.add('lienzo__escenario--sin-calculo');
        encajar(caja);
      }
    }

    // Cuánto más chica puede quedar la disposición recordada que la mejor.
    const TOLERANCIA_DE_DISPOSICION = 0.1;
    // Una por tamaño: el lienzo se mide con el panel del cálculo y sin él.
    const disposicionesRecordadas = new Map();

    function encajar(caja) {
      caja.style.zoom = '';
      const cabe = () => Math.min(1, caja.clientWidth / caja.scrollWidth, caja.clientHeight / caja.scrollHeight);
      // Las disposiciones que se prueban. La representación suma una: la
      // matriz y su estructura una al lado de la otra, en vez de una encima
      // de la otra —con la adyacencia de aristas son doce filas de alto, y en
      // un proyector XGA no cabían ni a la mitad—.
      // Los conjuntos suman las dos a la vez: el grafo encima, y debajo la
      // tabla al lado de las conclusiones —con 12 vértices, en un proyector
      // XGA, es la única que cabe—.
      const disposiciones = ['', 'estructura-grafo--apilada']
        .concat(config.representacionDe || config.coloreado || config.operaciones || config.transformaciones || config.deUnVertice || config.conjuntos || config.pareamientos || config.expansion ? ['estructura-grafo--extendida'] : [])
        .concat(config.conjuntos || config.pareamientos || config.expansion ? ['estructura-grafo--apilada estructura-grafo--extendida'] : [])
        // El árbol de expansión suma la lista de Kruskal partida en dos.
        .concat(config.expansion ? ['estructura-grafo--partida', 'estructura-grafo--apilada estructura-grafo--partida',
          'estructura-grafo--extendida estructura-grafo--partida', 'estructura-grafo--apilada estructura-grafo--extendida estructura-grafo--partida'] : []);
      const clasesDe = (disposicion) => disposicion.split(' ').filter(Boolean);
      const quitarTodas = () => disposiciones.forEach((clase) => caja.classList.remove(...clasesDe(clase)));
      let mejor = { clase: '', cabe: -1 };
      for (const clase of disposiciones) {
        quitarTodas();
        caja.classList.add(...clasesDe(clase));
        const medida = cabe();
        if (medida > mejor.cabe + 0.001) mejor = { clase, cabe: medida };
      }
      // **La misma disposición para el mismo grafo** (pedido del usuario,
      // 2026-11-29): en los conjuntos, i(G) salía con el grafo al lado y γt(G)
      // con el grafo encima, porque un detalle más largo en la tabla hacía
      // ganar a la otra por poco. Con el mismo grafo —en otro modo, o en otro
      // paso— se queda la que ya se usó, mientras quepa casi igual de bien. No
      // va por el tamaño del lienzo: el aviso de cada paso le cambia el alto.
      const p = (estado.estructura && estado.estructura.parametros) || {};
      const sinCalculo = Boolean(dom.escenario && dom.escenario.classList.contains('lienzo__escenario--sin-calculo'));
      const clave = p.aristas ? `${p.aristas}|${sinCalculo}` : null;
      const recordada = clave && disposicionesRecordadas.get(clave);
      if (recordada !== undefined && recordada !== null && recordada !== mejor.clase && disposiciones.includes(recordada)) {
        quitarTodas();
        caja.classList.add(...clasesDe(recordada));
        const medida = cabe();
        if (medida >= Math.min(1, mejor.cabe) - TOLERANCIA_DE_DISPOSICION) mejor = { clase: recordada, cabe: medida };
      }
      if (clave) disposicionesRecordadas.set(clave, mejor.clase);
      quitarTodas();
      caja.classList.add(...clasesDe(mejor.clase));
      let factor = Math.max(ENCOGIMIENTO_MINIMO, mejor.cabe);
      if (factor < 1) caja.style.zoom = String(factor);
      // Encogida, deja sitio que el panel del cálculo —flexible como ella—
      // toma, y lo que le queda vuelve a ser menos: se mide otra vez y se
      // achica lo que falte, como el árbol (`ajustarArbol`). Con un margen,
      // porque el zoom redondea y dejaba 2 o 3 px de sobra.
      for (let intento = 0; intento < 5 && factor > ENCOGIMIENTO_MINIMO; intento++) {
        if (caja.scrollWidth <= caja.clientWidth + 1 && caja.scrollHeight <= caja.clientHeight + 1) break;
        const sobra = Math.min(caja.clientWidth / caja.scrollWidth, caja.clientHeight / caja.scrollHeight);
        factor = Math.max(ENCOGIMIENTO_MINIMO, factor * sobra * 0.98);
        caja.style.zoom = String(factor);
      }
      return factor;
    }

    // **El grafo se ve mientras se escribe** (maqueta D, 2026-10-22): antes de
    // crearlo, el lienzo dibuja lo que hay en el formulario, si se lee.
    function renderizarVistaPrevia(grafo) {
      dom.estructuraEl.className = 'estructura-grafo estructura-grafo--previa';
      dom.estructuraEl.removeAttribute('style');
      dom.estructuraEl.innerHTML = '';
      // En las operaciones, la vista previa son los dos operandos.
      if (grafo.puntos) envolventes.llenar(dom.estructuraEl, grafo.puntos, null);
      else if (config.operaciones && combinaciones.es(grafo.operacion)) libres.llenarCombinacion(dom.estructuraEl, grafo, null);
      else if (config.operaciones) dom.estructuraEl.appendChild(crearOperandos(grafo, null));
      else if (config.transformaciones) libres.llenarTransformacion(dom.estructuraEl, grafo, null);
      // Lo que el formulario ya marca —el segundo árbol de la distancia—.
      else dom.estructuraEl.appendChild(crearGrafo(grafo, grafo.marcasPrevia ? { marcas: grafo.marcasPrevia } : null));
      ajustarGrafo();
    }

    return { ajustarGrafo, esGrafo, renderizarGrafo, renderizarVistaPrevia };
  }

  window.CC2 = window.CC2 || {};
  window.CC2.vista = window.CC2.vista || {};
  window.CC2.vista.dibujos = window.CC2.vista.dibujos || {};
  window.CC2.vista.dibujos.grafo = crearDibujoGrafo;
})();
