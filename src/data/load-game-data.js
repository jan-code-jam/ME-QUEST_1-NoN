import { validateGameData } from "./validate-game-data.js";

const dataFiles = {
  map: "../../data/map.json",
  encounters: "../../data/encounters.json",
  enemies: "../../data/enemies.json",
  items: "../../data/items.json",
  shops: "../../data/shops.json",
};

async function loadJson(path) {
  const url = new URL(path, import.meta.url);
  const response = await fetch(url);

  if (!response.ok) {
    throw new Error(`No se pudo cargar ${url.pathname}: HTTP ${response.status}`);
  }

  return response.json();
}

export async function loadGameData() {
  const entries = await Promise.all(
    Object.entries(dataFiles).map(async ([name, path]) => [
      name,
      await loadJson(path),
    ]),
  );
  const data = Object.fromEntries(entries);
  const { indexes, warnings } = validateGameData(data);
  for (const warning of warnings) {
    console.warn(`[Datos del juego] ${warning}`);
  }

  return { ...data, ...indexes };
}
