import { test } from "node:test";
import { strict as assert } from "node:assert";
import { examples } from "../server/demo";
import { candidates } from "../domain/layout";
import {
  fromProject,
  openings,
  fmt,
  horizontal,
  endX,
  endY,
} from "../domain/plan";
import { wallParts, levelHeight } from "../domain/walls";
import { makeBuilding, type Hit } from "../components/ModelParts";
import { InstancedMesh, Matrix4, Box3 } from "three";
import { resize } from "../domain/edit";

const model = candidates(fromProject(examples().projects[0]))[0];
test("3D shares 2D opening positions and leaves every doorway unobstructed on both faces", () => {
  for (const [f, rooms] of model.floors.entries()) {
    const parts = wallParts(model, f),
      access = openings(model.brief, rooms, f);
    for (const room of rooms) {
      const a = access.result.get(room.id)!;
      for (const kind of ["door", "window"] as const) {
        const gap = a[kind];
        if (!gap || gap.gate) continue;
        const along = horizontal(gap.side);
        const coord =
          gap.side === "left"
            ? room.x
            : gap.side === "right"
              ? endX(room)
              : gap.side === "top"
                ? room.y
                : endY(room);
        const start = fmt((along ? room.x : room.y) + gap.start),
          end = fmt(start + gap.size);
        const touching = parts.filter(
          (w) =>
            w.alongX === along &&
            (along ? w.z : w.x) === coord &&
            fmt((along ? w.x : w.z) + w.length / 2) > start &&
            fmt((along ? w.x : w.z) - w.length / 2) < end,
        );
        if (gap.open) {
          assert.equal(touching.length, 0);
          continue;
        }
        assert.ok(touching.every((w) => w.kind === kind));
        assert.equal(fmt(touching.reduce((s, w) => s + w.length, 0)), gap.size);
      }
    }
  }
});
test("Cutaway selects the matching floor, omits hidden furniture, and follows 2D edits", () => {
  const bedroom = model.floors[0].find((r) => r.type === "Bedroom")!;
  const edited = resize(model, 0, bedroom.id, 12, 12);
  for (const [floor, outside, furniture] of [
    [0, false, true],
    [1, false, false],
    [0, true, true],
  ] as const) {
    const g = makeBuilding(edited, {
      floor,
      outside,
      furniture,
      tall: false,
      finish: 1,
    });
    const hits: Hit[] = [];
    let resized = false;
    for (const o of g.children) {
      assert.ok(o instanceof InstancedMesh);
      const m = new Matrix4();
      for (let i = 0; i < o.count; i++) {
        o.getMatrixAt(i, m);
        assert.ok(m.elements.every(Number.isFinite));
        const h = o.userData.hits[i];
        if (!h) continue;
        hits.push(h);
        if (
          h.floor === 0 &&
          h.part === "floor" &&
          h.id === bedroom.id &&
          m.elements[0] === 12 &&
          m.elements[10] === 12
        )
          resized = true;
      }
    }
    if (floor === 0) assert.ok(resized);
    assert.equal(
      hits.some((h) => h.part === "furniture"),
      furniture,
    );
    if (outside) {
      assert.ok(hits.some((h) => h.part === "roof"));
      assert.ok(
        new Box3().setFromObject(g).max.y > levelHeight * edited.floors.length,
      );
    } else {
      assert.ok(hits.every((h) => h.floor === floor && h.part !== "roof"));
      for (const r of edited.floors[floor])
        assert.ok(hits.some((h) => h.id === r.id));
    }
  }
});
