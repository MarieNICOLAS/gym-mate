import assert from "node:assert/strict";
import { test } from "node:test";
import { passwordChecks } from "../src/services/password.ts";

const valid = (value) => passwordChecks(value).every(({ met }) => met);

test("inscription | huit caractères et lettres accentuées acceptés", () => {
  assert.ok(valid("Été2026!"));
  assert.ok(valid("A123456!é"));
  assert.equal(valid("Abc123!"), false);
});

test("inscription | chaque critère est obligatoire et réagit à la suppression", () => {
  for (const value of ["", "abcdef1!", "ABCDEF1!", "Abcdefg!", "Abcdefg1", "Abcdef1 "]) {
    assert.equal(valid(value), false);
  }
  assert.ok(valid("Abcdef1!"));
  assert.equal(valid("Abcdef1"), false);
});
