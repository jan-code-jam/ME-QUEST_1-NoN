# Diseño del Motor de Combate (v2): Aventuras en la Tierra Media (Noche de Nazgûl)

Documento actualizado con las **reglas oficiales del Sistema Avanzado y la Fórmula de Combate** extraídas del manual de reglas de *Noche de Nazgûl* (*Middle-Earth Quest 1*).

---

## 1. Reglas Oficiales de Combate (Sistema Avanzado)

* **Dados base:** `2d6` (suma de dos dados de seis caras).
* **Orden de iniciativa por ronda:**
  * **Normal:** El jugador actúa primero y después responde el enemigo.
  * **Si el jugador es sorprendido (`sorprendido: true`):** Se invierte el orden de los ataques **durante todo el combate** (el enemigo ataca primero en cada ronda).
* **Fórmula Oficial de Ataque (Sustitución de la Tabla de Combates):**
  * **Pifia automática (`2` natural en `2d6`):** Si los dados muestran un `2` sin modificar, el ataque falla con **`0` de daño** (sin aplicar bonificadores).
  * **Crítico automático (`12` natural en `2d6`):** Causa el daño normal **más** el estado **`"I"` (Inconsciente)**, derrotando al defensor al instante.
  * **Cálculo estándar (`2d6` entre `3` y `11`):**
    * `Daño = (2d6 - 4) + PACC Atacante - PD Defensor + Bono Daño Arma`
    * *(Nota: El bono de daño del arma solo se suma si la tirada base produce al menos `1` punto de daño).*
  * **Umbrales de derrota instantánea por un solo golpe:**
    * Si `Daño >= 9`: Resultado **`"I"` (Inconsciente)** → El defensor cae derrotado al instante.
    * Si `Daño >= 11`: Resultado **`"M"` (Muerto)** → El defensor muere al instante.
* **Ataques de Proyectil (`PAP`) — Asalto 1:**
  * Si el jugador dispone de arco o arma arrojadiza (y no fue sorprendido), puede realizar un ataque de proyectil en la primera ronda usando `PAP` (con el penalizador del arma arrojadiza, que no podrá usarse cuerpo a cuerpo hasta recuperar el botín).
  * Para seguir atacando a distancia en rondas posteriores mientras el enemigo avanza, debe superar `2d6 + Huida >= 10`.
* **Postura Defensiva (Variante táctica del proyecto):**
  * El jugador renuncia a atacar en la ronda actual para sumar **`+2 PD`** temporales hasta la siguiente ronda.
* **Mecánica Oficial de Huida en Combate:**
  * Al inicio de cualquier ronda (si `permite_huir: true` y se cumple `huir_tras_primer_enemigo`), el jugador declara que intenta huir y **renuncia a atacar**.
  * **Primero recibe el ataque del enemigo** en esa ronda.
  * Si sobrevive, tira `2d6 + Huida + Penalización Huida del Encuentro` (respetando la regla del `2` natural).
  * **Éxito:** Si el total es **`>= 7`** (o `>= 9` según revisión opcional de ediciones posteriores), escapa del combate.

---

## 2. Flujo Paso a Paso del Motor de Combate

### Fase 1: Preparación e Inicialización
1. **Opciones previas al duelo:** Si el encuentro en `encuentros.json` ofrece alternativas antes de luchar (ej. *"Hacerte el muerto"* ante el Oso en `180`), mostrarlas primero.
2. **Instanciación de oponentes (`enemigos.json`):**
   * **`fijo` o `grupo`:** Crea una cola de 1 entidad (`nombre`, `pacc`, `pd`, `prMax`, `prActual`).
   * **`aleatorio`:** Lanza `2d6`, selecciona el rango correspondiente (`129`, `135` o `197`). Si `prActual <= 0` (resultado `12`), muestra la nota narrativa y salta directo a la **Fase 4 (Victoria)**.
   * **`secuencial`:** Carga la lista ordenada (`#1, #2, #3...`), activa el primero (`indice = 0`) y muestra el contador (*Enemigo 1 de N*).
3. **Variables de sesión del duelo:**
   * `ronda = 1`
   * `esSorprendido = combate.sorprendido`
   * `golpesInfligidos = 0` (para reglas como `golpes_para_vencer: 2` en el Oso `180`).
   * `enemigosDerrotados = 0` (para `huir_tras_primer_enemigo` en los Trolls `328`).
   * `danoRecibidoEnCombate = false` (para efectos posteriores como el veneno de la Serpiente `318`).
4. **Cambio de vista:** Ocultar el mapa hexagonal y desplegar el panel de duelo en el contenedor izquierdo.

---

### Fase 2: Resolución de la Ronda
En cada ronda se resuelve el intercambio según el estado de sorpresa y la acción elegida por el jugador:

1. **Elección de acción del jugador:**
   * *Atacar Cuerpo a Cuerpo* (o *Proyectil* en Ronda 1 si aplica).
   * *Postura Defensiva* (`+2 PD` en esta ronda).
   * *Usar Hierba Curativa (Athelas)* (consume 1 dosis, cura `2d6` y gasta el turno del jugador).
   * *Intentar Huir* (habilitado según las reglas del encuentro).
2. **Ejecución del orden de ataque:**
   * **Si el jugador intenta Huir:** El enemigo ataca primero; si el jugador sigue en pie, se realiza la tirada de huida (`2d6 + Huida >= 7`). Si tiene éxito, salta a la **Fase 4 (Huida)**; si falla, pasa a la **Fase 3**.
   * **Si `esSorprendido === false`:** Ataca primero el jugador (si eligió atacar) -> se comprueba si el enemigo cae -> si sigue en pie, responde el enemigo -> se comprueba si el jugador cae.
   * **Si `esSorprendido === true`:** Ataca primero el enemigo -> se comprueba si el jugador cae -> si sigue en pie, actúa el jugador -> se comprueba si el enemigo cae.

---

### Fase 3: Comprobación de Baja y Siguiente Ronda
Tras cada ataque con impacto:

1. **¿Cae el enemigo?** (`enemigo.prActual <= 0`, resultado `"I"` o `"M"`, o `golpesInfligidos >= golpes_para_vencer`):
   * Incrementa `enemigosDerrotados + 1`.
   * **Si es `secuencial` y quedan oponentes en la cola:** Muestra la caída del enemigo actual, activa el siguiente (`indice + 1`), reinicia `golpesInfligidos = 0`, avanza a `ronda + 1` y vuelve a la **Fase 2**.
   * **Si no quedan más oponentes:** Salta a la **Fase 4 (Victoria)**.
2. **¿Cae el jugador?** (`estado.danoSufrido > estado.resistenciaMax` o resultado `"I"` / `"M"`):
   * Salta inmediatamente a la **Fase 4 (Derrota)**.
3. **Continuar combate:** Incrementa `ronda + 1`, limpia bonificadores de una ronda (`bono_pacc_asalto1`, postura defensiva) y vuelve a la **Fase 2**.

---

### Fase 4: Cierre del Combate y Transición
Se cierra la interfaz de duelo, se restaura el mapa hexagonal y se ejecuta el desenlace:

* **Victoria:** Suma `exp` del nodo de `encuentros.json` (solo la primera vez que se supera el apartado), guarda `danoRecibidoEnCombate` en el estado global y muestra botón *"Continuar"* hacia `destino_victoria`.
* **Derrota:** Guarda `danoRecibidoEnCombate = true` y redirige a `destino_derrota`.
* **Huida:** Guarda `danoRecibidoEnCombate` y redirige a `destino_huida` (o avanza en dirección aleatoria / mapa según indique el párrafo).
