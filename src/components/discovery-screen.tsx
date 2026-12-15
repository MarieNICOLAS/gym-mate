import { displayZone } from "../services/training";
import { Link } from "expo-router";
import { useCallback, useState } from "react";
import { useRefreshOnFocus, useScreenTime } from "../hooks/use-refresh-on-focus";
import type { DateFilter } from "../services/gym-slots";
import { MemberCard } from "./member-card";
import { OtherGym } from "./other-gym";
import {
    ActivityIndicator,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    View,
    useWindowDimensions,
} from "react-native";
import { MaterialIcon } from "./material-icon";
import { UpcomingSessions } from "./upcoming-sessions";
import { palette } from "../constants/palette";
import { useAuth } from "../hooks/use-auth";
import { createDatabaseService } from "../services/database";
import { db } from "../services/firebase";
import { DAYS, LEVELS, SPORTS } from "../services/profile-validation";
import { styles } from "../styles/common";
import { dashboardStyles as page } from "../styles/dashboard";
import { homeStyles as home } from "../styles/home";
import type {
    Gym,
    MemberProfile,
    Sport,
    TrainingSession,
    WithId,
} from "../types/database";

type Partner = WithId<MemberProfile>;
type Sessions = WithId<TrainingSession>[];
type MembersState = {
  gymId: string;
  result: Partner[] | "error" | null;
};

const DATE_FILTERS: [DateFilter, string][] = [
  ["all", "Tous"],
  ["today", "Aujourd’hui"],
  ["tomorrow", "Demain"],
  ["weekend", "Week-end"],
];

function dayOf(date: Date): number {
  return ((date.getDay() + 6) % 7) + 1;
}

function dateMatches(date: Date, filter: DateFilter, today: Date): boolean {
  if (filter === "all") return true;
  if (filter === "weekend") return dayOf(date) >= 6;
  const target = new Date(today);
  if (filter === "tomorrow") target.setDate(target.getDate() + 1);
  return date.toDateString() === target.toDateString();
}

function Chip({
  label,
  active,
  onPress,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: active }}
      onPress={onPress}
      style={[page.chip, active && page.chipActive]}
    >
      <Text style={[page.chipText, active && page.chipTextActive]}>
        {label}
      </Text>
    </Pressable>
  );
}

