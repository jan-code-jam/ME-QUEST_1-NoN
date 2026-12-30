# Planning Técnico (v3): Aventuras en la Tierra Media (Noche de Nazgûl)

Planificación completa y consolidada del proyecto tras integrar las reglas oficiales del **Sistema Avanzado** (*Middle-Earth Quest 1*), los textos de encuentro y la estructura de los archivos JSON.

---

## 1. Arquitectura de Datos (Archivos JSON)

Los datos del juego se cargan en `preload()` y se indexan por identificador en `create()`:

1. **`datos_mapa.json`:** Lista de hexágonos indexada por `coord` (`"1A"`..`"27H"`). Contiene nombre, tipo de terreno, tiempo de viaje normal y por calzada/camino (`Tiempo: 20 (5)`), descripción e ID de encuentro.
2. **`encuentros.json`:** Lista de secciones indexada por `id`. Soporta `tirada`, `tiempo_limite`, `combate`, `decision` y `tienda`.
   * Los puntos de experiencia (`exp`) se otorgan exclusivamente desde `encuentros.json` y **una sola vez por sección visitada**.
3. **`enemigos.json` (v2):** Lista de 28 encuentros de combate indexada por `id`, diferenciando `fijo`, `grupo`, `aleatorio` (`2d6` con victoria directa en `12`) y `secuencial` (oponentes en fila uno tras otro). La columna `EP` representa siempre los Puntos de Resistencia (`pr`).

---

## 2. Reglas Oficiales del Sistema Avanzado a Implementar

### A. Tiradas de Dados y Límites (`2d6`)
* **Pifia natural (`2`):** Si al tirar `2d6` sale un `2` sin modificar, **no se suma ninguna bonificación** (el resultado final es `2`).
* **Tope máximo (`12`):** Al sumar bonificadores de habilidad a `2d6` en pruebas de acción/habilidad, cualquier resultado superior a `12` se trata como `12` (por ello los rangos superiores en `encuentros.json` usan `max: 99`).

### B. Movimiento en el Mapa Hexagonal
* **Caminos y Calzadas:** Si dos hexágonos adyacentes están conectados por camino/calzada, el jugador puede elegir usar el tiempo reducido entre paréntesis (ej. `5` min en lugar de `20` min).
* **Viajar a caballo:** Con montura en exteriores (salvo bosques, ríos o interiores), tirar `2d6 + General`: si `> 6`, reduce el tiempo de movimiento a la mitad (redondeando hacia arriba).
* **Dirección Aleatoria (`2d6` según diagrama oficial):**
  * `3, 5`: Noroeste | `2, 6`: Noreste | `7`: Oeste | `4, 10`: Este | `8, 12`: Suroeste | `9, 11`: Sureste.
  * Si la dirección apunta a un río infranqueable o fuera del tablero, repetir la tirada.
  * **Penalización de tiempo:** Cualquier movimiento en dirección aleatoria **duplica** el tiempo transcurrido de esa sección.

### C. Ciclo Día / Noche y Descanso
* **Umbral de actividad hasta la noche:** **12 horas desde las 08:00 (`720 minutos`)**. La noche comienza a las **20:00**.
* **Llegada de la noche y descanso:** Al llegar a las **20:00** (720 minutos desde las 08:00), se ofrece descansar o continuar de noche:
  * Avanza **+1 día** y el reloj pasa a las 08:00 del día siguiente (o conserva como exceso los minutos de actividad por encima de 720 si se descansó después de viajar de noche).
  * Se consume automáticamente **1 comida** de la mochila: si tiene comida, recupera `15` puntos de daño sufrido; si no tiene comida, recibe `+5` de daño sufrido.
* **Viajar de noche (penalizaciones oficiales):**
  1. Triplica el tiempo de actividad al aire libre (excepto combates).
  2. Todos los movimientos al aire libre pasan a ser en dirección aleatoria.
  3. Todas las bonificaciones de habilidad se reducen a la mitad (redondeando hacia abajo).
  4. Recibe `+1` punto de daño sufrido por cada hora de actividad nocturna.
  *(Nota: Si se implementan razas, el Hobbit ignora las desventajas #1 y #3; el Elfo ignora #1, #2 y #3).*

### D. Equipo, Capacidad y Modificadores
* **Ataviado (Slots fijos):** `1 armadura`, `1 daga (cinturón)`, `1 capa`, `1 mochila`, `1 cinturón con bolsa` y `1 escudo` (incompatible con arco, hacha de combate, bastón largo o espada a dos manos).
* **Mochila:** Capacidad máxima igual al valor de **Fuerza (`F`)**, con un máximo de **3 armas** transportadas. Si se pierde la mochila, la capacidad se reduce a la mitad.
* **Modificadores de Armadura:**
  * *Cuero:* `+1 PD`, `-1 Pericia/Huida` | *Cota de Malla:* `+2 PD`, `-2 Pericia/Huida/Magia` | *Placas/Láminas:* `+3 PD`, `-3 Pericia/Huida/Magia` | *Escudo:* `+1 PD`, `-1 Magia`.
* **Modificadores de Armas:**
  * *Espada / Bastón largo:* `+1 daño` | *Lanza:* `0` | *Daga:* `-1 daño` | *Maza:* `+2 daño` (solo vs malla/placas) | *Martillo / Espada 2 manos:* `+2 / +3 daño` y `-1 PACC` | *Hacha combate:* `+3 daño` | *Manos desnudas:* `-3 daño` y `-2 PACC`.

---

## 3. Interfaz Híbrida y Arquitectura de Pantalla

* **Panel Izquierdo (`#mapa-container`):**
  * *Modo Exploración:* Canvas de Phaser 3 con cuadrícula hexagonal (`Honeycomb.js`), zoom adaptativo, límite de bordes y textos flotantes (`tween`) para feedback rápido (`+8 PV`, `-30 min`, *"Muy lejos"*).
  * *Modo Combate / Tienda:* Sustitución temporal del canvas por la interfaz HTML/CSS de arena de duelo o mostrador de tienda.
* **Panel Derecho (`#panel-libro`):**
  * HUD fijo superior (Resistencia actual/máxima, Reloj/Día/Noche, XP acumulada y estado de aviso de aldeas).
  * Pestañas de *Historia* (narrativa, registro de combate y botones de decisión) y *Ficha de Personaje* (atributos, tabla de habilidades con bonificadores de equipo y mochila interactiva).
* **Modales HTML/CSS:** Ventanas emergentes estilo pergamino para resultados de objetos (Athelas, Lembas) y avisos importantes sin bloquear el navegador.
