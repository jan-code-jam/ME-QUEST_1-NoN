export function getCampaignTime(state) {
  const day = Math.floor(state.minutosTotales / 1440) + 1;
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

export function advanceTime(state, minutes) {
  state.minutosTotales += minutes;
  return getCampaignTime(state);
}
