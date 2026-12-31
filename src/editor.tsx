import { createRoot } from "react-dom/client";
import { useState, useRef, useMemo, useEffect } from "react";
import {
  Bell,
  Plus,
  Pause,
  Play,
  StepForward,
  StepBack,
  Undo2,
  RotateCcw,
  Trash2,
  Copy,
  Download,
  Upload,
  Volume2,
  VolumeX,
  Clapperboard,
  Smartphone,
  Monitor,
  Search,
  CheckCircle2,
  Save,
  ExternalLink,
  FileJson,
  X,
  ImagePlus,
} from "lucide-react";
import { Button } from "./button";
import {
  Curve,
  EventPanel,
  Field,
  Group,
  Select,
  Text,
  ThemePanel,
  Thumb,
} from "./controls";
import { Timeline } from "./timeline";
import { Preview } from "./preview";
import { hotel, arrival, cue, sprite } from "./hotel";
import { getTheme, listThemes, saveTheme, deleteTheme } from "./library";
import {
  effects,
  themeSchema,
  parse,
  type Theme,
  type Asset,
  type Actor,
  type Encounter,
} from "./content";
import {
  length,
  tapWindow as windowFor,
  gate,
  clamp,
  schedule,
  type Action,
} from "./engine";
import { Sound } from "./sound";
import "./editor.css";

