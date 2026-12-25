# Crossfade

A free video editor for the Mac. Cut it yourself, or tell the co-editor what you want.

**Website and download: https://squarejjj.github.io/crossfade/**

![The Crossfade window](media/share.jpg)

## Install

1. [Download Crossfade.dmg](https://github.com/squarejjj/crossfade/releases/latest/download/Crossfade.dmg), open it and drag Crossfade to Applications.
2. Open Crossfade. It isn’t registered with Apple yet, so macOS says that Apple couldn’t check it. Click Done, not Move to Trash.
3. Go to System Settings, then Privacy & Security. Scroll down to Security, click Open Anyway and enter your password. macOS asks this once. The button stays there for about an hour after you tried to open the app.

Crossfade needs a Mac with Apple silicon and macOS 15 or later. Captions from speech, the prompter that follows your voice, smooth slow motion and the co-editor on your Mac need macOS 26.

## What is in here

This repository holds the website. The app itself is under [Releases](https://github.com/squarejjj/crossfade/releases), and its source is not in here.

The site is plain HTML, CSS and JavaScript, with nothing to build. To look at it on your own computer, start a small server in this folder and open http://localhost:8000:

```bash
python3 -m http.server
```

| File | What it does |
| --- | --- |
| `index.html` | All words, and the pictures for visitors who prefer less motion |
| `css/style.css` | How it looks |
| `js/main.js` | Turns scrolling into seconds and connects everything |
| `js/tour.js` | What happens on the screen at every second |
| `js/parts.js` | The parts of the page and how long each one lasts |
| `js/stage.js`, `js/film.js` | Draws the window, the clips, the transitions and the filters |
| `js/room.js`, `js/scenes.js`, `js/paint.js`, `js/seasons.js` | The wall behind it and the eight seasons |
| `js/dock.js`, `js/sound.js`, `js/visit.js` | The timeline at the bottom, the song, and small things for different visitors |

Found a problem? [Tell me about it](https://github.com/squarejjj/crossfade/issues).

## Credits

Big Buck Bunny, © Blender Foundation, [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). All other scenes, graphics and music were made for Crossfade.
