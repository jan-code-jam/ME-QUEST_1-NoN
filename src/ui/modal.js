let modalOverlay = null;

let openModalCount = 0;
let modalQueue = Promise.resolve();

export function isModalOpen() {
  return openModalCount > 0;
}

function ensureModalDom() {
  if (modalOverlay) return modalOverlay;

  const style = document.createElement("style");
  style.textContent = `
    .meq-modal-backdrop {
      position: fixed;
      inset: 0;
      background: rgba(8, 10, 14, 0.78);
      backdrop-filter: blur(4px);
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 16px;
      z-index: 9999;
      opacity: 0;
      transition: opacity 0.25s ease;
    }
    .meq-modal-backdrop.visible { opacity: 1; }
    .meq-modal-card {
      width: 100%;
      max-width: 460px;
      background: linear-gradient(180deg, #1c1914 0%, #12100c 100%);
      border: 1px solid #c4a96c;
      box-shadow: 0 20px 50px rgba(0, 0, 0, 0.85), inset 0 0 24px rgba(196, 169, 108, 0.08);
      border-radius: 10px;
      padding: 22px 24px;
      color: #f3ead3;
      font-family: Georgia, 'Times New Roman', serif;
    }
    .meq-modal-header {
      display: flex;
      align-items: center;
      gap: 10px;
      border-bottom: 1px solid rgba(196, 169, 108, 0.25);
      padding-bottom: 10px;
      margin-bottom: 14px;
    }
    .meq-modal-icon { font-size: 1.5rem; }
    .meq-modal-title {
      font-size: 1.15rem;
      color: #e6c87a;
      margin: 0;
      letter-spacing: 0.02em;
    }
    .meq-modal-body {
      font-size: 0.98rem;
      line-height: 1.55;
      color: #e5dec9;
      margin-bottom: 20px;
      white-space: pre-line;
    }
    .meq-modal-actions {
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .meq-modal-btn {
      background: rgba(196, 169, 108, 0.14);
      border: 1px solid #c4a96c;
      color: #f5ebd6;
      padding: 10px 14px;
      border-radius: 6px;
      font-family: inherit;
      font-size: 0.95rem;
      cursor: pointer;
      text-align: left;
      transition: background 0.18s ease, transform 0.12s ease;
    }
    .meq-modal-btn:hover {
      background: rgba(196, 169, 108, 0.3);
      transform: translateY(-1px);
    }
    .meq-modal-btn.secondary {
      border-color: rgba(148, 163, 184, 0.4);
      background: rgba(30, 41, 59, 0.45);
      color: #cbd5e1;
    }
  `;
  document.head.appendChild(style);

  modalOverlay = document.createElement("div");
  modalOverlay.className = "meq-modal-backdrop";
  modalOverlay.innerHTML = `
    <div class="meq-modal-card" role="dialog" aria-modal="true">
      <div class="meq-modal-header">
        <span class="meq-modal-icon" id="meqModalIcon"></span>
        <h3 class="meq-modal-title" id="meqModalTitle"></h3>
      </div>
      <div class="meq-modal-body" id="meqModalBody"></div>
      <div class="meq-modal-actions" id="meqModalActions"></div>
    </div>
  `;
  document.body.appendChild(modalOverlay);
  return modalOverlay;
}

export function showModal({
  title,
  body,
  icon = "📜",
  choices = [{ id: "ok", label: "Continuar" }],
}) {
  openModalCount += 1;
  const queued = modalQueue.then(async () => {
    const overlay = ensureModalDom();
    document.getElementById("meqModalIcon").textContent = icon;
    document.getElementById("meqModalTitle").textContent = title;
    document.getElementById("meqModalBody").textContent = body;

    const actionsEl = document.getElementById("meqModalActions");
    actionsEl.innerHTML = "";
    overlay.style.display = "flex";
    requestAnimationFrame(() => overlay.classList.add("visible"));
    return openModal(overlay, actionsEl, choices);
  });
  modalQueue = queued.catch(() => undefined);
  return queued.finally(() => {
    openModalCount = Math.max(0, openModalCount - 1);
  });
}

function openModal(overlay, actionsEl, choices) {
  return new Promise((resolve) => {
    let settled = false;
    choices.forEach((choice) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `meq-modal-btn ${choice.secondary ? "secondary" : ""}`;
      btn.textContent = choice.label;
      btn.addEventListener("click", () => {
        if (settled) return;
        settled = true;
        actionsEl.querySelectorAll("button").forEach((button) => {
          button.disabled = true;
        });
        overlay.classList.remove("visible");
        setTimeout(() => {
          overlay.style.display = "none";
          resolve(choice.id);
        }, 200);
      });
      actionsEl.appendChild(btn);
    });
  });
}
