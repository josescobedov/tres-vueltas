# Tres Vueltas

Juego de fiesta por equipos para un solo móvil. Sin anuncios, compras, cuentas ni estadísticas.

**Jugar:** https://josescobedov.github.io/tres-vueltas/

| Inicio | Crear partida | Equipos |
|---|---|---|
| ![Inicio](docs/inicio.png) | ![Crear partida](docs/jugadores.png) | ![Equipos](docs/equipos.png) |

| Entre turnos | Turno |
|---|---|
| ![Entre turnos](docs/entre-turnos.png) | ![Turno](docs/turno.png) |

| Revisión | Final |
|---|---|
| ![Revisión](docs/revision.png) | ![Final](docs/final.png) |

## Instalar en el móvil

Abre el enlace y:

- **Android (Chrome, Brave, Edge):** pulsa «Instalar app» en la pantalla de inicio, o en el menú del navegador elige «Instalar aplicación» o «Añadir a pantalla de inicio».
- **iPhone o iPad (Safari):** Compartir y después «Añadir a pantalla de inicio».

Después de la primera carga funciona sin conexión.

## Cómo se juega

Dos equipos, un móvil. Las mismas cartas se usan en todas las rondas.

| Ronda | Cómo se dan las pistas | Al pasar carta |
|---|---|---|---|
| 1. Describe | Hablando, sin decir las palabras de la carta | Resta 5 segundos (se puede desactivar) |
| 2. Una palabra | Una palabra y una respuesta | Sin penalización |
| 3. Mímica | Gestos y sonidos, sin hablar | Sin penalización |
| 4. Estatua (opcional) | Una sola postura, sin moverse | Sin penalización |

En el turno aparecen la ronda y quién juega a la izquierda, el reloj en el centro, las cartas restantes a la derecha y dos pestañas ✗ y ✓ en los bordes. Se pueden usar los botones o deslizar la carta: **derecha es acierto e izquierda es pasar**. Al final se revisan las cartas, una en cada papel, y se toca para cambiar entre ✓ y ✗. Si se acaban las cartas y quedan 5 segundos o más, la misma persona empieza la ronda siguiente con ese tiempo. Gana el equipo con más aciertos en total.

## Opciones

- Botón de pantalla completa arriba a la derecha y de giro arriba a la izquierda (no disponibles en Safari de iPhone).
- 12 categorías combinables, más una propia con tus palabras.
- Turnos de 30, 40, 60 o 90 segundos.
- Partidas de 20, 30, 40 o 60 cartas.
- Nombres de jugadores opcionales, guardados para la siguiente partida. Los guardados se activan con un toque, se borran arrastrándolos a la papelera, se pueden añadir nuevos escribiéndolos y después se reparten arrastrándolos a un equipo (o tocándolos), o con el botón «Mezclar».

La partida y los ajustes se guardan solo en el navegador del dispositivo. Si una partida queda a medias, el inicio ofrece continuarla o empezar otra; un turno interrumpido se recupera en pausa. El gesto «atrás» de Android pausa el turno o vuelve a la pantalla anterior, y al salir de la pausa hay una cuenta atrás de 3 segundos.

Cuando hay una versión nueva, el inicio muestra un botón para actualizar.

## Desarrollo

HTML, CSS y JavaScript sin dependencias en tiempo de ejecución ni paso de compilación.

```
index.html              entrada
css/styles.css          estilos
js/words.js             palabras por categoría
js/app.js               lógica del juego
sw.js                   caché para jugar sin conexión
manifest.webmanifest    datos de instalación
icons/  fonts/          recursos
tests/                  simulación de partidas
```

```bash
npm start      # sirve la web en http://localhost:8080
npm install && npm test
```

### Añadir palabras

Edita `js/words.js`: las palabras van separadas por `|`. Una categoría nueva necesita además su icono y color en `LOOK`, en `js/app.js`.

**Al publicar cualquier cambio, sube `VERSION` en `sw.js`.** Si no, las apps ya instaladas seguirán usando la copia antigua. La nueva versión se ve al abrir la app por segunda vez.

### Publicación

GitHub Pages sirve la rama `main` desde la raíz.

## Licencia

Código y listas de palabras bajo [MIT](LICENSE). Las fuentes Baloo 2 y Nunito usan la [SIL Open Font License](fonts/LICENSE.txt).
