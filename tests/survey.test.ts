import test from "node:test";
import assert from "node:assert/strict";
import { validParcel, importSite, plotArea, contains } from "../domain/parcel";
import { cadFloor } from "../domain/drafting";
import {
  box,
  geometry,
  fromProject,
  buildingSchema,
  briefSchema,
  type Building,
} from "../domain/plan";
import { fingerprint } from "../domain/choices";
import { candidates } from "../domain/layout";
import { examples } from "../server/demo";
import { exitYaw, stairPose, stairPair, stairFrame } from "../domain/stair";
import { canWalk } from "../domain/study";
import { levelHeight, wallParts } from "../domain/walls";
const base = fromProject(examples().projects[0]);
const points = (pairs: number[][]) => pairs.map(([x, y]) => ({ x, y }));
const plot = {
  ...base,
  width: 45,
  depth: 60,
  boundary: points([
    [0, 0],
    [30, 0],
    [30, 20],
    [45, 20],
    [45, 60],
    [0, 60],
  ]),
};
test("Parcel rejects crossing, backtracking, duplicate and out-of-bounds corners", () => {
  for (const boundary of [
    points([
      [0, 0],
      [30, 50],
      [0, 45],
      [45, 0],
    ]),
    points([
      [0, 0],
      [30, 0],
      [15, 0],
      [30, 50],
      [0, 50],
    ]),
    points([
      [0, 0],
      [30, 0],
      [30, 0],
      [30, 50],
      [0, 50],
    ]),
    points([
      [0, 0],
      [46, 0],
      [30, 50],
      [0, 50],
    ]),
  ]) {
    assert.equal(validParcel({ ...plot, boundary }), false);
    assert.equal(briefSchema.safeParse({ ...plot, boundary }).success, false);
  }
});
test("Concave and sloping lots: the entire selected footprint stays inside, even at narrow notches", () => {
  assert.equal(plotArea(plot.boundary), 2400);
  for (const boundary of [
    plot.boundary,
    plot.boundary.slice().reverse(),
    points([
      [5, 0],
      [45, 5],
      [40, 60],
      [0, 60],
    ]),
    points([
      [0, 0],
      [45, 0],
      [45, 60],
      [21, 60],
      [21, 25],
      [20, 25],
      [20, 60],
      [0, 60],
    ]),
    points([
      [0, 0],
      [45, 60],
      [0, 60],
    ]),
  ]) {
    const b = {
      ...plot,
      boundary,
      left: 0.75,
      right: 0.6,
      rear: 0.5,
      front: 1,
    };
    const r = box(b);
    assert.ok(r.w >= 14 && r.h >= 18);
    for (let i = 0; i <= 100; i++)
      for (let j = 0; j <= 100; j++)
        assert.ok(
          contains(boundary, r.x + (r.w * i) / 100, r.y + (r.h * j) / 100),
        );
  }
});
test("DXF SITE loop and measured drawings round trip; CAD annotations affect approval versions", () => {
  const m = candidates(plot)[0];
  assert.ok(m);
  assert.equal(geometry(m), "");
  const next: Building = {
    ...m,
    lines: [
      { floor: 0, layer: "MEASURE", a: { x: 5, y: 1 }, b: { x: 8, y: 5 } },
    ],
  };
  const encoded = cadFloor(next, 0);
  assert.ok(encoded.includes("5 ft"));
  assert.deepEqual(importSite(encoded).boundary, plot.boundary);
  assert.throws(() => importSite(encoded.replace("SITE\r\n10", "BAD\r\n10")));
  assert.notEqual(fingerprint(next), fingerprint(m));
  assert.deepEqual(buildingSchema.parse(next).lines, next.lines);
  assert.equal(
    geometry({ ...next, lines: [{ ...next.lines![0], floor: 3 }] }),
    "BOUND",
  );
});
test("Stair ascent and descent meet at both landings, reverse exactly, and require aligned storeys", () => {
  const m = candidates({ ...base, floors: 2, stairs: true })[0];
  const r = stairPair(m, 0, 1)!.start;
  const { x, z, d, w } = stairFrame(r);
  let height = 0;
  for (let n = 0; n <= 240; n++) {
    const a = stairPose(r, n / 240),
      b = stairPose(r, 1 - n / 240, true);
    for (const k of ["x", "height", "z"] as const)
      assert.ok(Math.abs(a[k] - b[k]) < 1e-8);
    assert.ok(a.height + 1e-8 >= height && a.height - height < 0.1);
    assert.ok(a.x > x && a.x < x + w && a.z > z && a.z < z + d + 1.8);
    if (Math.abs(a.x - x - w / 2) < 0.25) assert.ok(a.z < z + 2.2);
    height = a.height;
  }
  assert.equal(stairPose(r, 0.5).height, levelHeight / 2);
  assert.equal(height, levelHeight);
  assert.equal(stairPair(m, 0, 2), undefined);
  m.floors[1].find((q) => q.type === "Stairs")!.x += 1;
  assert.equal(stairPair(m, 0, 1), undefined);
});

test("At the turn, the camera looks toward the next flight and down at the steps", () => {
  const m = candidates({ ...base, floors: 2, stairs: true })[0];
  const r = stairPair(m, 0, 1)!.start;
  for (const down of [true, false]) {
    const pose = stairPose(r, 0.4, down);
    assert.ok(pose.pitch < -0.8);
    assert.ok(pose.yaw * (down ? 1 : -1) > 0.8);
    assert.ok(Math.abs(stairPose(r, 1, down).pitch + 0.2) < 0.001);
  }
});

test("All sample landings are reachable and face an actual doorway on arrival", () => {
  let count = 0;
  for (const site of examples().projects) {
    for (const m of candidates(fromProject(site))) {
      if (m.floors.length < 2) continue;
      for (const [f, rooms] of m.floors.entries()) {
        const stairs = rooms.find((r) => r.type === "Stairs")!;
        const { x, z, d, w, landing } = stairFrame(stairs);
        assert.ok(stairs.landing);
        assert.equal(canWalk(m, f, x + w / 4, z + 2), false);
        for (const part of wallParts(m, f)) {
          if (part.kind !== "door") continue;
          if (part.alongX && part.x > stairs.x && part.x < stairs.x + stairs.w)
            assert.notEqual(part.z, stairs.y);
          if (
            !part.alongX &&
            (part.x === stairs.x || part.x === stairs.x + stairs.w) &&
            part.z > stairs.y &&
            part.z < stairs.y + stairs.h
          ) {
            assert.ok(part.z - part.length / 2 >= z + d - 0.001);
            assert.ok(part.z + part.length / 2 <= z + d + landing + 0.15);
          }
        }
        const down = f === 0;
        const yaw = exitYaw(m, f, down);
        assert.ok(yaw !== undefined);
        const pose = stairPose(stairs, 1, down, yaw);
        let escaped = false;
        for (let i = 0; i < 160; i++) {
          const px = pose.x - Math.sin(pose.yaw) * i * 0.15,
            pz = pose.z - Math.cos(pose.yaw) * i * 0.15;
          if (!canWalk(m, f, px, pz)) break;
          if (
            px < stairs.x - 0.5 ||
            px > stairs.x + stairs.w + 0.5 ||
            pz > stairs.y + stairs.h + 0.5
          ) {
            escaped = true;
            break;
          }
        }
        assert.ok(escaped, site.name + " " + f);
        count++;
      }
    }
  }
  assert.ok(count >= 16);
});
