# Director de escena

El Director de Escena controla qué vista, qué entrada y qué eventos están activos. Antes de implementar cualquier combate o tienda, el estado de escena debe ser explícito y verificable.

## Estados

### `exploration`

Es el estado normal de partida.

- Mapa Phaser activo.
- Movimiento limitado a un hexágono adyacente.
- Arrastre de cámara activo.
- HUD y hoja de personaje disponibles.
- Seleccionar una opción de ubicación puede entrar en `encounter`.
- Entrar en una tienda puede entrar en `shop`.

Al recibir movimiento, el motor actualiza ubicación y tiempo y muestra la ubicación en el panel narrativo.

### `encounter`

Es el estado para decisiones, tiradas y límites temporales.

- Mapa visible pero bloqueado para movimiento.
- No se acepta arrastre de movimiento como intención de viaje.
- Se presentan las opciones de la sección actual.
- Solo una resolución puede completar el encuentro activo.
- Resolverlo puede volver a `exploration`, abrir otro `encounter`, iniciar `combat` o abrir `shop`.

Los encuentros deben dividirse en tres momentos:

1. **Entrada:** se entra en el estado y se cobra una sola vez el tiempo del encuentro.
2. **Resolución:** se ejecuta una decisión, tirada o comprobación temporal.
3. **Finalización:** se aplican recompensas y efectos una sola vez y se selecciona el destino siguiente.

### `combat`

Es el estado de duelo.

- Mapa reemplazado por una vista de arena o por una representación de combate dedicada.
- No hay movimiento ni arrastre de mapa.
- Se muestra el estado del jugador, la plantilla o variante del enemigo y el registro de asaltos.
- Las acciones disponibles dependen del estado del combate.
- La victoria, derrota o huida produce una transición determinada.

La pantalla no contiene las reglas. Envía una acción al motor de combate y representa el resultado recibido.

### `shop`

Es el estado de compra y venta.

- Mapa bloqueado.
- Se muestran dinero, inventario y catálogo de la tienda.
- Solo se confirma una transacción si hay saldo suficiente y carga disponible.
- Comprar modifica dinero e inventario de forma única.
- Salir vuelve a `exploration`.

## Eventos

El Director debe recibir eventos semánticos, no eventos de presentación del DOM.

```text
enterLocation(coordinate)
chooseOption(destination)
resolveRoll(rollType)
resolveTimeLimit()
startCombat(enemyId)
submitCombatAction(action)
enterShop(shopId)
buyItem(itemId, quantity)
leaveShop()
leaveCombat(result)
returnToExploration()
```

El nombre exacto puede cambiar al implementar, pero la separación debe mantenerse: la interfaz informa qué ocurrió y el motor decide qué estado nuevo corresponde.

## Transiciones

```mermaid
stateDiagram-v2
    [*] --> exploration

    exploration --> encounter: chooseOption
    exploration --> encounter: enterLocation
    exploration --> shop: enterShop

    encounter --> encounter: resolveRollOrTime
    encounter --> combat: startCombat
    encounter --> shop: enterShop
    encounter --> exploration: resolveAndReturn

    combat --> exploration: victory
    combat --> exploration: defeat
    combat --> exploration: escaped
    combat --> encounter: combatDestination

    shop --> exploration: leaveShop
```

Reglas de transición:

1. Una transición solo puede realizarse desde un estado permitido.
2. Entrar en un estado bloquea las entradas que no correspondan.
3. Resolver un combate o encuentro solo puede producir una salida.
4. La salida vuelve a explorar desde la ubicación actual salvo que un efecto ordene otra casilla.
5. La hoja de personaje no es un estado de escena: es una vista secundaria dentro de `exploration` o `encounter`.

## Contrato del controlador

El Director debe almacenar como mínimo:

```js
{
  scene: "exploration",
  location: "1D",
  activeEncounterId: null,
  activeEnemy: null,
  activeShopId: null,
  previousScene: null
}
```

Y debe exponer operaciones independientes de Phaser y del DOM:

```js
enterState(nextScene)
canTransition(nextScene)
dispatch(event)
getSnapshot()
```

No debe leer elementos HTML ni llamar a métodos de Phaser directamente. Esas responsabilidades pertenecen al adaptador de mapa y a los módulos de interfaz.

## Integridad de eventos y efectos

Los efectos se aplicarían en una tabla común:

```text
advanceTime(minutes)
gainExperience(points)
gainItem(itemId, quantity)
healDamage(points)
moveTo(coord)
deductMoney(copper)
consumeItem(itemId, quantity)
```

Todos deben comprobar:

- existencia del objeto o destino;
- límite de carga;
- saldo suficiente;
- idempotencia;
- estado permitido para la acción.

## Ejemplo de flujo

1. El estado es `exploration` en `1C`.
2. El jugador elige “Comprar provisiones”.
3. El Director valida el destino `446` y entra en `shop`.
4. El encuentro puede mostrar el catálogo de `tienda_446`.
5. El jugador compra.
6. El motor descuenta cobre y añade el objeto si el inventario tiene espacio.
7. El jugador sale.
8. El Director vuelve a `exploration` en `1C`.

Si el destino fuese un combate:

1. El Director entra en `encounter`.
2. Se resuelve la sección y entra en `combat`.
3. La arena recibe la plantilla o variante del enemigo.
4. El motor resuelve victoria, derrota o huida.
5. El Director salta al destino narrativo correspondiente o vuelve a `exploration`.

## Pruebas de aceptación

Antes de implementar el controlador conviene crear pruebas para:

- transición válida e inválida desde cada estado;
- bloqueo de movimiento fuera de `exploration`;
- entrada y salida única de un encuentro;
- cobro único del tiempo de un encuentro;
- recompensa única de objetos y XP;
- transición de combate a victoria, derrota y destino narrativo;
- entrada y salida de tienda;
- intento de compra sin saldo o carga suficiente;
- reconstrucción del estado desde una instantánea si se implementa guardado.
