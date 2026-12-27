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

export function getHexDirection(fromCoord, toCoord) {
  const from = typeof fromCoord === "string" ? parseCoord(fromCoord) : fromCoord;
  const to = typeof toCoord === "string" ? parseCoord(toCoord) : toCoord;

  // Honeycomb pointy-top con offset: 1 (filas impares desplazadas +0.5 a la derecha)
  const x1 = from.col + (from.row % 2 !== 0 ? 0.5 : 0);
  const y1 = from.row * 0.866;
  const x2 = to.col + (to.row % 2 !== 0 ? 0.5 : 0);
  const y2 = to.row * 0.866;

  const dx = x2 - x1;
  const dy = y2 - y1;

  if (Math.abs(dy) < 0.2) return dx > 0 ? "E" : "O";
  if (dy < 0) return dx >= 0 ? "NE" : "NO";
  return dx >= 0 ? "SE" : "SO";
}
