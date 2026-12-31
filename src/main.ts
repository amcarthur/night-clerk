import "./style.css";
import { Night, EncounterRun, clamp, type Tape } from "./engine";
import { Stage } from "./stage";
import { Sound } from "./sound";
import { hotel } from "./hotel";
import { assetUrl, parse } from "./content";
const el = (id: string) => document.getElementById(id)!;
const game = el("game"),
  bell = el("bell"),
  label = el("label"),
  tip = el("tip"),
  canvas = el("scene") as HTMLCanvasElement;
let theme = hotel,
  audio = new Sound(theme);
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
const touch = matchMedia("(pointer:coarse)").matches;
const query = new URLSearchParams(location.search);
const locked = query.has("seed") ? Number(query.get("seed")) >>> 0 : undefined;
const requestedLoop = query.has("endless");
const shared = query.get("watch");
function decodeWatch(): Tape | undefined {
  if (
    locked === undefined ||
    shared === null ||
    shared.length > 2048 ||
    query.has("draft")
  )
    return;
  try {
    const times: unknown = JSON.parse(shared);
    if (
      !Array.isArray(times) ||
      times.length > 120 ||
      times.some(
        (v, i) =>
          !Number.isFinite(v) ||
          v < 0 ||
          v > 86400 ||
          (i > 0 && v <= times[i - 1]),
      )
    )
      return;
    return {
      seed: locked,
      endless: requestedLoop,
      actions: times.map((time) => ({ time })),
    };
  } catch {
    return;
  }
}
const recording = decodeWatch();
const rand = () => crypto.getRandomValues(new Uint32Array(1))[0];
let stage: Stage,
  night: Night,
  replaying: Tape | undefined,
  replayIndex = 0,
  state = "loading",
  started = 0,
  death = 0,
  hidden: number | undefined,
  waiting = false,
  last = 0,
  ticks = 0,
  slow = 0;
let nextSeed = locked ?? rand();
const idle = new EncounterRun(
  {
    ...theme.encounters[0],
    actors: [],
    events: [],
  },
  1,
  1,
  1,
);
const clock = () => performance.now() / 1000;
const set = (id: string, value: string) => {
  const node = el(id);
  if (node.textContent !== value) node.textContent = value;
};
const change = (s: string) => {
  state = s;
  game.dataset.state = s;
};
function fail(e: unknown) {
  change("error");
  el("failure").hidden = false;
  el("failure").textContent =
    e instanceof Error
      ? e.message
      : "Unable to open the hotel. Check WebGL 2 and reload.";
  const retry = document.createElement("button");
  retry.textContent = "Try again";
  retry.onclick = () => location.reload();
  el("failure").append(retry);
}
el("endless").onclick = () => start(undefined, true);
function start(tape?: Tape, endless = requestedLoop) {
  replaying = tape;
  replayIndex = 0;
  night = new Night(theme, tape?.seed ?? nextSeed, tape?.endless ?? endless);
  nextSeed = locked ?? rand();
  started = clock();

  bell.classList.remove("down");
  change("play");
  audio.unlock();

  set(
    "foot",
    tape
      ? "Replay  /  " + tape.seed
      : touch
        ? "Opens on arrival"
        : "Tap or press Space",
  );
  set("label", tape ? "End replay" : theme.control);
  tip.textContent = "";
}
function ring() {
  audio.unlock();
  audio.play("slam", 0.76);
}
function press() {
  if (document.hidden) return;
  if (waiting) {
    waiting = false;
    game.classList.remove("paused");
    // Reconnect to the current output inside a user gesture. A phone can
    // return a "running" context whose hardware clock no longer advances.
    resumeGame(true);
    return;
  }
  if (state === "ready" || state === "end" || (state === "play" && replaying)) {
    start(state === "ready" ? recording : undefined);
    return;
  }
  if (state === "play" && night.tap(clock() - started)) ring();
}
bell.addEventListener("pointerdown", (e) => {
  if (!e.isPrimary || e.button !== 0) return;
  e.preventDefault();
  bell.setPointerCapture(e.pointerId);
  press();
});
bell.addEventListener("contextmenu", (e) => e.preventDefault());
bell.addEventListener("click", (e) => {
  if (!e.detail && !(e instanceof PointerEvent && e.pointerType)) press();
});
window.addEventListener("keydown", (e) => {
  if (
    e.code === "Space" ||
    (e.code === "Enter" && document.activeElement === bell)
  ) {
    if (
      e.target instanceof HTMLButtonElement &&
      e.target !== bell &&
      e.code === "Enter"
    )
      return;
    e.preventDefault();
    if (!e.repeat) press();
  }
});
function background() {
  if (hidden !== undefined) return;
  hidden = clock();
  audio.pause();
  if (touch && state === "play") {
    waiting = true;
    game.classList.add("paused");
    bell.classList.remove("down");
    tip.textContent = "Shift paused";
    set("label", "Resume");
  }
}
function resumeGame(reconnect = false) {
  if (document.hidden || waiting) return;
  if (hidden !== undefined) {
    const now = clock(),
      delta = now - hidden;
    started += delta;
    death += delta;
    last = now;
    hidden = undefined;
    audio.restore(reconnect);
  } else if (audio.ctx?.state !== "running") audio.restore();
}
document.addEventListener("visibilitychange", () =>
  document.hidden ? background() : resumeGame(),
);
window.addEventListener("pagehide", background);
window.addEventListener("pageshow", () => resumeGame());
window.addEventListener("focus", () => resumeGame());
function wakeAudio() {
  if (hidden === undefined && audio.ctx && audio.ctx.state !== "running")
    audio.unlock();
}
for (const event of ["pointerdown", "touchend", "keydown"])
  window.addEventListener(event, wakeAudio, { capture: true, passive: true });
