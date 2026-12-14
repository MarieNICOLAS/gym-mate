import { signOutOfGymMate } from "../services/session";
import { Redirect, router } from "expo-router";

import { useRef, useState } from "react";
import {
    KeyboardAvoidingView,
    Platform,
    Pressable,
    ScrollView,
    Text,
    TextInput,
    View,
} from "react-native";
import { ProfileGate } from "../components/profile-gate";
import { ProfileAvatar } from "../components/profile-avatar";
import { SessionLoading } from "../components/session-loading";
import { palette } from "../constants/palette";
import { useAuth } from "../hooks/use-auth";
import { createDatabaseService } from "../services/database";
import { db } from "../services/firebase";
import { pickProfilePhoto } from "../services/profile-photo";
import {
    DAYS,
    LEVELS,
    PRENATAL_SPORTS,
    SEX_LABELS,
    SPORTS,
    availableSports,
    validSlot,
    validateProfile,
    type ProfileErrors,
    type ProfileValues,
} from "../services/profile-validation";
import { styles } from "../styles/common";
import type { Level, Profile, Sex, Sport } from "../types/database";

const sexOptions = [
  { value: "male", label: SEX_LABELS.male },
  { value: "female", label: SEX_LABELS.female },
  { value: null, label: "Non renseigné" },
] satisfies { value: Sex | null; label: string }[];

type SlotInput = { day: number; start: string; end: string };
function formatTime(minutes: number) {
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
}
function parseTime(value: string) {
  const match = /^(\d{1,2}):(\d{2})$/.exec(value.trim());
  if (!match || Number(match[2]) >= 60) return -1;
  return Number(match[1]) * 60 + Number(match[2]);
}

export default function ProfileEditPage() {
  const { user, loading, profile, profileLoading, profileError } = useAuth();
  if (loading) return <SessionLoading />;
  if (!user) return <Redirect href="/auth/login" />;
  if (profileLoading || profileError) return <ProfileGate />;
  return (
    <ProfileForm
      key={user.uid}
      uid={user.uid}
      profile={profile}
      initialName={user.displayName ?? ""}
    />
  );
}

