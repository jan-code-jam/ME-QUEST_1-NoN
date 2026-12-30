import { resolveCombatRound } from "./combat.js";
import { resolveEnemyVariant } from "./enemies.js";
import { chooseRandomAdjacentCoordinate, coordTexto, parseCoord } from "../map/coordinates.js";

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
  let entrySequence = 0;

  async function enterLocation(coord) {
    const entryId = ++entrySequence;
    renderLocation(coord);
    const location = data.mapByCoord.get(coord);
    if (!location?.evento_entrada) return;
    await resolveAutomaticEntry(location, entryId);
  }

  function renderLocation(coord) {
    const location = data.mapByCoord.get(coord) || {
      nombre: "Tierras Salvajes",
      tipo: "llanura",
      tiempo: 30,
      texto: "Terreno sin cartografiar.",
      opciones: [],
    };

    panel.setCombatLog();
    panel.setNarrative(location.nombre || location.coord || "Tierras Salvajes", location.texto);
    panel.clearOptions();

    if (Array.isArray(location.opciones) && location.opciones.length > 0) {
      for (const option of location.opciones) {
        panel.addOption(option.texto.split("(")[0], () => {
          if (!option.destino || option.destino === "mapa") returnToMap();
          else showEncounter(option.destino);
        });
      }
    } else if (location.encuentro) {
      panel.addOption("🔍 Explorar evento en esta casilla", () =>
        showLegacySection(location.encuentro),
      );
    }
  }

  async function resolveAutomaticEntry(location, entryId) {
    const event = location.evento_entrada;
    if (event.tipo !== "tirada_encadenada") return;

    const first = roll2d6(random);
    const firstRange = event.tirada_inicial.rangos.find(
      (range) => first.total >= range.min && first.total <= range.max,
    );
    panel.setNarrative(
      location.nombre || location.coord,
      `${location.texto}\n\nTirada automática al entrar: ${first.dice.join(" + ")} = ${first.total}.`,
    );

    if (firstRange?.destino) {
      await showEncounter(firstRange.destino);
      panel.appendNarrative(
        `Resultado de la primera tirada al entrar en ${location.coord}: ${first.dice.join(" + ")} = ${first.total}.`,
      );
      return;
    }

    if (firstRange?.siguiente !== "segunda_tirada") {
      throw new Error(`La primera tirada automática de ${location.coord} no tiene una consecuencia válida.`);
    }

    const second = roll2d6(random);
    const bonus = state.habilidades[event.segunda_tirada.habilidad]?.total || 0;
    const total = second.total + bonus;
    const secondRange = event.segunda_tirada.rangos.find(
      (range) => total >= range.min && total <= range.max,
    );
    panel.appendNarrative(
      `Segunda tirada: ${second.dice.join(" + ")} + ${bonus} (${event.segunda_tirada.habilidad}) = ${total}.`,
    );

    if (secondRange?.efecto === "movimiento_aleatorio") {
      const destination = chooseRandomAdjacentCoordinate(location.coord, random);
      await onRandomMove(destination, {
        from: location.coord,
        reason: "Te pierdes y avanzas en una dirección aleatoria",
        entryId,
      });
    } else if (secondRange?.efecto !== "continuar") {
      throw new Error(`La segunda tirada automática de ${location.coord} no tiene una consecuencia válida.`);
    }
  }

  async function showEncounter(id) {
    const dialogueUrl = getDialogueUrl(id);
    if (dialogueUrl) {
      navigateToDialogue(dialogueUrl);
      return;
    }

    const encounter = data.encountersById.get(id);
    if (!encounter) {
      showLegacySection(id);
      return;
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
    panel.setNarrative(encounter.titulo, encounter.texto);
    panel.clearOptions();

    if (encounter.tipo === "tirada") {
      panel.addOption(
        `🎲 Tirar 2d6 + ${encounter.habilidad || "habilidad"}`,
        () => resolveEncounterRoll(encounter),
      );
    } else if (encounter.tipo === "tiempo_limite") {
      panel.addOption("⏳ Comprobar el tiempo transcurrido", () =>
        resolveEncounterRoll(encounter),
      );
    }

    if (encounter.tipo === "combate" && encounter.combate) {
      const enemyTemplate = data.enemiesById.get(encounter.combate.enemigo_id);
      const enemy = resolveEnemyVariant(enemyTemplate);
      if (enemy.pr === 0) {
        completeEncounter(encounter);
        showCombatResult(
          encounter.combate.destino_victoria,
          `${enemy.nombre} no puede luchar.`,
        );
        return;
      }

      panel.addOption(`⚔️ Combatir contra ${enemy.nombre}`, () =>
        resolveCombat(enemy, encounter.combate, encounter),
      );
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

    for (const option of encounter.opciones || []) {
      panel.addOption(option.texto, () => {
        completeEncounter(encounter);
        if (!option.destino || option.destino === "mapa") returnToMap();
        else showEncounter(option.destino);
      });
    }
  }

  function resolveEncounterRoll(encounter) {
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
      if (range.destino === "mapa") returnToMap();
      else showEncounter(range.destino);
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
    const resultText = `🎲 ${firstDie}+${secondDie}${bonus >= 0 ? "+" : ""}${bonus} = ${result}.`;

    if (!range) {
      if (encounter.destino_si_sin_rango === "mapa") {
        returnToMap(`${resultText} Sigues adelante.`);
      } else {
        panel.setNarrative(
          encounter.titulo,
          `${resultText} Ningún resultado coincide.`,
        );
      }
      return;
    }

    completeEncounter(encounter);
    panel.setNarrative(encounter.titulo, resultText);
    if (range.destino === "mapa") returnToMap();
    else showEncounter(range.destino);
  }

  function resolveCombat(enemy, destinations = {}, encounter) {
    const result = resolveCombatRound(state, enemy);
    panel.setCombatLog(`🎲 ${result.log}`);
    panel.updateHud();

    if (result.outcome === "victory" || result.outcome === "defeat") {
      if (result.outcome === "victory") completeEncounter(encounter);
      showCombatResult(
        result.outcome === "victory"
          ? destinations.destino_victoria
          : destinations.destino_derrota,
        result.message,
      );
    } else if (result.outcome === "escape") {
      returnToMap(result.message);
    }
  }

  function showCombatResult(destination, message) {
    if (destination && destination !== "mapa") {
      showEncounter(destination);
      panel.appendNarrative(message);
    } else {
      returnToMap(message);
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

  function showLegacySection(id) {
    const section = legacySections[id];
    if (!section) {
      panel.setNarrative(
        `Sección ${id} no disponible`,
        `El contenido de la sección ${id} todavía no está cargado.`,
      );
      panel.clearOptions();
      panel.addOption("Volver al mapa", () => returnToMap());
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
  }

  function returnToMap(message) {
    const coord = coordTexto(state.col, state.row);
    renderLocation(coord);
    if (message) panel.appendNarrative(message);
  }

  return { enterLocation, renderLocation, returnToMap, showEncounter };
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
