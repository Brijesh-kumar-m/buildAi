import { useRef, useState, type RefObject } from "react";
import type { createScene } from "./ModelScene";
import type { Building } from "../domain/plan";
import {riseAt} from "../domain/walls";
import { stairFrame, stairPair } from "../domain/stair";
type Scene = NonNullable<ReturnType<typeof createScene>>;
export function StairTour({
  scene,
  model,
  floor,
  hi,
  arrive,
}: {
  scene: RefObject<Scene | null>;
  model: Building;
  floor: number;
  hi: boolean;
  arrive: (to: number, id: string) => void;
}) {
  const [fraction, progress] = useState(-1),
    [paused, set] = useState(false),
    [to, target] = useState(0);
  const trip = useRef<ReturnType<Scene["climb"]>>(undefined);
  const l = (en: string, h: string) => (hi ? h : en);
  if (model.floors.length < 2) return null;
  const choices = [floor + 1, floor - 1].filter((i) =>
    stairPair(model, floor, i),
  );
  if (!choices.length)
    return (
      <small>
        {l(
          "Align stairwells on adjacent floors first.",
          "पहले दोनों मंज़िलों की सीढ़ी एक ही जगह और माप में रखें।",
        )}
      </small>
    );
  const count=model.brief.site?.steps??18;
  function start(dest: number) {
    const controller = scene.current?.climb(dest, progress, (id) => {
      progress(-1);
      arrive(dest, id);
    });
    if (!controller) return;
    trip.current = controller;
    set(controller.paused);
    target(dest);
  }
  return (
    <div
      className="crewButtons stairTour"
      style={{
        padding: "8px",
        display: "flex",
        gap: 8,
        flexWrap: "wrap",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      {fraction < 0 ? (
        choices.map((i) => (
          <button
            type="button"
            key={i}
            className="btn"
            onClick={() => start(i)}
          >
            {i > floor
              ? l("↑ Climb stairs", "↑ सीढ़ी चढ़ें")
              : l("↓ Go downstairs", "↓ सीढ़ी उतरें")}
          </button>
        ))
      ) : (
        <>
          <b>
            {floor === 0 ? "G" : floor} → {to === 0 ? "G" : to}
          </b>
          <input
            type="range"
            aria-label={l("Stair position", "सीढ़ी पर जगह")}
            min={0}
            max={1000}
            value={Math.round(fraction * 1000)}
            style={{ width: 115 }}
            onChange={(e) => {
              trip.current?.pause(true);
              set(true);
              trip.current?.seek(Number(e.target.value) / 1000);
            }}
          />
          <button
            type="button"
            className="btn"
            onClick={() => {
              trip.current?.pause(!paused);
              set(!paused);
            }}
          >
            {paused ? l("Continue", "आगे चलें") : l("Pause", "रोकें")}
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => trip.current?.cancel()}
          >
            {l("Cancel", "वापस")}
          </button>
        </>
      )}
      {fraction < 0 && choices.map(dest=>{const step=stairFrame(stairPair(model,floor,dest)!.start,riseAt(model,Math.min(floor,dest)),count);return (
        <small key={dest} style={{ width: "100%", textAlign: "center" }}>
          {dest>floor?"↑ ":"↓ "}{count}{l(" steps · tread ", " पायदान · पैर रखने की जगह ")}
          {(step.run * 12).toFixed(1)}
          {l(" in · rise ", " इंच · ऊँचाई ")}
          {(step.riser * 12).toFixed(1)}
          {l(
            " in. Verify on site with an engineer.",
            " इंच। साइट पर इंजीनियर से माप जाँचें।",
          )}
        </small>
      )})}
    </div>
  );
}
