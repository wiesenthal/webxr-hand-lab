// All measurements are in metres. A 15 mm dead band prevents rapid toggling.
export const closeDistance = 0.02,
  openDistance = 0.035;
export function hand(thumb, index, previous) {
  if (
    ![thumb, index].every(
      (p) => Array.isArray(p) && p.length === 3 && p.every(Number.isFinite),
    )
  )
    return null;
  const gap = Math.hypot(...index.map((v, i) => v - thumb[i]));
  return {
    at: index.map((v, i) => (v + thumb[i]) * 0.5),
    pinch: gap < (previous?.pinch ? openDistance : closeDistance),
  };
}
export function initial() {
  return {
    left: null,
    right: null,
    held: null,
    offset: null,
    center: [0, 1.25, -0.46],
    yaw: 0,
    action: "Ready",
  };
}
const distance = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));
const bearing = (l, r) => Math.atan2(r.at[2] - l.at[2], r.at[0] - l.at[0]);
export function advance(s, joints) {
  const left = hand(joints.left?.thumb, joints.left?.index, s.left);
  const right = hand(joints.right?.thumb, joints.right?.index, s.right);
  const next = { ...s, left, right, action: "Open" };
  if (s.held) {
    const held = next[s.held];
    if (!held?.pinch)
      return { ...next, held: null, offset: null, action: "Released" };
    next.center = held.at.map((v, i) => v + s.offset[i]);
    next.action = "Grabbed";
    return next;
  }
  if (left?.pinch && right?.pinch) {
    if (
      s.left?.pinch &&
      s.right?.pinch &&
      distance(left.at, right.at) > 0.06 &&
      distance(s.left.at, s.right.at) > 0.06
    ) {
      const delta = bearing(left, right) - bearing(s.left, s.right);
      const wrapped = Math.atan2(Math.sin(delta), Math.cos(delta));
      if (Math.abs(wrapped) <= 0.3) next.yaw -= wrapped;
    }
    next.action = "Turning";
    return next;
  }
  for (const side of ["right", "left"]) {
    const current = next[side];
    if (!current?.pinch) continue;
    next.action = "Pinching";
    if (!s[side]?.pinch && distance(current.at, s.center) < 0.095) {
      next.held = side;
      next.offset = s.center.map((v, i) => v - current.at[i]);
      next.action = "Grabbed";
    }
  }
  return next;
}
export function replay(kind, t) {
  const at = ([x, y, z], closed) => {
    const half = closed ? 0.006 : 0.025;
    return { thumb: [x - half, y, z], index: [x + half, y, z] };
  };
  const closed = t >= 0.12 && t < 0.9;
  const progress = Math.max(0, Math.min(1, (t - 0.2) / 0.6));
  const f = (1 - Math.cos(Math.PI * progress)) / 2;
  if (kind === "grab")
    return { right: at([0.15 * f, 1.25 + 0.09 * f, -0.46], closed) };
  const a = (f * Math.PI) / 3,
    x = 0.21 * Math.cos(a),
    z = 0.21 * Math.sin(a);
  return {
    left: at([-x, 1.25, -0.46 - z], closed),
    right: at([x, 1.25, -0.46 + z], closed),
  };
}
