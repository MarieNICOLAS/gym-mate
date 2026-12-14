import { Text, type ColorValue } from "react-native";

export const materialSymbolsFont = "GymMateMaterialSymbols";

// Codepoints from Google Material Symbols.
const glyphs = {
  home: "\ue88a",
  calendar_month: "\uebcc",
  location_on: "\ue0c8",
  sms: "\ue625",
  person: "\ue7fd",
  notifications: "\ue7f4",
  logout: "\ue9ba",
  expand_more: "\ue5cf",
  expand_less: "\ue5ce",
  chevron_left: "\ue5cb",
  visibility: "\ue8f4",
  visibility_off: "\ue8f5",
  check: "\ue5ca",
  add: "\ue145",
  close: "\ue5cd",
  edit: "\ue3c9",
  search: "\ue8b6",
} as const;

export type MaterialIconName = keyof typeof glyphs;

export function MaterialIcon({
  name,
  color,
  size = 24,
}: {
  name: MaterialIconName;
  color: ColorValue;
  size?: number;
}) {
  return (
    <Text
      accessible={false}
      aria-hidden
      allowFontScaling={false}
      style={{
        color,
        fontFamily: materialSymbolsFont,
        fontSize: size,
        lineHeight: size,
        includeFontPadding: false,
      }}
    >
      {glyphs[name]}
    </Text>
  );
}
