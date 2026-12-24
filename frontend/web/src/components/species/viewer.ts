import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

/**
 * P0-68: a ready-made low-poly animal (binary glTF from public/species/models) on a soft stage the
 * reader can turn: drag, or focus it and use the arrow keys. It turns slowly on its own when left
 * alone, unless the reader asks for less motion, and stops drawing off screen or in a hidden tab.
 *
 * The models colour themselves from a small palette texture. `recolor` maps a palette colour of the
 * original file to a new one, so the files stay exactly as published and the change is on record.
 */
export type Recolor = Record<string, string>;
export type Options = { src: string; recolor?: Recolor; yaw?: number; pitch?: number };
export type Viewer = { setActive: (on: boolean) => void; dispose: () => void };

const FOV = 28;
const SIZE = 3.2;

/** Repaint a palette texture: each pixel close to a listed colour takes the new colour. */
function repaint(texture: THREE.Texture, recolor: Recolor): THREE.Texture {
  const image = texture.image as CanvasImageSource & { width: number; height: number };
  const canvas = document.createElement("canvas");
  canvas.width = image.width;
  canvas.height = image.height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return texture;
  ctx.drawImage(image, 0, 0);
  const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
  // canvas pixels are sRGB bytes; THREE.Color would turn the hex into linear values, so parse it here
  const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const swaps = Object.entries(recolor).map(([from, to]) => [rgb(from), rgb(to)] as const);
  const d = pixels.data;
  for (let i = 0; i < d.length; i += 4) {
    for (const [from, to] of swaps) {
      if (Math.abs(d[i] - from[0]) + Math.abs(d[i + 1] - from[1]) + Math.abs(d[i + 2] - from[2]) < 18) {
        [d[i], d[i + 1], d[i + 2]] = to;
        break;
      }
    }
  }
  ctx.putImageData(pixels, 0, 0);
  const out = new THREE.CanvasTexture(canvas);
  out.flipY = texture.flipY;
  out.colorSpace = texture.colorSpace;
  out.wrapS = texture.wrapS;
  out.wrapT = texture.wrapT;
  out.magFilter = texture.magFilter;
  out.minFilter = texture.minFilter;
  out.generateMipmaps = texture.generateMipmaps;
  return out;
}

/** Centre the model on the origin and scale it so its largest side is SIZE. */
function framed(object: THREE.Object3D): THREE.Group {
  const box = new THREE.Box3().setFromObject(object);
  const size = box.getSize(new THREE.Vector3());
  const centre = box.getCenter(new THREE.Vector3());
  object.position.sub(centre);
  const group = new THREE.Group();
  group.add(object);
  group.scale.setScalar(SIZE / Math.max(size.x, size.y, size.z));
  return group;
}

