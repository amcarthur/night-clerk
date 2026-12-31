import { useState, type ReactNode } from "react";
import { Button } from "./button";
import { Trash2, Plus } from "lucide-react";
import { pose, clamp } from "./engine";
import type { Actor, Encounter, Asset, Cue, Theme } from "./content";
import { effects, assetUrl } from "./content";
export function Field({
  label,
  value,
  change,
  min = 0,
  max = 1,
  step = 0.01,
}: {
  label: string;
  value: number;
  change: (v: number) => void;
  min?: number;
  max?: number;
  step?: number;
}) {
  return (
    <label className="field">
      {label}
      <input
        aria-label={label + " slider"}
        type="range"
        {...{ value, min, max, step }}
        onChange={(e) => change(+e.target.value)}
      />
      <input
        type="number"
        aria-label={label}
        {...{ value, min, max, step }}
        onChange={(e) => change(clamp(+e.target.value, min, max))}
      />
    </label>
  );
}
export function Select({
  label,
  value,
  change,
  items,
}: {
  label: string;
  value: string;
  change: (v: string) => void;
  items: readonly string[];
}) {
  return (
    <label className="field">
      {label}
      <select
        aria-label={label}
        value={value}
        onChange={(e) => change(e.target.value)}
      >
        {items.map((k) => (
          <option key={k} value={k}>
            {k || "None"}
          </option>
        ))}
      </select>
    </label>
  );
}
export function Text({
  label,
  value,
  change,
}: {
  label: string;
  value: string;
  change: (v: string) => void;
}) {
  return (
    <label className="field">
      {label}
      <input
        key={value}
        type="text"
        defaultValue={value}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.currentTarget.blur();
        }}
        onBlur={(e) => {
          if (e.target.value !== value) change(e.target.value);
        }}
      />
    </label>
  );
}
export function Group({
  name,
  children,
  action,
}: {
  name: string;
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <section className="groupbox">
      <h3>
        {name}
        {action}
      </h3>
      {children}
    </section>
  );
}
export function Thumb({
  asset,
  at = 0,
  clip,
}: {
  asset: Asset;
  at?: number;
  clip?: string;
}) {
  const c = asset.clips[clip || Object.keys(asset.clips)[0]];
  if (asset.kind === "glb") return <span className="tag">GLB</span>;
  const f = c.frames[Math.floor(at * c.fps) % c.frames.length],
    x = f % asset.columns,
    y = Math.floor(f / asset.columns);
  return (
    <div
      className="sprite"
      style={{
        backgroundImage: 'url("' + assetUrl(asset.src) + '")',
        backgroundSize: asset.columns * 100 + "% " + asset.rows * 100 + "%",
        backgroundPosition:
          (x * 100) / Math.max(1, asset.columns - 1) +
          "% " +
          (y * 100) / Math.max(1, asset.rows - 1) +
          "%",
      }}
    />
  );
}
export function Curve({
  actor,
  set,
  clips,
}: {
  actor: Actor;
  set: (v: Partial<Actor>) => void;
  clips: string[];
}) {
  const [edit, choose] = useState(0);
  const path = actor.path,
    i = Math.min(edit, path.length - 1),
    p = path[i];
  const point = (delta: Partial<typeof p>) =>
    set({
      path: path.map((node, k) => (i === k ? { ...node, ...delta } : node)),
    });
  const vertices = Array.from(
    { length: 101 },
    (_, i) =>
      i * 2.64 +
      "," +
      (86 -
        pose(actor, actor.start + (actor.duration * i) / 100).progress * 74),
  ).join(" ");
  function add() {
    let index = 0,
      span = 0;
    path.slice(1).forEach((p, k) => {
      if (p.at - path[k].at > span) {
        index = k;
        span = p.at - path[k].at;
      }
    });
    const n = path.slice(),
      at = path[index].at + span / 2;
    const pos = pose(actor, actor.start + actor.duration * at);
    n.splice(index + 1, 0, {
      at,
      x: pos.x,
      progress: pos.progress,
      clip: pos.clip,
      ease: 1,
    });
    set({ path: n });
    choose(index + 1);
  }
  return (
    <Group
      name="Trajectory"
      action={
        <Button size="xs" variant="ghost" onClick={add}>
          <Plus />
          Point
        </Button>
      }
    >
      <svg viewBox="-6 0 276 99" className="curve">
        {[12, 30, 49, 68, 86].map((y) => (
          <path key={y} d={"M0 " + y + " H264"} stroke="#33373f" />
        ))}
        <polyline
          points={vertices}
          fill="none"
          stroke="#e9ba79"
          strokeWidth="2"
        />
        {path.map((v, j) => (
          <circle
            key={j}
            cx={v.at * 264}
            cy={86 - v.progress * 74}
            r={i === j ? 5 : 3.5}
            fill={i === j ? "#fff" : "#e9ba79"}
            onClick={() => choose(j)}
            style={{ cursor: "pointer" }}
          />
        ))}
      </svg>
      <div className="row">
        {path.map((_, k) => (
          <button
            key={k}
            className={"chip " + (i === k ? "chosen" : "")}
            onClick={() => choose(k)}
          >
            P{k + 1}
          </button>
        ))}
        {i > 0 && i < path.length - 1 && (
          <Button
            variant="ghost"
            size="icon-xs"
            title="Remove point"
            onClick={() => {
              set({ path: path.filter((_, j) => j !== i) });
              choose(0);
            }}
          >
            <Trash2 />
          </Button>
        )}
      </div>
      {i > 0 && i < path.length - 1 && (
        <Field
          label="Path time"
          value={p.at}
          min={path[i - 1].at + 0.001}
          max={path[i + 1].at - 0.001}
          change={(at) => point({ at })}
        />
      )}
      <Field
        label={i ? "Lateral" : "Spawn X"}
        value={p.x}
        min={-1}
        change={(x) => point({ x })}
      />
      <Field
        label="Progress"
        value={p.progress}
        change={(progress) => point({ progress })}
      />
      {i < path.length - 1 && (
        <Field
          label="Ease power"
          value={p.ease}
          min={0.15}
          max={6}
          change={(ease) => point({ ease })}
        />
      )}
      <Select
        label="Clip"
        items={clips}
        value={p.clip}
        change={(clip) => point({ clip })}
      />
    </Group>
  );
}
export function EventPanel({
  entry,
  selected,
  set,
  change,
  add,
}: {
  entry: Encounter;
  selected: number;
  set: (i: number) => void;
  change: (events: Cue[]) => void;
  add: () => void;
}) {
  const c = entry.events[selected];
  const edit = (delta: Partial<Cue>) =>
    change(
      entry.events.map((q, i) => (i === selected ? { ...q, ...delta } : q)),
    );
  return (
    <>
      <Group
        name="Stage cues"
        action={
          <Button variant="ghost" size="xs" onClick={add}>
            <Plus />
            Cue
          </Button>
        }
      >
        {entry.events.map((q, i) => (
          <button
            key={i}
            className={"item " + (i === selected ? "chosen" : "")}
            onClick={() => set(i)}
          >
            <span>{q.effect}</span>
            <code>{q.at.toFixed(2)}s</code>
          </button>
        ))}
      </Group>
      {c && (
        <Group
          name="Cue settings"
          action={
            <Button
              size="icon-xs"
              variant="ghost"
              title="Delete cue"
              onClick={() => {
                change(entry.events.filter((_, i) => i !== selected));
                set(0);
              }}
            >
              <Trash2 />
            </Button>
          }
        >
          <Select
            label="Effect"
            items={effects}
            value={c.effect}
            change={(v) => edit({ effect: v as Cue["effect"] })}
          />
          <Select
            label="Trigger"
            items={["always", "open", "closed"]}
            value={c.when}
            change={(v) => edit({ when: v as Cue["when"] })}
          />
          <Field
            label="Time"
            value={c.at}
            max={Math.max(10, c.at)}
            change={(at) => edit({ at })}
          />
          <Field
            label="Duration"
            value={c.duration}
            min={0.05}
            max={20}
            change={(duration) => edit({ duration })}
          />
          <Field
            label="Intensity"
            value={c.level}
            change={(level) => edit({ level })}
          />
          <Field
            label="Stereo pan"
            value={c.pan}
            min={-1}
            change={(pan) => edit({ pan })}
          />
        </Group>
      )}
    </>
  );
}
export function ThemePanel({
  t,
  patch,
}: {
  t: Theme;
  patch: (theme: Partial<Theme>) => void;
}) {
  const [effect, select] = useState<Cue["effect"]>("step");
  return (
    <>
      <Group name="Identity">
        {(["name", "title", "date", "opening", "control"] as const).map((k) => (
          <Text
            key={k}
            label={k}
            value={t[k]}
            change={(v) => patch({ [k]: v })}
          />
        ))}
      </Group>
      <Group name="Environment">
        <Field
          label="Threshold"
          min={0.45}
          max={0.95}
          value={t.threshold}
          change={(threshold) => patch({ threshold })}
        />
        {t.cabin && (
          <Text
            label="Cabin"
            value={t.cabin}
            change={(cabin) => patch({ cabin })}
          />
        )}
        {(["background", "barrier", "button"] as const).map((k) => (
          <Text
            key={k}
            label={k}
            value={t[k]}
            change={(v) => patch({ [k]: v })}
          />
        ))}
        <Field
          label="Exposure"
          value={t.light}
          min={0.1}
          max={2}
          change={(light) => patch({ light })}
        />
        <Field
          label="Film grain"
          value={t.grain}
          change={(grain) => patch({ grain })}
        />
        {(["tint", "accent"] as const).map((k) => (
          <label key={k} className="field">
            {k}
            <input
              type="color"
              value={t[k]}
              onChange={(e) => patch({ [k]: e.target.value })}
            />
          </label>
        ))}
      </Group>
      <Group name="Sound design">
        <Field
          label="Volume"
          value={t.volume}
          change={(volume) => patch({ volume })}
        />
        <Text
          label="Ambience"
          value={t.ambient}
          change={(ambient) => patch({ ambient })}
        />
        <Select
          label="Sound"
          items={effects}
          value={effect}
          change={(v) => select(v as Cue["effect"])}
        />
        <Text
          label="Sample URL"
          value={t.sounds[effect] || ""}
          change={(v) => {
            const sounds = { ...t.sounds };
            if (v) sounds[effect] = v;
            else delete sounds[effect];
            patch({ sounds });
          }}
        />
      </Group>
    </>
  );
}
