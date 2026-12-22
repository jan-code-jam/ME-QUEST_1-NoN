export const trancos = {
  name: "Trancos",
  portrait: new URL(
    "../../../assets/characters/trancos_idle.webp",
    import.meta.url,
  ).href,
  talkingPortrait: new URL(
    "../../../assets/characters/trancos.gif",
    import.meta.url,
  ).href,
  introduction:
    "Llamas mucho la atención para alguien que intenta pasar desapercibido, pequeño hobbit.",
  branches: {
    start: [
      {
        text: "¿Quién eres y qué sabes sobre mí?",
        reply:
          "En estas tierras me llaman Trancos. Y sé que llevas algo que los Jinetes Negros llevan días rastreando.",
        next: "start",
      },
      {
        text: "No necesito la ayuda de un montaraz.",
        reply:
          "No llegarás vivo ni a la Cima de los Vientos sin mí. Habla bajo; las paredes de Bree tienen oídos.",
        next: "start",
      },
      {
        text: "Háblame de los Jinetes Negros.",
        reply:
          "Son los Nazgûl, espectros del Anillo. No ven como nosotros, pero huelen la sangre viva y sienten el peso que ocultas.",
        next: "start",
      },
      {
        text: "De acuerdo, te escucharé. (Salir)",
        reply:
          "Bien. Prepárate para partir antes del alba. No dormiremos en las habitaciones esta noche.",
        next: null,
        redirect: "index.html",
      },
    ],
  },
};
