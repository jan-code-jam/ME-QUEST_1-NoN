export function createGameState() {
  return {
    col: 26,
    row: 3,
    f: 10,
    bonF: 1,
    ag: 7,
    bonAg: 0,
    in: 4,
    bonIn: -1,
    pa: 45,
    pd: 10,
    resistenciaMax: 40,
    danoSufrido: 0,
    exp: 0,
    dias: 1,
    minutosInicio: 480,
    minutosTotales: 480,
    minutosNocturnosAcumulados: 0,
    habilidades: {
      PACC: { total: 1, detalle: "0 hab + 1 F" },
      PAP: { total: -2, detalle: "0 hab + 0 Ag" },
      PD: { total: 0, detalle: "no + 0 Ag" },
      Huida: { total: 0, detalle: "no + 0 Ag" },
      General: { total: 1, detalle: "1 hab + 0 Ag" },
      Pericia: { total: 1, detalle: "2 hab - 1 In" },
      Percepcion: { total: 1, detalle: "2 hab - 1 In" },
      Magia: { total: 0, detalle: "1 hab - 1 In" },
    },
    equipado: {
      armadura: "Ninguna",
      capa: "Capa de viaje",
      daga: "Daga plateada (de Trancos)",
      bolsa: "Cinturón con bolsa",
    },
    dinero: { plata: 3, cobre: 0 },
    mochila: [
      { id: "espada", tipo: "arma" },
      { id: "lembas", tipo: "comida", cantidad: 7 },
      {
        id: "hierba_curativa",
        tipo: "curacion",
        cantidad: 3,
      },
      { id: "mapa", tipo: "especial" },
    ],
    diario: [],
    /*
      (Si prefieres que sea un array serializable para guardar partida en JSON más adelante, usa visitados: [] y en map-scene.js lo conviertes o compruebas con .includes(coordinate)).
    */
    //visitados: new Set(["2D"]), // o la coordenada inicial donde empiece el jugador
    ultimoCombate: null,
    visitados: ["1D"], // Nota: col: 26, row: 3 en coordTexto(26, 3) es "1D" (27 - 26 = 1, row 3 = "D")
  };
}
