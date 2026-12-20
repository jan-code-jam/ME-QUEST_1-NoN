function rollD6(random) {
  return Math.floor(random() * 6) + 1;
}

export function useHealingHerb(state, index, random = Math.random) {
  const item = state.mochila[index];
  if (!item || item.tipo !== "curacion") {
    throw new RangeError("No hay una hierba curativa en esa posición del inventario.");
  }
  if (state.danoSufrido <= 0) {
    return { used: false, message: "No tienes daño sufrido que curar." };
  }

  const healing = rollD6(random) + rollD6(random);
  state.danoSufrido = Math.max(0, state.danoSufrido - healing);
  item.cantidad--;
  if (item.cantidad <= 0) state.mochila.splice(index, 1);

  return {
    used: true,
    message: `Usas una dosis de Athelas (2d6 = ${healing}). Reduces tu daño sufrido en ${healing} puntos.`,
  };
}

export function eatRation(state, index) {
  const item = state.mochila[index];
  if (!item || item.tipo !== "comida") {
    throw new RangeError("No hay una ración de comida en esa posición del inventario.");
  }

  item.cantidad--;
  if (item.cantidad <= 0) state.mochila.splice(index, 1);

  return "Consumes una ración de lembas.";
}
