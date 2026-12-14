import {
  AmbientLight, DirectionalLight, Group, Mesh, MeshStandardMaterial, PerspectiveCamera,
  PMREMGenerator, Scene, WebGLRenderer,
} from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { createProduct, type Product } from "./models";

function disposeModel(model: Group) {
  model.traverse(node => {
    if (node instanceof Mesh) {
      node.geometry.dispose();
      const material: MeshStandardMaterial = node.material;
      material.map?.dispose();
      material.dispose();
    }
  });
}

export function mountStage(canvas: HTMLCanvasElement, kind: Product, interactiveOnly: boolean) {
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "low-power" });
  const scene = new Scene();
  const camera = new PerspectiveCamera(32, 1, .1, 50);
  camera.position.z = 7.45;
  const room = new RoomEnvironment();
  const pmrem = new PMREMGenerator(renderer);
  const environment = pmrem.fromScene(room, .04);
  scene.environment = environment.texture;
  scene.environmentIntensity = .83;
  room.dispose();
  pmrem.dispose();

  function light(color: number, intensity: number, x: number, y: number, z: number) {
    const key = new DirectionalLight(color, intensity);
    key.position.set(x, y, z);
    scene.add(key);
  }

  light(0xffffff, 1.85, -4, 5, 3);
  light(0x3074ff, 5, 3, -1, -2);
  light(0x65eaff, 3, -4, 1, -2);
  scene.add(new AmbientLight(0xc1d9ff, .24));
  const pivot = new Group();
  const model = createProduct(kind);
  pivot.add(model);
  scene.add(pivot);
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let inView = false;
  let frame = 0;
  let last = 0;
  let start = 0;
  let turn = 0;
  let hover = 0;
  let drag = false;
  let dirty = true;
  const interactive = () => interactiveOnly || reduced.matches;

  function draw(time: number) {
    frame = 0;
    if (!inView || document.hidden) return;
    if (time - last >= 1000 / 32 || dirty) {
      last = time;
      const drift = interactive() || drag ? 0 : 1;
      pivot.rotation.y = turn + drift * (hover * .35 + Math.sin(time * .0006) * .085);
      pivot.position.y = drift * Math.sin(time * .0013) * .052;
      pivot.rotation.x = drift * Math.min(.26, window.scrollY / 2200);
      renderer.render(scene, camera);
      canvas.dataset.ready = "true";
      dirty = false;
    }
    if (!interactive() && !drag) frame = requestAnimationFrame(draw);
  }
  function refresh() {
    dirty = true;
    if (!frame && inView && !document.hidden) frame = requestAnimationFrame(draw);
  }
  const size = new ResizeObserver(() => {
    const { clientWidth: w, clientHeight: h } = canvas;
    if (!w || !h) return;
    camera.aspect = w / h;
    camera.position.z = 7.45 / Math.min(1, camera.aspect);
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(devicePixelRatio, w < 500 ? 1.35 : 1.75));
    renderer.setSize(w, h, false);
    refresh();
  });
  size.observe(canvas);
  const visibility = new IntersectionObserver(entries => {
    inView = entries[0].isIntersecting;
    refresh();
  });
  visibility.observe(canvas);
  document.addEventListener("visibilitychange", refresh);
  reduced.addEventListener("change", refresh);
  canvas.onpointerdown = e => {
    if (!e.isPrimary) return;
    drag = true;
    start = e.clientX;
    canvas.setPointerCapture(e.pointerId);
    refresh();
  };
  canvas.onpointermove = e => {
    if (!e.isPrimary) return;
    if (drag) {
      turn += (e.clientX - start) * 6 / canvas.clientWidth;
      start = e.clientX;
      refresh();
    } else hover = e.offsetX / canvas.clientWidth - .5;
  };
  canvas.onlostpointercapture = () => { drag = false; hover = 0; refresh(); };
  canvas.onpointerleave = () => { hover = 0; };
  canvas.onkeydown = event => {
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      turn += event.key === "ArrowLeft" ? -.35 : .35;
      refresh();
    }
  };
  return () => {
    cancelAnimationFrame(frame);
    size.disconnect();
    visibility.disconnect();
    document.removeEventListener("visibilitychange", refresh);
    reduced.removeEventListener("change", refresh);
    canvas.onpointerdown = canvas.onpointermove = canvas.onlostpointercapture = canvas.onpointerleave = null;
    canvas.onkeydown = null;
    disposeModel(model);
    environment.dispose();
    renderer.dispose();
  };
}
