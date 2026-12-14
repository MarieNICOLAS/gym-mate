const basicFit = "https://www.basic-fit.com/fr-fr/clubs/basic-fit-";
const daily = "Tous les jours, 6 h – 22 h 30";
const workout = "Espaces de musculation et de cardio-training.";

export const gyms = {
  gym_sqy: {
    name: "Basic-Fit Guyancourt", city: "Guyancourt",
    address: "4 rue Denis Papin, 78280 Guyancourt",
    website: basicFit + "guyancourt-rue-denis-papin-521d180b5b264c7a99da6790e856b55b.html",
    description: workout, hours: daily, coordinates: [48.76749, 2.06623],
  },
  gym_versailles: {
    name: "Basic-Fit Versailles Jouvencel", city: "Versailles",
    address: "15 rue Jouvencel, 78000 Versailles",
    website: basicFit + "versailles-rue-jouvencel-65dff92d7eca4de889803be67267b696.html",
    description: workout, hours: daily, coordinates: [48.80306, 2.13368],
  },
  gym_paris: {
    name: "Basic-Fit Paris Tolbiac", city: "Paris",
    address: "83 rue du Chevaleret, 75013 Paris",
    website: basicFit + "paris-rue-tolbiac-55c55a2476944b9b9e8b2f113f59cd02.html",
    description: workout, hours: "Lundi à vendredi, 6 h – 22 h 30 · Samedi et dimanche, 9 h – 19 h",
    coordinates: [48.82922, 2.37577],
  },
  gym_boisdarcy: {
    name: "AirTime Training", city: "Bois-d’Arcy",
    address: "2 rue Charlie Chaplin, 78390 Bois-d’Arcy",
    website: "https://www.airtime-training.fr/contact",
    description: "CrossFit, Hyrox, Pilates et accompagnement sportif.",
    hours: "Lundi à vendredi, 7 h – 21 h · Samedi, 10 h 30 – 12 h · Dimanche fermé",
    email: "contact@airtime-training.fr", phone: "06 18 74 15 88",
    coordinates: [48.800357, 2.013760],
  },
  gym_montigny: {
    name: "Basic-Fit SQY Ouest", city: "Montigny-le-Bretonneux",
    address: "Centre commercial SQY Ouest, 1 avenue de la Source de la Bièvre, 78180 Montigny-le-Bretonneux",
    website: basicFit + "montigny-le-bretonneux-centre-commercial-sqy-ouest-d5ca408905d54199988183af6796e42f.html",
    description: workout, hours: daily, coordinates: [48.78393, 2.04007],
  },
  gym_voisins: {
    name: "Centre sportif Les Pyramides", city: "Voisins-le-Bretonneux",
    address: "4 mail de Schenefeld, 78960 Voisins-le-Bretonneux",
    website: "https://www.sports.gouv.fr/centre-sportif-les-pyramides",
    description: "Complexe municipal multisports avec des salles de gymnastique et des espaces spécialisés.",
    phone: "01 30 44 01 80",
    hours: "Lundi à vendredi, 8 h 30 - 22 h 30 · Samedi, 9 h - 21 h · Dimanche, 9 h - 12 h. Les horaires du week-end varient selon les événements.",
    coordinates: [48.76086, 2.04643],
  },
  gym_saintcyr: {
    name: "Fitness Park Saint-Cyr-l’École", city: "Saint-Cyr-l’École",
    address: "Avenue du Colonel Fabien, 78210 Saint-Cyr-l’École",
    website: "https://www.fitnesspark.fr/club/saint-cyr-lecole/",
    description: "Musculation, cardio-training, zone Hyrox, cycling et cours vidéo.",
    hours: "Tous les jours, 6 h – 23 h", phone: "01 30 52 98 38",
    coordinates: [48.8076893, 2.059615],
  },
};
