# Aventuras en la Tierra Media

Prototipo web de librojuego inspirado en *Middle-earth Quest* y MERP. Incluye un mapa hexagonal interactivo, exploración, encuentros narrativos, combate e inventario.

## Ejecutar en local

El proyecto usa módulos ES y carga datos JSON mediante `fetch`, así que debe abrirse a través de un servidor HTTP y no directamente como `file://`.

```sh
python3 -m http.server 8000
```

Abre `http://localhost:8000`. Phaser 3 y Honeycomb.js se cargan desde CDN, por lo que el mapa requiere conexión a internet.

Las páginas auxiliares están disponibles en `/chat_trancos.html`, `/chat_cebadilla.html` y `/credits/`.

## Estructura

```text
assets/
  characters/    Retratos y animaciones de NPC
  credits/       Capas de la ilustración de créditos
data/            JSON del mapa, encuentros, enemigos, objetos y tiendas
src/
  data/          Carga y validación de datos
  dialogue/      Control compartido y configuraciones de diálogos por NPC
  game/          Estado, tiempo, inventario, combate y encuentros
  map/           Coordenadas y escena Phaser
  pages/         Entradas de páginas de diálogo y créditos
  ui/            Panel narrativo y hoja de personaje
tests/           Pruebas unitarias de las reglas del juego
credits/         Página y estilos de créditos
```

## Pruebas

```sh
npm test
```

## Diseño técnico

Consulta [`docs/game-engine-design.md`](docs/game-engine-design.md) para el flujo de estados, los contratos de datos, las responsabilidades de módulos y las decisiones técnicas pendientes.

## Tecnologías

- HTML, CSS y JavaScript con módulos ES.
- Phaser 3 para renderizar e interactuar con el mapa.
- Honeycomb.js para la geometría de la cuadrícula hexagonal.
- JSON para los datos narrativos y catálogos del juego.

## Roadmap

- [ ] Completar las pantallas de encuentros y combate.
- [ ] Completar diálogos con NPCs.
- [ ] Incorporar misiones y registro de eventos.
- [ ] Guardar automáticamente la partida en `localStorage`.

## Nota legal

Proyecto educativo y sin ánimo de lucro inspirado en las mecánicas de los librojuegos clásicos. *El Señor de los Anillos* y la Tierra Media son marcas registradas de sus respectivos propietarios.
