import { Image } from "expo-image";
import type { ReactNode } from "react";
import { Pressable, useWindowDimensions, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { palette } from "../constants/palette";
import { dashboardStyles as page } from "../styles/dashboard";
import { MaterialIcon } from "./material-icon";

export function AppHeader({ onBack, children, feedback }: {
  onBack?: () => void;
  children?: ReactNode;
  feedback?: ReactNode;
}) {
  const { width } = useWindowDimensions();
  const compact = !!children && width < (onBack ? 374 : 322);

  return (
    <SafeAreaView edges={["top", "left", "right"]} style={page.headerSurface}>
      <View style={page.header}>
        <View style={[page.headerActions, { flex: 1 }]}>
          {onBack ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Revenir à la page précédente"
              onPress={onBack}
              style={page.iconButton}
            >
              <MaterialIcon name="chevron_left" color={palette.textInverse} />
            </Pressable>
          ) : null}
          {compact ? (
            <Image source={require("../../assets/brand/gymmate-favicon-purple.png")}
              accessibilityLabel="GymMate" accessible contentFit="contain"
              style={{ width: 44, height: 44 }} />
          ) : (
            <View style={page.brand}>
              <Image source={require("../../assets/brand/gymmate-header-light.png")}
                accessibilityLabel="GymMate" accessible contentFit="contain"
                style={{ width: "100%", height: 32 }} />
            </View>
          )}
        </View>
        {children}
      </View>
      {feedback}
    </SafeAreaView>
  );
}
