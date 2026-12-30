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

## Política de ramas y contribuciones

El flujo de trabajo usa dos ramas permanentes:

- `main`: versión estable publicada.
- `develop`: rama de integración. Todas las PR de cambios normales se dirigen primero a `develop`.

### Tipos y nombres de ramas

Usa un prefijo según el propósito del cambio:

| Prefijo | Uso | Ejemplo |
| --- | --- | --- |
| `feature/` | Nueva funcionalidad | `feature/save-game` |
| `fix/` | Corrección de errores | `fix/travel-hud-clock` |
| `test/` | Pruebas o cobertura de regresión | `test/night-threshold` |
| `refactor/` | Reestructuración sin cambiar el comportamiento esperado | `refactor/combat-system` |
| `docs/` | Documentación | `docs/branching-policy` |
| `hotfix/` | Corrección urgente en producción | `hotfix/game-startup` |

Los nombres deben ser descriptivos, breves, en minúsculas y con palabras separadas por guiones. Evita espacios, tildes y nombres genéricos.

### Flujo de trabajo

1. Actualiza `develop` antes de crear una rama de trabajo.
2. Crea cada rama desde `develop`, usando el prefijo y un nombre que describa el cambio.
3. Mantén cada rama centrada en una tarea concreta.
4. Añade o actualiza pruebas cuando corresponda.
5. Abre una PR de la rama de trabajo hacia `develop`; describe el problema, la solución y cómo se ha probado.
6. Comprueba que los tests automatizados pasan y revisa los cambios antes de integrar.
7. Integra mediante **Squash and merge**.
8. Cuando `develop` esté listo para publicar, abre una PR de `develop` hacia `main`.
9. Elimina las ramas de trabajo después de integrar sus PR.

### Protección de ramas

No se deben realizar commits directamente en `main` ni en `develop`, hacer force push ni borrar estas ramas. Los cambios deben integrarse mediante PR y con las comprobaciones automatizadas requeridas por las reglas de protección del repositorio.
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
