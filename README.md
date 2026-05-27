# Horse Blanket Guide

A small web app that recommends what blanket to put on your horse today, based on the upcoming day's weather and the horse's profile.

It is built as a static site (vanilla HTML/CSS/JS, no build step) and uses [Open-Meteo](https://open-meteo.com) for forecast and geocoding (no API key needed).

## Features

- Daily forecast (high, low, rain, wind) for your location.
- Blanket recommendation tuned by:
  - Coat (clipped / unclipped)
  - Age (young / adult / senior)
  - Breed type (hardy / standard / sensitive)
  - Housing (turned out / stabled)
- Set location via ZIP code or "Use my location" (HTML5 geolocation).
- Warnings when a recommended blanket could lead to midday overheating.
- Last location and horse profile persist in `localStorage`.

## Run locally

The app is just static files. Any local web server will do:

```bash
python3 -m http.server 8000
# then open http://localhost:8000
```

Opening `index.html` directly via `file://` will *not* work because the modules and `fetch` calls need an HTTP origin.

## Smoke tests

There is a small in-browser test page for the recommendation logic at `test.html`.
With the dev server running, open <http://localhost:8000/test.html>.

## Deployment

Deploy by uploading the repository contents to any static host (GitHub Pages, Netlify, Cloudflare Pages, S3, etc.). No build step required.

## Tuning the thresholds

All recommendation thresholds live in [`js/blanket.js`](js/blanket.js) and are kept as plain numbers. Defaults are conservative estimates drawn from common horse-care guidance — adjust them to your own horse's behaviour if needed:

| Condition                                  | Effect on "effective low" |
| ------------------------------------------ | ------------------------- |
| Wind > 20 km/h, turnout                    | −3 °C                     |
| Wind > 35 km/h, turnout                    | −5 °C                     |
| Rain > 1 mm, turnout                       | −4 °C                     |
| Clipped coat                               | −6 °C                     |
| Senior or young horse                      | −2 °C                     |
| Hardy breed                                | +3 °C                     |
| Sensitive breed                            | −3 °C                     |

Then the effective low maps to a blanket weight:

| Effective low (°C) | Blanket                                |
| ------------------ | -------------------------------------- |
| ≥ 15               | None                                   |
| 10 – 15            | None (rain sheet if turnout + rain)    |
| 5 – 10             | None / sheet (light if clipped)        |
| 0 – 5              | Light (100 g)                          |
| −5 – 0             | Medium (200 g)                         |
| −10 – −5           | Heavy (300 g)                          |
| < −10              | Heavy + neck cover (400 g+)            |

Recommendations are guidance only — always check on your horse.
