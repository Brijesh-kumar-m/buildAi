import { useEffect, useRef, useState } from "react";
import { type ReviewData } from "../domain/scope";
export default function Client3D({ d, f }: { d: ReviewData; f: number }) {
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
        s.light(sun === 2, sun === 0);
        s.update({
          outside: out,
          stack,
          floor: f,
          finish: d.finish,
          furniture: true,
          tall: false,
          rooms: d.rooms,
        });
      })
      .catch(() => fail(true));
    return () => {
      closed = true;
      dispose?.();
    };
  }, [stack, sun, out, d, f]);
  return error ? (
    <p>WebGL 2 आवश्यक है · WebGL 2 required</p>
  ) : (
    <div>
      <button
        className="btn"
        onClick={() => {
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
    </div>
  );
}
