import test from "node:test";
import assert from "node:assert/strict";
import { displayZone, checkSchedule, overlaps, ScheduleConflict, partnerSports, requestStatus, sessionStatus } from "../src/services/training.ts";

const time = (ms) => ({ toMillis: () => ms });
const slot = { startsAt: time(100), endsAt: time(200) };

test("seule une demande en attente expire, dès le début du créneau", () => {
  const request = { ...slot, status: "pending" };
  assert.equal(requestStatus(request, 99), "pending");
  assert.equal(requestStatus(request, 100), "expired");
  for (const status of ["rejected", "accepted"]) {
    assert.equal(requestStatus({ ...request, status }, 200), status);
  }
});

test("une séance passée attend une confirmation explicite", () => {
  const session = { ...slot, status: "planned" };
  assert.equal(sessionStatus(session, 99), "planned");
  assert.equal(sessionStatus(session, 100), "ongoing");
  assert.equal(sessionStatus(session, 200), "elapsed");
  for (const status of ["cancelled", "done"]) {
    assert.equal(sessionStatus({ ...session, status }, 300), status);
  }
});

test("les sports communs passent en tête sans modifier les choix du partenaire", () => {
  const sports = ["Yoga", "Fitness"];
  assert.deepEqual(partnerSports(sports, ["Fitness", "Pilates"]), ["Fitness", "Yoga"]);
  assert.deepEqual(partnerSports(sports, []), ["Yoga", "Fitness"]);
});

test("bornes adjacentes autorisées, intersections et inclusions refusées", () => {
  for (const [start, end, expected] of [
    [0, 100, false], [200, 300, false], [99, 101, true], [199, 300, true],
    [100, 200, true], [120, 180, true], [1, 300, true],
  ]) {
    assert.equal(overlaps(slot, { startsAt: time(start), endsAt: time(end) }), expected);
  }
});

test("une demande active ou une séance prévue bloque le créneau", () => {
  const request = { ...slot, status: "pending" };
  const session = { ...slot, status: "planned" };
  assert.throws(() => checkSchedule(slot, [request], [], 90), ScheduleConflict);
  assert.throws(() => checkSchedule(slot, [], [session], 90), ScheduleConflict);
  checkSchedule(slot, [request], [], 100);
  checkSchedule(slot, [{ ...request, status: "rejected" }], [{ ...session, status: "cancelled" }], 90);
});

test("une ancienne demande avec un fuseau invalide reste affichable", () => {
  assert.equal(displayZone("inconnu"), "Europe/Paris");
  assert.equal(displayZone("America/New_York"), "America/New_York");
});
