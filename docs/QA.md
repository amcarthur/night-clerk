# Release checks

## Verified

- Strict TypeScript build and 22 Vitest cases. Perfect routes and input replay across 500 integer seeds. Tests also cover missing references, frame skips, late taps, latch persistence, automatic opening between sequences, reveal lead time and no-input play.
- 15 regular Chromium Playwright cases against a production preview. These cover keyboard and touch, sound state, missing assets, unavailable WebGL and audio, portrait rotation, lobby arrival, replay, death, restart, curve and cue changes, drag sequencing, sprites, GLB, JSON validation, export and local draft launch.
- In a production preview of the portrait and shaft changes, seed 82 reached the lobby in 196.6 seconds. Desktop Chromium with SwiftShader at a 390×844 viewport reported 59.99 requestAnimationFrame callbacks per second, with a 95th percentile interval of 17.9 ms. This measures browser callback cadence on this machine. The other browser tests use a controlled clock for deterministic checks.
- Across seeds 0–1499, the mean bellhop count went from 7.60 to 2.63 per descent. He opened 16.1% of shifts, down from 49.6%. The two costumes share a three-visit limit with at least five intervening stops.
- The mobile lifecycle test simulates page hiding, return and a tap on Resume in Chromium and WebKit. Chromium also checks a nonzero signal at the Web Audio compressor after return and confirms the old context closes, mute persists and the next tap can close the gate. The Windows WebKit test browser lacks Web Audio. Physical app switches and audio routing on iOS remain unverified.
- Tested the deployed lift and the editor page in Chromium and Playwright WebKit. Touch checks covered the tap, holding the lock through impact and automatic reopening at the penthouse. Captured desktop and portrait screens, rapid side entry, ceiling movement, a guest crossing, several attacks and the moving floor indicator. Tested the 25 distinct landings per shift, zone order, manifest counts, final reaction windows and replay into a third endless descent.

## Reproduce

Run the README test commands. Set `REAL_TIME=1` before `npx playwright test realtime` to enable the long test. Set `GAME_BASE` to a full URL with a trailing slash to test another deployment. For visual checks, start Vite on port 5187, then run `node tools/look.mjs` and `node tools/review.mjs`. Screenshots go to the local captures directory.

## Remaining limitations

- No physical iOS or Android measurements or independent player sessions. A successful scripted shift checks reachability. It cannot establish human timing comfort or how frightening the game feels.
- Human and monster walks are stylized four-pose cycles with perspective, sway and footfall cues. Fast motion and direction changes can show stepping. The moth uses skeletal animation.
- Six illustrated attacks use three camera and effect patterns. Reduced motion suppresses shake and warping and lowers flicker, but jump scares and lighting changes remain.
- The sprinter has a dedicated through-the-grille grasp. Other blocked visitors stay visible behind the lattice as the lift leaves. Doorway staging uses measured image-space openings and clips sprite sheets horizontally. Custom 3D models need authoring for their own geometry.
- The editor targets desktop widths and has no authentication or shared storage. Large imported media can exceed browser quotas. Saved themes are local. Export before clearing storage.
- One complete hotel theme ships. New settings need their own artwork and audio. Replays depend on the current campaign, timing and content order. Changing those can change historical results. Replay URL sharing is limited to 120 taps or 2,048 characters of tap data. Longer runs can still be watched immediately.
- A WebGL context loss requires reloading. Vite flags the shared renderer bundle above its default uncompressed size warning threshold. The compressed shared chunk is about 196 kB. React and the editor remain separate.
