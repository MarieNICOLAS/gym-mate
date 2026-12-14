import { useState } from "react";
import { Pressable, StyleSheet, TextInput, View, type TextInputProps } from "react-native";
import { palette } from "../constants/palette";
import { styles } from "../styles/common";
import { MaterialIcon } from "./material-icon";

export function PasswordInput({
  fieldName,
  ...inputProps
}: Pick<TextInputProps, "value" | "onChangeText" | "editable" | "placeholder" | "autoComplete"> & {
  fieldName: string;
  accessibilityLabel: string;
}) {
  const [visible, setVisible] = useState(false);

  return (
    <View>
      <TextInput
        {...inputProps}
        style={[styles.input, passwordStyles.input]}
        placeholderTextColor={palette.muted}
        secureTextEntry={!visible}
        autoCapitalize="none"
        autoCorrect={false}
      />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${visible ? "Masquer" : "Afficher"} ${fieldName}`}
        onPress={() => setVisible((current) => !current)}
        style={passwordStyles.toggle}
      >
        <MaterialIcon
          name={visible ? "visibility_off" : "visibility"}
          color={palette.text}
        />
      </Pressable>
    </View>
  );
}

const passwordStyles = StyleSheet.create({
  input: { paddingRight: 52 },
  toggle: {
    position: "absolute",
    right: 2,
    top: 0,
    bottom: 0,
    width: 48,
    alignItems: "center",
    justifyContent: "center",
  },
});
