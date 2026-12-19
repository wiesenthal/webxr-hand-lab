import * as T from "three";
import { initial, advance, replay } from "./gestures.js";
const $ = (id) => document.getElementById(id);
const stage = $("stage"),
  status = $("status"),
  enter = $("enter");
const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(46, 1, 0.01, 12);
const renderer = new T.WebGLRenderer({
  alpha: true,
  antialias: true,
  preserveDrawingBuffer: true,
});
renderer.xr.enabled = true;
renderer.xr.setReferenceSpaceType("local-floor");
renderer.setPixelRatio(Math.min(2, devicePixelRatio));
stage.appendChild(renderer.domElement);
camera.position.set(0.35, 1.57, 0.24);
camera.lookAt(0, 1.25, -0.46);
const key = new T.DirectionalLight(0xffedd3, 3);
key.position.set(2, 4, 2);
scene.add(key, new T.HemisphereLight(0xdeeeff, 0x8999d9, 1.6));
const floor = new T.GridHelper(1.2, 20, 0x48718b, 0x2d425b);
floor.position.set(0, 1.1, -0.46);
scene.add(floor);
const mesh = (g, c) =>
  new T.Mesh(g, new T.MeshStandardMaterial({ color: c, roughness: 0.45 }));
const box = mesh(new T.BoxGeometry(0.13, 0.13, 0.13), 0x53cebf);
const mark = mesh(new T.BoxGeometry(0.019, 0.008, 0.1), 0x14345a);
mark.position.set(0.03, 0.066, 0);
box.add(mark);
const dot = mesh(new T.SphereGeometry(0.019, 28, 16), 0xffb557);
dot.position.set(0.03, 0.074, 0.043);
box.add(dot);
scene.add(box);
const cursors = {};
for (const side of ["left", "right"]) {
  cursors[side] = ["thumb", "index"].map(() => {
    const m = mesh(new T.SphereGeometry(0.009, 24, 12), 0xffba63);
    scene.add(m);
    return m;
  });
}
let state = initial(),
  demo = null,
  start = 0,
  session = null,
  lastTick = 0;
function display(joints, action) {
  for (const side of ["left", "right"]) {
    const tips = joints[side];
    cursors[side].forEach((m, i) => {
      m.visible = !!tips;
      if (tips) m.position.fromArray(i ? tips.index : tips.thumb);
    });
  }
  box.position.fromArray(state.center);
  box.rotation.y = state.yaw;
  box.material.color.set(state.held ? 0xff9566 : 0x53cebf);
  const label =
    action + " · " + Math.round((Math.abs(state.yaw) * 180) / Math.PI) + "°";
  if (status.textContent !== label) status.textContent = label;
}
function reset() {
  demo = null;
  state = initial();
  display(replay("turn", 0), "Ready");
}
function run(kind) {
  reset();
  demo = kind;
  start = performance.now();
  lastTick = 0;
}
$("reset").onclick = reset;
$("grab").onclick = () => run("grab");
$("turn").onclick = () => run("turn");
function read(frame) {
  const ref = renderer.xr.getReferenceSpace(),
    out = {};
  if (!ref || !frame.getJointPose) return out;
  for (const source of frame.session.inputSources) {
    if (!source.hand || !["left", "right"].includes(source.handedness))
      continue;
    const point = (name) => {
      const joint = source.hand.get(name);
      const p = joint && frame.getJointPose(joint, ref)?.transform.position;
      return p ? [p.x, p.y, p.z] : null;
    };
    const thumb = point("thumb-tip"),
      index = point("index-finger-tip");
    if (thumb && index) out[source.handedness] = { thumb, index };
  }
  return out;
}
function mode(active) {
  for (const id of ["grab", "turn", "reset"]) $(id).disabled = active;
  enter.disabled = false;
  enter.textContent = active ? "End session" : "Enter VR";
}
if (
  navigator.xr &&
  (await navigator.xr.isSessionSupported("immersive-vr").catch(() => false))
) {
  mode(false);
  enter.onclick = async () => {
    if (session) {
      await session.end();
      return;
    }
    reset();
    enter.disabled = true;
    try {
      session = await navigator.xr.requestSession("immersive-vr", {
        requiredFeatures: ["local-floor", "hand-tracking"],
      });
      session.addEventListener(
        "end",
        () => {
          session = null;
          mode(false);
          reset();
        },
        { once: true },
      );
      await renderer.xr.setSession(session);
      mode(true);
    } catch {
      if (session) await session.end().catch(() => {});
      session = null;
      mode(false);
      status.textContent =
        "Session unavailable. Use replay or enable hand tracking.";
    }
  };
} else enter.textContent = "VR unavailable here";
new ResizeObserver(() => {
  const w = stage.clientWidth,
    h = stage.clientHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}).observe(stage);
reset();
renderer.setAnimationLoop((time, frame) => {
  if (frame && session) {
    const joints = read(frame);
    state = advance(state, joints);
    display(joints, state.action);
  } else if (demo) {
    const tick = Math.min(180, Math.floor((time - start) * 0.06));
    let joints;
    // Subdivide slow frames to preserve the path and the maximum turn step.
    for (; lastTick <= tick; lastTick++) {
      joints = replay(demo, lastTick / 180);
      state = advance(state, joints);
    }
    if (joints) display(joints, state.action);
    if (tick >= 180) {
      display(joints ?? {}, demo === "turn" ? "Turn complete" : "Released");
      demo = null;
    }
  }
  renderer.render(scene, camera);
});
