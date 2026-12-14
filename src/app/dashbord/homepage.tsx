import { useRefreshOnFocus } from "../../hooks/use-refresh-on-focus";
import { Image } from "expo-image";
import {
    Link,
    router,
    useLocalSearchParams,
} from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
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
import { MaterialIcon } from "../../components/material-icon";
import { UpcomingSessions } from "../../components/upcoming-sessions";
import { palette } from "../../constants/palette";
import { useAuth } from "../../hooks/use-auth";
import { createDatabaseService } from "../../services/database";
import { db } from "../../services/firebase";
import { DAYS, LEVELS, SPORTS } from "../../services/profile-validation";
import { styles } from "../../styles/common";
import { dashboardStyles as page } from "../../styles/dashboard";
import { homeStyles as home } from "../../styles/home";
import type {
    Gym,
    MemberProfile,
    Sport,
    TrainingSession,
    WithId,
} from "../../types/database";

type DateFilter = "all" | "today" | "tomorrow" | "weekend";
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

function PartnerAvatar({
  name,
  photoURL,
}: {
  name: string;
  photoURL?: string;
}) {
  const [failedURL, setFailedURL] = useState<string>();
  return (
    <View
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      style={home.avatar}
    >
      {photoURL && photoURL !== failedURL ? (
        <Image
          source={photoURL}
          recyclingKey={photoURL}
          style={home.avatarImage}
          contentFit="cover"
          onError={() => setFailedURL(photoURL)}
        />
      ) : (
        <Text style={home.avatarInitial}>
          {name.trim().charAt(0).toLocaleUpperCase("fr-FR") || "?"}
        </Text>
      )}
    </View>
  );
}

export default function HomePage() {
  const { user, profile } = useAuth();
  const { search } = useLocalSearchParams<{ search?: string }>();
  const { width, fontScale } = useWindowDimensions();
  const scroll = useRef<ScrollView>(null);
  const [filterOffset, setFilterOffset] = useState<number | null>(null);
  const stacked = width < 350 || fontScale > 1.3;
  const uid = user?.uid;
  const myGymId = profile?.gymId ?? null;
  const [gyms, setGyms] = useState<WithId<Gym>[] | "error" | null>(null);
  const [sessions, setSessions] = useState<Sessions | "error" | null>(null);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [selectedGymId, setSelectedGymId] = useState<string | null>(null);
  const [sport, setSport] = useState<Sport | "all">("all");
  const [dateFilter, setDateFilter] = useState<DateFilter>("all");
  const [members, setMembers] = useState<MembersState | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [showAllPartners, setShowAllPartners] = useState(false);
  const [choosingPartner, setChoosingPartner] = useState(false);
  const gymId = selectedGymId ?? myGymId;
  const filtering = filtersOpen || search === "1";

  useEffect(() => {
    if (search === "1" && filterOffset !== null) {
      scroll.current?.scrollTo({ y: filterOffset, animated: true });
    }
  }, [search, filterOffset]);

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
  const now = new Date();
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

  function toggleFilters() {
    setFiltersOpen(!filtering);
    if (search) router.setParams({ search: "" });
  }

  function selectGym(id: string) {
    setSelectedGymId(id);
    setDateFilter("all");
    setShowAllPartners(false);
    setChoosingPartner(false);
  }

  return (
    <ScrollView
      ref={scroll}
      style={styles.screen}
      contentContainerStyle={page.content}
      keyboardShouldPersistTaps="handled"
    >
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
            home.column,
            home.overviewCard,
            stacked && home.stackedColumn,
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

      <View
        style={page.card}
        onLayout={({ nativeEvent }) => setFilterOffset(nativeEvent.layout.y)}
      >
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
            onPress={toggleFilters}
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

        {filtering ? (
          <View style={page.card}>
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
            <Text style={home.heading}>Salle</Text>
            <View style={page.chipRow}>
              {orderedGyms.map((gym) => (
                <Chip
                  key={gym.id}
                  label={gym.name}
                  active={gymId === gym.id}
                  onPress={() => selectGym(gym.id)}
                />
              ))}
            </View>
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
          </View>
        ) : null}
        {gyms === "error" ? (
          <Pressable accessibilityRole="button" onPress={retry}>
            <Text style={home.link}>Salles indisponibles. Réessayer</Text>
          </Pressable>
        ) : null}

        <View style={[home.columns, stacked && home.stacked]}>
          <View style={[home.column, stacked && home.stackedColumn]}>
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
                      timeZone: session.timeZone || "Europe/Paris",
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
            {isMyGym ? (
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
            ) : null}
          </View>

          <View style={[home.column, stacked && home.stackedColumn]}>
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
            {!isMyGym && myGymId ? (
              <View style={page.section}>
                <Text style={home.caption}>Seuls les membres de ta salle sont visibles.</Text>
                <Pressable accessibilityRole="button" onPress={() => selectGym(myGymId)}>
                  <Text style={home.link}>Voir les sportifs de ma salle</Text>
                </Pressable>
              </View>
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
              <Text style={home.caption}>Aucun partenaire trouvé.</Text>
            ) : null}
            {(showAllPartners || choosingPartner
              ? visiblePartners
              : visiblePartners.slice(0, 3)
            ).map((partner) => {
              return (
                <Link
                  key={partner.id}
                  href={{
                    pathname: "/dashbord/member/[userId]",
                    params: { userId: partner.id },
                  }}
                  asChild
                >
                  <Pressable style={home.partner}>
                    <PartnerAvatar name={partner.displayName} photoURL={partner.photoURL} />
                    <Text style={[home.caption, home.partnerText]}>
                      {partner.displayName}
                      {partner.level ? " · " + LEVELS[partner.level] : ""}
                    </Text>
                  </Pressable>
                </Link>
              );
            })}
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
      </View>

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
    </ScrollView>
  );
}
