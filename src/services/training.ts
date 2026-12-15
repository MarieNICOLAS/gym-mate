import type { Sport, TrainingRequest, TrainingSession } from "../types/database";

type RequestTime = Pick<TrainingRequest, "startsAt" | "status">;

export function requestStatus(request: RequestTime, now: number) {
  return request.status === "pending" && request.startsAt.toMillis() <= now
    ? "expired" : request.status;
}

export function sessionStatus(session: Pick<TrainingSession, "startsAt" | "endsAt" | "status">, now: number) {
  if (session.status !== "planned") return session.status;
  if (session.endsAt.toMillis() <= now) return "elapsed";
  return session.startsAt.toMillis() <= now ? "ongoing" : "planned";
}

export function partnerSports(partner: Sport[], own: Sport[]) {
  return [...partner].sort((a, b) => Number(own.includes(b)) - Number(own.includes(a)));
}

type Slot = Pick<TrainingRequest, "startsAt" | "endsAt">;

export class ScheduleConflict extends Error {}

export function overlaps(a: Slot, b: Slot) {
  return a.startsAt.toMillis() < b.endsAt.toMillis()
    && b.startsAt.toMillis() < a.endsAt.toMillis();
}

export function checkSchedule(
  slot: Slot,
  outgoing: TrainingRequest[],
  sessions: TrainingSession[],
  now: number,
) {
  if (outgoing.some((r) => requestStatus(r, now) === "pending" && overlaps(slot, r))) {
    throw new ScheduleConflict("Tu as déjà envoyé une demande en attente sur ce créneau.");
  }
  if (sessions.some((s) => s.status === "planned" && overlaps(slot, s))) {
    throw new ScheduleConflict("Tu as déjà une séance prévue sur ce créneau.");
  }
}

export function displayZone(zone: string) {
  try {
    return new Intl.DateTimeFormat("fr-FR", { timeZone: zone }).resolvedOptions().timeZone || "Europe/Paris";
  } catch {
    return "Europe/Paris";
  }
}