export function DiscoveryScreen({ search = false }: { search?: boolean }) {
  const { user, profile } = useAuth();
  const [gymQuery, setGymQuery] = useState("");
  const { width, fontScale } = useWindowDimensions();
  const stackDiscovery = width < 720 || fontScale > 1.15;
  const stacked = width < 350 || fontScale > 1.3;
  const uid = user?.uid;
  const myGymId = profile?.gymId ?? null;
  const [gyms, setGyms] = useState<WithId<Gym>[] | "error" | null>(null);
  const [sessions, setSessions] = useState<Sessions | "error" | null>(null);
  const [filtering, setFiltering] = useState(search);
  const [query, setQuery] = useState("");
  const [selectedGymId, setSelectedGymId] = useState<string | null>(null);
  const [sport, setSport] = useState<Sport | "all">("all");
  const [dateFilter, setDateFilter] = useState<DateFilter>("all");
  const [members, setMembers] = useState<MembersState | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [showAllPartners, setShowAllPartners] = useState(false);
  const [choosingPartner, setChoosingPartner] = useState(false);
  const gymId = selectedGymId ?? myGymId;
  useRefreshOnFocus(
    attempt,
    useCallback(() => {
      if (!uid) return;
      let active = true;
      const service = createDatabaseService(db, uid);
      void service.listGyms().then(
        (list) => {
          if (active) setGyms(list);
        },
        () => {
          if (active) setGyms("error");
        },
      );
      void service.listSessions().then(
        (list) => {
          if (active) setSessions(list);
        },
        () => {
          if (active) setSessions("error");
        },
      );
      return () => {
        active = false;
      };
    }, [uid]),
  );

  useRefreshOnFocus(
    attempt,
    useCallback(() => {
      if (!uid || !gymId || gymId !== myGymId) return;
      let active = true;
      setMembers({ gymId, result: null });
      const request = createDatabaseService(db, uid).listGymMembers(gymId);
      void request.then(
        (list) => {
          if (active) setMembers({ gymId, result: list });
        },
        () => {
          if (active) setMembers({ gymId, result: "error" });
        },
      );
      return () => {
        active = false;
      };
    }, [uid, gymId, myGymId]),
  );

  const gymList = Array.isArray(gyms) ? gyms : [];
  const orderedGyms = [...gymList].sort(
    (first, second) =>
      Number(second.id === myGymId) - Number(first.id === myGymId),
  );
  const selectedGym = gymList.find((gym) => gym.id === gymId);
  const isMyGym = gymId === myGymId;
  const now = new Date(useScreenTime());
  const gymSearch = gymQuery.trim().toLocaleLowerCase("fr-FR");
  const matches = orderedGyms.filter((gym) =>
    (gym.name + " " + gym.city).toLocaleLowerCase("fr-FR").includes(gymSearch),
  );
  const chooseMatch = !!gymSearch && matches.length !== 1;
  const today = now.toLocaleDateString("fr-FR", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
  const todayLabel =
    today.charAt(0).toLocaleUpperCase("fr-FR") + today.slice(1);
  const name =
    profile?.displayName?.trim() || user?.displayName?.trim() || "toi";
  const memberResult = isMyGym && members?.gymId === gymId ? members.result : null;
  const searchName = query.trim().toLocaleLowerCase("fr-FR");
  const targetDay =
    dateFilter === "tomorrow" ? (dayOf(now) % 7) + 1 : dayOf(now);
  const visiblePartners = (
    Array.isArray(memberResult) ? memberResult : []
  ).filter(
    (member) =>
      member.id !== uid &&
      (sport === "all" || member.sports.includes(sport)) &&
      member.displayName.toLocaleLowerCase("fr-FR").includes(searchName) &&
      (dateFilter === "all" ||
        member.availability.some((slot) =>
          dateFilter === "weekend" ? slot.day >= 6 : slot.day === targetDay,
        )),
  );
  const upcoming = Array.isArray(sessions)
    ? sessions.filter(
        (session) =>
          session.status === "planned" &&
          session.startsAt.toMillis() > now.getTime(),
      )
    : [];
  const gymSessions = upcoming.filter(
    (session) =>
      session.gymId === gymId &&
      (sport === "all" || session.sport === sport) &&
      dateMatches(session.startsAt.toDate(), dateFilter, now),
  );
  const completed = Array.isArray(sessions)
    ? sessions.filter((session) => session.status === "done")
    : null;
  const availability = [
    ...new Set(profile?.availability.map((slot) => DAYS[slot.day - 1])),
  ].join(", ");

  function retry() {
    setAttempt((value) => value + 1);
  }

  function selectGym(id: string) {
    setSelectedGymId(id);
    setGymQuery("");
    setQuery("");
    setSport("all");
    setShowAllPartners(false);
    setChoosingPartner(false);
  }

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={page.content}
      keyboardShouldPersistTaps="handled"
    >
      {search ? (
        <Text accessibilityRole="header" style={page.title}>Recherche</Text>
      ) : (
        <>
          <View style={[page.card, page.hero]}>
            <View style={home.greeting}>
              <Text accessibilityRole="header" style={page.heroTitle}>
                Bonjour {name}
              </Text>
              <Text style={home.date}>{todayLabel}</Text>
            </View>
            <Text style={page.heroText}>Prêt à te dépenser ? À toi de jouer !</Text>
          </View>

          <View style={[home.columns, stacked && home.stacked]}>
            <View
              style={[
                page.card,
                home.overviewCard,
                stacked ? home.stackedColumn : home.column,
              ]}
            >
              <Link href="/profile-edit" asChild>
                <Pressable
                  accessibilityLabel="Modifier mon profil sportif"
                  style={home.control}
                >
                  <Text accessibilityRole="header" style={home.heading}>
                    Profil
                  </Text>
                  <MaterialIcon name="edit" color={palette.secondary} size={17} />
                </Pressable>
              </Link>
              {profile?.level ? (
                <Text style={home.caption}>Niveau · {LEVELS[profile.level]}</Text>
              ) : null}
              {profile?.goal ? (
                <Text style={home.caption}>Objectif · {profile.goal}</Text>
              ) : null}
              {profile?.sports.length ? (
                <Text style={home.caption}>
                  Sports · {profile.sports.join(", ")}
                </Text>
              ) : null}
              {availability ? (
                <Text style={home.caption}>Disponibilités · {availability}</Text>
              ) : null}
            </View>

            <UpcomingSessions
              gyms={gymList}
              upcoming={upcoming}
              status={
                sessions === "error" ? "error" : sessions ? "ready" : "loading"
              }
              onRetry={retry}
              stacked={stacked}
            />
          </View>

        </>
      )}

      <View style={[page.card, width < 440 && { padding: 14 }]}>
        <View style={home.control}>
          {selectedGym ? (
            <Link
              href={{
                pathname: "/gym/[gymId]",
                params: { gymId: selectedGym.id },
              }}
              asChild
            >
              <Pressable
                accessibilityLabel={"Voir les détails de " + selectedGym.name}
                style={StyleSheet.flatten([home.control, home.sectionTitle])}
              >
                <Text
                  accessibilityRole="header"
                  style={[page.heading, home.sectionTitle]}
                >
                  {selectedGym.name}
                </Text>
              </Pressable>
            </Link>
          ) : (
            <Text
              accessibilityRole="header"
              style={[page.heading, home.sectionTitle]}
            >
              Salle favorite
            </Text>
          )}
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ expanded: filtering }}
            onPress={() => setFiltering((open) => !open)}
            style={[page.chip, page.filterButton]}
          >
            <Text style={page.chipText}>Filtrer</Text>
            <MaterialIcon
              name={filtering ? "expand_less" : "expand_more"}
              color={palette.secondary}
              size={20}
            />
          </Pressable>
        </View>

        {isMyGym ? <Link href="/dashbord/gyms" style={home.link}>Ma salle et ses sportifs</Link> : null}
        {filtering ? (
          <View style={page.section}>
            <Text style={home.heading}>Salle</Text>
            <TextInput
              accessibilityLabel="Nom de la salle ou ville"
              placeholder="Nom de la salle ou ville"
              placeholderTextColor={palette.muted}
              value={gymQuery}
              onChangeText={setGymQuery}
              style={styles.input}
            />
            {gymSearch && !matches.length ? (
              <Text style={home.caption}>Aucune salle trouvée.</Text>
            ) : null}
            <View style={page.chipRow}>
              {matches.map((gym) => (
                <Chip
                  key={gym.id}
                  label={gym.name}
                  active={gymId === gym.id}
                  onPress={() => selectGym(gym.id)}
                />
              ))}
            </View>
            {isMyGym ? (
              <>
                <Text style={home.heading}>Partenaire</Text>
                <TextInput
                  accessibilityLabel="Rechercher un partenaire"
                  placeholder="Nom du partenaire"
                  placeholderTextColor={palette.muted}
                  value={query}
                  onChangeText={setQuery}
                  style={styles.input}
                />
                <Text style={home.heading}>Sport</Text>
                <View style={page.chipRow}>
                  <Chip
                    label="Tous"
                    active={sport === "all"}
                    onPress={() => setSport("all")}
                  />
                  {SPORTS.map((item) => (
                    <Chip
                      key={item}
                      label={item}
                      active={sport === item}
                      onPress={() => setSport(item)}
                    />
                  ))}
                </View>
              </>
            ) : null}
            <Text style={home.heading}>Date</Text>
            <View style={page.chipRow}>
              {DATE_FILTERS.map(([value, label]) => (
                <Chip
                  key={value}
                  label={label}
                  active={dateFilter === value}
                  onPress={() => setDateFilter(value)}
                />
              ))}
            </View>
            <Pressable
              accessibilityRole="button"
              disabled={chooseMatch}
              style={[styles.button, chooseMatch && { opacity: 0.5 }]}
              onPress={() => {
                if (gymSearch && matches.length === 1 && matches[0].id !== gymId) {
                  selectGym(matches[0].id);
                }
                setGymQuery("");
                setFiltering(false);
              }}
            >
              <Text style={styles.buttonText}>
                {chooseMatch ? "Sélectionne une salle" : "Afficher les résultats"}
              </Text>
            </Pressable>
          </View>
        ) : null}
        {gyms === null ? <ActivityIndicator accessibilityLabel="Chargement des salles" /> : null}
        {Array.isArray(gyms) && !gyms.length ? (
          <Pressable accessibilityRole="button" onPress={retry}>
            <Text style={home.link}>Aucune salle disponible. Actualiser</Text>
          </Pressable>
        ) : null}
        {gyms === "error" ? (
          <Pressable accessibilityRole="button" onPress={retry}>
            <Text style={home.link}>Salles indisponibles. Réessayer</Text>
          </Pressable>
        ) : null}

        {!isMyGym ? (
          selectedGym && myGymId ? (
            <OtherGym key={selectedGym.id} gym={selectedGym} filter={dateFilter} now={now}
              onReturn={() => {
                selectGym(myGymId);
                setFiltering(false);
              }} />
          ) : null
        ) : (
          <View style={stackDiscovery ? discovery.stack : home.columns}>
            <View style={stackDiscovery ? home.stackedColumn : home.column}>
              <View style={home.columnTitle}>
                <Text accessibilityRole="header" style={home.heading}>
                  Prochaines séances
                </Text>
              </View>
              {sessions === null ? (
                <ActivityIndicator accessibilityLabel="Chargement des créneaux" />
              ) : null}
              {sessions === "error" ? (
                <Pressable accessibilityRole="button" onPress={retry}>
                  <Text style={home.link}>Créneaux indisponibles. Réessayer</Text>
                </Pressable>
              ) : null}
              {Array.isArray(sessions) && !gymSessions.length ? (
                <Text style={home.caption}>
                  Aucune séance prévue dans cette salle.
                </Text>
              ) : null}
              {gymSessions.slice(0, 3).map((session) => (
                <Link key={session.id} href="/dashbord/sessions" asChild>
                  <Pressable style={home.row}>
                    <Text style={home.sessionTitle}>{session.sport}</Text>
                    <Text style={home.sessionTime}>
                      {session.startsAt.toDate().toLocaleString("fr-FR", {
                        timeZone: displayZone(session.timeZone),
                        weekday: "short",
                        day: "numeric",
                        month: "short",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </Text>
                  </Pressable>
                </Link>
              ))}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Proposer une séance"
                accessibilityState={{ expanded: choosingPartner }}
                onPress={() => setChoosingPartner((open) => !open)}
                style={page.iconButton}
              >
                <MaterialIcon
                  name={choosingPartner ? "close" : "add"}
                  color={palette.textInverse}
                  size={22}
                />
              </Pressable>
            </View>

            <View style={stackDiscovery ? home.stackedColumn : home.column}>
              <View style={home.columnTitle}>
                <Text accessibilityRole="header" style={home.heading}>
                  Partenaires
                </Text>
              </View>
              {choosingPartner && visiblePartners.length ? (
                <Text accessibilityLiveRegion="polite" style={home.caption}>
                  Choisis un partenaire pour proposer une séance.
                </Text>
              ) : null}
              {isMyGym && memberResult === null && gymId ? (
                <ActivityIndicator accessibilityLabel="Chargement des partenaires" />
              ) : null}
              {memberResult === "error" ? (
                <Pressable accessibilityRole="button" onPress={retry}>
                  <Text style={home.link}>
                    Partenaires indisponibles. Réessayer
                  </Text>
                </Pressable>
              ) : null}
              {Array.isArray(memberResult) && !visiblePartners.length ? (
                memberResult.length ? (
                  <Pressable accessibilityRole="button" onPress={() => {
                    setQuery("");
                    setSport("all");
                    setDateFilter("all");
                  }}>
                    <Text style={home.link}>Aucun résultat. Effacer les filtres</Text>
                  </Pressable>
                ) : (
                  <Pressable accessibilityRole="button" onPress={retry}>
                    <Text style={home.link}>Aucun autre sportif dans ta salle. Actualiser</Text>
                  </Pressable>
                )
              ) : null}
              {(showAllPartners || choosingPartner
                ? visiblePartners
                : visiblePartners.slice(0, 3)
              ).map((partner) => (
                <MemberCard key={partner.id} member={partner} />
              ))}
              {visiblePartners.length > 3 && !choosingPartner ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ expanded: showAllPartners }}
                  onPress={() => setShowAllPartners((open) => !open)}
                >
                  <Text style={home.link}>
                    {showAllPartners ? "Voir moins" : "Voir tous les partenaires"}
                  </Text>
                </Pressable>
              ) : null}
            </View>
          </View>
        )}
      </View>

      {!search ? (
        <View style={page.card}>
          <Text accessibilityRole="header" style={page.heading}>
            Mes stats
          </Text>
          <View style={home.statsBody}>
            {completed ? (
              <View
                accessibilityLabel={completed.length + " séances terminées"}
                accessible
                style={home.statCircle}
              >
                <Text style={home.statTotal}>{completed.length}</Text>
              </View>
            ) : null}
            <View style={home.statList}>
              {completed ? (
                <Text style={home.caption}>Séances terminées</Text>
              ) : null}
              {sessions === null ? (
                <ActivityIndicator accessibilityLabel="Chargement des statistiques" />
              ) : null}
              {sessions === "error" ? (
                <Pressable accessibilityRole="button" onPress={retry}>
                  <Text style={home.link}>
                    Statistiques indisponibles. Réessayer
                  </Text>
                </Pressable>
              ) : null}
              {profile?.sports.length ? (
                <Text style={home.caption}>
                  Sports · {profile.sports.join(", ")}
                </Text>
              ) : null}
            </View>
          </View>
        </View>
      ) : null}
    </ScrollView>
  );
}

const discovery = StyleSheet.create({
  stack: { gap: 24, alignItems: "stretch" },
});
