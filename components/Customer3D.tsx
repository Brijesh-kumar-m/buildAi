import {RouteTour} from "./RouteTour";
import { StairTour } from "./StairTour";
import type { createScene } from "./ModelScene";
import { useEffect, useRef, useState } from "react";
import { type ReviewData } from "../domain/scope";
export default function Client3D({
  d,
  f,
  level,
  hi,
}: {
  d: ReviewData;
  f: number;
  level: (f: number) => void;
  hi: boolean;
}) {
  const scene = useRef<ReturnType<typeof createScene>>(null);
  const [landing, land] = useState<{ floor: number; id: string }>();
  const roomId = landing?.floor === f ? landing.id : undefined;
  const [activeKey, loaded] = useState<string>();
  const drawingKey = JSON.stringify([d.model, d.finish, d.rooms]);
  const ready = activeKey === drawingKey;
  const ref = useRef<HTMLCanvasElement>(null);
  const [error, fail] = useState(false),
    [out, show] = useState(true),
    [stack, separate] = useState(false),
    [sun, time] = useState(1);
  useEffect(() => {
    let closed = false,
      dispose: (() => void) | undefined;
    import("./ModelScene")
      .then(({ createScene }) => {
        if (closed || !ref.current) return;
        const s = createScene(
          ref.current,
          d.model,
          () => {},
          () => {},
        );
        if (!s) return fail(true);
        dispose = s.dispose;
        scene.current = s;
        loaded(drawingKey);
      })
      .catch(() => fail(true));
    return () => {
      closed = true;
      scene.current = null;
      dispose?.();
    };
  }, [drawingKey]);
  // Reuse the renderer for the same drawing, including across light changes.
  useEffect(() => {
    if (ready) scene.current?.light(sun === 2, sun === 0);
  }, [ready, drawingKey, sun]);
  useEffect(() => {
    if (!ready) return;
    scene.current?.update({
      outside: out,
      stack,
      floor: f,
      finish: d.finish,
      furniture: true,
      tall: !!roomId,
      roomId,
      rooms: d.rooms,
    });
  }, [ready, drawingKey, stack, out, f, roomId]);
  return error ? (
    <p>WebGL 2 आवश्यक है · WebGL 2 required</p>
  ) : (
    <div>
      <button
        className="btn"
        onClick={() => {
          land(undefined);
          show(!out);
          separate(false);
        }}
      >
        {out ? "अंदर देखें · Inside" : "बाहर देखें · Exterior"}
      </button>
      {d.model.floors.length > 1 && (
        <button
          className="btn"
          aria-pressed={stack}
          onClick={() => {
            land(undefined);
            separate(!stack);
            show(false);
          }}
        >
          {stack ? "एक मंज़िल · Single" : "सभी मंज़िलें · All floors"}
        </button>
      )}
      <div className="mLights">
        {["सुबह", "दिन", "शाम"].map((x, i) => (
          <button key={x} aria-pressed={i === sun} onClick={() => time(i)}>
            {x}
          </button>
        ))}
      </div>
      <small>
        रोशनी का अंदाज़ा{stack ? " · समझने के लिए मंज़िलों का अंतर बढ़ाया है" : ""}
      </small>
      <div className="mFrame">
        <canvas ref={ref} />
      </div>
      {ready && (
        <StairTour
          key={f + "-" + sun + out + stack + drawingKey}
          scene={scene}
          floor={f}
          model={d.model}
          hi={hi}
          arrive={(dest, id) => {
            show(false);
            separate(false);
            land({ floor: dest, id });
            level(dest);
          }}
        />
      )}
      {ready&&<RouteTour key={"walk-"+f+roomId+drawingKey} scene={scene} m={d.model} f={f} hi={hi} inside={!!roomId} enter={()=>{const r=d.model.floors[f].find(r=>r.type==="Living"||r.type==="Lounge")??d.model.floors[f][0];show(false);separate(false);land({floor:f,id:r.id})}}/>}
      {roomId && (
        <div className="crewButtons">
          <button className="btn" onClick={() => scene.current?.walk(1)}>
            ↑ {hi ? "आगे" : "Forward"}
          </button>
          <button className="btn" onClick={() => scene.current?.walk(-1)}>
            ↓ {hi ? "पीछे" : "Back"}
          </button>
          <button className="btn" onClick={() => land(undefined)}>
            {hi ? "ऊपर से देखें" : "Floor view"}
          </button>
        </div>
      )}
    </div>
  );
}
