import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { resolveCombatRound } from "../src/game/combat.js";
import { createEncounterController } from "../src/game/encounters.js";
import { resolveEnemyVariant } from "../src/game/enemies.js";
import { eatRation, useHealingHerb } from "../src/game/inventory.js";
import { createGameState } from "../src/game/state.js";
import { advanceTime, getCampaignTime } from "../src/game/time.js";
import { coordTexto } from "../src/map/coordinates.js";
import { logJournal, logJournalSeparator } from "../src/game/journal.js";
import { validateGameData } from "../src/data/validate-game-data.js";
import { getDialogueUrl } from "../src/game/encounters.js";
import { evaluateCondition } from "../src/game/conditions.js";

test("Bree dialogue destinations map to their close-up pages", () => {
  assert.equal(getDialogueUrl("dialogue_trancos"), "chat_trancos.html");
  assert.equal(getDialogueUrl("dialogue_cebadilla"), "chat_cebadilla.html");
  assert.equal(getDialogueUrl("446"), null);
});

test("campaign clock handles midnight and day changes", () => {
  assert.deepEqual(
    getCampaignTime({ minutosTotales: 480 }),
    { day: 1, hours: 8, minutes: 0, isNight: false },
  );
  // The campaign day starts at 06:00, so midnight is still day 1.
  assert.deepEqual(
    getCampaignTime({ minutosTotales: 1440 }),
    { day: 1, hours: 0, minutes: 0, isNight: true },
  );
  assert.deepEqual(
    getCampaignTime({ minutosTotales: 1800 }),
    { day: 2, hours: 6, minutes: 0, isNight: false },
  );
});

test("map coordinates use the game's column and row labels", () => {
  assert.equal(coordTexto(26, 3), "1D");
  assert.equal(coordTexto(0, 7), "27H");
});

test("journal records nightfall as a visual separator", () => {
  const state = { minutosTotales: 20 * 60, diario: [] };
  logJournalSeparator(state, "Anochece");

  assert.equal(state.diario.length, 1);
  assert.equal(state.diario[0].type, "separator");
  assert.equal(state.diario[0].text, "Anochece");
  assert.equal(state.diario[0].timeStr, "20:00");
});

test("healing herbs restore damage and are consumed", () => {
  const state = {
    danoSufrido: 8,
    mochila: [{ tipo: "curacion", cantidad: 1 }],
  };
  const result = useHealingHerb(state, 0, () => 0.99);

  assert.equal(result.used, true);
  assert.equal(state.danoSufrido, 0);
  assert.equal(state.mochila.length, 0);
});

test("rations are removed when the last one is eaten", () => {
  const state = { mochila: [{ tipo: "comida", cantidad: 1 }] };
  eatRation(state, 0);
  assert.equal(state.mochila.length, 0);
});

test("combat outcomes update experience and damage", () => {
  const state = {
    pa: 100,
    pd: 10,
    resistenciaMax: 40,
    danoSufrido: 0,
    exp: 0,
  };
  const result = resolveCombatRound(
    state,
    { nombre: "Oso", pd: 0, pacc: 0, pr: 10, exp: 2 },
    () => 0.99,
  );

  assert.equal(result.outcome, "victory");
  assert.equal(state.exp, 2);
});

async function loadRepositoryGameData() {
  const files = {
    map: "map.json",
    encounters: "encounters.json",
    enemies: "enemies.json",
    items: "items.json",
    shops: "shops.json",
  };
  const entries = await Promise.all(
    Object.entries(files).map(async ([name, filename]) => [
      name,
      JSON.parse(
        await readFile(new URL(`../data/${filename}`, import.meta.url), "utf8"),
      ),
    ]),
  );
  return Object.fromEntries(entries);
}

test("Wight and tumulario profiles keep their encounter-specific combat stats", async () => {
  const data = await loadRepositoryGameData();
  const byId = new Map(data.enemies.map((enemy) => [enemy.id, enemy]));
  const encounter224 = data.encounters.find((encounter) => encounter.id === "224");

  assert.deepEqual(
    [byId.get("tumulario_wight").pacc, byId.get("tumulario_wight").pd, byId.get("tumulario_wight").pr],
    [6, 4, 45],
  );
  assert.equal(byId.get("tumulario_wight").exp, 0);
  assert.deepEqual(
    [byId.get("wight_invisible_224").pacc, byId.get("wight_invisible_224").pd, byId.get("wight_invisible_224").pr],
    [2, 2, 29],
  );
  assert.equal(byId.get("wight_invisible_224").exp, 0);
  assert.equal(encounter224.combate.enemigo_id, "wight_invisible_224");
  assert.equal(byId.get("wight_invisible_224").nombre, "Tumulario invisible");
  assert.equal(encounter224.titulo, "El Tumulario invisible en la tumba");
  assert.match(encounter224.texto, /Tumulario invisible/);
  assert.doesNotMatch(encounter224.texto, /Wight/i);
  assert.deepEqual(
    [byId.get("wight_129").nombre, byId.get("wight_135").nombre],
    ["Tumulario", "Tumulario"],
  );
  assert.equal(encounter224.instrucciones_originales.includes("Wight"), true);

  assert.deepEqual(
    byId.get("wight_129").variantes_2d6.map(({ min, max, pacc, pd, pr }) => [min, max, pacc, pd, pr]),
    [[2, 3, 3, 1, 42], [4, 7, 2, 2, 34], [8, 11, 1, 3, 23], [12, 12, 0, 0, 0]],
  );
  assert.deepEqual(
    byId.get("wight_135").variantes_2d6.map(({ min, max, pacc, pd, pr }) => [min, max, pacc, pd, pr]),
    [[2, 4, 4, 0, 38], [5, 8, 3, 1, 33], [9, 11, 2, 1, 29], [12, 12, 0, 0, 0]],
  );
});

