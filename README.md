# 🗡️ Aventuras en la Tierra Media (Prototipo Web)

Prototipo jugable de librojuego interactivo inspirado en la clásica serie **Middle-earth Quest** (*Aventuras en la Tierra Media*, publicada en España por Timun Mas) y en el sistema de rol **MERP** (*El Señor de los Anillos*, de Iron Crown Enterprise, publicado en España por Joc Internacional).

Combina exploración libre sobre un tablero de casillas hexagonales, control del paso del tiempo (ciclo día/noche), encuentros narrativos ramificados y resolución de combates mediante tiradas.

---

## ✨ Características actuales

* **Mapa hexagonal interactivo:** Desplazamiento casilla a casilla (`1A`–`2D`) con validación de casillas adyacentes y animación de ficha.
* **Sistema de tiempo:** Cada desplazamiento consume minutos según el terreno y actualiza el reloj de campaña (día/noche).
* **Narrativa en dos niveles:** Textos de localización al entrar en un hexágono y secciones de encuentro con decisiones.
* ~~**Combate estilo MERP:** Resolución basada en `1d100 + Puntuación de Ataque (PA) - Puntuación de Defensa (PD)` con tabla de críticos simplificada.~~
* **Cero instalaciones:** Funciona en un único archivo `index.html` cargando las librerías desde CDN.

---

## 🛠️ Tecnologías utilizadas

* **HTML5 / CSS3 / JavaScript (ES6+):** Interfaz del librojuego, hoja de personaje y lógica de estados.
* **[Phaser 3](https://phaser.io):** Renderizado del tablero, eventos de ratón/táctiles y animaciones.
* **[Honeycomb.js](https://abbekeultjes.nl):** Cálculo matemático de coordenadas hexagonales, vértices y distancia entre casillas.

---

## 🚀 Cómo probarlo

### Opción 1: Online (GitHub Pages)
Si has activado GitHub Pages en este repositorio, puedes jugarlo directamente desde el navegador en:
`https://github.io` (https://jan-code-jam.github.io/ME-QUEST_1-NoN/)

### Opción 2: En local
1. Descarga o clona este repositorio.
2. Haz doble clic sobre el archivo `index.html` para abrirlo en cualquier navegador moderno (Chrome, Firefox, Edge, Safari).

> Nota: El mapa necesita acceso a internet para cargar Phaser y Honeycomb desde sus CDNs. Puedes servir también el repositorio con un servidor local si el navegador bloquea recursos externos.

---

## 🗺️ Próximos pasos (Roadmap)

- [X] Ampliar la cuadrícula a mapas grandes con cámara arrastrable y zoom (estilo *Night of the Nazgûl*).
- [X] Añadir sistema de inventario, equipo y objetos especiales.
- [X] Separar los datos narrativos y de mapa en archivos `JSON` externos.
- [ ] Pantalla de encuentros (dedicada, en lugar de usar el panel der.).
- [ ] Diálogos con NPCs.
- [ ] Pantalla de combates dedicada y sistema completo de combate (reglas básicas).
- [ ] Sistema de misiones/quests y game log.
- [ ] Implementar guardado automático de partida mediante `localStorage`.

---
## Game Assets (ficheros con los datos del juego)
* **datos_mapa.json**: Casillas cartografiadas actualmente con terreno, tiempos y texto de ubicación.
* **encuentros.json**: Las secciones narrativas (100–455). Si es un combate, solo guarda "enemigo_id": "oso_104"; si es una tienda, solo guarda "tienda_id": "tienda_446".
* **enemigos.json**: Catálogo de criaturas, PNJ hostiles, grupos y enemigos aleatorios (2d6).
* **objetos.json**: Catálogo maestro de todos los objetos del juego (armas, armaduras, consumibles, equipo y especiales) con sus bonificadores.
* **tiendas.json**: Catálogo de tiendas (tienda_446 en Bree/Archet y tienda_416 en Cepeda/Surcos Blancos), referenciando los objeto_id de objetos.json con el precio específico de cada tienda (un mismo objeto tiene diferentes precios, dependiendo de la tienda).

---
## 📜 Nota legal

Este es un proyecto educativo y sin ánimo de lucro inspirado en las mecánicas de los librojuegos clásicos de los años 80. *El Señor de los Anillos* y la Tierra Media son marcas registradas de sus respectivos propietarios.
