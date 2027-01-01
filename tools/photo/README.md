# The photographs

The home page is one night. It starts at dusk over Lower Manhattan. Then it rains: the page looks at the same city
through a wet window, far out of focus, and in focus only inside the drops. It clears to a sunrise over the sea, and
ends on a beach, which also opens Beyond Work. The rain is drawn, not photographed (`src/sky/rain.js`,
`src/sky/shaders.js`). Authors, licences and changes are in
[`public/photo/CREDITS.txt`](../../public/photo/CREDITS.txt); no page shows a credit in words, but the copyright sign
in the footer links to that file, and has to: the licence of the Manhattan photograph asks for its author's name.

## What was done to them

1. **Manhattan has no sky.** The page draws its own behind it. Both ends of the skyline are longer than in the
   photograph (3240 x 2160): some of its own low buildings, standing on the same quay, make it 5900 x 2160, with the
   tower to the right, so that a name fits beside it.
2. **Every lamp has a number.** A second, smaller picture (`city-lamps.webp`, lossless) says for each pixel: red,
   how dark a window gets when its lamp is off; green, which lamp it is; blue, whether that lamp may go off by
   itself for a while. `src/sky/city.js` reads it.
3. **The wave** (`wave.webp`) is the surf of the beach, cut out. It goes over the page on the way to Beyond Work and
   back. `beach-shore.webp` only marks where the water ends, for the wet sand.

The sea only lost a few birds in the distance; the shader in `src/sky/shaders.js` colours it for the time of day.

## The files

| File | What | Used |
| --- | --- | --- |
| `city-5900`, `city-2950` | the skyline without its sky | windows wider than 3:5 |
| `city-tall-1800`, `city-tall-900` | its middle | phones held upright |
| `city-lamps`, `city-tall-lamps` | the lamps, as above | with the two above |
| `sea` | a sea in the morning | the quota test, and the paper below it |
| `beach-3840`, `beach-1920` | the beach | windows wider than 3:5 |
| `beach-tall-1560`, `beach-tall-780` | a tall piece of it | phones held upright |
| `wave` | its surf | from one page to the other |

Browsers that can't show AVIF get the WebP copies.

## To put another photograph on the first screen

1. Cut its sky away and save it under the `city-*` names, wide and tall.
2. Measure it. `CITY` and `TALL` in `src/sky/city.js` say how wide it is, where its tower stands and where its water
   begins; `.heaven img` in `src/site.css` puts the still picture in the same place.
3. Draw its lamps, or save an all-white `city-lamps.webp`: then no window goes dark, and only the water moves.
4. Draw the share pictures again (`tools/og/index.html`), and change `CREDITS.txt`.
