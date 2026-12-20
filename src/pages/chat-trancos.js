const SPRITES = {
  idle: new URL("../../assets/characters/trancos_idle.png", import.meta.url).href,
  talking: new URL("../../assets/characters/trancos.gif", import.meta.url).href,
};

const tree = {
  start: [
    {
      text: "¿Quién eres y qué sabes sobre mí?",
      reply:
        "En estas tierras me llaman Trancos. Y sé que llevas algo que los Jinetes Negros llevan días rastreando.",
      next: "start",
    },
    {
      text: "No necesito la ayuda de un montaraz.",
      reply:
        "No llegarás vivo ni a la Cima de los Vientos sin mí. Habla bajo; las paredes de Bree tienen oídos.",
      next: "start",
    },
    {
      text: "Háblame de los Jinetes Negros.",
      reply:
        "Son los Nazgûl, espectros del Anillo. No ven como nosotros, pero huelen la sangre viva y sienten el peso que ocultas.",
      next: "start",
    },
    {
      text: "De acuerdo, te escucharé. (Salir)",
      reply:
        "Bien. Prepárate para partir antes del alba. No dormiremos en las habitaciones esta noche.",
      next: null,
      redirect: "index.html",
    },
  ],
};

const portrait = document.getElementById("portrait");
const subtitleBox = document.getElementById("subtitleBox");
const subtitleText = document.getElementById("subtitleText");
const continueHint = document.getElementById("continueHint");
const dialogueMenu = document.getElementById("dialogueMenu");
const fadeOverlay = document.getElementById("fadeOverlay");

let currentBranch = "start";
let pendingRedirect = null;
let typingTimer = null;
let fullMessage = "";
let isTyping = false;

for (const src of Object.values(SPRITES)) {
  const image = new Image();
  image.src = src;
}

function finishTyping() {
  clearInterval(typingTimer);
  subtitleText.textContent = fullMessage;
  isTyping = false;
  setCharacterState("idle");

  if (currentBranch) {
    continueHint.textContent = "Haz clic para responder ▾";
    continueHint.classList.add("visible");
  } else if (pendingRedirect) {
    continueHint.textContent = "Haz clic para continuar ▸";
    continueHint.classList.add("visible");
  }
}

function handleSubtitleClick() {
  if (isTyping) {
    finishTyping();
    return;
  }

  if (pendingRedirect) {
    fadeOverlay.classList.remove("fade-out");
    setTimeout(() => {
      window.location.href = pendingRedirect;
    }, 950);
    return;
  }

  showOptions();
}

function showOptions() {
  if (!currentBranch) return;
  subtitleBox.classList.add("hidden");
  setCharacterState("idle");
  dialogueMenu.replaceChildren();

  for (const option of tree[currentBranch]) {
    const button = document.createElement("button");
    button.className = "option-btn";
    button.type = "button";
    button.textContent = option.text;
    button.addEventListener("click", () => {
      currentBranch = option.next;
      pendingRedirect = option.redirect || null;
      speakLine(option.reply);
    });
    dialogueMenu.appendChild(button);
  }

  dialogueMenu.classList.remove("hidden");
}

function setCharacterState(state) {
  portrait.src =
    state === "talking" ? `${SPRITES.talking}?t=${Date.now()}` : SPRITES.idle;
}

function speakLine(text) {
  dialogueMenu.classList.add("hidden");
  continueHint.classList.remove("visible");
  subtitleText.textContent = "";
  subtitleBox.classList.remove("hidden");
  fullMessage = `«${text}»`;
  isTyping = true;
  let index = 0;

  setCharacterState("talking");
  clearInterval(typingTimer);
  typingTimer = setInterval(() => {
    subtitleText.textContent += fullMessage.charAt(index);
    index++;
    if (index >= fullMessage.length) finishTyping();
  }, 32);
}

subtitleBox.addEventListener("click", handleSubtitleClick);
window.addEventListener("DOMContentLoaded", () => {
  requestAnimationFrame(() => fadeOverlay.classList.add("fade-out"));
  setTimeout(() => {
    speakLine(
      "Llamas mucho la atención para alguien que intenta pasar desapercibido, pequeño hobbit.",
    );
  }, 450);
});
