import { useRef } from "react";
import { clamp, cycle, latch, raise, shut, type Action } from "./engine";
import type { Encounter } from "./content";
type Props = {
  entry: Encounter;
  total: number;
  time: number;
  actor: number;
  actions: Action[];
  seek: (v: number) => void;
  select: (i: number, cue: boolean) => void;
  move: (i: number, cue: boolean, v: number) => void;
};
export function Timeline({
  entry: e,
  total,
  time,
  actor,
  actions,
  seek,
  select,
  move,
}: Props) {
  const tracks = useRef<HTMLDivElement>(null);
  const pct = (seconds: number) => (seconds * 100) / total + "%";
  const coord = (x: number) => {
    const box = tracks.current!.getBoundingClientRect();
    return ((x - box.left) / box.width) * total;
  };
  function drag(i: number, cue: boolean, start: number) {
    return {
      onPointerDown: (ev: React.PointerEvent<HTMLButtonElement>) => {
        ev.preventDefault();
        ev.stopPropagation();
        select(i, cue);
        const dx = coord(ev.clientX) - start;
        const update = (v: PointerEvent) =>
          move(
            i,
            cue,
            Math.round(clamp(coord(v.clientX) - dx, 0, 60) * 100) / 100,
          );
        const end = () => {
          window.removeEventListener("pointermove", update);
          window.removeEventListener("pointerup", end);
          window.removeEventListener("pointercancel", end);
        };
        window.addEventListener("pointermove", update);
        window.addEventListener("pointerup", end);
        window.addEventListener("pointercancel", end);
      },
    };
  }
  return (
    <section className="timeline">
      <div className="laneNames">
        <div>Time</div>
        {e.actors.map((a, i) => (
          <div key={i}>{a.asset}</div>
        ))}
        <div>Cues</div>
        <div>Gate</div>
      </div>
      <div
        ref={tracks}
        className="tracks"
        onPointerDown={(ev) => {
          ev.currentTarget.setPointerCapture(ev.pointerId);
          seek(coord(ev.clientX));
        }}
        onPointerMove={(ev) => {
          if (ev.currentTarget.hasPointerCapture(ev.pointerId))
            seek(coord(ev.clientX));
        }}
      >
        <div className="lane scale">
          {Array.from(
            { length: Math.ceil(total) },
            (_, i) =>
              i % Math.ceil(total / 12) === 0 && (
                <span key={i} style={{ left: pct(i) }}>
                  {i}s
                </span>
              ),
          )}
        </div>
        {e.actors.map((a, i) => {
          const end = a.start + a.duration;
          const start = Math.max(
            a.start + a.reveal * a.duration,
            end - (latch + 0.15 * raise) * e.speed,
          );
          const latest = end - shut * 0.85 * e.speed;
          return (
            <div className="lane" key={i}>
              <button
                className={
                  "bar " +
                  (a.danger ? "threat " : "") +
                  (actor === i ? "active" : "")
                }
                style={{ left: pct(a.start), width: pct(a.duration) }}
                {...drag(i, false, a.start)}
              >
                {a.mask ? a.mask + " → " : ""}
                {a.asset}
              </button>
              {a.danger && (
                <div
                  title="Tap window"
                  className="window"
                  style={{
                    left: pct(start),
                    width: pct(Math.max(0, latest - start)),
                  }}
                />
              )}
            </div>
          );
        })}
        <div className="lane">
          {e.events.map((c, i) => (
            <button
              key={i}
              title={c.effect}
              className="marker"
              style={{ left: pct(c.at) }}
              {...drag(i, true, c.at)}
            >
              {c.effect}
            </button>
          ))}
        </div>
        <div className="lane">
          {actions.map((a) => (
            <span
              key={a.time}
              className="pulse"
              style={{
                left: pct(a.time * e.speed),
                width: pct(cycle * e.speed),
              }}
            />
          ))}
        </div>
        <div className="playhead" style={{ left: pct(time) }} />
      </div>
    </section>
  );
}
