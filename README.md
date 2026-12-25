# Crossfade

A free video editor for the Mac: **https://squarejjj.github.io/crossfade/**

![Crossfade](media/share.jpg)

This is the website. It is plain HTML, CSS and JavaScript, with nothing to build. To look at it on your own computer, start a small server in this folder and open http://localhost:8000:

```bash
python3 -m http.server
```

| File | What it does |
| --- | --- |
| `index.html` | The page: one caption for each part, and still pictures for visitors who prefer less motion |
| `details.html` | What it needs, the first start in words, rights and credits |
| `css/style.css` | How it looks |
| `js/main.js` | Turns scrolling into seconds and connects everything |
| `js/tour.js` | What happens on the screen at every second |
| `js/parts.js` | The parts of the page and how long each one lasts |
| `js/stage.js`, `js/film.js`, `js/looks.js`, `js/marks.js` | Draw the window, the clips, the transitions and the filters |
| `js/shots.js` | Where everything is in the pictures of the app |
| `js/room.js`, `js/scenes.js`, `js/paint.js`, `js/seasons.js` | The wall behind it and the eight seasons |
| `js/dock.js`, `js/sound.js`, `js/visit.js` | The bar at the bottom, the song, and small things for different visitors |

Big Buck Bunny, © Blender Foundation, [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). All other scenes, graphics and music were made for Crossfade.
