# Wikipedia Rabbit Hole

Visualiserer hvordan Wikipedia-artikler henger sammen som et interaktivt nettverk. Søk etter en artikkel, klikk noder for å utvide og utforske lenker mellom emner.

## Features

- Force-directed nettverksgraf med D3.js
- Klikk en node for å laste Wikipedia-sammendrag og utvide lenkene
- Drag, zoom og panorer fritt
- Fargekoding etter dybde (3 nivåer)
- Mørk modus støtte
- Responsivt design

## Kom i gang

Ingen bygg-steg nødvendig. Åpne bare `index.html` i nettleseren din:

```bash
# Alternativ 1: direkte åpning
open index.html

# Alternativ 2: lokal server (anbefalt for å unngå CORS-problemer)
npx serve .
# eller
python3 -m http.server 8080
```

## Prosjektstruktur

```
wikipedia-rabbit-hole/
├── index.html    — HTML-struktur og layout
├── style.css     — Styling og mørk modus
├── script.js     — D3.js-logikk og Wikipedia API-kall
└── README.md
```

## Teknologi

- [D3.js v7](https://d3js.org/) — force-directed graph
- [Wikipedia REST API](https://en.wikipedia.org/api/rest_v1/) — artikkeldata og sammendrag
- Vanilla HTML/CSS/JS — ingen bygg-steg, ingen dependencies utover D3

## Bruk

1. Skriv inn et artikkelemne (f.eks. "Black hole", "DNA", "Rome")
2. Klikk **Explore** eller trykk Enter
3. Klikk en node for å se sammendraget og utvide lenkene
4. Utforsk opptil 3 nivåer dypt
5. Drag noder for å omorganisere — scroll for å zoome
