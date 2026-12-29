import { getCampaignTime } from "./time.js";

export function logJournal(state, text) {
  if (!Array.isArray(state.diario)) {
    state.diario = [];
  }

  const time = getCampaignTime(state);
  const hh = String(time.hours).padStart(2, "0");
  const mm = String(time.minutes).padStart(2, "0");

  state.diario.push({
    day: time.day,
    timeStr: `${hh}:${mm}`,
    text,
  });

  renderJournal(state);
}

export function renderJournal(state) {
  // Journal state is also updated in Node-based tests and non-DOM contexts.
  if (typeof document === "undefined") return;
  const container = document.getElementById("lista-diario");
  if (!container) return;

  if (!state.diario || state.diario.length === 0) {
    container.innerHTML = `<p class="diario-vacio">Aún no hay anotaciones en tu diario.</p>`;
    return;
  }

  let html = "";
  let lastDay = null;

  state.diario.forEach((entry) => {
    if (entry.day !== lastDay) {
      html += `<div class="diario-separador">-------- Día ${entry.day} --------</div>`;
      lastDay = entry.day;
    }
    html += `<div class="diario-entrada"><span class="diario-hora">[${entry.timeStr}]</span> ${entry.text}</div>`;
  });

  container.innerHTML = html;
}
