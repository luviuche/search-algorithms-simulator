(function () {
  const { TIPOS_PASO, crearPaso } = window.CC2.algoritmos.traza;
  const externa = window.CC2.dominio.externa;

  // **Búsqueda externa por transformación de claves** (2026-11-29). El docente,
  // preguntado por el usuario: la función hash no tiene que usarse por fuerza
  // para el bloque y para dentro de él; depende de cuántos registros y bloques
  // haya, y uno decide. De ahí los dos niveles del tema:
  //
  //   · El bloque lo da H(k), una de las cinco funciones del tema interno con
  //     B direcciones —B = √N, la misma forma del archivo de las otras dos
  //     externas (CLAUDE.md 5.8)—. El archivo ya no está ordenado: comparar
  //     contra el último registro de cada bloque no sirve aquí.
  //   · Dentro del bloque se elige: **secuencial** —las claves en orden de
  //     llegada—, **binaria** —el bloque se mantiene ordenado— o **hash** —H′(k)
  //     con r direcciones da el renglón; si está ocupado, el siguiente del
  //     bloque, dando la vuelta—.
  //
  // **Bloque lleno: al siguiente** (decisión del usuario, 2026-11-29), como la
  // prueba lineal pero por bloques, B + 1, B + 2…, dando la vuelta. Cada bloque
  // leído es un acceso. Al buscar se sigue al siguiente mientras el bloque
  // esté lleno o alguna clave haya pasado por él hacia otro —sin eso, borrar
  // en un bloque lleno dejaba inalcanzables las claves que se habían desbordado
  // de él—.
  const DENTRO = Object.freeze({ SECUENCIAL: 'secuencial', BINARIA: 'binaria', HASH: 'hash' });

  // El renglón de un registro dentro de su bloque, desde 1.
  const renglonDe = (forma, registro) => registro - externa.rangoDelBloque(forma, externa.bloqueDe(forma, registro)).primero + 1;
  const siguienteBloque = (forma, bloque) => (bloque % forma.bloques) + 1;

  function crearLector({ claves, n, direccionDe, parametros }) {
    const forma = externa.formaDelArchivo(n);
    // Una copia de trabajo: las operaciones que mueven claves las prueban aquí
    // antes de declarar sus efectos.
    const archivo = claves.slice(0, n);
    while (archivo.length < n) archivo.push(undefined);

    const bloqueDeClave = (clave) => direccionDe(clave, forma.bloques, parametros);
    const registrosDe = (bloque) => {
      const rango = externa.rangoDelBloque(forma, bloque);
      const lista = [];
      for (let registro = rango.primero; registro <= rango.ultimo; registro++) lista.push(registro);
      return lista;
    };
    const ocupadosDe = (bloque) => registrosDe(bloque).filter((registro) => archivo[registro - 1] !== undefined);
    const lleno = (bloque) => ocupadosDe(bloque).length === externa.registrosDelBloque(forma, bloque);
    // ¿Alguna clave pasó por este bloque —lleno entonces— hacia otro?
    const desbordado = (bloque) => archivo.some((clave, i) => {
      if (clave === undefined) return false;
      const dondeEsta = externa.bloqueDe(forma, i + 1);
      let actual = bloqueDeClave(clave).direccion;
      while (actual !== dondeEsta) {
        if (actual === bloque) return true;
        actual = siguienteBloque(forma, actual);
      }
      return false;
    });

    // Las líneas del panel: la cuenta de H(k), con su última línea rotulada
    // «Bloque», y la de H′(k) cuando se busca por hash dentro.
    const lineasDeBloque = (calculo, bloque) => calculo.map((linea, i) => (i === calculo.length - 1
      ? { etiqueta: 'Bloque', expresion: linea.expresion, resultado: `B${bloque}` }
      : linea));
    const renglonPorHash = (clave, bloque) => {
      const r = externa.registrosDelBloque(forma, bloque);
      const { direccion, calculo } = direccionDe(clave, r, parametros);
      return {
        renglon: direccion,
        lineas: calculo.slice(1).map((linea, i, todas) => (i === todas.length - 1
          ? { etiqueta: 'Renglón', expresion: `H′: ${linea.expresion}`, resultado: String(direccion) }
          : { ...linea, etiqueta: `H′ · ${linea.etiqueta.toLowerCase()}` }))
      };
    };

    return { forma, archivo, bloqueDeClave, registrosDe, ocupadosDe, lleno, desbordado, lineasDeBloque, renglonPorHash };
  }

  // ── Buscar ──────────────────────────────────────────────────────────────
  // Devuelve los pasos y, si la halló, dónde: eliminar parte de aquí.
  function recorrerBusqueda(entrada) {
    const { objetivo, parametros } = entrada;
    const dentro = parametros.dentro || DENTRO.SECUENCIAL;
    const lector = crearLector(entrada);
    const { forma, archivo } = lector;
    const pasos = [];
    const cuenta = { comparaciones: 0, accesos: 0 };
    const { direccion: inicio, calculo } = lector.bloqueDeClave(objetivo);
    const leidos = [];
    let lineas = lector.lineasDeBloque(calculo, inicio);

    const paso = (tipo, datos) => pasos.push(crearPaso(tipo, {
      comparaciones: cuenta.comparaciones,
      accesos: cuenta.accesos,
      bloquesDescartados: leidos.slice(),
      bloquesLeidos: leidos.slice(),
      ...datos
    }));

    paso(TIPOS_PASO.CALCULO, {
      bloque: inicio,
      calculo: lineas,
      mensaje: `H(${objetivo}) da el bloque ${inicio}: si la clave está, está ahí o, si ese bloque se llenó, en uno de los siguientes.`
    });

    let bloque = inicio;
    for (let vuelta = 0; vuelta < forma.bloques; vuelta++) {
      cuenta.accesos++;
      const rango = externa.rangoDelBloque(forma, bloque);
      const conCierre = (cierre, extra = []) => lineas.concat(extra, cierre ? [cierre] : []);
      let hallada = null;

      if (dentro === DENTRO.HASH) {
        const { renglon, lineas: deH } = lector.renglonPorHash(objetivo, bloque);
        const r = externa.registrosDelBloque(forma, bloque);
        const recorridas = [];
        let actual = renglon;
        for (let k = 0; k < r; k++) {
          const registro = rango.primero + actual - 1;
          const clave = archivo[registro - 1];
          if (clave === undefined) {
            paso(TIPOS_PASO.COMPARACION, {
              bloque, casilla: registro, recorridas: recorridas.slice(),
              calculo: conCierre({ etiqueta: `Renglón ${actual}`, expresion: 'vacío', resultado: 'no está' }, deH),
              mensaje: `El renglón ${actual} del bloque ${bloque} está vacío: la clave no está en este bloque.`
            });
            break;
          }
          cuenta.comparaciones++;
          if (clave === objetivo) { hallada = registro; break; }
          recorridas.push(registro);
          paso(TIPOS_PASO.COMPARACION, {
            bloque, casilla: registro, recorridas: recorridas.slice(),
            calculo: conCierre({ etiqueta: `Renglón ${actual}`, expresion: `${objetivo} ≠ ${clave}`, resultado: 'sigue' }, deH),
            mensaje: k === 0
              ? `H′(${objetivo}) da el renglón ${actual} del bloque ${bloque}, y ahí está ${clave}: se sigue al renglón siguiente.`
              : `En el renglón ${actual} está ${clave}: se sigue.`
          });
          actual = (actual % r) + 1;
        }
        if (hallada) lineas = conCierre(null, deH);
      } else if (dentro === DENTRO.BINARIA) {
        const ocupados = lector.ocupadosDe(bloque);
        let bajo = 0;
        let alto = ocupados.length - 1;
        while (bajo <= alto) {
          const medio = Math.floor((bajo + alto) / 2);
          const registro = ocupados[medio];
          const clave = archivo[registro - 1];
          cuenta.comparaciones++;
          const rangoRegistros = { inicio: ocupados[bajo], fin: ocupados[alto] };
          if (clave === objetivo) { hallada = registro; break; }
          const menor = objetivo < clave;
          paso(TIPOS_PASO.COMPARACION, {
            bloque, casilla: registro, rangoRegistros,
            calculo: conCierre({
              etiqueta: `Renglón ${medio + 1}`,
              expresion: `⌊(${bajo + 1} + ${alto + 1}) / 2⌋ · ${objetivo} ${menor ? '<' : '>'} ${clave}`,
              resultado: menor ? 'arriba' : 'abajo'
            }),
            mensaje: `El medio del bloque ${bloque} es el renglón ${medio + 1}, con ${clave}: ${objetivo} es ${menor ? 'menor, se sigue arriba' : 'mayor, se sigue abajo'}.`
          });
          if (menor) alto = medio - 1; else bajo = medio + 1;
        }
      } else {
        const recorridas = [];
        for (const registro of lector.ocupadosDe(bloque)) {
          const clave = archivo[registro - 1];
          cuenta.comparaciones++;
          if (clave === objetivo) { hallada = registro; break; }
          recorridas.push(registro);
          paso(TIPOS_PASO.COMPARACION, {
            bloque, casilla: registro, recorridas: recorridas.slice(),
            calculo: conCierre({ etiqueta: `Renglón ${renglonDe(forma, registro)}`, expresion: `${objetivo} ≠ ${clave}`, resultado: 'sigue' }),
            mensaje: `Se compara con el renglón ${renglonDe(forma, registro)} del bloque ${bloque}: ${clave}.`
          });
        }
      }

      if (hallada) {
        paso(TIPOS_PASO.ENCONTRADA, {
          bloque, casilla: hallada,
          calculo: lineas.concat({ etiqueta: 'Encontrada', expresion: `renglón ${renglonDe(forma, hallada)}`, resultado: `B${bloque}` }),
          mensaje: `Clave localizada en el renglón ${renglonDe(forma, hallada)} del bloque ${bloque}, tras ${cuenta.accesos} ${cuenta.accesos === 1 ? 'acceso' : 'accesos'} a bloque.`
        });
        return { pasos, registro: hallada, bloque, lector };
      }

      // No está en este bloque. Si se llenó —o alguna clave pasó por él—, la
      // clave pudo seguir al siguiente; si no, no está en el archivo.
      const sigue = lector.lleno(bloque) || lector.desbordado(bloque);
      leidos.push(bloque);
      if (!sigue || vuelta === forma.bloques - 1) break;
      const proximo = siguienteBloque(forma, bloque);
      paso(TIPOS_PASO.COMPARACION, {
        bloque: proximo,
        calculo: lineas.concat({ etiqueta: 'Desborde', expresion: `B${bloque} lleno`, resultado: `B${proximo}` }),
        mensaje: `No está en el bloque ${bloque}, y ese bloque ${lector.lleno(bloque) ? 'está lleno' : 'se desbordó'}: pudo pasar al bloque ${proximo}.`
      });
      bloque = proximo;
    }

    paso(TIPOS_PASO.NO_ENCONTRADA, {
      calculo: lineas.concat({ etiqueta: 'No está', expresion: `${cuenta.accesos} accesos a bloque`, resultado: '—' }),
      mensaje: (leidos.length === forma.bloques
        ? `Clave no localizada: se leyeron los ${forma.bloques} bloques.`
        : `Clave no localizada: el bloque ${leidos[leidos.length - 1]} tiene espacio y ninguna clave pasó de él a otro, así que no puede estar más allá.`)
        + ` ${cuenta.accesos} ${cuenta.accesos === 1 ? 'acceso' : 'accesos'} a bloque.`
    });
    return { pasos, registro: null, lector };
  }

  function buscar(entrada) {
    return recorrerBusqueda(entrada).pasos;
  }

  // ── Insertar ────────────────────────────────────────────────────────────
  function insertar(entrada) {
    const { clave, parametros } = entrada;
    const dentro = parametros.dentro || DENTRO.SECUENCIAL;
    const lector = crearLector(entrada);
    const { forma, archivo } = lector;
    const pasos = [];
    const cuenta = { comparaciones: 0, accesos: 0 };
    const { direccion: inicio, calculo } = lector.bloqueDeClave(clave);
    const lineas = lector.lineasDeBloque(calculo, inicio);
    const llenos = [];
    const paso = (tipo, datos) => pasos.push(crearPaso(tipo, {
      comparaciones: cuenta.comparaciones, accesos: cuenta.accesos,
      bloquesDescartados: llenos.slice(), bloquesLeidos: llenos.slice(), ...datos
    }));

    paso(TIPOS_PASO.CALCULO, {
      bloque: inicio, calculo: lineas,
      mensaje: `H(${clave}) da el bloque ${inicio}.`
    });

    let bloque = inicio;
    for (let vuelta = 0; vuelta < forma.bloques; vuelta++) {
      cuenta.accesos++;
      if (!lector.lleno(bloque)) break;
      llenos.push(bloque);
      if (vuelta === forma.bloques - 1) {
        paso(TIPOS_PASO.SATURADA, { mensaje: 'Clave no insertada: todos los bloques están llenos.' });
        return pasos;
      }
      const proximo = siguienteBloque(forma, bloque);
      paso(TIPOS_PASO.COLISION, {
        bloque: proximo,
        calculo: lineas.concat({ etiqueta: 'Desborde', expresion: `B${bloque} lleno`, resultado: `B${proximo}` }),
        mensaje: `El bloque ${bloque} está lleno: la clave pasa al bloque ${proximo}.`
      });
      bloque = proximo;
    }

    const rango = externa.rangoDelBloque(forma, bloque);
    const ocupados = lector.ocupadosDe(bloque);
    const enOtro = bloque !== inicio ? ` (se desbordó del bloque ${inicio})` : '';

    if (dentro === DENTRO.HASH) {
      const { renglon, lineas: deH } = lector.renglonPorHash(clave, bloque);
      const r = externa.registrosDelBloque(forma, bloque);
      let actual = renglon;
      const recorridas = [];
      while (archivo[rango.primero + actual - 2] !== undefined) {
        const registro = rango.primero + actual - 1;
        recorridas.push(registro);
        paso(TIPOS_PASO.COLISION, {
          bloque, casilla: registro, colision: registro, recorridas: recorridas.slice(0, -1),
          calculo: lineas.concat(deH, { etiqueta: `Renglón ${actual}`, expresion: `ocupado por ${archivo[registro - 1]}`, resultado: 'sigue' }),
          mensaje: `El renglón ${actual} del bloque ${bloque} está ocupado por ${archivo[registro - 1]}: se prueba el siguiente.`
        });
        actual = (actual % r) + 1;
      }
      const registro = rango.primero + actual - 1;
      paso(TIPOS_PASO.INSERCION, {
        bloque, casilla: registro, clave, recorridas,
        efecto: { tipo: 'colocar', casilla: registro, clave },
        calculo: lineas.concat(deH, { etiqueta: 'Entra', expresion: `renglón ${actual}`, resultado: `B${bloque}` }),
        mensaje: `Clave insertada: ${clave} en el renglón ${actual} del bloque ${bloque}${enOtro}.`
      });
      return pasos;
    }

    if (dentro === DENTRO.BINARIA) {
      // El bloque se mantiene ordenado: entra antes de la primera mayor, y las
      // mayores bajan un renglón.
      const posicion = ocupados.findIndex((registro) => archivo[registro - 1] > clave);
      const destino = posicion === -1 ? rango.primero + ocupados.length : ocupados[posicion];
      const efectos = [];
      for (let registro = rango.primero + ocupados.length - 1; registro >= destino; registro--) {
        efectos.push({ tipo: 'retirar', casilla: registro }, { tipo: 'colocar', casilla: registro + 1, clave: archivo[registro - 1] });
      }
      efectos.push({ tipo: 'colocar', casilla: destino, clave });
      const bajan = rango.primero + ocupados.length - destino;
      paso(TIPOS_PASO.INSERCION, {
        bloque, casilla: destino, clave,
        efecto: { tipo: 'lote', efectos },
        calculo: lineas.concat({ etiqueta: 'Entra', expresion: `renglón ${renglonDe(forma, destino)}, en orden`, resultado: `B${bloque}` }),
        mensaje: `Clave insertada: ${clave} en el renglón ${renglonDe(forma, destino)} del bloque ${bloque}${enOtro}, en su orden`
          + (bajan ? `; ${bajan === 1 ? 'la mayor baja' : `las ${bajan} mayores bajan`} un renglón.` : '.')
      });
      return pasos;
    }

    const registro = rango.primero + ocupados.length;
    paso(TIPOS_PASO.INSERCION, {
      bloque, casilla: registro, clave,
      efecto: { tipo: 'colocar', casilla: registro, clave },
      calculo: lineas.concat({ etiqueta: 'Entra', expresion: `primer renglón libre: ${renglonDe(forma, registro)}`, resultado: `B${bloque}` }),
      mensaje: `Clave insertada: ${clave} en el renglón ${renglonDe(forma, registro)} del bloque ${bloque}${enOtro}, el primero libre.`
    });
    return pasos;
  }

  // ── Eliminar ────────────────────────────────────────────────────────────
  // Se busca y se saca. Para que el bloque siga sirviendo a su búsqueda: en
  // secuencial y binaria las de abajo suben un renglón; con hash, las que
  // siguen a la sacada en el bloque se vuelven a colocar desde su H′, como al
  // borrar en una tabla con prueba lineal.
  function eliminar(entrada) {
    const { clave, parametros } = entrada;
    const dentro = parametros.dentro || DENTRO.SECUENCIAL;
    const { pasos, registro, bloque, lector } = recorrerBusqueda({ ...entrada, objetivo: clave });
    if (!registro) return pasos;
    const { forma, archivo } = lector;
    const ultimo = pasos[pasos.length - 1];
    pasos.pop();
    const rango = externa.rangoDelBloque(forma, bloque);
    const efectos = [{ tipo: 'retirar', casilla: registro }];
    archivo[registro - 1] = undefined;
    let movidas = 0;

    if (dentro === DENTRO.HASH) {
      const r = externa.registrosDelBloque(forma, bloque);
      let actual = renglonDe(forma, registro);
      for (let k = 1; k < r; k++) {
        actual = (actual % r) + 1;
        const desde = rango.primero + actual - 1;
        const otra = archivo[desde - 1];
        if (otra === undefined) break;
        archivo[desde - 1] = undefined;
        // Solo las que viven en este bloque por su H; las que se desbordaron
        // hasta aquí desde otro bloque también se recolocan dentro de él.
        let destino = lector.renglonPorHash(otra, bloque).renglon;
        while (archivo[rango.primero + destino - 2] !== undefined) destino = (destino % r) + 1;
        const hasta = rango.primero + destino - 1;
        archivo[hasta - 1] = otra;
        if (hasta !== desde) {
          efectos.push({ tipo: 'retirar', casilla: desde }, { tipo: 'colocar', casilla: hasta, clave: otra });
          movidas++;
        }
      }
    } else {
      for (let desde = registro + 1; desde <= rango.ultimo && archivo[desde - 1] !== undefined; desde++) {
        efectos.push({ tipo: 'retirar', casilla: desde }, { tipo: 'colocar', casilla: desde - 1, clave: archivo[desde - 1] });
        archivo[desde - 2] = archivo[desde - 1];
        archivo[desde - 1] = undefined;
        movidas++;
      }
    }

    pasos.push(crearPaso(TIPOS_PASO.ELIMINACION, {
      comparaciones: ultimo.comparaciones,
      accesos: ultimo.accesos,
      bloque,
      casilla: registro,
      bloquesDescartados: ultimo.bloquesDescartados,
      bloquesLeidos: ultimo.bloquesLeidos,
      calculo: ultimo.calculo,
      efecto: { tipo: 'lote', efectos },
      mensaje: `Clave eliminada: ${clave}, del renglón ${renglonDe(forma, registro)} del bloque ${bloque}.`
        + (movidas
          ? (dentro === DENTRO.HASH
            ? ` ${movidas === 1 ? 'Una clave que la seguía se vuelve' : `${movidas} claves que la seguían se vuelven`} a colocar desde su H′.`
            : ` ${movidas === 1 ? 'La de abajo sube' : `Las ${movidas} de abajo suben`} un renglón.`)
          : '')
    }));
    return pasos;
  }

  window.CC2 = window.CC2 || {};
  window.CC2.algoritmos = window.CC2.algoritmos || {};
  window.CC2.algoritmos.hashExterna = { DENTRO, buscar, insertar, eliminar };
})();
