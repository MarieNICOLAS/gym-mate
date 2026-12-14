import assert from "node:assert/strict";
import { test } from "node:test";
import { gyms } from "../scripts/gym-catalog.mjs";
import { suggestedSlots } from "../src/services/gym-slots.ts";

const monday = new Date("2026-12-14T07:15:00Z");
test("les sept salles du catalogue donnent des suggestions datées après l’heure de Paris", () => {
  for (const gym of Object.values(gyms)) {
    const slots = suggestedSlots(gym.hours, "today", monday);
    assert.equal(slots.length, 3, gym.name);
    assert.match(slots[0], /08:30 – 09:30/);
    assert.equal(new Set(slots).size, slots.length);
  }
});

test("une séance d’une heure ne dépasse jamais la fermeture", () => {
  const hours = gyms.gym_sqy.hours;
  const late = new Date("2026-12-14T20:30:00Z");
  assert.deepEqual(suggestedSlots(hours, "today", late), []);
  assert.match(suggestedSlots(hours, "tomorrow", late)[0], /15 déc.*06:00 – 07:00/);
});

test("les horaires du week-end excluent le dimanche fermé", () => {
  const hours = gyms.gym_boisdarcy.hours;
  const slots = suggestedSlots(hours, "weekend", monday);
  assert.equal(slots.length, 1);
  assert.match(slots[0], /sam.*10:30 – 11:30/);
  assert.deepEqual(suggestedSlots(hours, "today", new Date("2026-12-20T08:00:00Z")), []);
});

test("les horaires absents ou inconnus ne créent aucun créneau", () => {
  for (const hours of [undefined, "", "Sur demande", "Tous les jours, 6 h – 28 h"]) {
    assert.deepEqual(suggestedSlots(hours, "all", monday), []);
  }
});
