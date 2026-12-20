export function resolveEnemyVariant(enemy, roll2d6 = rollTwoD6) {
  if (enemy.tipo !== "aleatorio_2d6") return enemy;

  const result = roll2d6();
  const variant = enemy.variantes_2d6.find(
    (candidate) => result >= candidate.min && result <= candidate.max,
  );
  if (!variant) {
    throw new RangeError(`El resultado 2d6=${result} no tiene variante para ${enemy.id}.`);
  }

  return {
    ...enemy,
    ...variant,
    tipo: "fijo",
    resultado_2d6: result,
  };
}

function rollTwoD6() {
  return Math.floor(Math.random() * 6) + 1 + Math.floor(Math.random() * 6) + 1;
}
