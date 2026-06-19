<div align="center">

<img src="docs/screenshots/01-title.png" width="640">

# ✏️ LIBRETA

*Un hack & slash de garabatos: sobrevive a los monstruos de papelería antes de que te borren.*

[![▶ Jugar ahora](https://img.shields.io/badge/%E2%96%B6-Jugar%20ahora-brightgreen?style=for-the-badge)](https://gavilanbe.github.io/libreta/)

![JavaScript](https://img.shields.io/badge/JavaScript-Vanilla-f7df1e?style=flat-square&logo=javascript&logoColor=black)
![Canvas 2D](https://img.shields.io/badge/Canvas-2D-ff6f61?style=flat-square)
![WebAudio](https://img.shields.io/badge/Audio-100%25%20procedural-9b59b6?style=flat-square)
![Licencia MIT](https://img.shields.io/badge/Licencia-MIT-blue?style=flat-square)

</div>

---

## 🕹️ Qué es esto

**LIBRETA** es un hack & slash con estética de cuaderno escolar: papel rayado, margen rojo y un trazo "hervido" tipo boceto, todo dibujado en código (sin imágenes ni sprites). Una mano te dibuja sobre la página y tienes que **sobrevivir 10 rondas** de monstruos de papelería —garabatos, crayones, clips, chinchetas, tijeras y virutas— mientras recoges mejoras entre ronda y ronda. Al final te espera **La Goma**, el jefe que te persigue y va dejando la página en blanco a su paso. 📒✨

## 📖 La historia

Eres un garabato más en una libreta cualquiera. Una mano te dibuja con lápiz, te da vida y... empieza la pesadilla: la papelería ha cobrado conciencia y quiere acabar contigo. Aguanta página tras página hasta llegar a la **última hoja**, donde **La Goma** intenta borrarte del cuaderno para siempre. Si te alcanza, desapareces; si la vences, la libreta es tuya. ✊🧼

## 🎮 Cómo se juega

| Acción | Tecla / control |
|--------|-----------------|
| 🏃 Moverse | `WASD` / flechas |
| 🎯 Apuntar | ratón |
| ⚔️ Atacar | clic / `X` / `J` |
| 💨 Dash | espacio / `Shift` / `K` |
| ⏸️ Pausa | `ESC` |
| 🔇 Silenciar | `M` |
| ⏭️ Saltar cinemática / confirmar | `ENTER` |
| 🔁 Reiniciar (en pausa o fin) | `R` |

## 📸 Capturas

| Jugando | Acción |
|---------|--------|
| <img src="docs/screenshots/02-play.png" width="400"> | <img src="docs/screenshots/03-action.png" width="400"> |

## ▶️ Jugar

**Juega online aquí 👉 [gavilanbe.github.io/libreta](https://gavilanbe.github.io/libreta/)**

¿Prefieres ejecutarlo en local? No hay build ni dependencias, solo un servidor estático:

```bash
python3 -m http.server 8000
# Luego abre http://localhost:8000
```

## 🛠️ Bajo el capó

- **JavaScript puro sobre Canvas 2D**, sin frameworks ni paso de build. Lienzo fijo de 1280×800 que se escala a la ventana.
- `js/audio.js` — audio **100% procedural** con WebAudio: rasgueo de lápiz, goma de borrar, golpes y una musiquilla lo-fi, sin ningún asset de sonido.
- `js/sketch.js` — el motor de "dibujado": trazo hervido, papel rayado, la mano con lápiz/goma y el arte del héroe, todo generado en código.
- `js/entities.js` — el jugador, los monstruos de papelería (garabatos, crayones, clips, chinchetas, tijeras) y el jefe La Goma.
- `js/game.js` — bucle principal y máquina de estados: portada → apertura → la mano te dibuja → 10 rondas con mejoras → final (victoria o game over).

## 📦 Créditos

Publicado por [@gavilanbe](https://github.com/gavilanbe). Uno más de mi colección de juegos web hobby. ¡A explorar! 🎮

## 📄 Licencia

[MIT](LICENSE)