function createPanelSpy() {
  const panel = {
    options: [],
    modals: [],
    title: "",
    narrative: "",
    addOption(text, action) {
      this.options.push({ text, action });
    },
    appendNarrative(text) {
      this.narrative += `\n${text}`;
    },
    clearOptions() {
      this.options = [];
    },
    setCombatLog() {},
    setNarrative(title, narrative) {
      this.title = title;
      this.narrative = narrative;
    },
    updateHud() {},
    async presentModal({ icon } = {}) {
      this.modals.push({ icon, title: this.title, narrative: this.narrative, options: [...this.options] });
    },
  };
  return panel;
}

test("repository data has valid cross-file references", async () => {
  const data = await loadRepositoryGameData();
  const { indexes, warnings } = validateGameData(data);
  const initialState = createGameState();

  assert.equal(indexes.encountersById.get("446").tienda.tienda_id, "tienda_446");
  assert(indexes.itemsById.has("pipa"));
  assert(initialState.mochila.every((item) => indexes.itemsById.has(item.id)));
  assert(Array.isArray(warnings));
  assert(warnings.every((warning) => warning.includes("aún no está")));
});

test("data validation rejects references to missing shop items", async () => {
  const data = await loadRepositoryGameData();
  data.shops[0].inventario[0].objeto_id = "objeto_inexistente";

  assert.throws(
    () => validateGameData(data),
    /referencia al objeto inexistente "objeto_inexistente"/,
  );
});

test("random enemy variants are resolved from a 2d6 result", async () => {
  const data = await loadRepositoryGameData();
  const enemy = data.enemies.find((entry) => entry.id === "orco_197");
  const variant = resolveEnemyVariant(enemy, () => 12);

  assert.equal(variant.pr, 0);
  assert.equal(variant.resultado_2d6, 12);
  assert.match(variant.nombre, /inconsciente/);
});

test("time-limit encounters select by campaign minutes without rolling", async () => {
  const rawData = await loadRepositoryGameData();
  const { indexes } = validateGameData(rawData);
  const state = createGameState();
  state.minutosTotales = state.minutosInicio + 4000;
  const panel = createPanelSpy();
  const controller = createEncounterController({
    state,
    panel,
    data: { ...rawData, ...indexes },
    onAdvanceTime(minutes) {
      state.minutosTotales += minutes;
    },
  });

  await controller.showEncounter("tiempo_27H");
  assert.equal(panel.options[0].text, "⏳ Comprobar el tiempo transcurrido");
  await panel.options[0].action();

  assert.equal(panel.title, indexes.encountersById.get("175").titulo);
});

test("encounter rewards use catalog IDs and are applied only once", async () => {
  const rawData = await loadRepositoryGameData();
  const { indexes } = validateGameData(rawData);
  const state = createGameState();
  const panel = createPanelSpy();
  const controller = createEncounterController({
    state,
    panel,
    data: { ...rawData, ...indexes },
    onAdvanceTime() {},
  });

  await controller.showEncounter("134");
  panel.options[0].action();
  await controller.showEncounter("134");
  panel.options[0].action();

  assert.equal(state.exp, 2);
  assert.equal(state.mochila.filter((item) => item.id === "pipa").length, 1);
});


test("night travel carries partial hours across actions", async () => {
  const { advanceTime } = await import("../src/game/time.js");
  const state = {
    minutosTotales: 1200,
    minutosDespierto: 0,
    minutosNocturnosAcumulados: 0,
    enActividadNocturna: true,
    danoSufrido: 0,
    resistenciaMax: 40,
  };

  advanceTime(state, 10); // 30 effective night minutes
  assert.equal(state.danoSufrido, 0);
  assert.equal(state.minutosNocturnosAcumulados, 30);

  advanceTime(state, 10); // another 30 effective night minutes
  assert.equal(state.danoSufrido, 1);
  assert.equal(state.minutosNocturnosAcumulados, 0);
});

