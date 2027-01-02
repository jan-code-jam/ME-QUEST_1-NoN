# Guía de Esquema y Actualización: `encuentros.json`

Este documento define la estructura definitiva para `encuentros.json` en el proyecto **Aventuras en la Tierra Media (Noche de Nazgûl)**, asegurando la compatibilidad total con `enemigos.json` (v2) y cubriendo todas las mecánicas especiales de los párrafos del librojuego original.

---

## 1. Cambios clave respecto a la versión anterior

1. **Sincronización con `enemigos.json` (v2):** Todos los campos `enemigo_id` deben apuntar a los nuevos identificadores indexados por párrafo (ej. `oso_104`, `oso_180`, `hombre_173`, `orcos_245`, `nazgul_295`).
2. **Rangos abiertos en tiradas (`max: 99`):** Al sumar bonificaciones de habilidad (`Percepción`, `Pericia`, `General`, etc.) a una tirada de `2d6`, el total puede superar `12`. El último rango de cualquier nodo `tirada` debe usar `"max": 99` para evitar fallos de lectura.
3. **Modificadores tácticos de combate:** Se amplía el objeto `combate` con propiedades opcionales para reflejar las excepciones de cada encuentro (`bono_pacc_asalto1`, `penalizacion_huida`, `huir_tras_primer_enemigo`, `golpes_para_vencer`, `registrar_dano_recibido`).
4. **Condiciones de estado e inventario:** Se añade soporte para bifurcaciones que dependen de objetos equipados o en mochila (ej. la daga plateada de Trancos o hierbas curativas *Athelas*) y del daño sufrido en el combate anterior.
5. **Efectos de desplazamiento en el tablero:** Se estandarizan los movimientos forzados (`mover_a` para coordenadas exactas como `"4D"` o `"22G"`, y `mover_aleatorio: true` para *"Avanza en una dirección aleatoria"*).

---

## 2. Plantilla de referencia por tipo de nodo

A continuación se muestra un ejemplo completo de cómo estructurar cada caso real del librojuego dentro del array principal de `encuentros.json`:

