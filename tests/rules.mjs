import test from "node:test";
import assert from "node:assert/strict";
import { initial, hand, advance, replay } from "../gestures.js";
test("pinch thresholds and loss of tracking", () => {
  const testGap = (x, prev) => hand([0, 0, 0], [x, 0, 0], prev);
  assert.equal(testGap(0.026).pinch, false);
  assert.equal(testGap(0.026, testGap(0.019)).pinch, true);
  assert.equal(testGap(0.036, testGap(0.019)).pinch, false);
  assert.equal(hand([0, 0, 0], null), null);
  assert.equal(advance(advance(initial(), replay("grab", 0.3)), {}).held, null);
});
test("a pinch in empty space cannot move the block", () => {
  const s = initial();
  const { right } = replay("turn", 0.2);
  assert.deepEqual(advance(s, { right }).center, s.center);
  assert.equal(advance(s, { right }).held, null);
});
test("a grab moves the block and releases", () => {
  let s = initial();
  for (let i = 0; i <= 180; i++) s = advance(s, replay("grab", i / 180));
  assert.equal(s.held, null);
  assert.ok(Math.abs(s.center[0] - 0.15) < 1e-6);
});
test("two hand sweep rotates without translating, rejecting large jumps", () => {
  let s = initial();
  const start = s.center;
  for (let i = 0; i <= 180; i++) s = advance(s, replay("turn", i / 180));
  assert.ok(Math.abs(s.yaw + Math.PI / 3) < 1e-6);
  assert.deepEqual(s.center, start);
  assert.equal(
    advance(advance(initial(), replay("turn", 0.2)), replay("turn", 0.8)).yaw,
    0,
  );
});
