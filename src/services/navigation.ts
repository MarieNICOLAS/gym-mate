export function fallbackForPath(path: string, ready: boolean) {
  if (path.startsWith("/gym/")) return ready ? "/dashbord/homepage" : "/choose-gym";
  if (!ready) return undefined;
  if (path.startsWith("/dashbord/chat/")) return "/dashbord/chats";
  if (path.startsWith("/dashbord/member/")) return "/dashbord/gyms";
  if (path === "/profile-edit") return "/dashbord/profile";
  if (path.startsWith("/dashbord/") && path !== "/dashbord/homepage")
    return "/dashbord/homepage";
  return undefined;
}

export function isOwnChatId(id: string, uid: string) {
  const [first, second] = id.split("__");
  return /^[a-zA-Z0-9]+__[a-zA-Z0-9]+$/.test(id)
    && first < second && (uid === first || uid === second);
}

export function chatLoadError(error: unknown) {
  const code = error && typeof error === "object" && "code" in error ? error.code : "";
  switch (code) {
    case "not-found":
    case "invalid-argument":
      return "Conversation introuvable.";
    case "permission-denied":
    case "unauthenticated":
      return "Accès refusé. Une demande acceptée entre les deux participants est nécessaire.";
    case "unavailable":
    case "deadline-exceeded":
      return "Connexion interrompue. Vérifie ton réseau puis réessaie.";
    default:
      return "Conversation indisponible. Réessaie.";
  }
}

export function notificationChat(
  data: Record<string, unknown> | undefined | null,
  uid: string,
  currentPath: string,
) {
  const id = data?.chatId;
  if (data?.uid !== uid || typeof id !== "string" || !isOwnChatId(id, uid)) return null;
  return currentPath === "/dashbord/chat/" + id ? null : id;
}
