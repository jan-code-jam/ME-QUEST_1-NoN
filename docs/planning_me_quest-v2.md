# Planning Técnico (v2): Aventuras en la Tierra Media (Noche de Nazgûl)

Documento de planificación y arquitectura técnica actualizado tras la revisión de las tablas oficiales y los textos originales en inglés y español de *Noche de Nazgûl* (*Middle-Earth Quest 1*).

---

## 1. Arquitectura de Datos (Archivos JSON)

El proyecto separa la lógica del motor (`index.html`) de los datos del librojuego mediante tres archivos JSON externos cargados en `preload()` e indexados por identificador al iniciar `create()`:

### A. `datos_mapa.json` (Tablero hexagonal)
* **Formato:** Lista (Array) de objetos de casilla que se indexan en memoria por su propiedad de coordenada (`coord`, ej. `"1A"`, `"1D"`).
* **Campos clave:** Coordenada, nombre de localización, tipo de terreno, coste en minutos de viaje, descripción narrativa e ID de encuentro asociado (`encuentro`).

### B. `encuentros.json` (Nodos narrativos y eventos)
* **Formato:** Lista (Array) indexada por `id` en un diccionario `SECCIONES`.
* **5 Tipos de Nodo soportados:**
  1. **`tirada`:** Prueba automática (`2d6` + bonificación de habilidad) con bifurcación por `rangos` (`min` / `max`). *Nota técnica:* asegurar que el rango superior cubra totales mayores de 12 (ej. `max: 99`) al sumar bonificadores y normalizar tildes en nombres de habilidad (ej. `Percepción` vs `Percepcion`).
  2. **`tiempo_limite`:** Comprueba los minutos acumulados (`max_minutos_totales`) para ramificar la historia según la hora de llegada.
  3. **`combate`:** Inicia un enfrentamiento referenciando `enemigo_id`, controlando sorpresa (`sorprendido`), posibilidad de huida (`permite_huir`), modificadores especiales del párrafo y destinos (`destino_victoria`, `destino_derrota`, `destino_huida`).
  4. **`decision`:** Escena narrativa con botones de elección (`opciones`) y aplicación automática de recompensas o penalizaciones (`efectos`: objetos, curación, daño, movimiento).
  5. **`tienda`:** Interfaz de compra con catálogo de objetos y precios en piezas de cobre.
* **Gestión de Experiencia (`exp`):** Los puntos de experiencia que gana el jugador provienen **exclusivamente** del párrafo correspondiente en `encuentros.json` (`Exp Pt`), nunca del archivo de enemigos.

### C. `enemigos.json` (Bestiario y reglas de duelo)
* **Formato:** Lista (Array) indexada por `id`, utilizando las siglas del manual (`pacc`, `pd`, `pr`).
* **Clarificación de `EP` / `pr`:** La columna `EP` (*Endurance Points*, erróneamente etiquetada como `XP` en algunas tablas) representa exclusivamente los **Puntos de Resistencia (`pr`)** del enemigo.
* **4 Tipos de Enemigo soportados (fieles al librojuego original):**
  1. **`fijo`:** Estadísticas directas para un único oponente (ej. `oso_104`, `gildor_294`, `nazgul_294`).
  2. **`grupo`:** Varios enemigos que atacan en masa tratados como una única entidad con `pr` combinado (ej. `hobbits_384` con `60 PR`, `ardillas_387` con `12 PR`).
  3. **`aleatorio`:** Selección previa mediante tirada de `2d6` antes del primer asalto (encuentros `129`, `135` y `197`). Incluye el resultado especial `12` de victoria automática sin lucha (`pr: 0`, cuando el enemigo huye, no aparece o cae inconsciente).
  4. **`secuencial`:** Lista ordenada de oponentes (`#1, #2, #3...`) que combaten **uno tras otro** en fila conforme el jugador derrota al anterior (encuentros `156`, `173`, `245` y `328`).
* **Corrección de erratas de traducción:** Tomar como referencia numérica los valores del original en inglés (ej. Oso en `104` tiene `pd: -1`; Barquero en `394` tiene `pacc: -1`).

---

## 2. Reglas Especiales de Combate Detectadas en el Manual

El objeto `combate` dentro de `encuentros.json` debe soportar modificadores opcionales para cubrir las excepciones de los párrafos originales:

* **Modificadores por asalto o acción:**
  * `bono_pacc_asalto1`: Bonificador temporal en el primer intercambio (ej. `+2 PACC` en encuentro `117`).
  * `penalizacion_huida`: Modificador negativo al intentar escapar (ej. `-2` en encuentro `272`).
  * `huir_tras_primer_enemigo`: Bloquea la opción de huir hasta derrotar al primer oponente de una secuencia (ej. encuentro `328` con los Trolls).
