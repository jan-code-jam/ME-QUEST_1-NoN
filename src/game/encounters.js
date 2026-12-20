import { resolveCombatRound } from "./combat.js";
import { coordTexto } from "../map/coordinates.js";

const legacySections = {
  sec_trancos: {
    title: "Encuentro con Trancos",
    text: "«Los Jinetes Negros ya han cruzado el Vado», susurra el montaraz. «Debes llegar a Hobbiton antes del anochecer».",
    options: [
      {
        text: "Aceptar la carta y volver al mapa",
        action: () => returnToMap("Has guardado la carta sellada en tu jubón."),
      },
    ],
  },
  sec_patrulla: {
    title: "¡Emboscada en el camino!",
    text: "Un espía sureño sale de entre los matorrales con una daga desenvainada.",
    options: [
      {
        text: "⚔️ Combatir (Tabla de Ataque d100)",
        action: () =>
          resolveCombat({
            nombre: "Espía Sureño",
            pacc: 30,
            pd: 15,
            pr: 22,
            exp: 0,
          }),
      },
      {
        text: "🏃 Huir hacia la casilla anterior (+30 min)",
        action: () => {
          onAdvanceTime(30);
          returnToMap("Logras perderlo entre la maleza.");
        },
      },
    ],
  },
  sec_tumulario: {
    title: "Sombra en la niebla",
    text: "Una figura espectral surge de entre las piedras heladas.",
    options: [
      {
        text: "⚔️ Enfundar tu espada y atacar",
        action: () =>
          resolveCombat({
            nombre: "Espectro de los Túmulos",
            pacc: 45,
            pd: 20,
            pr: 30,
            exp: 0,
          }),
      },
    ],
  },
};

export function createEncounterController({
  state,
  data,
  panel,
  onAdvanceTime,
}) {
  function renderLocation(coord) {
    const location = data.map.find((item) => item.coord === coord) || {
      nombre: "Tierras Salvajes",
      tipo: "llanura",
      tiempo: 30,
      texto: "Terreno sin cartografiar.",
      opciones: [],
    };

    panel.setCombatLog();
    panel.setNarrative(location.nombre || "Tierras Salvajes", location.texto);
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

  function showEncounter(id) {
    const encounter = data.encounters.find((item) => item.id === id);
    if (!encounter) {
      showLegacySection(id);
      return;
    }

    panel.setNarrative(encounter.titulo, encounter.texto);
    panel.clearOptions();

    if (encounter.rangos?.length) {
      panel.addOption(
        `🎲 Tirar 2d6 + ${encounter.habilidad || "habilidad"}`,
        () => resolveEncounterRoll(encounter),
      );
    }

    if (encounter.tipo === "combate" && encounter.combate) {
      const enemy = data.enemies.find(
        (item) => item.id === encounter.combate.enemigo_id,
      );
      if (enemy) {
        panel.addOption(`⚔️ Combatir contra ${enemy.nombre}`, () =>
          resolveCombat(enemy, encounter.combate),
        );
      } else {
        panel.setNarrative(
          encounter.titulo,
          `${encounter.texto}\n\nNo se encontraron los datos del enemigo para este combate.`,
        );
        panel.addOption("Volver al mapa", () => returnToMap());
      }
    }

    if (encounter.tipo === "tienda" && encounter.tienda?.tienda_id) {
      const shop = data.shops.find(
        (item) => item.id === encounter.tienda.tienda_id,
      );
      if (shop) {
        panel.setNarrative(
          encounter.titulo,
          `${encounter.texto}\n\nLa tienda ofrece ${shop.nombre || "mercancías"}.`,
        );
      }
    }

    for (const option of encounter.opciones || []) {
      panel.addOption(option.texto, () => {
        if (!option.destino || option.destino === "mapa") returnToMap();
        else showEncounter(option.destino);
      });
    }
  }

  function resolveEncounterRoll(encounter) {
    const firstDie = rollD6();
    const secondDie = rollD6();
    const bonus = state.habilidades[encounter.habilidad]?.total || 0;
    const result = firstDie + secondDie + bonus;
    const range = encounter.rangos.find(
      (item) =>
        result >= (item.min ?? 2) && result <= (item.max ?? 999),
    );
    const resultText = `🎲 ${firstDie}+${secondDie}${bonus >= 0 ? "+" : ""}${bonus} = ${result}.`;

    if (!range) {
      panel.setNarrative(
        encounter.titulo,
        `${resultText} Ningún resultado coincide.`,
      );
      return;
    }

    panel.setNarrative(encounter.titulo, resultText);
    if (range.destino === "mapa") returnToMap();
    else showEncounter(range.destino);
  }

  function resolveCombat(enemy, destinations = {}) {
    const result = resolveCombatRound(state, enemy);
    panel.setCombatLog(`🎲 ${result.log}`);
    panel.updateHud();

    if (result.outcome === "victory" || result.outcome === "defeat") {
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
      panel.addOption(option.text, option.action);
    }
  }

  function returnToMap(message) {
    const coord = coordTexto(state.col, state.row);
    renderLocation(coord);
    if (message) panel.appendNarrative(message);
  }

  return { renderLocation, returnToMap, showEncounter };
}

function rollD6() {
  return Math.floor(Math.random() * 6) + 1;
}
