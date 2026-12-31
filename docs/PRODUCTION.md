# Building an encounter

## Director

![Director with the first encounter open](director.jpg)

1. Select an encounter and **Duplicate** it. In **Scene**, give it a name, set the difficulty tier from 0 through 5, the base speed and its relative weight. Weight zero removes it from the draw. The seeded list shows which scenes appear in that shift. The speed readout reflects the shift modifier for scheduled scenes.
2. In **Cast**, select an actor, asset and role. Set the starting delay, journey duration, distance and animation multiplier. A disguise switches to the real asset at the reveal fraction. Use Entrance for a side or overhead approach. Use prior guest borrows an earlier passenger's appearance on scheduled stops. Pick a death for every threat.
3. Add trajectory points. Select a point in the plot or by number. Set its time, lateral position, travel progress and outgoing easing exponent. One is linear. Values above one accelerate. Repeat a progress value to pause and select a still clip. Decrease it to back up. The first and last time must remain 0 and 1.
4. Drag a bar to retime an actor. Add a cue at the playhead, then drag it or type its exact time. A conditional cue reads the gate when it fires. Exposure, grain, tint, the boarding threshold, sound level, ambience and effect overrides live in **Theme**. Use **JSON** to edit the complete validated structure, including attack images, modes, lines, clips, lights, the floor route and audio sources.
5. Drag the playhead, step by 1/60 scene second or play in slow motion. The stripes show the available time after the first threat reveals itself and the final guest arrives. A zero window means the sequence needs retiming. **Tap gate** locks the gate for the rest of the preview. Rewind clears the latch. Switch viewport to inspect portrait framing.
6. Save under a new theme name to keep a variant. Export the complete JSON for sharing. Save and Play shift never modify the GitHub repository. Only import files and external assets you trust.

## Runtime

- `src/content.ts` is the Zod contract. `src/hotel.ts` builds the first campaign. Editor files and the game use the parsed output directly.
- `src/engine.ts` has no DOM or renderer dependency. The shift clock is elapsed foreground time. Travel and events use local scene seconds. One tap shuts the grille in 0.17 real seconds. Protection requires 85% closure. The gate stays latched for every remaining arrival and the quiet interval after impact. It reopens over 0.28 seconds at the next sequence. The first opening from the title lasts 0.64 seconds. A new tap during opening reverses the motion from the current position. Resolution samples each arrival time even across dropped frames.
- `src/stage.ts` composites the landing, lit sprites and contact shadows, skinned GLB models, dust, folding gate, lift interior and attack images. An offscreen pass handles grading, distortion and grain. Keep the vanishing point centered. The cabin cutout occupies the central 48.8 percent of the width. The optional swarm asset uses its first GLB action.
- `src/sound.ts` unlocks Web Audio on input, decodes the room loop, spatializes cues and accepts per-effect samples. Use local relative paths or HTTPS assets with CORS. The game can run silently if audio fails.

## Floor plan

The 25 entries of `route` select zones from roof to lobby. Each zone has a pool of landings, shuffled without replacement. Individual stops draw from the matching difficulty tier and guest count, with weighted alternatives. The 18 patterns each have six variations, one per tier. Each stop has independent event, disguise, speed, entrance and tap timing data. In Scene select a landing for preview or use Auto for the seeded location. The location override is local to preview. Changes to its name, artwork or sound affect that landing throughout the theme.

The optional `casting` table groups monsters by attack. Each rule defines a per-descent limit, a minimum number of intervening stops and compatible alternate asset and attack pairs. Both porter sprites share the grin rule. Only the sprite and death change, so the same input times remain valid. Director previews the selected cast for the seed. Edit the template in Cast and the rules in JSON.

Use a 16∶9 room and cabin, a square `shaft` and a wide 3∶1 `fascia`. The camera preserves equal horizontal and vertical units and crops the room behind the opening. Keep the dial centered in the middle 14% of the cabin. The shaft rides between the two rooms while the gate stays shut. Run `node tools/rooms.mjs` and `node tools/rooms.mjs --detail` to generate both sizes.

The Door controls use normalized horizontal center, sill height from the top, clear width and clear height. Measure the opening where the rear door meets the floor. The sprite starts behind the jamb and enters the light as it clears the threshold. Check both narrow and wide screens. The optional grip clip plays once on contact. The throughGate outline specifies which part of the selected sprite frame is in front of the grille, in UV coordinates from the bottom left. The same texture, position and lighting apply on both sides.

The floor sheets are two by two. In the hotel configuration, use the sheet number times four plus the panel number starting at top left. The packing script skips unused concepts. Add enough landings to cover the requested number of stops in each zone. For other themes use the JSON editor to replace the route and asset paths.

## Graphics

The source PNGs live in `art/`. Run `npm run art` and `node tools/rooms.mjs` to rebuild WebP plates and four-frame sprite atlases. For the desktop plates run both scripts again with `node tools/pack.mjs --detail` and `node tools/rooms.mjs --detail`. At 800 CSS pixels wide and above the loader requests mapped detail files and can fall back per file. The detailed cast has double the pixel dimensions. The packer finds alpha gutters near quarter boundaries, trims frames, aligns feet, quantizes color and writes a 576×192 atlas with four 144×192 cells. Check the output for inconsistent shoes, head placement, stray matte or seams. The packing script removes a pale baked matte from the grille. Aseprite is unnecessary.

To add a visitor, create a transparent sheet with four front-facing poses. Name it `art/visitor.png` and run `node tools/pack.mjs visitor`. Import `public/visitor.webp` in Assets, add it to the scene and edit clip names and frames through JSON. Director embeds imports in exports. For releases, replace large data URLs with relative files and commit the source explicitly using `git add -f art/visitor.png`. More complex atlases can use a different row and column grid.

For skeletal content, import a self-contained animated GLB. Give actions simple names using letters, digits, spaces, underscores or hyphens. The clip keys must match the exported animation names. The supplied moth has a body, paired wing bones and two tip joints. Rebuild with Blender 5.3 after packing the textures.

```sh
blender --background --factory-startup --python-exit-code 1 --python tools/moth.py
```

This writes an editable project in art and the runtime GLB in public. Blender does not need to stay open.

## Audio

Run `node tools/lift-audio.mjs` to rebuild the clip offsets and the multi-track session `art/Effects.rpp`. This project uses the WAVs in art/foley with fades, layering, pitch and pan. Render the specified bounds to art/Hits.wav in REAPER, then run `ffmpeg -i art/Hits.wav -ar 32000 -b:a 96k public/lift.mp3`. The Web Audio player slices this bank at the offsets in src/bank.json. A custom effect URL overrides its bank entry.

The original 24-second room recording is `art/room.wav`. Run `node tools/foley.mjs` to create an editable REAPER session at `art/Storm.rpp`. It layers a slowed, panned floor rumble and brings back the opening texture near the loop boundary. Render the master to `art/Vesper.wav`, then crossfade the head and tail with FFmpeg.

```sh
ffmpeg -i art/Vesper.wav -filter_complex "[0:a]atrim=start=3:end=22,asetpts=PTS-STARTPTS[a];[0:a]atrim=end=3[b];[a][b]acrossfade=d=3:c1=qsin:c2=qsin" -ar 32000 -b:a 96k public/room.mp3
```

No DAW, image service or Blender process is required to build the website from the checked-in runtime assets.
