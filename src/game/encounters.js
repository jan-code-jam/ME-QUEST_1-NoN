import { resolveCombatRound } from "./combat.js";
import { resolveEnemyVariant } from "./enemies.js";
import { chooseRandomAdjacentCoordinate, coordTexto, parseCoord } from "../map/coordinates.js";
import { logJournal } from "./journal.js";
import { evaluateCondition, findMatchingCondition } from "./conditions.js";

const legacySections = {
  sec_trancos: {
    title: "Encuentro con Trancos",
    text: "«Los Jinetes Negros ya han cruzado el Vado», susurra el montaraz. «Debes llegar a Hobbiton antes del anochecer».",
    options: [
      {
        text: "Aceptar la carta y volver al mapa",
        actionKey: "trancos",
      },
    ],
  },
  sec_patrulla: {
    title: "¡Emboscada en el camino!",
    text: "Un espía sureño sale de entre los matorrales con una daga desenvainada.",
    options: [
      {
        text: "⚔️ Combatir (Tabla de Ataque d100)",
        actionKey: "patrol-combat",
      },
      {
        text: "🏃 Huir hacia la casilla anterior (+30 min)",
        actionKey: "patrol-flee",
      },
    ],
  },
  sec_tumulario: {
    title: "Sombra en la niebla",
    text: "Una figura espectral surge de entre las piedras heladas.",
    options: [
      {
        text: "⚔️ Enfundar tu espada y atacar",
        actionKey: "tomb-combat",
      },
    ],
  },
};

