# Diseño técnico del motor del juego

Este documento describe cómo deberían colaborar el mapa, la narrativa y los sistemas de juego. Distingue el comportamiento que ya existe de la arquitectura objetivo, para que las decisiones pendientes no se confundan con funcionalidades implementadas.

## Alcance actual

El prototipo carga los JSON desde `src/data/load-game-data.js`, valida sus estructuras y referencias, e indexa ubicaciones y catálogos por ID. El mapa Phaser, el panel narrativo, las tiradas de encuentros, los límites temporales y algunas recompensas ya están conectados.

Todavía no existe un director de escena formal. El mapa no se bloquea durante todos los encuentros; el combate no tiene asaltos ni arena; la tienda solo muestra su nombre y no permite comprar. Este documento define la dirección prevista, no afirma que esas pantallas estén terminadas.

## Principios de arquitectura

- **El estado de partida es la fuente de verdad.** Incluye ubicación, tiempo, personaje, inventario, dinero y encuentro activo.
- **Las reglas no manipulan el DOM ni Phaser.** Reciben estado y datos; devuelven un resultado o una transición.
- **La interfaz representa el estado.** Los botones envían acciones al motor; no aplican reglas directamente.
- **Cada efecto se aplica una sola vez.** Entrar, resolver y completar un encuentro son momentos distintos.
- **Los datos JSON son la fuente de contenido.** No se duplican tiendas, enemigos u objetos dentro de la interfaz o del controlador.

## Director de escena

Estados de alto nivel:

| Estado | Vista principal | Movimiento del mapa | Acción esperada |
| --- | --- | --- | --- |
| `exploration` | Mapa y relato de ubicación | Habilitado, solo a hexágonos adyacentes | Moverse o elegir una opción del lugar |
| `encounter` | Narrativa y opciones | Bloqueado | Resolver una decisión, tirada o límite temporal |
| `combat` | Arena de combate y registro de asaltos | Bloqueado | Atacar, defenderse, usar objeto o huir si se permite |
| `shop` | Catálogo de tienda y cartera | Bloqueado | Comprar, vender o salir |

Flujo principal:

```mermaid
stateDiagram-v2
    [*] --> exploration
    exploration --> encounter: elegir opción narrativa
    exploration --> shop: entrar en una tienda
    encounter --> exploration: resolver y volver al mapa
    encounter --> combat: iniciar encuentro de combate
    combat --> exploration: victoria, derrota o huida resuelta
    combat --> encounter: resultado con destino narrativo
    shop --> exploration: salir de la tienda
```

Invariantes:

1. Solo `exploration` acepta movimiento del jugador.
2. Abrir la hoja de personaje es una pestaña de interfaz; no cambia el estado de juego.
3. Las transiciones actualizan estado antes de pedir a la interfaz que se vuelva a dibujar.
4. El tiempo de un encuentro se cobra al entrar en él, una sola vez. Volver a mostrar el mismo encuentro no debe volver a cobrarlo.
5. Resolver una recompensa o efecto de encuentro es idempotente: repetir una acción o redibujar no duplica XP, objetos, curación ni desplazamientos.
6. El cierre de combate y tienda tiene una transición explícita; no depende de que una vista concreta se oculte por accidente.

## Responsabilidades por módulo

```text
src/
  main.js                    # Composición e inicio de la aplicación
  data/
    load-game-data.js        # Carga HTTP de catálogos JSON
    validate-game-data.js    # Validación de forma y referencias cruzadas
  game/
    state.js                 # Creación y forma del estado de partida
    time.js                  # Reloj de campaña y avance temporal
    inventory.js             # Operaciones del inventario
    encounters.js            # Resolución de eventos narrativos
    enemies.js               # Selección de variantes aleatorias
    combat.js                # Reglas de combate sin dependencias visuales
  map/
    coordinates.js           # Conversión y validación de coordenadas
    map-scene.js             # Adaptador de entrada/renderizado Phaser
  ui/
    story-panel.js           # Panel narrativo y HUD
    character-sheet.js       # Representación de ficha e inventario
  pages/                     # Controladores de páginas independientes
```

El siguiente paso arquitectónico será añadir un controlador explícito de estado/escena. Los módulos de `game/` comunicarán transiciones; `main.js` conectará esas transiciones con `map/` y `ui/`.

Las transiciones, estados permitidos y eventos están especificados en [Máquina de estados de escena](scene-state-machine.md).

## Contratos de datos

### Fuentes canónicas

- `data/map.json`: ubicaciones indexadas por `coord`; incluye terreno, tiempos y opciones.
- `data/encounters.json`: encuentros indexados por `id`; incluye tipo, narrativa y referencias a sistemas.
- `data/enemies.json`: enemigos indexados por `id`; las plantillas `aleatorio_2d6` definen variantes que cubren todos los resultados de 2 a 12.
- `data/items.json`: catálogo maestro de objetos indexados por `id`.
- `data/shops.json`: tiendas indexadas por `id`; cada entrada de inventario referencia `objeto_id` y define precio y tamaño del lote.

### Referencias y recompensas

- Una opción narrativa apunta a `"mapa"` o al ID de un encuentro.
- Un encuentro de combate referencia `combate.enemigo_id` y contiene los destinos de victoria/derrota.
- Un encuentro de tienda referencia una tienda mediante `tienda: { "tienda_id": "..." }`. Los productos y precios viven únicamente en `shops.json`.
- Una recompensa de objeto referencia el catálogo, por ejemplo `efectos.ganar_items: [{ "id": "pipa", "cantidad": 1 }]`.
- La XP por derrotar a un enemigo procede de `enemigos.json`. `recompensa.exp` queda para recompensas narrativas no asociadas a derrotar a ese enemigo, evitando sumar la misma recompensa dos veces.
- Los destinos numéricos de secciones todavía no escritas producen avisos de validación; una referencia rota a una tienda, enemigo u objeto existente es un error.

