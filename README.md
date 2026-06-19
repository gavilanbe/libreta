# ✏️ LIBRETA

Un hack & slash de garabatos. Una mano te dibuja en una libreta y tienes que sobrevivir 10 rondas de monstruos de papelería hasta vencer a **La Goma**, que intenta borrarte y va dejando la página en blanco a su paso.

## ✨ Características

- Estética de cuaderno: papel rayado, margen rojo y trazo "hervido" estilo boceto, todo dibujado en código.
- 10 rondas de monstruos de papelería: garabatos, crayones, clips, chinchetas, tijeras y virutas.
- Jefe final: **La Goma**, que te persigue y borra la página a su paso.
- Sistema de mejoras entre rondas.
- Audio 100% procedural con WebAudio (rasgueo de lápiz, goma de borrar, musiquilla lo-fi), sin assets.
- Cinemática de apertura: la portada, la libreta que se abre y la mano que te dibuja.

## 🚀 Cómo jugar / ejecutar

```bash
# Sin build, sin dependencias
python3 -m http.server 8744
# Abre http://localhost:8744
```

## 🎮 Controles

| Acción   | Tecla                    |
|----------|--------------------------|
| Moverse  | WASD / flechas           |
| Apuntar  | ratón                    |
| Atacar   | clic / X / J             |
| Dash     | espacio / shift / K      |
| Pausa    | ESC · Silenciar: M       |
| Saltar cinemática / confirmar | ENTER  |

## 🛠️ Tecnología

- JavaScript puro sobre Canvas 2D, sin frameworks ni build.
- `js/audio.js` — sonido procedural con WebAudio.
- `js/sketch.js` — trazo hervido, papel rayado, la mano con lápiz/goma y el arte del héroe.
- `js/entities.js` — jugador, monstruos de papelería y La Goma.
- `js/game.js` — estados: portada → apertura → la mano te dibuja → rondas/mejoras → final.

## 📦 Parte de mi colección de juegos

Uno más de mis juegos web hobby. ¡A explorar! 🎮