```json
[
  {
    "id": "117",
    "tipo": "combate",
    "titulo": "Ataque por la espalda",
    "tiempo": 5,
    "exp": 2,
    "texto": "Cuando te moves para atacar al hombre por detrás, él retrocede, sonriendo horriblemente. Aumenta tu PACC en +2 para el primer asalto.",
    "rangos": [],
    "opciones": [],
    "efectos": null,
    "combate": {
      "enemigo_id": "hombre_117",
      "sorprendido": false,
      "permite_huir": true,
      "bono_pacc_asalto1": 2,
      "penalizacion_huida": 0,
      "huir_tras_primer_enemigo": false,
      "golpes_para_vencer": null,
      "registrar_dano_recibido": false,
      "destino_victoria": "125",
      "destino_derrota": "124",
      "destino_huida": "mapa"
    },
    "tienda": null
  },
  {
    "id": "180",
    "tipo": "combate",
    "titulo": "Encuentro con el Oso",
    "tiempo": 5,
    "exp": 0,
    "texto": "Un feroz oso se te acerca gruñendo rápidamente, decidido a atacarte.",
    "rangos": [],
    "opciones": [
      {
        "texto": "Hacerte el muerto",
        "destino": "207"
      }
    ],
    "efectos": null,
    "combate": {
      "enemigo_id": "oso_180",
      "sorprendido": false,
      "permite_huir": false,
      "bono_pacc_asalto1": 0,
      "penalizacion_huida": 0,
      "huir_tras_primer_enemigo": false,
      "golpes_para_vencer": 2,
      "registrar_dano_recibido": false,
      "destino_victoria": "157",
      "destino_derrota": "253",
      "destino_huida": null
    },
    "tienda": null
  },
  {
    "id": "328",
    "tipo": "combate",
    "titulo": "Emboscada de los Tres Trolls",
    "tiempo": 5,
    "exp": 0,
    "texto": "Agarras tu arma y te lanzas a por el Troll más cercano. Debes vencer al primer Troll antes de intentar huir.",
    "rangos": [],
    "opciones": [],
    "efectos": null,
    "combate": {
      "enemigo_id": "troll_328",
      "sorprendido": false,
      "permite_huir": true,
      "bono_pacc_asalto1": 0,
      "penalizacion_huida": 0,
      "huir_tras_primer_enemigo": true,
      "golpes_para_vencer": null,
      "registrar_dano_recibido": false,
      "destino_victoria": "355",
      "destino_derrota": "362",
      "destino_huida": "mapa"
    },
    "tienda": null
  },
  {
    "id": "329",
    "tipo": "decision",
    "titulo": "Tras el encuentro con la serpiente",
    "tiempo": 5,
    "exp": 1,
    "texto": "Si la serpiente te causó algún daño, pasa al 385; de lo contrario, sigue adelante.",
    "rangos": [],
    "opciones": [],
    "condiciones": [
      {
        "tipo": "combate_anterior",
        "encuentro_id": "318",
        "campo": "dano_recibido",
        "operador": "igual",
        "valor": true,
        "destino": "385"
      },
      {
        "tipo": "por_defecto",
        "destino": "mapa"
      }
    ],
    "efectos": null,
    "combate": null,
    "tienda": null
  },
  {
    "id": "222",
    "tipo": "decision",
    "titulo": "Sospechas en Cepeda",
    "tiempo": 15,
    "exp": 0,
    "texto": "El primer Hobbit al que te encuentras en Cepeda te mira con cautela y hace un movimiento circular alrededor de su cabeza después de que le cuentas todo sobre tu misión.",
    "rangos": [],
    "opciones": [],
    "condiciones": [
      {
        "tipo": "inventario",
        "objeto_id": "daga_plateada",
        "ubicacion": "cualquiera",
        "destino": "234"
      },
      {
        "tipo": "por_defecto",
        "destino": "241"
      }
    ],
    "efectos": null,
    "combate": null,
    "tienda": null
  },
  {
    "id": "149",
    "tipo": "decision",
    "titulo": "Huida en el carro",
    "tiempo": 45,
    "exp": 10,
    "texto": "Abandonas el carro y te diriges hacia el oeste a pie por la calzada (estás en el espacio 4D). Sigue adelante.",
    "rangos": [],
    "opciones": [
      {
        "texto": "Continuar viaje",
        "destino": "mapa"
      }
    ],
    "efectos": {
      "mover_a": "4D",
      "mover_aleatorio": false
    },
    "combate": null,
    "tienda": null
  },
  {
    "id": "tirada_14D",
    "tipo": "tirada",
    "titulo": "Búsqueda en el puente",
    "tiempo": 10,
    "exp": 0,
    "habilidad": "Percepcion",
    "texto": "Tira dos dados y añade tu bonificación de Percepción.",
    "rangos": [
      { "min": 2, "max": 6, "destino": "289" },
      { "min": 7, "max": 99, "destino": "282" }
    ],
    "opciones": [],
    "efectos": null,
    "combate": null,
    "tienda": null
  }
]
```

---

## 3. Lista de verificación antes de editar `encuentros.json`

* **Nombres de habilidades sin tildes en la clave:** Usar siempre `PACC`, `PAP`, `PD`, `Huida`, `General`, `Pericia`, `Percepcion`, `Magia` para que coincidan directamente con las propiedades de `estado.habilidades` en `index.html`.
* **IDs de objetos estandarizados:** Asegurar que los nombres de ítems usados en `condicion.item_id` y `efectos.ganar_items` coincidan con los del inventario del jugador (ej. `daga_plateada`, `lembas`, `hierba`, `espada`).
* **Párrafos de combate con opción previa:** En encuentros como el `180` (*Oso*, donde puedes elegir *"Hacerte el muerto"* antes de luchar) o el `295` (*Nazgûl*, donde puedes huir saltando al agua), incluir la alternativa dentro del array `opciones` del propio nodo de combate para que el jugador pueda elegir antes de iniciar los asaltos.


---

## 4. Condiciones declarativas (implementación actual)

Las condiciones de un encuentro se declaran en el array opcional `condiciones`. El motor las evalúa en orden cuando se abre el encuentro y utiliza la primera condición verdadera. Si ninguna condición normal se cumple, puede utilizarse una condición `por_defecto`. En las tiradas encadenadas, las condiciones también se pueden comprobar después de aplicar el daño declarado en el paso.

