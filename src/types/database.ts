import type { GeoPoint, Timestamp } from "firebase/firestore";

// Document IDs are carried separately: they are not duplicated in the document.
export type WithId<T> = T & { id: string };
export type Level = "beginner" | "intermediate" | "advanced";
export type Sex = "male" | "female";
export type Sport =
  | "Musculation"
  | "Cardio"
  | "Fitness"
  | "Yoga"
  | "Cross-training"
  | "Pilates"
  | "Stretching"
  | "Yoga prénatal"
  | "Pilates prénatal"
  | "Gym douce prénatale";
export interface Availability {
  day: number;
  start: number;
  end: number;
}
export interface Profile {
  displayName: string;
  city: string;
  level: Level | null;
  goal: string;
  sports: Sport[];
  availability: Availability[];
  bio?: string;
  photoURL?: string;
  age?: number;
  sex?: Sex;
  gymId: string | null;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}
export type MemberProfile = Pick<
  Profile,
  | "displayName"
  | "city"
  | "level"
  | "goal"
  | "sports"
  | "availability"
  | "bio"
  | "photoURL"
  | "age"
  | "sex"
  | "gymId"
>;
export type GymMemberSummary = Pick<MemberProfile, "displayName" | "gymId" | "sports">;
export interface Gym {
  name: string;
  city: string;
  address: string;
  description?: string;
  hours?: string;
  website?: string;
  email?: string;
  phone?: string;
  createdAt: Timestamp;
  // Optional extension for nearby-gym search. Never a user's live position.
  location?: GeoPoint;
  geohash?: string;
}
export interface TrainingRequest {
  senderId: string;
  receiverId: string;
  members: [string, string];
  gymId: string;
  sport: Sport;
  startsAt: Timestamp;
  endsAt: Timestamp;
  timeZone: string;
  message?: string;
  status: "pending" | "accepted" | "rejected";
  createdAt: Timestamp;
  respondedAt: Timestamp | null;
}
export interface Relation {
  members: [string, string];
  gymId: string;
  sourceRequestId: string;
  createdAt: Timestamp;
}
export interface TrainingSession {
  requestId: string;
  relationId: string;
  members: [string, string];
  gymId: string;
  sport: Sport;
  startsAt: Timestamp;
  endsAt: Timestamp;
  timeZone: string;
  status: "planned" | "done" | "cancelled";
  createdAt: Timestamp;
  updatedAt: Timestamp;
}
export interface Chat {
  relationId: string;
  members: [string, string];
  createdAt: Timestamp;
}
export interface Message {
  senderId: string;
  text: string;
  // A local onSnapshot event may precede the server timestamp confirmation.
  createdAt: Timestamp | null;
}