function ProfileForm({
  uid,
  profile,
  initialName,
}: {
  uid: string;
  profile: Profile | null;
  initialName: string;
}) {
  const { reloadProfile } = useAuth();
  const [values, setValues] = useState<ProfileValues>({
    displayName: profile?.displayName ?? initialName,
    city: profile?.city ?? "",
    level: profile?.level ?? null,
    goal: profile?.goal ?? "",
    sports: profile?.sports ?? [],
    availability: profile?.availability ?? [],
    bio: profile?.bio ?? "",
    photoURL: profile?.photoURL ?? "",
    sex: profile?.sex ?? null,
  });
  const [age, setAge] = useState(profile?.age?.toString() ?? "");
  const [photoError, setPhotoError] = useState("");
  const [picking, setPicking] = useState(false);
  const photoPickerOpen = useRef(false);
  const [slots, setSlots] = useState<SlotInput[]>(() =>
    (profile?.availability ?? []).map((slot) => ({
      day: slot.day,
      start: formatTime(slot.start),
      end: formatTime(slot.end),
    })),
  );
  const [errors, setErrors] = useState<ProfileErrors>({});
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const submitting = useRef(false);

  async function choosePhoto() {
    if (photoPickerOpen.current || submitting.current) return;
    photoPickerOpen.current = true;
    setPicking(true);
    setPhotoError("");
    try {
      const photoURL = await pickProfilePhoto();
      if (photoURL) {
        setValues((current) => ({ ...current, photoURL }));
        setErrors((current) => ({ ...current, photoURL: undefined }));
      }
    } catch {
      setPhotoError("Impossible de charger cette photo. Essaie avec une autre image.");
    } finally {
      photoPickerOpen.current = false;
      setPicking(false);
    }
  }

  function changeSlot(index: number, patch: Partial<SlotInput>) {
    setSlots((current) =>
      current.map((slot, position) =>
        position === index ? { ...slot, ...patch } : slot,
      ),
    );
  }
  async function save() {
    if (submitting.current || photoPickerOpen.current) return;
    const data = {
      ...values,
      age: age.trim() ? (/^\d+$/.test(age.trim()) ? Number(age) : NaN) : null,
      availability: slots.map((slot) => ({
        day: slot.day,
        start: parseTime(slot.start),
        end: parseTime(slot.end),
      })),
    };
    const nextErrors = validateProfile(data);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) return;
    submitting.current = true;
    setSaving(true);
    setMessage("");
    try {
      await createDatabaseService(db, uid).saveProfile(data);
      await reloadProfile();
      router.replace({ pathname: "/dashbord/profile", params: { saved: "1" } });
    } catch {
      setMessage(
        "Enregistrement impossible. Vérifie ta connexion et réessaie.",
      );
    } finally {
      submitting.current = false;
      setSaving(false);
    }
  }
  function field(
    label: string,
    key: "displayName" | "city" | "goal" | "bio",
    maxLength: number,
    multiline = false,
  ) {
    return (
      <View style={{ gap: 6 }}>
        <Text style={styles.label}>{label}</Text>
        <TextInput
          accessibilityLabel={label}
          style={styles.input}
          value={values[key] ?? ""}
          onChangeText={(text) =>
            setValues((current) => ({ ...current, [key]: text }))
          }
          maxLength={maxLength}
          multiline={multiline}
          editable={!saving}
        />
        {errors[key] ? (
          <Text accessibilityLiveRegion="polite" style={{ color: "#b42318" }}>
            {errors[key]}
          </Text>
        ) : null}
      </View>
    );
  }
  function sportOption(sport: Sport) {
    const selected = values.sports.includes(sport);
    return (
      <Pressable
        key={sport}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: selected, disabled: saving }}
        disabled={saving}
        onPress={() => setValues((current) => ({
          ...current,
          sports: current.sports.includes(sport)
            ? current.sports.filter((item) => item !== sport)
            : [...current.sports, sport],
        }))}
        style={[styles.button, !selected && styles.buttonOutline]}
      >
        <Text style={styles.buttonText}>{sport}</Text>
      </Pressable>
    );
  }
  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <Text accessibilityRole="header" style={styles.title}>
          {profile ? "Modifier mon profil" : "Créer mon profil sportif"}
        </Text>
        <View style={{ alignItems: "center", gap: 8 }}>
          <ProfileAvatar name={values.displayName} photoURL={values.photoURL} size={80} />
          <Pressable accessibilityRole="button" style={styles.button}
            disabled={saving || picking} accessibilityState={{ busy: picking, disabled: saving || picking }}
            onPress={() => void choosePhoto()}
          >
            <Text style={styles.buttonText}>
              {picking ? "Chargement de la photo…" : values.photoURL ? "Changer la photo" : "Ajouter une photo"}
            </Text>
          </Pressable>
          {values.photoURL ? (
            <Pressable accessibilityRole="button" disabled={saving || picking} onPress={() => {
              setValues((current) => ({ ...current, photoURL: "" }));
              setPhotoError("");
              setErrors((current) => ({ ...current, photoURL: undefined }));
            }}>
              <Text style={styles.link}>Retirer la photo</Text>
            </Pressable>
          ) : null}
          {photoError || errors.photoURL ? (
            <Text accessibilityLiveRegion="polite" style={{ color: palette.error }}>
              {photoError || errors.photoURL}
            </Text>
          ) : null}
        </View>
        {field("Nom affiché", "displayName", 40)}
        <View style={{ gap: 6 }}>
          <Text style={styles.label}>Âge (facultatif)</Text>
          <TextInput accessibilityLabel="Âge" style={styles.input} inputMode="numeric"
            value={age} onChangeText={setAge} maxLength={3} editable={!saving} />
          {errors.age ? <Text accessibilityLiveRegion="polite" style={{ color: palette.error }}>{errors.age}</Text> : null}
        </View>
        <Text style={styles.label}>Sexe (facultatif)</Text>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {sexOptions.map(({ value: sex, label }) => (
            <Pressable key={label} accessibilityRole="radio"
              accessibilityState={{ checked: values.sex === sex, disabled: saving }}
              disabled={saving}
              style={[styles.button, values.sex !== sex && styles.buttonOutline]}
              onPress={() => setValues((current) => ({
                ...current, sex,
                sports: current.sports.filter((sport) => availableSports(sex).includes(sport)),
              }))}
            >
              <Text style={styles.buttonText}>{label}</Text>
            </Pressable>
          ))}
        </View>
        {field("Ville", "city", 60)}
        <Text style={styles.label}>Niveau</Text>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {(Object.keys(LEVELS) as Level[]).map((level) => (
            <Pressable
              key={level}
              accessibilityRole="radio"
              accessibilityState={{
                checked: values.level === level,
                disabled: saving,
              }}
              disabled={saving}
              onPress={() => setValues((current) => ({ ...current, level }))}
              style={[
                styles.button,
                values.level !== level && styles.buttonOutline,
              ]}
            >
              <Text style={styles.buttonText}>{LEVELS[level]}</Text>
            </Pressable>
          ))}
        </View>
        {errors.level ? (
          <Text style={{ color: "#b42318" }}>{errors.level}</Text>
        ) : null}
        {field("Objectif sportif", "goal", 200, true)}
        <Text style={styles.label}>Sports</Text>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {SPORTS.map(sportOption)}
        </View>
        {values.sex === "female" ? (
          <>
            <Text style={styles.label}>Cours prénataux</Text>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
              {PRENATAL_SPORTS.map(sportOption)}
            </View>
          </>
        ) : null}
        {errors.sports ? (
          <Text style={{ color: "#b42318" }}>{errors.sports}</Text>
        ) : null}
        <Text style={styles.label}>Disponibilités</Text>
        {slots.map((slot, index) => (
          <View
            key={index}
            style={{
              gap: 8,
              borderBottomWidth: 1,
              borderColor: palette.border,
              paddingBottom: 16,
            }}
          >
            <Text style={styles.label}>Créneau {index + 1}</Text>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
              {DAYS.map((day, dayIndex) => (
                <Pressable
                  key={day}
                  accessibilityRole="radio"
                  accessibilityLabel={day}
                  accessibilityState={{
                    checked: slot.day === dayIndex + 1,
                    disabled: saving,
                  }}
                  disabled={saving}
                  onPress={() => changeSlot(index, { day: dayIndex + 1 })}
                  style={[
                    styles.button,
                    { padding: 10 },
                    slot.day !== dayIndex + 1 && styles.buttonOutline,
                  ]}
                >
                  <Text style={styles.buttonText}>{day.slice(0, 3)}</Text>
                </Pressable>
              ))}
            </View>
            <Text style={styles.label}>Début (HH:MM)</Text>
            <TextInput
              accessibilityLabel={`Début du créneau ${index + 1}`}
              style={styles.input}
              value={slot.start}
              onChangeText={(start) => changeSlot(index, { start })}
              placeholder="Ex. 18:00"
              placeholderTextColor={palette.muted}
              editable={!saving}
            />
            <Text style={styles.label}>Fin (HH:MM)</Text>
            <TextInput
              accessibilityLabel={`Fin du créneau ${index + 1}`}
              style={styles.input}
              value={slot.end}
              onChangeText={(end) => changeSlot(index, { end })}
              placeholder="Ex. 19:00"
              placeholderTextColor={palette.muted}
              editable={!saving}
            />
            {errors.availability &&
            !validSlot({
              day: slot.day,
              start: parseTime(slot.start),
              end: parseTime(slot.end),
            }) ? (
              <Text
                accessibilityLiveRegion="polite"
                style={{ color: "#b42318" }}
              >
                {!slot.start.trim() || !slot.end.trim()
                  ? "Renseigne l’heure de début et l’heure de fin."
                  : "Saisis des heures valides au format HH:MM, avec une fin après le début."}
              </Text>
            ) : null}
            <Pressable
              accessibilityRole="button"
              disabled={saving}
              onPress={() =>
                setSlots((current) =>
                  current.filter((_, position) => position !== index),
                )
              }
            >
              <Text style={styles.link}>Supprimer ce créneau</Text>
            </Pressable>
          </View>
        ))}
        {errors.availability &&
        (slots.length === 0 ||
          slots.length > 7 ||
          slots.some(
            (slot) =>
              !validSlot({
                day: slot.day,
                start: parseTime(slot.start),
                end: parseTime(slot.end),
              }),
          )) ? (
          <Text accessibilityLiveRegion="polite" style={{ color: "#b42318" }}>
            {errors.availability}
          </Text>
        ) : null}
        <Pressable
          accessibilityRole="button"
          disabled={saving || slots.length >= 7}
          onPress={() =>
            setSlots((current) => [...current, { day: 1, start: "", end: "" }])
          }
          style={[styles.button, styles.buttonOutline]}
        >
          <Text style={styles.buttonText}>Ajouter un créneau</Text>
        </Pressable>
        {field("Biographie (facultative)", "bio", 280, true)}
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: saving || picking, busy: saving }}
          disabled={saving || picking}
          onPress={() => void save()}
          style={styles.button}
        >
          <Text style={styles.buttonText}>
            {saving ? "Enregistrement…" : "Enregistrer mon profil"}
          </Text>
        </Pressable>
        {message ? (
          <Text accessibilityLiveRegion="polite" style={styles.text}>
            {message}
          </Text>
        ) : null}
        {!profile?.gymId ? (
          <Pressable
            accessibilityRole="button"
            disabled={saving}
            onPress={() =>
              void signOutOfGymMate().catch(() =>
                setMessage("Déconnexion impossible. Réessaie."),
              )
            }
          >
            <Text style={styles.link}>Se déconnecter</Text>
          </Pressable>
        ) : null}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