Cada condición que redirige el flujo incluye un `destino`. Los destinos se validan con las mismas reglas que las opciones de encuentros.

### Comparación de estado

```json
{
  "tipo": "comparacion_estado",
  "campo": "danoSufrido",
  "operador": "mayor_que",
  "valor_campo": "resistenciaMax",
  "destino": "337"
}
```

Campos de estado permitidos actualmente: `danoSufrido`, `resistenciaMax`, `minutosTotales`, `minutosInicio`, `col` y `row`. Operadores: `igual`, `distinto`, `mayor_que`, `mayor_o_igual`, `menor_que` y `menor_o_igual`. Se puede comparar contra `valor` o contra otro campo mediante `valor_campo`.

### Inventario y equipo

```json
{
  "tipo": "inventario",
  "objeto_id": "daga_plateada",
  "ubicacion": "cualquiera",
  "cantidad_minima": 1,
  "destino": "234"
}
```

`ubicacion` admite `mochila` (valor predeterminado), `equipado` o `cualquiera`. La comprobación de equipo compara el identificador o el nombre del objeto con el valor guardado en el equipo del personaje.

### Combate anterior e historial

```json
{
  "tipo": "combate_anterior",
  "encuentro_id": "318",
  "campo": "dano_recibido",
  "operador": "igual",
  "valor": true,
  "destino": "385"
}
```

El motor registra si el jugador recibió daño durante cada combate. El tipo `historial` permite comprobar si un encuentro se ha completado durante la sesión:

```json
{
  "tipo": "historial",
  "encuentro_id": "304",
  "destino": "283"
}
```

### Tiempo y ubicación

```json
{
  "tipo": "tiempo",
  "operador": "mayor_o_igual",
  "minutos": 1200,
  "destino": "175"
}
```

```json
{
  "tipo": "ubicacion",
  "tipo_terreno": "rio",
  "destino": "319"
}
```

La condición de ubicación admite una coordenada concreta (`coord`), el tipo de terreno actual (`tipo_terreno`) o el tipo de terreno de un hex adyacente (`adyacente_tipo_terreno`). La evaluación de adyacencia ya está implementada; para usarla en el catálogo, las casillas fluviales deben estar clasificadas como `rio` en `map.json`.

### Condiciones en opciones

Una opción puede incluir `condicion`. El motor solo muestra esa opción si la condición se cumple; las opciones sin condición siguen visibles. Por ejemplo, la daga plateada solo se puede mostrar si está en la mochila o equipada:

```json
{
  "texto": "Mostrar la daga plateada de Trancos",
  "condicion": {
    "tipo": "inventario",
    "objeto_id": "daga_plateada",
    "ubicacion": "cualquiera"
  },
  "destino": "234"
}
```

Esta forma se utiliza en las opciones de 222 y 278. En 304, la opción de continuar solo aparece si el encuentro 283 ya se completó.

### Condiciones compuestas y alternativa por defecto

```json
{
  "tipo": "grupo",
  "operador": "todas",
  "condiciones": [
    {
      "tipo": "inventario",
      "objeto_id": "daga_plateada"
    },
    {
      "tipo": "comparacion_estado",
      "campo": "danoSufrido",
      "operador": "menor_que",
      "valor": 10
    }
  ],
  "destino": "234"
}
```

`operador` puede ser `todas` (todas las condiciones deben cumplirse) o `alguna` (basta con una). Para declarar la ruta alternativa:

```json
{
  "tipo": "por_defecto",
  "destino": "mapa"
}
```

**Estado y límites actuales:** el historial de encuentros se conserva en memoria durante la sesión; todavía no es un registro persistente de campaña. Las condiciones de 329, 357, 380 y 401 ya utilizan este esquema. Las opciones de 222, 278 y 304 ya usan condiciones declarativas. Las condiciones heredadas en texto `huida_exitosa` (161) y `espacio_adyacente_con_agua` (319) se conservan temporalmente y aún no se evalúan; requieren completar las reglas de combate y clasificar los hexes fluviales en `map.json`. La condición de hierba curativa de 385 permanece en el formato heredado hasta que se implemente el efecto de consumir la hierba y neutralizar el veneno.
