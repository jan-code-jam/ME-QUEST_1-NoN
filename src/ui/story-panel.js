import { getCampaignTime } from "../game/time.js";
import { renderJournal } from "../game/journal.js";
import { showModal } from "./modal.js";

export function createStoryPanel(state, characterSheet) {
  let optionActions = [];
  
/*
  const storyView = document.getElementById("vista-historia");
  const characterView = document.getElementById("vista-ficha");
  const storyTab = document.getElementById("btn-tab-historia");
  const characterTab = document.getElementById("btn-tab-ficha");
  const title = document.getElementById("titulo-seccion");
  const narrative = document.getElementById("texto-narrativo");
  const options = document.getElementById("contenedor-opciones");
  const combatLog = document.getElementById("log-combate");
  let optionActions = [];

  storyTab.addEventListener("click", () => setTab("historia"));
  characterTab.addEventListener("click", () => setTab("ficha"));

  function setTab(tab) {
    const isStory = tab === "historia";
    storyView.style.display = isStory ? "block" : "none";
    characterView.style.display = isStory ? "none" : "block";
    storyTab.classList.toggle("activo", isStory);
    characterTab.classList.toggle("activo", !isStory);
    storyTab.setAttribute("aria-selected", String(isStory));
    characterTab.setAttribute("aria-selected", String(!isStory));
    if (!isStory) characterSheet.render();
  }*/

 const tabs = {
    diario: {
      view: document.getElementById("vista-diario"),
      btn: document.getElementById("btn-tab-diario"),
      onActivate: () => renderJournal(state),
    },
    historia: {
      view: document.getElementById("vista-historia"),
      btn: document.getElementById("btn-tab-historia"),
    },
    ficha: {
      view: document.getElementById("vista-ficha"),
      btn: document.getElementById("btn-tab-ficha"),
      onActivate: () => characterSheet.render(),
    },
  };

  const title = document.getElementById("titulo-seccion");
  const narrative = document.getElementById("texto-narrativo");
  const options = document.getElementById("contenedor-opciones");
  const combatLog = document.getElementById("log-combate");

  Object.entries(tabs).forEach(([key, { btn }]) => {
    btn?.addEventListener("click", () => setTab(key));
  });

  function setTab(activeTab) {
    Object.entries(tabs).forEach(([key, { view, btn, onActivate }]) => {
      const isActive = key === activeTab;
      if (view) view.style.display = isActive ? "block" : "none";
      if (btn) {
        btn.classList.toggle("activo", isActive);
        btn.setAttribute("aria-selected", String(isActive));
      }
      if (isActive && onActivate) {
        onActivate();
      }
    });
  }

  function updateHud() {
    const currentResistance = Math.max(
      0,
      state.resistenciaMax - state.danoSufrido,
    );
    document.getElementById("stat-pv").textContent =
      `${currentResistance}/${state.resistenciaMax}`;
    document.getElementById("stat-exp").textContent = state.exp;

    const time = getCampaignTime(state);
    state.dias = time.day;
    document.getElementById("stat-hora").textContent =
      `${String(time.hours).padStart(2, "0")}:${String(time.minutes).padStart(2, "0")} (${time.isNight ? "Noche" : "Día"} ${time.day} · ${time.isNight ? "🌙" : "☀️"})`;
  }

  function setNarrative(sectionTitle, text) {
    title.textContent = sectionTitle;
    narrative.textContent = text;
  }

  function clearOptions() {
    options.replaceChildren();
    optionActions = [];
  }

  function addOption(label, onClick) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = label;
    button.addEventListener("click", onClick);
    options.appendChild(button);
    optionActions.push({ label, onClick });
  }

  async function presentModal({ icon = "📜" } = {}) {
    const choices = optionActions.length
      ? optionActions.map((option, index) => ({ id: String(index), label: option.label }))
      : [{ id: "continue", label: "Continuar" }];
    const selected = await showModal({
      title: title.textContent,
      body: [narrative.textContent, combatLog.textContent].filter(Boolean).join("\n\n"),
      icon,
      choices,
    });
    const option = optionActions[Number(selected)];
    if (option) await option.onClick();
  }

  function setCombatLog(text = "") {
    combatLog.textContent = text;
    combatLog.style.display = text ? "block" : "none";
  }

  function appendNarrative(text) {
    narrative.textContent = `${narrative.textContent}\n\n${text}`;
  }

  return {
    addOption,
    appendNarrative,
    clearOptions,
    setCombatLog,
    setNarrative,
    presentModal,
    setTab,
    updateHud,
  };
}
