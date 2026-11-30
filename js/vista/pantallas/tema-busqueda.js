(function () {
  const dominio = window.CC2.dominio;
  const vista = window.CC2.vista;
  const persistencia = window.CC2.persistencia;
  const { TIPOS_PASO } = window.CC2.algoritmos.traza;
  const cinta = vista.componentes.cinta;
  const { crearEditorGrafo } = vista.componentes.editorGrafo;
  const { crearIcono } = vista.componentes.iconos;

  // Ancho de casilla para los temas sin `l` (`config.sinLongitud`, CLAUDE.md
  // 5.7): sin una longitud fija que medir, se reserva sitio para varias
  // cifras en vez del ancho de una sola que daría `anchoParaCifras` por
  // defecto.
  const ANCHO_CIFRAS_SIN_LONGITUD = 6;

  // El deslizador se rotula «Velocidad», así que tiene que crecer hacia la
  // derecha: más a la derecha, más rápido (pedido del usuario, 2026-08-30).
  // El reproductor, en cambio, quiere el tiempo *entre* pasos, que crece al
  // revés. La suma de los extremos hace de espejo, y por eso la conversión es
  // su propia inversa: sirve para los dos sentidos.
  const PASO_MS_MINIMO = 200;
  const PASO_MS_MAXIMO = 4000;
  const PASO_MS_POR_OMISION = 1600;
  const espejarVelocidad = (valor) => PASO_MS_MINIMO + PASO_MS_MAXIMO - Number(valor);

  // Con la traza corriendo sola, el ritmo hay que poder leerlo y no solo
  // adivinarlo por dónde quedó el pulgar del deslizador.
  const segundosPorPaso = (ms) => (ms / 1000).toFixed(1).replace('.', ',') + ' s';

  // Pantalla de trabajo común a los temas de búsqueda interna. Secuencial la
  // estrenó; binaria y la transformación de claves la reutilizan (CLAUDE.md 12).
  // Lo único que cambia entre temas entra por `config`; todo lo demás
  // —configurar, insertar, llenar, reproducir, elidir, bitácora— vive aquí una
  // sola vez.
  //
  // config = {
  //   titulo, descripcion, orientacion, modo,     // orientacion: horizontal | vertical | arbol
  //   claveEsLetra: bool,                         // opcional: la clave es una letra, no un número
  //   sinTamano: bool, tamano() -> { n, l },      // opcional: n y l no se piden, los da el tema
  //   mensajeCreacion(estructura) -> string,      // opcional: qué registra la bitácora al crear
  //   insertarPalabra({ estructura, letras }),    // opcional: inserta las letras de una palabra
  //   buscar({ estructura, objetivo }) -> pasos,
  //   eliminar({ estructura, clave }) -> pasos,   // buscar y además sacar
  //   insertar({ estructura, clave }) -> pasos,   // opcional: inserción con traza
  //   tratamientos: [{ valor, etiqueta }],        // opcional: selector al crear
  //   calculo: bool,                              // opcional: panel de cálculo
  //   casillasRelevantes(paso) -> [indices base 1],
  //   describirCasilla({ paso, indice, ocupada }) -> { estado, modificadores },
  //   apilada: {                                  // opcional: una fila por paso
  //     rangoDePaso(paso),
  //     aplicaA(paso)                             // opcional: pasos sin fila
  //   },
  //   metricas: [{ id, etiqueta, valor({ estructura, paso }) -> string }]
  // }
  //
  // Ninguna operación toca la estructura al trazar (CLAUDE.md 4). Un paso puede
  // declarar el `efecto` que produce —colocar, retirar o eliminar— y es esta
  // pantalla la que lo aplica al llegar y lo deshace al retroceder, rehaciendo
  // desde el estado previo a la operación (ver `sincronizarEfectos`).
  // `reciente`, si se entra desde la tira del menú: la estructura se abre como
  // la dejó el estudiante (ver `persistencia.recientes`).
  function crearPantallaTema(config, alVolver, { reciente = null } = {}) {
    const estado = {
      estructura: null,
      reproductor: null,
      pasoActual: null,
      indicePaso: -1,
      // Traza en curso y columnas del apilado; ambas viven mientras dure la
      // operación y se descartan al invalidarla.
      pasos: null,
      segmentosApilado: null,
      // Las claves tal como estaban antes de la operación en curso. Es lo que
      // permite reconstruir cualquier paso aplicando desde cero los efectos
      // que la traza declara hasta ahí (ver `sincronizarEfectos`).
      clavesBase: null,
      mostrarCompleta: false,
      // El panel donde se escriben las aristas, abierto (ver `sincronizarEscritura`).
      escribiendo: Boolean((config.parametros || []).some((parametro) => parametro.tipo === 'texto-largo')),
      // La palabra del árbol, en los temas que solo construyen desde ella
      // (Huffman, `soloPalabra`): es lo que se guarda en el archivo, porque su
      // bosque no toca `estructura.claves` (ver `estructuraAGuardar`).
      palabra: null,
      // Qué operación lleva la traza en curso —hoy solo importa si es
      // `eliminar`—: una métrica puede cambiar según lo que se está haciendo
      // (cubetas, la densidad para reducir al eliminar). Se olvida al
      // invalidar la reproducción.
      operacion: null,
      // La reciente que esta estructura va actualizando (ver `anotarReciente`).
      recienteId: null
    };
    const dom = { metricas: {}, etiquetasMetricas: {} };
    // Al revisar una fila de una matriz terminada (circuitos, cortes,
    // pareamientos, 2026-11-28), el aviso dice esa fila; al soltarla, vuelve
    // al del paso.
    dom.avisarRevision = (mensaje) => mostrarAlerta('tramite', mensaje, { icono: 'calculo', rotulo: 'Revisando' });
    dom.volverAlAviso = () => sincronizarAviso(estado.indicePaso === undefined ? Infinity : estado.indicePaso);

    // En 24 horas y no en 12: "12:54:31 p. m." es el formato más largo posible,
    // y esta columna vive en el panel más estrecho de la pantalla.
    function horaActual() {
      return new Date().toLocaleTimeString('es-CO', {
        hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false
      });
    }

    // **La hora abre cada operación** (revisión de diseño, 2026-10-14): se
    // escribe en la primera línea que deja una operación —«Búsqueda
    // iniciada…», «Estructura creada…», o la única línea de una inserción sin
    // traza— y no en los pasos. Antes se escribía cada vez que cambiaba el
    // segundo, y al reproducir paso a paso caía en sitios al azar.
    let horaPendiente = false;
    function registrarBitacora(mensaje, { dePaso = false } = {}) {
      const abre = !dePaso || horaPendiente;
      horaPendiente = false;
      vista.componentes.bitacora.agregarEntrada(dom.bitacora, { hora: horaActual(), mensaje, abre });
    }

    // `opciones` lleva el ícono y el rótulo cuando el aviso narra un paso (ver
    // `sincronizarAviso`); sin ellas es un aviso suelto, con el ícono de su
    // gravedad.
    function mostrarAlerta(tipo, mensaje, { icono, rotulo } = {}) {
      // Repintar el mismo aviso lo haría anunciarse otra vez al lector de
      // pantalla y parpadear en cada paso: si no cambió, se deja como está.
      const clave = [tipo, icono || '', rotulo || '', mensaje].join('|');
      const vigente = dom.alertas.firstChild;
      if (vigente && vigente.dataset.clave === clave) return;

      dom.alertas.innerHTML = '';
      const el = vista.componentes.panel.crearAlerta({ tipo, mensaje, icono, rotulo });
      el.dataset.tipo = tipo;
      el.dataset.mensaje = mensaje;
      el.dataset.clave = clave;
      dom.alertas.appendChild(el);
      reservarAltoDelAviso();
    }

    function limpiarAlerta() {
      dom.alertas.innerHTML = '';
      reservarAltoDelAviso({ desdeCero: true });
    }

    // Quita el aviso al terminar una operación sin soltar el alto que le
    // guardaba el lienzo: si lo soltara, la estructura subiría de golpe justo
    // cuando la última clave termina de entrar.
    function retirarAviso() {
      dom.alertas.innerHTML = '';
    }

    // **El aviso flota, pero la fila de arriba del lienzo le guarda su alto**
    // (2026-10-07). Mientras fue una noticia de un renglón a 13 px cabía en
    // los 20 px de esa fila; narrando cada paso mide un rótulo y hasta dos
    // renglones a 16 px, y en una ventana de 700 px se montaba sobre la
    // primera fila de la tabla. La reserva **solo crece** mientras haya
    // aviso: si siguiera al aviso, la estructura subiría y bajaría cada vez
    // que un mensaje pasa de uno a dos renglones. Se recalcula desde cero al
    // limpiarse el aviso y al cambiar el ancho del lienzo, que cambia cuántos
    // renglones ocupa.
    let altoReservadoAviso = 0;
    function reservarAltoDelAviso({ desdeCero = false } = {}) {
      const lienzo = dom.alertas.parentElement;
      if (!lienzo) return;
      const relleno = parseFloat(getComputedStyle(lienzo).paddingTop) || 0;
      const necesario = dom.alertas.firstElementChild
        ? dom.alertas.offsetTop + dom.alertas.offsetHeight - relleno
        : 0;
      altoReservadoAviso = desdeCero ? necesario : Math.max(altoReservadoAviso, necesario);
      lienzo.style.setProperty('--alto-aviso', `${Math.ceil(altoReservadoAviso)}px`);
    }

    // Qué pasos de una traza merecen un aviso, y con qué gravedad. La bitácora
    // registra todos; el aviso destaca los que deciden el resultado, para no
    // tener que leer la bitácora entera para saber qué pasó. Los pasos de
    // recorrido —comparación, sondeo, cálculo, desplazamiento— no avisan: son
    // el trámite, no la noticia.
    const AVISO_POR_PASO = Object.freeze({
      colision: 'advertencia',
      rechazada: 'error',
      saturada: 'error',
      'no-encontrada': 'advertencia',
      // En verde, como la casilla que la marca en la estructura (2026-10-07).
      encontrada: 'exito',
      insercion: 'info',
      eliminacion: 'info',
      // Otras búsquedas dinámicas (CLAUDE.md 5.x): que `n` acaba de cambiar es
      // justo la noticia que el tema enseña, así que también avisa.
      expansion: 'advertencia',
      reduccion: 'info',
      // El árbol de Huffman terminado —con su longitud media— es la noticia
      // del tema; las uniones de en medio son el trámite y no avisan. En
      // verde, como una búsqueda que encontró (2026-10-14): lleva el mismo ✓,
      // y en gris se leía como otra clase de resultado. Índices también.
      construido: 'exito'
    });
    const RESULTADOS_QUE_QUEDAN = new Set(['encontrada', 'no-encontrada', 'construido', 'rechazada', 'saturada']);

    // **El aviso narra el paso en pantalla, todos y no solo las noticias**
    // (opción B de las maquetas, elegida por el usuario el 2026-10-07). Hasta
    // entonces el mensaje de un paso de trámite —«se compara 84 con la casilla
    // 11…»— solo estaba en la bitácora, y con el zoom del navegador a 150 %,
    // que es como se proyecta, la bitácora queda bajo el borde. El aviso ya
    // tenía su sitio en el lienzo, pensado para no taparle nada a la
    // estructura, y se lee de lejos junto a lo que explica.
    //
    // Lleva el número del paso y un ícono por tipo de paso, no solo el color
    // de `AVISO_POR_PASO`: proyectado, los colores se lavan, y no todos los
    // distinguen. Los pasos de trámite van con borde neutro (`tramite`).
    //
    // El paso final no trae mensaje propio: ahí el aviso vuelve a la noticia
    // de la operación, buscándola hacia atrás como antes. Se deduce del punto
    // de la traza y no se acumula: al retroceder dice lo que correspondía ahí,
    // igual que la estructura (ver `sincronizarEfectos`).
    function sincronizarAviso(indicePaso) {
      if (!estado.pasos) return;
      const indice = Math.min(indicePaso, estado.pasos.length - 1);
      const paso = estado.pasos[indice];
      if (paso && !paso.final && paso.mensaje) {
        const total = estado.pasos.filter((otro) => !otro.final).length;
        mostrarAlerta(AVISO_POR_PASO[paso.tipo] || 'tramite', paso.mensaje, {
          icono: paso.tipo,
          rotulo: `Paso ${indice + 1} de ${total}`
        });
        return;
      }
      for (let i = indice; i >= 0; i--) {
        // El paso final no trae noticia propia, aunque se llame `encontrada`.
        if (estado.pasos[i].final) continue;
        const tipo = AVISO_POR_PASO[estado.pasos[i].tipo];
        if (tipo) {
          // Al terminar, el resultado solo se queda si responde algo: lo que
          // halló una búsqueda, lo que costó construir (Huffman, índices) o
          // por qué una clave no entró. Una inserción, una eliminación o un
          // llenado ya se ven en la estructura, y su aviso se va (pedido del
          // usuario, 2026-10-14); lo que dijo sigue en la bitácora.
          if (!RESULTADOS_QUE_QUEDAN.has(estado.pasos[i].tipo)) {
            retirarAviso();
            return;
          }
          // Del mismo tamaño que la narración: el resultado es lo que más
          // importa leer, y en un aviso chico se leía peor que los pasos.
          mostrarAlerta(tipo, estado.pasos[i].mensaje, { icono: estado.pasos[i].tipo, rotulo: 'Resultado' });
          return;
        }
      }
      limpiarAlerta();
    }

    function requiereEstructura() {
      if (!estado.estructura) {
        mostrarAlerta('error', 'Estructura no inicializada: no existen claves para procesar.');
        return false;
      }
      return true;
    }

    // Cómo se aplica cada efecto que un paso puede declarar (ver traza.js).
    // La **forma** del árbol —cuántas ramas abre un nodo, con qué se rotulan,
    // qué posiciones se pintan— entra por `config` y no está cableada aquí: el
    // árbol digital y residuos son binarios, y residuos múltiples ramifica por
    // bloques de bits (CLAUDE.md 5.5). Todo lo que la pantalla hace con un
    // árbol pasa por esta interfaz.
    const formaArbol = config.arbol || dominio.arbol;

    const APLICADORES = {
      // El llenado automático (ver `llenarAutomaticamente`): en una ordenada,
      // la clave entra en el sitio que conserva el orden; en los demás temas,
      // un paso aplica todo lo que hizo la inserción trazada de esa clave.
      insertar: (efecto) => dominio.estructura.insertar(estado.estructura, efecto.clave),
      lote: (efecto) => efecto.efectos.forEach((uno) => APLICADORES[uno.tipo](uno)),
      colocar: (efecto) => dominio.estructura.colocarEn(estado.estructura, efecto.casilla, efecto.clave),
      retirar: (efecto) => dominio.estructura.retirarDe(estado.estructura, efecto.casilla),
      // En una estructura ordenada sacar la clave cierra el hueco: el dominio
      // desplaza las siguientes, y el FLIP lo anima (CLAUDE.md 7).
      eliminar: (efecto) => dominio.estructura.eliminar(estado.estructura, efecto.clave),
      // Arreglos anidados (CLAUDE.md 5.4): la estructura secundaria de una
      // dirección se toca con las mismas tres operaciones que la tabla.
      'colocar-anidado': (efecto) => dominio.estructura.colocarEnAnidado(
        estado.estructura, efecto.casilla, efecto.posicion, efecto.clave
      ),
      'retirar-anidado': (efecto) => dominio.estructura.retirarDeAnidado(
        estado.estructura, efecto.casilla, efecto.posicion
      ),
      'compactar-anidado': (efecto) => dominio.estructura.compactarAnidado(estado.estructura, efecto.casilla),
      // Otras búsquedas dinámicas (CLAUDE.md 5.x): una cubeta es una casilla
      // principal más su arreglo anidado, así que colocar y retirar son los
      // mismos dos verbos de arriba. El orden de llegada lo lleva el dominio
      // desde que hizo falta también para guardar en archivo (CLAUDE.md 10);
      // este tema fue el primero en necesitarlo. `redimensionar` sigue siendo
      // lo que ningún otro tema necesita: vacía la tabla al nuevo tamaño, y
      // son los pasos de `insercion` que le siguen los que la vuelven a
      // llenar en el mismo orden en que las claves llegaron.
      'colocar-cubeta': (efecto) => (efecto.posicion === undefined
        ? dominio.estructura.colocarEn(estado.estructura, efecto.casilla, efecto.clave)
        : dominio.estructura.colocarEnAnidado(estado.estructura, efecto.casilla, efecto.posicion, efecto.clave)),
      'retirar-cubeta': (efecto) => (efecto.posicion === undefined
        ? dominio.estructura.retirarDe(estado.estructura, efecto.casilla)
        : dominio.estructura.retirarDeAnidado(estado.estructura, efecto.casilla, efecto.posicion)),
      // La fila «Col» de cada cubeta (CLAUDE.md 5.7): donde se guarda la
      // clave que chocó con una cubeta llena, hasta que la densidad expanda.
      'colocar-col': (efecto) => dominio.estructura.colocarEnCol(estado.estructura, efecto.casilla, efecto.clave),
      'retirar-col': (efecto) => dominio.estructura.retirarDeCol(estado.estructura, efecto.casilla, efecto.col),
      'subir-de-col': (efecto) => dominio.estructura.subirDeCol(estado.estructura, efecto.casilla, efecto.posicion),
      redimensionar: (efecto) => {
        estado.estructura.n = efecto.n;
        estado.estructura.claves = new Array(efecto.n);
        estado.estructura.anidados = new Array(efecto.n);
        estado.estructura.desbordes = new Array(efecto.n);
        estado.estructura.ordenLlegada = [];
        return { exito: true };
      },
      // Árboles de búsqueda por bits (CLAUDE.md 5.5): las claves viven en las
      // posiciones del árbol implícito, así que se colocan, se retiran y se
      // mueven de una posición a otra —eso último al subir una hoja al sitio
      // de la clave eliminada—.
      'colocar-nodo': (efecto) => formaArbol.colocarNodo(estado.estructura, efecto.nodo, efecto.clave),
      'retirar-nodo': (efecto) => formaArbol.retirarNodo(estado.estructura, efecto.nodo),
      'mover-nodo': (efecto) => formaArbol.moverNodo(estado.estructura, efecto.desde, efecto.hasta)
    };

    // La estructura visible siempre corresponde al paso en pantalla: se parte
    // de cómo estaba antes de la operación y se aplican, en orden, los efectos
    // de los pasos ya recorridos.
    //
    // Reconstruir en vez de deshacer paso a paso: una operación puede mover
    // varias claves —la redispersión de un grupo retira y recoloca todo un
    // tramo— y las inversas encadenadas son justo donde se cuelan los errores.
    // Rehacer desde el estado base no puede desincronizarse.
    // Lo que una operación puede cambiar de la estructura, copiado: es su
    // estado base, desde el que cada paso se rehace aplicando los efectos.
    function instantaneaDeLaEstructura() {
      return {
        claves: estado.estructura.claves.slice(),
        anidados: (estado.estructura.anidados || []).map((anidado) => (anidado ? anidado.slice() : anidado)),
        desbordes: (estado.estructura.desbordes || []).map((col) => (col ? col.slice() : col)),
        n: estado.estructura.n,
        ordenLlegada: (estado.estructura.ordenLlegada || []).slice()
      };
    }

    function restaurarEstructura(base) {
      estado.estructura.claves = base.claves.slice();
      // Cada anidado se copia aparte: sin eso, compactar uno mutaría el propio
      // estado base y el paso siguiente rehacería sobre algo ya movido.
      estado.estructura.anidados = base.anidados.map(
        (anidado) => (anidado ? anidado.slice() : anidado)
      );
      // Solo lo usan las otras búsquedas dinámicas (CLAUDE.md 5.x), donde `n`
      // puede cambiar dentro de la misma operación: sin restaurarlo, retroceder
      // antes de una expansión a medio reproducir dejaría el `n` ya crecido.
      if (base.desbordes) {
        estado.estructura.desbordes = base.desbordes.map((col) => (col ? col.slice() : col));
      }
      if (base.n !== undefined) estado.estructura.n = base.n;
      if (base.ordenLlegada) {
        estado.estructura.ordenLlegada = base.ordenLlegada.slice();
      }
    }

    function sincronizarEfectos(indicePaso) {
      if (!estado.clavesBase || !estado.pasos) return;
      restaurarEstructura(estado.clavesBase);
      const hasta = Math.min(indicePaso, estado.pasos.length - 1);
      for (let i = 0; i <= hasta; i++) {
        const efecto = estado.pasos[i].efecto;
        if (efecto) APLICADORES[efecto.tipo](efecto);
      }
    }

    // Abandonar una operación a medio reproducir no puede dejar la estructura
    // en el limbo: al invalidar, la operación se consuma antes de olvidarla.
    function invalidarReproduccion() {
      if (estado.reproductor) estado.reproductor.detener();
      sincronizarEfectos(Infinity);
      estado.clavesBase = null;
      estado.reproductor = null;
      estado.pasoActual = null;
      estado.indicePaso = -1;
      estado.pasos = null;
      estado.segmentosApilado = null;
      estado.operacion = null;
      habilitarReproduccion(false);
      sincronizarCalculo(null);
      aplicarVisibilidadCalculo();
      // Aquí no se dibuja ningún paso que lo haga.
      if (dom.recentrarArbol) dom.recentrarArbol();
      alinearCalculo();
    }
    // ── Dibujos de la estructura ──────────────────────────────────────────────
    //
    // Cómo se dibuja cada forma —fila o tabla, apilado de binaria, árbol,
    // bloques de un archivo externo, índices, bosque de Huffman— vive en
    // vista/dibujos/, un archivo por forma (2026-10-03). Aquí solo se crean,
    // pasándoles lo que comparten con la pantalla, y se toma de cada uno lo
    // que la pantalla usa.
    const dibujos = vista.dibujos;
    const comunes = dibujos.comun({ estado, dom, config });
    const { ajustarAnchoDeCasilla, esArbol, esVertical, segmentosDe } = comunes;
    const { renderizarFilaUnica } = dibujos.fila({ estado, dom, config, comunes });
    const { renderizarApilado } = dibujos.apilado({ estado, dom, config, comunes });
    const dibujoArbol = dibujos.arbol({ estado, dom, config, formaArbol, renderizarLienzoVacio, comunes });
    const { ajustarArbol, renderizarArbol, soltarApretado } = dibujoArbol;
    const { ajustarBloques, esBloques, renderizarBloques } = dibujos.bloques({ estado, dom, config, comunes });
    const { apretarDerivacion, esIndices, renderizarIndices } = dibujos.indices({ estado, dom, config, renderizarLienzoVacio, comunes });
    const { ajustarBosque, esBosque, renderizarBosque } = dibujos.bosque({ estado, dom, config, arbol: dibujoArbol, comunes, renderizarLienzoVacio });
    const { ajustarGrafo, esGrafo, renderizarGrafo, renderizarVistaPrevia } = dibujos.grafo({ estado, dom, config, comunes });

    // El apilado es el dispositivo de la búsqueda: una fila por descarte. Los
    // pasos que sacan una clave no descartan nada y además cambian la
    // estructura bajo las filas ya dibujadas —que se leen del mismo arreglo—,
    // así que el tema puede declarar que no le aplican y esos pasos se dibujan
    // sobre la estructura completa, que es donde se ve el desplazamiento.
    function renderizarEstructura(paso, indicePaso, opciones) {
      // Todo lo que cambia la estructura pasa por aquí —crear, vaciar,
      // insertar, abrir un archivo, cada paso—: es el sitio donde los botones
      // de la cabecera se enteran de si ya hay algo.
      sincronizarAccionesDeEstructura();
      // Sin estructura no hay nada que dibujar, pero un rectángulo gris y mudo
      // no le dice al estudiante que le toca crearla (defecto visto al revisar
      // el diseño, 2026-09-11). Es lo primero que se ve al entrar a cualquier
      // tema con configuración.
      if (!estado.estructura) {
        // Un grafo se ve mientras se escriben sus aristas (ver
        // `config.vistaPrevia`), antes de crearlo.
        let previa = config.vistaPrevia && dom.configuracion
          ? config.vistaPrevia(new FormData(dom.configuracion))
          : null;
        // Sin aristas todavía, o con una a medias, el lector no da grafo; el
        // editor da los vértices, para que se puedan unir con el mouse.
        if (!previa && !config.operaciones && !config.transformaciones) {
          const editor = editorDelDibujo();
          previa = editor ? editor.grafoProvisional() : null;
        }
        if (previa) renderizarVistaPrevia(previa);
        else renderizarLienzoVacio();
        marcarVerticeElegido();
        return;
      }
      dibujar(paso, indicePaso, opciones);
      actualizarControlElision();
      marcarDesbordeAlAsentarse(dom.estructuraEl);
      alinearCalculo();
    }

    // El panel del cálculo con lo que el paso revela. Donde el tema lo declara
    // (`calculoSoloEnOperacion`: transformación de claves y los árboles de
    // bits), sin operación el panel no se dibuja: «Sin operación en curso»
    // ocupaba el ancho que la matriz de anidados y el árbol necesitan, y no
    // enseñaba nada (maquetas elegidas por el usuario, 2026-09-28).
    //
    // **Al irse, el panel conserva lo último que mostró** (2026-10-08): se
    // desvanecía diciendo «Sin operación en curso», y al cambiar de contenido
    // cambiaba de ancho y corría la estructura justo antes de que el
    // recentrado la midiera —el árbol saltaba 38 px al terminar—.
    function sincronizarCalculo(paso) {
      if (!dom.calculo) return;
      const conCalculo = Boolean(paso && paso.calculo && paso.calculo.length);
      if (config.calculoSoloEnOperacion) {
        dom.calculoVisible = conCalculo;
        if (!conCalculo) return;
      }
      dom.calculo.actualizar(paso ? paso.calculo : null, paso ? paso.saltos : null, paso ? paso.tituloCalculo : null);
      llevarLineaALaVista();
      marcarDesborde(dom.calculo.el);
    }

    // Cuando el panel no cabe a lo alto —apretado junto a un árbol en un
    // proyector de 1024 × 650, o la derivación de índices— se desplaza por
    // dentro hasta la línea que el paso acaba de revelar (2026-10-09). Sin
    // eso, la línea activa quedaba debajo del borde desvanecido.
    function llevarLineaALaVista() {
      const panel = dom.calculo.el;
      const sobrante = panel.scrollHeight - panel.clientHeight;
      if (sobrante <= 0) return;
      const activa = panel.querySelector('.calculo__linea--activa');
      if (!activa) return;
      const dentro = activa.getBoundingClientRect().top - panel.getBoundingClientRect().top + panel.scrollTop;
      const centrado = dentro - (panel.clientHeight - activa.offsetHeight) / 2;
      panel.scrollTop = Math.max(0, Math.min(centrado, sobrante));
    }

    // El panel que aparece o se va recentra la estructura en el lienzo. **La
    // estructura se desliza entera, como un bloque** (pedido del usuario,
    // 2026-09-28): antes el corrimiento lo animaba el FLIP de las casillas, y
    // la numeración, los tramos elididos y el borde de la tabla —que no son
    // casillas— saltaban de golpe mientras las casillas viajaban, y la tabla
    // se veía descuadrada durante el viaje.
    //
    // Por eso se hace antes de dibujar el paso y no dentro de su FLIP: la
    // estructura ya lleva el desplazamiento puesto cuando el FLIP mide, y las
    // casillas solo animan lo que les pasa a ellas.
    //
    // El panel aparece desvaneciéndose en su sitio, ya alineado —sin viajar en
    // vertical desde el centro—, y al irse sale del flujo donde está y se
    // desvanece. **Panel y estructura nunca se ven encima uno del otro**
    // (pedido del usuario, 2026-09-28: al irse, «se intersectan»): la tabla
    // queda a solo un canal del panel, así que cualquier corrimiento la mete
    // en su sitio. Al entrar, la estructura se corre primero y el panel se
    // funde cuando le falta menos que el canal; al irse, en espejo, el panel
    // se funde primero y la estructura arranca cuando ya no se ve.
    const DURACION_RECENTRADO_MS = 400;
    const DURACION_FUNDIDO_MS = 150;
    function aplicarVisibilidadCalculo() {
      if (!config.calculoSoloEnOperacion || !dom.calculo) return;
      const panel = dom.calculo.el;
      const saliendo = Boolean(dom.salidaCalculo);
      const visibleAhora = !panel.hidden && !saliendo;
      if (visibleAhora === dom.calculoVisible) return;

      const animar = !vista.animacion.prefiereMovimientoReducido();
      const antes = dom.estructuraEl.getBoundingClientRect().left;
      // En los árboles se mide un nodo y no la caja: además de correrse, el
      // dibujo cambia de tamaño (ver `ajustarArbol`).
      const arbolAntes = esArbol() ? medirArbol() : null;

      if (dom.calculoVisible) {
        if (saliendo) terminarSalidaCalculo();
        panel.hidden = false;
        dom.calculoRecienAparecido = true;
        // Al final del recentrado: con `ease-in-out`, a los 350 ms de 400 a la
        // estructura le quedan unos 6 px, menos que el canal que la separa.
        if (animar) {
          for (const el of [panel, dom.picoCalculo].filter(Boolean)) {
            vista.animacion.reemplazarAnimacion(el, [{ opacity: 0 }, { opacity: 1 }], {
              duration: DURACION_FUNDIDO_MS,
              delay: DURACION_RECENTRADO_MS - 50,
              fill: 'backwards'
            });
          }
        }
      } else if (animar) {
        // Fuera del flujo en el sitio exacto en que está, con su alineado.
        const { offsetLeft, offsetTop } = panel;
        panel.style.position = 'absolute';
        panel.style.left = `${offsetLeft}px`;
        panel.style.top = `${offsetTop}px`;
        if (dom.picoCalculo && !dom.picoCalculo.hidden) {
          vista.animacion.reemplazarAnimacion(dom.picoCalculo, [{ opacity: 1 }, { opacity: 0 }], {
            duration: DURACION_FUNDIDO_MS, fill: 'forwards'
          });
        }
        dom.salidaCalculo = vista.animacion.reemplazarAnimacion(panel, [{ opacity: 1 }, { opacity: 0 }], {
          duration: DURACION_FUNDIDO_MS, fill: 'forwards'
        });
        dom.salidaCalculo.addEventListener('finish', terminarSalidaCalculo);
      } else {
        panel.hidden = true;
      }

      // Al irse el panel, la estructura espera a que se haya fundido; hasta
      // entonces se queda donde estaba (`fill: 'backwards'`).
      // El árbol se recentra dos veces. Ya, para que se siga viendo donde
      // estaba aunque el panel haya entrado al flujo o salido de él: si se
      // corriera antes de dibujar, el FLIP de los nodos tomaría ese corrimiento
      // como un movimiento suyo. Y al dibujar el paso, sobre el árbol nuevo,
      // que puede tener otra forma —el paso final ya no dibuja la rama del
      // camino— y medir el viejo daría un salto al cambiar de dibujo.
      if (arbolAntes) {
        recentrarArbol(arbolAntes, animar);
        dom.recentrarArbol = () => {
          dom.recentrarArbol = null;
          recentrarArbol(arbolAntes, animar);
        };
        return;
      }
      // En píxeles de la caja, que puede estar escalada (`ajustarEscala`): el
      // `transform` se aplica dentro del `zoom`.
      const corrimiento = (antes - dom.estructuraEl.getBoundingClientRect().left) / comunes.escalaDeLaCaja();
      if (animar && Math.abs(corrimiento) > 0.5) {
        vista.animacion.reemplazarAnimacion(dom.estructuraEl, [
          { transform: `translateX(${corrimiento}px)` },
          { transform: 'none' }
        ], {
          duration: DURACION_RECENTRADO_MS,
          delay: dom.calculoVisible ? 0 : DURACION_FUNDIDO_MS,
          easing: 'ease-in-out',
          fill: 'backwards'
        });
      }
    }

    // El árbol, en cambio, solo reserva el sitio del cálculo mientras dura la
    // operación (opción B de las maquetas, 2026-10-08): al aparecer el panel
    // se achica y al irse vuelve a crecer. **Se anima como un bloque**, igual
    // que el corrimiento: el dibujo entero viaja y se escala desde donde se
    // veía hasta su sitio nuevo, aristas y bits incluidos. Por eso se ajusta
    // al dibujar, dentro del cambio que mide el FLIP (`dom.recentrarArbol`,
    // que llama `renderizarArbol`): cuando el FLIP mide, la estructura ya
    // lleva puesto el primer cuadro, los nodos se ven donde estaban, y el FLIP
    // solo anima lo que les pasa a ellos.
    function recentrarArbol(antes, animar) {
      // Lo que quedara de un recentrado anterior ya está en `antes`.
      for (const animacion of dom.estructuraEl.getAnimations()) animacion.cancel();
      ajustarArbol();
      const despues = medirArbol(antes.clave);
      if (!animar || !despues) return;
      const escala = antes.zoom / despues.zoom;
      // La caja se escala desde su centro, y se corre lo que haga falta para
      // que el nodo medido se vea donde estaba: lo demás lo sigue. El origen
      // no va en los fotogramas: el navegador no lo respetaba ahí.
      const caja = dom.estructuraEl.getBoundingClientRect();
      const centroX = caja.left + caja.width / 2;
      const centroY = caja.top + caja.height / 2;
      const dx = antes.left - centroX - escala * (despues.left - centroX);
      const dy = antes.top - centroY - escala * (despues.top - centroY);
      if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5 && Math.abs(escala - 1) < 0.005) return;
      const recentrado = vista.animacion.reemplazarAnimacion(dom.estructuraEl, [
        { transform: `translate(${dx}px, ${dy}px) scale(${escala})` },
        { transform: 'none' }
      ], {
        duration: DURACION_RECENTRADO_MS,
        delay: dom.calculoVisible ? 0 : DURACION_FUNDIDO_MS,
        easing: 'ease-in-out',
        fill: 'backwards'
      });
      // Sin recortar mientras dura (ver `.lienzo__escenario--recentrando`).
      // Salvo con el panel apretado: ahí la caja se desplaza hasta el nodo del
      // paso, y sin recortar no se puede desplazar.
      dom.recentrado = recentrado;
      if (!dom.escenario.classList.contains('lienzo__escenario--apretado')) {
        dom.escenario.classList.add('lienzo__escenario--recentrando');
      }
      const soltar = () => {
        if (dom.recentrado !== recentrado) return;
        dom.recentrado = null;
        dom.escenario.classList.remove('lienzo__escenario--recentrando');
      };
      recentrado.addEventListener('finish', soltar);
      recentrado.addEventListener('cancel', soltar);
    }

    // Dónde se ve un nodo del árbol —el primero, o el que se pida— y a qué
    // zoom. El rectángulo del lienzo no sirve: con `zoom` no envuelve a los
    // nodos y queda decenas de píxeles corrido.
    function medirArbol(clave) {
      if (!dom.lienzoArbol) return null;
      const nodo = clave
        ? dom.lienzoArbol.querySelector(`[data-clave="${clave}"]`)
        : dom.lienzoArbol.querySelector('[data-clave]');
      if (!nodo) return null;
      const { left, top } = nodo.getBoundingClientRect();
      return { clave: nodo.dataset.clave, left, top, zoom: vista.animacion.zoomEfectivo(dom.lienzoArbol) };
    }

    function terminarSalidaCalculo() {
      const panel = dom.calculo.el;
      if (dom.salidaCalculo) dom.salidaCalculo.cancel();
      dom.salidaCalculo = null;
      // El fundido del pico se quedó en cero (`fill: 'forwards'`): se suelta
      // para que la próxima vez aparezca.
      if (dom.picoCalculo) {
        for (const animacion of dom.picoCalculo.getAnimations()) animacion.cancel();
        dom.picoCalculo.hidden = true;
      }
      panel.style.position = '';
      panel.style.left = '';
      panel.style.top = '';
      panel.hidden = !dom.calculoVisible;
      if (panel.hidden) panel.style.transform = '';
      // Ya no se ve: el árbol suelta el panel apretado (ver `apretarCalculo`).
      if (panel.hidden) soltarApretado();
    }

    // La línea activa del cálculo, a la altura de la casilla que el paso sigue
    // (maqueta elegida por el usuario, 2026-09-28, CLAUDE.md 6.5): lo que se
    // enseña es qué cuenta lleva a qué casilla, y centrado en el lienzo el
    // «Dirección … 57» caía a 40 px de la 57. Un pico en el borde del panel
    // señala la fila.
    //
    // Se mide contra el escenario y sin el desplazamiento puesto: la fila por
    // su caja —no se transforma—, el panel por `offsetTop` —que no ve el
    // `transform`, ni el que está a medio transicionar— y la línea por su
    // distancia al borde del panel, que el `transform` mueve con él.
    //
    // Si la fila queda donde el panel no llega sin salirse del lienzo —la
    // línea activa al pie de un panel alto y la fila arriba, en una ventana
    // baja—, el panel se queda en el borde y el pico se esconde: señalaría la
    // fila desde un renglón que no es el que la produjo.
    function alinearCalculo() {
      if (!config.calculoSenalaCasilla || !dom.calculo) return;
      const panel = dom.calculo.el;
      const activa = panel.querySelector('.calculo__linea--activa');
      const fila = dom.filaSeguida;
      // Mientras se desvanece al irse, el panel y su pico se quedan donde
      // estaban.
      if (dom.salidaCalculo) return;
      if (panel.hidden || !activa || !fila || !fila.isConnected) {
        panel.style.transform = '';
        dom.picoCalculo.hidden = true;
        return;
      }

      const escenario = dom.escenario;
      const escenarioRect = escenario.getBoundingClientRect();
      const filaRect = fila.getBoundingClientRect();
      const caja = dom.estructuraEl.getBoundingClientRect();
      const panelRect = panel.getBoundingClientRect();
      const activaRect = activa.getBoundingClientRect();

      const origen = escenarioRect.top + escenario.clientTop;
      const centroFila = filaRect.top + filaRect.height / 2 - origen;
      const centroLinea = panel.offsetTop + (activaRect.top - panelRect.top) + activaRect.height / 2;

      const minimo = -panel.offsetTop;
      const maximo = escenario.clientHeight - panel.offsetTop - panel.offsetHeight;
      const deseado = centroFila - centroLinea;
      const desplazamiento = minimo <= maximo ? Math.max(minimo, Math.min(maximo, deseado)) : 0;
      // Recién aparecido, el panel toma su altura sin transición —y el pico
      // con él—: se desvanece ya en su sitio, en vez de bajar desde el centro.
      const sinTransicion = dom.calculoRecienAparecido;
      dom.calculoRecienAparecido = false;
      if (sinTransicion) {
        panel.style.transition = 'none';
        dom.picoCalculo.style.transition = 'none';
      }
      panel.style.transform = desplazamiento ? `translateY(${desplazamiento}px)` : '';

      const MEDIO_PICO = 8;
      const filaVisible = filaRect.bottom > caja.top && filaRect.top < caja.bottom;
      dom.picoCalculo.hidden = !filaVisible || Math.abs(desplazamiento - deseado) > 1;
      dom.picoCalculo.style.top = `${centroFila - MEDIO_PICO}px`;
      // Por la derecha: el pico escondido no mide nada, y su ancho no hace falta.
      dom.picoCalculo.style.right = `${escenario.clientWidth - panel.offsetLeft}px`;
      if (sinTransicion) {
        // Se fuerza el estilo antes de devolver la transición.
        void panel.offsetHeight;
        panel.style.transition = '';
        dom.picoCalculo.style.transition = '';
      }
    }

    // El borde desvanecido (CLAUDE.md 6.2): el lienzo no muestra barras, así
    // que el lado por donde sigue la estructura se desvanece. Se mide el
    // desplazamiento y no las cajas: con `scrollLeft` y `scrollWidth` da igual
    // qué vista sea —fila, tabla, árbol, bloques, columnas de índices—.
    function marcarDesborde(el) {
      if (!el) return;
      const lados = {
        'desborda-izq': el.scrollLeft > 1,
        'desborda-der': el.scrollLeft < el.scrollWidth - el.clientWidth - 1,
        'desborda-arr': el.scrollTop > 1,
        'desborda-aba': el.scrollTop < el.scrollHeight - el.clientHeight - 1
      };
      let alguno = false;
      for (const [clase, desborda] of Object.entries(lados)) {
        el.classList.toggle(clase, desborda);
        alguno = alguno || desborda;
      }
      el.classList.toggle('desborda', alguno);
    }

    // **Con la estructura asentada, no a media animación.** Las casillas del
    // FLIP viajan con `transform` y mientras tanto ensanchan el desborde: medir
    // entonces encendía el desvanecido a destellos, que es el mismo defecto por
    // el que se quitó la barra. Cada dibujo reescribe la clase de la estructura
    // y con ella borra el desvanecido; aquí se vuelve a poner cuando termina lo
    // que se esté moviendo, o en el acto si no se mueve nada.
    function marcarDesbordeAlAsentarse(el) {
      const enCurso = el.getAnimations ? el.getAnimations({ subtree: true }) : [];
      if (enCurso.length === 0) {
        marcarDesborde(el);
        return;
      }
      Promise.all(enCurso.map((animacion) => animacion.finished.catch(() => null)))
        .then(() => marcarDesborde(el));
    }

    // Desplazar a mano o cambiar el tamaño de la ventana también mueve los
    // bordes: el que llega al final deja de desvanecerse. También se espera a
    // que la estructura se asiente: `llevarALaVista` desplaza en medio de la
    // animación, y su evento llega con las casillas todavía viajando.
    function vigilarDesborde(el) {
      el.addEventListener('scroll', () => marcarDesbordeAlAsentarse(el), { passive: true });
      if (window.ResizeObserver) new ResizeObserver(() => marcarDesbordeAlAsentarse(el)).observe(el);
    }

    // **Lo que hay que hacer, en grande, y los pasos con los símbolos de la
    // cinta** (2026-11-25): crear, operar, reproducir y guardar, para que la
    // pantalla se explique sola. Antes era una frase y una flecha hacia el
    // panel de la derecha. `mensaje` es `{ titulo }`.
    const LIENZO_VACIO = { titulo: 'Cree una estructura para empezar' };
    const PASOS_DE_LA_GUIA = [
      ...(config.sinConfiguracion ? [] : [{
        icono: 'crear', nombre: 'Crear',
        texto: estado.escribiendo ? 'Escriba los datos y pulse Crear' : 'Dé los datos y pulse Crear'
      }]),
      ...(config.sinOperaciones ? [] : [config.sinConfiguracion
        ? { icono: 'insertar', nombre: 'Insertar', texto: config.soloPalabra ? 'Escriba una palabra' : 'Escriba una letra o una palabra' }
        : { icono: 'operar', nombre: 'Operar', texto: 'Inserte, busque o elimine claves' }]),
      { icono: 'reproducir', nombre: 'Reproducir', texto: 'Vea cada paso del algoritmo' },
      { icono: 'guardar', nombre: 'Guardar', texto: 'Conserve su trabajo en un archivo' }
    ];
    function renderizarLienzoVacio(mensaje) {
      const { titulo } = mensaje || config.mensajeLienzoVacio || LIENZO_VACIO;
      dom.estructuraEl.className = 'estructura-vacia';
      dom.estructuraEl.removeAttribute('style');
      dom.estructuraEl.innerHTML = '';
      const tituloEl = document.createElement('p');
      tituloEl.className = 'estructura-vacia__titulo';
      tituloEl.textContent = titulo;
      const pasos = document.createElement('ol');
      pasos.className = 'guia';
      for (const { icono, nombre, texto } of PASOS_DE_LA_GUIA) {
        const paso = document.createElement('li');
        paso.className = 'guia__paso';
        const simbolo = document.createElement('span');
        simbolo.className = 'guia__simbolo';
        simbolo.appendChild(crearIcono(icono));
        const nombreEl = document.createElement('b');
        nombreEl.textContent = nombre;
        const textoEl = document.createElement('span');
        textoEl.className = 'guia__texto';
        textoEl.textContent = texto;
        paso.append(simbolo, nombreEl, textoEl);
        pasos.appendChild(paso);
      }
      dom.estructuraEl.append(tituloEl, pasos);
      habilitarControlElision(false);
    }

    // Los efectos de un paso, abriendo los lotes del llenado automático.
    function efectosDe(efecto) {
      return efecto.tipo === 'lote' ? efecto.efectos.flatMap(efectosDe) : [efecto];
    }

    function dibujar(paso, indicePaso, opciones) {
      if (esArbol()) {
        renderizarArbol(paso, opciones);
        return;
      }
      if (esBloques()) {
        renderizarBloques(paso, opciones);
        return;
      }
      if (esBosque()) {
        renderizarBosque(paso, opciones);
        return;
      }
      if (esIndices()) {
        renderizarIndices(paso, opciones);
        return;
      }
      if (esGrafo()) {
        renderizarGrafo(paso);
        return;
      }
      // El paso final no apila (`aplicaA`): el apilado se va y queda la
      // estructura como queda, con la clave hallada en verde, como si todo se
      // hubiera reiniciado (pedido del usuario, 2026-09-27). Lo apagado fila
      // por fila se ve un paso antes, en el último del algoritmo.
      const aplicaApilado = !config.apilada || !config.apilada.aplicaA || !paso
        || config.apilada.aplicaA(paso);
      if (config.apilada && estado.pasos && indicePaso >= 0 && aplicaApilado) {
        renderizarApilado(indicePaso);
        return;
      }
      // **Al salir del apilado, la fila aparece en su sitio y no viaja**
      // (revisión de animaciones, 2026-10-16). El FLIP buscaba cada casilla
      // por su número entre las del apilado, donde cada número está una vez
      // por fila, y la hacía subir desde la última fila —fuera de la vista—
      // mientras la escala y los tramos, que no viajan, aparecían de golpe en
      // el centro: la estructura parecía salir de abajo de un cuadro. Ahora
      // el apilado se va y la fila entra entera con el desvanecido de cada
      // fila nueva del apilado.
      //
      // **Lo mismo cuando cubetas cambia de tamaño** (2026-10-16): la tabla
      // nueva es otra, vacía y con otro `n`, y las casillas vacías de la vieja
      // se deslizaban hacia las de la nueva, encimando renglones, mientras las
      // claves desaparecían de golpe. Ahora la tabla nueva entra entera en su
      // sitio, y cada clave vuelve después con su paso.
      const saleDelApilado = dom.estructuraEl.classList.contains('estructura-apilada');
      const cambiaDeTamano = Boolean(paso && paso.efecto && efectosDe(paso.efecto).some((efecto) => efecto.tipo === 'redimensionar'));
      const entraEntera = saleDelApilado || cambiaDeTamano;
      if (entraEntera) dom.estructuraEl.innerHTML = '';
      renderizarFilaUnica(paso, opciones);
      if (entraEntera && !vista.animacion.prefiereMovimientoReducido()) {
        vista.animacion.reemplazarAnimacion(dom.estructuraEl, [
          { opacity: 0, transform: 'translateY(-6px)' },
          { opacity: 1, transform: 'translateY(0)' }
        ], { duration: 180, easing: 'ease-out' });
      }
    }

    // Las columnas del apilado se fijan una vez por búsqueda, con las casillas
    // relevantes de la traza entera: si se recalcularan paso a paso, las
    // columnas se moverían bajo las filas ya dibujadas.
    function calcularSegmentosApilado() {
      if (!config.apilada || !estado.pasos) return;
      const relevantes = [];
      for (const paso of estado.pasos) {
        relevantes.push(...config.casillasRelevantes(paso));
      }
      // Sobre lo que el apilado dibuja —de la 1 a la última clave, el rango
      // del primer paso—, no sobre la n (ver `segmentosDe`).
      const extension = config.apilada.rangoDePaso(estado.pasos[0]);
      estado.segmentosApilado = segmentosDe(relevantes, extension ? { hasta: extension.hasta } : {});
    }

    function actualizarMetricas(paso) {
      const contexto = { estructura: estado.estructura, paso, operacion: estado.operacion };
      for (const metrica of config.metricas) {
        dom.metricas[metrica.id].textContent = metrica.valor(contexto);
        if (metrica.etiquetaSegun) dom.etiquetasMetricas[metrica.id].textContent = metrica.etiquetaSegun(contexto);
      }
    }

    // Lo que el deslizador pide, ya en tiempo entre pasos.
    function msPorPaso() {
      return espejarVelocidad(dom.controlVelocidad.value);
    }

    // El paso que cierra toda operación (pedido del usuario, 2026-09-24): la
    // estructura como queda para la siguiente, sin casilla marcada, sin
    // sondeo ni rango, y con el panel del cálculo vacío. Hereda del último
    // paso solo lo que no resalta nada: los contadores, que son el resultado
    // de la operación, y lo que el tema declare en `conservarAlFinal` porque
    // su dibujo sale del paso y no de la estructura —el bosque de Huffman, la
    // derivación de índices—.
    //
    // Guarda además qué casillas dibujaba el último paso (`vistas`), para que
    // la elisión deje a la vista las mismas: la estructura no salta, solo se
    // apagan los resaltados. Sin eso, una ordenada volvía a sus extremos
    // —«10 ⋯ 22 ⋯ 24»— y la clave recién hallada desaparecía en un tramo.
    //
    // **Una búsqueda que halló la clave la deja marcada** (pedido del usuario,
    // 2026-09-24): ahí lo que se buscaba es dónde está, y apagarla era hacerla
    // desaparecer justo al terminar. El paso final se vuelve entonces un
    // `encontrada` que solo sabe dónde está la clave —`casilla`, `posicion` en
    // anidados y cubetas, `medio` en binaria—, sin rango, descartes ni
    // recorrido; `final: true` lo distingue del paso del algoritmo.
    const CONSERVAR_SIEMPRE = ['comparaciones', 'accesos'];
    const UBICACION_DE_LA_CLAVE = ['casilla', 'posicion', 'medio'];
    // **La inserción de una vez también termina en el paso final** (pedido del
    // usuario, 2026-10-09). En secuencial y binaria insertar no tiene pasos:
    // la clave entra y ya. Pero sin pasar por el reproductor no había paso
    // final, y la casilla se quedaba en verde con su ◂ hasta la siguiente
    // operación, cuando en todo otro tema insertar termina sin resaltados.
    // Ahora es una operación de un paso —la casilla insertada, marcada— que
    // `reproducirOperacion` cierra como cualquiera: con la misma elisión y
    // sin el verde. La clave ya está en la estructura; el paso no la coloca.
    function pasoDeInsercion(indice, mensaje) {
      return { tipo: TIPOS_PASO.INSERCION, casilla: indice, comparaciones: 0, accesos: 0, mensaje };
    }

    function pasoFinal(ultimo) {
      const hallada = ultimo.tipo === TIPOS_PASO.ENCONTRADA;
      const final = {
        tipo: hallada ? TIPOS_PASO.ENCONTRADA : TIPOS_PASO.FINAL,
        final: true,
        vistas: config.casillasRelevantes ? config.casillasRelevantes(ultimo) : []
      };
      const campos = CONSERVAR_SIEMPRE.concat(config.conservarAlFinal || [], hallada ? UBICACION_DE_LA_CLAVE : []);
      for (const campo of campos) {
        if (ultimo[campo] !== undefined) final[campo] = ultimo[campo];
      }
      return final;
    }

    // Reproduce cualquier operación con traza —buscar o insertar—, que es lo
    // único que las diferencia desde aquí: el reproductor solo recorre pasos.
    function reproducirOperacion(pasosDelAlgoritmo, mensajeInicial) {
      // La que se ve, para los datos de entrada del PDF: «Búsqueda: clave
      // objetivo 3020».
      estado.ultimaOperacion = mensajeInicial;
      const ultimo = pasosDelAlgoritmo[pasosDelAlgoritmo.length - 1];
      const pasos = ultimo ? pasosDelAlgoritmo.concat(pasoFinal(ultimo)) : pasosDelAlgoritmo;
      estado.pasos = pasos;
      estado.clavesBase = instantaneaDeLaEstructura();
      anotarReciente();
      calcularSegmentosApilado();
      habilitarReproduccion(true);
      // Sin mensaje inicial cuando la operación es un solo paso que ya dice
      // lo que pasó (ver `pasoDeInsercion`).
      horaPendiente = true;
      if (mensajeInicial) registrarBitacora(mensajeInicial);
      // **Cada paso se apunta una sola vez, la primera que se llega a él**
      // (2026-09-30). La bitácora es lo que pasó, no por dónde anda la
      // reproducción: al retroceder repetía el mensaje del paso al que se
      // volvía, y al avanzar otra vez lo repetía de nuevo.
      let ultimoApuntado = -1;

      estado.reproductor = vista.reproductor.crearReproductor({
        pasos,
        velocidadMs: msPorPaso(),
        alCambiarReproduccion: (reproduciendo) => {
          cinta.escribir(dom.alternarReproduccion, reproduciendo ? 'Pausar' : 'Reproducir');
          cinta.cambiarIcono(dom.alternarReproduccion, reproduciendo ? 'pausar' : 'reproducir');
        },
        alCambiarPaso: (paso, indice) => {
          estado.pasoActual = paso;
          estado.indicePaso = indice;
          sincronizarEfectos(indice);
          // Antes de dibujar: la estructura alinea el cálculo al terminar, y
          // tiene que encontrar ya la línea que este paso revela.
          sincronizarCalculo(paso);
          aplicarVisibilidadCalculo();
          // El aviso antes que el dibujo: si ocupa otro renglón, el dibujo se
          // ajusta ya al sitio que le deja.
          sincronizarAviso(indice);
          renderizarEstructura(paso, indice);
          actualizarMetricas(paso);
          // El paso final no dice nada: el aviso sigue con la noticia de la
          // operación, y repetirla en la bitácora solo sería ruido.
          if (paso && paso.mensaje && !paso.final && indice > ultimoApuntado) registrarBitacora(paso.mensaje, { dePaso: true });
          ultimoApuntado = Math.max(ultimoApuntado, indice);
        }
      });
      // Toda operación arranca reproduciéndose sola (pedido del usuario,
      // 2026-08-30): tener que pedir cada paso a mano estorba en el salón,
      // donde lo normal es querer ver la operación entera. Los controles
      // siguen ahí y cualquiera de ellos —avanzar, retroceder, detener—
      // corta la reproducción, porque todos pasan por `irAPaso`.
      estado.reproductor.reproducirContinuo();
    }

    // La clave que se digita no siempre es un número: los temas de búsqueda
    // por bits trabajan con letras (CLAUDE.md 5.5). Una sola puerta de entrada
    // para las tres operaciones, que validan igual. Abrir un archivo pasa por
    // la misma puerta, con la `l` de la estructura que se va a crear: una clave
    // guardada no vale más que una digitada (CLAUDE.md 3.2).
    function validarClaveDigitada(texto, l = estado.estructura && estado.estructura.l) {
      if (config.claveEsLetra) return dominio.clave.validarLetra(texto);
      // Otras búsquedas dinámicas (CLAUDE.md 5.7) no pide l: sus claves no
      // tienen una longitud fija que exigir.
      return config.sinLongitud
        ? dominio.clave.validarClaveNumericaLibre(texto)
        : dominio.clave.validarClaveNumerica(texto, l);
    }

    function insertarClave(texto) {
      const validacion = validarClaveDigitada(texto);
      if (!validacion.valido) {
        mostrarAlerta('error', validacion.mensaje);
        return;
      }

      // La unicidad y la saturación se comprueban antes de trazar: son estados
      // de la estructura, no pasos del algoritmo, y merecen alerta inmediata
      // en vez de una reproducción que no lleva a ninguna parte (CLAUDE.md 3.2).
      if (dominio.estructura.estaLlena(estado.estructura)) {
        mostrarAlerta('error', `Estructura saturada: capacidad máxima de ${estado.estructura.n} casillas alcanzada.`);
        return;
      }
      const casillaExistente = dominio.estructura.casillaDe(estado.estructura, validacion.valor);
      if (casillaExistente !== 0) {
        mostrarAlerta('error', `Clave duplicada: la clave ya reside en la posición ${casillaExistente}.`);
        return;
      }

      limpiarAlerta();
      invalidarReproduccion();

      // Temas sin inserción trazada: la clave entra de una vez, como siempre.
      if (!config.insertar) {
        const resultado = dominio.estructura.insertar(estado.estructura, validacion.valor);
        if (!resultado.exito) {
          mostrarAlerta('error', resultado.mensaje);
          return;
        }
        reproducirOperacion(
          [pasoDeInsercion(resultado.indice, `Clave insertada: ${validacion.valor} en ${nombrarSitio(resultado.indice)}.`)],
          null
        );
        return;
      }

      reproducirOperacion(
        config.insertar({ estructura: estado.estructura, clave: validacion.valor }),
        `Inserción iniciada: clave ${validacion.valor}.`
      );
    }

    // Insertar una palabra es insertar sus letras en orden (CLAUDE.md 5.5), y
    // llega como **una sola traza**: avanzar y retroceder van letra por letra,
    // igual que en cualquier otra operación. No es un llenado —que prepara el
    // escenario sin reproducir nada—: aquí el recorrido de cada letra por el
    // árbol es justamente la lección.
    //
    // Una letra repetida no se comprueba antes: la traza la descubre y levanta
    // su aviso, como la inserción de un duplicado en los demás temas.
    function insertarPalabra(texto) {
      // Un tema puede pedirle más a la palabra que ser letras: Huffman exige
      // al menos dos distintas, porque con una sola no hay reducción posible.
      const validacion = (config.validarPalabra || dominio.clave.validarPalabra)(texto);
      if (!validacion.valido) {
        mostrarAlerta('error', validacion.mensaje);
        return;
      }
      limpiarAlerta();
      invalidarReproduccion();
      if (config.soloPalabra) estado.palabra = validacion.letras.slice();
      reproducirOperacion(
        config.insertarPalabra({ estructura: estado.estructura, letras: validacion.letras }),
        `Inserción iniciada: palabra ${validacion.valor}.`
      );
    }

    // Llenado numérico (CLAUDE.md 12: el alfabético queda diferido).
    //
    // **Es una operación del reproductor, una clave por paso** (pedido del
    // usuario, 2026-10-09). Iba con su propio ritmo —medio segundo de
    // animación y 700 ms entre claves—, no respetaba el control de velocidad,
    // no se podía pausar ni retroceder, y nada decía qué clave entraba ni
    // dónde: el estudiante se perdía. Ahora cada clave es un paso de inserción
    // con su casilla marcada y su mensaje —«Paso 7 de 24 · Clave insertada:
    // 58 en la casilla 9»—, y la operación cierra con el paso final de
    // siempre. No reproduce la traza de cada clave: llenar es preparar el
    // escenario, no la lección.
    //
    // La traza se arma de una vez, simulando cada clave sobre la estructura y
    // guardando su efecto; luego la estructura vuelve a como estaba y el
    // reproductor la rehace paso a paso, como en cualquier operación.
    function llenarAutomaticamente() {
      // Sin l no hay un rango que derivar (CLAUDE.md 5.7): se llena con un
      // rango fijo, generoso frente a lo que suele caber en el salón.
      const { min, max } = config.sinLongitud
        ? { min: 1, max: 9999 }
        : dominio.limites.rangoValido(estado.estructura.l);
      // Cuántas claves pide llenar: `n`, salvo que el tema diga otra cosa
      // (cubetas, `n × r`).
      const total = config.clavesParaLlenar ? config.clavesParaLlenar(estado.estructura) : estado.estructura.n;
      const objetivo = total - dominio.estructura.cantidadClaves(estado.estructura);
      if (objetivo <= 0) {
        mostrarAlerta('error', `Estructura saturada: capacidad máxima de ${total} casillas alcanzada.`);
        return;
      }
      limpiarAlerta();
      invalidarReproduccion();

      const base = instantaneaDeLaEstructura();
      const pasos = [];
      let colocadas = 0;
      let intentos = 0;
      while (colocadas < objetivo && intentos < objetivo * 50) {
        intentos++;
        const pasosDeLaClave = pasosDeLlenado(Math.floor(Math.random() * (max - min + 1)) + min);
        if (!pasosDeLaClave) continue;
        colocadas++;
        pasos.push(...pasosDeLaClave);
      }
      restaurarEstructura(base);
      reproducirOperacion(pasos, `Llenado automático: ${colocadas} claves.`);
    }

    // Cómo se nombra el sitio donde quedó una clave insertada sin traza. Las
    // externas lo dicen en bloques y renglones, como se dibuja el archivo y
    // como se compara (revisión de diseño, 2026-10-14): «la casilla 8» no
    // existía en su pantalla.
    function nombrarSitio(indice) {
      return config.nombrarSitio ? config.nombrarSitio(indice, estado.estructura) : `la casilla ${indice}`;
    }

    // Coloca una clave del llenado y devuelve sus pasos, o `null` si no entró
    // —repetida, o sin sitio—. Sin contadores: no es una búsqueda.
    //
    // **Un paso por clave, y uno más si la clave cambia el tamaño** (2026-10-15).
    // Antes la clave que disparaba una expansión dejaba un solo paso con los dos
    // mensajes pegados —«La clave 529 se recoloca… Densidad de ocupación del
    // 83,3 %: la estructura se expande…»—, y el primero ni siquiera era el de
    // su inserción sino el de su reubicación posterior. Ahora el primero dice
    // dónde entró la clave (o que quedó en Col) y el segundo anuncia el cambio
    // y hace la reubicación, como dos renglones de la bitácora.
    function pasosDeLlenado(clave) {
      if (dominio.estructura.casillaDe(estado.estructura, clave) !== 0) return null;
      if (!config.insertar) {
        const resultado = dominio.estructura.insertar(estado.estructura, clave);
        if (!resultado.exito) return null;
        return [Object.assign(
          pasoDeInsercion(resultado.indice, `Clave insertada: ${clave} en ${nombrarSitio(resultado.indice)}.`),
          { efecto: { tipo: 'insertar', clave } }
        )];
      }
      const pasosDeLaClave = config.insertar({ estructura: estado.estructura, clave });
      if (!pasosDeLaClave.some((paso) => paso.efecto)) return null;
      const indiceDelCambio = pasosDeLaClave.findIndex(
        (paso) => paso.tipo === TIPOS_PASO.EXPANSION || paso.tipo === TIPOS_PASO.REDUCCION
      );
      const antes = indiceDelCambio === -1 ? pasosDeLaClave : pasosDeLaClave.slice(0, indiceDelCambio);
      const despues = indiceDelCambio === -1 ? [] : pasosDeLaClave.slice(indiceDelCambio);
      const efectosDe = (lista) => lista.filter((paso) => paso.efecto).map((paso) => paso.efecto);

      // El paso que la colocó: en un renglón de su cubeta, o en Col si chocó.
      const colocacion = antes.filter((paso) => (paso.tipo === TIPOS_PASO.INSERCION || paso.tipo === TIPOS_PASO.COLISION)
        && paso.efecto && paso.efecto.clave === clave).pop();
      const entrada = {
        tipo: colocacion ? colocacion.tipo : TIPOS_PASO.INSERCION,
        comparaciones: 0,
        accesos: 0,
        mensaje: colocacion ? colocacion.mensaje : `Clave insertada: ${clave}.`,
        efecto: { tipo: 'lote', efectos: efectosDe(antes) }
      };
      for (const campo of ['casilla', 'posicion', 'direccion', 'col', 'colision']) {
        if (colocacion && colocacion[campo] !== undefined) entrada[campo] = colocacion[campo];
      }
      efectosDe(antes).forEach((efecto) => APLICADORES[efecto.tipo](efecto));
      if (despues.length === 0) return [entrada];

      const cambio = despues[0];
      efectosDe(despues).forEach((efecto) => APLICADORES[efecto.tipo](efecto));
      return [entrada, {
        tipo: cambio.tipo,
        comparaciones: 0,
        accesos: 0,
        mensaje: cambio.mensaje,
        efecto: { tipo: 'lote', efectos: efectosDe(despues) }
      }];
    }

    function iniciarBusqueda(texto) {
      const validacion = validarClaveDigitada(texto);
      if (!validacion.valido) {
        mostrarAlerta('error', validacion.mensaje);
        return;
      }
      if (dominio.estructura.estaVacia(estado.estructura)) {
        mostrarAlerta('error', 'Estructura no inicializada: no existen claves para procesar.');
        return;
      }
      limpiarAlerta();
      invalidarReproduccion();
      reproducirOperacion(
        config.buscar({ estructura: estado.estructura, objetivo: validacion.valor }),
        `Búsqueda iniciada: clave objetivo ${validacion.valor}.`
      );
    }

    // Eliminar es buscar y además sacar (CLAUDE.md 5.6): la clave se localiza
    // con el algoritmo del tema, así que la traza empieza siendo la de una
    // búsqueda. Que la clave no esté **no** se comprueba antes: descubrirlo es
    // justamente el trabajo de la búsqueda, y el estudiante tiene que verla
    // recorrer hasta concluirlo. Es la diferencia con la inserción, donde el
    // duplicado sí es un estado de la estructura y se avisa de una vez.
    function eliminarClave(texto) {
      const validacion = validarClaveDigitada(texto);
      if (!validacion.valido) {
        mostrarAlerta('error', validacion.mensaje);
        return;
      }
      if (dominio.estructura.estaVacia(estado.estructura)) {
        mostrarAlerta('error', 'Estructura no inicializada: no existen claves para procesar.');
        return;
      }
      limpiarAlerta();
      invalidarReproduccion();
      estado.operacion = 'eliminar';
      reproducirOperacion(
        config.eliminar({ estructura: estado.estructura, clave: validacion.valor }),
        `Eliminación iniciada: clave ${validacion.valor}.`
      );
    }

    // La hoja «Crear» de la cinta: un formulario con sus campos repartidos en
    // grupos. Los nombres van cortos —el completo y su explicación salen al
    // pasar el mouse—, y lo que se elige entre pocas opciones va en botones.
    function crearFormularioConfiguracion() {
      const contenedor = document.createElement('form');
      contenedor.className = 'panel';
      contenedor.id = 'configuracion';
      const grupos = [];
      // Los campos seguidos de un mismo grupo van juntos, apilados de a dos.
      const agregar = (rotulo, el, { campo = false } = {}) => {
        const ultimo = grupos[grupos.length - 1];
        if (campo && ultimo && ultimo.campos && ultimo.rotulo === rotulo) {
          ultimo.campos.appendChild(el);
          return;
        }
        if (!campo) {
          grupos.push({ rotulo, el: cinta.crearGrupo(rotulo, el) });
          return;
        }
        const campos = document.createElement('div');
        campos.className = 'cinta-campos';
        campos.appendChild(el);
        grupos.push({ rotulo, campos, el: cinta.crearGrupo(rotulo, campos) });
      };
      const crearEntrada = (atributos) => Object.assign(document.createElement('input'), atributos);
      const crearLista = (nombre, opciones) => {
        const select = document.createElement('select');
        select.name = nombre;
        for (const opcion of opciones) select.add(new Option(opcion.etiqueta, opcion.valor));
        return select;
      };

      // Un parámetro puede ser del tratamiento y no del tema —el tamaño del
      // arreglo anidado lo es—, o de un valor de otro parámetro (`soloCon`):
      // las posiciones solo existen con la función truncamiento. Entonces solo
      // se muestra cuando ese valor está elegido. Sigue existiendo en el
      // formulario aunque esté oculto, y su validación resuelve el vacío como
      // el valor por defecto, así que no hace falta un camino aparte.
      const acotar = (el, parametro) => {
        el.dataset.campo = parametro.nombre;
        if (parametro.soloConTratamiento) el.dataset.soloConTratamiento = parametro.soloConTratamiento;
        else if (parametro.soloCon) {
          el.dataset.soloConParametro = parametro.soloCon.parametro;
          el.dataset.soloConValor = [].concat(parametro.soloCon.valor).join(' ');
          // `salvo`: y no cuando otro parámetro tiene ese valor (el inicio y
          // el final de Dijkstra, que con los conceptos no se usan).
          if (parametro.soloCon.salvo) {
            el.dataset.salvoParametro = parametro.soloCon.salvo.parametro;
            el.dataset.salvoValor = [].concat(parametro.soloCon.salvo.valor).join(' ');
          }
        }
        return el;
      };

      let escritura = null;
      const agregarParametro = (parametro) => {
        const corta = parametro.corta || parametro.etiqueta;
        if (parametro.opciones) {
          const select = crearLista(parametro.nombre, parametro.opciones);
          // Con cuál entra, si no es la primera (2026-11-29: el tipo de grafo
          // va siempre «No dirigido» arriba, y algunos temas entran en dirigido).
          if (parametro.porDefecto) select.value = parametro.porDefecto;
          if (parametro.botones) {
            const galeria = cinta.crearGaleria({ select, opciones: parametro.opciones, chicos: parametro.botones === 'chicos' });
            galeria.setAttribute('role', 'group');
            galeria.setAttribute('aria-label', parametro.etiqueta);
            agregar(corta, acotar(galeria, parametro));
            return;
          }
          // Una lista suelta, como un campo más.
          agregar(parametro.grupo || corta, acotar(cinta.crearCampo({
            etiqueta: corta, control: select, titulo: parametro.etiqueta, ayuda: parametro.ayuda
          }), parametro), { campo: true });
          return;
        }
        // Lo que se escribe en varios renglones —las aristas, los puntos— no
        // cabe en la cinta: va en un panel que se abre a la izquierda del
        // lienzo, y en la cinta queda el botón que lo abre.
        if (parametro.tipo === 'texto-largo') {
          if (!escritura) {
            escritura = crearEscritura(contenedor);
            agregar(config.nombreEstructura === 'grafo' ? 'Grafo' : 'Datos', dom.botonEscritura);
          }
          escritura.agregar(parametro, acotar);
          return;
        }
        // Un parámetro corto se digita en la cinta misma.
        const control = crearEntrada({
          type: parametro.tipo === 'numero' ? 'number' : 'text', name: parametro.nombre,
          // «ej. 3» y no «3»: junto al nombre del campo, el ejemplo se leía
          // como un valor ya puesto (2026-11-25).
          placeholder: parametro.marcador ? `ej. ${parametro.marcador}` : ''
        });
        // El campo, a la medida de su ejemplo: «ej. 500000» no cabía.
        if (control.placeholder) control.style.width = `max(66px, calc(${control.placeholder.length}ch + 22px))`;
        agregar(parametro.grupo || corta, acotar(cinta.crearCampo({
          etiqueta: corta, titulo: parametro.etiqueta, ayuda: parametro.ayuda, control
        }), parametro), { campo: true });
      };

      // Un parámetro `primero` va antes del tamaño: la función hash decide qué
      // más pide el formulario, así que se elige antes que todo lo demás.
      (config.parametros || []).filter((parametro) => parametro.primero).forEach(agregarParametro);
      // Un árbol de bits no tiene tamaño que elegir: cuántas posiciones caben
      // sale de la profundidad que dan los bits del código, y la clave es
      // siempre una letra. Pedir n y l ahí sería pedir un dato que el tema no
      // usa (CLAUDE.md 5.5). Otras búsquedas dinámicas (5.7) sí pide n, pero
      // no l: sus claves no tienen una longitud fija. Las búsquedas externas
      // llaman `N` al tamaño: no es un sinónimo cosmético, es como el docente
      // plantea el ejercicio. El campo es el mismo `n` de siempre por dentro.
      if (!config.sinTamano) {
        agregar('Tamaño', cinta.crearCampo({
          etiqueta: config.tamanoCorto || 'Casillas (n)',
          titulo: config.etiquetaTamano || 'Tamaño de la estructura (n)',
          ayuda: 'Cuántas posiciones tiene.',
          control: crearEntrada({ type: 'number', name: 'n', min: '1', required: true })
        }), { campo: true });
        if (!config.sinLongitud) {
          agregar('Tamaño', cinta.crearCampo({
            etiqueta: 'Cifras (l)', titulo: 'Longitud de clave (l)', ayuda: 'Cuántas cifras tiene cada clave.',
            control: crearEntrada({ type: 'number', name: 'l', min: '1', max: String(dominio.limites.L_MAXIMA), required: true })
          }), { campo: true });
        }
      }
      (config.parametros || []).filter((parametro) => !parametro.primero).forEach(agregarParametro);
      // El tratamiento de colisiones se elige al crear y no después: no cambia
      // solo el comportamiento sino la forma de la estructura, así que
      // cambiarlo con claves ya colocadas obligaría a redispersarla entera.
      if (config.tratamientos) {
        // Va con lo propio de la función elegida —las posiciones, la base—,
        // apilado: aparte no cabía en un portátil.
        agregar('Dirección y colisiones', cinta.crearCampo({
          etiqueta: 'Colisiones', titulo: 'Tratamiento de colisiones',
          ayuda: 'Qué se hace si dos claves caen en la misma casilla. Vale para toda la estructura.',
          control: crearLista('tratamiento', config.tratamientos)
        }), { campo: true });
      }
      dom.botonCrear = cinta.crearBoton({
        texto: `Crear ${nombreEstructura()}`, icono: 'crear', tipo: 'submit', principal: true, accion: 'crear',
        ayuda: config.alCrear ? 'Con estos datos, y arranca el algoritmo.' : 'Con estos datos, vacía.'
      });
      grupos.push({ rotulo: 'Crear', el: cinta.crearGrupo('Crear', dom.botonCrear) });
      contenedor.append(...grupos.map((grupo) => grupo.el));
      if (escritura) contenedor.appendChild(escritura.el);

      // Un grupo con todos sus campos ocultos no deja su nombre suelto. Se
      // cuentan todos sus campos y no solo los que dependen de otro: en la
      // tabla hash, «Colisiones» comparte grupo con las posiciones y la base,
      // y con módulo o cuadrado se escondía junto con ellas (2026-11-25).
      const ocultarGruposVacios = () => {
        for (const grupo of contenedor.querySelectorAll('.cinta__grupo')) {
          const campos = [...grupo.querySelectorAll('.cinta-campo, .cinta-galeria')];
          grupo.hidden = campos.length > 0 && campos.every((campo) => campo.hidden);
        }
      };
      // Los campos que pertenecen a un tratamiento aparecen y desaparecen con
      // él, para que el formulario no pida un dato que no se va a usar.
      const camposDelTratamiento = [...contenedor.querySelectorAll('[data-solo-con-tratamiento]')];
      const selector = contenedor.querySelector('[name="tratamiento"]');
      function sincronizarCamposDelTratamiento() {
        const elegido = selector ? selector.value : null;
        for (const campo of camposDelTratamiento) {
          campo.hidden = campo.dataset.soloConTratamiento !== elegido;
        }
        ocultarGruposVacios();
      }
      if (selector) selector.addEventListener('change', sincronizarCamposDelTratamiento);
      sincronizarCamposDelTratamiento();
      // Y los que pertenecen a un valor de otro parámetro, con él.
      const camposDeOtroParametro = [...contenedor.querySelectorAll('[data-solo-con-parametro]')];
      function sincronizarCamposDeParametros() {
        for (const campo of camposDeOtroParametro) {
          const control = contenedor.querySelector(`[name="${campo.dataset.soloConParametro}"]`);
          // `salvo` cuenta solo si su parámetro está a la vista: con Bellman,
          // el «conceptos» que quedó elegido para Dijkstra no oculta nada.
          const campoSalvo = campo.dataset.salvoParametro && contenedor.querySelector(`[data-campo="${campo.dataset.salvoParametro}"]`);
          const salvo = campoSalvo && !campoSalvo.hidden && contenedor.querySelector(`[name="${campo.dataset.salvoParametro}"]`);
          campo.hidden = !control || !campo.dataset.soloConValor.split(' ').includes(control.value)
            || Boolean(salvo && campo.dataset.salvoValor.split(' ').includes(salvo.value));
        }
        ocultarGruposVacios();
      }
      if (camposDeOtroParametro.length) {
        contenedor.addEventListener('change', sincronizarCamposDeParametros);
        sincronizarCamposDeParametros();
      }

      // La vista previa sigue lo que se escribe, mientras no haya estructura.
      if (config.vistaPrevia) {
        const alEscribir = () => {
          if (!estado.estructura) renderizarEstructura(null);
        };
        contenedor.addEventListener('input', alEscribir);
        contenedor.addEventListener('change', alEscribir);
      }

      contenedor.addEventListener('submit', (evento) => {
        evento.preventDefault();
        const datos = new FormData(contenedor);
        const tamano = config.sinTamano
          ? config.tamano()
          : { n: Number(datos.get('n')), l: config.sinLongitud ? undefined : Number(datos.get('l')) };
        const tratamiento = config.tratamientos ? String(datos.get('tratamiento')) : null;

        // Los parámetros se validan contra n y l, así que no pueden validarse
        // antes de tenerlos: por eso ocurre aquí y no en el campo.
        const lectura = leerParametros(datos, tamano);
        if (!lectura.valido) {
          mostrarAlerta('error', lectura.mensaje);
          return;
        }
        const parametros = lectura.parametros;
        const advertenciasParametros = lectura.advertencias;

        crearYRegistrar({
          n: tamano.n,
          l: tamano.l,
          tratamiento,
          parametros,
          advertencia: advertenciasParametros[0]
        });
      });
      return contenedor;
    }

    // **El panel donde se escribe lo largo** —las aristas, los puntos—, a la
    // izquierda del lienzo: mientras se escribe, el grafo se dibuja al lado
    // (`vistaPrevia`). Es parte del formulario de la hoja «Crear», aunque se
    // dibuje fuera de la cinta.
    function crearEscritura(formulario) {
      const el = document.createElement('section');
      el.className = 'escritura';
      el.hidden = true;
      const cabecera = document.createElement('div');
      cabecera.className = 'escritura__cabecera';
      const titulo = document.createElement('h2');
      const cerrar = document.createElement('button');
      cerrar.type = 'button';
      cerrar.className = 'boton-icono';
      cerrar.setAttribute('aria-label', 'Cerrar');
      cerrar.appendChild(crearIcono('cerrar'));
      cerrar.addEventListener('click', () => ponerEscritura(false));
      cabecera.append(titulo, cerrar);
      const campos = document.createElement('div');
      campos.className = 'escritura__campos';
      // **Sin botón de crear propio** (pedido del usuario, 2026-11-29): se
      // crea con el de la cinta, el único, en todos los temas. Enter en un
      // campo sigue enviando el formulario.
      el.append(cabecera, campos);

      titulo.textContent = 'Escribir datos';
      dom.escritura = el;
      dom.botonEscritura = cinta.crearBoton({
        texto: 'Escribir datos', icono: 'escribir', accion: 'escribir',
        ayuda: 'Abre el panel donde se escriben, uno por renglón.'
      });
      dom.botonEscritura.addEventListener('click', () => ponerEscritura(!estado.escribiendo));

      function agregar(parametro, acotar) {
        const area = document.createElement('textarea');
        area.name = parametro.nombre;
        area.rows = parametro.renglones || 6;
        area.spellcheck = false;
        area.placeholder = parametro.marcador || '';
        // **Un grafo se arma en su editor** (2026-11-26, CLAUDE.md 6.13): el
        // número de vértices y cada arista de cuál a cuál; el texto queda
        // como otra forma de escribirlo, y sigue siendo el campo.
        if (parametro.arbolSobre) {
          campos.appendChild(acotar(crearSelectorDeArbol(parametro, area, formulario), parametro));
        } else if (parametro.grafo) {
          const campo = document.createElement('div');
          campo.className = 'escritura__campo escritura__campo--grafo';
          const editor = crearEditorGrafo({
            area,
            formulario,
            etiqueta: parametro.etiqueta,
            ayudaDeTexto: parametro.ayuda,
            // Con un solo grafo, el panel ya dice qué es.
            conTitulo: (config.parametros || []).filter((otro) => otro.grafo).length > 1,
            config: { ...parametro.grafo, alDibujo: () => editoresVisibles().length === 1 }
          });
          campo.appendChild(editor.el);
          campos.appendChild(acotar(campo, parametro));
          editores.push(editor);
        } else {
          const campo = document.createElement('label');
          campo.className = 'escritura__campo';
          const nombre = document.createElement('span');
          nombre.textContent = parametro.etiqueta;
          const ayuda = document.createElement('span');
          ayuda.className = 'campo__ayuda';
          ayuda.textContent = parametro.ayuda || '';
          campo.append(nombre, area, ayuda);
          campos.appendChild(acotar(campo, parametro));
        }
        // Con una sola cosa que escribir, el botón la nombra.
        // El árbol que se marca sobre el grafo no cuenta: es parte de definirlo.
        const largos = (config.parametros || []).filter((otro) => otro.tipo === 'texto-largo' && !otro.arbolSobre);
        const deGrafo = largos.filter((otro) => otro.grafo);
        const texto = deGrafo.length === largos.length ? (deGrafo.length > 1 ? 'Definir los grafos' : 'Definir el grafo')
          : deGrafo.length ? 'Definir los datos' : 'Escribir datos';
        titulo.textContent = texto;
        cinta.escribir(dom.botonEscritura, texto);
        if (deGrafo.length) {
          dom.botonEscritura.dataset.pista = 'Abre el panel donde se dan sus vértices y sus aristas: de cuál a cuál van y, si es ponderado, su peso.';
        }
      }
      return { el, agregar };
    }

    // **Un árbol sobre el grafo que se está definiendo** (2026-11-29, el
    // segundo árbol de la distancia): un botón por arista, que la pone o la
    // quita, y debajo si ya es un árbol o qué le falta. El campo sigue siendo
    // el área de texto, oculta, con los nombres separados por espacios.
    function crearSelectorDeArbol(parametro, area, formulario) {
      const { leer, revisar } = parametro.arbolSobre;
      const campo = document.createElement('div');
      campo.className = 'escritura__campo arbol-elegido';
      const nombre = document.createElement('span');
      nombre.textContent = parametro.etiqueta;
      const botones = document.createElement('div');
      botones.className = 'arbol-elegido__aristas';
      botones.setAttribute('role', 'group');
      botones.setAttribute('aria-label', parametro.etiqueta);
      const estadoEl = document.createElement('span');
      estadoEl.className = 'campo__ayuda arbol-elegido__estado';
      area.hidden = true;
      campo.append(nombre, botones, estadoEl, area);
      let grafo = null;
      const elegidas = () => area.value.split(/\s+/).filter(Boolean);
      const escribir = (lista) => {
        area.value = lista.join(' ');
        area.dispatchEvent(new Event('input', { bubbles: true }));
      };
      const refrescar = () => {
        const texto = formulario.elements[parametro.arbolSobre.parametro];
        const lectura = texto ? leer(texto.value) : { valido: false };
        grafo = lectura.valido ? lectura.grafo : null;
        botones.innerHTML = '';
        if (!grafo) {
          estadoEl.textContent = 'Primero defina el grafo: sus aristas aparecen aquí para marcar las de T₂.';
          return;
        }
        // Lo que ya no está en el grafo se olvida.
        const vigentes = elegidas().filter((n) => grafo.aristas.some((a) => a.nombre === n));
        if (vigentes.length !== elegidas().length) area.value = vigentes.join(' ');
        for (const arista of grafo.aristas) {
          const boton = document.createElement('button');
          boton.type = 'button';
          boton.className = 'arbol-elegido__arista';
          // Con vértices numerados, el nombre y sus extremos: «a · 1–2».
          const extremos = `${arista.origen}–${arista.destino}`;
          boton.textContent = arista.nombre === `${arista.origen}${arista.destino}` ? arista.nombre : `${arista.nombre} · ${extremos}`;
          boton.setAttribute('aria-pressed', String(vigentes.includes(arista.nombre)));
          boton.addEventListener('click', () => {
            const ahora = elegidas();
            escribir(ahora.includes(arista.nombre) ? ahora.filter((n) => n !== arista.nombre)
              : grafo.aristas.map((a) => a.nombre).filter((n) => n === arista.nombre || ahora.includes(n)));
            refrescar();
          });
          botones.appendChild(boton);
        }
        const n = grafo.vertices.length;
        if (!vigentes.length) {
          estadoEl.textContent = `Marque sus n − 1 = ${n - 1} aristas.`;
          return;
        }
        // El ciclo se dice apenas se cierra, sin esperar a tener n − 1.
        const grupo = new Map(grafo.vertices.map((v) => [v, v]));
        const raiz = (v) => (grupo.get(v) === v ? v : raiz(grupo.get(v)));
        const cierra = grafo.aristas.filter((a) => vigentes.includes(a.nombre)).find((a) => {
          const [x, y] = [raiz(a.origen), raiz(a.destino)];
          if (x === y) return true;
          grupo.set(x, y);
          return false;
        });
        const revision = revisar(vigentes.join(' '), grafo);
        estadoEl.classList.toggle('arbol-elegido__estado--listo', revision.valido);
        estadoEl.textContent = revision.valido
          ? `T₂ = {${vigentes.join(', ')}}: es un árbol de expansión.`
          : cierra ? `${cierra.nombre} cierra un ciclo con las que ya están: quite una.`
            : vigentes.length < n - 1 ? `Van ${vigentes.length} de ${n - 1}.`
              : `T₂: ${revision.mensaje}`;
      };
      formulario.addEventListener('input', (evento) => { if (evento.target !== area) refrescar(); });
      formulario.addEventListener('change', (evento) => { if (evento.target !== area) refrescar(); });
      // Al abrir el panel o volver a un archivo, se lee lo que haya.
      queueMicrotask(refrescar);
      campo.refrescar = refrescar;
      return campo;
    }

    // Los editores de grafo a la vista, en su tabla. El clic en el dibujo solo
    // vale con uno: con los dos operandos no se sabría de cuál es el vértice.
    const editores = [];
    function editoresVisibles() {
      if (!dom.escritura || dom.escritura.hidden) return [];
      return editores.filter((editor) => editor.enTabla() && !editor.el.closest('[hidden]'));
    }
    function editorDelDibujo() {
      const visibles = editoresVisibles();
      return visibles.length === 1 ? visibles[0] : null;
    }

    // El vértice elegido con el primer clic, marcado en la vista previa.
    function marcarVerticeElegido() {
      const editor = editorDelDibujo();
      pantalla.classList.toggle('pantalla-tema--uniendo', Boolean(editor) && !estado.estructura);
      if (!editor || estado.estructura || !dom.estructuraEl) return;
      const elegido = editor.elegido();
      for (const vertice of dom.estructuraEl.querySelectorAll('[data-vertice]')) {
        vertice.classList.toggle('grafo__vertice--elegido', elegido !== null && vertice.dataset.vertice === elegido);
      }
    }

    function ponerEscritura(abierta) {
      estado.escribiendo = abierta;
      sincronizarEscritura();
      if (abierta) {
        // Lo primero que se escribe: el número de vértices, o el texto.
        const area = [...dom.escritura.querySelectorAll('textarea, [data-editor="vertices"]')].find((campo) => campo.getClientRects().length > 0);
        if (area) area.focus({ preventScroll: true });
      }
    }

    // Se ve con su hoja: en otra pestaña, o con la cinta oculta, no está.
    function sincronizarEscritura() {
      if (!dom.escritura || !dom.cinta) return;
      const abierta = estado.escribiendo && dom.cinta.actual() === 'crear' && !dom.cinta.plegada();
      const cambia = dom.escritura.hidden === abierta;
      dom.escritura.hidden = !abierta;
      dom.botonEscritura.setAttribute('aria-pressed', String(abierta));
      pantalla.classList.toggle('pantalla-tema--escribiendo', abierta);
      editores.forEach((editor) => editor.repintar());
      // Cerrado el panel, el dibujo no se puede unir: la vista previa lo dice.
      if (cambia && editores.length && !estado.estructura && dom.estructuraEl && dom.estructuraEl.isConnected) renderizarEstructura(null);
    }


    // Crear una estructura y reiniciarla son lo mismo: la nueva nace vacía y
    // la pantalla vuelve a su estado inicial. Por eso hay una sola función,
    // que el formulario llama con lo que el estudiante digitó y el botón de
    // reiniciar con lo que la estructura ya tenía.
    function establecerEstructura({ n, n0 = n, l, tratamiento, parametros, advertencia }) {
      estado.ultimaOperacion = null;
      const resultado = dominio.estructura.crearEstructura({
        n,
        l,
        tipoClave: config.claveEsLetra ? 'alfabetica' : 'numerica',
        modo: config.modo || dominio.estructura.MODOS.ORDENADA,
        tratamiento
      });
      if (!resultado.exito) {
        mostrarAlerta('error', resultado.mensaje);
        return null;
      }
      // Invalidar antes de cambiar la estructura, no después: si quedaba una
      // inserción a medio reproducir, consumarla sobre la estructura nueva
      // colocaría en ella una clave que nunca se le insertó.
      invalidarReproduccion();
      estado.palabra = null;
      resultado.estructura.parametros = parametros;
      // El `n` con que se creó, aparte del `n` con que quede la estructura:
      // en casi todos los temas son siempre el mismo valor, pero en otras
      // búsquedas dinámicas (CLAUDE.md 5.x) `n` cambia con las expansiones y
      // reducciones, y reiniciar tiene que volver a este, no al que alcanzó.
      // Al abrir un archivo de cubetas los dos difieren: la tabla se rehace
      // con el `n` que alcanzó, pero el de partida sigue siendo el guardado.
      resultado.estructura.parametros.n0 = n0;
      // El tamaño de la estructura secundaria no se pide: es forma de la
      // estructura y sale de `n` —o no tiene tope, con encadenamiento—. El
      // dominio lo necesita para saber cuánto cabe, y la vista para saber
      // cuántas columnas tiene la matriz.
      resultado.estructura.tamanoAnidado = config.anidados
        ? config.anidados.tamano(resultado.estructura)
        : 0;
      estado.estructura = resultado.estructura;
      // Sin `l` no hay cifras que medir (CLAUDE.md 5.7): se reserva un ancho
      // generoso y fijo, en vez del de una sola cifra que daría por defecto.
      ajustarAnchoDeCasilla(config.sinLongitud ? ANCHO_CIFRAS_SIN_LONGITUD : l);
      limpiarAlerta();
      // Las advertencias del tema pesan más que la del tamaño: hablan de una
      // decisión que el estudiante acaba de tomar y puede rehacer.
      const aviso = advertencia || resultado.advertencia;
      if (aviso) mostrarAlerta('advertencia', aviso);
      renderizarEstructura(null);
      actualizarMetricas(null);
      // Con estructura, lo que sigue es operar con ella —o verla, si el tema no
      // opera—: la cinta pasa a esa hoja y el panel de escribir se cierra.
      estado.escribiendo = false;
      sincronizarConfiguracion();
      if (dom.cinta && !config.sinOperaciones) dom.cinta.elegir('operaciones');
      return resultado.estructura;
    }

    // Con qué se creó, en la cabecera: «Módulo · n = 12 · l = 4». La hoja
    // «Crear» sigue con sus valores, para crear otra.
    function resumenDeEstructura(estructura) {
      if (config.detalleReciente) return config.detalleReciente(estructura);
      return config.sinLongitud ? `n = ${estructura.n}` : `n = ${estructura.n} · l = ${estructura.l}`;
    }

    // **Sin estructura, las operaciones se ven apagadas** (revisión de
    // diseño, 2026-10-14), como ya se veía la reproducción. Recién entrado,
    // «Insertar» estaba en negro y «Buscar», «Eliminar» y el llenado parecían
    // disponibles, y lo único que hacían era avisar que no había estructura.
    // Solo en los temas con configuración: los demás entran con la suya.
    const CONTROLES_DE_OPERACION = [
      'input[name="clave"]', 'input[name="palabra"]', '[data-accion="insertar"]', '[data-accion="buscar"]',
      '[data-accion="eliminar"]', '[data-accion="llenado-automatico"]', '[data-accion="insertar-palabra"]'
    ].join(', ');
    function sincronizarOperaciones() {
      if (!dom.operaciones || config.sinConfiguracion) return;
      const hay = Boolean(estado.estructura);
      for (const control of dom.operaciones.querySelectorAll(CONTROLES_DE_OPERACION)) control.disabled = !hay;
      if (dom.cinta) dom.cinta.habilitar('operaciones', hay);
    }

    function sincronizarConfiguracion() {
      sincronizarOperaciones();
      sincronizarEscritura();
      if (!dom.resumenEstructura) return;
      dom.resumenEstructura.hidden = !estado.estructura || Boolean(config.sinConfiguracion);
      if (estado.estructura) dom.resumenTexto.textContent = resumenDeEstructura(estado.estructura);
      if (dom.botonCrear && estado.estructura) cinta.escribir(dom.botonCrear, `Crear ${otro()}`);
    }

    // «Crear otra» estructura, «otro» grafo.
    function otro() {
      return /(a|ción)$/.test(nombreEstructura()) ? 'otra' : 'otro';
    }

    // Los parámetros propios del tema, leídos de un `FormData` y validados
    // contra `n` y `l`. Vive aparte porque lo necesitan dos caminos: crear la
    // estructura desde el formulario, y abrir un archivo **de otro tema**, que
    // no trae estos datos y tiene que tomarlos de lo que haya en pantalla.
    // Si un parámetro va con esta estructura: los de `soloCon`, solo cuando
    // el otro parámetro —leído antes— tiene ese valor.
    function aplica(parametro, parametros) {
      if (!parametro.soloCon) return true;
      const { salvo } = parametro.soloCon;
      return [].concat(parametro.soloCon.valor).includes(parametros[parametro.soloCon.parametro])
        && !(salvo && [].concat(salvo.valor).includes(parametros[salvo.parametro]));
    }

    function leerParametros(datos, tamano) {
      const parametros = {};
      const advertencias = [];
      for (const parametro of config.parametros || []) {
        // Uno que pertenece a otro valor de otro parámetro no se lee: la
        // estructura no lo usa, y su campo está oculto.
        if (!aplica(parametro, parametros)) continue;
        // `parametros` lleva los ya leídos, en el orden en que el tema los
        // declara: es lo que permite validar un campo contra otro —en índices,
        // que el registro quepa en el bloque— sin sacar la comprobación del
        // formulario. Los temas que no lo necesitan ignoran el tercer dato.
        const validacion = parametro.validar(
          String(datos.get(parametro.nombre) || ''), { n: tamano.n, l: tamano.l, parametros }
        );
        if (!validacion.valido) return { valido: false, mensaje: validacion.mensaje };
        parametros[parametro.nombre] = validacion.valor;
        if (validacion.advertencia) advertencias.push(validacion.advertencia);
      }
      return { valido: true, parametros, advertencias };
    }

    // Coloca una clave **sin reproducir su traza**. La usan las dos operaciones
    // que preparan el escenario en vez de enseñarlo: el llenado automático y
    // abrir un archivo (CLAUDE.md 6.5).
    //
    // No basta con aplicar el paso de `insercion` de la clave: en otras
    // búsquedas dinámicas (CLAUDE.md 5.7) una sola inserción puede traer
    // además una expansión entera, con su `redimensionar` y una reubicación
    // por cada clave viva — perderse esos pasos dejaría la tabla a medio
    // crecer. Por eso se aplican todos los efectos de la traza.
    function colocarSinTraza(candidato) {
      if (!config.insertar) return dominio.estructura.insertar(estado.estructura, candidato);
      if (dominio.estructura.casillaDe(estado.estructura, candidato) !== 0) {
        return { exito: false };
      }
      // Sin cambiar de tamaño: el `n` del archivo es el que la tabla alcanzó
      // (ver `insertar` en algoritmos/cubetas.js); los demás temas lo ignoran.
      const pasos = config.insertar({ estructura: estado.estructura, clave: candidato, conservarTamano: true });
      const huboColocacion = pasos.some((paso) => paso.efecto);
      if (!huboColocacion) return { exito: false };
      for (const paso of pasos) {
        if (paso.efecto) APLICADORES[paso.efecto.tipo](paso.efecto);
      }
      return { exito: true };
    }

    // Guardar y abrir archivos `.cc2` (CLAUDE.md 10). Lo que viaja son las
    // claves en su orden de llegada; la tabla se rehace al abrir reinsertando
    // en ese orden, que es lo único que reproduce las colisiones tal como
    // quedaron.
    // **Huffman guarda su palabra** (2026-10-01): su bosque viaja en los
    // pasos y no toca `estructura.claves`, así que el archivo salía con
    // `"claves": []` y al abrirlo no había nada que reconstruir. Se guarda la
    // palabra entera, con sus letras repetidas —las frecuencias son el dato—,
    // como el orden de llegada de cualquier otro tema (CLAUDE.md 10.3), y con
    // su largo como `n`, que es lo que el archivo valida contra las claves.
    function estructuraAGuardar() {
      if (!config.soloPalabra || !estado.palabra) return estado.estructura;
      return Object.assign({}, estado.estructura, {
        n: estado.palabra.length,
        ordenLlegada: estado.palabra.slice()
      });
    }

    // **La reciente se guarda como queda la estructura al terminar la
    // operación**, desde que la operación empieza (2026-10-21): si el
    // estudiante sale al menú a mitad de una expansión, la reciente no puede
    // quedarse con la tabla a medio recolocar. Se aplican todos los efectos de
    // la traza —lo mismo que hace `invalidarReproduccion` al abandonarla—, se
    // copia, y se devuelve la estructura a como estaba en pantalla.
    function datosDeLaReciente() {
      const enCurso = estado.pasos && estado.clavesBase;
      const enPantalla = enCurso ? instantaneaDeLaEstructura() : null;
      if (enCurso) sincronizarEfectos(Infinity);
      const estructura = estructuraAGuardar();
      const entrada = {
        tema: config.id,
        temaTitulo: config.titulo,
        detalle: resumenDeEstructura(estado.estructura),
        datos: persistencia.archivo.serializar({
          tema: config.id,
          estructura,
          titulo: config.titulo,
          sinClaves: !!config.sinClaves
        })
      };
      // Copiado ya: lo que sigue devuelve la estructura a como estaba.
      entrada.datos = JSON.parse(JSON.stringify(entrada.datos));
      if (enCurso) restaurarEstructura(enPantalla);
      return entrada;
    }

    function anotarReciente() {
      if (!estado.recienteId || !estado.estructura) return;
      persistencia.recientes.actualizar(estado.recienteId, datosDeLaReciente());
    }

    // Una estructura nueva —creada o abierta de un archivo— entra a la lista.
    function registrarReciente() {
      estado.recienteId = persistencia.recientes.registrar(datosDeLaReciente());
    }

    // **Exportar a PDF** (CLAUDE.md 11; 2026-11-30, el usuario eligió «el
    // estado actual»): la impresión del navegador con `css/impresion.css`, sin
    // librerías; en el diálogo se elige «Guardar como PDF». Va lo que se ve
    // —el paso actual, con su mensaje—, con la estructura completa, sin tramos
    // resumidos, y debajo las métricas y la bitácora entera; arriba, la
    // asignatura, el tema, la configuración y la fecha. Al cerrar el diálogo
    // la pantalla vuelve a como estaba.
    // **Los datos de entrada, todos** (2026-11-30, visto por el usuario: en
    // Huffman faltaba la palabra y en índices salía solo r). Salen de lo que
    // la estructura guarda al crearse —lo mismo que va al archivo .cc2—, así
    // que ningún tema los escribe a mano: el tamaño, el tratamiento, cada
    // parámetro que aplica con su nombre completo y la opción elegida, los
    // textos escritos —aristas, puntos, S′— como se escribieron, y las claves
    // o la palabra.
    function datosDeEntrada() {
      const estructura = estructuraAGuardar();
      const parametros = estructura.parametros || {};
      const filas = [];
      const poner = (etiqueta, valor, largo = false) => {
        if (valor === undefined || valor === null || String(valor).trim() === '') return;
        filas.push({ etiqueta, valor: String(valor), largo });
      };
      if (!config.sinTamano && !config.sinConfiguracion) {
        // El n con que se creó: en cubetas cambia al expandir y reducir, y
        // entonces se dice también el de ahora.
        const n0 = parametros.n0 !== undefined ? parametros.n0 : estructura.n;
        poner(config.etiquetaTamano || 'Tamaño de la estructura (n)', n0 === estructura.n ? n0 : `${n0} (ahora ${estructura.n})`);
        if (!config.sinLongitud) poner('Longitud de clave (l)', estructura.l);
      }
      if (estructura.tratamiento) poner('Tratamiento de colisiones', etiquetaTratamiento(estructura.tratamiento));
      for (const parametro of config.parametros || []) {
        if (parametro.soloConTratamiento && parametro.soloConTratamiento !== estructura.tratamiento) continue;
        if (!aplica(parametro, parametros)) continue;
        const valor = parametros[parametro.nombre];
        // Como se digita y no como se guarda: la densidad, «82» y no 0.82.
        if (parametro.comoTexto && valor !== undefined) {
          poner(parametro.etiqueta, parametro.comoTexto(valor));
        } else if (parametro.opciones) {
          const opcion = parametro.opciones.find((o) => String(o.valor) === String(valor));
          poner(parametro.etiqueta, opcion ? opcion.etiqueta : valor);
        } else if (typeof valor === 'boolean') {
          poner(parametro.etiqueta, valor ? 'sí' : 'no');
        } else if (typeof valor === 'string' || typeof valor === 'number') {
          poner(parametro.etiqueta, valor, parametro.tipo === 'texto-largo' || /\n/.test(String(valor)));
        }
      }
      const claves = (estructura.ordenLlegada || []).filter((clave) => clave !== undefined && clave !== null);
      if (!config.sinClaves && claves.length) {
        if (config.soloPalabra) poner('Palabra', claves.join(''));
        else poner(config.claveEsLetra ? 'Letras, en orden de llegada' : 'Claves, en orden de llegada', claves.join(', '));
      }
      // Y la operación que se ve, si es sobre una clave.
      if (!config.sinClaves && !config.soloPalabra && estado.pasos && estado.ultimaOperacion) {
        poner('Operación', estado.ultimaOperacion.replace(/ iniciad[ao]:/, ':').replace(/\.$/, ''));
      }
      return filas;
    }

    function exportarPdf() {
      if (!estado.estructura) return;
      const ahora = new Date();
      const renglon = (clase, texto, etiqueta = 'p') => {
        const el = document.createElement(etiqueta);
        el.className = clase;
        el.textContent = texto;
        return el;
      };
      const encabezado = document.createElement('header');
      encabezado.className = 'impresion-encabezado';
      encabezado.append(
        renglon('impresion-encabezado__asignatura', 'Ciencias de la Computación II · Simulador de búsquedas y grafos'),
        renglon('impresion-encabezado__titulo', config.titulo, 'h1'),
        renglon('impresion-encabezado__fecha', ahora.toLocaleString('es', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' }))
      );
      const filas = datosDeEntrada();
      if (filas.length) {
        const datos = document.createElement('section');
        datos.className = 'impresion-datos';
        datos.appendChild(renglon('impresion-datos__titulo', 'Datos de entrada', 'h2'));
        const lista = document.createElement('dl');
        for (const { etiqueta, valor, largo } of filas) {
          const fila = document.createElement('div');
          fila.className = 'impresion-datos__fila' + (largo ? ' impresion-datos__fila--larga' : '');
          fila.append(renglon('', etiqueta, 'dt'), renglon('', valor, 'dd'));
          lista.appendChild(fila);
        }
        datos.appendChild(lista);
        encabezado.appendChild(datos);
      }
      pantalla.prepend(encabezado);

      // Sin tramos resumidos: la elisión es de la pantalla, no del documento.
      // Salvo en índices, donde el archivo tiene cientos de miles de registros
      // y los tramos son justo lo que se enseña: completa no cabría en papel.
      const resumida = !esIndices() && dom.controlElision && !dom.controlElision.disabled && !dom.controlElision.checked;
      const ponerCompleta = (si) => {
        dom.controlElision.checked = si;
        dom.controlElision.dispatchEvent(new Event('change'));
      };
      if (resumida) ponerCompleta(true);

      // **El dibujo va en la primera hoja, con los datos**: si los dos juntos no
      // caben, el dibujo se achica lo justo (`--zoom-impresion`). Sin esto, en
      // índices la primera hoja salía solo con el encabezado. La hoja es A4
      // apaisada con 12 mm de margen: 1.040 × 700 px. El encabezado se mide
      // fuera de la vista, al ancho de la hoja; el dibujo, por lo que ocupa lo
      // de dentro del escenario. Una fila de casillas no se achica: en papel
      // sigue en el renglón de abajo.
      encabezado.classList.add('impresion-encabezado--medir');
      const altoEncabezado = encabezado.offsetHeight;
      encabezado.classList.remove('impresion-encabezado--medir');
      // Lo dibujado se mide por su contorno —lo que ocupan sus piezas—, no por
      // su caja, que en pantalla se estira hasta llenar el lienzo. Un dibujo
      // chico también crece, hasta una vez y media, si la hoja tiene sitio.
      if (!dom.estructuraEl.classList.contains('estructura-horizontal')) {
        const contorno = { arriba: Infinity, abajo: -Infinity, izquierda: Infinity, derecha: -Infinity };
        for (const pieza of dom.escenario.querySelectorAll('*')) {
          const caja = pieza.getBoundingClientRect();
          if (!caja.width || !caja.height) continue;
          contorno.arriba = Math.min(contorno.arriba, caja.top);
          contorno.abajo = Math.max(contorno.abajo, caja.bottom);
          contorno.izquierda = Math.min(contorno.izquierda, caja.left);
          contorno.derecha = Math.max(contorno.derecha, caja.right);
        }
        if (contorno.abajo > contorno.arriba) {
          const alto = contorno.abajo - contorno.arriba + (dom.alertas.offsetHeight || 0) + 60;
          const ancho = contorno.derecha - contorno.izquierda + 60;
          const zoom = Math.max(0.5, Math.min(1.5, (700 - altoEncabezado - 30) / alto, 1040 / ancho));
          pantalla.style.setProperty('--zoom-impresion', zoom.toFixed(3));
        }
      }

      // El nombre que propone el diálogo para el archivo.
      const tituloAntes = document.title;
      const dia = `${ahora.getFullYear()}-${String(ahora.getMonth() + 1).padStart(2, '0')}-${String(ahora.getDate()).padStart(2, '0')}`;
      document.title = `${config.titulo.replace(/[\\/:*?"<>|]/g, '')} — ${dia}`;
      pantalla.classList.add('pantalla-tema--imprimiendo');

      let restaurada = false;
      const restaurar = () => {
        if (restaurada) return;
        restaurada = true;
        pantalla.classList.remove('pantalla-tema--imprimiendo');
        pantalla.style.removeProperty('--zoom-impresion');
        encabezado.remove();
        document.title = tituloAntes;
        if (resumida) ponerCompleta(false);
      };
      window.addEventListener('afterprint', restaurar, { once: true });
      window.print();
    }

    function guardarArchivo() {
      if (!requiereEstructura()) return;
      const estructura = estructuraAGuardar();
      const datos = persistencia.archivo.serializar({
        tema: config.id,
        estructura,
        titulo: config.titulo,
        sinClaves: !!config.sinClaves
      });
      const nombre = persistencia.archivo.nombreSugerido({
        tema: config.id,
        estructura,
        detalle: config.nombreArchivo ? config.nombreArchivo(estructura) : null
      });
      persistencia.archivo.guardar({ datos, nombre }).then((resultado) => {
        if (!resultado.exito) return;
        const donde = resultado.via === 'dialogo'
          ? `Estructura guardada en ${resultado.nombre}.`
          : `Estructura descargada como ${resultado.nombre}. `
            + 'Para elegir carpeta y nombre, active «preguntar dónde guardar cada archivo» en el navegador.';
        mostrarAlerta('info', donde);
        // Decir "0 clave(s)" en un tema que no tiene claves sería contar lo que
        // no hay: ahí lo que se guardó son los parámetros.
        registrarBitacora(config.sinClaves
          ? `Estructura guardada: sus parámetros, en ${resultado.nombre}.`
          : config.soloPalabra
            ? `Árbol guardado: palabra ${datos.claves.join('')}, en ${resultado.nombre}.`
            : `Estructura guardada: ${datos.claves.length} clave(s) en ${resultado.nombre}.`);
      });
    }

    function compatibilidadCon(datos) {
      return persistencia.archivo.compatibilidad(datos, {
        tema: config.id,
        modo: config.modo || dominio.estructura.MODOS.ORDENADA,
        tipoClave: config.claveEsLetra ? 'alfabetica' : 'numerica',
        sinClaves: !!config.sinClaves,
        // Un tema que define su grafo en el editor recibe el de otro tema.
        recibeGrafo: (config.parametros || []).some((parametro) => parametro.grafo)
      });
    }

    // **El grafo de otro tema, en el editor de este** (pedido del usuario,
    // 2026-11-29). No se crea nada: cada tema pide sus propias opciones —qué
    // hallar, la operación, el conjunto—, así que el grafo queda en «Definir
    // el grafo», con su tipo, y el estudiante elige y crea. Lo que este tema
    // no usa —pesos, dirección— se deja, y se dice.
    function cargarGrafoDeOtroTema(datos) {
      const grafo = persistencia.archivo.grafoDeArchivo(datos);
      const campo = (config.parametros || []).find((parametro) => parametro.grafo);
      const formulario = dom.configuracion;
      if (!grafo || !campo || !formulario) return;
      const valorDe = (x) => (typeof x === 'function' ? x(new FormData(formulario)) : x);
      const tieneTipo = (config.parametros || []).some((parametro) => parametro.nombre === 'tipo');
      const avisos = [];
      if (grafo.tipo === 'dirigido' && !tieneTipo) avisos.push('aquí es no dirigido');
      const conPesos = grafo.conPesos && valorDe(campo.grafo.pesos);
      if (grafo.conPesos && !conPesos) avisos.push('los pesos se dejaron, este tema no los usa');
      const conArista = new Set(grafo.aristas.flatMap(([u, v]) => [u, v]));
      const escribir = (nombreDe) => grafo.aristas.map(([u, v, peso], i) => {
        const base = `${nombreDe(u)} ${nombreDe(v)}${conPesos && peso !== null ? ` ${peso}` : ''}`;
        const nombre = config.nombrarAristaImportada && config.nombrarAristaImportada(i, [nombreDe(u), nombreDe(v)]);
        return nombre ? `${nombre} ${base}` : base;
      }).concat(grafo.vertices.filter((v) => !conArista.has(v)).map(nombreDe)).join('\n');

      // Lo que hubiera en pantalla se va: el grafo nuevo se ve en la vista previa.
      dejarSinEstructura();
      const poner = (nombre, valor) => {
        const control = formulario.querySelector(`[name="${nombre}"]`);
        if (!control) return;
        control.value = valor;
        control.dispatchEvent(new Event('change', { bubbles: true }));
        control.dispatchEvent(new Event('input', { bubbles: true }));
      };
      if (tieneTipo) poner('tipo', grafo.tipo);
      poner(campo.nombre, escribir((v) => v));
      // Un tema que numera sus vértices —el coloreado, los conjuntos— no lee
      // las letras del árbol: se renumeran en su orden, y se dice.
      const seLeeAqui = () => !config.vistaPrevia || Boolean(config.vistaPrevia(new FormData(formulario)));
      if (!seLeeAqui() && grafo.vertices.some((v) => !/^[0-9]+$/.test(v))) {
        const enOrden = grafo.vertices.slice().sort((x, y) => x.localeCompare(y, 'es', { numeric: true }));
        const numero = new Map(enOrden.map((v, i) => [v, String(i + 1)]));
        poner(campo.nombre, escribir((v) => numero.get(v)));
        if (seLeeAqui()) avisos.push(`los vértices pasan a números: ${enOrden.map((v) => `${v} → ${numero.get(v)}`).join(', ')}`);
      }
      entrarSinEstructura();
      dom.cinta.elegir('crear');
      ponerEscritura(true);
      const de = datos.titulo || datos.tema;
      // La dirección cuenta solo si el selector de tipo se ve con lo que está
      // elegido —en el árbol de expansión, solo con circuitos y cortes—.
      const selectorDeTipo = formulario.querySelector('[data-campo="tipo"]');
      const tipoSeUsa = tieneTipo && selectorDeTipo && !selectorDeTipo.hidden;
      if (grafo.tipo === 'dirigido' && tieneTipo && !tipoSeUsa) avisos.push('la dirección no se usa con lo que está elegido');
      // En las operaciones entre grafos entra como G₁.
      if (campo.nombre === 'aristas1') avisos.push('entra como G₁; falta escribir G₂');
      const cuantas = `${grafo.vertices.length} vértices y ${grafo.aristas.length} ${grafo.aristas.length === 1 ? 'arista' : 'aristas'}`;
      // Si este tema no lo puede leer así —el coloreado numera sus vértices, y
      // el árbol los trae con letra—, se dice; el editor dice por qué.
      const seLee = seLeeAqui();
      mostrarAlerta(seLee ? 'info' : 'error', `Grafo de «${de}» en el editor: ${cuantas}${grafo.tipo === 'dirigido' && tipoSeUsa ? ', dirigido' : ''}`
        + `${avisos.length ? `; ${avisos.join(', y ')}` : ''}. `
        + (seLee ? 'Elija qué hacer y pulse Crear.' : 'Así no vale en este tema: corríjalo en el editor, que dice por qué.'));
      registrarBitacora(`Grafo abierto de «${de}»: ${cuantas}.`);
    }

    // Una reciente se abre por el mismo camino que un archivo de su tema, con
    // las mismas validaciones: lo que hay en el navegador pudo quedar de una
    // versión anterior de la aplicación. Si no vale, se entra al tema como
    // siempre y se dice por qué.
    function abrirReciente(entrada) {
      const validacion = persistencia.archivo.validar(entrada.datos);
      const cruce = validacion.valido ? compatibilidadCon(validacion.datos) : null;
      if (!cruce || !cruce.abre) {
        entrarSinEstructura();
        mostrarAlerta('error', `No se pudo abrir la estructura reciente: ${(cruce || validacion).mensaje}`);
        return;
      }
      cargarDatos(validacion.datos, cruce, { recienteId: entrada.id });
      // Si algo no valía y no se creó nada, el tema queda como al entrar.
      if (!estado.estructura) entrarSinEstructura();
    }

    function abrirArchivo(archivo) {
      persistencia.archivo.leer(archivo).then((lectura) => {
        if (!lectura.exito) {
          mostrarAlerta('error', lectura.mensaje);
          return;
        }
        const validacion = persistencia.archivo.validar(lectura.datos);
        if (!validacion.valido) {
          // Nada se toca si el archivo no cuadra: la estructura que está en
          // pantalla se queda como está (CLAUDE.md 10.5).
          mostrarAlerta('error', validacion.mensaje);
          return;
        }
        // Un archivo de otro tema sí se abre, si sus claves valen aquí: es lo
        // que permite ver las mismas claves en secuencial y en binaria.
        const cruce = compatibilidadCon(validacion.datos);
        if (!cruce.abre) {
          mostrarAlerta('error', cruce.mensaje);
          return;
        }
        cargarDatos(validacion.datos, cruce);
      });
    }

    function reflejarEnConfiguracion(datos) {
      if (!dom.configuracion) return;
      const poner = (nombre, valor) => {
        const campo = dom.configuracion.querySelector(`[name="${nombre}"]`);
        if (campo && valor !== undefined && valor !== null) {
          campo.value = valor;
          campo.dispatchEvent(new Event('change', { bubbles: true }));
        }
      };
      poner('n', datos.n);
      poner('l', datos.l);
      poner('tratamiento', datos.tratamiento);
      // Escritos como se digitan, no como se guardan: el umbral de cubetas es
      // 0.82 en la estructura y 82 en su campo. Y solo los que el tema
      // declara, que son los que tienen campo.
      const comoTexto = persistencia.archivo.parametrosComoTexto(datos.parametros, config.parametros);
      for (const [nombre, texto] of comoTexto) {
        if (texto !== '') poner(nombre, texto);
      }
    }

    // Rehace la estructura y vuelve a meter las claves **en el orden en que
    // llegaron**, sin traza: abrir un archivo es preparar el escenario, no la
    // lección — el mismo criterio que el llenado automático (CLAUDE.md 6.5).
    // `recienteId`, si lo que se abre es una reciente: sigue siendo esa, y no
    // una nueva. Un archivo abierto entra a la lista como una estructura más.
    function cargarDatos(datos, cruce, { recienteId = null } = {}) {
      if (cruce && cruce.grafo) {
        cargarGrafoDeOtroTema(datos);
        return;
      }
      invalidarReproduccion();

      // **Del archivo salen las claves; lo demás depende de quién lo abra.**
      // Si es su propio tema, el archivo trae sus parámetros y se respetan.
      // Si viene de otro, esos parámetros no significan nada aquí —un archivo
      // de secuencial no sabe de `r` ni de umbrales— y se toman de lo que haya
      // configurado en pantalla, validado igual que al crear.
      const propio = datos.tema === config.id;
      const tamano = config.sinTamano
        ? config.tamano()
        : { n: datos.n, l: config.sinLongitud ? undefined : datos.l };

      // Un archivo de un tema sin `l` —cubetas— no trae longitud, y aquí hace
      // falta una para saber qué claves valen. Se toma la de la pantalla, como
      // los parámetros de un archivo ajeno; sin ella no se abre, en vez de
      // crear una estructura que acepte claves de cualquier largo.
      if (!config.sinTamano && !config.sinLongitud && tamano.l == null) {
        const lPantalla = dom.configuracion ? Number(new FormData(dom.configuracion).get('l')) : NaN;
        if (!Number.isInteger(lPantalla) || lPantalla < 1) {
          mostrarAlerta('error',
            'El archivo no trae longitud de clave (l): indíquela en la configuración antes de abrirlo.');
          return;
        }
        tamano.l = lPantalla;
      }

      // **Cada clave del archivo pasa por la misma validación que una
      // digitada** (CLAUDE.md 3.2), antes de tocar la estructura: un archivo
      // editado a mano, o abierto en un tema con otra `l`, no puede colar una
      // clave de otra longitud —ni un texto— que después rompa el orden de la
      // binaria. Huffman valida su palabra aparte, y un tema sin claves no
      // tiene ninguna que validar.
      const validas = [];
      const invalidas = [];
      if (!config.sinClaves && !config.soloPalabra) {
        for (const clave of datos.claves) {
          const validacion = validarClaveDigitada(String(clave), tamano.l);
          if (validacion.valido) validas.push(validacion.valor);
          else invalidas.push({ clave, mensaje: validacion.mensaje });
        }
        if (invalidas.length > 0 && validas.length === 0) {
          mostrarAlerta('error',
            `Ninguna clave del archivo vale en este tema. La clave ${invalidas[0].clave}: ${invalidas[0].mensaje}`);
          return;
        }
      }

      let parametros;
      let tratamiento = datos.tratamiento || null;
      if (propio) {
        // **Los parámetros del propio tema se validan igual que al crear**: un
        // archivo editado a mano —`r: 0`, una base fuera de rango, un tipo de
        // índice que no existe— dejaría la estructura en un estado que el
        // formulario nunca permitiría. Se reescriben como se digitan y pasan
        // por los mismos validadores.
        const desdeArchivo = leerParametros(
          persistencia.archivo.parametrosComoTexto(datos.parametros, config.parametros), tamano
        );
        if (!desdeArchivo.valido) {
          mostrarAlerta('error', `El archivo trae parámetros que no valen: ${desdeArchivo.mensaje}`);
          return;
        }
        parametros = desdeArchivo.parametros;
        // El tratamiento, igual: uno de los que ofrece el tema, o ninguno si
        // el tema no los tiene.
        if (!config.tratamientos) {
          tratamiento = null;
        } else if (!config.tratamientos.some((opcion) => opcion.valor === tratamiento)) {
          mostrarAlerta('error',
            `El archivo trae un tratamiento de colisiones que no existe: ${datos.tratamiento}.`);
          return;
        }
      } else {
        const desdePantalla = dom.configuracion
          ? leerParametros(new FormData(dom.configuracion), tamano)
          : { valido: true, parametros: {} };
        if (!desdePantalla.valido) {
          mostrarAlerta('error',
            `Complete la configuración de este tema antes de abrir el archivo: ${desdePantalla.mensaje}`);
          return;
        }
        parametros = desdePantalla.parametros;
        tratamiento = config.tratamientos && dom.configuracion
          ? String(new FormData(dom.configuracion).get('tratamiento'))
          : null;
      }

      const estructura = establecerEstructura({
        n: tamano.n,
        // En su propio tema, el `n` de partida que se guardó (cubetas lo
        // distingue del que alcanzó); en otro, el archivo no sabe nada del
        // `n0` de aquí.
        n0: propio && !config.sinTamano ? persistencia.archivo.nInicial(datos) : tamano.n,
        l: tamano.l,
        tratamiento,
        parametros
      });
      if (!estructura) return;
      // Desde aquí la estructura es la nueva: lo que se anote —la derivación
      // de índices, la construcción de Huffman— es de su reciente, no de la
      // que había en pantalla.
      estado.recienteId = recienteId;
      const fijarReciente = () => (recienteId ? anotarReciente() : registrarReciente());
      // La bitácora dice de dónde salió: una reciente no es un archivo.
      const origen = recienteId ? 'Estructura reciente abierta' : 'Archivo abierto';

      // El panel de configuración refleja lo que se acaba de abrir: si siguiera
      // mostrando los valores anteriores, diría una cosa mientras el lienzo
      // dibuja otra, y bastaría pulsar "Crear estructura" para tirar sin querer
      // lo recién abierto.
      // El `n` que se refleja es el de partida: es el que el formulario crea, y
      // al que vuelve «Vaciar» (en cubetas no es el que alcanzó la tabla).
      reflejarEnConfiguracion({ n: estructura.parametros.n0, l: tamano.l, tratamiento, parametros });

      // En un tema sin claves no hay nada que reinsertar: la estructura ya
      // quedó definida al establecerla con sus parámetros. Lo que falta es
      // volver a contar de dónde sale, que es lo que el tema enseña — la misma
      // derivación que dispara crearla.
      if (config.sinClaves) {
        vista.componentes.bitacora.vaciar(dom.bitacora);
        registrarBitacora(`${origen}: ${config.detalleReciente
          ? config.detalleReciente(estructura)
          : `n = ${datos.n}`}.`);
        limpiarAlerta();
        mostrarAlerta('info', 'Estructura abierta: sus parámetros, listos para recorrer la derivación.');
        if (config.alCrear) {
          reproducirOperacion(config.alCrear({ estructura }), mensajeDerivacion(estructura));
        }
        fijarReciente();
        return;
      }

      // Huffman se reconstruye desde su palabra, y queda **ya construido**: abrir
      // un archivo es preparar el escenario (CLAUDE.md 6.5). La construcción
      // sigue ahí para recorrerla hacia atrás. Vale también para un archivo de
      // otro árbol de letras: sus claves se leen como la palabra.
      if (config.soloPalabra) {
        const validacion = config.validarPalabra(datos.claves.join(''));
        if (!validacion.valido) {
          mostrarAlerta('error', `El archivo no trae una palabra con la que construir el árbol: ${validacion.mensaje}`);
          return;
        }
        limpiarAlerta();
        estado.palabra = validacion.letras.slice();
        reproducirOperacion(
          config.insertarPalabra({ estructura: estado.estructura, letras: validacion.letras }),
          `${origen}: palabra ${validacion.valor}.`
        );
        estado.reproductor.irAPaso(estado.pasos.length - 1);
        // La bitácora dice lo que pasó: se abrió el archivo, no se recorrió la
        // construcción —el primer paso se había apuntado al arrancarla—.
        vista.componentes.bitacora.vaciar(dom.bitacora);
        registrarBitacora(`${origen}: palabra ${validacion.valor}.`);
        mostrarAlerta('info', `Árbol abierto: palabra ${validacion.valor}, ya construido. Retroceda para ver cómo se formó.`);
        fijarReciente();
        return;
      }

      let colocadas = 0;
      for (const clave of validas) {
        if (colocarSinTraza(clave).exito) colocadas++;
      }
      vista.componentes.bitacora.vaciar(dom.bitacora);
      registrarBitacora(`${origen}: n = ${datos.n}, ${colocadas} clave(s).`);
      fijarReciente();
      renderizarEstructura(null);
      actualizarMetricas(null);
      limpiarAlerta();
      if (colocadas < datos.claves.length) {
        // Dos razones distintas, y se dicen por separado: una clave inválida
        // es un problema del archivo; una que no cupo o estaba repetida, de
        // la estructura en que se abrió.
        const motivos = [];
        if (invalidas.length > 0) {
          motivos.push(`${invalidas.length} no valía(n) en este tema (la clave ${invalidas[0].clave}: ${invalidas[0].mensaje})`);
        }
        const sinSitio = validas.length - colocadas;
        if (sinSitio > 0) motivos.push(`${sinSitio} no cupo(ieron) o estaba(n) repetida(s)`);
        mostrarAlerta('advertencia',
          `Se colocaron ${colocadas} de ${datos.claves.length} claves: ${motivos.join('; ')}.`);
      } else if (cruce && cruce.recoloca) {
        // Las claves son las mismas; su sitio no. Decirlo, o parecerá que el
        // archivo se abrió mal.
        mostrarAlerta('advertencia',
          `Estructura abierta: ${colocadas} clave(s) del archivo, recolocadas con las reglas de este tema.`);
      } else {
        mostrarAlerta('info', `Estructura abierta: ${colocadas} clave(s) listas para operar.`);
      }
    }

    // Crear: además de establecerla, la registra en la bitácora y en las
    // recientes. **Salvo en la bitácora cuando la crea la pantalla al entrar**
    // (`alEntrar`, los temas sin configuración): la bitácora cuenta lo que el
    // estudiante le hizo a la estructura, y al entrar a un árbol de bits decía
    // «Árbol creado» sin que nadie hubiera creado nada (visto por el usuario,
    // 2026-09-30). Reiniciar no hace ni lo uno ni lo otro —la bitácora se vacía
    // y la reciente ya está anotada—, y por eso son dos entradas distintas a
    // la misma función.
    // **«Guardar» y «Vaciar» se encienden cuando hay algo que guardar o
    // vaciar.** Con configuración, eso es en cuanto la estructura existe: se
    // guardan sus parámetros aunque esté vacía. En los temas que la crean
    // solos al entrar (los árboles), no: la estructura existe desde el
    // principio, pero para el estudiante ahí todavía no hay árbol. Ahí se
    // encienden con la primera clave o la primera operación —en Huffman, la
    // palabra—, y se apagan al vaciar. Se llama desde `renderizarEstructura`.
    function sincronizarAccionesDeEstructura() {
      let hayAlgo = Boolean(estado.estructura);
      if (hayAlgo && config.sinConfiguracion) {
        hayAlgo = Boolean(estado.pasos) || estado.estructura.claves.some((clave) => clave !== undefined);
      }
      if (dom.reiniciar) dom.reiniciar.disabled = !hayAlgo;
      if (dom.guardar) dom.guardar.disabled = !hayAlgo;
      if (dom.exportar) dom.exportar.disabled = !hayAlgo;
    }

    function crearYRegistrar({ n, l, tratamiento, parametros, advertencia, alEntrar = false }) {
      const estructura = establecerEstructura({ n, l, tratamiento, parametros, advertencia });
      if (!estructura) return null;

      const detalleTratamiento = tratamiento
        ? `, tratamiento de colisiones por ${etiquetaTratamiento(tratamiento)}`
        : '';
      const detalleParametros = (config.parametros || [])
        // Un parámetro de otro tratamiento no se registra: la bitácora diría
        // que se creó con un dato que la estructura no usa.
        .filter((parametro) => !parametro.soloConTratamiento || parametro.soloConTratamiento === tratamiento)
        .filter((parametro) => aplica(parametro, parametros))
        .map((parametro) => `, ${parametro.enBitacora
          ? parametro.enBitacora(parametros[parametro.nombre])
          : `${parametro.etiqueta.toLowerCase()} ${parametros[parametro.nombre]}`}`)
        .join('');
      // Sin `l` no hay nada que anunciar ahí (CLAUDE.md 5.7): decir "l =
      // undefined" mentiría sobre un dato que la estructura no tiene.
      const detalleLongitud = config.sinLongitud ? '' : `, l = ${l}`;
      if (!alEntrar) {
        registrarBitacora(config.mensajeCreacion
          ? config.mensajeCreacion(estructura)
          : `Estructura creada: n = ${n}${detalleLongitud}${detalleParametros}${detalleTratamiento}.`);
      }
      // La estructura ya no lleva nombre propio: era el nombre por defecto del
      // archivo .cc2, y guardar quedó para el final del proyecto (CLAUDE.md
      // 10.3). La reciente se identifica por su tema y por los datos con que
      // se creó, que es lo que el estudiante reconoce.
      registrarReciente();
      // En índices no hay ninguna operación que pedir después: los parámetros
      // ya determinan la estructura entera, y lo que queda por enseñar es la
      // cuenta que lleva hasta ella. Crear la estructura arranca su traza.
      if (config.alCrear) {
        reproducirOperacion(config.alCrear({ estructura }), mensajeDerivacion(estructura));
      }
      return estructura;
    }

    // Con varios algoritmos en un tema, lo que se anuncia depende del elegido.
    function mensajeDerivacion(estructura) {
      return typeof config.mensajeDerivacion === 'function'
        ? config.mensajeDerivacion(estructura)
        : (config.mensajeDerivacion || 'Derivación iniciada.');
    }

    // Reiniciar deja la pantalla como recién entrada al tema: la estructura
    // vacía —con los mismos datos con que se creó— y la bitácora, el aviso y
    // la reproducción en blanco. Antes tocaba salir al menú y volver a entrar
    // (pedido del usuario, 2026-08-29).
    // Vaciar pide un segundo clic (pedido del usuario, 2026-09-11): con quince
    // claves puestas a mano, un clic por error duele. No hay diálogo —el
    // proyecto no usa ninguno— sino que el propio botón pregunta y espera unos
    // segundos; si no se confirma, vuelve solo a lo que decía.
    const MS_CONFIRMACION = 4000;

    function pedirVaciar() {
      if (!requiereEstructura()) return;
      if (estado.confirmandoVaciado) {
        cancelarConfirmacionDeVaciado();
        reiniciarEstructura();
        return;
      }
      estado.confirmandoVaciado = window.setTimeout(cancelarConfirmacionDeVaciado, MS_CONFIRMACION);
      cinta.escribir(dom.reiniciar, `¿Vaciar ${nombreEstructura()}?`);
      dom.reiniciar.classList.add('cinta-boton--confirmando');
    }

    function cancelarConfirmacionDeVaciado() {
      if (!estado.confirmandoVaciado) return;
      window.clearTimeout(estado.confirmandoVaciado);
      estado.confirmandoVaciado = null;
      cinta.escribir(dom.reiniciar, `Vaciar ${nombreEstructura()}`);
      dom.reiniciar.classList.remove('cinta-boton--confirmando');
    }

    // **En los temas de grafos, «Vaciar grafo» deja el tablero vacío**
    // (pedido del usuario, 2026-11-29): volver a crear el mismo grafo con la
    // operación al principio es lo que ya hace «Anterior», y para empezar otro
    // había que salir y volver a entrar. Se van el grafo y lo escrito en el
    // panel; lo elegido en la cinta —qué hallar, el método, el tipo— se queda.
    const esDeGrafo = () => (config.parametros || []).some((parametro) => parametro.grafo);
    // Sin estructura, como al entrar: el resumen del encabezado, el botón
    // «Crear» y las métricas no pueden seguir hablando del grafo de antes.
    function dejarSinEstructura() {
      invalidarReproduccion();
      estado.estructura = null;
      sincronizarConfiguracion();
      if (dom.botonCrear) cinta.escribir(dom.botonCrear, `Crear ${nombreEstructura()}`);
      actualizarMetricas(null);
    }
    function vaciarGrafo() {
      dejarSinEstructura();
      editores.forEach((editor) => editor.vaciar());
      // Lo demás que se escribe en el panel —T₂, M, los caminos, los puntos—.
      for (const parametro of config.parametros || []) {
        if (parametro.tipo !== 'texto-largo' || parametro.grafo) continue;
        const campo = dom.configuracion && dom.configuracion.querySelector(`[name="${parametro.nombre}"]`);
        if (campo) {
          campo.value = '';
          campo.dispatchEvent(new Event('input', { bubbles: true }));
        }
      }
      vista.componentes.bitacora.vaciar(dom.bitacora);
      limpiarAlerta();
      entrarSinEstructura();
      sincronizarAccionesDeEstructura();
      dom.cinta.elegir('crear');
      ponerEscritura(true);
      registrarBitacora('Tablero vacío: listo para definir otro grafo.');
    }

    function reiniciarEstructura() {
      if (!requiereEstructura()) return;
      if (esDeGrafo()) {
        vaciarGrafo();
        return;
      }
      const anterior = estado.estructura;
      const rehecha = establecerEstructura({
        n: anterior.parametros.n0,
        l: anterior.l,
        tratamiento: anterior.tratamiento,
        parametros: anterior.parametros
      });
      if (!rehecha) return;
      vista.componentes.bitacora.vaciar(dom.bitacora);
      // El mensaje puede depender de la estructura: en cubetas, vaciar además
      // devuelve `n` al valor con que se creó, y eso hay que decirlo.
      registrarBitacora(typeof config.mensajeReinicio === 'function'
        ? config.mensajeReinicio(rehecha)
        : (config.mensajeReinicio || 'Estructura vaciada: sin claves.'));
      anotarReciente();
    }

    // «estructura» en casi todos los temas y «árbol» en los de bits: el botón
    // suelto nombra el objeto completo (CLAUDE.md 9).
    function nombreEstructura(capitalizada = false) {
      const nombre = config.nombreEstructura || 'estructura';
      return capitalizada ? nombre[0].toUpperCase() + nombre.slice(1) : nombre;
    }

    function etiquetaTratamiento(valor) {
      const opcion = (config.tratamientos || []).find((t) => t.valor === valor);
      return opcion ? opcion.etiqueta.toLowerCase() : valor;
    }

    // La hoja «Operaciones»: insertar, buscar y eliminar comparten un solo
    // campo (pedido del docente, 2026-08-29), porque las tres operan sobre lo
    // mismo, una clave. Los botones nombran solo el verbo: el campo que tienen
    // al lado ya dice sobre qué operan (CLAUDE.md 9).
    function crearPanelOperaciones() {
      const contenedor = document.createElement('form');
      contenedor.className = 'panel';
      dom.operaciones = contenedor;
      // En los temas de bits la clave es una letra, y además se puede insertar
      // una palabra entera: es como se arma el ejercicio de clase —«prueba»
      // son p, r, u, e, b y a—. Las seis inserciones viajan en una sola traza,
      // así que se avanzan y se retroceden letra por letra como cualquier otra
      // operación. Ahí el llenado al azar no aporta nada y cede su sitio.
      if (!config.soloPalabra) {
        const clave = Object.assign(document.createElement('input'), { type: 'text', name: 'clave', id: 'campo-clave', required: true });
        if (config.claveEsLetra) Object.assign(clave, { maxLength: 1, size: 4, autocapitalize: 'off', spellcheck: false });
        else clave.inputMode = 'numeric';
        contenedor.append(cinta.crearGrupo(config.claveEsLetra ? 'Letra' : 'Claves',
          cinta.crearCampo({
            etiqueta: config.claveEsLetra ? 'Letra' : 'Clave', control: clave, encima: true,
            ayuda: 'Con la que se opera. Enter la inserta.'
          }),
          cinta.crearBoton({ texto: 'Insertar', icono: 'insertar', accion: 'insertar', tipo: 'submit', ayuda: 'La coloca donde le toca, paso a paso.' }),
          cinta.crearBoton({ texto: 'Buscar', icono: 'buscar', accion: 'buscar', ayuda: 'Hasta hallarla, o hasta saber que no está.' }),
          cinta.crearBoton({ texto: 'Eliminar', icono: 'eliminar', accion: 'eliminar', ayuda: 'La busca y la quita.' })));
      }
      if (config.palabra) {
        const palabra = Object.assign(document.createElement('input'), { type: 'text', name: 'palabra', id: 'campo-palabra', autocapitalize: 'off', spellcheck: false });
        contenedor.append(cinta.crearGrupo('Palabra',
          cinta.crearCampo({ etiqueta: 'Palabra', control: palabra, encima: true, ayuda: 'Sus letras, una por una.' }),
          cinta.crearBoton({
            texto: 'Insertar palabra', icono: 'palabra', accion: 'insertar-palabra', principal: Boolean(config.soloPalabra),
            ayuda: config.soloPalabra ? 'Construye el árbol con sus letras.' : 'Inserta sus letras una por una, en orden.'
          })));
      } else {
        contenedor.append(cinta.crearGrupo('Llenado',
          cinta.crearBoton({ texto: 'Llenar', titulo: 'Llenado automático', icono: 'llenar', accion: 'llenado-automatico', ayuda: 'Con claves al azar.' })));
      }

      // Solo la inserción limpia el campo: es la que se repite clave tras
      // clave al preparar el escenario. Buscar y eliminar dejan el valor, que
      // suele ser el mismo con el que se quiere seguir operando.
      const operar = (operacion, limpiar) => () => {
        if (!requiereEstructura()) return;
        operacion(String(new FormData(contenedor).get('clave')));
        if (limpiar) contenedor.reset();
      };

      // Enter inserta, que es la operación que se repite.
      contenedor.addEventListener('submit', (evento) => {
        evento.preventDefault();
        operar(insertarClave, true)();
      });
      // El árbol de Huffman no tiene operaciones de clave: no se busca ni se
      // elimina en él, se construye desde una palabra y se lee la tabla. Su
      // panel es el campo de palabra y nada más (CLAUDE.md 5.x).
      if (!config.soloPalabra) {
        contenedor.querySelector('[data-accion="buscar"]').addEventListener('click', operar(iniciarBusqueda, false));
        contenedor.querySelector('[data-accion="eliminar"]').addEventListener('click', operar(eliminarClave, false));
      }
      const llenado = contenedor.querySelector('[data-accion="llenado-automatico"]');
      if (llenado) {
        llenado.addEventListener('click', () => {
          if (!requiereEstructura()) return;
          llenarAutomaticamente();
        });
      }
      const porPalabra = contenedor.querySelector('[data-accion="insertar-palabra"]');
      if (porPalabra) {
        porPalabra.addEventListener('click', () => {
          if (!requiereEstructura()) return;
          insertarPalabra(String(new FormData(contenedor).get('palabra')));
        });
      }
      return contenedor;
    }

    // **La reproducción está siempre a la derecha de la cinta**, en cualquier
    // pestaña, con los pasos y «Reproducir» apagados hasta que hay una
    // operación (`habilitarReproduccion`). La velocidad no se apaga: elegirla
    // antes de operar también vale.
    function crearReproduccion() {
      const anterior = cinta.crearBoton({ texto: 'Anterior', titulo: 'Paso anterior', icono: 'anterior', accion: 'anterior', ayuda: 'Vuelve un paso atrás.' });
      const siguiente = cinta.crearBoton({ texto: 'Siguiente', titulo: 'Paso siguiente', icono: 'siguiente', accion: 'siguiente', ayuda: 'Avanza un paso.' });
      anterior.addEventListener('click', () => {
        if (estado.reproductor) estado.reproductor.pasoAnterior();
      });
      siguiente.addEventListener('click', () => {
        if (estado.reproductor) estado.reproductor.siguientePaso();
      });
      // **Un solo botón que alterna** entre «Reproducir» y «Pausar»: nunca se
      // usan a la vez (opción B de la maqueta, 2026-09-27).
      dom.alternarReproduccion = cinta.crearBoton({
        texto: 'Reproducir', icono: 'reproducir', accion: 'reproducir', principal: true, ayuda: 'Recorre los pasos solo.'
      });
      dom.alternarReproduccion.addEventListener('click', () => {
        if (!estado.reproductor) return;
        if (estado.reproductor.estaReproduciendo()) estado.reproductor.detener();
        else estado.reproductor.reproducirContinuo();
      });

      const velocidad = document.createElement('label');
      velocidad.className = 'pantalla-tema__velocidad';
      velocidad.innerHTML = `
        <span class="pantalla-tema__velocidad-rotulo">Velocidad</span>
        <output class="pantalla-tema__velocidad-lectura" data-salida="velocidad">${segundosPorPaso(PASO_MS_POR_OMISION)}</output>
        <input type="range" min="${PASO_MS_MINIMO}" max="${PASO_MS_MAXIMO}" step="100"
               value="${espejarVelocidad(PASO_MS_POR_OMISION)}" data-control="velocidad">
        <span aria-hidden="true">lento</span><span aria-hidden="true">rápido</span>`;
      dom.controlVelocidad = velocidad.querySelector('[data-control="velocidad"]');
      dom.lecturaVelocidad = velocidad.querySelector('[data-salida="velocidad"]');
      dom.controlVelocidad.addEventListener('input', () => {
        const ms = msPorPaso();
        dom.lecturaVelocidad.textContent = segundosPorPaso(ms);
        if (estado.reproductor) estado.reproductor.establecerVelocidad(ms);
      });

      dom.botonesReproduccion = [anterior, dom.alternarReproduccion, siguiente];
      habilitarReproduccion(false);
      return cinta.crearGrupo('Reproducir', anterior, dom.alternarReproduccion, siguiente, velocidad);
    }

    function habilitarReproduccion(activa) {
      for (const boton of dom.botonesReproduccion || []) boton.disabled = !activa;
    }

    // Las métricas, en la barra de abajo: a la vista siempre y en un renglón,
    // como la barra de estado de una hoja de cálculo.
    function crearBarraDeEstado() {
      const barra = document.createElement('footer');
      barra.className = 'pantalla-tema__estado';
      barra.setAttribute('aria-label', 'Métricas');
      const contenedorMetricas = document.createElement('div');
      contenedorMetricas.className = 'pantalla-tema__metricas';

      for (const metrica of config.metricas) {
        const el = vista.componentes.panel.crearMetrica({
          etiqueta: metrica.etiqueta,
          formula: metrica.formula,
          ancha: metrica.ancha,
          valor: metrica.valor({ estructura: null, paso: null })
        });
        dom.metricas[metrica.id] = el.querySelector('.metrica__valor');
        dom.etiquetasMetricas[metrica.id] = el.querySelector('.metrica__etiqueta');
        contenedorMetricas.appendChild(el);
      }

      barra.appendChild(contenedorMetricas);
      return barra;
    }

    // «Ver estructura completa», en la hoja «Ver». Solo tiene sentido cuando
    // hay algo comprimido que mirar. Se decide **después de dibujar y mirando
    // el dibujo** —¿quedó algún tramo?— y no recalculando la elisión, que es la
    // única forma de que valga para las cuatro orientaciones sin repetir su
    // lógica en cada una.
    //
    // La segunda condición es la que hace que se pueda volver: con la casilla
    // marcada no queda ni un tramo, y sin ella se apagaría justo cuando hace
    // falta para desmarcarla.
    const TRAMOS = '.tramo-elidido, .tramo-registros, .tramo-bloques, .tramo-indices';

    function habilitarControlElision(activo) {
      if (dom.controlElision) dom.controlElision.disabled = !activo;
    }

    function actualizarControlElision() {
      habilitarControlElision(Boolean(dom.estructuraEl.querySelector(TRAMOS)) || estado.mostrarCompleta);
    }

    function crearControlElision() {
      const etiqueta = document.createElement('label');
      etiqueta.className = 'cinta-boton cinta-boton--chico lienzo__control';
      const casilla = document.createElement('input');
      casilla.type = 'checkbox';
      casilla.dataset.control = 'mostrar-completa';
      const texto = document.createElement('span');
      texto.className = 'cinta-boton__texto';
      texto.textContent = 'Ver estructura completa';
      etiqueta.append(casilla, crearIcono('completa'), texto);
      cinta.ponerAyuda(etiqueta, 'Ver estructura completa', 'Todas las posiciones, sin resumir los tramos.');
      casilla.addEventListener('change', () => {
        estado.mostrarCompleta = casilla.checked;
        // Lo que se ve cambia de ancho: la escala se vuelve a medir sin el
        // tope de la operación en curso (ver `ajustarEscala`), y lo mismo el
        // encogimiento de la matriz de las externas (ver `renderizarBloques`).
        comunes.soltarTopeDeEscala();
        estado.topeDeEncogimiento = null;
        if (!estado.estructura) return;
        calcularSegmentosApilado();
        renderizarEstructura(estado.pasoActual, estado.indicePaso);
      });
      dom.controlElision = casilla;
      return etiqueta;
    }

    // La bitácora se puede ocultar para dejarle el ancho al dibujo.
    function ponerBitacora(visible) {
      pantalla.classList.toggle('pantalla-tema--sin-bitacora', !visible);
      dom.botonBitacora.setAttribute('aria-pressed', String(visible));
    }

    function crearHojaVer() {
      const hoja = document.createElement('div');
      dom.botonBitacora = cinta.crearBoton({ texto: 'Bitácora', icono: 'bitacora', chico: true, accion: 'bitacora', ayuda: 'Muestra u oculta lo que ha pasado, en orden.' });
      dom.botonBitacora.setAttribute('aria-pressed', 'true');
      dom.botonBitacora.addEventListener('click', () => ponerBitacora(pantalla.classList.contains('pantalla-tema--sin-bitacora')));
      const pila = document.createElement('div');
      pila.className = 'cinta-pila';
      // El árbol y el grafo no eliden: se dibujan enteros, porque su tamaño lo
      // acota el alfabeto o el tema, y no un n que el estudiante elige.
      if (!esArbol() && !esGrafo() && !esBosque()) pila.appendChild(crearControlElision());
      pila.appendChild(dom.botonBitacora);
      hoja.appendChild(cinta.crearGrupo('Mostrar', pila));
      return hoja;
    }

    // Sin rótulo ni numeración: el tema se identifica por su nombre.
    function crearEncabezado() {
      const encabezado = document.createElement('header');
      encabezado.className = 'pantalla-tema__encabezado';

      const crearSalida = (clase, icono, texto, salir) => {
        const boton = document.createElement('button');
        boton.type = 'button';
        boton.className = clase;
        boton.append(crearIcono(icono), texto);
        boton.addEventListener('click', () => {
          cerrar();
          salir();
        });
        return boton;
      };
      const salidas = document.createElement('nav');
      salidas.className = 'pantalla-tema__salidas';
      salidas.setAttribute('aria-label', 'Salir del tema');
      salidas.append(
        crearSalida('pantalla-tema__inicio', 'inicio', 'Inicio', () => alVolver([])),
        crearSalida('pantalla-tema__volver', 'volver', config.volverA || 'Menú', () => alVolver())
      );

      const tituloEl = document.createElement('h1');
      tituloEl.textContent = config.titulo;

      const resumen = document.createElement('span');
      resumen.className = 'panel__resumen';
      resumen.dataset.resumen = 'estructura';
      resumen.hidden = true;
      dom.resumenEstructura = resumen;
      dom.resumenTexto = document.createElement('span');
      dom.resumenTexto.className = 'panel__resumen-texto';
      resumen.appendChild(dom.resumenTexto);

      encabezado.append(salidas, tituloEl, resumen);
      return encabezado;
    }

    // La hoja «Archivo»: lo que se hace con la estructura entera.
    function crearHojaArchivo() {
      const hoja = document.createElement('div');
      dom.abrir = cinta.crearBoton({ texto: 'Abrir', icono: 'abrir', accion: 'cargar', ayuda: 'Un archivo .cc2 guardado antes.' });
      dom.abrir.addEventListener('click', () => dom.selectorDeArchivo.click());

      // El `input` de verdad no se ve: abrir el explorador del sistema es lo
      // único que sabe hacer, y su aspecto por omisión no se parece a nada de
      // esta pantalla.
      dom.selectorDeArchivo = document.createElement('input');
      dom.selectorDeArchivo.type = 'file';
      dom.selectorDeArchivo.accept = persistencia.archivo.EXTENSION + ',application/json';
      dom.selectorDeArchivo.hidden = true;
      dom.selectorDeArchivo.addEventListener('change', () => {
        const archivo = dom.selectorDeArchivo.files[0];
        // Se limpia en el acto para que volver a elegir el mismo archivo
        // dispare otro `change`: si no, abrir dos veces seguidas lo mismo no
        // haría nada la segunda.
        dom.selectorDeArchivo.value = '';
        if (archivo) abrirArchivo(archivo);
      });

      dom.guardar = cinta.crearBoton({ texto: 'Guardar', icono: 'guardar', accion: 'guardar', ayuda: 'Su trabajo, en un archivo .cc2 que se puede volver a abrir.' });
      dom.guardar.disabled = true;
      dom.guardar.addEventListener('click', guardarArchivo);

      dom.exportar = cinta.crearBoton({ texto: 'Exportar PDF', icono: 'pdf', accion: 'exportar-pdf', ayuda: 'Lo que se ve, con la configuración, las métricas y la bitácora. En el diálogo, «Guardar como PDF».' });
      dom.exportar.disabled = true;
      dom.exportar.addEventListener('click', exportarPdf);

      // **«Vaciar» y no «reiniciar»** (pedido del usuario, 2026-09-11): lo que
      // hace es dejar la misma estructura sin claves —mismo n, misma l, mismos
      // parámetros—, y «reiniciar» sonaba a empezar de cero.
      dom.reiniciar = cinta.crearBoton({
        texto: `Vaciar ${nombreEstructura()}`, icono: 'vaciar', accion: 'vaciar',
        ayuda: (config.parametros || []).some((parametro) => parametro.grafo)
          ? 'Borra lo creado y deja el tablero vacío para otro grafo. Pide un segundo clic.'
          : 'Como recién creada. Pide un segundo clic.'
      });
      dom.reiniciar.disabled = true;
      dom.reiniciar.addEventListener('click', pedirVaciar);

      hoja.append(cinta.crearGrupo('Archivo', dom.abrir, dom.guardar, dom.reiniciar), cinta.crearGrupo('Exportar', dom.exportar), dom.selectorDeArchivo);
      return hoja;
    }

    // Al salir, por el botón o por el «atrás» del navegador: nada queda
    // corriendo, y una inserción a medias se consuma.
    function cerrar() {
      cancelarConfirmacionDeVaciado();
      invalidarReproduccion();
    }

    const pantalla = document.createElement('div');
    pantalla.className = 'pantalla pantalla-tema';
    pantalla.dataset.modulo = config.modulo || 'busquedas';
    // **Unir dos vértices con el mouse**, en la vista previa.
    pantalla.addEventListener('click', (evento) => {
      if (estado.estructura) return;
      const vertice = evento.target.closest && evento.target.closest('.estructura-grafo--previa [data-vertice]');
      const editor = editorDelDibujo();
      if (!vertice || !editor) return;
      if (editor.tocarVertice(vertice.dataset.vertice)) renderizarEstructura(null);
    });
    pantalla.cerrar = cerrar;
    // Los dibujos fijan en ella el ancho de casilla (`ajustarAnchoDeCasilla`).
    dom.pantalla = pantalla;

    const lienzo = document.createElement('div');
    lienzo.className = 'pantalla-tema__lienzo';
    dom.estructuraEl = document.createElement('div');
    dom.estructuraEl.className = esArbol() ? 'estructura-arbol'
      : esBosque() ? 'estructura-bosque'
      : esBloques() ? 'estructura-bloques'
      : esIndices() ? 'estructura-indices'
      : esGrafo() ? 'estructura-grafo'
      : esVertical() ? 'estructura-vertical' : 'estructura-horizontal';

    // El cálculo se dibuja al lado de la estructura porque lo que se enseña es
    // la correspondencia entre la cuenta y la casilla que resulta de ella.
    const escenario = document.createElement('div');
    escenario.className = `lienzo__escenario${esIndices() ? ' lienzo__escenario--indices' : ''}`;
    dom.escenario = escenario;
    escenario.appendChild(dom.estructuraEl);
    vigilarDesborde(dom.estructuraEl);
    if (config.calculo) {
      dom.calculo = vista.componentes.calculo.crearPanelCalculo({ titulo: config.tituloCalculo });
      escenario.appendChild(dom.calculo.el);
      // El cálculo también puede desbordar a lo ancho, junto al árbol más
      // ancho (ver `.calculo`): mismo borde desvanecido, sin barra.
      vigilarDesborde(dom.calculo.el);
    }
    // Sin operación el panel no está, y al irse se desvanece fuera del flujo,
    // posicionado contra el escenario (ver `aplicarVisibilidadCalculo`).
    if (config.calculoSoloEnOperacion && dom.calculo) {
      escenario.classList.add('lienzo__escenario--posicionado');
      dom.calculo.el.hidden = true;
    }
    // La derivación de índices se angosta si con la estructura no cabe (ver
    // `apretarDerivacion`): cambiar la ventana lo vuelve a medir.
    if (esIndices() && window.ResizeObserver) new ResizeObserver(apretarDerivacion).observe(escenario);
    // La fila, la tabla y el apilado crecen si sobra lienzo (ver
    // `comunes.ajustarEscala`): cambiar la ventana los vuelve a medir, sin
    // redibujar.
    if (window.ResizeObserver) {
      new ResizeObserver(() => {
        const clase = dom.estructuraEl && dom.estructuraEl.className;
        // Sin soltar el tope de la operación: el lienzo también cambia de alto
        // a mitad de una —el aviso pasa de uno a dos renglones—, y soltándolo
        // la escala oscilaba paso a paso. Lo que la ventana permita crecer, lo
        // crece al terminar.
        if (/estructura-(horizontal|vertical|apilada)/.test(clase || '')) comunes.ajustarEscala(estado.pasoActual);
      }).observe(escenario);
    }
    // El árbol se ajusta al sitio que le deja el cálculo (ver `ajustarArbol`), así
    // que cambiar la ventana lo vuelve a medir.
    if (esArbol()) {
      escenario.classList.add('lienzo__escenario--arbol');
      if (window.ResizeObserver) new ResizeObserver(ajustarArbol).observe(escenario);
    }
    // El bosque de Huffman, igual (ver `ajustarBosque`).
    if (esBosque() && window.ResizeObserver) new ResizeObserver(ajustarBosque).observe(escenario);
    // Y la matriz de las externas, que se aprieta si no cabe de alto (ver
    // `ajustarBloques`).
    if (esBloques() && window.ResizeObserver) new ResizeObserver(ajustarBloques).observe(escenario);
    // Y el grafo con su matriz, que se acomoda en fila o apilado (ver
    // `ajustarGrafo`).
    if (esGrafo() && window.ResizeObserver) new ResizeObserver(ajustarGrafo).observe(escenario);
    // El pico que señala la fila (ver `alinearCalculo`). Hermano del panel y
    // no parte de él: el panel recorta lo que se le sale a los lados.
    if (config.calculoSenalaCasilla && dom.calculo) {
      escenario.classList.add('lienzo__escenario--senala');
      dom.picoCalculo = document.createElement('div');
      dom.picoCalculo.className = 'calculo-pico';
      dom.picoCalculo.setAttribute('aria-hidden', 'true');
      dom.picoCalculo.hidden = true;
      escenario.appendChild(dom.picoCalculo);
      // Desplazar la tabla a mano, cambiar la ventana o destapar la estructura
      // completa mueven la fila: el panel la sigue.
      dom.estructuraEl.addEventListener('scroll', alinearCalculo, { passive: true });
      if (window.ResizeObserver) new ResizeObserver(alinearCalculo).observe(escenario);
    }
    lienzo.append(escenario);

    const panelLateral = document.createElement('aside');
    panelLateral.className = 'pantalla-tema__panel-lateral';
    dom.alertas = document.createElement('div');
    dom.alertas.className = 'pantalla-tema__alertas';
    // Anunciada sin robar el foco: el aviso llega mientras el usuario sigue
    // operando, no interrumpe (CLAUDE.md 13).
    dom.alertas.setAttribute('role', 'status');
    dom.alertas.setAttribute('aria-live', 'polite');
    dom.bitacora = vista.componentes.bitacora.crearBitacora();
    // **El renglón que se sale por arriba se desvanece** (revisión de diseño,
    // punto 4, 2026-10-06): la bitácora baja sola hasta lo último, y el
    // renglón de arriba quedaba cortado a media altura, como si estuviera mal
    // dibujado. Es el mismo desvanecido del lienzo (`.desborda`), más corto.
    // Cambia cuando entra una entrada o se vacía —vía `agregarEntrada`,
    // `vaciar` y quien sea—, así que se mira el contenido y no cada llamada.
    vigilarDesborde(dom.bitacora);
    new MutationObserver(() => {
      marcarDesborde(dom.bitacora);
    }).observe(dom.bitacora, { childList: true });

    // **El aviso va sobre el lienzo**, arriba a la izquierda (opción B de la
    // maqueta, 2026-09-27). Flota —no ocupa alto en el lienzo—, así que al
    // aparecer o irse no mueve la estructura.
    lienzo.appendChild(dom.alertas);
    if (window.ResizeObserver) {
      let anchoAnterior = 0;
      new ResizeObserver(() => {
        if (lienzo.clientWidth === anchoAnterior) return;
        anchoAnterior = lienzo.clientWidth;
        reservarAltoDelAviso({ desdeCero: true });
      }).observe(lienzo);
    }
    const panelBitacora = vista.componentes.panel.crearPanel({ titulo: 'Bitácora', contenido: dom.bitacora });
    panelBitacora.classList.add('panel--bitacora');
    const ocultarBitacora = document.createElement('button');
    ocultarBitacora.type = 'button';
    ocultarBitacora.className = 'boton-icono';
    ocultarBitacora.setAttribute('aria-label', 'Ocultar la bitácora');
    ocultarBitacora.appendChild(crearIcono('cerrar'));
    cinta.ponerAyuda(ocultarBitacora, 'Ocultar la bitácora', 'Le deja el ancho al dibujo. Vuelve desde la pestaña Ver.');
    ocultarBitacora.addEventListener('click', () => ponerBitacora(false));
    panelBitacora.querySelector('.panel__titulo').append(ocultarBitacora);
    panelBitacora.querySelector('.panel__titulo').prepend(crearIcono('bitacora'));
    panelLateral.append(panelBitacora);

    // Un árbol de bits no tiene nada que configurar —ni tamaño, ni longitud de
    // clave, ni tratamiento—: se crea al entrar al tema (pedido del usuario,
    // 2026-08-29), y su cinta no lleva «Crear». Un tema sin operaciones
    // —índices, los de grafos— no lleva «Operaciones»: crear la estructura
    // *es* la operación (CLAUDE.md 5.x).
    const hojas = [{ id: 'archivo', titulo: 'Archivo', el: crearHojaArchivo() }];
    if (!config.sinConfiguracion) {
      dom.configuracion = crearFormularioConfiguracion();
      hojas.push({ id: 'crear', titulo: 'Crear', el: dom.configuracion, accion: 'editar-configuracion' });
    }
    if (!config.sinOperaciones) hojas.push({ id: 'operaciones', titulo: 'Operaciones', el: crearPanelOperaciones() });
    hojas.push({ id: 'ver', titulo: 'Ver', el: crearHojaVer() });
    dom.cinta = cinta.crearCinta({ hojas, fija: crearReproduccion(), alElegir: () => sincronizarEscritura() });

    pantalla.append(crearEncabezado(), dom.cinta.el, lienzo, panelLateral, crearBarraDeEstado());
    cinta.crearPista(pantalla);
    dom.cinta.elegir(config.sinConfiguracion ? 'operaciones' : 'crear');

    // Los temas sin configuración entran con su estructura ya creada: no hay
    // decisión que tomar antes de empezar a insertar.
    function entrarSinEstructura() {
      if (config.sinConfiguracion) {
        const tamano = config.tamano();
        crearYRegistrar({ n: tamano.n, l: tamano.l, tratamiento: null, parametros: {}, alEntrar: true });
      } else {
        // Y los demás entran con el lienzo diciendo qué falta, en vez de con un
        // rectángulo gris y mudo, y con las operaciones apagadas.
        renderizarEstructura(null);
        sincronizarOperaciones();
      }
    }
    // Desde la tira de recientes, la estructura entra como la dejó el
    // estudiante; sin pasar antes por la vacía de los árboles, que habría
    // dejado otra reciente vacía en la lista.
    if (reciente) abrirReciente(reciente);
    else entrarSinEstructura();
    return pantalla;
  }

  window.CC2 = window.CC2 || {};
  window.CC2.vista = window.CC2.vista || {};
  window.CC2.vista.pantallas = window.CC2.vista.pantallas || {};
  window.CC2.vista.pantallas.temaBusqueda = { crearPantallaTema };
})();
