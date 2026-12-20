const ROW_LABELS = ["A", "B", "C", "D", "E", "F", "G", "H"];

export function coordTexto(col, row) {
  return `${27 - col}${ROW_LABELS[row] ?? ""}`;
}

export function parseCoord(coordinate) {
  const match = /^(\d+)([A-H])$/.exec(coordinate);
  if (!match) throw new RangeError(`Coordenada no válida: "${coordinate}".`);

  const col = 27 - Number(match[1]);
  const row = ROW_LABELS.indexOf(match[2]);
  if (col < 0 || col > 26) {
    throw new RangeError(`Coordenada fuera del mapa: "${coordinate}".`);
  }

  return { col, row };
}
