import { displayZone } from "../services/training";
import { Link } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import { palette } from "../constants/palette";
import { dashboardStyles as page } from "../styles/dashboard";
import { homeStyles as home } from "../styles/home";
import type { Gym, TrainingSession, WithId } from "../types/database";
import { MaterialIcon } from "./material-icon";

export function UpcomingSessions({ gyms, upcoming, status, onRetry, stacked }: {
  gyms: WithId<Gym>[];
  upcoming: WithId<TrainingSession>[];
  status: "loading" | "error" | "ready";
  onRetry: () => void;
  stacked: boolean;
}) {
  const [expanded, setExpanded] = useState(true);

  return (
    <View style={[page.card, home.overviewCard, stacked ? home.stackedColumn : home.column]}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        onPress={() => setExpanded((open) => !open)}
        style={home.control}
      >
        <Text accessibilityRole="header" style={home.heading}>Séances à venir</Text>
        <MaterialIcon name={expanded ? "expand_less" : "expand_more"} color={palette.secondary} size={16} />
      </Pressable>
      {expanded ? (
        <>
          {status === "loading" ? <ActivityIndicator accessibilityLabel="Chargement des séances" /> : null}
          {status === "error" ? (
            <Pressable accessibilityRole="button" onPress={onRetry}>
              <Text style={home.link}>Séances indisponibles. Réessayer</Text>
            </Pressable>
          ) : null}
          {status === "ready" && upcoming.length === 0 ? (
            <Text style={home.caption}>Aucune séance à venir.</Text>
          ) : null}
          {upcoming.slice(0, 3).map((session) => {
            const gymName = gyms.find((gym) => gym.id === session.gymId)?.name;
            const start = session.startsAt.toDate().toLocaleString("fr-FR", {
              timeZone: displayZone(session.timeZone),
              weekday: "long",
              day: "numeric",
              month: "long",
              hour: "2-digit",
              minute: "2-digit",
            });
            return (
              <Link key={session.id} href="/dashbord/sessions" asChild>
                <Pressable style={home.session}>
                  <Text style={home.sessionTitle}>{session.sport}{gymName ? " · " + gymName : ""}</Text>
                  <Text style={home.sessionTime}>{start}</Text>
                </Pressable>
              </Link>
            );
          })}
          {status === "ready" ? <Link href="/dashbord/sessions" style={home.link}>Voir le calendrier</Link> : null}
        </>
      ) : null}
    </View>
  );
}
