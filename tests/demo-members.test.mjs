import assert from "node:assert/strict";
import test from "node:test";
import { demoMembers, needsRename } from "../scripts/demo-members.mjs";
import { gyms } from "../scripts/gym-catalog.mjs";
import { validateProfile } from "../src/services/profile-validation.ts";

test("chaque salle a huit sportifs locaux, avec des identifiants stables", () => {
  const members = demoMembers();
  assert.equal(members.length, 56);
  assert.equal(new Set(members.map((member) => member.key)).size, members.length);
  assert.equal(new Set(members.map((member) => member.name)).size, members.length);
  for (const id of Object.keys(gyms)) {
    const group = members.filter((member) => member.gymId === id);
    assert.equal(group.length, 8);
    assert.equal(new Set(group.map((m) => m.level)).size, 3);
  }
  for (const member of members) {
    assert.match(member.key, /^[a-z]+$/);
    assert.equal(member.slots.length, 3);
    assert.deepEqual(validateProfile({
      displayName: member.name, city: gyms[member.gymId].city, sports: member.sports,
      level: member.level, goal: member.goal, bio: "",
      availability: member.slots.map(([day, start, end]) => ({ day, start, end })),
    }), {}, member.name);
  }
});

test("seuls les anciens noms de démonstration sont remplacés, uniquement en local", () => {
  const original = demoMembers(true);
  assert.equal(original.length, 11);
  for (const member of original) {
    const local = demoMembers().find((entry) => entry.key === member.key);
    assert.ok(needsRename(local, member.name));
    assert.equal(needsRename(local, local.name), false);
    assert.equal(needsRename(local, "Nom personnalisé"), false);
    assert.equal(needsRename(member, member.name), false);
  }
});
