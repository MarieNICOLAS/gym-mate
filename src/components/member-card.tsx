import { useState } from "react";
import { MaterialIcon } from "./material-icon";
import { Link } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { palette } from "../constants/palette";
import { formatAvailability, LEVELS } from "../services/profile-validation";
import type { MemberProfile, WithId } from "../types/database";
import { ProfileAvatar } from "./profile-avatar";

export function MemberCard({ member }: { member: WithId<MemberProfile> }) {
  const [expanded, setExpanded] = useState(false);
  return (
    <View style={card.surface}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        accessibilityLabel={member.displayName + ", " + (member.level ? LEVELS[member.level] : "Niveau non renseigné")}
        onPress={() => setExpanded((open) => !open)}
        style={card.header}
      >
        <ProfileAvatar name={member.displayName} photoURL={member.photoURL} size={44} />
        <View style={card.name}>
          <Text style={card.title}>{member.displayName}</Text>
          <Text style={card.level}>{member.level ? LEVELS[member.level] : "Niveau non renseigné"}</Text>
        </View>
        <MaterialIcon name={expanded ? "expand_less" : "expand_more"} color={palette.secondary} />
      </Pressable>
      {expanded ? (
        <View style={{ gap: 12 }}>
          <View style={card.sports}>
            {member.sports.map((sport) => <Text key={sport} style={card.tag}>{sport}</Text>)}
          </View>
          <Text style={card.body}><Text style={card.label}>Objectif · </Text>{member.goal}</Text>
          <View>
            <Text style={card.label}>Disponibilités</Text>
            <Text style={card.body}>{formatAvailability(member.availability).join("\n") || "Non renseignées"}</Text>
          </View>
          <Link href={{ pathname: "/dashbord/member/[userId]", params: { userId: member.id } }} style={card.action}>
            Voir le profil de {member.displayName}
          </Link>
        </View>
      ) : null}
    </View>
  );
}

const card = StyleSheet.create({
  surface: { padding: 16, gap: 12, borderWidth: 1, borderColor: palette.border, backgroundColor: palette.surface, borderRadius: 16 },
  header: { flexDirection: "row", alignItems: "center", gap: 12 },
  name: { flex: 1, gap: 2 },
  title: { color: palette.text, fontSize: 18, fontWeight: "700" },
  level: { color: palette.muted, fontSize: 14 },
  sports: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  tag: { color: palette.secondary, backgroundColor: palette.surfaceAlt, borderRadius: 12, paddingVertical: 5, paddingHorizontal: 10, fontSize: 13 },
  label: { fontWeight: "600", color: palette.text, lineHeight: 21 },
  body: { color: palette.muted, fontSize: 14, lineHeight: 21 },
  action: { textAlign: "center", color: palette.link, fontWeight: "600", paddingTop: 12, borderTopWidth: 1, borderColor: palette.border },
});
