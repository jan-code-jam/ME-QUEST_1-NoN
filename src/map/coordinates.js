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


// Returns all adjacent coordinates that exist inside the 27x8 map.
// Odd rows are shifted half a hex to the right (Honeycomb offset: 1).
export function getAdjacentCoordinates(coordinate) {
  const { col, row } = parseCoord(coordinate);
  const rowIsOdd = row % 2 !== 0;
  const candidates = [
    { col: col + 1, row },
    { col: col - 1, row },
    { col: col + (rowIsOdd ? 1 : 0), row: row - 1 },
    { col: col + (rowIsOdd ? 0 : -1), row: row - 1 },
    { col: col + (rowIsOdd ? 1 : 0), row: row + 1 },
    { col: col + (rowIsOdd ? 0 : -1), row: row + 1 },
  ];

  return candidates
    .filter(({ col: nextCol, row: nextRow }) =>
      nextCol >= 0 && nextCol <= 26 && nextRow >= 0 && nextRow <= 7,
    )
    .map(({ col: nextCol, row: nextRow }) => coordTexto(nextCol, nextRow));
}

export function chooseRandomAdjacentCoordinate(coordinate, random = Math.random) {
  const adjacent = getAdjacentCoordinates(coordinate);
  if (adjacent.length === 0) {
    throw new RangeError(`La casilla ${coordinate} no tiene movimientos válidos.`);
  }
  const value = random();
  if (!Number.isFinite(value) || value < 0 || value >= 1) {
    throw new RangeError("La fuente aleatoria debe devolver un número entre 0 (incluido) y 1 (excluido).");
  }
  return adjacent[Math.floor(value * adjacent.length)];
}
