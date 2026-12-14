import { Image } from "expo-image";
import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { palette } from "../constants/palette";

export function ProfileAvatar({ name, photoURL, size = 52 }: {
  name: string;
  photoURL?: string;
  size?: number;
}) {
  const [failedURL, setFailedURL] = useState<string>();
  const initial = Array.from(name.trim())[0]?.toLocaleUpperCase("fr-FR");
  return (
    <View style={[styles.avatar, { width: size, height: size, borderRadius: size / 2 }]}>
      {photoURL && failedURL !== photoURL ? (
        <Image
          source={photoURL}
          recyclingKey={photoURL}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          onError={() => setFailedURL(photoURL)}
        />
      ) : (
        <Text style={[styles.initials, { fontSize: size * 0.4 }]}>{initial || "?"}</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  avatar: {
    alignItems: "center", justifyContent: "center", overflow: "hidden",
    backgroundColor: palette.surfaceAlt,
  },
  initials: { color: palette.secondary, fontWeight: "700" },
});
