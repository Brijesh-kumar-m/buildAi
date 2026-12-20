import { test } from "node:test";
import { strict as assert } from "node:assert";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { examples } from "../server/demo";
import { of, today } from "../domain/model";
import {
  prayerChecks,
  prayerConflict,
  prayerGap,
  directions,
  fromProject,
  geometry,
  review,
  openings,
  buildingSchema,
  readBrief,
  box,
  area,
  fmt,
  dimensions,
} from "../domain/plan";
import { moveWall, resize, swap, splitRoom, patchRoom } from "../domain/edit";
import { prayerDirection } from "../domain/vastu";
import { candidates, sameLayout, terraceOption } from "../domain/layout";
process.env.BUILDAI_DATA = mkdtempSync(join(tmpdir(), "buildai-2d-"));
const projects = examples().projects;
const base = fromProject(projects[0]);
const sample = {
  ...base,
  width: 20,
  depth: 50,
  beds: 2,
  baths: 2,
  pooja: false,
};
test("All four sample sites and the 20 × 50 ft G+1 home produce varied, connected plans", () => {
  for (const brief of [
    ...projects.map(fromProject),
    sample,
    { ...base, left: 1, right: 2, rear: 2.5, front: 3.5 },
    {
      ...base,
      width: 25,
      depth: 42,
      kitchen: true,
      dining: true,
      parking: false,
      store: true,
    },
  ]) {
    const results = candidates(brief);
    assert.equal(results.length, 3, JSON.stringify(brief));
    assert.equal(new Set(results.map((m) => JSON.stringify(m.floors))).size, 3);
    for (const m of results) {
      assert.ok(buildingSchema.safeParse(m).success);
      assert.equal(m.floors.length, brief.floors);
      assert.equal(
        m.floors.flat().filter((r) => r.type === "Bedroom").length,
        brief.beds,
      );
      assert.equal(
        m.floors.flat().filter((r) => r.type === "Bath").length,
        brief.baths,
      );
      assert.deepEqual(review(m), []);
      assert.equal(geometry(m), "");
      for (const [i, floor] of m.floors.entries()) {
        const graph = openings(brief, floor, i);
        assert.equal(graph.seen.size, floor.length);
        const b = box(brief);
        assert.equal(
          fmt(floor.reduce((s, r) => s + r.w * r.h, 0)),
          fmt(b.w * b.h),
        );
        assert.ok(area(floor) <= b.w * b.h + 0.01);
        for (const room of floor) {
          const door = graph.result.get(room.id)?.door;
          if (door)
            assert.ok(
              door.start >= 0 &&
                door.start + door.size <=
                  (["top", "bottom"].includes(door.side) ? room.w : room.h),
            );
        }
      }
    }
  }
});
test("Unit conversion, Hindi and Hinglish requirements and unsupported geometry", () => {
  assert.equal(
    fromProject({ ...projects[0], unit: "m", width: 9.144 }).width,
    30,
  );
  assert.equal(
    fromProject({ ...projects[0], unit: "yd", width: 10 }).width,
    30,
  );
  assert.deepEqual(readBrief("२० बाय ५०, G+1, २ बेडरूम, २ बाथरूम, उत्तर, पार्किंग"), {
    width: 20,
    depth: 50,
    floors: 2,
    beds: 2,
    baths: 2,
    stairs: true,
    road: "North",
    parking: true,
  });
  assert.deepEqual(dimensions("Master bedroom 12 by 12 karo"), [12, 12]);
  assert.equal(readBrief("2 BHK, no parking, east").parking, false);
  assert.equal(candidates({ ...sample, width: 10 }).length, 0);
  assert.equal(
    candidates({ ...sample, width: 20, left: 6, right: 7 }).length,
    0,
  );
  assert.equal(candidates({ ...sample, beds: 12, baths: 12 }).length, 0);
});
test("Edits reflow neighbors, preserve the source and flag conflicts and missing access", () => {
  const original = candidates(base)[0];
  const r = original.floors[0].find((r) => r.type === "Bedroom")!;
  const updated = resize(original, 0, r.id, 12, 12);
  assert.equal(geometry(updated), "");
  assert.equal(updated.floors[0].find((x) => x.id === r.id)!.w, 12);
  assert.equal(updated.floors[0].find((x) => x.id === r.id)!.h, 12);
  assert.deepEqual(review(updated), []);
  assert.notDeepEqual(updated, original);
  assert.ok(geometry(moveWall(original, 0, r.id, "left", -100)));
  assert.equal(
    geometry(patchRoom(original, 0, r.id, { w: r.w + 1 })),
    "OVERLAP",
  );
  const split = splitRoom(original, 0, r.id, "Study", "y", "new");
  assert.equal(geometry(split), "");
  assert.ok(review(split).length);
  assert.equal(geometry(swap(split, 0, r.id, "new")), "");
  const missing = patchRoom(
    original,
    0,
    original.floors[0].find((x) => x.type === "Living")!.id,
    { type: "Study" },
  );
  assert.ok(review(missing).some((x) => x.key === "front"));
});
test("Plan revisions are append-only, project-scoped, server validated and included in snapshots", async () => {
  const { auth, mutate, snapshot } = await import("../server/db");
  const credentials = {
    name: "Owner",
    org: "Studio",
    email: "one@example.test",
    password: "example-secret-91",
  };
  const s = auth("register", credentials).session,
    b = auth("register", { ...credentials, email: "two@example.test" }).session;
  const pid = mutate(s, {
    version: 0,
    action: "project",
    data: { name: "Home", width: 20, length: 50 },
    client: { name: "Sunil" },
  });
  const model = candidates(sample)[0];
  const data = {
    name: "Plan",
    model,
    date: today(),
    locked: true,
    revision: 300,
  };
  const input = {
    action: "save",
    kind: "plan",
    projectId: pid,
    version: 1,
    data,
  };
  const invalid = structuredClone(model);
  const bath = invalid.floors[0].find((r) => r.type === "Bath")!;
  const neighbour = invalid.floors[0].find(
    (r) =>
      r.type !== "Bath" &&
      (r.y + r.h === bath.y || r.y === bath.y + bath.h) &&
      r.x < bath.x + bath.w &&
      r.x + r.w > bath.x,
  )!;
  neighbour.type = "Pooja";
  assert.ok(prayerConflict(invalid));
  assert.throws(
    () =>
      mutate(s, { ...input, data: { ...data, locked: false, model: invalid } }),
    /PLAN/,
  );
  const first = mutate(s, input);
  assert.throws(() => mutate(b, { ...input, version: 0 }), /MISSING/);
  assert.throws(() => mutate(s, { ...input, id: first, version: 2 }), /PLAN/);
  const bad = patchRoom(model, 0, model.floors[0][0].id, { w: 20 });
  assert.throws(
    () => mutate(s, { ...input, version: 2, data: { ...data, model: bad } }),
    /PLAN/,
  );
  const second = mutate(s, {
    ...input,
    version: 2,
    data: { ...data, parentId: first, locked: false },
  });
  const plans = of(snapshot(s).projects[0], "plan");
  assert.equal(plans.length, 2);
  assert.equal(plans[0].id, second);
  assert.equal(plans[0].revision, 2);
  assert.equal(plans[0].parentId, first);
  assert.equal(plans[1].revision, 1);
  assert.equal(plans[1].locked, true);
  assert.equal(snapshot(b).projects.length, 0);
});

