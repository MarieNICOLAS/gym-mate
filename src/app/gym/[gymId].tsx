import { Image } from "expo-image";
import { Link, Redirect, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SessionLoading } from "../../components/session-loading";
import { useAuth } from "../../hooks/use-auth";
import { createDatabaseService } from "../../services/database";
import { db } from "../../services/firebase";
import { styles } from "../../styles/common";
import { dashboardStyles as page } from "../../styles/dashboard";
import type { Gym, WithId } from "../../types/database";

const strengthPhoto = require("../../../assets/images/gyms/strength.jpg");
const functionalPhoto = require("../../../assets/images/gyms/functional.jpg");
const functionalGyms = new Set(["gym_boisdarcy", "gym_voisins"]);

export default function GymDetailsPage() {
  const { gymId } = useLocalSearchParams<{ gymId: string }>();
  const { loading, user } = useAuth();

  if (loading) return <SessionLoading />;
  if (!user) return <Redirect href="/auth/login" />;
  return <GymDetails key={gymId + ":" + user.uid} gymId={gymId} uid={user.uid} />;
}

function GymDetails({ gymId, uid }: { gymId: string; uid: string }) {
  const [gym, setGym] = useState<WithId<Gym> | null | "loading" | "error">("loading");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    void createDatabaseService(db, uid).getGym(gymId).then(
      (result) => { if (active) setGym(result); },
      () => { if (active) setGym("error"); },
    );
    return () => { active = false; };
  }, [gymId, uid, attempt]);

  if (gym === "loading") return <SessionLoading />;

  return (
    <ScrollView style={styles.screen} contentContainerStyle={page.content}>
      {gym === null ? <Text style={styles.text}>Salle introuvable.</Text> : null}
      {gym === "error" ? (
        <View style={page.card}>
          <Text style={styles.text}>Impossible de charger la fiche de cette salle.</Text>
          <Pressable accessibilityRole="button" onPress={() => {
            setGym("loading");
            setAttempt((value) => value + 1);
          }}>
            <Text style={styles.link}>Réessayer</Text>
          </Pressable>
        </View>
      ) : null}
      {gym && gym !== "error" ? (
        <>
          <Text accessibilityRole="header" style={page.title}>{gym.name}</Text>
          <View style={page.section}>
            <Image
              source={functionalGyms.has(gym.id) ? functionalPhoto : strengthPhoto}
              contentFit="cover"
              style={photoStyles.cover}
            />
            <Text style={styles.text}>Photo d’illustration</Text>
          </View>
          {gym.description ? <Text style={styles.text}>{gym.description}</Text> : null}
          <View style={page.card}>
            <Text accessibilityRole="header" style={page.heading}>Adresse</Text>
            <Text style={styles.text}>{gym.address}</Text>
            <Link
              href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(
                gym.location ? `${gym.location.latitude},${gym.location.longitude}` : gym.address,
              )}`}
              style={styles.link}
            >
              Voir l’itinéraire
            </Link>
          </View>
          {gym.hours ? (
            <View style={page.card}>
              <Text accessibilityRole="header" style={page.heading}>Horaires</Text>
              <Text style={styles.text}>{gym.hours}</Text>
            </View>
          ) : null}
          {gym.phone || gym.email || gym.website ? (
            <View style={page.card}>
              <Text accessibilityRole="header" style={page.heading}>Contact</Text>
              {gym.phone ? (
                <Link href={`tel:${gym.phone.replace(/\s/g, "")}`} style={styles.link}>{gym.phone}</Link>
              ) : null}
              {gym.email ? (
                <Link href={`mailto:${gym.email}`} style={styles.link}>{gym.email}</Link>
              ) : null}
              {isOfficialWebsite(gym.website) ? (
                <Link href={gym.website} style={styles.link}>Site officiel</Link>
              ) : null}
            </View>
          ) : null}
        </>
      ) : null}
    </ScrollView>
  );
}

function isOfficialWebsite(url: string | undefined): url is `https://${string}` {
  return Boolean(url?.startsWith("https://"));
}

const photoStyles = StyleSheet.create({
  cover: { width: "100%", aspectRatio: 2, borderRadius: 16 },
});
