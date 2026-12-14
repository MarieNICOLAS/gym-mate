import { StyleSheet } from "react-native";
import { palette } from "../constants/palette";

export const dashboardStyles = StyleSheet.create({
  content: { padding: 24, paddingBottom: 40, gap: 24, width: "100%", maxWidth: 720, alignSelf: "center" },
  eyebrow: { color: palette.link, fontSize: 12, fontWeight: "700", letterSpacing: 2 },
  title: { fontSize: 32, fontWeight: "700", color: palette.text },
  heading: { fontSize: 20, fontWeight: "700", color: palette.text },
  card: { padding: 24, gap: 12, backgroundColor: palette.surface, borderRadius: 20, borderWidth: 1, borderColor: palette.border },
  hero: { backgroundColor: palette.secondary, borderColor: palette.secondary },
  heroTitle: { fontSize: 26, fontWeight: "700", color: palette.textInverse },
  heroText: { fontSize: 16, lineHeight: 24, color: palette.secondaryLight },
  badge: { alignSelf: "flex-start", backgroundColor: palette.surfaceAlt, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20 },
  badgeText: { color: palette.link, fontSize: 12, fontWeight: "600" },
  avatar: { width: 72, height: 72, borderRadius: 36, backgroundColor: palette.primary, alignItems: "center", justifyContent: "center" },
  initial: { fontSize: 30, fontWeight: "700", color: palette.textInverse },
  profileHeader: { alignItems: "center", gap: 12 },
  field: { gap: 6, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: palette.border },
  value: { color: palette.text, fontSize: 17, lineHeight: 25 },
  headerSurface: { alignSelf: "stretch", width: "100%", backgroundColor: palette.secondary },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12, paddingHorizontal: 24, paddingVertical: 10 },
  brand: { fontSize: 22, fontWeight: "800", color: palette.textInverse },
  headerActions: { flexDirection: "row", alignItems: "center", gap: 8 },
  iconButton: { width: 44, height: 44, borderRadius: 22, backgroundColor: palette.primary, alignItems: "center", justifyContent: "center" },
  headerError: { color: palette.textInverse, paddingHorizontal: 24, paddingBottom: 10 },
  notifBadge: { position: "absolute", top: -4, right: -4, minWidth: 18, height: 18, borderRadius: 9, backgroundColor: palette.error, alignItems: "center", justifyContent: "center", paddingHorizontal: 4 },
  notifBadgeText: { color: palette.textInverse, fontSize: 11, fontWeight: "700" },
  // Filtres : chips sélectionnables.
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, borderWidth: 1, borderColor: palette.border, backgroundColor: palette.surface },
  chipActive: { backgroundColor: palette.primary, borderColor: palette.primary },
  chipText: { color: palette.text, fontSize: 14, fontWeight: "600" },
  chipTextActive: { color: palette.textInverse },
  section: { gap: 12 },
  sectionHeader: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 8 },
  filterButton: { flexDirection: "row", alignItems: "center", gap: 6, minHeight: 44 },
  sessionRow: { gap: 3, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: palette.border },
  // Cartes salles.
  gymCard: { width: 240, padding: 16, gap: 6, backgroundColor: palette.surface, borderRadius: 16, borderWidth: 2, borderColor: palette.border },
  gymCardActive: { borderColor: palette.primary },
  shortcut: { flex: 1, minWidth: 150, padding: 16, gap: 6, backgroundColor: palette.surface, borderRadius: 16, borderWidth: 1, borderColor: palette.border },
});