test("rest clears the accumulated partial night hour", async () => {
  const { restAtNight } = await import("../src/game/time.js");
  const state = {
    minutosTotales: 1320,
    minutosInicio: 480,
    minutosDespierto: 840,
    minutosNocturnosAcumulados: 35,
    enActividadNocturna: true,
    danoSufrido: 0,
    resistenciaMax: 40,
    mochila: [{ tipo: "comida", cantidad: 1 }],
  };

  const result = restAtNight(state);
  assert.equal(state.minutosNocturnosAcumulados, 0);
  assert.equal(state.enActividadNocturna, false);
  // 840 min despierto menos el umbral acordado de 720 = 120 min de exceso.
  assert.equal(result.time.hours, 10);
  assert.equal(result.time.minutes, 0);
});


test("encounter waits for its time step before showing its options", async () => {
  const rawData = await loadRepositoryGameData();
  const { indexes } = validateGameData(rawData);
  const state = createGameState();
  const panel = createPanelSpy();
  let finishTimeStep;
  const timeStep = new Promise((resolve) => {
    finishTimeStep = resolve;
  });
  const controller = createEncounterController({
    state,
    panel,
    data: { ...rawData, ...indexes },
    onAdvanceTime() {
      return timeStep;
    },
  });

  const opening = controller.showEncounter("134");
  assert.equal(panel.title, "");
  finishTimeStep();
  await opening;
  assert.equal(panel.title, indexes.encountersById.get("134").titulo);
  assert(panel.options.length > 0);
});

test("legacy combat victory does not require a JSON encounter object", async () => {
  const state = createGameState();
  const panel = createPanelSpy();
  const controller = createEncounterController({
    state,
    panel,
    data: { mapByCoord: new Map(), encountersById: new Map() },
    onAdvanceTime() {},
  });

  const originalRandom = Math.random;
  try {
    Math.random = () => 0.99;
    await controller.showEncounter("sec_patrulla");
    assert.doesNotThrow(() => panel.options[0].action());
  } finally {
    Math.random = originalRandom;
  }
});


test("travel crossing 20:00 triggers night once and applies night travel rules afterwards", () => {
  const state = {
    minutosTotales: 19 * 60 + 50, // 19:50
    minutosDespierto: 0,
    minutosNocturnosAcumulados: 0,
    enActividadNocturna: false,
    danoSufrido: 0,
    resistenciaMax: 40,
  };

  // A 20-minute move crosses the 20:00 boundary without being retroactively
  // charged as night travel: the player must first choose to continue at night.
  const crossing = advanceTime(state, 20);
  assert.equal(state.minutosTotales, 20 * 60 + 10);
  assert.equal(crossing.hours, 20);
  assert.equal(crossing.minutes, 10);
  assert.equal(crossing.isNight, true);
  assert.equal(crossing.effectiveMinutes, 20);
  assert.equal(crossing.justFellNight, true);
  assert.equal(crossing.justDawned, false);
  assert.equal(state.danoSufrido, 0);
  assert.equal(state.enActividadNocturna, false);

  // Simulate choosing "continue travelling at night" in the 20:00 prompt.
  state.enActividadNocturna = true;
  const nightMove = advanceTime(state, 20);

  // Night travel triples elapsed time and one full hour causes one damage.
  assert.equal(nightMove.effectiveMinutes, 60);
  assert.equal(state.minutosTotales, 21 * 60 + 10);
  assert.equal(nightMove.hours, 21);
  assert.equal(nightMove.minutes, 10);
  assert.equal(nightMove.isNight, true);
  assert.equal(nightMove.justFellNight, false);
  assert.equal(state.danoSufrido, 1);
  assert.equal(state.minutosNocturnosAcumulados, 0);
});


test("encounter 357 ends the mission when repeated damage exceeds resistance", async () => {
  const rawData = await loadRepositoryGameData();
  const { indexes } = validateGameData(rawData);
  const state = createGameState();
  state.danoSufrido = 39;
  const panel = createPanelSpy();
  const controller = createEncounterController({
    state, panel, data: { ...rawData, ...indexes }, random: () => 0, onAdvanceTime() {},
  });
  await controller.showEncounter("357");
  await panel.options[0].action();
  assert.equal(state.danoSufrido, 42);
  assert.equal(panel.title, indexes.encountersById.get("337").titulo);
});

