import { useEffect, useRef, useState } from "react";
import { Stage } from "./stage";
import { Sound } from "./sound";
import { EncounterRun, random, type Action } from "./engine";
import type { Encounter, Theme } from "./content";
import { AlertTriangle, LoaderCircle } from "lucide-react";
type Props = {
  theme: Theme;
  entry: Encounter;
  time: number;
  seed: number;
  room: number;
  stop: number;
  gap?: number;
  nextRoom?: number;
  mirror?: number;
  actions: Action[];
  playing: boolean;
  muted: boolean;
  sound: Sound;
};
export function Preview(props: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const ref = useRef<Stage | null>(null);
  const [error, setError] = useState("");
  const [ready, loaded] = useState(false);
  const { theme, entry, seed, time, actions, playing, sound, muted } = props;
  const fingerprint = JSON.stringify([
    theme.background,
    theme.cabin,
    theme.shaft,
    theme.fascia,
    theme.dial,
    theme.detail,
    theme.landings.map((l) => l.image),
    theme.barrier,
    theme.button,
    Object.entries(theme.assets).map(([k, a]) => [
      k,
      a.kind,
      a.src,
      Object.keys(a.clips),
    ]),
    Object.values(theme.attacks).map((a) => a.image),
    Math.max(...theme.encounters.map((e) => e.actors.length)),
  ]);
  const [size, resize] = useState(0);
  useEffect(() => {
    loaded(false);
    setError("");
    let stage: Stage;
    try {
      stage = new Stage(canvas.current!, theme);
    } catch {
      setError("WebGL 2 is unavailable");
      return;
    }
    ref.current = stage;
    const observer = new ResizeObserver(() => {
      stage.resize();
      resize((n) => n + 1);
    });
    observer.observe(canvas.current!);
    stage
      .load()
      .then(() => {
        if (!stage.disposed) loaded(true);
      })
      .catch((err) => {
        if (!stage.disposed) setError(String(err).slice(0, 150));
      });
    return () => {
      observer.disconnect();
      stage.dispose();
      ref.current = null;
    };
  }, [fingerprint]);
  const run = useRef(new EncounterRun(entry));
  useEffect(() => {
    if (!ready || !ref.current || !ref.current.textures.has("@")) return;
    const stage = ref.current;
    const rng = random(seed);
    const flip = props.mirror ?? (rng() > 0.5 ? 1 : -1);
    if (
      run.current.entry !== entry ||
      run.current.flip !== flip ||
      run.current.room !== props.room
    )
      run.current = new EncounterRun(
        entry,
        entry.speed,
        flip,
        0,
        props.room,
        props.gap,
      );
    run.current.nextRoom = props.nextRoom;
    const r = run.current;
    r.stop = props.stop;
    stage.theme = theme;
    r.actions = actions;
    r.seek(time);
    if (playing && !muted) sound.sync(r);
    const death = r.failed ? (time - r.failed.at) / r.speed : -1;
    try {
      stage.draw(r, time, death);
    } catch (e) {
      setError(String(e).slice(0, 150));
    }
  }, [
    theme,
    entry,
    seed,
    props.mirror,
    props.room,
    props.stop,
    props.gap,
    props.nextRoom,
    time,
    actions,
    ready,
    size,
    playing,
    sound,
    muted,
  ]);
  return (
    <>
      <canvas aria-label="Director preview" ref={canvas} />
      {error ? (
        <div className="notice">
          <AlertTriangle />
          {error}
        </div>
      ) : (
        !ready && (
          <div className="notice">
            <LoaderCircle className="animate-spin" />
            Loading stage
          </div>
        )
      )}
    </>
  );
}
