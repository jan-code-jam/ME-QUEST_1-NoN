import { loadGameData } from "./data/load-game-data.js";
import { createGameState } from "./game/state.js";
import { advanceTime } from "./game/time.js";
import { eatRation, useHealingHerb } from "./game/inventory.js";
import { createEncounterController } from "./game/encounters.js";
import { startMapGame } from "./map/map-scene.js";
import { createCharacterSheet } from "./ui/character-sheet.js";
import { createStoryPanel } from "./ui/story-panel.js";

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

    const characterSheet = createCharacterSheet(state, data.itemsById, {
      onUseHerb(index) {
        const result = useHealingHerb(state, index);
        panel.updateHud();
        characterSheet.render();
        window.alert(result.message);
      },
      onEatFood(index) {
        const message = eatRation(state, index);
        characterSheet.render();
        window.alert(`🍞 ${message}`);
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
      onAdvanceTime(minutes) {
        advanceTime(state, minutes);
        panel.updateHud();
      },
    });

    panel.updateHud();
    startMapGame({
      state,
      data,
      onMove(coordinate, location) {
        advanceTime(state, location ? location.tiempo : 30);
        panel.updateHud();
        encounters.renderLocation(coordinate);
      },
      onInvalidMove() {
        panel.setNarrative(
          title.textContent,
          "⚠️ Solo puedes moverte a una casilla adyacente.",
        );
      },
      onReady(coordinate, moveTo) {
        movePlayerTo = moveTo;
        encounters.renderLocation(coordinate);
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
