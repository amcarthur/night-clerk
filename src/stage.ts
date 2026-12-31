import { descent, framing, landingHeight, nativeDoor } from "./framing";
import { approach, doorway } from "./entrance";
import * as T from "three";
import { assetUrl, type Theme } from "./content";
import { clamp, pose, random, type EncounterRun } from "./engine";
const vertexShader = `varying vec2 vUv;
void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
const fragmentShader = `varying vec2 vUv;
uniform sampler2D world;
uniform float t,light,grain,warp,cold,impact,fade;
uniform vec3 tint;
void main(){
 vec2 uv=vUv;
 uv.x+=warp*(.008*sin(uv.y*36.+t*5.)+.004*sin(uv.y*99.-t*19.));
 vec3 c=texture2D(world,uv).rgb;
 float n=fract(sin(dot(gl_FragCoord.xy,vec2(17.43,61.13))+floor(t*13.))*1432.4);
 float vig=1.-smoothstep(.24,.77,distance(uv,vec2(.50,.50)))*.47;
 float flicker=.991+.011*sin(t*5.)+.008*sin(t*17.);
 c*=mix(1.,light*flicker,smoothstep(.24,.27,uv.y))*vig*tint;
 c=mix(c,vec3(c.b*.65,c.g*.9,c.r*1.25),cold);
 c+=vec3(.31,-.04,-.02)*impact;
 c+=grain*(n-.5)*.15;
 c=floor(c*48.+mod(gl_FragCoord.x+gl_FragCoord.y,2.)*.36+.3)/48.;
 gl_FragColor=vec4(c*fade,1.);
}`;
// A central attacker leans around the locking post on the last step.
function gateOffset(
  x: number,
  width: number,
  depth: number,
  gate: number,
  danger: boolean,
) {
  return danger && Math.abs(x) < 0.04
    ? width * 0.06 * clamp((depth - 0.78) / 0.22) * gate
    : 0;
}
const loading = new Map<string, Promise<HTMLImageElement>>();
export function preload(url: string) {
  const key = assetUrl(url);
  if (!loading.has(key))
    loading.set(
      key,
      new Promise<HTMLImageElement>((res, rej) => {
        const image = new Image();
        image.crossOrigin = "anonymous";
        image.onload = () => res(image);
        image.onerror = () => {
          loading.delete(key);
          rej(Error("Cannot load " + url.slice(0, 70)));
        };
        image.src = key;
      }),
    );
  return loading.get(key)!;
}
type Plane = T.Mesh<T.BufferGeometry, T.MeshBasicMaterial>;
type Rig = {
  model: T.Object3D;
  mixer: T.AnimationMixer;
  clips: T.AnimationClip[];
  size: number;
};
export class Stage {
  gl: T.WebGLRenderer;
  scene = new T.Scene();
  post = new T.Scene();
  cam = new T.OrthographicCamera(-1, 1, 0.5, -0.5, 0.01, 50);
  screen = new T.OrthographicCamera(-0.5, 0.5, 0.5, -0.5, 0.01, 5);
  target = new T.WebGLRenderTarget(2, 2, {
    minFilter: T.NearestFilter,
    magFilter: T.NearestFilter,
  });
  planes = new Map<string, Plane>();
  textures = new Map<string, T.Texture>();
  rigs = new Map<string, Rig>();
  point = new T.PointLight(0xffb474, 2, 4);
  sparks: T.Points;
  props = {
    world: { value: this.target.texture },
    t: { value: 0 },
    light: { value: 1 },
    grain: { value: 0 },
    warp: { value: 0 },
    cold: { value: 0 },
    impact: { value: 0 },
    fade: { value: 1 },
    tint: { value: new T.Color() },
  };
  shader = new T.ShaderMaterial({
    uniforms: this.props,
    vertexShader,
    fragmentShader,
  });
  aspect = 1;
  span = 1;
  layout = framing(1);
  quality = 1;
  disposed = false;
  constructor(
    public canvas: HTMLCanvasElement,
    public theme: Theme,
  ) {
    this.gl = new T.WebGLRenderer({
      canvas,
      alpha: false,
      antialias: false,
      powerPreference: "low-power",
    });
    this.cam.position.z = 10;
    this.screen.position.z = 1;
    this.post.add(new T.Mesh(new T.PlaneGeometry(1, 1), this.shader));
    this.scene.add(new T.AmbientLight(0xfff0ee, 1.1), this.point);
    const coords = [],
      rng = random(331);
    for (let i = 0; i < 90; i++)
      coords.push((rng() - 0.5) * 1.8, (rng() - 0.5) * 1.35, 2);
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(coords, 3));
    this.sparks = new T.Points(
      geo,
      new T.PointsMaterial({
        color: 0xffc570,
        size: 1,
        sizeAttenuation: false,
        transparent: true,
        opacity: 0.27,
        depthWrite: false,
      }),
    );
    this.sparks.renderOrder = 18;
    this.scene.add(this.sparks);
    this.resize();
  }
  resize() {
    const w = this.canvas.clientWidth || 1,
      h = this.canvas.clientHeight || 1;
    this.aspect = w / h;
    this.layout = framing(this.aspect);
    this.span = this.layout.span;
    this.cam.top = this.layout.height / 2;
    this.cam.bottom = -this.cam.top;
    this.cam.left = -this.span / 2;
    this.cam.right = this.span / 2;
    this.cam.updateProjectionMatrix();
    const height = Math.round(
        clamp(h * devicePixelRatio, 300, this.aspect >= 1 ? 1080 : 864) *
          this.quality,
      ),
      width = Math.max(1, Math.round(this.aspect * height));
    this.gl.setSize(width, height, false);
    this.target.setSize(width, height);
  }
  async load() {
    const t = this.theme;
    const files = new Set([
      t.background,
      ...(t.cabin ? [t.cabin] : []),
      ...(t.shaft ? [t.shaft] : []),
      ...(t.fascia ? [t.fascia] : []),
      ...t.landings.map((l) => l.image),
      t.button,
      t.barrier,
      ...Object.values(t.attacks).map((a) => a.image),
      ...Object.values(t.assets)
        .filter((a) => a.kind === "sprite")
        .map((a) => a.src),
    ]);
    const detailed = matchMedia("(min-width: 800px)").matches;
    await Promise.all(
      [...files].map(async (src) => {
        const hi =
          detailed && Object.hasOwn(t.detail ?? {}, src)
            ? t.detail?.[src]
            : undefined;
        const image = hi
          ? await preload(hi).catch(() => preload(src))
          : await preload(src);
        if (this.disposed) return;
        const map = new T.Texture(image);
        map.magFilter = T.LinearFilter;
        map.minFilter = T.LinearMipMapLinearFilter;
        map.needsUpdate = true;
        this.textures.set(src, map);
      }),
    );
    await Promise.all(
      Object.entries(t.assets).map(async ([key, a]) => {
        if (a.kind === "sprite") return;
        const { GLTFLoader } =
          await import("three/addons/loaders/GLTFLoader.js");
        const { clone } = await import("three/addons/utils/SkeletonUtils.js");
        const gltf = await new GLTFLoader().loadAsync(assetUrl(a.src));
        for (const name of Object.keys(a.clips))
          if (!gltf.animations.some((c) => c.name === name))
            throw Error(key + ": missing GLB clip " + name);
        if (this.disposed) return;
        const copies = Math.max(
          key === t.swarm ? 9 : 1,
          ...t.encounters.map((e) => e.actors.length),
        );
        for (let i = 0; i < copies; i++) {
          const obj = clone(gltf.scene);
          obj.traverse((part) => {
            if (part instanceof T.Mesh) {
              part.renderOrder = 17;
              part.material.transparent = true;
              part.material.depthWrite = false;
              part.material.side = T.DoubleSide;
            }
          });
          const box = new T.Box3().setFromObject(obj),
            pivot = box.getCenter(new T.Vector3());
          obj.position.sub(new T.Vector3(pivot.x, box.min.y, pivot.z));
          const model = new T.Group();
          model.add(obj);
          model.visible = false;
          this.scene.add(model);
          this.rigs.set(key + i, {
            model,
            mixer: new T.AnimationMixer(obj),
            clips: gltf.animations,
            size: box.max.y - box.min.y,
          });
        }
      }),
    );
    const size = 96,
      alpha = new Uint8Array(size * size * 4);
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++) {
        const v = 1 - clamp(Math.hypot(x - 48, y - 48) / 48);
        alpha.set([255, 255, 255, v * v * 255], 4 * (y * size + x));
      }
    const glow = new T.DataTexture(alpha, size, size);
    glow.needsUpdate = true;
    this.textures.set("@", glow);
  }
  plane(
    id: string,
    file: string,
    x: number,
    y: number,
    w: number,
    h: number,
    order: number,
    opacity = 1,
    shade = 0xffffff,
  ) {
    let m = this.planes.get(id);
    const source = this.textures.get(file)!;
    if (!m) {
      m = new T.Mesh(
        new T.PlaneGeometry(1, 1),
        new T.MeshBasicMaterial({ transparent: true, depthWrite: false }),
      );
      this.planes.set(id, m);
      this.scene.add(m);
    }
    if (m.userData.src !== file) {
      m.material.map?.dispose();
      m.material.map = source.clone();
      m.material.map.needsUpdate = true;
      m.material.needsUpdate = true;
      m.userData.src = file;
    }
    m.visible = true;
    m.position.set(x, 0.5 - y, order * 0.1);
    m.scale.set(w, h, 1);
    m.renderOrder = order;
    m.material.opacity = opacity;
    m.material.color.setHex(shade, T.NoColorSpace);
    return m;
  }
  draw(run: EncounterRun, t: number, death = -1, reduced = false) {
    for (const obj of this.planes.values()) obj.visible = false;
    for (const rig of this.rigs.values()) rig.model.visible = false;
    const s = this.theme,
      p = this.props,
      now = run.time;
    p.t.value = t;
    p.light.value = s.light;
    p.grain.value = s.grain;
    p.warp.value = 0;
    p.cold.value = 0;
    p.impact.value = 0;
    p.fade.value = 1;
    p.tint.value.setHex(parseInt(s.tint.slice(1), 16), T.NoColorSpace);
    for (const c of run.cues) {
      const age = (now - c.at) / c.duration;
      if (age < 0 || age > 1) continue;
      const f = c.level * Math.sin(Math.PI * age);
      if (c.effect === "blackout") p.light.value *= 1 - f;
      if (c.effect === "flicker")
        p.light.value *=
          1 - f * (reduced ? 0.25 : 0.55 + 0.42 * Math.sin(age * 21));
      if (c.effect === "cold") p.cold.value = f;
      if (c.effect === "flash") p.light.value += f * 0.7;
      if (c.effect === "warp" && !reduced) p.warp.value = f;
    }
    this.point.position.set(-0.34, 0.3, 1.75);
    this.point.intensity = 2 * p.light.value;
    const { cabin, aperture, roomWidth, height: viewHeight } = this.layout;
    const travel =
      run.failed || !run.entry.actors.length || run.nextRoom === undefined
        ? 0
        : clamp(((now - run.end) / run.speed - 0.58) / (run.gap - 0.58));
    const room = s.landings[run.room];
    const shaftHeight = s.shaft ? 1.12 : 0;
    const { rise, shaftY, nextY } = descent(
      travel,
      shaftHeight,
      reduced && !!shaftHeight,
    );
    this.plane(
      "hall",
      room?.image ?? s.background,
      0,
      (room?.image ? 0.52 : 0.5) - rise,
      room ? roomWidth : 16 / 9,
      room ? landingHeight : 1,
      0,
    );
    if (travel > 0 && s.cabin) {
      const next = s.landings[run.nextRoom!];
      if (s.shaft) {
        // A slight overlap under each landing keeps subpixel seams sealed.
        const wall = this.plane(
          "shaft",
          s.shaft,
          0,
          shaftY,
          shaftHeight + 0.01,
          shaftHeight + 0.01,
          -1,
        );
        const lamp = this.plane(
          "worklight",
          "@",
          0.153 * shaftHeight,
          shaftY - 0.162 * shaftHeight,
          0.44,
          0.44,
          19.6,
          reduced ? 0.12 : 0.28 + 0.025 * Math.cos(41 * t),
          0xff9b39,
        );
        lamp.material.blending = T.AdditiveBlending;
        wall.material.color.setScalar(0.91);
      }
      this.plane(
        "next",
        next?.image ?? s.background,
        0,
        nextY,
        roomWidth,
        landingHeight,
        0,
      );
    }
    this.sparks.position.set(
      Math.sin(t * 0.19) * 0.03,
      Math.cos(t * 0.13) * 0.12,
      0,
    );
    s.lights.forEach(([x, y, diameter], i) => {
      const g = this.plane(
        "lamp" + i,
        "@",
        x,
        y,
        diameter,
        diameter,
        1,
        (0.26 + 0.04 * Math.sin(4 * t + i)) * s.light,
        0xff9c45,
      );
      g.material.blending = T.AdditiveBlending;
    });
    const portal = room?.portal;
    const door = portal && doorway(portal, roomWidth);
    const doorActor = run.entry.actors.find(
      (a) => !a.origin || a.origin === "hall",
    );
    const swing = doorActor ? clamp((now - doorActor.start + 0.36) / 0.87) : 0;
    if (door && portal?.leaves && swing > 0 && rise < 0.9) {
      // Revealing the recess by foreshortening the two painted panels.
      const w = door.width * 0.5,
        h = door.height;
      const shade = this.plane(
        "recess",
        room.image,
        door.x,
        door.sill - h * 0.5 - rise,
        w * 2,
        h,
        1,
        1,
        portal.glass ? 0x999bcb : 0x070605,
      );
      shade.material.map!.repeat.set(
        portal.width * (portal.glass ? 0.32 : 1),
        portal.height,
      );
      shade.material.map!.offset.set(
        portal.x - portal.width * (portal.glass ? 0.43 : 0.5),
        1 - portal.y,
      );
      const open = Math.cos(swing * 1.46);
      for (const side of [-1, 1]) {
        const leaf = this.plane(
          "leaf" + side,
          room.image,
          door.x + side * w * (1 - open * 0.5),
          door.sill - h * 0.5 - rise,
          w * open,
          h,
          2,
        );
        const tex = leaf.material.map!;
        tex.repeat.set(portal.width * 0.5, portal.height);
        tex.offset.set(
          portal.x + (side < 0 ? -0.5 : 0) * portal.width,
          1 - portal.y,
        );
      }
    }
    const visible = run.entry.actors
      .map((a, i) => ({ a, i, pos: pose(a, now) }))
      .sort((a, b) => a.pos.depth - b.pos.depth);
    visible.forEach(({ a, i, pos }, j) => {
      const exit = pos.elapsed - a.duration;
      if (pos.elapsed < 0 || rise >= 0.91) return;
      const data = s.assets[pos.key];
      const done = exit >= 0,
        escape = done && run.failed?.a !== a ? clamp(exit / 0.48) : 0;
      const entered = run.results.some(
        (res) => res.a === a && res.outcome === "safe",
      );
      if (entered && escape >= 1) return;
      const caught = done && !entered && run.failed?.a !== a;
      const recoil =
        caught && a.danger && !reduced
          ? 0.047 * Math.sin(exit * 19) * Math.exp(-exit * 4)
          : 0;
      const fromDoor =
        door && (!a.origin || a.origin === "hall")
          ? approach(a, pos, door, run.flip, s.threshold)
          : undefined;
      const depth =
        (fromDoor?.depth ?? pos.depth) *
        (entered ? 1 + escape * 0.22 : 1 - recoil);
      const grabbing = caught && a.danger && data.clips.grip;
      const clip = grabbing || data.clips[pos.clip],
        frame = grabbing
          ? clip.frames[
              Math.min(
                clip.frames.length - 1,
                Math.floor((exit * clip.fps) / run.speed),
              )
            ]
          : clip.frames[
              Math.abs(
                Math.floor((caught ? a.duration : pos.phase) * clip.fps),
              ) % clip.frames.length
            ];
      const wave =
        caught || pos.clip === "still"
          ? 0
          : Math.sin((pos.phase * clip.fps * Math.PI) / 2);
      const h =
        0.685 *
        depth *
        data.height *
        (1 + 0.006 * Math.sin(t * 3) + wave * wave * 0.012);
      const side = a.origin === "left" ? -1 : a.origin === "right" ? 1 : 0;
      const entry =
        side *
        (1 - clamp(pos.elapsed / Math.min(0.61, a.duration * 0.49))) ** 1.42;
      const drop = a.origin === "ceiling" ? 1 : 0;
      const lean = gateOffset(
        pos.x * run.flip,
        aperture,
        depth,
        run.barrier,
        a.danger,
      );
      const x =
        lean +
        (fromDoor?.x ?? pos.x * run.flip * depth) +
        wave * 0.009 * depth +
        entry * aperture * 0.59 * run.flip +
        (entered
          ? escape * escape * 1.04 * (pos.x * run.flip < 0 ? -1 : 1)
          : 0);
      const foot =
        (fromDoor?.foot ??
          (s.cabin
            ? 0.54 + (s.threshold - 0.54) * depth
            : 0.474 + (s.threshold - 0.397) * depth)) - rise;
      const order = entered ? 19.7 : 3 + j * 1.7;
      const opacity = clamp(pos.elapsed * (side ? 16 : 5));
      this.plane(
        "shade" + i,
        "@",
        x,
        foot - 0.01,
        h * 0.78,
        h * 0.106,
        order - 0.1,
        opacity * 0.96 * (1 - drop) * (fromDoor?.opening ?? 1),
        0x000000,
      );
      if (data.kind === "glb") {
        const rig = this.rigs.get(pos.key + i)!;
        rig.model.visible = true;
        rig.model.position.set(
          x,
          drop ? 0.368 - 0.065 * pos.u ** 5 : 0.5 - foot,
          order * 0.1,
        );
        rig.model.rotation.z = drop * Math.PI;
        rig.model.scale.setScalar(h / rig.size);
        rig.mixer.stopAllAction();
        rig.mixer
          .clipAction(T.AnimationClip.findByName(rig.clips, pos.clip)!)
          .play();
        rig.mixer.setTime(pos.phase);
      } else {
        const map = this.textures.get(data.src)!;
        const ratio =
          (((map.image as HTMLImageElement).width /
            (map.image as HTMLImageElement).height) *
            data.rows) /
          data.columns;
        const m = this.plane(
          "actor" + i,
          data.src,
          x,
          (foot - h / 2) * (1 - drop) +
            (0.132 + h / 2 + 0.065 * pos.u ** 5 - rise) * drop,
          h * ratio,
          h,
          order,
          opacity,
        );
        m.rotation.z =
          drop * (Math.PI + wave * 0.049) * run.flip + entry * 0.19 * run.flip;
        if (side) m.scale.x *= run.flip * side * (1 - 0.23 * Math.abs(entry));
        else if (grabbing && pos.x * run.flip < 0) m.scale.x *= -1;
        // Reach toward the clear opening on narrow devices, away from the trim.
        if (
          grabbing &&
          Math.abs(x + m.scale.x * 0.42) > aperture * 0.48 &&
          Math.abs(x) > 0.08
        )
          m.scale.x = -Math.sign(x) * Math.abs(m.scale.x);
        const tx = m.material.map!;
        tx.repeat.set(1 / data.columns, 1 / data.rows);
        tx.offset.set(
          (frame % data.columns) / data.columns,
          1 - (1 + Math.floor(frame / data.columns)) / data.rows,
        );
        if (door && fromDoor && fromDoor.opening < 1) {
          // Clip both the quad and its atlas UVs to the clear width between jambs.
          const half =
            door.width *
            0.5 *
            (portal?.leaves ? 1 - Math.cos(swing * 1.46) : 1);
          const left = x - m.scale.x * 0.5;
          const l = clamp((door.x - half - left) / m.scale.x);
          const r = clamp((door.x + half - left) / m.scale.x);
          m.position.x = left + m.scale.x * (l + r) * 0.5;
          m.scale.x *= r - l;
          tx.offset.x += l / data.columns;
          tx.repeat.x *= r - l;
        }
        const bright =
          (fromDoor?.light ?? 1) *
          (0.51 + depth * 0.69 + 0.12 * Math.sin(depth * 24));
        m.material.color.setRGB(bright, bright * 0.95, bright * 0.94);
        // Draw the same pixels a second time in front of the lattice. Only
        // the hand polygon changes depth. It shares the body's pose and tint.
        const reach = data.throughGate;
        if (grabbing && reach?.frame === frame && run.barrier > 0.84) {
          const hand = this.plane(
            "fingers" + i,
            data.src,
            x,
            0.5 - m.position.y,
            m.scale.x,
            h,
            19.35,
            opacity,
          );
          if (hand.userData.outline !== reach.outline) {
            hand.geometry.dispose();
            const uv = reach.outline.map(([u, v]) => new T.Vector2(u, v));
            hand.geometry = new T.ShapeGeometry(new T.Shape(uv)).translate(
              -0.5,
              -0.5,
              0,
            );
            hand.userData.outline = reach.outline;
          }
          hand.rotation.copy(m.rotation);
          hand.material.color.copy(m.material.color);
          hand.material.map!.repeat.copy(tx.repeat);
          hand.material.map!.offset.copy(tx.offset);
        }
      }
    });
    const flutter = run.cues.find(
      (c) => c.effect === "moths" && now - c.at <= c.duration,
    );
    const swarm =
      death >= 0 &&
      run.failed &&
      s.attacks[run.failed.a.attack].mode === "swarm";
    if (s.swarm && (flutter || swarm || visible.length === 0)) {
      const clock = swarm ? death : flutter ? now - flutter.at : t;
      for (let k = 0; k < (swarm ? 9 : flutter ? 5 : 1); k++) {
        const rig = this.rigs.get(s.swarm + k);
        if (!rig) break;
        const phase = clock * (1.67 + k * 0.112) + k * 11;
        const size = swarm
          ? 0.04 + clock * 0.13
          : flutter
            ? 0.027 + k * 0.003
            : 0.021;
        const m = rig.model;
        m.visible = true;
        m.position.set(
          swarm
            ? 0.43 * Math.cos(phase)
            : flutter
              ? 0.32 * Math.sin(phase) * run.flip
              : Math.sin(t * 0.9) * 0.22,
          swarm
            ? 0.32 * Math.sin(phase * 2)
            : flutter
              ? 0.13 + 0.14 * Math.cos(phase * 2)
              : 0.119 + 0.056 * Math.cos(t * 2) + Math.sin(5 * t) * 0.016,
          swarm ? 3.1 : 1.7,
        );
        m.scale.setScalar(size / rig.size);
        m.rotation.z = 0.5 * Math.cos(phase * 2);
        m.traverse((o) => {
          if (o instanceof T.Mesh) o.renderOrder = swarm ? 26 : 17;
        });
        rig.mixer.clipAction(rig.clips[0]).play();
        rig.mixer.setTime(phase * 1.45);
      }
    }
    const gate = run.barrier;
    if (s.cabin) {
      const hit = run.results.filter((r) => r.outcome === "repelled").at(-1);
      const since = hit ? (now - hit.at) / run.speed : 10;
      const kick = since < 0.42 && !reduced ? Math.exp(-8 * since) : 0;
      const width = aperture * 0.505 * (0.028 + 0.972 * gate);
      for (const dir of [-1, 1]) {
        const mesh = this.plane(
          "gate" + dir,
          s.barrier,
          dir * (aperture / 2 - width / 2) +
            kick * 0.012 * Math.sin(137 * since),
          0.52 + kick * 0.008 * Math.sin(105 * since),
          width,
          0.797,
          19,
          1,
          0xb0a798,
        );
        // Crop the side folds on slim openings, preserving the diamond proportions.
        const half = aperture / (2 * 0.797);
        mesh.material.map!.wrapS = T.MirroredRepeatWrapping;
        mesh.material.map!.repeat.x = half;
        mesh.material.map!.offset.x = dir > 0 ? 0.5 : 0.5 - half;
        if (kick) mesh.material.color.multiplyScalar(1 + kick * 0.6);
      }
      const frame = this.plane("cabin", s.cabin, 0, 0.5, cabin, 1, 20);
      if (frame.userData.aperture !== aperture) {
        // Hold the dial and both jambs at their native aspect ratio.
        frame.geometry.dispose();
        const geom = new T.PlaneGeometry(1, 1, 5, 1);
        const u = [0, 0.27, 0.428, 0.572, 0.73, 1];
        for (let j = 0; j < 12; j++) {
          const x = ((u[j % 6] - 0.5) * 16) / 9;
          const side = Math.abs(x) > 0.35 ? Math.sign(x) : 0;
          geom.attributes.position.setX(
            j,
            (x + (side * (aperture - nativeDoor)) / 2) / cabin,
          );
          geom.attributes.uv.setX(j, u[j % 6]);
        }
        frame.geometry = geom;
        frame.userData.aperture = aperture;
      }
      if (s.fascia && viewHeight > 1) {
        const panelHeight = (viewHeight - 1) * 0.5 + 0.002;
        for (const side of [-1, 1]) {
          const panel = this.plane(
            "fascia" + side,
            s.fascia,
            0,
            0.5 + side * (0.498 + panelHeight / 2),
            Math.max(this.span, 3 * panelHeight),
            panelHeight,
            21,
          );
          const fraction = Math.min(1, (3 * panelHeight) / this.span);
          panel.material.map!.repeat.y = fraction;
          panel.material.map!.offset.y = (1 - fraction) / 2;
        }
      }
      if (s.dial) {
        // Reflect the clean half of the brass face and rotate its original hand.
        if (!frame.userData.needle) {
          const needle = { value: 0 };
          frame.userData.needle = needle;
          frame.material.onBeforeCompile = (shader) => {
            shader.uniforms.needle = needle;
            shader.fragmentShader =
              "uniform float needle;\n" +
              shader.fragmentShader.replace(
                "#include <map_fragment>",
                `
              #include <map_fragment>
              vec2 hub=vec2(.5,.898);
              vec2 delta=(vMapUv-hub)*vec2(740.,416.);
              float r=length(delta);
              if(r<34. && delta.y>0. && r>5.6){
                 float a=atan(delta.x,delta.y);
                 if (a>.44 && a<.89) diffuseColor=texture2D(map,vec2(1.-vMapUv.x,vMapUv.y));
                 float da=a-needle;
                 if(abs(da)*r<4.25-.084*r){
                   vec2 src=hub+vec2(sin(.661+da),cos(.661+da))*r/vec2(740.,416.);
                   diffuseColor=texture2D(map,src);
                 }
              }
            `,
              );
          };
          frame.material.needsUpdate = true;
        }
        frame.userData.needle.value =
          1.26 - 2.52 * clamp((run.stop + travel) / 24);
      }
      const light = this.plane(
        "dial",
        "@",
        0,
        0.058,
        0.25,
        0.16,
        21,
        0.17 + 0.23 * travel,
        0xff9c38,
      );
      light.material.blending = T.AdditiveBlending;
    } else {
      if (gate > 0)
        this.plane(
          "gate",
          s.barrier,
          0,
          gate * (s.threshold + 0.007) - (s.threshold + 0.034) / 2,
          0.77,
          s.threshold + 0.034,
          19,
        );
      const counter = this.plane(
        "counter",
        s.background,
        0,
        (1 + s.threshold) / 2,
        16 / 9,
        1 - s.threshold,
        20,
      );
      counter.material.map!.repeat.y = 1 - s.threshold;
    }
    if (death >= 0 && run.failed) {
      const a = s.attacks[run.failed.a.attack],
        v = clamp(death / a.duration);
      const jolt = reduced ? 0 : Math.sin(v * 120) * 0.018 * (1 - v);
      const scale =
        a.mode === "lunge"
          ? 1.02 + 0.55 * Math.sqrt(v)
          : a.mode === "swarm"
            ? 1.5 - 0.42 * Math.sin(Math.PI * v)
            : 1 + 0.32 * Math.floor(v * 3);
      const blind = a.mode === "blink" && (v < 0.16 || (v > 0.36 && v < 0.52));
      this.plane(
        "attack",
        a.image,
        jolt,
        0.5 + 2 * jolt,
        (scale * viewHeight * 16) / 9,
        scale * viewHeight,
        25,
        blind ? 0 : clamp(v * 18),
      );
      p.warp.value = reduced ? 0 : a.mode === "swarm" ? 1.6 : 0.36;
      p.impact.value = blind ? 0 : Math.max(0, 1 - v * 3);
      p.fade.value = blind ? 0.06 : clamp((1 - v) * 3.2);
    }
    this.gl.setRenderTarget(this.target);
    this.gl.render(this.scene, this.cam);
    this.gl.setRenderTarget(null);
    this.gl.render(this.post, this.screen);
  }
  dispose() {
    this.disposed = true;
    for (const tx of this.textures.values()) tx.dispose();
    for (const scene of [this.scene, this.post])
      scene.traverse((o) => {
        if (o instanceof T.Mesh || o instanceof T.Points) {
          o.geometry.dispose();
          for (const m of [o.material].flat()) {
            m.map?.dispose();
            m.dispose();
          }
          if (o instanceof T.SkinnedMesh) o.skeleton.dispose();
        }
      });
    this.target.dispose();
    this.gl.dispose();
  }
}
