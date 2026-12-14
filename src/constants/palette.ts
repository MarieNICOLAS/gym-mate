// Charte GymMate : les 5 couleurs de marque, puis les rôles qui les utilisent.
export const brand = {
  jacarta: "#3F2A52",
  darkBlueGray: "#75619D",
  wisteria: "#BEAEDB",
  brightGray: "#E6EFF7",
  blackCoffee: "#3A2D34",
} as const;

export const palette = {
  background: "#FFF9FB",
  header: "#EFE8FA",
  surface: "#FFFFFF",
  surfaceAlt: brand.wisteria,

  text: brand.blackCoffee,
  muted: brand.darkBlueGray,
  textInverse: "#FFFFFF",

  primary: brand.darkBlueGray,
  primaryDark: brand.jacarta,
  primaryLight: brand.wisteria,

  secondary: brand.jacarta,
  secondaryLight: brand.wisteria,

  border: brand.wisteria,
  link: brand.jacarta,

  success: "#29875B",
  warning: "#F5B942",
  error: "#D95D5D",
  info: "#3B82F6",
};
