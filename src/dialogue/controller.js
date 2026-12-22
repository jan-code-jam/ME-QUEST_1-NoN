const SELECTION_DURATION = 1250;
const MENU_TRANSITION_DURATION = 180;
const INTRO_DELAY = 450;

export function startDialogue(npc) {
  const portrait = document.getElementById("portrait");
  const npcName = document.getElementById("npcName");
  const subtitleBox = document.getElementById("subtitleBox");
  const subtitleText = document.getElementById("subtitleText");
  const continueHint = document.getElementById("continueHint");
  const dialogueMenu = document.getElementById("dialogueMenu");
  const fadeOverlay = document.getElementById("fadeOverlay");

  npcName.textContent = npc.name;
  portrait.alt = `${npc.name} en El Poney Pisador`;

  let currentBranch = "start";
  let pendingRedirect = null;
  let typingTimer = null;
  let fullMessage = "";
  let isTyping = false;
  let isTalking = false;
  let talkingPortraitRequested = false;

  const talkingPortrait = npc.talkingPortrait ? new Image() : null;
  if (talkingPortrait) {
    talkingPortrait.fetchPriority = "low";
    talkingPortrait.addEventListener("load", () => {
      if (isTalking) portrait.src = npc.talkingPortrait;
    });
  }

  portrait.addEventListener(
    "load",
    () => portrait.classList.add("loaded"),
    { once: true },
  );
  portrait.src = npc.portrait;

  function preloadTalkingPortrait() {
    if (!talkingPortrait || talkingPortraitRequested) return;
    talkingPortraitRequested = true;
    talkingPortrait.src = npc.talkingPortrait;
  }

  function setCharacterState(state) {
    isTalking = state === "talking";
    if (!isTalking || !talkingPortrait) {
      portrait.src = npc.portrait;
      return;
    }

    if (talkingPortrait.complete && talkingPortrait.naturalWidth > 0) {
      portrait.src = npc.talkingPortrait;
    }
  }

  function finishTyping() {
    clearInterval(typingTimer);
    subtitleText.textContent = fullMessage;
    isTyping = false;
    setCharacterState("idle");
    preloadTalkingPortrait();

    if (currentBranch) {
      continueHint.textContent = "Haz clic para responder ▾";
      continueHint.classList.add("visible");
    } else if (pendingRedirect) {
      continueHint.textContent = "Haz clic para continuar ▸";
      continueHint.classList.add("visible");
    }
  }

  function hideOptions() {
    dialogueMenu.classList.remove("visible");
  }

  function speakLine(text) {
    hideOptions();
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

  function selectOption(button, option) {
    if (button.classList.contains("selected")) return;
    button.classList.add("selected");
    for (const sibling of dialogueMenu.querySelectorAll(".option-btn")) {
      if (sibling !== button) sibling.classList.add("dimmed");
    }

    currentBranch = option.next;
    pendingRedirect = option.redirect || null;

    setTimeout(hideOptions, SELECTION_DURATION);
    setTimeout(
      () => speakLine(option.reply),
      SELECTION_DURATION + MENU_TRANSITION_DURATION,
    );
  }

  function showOptions() {
    const options = npc.branches[currentBranch];
    if (!options) {
      throw new RangeError(
        `El diálogo de ${npc.name} no contiene la rama "${currentBranch}".`,
      );
    }

    subtitleBox.classList.add("hidden");
    setCharacterState("idle");
    dialogueMenu.replaceChildren();

    for (const option of options) {
      const button = document.createElement("button");
      button.className = "option-btn";
      button.type = "button";
      button.textContent = option.text;
      button.addEventListener("click", () => selectOption(button, option));
      dialogueMenu.appendChild(button);
    }

    requestAnimationFrame(() => dialogueMenu.classList.add("visible"));
  }

  subtitleBox.addEventListener("click", handleSubtitleClick);
  window.addEventListener("DOMContentLoaded", () => {
    requestAnimationFrame(() => fadeOverlay.classList.add("fade-out"));
    setTimeout(() => speakLine(npc.introduction), INTRO_DELAY);
  });
}
