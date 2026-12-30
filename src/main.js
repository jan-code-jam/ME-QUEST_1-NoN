import { loadGameData } from "./data/load-game-data.js";
import { createGameState } from "./game/state.js";
import { advanceTime, restAtNight } from "./game/time.js";
import { eatRation, useHealingHerb } from "./game/inventory.js";
import { createEncounterController } from "./game/encounters.js";
import { logJournal, logJournalSeparator } from "./game/journal.js";
import { startMapGame } from "./map/map-scene.js";

import { createCharacterSheet } from "./ui/character-sheet.js";
import { createStoryPanel } from "./ui/story-panel.js";
import { showModal } from "./ui/modal.js";

async function startGame() {
  const title = document.getElementById("titulo-seccion");
  const narrative = document.getElementById("texto-narrativo");

  try {
    const data = await loadGameData();
    const state = createGameState();
    let panel;
    let movePlayerTo = () => {
      throw new Error("El mapa todavía no está listo para mover al jugador.");
    };
    
    let setMapNightMode = () => {};

    // Keep this closure inside startGame so it can access the map callback
    // assigned by onReady before the first movement advances campaign time.
    function syncNightFilter(isNight) {
      setMapNightMode(isNight);
    }

    const characterSheet = createCharacterSheet(state, data.itemsById, {
      async onUseHerb(index) {
        const result = useHealingHerb(state, index);
        panel.updateHud();
        characterSheet.render();
        await showModal({ icon: "🌿", title: "Hierba curativa", body: result.message });
        logJournal(state, result.message); 
      },
      async onEatFood(index) {
        const message = eatRation(state, index);
        characterSheet.render();
        await showModal({ icon: "🍞", title: "Provisiones", body: message });
        logJournal(state, message);
      },
    });

    panel = createStoryPanel(state, characterSheet);
    const encounters = createEncounterController({
      state,
      data,
      panel,
      onStateChange() {
        panel.updateHud();
        characterSheet.render();
      },
      onMoveTo(coordinate) {
        movePlayerTo(coordinate);
      },
      async onRandomMove(coordinate, { from, reason }) {
        const location = data.mapByCoord.get(coordinate);
        await movePlayerTo(coordinate);
        const timeStep = handleTimeStep(location?.tiempo ?? 30);
        logJournal(state, `${reason}: ${from} → ${coordinate}.`);
        await timeStep;
        await encounters.enterLocation(coordinate);
      },
      async onAdvanceTime(minutes) {
        //advanceTime(state, minutes);
        await handleTimeStep(minutes);
        //panel.updateHud();
      },
    });

    async function handleTimeStep(minutes) {
      const result = advanceTime(state, minutes);
      syncNightFilter(result.isNight);
      panel.updateHud();
      characterSheet.render();
    
      if (result.justFellNight) {
        logJournalSeparator(state, "Anochece");
        const choice = await showModal({
          icon: "🌙",
          title: "Cae la noche sobre la Tierra Media",
          body: "Son las 20:00 y las sombras cubren los caminos. Los Jinetes Negros acechan en la oscuridad.\n\nSi continuas viajando de noche, el tiempo se triplicará, recibirás 1 punto de daño por hora y tus bonificadores se reducirán a la mitad.",
          choices: [
            { id: "rest", label: "⛺ Acampar y descansar hasta el amanecer (-1 ración)" },
            { id: "continue", label: "🌑 Continuar aventurándose en la noche", secondary: true },
          ],
        });
    
        if (choice === "rest") {
          const restResult = restAtNight(state);
          syncNightFilter(restResult.time.isNight);
          panel.updateHud();
          characterSheet.render();
          logJournal(state, `Acampas y descansas hasta el amanecer. ${restResult.summary}`);
          await showModal({
            icon: "☀️",
            title: `Amanece el Día ${restResult.time.day}`,
            body: `Despiertas con las primeras luces del alba.\n\n${restResult.summary}`,
            choices: [{ id: "ok", label: "Continuar el viaje" }],
          });
        } else {
          state.enActividadNocturna = true;
        }
      }
      if (result.justDawned) {
        await showModal({
          icon: "☀️",
          title: `Amanece el Día ${result.day}`,
          body: state.enActividadNocturna
            ? "Los primeros rayos del sol disipan las sombras, pero sigues exhausto por haber viajado toda la noche sin descansar.\n\nTus bonificadores siguen reducidos a la mitad hasta que acampes."
            : "Amanece un nuevo día sobre la Tierra Media.",
          choices: [{ id: "ok", label: "Continuar el viaje" }],
        });
      }

      // Refresh again after any night/dawn modal: resting can change the
      // campaign clock while the modal is open.
      panel.updateHud();
      characterSheet.render();
    }
    
    panel.updateHud();
    startMapGame({
      state,
      data,
      async onMove(coordinate, location, direction, fromCoordinate) {
        // handleTimeStep advances the campaign clock and refreshes the HUD
        // synchronously before its first possible modal await. Start it first,
        // then update the journal and location immediately instead of waiting
        // for a night-choice modal to close.
        await movePlayerTo(coordinate);
        const timeStep = handleTimeStep(location?.tiempo ?? 30);

        const rumbo = direction ? ` hacia el ${direction}` : "";
        const tramo = fromCoordinate ? ` (${fromCoordinate} -> ${coordinate})` : ` (${coordinate})`;
        const lugar = location?.nombre ? ` · ${location.nombre}` : "";
        const terreno = location?.tipo === "camino" ? " siguiendo el camino" : "";

        logJournal(state, `Viajas${rumbo}${tramo}${lugar}${terreno}.`);
        await encounters.enterLocation(coordinate);
        await timeStep;
        // Keep the HUD synchronized with the final clock value after the
        // travel step and any night/dawn decision have completed.
        panel.updateHud();
      },
      
      onInvalidMove() {
        panel.setNarrative(
          title.textContent,
          "⚠️ Solo puedes moverte a una casilla adyacente.",
        );
      },
      onReady(coordinate, moveTo, setNightMode) {
        movePlayerTo = moveTo;
        setMapNightMode = setNightMode;
        encounters.enterLocation(coordinate);
      },  
    });
  } catch (error) {
    console.error("No se pudo iniciar el juego.", error);
    title.textContent = "No se pudo iniciar el juego";
    narrative.textContent =
      error instanceof Error
        ? `${error.message} Comprueba la conexión y vuelve a cargar la página.`
        : "Comprueba la conexión y vuelve a cargar la página.";
  }

}

startGame();