export async function mount(canvas: HTMLCanvasElement, options: Options): Promise<Viewer> {
  const gltf = await new GLTFLoader().loadAsync(options.src);
  const model = gltf.scene;
  model.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const materials = (Array.isArray(o.material) ? o.material : [o.material]) as THREE.MeshStandardMaterial[];
    for (const m of materials) {
      // the files carry no metal; a matt, faceted look suits them best
      m.metalness = 0;
      m.roughness = 0.8;
      if (m.map && options.recolor) {
        const old = m.map;
        m.map = repaint(old, options.recolor);
        old.dispose();
      }
      m.needsUpdate = true;
    }
  });

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "low-power" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FOV, 1.5, 0.1, 100);
  scene.add(new THREE.HemisphereLight("#ffffff", "#8a958c", 2.2));
  const key = new THREE.DirectionalLight("#fff8ee", 2.6);
  key.position.set(3, 5, 4);
  const rim = new THREE.DirectionalLight("#dce8ff", 1.2);
  rim.position.set(-4, 2, -3);
  scene.add(key, rim);

  const root = framed(model);
  const turn = new THREE.Group();
  turn.add(root);
  scene.add(turn);

  // each vertex as (distance from the vertical axis, height): as the animal turns, a vertex comes
  // as close as that distance to the camera, where perspective draws it largest
  turn.updateWorldMatrix(true, true);
  const radial: number[] = [];
  const p = new THREE.Vector3();
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const pos = o.geometry.getAttribute("position");
    for (let i = 0; i < pos.count; i++) {
      p.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld);
      radial.push(Math.hypot(p.x, p.z), Math.abs(p.y));
    }
  });

  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let yaw = options.yaw ?? 0.6;
  let pitch = options.pitch ?? 0.12;
  let velocity = 0;
  let idleFrom = 0;
  let last = 0;
  let raf = 0;
  let inView = false;
  let drag: { id: number; x: number; y: number } | null = null;
  const active = () => inView && !document.hidden;

  function fit() {
    const w = canvas.clientWidth || 300;
    const h = canvas.clientHeight || 200;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    const v = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
    const side = Math.sqrt(1 + 1 / (v * camera.aspect) ** 2);
    // the nearest distance at which no vertex leaves the frame at any turn (and a little tilt)
    let distance = 0;
    for (let i = 0; i < radial.length; i += 2) {
      const [r, y] = [radial[i], radial[i + 1]];
      distance = Math.max(distance, r + (y + r * 0.15) / v, r * side);
    }
    camera.position.set(0, 0, distance * 1.06);
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();
  }

  function draw() {
    turn.rotation.set(pitch, yaw, 0);
    renderer.render(scene, camera);
  }

  function frame(now: number) {
    raf = 0;
    const dt = Math.min((now - (last || now)) / 1000, 0.05);
    last = now;
    if (!still && !drag) {
      yaw += velocity;
      velocity *= 0.92;
      if (now > idleFrom) yaw += dt * 0.35;
    }
    draw();
    if (active() && (!still || Math.abs(velocity) > 1e-4)) raf = requestAnimationFrame(frame);
  }

  function wake() {
    if (!raf && active()) {
      last = 0;
      raf = requestAnimationFrame(frame);
    }
  }

  const onDown = (e: PointerEvent) => {
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
    canvas.setPointerCapture(e.pointerId);
    velocity = 0;
  };
  const onMove = (e: PointerEvent) => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = (e.clientX - drag.x) * 0.012;
    yaw += dx;
    pitch = THREE.MathUtils.clamp(pitch + (e.clientY - drag.y) * 0.006, -0.25, 0.45);
    velocity = still ? 0 : dx;
    drag = { ...drag, x: e.clientX, y: e.clientY };
    if (still) draw();
    else wake();
  };
  const onUp = () => {
    drag = null;
    idleFrom = performance.now() + 2500;
  };
  const onKey = (e: KeyboardEvent) => {
    const step: Record<string, [number, number]> = { ArrowLeft: [-0.3, 0], ArrowRight: [0.3, 0], ArrowUp: [0, -0.15], ArrowDown: [0, 0.15] };
    const s = step[e.key];
    if (!s) return;
    e.preventDefault();
    yaw += s[0];
    pitch = THREE.MathUtils.clamp(pitch + s[1], -0.25, 0.45);
    idleFrom = performance.now() + 4000;
    draw();
  };
  const onVisibility = () => (active() ? wake() : undefined);
  canvas.addEventListener("pointerdown", onDown);
  canvas.addEventListener("pointermove", onMove);
  canvas.addEventListener("pointerup", onUp);
  canvas.addEventListener("pointercancel", onUp);
  canvas.addEventListener("keydown", onKey);
  document.addEventListener("visibilitychange", onVisibility);
  const resize = new ResizeObserver(() => {
    fit();
    draw();
  });
  resize.observe(canvas);
  fit();
  draw();

  return {
    setActive(on) {
      inView = on;
      if (on) wake();
    },
    dispose() {
      cancelAnimationFrame(raf);
      resize.disconnect();
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerup", onUp);
      canvas.removeEventListener("pointercancel", onUp);
      canvas.removeEventListener("keydown", onKey);
      document.removeEventListener("visibilitychange", onVisibility);
      scene.traverse((o) => {
        if (!(o instanceof THREE.Mesh)) return;
        o.geometry.dispose();
        for (const m of (Array.isArray(o.material) ? o.material : [o.material]) as THREE.MeshStandardMaterial[]) {
          m.map?.dispose();
          m.dispose();
        }
      });
      renderer.dispose();
    },
  };
}