### Eventos automáticos y acciones voluntarias de una localización

Las instrucciones impresas al final de una localización no siempre representan una elección del jugador. Hay que distinguir dos disparadores:

- **Evento automático al entrar**: se ejecuta una vez cuando el jugador entra en el hexágono. Por ejemplo, en 3B el texto ordena tirar dos dados sin ofrecer una acción previa. En el modelo de datos futuro se representará mediante un campo como `al_entrar` que apunte al encuentro o evento correspondiente.
- **Acción voluntaria**: solo se ejecuta si el jugador selecciona una opción del panel. Por ejemplo, en 1A la tirada se realiza únicamente si el jugador elige «Explorar». Estas acciones se representan en `opciones`.

Una tirada puede ser automática o voluntaria; el tipo de tirada no determina el disparador. El disparador debe quedar explícito en los datos para no convertir una instrucción automática en un botón ni ejecutar una acción opcional sin consentimiento.

**Reglas de ejecución pendientes de implementar:**

1. Los eventos `al_entrar` se ejecutan una sola vez por entrada efectiva en la localización, no al volver a dibujar el panel ni al refrescar la interfaz.
2. Volver a mostrar una localización no debe repetir tiradas, cobrar tiempo ni aplicar efectos ya resueltos.
3. Las opciones voluntarias solo se ejecutan tras la selección del jugador.
4. Mientras no exista soporte para `al_entrar`, conservar las instrucciones originales en `instrucciones_originales` y no simularlas con botones. La implementación automática queda pendiente.

Ejemplos de referencia: 1A es una tirada ligada a «Explorar»; 3B es una tirada automática al entrar. En ambos casos se conserva el texto original de instrucciones para trazabilidad.

### Tipos de encuentro

- `tirada`: tira 2d6, aplica la habilidad indicada y selecciona el rango que incluya el total.
- `tiempo_limite`: compara los minutos transcurridos desde el comienzo de la partida con `max_minutos_desde_inicio`. No tira dados.
- `decision`: presenta opciones y aplica efectos al completar el evento.
- `combate`: crea un combate a partir de una plantilla de enemigo; resuelve sus destinos al terminar.
- `tienda`: abre la tienda referenciada; las transacciones deben validar saldo y carga antes de modificar el estado.

## Reglas que hay que cerrar antes de implementar cada sistema

### Combate

El código heredado usaba `1d100 + PA - PD`; las propuestas de diseño mencionan `2d6 + PACC - PD`. No son equivalentes y no se debe elegir una por accidente durante la refactorización. Antes de construir la arena, decidir:

- Tirada de ataque y relación entre ataque, impacto y daño.
- Uso de `PACC`, `PAP`, `PD`, `PR` y modificadores del equipo.
- Efecto de `sorprendido`, `permite_huir` y acciones de defensa.
- Fórmula y frecuencia de los ataques enemigos.
- Condición de derrota y momento de otorgar la XP.
- Significado de `pr: 0` (resultado automático, sin iniciar combate).
- Cómo se persiste el enemigo/variante y el progreso entre asaltos.

La resolución debe ser una función pura de reglas, por ejemplo: estado + combate + acción + fuente de azar -> nuevo estado + resultado. La arena solo presenta ese resultado.

### Ciclo día/noche y descanso

- El reloj visible parte de las 08:00.
- **La noche comienza a las 20:00** (12 horas / 720 minutos desde las 08:00).
- Al cruzar las 20:00 se solicita al jugador decidir entre descansar o continuar viajando de noche.
- Si continúa, se aplican las reglas nocturnas documentadas: tiempo al aire libre ×3, movimiento aleatorio, bonificadores a la mitad y 1 punto de daño por hora de actividad nocturna.
- Si descansa después de trasnochar, el exceso de actividad sobre los 720 minutos se arrastra al día siguiente. No debe usarse el antiguo umbral de 780 minutos / 21:00.
- El umbral de amanecer del reloj sigue siendo las 06:00.

### Viaje, comida y carga

Antes de activar estas reglas, acordar:

- Si viajar de noche cambia tiempos, tiradas o encuentros; cuándo se comprueba el cruce 20:00/06:00.
- Si las raciones se consumen manualmente, al descansar o por día, y qué implica quedarse sin ellas.
- Qué objetos ocupan carga y si el límite usa unidades, lotes o peso.
- Qué ocurre cuando una recompensa excede la carga: rechazarla, permitir elegir qué dejar o guardarla en otro lugar.
- Si `tiempo_calzada` se elige explícitamente al moverse por una ruta o se aplica automáticamente.

## Secuencia de implementación propuesta

1. Formalizar el estado de partida y las transiciones, conservando el comportamiento actual de exploración y narrativa.
2. Bloquear el mapa fuera de `exploration` y probar las transiciones de encuentros.
3. Acordar y documentar las reglas de combate; después implementar asaltos y sus pruebas sin interfaz.
4. Construir la arena como vista de acciones/resultados del motor de combate.
5. Definir reglas de viaje, raciones y carga; implementarlas y probar sus límites.
6. Implementar transacciones de tienda sobre los catálogos ya validados.

Cada paso debe conservar la validación de datos y añadir pruebas de las transiciones y efectos que introduce.
