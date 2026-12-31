# The Night Porter

[Play The Night Porter](https://amcarthur.github.io/night-clerk/)  ·  [Open Director](https://amcarthur.github.io/night-clerk/editor.html)  ·  [Try shift 82](https://amcarthur.github.io/night-clerk/?seed=82)

![The Hotel Vesper service lift](public/share.jpg)

October 31, 1978. The fire alarm at the Hotel Vesper has been ringing for seven years. Tonight the service lift answered.

Start on the roof and bring the living to the lobby. Wait for the guests to board, then **tap Close** or press **Space** before anything else gets in. The grille stays latched through impact and reopens at the next floor. Leave it open on safe stops. Two guests left behind or one monster through the gate ends the shift.

On phones, switching apps pauses an active shift. Tap **Resume** to reconnect the sound and continue from the same moment. That tap leaves the gate alone.

A descent visits 25 different landings and has 12–18 guests to save. Watch the side doors, the ceiling and anyone you recognize. The hotel can borrow faces. Reach the lobby to unlock endless shifts on this browser. Expect sudden sounds, flickering lights, disturbing imagery and jump scares.

**Copy challenge** shares a seed. **Copy replay** adds your tap times so a viewer can watch your run after pressing play. No video, microphone, webcam or account is involved. Both links depend on the same game version and content order.

## Run locally

Use Node 22.14 or later and a WebGL 2 browser.

```sh
npm ci
npm run dev
```

Open the URL printed by Vite for the game. Open `/editor.html` on that server for the desktop encounter editor. The editor is a separate public tool. **Save** writes a named theme to this browser's IndexedDB. **Play shift** opens a local draft in a new tab. Export JSON before clearing site data or moving browsers.

## Test and publish

```sh
npm test
npm run build
npx playwright install chromium
npm run e2e
npm run preview
```

The production site is the static `dist/` directory. The repository uses GitHub Actions as the Pages source. Pull requests run the checks. Pushes to main publish after the checks pass. See [the workflow](.github/workflows/pages.yml).

Use `VITE_ASSET_BASE` at build time for an optional HTTPS CDN prefix. The server must allow cross-origin requests. For a different campaign, export the theme, put it in `public/` and set `VITE_THEME_URL=./my-theme.json` in `.env.local`. Start Vite again or rebuild. A JSON file at an already configured URL can be replaced independently.

## Project guide

- [Director and production pipeline](docs/PRODUCTION.md)
- [Artwork prompts](docs/PROMPTS.md)
- [QA results and remaining limitations](docs/QA.md)
- [Implementation log](PLAN.md)

The repository uses the [MIT license](LICENSE). Third-party components and fonts retain their [own licenses](public/NOTICE.txt). Source art was made with built-in image generation. Sound provided the effects, ambience and lounge music. REAPER arranged and mixed the recordings. Web Audio triggers and positions the cues. The moth is a rigged Blender model.