export function createEncounterController({
  state,
  data,
  panel,
  onAdvanceTime,
  onStateChange = () => {},
  onMoveTo = () => {},
  onRandomMove = async () => {},
  random = Math.random,
}) {
  const completedEncounters = new Set();
  const encounterTimeSteps = new Map();
  const recoverySnapshots = new Map();
  let entrySequence = 0;

  async function enterLocation(coord) {
    const entryId = ++entrySequence;
    const location = data.mapByCoord.get(coord);
    await renderLocation(coord, { showOptions: !location?.encuentro_entrada });
    if (!location?.encuentro_entrada) return;
    const encounter = data.encountersById.get(location.encuentro_entrada);
    if (!encounter) throw new Error(`La casilla ${coord} referencia un encuentro de entrada inexistente: "${location.encuentro_entrada}".`);
    await resolveAutomaticEntry(location, encounter, entryId);
  }

  async function renderLocation(coord, { showOptions = true, message = "" } = {}) {
    const location = data.mapByCoord.get(coord) || {
      nombre: "Tierras Salvajes",
      tipo: "llanura",
      tiempo: 30,
      texto: "Terreno sin cartografiar.",
      opciones: [],
    };

    panel.setCombatLog();
    panel.setNarrative(
      location.nombre || location.coord || "Tierras Salvajes",
      message ? `${location.texto}\\n\\n${message}` : location.texto,
    );
    panel.clearOptions();

    if (showOptions && Array.isArray(location.opciones) && location.opciones.length > 0) {
      const visibleOptions = location.opciones.filter((option) =>
        !option.condicion || typeof option.condicion === "string" || evaluateCondition(option.condicion, { state, data, completedEncounters }),
      );
      for (const option of visibleOptions) {
        panel.addOption(option.texto.split("(")[0], () => {
          if (!option.destino || option.destino === "mapa") return;
          return showEncounter(option.destino);
        });
      }
    } else if (showOptions && location.encuentro) {
      panel.addOption("🔍 Explorar evento en esta casilla", () =>
        showLegacySection(location.encuentro),
      );
    }
    await panel.presentModal?.({ icon: "🧭" });
  }

  async function resolveAutomaticEntry(location, encounter, entryId) {
    if (encounter.tipo !== "tirada_encadenada") return;

    async function resolveStep(stepName) {
      const step = encounter[stepName];
      if (!step || step.dados !== 2 || !Array.isArray(step.rangos)) {
        throw new Error(`La tirada "${stepName}" del encuentro ${encounter.id} no es válida.`);
      }
      const roll = roll2d6(random);
      const bonus = step.habilidad ? state.habilidades[step.habilidad]?.total || 0 : 0;
      const total = roll.total + bonus;
      const range = step.rangos.find(item => total >= item.min && total <= item.max);
      const modifier = step.habilidad ? ` + ${bonus} (${step.habilidad})` : "";
      logJournal(state, `Tirada automática: ${roll.dice.join(" + ")}${modifier} = ${total}.`);
      if (!range?.resultado) throw new Error(`La tirada "${stepName}" del encuentro ${encounter.id} no tiene un resultado válido.`);

      const result = range.resultado;
      logJournal(state, range.mensaje || describeAutomaticResult(result));
      switch (result.tipo) {
        case "ir_a_seccion":
          await showEncounter(result.seccion);
          return "routed";
        case "ejecutar_tirada":
          return resolveStep(result.tirada);
        case "movimiento_aleatorio": {
          const destination = chooseRandomAdjacentCoordinate(location.coord, random);
          await onRandomMove(destination, {
            from: location.coord,
            reason: "Te pierdes y avanzas en una dirección aleatoria",
            entryId,
          });
          return "moved";
        }
        case "continuar":
          return "continue";
        default:
          throw new Error(`Tipo de resultado desconocido "${result.tipo}" en ${encounter.id}.`);
      }
    }

    panel.setNarrative(location.nombre || location.coord, location.texto);
    const outcome = await resolveStep("tirada_inicial");
    if (outcome === "continue") await renderLocation(location.coord);
  }

  async function showEncounter(id, additionalText = "") {
    const dialogueUrl = getDialogueUrl(id);
    if (dialogueUrl) {
      navigateToDialogue(dialogueUrl);
      return;
    }

    const encounter = data.encountersById.get(id);
    if (!encounter) {
      await showLegacySection(id);
      return;
    }

    if (encounter.recuperar_pertenencias && !recoverySnapshots.has(encounter.id)) {
      prepareBelongingsRecovery(encounter);
    }

    // Share one in-flight time step between repeated opens of the same encounter.
    // Keep the fulfilled promise so reopening it never charges time twice.
    if (!encounterTimeSteps.has(encounter.id)) {
      const timeStep = Promise.resolve().then(() =>
        onAdvanceTime(encounter.tiempo),
      );
      encounterTimeSteps.set(encounter.id, timeStep);
      timeStep.catch(() => {
        if (encounterTimeSteps.get(encounter.id) === timeStep) {
          encounterTimeSteps.delete(encounter.id);
        }
      });
    }
    await encounterTimeSteps.get(encounter.id);

    const matchingCondition = findMatchingCondition(encounter.condiciones, { state, data, completedEncounters });
    if (matchingCondition?.destino) {
      completeEncounter(encounter);
      const conditionMessage = matchingCondition.mensaje || additionalText;
      if (matchingCondition.destino === "mapa") await returnToMap(conditionMessage);
      else if (matchingCondition.destino !== encounter.id) await showEncounter(matchingCondition.destino, conditionMessage);
      return;
    }

    panel.setCombatLog();
    panel.setNarrative(
      encounter.titulo,
      additionalText ? `${encounter.texto}\\n\\n${additionalText}` : encounter.texto,
    );
    panel.clearOptions();

    if (encounter.tipo === "tirada") {
      panel.addOption(
        encounter.habilidad
          ? `🎲 Tirar 2d6 + ${encounter.habilidad}`
          : "🎲 Tirar 2d6",
        () => resolveEncounterRoll(encounter),
      );
    } else if (encounter.tipo === "tirada_dano") {
      panel.addOption("🎲 Tirar 2d6 para determinar el daño", () => resolveDamageRoll(encounter));
    } else if (encounter.tipo === "tirada_encadenada") {
      panel.addOption("🎲 Tirar 2d6 para recuperar tus pertenencias", () =>
        resolveManualChainedEncounter(encounter),
      );
    } else if (encounter.tipo === "tiempo_limite") {
      panel.addOption("⏳ Comprobar el tiempo transcurrido", () =>
        resolveEncounterRoll(encounter),
      );
    }

    if (encounter.tipo === "movimiento_aleatorio") {
      panel.addOption("Continuar", () => moveRandomly("Avanzas en una dirección aleatoria."));
    }

    if (encounter.tipo === "combate" && encounter.combate) {
      const shouldPresentCombat = await addCombatOption(encounter, 0);
      if (!shouldPresentCombat) return;
    }

    if (encounter.tipo === "tienda") {
      const shop = data.shopsById.get(encounter.tienda.tienda_id);
      if (shop) {
        panel.setNarrative(
          encounter.titulo,
          `${encounter.texto}\n\nLa tienda ofrece ${shop.nombre || "mercancías"}.`,
        );
      }
    }

    addEncounterOptions(encounter);
    await panel.presentModal?.({ icon: encounter.tipo === "combate" ? "⚔️" : "📜" });
  }

  function prepareBelongingsRecovery(encounter) {
    const snapshot = {
      mochila: structuredClone(state.mochila || []),
      equipado: structuredClone(state.equipado || {}),
      dinero: structuredClone(state.dinero || { plata: 0, cobre: 0 }),
    };
    recoverySnapshots.set(encounter.id, snapshot);
    state.mochila = [];
    state.dinero = { plata: 0, cobre: 0 };
    state.equipado = { ...state.equipado, armadura: "Ninguna", capa: "Ninguna", daga: "Ninguna", bolsa: "Ninguna" };
    onStateChange();
  }

  async function resolveManualChainedEncounter(encounter) {
    async function resolveStep(stepName) {
      const step = encounter[stepName];
      if (step.danio_sufrido_aumentar > 0) {
        state.danoSufrido += step.danio_sufrido_aumentar;
        logJournal(state, "Aumenta tu Daño Sufrido en " + step.danio_sufrido_aumentar + ".");
        onStateChange();
        const failedCondition = findMatchingCondition(encounter.condiciones, { state, data, completedEncounters });
        if (failedCondition?.destino) {
          completeEncounter(encounter);
          panel.setNarrative(encounter.titulo, encounter.texto + "\\n\\nTu Daño Sufrido supera tu Resistencia.");
          panel.clearOptions();
          panel.updateHud();
          return showEncounter(failedCondition.destino);
        }
      }
      const roll = roll2d6(random);
      const bonus = step.habilidad ? state.habilidades[step.habilidad]?.total || 0 : 0;
      const total = roll.total + bonus;
      const range = step.rangos.find(item => total >= item.min && total <= item.max);
      if (!range) throw new Error("La tirada " + stepName + " de " + encounter.id + " no tiene un resultado aplicable.");
      const modifier = step.habilidad ? " + " + bonus + " (" + step.habilidad + ")" : "";
      logJournal(state, "Tirada " + stepName + ": " + roll.dice.join(" + ") + modifier + " = " + total + ".");
      const result = range.resultado;
      if (result.danio_sufrido_aumentar > 0) {
        state.danoSufrido += result.danio_sufrido_aumentar;
        logJournal(state, "Aumenta tu Daño Sufrido en " + result.danio_sufrido_aumentar + ".");
        onStateChange();
      }
      if (range.mensaje) logJournal(state, range.mensaje);
      if (result.tipo === "ejecutar_tirada") return resolveStep(result.tirada);
      if (result.tipo === "ir_a_seccion") {
        completeEncounter(encounter);
        panel.setNarrative(encounter.titulo, encounter.texto + "\n\n" + (range.mensaje || ""));
        panel.clearOptions();
        panel.updateHud();
        return showEncounter(result.seccion, range.mensaje || "");
      }
      if (result.tipo === "recuperar_pertenencias") {
        restoreBelongings(encounter, result);
        completeEncounter(encounter);
        panel.setNarrative(encounter.titulo, encounter.texto + "\n\n" + (range.mensaje || "Recuperas parte de tus pertenencias."));
        panel.clearOptions();
        panel.updateHud();
        if (result.movimiento_aleatorio) {
          return moveRandomly("Tras recuperar tus pertenencias, avanzas en una dirección aleatoria.");
        }
        return;
      }
      if (result.tipo === "movimiento_aleatorio") {
        completeEncounter(encounter);
        panel.clearOptions();
        panel.updateHud();
        return moveRandomly(range.mensaje || "Avanzas en una dirección aleatoria.");
      }
      if (result.tipo === "mostrar_opciones") {
        completeEncounter(encounter);
        panel.setNarrative(encounter.titulo, encounter.texto + "\n\n" + (range.mensaje || ""));
        panel.clearOptions();
        addEncounterOptions(encounter);
        panel.updateHud();
        await panel.presentModal?.({ icon: "🎲" });
        return;
      }
      if (result.tipo === "continuar") {
        completeEncounter(encounter);
        return returnToMap(range.mensaje || "Sigues adelante.");
      }
      throw new Error("Tipo de resultado desconocido en " + encounter.id + ": " + result.tipo);
    }
    await resolveStep("tirada_inicial");
  }

  function restoreBelongings(encounter, result) {
    const snapshot = recoverySnapshots.get(encounter.id);
    if (!snapshot) throw new Error("No existe una copia de las pertenencias para el encuentro " + encounter.id + ".");
    if (result.todo) {
      state.mochila = structuredClone(snapshot.mochila);
      state.equipado = structuredClone(snapshot.equipado);
      state.dinero = structuredClone(snapshot.dinero);
      recoverySnapshots.delete(encounter.id);
      onStateChange();
      return;
    }
    state.mochila = [];
    state.dinero = { plata: 0, cobre: 0 };
    state.equipado = { ...state.equipado, armadura: "Ninguna", capa: "Ninguna", daga: "Ninguna", bolsa: "Ninguna" };
    if (result.bolsa) state.equipado.bolsa = snapshot.equipado.bolsa || "Ninguna";
    if (result.daga) state.equipado.daga = snapshot.equipado.daga || "Ninguna";
    const food = snapshot.mochila.find(item => item.tipo === "comida" || data.itemsById.get(item.id)?.efecto_uso === "comida");
    if (food && result.comidas > 0) {
      const quantity = Math.min(food.cantidad || 1, result.comidas);
      state.mochila.push({ ...food, cantidad: quantity });
    }
    if (result.arma) {
      const weapon = snapshot.mochila.find(item => data.itemsById.get(item.id)?.categoria === "arma");
      if (weapon) state.mochila.push({ ...weapon, cantidad: 1 });
    }
    recoverySnapshots.delete(encounter.id);
    onStateChange();
  }
  function addEncounterOptions(encounter) {
    const visibleOptions = (encounter.opciones || []).filter((option) =>
      !option.condicion || typeof option.condicion === "string" || evaluateCondition(option.condicion, { state, data, completedEncounters }),
    );
    for (const option of visibleOptions) {
      panel.addOption(option.texto, () => {
        completeEncounter(encounter);
        if (!option.destino || option.destino === "mapa") returnToMap();
        else if (option.destino === "movimiento_aleatorio") {
          return moveRandomly("Huyes y avanzas en una dirección aleatoria.");
        } else if (option.destino.startsWith("movimiento_adyacente_")) {
          return moveAdjacentTo(option.destino.slice("movimiento_adyacente_".length));
        } else return showEncounter(option.destino);
      });
    }
  }

  async function resolveDamageRoll(encounter) {
    const roll = roll2d6(random);
    const damage = roll.total;
    state.danoSufrido = Math.min(state.resistenciaMax, state.danoSufrido + damage);
    logJournal(state, `Tirada de daño: ${roll.dice.join(" + ")} = ${damage}. Daño sufrido: ${state.danoSufrido}/${state.resistenciaMax}.`);
    completeEncounter(encounter);
    panel.setNarrative(encounter.titulo, `${encounter.texto}\n\nRecibes ${damage} puntos de daño.`);
    panel.clearOptions();
    addEncounterOptions(encounter);
    panel.updateHud();
    await panel.presentModal?.({ icon: "🎲" });
  }
  async function moveAdjacentTo(targetCoord) {
    const from = coordTexto(state.col, state.row);
    const destination = chooseRandomAdjacentCoordinate(targetCoord, random);
    await onRandomMove(destination, {
      from,
      reason: "Tom te guía hasta un espacio adyacente a " + targetCoord + ".",
    });
  }
  async function moveRandomly(reason) {
    const from = coordTexto(state.col, state.row);
    const destination = chooseRandomAdjacentCoordinate(from, random);
    await onRandomMove(destination, { from, reason });
  }

  async function resolveEncounterRoll(encounter) {
    if (encounter.tipo === "tiempo_limite") {
      const elapsedMinutes = state.minutosTotales - state.minutosInicio;
      const range = encounter.rangos.find(
        (item) => elapsedMinutes <= item.max_minutos_desde_inicio,
      );
      if (!range) {
        throw new Error(`El límite temporal ${encounter.id} no tiene un rango aplicable.`);
      }

      completeEncounter(encounter);
      panel.setNarrative(
        encounter.titulo,
        `Tiempo transcurrido desde la salida: ${elapsedMinutes} minutos.`,
      );
      const timeMessage = `Tiempo transcurrido desde la salida: ${elapsedMinutes} minutos.`;
      if (range.destino === "mapa") await returnToMap(timeMessage);
      else await showEncounter(range.destino, timeMessage);
      return;
    }

    const { dice, total: diceTotal } = roll2d6(random);
    const firstDie = dice[0];
    const secondDie = dice[1];
    const bonus = state.habilidades[encounter.habilidad]?.total || 0;
    const result = diceTotal + bonus;
    const range = encounter.rangos.find(
      (item) =>
        result >= (item.min ?? 2) && result <= (item.max ?? 999),
    );
    const modifier = encounter.habilidad ? ` + ${bonus} (${encounter.habilidad})` : "";
    const resultText = `Tirada: ${firstDie} + ${secondDie}${modifier} = ${result}.`;
    const outcomeText = range?.mensaje || (range ? describeDestination(range.destino) : "No se obtiene un resultado aplicable.");
    logJournal(state, `${resultText} ${outcomeText}`);

    if (!range) {
      if (encounter.destino_si_sin_rango === "mapa") {
        await returnToMap(outcomeText);
      } else {
        panel.setNarrative(
          encounter.titulo,
          `${resultText} Ningún resultado coincide.`,
        );
        await panel.presentModal?.({ icon: "🎲" });
      }
      return;
    }

    completeEncounter(encounter);
    panel.setNarrative(encounter.titulo, outcomeText);
    if (range.destino === "mapa") await returnToMap(outcomeText);
    else if (range.destino === "movimiento_aleatorio") await moveRandomly(outcomeText);
    else await showEncounter(range.destino, outcomeText);
  }

  async function addCombatOption(encounter, enemyIndex) {
    const combat = encounter.combate;
    const enemyIds = combat.enemigos_ids || [combat.enemigo_id];
    const enemyTemplate = data.enemiesById.get(enemyIds[enemyIndex]);
    if (!enemyTemplate) throw new Error(`El combate ${encounter.id} referencia un enemigo inexistente: ${enemyIds[enemyIndex]}.`);

    let enemy = enemyTemplate;
    if (enemyTemplate.tipo === "aleatorio_2d6") {
      const roll = roll2d6(random);
      logJournal(state, `Tirada para determinar el perfil del enemigo: ${roll.dice.join(" + ")} = ${roll.total}.`);
      enemy = resolveEnemyVariant(enemyTemplate, () => roll.total);
      if (enemy.pr === 0) {
        logJournal(state, enemy.mensaje_sin_combate || `${enemy.nombre} no puede luchar.`);
      } else {
        logJournal(state, `${enemy.nombre}: PACC ${enemy.pacc}, PD ${enemy.pd}, PR ${enemy.pr}.`);
      }
    } else {
      enemy = resolveEnemyVariant(enemyTemplate);
    }

    if (enemy.pr === 0) {
      if (enemyIndex + 1 < enemyIds.length) return addCombatOption(encounter, enemyIndex + 1);
      completeEncounter(encounter);
      await showCombatResult(combat.destino_victoria, enemy.mensaje_sin_combate || `${enemy.nombre} no puede luchar.`);
      return false;
    }
    const groupLabel = enemyIds.length > 1 ? ` (${enemyIndex + 1} de ${enemyIds.length})` : "";
    panel.addOption(`⚔️ Combatir contra ${enemy.nombre}${groupLabel}`, () =>
      resolveCombat(enemy, combat, encounter, enemyIndex, enemyIds),
    );
    return true;
  }

  async function resolveCombat(enemy, destinations = {}, encounter, enemyIndex = 0, enemyIds = [enemy.id]) {
    const damageBefore = state.danoSufrido;
    const result = resolveCombatRound(state, enemy);
    if (encounter?.id) {
      const previous = state.ultimoCombate?.encuentro_id === encounter.id
        ? state.ultimoCombate
        : { encuentro_id: encounter.id, dano_recibido: false };
      state.ultimoCombate = { ...previous, dano_recibido: previous.dano_recibido || state.danoSufrido > damageBefore };
    }
    panel.setCombatLog(`🎲 ${result.log}`);
    panel.updateHud();

    if (result.outcome === "victory") {
      if (enemyIndex + 1 < enemyIds.length) {
        panel.appendNarrative(result.message);
        panel.clearOptions();
        const shouldPresentCombat = await addCombatOption(encounter, enemyIndex + 1);
        if (shouldPresentCombat) await panel.presentModal?.({ icon: "⚔️" });
      } else {
        completeEncounter(encounter);
        await showCombatResult(destinations.destino_victoria, `${result.log}\\n\\n${result.message}`);
      }
    } else if (result.outcome === "defeat") {
      await showCombatResult(destinations.destino_derrota, `${result.log}\\n\\n${result.message}`);
    } else if (result.outcome === "continue") {
      panel.clearOptions();
      panel.addOption(`⚔️ Continuar luchando contra ${enemy.nombre}`, () =>
        resolveCombat(enemy, destinations, encounter, enemyIndex, enemyIds),
      );
      await panel.presentModal?.({ icon: "⚔️" });
    } else if (result.outcome === "escape") {
      await returnToMap(`${result.log}\\n\\n${result.message}`);
    }
  }

  async function showCombatResult(destination, message) {
    if (destination && destination !== "mapa") {
      await showEncounter(destination, message);
    } else {
      await returnToMap(message);
    }
  }

  function completeEncounter(encounter) {
    // Legacy encounters (for example sec_patrulla) have no JSON encounter
    // object and therefore cannot award JSON-defined rewards.
    if (!encounter?.id) return;
    if (completedEncounters.has(encounter.id)) return;
    completedEncounters.add(encounter.id);

    state.exp += encounter.recompensa?.exp || 0;
    const effects = encounter.efectos;
    for (const reward of effects?.ganar_items || []) {
      const item = data.itemsById.get(reward.id);
      const quantity = reward.cantidad ?? 1;
      const existing = state.mochila.find((entry) => entry.id === item.id);
      if (existing) {
        existing.cantidad = (existing.cantidad || 1) + quantity;
      } else {
        state.mochila.push({
          id: item.id,
          tipo: itemType(item),
          cantidad: quantity,
        });
      }
    }

    if (effects?.curar_dano > 0) {
      state.danoSufrido = Math.max(0, state.danoSufrido - effects.curar_dano);
    }
    if (effects?.mover_a) {
      const { col, row } = parseCoord(effects.mover_a);
      state.col = col;
      state.row = row;
      onMoveTo(effects.mover_a);
    }

    onStateChange();
  }

  async function showLegacySection(id) {
    const section = legacySections[id];
    if (!section) {
      panel.setNarrative(
        `Sección ${id} no disponible`,
        `El contenido de la sección ${id} todavía no está cargado.`,
      );
      panel.clearOptions();
      panel.addOption("Volver al mapa", () => returnToMap());
      await panel.presentModal?.({ icon: "📜" });
      return;
    }

    panel.setNarrative(section.title, section.text);
    panel.clearOptions();
    for (const option of section.options) {
      const action = () => {
        switch (option.actionKey) {
          case "trancos":
            return returnToMap("Has guardado la carta sellada en tu jubón.");
          case "patrol-combat":
            return resolveCombat({
              nombre: "Espía Sureño",
              pacc: 30,
              pd: 15,
              pr: 22,
              exp: 0,
            });
          case "patrol-flee":
            onAdvanceTime(30);
            return returnToMap("Logras perderlo entre la maleza.");
          case "tomb-combat":
            return resolveCombat({
              nombre: "Espectro de los Túmulos",
              pacc: 45,
              pd: 20,
              pr: 30,
              exp: 0,
            });
          default:
            return returnToMap();
        }
      };
      panel.addOption(option.text, action);
    }
    await panel.presentModal?.({ icon: "📜" });
  }

  async function returnToMap(message) {
    // The modal that invoked this action has already closed. Re-rendering the
    // current location here would reopen its entry text (and can retrigger an
    // automatic encounter such as the one on 5F).
    panel.clearOptions();
    panel.setCombatLog();
    panel.setNarrative(
      "Mapa",
      message || "Puedes continuar el viaje.",
    );
    panel.updateHud?.();
  }

  return { enterLocation, renderLocation, returnToMap, showEncounter };
}