const tabs = ["Cast", "Cues", "Scene", "Theme"];
const err = (e: unknown) => (e instanceof Error ? e.message : String(e));
const copy = <T,>(value: T) => structuredClone(value);
function saveFile(t: Theme) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify(t, null, 2)], { type: "application/json" }),
  );
  a.download = t.name + ".json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function fromFile(f: File) {
  return new Promise<string>((yes, no) => {
    const reader = new FileReader();
    reader.onerror = no;
    reader.onload = () => yes(String(reader.result));
    reader.readAsDataURL(f);
  });
}
function App() {
  const [theme, replace] = useState(hotel),
    [shelf, refresh] = useState<string[]>([]),
    [slot, setSlot] = useState(""),
    [index, focus] = useState(0),
    [actor, pick] = useState(0),
    [event, highlight] = useState(0),
    [tab, show] = useState(0),
    [search, filter] = useState(""),
    [library, browse] = useState(false),
    [asset, inspect] = useState("porter"),
    [status, notify] = useState(""),
    [problem, warn] = useState(""),
    [json, open] = useState<string | null>(null);
  const [time, scrub] = useState(4.5),
    [running, play] = useState(false),
    [speed, rate] = useState(1),
    [seed, seeded] = useState(1978),
    [portrait, rotate] = useState(false),
    [muted, mute] = useState(true),
    [actions, record] = useState<Action[]>([]);
  const undo = useRef<Theme[]>([]),
    file = useRef<HTMLInputElement>(null),
    upload = useRef<HTMLInputElement>(null);
  const e = theme.encounters[index] ?? theme.encounters[0],
    a = e.actors[actor] ?? e.actors[0],
    active = theme.assets[asset] ?? theme.assets[a.asset];
  const scheduleList = useMemo(() => schedule(theme, seed), [theme, seed]);
  const [roomIndex, chooseRoom] = useState(-1);
  const slotPlan = scheduleList.find((p) => p.source === e);
  const room = theme.landings[roomIndex] ? roomIndex : (slotPlan?.room ?? 0);
  const landing = theme.landings[room];
  const editRoom = (changes: Partial<Theme["landings"][number]>) =>
    patch({
      landings: theme.landings.map((r, i) =>
        i === room ? { ...r, ...changes } : r,
      ),
    });
  const pace = slotPlan?.speed ?? e.speed;
  const preview = useMemo(
    () => ({ ...(slotPlan?.e ?? e), speed: pace }),
    [e, slotPlan, pace],
  );
  const trackEnd = Math.max(
    length(e),
    ...e.events.map((c) => c.at + c.duration),
  );
  const total =
    trackEnd +
    Math.max(
      (slotPlan?.gap ?? 2.1) * pace,
      ...preview.actors.map((a) =>
        a.danger ? theme.attacks[a.attack].duration * pace : 0.6,
      ),
    ) +
    0.15;
  const audioKey = JSON.stringify([theme.ambient, theme.sounds, theme.bank]);
  const sound = useMemo(() => new Sound(theme), [audioKey]);
  useEffect(() => {
    sound.theme = theme;
    sound.volume(muted || !running);
  }, [sound, theme, muted, running]);
  useEffect(() => () => sound.close(), [sound]);
  useEffect(() => {
    listThemes()
      .then(refresh)
      .catch(() => warn("Local drafts unavailable. Export a JSON copy."));
  }, []);
  useEffect(() => {
    if (!running) return;
    let job = 0,
      last = performance.now();
    const step = (ms: number) => {
      const dt = ms - last;
      last = ms;
      scrub((t) => Math.min(total, t + dt * 0.001 * speed * pace));
      job = requestAnimationFrame(step);
    };
    job = requestAnimationFrame(step);
    return () => cancelAnimationFrame(job);
  }, [running, speed, pace, total]);
  useEffect(() => {
    if (time >= total) {
      play(false);
      scrub(total);
    }
  }, [time, total]);
  useEffect(() => {
    if (!status) return;
    const id = setTimeout(() => notify(""), 2800);
    return () => clearTimeout(id);
  }, [status]);
  function seek(t: number) {
    play(false);
    scrub(clamp(t, 0, total));
  }
  function transport() {
    if (!muted) sound.unlock();
    if (time >= total) scrub(0);
    play(!running);
  }
  function ring() {
    if (!muted) sound.unlock();
    const before = actions.filter((x) => x.time <= time / pace);
    if (before.length || time >= length(e)) return;
    record([...before, { time: time / pace }]);
    sound.play("slam");
  }
  function select(i: number, ev = false) {
    if (ev) highlight(i);
    else pick(i);
    show(ev ? 1 : 0);
  }
  function jump(i: number, t = 0) {
    play(false);
    focus(i);
    record([]);
    select(0);
    highlight(0);
    scrub(t);
  }
  function apply(next: Theme) {
    const valid = themeSchema.safeParse(next);
    if (!valid.success) {
      const issue = valid.error.issues[0];
      warn(issue.path.join(".") + " " + issue.message);
      return false;
    }
    undo.current = [...undo.current.slice(-24), theme];
    warn("");
    replace(next);
    return true;
  }
  function patch(t: Partial<Theme>) {
    return apply({ ...theme, ...t });
  }
  function update(diff: Partial<Encounter>) {
    return patch({
      encounters: theme.encounters.map((q, i) =>
        i === index ? { ...q, ...diff } : q,
      ),
    });
  }
  function change(diff: Partial<Actor>) {
    return update({
      actors: e.actors.map((q, i) => (i === actor ? { ...q, ...diff } : q)),
    });
  }
  function duplicate() {
    const encounters = theme.encounters.slice();
    encounters.splice(index + 1, 0, {
      ...copy(e),
      name: e.name.slice(0, 53) + " copy",
    });
    if (patch({ encounters })) {
      jump(index + 1);
      show(2);
    }
  }
  function addCue() {
    if (
      update({
        events: [...e.events, cue(Math.round(time * 100) / 100, "flicker")],
      })
    )
      select(e.events.length, true);
  }
  function addActor(id: string) {
    const data = theme.assets[id],
      first = Object.keys(data.clips)[0];
    const next = arrival(id, false, 5, e.actors.length % 2 ? 0.13 : -0.13);
    if (!data.clips.walk || !data.clips.still)
      next.path.forEach((p) => (p.clip = first));
    next.attack = Object.keys(theme.attacks)[0];
    if (update({ actors: [...e.actors, next] })) select(e.actors.length);
  }
  function swap(id: string) {
    const data = theme.assets[id];
    change({
      asset: id,
      mask: undefined,
      path: a.path.map((p) => ({
        ...p,
        clip: data.clips[p.clip] ? p.clip : Object.keys(data.clips)[0],
      })),
    });
  }
  function load(t: Theme) {
    if (apply(t)) {
      jump(0, Math.min(4, length(t.encounters[0]) * 0.75));
      inspect(Object.keys(t.assets)[0]);
      filter("");
      open(null);
      browse(false);
    }
  }
  async function save() {
    try {
      await saveTheme(theme);
      refresh(await listThemes());
      setSlot(theme.name);
      notify("Saved locally");
      return true;
    } catch (e) {
      warn(err(e));
      return false;
    }
  }
  async function importCast(f: File) {
    try {
      const src = await fromFile(f),
        id = f.name
          .replace(/\.[^.]+$/, "")
          .replace(/[^\w -]/g, "_")
          .slice(0, 60);
      if (Object.hasOwn(theme.assets, id))
        throw Error("Asset name in use. Rename the file first.");
      const data = sprite(id);
      data.src = src.replace(/^data:;/, "data:application/octet-stream;");
      if (/\.glb$/i.test(f.name)) {
        const { GLTFLoader } =
          await import("three/addons/loaders/GLTFLoader.js");
        const glb = await new GLTFLoader().parseAsync(
          await f.arrayBuffer(),
          "",
        );
        if (!glb.animations.length) throw Error("GLB needs a named animation");
        data.kind = "glb";
        data.clips = Object.fromEntries(
          glb.animations.map((c) => [c.name, { frames: [0], fps: 24 }]),
        );
      } else {
        const img = new Image();
        img.src = src;
        await img.decode();
        if (img.width <= img.height * 1.12) {
          data.columns = 1;
          data.clips = { still: { frames: [0], fps: 1 } };
        }
      }
      if (patch({ assets: { ...theme.assets, [id]: data } })) {
        inspect(id);
        browse(true);
        filter("");
      }
    } catch (e) {
      warn(err(e));
    }
  }
  const setAsset = (patchData: Partial<Asset>) =>
    patch({
      assets: { ...theme.assets, [asset]: { ...active, ...patchData } },
    });
  const move = (i: number, isCue: boolean, v: number) => {
    if (isCue)
      update({
        events: e.events.map((c, j) => (j === i ? { ...c, at: v } : c)),
      });
    else
      update({
        actors: e.actors.map((a, j) => (j === i ? { ...a, start: v } : a)),
      });
  };
  const showJson = () => open(JSON.stringify(theme, null, 2));
  const reset = () => {
    const t = undo.current.pop();
    if (t) {
      replace(t);
      jump(Math.min(index, t.encounters.length - 1), time);
      inspect(Object.keys(t.assets)[0]);
      warn("");
    }
  };
  const names = Object.keys(theme.assets);

  const tapWindow = windowFor(preview)?.seconds ?? 0;
  return (
    <main className="app">
      <header className="top">
        <div className="brand">
          <Clapperboard />
          <strong>Director</strong>
        </div>
        <select
          aria-label="Theme library"
          value={slot}
          onChange={async (ev) => {
            const v = ev.target.value;
            setSlot(v);
            try {
              load(v ? parse(await getTheme(v)) : hotel);
            } catch (e) {
              warn(err(e));
            }
          }}
        >
          <option value="">Hotel Vesper · Original</option>
          {shelf.map((k) => (
            <option key={k} value={k}>
              {k} · Local
            </option>
          ))}
        </select>
        <Button
          variant="ghost"
          size="icon-sm"
          title="Delete saved draft"
          disabled={!slot}
          onClick={async () => {
            await deleteTheme(slot);
            setSlot("");
            refresh(await listThemes());
            notify("Local copy removed");
          }}
        >
          <Trash2 />
        </Button>
        <Button
          variant="ghost"
          size="icon-sm"
          title="Undo edit"
          disabled={!undo.current.length}
          onClick={reset}
        >
          <Undo2 />
        </Button>
        <span className="grow" />
        <Button variant="ghost" size="sm" title="Edit JSON" onClick={showJson}>
          <FileJson />
          JSON
        </Button>
        <input
          type="file"
          hidden
          accept=".json"
          ref={file}
          onChange={async (ev) => {
            const f = ev.target.files?.[0];
            ev.target.value = "";
            if (f)
              try {
                load(parse(JSON.parse(await f.text())));
                notify("Theme imported");
              } catch (e) {
                warn(err(e).slice(0, 320));
              }
          }}
        />
        <Button variant="ghost" size="sm" onClick={() => file.current?.click()}>
          <Upload />
          Import
        </Button>
        <Button variant="ghost" size="sm" onClick={() => saveFile(theme)}>
          <Download />
          Export
        </Button>
        <Button variant="outline" size="sm" onClick={save}>
          <Save />
          Save
        </Button>
        <Button
          size="sm"
          onClick={async () => {
            if (await save())
              window.open(
                "./?draft=" + encodeURIComponent(theme.name) + "&seed=" + seed,
                "_blank",
                "noopener",
              );
          }}
        >
          <ExternalLink />
          Play shift
        </Button>
      </header>
      <aside className="browser">
        <div className="tabs">
          <button
            className={!library ? "current" : ""}
            onClick={() => {
              browse(false);
              filter("");
            }}
          >
            Encounters
          </button>
          <button
            className={library ? "current" : ""}
            onClick={() => {
              browse(true);
              filter("");
            }}
          >
            Assets
          </button>
        </div>
        <div className="search">
          <Search size={14} />
          <input
            placeholder={library ? "Find asset" : "Find encounter"}
            value={search}
            onChange={(ev) => filter(ev.target.value)}
          />
        </div>
        <div className="scroll">
          {!library ? (
            theme.encounters.map(
              (v, i) =>
                v.name.toLowerCase().includes(search.toLowerCase()) && (
                  <button
                    key={i}
                    className={"item " + (index === i ? "chosen" : "")}
                    onClick={() => jump(i, length(v) * 0.71)}
                  >
                    <Thumb asset={theme.assets[v.actors[0].asset]} />
                    <div>
                      <b>{v.name}</b>
                      <small>
                        {v.actors.length}{" "}
                        {v.actors.length === 1 ? "actor" : "actors"} ·{" "}
                        {length(v).toFixed(1)}s
                      </small>
                    </div>
                    <i
                      className={
                        v.actors.some((a) => a.danger) ? "red" : "green"
                      }
                    />
                  </button>
                ),
            )
          ) : (
            <>
              <div className="tiles">
                {names
                  .filter((k) => k.includes(search.toLowerCase()))
                  .map((k) => (
                    <button
                      className={asset === k ? "chosen" : ""}
                      key={k}
                      onClick={() => inspect(k)}
                    >
                      <Thumb asset={theme.assets[k]} />
                      {k}
                    </button>
                  ))}
              </div>
              <Group name={asset}>
                <div className="portrait">
                  <Thumb asset={active} at={time} />
                </div>
                <Field
                  label="Height"
                  min={0.1}
                  max={3}
                  value={active.height}
                  change={(height) => setAsset({ height })}
                />
                {active.kind === "sprite" && (
                  <>
                    <Field
                      label="Columns"
                      min={1}
                      max={64}
                      step={1}
                      value={active.columns}
                      change={(columns) => setAsset({ columns })}
                    />
                    <Field
                      label="Rows"
                      min={1}
                      max={64}
                      step={1}
                      value={active.rows}
                      change={(rows) => setAsset({ rows })}
                    />
                    {Object.entries(active.clips).map(([k, c]) => (
                      <Field
                        key={k}
                        label={k + " fps"}
                        value={c.fps}
                        min={0.1}
                        max={30}
                        step={0.1}
                        change={(fps) =>
                          setAsset({
                            clips: { ...active.clips, [k]: { ...c, fps } },
                          })
                        }
                      />
                    ))}
                  </>
                )}
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => addActor(asset)}
                >
                  <Plus />
                  Add to scene
                </Button>
              </Group>
            </>
          )}
        </div>
        <div className="pad">
          <input
            ref={upload}
            type="file"
            accept="image/*,.glb"
            hidden
            onChange={(ev) => {
              const f = ev.target.files?.[0];
              ev.target.value = "";
              if (f) void importCast(f);
            }}
          />
          {library ? (
            <Button
              variant="secondary"
              className="w-full"
              onClick={() => upload.current?.click()}
            >
              <ImagePlus />
              Import asset
            </Button>
          ) : (
            <Button variant="secondary" className="w-full" onClick={duplicate}>
              <Copy />
              Duplicate
            </Button>
          )}
        </div>
      </aside>
      <div className="center">
        <div className="strip">
          <strong>{e.name}</strong>
          <code
            title={
              slotPlan
                ? "Scheduled pace with difficulty applied"
                : "Base encounter speed"
            }
          >
            {pace.toFixed(2)}×
          </code>
          <span className="grow" />
          <span>Seed</span>
          <input
            type="number"
            aria-label="Seed"
            value={seed}
            onChange={(ev) => seeded(+ev.target.value >>> 0)}
          />
          <Button
            variant="ghost"
            size="icon-sm"
            title="Switch viewport"
            onClick={() => rotate(!portrait)}
          >
            {portrait ? <Monitor /> : <Smartphone />}
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            title="Toggle preview audio"
            onClick={() => {
              if (muted) sound.unlock();
              mute(!muted);
            }}
          >
            {muted ? <VolumeX /> : <Volume2 />}
          </Button>
        </div>
        <div className="stage">
          <div className={portrait ? "viewport vertical" : "viewport"}>
            <Preview
              {...{
                theme,
                entry: preview,
                stop: slotPlan ? scheduleList.indexOf(slotPlan) : 0,
                room,
                gap: slotPlan?.gap,
                nextRoom: slotPlan
                  ? scheduleList[scheduleList.indexOf(slotPlan) + 1]?.room
                  : undefined,
                mirror: slotPlan?.flip,
                time,
                seed,
                actions,
                playing: running,
                muted,
                sound,
              }}
            />
          </div>
        </div>
        <div className="strip transport">
          <Button
            variant="ghost"
            size="icon-sm"
            title="Restart and clear taps"
            onClick={() => {
              seek(0);
              record([]);
            }}
          >
            <RotateCcw />
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            title="Previous frame"
            onClick={() => seek(time - 1 / 60)}
          >
            <StepBack />
          </Button>
          <Button
            size="icon-sm"
            title={running ? "Pause" : "Play"}
            onClick={transport}
          >
            {running ? <Pause /> : <Play />}
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            title="Next frame"
            onClick={() => seek(time + 1 / 60)}
          >
            <StepForward />
          </Button>
          <select
            aria-label="Playback rate"
            value={speed}
            onChange={(ev) => rate(+ev.target.value)}
          >
            {[0.1, 0.25, 0.5, 1, 2].map((k) => (
              <option key={k} value={k}>
                {k}×
              </option>
            ))}
          </select>
          <code>
            {time.toFixed(2)} / {total.toFixed(2)}
          </code>
          <span className="grow" />
          <Button size="sm" variant="secondary" onClick={ring}>
            <Bell />
            {gate(actions, time / pace) > 0.85 ? "Closed" : "Tap gate"}
          </Button>
        </div>
        <input
          aria-label="Scrub animation"
          type="range"
          className="scrub"
          min={0}
          max={total}
          step=".001"
          value={time}
          onChange={(ev) => seek(+ev.target.value)}
        />
        <Timeline
          {...{
            entry: preview,
            total,
            time,
            actor,
            actions,
            seek,
            select,
            move,
          }}
        />
        <div className="legend">
          <i className="green" />
          Guest
          <i className="red" />
          Threat
          <span />
          Tap window <div className="grow" />
          <button onClick={addCue}>+ Add cue</button>
        </div>
      </div>
      <aside className="inspector">
        <div className="tabs">
          {tabs.map((k, i) => (
            <button
              key={k}
              className={tab === i ? "current" : ""}
              onClick={() => show(i)}
            >
              {k}
            </button>
          ))}
        </div>
        <div className="scroll">
          {tab === 0 && (
            <>
              <Group
                name="On stage"
                action={
                  <Button
                    size="xs"
                    variant="ghost"
                    title="Add actor"
                    onClick={() => addActor(a.asset)}
                  >
                    <Plus />
                    Actor
                  </Button>
                }
              >
                {e.actors.map((v, i) => (
                  <button
                    className={"item " + (i === actor ? "chosen" : "")}
                    key={i}
                    onClick={() => pick(i)}
                  >
                    <Thumb
                      asset={theme.assets[v.asset]}
                      at={Math.max(0, time - v.start) * v.rate}
                      clip={v.path[0].clip}
                    />
                    <b>{v.asset}</b>
                    <code>{v.danger ? "Threat" : "Guest"}</code>
                  </button>
                ))}
              </Group>
              <Group
                name="Character"
                action={
                  <Button
                    variant="ghost"
                    size="icon-xs"
                    disabled={e.actors.length === 1}
                    title="Remove actor"
                    onClick={() => {
                      update({
                        actors: e.actors.filter((_, i) => i !== actor),
                      });
                      pick(0);
                    }}
                  >
                    <Trash2 />
                  </Button>
                }
              >
                <Select
                  label={
                    preview.actors[actor] &&
                    preview.actors[actor].asset !== a.asset
                      ? `Asset (this shift uses ${preview.actors[actor].asset})`
                      : "Asset"
                  }
                  value={a.asset}
                  items={names}
                  change={swap}
                />
                <Select
                  label="Role"
                  value={a.danger ? "Threat" : "Guest"}
                  items={["Threat", "Guest"]}
                  change={(v) => change({ danger: v === "Threat" })}
                />
                <Select
                  label="Entrance"
                  value={a.origin ?? "hall"}
                  items={["hall", "left", "right", "ceiling"]}
                  change={(v) => change({ origin: v as Actor["origin"] })}
                />
                <Select
                  label="Disguise"
                  value={a.mask ?? ""}
                  items={["", ...names]}
                  change={(mask) => change({ mask: mask || undefined })}
                />
                <Field
                  label="Start"
                  value={a.start}
                  max={60}
                  change={(start) => change({ start })}
                />
                <Field
                  label="Travel (s)"
                  min={0.6}
                  max={30}
                  value={a.duration}
                  change={(duration) => change({ duration })}
                />
                <Field
                  label="Distance"
                  min={1.1}
                  max={40}
                  value={a.distance}
                  change={(distance) => change({ distance })}
                />
                <Field
                  label="Anim. rate"
                  max={4}
                  value={a.rate}
                  change={(rate) => change({ rate })}
                />
                {a.danger && (
                  <>
                    <Select
                      label="Use prior guest"
                      value={a.returnGuest ? "Yes" : "No"}
                      items={["No", "Yes"]}
                      change={(v) => change({ returnGuest: v === "Yes" })}
                    />
                    <Field
                      label="Reveal"
                      value={a.reveal}
                      change={(reveal) => change({ reveal })}
                    />
                    <Select
                      label="Death"
                      value={a.attack}
                      items={Object.keys(theme.attacks)}
                      change={(attack) => change({ attack })}
                    />
                    <div className="reaction">
                      Tap window <code>{Math.round(tapWindow * 1000)} ms</code>
                    </div>
                  </>
                )}
              </Group>
              <Curve
                key={index + "-" + actor}
                actor={a}
                clips={Object.keys(theme.assets[a.asset].clips)}
                set={change}
              />
            </>
          )}
          {tab === 1 && (
            <EventPanel
              entry={e}
              selected={event}
              set={highlight}
              change={(events) => update({ events })}
              add={addCue}
            />
          )}
          {tab === 2 && (
            <>
              {landing && (
                <Group name="Landing">
                  <select
                    aria-label="Preview landing"
                    value={roomIndex}
                    onChange={(ev) => chooseRoom(+ev.target.value)}
                  >
                    <option value={-1}>
                      Auto · {theme.landings[slotPlan?.room ?? 0]?.name}
                    </option>
                    {theme.landings.map((r, i) => (
                      <option key={i} value={i}>
                        {r.name}
                      </option>
                    ))}
                  </select>
                  <Text
                    label="Room name"
                    value={landing.name}
                    change={(name) => editRoom({ name })}
                  />
                  <Text
                    label="Artwork"
                    value={landing.image}
                    change={(image) => editRoom({ image })}
                  />
                  {landing.portal &&
                    (["x", "y", "width", "height"] as const).map((k) => (
                      <Field
                        key={k}
                        label={"Door " + k}
                        value={landing.portal![k]}
                        step={0.001}
                        change={(v) =>
                          editRoom({ portal: { ...landing.portal!, [k]: v } })
                        }
                      />
                    ))}
                  <Select
                    label="Room sound"
                    value={landing.ambience ?? ""}
                    items={["", ...effects]}
                    change={(v) =>
                      editRoom({
                        ambience: v
                          ? (v as Theme["landings"][number]["ambience"])
                          : undefined,
                      })
                    }
                  />
                </Group>
              )}
              <Group name="Encounter">
                <Text
                  label="Name"
                  value={e.name}
                  change={(name) => update({ name })}
                />
                <Field
                  label="Weight"
                  max={100}
                  step={1}
                  value={e.weight}
                  change={(weight) => update({ weight })}
                />
                <Field
                  label="Tier"
                  max={5}
                  step={1}
                  value={e.min}
                  change={(min) => update({ min })}
                />
                <Field
                  label="Speed"
                  min={0.25}
                  max={3}
                  value={e.speed}
                  change={(speed) => update({ speed })}
                />
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    if (
                      patch({
                        encounters: theme.encounters.filter(
                          (_, i) => index !== i,
                        ),
                      })
                    )
                      jump(0);
                  }}
                >
                  <Trash2 />
                  Remove encounter
                </Button>
              </Group>
              <Group name={"Shift · " + seed}>
                {scheduleList.map((plan, i) => (
                  <button
                    className="item"
                    key={i}
                    onClick={() => {
                      chooseRoom(-1);
                      jump(theme.encounters.indexOf(plan.source));
                    }}
                  >
                    <code>F{25 - i}</code>
                    {theme.landings[plan.room]?.name} · {plan.e.name}
                  </button>
                ))}
              </Group>
            </>
          )}
          {tab === 3 && <ThemePanel t={theme} patch={patch} />}
        </div>
      </aside>
      <footer>
        <CheckCircle2 size={14} />
        {status || "Valid configuration"}
        <span className="grow" />
        {names.length} assets · {theme.encounters.length} encounters
      </footer>
      {json !== null && (
        <div className="overlay">
          <section>
            <div className="row">
              <strong>Theme configuration</strong>
              <span className="grow" />
              <Button
                size="icon-sm"
                variant="ghost"
                title="Close"
                onClick={() => open(null)}
              >
                <X />
              </Button>
            </div>
            <textarea
              spellCheck={false}
              value={json}
              onChange={(ev) => open(ev.target.value)}
            />
            <Button
              onClick={() => {
                try {
                  load(parse(JSON.parse(json)));
                } catch (e) {
                  warn(err(e).slice(0, 340));
                }
              }}
            >
              Validate and apply
            </Button>
          </section>
        </div>
      )}
      {problem && (
        <div role="alert" className="toast" onClick={() => warn("")}>
          {problem}
          <X size={16} />
        </div>
      )}
    </main>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
