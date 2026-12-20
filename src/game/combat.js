export function resolveCombatRound(state, enemy, random = Math.random) {
  const attackRoll = Math.floor(random() * 100) + 1;
  const result = attackRoll + state.pa - enemy.pd;
  const damage = Math.floor((result - 50) / 2);
  const log = `Tirada: ${attackRoll} + ${state.pa} (PA) - ${enemy.pd} (PD) = ${result}. `;

  if (result >= 100) {
    state.exp += enemy.exp;
    return {
      outcome: "victory",
      log: `${log}¡Crítico letal! Derribas al ${enemy.nombre} de un solo tajo.`,
      message: `Has vencido al ${enemy.nombre}.`,
    };
  }

  if (result >= 60) {
    if (damage >= enemy.pr) {
      state.exp += enemy.exp;
      return {
        outcome: "victory",
        log: `${log}Derribas al ${enemy.nombre} (${damage} PV).`,
        message: `Has vencido al ${enemy.nombre}.`,
      };
    }

    return {
      outcome: "escape",
      log: `${log}Hieres al ${enemy.nombre} (${damage} PV) y huye malherido.`,
      message: `El ${enemy.nombre} escapa tras recibir tu golpe.`,
    };
  }

  const enemyBonus = Number.isFinite(enemy.pacc)
    ? Math.floor((enemy.pacc - state.pd) / 10)
    : 0;
  const damageReceived = Math.max(
    1,
    Math.floor(random() * 8) + 4 + enemyBonus,
  );
  state.danoSufrido = Math.min(
    state.resistenciaMax,
    state.danoSufrido + damageReceived,
  );

  return {
    outcome: state.danoSufrido >= state.resistenciaMax ? "defeat" : "continue",
    log: `${log}¡Fallas! El ${enemy.nombre} te hiere por ${damageReceived} PV.`,
    message:
      state.danoSufrido >= state.resistenciaMax
        ? `Has caído ante ${enemy.nombre}.`
        : "",
  };
}
