export function getCampaignTime(state) {
  //const day = Math.floor(state.minutosTotales / 1440) + 1;
  const day = Math.max(Math.floor((state.minutosTotales - 360) / 1440) + 1);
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

/*
export function advanceTime(state, minutes) {
  state.minutosTotales += minutes;
  return getCampaignTime(state);
}*/


export function advanceTime(state, baseMinutes) {
  const before = getCampaignTime(state);
  //const effectiveMinutes = state.enActividadNocturna ? baseMinutes * 3 : baseMinutes;
  let effectiveMinutes = baseMinutes;

  /*
  state.minutosTotales += effectiveMinutes;
  state.minutosDespierto = (state.minutosDespierto ?? 0) + effectiveMinutes;

  // Regla nocturna: 1 punto de daño por cada hora de actividad en la oscuridad
  if (state.enActividadNocturna) {
    const damage = Math.floor(effectiveMinutes / 60);
    if (damage > 0) {
      state.danoSufrido = Math.min(state.resistenciaMax, state.danoSufrido + damage);
    }
  }*/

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

    let nightSpent = 0;
    if (state.enActividadNocturna && before.isNight) {
      nightSpent = Math.min(effectiveMinutes, minsUntilDawn);
    }
    const hourlyDamage = Math.floor(nightSpent / 60);
  }

  state.minutosTotales += effectiveMinutes;
  state.minutosDespierto = (state.minutosDespierto ?? 0) + effectiveMinutes;

  // Regla nocturna: 1 punto de daño por cada hora de actividad en la oscuridad
  /*if (state.enActividadNocturna && before.isNight) {
    const nightPortion = Math.min(
      effectiveMinutes,
      state.minutosTotales % 1440 >= 1200 || state.minutosTotales % 1440 < 360
        ? effectiveMinutes
        : 600
    );
    const damage = Math.floor(nightPortion / 60);
    if (damage > 0) {
      state.danoSufrido = Math.min(state.resistenciaMax, state.danoSufrido + damage);
    }
  }*/



  const after = getCampaignTime(state);
  //const justFellNight = !before.isNight && after.isNight && !state.enActividadNocturna;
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
  //const minutesOfDay = (state.minutosTotales - 360) % 1440;
  //const activityMinutes = Math.max(0, minutesOfDay - (state.minutosInicio ?? 480));

  // Penalización si trasnochó: el nuevo día empieza con (actividad - 780) minutos extra
  /*const carryOver = state.enActividadNocturna ? Math.max(0, activityMinutes - 780) : 0;

  const currentDayIndex = Math.floor(state.minutosTotales / 1440);
  const nextMorningBase = (currentDayIndex + 1) * 1440 + (state.minutosInicio ?? 480);
  state.minutosTotales = nextMorningBase + carryOver;
  state.enActividadNocturna = false;*/

  const carryOver = state.enActividadNocturna
    ? Math.max(0, (state.minutosDespierto ?? 0) - 780)
    : 0;

  const currentJourneyIndex = Math.floor(Math.max(0, state.minutosTotales - 360) / 1440);
  const nextMorningBase = (currentJourneyIndex + 1) * 1440 + (state.minutosInicio ?? 480);

  state.minutosTotales = nextMorningBase + carryOver;
  state.minutosDespierto = 0;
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