function mute(v: boolean) {
  audio.volume(v);
  el("sound").classList.toggle("muted", v);
  el("sound").title = v ? "Enable sound" : "Mute sound";
  el("sound").setAttribute("aria-label", el("sound").title);
}
el("sound").onclick = () => {
  audio.unlock();
  mute(!audio.muted);
  audio.play("bell", 0.5);
  try {
    localStorage.setItem("quiet", String(audio.muted));
  } catch {}
};
if (!document.fullscreenEnabled) el("full").style.display = "none";
el("full").onclick = () => {
  void (
    document.fullscreenElement
      ? document.exitFullscreen()
      : game.requestFullscreen()
  ).catch(() => {});
};
async function copyLink(watch: boolean) {
  const url = new URL(location.href);
  url.search = "?seed=" + night.tape.seed;
  if (night.endless) url.searchParams.set("endless", "1");
  if (watch)
    url.searchParams.set(
      "watch",
      JSON.stringify(night.tape.actions.map((a) => a.time)),
    );
  try {
    await navigator.clipboard.writeText(url.href);
    set(watch ? "copy" : "share", "Link copied");
  } catch {
    window.prompt("Challenge link", url.href);
  }
}
el("share").onclick = () => copyLink(false);
el("copy").onclick = () => copyLink(true);
el("again").onclick = () => start(night.tape);
function report() {
  change("end");
  tip.textContent = "";
  bell.classList.remove("down");
  const success = night.end === "dawn",
    fail = night.run.failed;
  if (success && !replaying && !query.has("draft")) {
    el("endless").hidden = false;
    try {
      localStorage.setItem("porter-cleared", "yes");
    } catch {}
  }
  set(
    "kicker",
    success ? "Grand Lobby  ·  " + theme.name : hour() + "  ·  Shift ended",
  );
  document.querySelector("h2")!.textContent = success
    ? night.totalLost
      ? "One room occupied"
      : "All accounted for"
    : fail
      ? "You let it in"
      : "Left behind";
  set(
    "line",
    fail
      ? theme.attacks[fail.a.attack].line
      : success
        ? night.totalLost
          ? "The lift is empty. Upstairs, a single call light still burns."
          : "Everyone steps out into daylight. The lift returns to 25."
        : "Two guests were left upstairs. The lift has stopped.",
  );
  set(
    "stats",
    night.totalSaved + " saved   /   " + night.totalLost + " turned away",
  );
  if (fail) {
    const tap = night.run.actions.at(-1);
    const age = tap ? fail.at / night.run.speed - tap.time : Infinity;
    set(
      "foot",
      age < 0.15
        ? "Too late · Tap a little sooner"
        : "Shift № " + night.tape.seed,
    );
  } else set("foot", "Shift № " + night.tape.seed);
  set("label", locked != null ? "Retry shift" : "New shift");
  set("share", "Copy challenge");
  set("copy", "Copy replay");
  el("copy").hidden =
    JSON.stringify(night.tape.actions.map((a) => a.time)).length > 2048 ||
    night.tape.actions.length > 120;
  if (query.has("draft")) {
    el("copy").hidden = true;
    el("share").hidden = true;
  }
}
const hour = () =>
  night.endless
    ? "Stop " + (night.index + 1)
    : "Floor " + String(25 - (night.index % 25)).padStart(2, "0");
