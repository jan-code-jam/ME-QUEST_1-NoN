import { startDialogue } from "../dialogue/controller.js";
import { dialogueNpcs } from "../dialogue/npcs/index.js";

const npcId = document.body.dataset.npc;
const npc = dialogueNpcs[npcId];

if (!npc) {
  throw new RangeError(`No hay una configuración de diálogo para "${npcId}".`);
}

startDialogue(npc);