function describeAutomaticResult(result) {
  if (result.tipo === "ir_a_seccion") return `El resultado te lleva a la sección ${result.seccion}.`;
  if (result.tipo === "movimiento_aleatorio") return "Te pierdes y avanzas en una dirección aleatoria.";
  if (result.tipo === "continuar") return "Puedes continuar el viaje.";
  if (result.tipo === "ejecutar_tirada") return "Debes realizar una segunda tirada.";
  return "Se resuelve el resultado del encuentro.";
}

function describeDestination(destination) {
  return destination === "mapa" ? "Puedes continuar el viaje." : `El resultado te lleva a la sección ${destination}.`;
}

function itemType(item) {
  if (item.efecto_uso === "comida") return "comida";
  if (item.efecto_uso === "curar_2d6") return "curacion";
  return item.categoria;
}

function rollD6(random = Math.random) {
  return Math.floor(random() * 6) + 1;
}

function roll2d6(random = Math.random) {
  const dice = [rollD6(random), rollD6(random)];
  return { dice, total: dice[0] + dice[1] };
}

export function getDialogueUrl(id) {
  if (id === "dialogue_trancos") return "chat_trancos.html";
  if (id === "dialogue_cebadilla") return "chat_cebadilla.html";
  return null;
}

function navigateToDialogue(url) {
  if (typeof window !== "undefined" && window.location) {
    window.location.href = url;
  }
}