import { wallParts } from "../domain/walls";
test("Compact layouts share circulation while retaining private bedrooms, daylight and required rooms", () => {
  for (const brief of [base, sample]) {
    const [a, b, c] = candidates(brief);
    const passage = (m: typeof a) =>
      m.floors[0]
        .filter((r) => r.type === "Passage")
        .reduce((sum, r) => sum + r.w * r.h, 0);
    const partitions = (m: typeof a) =>
      wallParts(m, 0)
        .filter((w) => !w.outside && w.kind === "solid")
        .reduce((sum, w) => sum + w.length, 0);
    assert.ok(passage(a) < passage(c));
    assert.ok(partitions(a) < partitions(c));
    assert.ok(a.floors[0].find((r) => r.type === "Kitchen")?.flow);
    assert.ok(!b.floors[0].find((r) => r.type === "Kitchen")?.flow);
    assert.ok(!c.floors.flat().some((r) => r.flow));
    for (const [f, rooms] of a.floors.entries()) {
      const access = openings(brief, rooms, f);
      for (const r of rooms.filter((r) => r.type === "Bedroom")) {
        assert.ok(access.result.get(r.id)?.window);
        const door = access.result.get(r.id)?.door;
        assert.ok(door && !door.open);
      }
    }
  }
  assert.ok(
    candidates({ ...base, store: true })[0].floors[0].some(
      (r) => r.type === "Store",
    ),
  );
});

test("A narrow two-level 15 × 40 ft home fits without a parking bay", () => {
  const options = candidates({
    ...base,
    width: 15,
    depth: 40,
    parking: false,
    beds: 2,
    baths: 2,
  });
  assert.ok(options.length >= 2);
  for (const m of options) {
    assert.equal(geometry(m), "");
    assert.deepEqual(review(m), []);
    assert.equal(m.floors.flat().filter((r) => r.type === "Bedroom").length, 2);
    assert.ok(m.floors[0].some((r) => r.type === "Dining" && r.flow));
  }
});

