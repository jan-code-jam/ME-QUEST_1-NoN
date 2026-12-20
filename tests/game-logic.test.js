import assert from "node:assert/strict";
import test from "node:test";
import { resolveCombatRound } from "../src/game/combat.js";
import { eatRation, useHealingHerb } from "../src/game/inventory.js";
import { getCampaignTime } from "../src/game/time.js";
import { coordTexto } from "../src/map/coordinates.js";

test("campaign clock handles midnight and day changes", () => {
  assert.deepEqual(
    getCampaignTime({ minutosTotales: 480 }),
    { day: 1, hours: 8, minutes: 0, isNight: false },
  );
  assert.deepEqual(
    getCampaignTime({ minutosTotales: 1440 }),
    { day: 2, hours: 0, minutes: 0, isNight: true },
  );
});

test("map coordinates use the game's column and row labels", () => {
  assert.equal(coordTexto(26, 3), "1D");
  assert.equal(coordTexto(0, 7), "27H");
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
