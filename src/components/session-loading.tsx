import { Image } from "expo-image";
import { ActivityIndicator, Text, View } from "react-native";
import { palette } from "../constants/palette";
import { styles } from "../styles/common";

export function SessionLoading() {
  return (
    <View style={[styles.screen, { alignItems: "center", justifyContent: "center", gap: 16 }]}>
      <Image source={require("../../assets/brand/gymmate-vertical-purple.png")}
        accessible accessibilityLabel="GymMate" contentFit="contain"
        style={{ width: 164, height: 131, alignSelf: "center" }} />
      <ActivityIndicator size="large" color={palette.secondary} />
      <Text style={styles.text}>Chargement de ton compte…</Text>
    </View>
  );
}
