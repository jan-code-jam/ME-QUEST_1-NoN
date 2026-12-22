export const cebadilla = {
  name: "Cebadilla",
  portrait: new URL(
    "../../../assets/characters/cebadilla_idle.webp",
    import.meta.url,
  ).href,
  introduction:
    "Bree recibe cada noche a viajeros de todas las tierras. Procura no llamar demasiado la atención.",
  branches: {
    start: [
      {
        text: "¿Qué noticias tienes de Bree?",
        reply:
          "La posada está llena de rumores: forasteros con capa observan a todos los viajeros.",
        next: "start",
      },
      {
        text: "¿Necesitas ayuda con algo?",
        reply:
          "Por ahora vigilo los establos. Si oyes pasos en la noche, avisa a los vecinos.",
        next: "start",
      },
      {
        text: "Volver al mapa.",
        reply:
          "Cuídate en los caminos. Bree puede parecer segura, pero las sombras están cerca.",
        next: null,
        redirect: "index.html",
      },
    ],
  },
};