test("Pooja clearance blocks a shared wall, corner, small gap and a bathroom on another level", () => {
  const m = candidates(base)[0];
  const p = {
    id: "prayer",
    name: "",
    type: "Pooja" as const,
    x: 0,
    y: 0,
    w: 5,
    h: 5,
  };
  const bath = { ...p, type: "Bath" as const, id: "wc" };
  for (const [x, y, blocked] of [
    [5, 0, true],
    [5, 5, true],
    [8, 8, true],
    [9.99, 0, true],
    [10, 0, false],
    [8, 9, false],
  ] as const) {
    const edit = { ...m, floors: [[p, { ...bath, x, y }], []] };
    assert.equal(prayerConflict(edit), blocked);
    assert.equal(
      review(edit).some((i) => i.key === "prayerGap"),
      blocked,
    );
  }
  for (const floors of [
    [[p], [{ ...bath, x: 4.99 }]],
    [[bath], [p]],
  ]) {
    assert.ok(review({ ...m, floors }).some((i) => i.key === "prayerStack"));
  }
  assert.equal(
    prayerConflict({ ...m, floors: [[p], [{ ...bath, x: 6 }]] }),
    false,
  );
  assert.equal(readBrief("mandir").pooja, true);
  assert.equal(readBrief("मंदिर").pooja, true);
});
test("Two or more safe choices for all eight road directions, with no guess for an unknown road", () => {
  for (const road of directions) {
    const brief = { ...base, road };
    const options = candidates(brief);
    assert.ok(options.length >= 2, road);
    for (const m of options) {
      const checks = prayerChecks(m);
      assert.equal(checks.length, 1);
      assert.ok((checks[0].gap ?? Infinity) >= prayerGap);
      assert.equal(checks[0].stacked, false);
      assert.deepEqual(review(m), []);
    }
    assert.equal(
      prayerDirection(brief, { x: 13, y: 40, w: 4, h: 4 }),
      road === "Unspecified" ? undefined : road,
    );
  }
  assert.equal(
    prayerDirection({ ...base, road: "North" }, { x: 0, y: 36, w: 4, h: 4 }),
    "North East",
  );
  assert.equal(
    prayerDirection({ ...base, road: "South" }, { x: 26, y: 10, w: 4, h: 4 }),
    "North East",
  );
  assert.ok(
    candidates(base).some(
      (m) => prayerDirection(base, prayerChecks(m)[0].room) === "North East",
    ),
  );
});

test("G+2 uses an independent top layout without moving stairs or wet rooms", () => {
  for (const [width, depth, beds] of [
    [20, 50, 2],
    [30, 40, 2],
    [25, 50, 3],
  ]) {
    const options = candidates({
      ...sample,
      width,
      depth,
      floors: 3,
      beds,
      baths: beds,
      stairs: true,
    });
    assert.ok(options.length >= 2);
    for (const m of options) {
      const [ground, middle, top] = m.floors;
      assert.ok(top.length);
      assert.equal(sameLayout(middle, top), false);
      assert.deepEqual(review(m), []);
      assert.equal(geometry(m), "");
      const repeated = {
        ...m,
        floors: [ground, middle, middle.map((r) => ({ ...r, id: "T" + r.id }))],
      };
      const alternative = terraceOption(repeated)!;
      assert.ok(alternative);
      assert.ok(sameLayout(repeated.floors[2], middle));
      assert.equal(alternative.floors[1], middle);
      for (const r of repeated.floors[2].filter(
        (r) => r.type === "Stairs" || r.type === "Bath",
      ))
        assert.equal(
          alternative.floors[2].find((x) => x.id === r.id),
          r,
        );
    }
  }
});

test("Each handle moves one edge of one room on one floor, even on a long passage", () => {
  const m = candidates({ ...sample, floors: 3, stairs: true })[0];
  const original = structuredClone(m);
  const f = 2;
  for (const r of m.floors[f])
    for (const side of ["left", "right", "top", "bottom"] as const) {
      const d = side === "left" || side === "top" ? 0.25 : -0.25;
      const next = moveWall(m, f, r.id, side, d);
      const room = next.floors[f].find((x) => x.id === r.id)!;
      assert.equal(room.x, r.x + (side === "left" ? d : 0));
      assert.equal(room.y, r.y + (side === "top" ? d : 0));
      assert.equal(
        room.w,
        fmt(r.w - (side === "left" || side === "right" ? 0.25 : 0)),
      );
      assert.equal(
        room.h,
        fmt(r.h - (side === "top" || side === "bottom" ? 0.25 : 0)),
      );
      for (const [i, rows] of m.floors.entries())
        for (const [j, old] of rows.entries())
          if (i !== f || old !== r) assert.equal(next.floors[i][j], old);
    }
  assert.deepEqual(m, original);
});
