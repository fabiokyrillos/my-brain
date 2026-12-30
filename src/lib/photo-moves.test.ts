// What a finger does to a large photo. Run: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { LARGEST, TAPPED, WHOLE, around, closes, cssOf, cutTo, fitted, held, kindOf, passes, within } from "./photo-moves.ts";

const box = { width: 390, height: 844 };

test("a move is told by its first pixels", () => {
  assert.equal(kindOf(4, 3, false, true), null);
  assert.equal(kindOf(-20, 6, false, true), "side");
  assert.equal(kindOf(5, 20, false, true), "down");
  assert.equal(kindOf(5, -20, false, true), "none");
  // Larger, the finger moves it, and closes it only from its top.
  assert.equal(kindOf(-20, 6, true, true), "pan");
  assert.equal(kindOf(5, 20, true, false), "pan");
  assert.equal(kindOf(5, 20, true, true), "down");
  assert.equal(kindOf(5, -20, true, true), "pan");
});

test("a swipe passes when it goes far, or fast, and not past the ends", () => {
  assert.equal(passes(-200, 0, 390, false, false), 1);
  assert.equal(passes(200, 0, 390, false, false), -1);
  assert.equal(passes(-90, 0, 390, false, false), 0);
  assert.equal(passes(-40, -0.9, 390, false, false), 1);
  assert.equal(passes(-10, -0.9, 390, false, false), 0);
  assert.equal(passes(-200, 0.8, 390, false, false), 0);
  assert.equal(passes(-300, -2, 390, false, true), 0);
  assert.equal(passes(300, 2, 390, true, false), 0);
});

test("one downwards closes when it goes far, or fast, and not when it is given up", () => {
  assert.equal(closes(160, 0), true);
  assert.equal(closes(60, 0), false);
  assert.equal(closes(40, 1), true);
  assert.equal(closes(160, -1), false);
});

test("at an end the photo is held back", () => {
  assert.equal(held(100, true, false), 30);
  assert.equal(held(-100, true, false), -100);
  assert.equal(held(-100, false, true), -30);
});

test("a photo is whole, as large as fits, a small one too", () => {
  assert.deepEqual(fitted({ width: 4000, height: 3000 }, box), { width: 390, height: 292.5 });
  assert.deepEqual(fitted({ width: 20, height: 80 }, box), { width: 211, height: 844 });
  assert.deepEqual(fitted({ width: 0, height: 0 }, box), box);
});

test("it is never moved past its own edge, nor made larger than three times", () => {
  const shown = fitted({ width: 4000, height: 3000 }, box);
  assert.deepEqual(within({ s: 9, x: 5000, y: 5000 }, shown, box), { s: LARGEST, x: 390, y: (292.5 * 3 - 844) / 2 });
  assert.deepEqual(within({ s: 2, x: -5000, y: 300 }, shown, box), { s: 2, x: -195, y: 0 });
  assert.deepEqual(within({ s: 0.4, x: 40, y: 40 }, shown, box), WHOLE);
});

test("the point under the fingers stays under them", () => {
  const z = around(WHOLE, TAPPED, { x: 100, y: -50 });
  assert.deepEqual(z, { s: TAPPED, x: -150, y: 75 });
  // What was at 100 is still there.
  assert.equal(100 * TAPPED + z.x, 100);
  assert.deepEqual(around({ s: 2, x: 10, y: 0 }, 2, { x: 0, y: 0 }, { x: 30, y: 5 }), { s: 2, x: 40, y: 5 });
});

test("a photo that grows begins as its square shows it, wide or tall", () => {
  const square = { x: 20, y: 500, width: 100, height: 100 };
  // 390 x 260, in the middle of a window of 390 x 844: as high as the square, and cut at the sides.
  const wide = cutTo(square, { x: 0, y: 292, width: 390, height: 260 }, 14);
  assert.deepEqual([wide.s * 260, wide.down], [100, 0]);
  assert.ok(Math.abs((390 - 2 * wide.across) * wide.s - 100) < 1e-9 && Math.abs(wide.round * wide.s - 14) < 1e-9);
  assert.deepEqual([wide.x, wide.y], [70 - 195, 550 - 422]);
  const tall = cutTo(square, { x: 45, y: 22, width: 300, height: 800 }, 0);
  assert.deepEqual([tall.s * 300, tall.across, (800 - 2 * tall.down) * tall.s], [100, 0, 100]);
});

test("one that goes back from where the fingers left it counts what already moves it", () => {
  const cut = { s: 0.5, x: 40, y: -20, across: 10, down: 0, round: 4 };
  assert.deepEqual(cssOf(cut), { transform: "translate(40px, -20px) scale(0.5)", clipPath: "inset(0px 10px round 4px)" });
  // Twice its size, and moved by 100 and 60: undone, and then the same.
  assert.deepEqual(cssOf(cut, { across: 5, down: 7 }, { s: 2, x: 100, y: 60 }), { transform: "translate(-30px, -40px) scale(0.25)", clipPath: "inset(7px 15px round 4px)" });
});
