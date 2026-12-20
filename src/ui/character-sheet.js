export function createCharacterSheet(state, itemsById, { onUseHerb, onEatFood }) {
  const tbody = document.getElementById("tbody-habilidades");
  const equipped = document.getElementById("lista-equipado");
  const money = document.getElementById("info-dinero");
  const backpack = document.getElementById("lista-mochila");
  const load = document.getElementById("contador-carga");
  const maxLoad = document.getElementById("max-carga");

  backpack.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-action]");
    if (!button) return;

    const index = Number(button.dataset.index);
    if (button.dataset.action === "use-herb") onUseHerb(index);
    if (button.dataset.action === "eat-food") onEatFood(index);
  });

  function render() {
    tbody.replaceChildren();
    for (const [name, skill] of Object.entries(state.habilidades)) {
      const row = tbody.insertRow();
      const nameCell = row.insertCell();
      const strong = document.createElement("strong");
      strong.textContent = name;
      nameCell.appendChild(strong);

      const bonusCell = row.insertCell();
      bonusCell.className = "num";
      bonusCell.textContent = skill.total > 0 ? `+${skill.total}` : skill.total;

      const detailsCell = row.insertCell();
      detailsCell.textContent = skill.detalle;
      detailsCell.style.color = "#a8987a";
      detailsCell.style.fontSize = "0.8rem";
    }

    equipped.replaceChildren();
    for (const [label, value] of [
      ["Armadura", state.equipado.armadura],
      ["Daga", state.equipado.daga],
      ["Capa", state.equipado.capa],
    ]) {
      const line = document.createElement("div");
      const strong = document.createElement("strong");
      strong.textContent = `${label}: `;
      line.append(strong, document.createTextNode(value));
      equipped.appendChild(line);
    }

    money.textContent = `${state.dinero.plata} piezas de plata, ${state.dinero.cobre} piezas de cobre`;
    maxLoad.textContent = state.f;
    backpack.replaceChildren();

    let totalItems = 0;
    state.mochila.forEach((item, index) => {
      const quantity = item.cantidad || 1;
      const itemDefinition = itemsById.get(item.id);
      if (!itemDefinition) {
        throw new Error(`El objeto "${item.id}" no existe en el catálogo.`);
      }
      if (itemDefinition.ocupa_carga) totalItems += quantity;

      const row = document.createElement("div");
      row.className = "item-fila";
      const label = document.createElement("span");
      label.textContent = `${itemDefinition.nombre}${item.cantidad ? ` (x${item.cantidad})` : ""}`;
      row.appendChild(label);

      if (item.tipo === "curacion" || item.tipo === "comida") {
        const button = document.createElement("button");
        button.className = "btn-mini";
        button.type = "button";
        button.dataset.index = index;
        button.dataset.action = item.tipo === "curacion" ? "use-herb" : "eat-food";
        button.textContent = item.tipo === "curacion" ? "Usar (2d6)" : "Comer";
        row.appendChild(button);
      }

      backpack.appendChild(row);
    });

    load.textContent = totalItems;
  }

  return { render };
}
