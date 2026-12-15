// Preserve the original sign-in identifiers and every linked document.
const originals = [
  ["lina", "Lina", "gym_sqy", "beginner", "Remise en forme", ["Musculation", "Cardio"], [[2, 1080, 1140], [4, 1110, 1200], [6, 600, 660]]],
  ["sami", "Sami", "gym_sqy", "intermediate", "Régularité", ["Musculation", "Cardio"], [[2, 1080, 1140], [5, 1080, 1170], [7, 600, 690]]],
  ["nora", "Nora", "gym_paris", "beginner", "Cardio", ["Cardio", "Fitness"], [[1, 1050, 1140], [3, 1080, 1170], [6, 660, 720]]],
  ["jade", "Jade", "gym_sqy", "intermediate", "Travailler la mobilité", ["Yoga", "Fitness"], [[1, 720, 780], [4, 1110, 1200], [7, 630, 720]]],
  ["malik", "Malik", "gym_sqy", "advanced", "Améliorer mon endurance", ["Cardio", "Cross-training"], [[2, 450, 510], [5, 1080, 1170], [6, 600, 690]]],
  ["ines", "Inès", "gym_versailles", "beginner", "Reprendre le sport", ["Fitness", "Cardio"], [[1, 1080, 1140], [3, 720, 780], [6, 570, 630]]],
  ["theo", "Théo", "gym_paris", "intermediate", "Gagner en force", ["Musculation", "Cross-training"], [[2, 1080, 1170], [4, 1080, 1170], [7, 660, 750]]],
  ["zoe", "Zoé", "gym_boisdarcy", "beginner", "Mieux bouger au quotidien", ["Yoga", "Cardio"], [[3, 1080, 1140], [5, 1080, 1140], [6, 600, 660]]],
  ["yanis", "Yanis", "gym_montigny", "advanced", "Préparer une course", ["Cardio", "Musculation"], [[1, 450, 510], [4, 1080, 1170], [7, 540, 630]]],
  ["emma", "Emma", "gym_voisins", "intermediate", "Renforcer le dos", ["Yoga", "Musculation"], [[2, 720, 780], [4, 1080, 1140], [6, 660, 720]]],
  ["leo", "Léo", "gym_saintcyr", "beginner", "Tenir deux entraînements par semaine", ["Fitness", "Cross-training"], [[1, 1080, 1140], [3, 1080, 1140], [7, 600, 660]]],
];

const names = {
  lina: "Marie", sami: "Pierre", nora: "Claire", jade: "Jeanne", malik: "Louis",
  ines: "Anne", theo: "François", zoe: "Thérèse", yanis: "Jean", emma: "Marguerite", leo: "Paul",
};

const additions = {
  gym_sqy: ["Lucie", "Gabriel", "Cécile", "Antoine"],
  gym_versailles: ["Joseph", "Élisabeth", "Bernard", "Madeleine", "Charles", "Agnès", "Martin"],
  gym_paris: ["Benoît", "Geneviève", "Thomas", "Monique", "Julien", "Catherine"],
  gym_boisdarcy: ["Vincent", "Brigitte", "Philippe", "Colette", "Augustin", "Rose", "André"],
  gym_montigny: ["Bernadette", "Michel", "Marthe", "Dominique", "Hélène", "Nicolas", "Sophie"],
  gym_voisins: ["Laurent", "Françoise", "Alexandre", "Blandine", "Jacques", "Véronique", "Étienne"],
  gym_saintcyr: ["Louise", "Matthieu", "Émilie", "Albert", "Isabelle", "Sylvestre", "Suzanne"],
};

const activities = [
  ["Préparer un 10 km", ["Cardio", "Stretching"]],
  ["Retrouver de la souplesse", ["Yoga", "Pilates"]],
  ["Progresser au développé couché", ["Musculation", "Fitness"]],
  ["Développer mon endurance", ["Cross-training", "Cardio"]],
  ["Améliorer ma posture", ["Pilates", "Stretching"]],
  ["Reprendre une activité régulière", ["Fitness", "Yoga"]],
  ["Gagner en puissance", ["Musculation", "Cross-training"]],
];
const levels = ["beginner", "intermediate", "advanced"];

export function demoMembers(remote = false) {
  const members = originals.map(([key, previous, gymId, level, goal, sports, slots]) => ({
    key, name: remote ? previous : names[key], previous, gymId, level, goal, sports, slots,
  }));
  if (remote) return members;
  Object.entries(additions).forEach(([gymId, group], gymIndex) => {
    group.forEach((name, i) => {
      const key = name.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
      const [goal, sports] = activities[(i + gymIndex) % activities.length];
      const start = [540, 720, 1050, 1110, 1140][(i + gymIndex) % 5];
      const slots = [
        [1 + i % 5, start, start + 60],
        [1 + (i + 2) % 5, 1080, 1170],
        [gymId === "gym_boisdarcy" ? 6 : 6 + i % 2, 630, 690],
      ].sort(([a], [b]) => a - b);
      members.push({ key, name, gymId, level: levels[(i + gymIndex) % 3], goal, sports, slots });
    });
  });
  return members;
}

export function needsRename(account, currentName) {
  return !!account.previous && account.previous !== account.name && currentName === account.previous;
}
