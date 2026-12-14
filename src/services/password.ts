export function passwordChecks(value: string) {
  return [
    { label: "8 caractères minimum", met: Array.from(value).length >= 8 },
    { label: "Une majuscule", met: /\p{Lu}/u.test(value) },
    { label: "Une minuscule", met: /\p{Ll}/u.test(value) },
    { label: "Un chiffre", met: /[0-9]/.test(value) },
    { label: "Un caractère spécial (!, @, #…)", met: /[\p{P}\p{S}]/u.test(value) },
  ];
}
