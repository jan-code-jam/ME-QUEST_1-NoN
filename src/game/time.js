import { logJournal } from "./journal.js";

export function getCampaignTime(state) {
  const day = Math.floor(Math.max(0, state.minutosTotales - 360) / 1440) + 1;
  const minutesOfDay = state.minutosTotales % 1440;
  const hours = Math.floor(minutesOfDay / 60);
  const minutes = minutesOfDay % 60;

  return {
    day,
    hours,
    minutes,
    isNight: hours >= 20 || hours < 6,
  };
}

export function advanceTime(state, baseMinutes) {
  const before = getCampaignTime(state);
  let effectiveMinutes = baseMinutes;

  if (state.enActividadNocturna && before.isNight) {
    const minutesOfDay = state.minutosTotales % 1440;
    // Minutos restantes hasta las 06:00 (360 min)
    const minsUntilDawn =
      minutesOfDay >= 1200 ? 1440 - minutesOfDay + 360 : 360 - minutesOfDay;

    const maxBaseAtNight = Math.floor(minsUntilDawn / 3);

    if (baseMinutes <= maxBaseAtNight) {
      effectiveMinutes = baseMinutes * 3;
    } else {
      const remainingDayBase = baseMinutes - maxBaseAtNight;
      effectiveMinutes = minsUntilDawn + remainingDayBase;
    }

    const nightSpent = Math.min(effectiveMinutes, minsUntilDawn);
    const accumulatedNightMinutes =
      (state.minutosNocturnosAcumulados ?? 0) + nightSpent;
    const hourlyDamage = Math.floor(accumulatedNightMinutes / 60);
    state.minutosNocturnosAcumulados = accumulatedNightMinutes % 60;
    if (hourlyDamage > 0) {
      state.danoSufrido = Math.min(state.resistenciaMax, state.danoSufrido + hourlyDamage);
      logJournal(state, `Recibes ${hourlyDamage} punto(s) de daño por viajar en la oscuridad.`);
    }
  }

  state.minutosTotales += effectiveMinutes;
  state.minutosDespierto = (state.minutosDespierto ?? 0) + effectiveMinutes;

  // Regla nocturna: 1 punto de daño por cada hora de actividad en la oscuridad

  const after = getCampaignTime(state);
  const justFellNight = !before.isNight && after.isNight;
  const justDawned = before.isNight && !after.isNight;

  return {
    ...after,
    effectiveMinutes,
    justFellNight,
    justDawned,
  };
}

export function restAtNight(state) {
  // El día de actividad comienza a las 08:00; el umbral nocturno acordado son 720 min.
  // Si se descansa tras seguir de noche, el exceso sobre esos 720 min pasa al día siguiente.
  const carryOver = state.enActividadNocturna
    ? Math.max(0, (state.minutosDespierto ?? 0) - 720)
    : 0;

  const currentJourneyIndex = Math.floor(Math.max(0, state.minutosTotales - 360) / 1440);
  const nextMorningBase = (currentJourneyIndex + 1) * 1440 + (state.minutosInicio ?? 480);

  state.minutosTotales = nextMorningBase + carryOver;
  state.minutosDespierto = 0;
  state.minutosNocturnosAcumulados = 0;
  state.enActividadNocturna = false;

  // Consumo de ración/comida según las reglas del manual
  const foodIndex = state.mochila.findIndex(
    (item) => item.tipo === "comida" && item.cantidad > 0
  );

  let summary = "";
  if (foodIndex !== -1) {
    state.mochila[foodIndex].cantidad -= 1;
    if (state.mochila[foodIndex].cantidad <= 0) {
      state.mochila.splice(foodIndex, 1);
    }
    const healed = Math.min(15, state.danoSufrido);
    state.danoSufrido -= healed;
    summary = `Consumes 1 ración de viaje y recuperas ${healed} puntos de Resistencia.`;
  } else {
    state.danoSufrido = Math.min(state.resistenciaMax, state.danoSufrido + 5);
    summary = "No te quedan provisiones: pasas la noche con hambre y sufres +5 de daño.";
  }

  return {
    time: getCampaignTime(state),
    summary,
  };
}
