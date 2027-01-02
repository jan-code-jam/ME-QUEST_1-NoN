const ENCOUNTER_SKILLS = new Set([
  "PACC", "PAP", "PD", "Huida", "General", "Pericia", "Percepcion", "Magia",
]);

const ENCOUNTER_TYPES = new Set([
  "tirada",
  "tirada_dano",
  "tiempo_limite",
  "decision",
  "combate",
  "tienda",
  "tirada_encadenada",
  "final",
  "narrativo",
  "movimiento_aleatorio",
  "efecto",
]);

function assert(condition, message) {
  if (!condition) throw new TypeError(message);
}

function indexUnique(rows, key, label) {
  const index = new Map();
  for (const [position, row] of rows.entries()) {
    assert(row && typeof row === "object", `${label}[${position}] debe ser un objeto.`);
    const value = row[key];
    assert(
      typeof value === "string" && value.length > 0,
      `${label}[${position}] necesita un "${key}" de texto.`,
    );
    assert(!index.has(value), `${label} contiene el identificador duplicado "${value}".`);
    index.set(value, row);
  }
  return index;
}

function assertFinite(value, path) {
  assert(typeof value === "number" && Number.isFinite(value), `${path} debe ser un número finito.`);
}

export function validateGameData(data) {
  for (const key of ["map", "encounters", "enemies", "items", "shops"]) {
    assert(Array.isArray(data[key]), `"${key}" debe ser una lista.`);
  }

  const mapByCoord = indexUnique(data.map, "coord", "map");
  const encountersById = indexUnique(data.encounters, "id", "encounters");
  const enemiesById = indexUnique(data.enemies, "id", "enemies");
  const itemsById = indexUnique(data.items, "id", "items");
  const shopsById = indexUnique(data.shops, "id", "shops");
  const warnings = new Set();

  function validateDestination(destination, path) {
    assert(
      typeof destination === "string" && destination.length > 0,
      `${path} necesita un destino de texto.`,
    );
    if (
      destination === "mapa" ||
      destination === "movimiento_aleatorio" ||
      destination === "dialogue_trancos" ||
      destination === "dialogue_cebadilla" ||
      /^movimiento_adyacente_\d+[A-H]$/.test(destination) ||
      encountersById.has(destination) ||
      mapByCoord.has(destination)
    ) return;
    if (/^\d+$/.test(destination)) {
      warnings.add(`La sección ${destination} aún no está en encounters.json.`);
      return;
    }
    throw new TypeError(`${path} apunta al destino desconocido "${destination}".`);
  }

  function validateOptions(options, path) {
    assert(Array.isArray(options), `${path} debe ser una lista.`);
    options.forEach((option, index) => {
      const optionPath = `${path}[${index}]`;
      assert(typeof option.texto === "string", `${optionPath}.texto debe ser texto.`);
      validateDestination(option.destino, `${optionPath}.destino`);
      if (option.condicion !== undefined) {
        if (typeof option.condicion === "string") {
          assert(["huida_exitosa", "espacio_adyacente_con_agua"].includes(option.condicion),
            `${optionPath}.condicion usa una condición heredada desconocida.`);
        } else {
          validateCondition(option.condicion, `${optionPath}.condicion`);
        }
      }
    });
  }

  const conditionStateFields = new Set([
    "danoSufrido", "resistenciaMax", "minutosTotales", "minutosInicio", "col", "row",
  ]);
  const conditionOperators = new Set([
    "igual", "distinto", "mayor_que", "mayor_o_igual", "menor_que", "menor_o_igual",
  ]);

  function validateCondition(condition, path) {
    assert(condition && typeof condition === "object", `${path} debe ser un objeto.`);
    if (!condition.tipo && condition.si === "tiene_hierba_curativa") {
      validateDestination(condition.destino, `${path}.destino`);
      return;
    }
    assert(typeof condition.tipo === "string", `${path}.tipo es obligatorio.`);
    if (condition.destino !== undefined) validateDestination(condition.destino, `${path}.destino`);

    if (condition.tipo === "comparacion_estado") {
      assert(conditionStateFields.has(condition.campo), `${path} usa un campo de estado no permitido.`);
      assert(conditionOperators.has(condition.operador), `${path} usa un operador desconocido.`);
      assert(
        Object.hasOwn(condition, "valor") || conditionStateFields.has(condition.valor_campo),
        `${path} necesita valor o valor_campo válido.`,
      );
      if (Object.hasOwn(condition, "valor")) {
        assert(["number", "boolean", "string"].includes(typeof condition.valor), `${path}.valor no es válido.`);
      }
    } else if (condition.tipo === "inventario") {
      assert(itemsById.has(condition.objeto_id), `${path} referencia un objeto inexistente.`);
      if (condition.cantidad_minima !== undefined) {
        assert(Number.isInteger(condition.cantidad_minima) && condition.cantidad_minima > 0,
          `${path}.cantidad_minima debe ser un entero positivo.`);
      }
      if (condition.ubicacion !== undefined) {
        assert(["mochila", "equipado", "cualquiera"].includes(condition.ubicacion),
          `${path}.ubicacion no es válida.`);
      }
    } else if (condition.tipo === "combate_anterior") {
      assert(encountersById.has(condition.encuentro_id), `${path} referencia un encuentro inexistente.`);
      assert(condition.campo === "dano_recibido", `${path}.campo debe ser dano_recibido.`);
      assert(condition.operador === "igual" && typeof condition.valor === "boolean",
        `${path} debe comparar dano_recibido con un booleano.`);
    } else if (condition.tipo === "historial") {
      assert(encountersById.has(condition.encuentro_id), `${path} referencia un encuentro inexistente.`);
    } else if (condition.tipo === "tiempo") {
      assert(conditionOperators.has(condition.operador), `${path} usa un operador desconocido.`);
      assertFinite(condition.minutos, `${path}.minutos`);
    } else if (condition.tipo === "ubicacion") {
      assert(
        (typeof condition.coord === "string" && mapByCoord.has(condition.coord)) ||
        typeof condition.tipo_terreno === "string" ||
        typeof condition.adyacente_tipo_terreno === "string",
        `${path} necesita una coordenada existente o un tipo de terreno.`,
      );
    } else if (condition.tipo === "grupo") {
      assert(["todas", "alguna"].includes(condition.operador), `${path} usa un operador de grupo desconocido.`);
      assert(Array.isArray(condition.condiciones) && condition.condiciones.length > 0,
        `${path}.condiciones debe contener al menos una condición.`);
      condition.condiciones.forEach((child, index) => validateCondition(child, `${path}.condiciones[${index}]`));
    } else {
      assert(condition.tipo === "por_defecto", `${path} usa un tipo de condición desconocido.`);
    }
  }

  for (const location of data.map) {
    assert(/^\d+[A-H]$/.test(location.coord), `Coordenada no válida: "${location.coord}".`);
    assert(location.nombre === null || typeof location.nombre === "string", `El nombre de ${location.coord} debe ser texto o null mientras esté pendiente.`);
    assert(location.tipo === null || typeof location.tipo === "string", `El tipo de ${location.coord} debe ser texto o null mientras esté pendiente.`);
    assert(typeof location.texto === "string", `La casilla ${location.coord} necesita texto.`);
    assertFinite(location.tiempo, `map[${location.coord}].tiempo`);
    if (location.tiempo_calzada !== null) {
      assertFinite(location.tiempo_calzada, `map[${location.coord}].tiempo_calzada`);
    }
    validateOptions(location.opciones, `map[${location.coord}].opciones`);
    if (location.encuentro_entrada !== undefined) {
      assert(typeof location.encuentro_entrada === "string" && encountersById.has(location.encuentro_entrada),
        `La casilla ${location.coord} referencia un encuentro de entrada inexistente.`);
      const entryEncounter = encountersById.get(location.encuentro_entrada);
      assert(entryEncounter.tipo === "tirada_encadenada",
        `El encuentro de entrada de ${location.coord} debe ser una tirada_encadenada.`);
    }
  }

  for (const item of data.items) {
    assert(typeof item.nombre === "string", `El objeto ${item.id} necesita nombre.`);
    assert(typeof item.categoria === "string", `El objeto ${item.id} necesita categoría.`);
    assert(typeof item.ocupa_carga === "boolean", `items[${item.id}].ocupa_carga debe ser booleano.`);
    assert(typeof item.dano_extra === "number", `items[${item.id}].dano_extra debe ser numérico.`);
    assert(typeof item.es_proyectil === "boolean", `items[${item.id}].es_proyectil debe ser booleano.`);
    assert(typeof item.penalizacion_pap === "number", `items[${item.id}].penalizacion_pap debe ser numérico.`);
    assert(item.bonif_habilidades && typeof item.bonif_habilidades === "object",
      `items[${item.id}].bonif_habilidades debe ser un objeto.`);
  }

  for (const enemy of data.enemies) {
    assert(typeof enemy.nombre === "string", `El enemigo ${enemy.id} necesita nombre.`);
    if (enemy.tipo === "aleatorio_2d6") {
      assert(Array.isArray(enemy.variantes_2d6) && enemy.variantes_2d6.length > 0,
        `El enemigo aleatorio ${enemy.id} necesita variantes_2d6.`);
      let nextMin = 2;
      for (const [index, variant] of enemy.variantes_2d6.entries()) {
        assertFinite(variant.min, `enemies[${enemy.id}].variantes_2d6[${index}].min`);
        assertFinite(variant.max, `enemies[${enemy.id}].variantes_2d6[${index}].max`);
        assert(variant.min === nextMin && variant.max >= variant.min,
          `Las variantes de ${enemy.id} deben cubrir 2d6 en orden, sin huecos ni solapamientos.`);
        for (const stat of ["pacc", "pd", "pr", "exp"]) {
          assertFinite(variant[stat], `enemies[${enemy.id}].variantes_2d6[${index}].${stat}`);
        }
        if (variant.mensaje_sin_combate !== undefined) {
          assert(typeof variant.mensaje_sin_combate === "string",
            `enemies[${enemy.id}].variantes_2d6[${index}].mensaje_sin_combate debe ser texto.`);
        }
        nextMin = variant.max + 1;
      }
      assert(nextMin === 13, `Las variantes de ${enemy.id} deben cubrir todos los resultados de 2d6 (2–12).`);
    } else {
      for (const stat of ["pacc", "pd", "pr", "exp"]) {
        assertFinite(enemy[stat], `enemies[${enemy.id}].${stat}`);
      }
    }
  }

  for (const shop of data.shops) {
    assert(typeof shop.nombre === "string", `La tienda ${shop.id} necesita nombre.`);
    assert(Array.isArray(shop.inventario), `La tienda ${shop.id} necesita una lista de inventario.`);
    for (const [index, stock] of shop.inventario.entries()) {
      const path = `shops[${shop.id}].inventario[${index}]`;
      assert(itemsById.has(stock.objeto_id), `${path} referencia al objeto inexistente "${stock.objeto_id}".`);
      assertFinite(stock.precio_cobre, `${path}.precio_cobre`);
      assertFinite(stock.cantidad_lote, `${path}.cantidad_lote`);
      assert(stock.precio_cobre >= 0 && stock.cantidad_lote > 0, `${path} tiene precio o lote no válido.`);
    }
  }

  for (const encounter of data.encounters) {
    assert(ENCOUNTER_TYPES.has(encounter.tipo), `El encuentro ${encounter.id} tiene tipo desconocido "${encounter.tipo}".`);
    assert(typeof encounter.titulo === "string", `El encuentro ${encounter.id} necesita título.`);
    assert(typeof encounter.texto === "string", `El encuentro ${encounter.id} necesita texto.`);
    assertFinite(encounter.tiempo, `encounters[${encounter.id}].tiempo`);
    assert(!Object.hasOwn(encounter, "exp"),
      `encounters[${encounter.id}] debe usar recompensa.exp en lugar del campo exp.`);
    validateOptions(encounter.opciones || [], `encounters[${encounter.id}].opciones`);
    if (encounter.condiciones !== undefined) {
      assert(Array.isArray(encounter.condiciones), `encounters[${encounter.id}].condiciones debe ser una lista.`);
      let defaultCount = 0;
      encounter.condiciones.forEach((condition, index) => {
        validateCondition(condition, `encounters[${encounter.id}].condiciones[${index}]`);
        if (condition.tipo === "por_defecto") defaultCount += 1;
      });
      assert(defaultCount <= 1, `encounters[${encounter.id}] no puede tener más de una condición por defecto.`);
    }


    if (encounter.tipo === "tirada_encadenada") {
      const pending = ["tirada_inicial"];
      for (let index = 0; index < pending.length; index += 1) {
        const stepName = pending[index];
        const step = encounter[stepName];
        assert(step && step.dados === 2, `La tirada ${stepName} de ${encounter.id} debe usar dos dados.`);
        if (step.habilidad != null) assert(ENCOUNTER_SKILLS.has(step.habilidad),
          `La tirada ${stepName} de ${encounter.id} usa una habilidad desconocida.`);
        if (step.danio_sufrido_aumentar !== undefined) {
          assertFinite(step.danio_sufrido_aumentar, `encounters[${encounter.id}].${stepName}.danio_sufrido_aumentar`);
          assert(step.danio_sufrido_aumentar >= 0, `encounters[${encounter.id}].${stepName}.danio_sufrido_aumentar no puede ser negativo.`);
        }
        assert(Array.isArray(step.rangos) && step.rangos.length > 0,
          `La tirada ${stepName} de ${encounter.id} necesita rangos.`);
        for (const [rangeIndex, range] of step.rangos.entries()) {
          const path = `encounters[${encounter.id}].${stepName}.rangos[${rangeIndex}]`;
          assertFinite(range.min, `${path}.min`);
          assertFinite(range.max, `${path}.max`);
          assert(range.max >= range.min, `${path} tiene un rango no válido.`);
          if (range.mensaje !== undefined) assert(typeof range.mensaje === "string", `${path}.mensaje debe ser texto.`);
          assert(range.resultado && typeof range.resultado.tipo === "string", `${path}.resultado necesita un tipo.`);
          if (range.resultado.tipo === "ir_a_seccion") {
            validateDestination(range.resultado.seccion, `${path}.resultado.seccion`);
          } else if (range.resultado.tipo === "ejecutar_tirada") {
            assert(typeof range.resultado.tirada === "string" && encounter[range.resultado.tirada],
              `${path} referencia una tirada inexistente.`);
            if (!pending.includes(range.resultado.tirada)) pending.push(range.resultado.tirada);
            if (range.resultado.danio_sufrido_aumentar !== undefined) {
              assertFinite(range.resultado.danio_sufrido_aumentar, `${path}.resultado.danio_sufrido_aumentar`);
              assert(range.resultado.danio_sufrido_aumentar >= 0, `${path}.resultado.danio_sufrido_aumentar no puede ser negativo.`);
            }
          } else if (range.resultado.tipo === "recuperar_pertenencias") {
            assert(range.resultado.todo === true || Number.isInteger(range.resultado.comidas),
              `${path} debe indicar las comidas recuperadas o todo: true.`);
            if (range.resultado.comidas !== undefined) {
              assert(range.resultado.comidas >= 0, `${path}.comidas no puede ser negativo.`);
            }
            for (const key of ["bolsa", "daga", "arma", "movimiento_aleatorio", "todo"]) {
              if (range.resultado[key] !== undefined) {
                assert(typeof range.resultado[key] === "boolean", `${path}.${key} debe ser booleano.`);
              }
            }
          } else {
            assert(["movimiento_aleatorio", "continuar", "mostrar_opciones"].includes(range.resultado.tipo),
              `${path} usa un tipo de resultado desconocido.`);
          }
        }
      }
    }

    if (encounter.tipo === "tirada") {
      assert(encounter.habilidad == null || typeof encounter.habilidad === "string",
        `La habilidad de la tirada ${encounter.id} debe ser texto o null.`);
      if (encounter.habilidad != null) {
        assert(ENCOUNTER_SKILLS.has(encounter.habilidad),
          `La tirada ${encounter.id} usa una habilidad desconocida "${encounter.habilidad}".`);
      }
      assert(Array.isArray(encounter.rangos) && encounter.rangos.length > 0,
        `La tirada ${encounter.id} necesita rangos.`);
      let nextMin = encounter.rangos[0].min;
      for (const [index, range] of encounter.rangos.entries()) {
        const path = `encounters[${encounter.id}].rangos[${index}]`;
        assertFinite(range.min, `${path}.min`);
        assertFinite(range.max, `${path}.max`);
        assert(range.min === nextMin && range.max >= range.min,
          `Los rangos de ${encounter.id} deben estar en orden, sin huecos ni solapamientos.`);
        validateDestination(range.destino, `${path}.destino`);
        if (range.mensaje !== undefined) assert(typeof range.mensaje === "string", `${path}.mensaje debe ser texto.`);
        nextMin = range.max + 1;
      }
      const maximumRoll = encounter.habilidad ? 99 : 12;
      assert(encounter.rangos.at(-1).max >= maximumRoll,
        encounter.habilidad
          ? `El último rango de ${encounter.id} debe cubrir resultados de 2d6 más bonificación (max: 99).`
          : `El último rango de ${encounter.id} debe cubrir todos los resultados de 2d6 (max: 12).`);
    }

    if (encounter.tipo === "tirada_dano") {
      assert(encounter.dados === 2, `La tirada de daño ${encounter.id} debe usar dos dados.`);
    }

    if (encounter.tipo === "tiempo_limite") {
      assert(Array.isArray(encounter.rangos) && encounter.rangos.length > 0,
        `El límite temporal ${encounter.id} necesita rangos.`);
      let previousMax = -Infinity;
      for (const [index, range] of encounter.rangos.entries()) {
        const path = `encounters[${encounter.id}].rangos[${index}]`;
        assertFinite(range.max_minutos_desde_inicio, `${path}.max_minutos_desde_inicio`);
        assert(range.max_minutos_desde_inicio > previousMax,
          `Los límites temporales de ${encounter.id} deben estar en orden ascendente.`);
        previousMax = range.max_minutos_desde_inicio;
        validateDestination(range.destino, `${path}.destino`);
      }
    }

    if (encounter.tipo === "combate") {
      const enemyIds = encounter.combate?.enemigos_ids || [encounter.combate?.enemigo_id];
      assert(encounter.combate && enemyIds.length > 0 && enemyIds.every(id => typeof id === "string" && enemiesById.has(id)),
        `El combate ${encounter.id} referencia uno o más enemigos inexistentes.`);
      for (const key of ["destino_victoria", "destino_derrota"]) {
        if (encounter.combate[key]) {
          validateDestination(encounter.combate[key], `encounters[${encounter.id}].combate.${key}`);
        }
      }
    }

    if (encounter.tipo === "tienda") {
      const shopId = encounter.tienda?.tienda_id;
      assert(shopId && shopsById.has(shopId),
        `La tienda del encuentro ${encounter.id} debe referenciar una tienda existente.`);
    }

    if (encounter.efectos?.ganar_items) {
      assert(Array.isArray(encounter.efectos.ganar_items),
        `encounters[${encounter.id}].efectos.ganar_items debe ser una lista.`);
      for (const reward of encounter.efectos.ganar_items) {
        assert(itemsById.has(reward.id),
          `El encuentro ${encounter.id} concede el objeto inexistente "${reward.id}".`);
      }
    }
    if (encounter.efectos?.curar_dano !== undefined) {
      assertFinite(encounter.efectos.curar_dano, `encounters[${encounter.id}].efectos.curar_dano`);
      assert(encounter.efectos.curar_dano >= 0,
        `encounters[${encounter.id}].efectos.curar_dano no puede ser negativo.`);
    }
    if (encounter.efectos?.mover_a) {
      assert(mapByCoord.has(encounter.efectos.mover_a),
        `El encuentro ${encounter.id} mueve al jugador a una casilla inexistente.`);
    }

    if (encounter.recompensa?.exp !== undefined) {
      assertFinite(encounter.recompensa.exp, `encounters[${encounter.id}].recompensa.exp`);
      assert(encounter.recompensa.exp >= 0, `La experiencia del encuentro ${encounter.id} no puede ser negativa.`);
    }
  }

  return {
    indexes: { mapByCoord, encountersById, enemiesById, itemsById, shopsById },
    warnings: [...warnings],
  };
}
