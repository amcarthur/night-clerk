# Building an encounter

## Director

![Director with the first encounter open](director.jpg)

1. Select an encounter and **Duplicate** it. In **Scene**, give it a name, set the first eligible hour from 0 through 5, the base speed and its relative weight. Weight zero removes it from the draw. The seeded list shows which scenes appear in that shift. The speed readout reflects the shift modifier for scheduled scenes.
2. In **Cast**, select an actor, asset and role. Set the starting delay, journey duration, distance and animation multiplier. A disguise switches to the real asset at the reveal fraction. The red-eye cue follows that fraction. Pick a death for every threat.
3. Add trajectory points. Select a point in the plot or by number. Set its time, lateral position, travel progress and outgoing easing exponent. One is linear. Values above one accelerate. Repeat a progress value to pause and select a still clip. Decrease it to back up. The first and last time must remain 0 and 1.
4. Drag a bar to retime an actor. Add a cue at the playhead, then drag it or type its exact time. A conditional cue reads the gate when it fires. Exposure, grain, tint, the desk boundary, sound level, ambience and effect overrides live in **Theme**. Use **JSON** to edit the complete validated structure, including attack images, modes, lines, clips, lights, eye anchors and audio sources.
5. Drag the playhead, step by 1/60 scene second or play in slow motion. The stripes show the available time after the first threat reveals itself and the final guest arrives. A zero window means the sequence needs retiming. **Tap gate** locks the gate for the rest of the preview. Rewind clears the latch. Switch viewport to inspect portrait framing.
6. Save under a new theme name to keep a variant. Export the complete JSON for sharing. Save and Play shift never modify the GitHub repository. Only import files and external assets you trust.

## Runtime

- `src/content.ts` is the Zod contract. `src/hotel.ts` builds the first campaign. Editor files and the game use the parsed output directly.
- `src/engine.ts` has no DOM or renderer dependency. The shift clock is elapsed foreground time. Travel and events use local scene seconds. One tap drops the grille in 0.17 real seconds. Protection requires 85% closure. The gate stays latched for every remaining arrival and the quiet interval after impact. It rises over 0.28 seconds at the next sequence. A new tap during opening reverses the motion from the current position. Resolution samples each arrival time even across dropped frames.
- `src/stage.ts` composites the lobby, lit sprites and contact shadows, skinned GLB models, dust, transparent grille, desk, phone movement and attack images. An offscreen pass handles grading, distortion and grain. Keep the vanishing point centered near 47% image height and the desk aligned with the threshold. Lamps use horizontal offsets from center in image heights, vertical fractions from the top and glow diameters. The optional phone rectangle uses center X, center Y, width and height. The optional swarm asset uses its first GLB action.
- `src/sound.ts` unlocks Web Audio on input, decodes the room loop, spatializes cues and accepts per-effect samples. Use local relative paths or HTTPS assets with CORS. The game can run silently if audio fails.

## Graphics

The source PNGs live in `art/`. Run `npm run art` to rebuild WebP plates and four-frame sprite atlases. The packer finds alpha gutters near quarter boundaries, trims frames, aligns feet, quantizes color and writes a 576×192 atlas with four 144×192 cells. Check the output for inconsistent shoes, head placement, stray matte or seams. The packing script removes a pale baked matte from the grille. Aseprite is unnecessary.

To add a visitor, create a transparent sheet with four front-facing poses. Name it `art/visitor.png` and run `node tools/pack.mjs visitor`. Import `public/visitor.webp` in Assets, add it to the scene and edit clip names and frames through JSON. Director embeds imports in exports. For releases, replace large data URLs with relative files and commit the source explicitly using `git add -f art/visitor.png`. More complex atlases can use a different row and column grid.

For skeletal content, import a self-contained animated GLB. Give actions simple names using letters, digits, spaces, underscores or hyphens. The clip keys must match the exported animation names. The supplied moth has a body, paired wing bones and two tip joints. Rebuild with Blender 5.3 after packing the textures.

```sh
blender --background --factory-startup --python-exit-code 1 --python tools/moth.py
```

This writes an editable project in art and the runtime GLB in public. Blender does not need to stay open.

## Audio

The original 24-second room recording is `art/room.wav`. Run `node tools/foley.mjs` to create an editable REAPER session at `art/Storm.rpp`. It layers a slowed, panned floor rumble and brings back the opening texture near the loop boundary. Render the master to `art/Vesper.wav`, then crossfade the head and tail with FFmpeg.

```sh
ffmpeg -i art/Vesper.wav -filter_complex "[0:a]atrim=start=3:end=22,asetpts=PTS-STARTPTS[a];[0:a]atrim=end=3[b];[a][b]acrossfade=d=3:c1=qsin:c2=qsin" -ar 32000 -b:a 96k public/room.mp3
```

No DAW, image service or Blender process is required to build the website from the checked-in runtime assets.
