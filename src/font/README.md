# The font

`martian-mono.woff2` is Martian Mono (license in `OFL.txt`) cut down to what the site shows: weights 400 to 800, every width, and the characters listed in the second command. The full file is 38 kB and was the largest thing the page waited for. This one is 15 kB.

A character outside that list still shows, in the system's monospace font. `npm test` fails if the site's own text uses one. To add it, put its code in the second command and run both with Python, after `pip install fonttools brotli`:

```
fonttools varLib.instancer node_modules/@fontsource-variable/martian-mono/files/martian-mono-latin-wdth-normal.woff2 wght=400:800 -o font.ttf
pyftsubset font.ttf --unicodes=20-7E,A0,2013,2014,2018,2019,201C,201D,2026 --layout-features=calt,ccmp,rvrn --name-IDs=* --flavor=woff2 --output-file=src/font/martian-mono.woff2
```

Then delete `font.ttf`, and update the list in `tests/font.test.ts`.