* **Condiciones de victoria anticipada:**
  * `golpes_para_vencer`: Permite ganar el combate tras infligir un número determinado de impactos con daño sin llegar a `0 PR` (ej. encuentro `180 -> 157`, donde el Oso huye tras recibir 2 heridas).
* **Estado posterior al duelo:**
  * `danoRecibidoEnCombate` (booleano): Flag guardado al finalizar cada pelea para evaluar consecuencias posteriores (ej. encuentro `318 -> 329` con la Serpiente venenosa, que redirige a `385` solo si causó daño).
* **Tabla de Acción (*Action Table*):**
  * Mecánica previa al combate para opciones de *"Burlar"* (*Outsmart*, ej. `131`, `249`, `453`) o *"Ataque furtivo"* (*Sneak Attack*, ej. `336`), resuelta mediante tirada de habilidad antes de invocar el duelo.

---

## 3. Sistema de Avisos e Interfaz Híbrida (UI/UX)

Se combina interfaz web tradicional (HTML/CSS) con gráficos dentro del canvas de Phaser según el contexto de interacción:

| Contexto de uso | Tecnología | Comportamiento |
| :--- | :--- | :--- |
| **Inventario, curaciones (Athelas), raciones (Lembas) y lectura de documentos** | **Modal HTML/CSS** | Superposición estética estilo pergamino que no se ve afectada por el zoom del mapa. |
| **Feedback rápido en el tablero** (`+8 PV`, `-30 min`, *"Casilla muy lejana"*) | **Texto flotante en Phaser** | Animación (`tween`) temporal sobre las coordenadas del hexágono que desaparece automáticamente sin interrumpir el flujo. |

---

## 4. Diseño del Sistema de Combate e Interfaz de Duelo

### Interfaz dedicada al combate
* **Propuesta principal (Reemplazo temporal del panel izquierdo):** Al entrar en modo combate, se oculta temporalmente el canvas del mapa (`#mapa-container`) y se muestra en su lugar un panel visual de duelo en HTML/CSS (retrato/estado del enemigo, progreso si es combate secuencial `1/3`, barra de Resistencia `PR` y controles tácticos), mientras el panel derecho muestra el relato y el registro de asaltos.

### Flujo por asalto e IA básica
1. **Preparación:** Instanciar enemigo desde `enemigos.json`, resolver variantes `aleatorio` (`2d6`) y comprobar victoria instantánea si `pr <= 0`. Aplicar ventaja si `sorprendido: true` o bonificadores del encuentro.
2. **Turno del jugador:** Elegir acción entre Ataque cuerpo a cuerpo (`PACC`), Ataque a distancia (`PAP`), Postura defensiva (`+PD`), Uso rápido de objeto curativo o Huida (`Huida`, respetando `permite_huir` y `huir_tras_primer_enemigo`).
3. **Turno del enemigo (IA opcional por comportamiento):**
   * `agresivo`: Prioriza siempre el ataque directo sin intentar huir.
   * `cauteloso / cobarde`: Intenta escapar o rendirse al bajar de cierto umbral de `pr`.
   * `defensivo`: Alterna ataques con posturas defensivas (`+PD`).
4. **Resolución y transición:** Si es combate `secuencial` y quedan enemigos en la cola, cargar el siguiente oponente. Al finalizar, registrar `danoRecibidoEnCombate`, sumar `exp` del encuentro y saltar a `destino_victoria`, `destino_derrota` o `destino_huida`.

---

## 5. Máquina de Estados y Reglas Globales Pendientes

1. **Director de Escena (Estados de la aplicación):**
   * *Exploración* (mapa hexagonal libre).
   * *Encuentro* (mapa bloqueado hasta resolver nodo activo).
   * *Combate* (panel izquierdo en modo arena de duelo).
   * *Tienda* (gestión de compra vinculada a `estado.dinero` y capacidad de carga).
2. **Reglas de supervivencia y viaje:**
   * **Movimiento nocturno (`20:00` - `06:00`):** Aplicar las penalizaciones oficiales de *Moverse en la Noche* del manual.
   * **Gestión de raciones (Lembas):** Definir consumo diario automático vs. uso manual y consecuencias de viajar sin provisiones.
   * **Límite de carga:** Validar capacidad máxima de mochila (`estado.f`) al recibir objetos por `efectos` o compras en tiendas.
