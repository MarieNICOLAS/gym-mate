const { createHash } = require("node:crypto");
const { initializeApp } = require("firebase-admin/app");
const { getFirestore, Timestamp } = require("firebase-admin/firestore");
const { error } = require("firebase-functions/logger");
const { onDocumentCreated } = require("firebase-functions/v2/firestore");

initializeApp();
const db = getFirestore();
const maxAgeSeconds = 900;
const expoEndpoint = "https://exp.host/--/api/v2/push/send";

exports.notifyNewMessage = onDocumentCreated({
  document: "chats/{chatId}/messages/{messageId}",
  retry: true,
}, async (event) => {
  if (process.env.FUNCTIONS_EMULATOR === "true" || !event.data) return;
  const message = event.data.data();
  const { chatId, messageId } = event.params;
  const age = (Date.now() - message.createdAt.toMillis()) / 1000;
  if (age >= maxAgeSeconds) return;

  const chatRef = event.data.ref.parent.parent;
  const chat = (await chatRef.get()).data();
  if (!chat?.members?.includes(message.senderId)) return;
  const uid = chat.members.find((member) => member !== message.senderId);
  if (!uid) return;

  const receipt = (await chatRef.collection("reads").doc(uid).get()).data();
  if (receipt && (receipt.createdAt.seconds > message.createdAt.seconds
      || (receipt.createdAt.seconds === message.createdAt.seconds
        && (receipt.createdAt.nanoseconds > message.createdAt.nanoseconds
          || (receipt.createdAt.nanoseconds === message.createdAt.nanoseconds && receipt.id >= messageId))))) return;

  const devices = await db.collection("messagePushDevices").where("uid", "==", uid).get();
  const notificationId = createHash("sha256").update(`${chatId}/${messageId}`).digest("hex");
  const recent = Timestamp.fromMillis(Date.now() - 90 * 24 * 60 * 60 * 1000);
  const tokens = devices.docs.filter((device) => device.data().updatedAt >= recent);
  for (let i = 0; i < tokens.length; i += 100) {
    const batch = tokens.slice(i, i + 100);
    const response = await fetch(expoEndpoint, {
      method: "POST",
      headers: { Accept: "application/json", "Content-Type": "application/json" },
      body: JSON.stringify(batch.map((device) => ({
        to: device.id,
        title: "GymMate",
        body: "Tu as reçu un nouveau message.",
        data: { uid, chatId },
        sound: "default",
        channelId: "messages",
        ttl: Math.max(0, Math.floor(maxAgeSeconds - age)),
        collapseId: notificationId,
        tag: notificationId,
      }))),
      signal: AbortSignal.timeout(10000),
    });
    if (response.status === 429 || response.status >= 500) {
      throw new Error(`Expo Push Service unavailable (${response.status})`);
    }
    if (!response.ok) {
      error("Expo rejected the push request", { status: response.status });
      continue;
    }

    const { data: tickets } = await response.json();
    if (!Array.isArray(tickets)) throw new Error("Expo push tickets missing");
    await Promise.all(tickets.map(async (ticket, index) => {
      if (ticket.status !== "error") return;
      const reason = ticket.details?.error;
      if (reason === "DeviceNotRegistered") {
        const device = batch[index];
        // A delayed ticket must not remove a registration refreshed since the request.
        await device.ref.delete({ lastUpdateTime: device.updateTime }).catch(() => {});
      } else if (reason === "MessageRateExceeded") {
        throw new Error("Expo push device rate exceeded");
      } else {
        error("Expo rejected a push ticket", { reason });
      }
    }));
  }
});
