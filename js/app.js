(function () {
  const dominio = window.CC2.dominio;
  const algoritmos = window.CC2.algoritmos;
  const vista = window.CC2.vista;
  const persistencia = window.CC2.persistencia;
  const hashOperaciones = algoritmos.hash.operaciones;
  const { TIPOS_PASO } = algoritmos.traza;

  // Catálogo de temas (CLAUDE.md 2 y 12), organizado por dos grandes temas —
  // Búsquedas y Grafos— y no por unidad del curso (pedido del docente,
  // 2026-09-06): la numeración de unidades mezclaba búsquedas externas con
  // grafos en la misma unidad, que es justo la agrupación que el docente ya
  // no quiere ver en el menú. Cada nodo es o bien una categoría (`hijos`,
  // navegable) o bien un tema final (`tema`, la clave que abre `TEMAS`).
  // `disponible` en un tema final refleja el estado real de esta compilación,
  // no el alcance final de la asignatura. Las categorías ya no llevan estado
  // propio: el catálogo se dibuja como un índice con todo a la vista
  // (CLAUDE.md 2), así que cada tema dice el suyo y una insignia en la
  // categoría solo repetiría —o mentiría, como en búsquedas externas, que
  // tiene dos temas construidos y tres por construir—.
  //
  // Los temas no se numeran: se identifican por su nombre (decisión del
  // docente, 2026-08-18). Ninguna categoría ni tema final lleva número.
  const CATALOGO = [
    {
      id: 'busquedas',
      titulo: 'Búsquedas',
      descripcion: 'Localizar una clave dentro de una estructura, completa en memoria o no',
      hijos: [
        {
          id: 'internas',
          titulo: 'Búsquedas internas',
          corto: 'Internas',
          descripcion: 'La estructura completa cabe en memoria',
          hijos: [
            { id: 'lineal', titulo: 'Búsqueda secuencial', corto: 'Secuencial', descripcion: 'Recorrido lineal, clave por clave', tema: 'secuencial', disponible: true },
            { id: 'binaria', titulo: 'Búsqueda binaria', corto: 'Binaria', descripcion: 'División sobre arreglo ordenado', tema: 'binaria', disponible: true },
            // **Las cinco funciones hash son un solo tema**, y la función se
            // elige al crear, como el tratamiento de colisiones (opción E del
            // menú, elegida por el usuario el 2026-10-28): comparten la tabla,
            // `n`, `l` y los tratamientos, y solo cambia cómo se calcula la
            // dirección. Con cuatro renglones menos el índice cabe en dos
            // partes iguales, Búsquedas y Grafos.
            { id: 'transformacion', titulo: 'Búsqueda por transformación de claves', corto: 'Transformación de claves', descripcion: 'Las cinco funciones hash, a elegir', tema: 'hash', disponible: true },
            {
              id: 'residuo',
              // Nombres y orden del docente (traídos por el usuario,
              // 2026-09-11). "Tries" es el sinónimo del libro y no parte del
              // nombre, así que vive en la descripción, que es donde sirve:
              // es la palabra con la que el tema se encuentra en cualquier
              // otro sitio.
              titulo: 'Árboles de búsqueda por residuo',
              corto: 'Árboles por residuo',
              descripcion: 'El camino de la clave se recorre bit a bit, o por bloques de bits',
              hijos: [
                { id: 'arbol-digital', titulo: 'Árbol de búsqueda digital', corto: 'Digital', descripcion: 'Inserción bit a bit', tema: 'arbol-digital', disponible: true },
                { id: 'residuos', titulo: 'Árbol de búsqueda por residuos', corto: 'Residuos', descripcion: 'Claves solo en las hojas · trie', tema: 'residuos', disponible: true },
                { id: 'residuos-multiples', titulo: 'Árbol de búsqueda por residuos múltiples', corto: 'Múltiples', descripcion: 'Ramificación por bloques de bits', tema: 'residuos-multiples', disponible: true },
                { id: 'huffman', titulo: 'Árbol de Huffman', corto: 'Huffman', descripcion: 'La forma del árbol la dan las frecuencias', tema: 'huffman', disponible: true }
              ]
            }
          ]
        },
        {
          id: 'externas',
          titulo: 'Búsquedas externas',
          corto: 'Externas',
          descripcion: 'La estructura no cabe completa en memoria',
          hijos: [
            { id: 'externa-secuencial', titulo: 'Búsqueda secuencial externa', corto: 'Secuencial', descripcion: 'El archivo se lee bloque por bloque', tema: 'secuencial-externa', disponible: true },
            { id: 'externa-binaria', titulo: 'Búsqueda binaria externa', corto: 'Binaria', descripcion: 'Se parte el archivo por la mitad, bloque por bloque', tema: 'binaria-externa', disponible: true },
            { id: 'externa-hash', titulo: 'Búsqueda externa por transformación de claves', corto: 'Transformación de claves', descripcion: 'La función hash da el bloque; dentro, secuencial, binaria o hash', tema: 'hash-externa', disponible: true },
            { id: 'indices', titulo: 'Índices primarios, secundarios y multinivel', corto: 'Índices', descripcion: 'La estructura sale de los parámetros del archivo', tema: 'indices', disponible: true },
            { id: 'cubetas', titulo: 'Otras búsquedas dinámicas', corto: 'Dinámicas', descripcion: 'Cubetas con expansión y reducción dinámica de n', tema: 'cubetas', disponible: true }
          ]
        }
      ]
    },
    {
      id: 'grafos',
      titulo: 'Grafos',
      descripcion: 'Vértices, aristas, y los recorridos y propiedades que se derivan de ellos',
      // Agrupados en submódulos desde el 2026-11-25. Euler y Hamilton,
      // recorridos e isomorfismo, y conectividad se quitaron del catálogo el
      // 2026-11-29: no se vieron en clase y no hay material (decisión del
      // usuario). Los conjuntos de corte están en el árbol de expansión.
      hijos: [
        {
          id: 'caminos',
          titulo: 'Caminos y árboles',
          hijos: [
            { id: 'grafos-floyd', titulo: 'Caminos mínimos', descripcion: 'Floyd, Dijkstra y Bellman con función ordinal', tema: 'floyd', disponible: true },
            { id: 'grafos-expansion', titulo: 'Árbol de expansión — Prim y Kruskal', corto: 'Árbol de expansión', descripcion: 'El de menor o mayor peso que une todos los vértices', tema: 'expansion', disponible: true }
          ]
        },
        {
          id: 'operaciones',
          titulo: 'Operaciones',
          hijos: [
            // Primero sobre un grafo y después entre dos (pedido del usuario, 2026-11-28).
            { id: 'grafos-transformaciones', titulo: 'Operaciones sobre un grafo', corto: 'Sobre un grafo', descripcion: 'Insertar, borrar, fusionar y complemento', tema: 'transformaciones', disponible: true },
            { id: 'grafos-operaciones', titulo: 'Operaciones entre grafos', corto: 'Entre grafos', descripcion: 'Unión, intersección, sumas, productos y composición', tema: 'operaciones', disponible: true }
          ]
        },
        // Un solo tema: el bloque lo abre directo, sin una página en medio.
        { id: 'grafos-matricial', titulo: 'Representación matricial', corto: 'Matrices', descripcion: 'Incidencia y adyacencia, en matriz y en lista', tema: 'representacion', disponible: true },
        {
          id: 'coloreados',
          titulo: 'Coloreado y conjuntos',
          hijos: [
            { id: 'grafos-coloreado', titulo: 'Coloreado y particionamiento', corto: 'Coloreado', descripcion: 'Primer color libre y polinomio cromático', tema: 'coloreado', disponible: true },
            { id: 'grafos-conjuntos', titulo: 'Conjuntos independientes y dominantes', corto: 'Conjuntos', descripcion: 'Independiente máximo y dominante mínimo', tema: 'conjuntos', disponible: true },
            // Dos temas en uno (decisión del usuario, 2026-11-03).
            { id: 'grafos-pareamientos', titulo: 'Pareamientos y envolventes', corto: 'Pareamientos', descripcion: 'Pareamiento máximo y envolvente convexa', tema: 'pareamientos', disponible: true }
          ]
        }
      ]
    }
  ];

  // Cuántas hojas hay en el bosque de un paso. No cambia durante la
  // construcción —las letras son las que son— pero hay que contarlas bajando,
  // porque a mitad de camino unas ya cuelgan de un nodo y otras siguen sueltas.
  function hojasDelPaso(paso) {
    const contar = (nodo) => (nodo.letra !== undefined ? 1 : contar(nodo.izquierda) + contar(nodo.derecha));
    return (paso.bosque || []).reduce((total, raiz) => total + contar(raiz), 0);
  }

  // Métricas comunes: comparaciones y accesos los reporta todo paso de traza.
  const METRICA_COMPARACIONES = {
    id: 'comparaciones',
    etiqueta: 'Comparaciones',
    valor: ({ paso }) => (paso ? String(paso.comparaciones) : '0')
  };

  const METRICA_ACCESOS = {
    id: 'accesos',
    etiqueta: 'Accesos',
    valor: ({ paso }) => (paso ? String(paso.accesos) : '0')
  };

  // Factor de carga: cuánto de la estructura está ocupado. Es la métrica que
  // explica el comportamiento de una tabla hash —las colisiones se disparan
  // mucho antes de llenarla— y por eso acompaña a los temas de transformación.
  //
  // Se mide contra la **capacidad** y no contra n: con arreglos anidados caben
  // n × (1 + k) claves, y dividir por n daría más de 1 con la tabla a medio
  // llenar. Con encadenamiento no hay capacidad que medir —la cadena no tiene
  // tope—, así que se mide contra n y el factor pasa a decir cuántas claves
  // hay por dirección: ahí sí puede pasar de 1, y eso es lo que significa el
  // factor de carga en una tabla encadenada (CLAUDE.md 5.4).
  const METRICA_FACTOR_CARGA = {
    id: 'factor-carga',
    etiqueta: 'Factor de carga',
    // En su propio renglón (maqueta elegida por el usuario, 2026-09-28): en la
    // columna de «Comparaciones» se partía en dos líneas en todas las
    // pantallas, y el panel crecía un renglón por nada.
    ancha: true,
    valor: ({ estructura }) => (
      estructura
        ? (dominio.estructura.cantidadClaves(estructura) / dominio.estructura.baseDeCarga(estructura)).toFixed(2).replace('.', ',')
        : '0,00'
    )
  };

  // Todos los temas de transformación de claves se comportan igual: lo único
  // que los distingue es cómo calculan la dirección (CLAUDE.md 5.3 y 12). Por
  // eso comparten una sola configuración y cada función nueva aporta su
  // `direccionDe`, nada más.
  //
  // Tres cosas los separan de las búsquedas por comparación, y las tres entran
  // por `config`:
  //
  //   modo dispersa  — la clave aterriza en su dirección, no al final: la
  //                    estructura tiene huecos y no está ordenada.
  //   insertar       — insertar deja de ser instantáneo y pasa a ser lo que
  //                    se enseña, así que produce traza como una búsqueda.
  //   tratamientos   — las colisiones no son un tema aparte sino parte de
  //                    estos temas (pedido del docente); se eligen al crear.
  function temaHash({ direccionDe, parametros }) {
    const operar = (operacion) => ({ estructura, clave, objetivo }) => operacion({
      claves: estructura.claves,
      n: estructura.n,
      clave,
      objetivo,
      direccionDe,
      parametros: estructura.parametros,
      tratamiento: estructura.tratamiento,
      anidados: estructura.anidados,
      tamanoAnidado: estructura.tamanoAnidado,
      ordenLlegada: estructura.ordenLlegada
    });

    return {
      orientacion: 'vertical',
      modo: dominio.estructura.MODOS.DISPERSA,
      calculo: true,
      // Aquí cada renglón del desarrollo lleva a una casilla, así que el panel
      // se pone a la altura de la que el paso sigue, con un pico que la señala,
      // y sin operación no se dibuja (maqueta elegida por el usuario,
      // 2026-09-28, CLAUDE.md 6.5).
      calculoSoloEnOperacion: true,
      calculoSenalaCasilla: true,
      parametros,
      tratamientos: [
        { valor: hashOperaciones.TRATAMIENTOS.NINGUNO, etiqueta: 'Sin tratamiento' },
        { valor: hashOperaciones.TRATAMIENTOS.REASIGNACION, etiqueta: 'Reasignación (prueba lineal)' },
        { valor: hashOperaciones.TRATAMIENTOS.CUADRATICA, etiqueta: 'Reasignación (prueba cuadrática)' },
        { valor: hashOperaciones.TRATAMIENTOS.DOBLE_HASH, etiqueta: 'Reasignación (doble función hash)' },
        { valor: hashOperaciones.TRATAMIENTOS.ANIDADOS, etiqueta: 'Arreglos anidados' },
        { valor: hashOperaciones.TRATAMIENTOS.ENCADENAMIENTO, etiqueta: 'Encadenamiento secuencial' }
      ],
      // Los dos tratamientos que dejan la clave en su dirección cuelgan de ella
      // una estructura secundaria (CLAUDE.md 5.4), y se distinguen justo en
      // cuánto cabe en ella.
      anidados: {
        // Con arreglos anidados la estructura es una **matriz de n × n**: la
        // primera columna es la tabla y las otras `n − 1` el arreglo de cada
        // dirección, así que en una dirección caben `n` claves contando la
        // suya. El tamaño no se pide: sale de `n`. Con encadenamiento la
        // cadena no tiene tope, y por eso la estructura no se satura nunca.
        tamano: (estructura) => {
          if (estructura.tratamiento === hashOperaciones.TRATAMIENTOS.ANIDADOS) return estructura.n - 1;
          if (estructura.tratamiento === hashOperaciones.TRATAMIENTOS.ENCADENAMIENTO) return Infinity;
          return 0;
        },
        // Cuántas columnas de arreglo dibuja cada dirección. La cadena no
        // dibuja columnas fijas: cada fila crece lo que crezca la suya, así
        // que aquí no cuenta.
        columnas: (estructura) => (
          estructura.tratamiento === hashOperaciones.TRATAMIENTOS.ANIDADOS
            ? estructura.n - 1
            : 0
        ),
        // La cadena se dibuja distinto —casillas enlazadas con flecha, y cada
        // fila elidiendo por su cuenta— porque es lo único que la separa a la
        // vista del arreglo anidado.
        cadena: (estructura) => estructura.tratamiento === hashOperaciones.TRATAMIENTOS.ENCADENAMIENTO
      },
      insertar: operar(hashOperaciones.insertar),
      buscar: operar(hashOperaciones.buscar),
      eliminar: operar(hashOperaciones.eliminar),
      casillasRelevantes: (paso) => [paso.casilla, paso.direccion]
        .concat(paso.sondeadas || [])
        .filter(Boolean),
      // `posicion` distingue la casilla de la tabla —donde es `undefined`— de
      // cada casilla del arreglo anidado de esa dirección. Un paso marca una
      // sola de las dos, así que las dos tienen que coincidir para pintar.
      describirCasilla: ({ paso, indice, posicion, ocupada }) => {
        const base = ocupada ? 'ocupada' : 'vacia';
        if (!paso) return { estado: base };

        const modificadores = [];
        // La dirección que dio el hash se sigue marcando aunque el sondeo ya
        // se haya ido de ella: es lo que deja ver cuánto se alejó la clave.
        if (paso.direccion === indice && paso.casilla !== indice && posicion === undefined) {
          modificadores.push('direccion');
        }

        if (paso.casilla === indice && paso.posicion === posicion) {
          if (paso.tipo === TIPOS_PASO.ENCONTRADA) return { estado: 'encontrada', modificadores };
          if (paso.tipo === TIPOS_PASO.INSERCION) return { estado: 'insertada', modificadores };
          // La clave que sale y la que se levanta para volver a dispersarse
          // dejan la misma casilla vacía: lo que las distingue es la bitácora.
          if (paso.tipo === TIPOS_PASO.ELIMINACION || paso.tipo === TIPOS_PASO.EXTRACCION) {
            return { estado: 'eliminada', modificadores };
          }
          if (paso.tipo === TIPOS_PASO.COLISION || paso.tipo === TIPOS_PASO.RECHAZADA || paso.tipo === TIPOS_PASO.SATURADA) {
            return { estado: 'colision', modificadores };
          }
          return { estado: 'en-evaluacion', modificadores };
        }
        // Lo que el sondeo ya pasó de largo se apaga, como lo comparado en
        // secuencial (maqueta elegida por el usuario, 2026-09-28): apagado es
        // descartado (CLAUDE.md 8.2). El rojo queda solo para la colisión.
        // Vale para las posiciones del anidado o de la cadena ya recorridas y
        // para las casillas de la tabla que la reasignación saltó.
        if (posicion !== undefined && paso.casilla === indice) {
          if (paso.recorridas && paso.recorridas.includes(posicion)) return { estado: 'descartada', modificadores };
        }
        // Estas dos hablan de casillas de la tabla, no del anidado: sin acotar
        // por `posicion`, una colisión pintaría de rojo la fila entera.
        if (posicion === undefined) {
          if (paso.colision === indice) return { estado: 'colision', modificadores };
          if (paso.sondeadas && paso.sondeadas.includes(indice)) return { estado: 'descartada', modificadores };
        }
        return { estado: base, modificadores };
      },
      metricas: [METRICA_COMPARACIONES, METRICA_ACCESOS, METRICA_FACTOR_CARGA]
    };
  }

  // Búsquedas externas por comparación (CLAUDE.md 5.8 y 5.11). El archivo es
  // el mismo arreglo ordenado y denso de secuencial interna —`modo` ordenada,
  // que es el de por omisión— y los bloques son una agrupación de posiciones
  // encima de él: por eso insertar sigue siendo instantáneo, como en
  // secuencial y binaria, y el desbordamiento al bloque de al lado lo anima
  // el FLIP sin traza propia. Secuencial y binaria externa comparten el
  // archivo, el dibujo, el borrado y las métricas; lo único que cada una
  // aporta es su `recorrido`, el orden en que lee los bloques.
  function temaExterno(recorrido) {
    const leer = (estructura, objetivo) => recorrido({ claves: estructura.claves, n: estructura.n, objetivo });
    return {
      // Cuarta orientación de la pantalla (CLAUDE.md 6.1): ni fila, ni tabla,
      // ni niveles, sino columnas separadas con su rótulo arriba.
      orientacion: 'bloques',
      etiquetaTamano: 'Registros del archivo (N)',
      tamanoCorto: 'Registros (N)',
      // El panel del cálculo, junto a la estructura: aquí no desarrolla una
      // dirección sino la comparación en curso —contra qué registro, de qué
      // bloque, y qué se concluye—, que es la cuenta que este algoritmo hace.
      // Binaria externa lo retitula paso a paso (`paso.tituloCalculo`),
      // porque cambia de fase: primero por bloques, después dentro de uno.
      calculo: true,
      tituloCalculo: 'Comparación',
      // Sin operación no se dibuja, como en hash y en los árboles (maqueta de
      // la parada de externas, elegida por el usuario el 2026-09-30).
      calculoSoloEnOperacion: true,
      buscar: ({ estructura, objetivo }) => leer(estructura, objetivo),
      nombrarSitio: (indice, estructura) => {
        const forma = dominio.externa.formaDelArchivo(estructura.n);
        const bloque = dominio.externa.bloqueDe(forma, indice);
        const renglon = indice - dominio.externa.rangoDelBloque(forma, bloque).primero + 1;
        return `el renglón ${renglon} del bloque ${bloque}`;
      },
      // Borrar lee el archivo como buscar: la eliminación no tiene camino
      // propio, usa el del tema (CLAUDE.md 5.6). Lo único suyo es cómo nombra
      // el sitio: el estudiante ubica el bloque, no el número de registro
      // (pedido del usuario, 2026-09-11).
      eliminar: ({ estructura, clave }) => algoritmos.eliminacion.eliminarPorBusqueda({
        pasos: leer(estructura, clave),
        claves: estructura.claves,
        clave,
        nombrar: (paso) => `el bloque ${paso.bloque}`
      }),
      // Los extremos del rango de renglones también, para que la elisión no
      // esconda justo la frontera que la binaria de dentro está estrechando.
      casillasRelevantes: (paso) => {
        const relevantes = paso.casilla ? [paso.casilla] : [];
        if (paso.rangoRegistros) relevantes.push(paso.rangoRegistros.inicio, paso.rangoRegistros.fin);
        return relevantes;
      },
      describirCasilla: ({ paso, indice, bloque, ocupada }) => {
        const base = ocupada ? 'ocupada' : 'vacia';
        if (!paso) return { estado: base };

        if (paso.casilla === indice) {
          if (paso.tipo === TIPOS_PASO.ENCONTRADA) return { estado: 'encontrada' };
          if (paso.tipo === TIPOS_PASO.ELIMINACION) return { estado: 'eliminada' };
          // Insertar es de una vez, pero cierra con el paso final como todo
          // (2026-10-09): este es el paso que marca dónde entró la clave.
          if (paso.tipo === TIPOS_PASO.INSERCION) return { estado: 'insertada' };
          return { estado: 'en-evaluacion' };
        }
        // El bloque descartado se apaga entero: es la unidad con la que este
        // algoritmo descarta, igual que binaria apaga el tramo que tiró.
        if (paso.bloquesDescartados && paso.bloquesDescartados.includes(bloque)) {
          return { estado: 'descartada' };
        }
        // Binaria externa, dentro del bloque que queda: lo que ya tiró la
        // binaria de dentro, apagado, como binaria interna pero en la columna
        // del bloque (maqueta elegida por el usuario, 2026-09-27). Lo que
        // sigue en juego se ve normal: el azul se retiró (CLAUDE.md 8.2).
        if (paso.rangoRegistros && paso.bloque === bloque) {
          const { inicio, fin } = paso.rangoRegistros;
          if (indice < inicio || indice > fin) return { estado: 'descartada' };
        }
        // Los registros ya mirados dentro del bloque en curso se apagan:
        // la búsqueda los descartó. Hasta el 2026-09-30 llevaban el borde rojo
        // punteado de la prueba lineal, que en hash ya se había cambiado por
        // apagado: apagado es descartado, y el rojo es de la colisión
        // (CLAUDE.md 8.2).
        if (paso.recorridas && paso.recorridas.includes(indice)) {
          return { estado: 'descartada' };
        }
        return { estado: base };
      },
      detalleReciente: (estructura) => {
        const forma = dominio.externa.formaDelArchivo(estructura.n);
        return `N = ${estructura.n} · ${forma.bloques} bloques de ${forma.registrosPorBloque}`;
      },
      metricas: [
        METRICA_COMPARACIONES,
        {
          // No es el acceso genérico: aquí lo que cuesta es leer un bloque, y
          // ese número —cercano a √N y no a N en secuencial, y a log₂ B en
          // binaria— es la lección del tema.
          id: 'accesos',
          etiqueta: 'Accesos a bloque',
          valor: ({ paso }) => (paso ? String(paso.accesos) : '0')
        },
        {
          id: 'bloques',
          etiqueta: 'Bloques',
          formula: 'B',
          valor: ({ estructura }) => (
            estructura ? String(dominio.externa.formaDelArchivo(estructura.n).bloques) : '0'
          )
        },
        {
          id: 'registros-bloque',
          etiqueta: 'Registros por bloque',
          valor: ({ estructura }) => (
            estructura ? String(dominio.externa.formaDelArchivo(estructura.n).registrosPorBloque) : '0'
          )
        }
      ]
    };
  }

  // Configuración de cada tema sobre la pantalla común de búsqueda. Lo único
  // propio de un algoritmo es cómo se lee su traza: qué casillas son relevantes
  // para la elisión y en qué estado queda cada una en el paso actual.
  // ── Lo que comparten los temas de grafos (CLAUDE.md 5.12 y 5.13) ─────────
  // El grafo sale de dos parámetros —su tipo y sus aristas escritas—, y se
  // lee de ellos cada vez que hace falta.
  function grafoDeLaEstructura(estructura) {
    const p = estructura && estructura.parametros;
    // Sin tipo —los coloreados guardados antes del 2026-11-26, cuando el tema
    // no lo pedía— es no dirigido.
    return p && p.aristas ? dominio.grafo.leerGrafo(p.aristas, p.tipo || dominio.grafo.TIPOS.NO_DIRIGIDO).grafo : null;
  }
  const describirGrafo = (grafo) => `${grafo.vertices.length} vértices · ${grafo.tipo === dominio.grafo.TIPOS.DIRIGIDO ? 'dirigido' : 'no dirigido'}`
    + (grafo.conPesos ? ' · con pesos' : '');
  const PARAMETRO_TIPO_DE_GRAFO = {
    nombre: 'tipo',
    etiqueta: 'Tipo de grafo',
    corta: 'Tipo',
    botones: 'chicos',
    // **«No dirigido» arriba en todos los temas** (pedido del usuario,
    // 2026-11-29). Con cuál entra cada tema lo dice `porDefecto`: Caminos
    // mínimos y Representación matricial entran en dirigido, como sus
    // ejemplos del docente; los demás, en no dirigido, que es la primera.
    opciones: [
      { valor: 'no-dirigido', etiqueta: 'No dirigido', icono: 'no-dirigido', ayuda: 'Cada arista vale para los dos sentidos.' },
      { valor: 'dirigido', etiqueta: 'Dirigido', icono: 'dirigido', ayuda: 'Cada arista vale en un sentido.' }
    ],
    ayuda: 'En un no dirigido, cada arista vale para los dos sentidos.',
    validar: (entrada) => (Object.values(dominio.grafo.TIPOS).includes(entrada)
      ? { valido: true, valor: entrada }
      : { valido: false, mensaje: 'Elija si el grafo es dirigido o no dirigido.' })
  };
  const PARAMETRO_ARISTAS = {
    nombre: 'aristas',
    etiqueta: 'Aristas',
    tipo: 'texto-largo',
    renglones: 7,
    marcador: '1 2\n2 3\n3 1 4',
    // **Se arma en el editor** (pedido del docente, 2026-11-26, CLAUDE.md
    // 6.13): cuántos vértices y cada arista de cuál a cuál. `esquemas` son
    // los nombres que el lector acepta —`n:1` es 1, 2, 3…; `n:*`, empezar
    // donde se quiera—; `rotulos`, si se ve el nombre de cada arista, que la
    // matriz de incidencia y el coloreado de aristas usan.
    grafo: { esquemas: ['n:1'], maximo: dominio.grafo.VERTICES_MAXIMOS, rotulos: true },
    ayuda: `Una por renglón: origen, destino y, si tiene, su peso. Sin peso vale 1. Para nombrarla, la letra delante («a 1 2»); sin ella toma la siguiente en orden. Hasta ${dominio.grafo.VERTICES_MAXIMOS} vértices, numerados.`,
    // Va después del tipo: un no dirigido no admite «2 1» si ya está «1 2».
    validar: (entrada, { parametros }) => {
      const lectura = dominio.grafo.leerGrafo(entrada, parametros.tipo || dominio.grafo.TIPOS.NO_DIRIGIDO);
      return lectura.valido
        ? { valido: true, valor: dominio.grafo.comoTexto(lectura.grafo) }
        : { valido: false, mensaje: lectura.mensaje };
    }
  };
  // Lo que se dibuja mientras se escriben las aristas, antes de crear.
  const vistaPreviaDeGrafo = (datos) => {
    const lectura = dominio.grafo.leerGrafo(datos.get('aristas'), String(datos.get('tipo') || dominio.grafo.TIPOS.NO_DIRIGIDO));
    return lectura.valido ? lectura.grafo : null;
  };

  const TEMAS = {
    secuencial: {
      buscar: ({ estructura, objetivo }) => algoritmos.secuencial.buscarSecuencial(estructura.claves, objetivo),
      // Borrar en secuencial recorre desde la casilla 1, como buscar: la
      // eliminación no tiene camino propio, usa el del tema (CLAUDE.md 5.6).
      eliminar: ({ estructura, clave }) => algoritmos.eliminacion.eliminarPorBusqueda({
        pasos: algoritmos.secuencial.buscarSecuencial(estructura.claves, clave),
        claves: estructura.claves,
        clave
      }),
      casillasRelevantes: (paso) => (paso.casilla ? [paso.casilla] : []),
      describirCasilla: ({ paso, indice, ocupada }) => {
        if (paso && paso.casilla === indice) {
          if (paso.tipo === TIPOS_PASO.ENCONTRADA) return { estado: 'encontrada' };
          if (paso.tipo === TIPOS_PASO.ELIMINACION) return { estado: 'eliminada' };
          if (paso.tipo === TIPOS_PASO.COMPARACION) return { estado: 'en-evaluacion' };
        }
        // **El rastro del recorrido** (2026-09-27): las casillas ya comparadas
        // se apagan, como lo que descarta binaria —secuencial descarta una
        // casilla por comparación; binaria, media estructura—. Así se ve de un
        // vistazo cuánto lleva recorrido, que es lo que este tema enseña. Una
        // búsqueda que se agotó las descartó todas. El paso final deja la
        // estructura como queda, sin rastro (CLAUDE.md 7).
        if (paso && !paso.final && ocupada) {
          const recorrido = paso.tipo === TIPOS_PASO.COMPARACION || paso.tipo === TIPOS_PASO.ENCONTRADA;
          if ((recorrido && indice < paso.casilla) || paso.tipo === TIPOS_PASO.NO_ENCONTRADA) {
            return { estado: 'descartada' };
          }
        }
        return { estado: ocupada ? 'ocupada' : 'vacia' };
      },
      metricas: [METRICA_COMPARACIONES, METRICA_ACCESOS]
    },

    binaria: {
      buscar: ({ estructura, objetivo }) => algoritmos.binaria.buscarBinaria(estructura.claves, objetivo),
      // Borrar en binaria divide, como buscar: la clave se localiza con el
      // algoritmo del tema y solo entonces sale (CLAUDE.md 5.6).
      eliminar: ({ estructura, clave }) => algoritmos.eliminacion.eliminarPorBusqueda({
        pasos: algoritmos.binaria.buscarBinaria(estructura.claves, clave),
        claves: estructura.claves,
        clave
      }),
      // Cada paso deja su propia estructura a la vista (pedido del docente),
      // entera y con lo descartado apagado en su sitio (pedido del usuario,
      // 2026-09-27): el apilado completo es el paso a paso del algoritmo, y
      // se ve cómo se van apagando los tramos que ya no se usan.
      apilada: {
        rangoDePaso: (paso) => (
          paso.inicio === undefined ? null : { desde: paso.inicio, hasta: paso.fin }
        ),
        // Sacar la clave no es un descarte: no le corresponde una fila más.
        // Esos pasos se dibujan sobre la estructura completa, que es donde el
        // desplazamiento se ve moverse.
        // Tampoco el paso final: el apilado se va y queda la estructura como
        // queda, con la clave hallada (CLAUDE.md 6.3).
        // Ni la inserción, que entra de una vez y no busca nada.
        aplicaA: (paso) => paso.tipo !== TIPOS_PASO.ELIMINACION && paso.tipo !== TIPOS_PASO.DESPLAZAMIENTO
          && paso.tipo !== TIPOS_PASO.INSERCION && !paso.final
      },
      casillasRelevantes: (paso) => [paso.inicio, paso.medio, paso.fin, paso.casilla].filter(Boolean),
      describirCasilla: ({ paso, indice, ocupada }) => {
        if (!paso) return { estado: ocupada ? 'ocupada' : 'vacia' };

        if (paso.tipo === TIPOS_PASO.ELIMINACION && paso.casilla === indice) {
          return { estado: 'eliminada' };
        }

        if (paso.descartadas && paso.descartadas.includes(indice)) {
          return { estado: 'descartada' };
        }

        // **Sin azul para el rango** (2026-09-27, CLAUDE.md 8.2): lo que
        // sigue en juego se ve normal y lo descartado, apagado. Es la misma
        // regla que secuencial —«apagado es descartado»—, y con lo descartado
        // apagado el azul ya no decía nada que no se viera.
        if (paso.medio === indice) {
          return { estado: paso.tipo === TIPOS_PASO.ENCONTRADA ? 'encontrada' : 'en-evaluacion' };
        }
        return { estado: ocupada ? 'ocupada' : 'vacia' };
      },
      metricas: [
        METRICA_COMPARACIONES,
        METRICA_ACCESOS,
        {
          id: 'maximo-teorico',
          etiqueta: 'Máximo de pasos',
          formula: '⌈log₂ n⌉',
          valor: ({ estructura }) => (
            estructura ? String(dominio.limites.maximoPasosBinaria(estructura.n)) : '0'
          )
        }
      ]
    },

    // Árboles de búsqueda digital (CLAUDE.md 5.5). El primero de los temas que
    // trabajan con letras y bits: la clave es una letra, su código son las
    // cinco cifras que la distinguen, y el árbol se recorre un bit por nivel.
    // Residuos múltiples (CLAUDE.md 5.5). Es residuos mirando un **bloque de
    // bits** por nivel en vez de un bit, así que solo cambian dos cosas: la
    // forma del árbol —que la pantalla toma de `config.arbol`— y el algoritmo.
    // Las claves siguen viviendo solo en las hojas, con todo lo que eso trae.
    'residuos-multiples': (() => {
      const BITS = dominio.clave.BITS_LETRA;
      const arbol = dominio.arbolMultiple;
      const operar = (operacion) => ({ estructura, clave, objetivo, letras }) => operacion({
        claves: estructura.claves,
        n: estructura.n,
        bits: BITS,
        clave,
        objetivo,
        letras
      });

      return {
        descripcion: `Un bloque de ${arbol.BLOQUES.join(', ')} bits por nivel, y las claves solo en las hojas`,
        orientacion: 'arbol',
        modo: dominio.estructura.MODOS.ARBOL,
        // La forma del árbol: cuatro ramas en los dos primeros niveles y dos en
        // el tercero, porque al último bloque solo le queda un bit.
        arbol,
        calculo: true,
        tituloCalculo: 'Código de la clave',
        // Sin operación el panel no se dibuja, como en transformación de
        // claves: el árbol se queda con el lienzo (usuario, 2026-09-28).
        calculoSoloEnOperacion: true,
        claveEsLetra: true,
        palabra: true,
        sinTamano: true,
        sinConfiguracion: true,
        clavesSoloEnHojas: true,
        tamano: () => ({ n: arbol.posiciones(), l: 1 }),
        nombreEstructura: 'árbol',
        mensajeReinicio: 'Árbol vaciado: sin claves.',
        detalleReciente: () => `bloques de ${arbol.BLOQUES.join(', ')} bits`,
        insertar: operar(algoritmos.residuosMultiples.insertar),
        buscar: operar(algoritmos.residuosMultiples.buscar),
        eliminar: operar(algoritmos.residuosMultiples.eliminar),
        insertarPalabra: operar(algoritmos.residuosMultiples.insertarPalabra),
        casillasRelevantes: (paso) => (paso.casilla ? [paso.casilla] : []),
        describirCasilla: ({ paso, indice, ocupada }) => {
          const base = ocupada ? 'ocupada' : 'vacia';
          if (!paso || paso.casilla !== indice) return { estado: base };
          if (paso.tipo === TIPOS_PASO.ENCONTRADA) return { estado: 'encontrada' };
          if (paso.tipo === TIPOS_PASO.INSERCION) return { estado: 'insertada' };
          if (paso.tipo === TIPOS_PASO.ELIMINACION) return { estado: 'eliminada' };
          if (paso.tipo === TIPOS_PASO.RECHAZADA) return { estado: 'colision' };
          if (paso.tipo === TIPOS_PASO.COLISION) return { estado: 'colision' };
          if (paso.tipo === TIPOS_PASO.NO_ENCONTRADA) return { estado: base, modificadores: ['direccion'] };
          if (paso.tipo === TIPOS_PASO.RAMIFICACION) return { estado: 'en-evaluacion' };
          return { estado: base };
        },
        metricas: [
          METRICA_COMPARACIONES,
          METRICA_ACCESOS,
          {
            id: 'altura',
            etiqueta: 'Altura',
            // La métrica que compara los dos temas: con bloques de dos bits el
            // mismo ejercicio baja de cinco niveles a tres.
            valor: ({ estructura }) => (estructura ? String(arbol.altura(estructura)) : '0')
          }
        ]
      };
    })(),

    // Búsqueda por residuos (CLAUDE.md 5.5). Comparte con el árbol digital
    // casi todo —la letra como clave, el código de bits, el modo `arbol`, el
    // dibujo por niveles, la palabra entera como operación— y se aparta en una
    // sola cosa, de la que cuelga el resto: **las claves solo viven en las
    // hojas**. De ahí salen `clavesSoloEnHojas` para la vista y un nivel más
    // de profundidad para la estructura.
    residuos: (() => {
      const BITS = dominio.clave.BITS_LETRA;
      // Un nivel más que el árbol digital: dos códigos que solo se separan en
      // el último bit dejan sus hojas por debajo del último nivel que se mira.
      const NIVELES = BITS + 1;
      const operar = (operacion) => ({ estructura, clave, objetivo, letras }) => operacion({
        claves: estructura.claves,
        n: estructura.n,
        bits: BITS,
        clave,
        objetivo,
        letras
      });

      return {
        descripcion: 'Un bit por nivel, y las claves solo en las hojas',
        orientacion: 'arbol',
        modo: dominio.estructura.MODOS.ARBOL,
        calculo: true,
        tituloCalculo: 'Código de la clave',
        // Sin operación el panel no se dibuja, como en transformación de
        // claves: el árbol se queda con el lienzo (usuario, 2026-09-28).
        calculoSoloEnOperacion: true,
        claveEsLetra: true,
        palabra: true,
        sinTamano: true,
        sinConfiguracion: true,
        // Los nodos de en medio no guardan clave ni podrán guardarla: se
        // dibujan como punto y no como casilla vacía (CLAUDE.md 6.7).
        clavesSoloEnHojas: true,
        tamano: () => ({ n: dominio.arbol.posiciones(NIVELES), l: 1 }),
        nombreEstructura: 'árbol',
        mensajeReinicio: 'Árbol vaciado: sin claves.',
        detalleReciente: () => `código de ${BITS} bits por letra`,
        insertar: operar(algoritmos.residuos.insertar),
        buscar: operar(algoritmos.residuos.buscar),
        eliminar: operar(algoritmos.residuos.eliminar),
        insertarPalabra: operar(algoritmos.residuos.insertarPalabra),
        casillasRelevantes: (paso) => (paso.casilla ? [paso.casilla] : []),
        describirCasilla: ({ paso, indice, ocupada }) => {
          const base = ocupada ? 'ocupada' : 'vacia';
          if (!paso || paso.casilla !== indice) return { estado: base };
          if (paso.tipo === TIPOS_PASO.ENCONTRADA) return { estado: 'encontrada' };
          if (paso.tipo === TIPOS_PASO.INSERCION) return { estado: 'insertada' };
          if (paso.tipo === TIPOS_PASO.ELIMINACION) return { estado: 'eliminada' };
          if (paso.tipo === TIPOS_PASO.RECHAZADA) return { estado: 'colision' };
          // El choque de dos claves en la misma hoja no es un error sino el
          // caso normal, pero es el momento que hay que mirar: las dos bajan.
          if (paso.tipo === TIPOS_PASO.COLISION) return { estado: 'colision' };
          // La posición vacía donde se cortó el camino se dibuja como casilla
          // —no como punto— para que se vea que ahí es donde la clave iría.
          if (paso.tipo === TIPOS_PASO.NO_ENCONTRADA) return { estado: base, modificadores: ['direccion'] };
          if (paso.tipo === TIPOS_PASO.RAMIFICACION) return { estado: 'en-evaluacion' };
          return { estado: base };
        },
        metricas: [
          // Comparaciones y accesos juntos son la lección del tema: se baja
          // tanto como diga el código y se compara una sola vez, al final.
          METRICA_COMPARACIONES,
          METRICA_ACCESOS,
          {
            id: 'altura',
            etiqueta: 'Altura',
            valor: ({ estructura }) => (estructura ? String(dominio.arbol.altura(estructura)) : '0')
          }
        ]
      };
    })(),

    'arbol-digital': (() => {
      const BITS = dominio.clave.BITS_LETRA;
      const operar = (operacion) => ({ estructura, clave, objetivo, letras }) => operacion({
        claves: estructura.claves,
        n: estructura.n,
        bits: BITS,
        clave,
        objetivo,
        letras
      });

      return {
        descripcion: 'Un bit por nivel, 0 a la izquierda y 1 a la derecha',
        orientacion: 'arbol',
        modo: dominio.estructura.MODOS.ARBOL,
        calculo: true,
        // Lo que se desarrolla aquí no es una dirección sino el código de la
        // letra y el camino que ese código abre.
        tituloCalculo: 'Código de la clave',
        // Sin operación el panel no se dibuja, como en transformación de
        // claves: el árbol se queda con el lienzo (usuario, 2026-09-28).
        calculoSoloEnOperacion: true,
        // La clave es una letra y además se puede insertar una palabra entera,
        // que es como se arma el ejercicio de clase.
        claveEsLetra: true,
        palabra: true,
        // El árbol no tiene tamaño que elegir: las posiciones salen de la
        // profundidad que dan los bits, y la clave es siempre una letra.
        sinTamano: true,
        // Y como no hay nada más que elegir —ni tratamiento ni parámetros—, el
        // panel de configuración entero sobra: el árbol se crea al entrar.
        sinConfiguracion: true,
        tamano: () => ({ n: dominio.arbol.posiciones(BITS), l: 1 }),
        nombreEstructura: 'árbol',
        mensajeReinicio: 'Árbol vaciado: sin claves.',
        detalleReciente: () => `código de ${BITS} bits por letra`,
        insertar: operar(algoritmos.arbolDigital.insertar),
        buscar: operar(algoritmos.arbolDigital.buscar),
        eliminar: operar(algoritmos.arbolDigital.eliminar),
        insertarPalabra: operar(algoritmos.arbolDigital.insertarPalabra),
        casillasRelevantes: (paso) => (paso.casilla ? [paso.casilla] : []),
        describirCasilla: ({ paso, indice, ocupada }) => {
          const base = ocupada ? 'ocupada' : 'vacia';
          if (!paso || paso.casilla !== indice) return { estado: base };
          if (paso.tipo === TIPOS_PASO.ENCONTRADA) return { estado: 'encontrada' };
          if (paso.tipo === TIPOS_PASO.INSERCION) return { estado: 'insertada' };
          // La clave que sale y la hoja que sube dejan la misma posición
          // vacía: lo que las distingue es la bitácora.
          if (paso.tipo === TIPOS_PASO.ELIMINACION) return { estado: 'eliminada' };
          if (paso.tipo === TIPOS_PASO.RECHAZADA) return { estado: 'colision' };
          if (paso.tipo === TIPOS_PASO.NO_ENCONTRADA) return { estado: base, modificadores: ['direccion'] };
          if (paso.tipo === TIPOS_PASO.COMPARACION) return { estado: 'en-evaluacion' };
          return { estado: base };
        },
        metricas: [
          METRICA_COMPARACIONES,
          METRICA_ACCESOS,
          {
            id: 'altura',
            etiqueta: 'Altura',
            // Lo que cuesta la peor búsqueda de este árbol, y la razón de que
            // el método se enseñe: el tope es el número de bits del código.
            valor: ({ estructura }) => (estructura ? String(dominio.arbol.altura(estructura)) : '0')
          }
        ]
      };
    })(),

    // Árbol de Huffman (CLAUDE.md 5.x). El cuarto de los árboles por residuo
    // del docente, y el único que no busca nada: se construye desde una
    // palabra y se lee su tabla de codificación. Por eso su panel no tiene
    // clave, ni inserta, ni elimina —`soloPalabra`—, y por eso su lienzo no
    // dibuja un árbol sino **un bosque que se va uniendo** (`orientacion:
    // 'bosque'`), que es donde se ve lo único que este tema enseña: cómo se
    // forma el árbol.
    //
    // Nada de esto toca `estructura.claves`: el bosque de cada paso viaja en
    // el propio paso, porque se deduce entero de la construcción. La
    // estructura existe solo para que la pantalla tenga de qué colgar la
    // operación.
    huffman: {
      orientacion: 'bosque',
      modo: dominio.estructura.MODOS.ARBOL,
      calculo: true,
      // Lo que se desarrolla no es una dirección ni un código de clave, sino
      // la cadena de reducciones que acaba en 1.
      tituloCalculo: 'Reducción',
      palabra: true,
      soloPalabra: true,
      // Sus claves son letras, como en los otros tres árboles: es lo que deja
      // abrir el archivo de uno en el otro (2026-10-01; hasta entonces se
      // declaraba numérico y el cruce se rechazaba).
      claveEsLetra: true,
      sinTamano: true,
      sinConfiguracion: true,
      tamano: () => ({ n: 1, l: 1 }),
      // `huffman-ciencias.cc2`: la palabra es lo que distingue el archivo.
      nombreArchivo: (estructura) => (estructura.ordenLlegada || []).join(''),
      nombreEstructura: 'árbol',
      mensajeReinicio: 'Árbol vaciado: sin palabra.',
      detalleReciente: () => 'árbol de Huffman',
      // La palabra necesita al menos dos letras distintas: con una sola no hay
      // reducción posible y su código sería la cadena vacía.
      validarPalabra: (entrada) => dominio.huffman.validarPalabra(entrada),
      insertarPalabra: ({ letras }) => algoritmos.huffman.construirDesdePalabra({ letras }),
      // El árbol y su tabla se dibujan desde el paso, no desde la estructura:
      // el paso final los hereda para no quedar en blanco. La reducción
      // también, porque es el resultado del tema y no un resaltado.
      conservarAlFinal: ['total', 'bosque', 'tabla', 'arbol', 'calculo'],
      casillasRelevantes: () => [],
      describirCasilla: ({ ocupada }) => ({ estado: ocupada ? 'ocupada' : 'vacia' }),
      metricas: [
        {
          id: 'letras',
          etiqueta: 'Letras distintas',
          // Las dos de rótulo largo, cada una en su renglón: en la columna se
          // partían en dos líneas (como el factor de carga, 2026-09-28).
          ancha: true,
          valor: ({ paso }) => (paso && paso.total ? String(hojasDelPaso(paso)) : '0')
        },
        {
          id: 'reducciones',
          etiqueta: 'Reducciones',
          // Las hechas hasta el paso, contadas como las cuenta el panel del
          // cálculo (revisión de diseño, 2026-10-14): antes mostraba desde el
          // principio el total que hará falta —«5» mientras el panel iba por
          // la reducción 2—. Al terminar coinciden: letras distintas − 1.
          valor: ({ paso }) => String(paso && paso.calculo
            ? paso.calculo.filter((linea) => linea.etiqueta.startsWith('Reducción')).length
            : 0)
        },
        {
          // La conclusión del tema: cuántos bits cuesta en promedio una letra.
          // Hasta que el árbol no está, ninguna letra tiene código y no hay
          // media que dar.
          id: 'media',
          etiqueta: 'Bits por letra',
          ancha: true,
          valor: ({ paso }) => (paso && paso.tabla
            ? dominio.huffman.mediaComoTexto(paso.tabla.suma, paso.tabla.total).valor
            : '—')
        }
      ]
    },

    // **Búsqueda por transformación de claves: las cinco funciones en un solo
    // tema** (opción E, elegida por el usuario el 2026-10-28). La función se
    // elige al crear, primero, porque decide qué más pide el formulario: las
    // posiciones del truncamiento, la operación del plegamiento o la base de
    // la conversión. Como el tratamiento, vale para toda la estructura.
    hash: (() => {
      const FUNCIONES = {
        modulo: { etiqueta: 'Módulo', cifra: 'k mod n', ayuda: 'Dirección por residuo de n.', direccionDe: algoritmos.hash.modulo.direccionModulo },
        cuadrado: { etiqueta: 'Cuadrado', cifra: 'k²', ayuda: 'Cifras centrales del cuadrado de la clave.', direccionDe: algoritmos.hash.cuadrado.direccionCuadrado },
        truncamiento: { etiqueta: 'Truncamiento', cifra: '1·3·', ayuda: 'Selección de dígitos de la clave.', direccionDe: algoritmos.hash.truncamiento.direccionTruncamiento },
        plegamiento: { etiqueta: 'Plegamiento', cifra: '12+34', ayuda: 'Suma o producto de las particiones de la clave.', direccionDe: algoritmos.hash.plegamiento.direccionPlegamiento },
        bases: { etiqueta: 'Conversión de bases', cifra: '345₇', ayuda: 'Las cifras de la clave leídas en otra base.', direccionDe: algoritmos.hash.bases.direccionBases }
      };
      const nombreDe = (estructura) => FUNCIONES[estructura.parametros.funcion].etiqueta;
      const tema = temaHash({
        direccionDe: (clave, n, parametros) => FUNCIONES[parametros.funcion].direccionDe(clave, n, parametros),
        parametros: [
          {
            nombre: 'funcion',
            etiqueta: 'Función hash',
            primero: true,
            botones: 'grandes',
            opciones: Object.entries(FUNCIONES).map(([valor, f]) => ({ valor, etiqueta: f.etiqueta, ayuda: f.ayuda, cifra: f.cifra })),
            ayuda: 'Como el tratamiento de colisiones, se elige al crear y vale para toda la estructura.',
            enBitacora: (valor) => `función ${FUNCIONES[valor].etiqueta.toLowerCase()}`,
            validar: (entrada) => (FUNCIONES[entrada]
              ? { valido: true, valor: entrada }
              : { valido: false, mensaje: 'Elija una función hash.' })
          },
          // Las posiciones son del estudiante: "fijas" significa las mismas
          // para toda la estructura, no decididas por el simulador. Es lo que
          // el docente plantea en un ejercicio ("tome la primera y la tercera
          // cifra").
          {
            nombre: 'posiciones',
            etiqueta: 'Posiciones a tomar',
            corta: 'Posiciones',
            grupo: 'Dirección y colisiones',
            soloCon: { parametro: 'funcion', valor: 'truncamiento' },
            tipo: 'texto',
            marcador: '1, 3',
            ayuda: 'Cifras de la clave, numeradas desde 1. Si se deja vacío, se toman las primeras que hagan falta para direccionar n.',
            validar: (entrada, { n, l }) => (
              entrada.trim() === ''
                ? { valido: true, valor: algoritmos.hash.truncamiento.posicionesPorDefecto(n) }
                : algoritmos.hash.truncamiento.validarPosiciones(entrada, { n, l })
            )
          },
          // La operación entre grupos la elige el estudiante, como las
          // posiciones del truncamiento: el docente plantea el ejercicio
          // sumando los grupos o multiplicándolos.
          {
            nombre: 'operacion',
            etiqueta: 'Operación entre grupos',
            corta: 'Operación',
            grupo: 'Dirección y colisiones',
            soloCon: { parametro: 'funcion', valor: 'plegamiento' },
            opciones: [
              { valor: algoritmos.hash.plegamiento.OPERACIONES.SUMAR, etiqueta: 'Sumar', cifra: '+' },
              { valor: algoritmos.hash.plegamiento.OPERACIONES.MULTIPLICAR, etiqueta: 'Multiplicar', cifra: '×' }
            ],
            ayuda: 'Los grupos se combinan con esta operación; del total se toman las últimas cifras.',
            validar: (entrada) => algoritmos.hash.plegamiento.validarOperacion(entrada)
          },
          // No convierte la clave: lee sus cifras como cifras en base b y
          // evalúa el polinomio (CLAUDE.md 5.3).
          {
            nombre: 'base',
            etiqueta: 'Base de conversión',
            corta: 'Base',
            grupo: 'Dirección y colisiones',
            soloCon: { parametro: 'funcion', valor: 'bases' },
            tipo: 'numero',
            marcador: String(algoritmos.hash.bases.BASE_POR_DEFECTO),
            ayuda: `Entre ${algoritmos.hash.bases.BASE_MINIMA} y ${algoritmos.hash.bases.BASE_MAXIMA}. `
              + `Si se deja vacío se usa ${algoritmos.hash.bases.BASE_POR_DEFECTO}.`,
            validar: (entrada) => (
              entrada.trim() === ''
                ? { valido: true, valor: algoritmos.hash.bases.BASE_POR_DEFECTO }
                : algoritmos.hash.bases.validarBase(entrada)
            )
          }
        ]
      });
      return Object.assign(tema, {
        descripcion: 'La dirección de cada clave la calcula una función hash',
        // La función se lee en el resumen y en la reciente: es lo que
        // distingue dos tablas con el mismo n y l.
        detalleReciente: (estructura) => `${nombreDe(estructura)} · n = ${estructura.n} · l = ${estructura.l}`,
        nombreArchivo: (estructura) => `${estructura.parametros.funcion}-n${estructura.n}-l${estructura.l}`,
        // La búsqueda externa por transformación de claves usa las mismas
        // cinco funciones y sus parámetros (ver `temaHashExterno`).
        funcionesHash: FUNCIONES
      });
    })(),

    // Las dos búsquedas externas (CLAUDE.md 5.8 y 5.11) comparten todo menos
    // el recorrido: ver `temaExterno`.
    'secuencial-externa': temaExterno(algoritmos.secuencialExterna.buscarSecuencialExterna),
    'binaria-externa': temaExterno(algoritmos.binariaExterna.buscarBinariaExterna),

    // Índices primarios, secundarios y multinivel (CLAUDE.md 5.x). El tema que
    // más se sale del molde del catálogo: **no se inserta ni se busca ninguna
    // clave**. De cuatro parámetros —cuántos registros tiene el archivo y
    // cuánto miden un registro, un registro índice y un bloque— sale una
    // estructura, y construirla bien *es* el ejercicio (pedido del usuario,
    // 2026-09-17, sobre la hoja manuscrita del docente que dejó en `docs/`).
    //
    // De ahí las tres cosas que ningún otro tema necesita:
    //
    //   · `sinOperaciones` — no hay panel de clave, porque no hay clave.
    //   · `alCrear` — crear la estructura arranca la derivación, que es la
    //     única traza del tema. Los demás temas crean primero y operan después;
    //     aquí no queda nada que pedir.
    //   · El orden de los parámetros importa: `B` va antes que `R` y `Ri`,
    //     porque esos dos se validan contra él —un registro que no cabe en un
    //     bloque no da estructura— y `leerParametros` los lee en orden.
    indices: {
      orientacion: 'indices',
      calculo: true,
      tituloCalculo: 'Derivación',
      // Sin estructura no se dibuja (2026-09-30); creada, la derivación se
      // queda, porque el paso final la conserva (`conservarAlFinal`).
      calculoSoloEnOperacion: true,
      sinTamano: true,
      sinLongitud: true,
      sinOperaciones: true,
      sinClaves: true,
      tamano: () => ({ n: 1, l: 1 }),
      nombreEstructura: 'estructura',
      mensajeReinicio: 'Estructura vaciada: sin parámetros.',
      mensajeLienzoVacio: {
        titulo: 'Dé los parámetros del archivo para construir la estructura'
      },
      mensajeDerivacion: 'Derivación iniciada: de los parámetros a la estructura.',
      mensajeCreacion: (estructura) => {
        const p = estructura.parametros;
        return `Estructura creada: r = ${p.r}, B = ${p.B}, R = ${p.R}, Ri = ${p.Ri}, `
          + `índice ${p.tipo}${p.niveles === dominio.indices.NIVELES.MULTINIVEL ? ' multinivel' : ''}.`;
      },
      detalleReciente: (estructura) => {
        const p = estructura.parametros;
        return `r = ${p.r} · índice ${p.tipo}`
          + (p.niveles === dominio.indices.NIVELES.MULTINIVEL ? ' multinivel' : '');
      },
      alCrear: ({ estructura }) => algoritmos.indices.derivar(estructura.parametros),
      // La derivación se dibuja desde el paso, y sus cuentas son el resultado
      // del tema: el paso final las hereda todas menos la columna en curso.
      conservarAlFinal: ['calculo', 'definidas', 'estructura'],
      // El archivo se llamaría `indices-n1-l1.cc2`, que no dice nada: `n` y `l`
      // son de mentira en este tema. Lo que lo distingue en la carpeta de
      // descargas es con qué archivo y qué índice se construyó.
      nombreArchivo: (estructura) => {
        const p = estructura.parametros;
        return `r${p.r}-B${p.B}-${p.tipo}${p.niveles === dominio.indices.NIVELES.MULTINIVEL ? '-multinivel' : ''}`;
      },
      parametros: [
        {
          nombre: 'r',
          etiqueta: 'Registros del archivo (r)',
          corta: 'Registros (r)',
          grupo: 'Archivo',
          tipo: 'numero',
          marcador: '500000',
          ayuda: 'Cuántos registros guarda el archivo de datos.',
          validar: (entrada) => dominio.indices.validarRegistros(entrada)
        },
        {
          nombre: 'B',
          etiqueta: 'Tamaño del bloque (B)',
          corta: 'Bloque (B)',
          grupo: 'Archivo',
          tipo: 'numero',
          marcador: '4096',
          ayuda: 'En bytes. Es lo que se lee del disco de una vez, y de ahí salen los dos factores de bloqueo.',
          validar: (entrada) => dominio.indices.validarBloque(entrada)
        },
        {
          nombre: 'R',
          etiqueta: 'Longitud del registro de datos (R)',
          corta: 'Registro (R)',
          grupo: 'Archivo',
          tipo: 'numero',
          marcador: '120',
          ayuda: 'En bytes. Con B da cuántos registros caben en un bloque.',
          validar: (entrada, { parametros }) => dominio.indices.validarLongitud(entrada, {
            etiqueta: 'Longitud del registro de datos (R)', B: parametros.B
          })
        },
        {
          nombre: 'Ri',
          etiqueta: 'Longitud del registro índice (Ri)',
          corta: 'Índice (Ri)',
          grupo: 'Archivo',
          tipo: 'numero',
          marcador: '15',
          ayuda: 'En bytes. Es menor que R —solo lleva el valor y un puntero—, y por eso el índice cunde más.',
          validar: (entrada, { parametros }) => dominio.indices.validarLongitud(entrada, {
            etiqueta: 'Longitud del registro índice (Ri)', B: parametros.B
          })
        },
        {
          nombre: 'tipo',
          etiqueta: 'Tipo de índice',
          corta: 'Tipo',
          botones: 'chicos',
          opciones: [
            { valor: 'primario', etiqueta: 'Primario — una entrada por bloque', corta: 'Primario', icono: 'primario' },
            { valor: 'secundario', etiqueta: 'Secundario — una entrada por registro', corta: 'Secundario', icono: 'secundario' }
          ],
          ayuda: 'El primario es disperso porque el archivo está ordenado por ese campo; el secundario, denso.',
          validar: (entrada) => dominio.indices.validarTipo(entrada)
        },
        {
          nombre: 'niveles',
          etiqueta: 'Niveles',
          botones: 'chicos',
          opciones: [
            { valor: 'un-nivel', etiqueta: 'Un nivel', icono: 'un-nivel' },
            { valor: 'multinivel', etiqueta: 'Multinivel', icono: 'multinivel' }
          ],
          ayuda: 'El multinivel indexa el índice, y otra vez, hasta que un nivel cabe en un solo bloque.',
          validar: (entrada) => dominio.indices.validarNiveles(entrada)
        }
      ],
      // No hay casillas que describir: la estructura de este tema no guarda
      // claves. Se declaran igual porque la pantalla las pide para todos.
      casillasRelevantes: () => [],
      describirCasilla: ({ ocupada }) => ({ estado: ocupada ? 'ocupada' : 'vacia' }),
      // Las cuatro, cada una en su renglón (`ancha`, 2026-09-30): en dos
      // columnas, rótulos como «Bloques del archivo» junto a un valor de
      // cinco cifras se partían en dos y tres renglones.
      metricas: [
        {
          // La conclusión del tema, y la que se compara entre las cuatro
          // combinaciones: 7 con primarios de un nivel, 12 con secundarios,
          // 3 y 4 con sus multiniveles.
          id: 'accesos',
          etiqueta: 'Accesos por búsqueda',
          ancha: true,
          valor: ({ paso }) => (paso && paso.estructura ? String(paso.estructura.accesos) : '—')
        },
        {
          id: 'bloques-indice',
          etiqueta: 'Bloques del índice',
          ancha: true,
          valor: ({ paso }) => (paso && paso.estructura
            ? dominio.indices.mil(paso.estructura.escalones[0].bloques)
            : '—')
        },
        {
          id: 'bloques-datos',
          etiqueta: 'Bloques del archivo',
          ancha: true,
          valor: ({ paso }) => (paso && paso.estructura
            ? dominio.indices.mil(paso.estructura.archivo.bloques)
            : '—')
        },
        {
          id: 'niveles',
          etiqueta: 'Niveles del índice',
          ancha: true,
          valor: ({ paso }) => (paso && paso.estructura ? String(paso.estructura.escalones.length) : '—')
        }
      ]
    },

    // Caminos mínimos. Floyd, con los conceptos que se leen de su matriz
    // (CLAUDE.md 5.12), y desde el 2026-11-24 Dijkstra y Bellman (5.20), con el
    // algoritmo a elegir; la clave del tema sigue siendo la de Floyd, que es
    // la de los archivos guardados.
    // Es el primer tema de grafos, y se arma como índices:
    // el grafo **sale de los parámetros** —el tipo y las aristas escritas—, y
    // crearlo arranca la traza. Así guardar, abrir y las recientes funcionan
    // sin nada propio: lo que se guarda son las aristas.
    floyd: (() => {
      const { ALGORITMOS } = dominio.caminos;
      const { TIPOS } = dominio.grafo;
      const NOMBRES = { [ALGORITMOS.FLOYD]: 'Floyd', [ALGORITMOS.DIJKSTRA]: 'Dijkstra', [ALGORITMOS.BELLMAN]: 'Bellman' };
      // Vacío en los archivos guardados cuando solo estaba Floyd.
      const algoritmoDe = (parametros) => (parametros && parametros.algoritmo) || ALGORITMOS.FLOYD;
      // **Dijkstra también da los conceptos** (2026-11-26): el material los
      // calcula con Dijkstra desde cada vértice. Entonces se dibuja como Floyd,
      // con la matriz, y no como la ruta de un vértice.
      const conConceptos = (parametros) => algoritmoDe(parametros) === ALGORITMOS.DIJKSTRA && parametros.hallar === 'conceptos';
      const deUnVertice = (estructura) => Boolean(estructura) && algoritmoDe(estructura.parametros) !== ALGORITMOS.FLOYD
        && !conConceptos(estructura.parametros);
      const nombreDe = (parametros) => (conConceptos(parametros) ? 'Dijkstra desde cada vértice' : NOMBRES[algoritmoDe(parametros)]);
      // Floyd lee el grafo de siempre; los otros dos, desde 0 o con letras.
      // Bellman es dirigido siempre.
      const leer = (texto, parametros) => {
        const algoritmo = algoritmoDe(parametros);
        if (algoritmo === ALGORITMOS.FLOYD) return dominio.grafo.leerGrafo(texto, parametros.tipo || TIPOS.NO_DIRIGIDO);
        return dominio.caminos.leerGrafo(texto, algoritmo === ALGORITMOS.BELLMAN ? TIPOS.DIRIGIDO : parametros.tipo);
      };
      const grafoDe = (estructura) => {
        const p = estructura && estructura.parametros;
        return p && p.aristas ? leer(p.aristas, p).grafo : null;
      };
      // El inicio y el fin, contra el grafo. Vacíos: el primero y el último,
      // que en Bellman son los de la función ordinal.
      const extremo = (entrada, parametros, porOmision) => {
        const lectura = leer(parametros.aristas, parametros);
        if (!lectura.valido) return { valido: true, valor: '' };
        const texto = String(entrada || '').trim();
        const { vertices } = lectura.grafo;
        if (!texto) {
          const enOrden = algoritmoDe(parametros) === ALGORITMOS.BELLMAN ? dominio.caminos.funcionOrdinal(lectura.grafo).orden : vertices;
          return { valido: true, valor: porOmision(enOrden) };
        }
        return vertices.includes(texto)
          ? { valido: true, valor: texto }
          : { valido: false, mensaje: `El vértice «${texto}» no está en el grafo (${vertices.join(', ')}).` };
      };
      const soloDeUno = { parametro: 'algoritmo', valor: [ALGORITMOS.DIJKSTRA, ALGORITMOS.BELLMAN], salvo: { parametro: 'hallar', valor: 'conceptos' } };
      return {
      // La descripción larga va en el encabezado del tema; el menú lleva una
      // corta (2026-10-28).
      descripcion: 'Floyd, entre todos los pares, con el centro, el radio y la mediana; Dijkstra y Bellman, desde un vértice, y Dijkstra desde cada uno para los mismos conceptos',
      matrizAntes: (estructura, grafo) => (conConceptos(estructura.parametros) ? grafo.vertices.map(() => grafo.vertices.map(() => null)) : null),
      orientacion: 'grafo',
      deUnVertice,
      leerGrafo: leer,
      calculo: true,
      tituloCalculo: 'Comparaciones',
      calculoSoloEnOperacion: true,
      sinTamano: true,
      sinLongitud: true,
      sinOperaciones: true,
      sinClaves: true,
      tamano: () => ({ n: 1, l: 1 }),
      nombreEstructura: 'grafo',
      // Las aristas son parámetros y se quedan: vaciar devuelve la matriz a
      // la inicial, como antes de recorrer Floyd.
      mensajeReinicio: (estructura) => (deUnVertice(estructura)
        ? `${NOMBRES[algoritmoDe(estructura.parametros)]} reiniciado: el grafo queda sin marcar.`
        : conConceptos(estructura.parametros) ? 'Reiniciado: la matriz de distancias vuelve a estar vacía.'
          : 'Floyd reiniciado: la matriz vuelve a la inicial.'),
      mensajeLienzoVacio: {
        titulo: 'Defina el grafo para hallar sus caminos mínimos'
      },
      mensajeDerivacion: (estructura) => (conConceptos(estructura.parametros)
        ? 'Dijkstra desde cada vértice iniciado: cada uno da su fila de distancias.'
        : {
        [ALGORITMOS.FLOYD]: 'Floyd iniciado: cada vértice j se prueba como intermedio entre i y k.',
        [ALGORITMOS.DIJKSTRA]: 'Dijkstra iniciado: la menor etiqueta temporal se hace permanente.',
        [ALGORITMOS.BELLMAN]: 'Función ordinal iniciada; después, Bellman.'
      }[algoritmoDe(estructura.parametros)]),
      mensajeCreacion: (estructura) => {
        const grafo = grafoDe(estructura);
        return `Grafo creado: ${grafo.vertices.length} vértices, ${grafo.aristas.length} aristas, `
          + `${grafo.tipo === dominio.grafo.TIPOS.DIRIGIDO ? 'dirigido' : 'no dirigido'}, `
          + `${grafo.conPesos ? 'con pesos' : 'sin pesos (cada arista vale 1)'}.`
          + (deUnVertice(estructura) ? ` ${NOMBRES[estructura.parametros.algoritmo]} de ${estructura.parametros.inicio} a ${estructura.parametros.fin}.`
            : conConceptos(estructura.parametros) ? ' Dijkstra desde cada vértice, y los conceptos.' : '');
      },
      detalleReciente: (estructura) => {
        const p = estructura.parametros;
        return deUnVertice(estructura)
          ? `${NOMBRES[p.algoritmo]} ${p.inicio} → ${p.fin} · ${grafoDe(estructura).vertices.length} vértices`
          : `${conConceptos(p) ? 'Dijkstra · conceptos · ' : ''}${describirGrafo(grafoDe(estructura))}`;
      },
      alCrear: ({ estructura }) => (deUnVertice(estructura)
        ? algoritmos.caminos.recorrer(grafoDe(estructura), estructura.parametros)
        : conConceptos(estructura.parametros) ? algoritmos.caminos.conceptos(grafoDe(estructura))
          : algoritmos.floyd.recorrer(grafoDe(estructura))),
      // La matriz y los conceptos se dibujan desde el paso: el final los
      // hereda, con las líneas de los conceptos, pero sin resaltar nada.
      conservarAlFinal: ['matriz', 'conceptos', 'calculo', 'tituloCalculo', 'fase', 'cambios',
        'caminos', 'algoritmo', 'etiquetas', 'estados', 'marcadas', 'tabla', 'ruta', 'inicio', 'fin', 'suma', 'distancia',
        'permanentes', 'numerados', 'evaluados'],
      nombreArchivo: (estructura) => {
        const grafo = grafoDe(estructura);
        return `${algoritmoDe(estructura.parametros)}${conConceptos(estructura.parametros) ? '-conceptos' : ''}-${grafo.vertices.length}v-${grafo.tipo}`;
      },
      vistaPrevia: (datos) => {
        const lectura = leer(datos.get('aristas'), { algoritmo: datos.get('algoritmo'), tipo: String(datos.get('tipo') || TIPOS.NO_DIRIGIDO) });
        return lectura.valido ? lectura.grafo : null;
      },
      parametros: [
        {
          nombre: 'algoritmo',
          etiqueta: 'Algoritmo',
          botones: 'grandes',
          opciones: [
            { valor: ALGORITMOS.FLOYD, etiqueta: 'Floyd', icono: 'floyd', ayuda: 'Entre todos los pares de vértices.' },
            { valor: ALGORITMOS.DIJKSTRA, etiqueta: 'Dijkstra', icono: 'dijkstra', ayuda: 'Desde un vértice; acepta ciclos.' },
            { valor: ALGORITMOS.BELLMAN, etiqueta: 'Función ordinal y Bellman', corta: 'Bellman', icono: 'bellman', ayuda: 'Desde un vértice; pide un grafo dirigido sin ciclos.' }
          ],
          ayuda: 'Floyd, entre todos los pares. Dijkstra y Bellman, desde un vértice; Bellman pide un grafo dirigido sin ciclos.',
          validar: (entrada) => {
            const valor = entrada || ALGORITMOS.FLOYD;
            return NOMBRES[valor] ? { valido: true, valor } : { valido: false, mensaje: 'Elija el algoritmo.' };
          }
        },
        { ...PARAMETRO_TIPO_DE_GRAFO, porDefecto: 'dirigido', soloCon: { parametro: 'algoritmo', valor: [ALGORITMOS.FLOYD, ALGORITMOS.DIJKSTRA] } },
        {
          nombre: 'hallar',
          etiqueta: 'Qué hallar con Dijkstra',
          corta: 'Hallar',
          soloCon: { parametro: 'algoritmo', valor: ALGORITMOS.DIJKSTRA },
          botones: 'chicos',
          opciones: [
            { valor: 'ruta', etiqueta: 'La ruta mínima de un vértice a otro', corta: 'Ruta mínima', cifra: 'a→b', ayuda: 'Dijkstra desde el vértice inicial, paso a paso, hasta el final.' },
            { valor: 'conceptos', etiqueta: 'Centro, radio, diámetro y mediana', corta: 'Centro y radio', cifra: 'e(v)', ayuda: 'Dijkstra desde cada vértice da la matriz de distancias, y de ella salen los conceptos, como en el material.' }
          ],
          ayuda: 'La ruta, de un vértice a otro; o Dijkstra desde cada vértice, y los conceptos.',
          validar: (entrada) => (entrada === 'conceptos' ? { valido: true, valor: 'conceptos' } : { valido: true, valor: 'ruta' })
        },
        {
          ...PARAMETRO_ARISTAS,
          // Floyd numera desde 1; Dijkstra y Bellman, desde 0 como el docente,
          // o con letras. Bellman es dirigido siempre.
          grafo: {
            esquemas: (datos) => (algoritmoDe({ algoritmo: datos.get('algoritmo') }) === ALGORITMOS.FLOYD ? ['n:1'] : ['n:0', 'n:1', 'A']),
            pesos: true,
            ponderadoPorDefecto: true,
            maximo: dominio.grafo.VERTICES_MAXIMOS,
            dirigido: (datos) => datos.get('algoritmo') === ALGORITMOS.BELLMAN || datos.get('tipo') === TIPOS.DIRIGIDO
          },
          ayuda: `Una por renglón: origen, destino y, si tiene, su peso. Sin peso vale 1. Hasta ${dominio.grafo.VERTICES_MAXIMOS} vértices: en Floyd, numerados desde 1; en Dijkstra y Bellman, desde 0 o con letras.`,
          validar: (entrada, { parametros }) => {
            const lectura = leer(entrada, parametros);
            if (!lectura.valido) return { valido: false, mensaje: lectura.mensaje };
            if (parametros.algoritmo === ALGORITMOS.FLOYD) return { valido: true, valor: dominio.grafo.comoTexto(lectura.grafo) };
            if (parametros.algoritmo === ALGORITMOS.BELLMAN) {
              const { ciclo } = dominio.caminos.funcionOrdinal(lectura.grafo);
              if (ciclo) return { valido: false, mensaje: `La función ordinal no se aplica con ciclos, y hay uno: ${ciclo.join(' → ')}. Dijkstra sí los acepta.` };
            }
            return { valido: true, valor: dominio.caminos.comoTexto(lectura.grafo) };
          }
        },
        {
          nombre: 'inicio',
          etiqueta: 'Vértice inicial',
          corta: 'Inicial',
          grupo: 'Ruta',
          soloCon: soloDeUno,
          marcador: '0',
          ayuda: 'Vacío, el primero; en Bellman, el 0 de la función ordinal.',
          validar: (entrada, { parametros }) => extremo(entrada, parametros, (orden) => orden[0])
        },
        {
          nombre: 'fin',
          etiqueta: 'Vértice final',
          corta: 'Final',
          grupo: 'Ruta',
          soloCon: soloDeUno,
          marcador: '5',
          ayuda: 'Hasta dónde va la ruta. Vacío, el último.',
          validar: (entrada, { parametros }) => {
            const otros = (orden) => orden.filter((v) => v !== parametros.inicio);
            const dato = extremo(entrada, parametros, (orden) => otros(orden)[otros(orden).length - 1]);
            return dato.valido && dato.valor && dato.valor === parametros.inicio
              ? { valido: false, mensaje: `El inicio y el final son el mismo vértice, ${dato.valor}.` }
              : dato;
          }
        }
      ],
      casillasRelevantes: () => [],
      describirCasilla: ({ ocupada }) => ({ estado: ocupada ? 'ocupada' : 'vacia' }),
      // Mientras corre Floyd, lo que cuesta; con los conceptos, sus cuatro
      // valores (maqueta C, 2026-10-22). Son las mismas cuatro casillas con
      // otro rótulo: el panel no cambia de tamaño al pasar de una fase a otra.
      metricas: (() => {
        const conConceptos = (paso) => Boolean(paso && paso.conceptos);
        const conjunto = (vertices) => `{${vertices.join(', ')}}`;
        // Dijkstra y Bellman: lo que va hecho y, al final, la distancia.
        const avance = (paso, estructura) => {
          const total = grafoDe(estructura).vertices.length;
          if (!paso || !paso.caminos) return '—';
          const hechos = paso.fase === 'dijkstra' ? paso.permanentes.length : paso.fase === 'ordinal' ? paso.numerados : paso.evaluados;
          return `${hechos} de ${total}`;
        };
        return [
          {
            id: 'primera',
            etiqueta: 'Comparaciones',
            etiquetaSegun: ({ paso, estructura }) => {
              if (deUnVertice(estructura)) {
                if (algoritmoDe(estructura.parametros) === ALGORITMOS.DIJKSTRA) return 'Permanentes';
                return paso && paso.fase === 'bellman' ? 'Evaluados' : 'Numerados';
              }
              return conConceptos(paso) ? 'Radio' : 'Comparaciones';
            },
            valor: ({ paso, estructura }) => {
              if (deUnVertice(estructura)) return avance(paso, estructura);
              return conConceptos(paso) ? String(paso.conceptos.radio) : String(paso ? paso.comparaciones || 0 : 0);
            }
          },
          {
            id: 'segunda',
            etiqueta: 'Cambios en D',
            etiquetaSegun: ({ paso, estructura }) => {
              if (deUnVertice(estructura)) return 'Distancia';
              // Con Dijkstra desde cada vértice, lo que cambia son las etiquetas.
              const conDijkstra = estructura && algoritmoDe(estructura.parametros) === ALGORITMOS.DIJKSTRA;
              return conConceptos(paso) ? 'Diámetro' : conDijkstra ? 'Mejoras' : 'Cambios en D';
            },
            valor: ({ paso, estructura }) => {
              if (deUnVertice(estructura)) return paso && paso.ruta !== undefined ? (paso.ruta ? String(paso.distancia) : '∞') : '—';
              return conConceptos(paso) ? String(paso.conceptos.diametro) : String(paso ? paso.cambios || 0 : 0);
            }
          },
          {
            id: 'tercera',
            etiqueta: 'Vértices',
            etiquetaSegun: ({ paso }) => (conConceptos(paso) ? 'Centro' : 'Vértices'),
            valor: ({ paso, estructura }) => {
              if (conConceptos(paso)) return conjunto(paso.conceptos.centro);
              const grafo = grafoDe(estructura);
              return grafo ? String(grafo.vertices.length) : '—';
            }
          },
          {
            id: 'cuarta',
            etiqueta: 'Aristas',
            etiquetaSegun: ({ paso }) => (conConceptos(paso) ? 'Mediana' : 'Aristas'),
            valor: ({ paso, estructura }) => {
              if (conConceptos(paso)) return conjunto(paso.conceptos.mediana);
              const grafo = grafoDe(estructura);
              return grafo ? String(grafo.aristas.length) : '—';
            }
          }
        ];
      })()
      };
    })(),

    // Representación matricial (CLAUDE.md 5.13): la matriz de incidencia, de
    // adyacencia de vértices o de adyacencia de aristas, con su estructura de
    // adyacencia al lado, llenándose una fila por paso. Se arma como Floyd: el
    // grafo sale de los parámetros, y crearlo arranca el llenado. Circuitos y
    // conjuntos de corte quedan fuera hasta que el docente aclare cómo elige
    // los fundamentales (ver §5.12, «Lo que el material dejó abierto»).
    representacion: {
      // La descripción larga va en el encabezado del tema; el menú lleva una
      // corta (2026-10-28).
      descripcion: 'Incidencia y adyacencia, en matriz y en estructura de adyacencia',
      orientacion: 'grafo',
      nombresDeAristas: true,
      calculo: true,
      // Repite lo que dice el aviso: en una ventana chica se suelta para que
      // quepa la matriz (ver `ajustarGrafo`).
      calculoPrescindible: true,
      tituloCalculo: 'Fila',
      calculoSoloEnOperacion: true,
      sinTamano: true,
      sinLongitud: true,
      sinOperaciones: true,
      sinClaves: true,
      tamano: () => ({ n: 1, l: 1 }),
      nombreEstructura: 'grafo',
      mensajeReinicio: 'Matriz vaciada: sus filas vuelven a estar sin llenar.',
      mensajeLienzoVacio: {
        titulo: 'Defina el grafo para ver sus matrices'
      },
      mensajeDerivacion: 'Llenado iniciado: una fila por paso.',
      mensajeCreacion: (estructura) => {
        const grafo = grafoDeLaEstructura(estructura);
        return `Grafo creado: ${grafo.vertices.length} vértices, ${grafo.aristas.length} aristas `
          + `(${grafo.aristas.map((a) => a.nombre).join(', ')}), ${grafo.tipo === dominio.grafo.TIPOS.DIRIGIDO ? 'dirigido' : 'no dirigido'}.`;
      },
      detalleReciente: (estructura) => {
        const p = estructura.parametros;
        return `${describirGrafo(grafoDeLaEstructura(estructura))} · ${algoritmos.representacion.TITULOS[p.representacion].replace('Matriz de ', '')}`;
      },
      alCrear: ({ estructura }) => algoritmos.representacion.recorrer(grafoDeLaEstructura(estructura), {
        representacion: estructura.parametros.representacion,
        caso: estructura.parametros.caso
      }),
      // Antes de llenarse —recién vaciada— se dibuja con todas sus filas
      // sin llenar.
      representacionDe: (estructura, grafo) => dominio.grafo.representar(grafo, {
        representacion: estructura.parametros.representacion,
        caso: estructura.parametros.caso
      }),
      tituloRepresentacion: (r) => algoritmos.representacion.TITULOS[r.representacion]
        + (r.dirigido && r.representacion !== dominio.grafo.REPRESENTACIONES.INCIDENCIA ? ` · caso ${r.caso}` : ''),
      conservarAlFinal: ['representacion', 'filasLlenas', 'distintos', 'calculo', 'tituloCalculo'],
      nombreArchivo: (estructura) => {
        const grafo = grafoDeLaEstructura(estructura);
        return `${estructura.parametros.representacion}-${grafo.vertices.length}v-${grafo.tipo}`;
      },
      vistaPrevia: vistaPreviaDeGrafo,
      parametros: [
        {
          nombre: 'representacion',
          etiqueta: 'Representación',
          botones: 'grandes',
          opciones: [
            { valor: 'incidencia', etiqueta: 'Matriz de incidencia', icono: 'incidencia' },
            { valor: 'adyacencia-vertices', etiqueta: 'Adyacencia de vértices', icono: 'de-vertices' },
            { valor: 'adyacencia-aristas', etiqueta: 'Adyacencia de aristas', icono: 'de-aristas' }
          ],
          ayuda: 'Cada una con su estructura de adyacencia al lado.',
          validar: (entrada) => (Object.values(dominio.grafo.REPRESENTACIONES).includes(entrada)
            ? { valido: true, valor: entrada }
            : { valido: false, mensaje: 'Elija una representación.' })
        },
        // El tipo, segundo: lo primero es lo que hace el tema, como en los
        // demás temas de grafos (pedido del usuario, 2026-11-29).
        { ...PARAMETRO_TIPO_DE_GRAFO, porDefecto: 'dirigido' },
        {
          nombre: 'caso',
          etiqueta: 'Valores en un dirigido',
          corta: 'Valores',
          botones: 'chicos',
          opciones: [
            { valor: '1', etiqueta: 'Caso 1: 1 y 0', corta: '1 y 0', cifra: '1' },
            { valor: '2', etiqueta: 'Caso 2: 1, −1 y 0', corta: '1, −1 y 0', cifra: '2' }
          ],
          ayuda: 'Para la adyacencia de un grafo dirigido, como en los ejemplos del docente. La incidencia dirigida lleva siempre 1 donde la arista sale y −1 donde llega.',
          validar: (entrada) => (entrada === '1' || entrada === '2'
            ? { valido: true, valor: Number(entrada) }
            : { valido: false, mensaje: 'Elija el caso 1 o el caso 2.' })
        },
        // **Con pesos** (pedido del docente, 2026-11-29): la incidencia y la
        // adyacencia de vértices llevan el peso de cada arista.
        { ...PARAMETRO_ARISTAS, grafo: { ...PARAMETRO_ARISTAS.grafo, pesos: true } }
      ],
      casillasRelevantes: () => [],
      describirCasilla: ({ ocupada }) => ({ estado: ocupada ? 'ocupada' : 'vacia' }),
      metricas: [
        {
          id: 'vertices',
          etiqueta: 'Vértices',
          valor: ({ estructura }) => {
            const grafo = grafoDeLaEstructura(estructura);
            return grafo ? String(grafo.vertices.length) : '—';
          }
        },
        {
          id: 'aristas',
          etiqueta: 'Aristas',
          valor: ({ estructura }) => {
            const grafo = grafoDeLaEstructura(estructura);
            return grafo ? String(grafo.aristas.length) : '—';
          }
        },
        {
          id: 'filas',
          etiqueta: 'Filas llenas',
          // «2 de 5» es largo: en dos columnas se partía en tres renglones.
          ancha: true,
          valor: ({ paso }) => (paso && paso.representacion
            ? `${paso.filasLlenas} de ${paso.representacion.filas.length}`
            : '—')
        },
        {
          id: 'distintos',
          etiqueta: 'Distintos de 0',
          valor: ({ paso }) => (paso && paso.distintos !== undefined ? String(paso.distintos) : '0')
        }
      ]
    },

    // Coloreado y particionamiento (CLAUDE.md 5.14): colorear los vértices o
    // las aristas en orden con el primer color libre de R, N, A, V, o armar
    // el polinomio cromático con la fórmula general. Se arma como los otros
    // temas de grafos. **Acepta dirigidos** (pedido del usuario, 2026-11-26):
    // colorear no depende de la dirección, y así el grafo de la matricial o de
    // caminos mínimos se colorea tal cual (CLAUDE.md 5.14).
    coloreado: {
      // La descripción larga va en el encabezado del tema; el menú lleva una
      // corta (2026-10-28).
      descripcion: 'Vértices y aristas con el primer color libre, y el polinomio cromático',
      orientacion: 'grafo',
      coloreado: true,
      nombresDeAristas: true,
      calculo: true,
      // Repite la tabla y el aviso: en una ventana chica se suelta para que
      // quepan (ver `ajustarGrafo`).
      calculoPrescindible: true,
      tituloCalculo: 'Coloreado',
      calculoSoloEnOperacion: true,
      sinTamano: true,
      sinLongitud: true,
      sinOperaciones: true,
      sinClaves: true,
      tamano: () => ({ n: 1, l: 1 }),
      nombreEstructura: 'grafo',
      mensajeReinicio: 'Coloreado borrado: el grafo vuelve a estar sin colores.',
      mensajeLienzoVacio: {
        titulo: 'Defina el grafo para colorearlo'
      },
      mensajeDerivacion: 'Coloreado iniciado.',
      mensajeCreacion: (estructura) => {
        const grafo = grafoDeLaEstructura(estructura);
        const tipo = grafo.tipo === dominio.grafo.TIPOS.DIRIGIDO ? ' dirigido' : '';
        return `Grafo${tipo} creado: ${grafo.vertices.length} vértices, ${grafo.aristas.length} aristas (${grafo.aristas.map((a) => a.nombre).join(', ')})`
          + (grafo.conPesos ? ', con pesos: no cambian los colores.' : '.');
      },
      detalleReciente: (estructura) => {
        const grafo = grafoDeLaEstructura(estructura);
        const que = { vertices: 'vértices', aristas: 'aristas', polinomio: 'polinomio cromático' }[estructura.parametros.modo];
        return `${describirGrafo(grafo)} · ${que}`;
      },
      alCrear: ({ estructura }) => algoritmos.coloreado.recorrer(grafoDeLaEstructura(estructura), {
        modo: estructura.parametros.modo,
        lambda: estructura.parametros.lambda
      }),
      conservarAlFinal: ['modo', 'tabla', 'colores', 'filasLlenas', 'usados', 'delta', 'minimo', 'optimo',
        'polinomio', 'valor', 'lambda', 'calculo', 'tituloCalculo'],
      nombreArchivo: (estructura) => `coloreado-${estructura.parametros.modo}-${grafoDeLaEstructura(estructura).vertices.length}v`,
      vistaPrevia: vistaPreviaDeGrafo,
      parametros: [
        {
          nombre: 'modo',
          etiqueta: 'Qué colorear',
          botones: 'grandes',
          opciones: [
            { valor: 'vertices', etiqueta: 'Vértices', icono: 'de-vertices' },
            { valor: 'aristas', etiqueta: 'Aristas', icono: 'de-aristas' },
            { valor: 'polinomio', etiqueta: 'Polinomio cromático', cifra: 'P(λ)' }
          ],
          ayuda: 'En orden, cada uno con el primer color libre de R, N, A, V.',
          validar: (entrada) => (Object.values(dominio.coloreado.MODOS).includes(entrada)
            ? { valido: true, valor: entrada }
            : { valido: false, mensaje: 'Elija qué colorear.' })
        },
        // No dirigido de entrada, que es como se colorea en clase. En un
        // dirigido, «1 2» y «2 1» son dos aristas: al colorear aristas se
        // tocan en sus dos extremos y llevan colores distintos.
        {
          ...PARAMETRO_TIPO_DE_GRAFO,
          ayuda: 'Colorear no depende de la dirección. En un dirigido se dibujan las flechas, y «1 2» y «2 1» son dos aristas.'
        },
        {
          nombre: 'lambda',
          etiqueta: 'Colores disponibles (λ)',
          corta: 'λ',
          grupo: 'Colores',
          tipo: 'numero',
          marcador: '3',
          ayuda: 'Para evaluar el polinomio: P(λ) cuenta las formas de colorear con λ colores.',
          validar: (entrada) => {
            if (entrada.trim() === '') return { valido: true, valor: 3 };
            const valor = Number(entrada);
            return Number.isInteger(valor) && valor >= 1 && valor <= dominio.grafo.VERTICES_MAXIMOS
              ? { valido: true, valor }
              : { valido: false, mensaje: `Los colores disponibles (λ) son un entero de 1 a ${dominio.grafo.VERTICES_MAXIMOS}.` };
          }
        },
        // **También ponderado** (pedido del docente, 2026-11-29: que se vea
        // la ponderación aunque el tema no la use). Los pesos se dibujan y
        // no cambian el coloreado.
        { ...PARAMETRO_ARISTAS, grafo: { ...PARAMETRO_ARISTAS.grafo, pesos: true } }
      ],
      casillasRelevantes: () => [],
      describirCasilla: ({ ocupada }) => ({ estado: ocupada ? 'ocupada' : 'vacia' }),
      metricas: (() => {
        const esPolinomio = (paso) => Boolean(paso && paso.modo === dominio.coloreado.MODOS.POLINOMIO);
        const esAristas = (paso) => Boolean(paso && paso.modo === dominio.coloreado.MODOS.ARISTAS);
        const alTerminar = (paso) => Boolean(paso && paso.minimo !== undefined);
        return [
          {
            id: 'vertices',
            etiqueta: 'Vértices',
            valor: ({ estructura }) => {
              const grafo = grafoDeLaEstructura(estructura);
              return grafo ? String(grafo.vertices.length) : '—';
            }
          },
          {
            id: 'aristas',
            etiqueta: 'Aristas',
            valor: ({ estructura }) => {
              const grafo = grafoDeLaEstructura(estructura);
              return grafo ? String(grafo.aristas.length) : '—';
            }
          },
          {
            id: 'colores',
            etiqueta: 'Colores usados',
            etiquetaSegun: ({ paso }) => (esPolinomio(paso) ? 'χ(G)' : 'Colores usados'),
            valor: ({ paso }) => {
              if (esPolinomio(paso)) return alTerminar(paso) ? String(paso.minimo) : '—';
              return paso && paso.usados !== undefined ? String(paso.usados) : '0';
            }
          },
          {
            id: 'cuarta',
            etiqueta: 'Coloreados',
            etiquetaSegun: ({ paso }) => {
              if (esPolinomio(paso)) return `P(${paso.lambda})`;
              if (esAristas(paso)) return alTerminar(paso) ? 'χ′(G)' : 'Grado máximo Δ';
              return alTerminar(paso) ? 'χ(G)' : 'Coloreados';
            },
            valor: ({ paso }) => {
              if (!paso || !paso.tabla) return '—';
              if (esPolinomio(paso)) return paso.valor !== undefined ? String(paso.valor) : '—';
              if (alTerminar(paso)) return String(paso.minimo);
              if (esAristas(paso)) return String(paso.delta);
              return `${paso.filasLlenas} de ${paso.tabla.length}`;
            }
          }
        ];
      })()
    },

    // Operaciones entre grafos (CLAUDE.md 5.15): los productos —cartesiano
    // G₁ × G₂, tensorial G₁ ⊗ G₂ y composición G₁[G₂]—, de hasta 4 vértices
    // por grafo, y las que reúnen dos grafos que comparten vértices —unión,
    // intersección, diferencia, suma anillo y suma—, de hasta 6. Grafos
    // simples y no dirigidos, con números o letras.
    operaciones: (() => {
      const { OPERACIONES } = dominio.operaciones;
      const { COMBINACIONES } = dominio.combinaciones;
      const reune = (operacion) => dominio.combinaciones.es(operacion);
      const de = (operacion) => (reune(operacion) ? algoritmos.combinaciones : algoritmos.operaciones);
      // **Dirigidos, y con pesos en el cartesiano y la composición** (pedido
      // del docente, 2026-11-29): los dos operandos son del tipo elegido, y
      // pesos solo donde cada arista del resultado copia una de un operando.
      // Sin tipo —los guardados antes—, no dirigidos.
      const CON_PESOS = [OPERACIONES.CARTESIANO, OPERACIONES.COMPOSICION];
      const leer = (texto, nombre, operacion, tipo) => {
        const dirigido = tipo === dominio.grafo.TIPOS.DIRIGIDO;
        return reune(operacion)
          ? dominio.combinaciones.leer(texto, nombre, dirigido)
          : dominio.operaciones.leerOperando(texto, nombre, undefined, { dirigido, pesos: CON_PESOS.includes(operacion) });
      };
      const operandos = (estructura) => {
        const p = estructura && estructura.parametros;
        if (!p) return null;
        const g1 = leer(p.aristas1, 'G₁', p.operacion, p.tipo);
        const g2 = leer(p.aristas2, 'G₂', p.operacion, p.tipo);
        return g1.valido && g2.valido ? { g1: g1.grafo, g2: g2.grafo, operacion: p.operacion } : null;
      };
      const tamano = (g) => `${g.vertices.length} v · ${g.aristas.length} a`;
      const operando = (nombre, numero, marcador) => ({
        nombre: `aristas${numero}`,
        etiqueta: `Aristas de ${nombre}`,
        tipo: 'texto-largo',
        renglones: 4,
        marcador,
        grafo: {
          esquemas: ['n:1', 'n:0', 'A', 'a', 'n:*'],
          maximo: (datos) => (reune(String(datos.get('operacion'))) ? dominio.combinaciones.VERTICES_MAXIMOS : dominio.operaciones.VERTICES_MAXIMOS),
          pesos: (datos) => CON_PESOS.includes(String(datos.get('operacion')))
        },
        ayuda: `Una por renglón, sus dos vértices: números o letras, y en el cartesiano y la composición, si tiene, su peso. Un vértice solo en su renglón queda aislado. Hasta ${dominio.combinaciones.VERTICES_MAXIMOS} vértices, o ${dominio.operaciones.VERTICES_MAXIMOS} en los productos.`,
        validar: (entrada, { parametros }) => {
          const { operacion, tipo } = parametros;
          const lectura = leer(entrada, nombre, operacion, tipo);
          // Con un peso donde no se usa, se dice por qué.
          if (!lectura.valido && !CON_PESOS.includes(operacion) && /^\s*\S+\s+\S+\s+\d+\s*$/m.test(entrada)) {
            return { valido: false, mensaje: `${nombre}: ${reune(operacion) ? 'en las operaciones de conjuntos' : 'en el producto tensorial'} las aristas no llevan peso; solo el cartesiano y la composición lo heredan. Quítelo.` };
          }
          if (!lectura.valido) return { valido: false, mensaje: lectura.mensaje };
          // La suma pide que no compartan vértices: se mira al leer G₂.
          if (numero === 2 && reune(operacion)) {
            const g1 = leer(parametros.aristas1, 'G₁', operacion, tipo);
            const impedimento = g1.valido && dominio.combinaciones.impedimento(g1.grafo, lectura.grafo, operacion);
            if (impedimento) return { valido: false, mensaje: impedimento };
          }
          return { valido: true, valor: dominio.operaciones.comoTexto(lectura.grafo) };
        }
      });
      return {
        // La descripción larga va en el encabezado del tema; el menú lleva una
        // corta (2026-10-28).
        descripcion: 'Unión, intersección, diferencia, suma, suma anillo, productos y composición de dos grafos',
        orientacion: 'grafo',
        operaciones: true,
        // El dibujo lee los operandos por aquí, con su tipo.
        operandosDe: operandos,
        calculo: true,
        // El aviso dice lo mismo: en una ventana chica se suelta para que
        // quepa el resultado (ver `ajustarGrafo`).
        calculoPrescindible: true,
        tituloCalculo: 'Operación',
        calculoSoloEnOperacion: true,
        sinTamano: true,
        sinLongitud: true,
        sinOperaciones: true,
        sinClaves: true,
        tamano: () => ({ n: 1, l: 1 }),
        nombreEstructura: 'operación',
        mensajeReinicio: 'Operación borrada: quedan los dos grafos, sin resultado.',
        mensajeLienzoVacio: {
          titulo: 'Defina G₁ y G₂ para operarlos'
        },
        mensajeDerivacion: 'Operación iniciada.',
        mensajeCreacion: (estructura) => {
          const { g1, g2, operacion } = operandos(estructura);
          return `${de(operacion).TITULOS[operacion]} ${de(operacion).SIMBOLOS[operacion]}: G₁ con ${tamano(g1)}, G₂ con ${tamano(g2)}.`;
        },
        detalleReciente: (estructura) => {
          const { g1, g2, operacion } = operandos(estructura);
          return `${de(operacion).SIMBOLOS[operacion]} · ${g1.vertices.length} y ${g2.vertices.length} vértices`;
        },
        alCrear: ({ estructura }) => {
          const { g1, g2, operacion } = operandos(estructura);
          return de(operacion).recorrer(g1, g2, operacion);
        },
        conservarAlFinal: ['operacion', 'g1', 'g2', 'resultado', 'hechas', 'nuevasDesde', 'usa', 'paresResaltados',
          'combinacion', 'verticesNuevos', 'conjuntos', 'cuenta', 'calculo', 'tituloCalculo'],
        nombreArchivo: (estructura) => {
          const { g1, g2, operacion } = operandos(estructura);
          return `operacion-${operacion}-${g1.vertices.length}x${g2.vertices.length}`;
        },
        vistaPrevia: (datos) => {
          const operacion = String(datos.get('operacion'));
          const tipo = datos.get('tipo');
          const g1 = leer(datos.get('aristas1'), 'G₁', operacion, tipo);
          const g2 = leer(datos.get('aristas2'), 'G₂', operacion, tipo);
          if (!g1.valido && !g2.valido) return null;
          return { g1: g1.valido ? g1.grafo : null, g2: g2.valido ? g2.grafo : null, operacion };
        },
        parametros: [
          {
            nombre: 'operacion',
            etiqueta: 'Operación',
            botones: 'chicos',
            opciones: [
              { valor: COMBINACIONES.UNION, etiqueta: 'Unión  G₁ ∪ G₂', corta: 'Unión', cifra: '∪', ayuda: 'G₁ ∪ G₂' },
              { valor: COMBINACIONES.INTERSECCION, etiqueta: 'Intersección  G₁ ∩ G₂', corta: 'Intersección', cifra: '∩', ayuda: 'G₁ ∩ G₂' },
              { valor: COMBINACIONES.DIFERENCIA, etiqueta: 'Diferencia  G₁ − G₂', corta: 'Diferencia', cifra: '−', ayuda: 'G₁ − G₂' },
              { valor: COMBINACIONES.SUMA_ANILLO, etiqueta: 'Suma anillo  G₁ ⊕ G₂', corta: 'Suma anillo', cifra: '⊕', ayuda: 'G₁ ⊕ G₂' },
              { valor: COMBINACIONES.SUMA, etiqueta: 'Suma  G₁ + G₂', corta: 'Suma', cifra: '+', ayuda: 'G₁ + G₂' },
              { valor: OPERACIONES.CARTESIANO, etiqueta: 'Producto cartesiano  G₁ × G₂', corta: 'Cartesiano', cifra: '×', ayuda: 'G₁ × G₂' },
              { valor: OPERACIONES.TENSORIAL, etiqueta: 'Producto tensorial  G₁ ⊗ G₂', corta: 'Tensorial', cifra: '⊗', ayuda: 'G₁ ⊗ G₂' },
              { valor: OPERACIONES.COMPOSICION, etiqueta: 'Composición  G₁[G₂]', corta: 'Composición', cifra: '[]', ayuda: 'G₁[G₂]' }
            ],
            ayuda: 'Dos vértices con el mismo nombre son el mismo; en los productos, los vértices son los pares (u, v).',
            validar: (entrada) => (Object.values(OPERACIONES).includes(entrada) || reune(entrada)
              ? { valido: true, valor: entrada }
              : { valido: false, mensaje: 'Elija la operación.' })
          },
          // Entra en no dirigido; vale para los dos operandos.
          {
            ...PARAMETRO_TIPO_DE_GRAFO,
            ayuda: 'Los dos operandos son del mismo tipo. En la suma de dirigidos, las aristas nuevas van en los dos sentidos.'
          },
          operando('G₁', 1, '1 2\n2 3'),
          operando('G₂', 2, '2 3\n3 4')
        ],
        casillasRelevantes: () => [],
        describirCasilla: ({ ocupada }) => ({ estado: ocupada ? 'ocupada' : 'vacia' }),
        metricas: [
          {
            id: 'g1',
            etiqueta: 'G₁',
            valor: ({ estructura }) => {
              const o = operandos(estructura);
              return o ? tamano(o.g1) : '—';
            }
          },
          {
            id: 'g2',
            etiqueta: 'G₂',
            valor: ({ estructura }) => {
              const o = operandos(estructura);
              return o ? tamano(o.g2) : '—';
            }
          },
          {
            id: 'vertices',
            etiqueta: 'Vértices',
            valor: ({ estructura }) => {
              const o = operandos(estructura);
              if (!o) return '—';
              if (reune(o.operacion)) return String(dominio.combinaciones.combinar(o.g1, o.g2, o.operacion).vertices.length);
              return String(o.g1.vertices.length * o.g2.vertices.length);
            }
          },
          {
            id: 'aristas',
            etiqueta: 'Aristas',
            valor: ({ paso }) => {
              if (!paso || !paso.resultado) return '—';
              const total = paso.resultado.aristas.length;
              return paso.hechas === total && paso.cuenta ? String(total) : `${paso.hechas} de ${total}`;
            }
          }
        ]
      };
    })(),

    // Operaciones sobre un solo grafo (CLAUDE.md 5.19): insertar y borrar un
    // vértice o una arista, fusionar vértices, contraer una arista y el
    // complemento. Grafo simple y no dirigido, hasta 8 vértices.
    transformaciones: (() => {
      const modelo = dominio.transformaciones;
      const { TRANSFORMACIONES: T, VERTICES_MAXIMOS } = modelo;
      const { NOMBRES } = algoritmos.transformaciones;
      // **Dirigido o no, y con pesos** (pedido del docente, 2026-11-29). Sin
      // tipo —los guardados antes— es no dirigido.
      const leer = (texto, tipo) => modelo.leer(texto, { dirigido: tipo === dominio.grafo.TIPOS.DIRIGIDO });
      const grafoDe = (estructura) => {
        const p = estructura && estructura.parametros;
        return p && p.aristas ? leer(p.aristas, p.tipo).grafo : null;
      };
      const con = (...operaciones) => ({ parametro: 'operacion', valor: operaciones });
      const datosDe = (estructura) => {
        const p = estructura.parametros;
        const par = (texto) => String(texto).split(' ');
        switch (p.operacion) {
          case T.INSERTAR_VERTICE: return { vertice: p.vertice, vecinos: p.vecinos ? p.vecinos.split(' ') : [] };
          case T.BORRAR_VERTICE: return { vertice: p.vertice };
          case T.FUSIONAR_VERTICES: return { par: par(p.fusion) };
          case T.COMPLEMENTO: return {};
          default: return { par: par(p.arista) };
        }
      };
      // Un dato se valida contra el grafo, que va antes en el formulario.
      const contraElGrafo = (leerDato) => (entrada, { parametros }) => {
        const lectura = leer(parametros.aristas, parametros.tipo);
        if (!lectura.valido) return { valido: true, valor: '' };
        const dato = leerDato(entrada, lectura.grafo, parametros.operacion);
        if (!dato.valido) return dato;
        return { valido: true, valor: dato.vertice || (dato.par || dato.vecinos).join(' ') };
      };
      return {
        descripcion: 'Insertar y borrar vértices y aristas, fusionar vértices, contraer aristas y complemento',
        orientacion: 'grafo',
        transformaciones: true,
        leerGrafo: (texto, p = {}) => leer(texto, p.tipo),
        calculo: true,
        calculoPrescindible: true,
        tituloCalculo: 'Operación',
        calculoSoloEnOperacion: true,
        sinTamano: true,
        sinLongitud: true,
        sinOperaciones: true,
        sinClaves: true,
        tamano: () => ({ n: 1, l: 1 }),
        nombreEstructura: 'operación',
        mensajeReinicio: 'Operación borrada: queda G como se escribió.',
        mensajeLienzoVacio: {
          titulo: 'Defina el grafo: sus vértices y sus aristas'
        },
        mensajeDerivacion: 'Operación iniciada.',
        mensajeCreacion: (estructura) => {
          const grafo = grafoDe(estructura);
          const { operacion } = estructura.parametros;
          return `${NOMBRES[operacion]}: G${grafo.dirigido ? ' dirigido' : ''} con ${grafo.vertices.length} vértices y ${grafo.aristas.length} aristas${grafo.pesos ? ', con pesos' : ''}.`;
        },
        detalleReciente: (estructura) => {
          const { operacion } = estructura.parametros;
          return operacion === T.COMPLEMENTO
            ? `Complemento · ${grafoDe(estructura).vertices.length} vértices`
            : algoritmos.transformaciones.simbolo(operacion, datosDe(estructura));
        },
        alCrear: ({ estructura }) => algoritmos.transformaciones.recorrer(
          grafoDe(estructura), estructura.parametros.operacion, datosDe(estructura)
        ),
        conservarAlFinal: ['transformacion', 'g', 'universo', 'fundido', 'nombreResultado', 'parcial', 'marcas', 'cuenta',
          'calculo', 'tituloCalculo'],
        nombreArchivo: (estructura) => `${estructura.parametros.operacion}-${grafoDe(estructura).vertices.length}v`,
        vistaPrevia: (datos) => {
          const lectura = leer(datos.get('aristas'), datos.get('tipo'));
          return lectura.valido ? lectura.grafo : null;
        },
        parametros: [
          {
            nombre: 'operacion',
            etiqueta: 'Operación',
            botones: 'chicos',
            opciones: Object.values(T).map((valor) => ({
              valor, etiqueta: NOMBRES[valor], icono: valor,
              // «Fusionar» a secas desde que se elige el tipo (2026-11-29): la
              // cinta no cabía a 1280 px; el nombre entero, al pasar el mouse.
              corta: valor === T.CONTRAER_ARISTA ? 'Contraer arista' : valor === T.FUSIONAR_VERTICES ? 'Fusionar' : undefined
            })),
            validar: (entrada) => (Object.values(T).includes(entrada)
              ? { valido: true, valor: entrada }
              : { valido: false, mensaje: 'Elija la operación.' })
          },
          // Entra en no dirigido.
          {
            ...PARAMETRO_TIPO_DE_GRAFO,
            ayuda: 'En un dirigido, «1 2» y «2 1» son dos arcos, al fusionar cada uno conserva su sentido y el complemento son los pares ordenados que faltan.'
          },
          {
            nombre: 'aristas',
            etiqueta: 'Aristas de G',
            tipo: 'texto-largo',
            renglones: 6,
            marcador: '1 2\n2 3\n3 4',
            grafo: { esquemas: ['n:1', 'n:0', 'A', 'a', 'n:*'], maximo: VERTICES_MAXIMOS, pesos: true },
            ayuda: `Una por renglón, sus dos vértices —números o letras— y, si tiene, su peso. Un vértice solo en su renglón queda aislado. Hasta ${VERTICES_MAXIMOS} vértices.`,
            validar: (entrada, { parametros }) => {
              const lectura = leer(entrada, parametros.tipo);
              return lectura.valido
                ? { valido: true, valor: dominio.operaciones.comoTexto(lectura.grafo) }
                : { valido: false, mensaje: lectura.mensaje };
            }
          },
          {
            nombre: 'vertice',
            etiqueta: 'Vértice',
            grupo: 'Datos de la operación',
            soloCon: con(T.INSERTAR_VERTICE, T.BORRAR_VERTICE),
            marcador: '5',
            ayuda: 'Al insertar, uno que no esté en G; al borrar, uno que esté.',
            validar: contraElGrafo(modelo.leerVertice)
          },
          {
            nombre: 'vecinos',
            etiqueta: 'Se une con',
            // Corto desde que se elige el tipo: la cinta no cabía en un portátil.
            corta: 'Vecinos',
            grupo: 'Datos de la operación',
            soloCon: con(T.INSERTAR_VERTICE),
            marcador: '1 3',
            ayuda: 'Vértices de G, separados por espacios. Vacío, queda aislado. En un dirigido, «3» es el arco hacia 3 y «<3» el que llega desde 3; con pesos, «3:5» le da peso 5.',
            validar: contraElGrafo(modelo.leerVecinos)
          },
          {
            nombre: 'arista',
            etiqueta: 'Arista',
            grupo: 'Datos de la operación',
            soloCon: con(T.INSERTAR_ARISTA, T.BORRAR_ARISTA, T.CONTRAER_ARISTA),
            marcador: '1 2',
            ayuda: 'Sus dos vértices; en un dirigido, de dónde a dónde. Al insertar con pesos, el tercero es su peso: «1 2 5».',
            validar: contraElGrafo(modelo.leerPar)
          },
          {
            nombre: 'fusion',
            etiqueta: 'Vértices que se fusionan',
            corta: 'Vértices',
            grupo: 'Datos de la operación',
            soloCon: con(T.FUSIONAR_VERTICES),
            marcador: '2 4',
            ayuda: 'Dos vértices de G, adyacentes o no.',
            validar: contraElGrafo(modelo.leerPar)
          }
        ],
        casillasRelevantes: () => [],
        describirCasilla: ({ ocupada }) => ({ estado: ocupada ? 'ocupada' : 'vacia' }),
        metricas: [
          {
            id: 'v',
            etiqueta: '|V|',
            valor: ({ estructura }) => {
              const grafo = grafoDe(estructura);
              return grafo ? String(grafo.vertices.length) : '—';
            }
          },
          {
            id: 'a',
            etiqueta: '|A|',
            valor: ({ estructura }) => {
              const grafo = grafoDe(estructura);
              return grafo ? String(grafo.aristas.length) : '—';
            }
          },
          { id: 'v2', etiqueta: '|V′|', valor: ({ paso }) => (paso && paso.parcial ? String(paso.parcial.vertices.length) : '—') },
          { id: 'a2', etiqueta: '|A′|', valor: ({ paso }) => (paso && paso.parcial ? String(paso.parcial.aristas.length) : '—') }
        ]
      };
    })(),

    // Conjuntos independientes y dominantes (CLAUDE.md 5.16): comprobar un
    // conjunto S′ como en las hojas del docente, o buscar el óptimo de cada
    // clase y comprobarlo igual (un solo tema y las dos cosas, decisión del
    // usuario, 2026-10-28). Grafo no dirigido, hasta 12 vértices.
    conjuntos: (() => {
      const { MODOS, BUSQUEDAS, VERTICES_MAXIMOS } = dominio.conjuntos;
      // **Dirigido o no, y con pesos** (pedido del docente, 2026-11-29). Sin
      // tipo —los guardados antes— es no dirigido.
      const leer = (texto, tipo) => dominio.grafo.leerGrafo(texto, tipo || dominio.grafo.TIPOS.NO_DIRIGIDO, { verticesMaximos: VERTICES_MAXIMOS });
      const grafoDe = (estructura) => {
        const p = estructura && estructura.parametros;
        return p && p.aristas ? leer(p.aristas, p.tipo).grafo : null;
      };
      const conjuntoDe = (estructura, grafo) => dominio.conjuntos.leerConjunto(estructura.parametros.conjunto, grafo).conjunto;
      const NOMBRES = {
        [MODOS.COMPROBAR]: 'comprobar S′',
        [MODOS.INDEPENDIENTE_MAXIMO]: 'independiente máximo',
        [MODOS.DOMINANTE_MINIMO]: 'dominante mínimo',
        [MODOS.DOMINANTE_INDEPENDIENTE]: 'dominante independiente',
        [MODOS.DOMINANTE_TOTAL]: 'dominante total',
        [MODOS.DOMINANTE_CONEXO]: 'dominante conexo',
        [MODOS.DOMINANTE_MINIMAL]: 'dominante minimal más grande'
      };
      const alTerminar = (paso) => Boolean(paso && paso.propiedades);
      return {
        descripcion: 'Comprobar un conjunto como en la hoja, o buscar el máximo independiente y los dominantes mínimos',
        orientacion: 'grafo',
        conjuntos: true,
        verticesMaximos: VERTICES_MAXIMOS,
        calculo: true,
        // Repite la tabla y el aviso: en una ventana chica se suelta.
        calculoPrescindible: true,
        tituloCalculo: 'Conjuntos',
        calculoSoloEnOperacion: true,
        sinTamano: true,
        sinLongitud: true,
        sinOperaciones: true,
        sinClaves: true,
        tamano: () => ({ n: 1, l: 1 }),
        nombreEstructura: 'grafo',
        mensajeReinicio: 'Comprobación borrada: el grafo queda sin marcar.',
        mensajeLienzoVacio: {
          titulo: 'Defina el grafo: sus vértices y sus aristas'
        },
        mensajeDerivacion: 'Comprobación iniciada.',
        mensajeCreacion: (estructura) => {
          const grafo = grafoDe(estructura);
          const modo = estructura.parametros.modo;
          return `${grafo.tipo === dominio.grafo.TIPOS.DIRIGIDO ? 'Grafo dirigido' : 'Grafo'} creado: ${grafo.vertices.length} vértices, ${grafo.aristas.length} aristas`
            + `${grafo.conPesos ? ', con pesos: no cambian los conjuntos' : ''}. `
            + (modo === MODOS.COMPROBAR ? `Se comprueba S′ = {${conjuntoDe(estructura, grafo).join(', ')}}.` : `Se busca el ${BUSQUEDAS[modo].nombre}.`);
        },
        detalleReciente: (estructura) => `${grafoDe(estructura).vertices.length} vértices · ${NOMBRES[estructura.parametros.modo]}`,
        alCrear: ({ estructura }) => {
          const grafo = grafoDe(estructura);
          const modo = estructura.parametros.modo;
          return algoritmos.conjuntos.recorrer(grafo, {
            modo,
            conjunto: modo === MODOS.COMPROBAR ? conjuntoDe(estructura, grafo) : null
          });
        },
        conservarAlFinal: ['modo', 'conjunto', 'tabla', 'fase', 'filasIndep', 'filasDom', 'dominados', 'propiedades', 'optimos',
          'calculo', 'tituloCalculo'],
        nombreArchivo: (estructura) => `conjuntos-${estructura.parametros.modo}-${grafoDe(estructura).vertices.length}v`,
        vistaPrevia: (datos) => {
          const lectura = leer(datos.get('aristas'), datos.get('tipo'));
          return lectura.valido ? lectura.grafo : null;
        },
        parametros: [
          {
            nombre: 'modo',
            etiqueta: 'Qué hacer',
            botones: 'chicos',
            opciones: Object.values(MODOS).map((valor) => ({
              valor,
              // Abreviado desde que se elige el tipo (2026-11-29): con «Dominante»
              // entero la cinta no cabía en un portátil. El símbolo y el nombre
              // completo, al pasar el mouse, siguen.
              corta: (valor === MODOS.DOMINANTE_MINIMAL ? 'Dominante minimal' : `${NOMBRES[valor][0].toUpperCase()}${NOMBRES[valor].slice(1)}`)
                .replace(/^Dominante/, 'Dom.').replace(/^Independiente/, 'Indep.'),
              cifra: valor === MODOS.COMPROBAR ? undefined : BUSQUEDAS[valor].simbolo.replace('(G)', ''),
              icono: 'comprobar',
              etiqueta: valor === MODOS.COMPROBAR ? 'Comprobar un conjunto S′'
                : `Buscar ${NOMBRES[valor].replace(/^dominante/, 'el dominante').replace(/^independiente/, 'el independiente')}  ${BUSQUEDAS[valor].simbolo}`
            })),
            ayuda: 'Al buscar, se prueban los conjuntos por tamaño y el primero que cumple se comprueba como en la hoja.',
            validar: (entrada) => (Object.values(MODOS).includes(entrada)
              ? { valido: true, valor: entrada }
              : { valido: false, mensaje: 'Elija qué hacer.' })
          },
          // Entra en no dirigido, como en las hojas del docente.
          {
            ...PARAMETRO_TIPO_DE_GRAFO,
            ayuda: 'En un dirigido, un vértice domina a los que les manda un arco; independiente sigue siendo sin arcos entre ellos.'
          },
          {
            ...PARAMETRO_ARISTAS,
            renglones: 6,
            grafo: { esquemas: ['n:1'], maximo: VERTICES_MAXIMOS, pesos: true },
            ayuda: `Una por renglón: sus dos vértices y, si tiene, su peso. Un vértice solo en su renglón queda aislado. Hasta ${VERTICES_MAXIMOS} vértices, numerados.`,
            validar: (entrada, { parametros }) => {
              const lectura = leer(entrada, parametros.tipo);
              return lectura.valido
                ? { valido: true, valor: dominio.grafo.comoTexto(lectura.grafo) }
                : { valido: false, mensaje: lectura.mensaje };
            }
          },
          {
            nombre: 'conjunto',
            etiqueta: 'Conjunto S′',
            corta: 'S′',
            grupo: 'Conjunto',
            marcador: '1 3',
            ayuda: 'Para comprobar: sus vértices, separados por espacios o comas. Al buscar no se usa.',
            // Va después de las aristas: se valida contra el grafo.
            validar: (entrada, { parametros }) => {
              if (parametros.modo !== MODOS.COMPROBAR) return { valido: true, valor: '' };
              const lectura = leer(parametros.aristas, parametros.tipo);
              if (!lectura.valido) return { valido: true, valor: '' };
              const s = dominio.conjuntos.leerConjunto(entrada, lectura.grafo);
              return s.valido ? { valido: true, valor: s.conjunto.join(' ') } : { valido: false, mensaje: s.mensaje };
            }
          }
        ],
        casillasRelevantes: () => [],
        describirCasilla: ({ ocupada }) => ({ estado: ocupada ? 'ocupada' : 'vacia' }),
        metricas: [
          {
            id: 'vertices',
            etiqueta: 'Vértices',
            valor: ({ estructura }) => {
              const grafo = grafoDe(estructura);
              return grafo ? String(grafo.vertices.length) : '—';
            }
          },
          {
            id: 'aristas',
            etiqueta: 'Aristas',
            valor: ({ estructura }) => {
              const grafo = grafoDe(estructura);
              return grafo ? String(grafo.aristas.length) : '—';
            }
          },
          {
            id: 'tamano',
            etiqueta: '|S′|',
            valor: ({ paso }) => (paso && paso.conjunto ? String(paso.conjunto.length) : '—')
          },
          {
            id: 'cuarta',
            etiqueta: 'Dominados',
            etiquetaSegun: ({ paso }) => (alTerminar(paso) && paso.optimos.length ? paso.optimos[0].metrica : 'Dominados'),
            valor: ({ estructura, paso }) => {
              if (!paso || !paso.conjunto) return '—';
              if (alTerminar(paso)) return paso.optimos.length ? String(paso.optimos[0].valor) : '—';
              const grafo = grafoDe(estructura);
              return `${(paso.dominados || []).length} de ${grafo.vertices.length - paso.conjunto.length}`;
            }
          }
        ]
      };
    })(),

    // Pareamientos (CLAUDE.md 5.17): comprobar un pareamiento, o llegar al
    // máximo invirtiendo caminos M-aumentados, como las hojas 9 y 10. Hasta
    // 12 vértices, con números o letras. Y las envolventes convexas (5.21), de
    // hasta 16 puntos: no comparten nada con el pareamiento más que el tema.
    pareamientos: (() => {
      const { MODOS, VERTICES_MAXIMOS } = dominio.pareamientos;
      const plano = dominio.envolvente;
      const esEnvolvente = (modo) => modo === plano.MODO;
      const deEnvolvente = (estructura) => Boolean(estructura) && esEnvolvente(estructura.parametros.modo);
      const puntosDe = (estructura) => plano.leerPuntos(estructura.parametros.puntos).puntos;
      const tituloDe = (estructura) => algoritmos.envolvente.TITULOS[estructura.parametros.metodo];
      const soloPareamiento = { parametro: 'modo', valor: Object.values(MODOS) };
      // Dirigido o no (2026-11-29); sin tipo —los guardados antes—, no dirigido.
      const leer = (texto, tipo) => dominio.pareamientos.leerGrafo(texto, tipo || 'no-dirigido');
      const grafoDe = (estructura) => {
        const p = estructura && estructura.parametros;
        return p && p.aristas ? leer(p.aristas, p.tipo).grafo : null;
      };
      const nombres = (texto, grafo) => dominio.pareamientos.leerNombres(texto, grafo, 'M').nombres || [];
      const caminosDe = (texto, grafo) => String(texto || '').split(/\r?\n/).map((r) => r.trim()).filter(Boolean)
        .map((r) => dominio.pareamientos.leerNombres(r, grafo, 'Camino').nombres || []);
      const alTerminar = (paso) => Boolean(paso && paso.propiedades);
      return {
        descripcion: 'Comprobar un pareamiento o llegar al máximo, y hallar la envolvente convexa de un conjunto de puntos',
        orientacion: 'grafo',
        pareamientos: true,
        deEnvolvente,
        puntosDe,
        leerGrafo: (texto, p = {}) => leer(texto, p.tipo),
        // Un grafo de otro tema llega con un nombre por arista: aquí, con
        // vértices de letra, «a b 2» se leería como un nombre y dos vértices.
        // Solo hace falta si el primer vértice empieza con minúscula.
        nombrarAristaImportada: (i, [u]) => (/^[a-z]/.test(u) ? `${'abcdefghijklmnopqrstuvwxyz'[i % 26]}${i >= 26 ? Math.floor(i / 26) : ''}` : null),
        nombresDeAristas: true,
        calculo: true,
        // Repite la tabla y el aviso: en una ventana chica se suelta.
        calculoPrescindible: true,
        tituloCalculo: 'Pareamiento',
        calculoSoloEnOperacion: true,
        sinTamano: true,
        sinLongitud: true,
        sinOperaciones: true,
        sinClaves: true,
        tamano: () => ({ n: 1, l: 1 }),
        nombreEstructura: 'grafo',
        mensajeReinicio: (estructura) => (deEnvolvente(estructura)
          ? 'Envolvente borrada: quedan los puntos.'
          : 'Pareamiento borrado: el grafo queda sin marcar.'),
        mensajeLienzoVacio: {
          titulo: 'Defina el grafo, o escriba los puntos'
        },
        mensajeDerivacion: (estructura) => (deEnvolvente(estructura) ? `${tituloDe(estructura)} iniciado.` : 'Pareamiento iniciado.'),
        mensajeCreacion: (estructura) => {
          if (deEnvolvente(estructura)) return `Conjunto de ${puntosDe(estructura).length} puntos. Método: ${tituloDe(estructura)}.`;
          const grafo = grafoDe(estructura);
          return `${grafo.tipo === 'dirigido' ? 'Grafo dirigido' : 'Grafo'} creado: ${grafo.vertices.length} vértices, ${grafo.aristas.length} aristas`
            + (grafo.tipo === 'dirigido' ? '; la dirección no cambia qué aristas se pueden emparejar' : '')
            + (grafo.conPesos ? '; los pesos no cambian los pareamientos' : '') + '.';
        },
        detalleReciente: (estructura) => (deEnvolvente(estructura)
          ? `${puntosDe(estructura).length} puntos · ${tituloDe(estructura)}`
          : `${grafoDe(estructura).vertices.length} vértices · ${
            { [MODOS.COMPROBAR]: 'comprobar M', [MODOS.TODOS]: 'todos los pareamientos' }[estructura.parametros.modo] || 'pareamiento máximo'}`),
        alCrear: ({ estructura }) => {
          if (deEnvolvente(estructura)) return algoritmos.envolvente.recorrer(puntosDe(estructura), estructura.parametros.metodo);
          const grafo = grafoDe(estructura);
          const { modo, pareamiento, caminos } = estructura.parametros;
          return algoritmos.pareamientos.recorrer(grafo, {
            modo, pareamiento: nombres(pareamiento, grafo), caminos: caminosDe(caminos, grafo)
          });
        },
        conservarAlFinal: ['modo', 'M', 'tabla', 'filasLlenas', 'propiedades', 'nu', 'vs', 'vl', 'al',
          'representacion', 'marcasPorFila', 'calculoPorFila', 'mensajePorFila', 'total',
          'envolvente', 'metodo', 'vertical', 'segmentos', 'estados', 'conjuntos', 'medidas', 'extremos', 'descartados', 'perimetro',
          'calculo', 'tituloCalculo'],
        nombreArchivo: (estructura) => (deEnvolvente(estructura)
          ? `envolvente-${estructura.parametros.metodo}-${puntosDe(estructura).length}p`
          : `pareamiento-${estructura.parametros.modo}-${grafoDe(estructura).vertices.length}v`),
        vistaPrevia: (datos) => {
          if (esEnvolvente(datos.get('modo'))) {
            const lectura = plano.leerPuntos(datos.get('puntos'));
            return lectura.valido ? { puntos: lectura.puntos } : null;
          }
          const lectura = leer(datos.get('aristas'), datos.get('tipo'));
          return lectura.valido ? lectura.grafo : null;
        },
        parametros: [
          {
            nombre: 'modo',
            etiqueta: 'Qué hacer',
            // Chicos desde que son cuatro (2026-11-28): grandes, con la
            // envolvente, la cinta no cabía a 1280 px.
            botones: 'chicos',
            opciones: [
              { valor: MODOS.MAXIMO, etiqueta: 'Llegar al pareamiento máximo', corta: 'Pareamiento máximo', icono: 'emparejar', ayuda: 'Invirtiendo caminos M-aumentados.' },
              { valor: MODOS.COMPROBAR, etiqueta: 'Comprobar un pareamiento M', corta: 'Comprobar M', icono: 'comprobar' },
              { valor: MODOS.TODOS, etiqueta: 'Todos los pareamientos', corta: 'Todos los pareamientos', icono: 'emparejar', ayuda: 'Cada uno señalado en el grafo, con si es maximal, máximo o perfecto.' },
              { valor: plano.MODO, etiqueta: 'Hallar la envolvente convexa', corta: 'Envolvente convexa', icono: 'envolvente', ayuda: 'De un conjunto de puntos del plano.' }
            ],
            ayuda: 'El máximo se alcanza invirtiendo caminos M-aumentados. La envolvente, de un conjunto de puntos.',
            validar: (entrada) => (Object.values(MODOS).includes(entrada) || esEnvolvente(entrada)
              ? { valido: true, valor: entrada }
              : { valido: false, mensaje: 'Elija qué hacer.' })
          },
          {
            nombre: 'metodo',
            etiqueta: 'Método',
            soloCon: { parametro: 'modo', valor: plano.MODO },
            botones: 'chicos',
            opciones: Object.values(plano.METODOS).map((valor) => ({
              valor, etiqueta: algoritmos.envolvente.TITULOS[valor], icono: valor === plano.METODOS.INCREMENTAL ? 'insertar' : valor
            })),
            ayuda: 'Todos llegan a los mismos extremos, por caminos distintos.',
            validar: (entrada) => (Object.values(plano.METODOS).includes(entrada)
              ? { valido: true, valor: entrada }
              : { valido: false, mensaje: 'Elija el método.' })
          },
          {
            nombre: 'puntos',
            etiqueta: 'Puntos',
            soloCon: { parametro: 'modo', valor: plano.MODO },
            tipo: 'texto-largo',
            renglones: 8,
            marcador: 'A 0 0\nB 4 0\nC 4 4\nD 0 4\nE 1 2',
            ayuda: `Uno por renglón: su nombre, si se quiere, y sus coordenadas x, y. De 3 a ${plano.PUNTOS_MAXIMOS} puntos.`,
            validar: (entrada) => {
              const lectura = plano.leerPuntos(entrada);
              return lectura.valido
                ? { valido: true, valor: plano.comoTexto(lectura.puntos) }
                : { valido: false, mensaje: lectura.mensaje };
            }
          },
          // Entra en no dirigido, como en las hojas del docente.
          {
            ...PARAMETRO_TIPO_DE_GRAFO,
            soloCon: soloPareamiento,
            ayuda: 'En un dirigido se dibujan las flechas; un pareamiento sigue siendo aristas sin vértices en común.'
          },
          {
            ...PARAMETRO_ARISTAS,
            soloCon: soloPareamiento,
            renglones: 7,
            marcador: 'a 1 2\nb 2 3\nc 3 4',
            grafo: { esquemas: ['n:1', 'n:0', 'A', 'n:*'], maximo: VERTICES_MAXIMOS, rotulos: true, pesos: true },
            ayuda: `Una por renglón: su nombre, si se quiere, sus dos vértices, números o letras, y si tiene, su peso. Hasta ${VERTICES_MAXIMOS} vértices.`,
            validar: (entrada, { parametros }) => {
              const lectura = leer(entrada, parametros.tipo);
              if (!lectura.valido) return { valido: false, mensaje: lectura.mensaje };
              // Cada pareamiento es un paso: con demasiados, no se siguen.
              if (parametros.modo === MODOS.TODOS && dominio.pareamientos.todos(lectura.grafo).demasiados) {
                return { valido: false, mensaje: `Este grafo tiene más de ${dominio.pareamientos.MAXIMO_LISTADOS} pareamientos: demasiados para verlos uno por uno. Pruebe con menos aristas.` };
              }
              return { valido: true, valor: dominio.pareamientos.comoTexto(lectura.grafo) };
            }
          },
          {
            nombre: 'pareamiento',
            etiqueta: 'Pareamiento M',
            corta: 'M',
            grupo: 'Pareamiento',
            // Con todos los pareamientos no hay M que escribir.
            soloCon: { parametro: 'modo', valor: [MODOS.MAXIMO, MODOS.COMPROBAR] },
            marcador: 'b',
            ayuda: 'Sus aristas. Al llegar al máximo es el inicial, y se puede dejar vacío.',
            // Va después de las aristas: se valida contra el grafo.
            validar: (entrada, { parametros }) => {
              const lectura = leer(parametros.aristas, parametros.tipo);
              if (!lectura.valido) return { valido: true, valor: '' };
              const m = dominio.pareamientos.leerNombres(entrada, lectura.grafo, 'M');
              if (!m.valido) return { valido: false, mensaje: m.mensaje };
              if (parametros.modo === MODOS.COMPROBAR && m.nombres.length === 0) {
                return { valido: false, mensaje: 'Escriba las aristas de M, por ejemplo «b d».' };
              }
              if (parametros.modo === MODOS.MAXIMO) {
                const [choque] = dominio.pareamientos.conflictos(lectura.grafo, m.nombres);
                if (choque) return { valido: false, mensaje: `M inicial: ${choque.aristas.join(' y ')} comparten el vértice ${choque.vertice}.` };
              }
              return { valido: true, valor: m.nombres.join(' ') };
            }
          },
          {
            nombre: 'caminos',
            etiqueta: 'Caminos M-aumentados',
            soloCon: { parametro: 'modo', valor: MODOS.MAXIMO },
            tipo: 'texto-largo',
            renglones: 3,
            marcador: 'a b d',
            ayuda: 'Opcional: uno por renglón, sus aristas en orden. Sirven para seguir una hoja; sin ellos, la aplicación toma el más corto.',
            validar: (entrada, { parametros }) => {
              const lectura = leer(parametros.aristas, parametros.tipo);
              if (!lectura.valido) return { valido: true, valor: '' };
              const grafo = lectura.grafo;
              let M = dominio.pareamientos.leerNombres(parametros.pareamiento, grafo, 'M').nombres || [];
              const renglones = String(entrada || '').split(/\r?\n/).map((r) => r.trim()).filter(Boolean);
              for (const [i, renglon] of renglones.entries()) {
                const c = dominio.pareamientos.leerNombres(renglon, grafo, `Camino ${i + 1}`);
                if (!c.valido) return { valido: false, mensaje: c.mensaje };
                const revision = dominio.pareamientos.comprobarCamino(grafo, M, c.nombres);
                if (!revision.valido) return { valido: false, mensaje: `Camino ${i + 1}: ${revision.mensaje}, con M = {${M.join(', ')}}.` };
                M = dominio.pareamientos.invertir(M, revision.camino);
              }
              return { valido: true, valor: renglones.join('\n') };
            }
          }
        ],
        casillasRelevantes: () => [],
        describirCasilla: ({ ocupada }) => ({ estado: ocupada ? 'ocupada' : 'vacia' }),
        metricas: [
          {
            id: 'vertices',
            etiqueta: 'Vértices',
            etiquetaSegun: ({ estructura }) => (deEnvolvente(estructura) ? 'Puntos' : 'Vértices'),
            valor: ({ estructura }) => {
              if (deEnvolvente(estructura)) return String(puntosDe(estructura).length);
              const grafo = grafoDe(estructura);
              return grafo ? String(grafo.vertices.length) : '—';
            }
          },
          {
            id: 'aristas',
            etiqueta: 'Aristas',
            // En Graham, lo de la pila no es extremo hasta terminar.
            etiquetaSegun: ({ estructura, paso }) => {
              if (!deEnvolvente(estructura)) return 'Aristas';
              return estructura.parametros.metodo === plano.METODOS.GRAHAM && paso && !paso.medidas ? 'En la pila' : 'Extremos';
            },
            valor: ({ estructura, paso }) => {
              if (deEnvolvente(estructura)) return paso && paso.envolvente ? String(paso.extremos) : '—';
              const grafo = grafoDe(estructura);
              return grafo ? String(grafo.aristas.length) : '—';
            }
          },
          {
            id: 'tamano',
            etiqueta: 'Aristas en M',
            etiquetaSegun: ({ estructura }) => (deEnvolvente(estructura) ? 'Descartados'
              : estructura && estructura.parametros.modo === MODOS.TODOS ? 'Pareamientos' : 'Aristas en M'),
            valor: ({ estructura, paso }) => {
              if (deEnvolvente(estructura)) return paso && paso.envolvente ? String(paso.descartados) : '—';
              if (paso && paso.representacion) return `${paso.filasLlenas} de ${paso.total}`;
              return paso && paso.M ? String(paso.M.length) : '—';
            }
          },
          {
            id: 'cuarta',
            etiqueta: 'Vértices libres',
            etiquetaSegun: ({ estructura, paso }) => {
              if (deEnvolvente(estructura)) return 'Perímetro';
              if (estructura && estructura.parametros.modo === MODOS.TODOS) return 'Núm. de matching';
              return alTerminar(paso) ? 'Núm. de matching' : 'Vértices libres';
            },
            valor: ({ estructura, paso }) => {
              if (deEnvolvente(estructura)) return paso && paso.perimetro ? paso.perimetro : '—';
              if (paso && paso.representacion) return String(paso.nu);
              if (!paso || !paso.M) return '—';
              if (alTerminar(paso)) return String(paso.nu);
              const grafo = grafoDe(estructura);
              return String(grafo.vertices.length - dominio.pareamientos.saturados(grafo, paso.M).size);
            }
          }
        ]
      };
    })(),

    // Árbol de expansión mínimo o máximo (CLAUDE.md 5.18): Prim o Kruskal sobre un
    // grafo ponderado y conexo, con vértices número o letra. Sin hojas del
    // docente: el paso a paso es de esta aplicación.
    expansion: (() => {
      const { METODOS, OBJETIVOS, VERTICES_MAXIMOS } = dominio.expansion;
      const leer = (texto) => dominio.expansion.leerGrafo(texto);
      // **Circuitos y cortes, también dirigidos** (2026-11-29): con 1 y −1,
      // como el grafo morado del documento de apoyo. El árbol y el centro
      // siguen siendo de un no dirigido.
      const CON_DIRECCION = ['circuitos', 'fundamentales', 'cortes', 'cortes-fundamentales'];
      const esDirigido = (tipo, hallar) => tipo === dominio.grafo.TIPOS.DIRIGIDO && CON_DIRECCION.includes(hallar);
      const grafoDe = (estructura) => {
        const p = estructura && estructura.parametros;
        const grafo = p && p.aristas ? leer(p.aristas).grafo : null;
        if (grafo && esDirigido(p.tipo, p.hallar)) grafo.tipo = dominio.grafo.TIPOS.DIRIGIDO;
        return grafo;
      };
      const nombreDe = (metodo) => (metodo === METODOS.PRIM ? 'Prim' : metodo === METODOS.DADO ? 'árbol escrito' : 'Kruskal');
      const objetivoDe = (estructura) => estructura.parametros.objetivo || OBJETIVOS.MINIMO;
      const nombreObjetivo = (estructura) => (objetivoDe(estructura) === OBJETIVOS.MAXIMO ? 'máximo' : 'mínimo');
      const conCuerdas = (paso) => Boolean(paso && paso.nulidad !== undefined);
      // Con las distancias del árbol, las cuatro casillas dicen sus conceptos.
      const conCentro = (paso) => Boolean(paso && paso.conceptos);
      // Qué se halla (2026-11-26). Vacío en los guardados de antes: el árbol.
      const { HALLAR } = algoritmos.expansion;
      const hallarDe = (estructura) => (estructura && estructura.parametros.hallar) || HALLAR.ARBOL;
      const NOMBRES_HALLAR = {
        [HALLAR.ARBOL]: 'árbol', [HALLAR.CENTRO]: 'centro', [HALLAR.CIRCUITOS]: 'circuitos',
        [HALLAR.FUNDAMENTALES]: 'circuitos fundamentales', [HALLAR.CORTES]: 'conjuntos de corte',
        [HALLAR.CORTES_FUNDAMENTALES]: 'cortes fundamentales', [HALLAR.DISTANCIA]: 'distancia entre dos árboles'
      };
      const sinArbol = [HALLAR.CIRCUITOS, HALLAR.CORTES];
      const conArbol = Object.values(HALLAR).filter((h) => !sinArbol.includes(h));
      // Con circuitos o cortes, lo que se lleva y de cuántos.
      const filas = (paso) => Boolean(paso && paso.representacion);
      // Sin espacio tras la coma: con él, un bicentro se partía en dos
      // renglones en el panel de 340 px.
      const conjunto = (vertices) => `{${vertices.join(',')}}`;
      // Cada valor aparece con su paso, no antes.
      const siSeVe = (paso, cual, texto) => (paso.conceptos.mostrar.includes(cual) ? texto : '—');
      return {
        descripcion: 'Prim y Kruskal: el árbol de menor o de mayor peso que toca todos los vértices de un grafo conexo, con sus ramas y cuerdas; su centro o bicentro; y los circuitos y conjuntos de corte, con sus matrices',
        orientacion: 'grafo',
        expansion: true,
        // El dibujo lee el grafo por aquí: con el tipo, si es dirigido.
        leerGrafo: (texto, p = {}) => {
          const lectura = leer(texto);
          if (lectura.valido && esDirigido(p.tipo, p.hallar)) lectura.grafo.tipo = dominio.grafo.TIPOS.DIRIGIDO;
          return lectura;
        },
        calculo: true,
        // Repite la tabla y el aviso: en una ventana chica se suelta.
        calculoPrescindible: true,
        tituloCalculo: 'Árbol de expansión',
        calculoSoloEnOperacion: true,
        sinTamano: true,
        sinLongitud: true,
        sinOperaciones: true,
        sinClaves: true,
        tamano: () => ({ n: 1, l: 1 }),
        nombreEstructura: 'grafo',
        mensajeReinicio: 'Árbol borrado: el grafo queda sin marcar.',
        mensajeLienzoVacio: {
          titulo: 'Defina el grafo, con el peso de cada arista'
        },
        mensajeDerivacion: 'Árbol de expansión iniciado.',
        mensajeCreacion: (estructura) => {
          const grafo = grafoDe(estructura);
          return `Grafo creado: ${grafo.vertices.length} vértices, ${grafo.aristas.length} aristas`
            + `${grafo.conPesos ? '' : ', sin pesos (cada arista vale 1)'}. `
            + (sinArbol.includes(hallarDe(estructura)) ? `Se hallan sus ${NOMBRES_HALLAR[hallarDe(estructura)]}.`
              : `Árbol ${nombreObjetivo(estructura)}, método: ${nombreDe(estructura.parametros.metodo)}; se halla: ${NOMBRES_HALLAR[hallarDe(estructura)]}.`);
        },
        detalleReciente: (estructura) => (sinArbol.includes(hallarDe(estructura))
          ? `${grafoDe(estructura).vertices.length} vértices · ${NOMBRES_HALLAR[hallarDe(estructura)]}`
          : `${grafoDe(estructura).vertices.length} vértices · ${nombreObjetivo(estructura)} · ${nombreDe(estructura.parametros.metodo)} · ${NOMBRES_HALLAR[hallarDe(estructura)]}`),
        alCrear: ({ estructura }) => {
          const { metodo, inicio, arbol, otro } = estructura.parametros;
          return algoritmos.expansion.recorrer(grafoDe(estructura), {
            metodo, inicio, objetivo: objetivoDe(estructura), arbol: String(arbol || '').split(/\s+/).filter(Boolean),
            otro: String(otro || '').split(/\s+/).filter(Boolean),
            hallar: hallarDe(estructura)
          });
        },
        conservarAlFinal: ['metodo', 'objetivo', 'T', 'dentro', 'descartadas', 'tabla', 'total', 'suma', 'propiedades',
          'ramas', 'rango', 'cuerdas', 'nulidad', 'matriz', 'tituloMatriz', 'conceptos', 'fase', 'calculo', 'tituloCalculo',
          'representacion', 'filasLlenas', 'porVertices', 'marcasPorFila', 'calculoPorFila', 'mensajePorFila', 'total'],
        nombreArchivo: (estructura) => `expansion-${hallarDe(estructura)}-${objetivoDe(estructura)}-${estructura.parametros.metodo}-${grafoDe(estructura).vertices.length}v`,
        vistaPrevia: (datos) => {
          const lectura = leer(datos.get('aristas'));
          if (lectura.valido && esDirigido(datos.get('tipo'), datos.get('hallar'))) lectura.grafo.tipo = dominio.grafo.TIPOS.DIRIGIDO;
          // Con la distancia, T₂ se ve marcado mientras se elige.
          if (lectura.valido && datos.get('hallar') === HALLAR.DISTANCIA) {
            const elegidas = String(datos.get('otro') || '').split(/\s+/).filter(Boolean);
            lectura.grafo.marcasPrevia = {
              estados: {},
              marcadas: Object.fromEntries(lectura.grafo.aristas.filter((a) => elegidas.includes(a.nombre)).map((a) => [a.nombre, 'emparejada']))
            };
          }
          return lectura.valido ? lectura.grafo : null;
        },
        parametros: [
          {
            nombre: 'hallar',
            etiqueta: 'Qué hallar',
            botones: 'chicos',
            opciones: [
              { valor: HALLAR.ARBOL, etiqueta: 'El árbol, con ramas y cuerdas', corta: 'Árbol', cifra: 'T', ayuda: 'Kruskal, Prim o el escrito, paso a paso, con sus ramas, rango, cuerdas y nulidad.' },
              { valor: HALLAR.CENTRO, etiqueta: 'Centro o bicentro del árbol', corta: 'Centro', cifra: 'e(v)', ayuda: 'Sobre el árbol ya hecho: distancias, radio, diámetro, centro y mediana.' },
              { valor: HALLAR.CIRCUITOS, etiqueta: 'Matriz de circuitos', corta: 'Circuitos', cifra: 'C', ayuda: 'Todos los circuitos del grafo, cada uno señalado y con su fila.' },
              { valor: HALLAR.FUNDAMENTALES, etiqueta: 'Matriz de circuitos fundamentales', corta: 'Circuitos fund.', cifra: 'Cf', ayuda: 'Uno por cuerda: la cuerda y el camino del árbol entre sus extremos.' },
              { valor: HALLAR.CORTES, etiqueta: 'Matriz de conjuntos de corte', corta: 'Conjuntos de corte', cifra: 'Cc', ayuda: 'Todos los conjuntos mínimos de aristas que parten el grafo en dos.' },
              { valor: HALLAR.CORTES_FUNDAMENTALES, etiqueta: 'Matriz de cortes fundamentales', corta: 'Cortes fund.', cifra: 'Ccf', ayuda: 'Uno por rama: la rama y las cuerdas que cruzan entre las dos partes del árbol.' },
              // Pedida por el docente sin material (2026-11-29): como Deo.
              { valor: HALLAR.DISTANCIA, etiqueta: 'Distancia entre dos árboles', corta: 'Distancia', cifra: 'd', ayuda: 'Del árbol del método a otro que se escribe, T₂: en qué aristas difieren, y los cambios de una arista que llevan de uno al otro.' }
            ],
            ayuda: 'Cada opción es un ejercicio: el árbol, su centro, o los circuitos y cortes con sus matrices.',
            // Vacío en los archivos guardados antes: el árbol.
            validar: (entrada) => {
              const valor = entrada || HALLAR.ARBOL;
              return Object.values(HALLAR).includes(valor)
                ? { valido: true, valor }
                : { valido: false, mensaje: 'Elija qué hallar.' };
            }
          },
          // Dirigido o no, solo con circuitos y cortes; entra en no dirigido.
          {
            ...PARAMETRO_TIPO_DE_GRAFO,
            soloCon: { parametro: 'hallar', valor: CON_DIRECCION },
            ayuda: 'En un dirigido, la matriz lleva 1 si la arista va en el sentido del circuito o del corte y −1 si va en contra.'
          },
          {
            nombre: 'objetivo',
            etiqueta: 'Árbol',
            // Solo con el árbol y su centro: para los fundamentales el material
            // pide «el árbol generador mínimo» (2026-11-29; además, con el tipo
            // la cinta no cabía a 1366 px).
            soloCon: { parametro: 'hallar', valor: [HALLAR.ARBOL, HALLAR.CENTRO] },
            botones: 'chicos',
            opciones: [
              { valor: OBJETIVOS.MINIMO, etiqueta: 'De expansión mínimo', corta: 'Mínimo', icono: 'menor' },
              { valor: OBJETIVOS.MAXIMO, etiqueta: 'De expansión máximo', corta: 'Máximo', icono: 'mayor' }
            ],
            ayuda: 'El máximo usa los mismos métodos, prefiriendo la arista de mayor peso.',
            // Vacío en los archivos guardados antes de que existiera el máximo.
            validar: (entrada) => {
              const valor = entrada || OBJETIVOS.MINIMO;
              return Object.values(OBJETIVOS).includes(valor)
                ? { valido: true, valor }
                : { valido: false, mensaje: 'Elija árbol mínimo o máximo.' };
            }
          },
          {
            nombre: 'metodo',
            etiqueta: 'Método',
            soloCon: { parametro: 'hallar', valor: conArbol },
            // Chicos desde que se elige qué hallar (2026-11-26): grandes, la
            // cinta ya no cabía a 1366 px con Prim o el árbol escrito.
            botones: 'chicos',
            opciones: [
              { valor: METODOS.KRUSKAL, etiqueta: 'Kruskal', icono: 'kruskal', ayuda: 'Revisa las aristas por orden de peso.' },
              { valor: METODOS.PRIM, etiqueta: 'Prim', icono: 'prim', ayuda: 'Hace crecer el árbol desde un vértice.' },
              { valor: METODOS.DADO, etiqueta: 'Árbol escrito', icono: 'escribir', ayuda: 'Se dan sus ramas, por el nombre de sus aristas.' }
            ],
            ayuda: 'Kruskal revisa las aristas por orden de peso; Prim hace crecer el árbol desde un vértice. Con cualquiera, al final, las ramas, las cuerdas y el centro o bicentro.',
            validar: (entrada) => (Object.values(METODOS).includes(entrada)
              ? { valido: true, valor: entrada }
              : { valido: false, mensaje: 'Elija Prim o Kruskal.' })
          },
          {
            ...PARAMETRO_ARISTAS,
            renglones: 7,
            marcador: '4 2 2\n4 3 8\n4 5 1\n2 3 10\n3 5 2\n3 1 4\n2 1 5',
            grafo: {
              esquemas: ['n:1', 'n:0', 'A', 'a', 'n:*'], pesos: true, ponderadoPorDefecto: true,
              maximo: VERTICES_MAXIMOS, rotulos: true, porExtremos: true,
              dirigido: (datos) => esDirigido(datos.get('tipo'), datos.get('hallar'))
            },
            ayuda: `Una por renglón: sus dos vértices, números o letras, y su peso. Sin peso vale 1. Con vértices numerados se nombran a, b, c… en el orden escrito; con letras, por sus extremos (ab). El grafo debe ser conexo. Hasta ${VERTICES_MAXIMOS} vértices.`,
            validar: (entrada, { parametros }) => {
              const lectura = leer(entrada);
              if (!lectura.valido) return { valido: false, mensaje: lectura.mensaje };
              // Cada circuito o corte es un paso: con demasiados, no se siguen.
              const { circuitos } = dominio;
              const cuantos = parametros.hallar === HALLAR.CIRCUITOS ? circuitos.circuitos(lectura.grafo)
                : parametros.hallar === HALLAR.CORTES ? circuitos.cortes(lectura.grafo) : null;
              if (cuantos && cuantos.demasiados) {
                return { valido: false, mensaje: `Este grafo tiene más de ${circuitos.MAXIMO} ${parametros.hallar === HALLAR.CIRCUITOS ? 'circuitos' : 'conjuntos de corte'}: demasiados para verlos uno por uno. Pruebe con menos aristas, o con los fundamentales.` };
              }
              return { valido: true, valor: dominio.expansion.comoTexto(lectura.grafo) };
            }
          },
          {
            nombre: 'inicio',
            etiqueta: 'Vértice inicial',
            corta: 'Inicial',
            grupo: 'Datos',
            soloCon: { parametro: 'metodo', valor: METODOS.PRIM, salvo: { parametro: 'hallar', valor: sinArbol } },
            marcador: '1',
            ayuda: 'Desde dónde crece el árbol. Vacío, el primero.',
            // Va después de las aristas: se valida contra el grafo.
            validar: (entrada, { parametros }) => {
              const lectura = leer(parametros.aristas);
              const texto = String(entrada || '').trim();
              if (!lectura.valido || parametros.metodo !== METODOS.PRIM) return { valido: true, valor: '' };
              if (!texto) return { valido: true, valor: lectura.grafo.vertices[0] };
              return lectura.grafo.vertices.includes(texto)
                ? { valido: true, valor: texto }
                : { valido: false, mensaje: `El vértice inicial «${texto}» no está en el grafo (${lectura.grafo.vertices.join(', ')}).` };
            }
          },
          {
            nombre: 'arbol',
            etiqueta: 'Ramas del árbol',
            corta: 'Ramas',
            grupo: 'Datos',
            soloCon: { parametro: 'metodo', valor: METODOS.DADO, salvo: { parametro: 'hallar', valor: sinArbol } },
            marcador: 'a b',
            ayuda: 'Los nombres de sus n − 1 aristas, sin ciclos.',
            validar: (entrada, { parametros }) => {
              const lectura = leer(parametros.aristas);
              if (!lectura.valido || parametros.metodo !== METODOS.DADO) return { valido: true, valor: '' };
              const revision = dominio.expansion.leerArbol(entrada, lectura.grafo);
              return revision.valido
                ? { valido: true, valor: revision.arbol.map((a) => a.nombre).join(' ') }
                : { valido: false, mensaje: `El árbol escrito ${revision.mensaje}` };
            }
          },
          // **El otro árbol, para la distancia** (2026-11-29): T₁ lo da el
          // método, y T₂ se marca en el panel «Definir el grafo», arista por
          // arista sobre el mismo grafo (pedido del usuario: «otro árbol»), y
          // se ve en el dibujo mientras se marca.
          {
            nombre: 'otro',
            etiqueta: 'Segundo árbol (T₂)',
            tipo: 'texto-largo',
            arbolSobre: { parametro: 'aristas', leer: (texto) => leer(texto), revisar: (texto, grafo) => dominio.expansion.leerArbol(texto, grafo) },
            soloCon: { parametro: 'hallar', valor: HALLAR.DISTANCIA },
            ayuda: 'Marque sus n − 1 aristas, sin ciclos. Se compara con el árbol que da el método.',
            validar: (entrada, { parametros }) => {
              const lectura = leer(parametros.aristas);
              if (!lectura.valido || parametros.hallar !== HALLAR.DISTANCIA) return { valido: true, valor: '' };
              if (!String(entrada || '').trim()) return { valido: false, mensaje: 'Escriba las ramas del segundo árbol, T₂.' };
              const revision = dominio.expansion.leerArbol(entrada, lectura.grafo);
              return revision.valido
                ? { valido: true, valor: revision.arbol.map((a) => a.nombre).join(' ') }
                : { valido: false, mensaje: `El segundo árbol ${revision.mensaje}` };
            }
          }
        ],
        casillasRelevantes: () => [],
        describirCasilla: ({ ocupada }) => ({ estado: ocupada ? 'ocupada' : 'vacia' }),
        metricas: [
          {
            id: 'vertices',
            etiqueta: 'Vértices',
            etiquetaSegun: ({ paso }) => (conCentro(paso) ? 'Radio' : 'Vértices'),
            valor: ({ estructura, paso }) => {
              if (conCentro(paso)) return siSeVe(paso, 'radio', String(paso.conceptos.radio));
              const grafo = grafoDe(estructura);
              return grafo ? String(grafo.vertices.length) : '—';
            }
          },
          {
            id: 'aristas',
            etiqueta: 'Aristas',
            etiquetaSegun: ({ paso }) => (conCentro(paso) ? 'Diámetro' : 'Aristas'),
            valor: ({ estructura, paso }) => {
              if (conCentro(paso)) return siSeVe(paso, 'diametro', String(paso.conceptos.diametro));
              const grafo = grafoDe(estructura);
              return grafo ? String(grafo.aristas.length) : '—';
            }
          },
          {
            id: 'tamano',
            etiqueta: 'Aristas en el árbol',
            // Con las ramas, el mismo número tiene nombre: el rango.
            etiquetaSegun: ({ paso, estructura }) => (filas(paso) || sinArbol.includes(hallarDe(estructura))
              ? { circuitos: 'Circuitos', fundamentales: 'Circuitos fund.', cortes: 'Cortes', 'cortes-fundamentales': 'Cortes fund.', distancia: 'Árboles' }[hallarDe(estructura)] || 'Filas'
              : conCentro(paso) ? (paso.conceptos.esBicentro && paso.conceptos.mostrar.includes('centro') ? 'Bicentro' : 'Centro')
                : paso && paso.rango !== undefined ? 'Rango' : 'Aristas en el árbol'),
            valor: ({ paso }) => (filas(paso) ? `${paso.filasLlenas} de ${paso.total}`
              : conCentro(paso) ? siSeVe(paso, 'centro', conjunto(paso.conceptos.centro)) : paso && paso.T ? String(paso.T.length) : '—')
          },
          {
            id: 'peso',
            etiqueta: 'Peso del árbol',
            etiquetaSegun: ({ paso, estructura }) => (filas(paso) || sinArbol.includes(hallarDe(estructura))
              ? (hallarDe(estructura) === HALLAR.DISTANCIA ? 'Distancia'
                : [HALLAR.CORTES, HALLAR.CORTES_FUNDAMENTALES].includes(hallarDe(estructura)) ? 'Rango' : 'Nulidad')
              : conCentro(paso) ? 'Mediana' : conCuerdas(paso) ? 'Nulidad' : 'Peso del árbol'),
            valor: ({ estructura, paso }) => {
              const grafo = grafoDe(estructura);
              // Los fundamentales son tantos como la nulidad (circuitos) o el
              // rango (cortes): el número que se lee al lado.
              // La distancia: cuántos cambios, uno por fila después de T₁.
              if (grafo && filas(paso) && hallarDe(estructura) === HALLAR.DISTANCIA) return String(paso.total - 1);
              if (grafo && (filas(paso) || sinArbol.includes(hallarDe(estructura)))) {
                const cortes = [HALLAR.CORTES, HALLAR.CORTES_FUNDAMENTALES].includes(hallarDe(estructura));
                return String(cortes ? grafo.vertices.length - 1 : grafo.aristas.length - grafo.vertices.length + 1);
              }
              if (!paso || !paso.T || !grafo) return '—';
              if (conCentro(paso)) return siSeVe(paso, 'mediana', conjunto(paso.conceptos.mediana));
              if (conCuerdas(paso)) return String(paso.nulidad);
              return String(grafo.aristas.filter((a) => paso.T.includes(a.nombre)).reduce((s, a) => s + a.peso, 0));
            }
          }
        ]
      };
    })(),

    // Otras búsquedas dinámicas (CLAUDE.md 5.x): la única estructura del
    // catálogo donde `n` no lo fija el estudiante para toda la vida, sino que
    // crece o decrece solo. Una cubeta con `r` renglones es exactamente la
    // misma forma que ya usa el tratamiento de arreglos anidados —el primer
    // renglón en `claves`, los `r - 1` restantes en `anidados`—, así que se
    // reutiliza esa matriz para dibujar sin CSS nuevo; lo único propio del
    // tema es `algoritmos.cubetas`, que sabe cuándo expandir y reducir.
    cubetas: {
      // Horizontal y no vertical (a diferencia de los temas hash, CLAUDE.md
      // 6.1): el docente dibuja las cubetas en columnas —n cubetas lado a
      // lado— con los renglones bajando dentro de cada una, y no al revés.
      orientacion: 'horizontal',
      modo: dominio.estructura.MODOS.DISPERSA,
      calculo: true,
      // Sin operación no se dibuja, como en hash y en los árboles (maqueta de
      // la parada de externas, elegida por el usuario el 2026-09-30).
      calculoSoloEnOperacion: true,
      // Las cubetas se numeran desde 0 (pedido del usuario, 2026-09-06): así
      // las dibuja el docente y así calcula H(k) = k mod n. Es la única
      // excepción a "toda salida numera desde 1" (CLAUDE.md 3.1) — los
      // renglones de cada cubeta siguen numerando desde 1.
      numerarDesdeCero: true,
      // Las claves del ejercicio mezclan libremente cifras de distinto
      // tamaño (CLAUDE.md 5.7): no se pide longitud de clave.
      sinLongitud: true,
      parametros: [
        {
          nombre: 'r',
          etiqueta: 'Registros por cubeta (r)',
          corta: 'Registros (r)',
          grupo: 'Tamaño',
          tipo: 'numero',
          marcador: '3',
          ayuda: 'Cuántos renglones caben en cada cubeta antes de que choque y haya que expandir.',
          validar: (entrada) => dominio.cubetas.validarR(entrada)
        },
        {
          nombre: 'modoExpansion',
          etiqueta: 'Modo de expansión y reducción',
          corta: 'Expansión',
          botones: 'chicos',
          opciones: [
            { valor: dominio.cubetas.MODOS_EXPANSION.TOTAL, etiqueta: 'Total (n se duplica o se divide entre dos)', corta: 'Total', icono: 'total' },
            { valor: dominio.cubetas.MODOS_EXPANSION.PARCIAL, etiqueta: 'Parcial (series intercaladas)', corta: 'Parcial', icono: 'parcial' }
          ],
          ayuda: 'Cómo crece o decrece la cantidad de cubetas al expandir o reducir.',
          validar: (entrada, contexto) => dominio.cubetas.validarModoExpansion(entrada, contexto)
        },
        {
          nombre: 'umbralExpandir',
          etiqueta: 'Densidad para expandir (%)',
          corta: 'Expandir',
          grupo: 'Densidad (%)',
          tipo: 'numero',
          marcador: '82',
          ayuda: 'Al llegar o superar este porcentaje de ocupación —o al chocar una cubeta llena—, la estructura se expande.',
          validar: (entrada) => dominio.cubetas.validarUmbral(entrada, 'Densidad para expandir'),
          // Se guarda como fracción y se digita como porcentaje: al abrir un
          // archivo hay que volverlo a escribir como se digita para validarlo.
          comoTexto: dominio.cubetas.umbralComoTexto,
          // Y en la bitácora se lee como se digitó, «82 %», y no como se
          // guarda: «densidad para expandir (%) 0.82» decía porcentaje y
          // escribía una fracción (2026-10-12).
          enBitacora: (fraccion) => `densidad para expandir ${dominio.cubetas.umbralComoTexto(fraccion).replace('.', ',')} %`
        },
        {
          nombre: 'umbralReducir',
          etiqueta: 'Densidad para reducir (%)',
          corta: 'Reducir',
          grupo: 'Densidad (%)',
          tipo: 'numero',
          marcador: '125',
          ayuda: 'Al caer por debajo de este porcentaje (claves por cubeta, sin contar los renglones), la estructura se reduce.',
          validar: (entrada) => dominio.cubetas.validarUmbral(entrada, 'Densidad para reducir'),
          comoTexto: dominio.cubetas.umbralComoTexto,
          // Esta sí pasa de 100: cuenta claves por cubeta, sin los renglones.
          enBitacora: (fraccion) => `densidad para reducir ${dominio.cubetas.umbralComoTexto(fraccion).replace('.', ',')} %`
        }
      ],
      // La matriz "casilla principal + arreglo anidado" ya existe (CLAUDE.md
      // 5.4): una cubeta es exactamente eso, con tamaño `r - 1` en vez de
      // `n - 1`.
      anidados: {
        tamano: (estructura) => estructura.parametros.r - 1,
        columnas: (estructura) => estructura.parametros.r - 1
      },
      // El llenado automático mete `n × r` claves, lo que cabe en las cubetas
      // de partida, y no `n` —una por cubeta—, que dejaba la estructura a
      // medio llenar y nunca llegaba a expandirse (pedido del usuario,
      // 2026-10-12). Con la densidad revisada clave a clave, la expansión
      // llega antes de llenarla, y el llenado la muestra.
      clavesParaLlenar: (estructura) => estructura.n * estructura.parametros.r,
      insertar: algoritmos.cubetas.insertar,
      buscar: algoritmos.cubetas.buscar,
      eliminar: algoritmos.cubetas.eliminar,
      detalleReciente: (estructura) => `n = ${estructura.n} · r = ${estructura.parametros.r}`,
      // Vaciar aquí hace algo más que quitar las claves: devuelve `n` al valor
      // con que se creó la estructura, no al que alcanzó expandiéndose
      // (CLAUDE.md 5.7). Es el único tema donde eso pasa, así que se dice.
      mensajeReinicio: (estructura) => `Estructura vaciada: sin claves, y n vuelve a ${estructura.n}.`,
      casillasRelevantes: (paso) => (paso.casilla ? [paso.casilla] : []),
      // Con más de 12 cubetas se ven la primera, la última y la del paso con
      // sus vecinas; el resto va en tramos (CLAUDE.md 5.7).
      elisionPorPaso: true,
      describirCasilla: ({ paso, indice, posicion, col, ocupada }) => {
        const base = ocupada ? 'ocupada' : 'vacia';
        if (!paso) return { estado: base };

        const modificadores = [];
        // Una clave guardada en Col (CLAUDE.md 5.7): la pinta el paso que la
        // dejó ahí, la mira, la halla o la saca; en reposo es una ocupada más.
        if (col !== undefined) {
          if (paso.casilla !== indice || paso.col !== col) return { estado: base, modificadores };
          if (paso.tipo === TIPOS_PASO.COLISION) return { estado: 'colision', modificadores };
          if (paso.tipo === TIPOS_PASO.ENCONTRADA) return { estado: 'encontrada', modificadores };
          if (paso.tipo === TIPOS_PASO.ELIMINACION) return { estado: 'eliminada', modificadores };
          return { estado: 'en-evaluacion', modificadores };
        }
        // Mientras se revisa Col, los renglones de su cubeta ya se pasaron.
        if (paso.col !== undefined && paso.casilla === indice && paso.tipo === TIPOS_PASO.COMPARACION) {
          return { estado: ocupada ? 'descartada' : base, modificadores };
        }
        if (paso.casilla === indice && paso.posicion === posicion && paso.col === undefined) {
          if (paso.tipo === TIPOS_PASO.ENCONTRADA) return { estado: 'encontrada', modificadores };
          if (paso.tipo === TIPOS_PASO.INSERCION) return { estado: 'insertada', modificadores };
          if (paso.tipo === TIPOS_PASO.ELIMINACION) return { estado: 'eliminada', modificadores };
          if (paso.tipo === TIPOS_PASO.COLISION) return { estado: 'colision', modificadores };
          return { estado: 'en-evaluacion', modificadores };
        }
        if (posicion === undefined && paso.colision === indice) return { estado: 'colision', modificadores };
        // Los renglones de la cubeta que ya se pasaron de largo, apagados,
        // como lo que el sondeo salta en hash (2026-09-30). El renglón de la
        // colisión conserva su rojo: lo pinta el paso, más arriba.
        if (posicion !== undefined && paso.casilla === indice) {
          if (paso.recorridas && paso.recorridas.includes(posicion)) return { estado: 'descartada', modificadores };
        }
        return { estado: base, modificadores };
      },
      metricas: [
        METRICA_COMPARACIONES,
        METRICA_ACCESOS,
        {
          id: 'cubetas-n',
          etiqueta: 'Cubetas',
          formula: 'n',
          valor: ({ estructura }) => (estructura ? String(estructura.n) : '0')
        },
        {
          id: 'densidad',
          etiqueta: 'Densidad de ocupación',
          // **Al eliminar, la que decide si se reduce** (pedido del usuario,
          // 2026-10-12): claves por cubeta, sin multiplicar por `r`, y por eso
          // pasa de 100 % —«125 %»—. Con la de expandir a la vista el panel
          // decía 41,7 % mientras el paso anunciaba una reducción por otra
          // cifra.
          etiquetaSegun: ({ operacion }) => (operacion === 'eliminar' ? 'Densidad para reducir' : 'Densidad de ocupación'),
          // En su renglón y con coma decimal, como el resto de la aplicación
          // («2,5 bits»): en la columna se leía «70.8» con el «%» debajo. El
          // espacio que lo separa del número no se parte.
          ancha: true,
          // Cuenta la clave que está esperando en la fila «Col»: en ese
          // instante el taller escribe 8/9 y no 7/9, porque la densidad mide
          // claves intentadas y esa ya se intentó (CLAUDE.md 5.7). Durante una
          // expansión o una reducción cuenta también las que faltan por
          // recolocar: desde el anuncio se lee la densidad del n nuevo.
          valor: ({ estructura, paso, operacion }) => {
            if (!estructura) return '0,0\u00a0%';
            // La clave que choca ya está guardada en Col y la cuenta la
            // estructura; las que esperan a recolocarse, no.
            const pendientes = paso && paso.pendientes !== undefined ? paso.pendientes : 0;
            const densidad = operacion === 'eliminar'
              ? dominio.cubetas.densidadReducir(estructura, pendientes)
              : dominio.cubetas.densidadExpandir(estructura, pendientes);
            return `${(densidad * 100).toFixed(1).replace('.', ',')}\u00a0%`;
          }
        }
      ]
    }
  };

  // **Búsqueda externa por transformación de claves** (2026-11-29, CLAUDE.md
  // 5.23): el archivo de las otras dos externas, con huecos, y H(k) da el
  // bloque; dentro se elige secuencial, binaria o hash. Las cinco funciones y
  // sus parámetros son los del tema interno, y el dibujo, los bloques.
  TEMAS['hash-externa'] = (() => {
    const FUNCIONES = TEMAS.hash.funcionesHash;
    const { DENTRO } = algoritmos.hashExterna;
    const direccionDe = (clave, n, parametros) => FUNCIONES[parametros.funcion].direccionDe(clave, n, parametros);
    const operar = (operacion) => ({ estructura, clave, objetivo }) => operacion({
      claves: estructura.claves, n: estructura.n, clave, objetivo, direccionDe, parametros: estructura.parametros
    });
    const base = temaExterno(null);
    const DENTRO_OPCIONES = [
      { valor: DENTRO.SECUENCIAL, etiqueta: 'Secuencial', cifra: '→', ayuda: 'Las claves entran en orden de llegada y se recorren una a una.' },
      { valor: DENTRO.BINARIA, etiqueta: 'Binaria', cifra: '½', ayuda: 'El bloque se mantiene ordenado y se parte por la mitad.' },
      { valor: DENTRO.HASH, etiqueta: 'Hash', cifra: 'H′', ayuda: 'H′(k), con la misma función y r direcciones, da el renglón.' }
    ];
    const nombreDe = (estructura) => FUNCIONES[estructura.parametros.funcion].etiqueta;
    const dentroDe = (estructura) => DENTRO_OPCIONES.find((o) => o.valor === estructura.parametros.dentro).etiqueta.toLowerCase();
    return {
      ...base,
      modo: dominio.estructura.MODOS.DISPERSA,
      // Con huecos, el archivo no termina donde termina la última clave: la
      // frontera de las otras externas no tiene sentido aquí.
      archivoDisperso: true,
      tituloCalculo: 'Bloque y renglón',
      parametros: [
        // Botones chicos: con «Dentro del bloque» y las posiciones del
        // truncamiento, en grandes la cinta no cabía en un portátil.
        {
          ...TEMAS.hash.parametros[0],
          botones: 'chicos',
          opciones: TEMAS.hash.parametros[0].opciones.map((o) => (o.valor === 'bases' ? { ...o, etiqueta: 'Conv. de bases' } : o))
        },
        {
          nombre: 'dentro',
          etiqueta: 'Dentro del bloque',
          corta: 'Dentro',
          primero: true,
          botones: 'chicos',
          opciones: DENTRO_OPCIONES,
          ayuda: 'Cómo se busca el registro dentro del bloque que dio H(k).',
          enBitacora: (valor) => `dentro del bloque ${DENTRO_OPCIONES.find((o) => o.valor === valor).etiqueta.toLowerCase()}`,
          validar: (entrada) => (Object.values(DENTRO).includes(entrada)
            ? { valido: true, valor: entrada }
            : { valido: false, mensaje: 'Elija cómo se busca dentro del bloque.' })
        },
        // La operación del plegamiento, en botones, y las posiciones y la base
        // debajo de N y l: en un grupo aparte no cabían junto a «Dentro del
        // bloque» en un portátil.
        ...TEMAS.hash.parametros.slice(1).map((p) => (p.nombre === 'operacion' ? { ...p, botones: 'chicos' } : { ...p, grupo: 'Tamaño' }))
      ],
      insertar: operar(algoritmos.hashExterna.insertar),
      buscar: operar(algoritmos.hashExterna.buscar),
      eliminar: operar(algoritmos.hashExterna.eliminar),
      casillasRelevantes: (paso) => base.casillasRelevantes(paso).concat(paso.colision ? [paso.colision] : []),
      describirCasilla: (datos) => {
        const { paso, indice } = datos;
        if (paso && paso.colision === indice && paso.casilla === indice) return { estado: 'colision' };
        return base.describirCasilla(datos);
      },
      descripcion: 'H(k) da el bloque; dentro, secuencial, binaria o hash',
      detalleReciente: (estructura) => {
        const forma = dominio.externa.formaDelArchivo(estructura.n);
        return `${nombreDe(estructura)} · dentro ${dentroDe(estructura)} · N = ${estructura.n} · ${forma.bloques} bloques de ${forma.registrosPorBloque}`;
      },
      nombreArchivo: (estructura) => `externa-${estructura.parametros.funcion}-${estructura.parametros.dentro}-n${estructura.n}`,
      metricas: base.metricas.concat(METRICA_FACTOR_CARGA)
    };
  })();

  let elementosDomMenu = {};

  function montarPantalla(pantalla) {
    const raiz = document.getElementById('app');
    raiz.innerHTML = '';
    raiz.appendChild(pantalla);
  }

  // **El nombre de un tema vive en un solo sitio: el catálogo.** Antes estaba
  // también en `TEMAS`, duplicado —y en tres temas las dos copias ya decían
  // cosas distintas—. La pantalla recibe el nodo del catálogo fundido con su
  // configuración, así que el menú y la cabecera no pueden volver a
  // desincronizarse.
  //
  // La descripción se hereda del catálogo, y un tema **puede escribir la
  // suya** cuando quiera decir algo más: en el menú la descripción sirve para
  // escoger entre temas, y dentro de la pantalla para situarse en el que ya se
  // escogió, que no siempre pide las mismas palabras. La diferencia deja de
  // ser un descuido y pasa a estar declarada.
  function mostrarTema(tema, { reciente = null } = {}) {
    const config = TEMAS[tema.tema];
    if (!tema.disponible || !config) {
      mostrarAlertaMenu('info', `Tema en construcción: "${tema.titulo}" aún no está implementado.`);
      return;
    }
    const ruta = rutaDe(tema);
    const configDelTema = Object.assign({}, config, {
      // La clave del tema viaja con su configuración: el archivo `.cc2` la
      // guarda y al abrir se comprueba que corresponda (CLAUDE.md 10).
      id: tema.tema,
      titulo: tema.titulo,
      descripcion: config.descripcion || tema.descripcion,
      // De dónde se llegó: el color es el del módulo, y «Volver» regresa al
      // submódulo, no al inicio.
      modulo: ruta[0].id,
      volverA: ruta[ruta.length - 1].titulo
    });
    const submodulo = ruta.map((nodo) => nodo.id);
    // **Volver al submódulo es lo mismo que el «atrás» del navegador**: se
    // deshace la entrada del tema en vez de anotar otra. Anotando, el «atrás»
    // siguiente volvía a ese mismo nivel y parecía no hacer nada (2026-11-25).
    const volver = (destino = submodulo) => {
      const delTema = window.history.state && window.history.state.tema;
      if (delTema && destino.join('/') === submodulo.join('/')) {
        mostrarMenu(destino);
        window.history.back();
      } else {
        navegar(destino);
      }
    };
    anotarEnHistorial(submodulo, { tema: tema.tema });
    montarPantalla(vista.pantallas.temaBusqueda.crearPantallaTema(configDelTema, volver, { reciente }));
  }

  // Las categorías que llevan a un tema: [Búsquedas, Búsquedas internas].
  function rutaDe(tema, nodos = CATALOGO, ruta = []) {
    for (const nodo of nodos) {
      if (nodo === tema || (nodo.tema && nodo.tema === tema.tema)) return ruta;
      const hallada = nodo.hijos ? rutaDe(tema, nodo.hijos, ruta.concat(nodo)) : null;
      if (hallada) return hallada;
    }
    return null;
  }

  // El nodo del catálogo de un tema, por su clave: es lo que guarda una
  // reciente, y con él la pantalla recibe el nombre y la descripción de hoy.
  function nodoDelTema(clave, nodos = CATALOGO) {
    for (const nodo of nodos) {
      if (nodo.tema === clave) return nodo;
      const hallado = nodo.hijos ? nodoDelTema(clave, nodo.hijos) : null;
      if (hallado) return hallado;
    }
    return null;
  }

  // Una reciente entra a su tema con la estructura como la dejó el estudiante
  // (CLAUDE.md 10.4).
  function abrirReciente(reciente) {
    const tema = nodoDelTema(reciente.tema);
    if (!tema) {
      mostrarAlertaMenu('error', `El tema de esa estructura ya no existe: "${reciente.temaTitulo}".`);
      return;
    }
    mostrarTema(tema, { reciente });
  }

  function mostrarAlertaMenu(tipo, mensaje) {
    if (!elementosDomMenu.alertas) return;
    elementosDomMenu.alertas.innerHTML = '';
    elementosDomMenu.alertas.appendChild(vista.componentes.panel.crearAlerta({ tipo, mensaje }));
  }

  // El menú se recorre por niveles (2026-11-25): `ruta` son los ids de las
  // categorías abiertas, y vacía es el inicio.
  // **Lo que se puede hacer en cada tema**, para sus etiquetas en el menú
  // (2026-11-28): las opciones de la galería de su cinta que dicen qué se
  // hace, así el menú y la pantalla de trabajo dicen siempre lo mismo. Los
  // temas sin esa galería lo dicen a mano.
  // **Agrupadas donde son muchas** (pedido del usuario, 2026-11-30): con siete
  // u ocho opciones la tarjeta mostraba dos y «+6 más». Ahí van a mano, a lo
  // sumo tres, en palabras —sin símbolos ni abreviaturas— y en un renglón.
  const QUE_HACE = {
    secuencial: ['Insertar', 'Buscar', 'Eliminar', 'Llenado automático'],
    binaria: ['Insertar', 'Buscar', 'Eliminar', 'Llenado automático'],
    'arbol-digital': ['Insertar palabra', 'Buscar', 'Eliminar'],
    residuos: ['Insertar palabra', 'Buscar', 'Eliminar'],
    'residuos-multiples': ['Insertar palabra', 'Buscar', 'Eliminar'],
    huffman: ['Árbol de una palabra', 'Tabla de códigos'],
    'secuencial-externa': ['Insertar', 'Buscar', 'Eliminar'],
    'binaria-externa': ['Insertar', 'Buscar', 'Eliminar'],
    'hash-externa': ['Cinco funciones hash', 'Tres búsquedas en el bloque'],
    cubetas: ['Insertar, buscar, eliminar', 'Expansión', 'Reducción'],
    hash: ['funcion'],
    indices: ['Primario', 'Secundario', 'Multinivel'],
    floyd: ['algoritmo'],
    representacion: ['representacion'],
    coloreado: ['modo'],
    operaciones: ['Unión e intersección', 'Diferencia y sumas', 'Productos y composición'],
    transformaciones: ['Insertar y borrar', 'Fusionar y contraer', 'Complemento'],
    conjuntos: ['Comprobar S′', 'Independientes', 'Dominantes'],
    pareamientos: ['Pareamientos', 'Comprobar M', 'Envolvente'],
    expansion: ['Prim y Kruskal', 'Circuitos y cortes', 'Centro y distancia']
  };
  function queHace(nodo) {
    const tema = TEMAS[nodo.tema];
    const lista = QUE_HACE[nodo.tema] || [];
    if (!tema) return lista;
    return lista.flatMap((cosa) => {
      const parametro = (tema.parametros || []).find((p) => p.nombre === cosa && p.opciones);
      return parametro ? parametro.opciones.map((o) => o.corta || o.etiqueta) : [cosa];
    });
  }

  function mostrarMenu(ruta = []) {
    elementosDomMenu = { alertas: document.createElement('div') };

    const pantalla = vista.pantallas.menu.crearPantallaMenu({
      catalogo: CATALOGO,
      ruta,
      recientes: persistencia.recientes.obtener(),
      alSeleccionarTema: mostrarTema,
      alNavegar: navegar,
      alAbrirReciente: abrirReciente,
      queHace
    });

    pantalla.dataset.ruta = ruta.join('/');
    const barra = pantalla.querySelector('.menu__cabecera');
    barra.after(elementosDomMenu.alertas);

    montarPantalla(pantalla);
  }

  function navegar(ruta) {
    anotarEnHistorial(ruta);
    mostrarMenu(ruta);
  }

  // **El «atrás» del navegador sube un nivel** en vez de salirse de la
  // aplicación. La dirección no cambia —desde `file://` no hay otra—: solo se
  // anota dónde se estaba. Un tema anota su submódulo, que es adonde se vuelve.
  function anotarEnHistorial(ruta, extra = {}) {
    try {
      window.history.pushState({ ruta, ...extra }, '');
    } catch (error) {
      // Sin historial la aplicación sigue: quedan sus propios botones.
    }
  }

  window.addEventListener('popstate', (evento) => {
    const ruta = (evento.state && evento.state.ruta) || [];
    // Si ya se ve ese nivel —volver de un tema lo dibuja antes de retroceder
    // el historial—, no hay nada que hacer.
    const menu = document.querySelector('#app > .pantalla-menu-app');
    if (menu && menu.dataset.ruta === ruta.join('/')) return;
    const pantalla = document.querySelector('#app > .pantalla');
    if (pantalla && pantalla.cerrar) pantalla.cerrar();
    mostrarMenu(ruta);
  });

  // **Se arranca con las fuentes ya cargadas** (2026-10-04). Las tipografías
  // viajan con la aplicación (fuentes/, CLAUDE.md 8.3), pero el navegador las
  // carga recién cuando algo las usa, y el ancho de casilla se mide una vez y
  // se guarda (`casilla.anchoParaCifras`): medido con la fuente de respaldo
  // —la del computador del aula, que no sabemos cuál es—, las casillas
  // quedarían de otro ancho que las claves que llevan dentro durante toda la
  // sesión. Desde archivos locales la espera es de milisegundos; si una
  // fuente falla o tarda, al segundo se arranca igual, con la de respaldo.
  const FUENTES = [
    '400 16px "Plex Sans"',
    '500 16px "Plex Sans"',
    '400 16px "Plex Sans Condensed"',
    '600 16px "Plex Sans Condensed"',
    '400 16px "JetBrains Mono"'
  ];
  const ESPERA_MAXIMA_FUENTES_MS = 1000;

  function cargarFuentes() {
    if (!document.fonts || typeof document.fonts.load !== 'function') return Promise.resolve();
    const todas = Promise.all(FUENTES.map((fuente) => document.fonts.load(fuente).catch(() => null)));
    const tope = new Promise((resolver) => setTimeout(resolver, ESPERA_MAXIMA_FUENTES_MS));
    return Promise.race([todas, tope]);
  }

  // `CC2.listo` se cumple con el menú ya montado: es lo que esperan las
  // páginas de prueba (humo.html, captura.html) para empezar a operar, en vez
  // de `DOMContentLoaded`, que ahora llega antes que el menú.
  window.CC2.listo = new Promise((resolver) => {
    document.addEventListener('DOMContentLoaded', () => {
      cargarFuentes().then(() => {
        mostrarMenu();
        resolver();
      });
    });
  });
})();
