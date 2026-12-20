# Referencia de mecánicas para el motor

Notas técnicas originales basadas en la recopilación de encuentros de *Noche de Nazgûl*. Se resumen reglas y datos de juego; no se transcribe la narración de las secciones.

## Estructura de una sección

Una sección puede especificar:

- tiempo que consume;
- puntos de experiencia (si aparecen);
- una prueba, combate, condición o decisión;
- uno o más destinos, o la instrucción de continuar el viaje.

El motor debe separar el coste de tiempo de la resolución. Entrar o volver a dibujar una sección no debe cobrar ese coste varias veces. Las instrucciones de continuar no siempre equivalen a un ID narrativo: pueden dejar al jugador en exploración.

## Pruebas y decisiones

- Las pruebas ordinarias usan 2d6 más la bonificación de la habilidad indicada, y luego seleccionan un destino mediante rangos inclusivos.
- La bonificación puede hacer que el total salga del intervalo natural 2–12; los rangos deben cubrir los resultados previstos o declarar expresamente qué ocurre si ninguno coincide.
- Las pruebas de habilidad previas a un combate —por ejemplo, acciones especiales— son nodos propios. No deben confundirse con un asalto ni con el ataque normal.
- El nombre de la habilidad es una clave de datos: hay que normalizar tildes/alias o validar los nombres contra un catálogo único.

## Combate: datos mínimos observados

Los perfiles de enemigo usan:

| Campo | Significado |
| --- | --- |
| `pacc` | Puntuación de ataque cuerpo a cuerpo del enemigo |
| `pd` | Puntuación de defensa |
| `pr` | Puntos de resistencia del enemigo |

El contenido del encuentro determina sus condiciones y destinos. La recopilación contiene ejemplos de:

- un enemigo individual (sección 104);
- varios enemigos que se enfrentan uno tras otro (156, 173, 245 y 328);
- enemigo elegido con 2d6 y estadísticas asociadas a intervalos (129, 135 y 197);
- resultado de encuentro que evita la pelea cuando no aparece enemigo efectivo (por ejemplo, `pr: 0`);
- bonificación limitada a un asalto (117);
- penalización a una acción de huida (272);
- huida bloqueada hasta vencer al primer oponente (328);
- condición de retirada tras un número concreto de heridas (180 → 157);
- resultado narrativo condicionado a si el jugador sufrió daño (318 → 329).

Por tanto, el modelo de combate no debería reducirse a un único enemigo con estadísticas planas. Necesita representar, como mínimo, una plantilla, la instancia/variante activa, secuencias, modificadores temporales, restricciones de acciones y el resultado del combate.

### Experiencia

Los puntos de experiencia aparecen en la cabecera de secciones concretas del encuentro, incluidas secciones que concluyen una pelea. El bestiario aporta estadísticas, no una recompensa general que deba sumarse automáticamente por cada enemigo. La implementación debe registrar la recompensa de la sección correspondiente y evitar duplicarla al avanzar desde la pelea.

## Tiempo de campaña

La recopilación usa duración de viaje para evaluar la llegada a distintos lugares. En las secciones 151 y 162 hay dos umbrales de ejemplo:

- menos de 2 días y 360 minutos: 3,240 minutos;
- menos de 3 días y 80 minutos: 4,400 minutos.

El texto diferencia el primer umbral como opción del Sistema Básico. El motor deberá guardar el tiempo de inicio y comparar tiempo transcurrido, además de permitir configurar el conjunto de reglas elegido.

**Comprobación pendiente:** `data/encounters.json` usa actualmente 3,340 y 4,600 minutos para el evento temporal de `27H`. Las secciones 151 y 162 describen otros lugares y no bastan para validar esos umbrales. Antes de cambiarlos, hay que localizar en la fuente la sección correspondiente a `27H` y confirmar la conversión y el punto desde el que se mide el tiempo.

La recopilación no define por sí sola una regla global completa para penalizaciones nocturnas. No inferir modificadores de viaje nocturno a partir de escenas que solo mencionan que se hace de noche.

## Comida, daño y efectos

- La comida se cuenta como unidades en distintos eventos; puede ganarse, perderse o entregarse. Por ejemplo, la sección 181 retira la mitad de las comidas, redondeando hacia arriba si el total es impar.
- Otros eventos recuperan daño o entregan provisiones, pero eso no demuestra que haya consumo automático diario.
- La frecuencia de consumo, el efecto de quedarse sin comida, la recuperación por descanso y el límite de carga requieren una regla global acordada; la recopilación de encuentros no basta para deducirlos.
- Los efectos narrativos pueden cambiar daño, inventario, equipo, ubicación o indicadores de misión. Deben ser explícitos en datos y aplicarse una sola vez al completar la sección.

## Dinero y tiendas

La sección 446 fija la conversión de moneda usada por la tienda: **1 pieza de plata = 100 piezas de cobre**. Su catálogo se modela aparte como tienda; los precios y productos no deberían duplicarse dentro del encuentro. El encuentro solo referencia el ID de la tienda.

## Contrato de enemigo recomendado

El archivo `docs/enemigos.v2.json` aporta una base más completa y distingue:

- `fijo`: un perfil de enemigo;
- `grupo`: un grupo representado por un perfil combinado;
- `aleatorio`: tabla de variantes y rangos 2d6;
- `secuencial`: una lista ordenada de enemigos.

Antes de adoptarlo, conviene estandarizar los campos de los dos JSON de enemigos (`aleatorio` frente a `aleatorio_2d6`, `rangos` frente a `variantes_2d6`) y validar que cada rango sea contiguo, cubra 2–12 y tenga todas las estadísticas requeridas. Los resultados con `pr: 0` se resuelven como eventos automáticos, no como combate interactivo.

El PDF y esta referencia son fuentes de diseño. El JSON usado por el juego debe seguir siendo la fuente ejecutable y pasar el validador de contratos.
