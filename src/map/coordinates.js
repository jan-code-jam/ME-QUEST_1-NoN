const ROW_LABELS = ["A", "B", "C", "D", "E", "F", "G", "H"];

export function coordTexto(col, row) {
  return `${27 - col}${ROW_LABELS[row] ?? ""}`;
}