test("encounter 364 adds damage again when the roll repeats", async () => {
  const rawData = await loadRepositoryGameData();
  const { indexes } = validateGameData(rawData);
  const state = createGameState();
  const panel = createPanelSpy();
  const values = [0.4, 0.4, 0.99, 0.99];
  const controller = createEncounterController({
    state, panel, data: { ...rawData, ...indexes },
    random: () => values.shift() ?? 0, onAdvanceTime() {},
  });
  await controller.showEncounter("364");
  await panel.options[0].action();
  assert.equal(state.danoSufrido, 6);
  assert.equal(panel.title, indexes.encountersById.get("386").titulo);
});
test("encounter 308 adds damage on repeated rolls before reaching its outcome", async () => {
  const rawData = await loadRepositoryGameData();
  const { indexes } = validateGameData(rawData);
  const state = createGameState();
  const panel = createPanelSpy();
  const values = [0.4, 0.4, 0, 0];
  const controller = createEncounterController({
    state, panel, data: { ...rawData, ...indexes },
    random: () => values.shift() ?? 0, onAdvanceTime() {},
  });
  await controller.showEncounter("308");
  await panel.options[0].action();
  assert.equal(state.danoSufrido, 1);
  assert.equal(state.exp, 2);
  assert.equal(panel.title, indexes.encountersById.get("277").titulo);
});
test("encounter 253 recovers belongings according to its 2d6 result", async () => {
  const rawData = await loadRepositoryGameData();
  const { indexes } = validateGameData(rawData);

  async function play(random) {
    const state = createGameState();
    state.mochila = [
      { id: "espada", tipo: "arma" },
      { id: "lembas", tipo: "comida", cantidad: 5 },
      { id: "hierba_curativa", tipo: "curacion", cantidad: 2 },
      { id: "mapa", tipo: "especial" },
    ];
    state.equipado = { armadura: "Cota de Malla", capa: "Capa de viaje", daga: "Daga plateada (de Trancos)", bolsa: "Cinturón con bolsa" };
    state.dinero = { plata: 3, cobre: 12 };
    const panel = createPanelSpy();
    let moved = false;
    const controller = createEncounterController({
      state, panel, data: { ...rawData, ...indexes }, random, onAdvanceTime() {},
      async onRandomMove() { moved = true; },
    });
    await controller.showEncounter("253");
    assert.equal(state.mochila.length, 0);
    await panel.options[0].action();
    assert.equal(moved, true);
    assert.equal(state.exp, 4);
    return state;
  }

  const low = await play(() => 0);
  assert.deepEqual(low.mochila, [{ id: "lembas", tipo: "comida", cantidad: 2 }]);
  assert.equal(low.equipado.bolsa, "Cinturón con bolsa");
  assert.equal(low.equipado.daga, "Daga plateada (de Trancos)");
  assert.equal(low.equipado.armadura, "Ninguna");
  assert.equal(low.dinero.plata, 0);

  const middle = await play(() => 0.5);
  assert.deepEqual(middle.mochila, [
    { id: "lembas", tipo: "comida", cantidad: 3 },
    { id: "espada", tipo: "arma", cantidad: 1 },
  ]);
  assert.equal(middle.equipado.bolsa, "Cinturón con bolsa");
  assert.equal(middle.equipado.daga, "Daga plateada (de Trancos)");

  const high = await play(() => 0.99);
  assert.equal(high.mochila.length, 4);
  assert.equal(high.mochila.find(item => item.id === "lembas").cantidad, 5);
  assert.equal(high.equipado.armadura, "Cota de Malla");
  assert.equal(high.equipado.capa, "Capa de viaje");
  assert.equal(high.dinero.plata, 3);
  assert.equal(high.dinero.cobre, 12);
});
test("damage-roll encounters apply 2d6 damage before showing their choices", async () => {
  const rawData = await loadRepositoryGameData();
  const { indexes } = validateGameData(rawData);
  const state = createGameState();
  const panel = createPanelSpy();
  const controller = createEncounterController({
    state, panel, data: { ...rawData, ...indexes }, random: () => 0, onAdvanceTime() {},
  });
  await controller.showEncounter("268");
  panel.options[0].action();
  assert.equal(state.danoSufrido, 2);
  assert.match(panel.narrative, /Recibes 2 puntos de daño/);
  assert.equal(panel.options.length, 2);
});
test("group combat resolves each enemy before the victory destination", async () => {
  const rawData = await loadRepositoryGameData();
  const { indexes } = validateGameData(rawData);
  const state = createGameState();
  state.pa = 100;
  const panel = createPanelSpy();
  const controller = createEncounterController({
    state, panel, data: { ...rawData, ...indexes }, onAdvanceTime() {},
  });
  const originalRandom = Math.random;
  try {
    Math.random = () => 0.99;
    await controller.showEncounter("173");
    assert.match(panel.options[0].text, /Hombre #1/);
    await panel.options[0].action();
    assert.match(panel.options[0].text, /Hombre #2/);
    await panel.options[0].action();
    assert.equal(panel.title, indexes.encountersById.get("164").titulo);
  } finally {
    Math.random = originalRandom;
  }
});

test("decision options reuse linked roll encounters and random movement actions", async () => {
  const data = await loadRepositoryGameData();
  const byId = new Map(data.encounters.map((encounter) => [encounter.id, encounter]));

  const vase = byId.get("155");
  assert.equal(vase.tipo, "decision");
  assert.equal(vase.opciones[0].destino, "tirada_155");
  assert.equal(byId.get("tirada_155").tipo, "tirada");
  assert.deepEqual(byId.get("tirada_155").rangos.map(({ min, max, destino }) => [min, max, destino]),
    [[2, 6, "165"], [7, 99, "302"]]);

  const theft = byId.get("273");
  assert.equal(theft.opciones[1].destino, "tirada_273");
  assert.equal(byId.get("tirada_273").tipo, "tirada");
  assert.deepEqual(byId.get("tirada_273").rangos.map(({ min, max, destino }) => [min, max, destino]),
    [[2, 9, "281"], [10, 99, "314"]]);

  assert.equal(byId.get("192").rangos.at(-1).max, 99);
  assert.equal(byId.get("216").opciones[1].destino, "movimiento_aleatorio");

  for (const encounter of data.encounters) {
    for (const option of encounter.opciones || []) {
      if (!option.destino.startsWith("tirada_")) continue;
      assert(["tirada", "tirada_encadenada"].includes(byId.get(option.destino)?.tipo),
        `La opción de ${encounter.id} debe apuntar a una tirada auxiliar existente.`);
    }
  }
});

test("decision options can trigger random movement without rolling dice", async () => {
  const rawData = await loadRepositoryGameData();
  const { indexes } = validateGameData(rawData);
  const state = createGameState();
  state.col = 13;
  state.row = 3;
  const panel = createPanelSpy();
  const moves = [];
  const controller = createEncounterController({
    state, panel, data: { ...rawData, ...indexes },
    random: () => 0,
    onRandomMove: async (destination, details) => moves.push({ destination, details }),
    onAdvanceTime() {},
  });

  await controller.showEncounter("216");
  await panel.options[1].action();

  assert.equal(moves.length, 1);
  assert.equal(moves[0].details.from, "14D");
  assert.equal(moves[0].details.reason, "Huyes y avanzas en una dirección aleatoria.");
  assert(indexes.mapByCoord.has(moves[0].destination));
});

test("skill-check encounters use canonical skill IDs and cover boosted 2d6 totals", async () => {
  const data = await loadRepositoryGameData();
  const checks = data.encounters.filter((encounter) => encounter.tipo === "tirada");

  assert(checks.length > 0);
  for (const encounter of checks) {
    if (encounter.habilidad == null) {
      assert.equal(encounter.rangos.at(-1).max, 12,
        `La tirada simple ${encounter.id} debe cubrir los resultados de 2d6.`);
    } else {
      assert.equal(typeof createGameState().habilidades[encounter.habilidad], "object",
        `La habilidad ${encounter.habilidad} de ${encounter.id} debe existir en el estado.`);
      assert(encounter.rangos.at(-1).max >= 99,
        `La tirada ${encounter.id} debe contemplar resultados superiores a 12.`);
    }
  }
  const simpleRoll = checks.find((encounter) => encounter.id === "189");
  assert(simpleRoll, "La sección 189 debe estar catalogada.");
  assert.equal(simpleRoll.habilidad, null);
  assert.deepEqual(simpleRoll.rangos.map(({ min, max }) => [min, max]), [[2, 3], [4, 6], [7, 12]]);
});

test("data validation rejects unknown skill IDs and incomplete skill-check ranges", async () => {
  const data = await loadRepositoryGameData();
  const check = data.encounters.find((encounter) => encounter.tipo === "tirada" && encounter.habilidad != null && encounter.rangos.length > 1);

  const originalSkill = check.habilidad;
  check.habilidad = "Percepción";
  assert.throws(() => validateGameData(data), /usa una habilidad desconocida/);
  check.habilidad = originalSkill;

  const originalMax = check.rangos.at(-1).max;
  check.rangos.at(-1).max = 12;
  assert.throws(() => validateGameData(data), /debe cubrir resultados de 2d6 más bonificación/);
  check.rangos.at(-1).max = originalMax;

  const originalMin = check.rangos[1]?.min;
  if (check.rangos.length > 1) {
    check.rangos[1].min += 1;
    assert.throws(() => validateGameData(data), /sin huecos ni solapamientos/);
    check.rangos[1].min = originalMin;
  }
});


test("random travel directions include only adjacent hexes inside map boundaries", async () => {
  const { getAdjacentCoordinates, chooseRandomAdjacentCoordinate } = await import("../src/map/coordinates.js");

  const fromCenter = getAdjacentCoordinates("14D");
  assert.equal(fromCenter.length, 6);
  assert.equal(new Set(fromCenter).size, 6);

  const topLeft = getAdjacentCoordinates("27A");
  assert(topLeft.length < 6);
  assert(topLeft.every((coordinate) => !/^0/.test(coordinate)));
  assert.throws(() => chooseRandomAdjacentCoordinate("27A", () => 1), /entre 0/);
  assert.throws(() => chooseRandomAdjacentCoordinate("27A", () => -0.1), /entre 0/);

  const selected = chooseRandomAdjacentCoordinate("14D", () => 0);
  assert(fromCenter.includes(selected));
});

test("5H references a chained automatic entry encounter with unified results", async () => {
  const data = await loadRepositoryGameData();
  const location = data.map.find(entry => entry.coord === "5H");
  const encounter = data.encounters.find(entry => entry.id === "5H");
  assert.equal(location.encuentro_entrada, "5H");
  assert.equal(Object.hasOwn(location, "evento_entrada"), false);
  assert.equal(encounter.tipo, "tirada_encadenada");
  assert.deepEqual(encounter.tirada_inicial.rangos, [
    { min: 2, max: 4, resultado: { tipo: "ir_a_seccion", seccion: "304" } },
    { min: 5, max: 12, resultado: { tipo: "ejecutar_tirada", tirada: "segunda_tirada" } },
  ]);
  assert.equal(encounter.segunda_tirada.habilidad, "General");
  assert.deepEqual(encounter.segunda_tirada.rangos, [
    { min: 2, max: 7, resultado: { tipo: "movimiento_aleatorio" } },
    { min: 8, max: 99, resultado: { tipo: "continuar" } },
  ]);
});


test("5H resolves chained automatic rolls and random movement only on entry", async () => {
  const rawData = await loadRepositoryGameData();
  const { indexes } = validateGameData(rawData);
  const state = createGameState();
  const panel = createPanelSpy();
  const randomValues = [0.5, 0.5, 0, 0, 0];
  const random = () => randomValues.shift() ?? 0;
  const randomMoves = [];
  const controller = createEncounterController({
    state,
    panel,
    data: { ...rawData, ...indexes },
    random,
    onRandomMove: async (destination, details) => {
      const target = indexes.mapByCoord.get(destination);
      advanceTime(state, target.tiempo);
      logJournal(state, `${details.reason}: ${details.from} → ${destination}.`);
      randomMoves.push({ destination, details, minutes: target.tiempo });
    },
    onAdvanceTime() {},
  });

  await controller.enterLocation("5H");
  assert.equal(randomMoves.length, 1);
  assert.equal(randomMoves[0].details.from, "5H");
  assert.equal(randomMoves[0].details.reason, "Te pierdes y avanzas en una dirección aleatoria");
  assert(indexes.mapByCoord.has(randomMoves[0].destination));
  assert.equal(panel.title, "5H");
  assert.equal(state.minutosTotales, 480 + randomMoves[0].minutes);
  assert.equal(state.diario.at(-1).text, `Te pierdes y avanzas en una dirección aleatoria: 5H → ${randomMoves[0].destination}.`);

  // Re-rendering the same location must not execute the entry event again.
  controller.renderLocation("5H");
  assert.equal(randomMoves.length, 1);
});

test("automatic entry roll can route directly to its numbered section", async () => {
  const rawData = await loadRepositoryGameData();
  const { indexes } = validateGameData(rawData);
  const state = createGameState();
  const panel = createPanelSpy();
  const controller = createEncounterController({
    state,
    panel,
    data: { ...rawData, ...indexes },
    random: () => 0,
    onAdvanceTime() {},
  });

  await controller.enterLocation("5H");
  assert.equal(panel.title, indexes.encountersById.get("304").titulo);
});


test("skill-check encounter rolls and player-facing outcomes are recorded in the journal", async () => {
  const rawData = await loadRepositoryGameData();
  const { indexes } = validateGameData(rawData);
  const state = createGameState();
  const panel = createPanelSpy();
  const values = [0.5, 0.5]; // 4 + 4; General bonus decides final result.
  const controller = createEncounterController({
    state, panel, data: { ...rawData, ...indexes },
    random: () => values.shift() ?? 0,
    onAdvanceTime() {},
  });

  await controller.showEncounter("tirada_1A");
  await panel.options[0].action();
  assert.equal(state.diario.length, 1);
  assert.match(state.diario[0].text, /Tirada: 4 \+ 4 \+ .*\(General\) = .*Te pierdes entre la maleza|Encuentras el camino/);
});


test("automatic chained entry rolls and their outcomes are recorded in the journal", async () => {
  const rawData = await loadRepositoryGameData();
  const { indexes } = validateGameData(rawData);
  const state = createGameState();
  const panel = createPanelSpy();
  const controller = createEncounterController({
    state, panel, data: { ...rawData, ...indexes },
    random: () => 0,
    onAdvanceTime() {},
  });

  await controller.enterLocation("5H");
  assert(state.diario.some(entry => /Tirada automática: 1 \+ 1 = 2/.test(entry.text)));
  assert(state.diario.some(entry => /El resultado te lleva a la sección 304/.test(entry.text)));
});


test("declarative encounter conditions evaluate state, inventory, history and time", async () => {
  const rawData = await loadRepositoryGameData();
  const { indexes } = validateGameData(rawData);
  const state = createGameState();
  const context = { state, data: { ...rawData, ...indexes }, completedEncounters: new Set(["304"]) };

  assert.equal(evaluateCondition({
    tipo: "comparacion_estado", campo: "danoSufrido", operador: "mayor_que", valor: 0,
  }, context), false);
  state.danoSufrido = 3;
  assert.equal(evaluateCondition({
    tipo: "comparacion_estado", campo: "danoSufrido", operador: "mayor_que", valor: 0,
  }, context), true);
  assert.equal(evaluateCondition({
    tipo: "comparacion_estado", campo: "danoSufrido", operador: "mayor_que", valor_campo: "resistenciaMax",
  }, context), false);
  assert.equal(evaluateCondition({
    tipo: "inventario", objeto_id: "hierba_curativa", cantidad_minima: 2,
  }, context), true);
  assert.equal(evaluateCondition({
    tipo: "historial", encuentro_id: "304",
  }, context), true);

  state.minutosTotales = state.minutosInicio + 120;
  assert.equal(evaluateCondition({
    tipo: "tiempo", operador: "mayor_o_igual", minutos: 120,
  }, context), true);
  assert.equal(evaluateCondition({
    tipo: "ubicacion", coord: "1D",
  }, context), true);
});

test("encounter 329 uses the previous combat result and its default branch", async () => {
  const rawData = await loadRepositoryGameData();
  const { indexes } = validateGameData(rawData);
  const state = createGameState();
  const panel = createPanelSpy();
  const controller = createEncounterController({
    state, panel, data: { ...rawData, ...indexes }, onAdvanceTime() {},
  });

  state.ultimoCombate = { encuentro_id: "318", dano_recibido: true };
  await controller.showEncounter("329");
  assert.equal(panel.title, indexes.encountersById.get("385").titulo);

  const otherState = createGameState();
  const otherPanel = createPanelSpy();
  const otherController = createEncounterController({
    state: otherState, panel: otherPanel, data: { ...rawData, ...indexes }, onAdvanceTime() {},
  });
  otherState.ultimoCombate = { encuentro_id: "318", dano_recibido: false };
  await otherController.showEncounter("329");
  assert.equal(otherPanel.title, "Mapa");
});

test("encounter 357 checks the resistance condition after each damage increase", async () => {
  const rawData = await loadRepositoryGameData();
  const { indexes } = validateGameData(rawData);
  const state = createGameState();
  state.danoSufrido = 38;
  const panel = createPanelSpy();
  const controller = createEncounterController({
    state, panel, data: { ...rawData, ...indexes }, onAdvanceTime() {},
  });

  await controller.showEncounter("357");
  await panel.options[0].action();
  assert.equal(state.danoSufrido, 41);
  assert.equal(panel.title, indexes.encountersById.get("337").titulo);
});

test("location and encounter narrative are presented through the modal interface", async () => {
  const rawData = await loadRepositoryGameData();
  const { indexes } = validateGameData(rawData);
  const state = createGameState();
  const panel = createPanelSpy();
  const controller = createEncounterController({
    state, panel, data: { ...rawData, ...indexes }, onAdvanceTime() {},
  });

  await controller.enterLocation("1D");
  await controller.showEncounter("134");
  assert.equal(panel.modals[0].title, "1D");
  assert.equal(panel.modals[1].title, indexes.encountersById.get("134").titulo);
});


test("encounter conditions support compound groups and equipped objects", async () => {
  const rawData = await loadRepositoryGameData();
  const { indexes } = validateGameData(rawData);
  const state = createGameState();
  const context = { state, data: { ...rawData, ...indexes }, completedEncounters: new Set() };

  assert.equal(evaluateCondition({
    tipo: "grupo",
    operador: "todas",
    condiciones: [
      { tipo: "inventario", objeto_id: "hierba_curativa", cantidad_minima: 2 },
      { tipo: "comparacion_estado", campo: "danoSufrido", operador: "igual", valor: 0 },
    ],
  }, context), true);

  assert.equal(evaluateCondition({
    tipo: "inventario", objeto_id: "daga_plateada", ubicacion: "equipado",
  }, context), true);
});

test("data validation rejects malformed declarative encounter conditions", async () => {
  const data = await loadRepositoryGameData();
  const encounter = data.encounters.find((entry) => entry.id === "380");
  encounter.condiciones = [{
    tipo: "comparacion_estado",
    campo: "campo_inexistente",
    operador: "mayor_que",
    valor: 0,
    destino: "356",
  }];
  assert.throws(() => validateGameData(data), /campo de estado no permitido/);
});


test("combat stores whether the player received damage for later conditions", async () => {
  const rawData = await loadRepositoryGameData();
  const { indexes } = validateGameData(rawData);
  const state = createGameState();
  const panel = createPanelSpy();
  const controller = createEncounterController({
    state, panel, data: { ...rawData, ...indexes }, onAdvanceTime() {},
  });

  const originalRandom = Math.random;
  const values = [0, 0];
  try {
    Math.random = () => values.shift() ?? 0;
    await controller.showEncounter("318");
    await panel.options[0].action();
  } finally {
    Math.random = originalRandom;
  }

  assert.equal(state.ultimoCombate.encuentro_id, "318");
  assert.equal(state.ultimoCombate.dano_recibido, true);
  assert(state.danoSufrido > 0);
});


test("automatic entry that continues reopens the location modal with its options", async () => {
  const rawData = await loadRepositoryGameData();
  const { indexes } = validateGameData(rawData);
  const state = createGameState();
  const panel = createPanelSpy();
  const values = [0.2, 0.7, 0.2, 0.7];
  const controller = createEncounterController({
    state,
    panel,
    data: { ...rawData, ...indexes },
    random: () => values.shift() ?? 0,
    onAdvanceTime() {},
  });

  await controller.enterLocation("5H");
  assert.equal(panel.modals.length, 2);
  assert.equal(panel.modals[0].title, "5H");
  assert.equal(panel.modals[1].title, "5H");
  assert(panel.modals[1].options.length > 0);
});


test("inventory conditions hide encounter options when the item is missing", async () => {
  const rawData = await loadRepositoryGameData();
  const { indexes } = validateGameData(rawData);
  const state = createGameState();
  const panel = createPanelSpy();
  const controller = createEncounterController({
    state, panel, data: { ...rawData, ...indexes }, onAdvanceTime() {},
  });

  await controller.showEncounter("222");
  assert.equal(panel.options.length, 2);

  const otherState = createGameState();
  otherState.equipado.daga = "Ninguna";
  const otherPanel = createPanelSpy();
  const otherController = createEncounterController({
    state: otherState, panel: otherPanel, data: { ...rawData, ...indexes }, onAdvanceTime() {},
  });
  await otherController.showEncounter("222");
  assert.equal(otherPanel.options.length, 1);
  assert.match(otherPanel.options[0].text, /No mostrar la daga/);
});

test("history conditions reveal the continue option only after meeting Gildor", async () => {
  const rawData = await loadRepositoryGameData();
  const { indexes } = validateGameData(rawData);
  const state = createGameState();
  const panel = createPanelSpy();
  const controller = createEncounterController({
    state, panel, data: { ...rawData, ...indexes }, onAdvanceTime() {},
  });

  await controller.showEncounter("304");
  assert.equal(panel.options.length, 1);
  assert.match(panel.options[0].text, /Acercarte a los cantores/);

  await controller.showEncounter("283");
  await panel.options[0].action();
  await controller.showEncounter("304");
  assert.equal(panel.options.length, 2);
  assert.match(panel.options[0].text, /Continuar/);
});

test("location conditions can check an adjacent river hex", async () => {
  const rawData = await loadRepositoryGameData();
  const { indexes } = validateGameData(rawData);
  const state = createGameState();
  const context = { state, data: { ...rawData, ...indexes }, completedEncounters: new Set() };
  const { getAdjacentCoordinates } = await import("../src/map/coordinates.js");
  const adjacent = getAdjacentCoordinates("1D")[0];
  indexes.mapByCoord.get(adjacent).tipo = "rio";

  assert.equal(evaluateCondition({
    tipo: "ubicacion", adyacente_tipo_terreno: "rio",
  }, context), true);
});


test("Wight section 129 rolls once and selects the matching combat profile", async () => {
  const rawData = await loadRepositoryGameData();
  const { indexes } = validateGameData(rawData);
  const state = createGameState();
  const panel = createPanelSpy();
  const controller = createEncounterController({
    state, panel, data: { ...rawData, ...indexes },
    onAdvanceTime(minutes) { state.minutosTotales += minutes; },
    random: () => 0,
  });

  await controller.showEncounter("129");

  assert.equal(panel.options.length, 1);
  assert.match(panel.options[0].text, /Wight #1/);
  assert(state.diario.some(entry => entry.text.includes("1 + 1 = 2")));
  assert(state.diario.some(entry => entry.text.includes("PACC 3, PD 1, PR 42")));
});

test("Wight section 129 result 12 skips combat and routes to section 110", async () => {
  const rawData = await loadRepositoryGameData();
  const { indexes } = validateGameData(rawData);
  const state = createGameState();
  const panel = createPanelSpy();
  const controller = createEncounterController({
    state, panel, data: { ...rawData, ...indexes },
    onAdvanceTime(minutes) { state.minutosTotales += minutes; },
    random: () => 0.999,
  });

  await controller.showEncounter("129");

  assert.equal(panel.options[0].text, "Volver al mapa");
  assert.equal(panel.title, "Sección 110 no disponible");
  assert.equal(panel.modals.length, 1);
  assert(state.diario.some(entry => entry.text.includes("El Wight huye repentinamente.")));
});

test("Wight section 135 result 12 skips combat and routes to section 120", async () => {
  const rawData = await loadRepositoryGameData();
  const { indexes } = validateGameData(rawData);
  const state = createGameState();
  const panel = createPanelSpy();
  const controller = createEncounterController({
    state, panel, data: { ...rawData, ...indexes },
    onAdvanceTime(minutes) { state.minutosTotales += minutes; },
    random: () => 0.999,
  });

  await controller.showEncounter("135");

  assert.equal(panel.title, "Sección 120 no disponible");
  assert.equal(panel.modals.length, 1);
  assert(state.diario.some(entry => entry.text.includes("El Wight no aparece.")));
});

test("Wight section 135 selects the correct second combat profile", async () => {
  const rawData = await loadRepositoryGameData();
  const { indexes } = validateGameData(rawData);
  const state = createGameState();
  const panel = createPanelSpy();
  const values = [0, 0.8];
  const controller = createEncounterController({
    state, panel, data: { ...rawData, ...indexes },
    onAdvanceTime(minutes) { state.minutosTotales += minutes; },
    random: () => values.shift() ?? 0,
  });

  await controller.showEncounter("135");

  assert.match(panel.options[0].text, /Wight #2/);
  assert(state.diario.some(entry => entry.text.includes("PACC 3, PD 1, PR 33")));
});
