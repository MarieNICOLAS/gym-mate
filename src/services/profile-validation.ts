import type { Availability, Profile, Sex, Sport } from "../types/database";

export const SPORTS: Sport[] = [
  "Musculation",
  "Cardio",
  "Fitness",
  "Yoga",
  "Cross-training",
  "Pilates",
  "Stretching",
];
export const PRENATAL_SPORTS: Sport[] = ["Yoga prénatal", "Pilates prénatal", "Gym douce prénatale"];
export const SEX_LABELS = { male: "Homme", female: "Femme" } as const;
export const MAX_PROFILE_PHOTO_LENGTH = 32768;
export const JPEG_PHOTO_PREFIX = "data:image/jpeg;base64,";

export function availableSports(sex?: Sex | null) {
  return sex === "female" ? [...SPORTS, ...PRENATAL_SPORTS] : SPORTS;
}
export const LEVELS = {
  beginner: "Débutant",
  intermediate: "Intermédiaire",
  advanced: "Avancé",
} as const;
export const DAYS = [
  "Lundi",
  "Mardi",
  "Mercredi",
  "Jeudi",
  "Vendredi",
  "Samedi",
  "Dimanche",
];
export type ProfileValues = Pick<
  Profile,
  "displayName" | "city" | "level" | "goal" | "sports" | "availability" | "bio" | "photoURL"
> & { age?: number | null; sex?: Sex | null };
export type ProfileErrors = Partial<Record<keyof ProfileValues, string>>;

export function validSlot(slot: Availability): boolean {
  return (
    Number.isInteger(slot.day) &&
    slot.day >= 1 &&
    slot.day <= 7 &&
    Number.isInteger(slot.start) &&
    Number.isInteger(slot.end) &&
    slot.start >= 0 &&
    slot.start < slot.end &&
    slot.end <= 1440
  );
}

export function formatAvailability(slots: readonly Availability[]): string[] {
  const time = (minutes: number) =>
    [Math.floor(minutes / 60), minutes % 60].map((n) => String(n).padStart(2, "0")).join(":");
  return slots.filter(validSlot)
    .sort((a, b) => a.day - b.day || a.start - b.start)
    .map(({ day, start, end }) => `${DAYS[day - 1]} · ${time(start)} – ${time(end)}`);
}

export function validateProfile(values: ProfileValues): ProfileErrors {
  const errors: ProfileErrors = {};
  const name = values.displayName.trim();
  const city = values.city.trim();
  const goal = values.goal.trim();
  const sports = availableSports(values.sex);
  if (name.length < 2 || name.length > 40)
    errors.displayName = "Le nom doit contenir 2 à 40 caractères.";
  if (city.length < 2 || city.length > 60)
    errors.city = "La ville doit contenir 2 à 60 caractères.";
  if (!values.level || !Object.hasOwn(LEVELS, values.level))
    errors.level = "Choisis un niveau.";
  if (!goal || goal.length > 200)
    errors.goal = "Indique un objectif de 1 à 200 caractères.";
  if (
    !Array.isArray(values.sports) ||
    values.sports.length === 0 ||
    values.sports.length > sports.length ||
    new Set(values.sports).size !== values.sports.length ||
    values.sports.some((sport) => !sports.includes(sport))
  )
    errors.sports = "Choisis au moins un sport valide.";
  if (
    !Array.isArray(values.availability) ||
    values.availability.length === 0 ||
    values.availability.length > 7 ||
    values.availability.some((slot) => !slot || !validSlot(slot))
  )
    errors.availability =
      "Ajoute 1 à 7 créneaux valides : début avant fin, entre 00:00 et 24:00.";
  if ((values.bio ?? "").length > 280)
    errors.bio = "La biographie ne peut pas dépasser 280 caractères.";
  const photoURL = values.photoURL?.trim();
  if (photoURL && !(
    (photoURL.length <= 2048 && /^https:\/\/[^\s/]+\S*$/.test(photoURL))
    || (photoURL.length <= MAX_PROFILE_PHOTO_LENGTH && /^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+={0,2}$/.test(photoURL))
  )) errors.photoURL = "Cette photo de profil est invalide ou trop volumineuse.";
  if (values.age != null && (!Number.isInteger(values.age) || values.age < 1 || values.age > 120))
    errors.age = "Indique un âge entier entre 1 et 120 ans.";
  if (values.sex != null && !Object.hasOwn(SEX_LABELS, values.sex))
    errors.sex = "Choisis Homme ou Femme.";
  return errors;
}

export function isProfileComplete(profile: Profile | null): boolean {
  if (
    !profile ||
    typeof profile.displayName !== "string" ||
    typeof profile.city !== "string" ||
    typeof profile.goal !== "string"
  )
    return false;
  return Object.keys(validateProfile({ ...profile, bio: "", photoURL: "", age: null })).length === 0;
}