function tick() {
  if (state === "error") return;
  if (hidden !== undefined) {
    requestAnimationFrame(tick);
    return;
  }
  const now = clock(),
    dt = now - last;
  if ((state === "ready" && dt < 0.032) || (state === "end" && dt < 0.05)) {
    requestAnimationFrame(tick);
    return;
  }
  last = now;
  if (state === "play") {
    if (dt > 0.027) slow++;
    if (++ticks >= 100) {
      const next = clamp(
        stage.quality + (slow > 40 ? -0.15 : slow < 6 ? 0.075 : 0),
        0.65,
        1,
      );
      if (next !== stage.quality) {
        stage.quality = next;
        stage.resize();
      }
      ticks = slow = 0;
    }
    const time = now - started;
    if (replaying)
      while (
        replayIndex < replaying.actions.length &&
        replaying.actions[replayIndex].time <= time
      ) {
        const a = replaying.actions[replayIndex++];
        if (night.tap(a.time)) ring();
      }
    night.update(time);
    const r = night.run;
    audio.sync(r);
    set("clock", hour());
    set("room", theme.landings[r.room]?.name ?? theme.name);
    set(
      "saved",
      night.totalSaved + (night.endless ? "" : "/" + night.manifest) + " SAVED",
    );
    if (!replaying && night.totalLost)
      set("foot", "1 left behind · Lose two and the lift stops");
    const result = r.results.at(-1);
    const feedback =
      result && r.time - result.at < 1.25
        ? {
            safe: "Guest admitted",
            repelled: "Held back",
            lost: "Guest lost  ·  1 of 2",
            killed: "",
          }[result.outcome]
        : night.index === 0 && time < 3
          ? theme.opening
          : "";
    if (tip.textContent !== feedback) tip.textContent = feedback;
    const latched = r.actions.length > 0 || r.time > r.end;
    bell.classList.toggle("down", latched);
    if (!replaying && r.time > r.end + 0.6 * r.speed)
      set("label", "Descending");
    else if (!replaying)
      set(
        "label",
        latched
          ? r.barrier >= 0.85
            ? "Locked"
            : "Closing"
          : r.barrier > 0
            ? "Opening"
            : theme.control,
      );
    if (night.end === "dead") {
      change("death");
      death = now;
    } else if (night.end) report();
  }
  if (state === "death") {
    const attack = theme.attacks[night.run.failed!.a.attack];
    if (now - death >= attack.duration) report();
  }
  stage.draw(
    state === "play" || state === "death" ? night.run : idle,
    state === "play" ? night.time : now,
    state === "death" ? now - death : -1,
    reduced,
  );
  requestAnimationFrame(tick);
}
async function init() {
  const draft = query.get("draft"),
    file = import.meta.env.VITE_THEME_URL;
  if (draft || file) {
    theme = parse(
      draft
        ? await (await import("./library")).getTheme(draft)
        : await (await fetch(file)).json(),
    );
    audio = new Sound(theme);
    document.title = theme.title + " — " + theme.name;
  }
  try {
    el("endless").hidden =
      localStorage.getItem("porter-cleared") !== "yes" || requestedLoop;
    mute(localStorage.getItem("quiet") === "true");
  } catch {}
  if (!canvas.getContext("webgl2"))
    throw Error(
      "The hotel needs WebGL 2. Enable hardware acceleration and try again.",
    );
  canvas.addEventListener("webglcontextlost", (e) => {
    e.preventDefault();
    fail(Error("The display was interrupted. Reload the hotel to continue."));
  });
  idle.room = new Night(theme, nextSeed).run.room;
  stage = new Stage(canvas, theme);
  new ResizeObserver(() => stage.resize()).observe(game);
  game.style.setProperty("--gold", theme.accent);
  document.querySelector("h1")!.textContent = theme.title;
  set("house", theme.name);
  set("date", theme.date);
  document.querySelector("img")!.src = assetUrl(theme.button);
  await stage.load();
  change("ready");
  const emphasis = document.createElement("strong");
  emphasis.textContent = theme.cover[2];
  tip.replaceChildren(
    theme.cover[0],
    document.createElement("br"),
    theme.cover[1],
    emphasis,
  );
  set(
    "label",
    recording
      ? "Watch replay"
      : requestedLoop
        ? "Endless shift"
        : "Begin shift",
  );
  set(
    "foot",
    recording
      ? "Recorded shift № " + locked
      : locked != null
        ? "Challenge № " + locked
        : "Headphones recommended",
  );
  tick();
}
init().catch(fail);
