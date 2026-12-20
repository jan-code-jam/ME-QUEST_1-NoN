Motor de combate en **5 fases secuenciales**:

* * *

Fase 1: Preparación e Inicialización del Duelo

Antes de que empiece el primer asalto, el motor recibe el objeto `combate` desde `encuentros.json` y busca los datos en `enemigos.json`:

1. **Verificar opciones previas al combate:** Si el encuentro tiene opciones previas antes de sacar el arma (como *"Hacerte el muerto"* ante el Oso en `180`), mostrarlas primero. Si el jugador elige luchar (o no hay opciones previas), arranca el combate.
2. **Construir la cola de oponentes:**
   - Si es `fijo` o `grupo`: crea una lista de 1 solo enemigo con sus atributos (`nombre`, `pacc`, `pd`, `prMax`, `prActual`).
   - Si es `aleatorio`: tira `2d6`, busca el rango correspondiente y crea el enemigo. **Comprobación inmediata:** si `prActual <= 0` (ej. resultado `12` contra el Orco `197` o Tumulario `129`), muestra la nota narrativa y salta directo a la **Fase 5 (Victoria)** sin entrar en asaltos.
   - Si es `secuencial`: carga toda la lista de enemigos (`#1, #2, #3...`), activa el primero (`indice = 0`) y guarda el contador (`1 de 3`).
3. **Inicializar variables de sesión del duelo:**
   - `asalto = 1`
   - `golpesInfligidos = 0` (para controlar reglas como `golpes_para_vencer: 2` en el Oso `180`)
   - `danoRecibidoEnCombate = false` (para controlar venenos como la Serpiente `318`)
   - `enemigosDerrotados = 0` (para controlar `huir_tras_primer_enemigo` en los Trolls `328`)
4. **Cambiar la interfaz:** Ocultar el mapa hexagonal y mostrar la pantalla de duelo con la ficha del oponente activo y las acciones disponibles.

* * *

Fase 2: Resolución de Sorpresa (Asalto 0)

Si el encuentro marca `"sorprendido": true` (como el encuentro `113` o `402`):

- El enemigo ejecuta un **ataque gratuito inicial** antes de que el jugador pueda elegir acción.
- Si el jugador sobrevive a ese golpe, pasa al Asalto 1 normal.

* * *

Fase 3: Bucle Principal del Asalto (Turno del Jugador)

En cada asalto, el motor habilita los botones tácticos disponibles según el estado actual:

- **Opción A — Atacar (Cuerpo a Cuerpo o Distancia):**
  - Se calcula el ataque del jugador: `2d6 + PACC del jugador + bono arma + (bono_pacc_asalto1 si asalto === 1) - PD del enemigo`.
  - Si el resultado supera el umbral de impacto (en *Noche de Nazgûl* suele ser `>= 7` o consultar la tabla de daño del arma según la tirada):
    - Se calcula el daño, se resta a `prActual` del enemigo y se suma `+1` a `golpesInfligidos`.
  - Si falla, se registra *"Tu golpe no logra atravesar la guardia"* en el log de combate.
- **Opción B — Postura Defensiva:**
  - El jugador renuncia a atacar este asalto a cambio de sumar una bonificación temporal a su `PD` (ej. `+2 PD`) hasta el siguiente turno.
- **Opción C — Usar Objeto Curativo (Athelas):**
  - Disponible si quedan dosis en `estado.mochila`. Consume 1 dosis, tira `2d6` para reducir `danoSufrido`, actualiza el HUD y consume el turno del jugador (el enemigo podrá atacar después).
- **Opción D — Intentar Huir:**
  - Solo visible/habilitado si `permite_huir === true` **y** (si `huir_tras_primer_enemigo === true`, que `enemigosDerrotados >= 1`).
  - Tirada: `2d6 + Huida + penalizacion_huida` (ej. `-2` en Salteadores `272`).
  - **Si tiene éxito (ej. `>= 7` o `>= 8`):** Termina el combate y salta a `destino_huida` (o vuelve al mapa).
  - **Si falla:** El jugador pierde el turno sin escapar y recibe el ataque del enemigo.

* * *

Fase 4: Comprobación Intermedia y Turno del Enemigo

Justo después de la acción del jugador (si no ha huido):

1. **¿Ha caído el enemigo actual o se cumple condición de victoria anticipada?**
   - Si `enemigo.prActual <= 0` **o** (`golpes_para_vencer` existe y `golpesInfligidos >= golpes_para_vencer`):
     - Se suma `+1` a `enemigosDerrotados`.
     - **Si es combate `secuencial` y quedan más enemigos en la cola:** Se anuncia la caída del oponente actual, entra el siguiente enemigo (`indice + 1`), se reinicia `golpesInfligidos = 0` y comienza un nuevo asalto.
     - **Si no quedan más enemigos:** Salta a la **Fase 5 (Victoria)**.
2. **Turno del enemigo (si sigue en pie):**
   - El enemigo decide su acción (atacar, o según su IA básica si decidimos incluir comportamientos).
   - Tirada de ataque del enemigo: `2d6 + enemigo.pacc - (PD jugador + bono postura defensiva)`.
   - Si impacta y causa daño (`dano > 0`):
     - Se suma el daño a `estado.danoSufrido`.
     - Se marca `danoRecibidoEnCombate = true`.
3. **¿Ha caído el jugador?**
   - Si `estado.danoSufrido >= estado.resistenciaMax`: Salta inmediatamente a la **Fase 5 (Derrota)**.
4. **Avance de turno:** Incrementa `asalto + 1`, limpia bonificadores temporales de un solo asalto (`bono_pacc_asalto1` o postura defensiva) y vuelve a la **Fase 3**.

* * *

Fase 5: Cierre del Combate y Transición

Se restaura la vista del mapa (o se mantiene el panel narrativo) y se ejecuta el desenlace:

- **Por Victoria:**
  - Se suman los `exp` definidos en el nodo actual de `encuentros.json`.
  - Se guarda `danoRecibidoEnCombate` en el estado global por si el siguiente párrafo lo consulta.
  - Se muestra un botón de *"Continuar"* que navega a `destino_victoria`.
- **Por Derrota:**
  - Se navega directamente a `destino_derrota` (donde el librojuego decide si mueres o despiertas capturado/herido).
- **Por Huida:**
  - Se guarda `danoRecibidoEnCombate` (necesario por ejemplo si huyes de la Serpiente `318` hacia `329`) y se navega a `destino_huida` o al mapa.
