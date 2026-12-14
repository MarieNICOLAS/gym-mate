import { ActivityIndicator, Text, View } from "react-native";
import { palette } from "../constants/palette";
import { styles } from "../styles/common";

export function SessionLoading() {
  return (
    <View style={[styles.screen, { alignItems: "center", justifyContent: "center", gap: 16 }]}>
      <ActivityIndicator size="large" color={palette.secondary} />
      <Text style={styles.text}>Chargement de ton compte…</Text>
    </View>
  );
}
