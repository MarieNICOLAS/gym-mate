import assert from "node:assert/strict";
import { test } from "node:test";
import { notificationChat, fallbackForPath, isOwnChatId, chatLoadError } from "../src/services/navigation.ts";

test("Sans historique, les fiches reviennent à leur liste et les onglets à Découvrir", () => {
  assert.equal(fallbackForPath("/dashbord/chat/A__B", true), "/dashbord/chats");
  assert.equal(fallbackForPath("/dashbord/member/B", true), "/dashbord/gyms");
  assert.equal(fallbackForPath("/dashbord/requests", true), "/dashbord/homepage");
  assert.equal(fallbackForPath("/dashbord/homepage", true), undefined);
});

test("Le retour tient compte de la première sélection de salle", () => {
  assert.equal(fallbackForPath("/gym/gym_sqy", false), "/choose-gym");
  assert.equal(fallbackForPath("/gym/gym_sqy", true), "/dashbord/homepage");
  assert.equal(fallbackForPath("/profile-edit", false), undefined);
  assert.equal(fallbackForPath("/profile-edit", true), "/dashbord/profile");
});

test("Une URL de chat doit correspondre à la paire ordonnée du compte", () => {
  assert.ok(isOwnChatId("Alice__Bob", "Bob"));
  assert.ok(isOwnChatId("Alice__Bob", "Alice"));
  assert.equal(isOwnChatId("Alice__Bob", "Carol"), false);
  for (const id of ["Bob__Alice", "Bob__Bob", "A__Bob__C", "Bob", "A/B__Bob"]) {
    assert.equal(isOwnChatId(id, "Bob"), false);
  }
});

test("Les erreurs de conversation ne divulguent pas le message du serveur", () => {
  assert.match(chatLoadError({ code: "permission-denied" }), /refusé/);
  assert.match(chatLoadError({ code: "not-found" }), /introuvable/);
  assert.match(chatLoadError({ code: "unavailable" }), /réseau/);
  assert.doesNotMatch(chatLoadError(new Error("privé")), /privé/);
});

test("notifications : compte, paire et conversation active sont vérifiés", () => {
  const data = { uid: "Bob", chatId: "Alice__Bob" };
  assert.equal(notificationChat(data, "Bob", "/dashbord/homepage"), "Alice__Bob");
  assert.equal(notificationChat(data, "Bob", "/dashbord/chat/Alice__Bob"), null);
  assert.equal(notificationChat(data, "Alice", "/dashbord/homepage"), null);
  assert.equal(notificationChat({ ...data, chatId: "Alice__Carol" }, "Bob", "/"), null);
  assert.equal(notificationChat(undefined, "Bob", "/"), null);
});
