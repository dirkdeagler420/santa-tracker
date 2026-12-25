# santa-tracker

A live 3D Santa tracker. Santa's position is worked out from the clock, so everyone watching sees the same flight. He enters each time zone at its local midnight on Christmas Eve.

It's a static page with no build step: serve the folder and open `index.html`.

- `route.js`: the stops and the notes about them
- `tracker.js`: the flight, the clock and the text panel
- `sleigh.js`: the sleigh, reindeer and workshop
- `globe.js`: the 3D scene and cameras

Built with [three.js](https://threejs.org) and [topojson-client](https://github.com/topojson/topojson-client). Map from [world-atlas](https://github.com/topojson/world-atlas), city lights from [Natural Earth](https://www.naturalearthdata.com).
