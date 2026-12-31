# Release checks

## Verified

- Strict TypeScript build and 14 Vitest cases. Perfect routes and input replay across 500 integer seeds. Tests also cover missing references, frame skips, late taps, latch persistence, automatic opening between sequences, reveal lead time and no-input play.
- 12 regular Chromium Playwright cases against a production preview. These cover keyboard and touch, sound state, missing assets, unavailable WebGL and audio, portrait rotation, dawn, replay, death, restart, curve and cue changes, drag sequencing, sprites, GLB, JSON validation, export and local draft launch.
- Before the switch to latched closure, a separate real-time run on seed 82 completed in 72.8 seconds in desktop Chromium with SwiftShader at a 390×844 viewport. Average requestAnimationFrame rate was 59.98 Hz. The 95th percentile frame interval was 17.9 ms. Resource timing reported about 1.34 MiB of local transfers. This measures browser callback timing on a specific machine.
- Touch emulation in Playwright WebKit reached the title, started play and verified the automatic gate cycle. Inspected captures at 320×568, 390×844, 844×390 and 1280×720, a walk-cycle sequence, group overlaps, gate occlusion, attacks and Director. Checked game and editor from GitHub Pages under the repository subpath.

## Reproduce

Run the README test commands. Set `REAL_TIME=1` before `npx playwright test realtime` to enable the long test. Set `GAME_BASE` to a full URL with a trailing slash to test another deployment. For visual checks, start Vite on port 5187, then run `node tools/look.mjs` and `node tools/review.mjs`. Screenshots go to the local captures directory.

## Remaining limitations

- No physical iOS or Android measurements or independent player sessions. A successful scripted shift checks reachability. It cannot establish human timing comfort or how frightening the game feels.
- Human and monster walks are stylized four-pose cycles with perspective, sway and footfall cues. Fast motion and direction changes can show stepping. The moth uses skeletal animation.
- Five illustrated attacks use three camera and effect patterns. Reduced motion suppresses shake and warping and lowers flicker, but jump scares and lighting changes remain.
- The editor targets desktop widths and has no authentication or shared storage. Large imported media can exceed browser quotas. Saved themes are local. Export before clearing storage.
- One complete hotel theme ships. New settings need their own artwork and audio. Replays depend on the current campaign, timing and content order. Changing those can change historical results.
- A WebGL context loss requires reloading. Vite flags the shared renderer bundle above its default uncompressed size warning threshold. The compressed shared chunk is about 183 kB. React and the editor remain separate.
