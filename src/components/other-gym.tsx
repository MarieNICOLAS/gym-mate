import { useState } from "react";
import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { suggestedSlots, type DateFilter } from "../services/gym-slots";
import { styles } from "../styles/common";
import { dashboardStyles as page } from "../styles/dashboard";
import { homeStyles as home } from "../styles/home";
import type { Gym } from "../types/database";

export function OtherGym({ gym, filter, now, onReturn }: {
  gym: Gym;
  filter: DateFilter;
  now: Date;
  onReturn: () => void;
}) {
  const [visible, setVisible] = useState(false);
  const slots = suggestedSlots(gym.hours, filter, now);
  const close = () => setVisible(false);
  return (
    <View style={page.section}>
      <Text style={home.caption}>{gym.address}</Text>
      {gym.hours ? <Text style={home.caption}>{gym.hours}</Text> : null}
      <Text accessibilityRole="header" style={home.heading}>Créneaux possibles</Text>
      {slots.map((slot) => (
        <View key={slot} style={home.row}><Text style={home.sessionTitle}>{slot}</Text></View>
      ))}
      <Text style={home.caption}>
        {slots.length
          ? "Suggestions d’une heure selon les horaires d’ouverture, sans réservation. Vérifie les conditions d’accès auprès de la salle."
          : "Aucun créneau à suggérer pour cette période. Consulte les horaires de la salle."}
      </Text>
      <Pressable accessibilityRole="button" onPress={() => setVisible(true)} style={styles.button}>
        <Text style={styles.buttonText}>Voir les partenaires</Text>
      </Pressable>
      <Pressable accessibilityRole="button" onPress={onReturn}>
        <Text style={home.link}>Revenir à ma salle</Text>
      </Pressable>
      <Modal visible={visible} transparent animationType="fade" onRequestClose={close}>
        <View style={local.overlay}>
          <View accessibilityViewIsModal style={[page.card, local.dialog]}>
            <Text accessibilityRole="header" style={page.heading}>Partenaires de la salle</Text>
            <Text style={home.caption}>
              Ton profil GymMate n’est pas rattaché à {gym.name}. Seuls les membres de cette salle peuvent consulter ses sportifs.
            </Text>
            <Pressable accessibilityRole="button" onPress={onReturn} style={styles.button}>
              <Text style={styles.buttonText}>Voir les sportifs de ma salle</Text>
            </Pressable>
            <Pressable accessibilityRole="button" onPress={close} style={local.close}>
              <Text style={home.link}>Fermer</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const local = StyleSheet.create({
  overlay: { flex: 1, justifyContent: "center", alignItems: "center", padding: 18, backgroundColor: "rgba(26, 15, 41, 0.55)" },
  dialog: { width: "100%", maxWidth: 400 },
  close: { alignSelf: "center", padding: 10 },
});
