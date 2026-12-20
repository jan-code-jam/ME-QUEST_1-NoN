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

  for (const [name, value] of Object.entries(data)) {
    if (!Array.isArray(value)) {
      throw new TypeError(`El archivo de datos "${name}" debe contener una lista.`);
    }
  }

  return data;
}
