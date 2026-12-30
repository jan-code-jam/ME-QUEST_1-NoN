import { coordTexto, parseCoord } from "./coordinates.js";
import { isModalOpen } from "../ui/modal.js";

const TERRAIN_COLORS = {
  llanura: 0x6b7038,
  camino: 0x8c734b,
  bosque: 0x2d4a26,
  colina: 0x57534a,
  rio: 0x355c7d,
  pantano: 0x3b4d3b,
  pueblo: 0x9e622b,
};

export function startMapGame({ state, data, onMove, onInvalidMove, onReady }) {
  const Phaser = window.Phaser;
  const Honeycomb = window.Honeycomb;

  if (!Phaser || !Honeycomb) {
    throw new Error("No se pudieron cargar Phaser y Honeycomb desde sus CDN.");
  }

  const { defineHex, Grid, rectangle } = Honeycomb;
  const Hex = defineHex({
    dimensions: 38,
    orientation: Honeycomb.Orientation.POINTY,
    origin: "topLeft",
    offset: 1,
  });
  const grid = new Grid(Hex, rectangle({ width: 27, height: 8 }));
  const config = {
    type: Phaser.AUTO,
    parent: "mapa-container",
    backgroundColor: "#1f1c17",
    pixelArt: true,
    scale: {
      mode: Phaser.Scale.RESIZE,
      width: "100%",
      height: "100%",
    },
    scene: { preload, create },
  };

  function getVisualDirection(fromHex, toHex) {
    const dx = toHex.x - fromHex.x;
    const dy = toHex.y - fromHex.y;
    if (Math.abs(dy) < 5) return dx > 0 ? "E" : "O";
    if (dy < 0) return dx > 0 ? "NE" : "NO";
    return dx > 0 ? "SE" : "SO";
  };
  
  function preload() {
    this.load.image("player-token", "./assets/map_icons/player_token.png");
  }
  
  function create() {
    const scene = this;
    const offsetX = 60;
    const offsetY = 60;
    const worldWidth = 1860;
    const worldHeight = 560;
    let playerMarker;
    let dragging = false;
    let isMoving = false;

    // controlar el tono nocturno sin afectar al sprite del jugador
    const hexPolygons = [];
    let isNightMode = false;
    /*
      (Asegúrate de registrar la casilla inicial nada más empezar: if (!Array.isArray(state.visitados)) state.visitados = []; y añadir coordTexto(state.col, state.row) si no está).
      En hexPolygons guarda también la referencia al objeto hex y su coordinate
    */

    let isDebug = new URLSearchParams(window.location.search).has("debug");
    const debugLabels = [];

    // Preparar el tooltip único del hex
    const hoverTooltip = scene.add
      .text(0, 0, "", {
        fontSize: "12px",
        fill: "#f5ebd6",
        backgroundColor: "#14120e",
        padding: { x: 6, y: 3 },
      })
      .setOrigin(0.5, 1.4)
      .setDepth(20)
      .setVisible(false);

    // Activar el modo depuración
    // Al pulsar la tecla D: Alterna isDebug = !isDebug, muestra/oculta debugLabels y llama a updateMapVisibility()
    scene.input.keyboard?.on("keydown-D", () => {
      //const nextVisible = debugLabels.length > 0 ? !debugLabels[0].visible : false;
      isDebug = !isDebug;
      debugLabels.forEach((label) => label.setVisible(isDebug));
      updateMapVisibility();
    });

    const camera = scene.cameras.main;
    camera.setBounds(0, 0, worldWidth, worldHeight);
    const resizeCamera = () => {
      camera.setSize(scene.scale.width, scene.scale.height);
      camera.setZoom(
        Math.max(
          1,
          scene.scale.width / worldWidth,
          scene.scale.height / worldHeight,
        ),
      );
    };
    resizeCamera();
    camera.centerOn(worldWidth, worldHeight / 2);
    scene.scale.on("resize", resizeCamera);

    scene.input.on("pointermove", (pointer) => {
      if (isModalOpen() || !pointer.isDown) return;
      if (Math.hypot(pointer.x - pointer.downX, pointer.y - pointer.downY) > 6) {
        dragging = true;
      }
      camera.scrollX -=
        (pointer.x - pointer.prevPosition.x) / camera.zoom;
      camera.scrollY -=
        (pointer.y - pointer.prevPosition.y) / camera.zoom;
    });

    scene.input.on("pointerup", () => {
      setTimeout(() => {
        dragging = false;
      }, 50);
    });

    grid.forEach((hex) => {
      const coordinate = coordTexto(hex.col, hex.row);
      const location = data.mapByCoord.get(coordinate);
      const fill = location
        ? TERRAIN_COLORS[location.tipo] || 0x3a352c
        : 0x3a352c;
      const points = hex.corners.map((point) => ({
        x: point.x + offsetX,
        y: point.y + offsetY,
      }));
      const polygon = scene.add
        .polygon(0, 0, points, fill)
        .setOrigin(0);
      // Al crear polygon, ponle borde invisible por defecto si no estás en debug
      polygon.setStrokeStyle(isDebug ? 2 : 0, 0x14120e);
      polygon.setInteractive(
        new Phaser.Geom.Polygon(points),
        Phaser.Geom.Polygon.Contains,
      );

      //hexPolygons.push({ polygon, fill });
      hexPolygons.push({ polygon, fill, hex, coordinate });

      const debugText = scene.add
      .text(hex.x + offsetX, hex.y + offsetY + 22, coordinate, {
        fontSize: "11px",
        fill: "#f5ebd6",
        fontStyle: "bold",
      })
      .setOrigin(0.5)
      .setDepth(5)
      .setVisible(isDebug);
      
      debugLabels.push(debugText);

      polygon.on("pointerover", () => {
          if (isModalOpen()) return;
          const currentHex = grid.getHex({ col: state.col, row: state.row });
          if (grid.distance(currentHex, hex) === 1) {
            polygon.setDepth(2);
            polygon.setStrokeStyle(3, 0xfacc15);
            scene.tweens.killTweensOf(polygon);
            scene.tweens.add({
              targets: polygon,
              alpha: 0.62,
              duration: 600,
              yoyo: true,
              repeat: -1,
              ease: "Sine.easeInOut",
            });

            const label = location?.nombre
              ? `${location.nombre} (${coordinate})`
              : coordinate;
            hoverTooltip
              .setText(label)
              .setPosition(hex.x + offsetX, hex.y + offsetY - 12)
              .setVisible(true);
          }
        });

        polygon.on("pointerout", () => {
          scene.tweens.killTweensOf(polygon);
          polygon.setDepth(0);
          //polygon.setAlpha(isNightMode ? 0.55 : 1);
          polygon.setAlpha(isNightMode ? 0.55 : 1);
          //polygon.setStrokeStyle(2, 0x14120e);
          polygon.setStrokeStyle(isDebug ? 2 : 0, 0x14120e);
          hoverTooltip.setVisible(false);
        });

      /*
      polygon.on("pointerover", () => {
        if (isModalOpen()) return;
        const currentHex = grid.getHex({ col: state.col, row: state.row });
        if (grid.distance(currentHex, hex) === 1) {
          polygon.setDepth(2);
          polygon.setFillStyle(fill, 0.85);
          polygon.setStrokeStyle(2, 0xf5ebd6);
          const label = location?.nombre
            ? `${location.nombre} (${coordinate})`
            : coordinate;
          hoverTooltip
            .setText(label)
            .setPosition(hex.x + offsetX, hex.y + offsetY - 12)
            .setVisible(true);
        }
      });
      
      polygon.on("pointerout", () => {
        polygon.setDepth(0);
        polygon.setFillStyle(fill, 1);
        polygon.setStrokeStyle(2, 0x14120e);
        hoverTooltip.setVisible(false);
      });*/
      
      polygon.on("pointerup", async () => {
        if (dragging || isMoving || state.enCombate || isModalOpen()) return;
        const currentHex = grid.getHex({ col: state.col, row: state.row });

        if (grid.distance(currentHex, hex) === 1) {
          const direction = getVisualDirection(currentHex, hex);
          const fromCoordinate = coordTexto(currentHex.col, currentHex.row);
          state.col = hex.col;
          state.row = hex.row;
          await animateMarkerTo(hex);
          await onMove(coordinate, location, direction, fromCoordinate);
          // 
          //state.visitados.add(hex);
          if (!state.visitados.includes(coordinate)) {
            state.visitados.push(coordinate);
          }
          updateMapVisibility();
        } else if (currentHex !== hex) {
          onInvalidMove();
        }
      });
    });

    const startingHex = grid.getHex({ col: state.col, row: state.row });

    playerMarker = scene.add
      .image(startingHex.x + offsetX, startingHex.y + offsetY, "player-token")
      .setOrigin(0.5, 0.82)
      .setDepth(10);
    
    const targetHeight = 52;
    const scale = targetHeight / playerMarker.height;
    playerMarker.setScale(scale);

    // Parpadeo encendido/apagado (corte seco) mientras espera movimiento
    const idleBlinkTimer = scene.time.addEvent({
      delay: 500,
      loop: true,
      callback: () => {
        const busy = isModalOpen() || state.enCombate || isMoving;
        if (busy) {
          playerMarker.setAlpha(1);
          return;
        }
        playerMarker.setAlpha(playerMarker.alpha < 1 ? 1 : 0.3);
      },
    });

    scene.events.on("update", () => {
      if (isModalOpen() || state.enCombate || isMoving) {
        hoverTooltip.setVisible(false);
        if (playerMarker.alpha !== 1) playerMarker.setAlpha(1);
      }
    });

    /*
      En setNightMode(isNight) y al terminar create(): Sustituye el bucle antiguo de setNightMode por una llamada directa a updateMapVisibility(), y llámala también una vez justo antes de onReady(...) para que la partida arranque revelando solo la casilla inicial y sus adyacentes.
    
    function setNightMode(isNight) {
      isNightMode = Boolean(isNight);
      scene.cameras.main.setBackgroundColor(isNightMode ? "#0e1118" : "#1f1c17");
      hexPolygons.forEach(({ polygon }) => {
        scene.tweens.killTweensOf(polygon);
        polygon.setAlpha(isNightMode ? 0.55 : 1);
        polygon.setStrokeStyle(2, 0x14120e);
      });
    }*/

    function setNightMode(isNight) {
      isNightMode = Boolean(isNight);
      scene.cameras.main.setBackgroundColor(isNightMode ? "#0e1118" : "#1f1c17");
      updateMapVisibility();
    }
    
    /*
    // Parpadeo/pulso suave mientras espera movimiento del jugador
    const idlePulseTween = scene.tweens.add({
      targets: playerMarker,
      alpha: 0.45,
      duration: 650,
      yoyo: true,
      repeat: -1,
      ease: "Sine.easeInOut",
    });
    
    // Pausa o reanuda el parpadeo según si hay modal abierto o está viajando
    scene.events.on("update", () => {
      const busy = isModalOpen() || state.enCombate || isMoving;
      if (busy && idlePulseTween.isPlaying()) {
        idlePulseTween.pause();
        hoverTooltip.setVisible(false);
        playerMarker.setAlpha(1);
      } else if (!busy && idlePulseTween.isPaused()) {
        idlePulseTween.resume();
        //hoverTooltip.setVisible(true);
      }
    });*/

    function animateMarkerTo(hex) {
      const targetX = hex.x + offsetX;
      const targetY = hex.y + offsetY;

      // Mira a la derecha por defecto: flipX = true si va hacia la izquierda
      if (targetX < playerMarker.x - 1) {
        playerMarker.setFlipX(true);
      } else if (targetX > playerMarker.x + 1) {
        playerMarker.setFlipX(false);
      }

      isMoving = true;
      return new Promise((resolve) => {
        scene.tweens.add({
          targets: playerMarker,
          x: targetX,
          y: targetY,
          duration: 250,
          onComplete: () => {
            isMoving = false;
            resolve();
          },
        });
      });
    }
    
    function movePlayerTo(coordinate) {
      const position = parseCoord(coordinate);
      const hex = grid.getHex(position);
      if (!hex) throw new RangeError(`No existe la casilla ${coordinate}.`);

      state.col = hex.col;
      state.row = hex.row;
      const animation = animateMarkerTo(hex);
      
      if (!state.visitados.includes(coordinate)) {
        state.visitados.push(coordinate);
      }
      updateMapVisibility();
      return animation;
    }

    function updateMapVisibility() {
      const currentHex = grid.getHex({ col: state.col, row: state.row });
    
      hexPolygons.forEach(({ polygon, hex, coordinate }) => {
        const isVisited = state.visitados.includes(coordinate);
        const isAdjacent = grid.distance(currentHex, hex) === 1;
        const isVisible = isDebug || isVisited || isAdjacent;
    
        scene.tweens.killTweensOf(polygon);
        polygon.setVisible(isVisible);
    
        if (isVisible) {
          polygon.setAlpha(isNightMode ? 0.55 : 1);
          polygon.setStrokeStyle(isDebug ? 2 : 0, 0x14120e);
        }
      });
    }


    //onReady(coordTexto(state.col, state.row), movePlayerTo);
    updateMapVisibility();
    onReady(coordTexto(state.col, state.row), movePlayerTo, setNightMode);
  }

  return new Phaser.Game(config);
}
