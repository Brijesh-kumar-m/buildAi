import { useEffect, useState, type ComponentType, type ReactNode } from "react";

// Only the code is shared across visits. Never cache projects or WebGL scenes.
// A failed chunk request can be retried without a page reload or losing edits.
export function modelLoader<P extends object>(
  request: () => Promise<{ default: ComponentType<P> }>,
) {
  type Module = Awaited<ReturnType<typeof request>>;
  let cached: Module | undefined;
  let pending: Promise<Module> | undefined;
  function load() {
    return (pending ??= request()
      .then((result) => (cached = result))
      .catch((error) => {
        pending = undefined;
        throw error;
      }));
  }

  function Model(props: P & { hi: boolean; preview: ReactNode }) {
    const [module, setModule] = useState<Module | undefined>(cached);
    const [failed, fail] = useState(false);
    const [attempt, retry] = useState(0);
    useEffect(() => {
      if (module) return;
      let active = true;
      load().then(
        (result) => {
          if (active) setModule(result);
        },
        () => {
          if (active) fail(true);
        },
      );
      return () => {
        active = false;
      };
    }, [attempt, module]);

    if (module) return <module.default {...props} />;
    return (
      <div className="panel mFrame">
        {failed ? (
          <div className="mWait" role="alert">
            {props.hi
              ? "3D मॉडल डाउनलोड नहीं हुआ। इंटरनेट जाँचें।"
              : "3D download failed. Check your connection."}
            <button
              className="btn"
              onClick={() => {
                fail(false);
                retry((n) => n + 1);
              }}
            >
              {props.hi ? "फिर कोशिश करें" : "Try again"}
            </button>
          </div>
        ) : (
          <div className="mWait mPreview" role="status">
            {props.preview}
            <span className="loader" aria-hidden="true" />
            {props.hi ? "3D मॉडल खुल रहा है…" : "Opening the 3D model…"}
          </div>
        )}
      </div>
    );
  }
  return { Model, start: () => void load().catch(() => {}) };
}
