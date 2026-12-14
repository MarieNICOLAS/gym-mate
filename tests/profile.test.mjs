import assert from "node:assert/strict";
import { test } from "node:test";
import {
    MAX_PROFILE_PHOTO_LENGTH,
    availableSports,
    formatAvailability,
    isProfileComplete,
    validateProfile,
} from "../src/services/profile-validation.ts";

test("cartes : créneaux triés sans mutation, minuit et fin de journée", () => {
  const slots = [
    { day: 7, start: 1305, end: 1440 },
    { day: 1, start: 540, end: 605 },
    { day: 1, start: 0, end: 45 },
  ];
  assert.deepEqual(formatAvailability(slots), [
    "Lundi · 00:00 – 00:45", "Lundi · 09:00 – 10:05", "Dimanche · 21:45 – 24:00",
  ]);
  assert.equal(slots[0].day, 7);
  assert.deepEqual(formatAvailability([]), []);
});

const profile = () => ({
  displayName: "Lina",
  city: "Paris",
  level: "beginner",
  goal: "Forme",
  sports: ["Yoga"],
  availability: [{ day: 1, start: 0, end: 1440 }],
  bio: "",
  gymId: null,
});

test("complétude indépendante de la salle", () => {
  assert.equal(isProfileComplete(profile()), true);
  assert.equal(isProfileComplete(null), false);
  assert.equal(isProfileComplete({ ...profile(), gymId: "gym_sqy" }), true);
  assert.equal(isProfileComplete({ ...profile(), bio: "x".repeat(281) }), true);
});

test("validation des champs et créneaux", () => {
  for (const [field, value] of [
    ["displayName", " x "],
    ["city", " x "],
    ["level", "other"],
    ["displayName", "x".repeat(41)],
    ["city", "x".repeat(61)],
    ["level", "toString"],
    ["goal", "  "],
    ["sports", []],
    ["availability", [{ day: 8, start: 0, end: 60 }]],
    ["availability", [{ day: 1, start: 60, end: 60 }]],
    ["availability", [{ day: 1, start: 0, end: 1441 }]],
    ["bio", "x".repeat(281)],
  ]) {
    assert.ok(validateProfile({ ...profile(), [field]: value })[field], field);
  }
});

test("plusieurs disponibilités sont validées individuellement", () => {
  const availability = [
    { day: 1, start: 1080, end: 1140 },
    { day: 3, start: 1080, end: 1140 },
  ];
  assert.equal(
    validateProfile({ ...profile(), availability }).availability,
    undefined,
  );
  assert.ok(
    validateProfile({
      ...profile(),
      availability: [availability[0], { ...availability[1], start: -1 }],
    }).availability,
  );
});

test("âge et sexe facultatifs, catalogue prénatal lié au profil Femme", () => {
  const values = { ...profile(), age: 28, sex: "female", sports: ["Yoga prénatal", "Pilates"] };
  assert.deepEqual(validateProfile(values), {});
  assert.ok(availableSports("female").includes("Pilates prénatal"));
  assert.ok(!availableSports("male").includes("Yoga prénatal"));
  assert.ok(validateProfile({ ...values, sex: "male" }).sports);
  assert.ok(validateProfile({ ...values, age: 28.5 }).age);
  assert.ok(validateProfile({ ...values, age: 121 }).age);
  assert.ok(validateProfile({ ...values, sex: "other" }).sex);
  assert.ok(isProfileComplete(profile()));
});

test("photo : JPEG compressé accepté, taille et type contrôlés", () => {
  const jpeg = "data:image/jpeg;base64,/9j/4AAQ";
  assert.deepEqual(validateProfile({ ...profile(), photoURL: jpeg }), {});
  assert.ok(validateProfile({ ...profile(), photoURL: jpeg + "A".repeat(MAX_PROFILE_PHOTO_LENGTH) }).photoURL);
  assert.ok(validateProfile({ ...profile(), photoURL: "data:image/svg+xml;base64,PHN2Zz4=" }).photoURL);
});
