import { exitYaw, stairPair, stairPose } from "../domain/stair";
import { canWalk } from "../domain/study";
import * as T from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { type Building, directions } from "../domain/plan";
import { baseAt,riseAt,totalHeight } from "../domain/walls";
import { makeBuilding, stackGap, type Settings, type Hit } from "./ModelParts";

export type View = "angle" | "front" | "side" | "top";
export function createScene(
  canvas: HTMLCanvasElement,
  model: Building,
  select: (h?: Hit) => void,
  change: () => void,
) {
  const gl = canvas.getContext("webgl2", {
    antialias: true,
    alpha: true,
    preserveDrawingBuffer: true,
  });
  if (!gl) return null;
  const renderer = new T.WebGLRenderer({
    canvas,
    context: gl,
    alpha: true,
    antialias: true,
    preserveDrawingBuffer: true,
  });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  const scene = new T.Scene(),
    cam = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 2200);
  const eye = new T.PerspectiveCamera(68, 1, 0.05, 1400);
  const ceilingLight = new T.PointLight(0xfff2db, 31, 30, 1.8);
  ceilingLight.visible = false;
  scene.add(ceilingLight);
  let inside = false;
  let flightFrame = 0,
    travelling = false,
    arrival: { id: string; down: boolean } | undefined;
  let resetTrip: (() => void) | undefined;
  function enterRoom() {
    if (!options) return;
    const r = model.floors[options.floor].find((r) => r.id === options?.roomId);
    if (!r) return;
    const { x, y: z, w, h: d, type } = r;
    const bedroom = type === "Bedroom";
    const lounge = type === "Living" || type === "Lounge";
    const kitchen = type === "Kitchen" || type === "Utility";
    const study = type === "Study";
    const u = bedroom
      ? 0.78
      : lounge
        ? 0.74
        : kitchen
          ? 0.47
          : study
            ? 0.15
            : 0.2;
    eye.position.set(x + w * u, 4.65, z + d - 0.68);
    eye.rotation.order = "YXZ";
    eye.lookAt(
      x + (lounge ? Math.min(5, w * 0.45) : study ? w - 0.8 : w * 0.5),
      2.75,
      z + (bedroom ? 2 : d * (kitchen ? 0.21 : 0.42)),
    );
    if (type === "Stairs") {
      const down = arrival?.id === r.id ? arrival.down : !options.floor;
      const pose = stairPose(r, 1, down, exitYaw(model, options.floor, down));
      eye.position.set(pose.x, 4.65, pose.z);
      eye.rotation.set(pose.pitch, pose.yaw, 0, "YXZ");
    }
    arrival = undefined;
    eye.fov = eye.aspect < 1 ? 87 : 68;
    eye.updateProjectionMatrix();
    ceilingLight.position.set(x + w * 0.49, 6.86, z + d * 0.5);
    draw();
  }
  const controls = new OrbitControls(cam, canvas);
  controls.enableDamping = false;
  controls.maxPolarAngle = Math.PI / 2 - 0.009;
  controls.minZoom = 0.48;
  controls.maxZoom = 9;
  controls.zoomSpeed = 1.28;
  controls.rotateSpeed = 0.7;
  const { width: W, depth: D } = model.brief,
    S = Math.max(40, W, D, totalHeight(model));
  const ambient = new T.HemisphereLight(0xfff9f2, 0xe1d6c6, 1.87);
  const sun = new T.DirectionalLight(0xfff3dd, 1.92);
  sun.target.position.set(W / 2, 0, D / 2);
  sun.castShadow = true;
  const quality = window.innerWidth < 670 ? 1024 : 1536;
  sun.shadow.mapSize.set(quality, quality);
  Object.assign(sun.shadow.camera, {
    left: -S,
    right: S,
    top: S,
    bottom: -S,
    near: 0.2,
    far: S * 6,
  });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias = -0.00016;
  sun.shadow.normalBias = 0.035;
  const fill = new T.DirectionalLight(0xd5ecff, 0.52);
  fill.position.set(3, 4, -3);
  const shadow = new T.Mesh(
    new T.PlaneGeometry(S * 6, S * 6),
    new T.ShadowMaterial({ opacity: 0.17, color: 0x484138 }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.set(W / 2, -0.87, D / 2);
  shadow.receiveShadow = true;
  const overlay = new T.Mesh(
    new T.BoxGeometry(),
    new T.MeshBasicMaterial({
      color: 0xff812c,
      transparent: true,
      depthWrite: false,
      opacity: 0.24,
    }),
  );
  const line = new T.LineSegments(
    new T.EdgesGeometry(overlay.geometry),
    new T.LineBasicMaterial({ color: 0xe65b12 }),
  );
  overlay.add(line);
  overlay.visible = false;
  scene.add(ambient, sun, sun.target, fill, shadow, overlay);
  let group: T.Group | undefined,
    mode: View = "angle",
    userView = false,
    options: Settings | undefined;
  let frame = 0,
    closed = false;
  const draw = () => {
    if (frame || closed || renderer.xr.isPresenting) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      renderer.render(scene, inside ? eye : cam);
    });
  };
  let fitting = false;
  function handle() {
    if (!fitting && !userView) {
      userView = true;
      change();
    }
    draw();
  }
  controls.addEventListener("change", handle);
  function fit(view: View) {
    if (!options) return;
    if (inside) {
      if (travelling) return;
      enterRoom();
      return;
    }
    mode = view;
    fitting = true;
    const out = options.outside,
      high = options.stack
        ? (model.floors.length - 1) * stackGap(model) + 5
        : out
          ? totalHeight(model)
          : options.tall
            ? riseAt(model,options.floor)
            : 5;
    const target = new T.Vector3(W / 2, high / 2, (D + (out ? 4 : 0)) / 2);
    const tilt = options.stack ? 0.455 : out ? 0.48 : 1.035,
      yaw = out ? -0.592 : -0.56;
    const dir =
      view === "angle"
        ? new T.Vector3(
            Math.sin(yaw) * Math.cos(tilt),
            Math.sin(tilt),
            Math.cos(yaw) * Math.cos(tilt),
          )
        : view === "front"
          ? new T.Vector3(0, 0.017, 1)
          : view === "side"
            ? new T.Vector3(1, 0.017, 0)
            : new T.Vector3(0, 1, 0.00001);
    cam.position.copy(target).addScaledVector(dir, S * 3);
    cam.lookAt(target);
    cam.updateMatrixWorld();
    let a = 0,
      b = 0;
    for (const x of [-0.5, W + 0.5])
      for (const z of [-0.5, D + (out ? 5 : 0.5)])
        for (const y of [-0.85, high]) {
          const q = new T.Vector3(x, y, z).applyMatrix4(cam.matrixWorldInverse);
          a = Math.max(a, Math.abs(q.x));
          b = Math.max(b, Math.abs(q.y));
        }
    const aspect = canvas.clientWidth / Math.max(canvas.clientHeight, 1);
    const margin = canvas.clientWidth < 540 ? 1.17 : 1.16;
    const extent = Math.max(a / aspect, b) * margin;
    cam.top = extent;
    cam.bottom = -extent;
    cam.right = extent * aspect;
    cam.left = -cam.right;
    cam.zoom = 1;
    cam.updateProjectionMatrix();
    controls.target.copy(target);
    controls.update();
    userView = false;
    fitting = false;
    draw();
  }
  const viewport = new T.Vector2();
  function resize() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h) return;
    const ratio = Math.min(
      window.devicePixelRatio || 1,
      options?.flight === undefined ? 1.8 : 1,
    );
    // ResizeObserver also fires on mount. Allocate the drawing buffer once.
    renderer.getSize(viewport);
    if (viewport.x !== w || viewport.y !== h || renderer.getPixelRatio() !== ratio)
      renderer.setDrawingBufferSize(w, h, ratio);
    eye.aspect = w / h;
    eye.updateProjectionMatrix();
    if (inside) {
      draw();
      return;
    }
    if (!userView) fit(mode);
    else {
      cam.right = (cam.top * w) / h;
      cam.left = -cam.right;
      cam.updateProjectionMatrix();
      draw();
    }
  }
  const watcher = new ResizeObserver(resize);
  watcher.observe(canvas);
  function free() {
    if (!group) return;
    scene.remove(group);
    for (const child of group.children) {
      const mesh = child as T.InstancedMesh;
      mesh.geometry.dispose();
      (mesh.material as T.Material).dispose();
      mesh.dispose();
    }
  }
  function update(settings: Settings) {
    if (travelling) {
      cancelAnimationFrame(flightFrame);
      travelling = false;
      resetTrip?.();
      resetTrip = undefined;
    }

    const refit =
      !options ||
      options.floor !== settings.floor ||
      options.flight !== settings.flight ||
      options.stack !== settings.stack ||
      options.roomId !== settings.roomId ||
      options.outside !== settings.outside ||
      options.tall !== settings.tall;
    const changedFlight = options?.flight !== settings.flight;
    options = settings;
    inside = !!settings.roomId;
    controls.enabled = !inside;
    ceilingLight.visible = inside;
    start = undefined;
    free();
    group = makeBuilding(model, settings);
    scene.add(group);
    renderer.shadowMap.needsUpdate = true;
    if (changedFlight) resize();
    if (refit) fit("angle");
    draw();
  }
  function light(sunset: boolean, morning = false) {
    ceilingLight.color.set(sunset ? 0xffce8d : 0xfff4de);
    ceilingLight.intensity = sunset ? 41 : 31;
    sun.color.set(sunset ? 0xffb978 : 0xfff4e4);
    sun.intensity = sunset ? 2.32 : 1.95;
    ambient.intensity = sunset ? 1.47 : 1.92;
    ambient.color.set(sunset ? 0xffe4de : 0xfffcfa);
    // +Z is the road. Compare approximate eastern, southern and western illumination.
    const azimuth = morning ? 90 : sunset ? 270 : 180;
    const road = directions.indexOf(model.brief.road);
    const theta = (((road ? (road - 1) * 45 : 180) - azimuth) * Math.PI) / 180;
    sun.position.set(
      W / 2 + S * 1.8 * Math.sin(theta),
      S * (sunset ? 0.94 : morning ? 1.27 : 3.15),
      D / 2 + S * 1.8 * Math.cos(theta),
    );
    if (morning) {
      sun.color.set(0xffe2b9);
      ambient.color.set(0xe1edff);
    }
    renderer.shadowMap.needsUpdate = true;
    draw();
  }
  function highlight(hit?: Hit) {
    const r = hit && model.floors[hit.floor].find((r) => r.id === hit.id);
    overlay.visible = !inside && !!r;
    if (r && hit && options) {
      const h = options.outside || options.tall ? riseAt(model,hit.floor) : 4;
      overlay.position.set(
        r.x + r.w / 2,
        h / 2 +
          (options.stack
            ? hit.floor * stackGap(model)
            : options.outside
              ? baseAt(model,hit.floor)
              : 0),
        r.y + r.h / 2,
      );
      overlay.scale.set(r.w + 0.48, h + 0.16, r.h + 0.48);
    }
    draw();
  }
  const ray = new T.Raycaster();
  let start: { x: number; y: number; id: number } | undefined;
  function down(e: PointerEvent) {
    if (inside && e.isPrimary) canvas.setPointerCapture(e.pointerId);
    start =
      e.button === 0 && e.isPrimary
        ? { x: e.clientX, y: e.clientY, id: e.pointerId }
        : undefined;
  }
  function move(e: PointerEvent) {
    if (travelling || !inside || !start || e.pointerId !== start.id) return;
    eye.rotation.y += (e.clientX - start.x) * 0.005;
    eye.rotation.x = T.MathUtils.clamp(
      eye.rotation.x + (e.clientY - start.y) * 0.005,
      -1.38,
      1.38,
    );
    start.x = e.clientX;
    start.y = e.clientY;
    draw();
  }
  function wheel(e: WheelEvent) {
    if (!inside) return;
    e.preventDefault();
    zoom(Math.exp(-e.deltaY * 0.001));
  }
  function up(e: PointerEvent) {
    if (inside) {
      start = undefined;
      return;
    }
    if (
      !group ||
      !start ||
      e.pointerId !== start.id ||
      Math.hypot(e.clientX - start.x, e.clientY - start.y) > 5
    )
      return;
    start = undefined;
    const r = canvas.getBoundingClientRect();
    ray.setFromCamera(
      new T.Vector2(
        ((e.clientX - r.x) / r.width) * 2 - 1,
        1 - ((e.clientY - r.y) / r.height) * 2,
      ),
      cam,
    );
    const hit = ray.intersectObjects(group.children, false)[0];
    select(
      hit && hit.instanceId != null
        ? hit.object.userData.hits[hit.instanceId]
        : undefined,
    );
  }
  canvas.addEventListener("pointerdown", down);
  canvas.addEventListener("pointerup", up);
  canvas.addEventListener("pointermove", move);
  canvas.addEventListener("pointercancel", up);
  canvas.addEventListener("wheel", wheel, { passive: false });
  function zoom(factor: number) {
    if (travelling) return;
    if (inside) {
      eye.fov = T.MathUtils.clamp(eye.fov / factor, 35, 105);
      eye.updateProjectionMatrix();
      draw();
      return;
    }
    cam.zoom = T.MathUtils.clamp(
      cam.zoom * factor,
      controls.minZoom,
      controls.maxZoom,
    );
    cam.updateProjectionMatrix();
    draw();
  }
  function walk(step: number) {
    if (travelling || !inside || !options) return;
    const v = eye.getWorldDirection(new T.Vector3());
    v.y = 0;
    v.normalize().multiplyScalar(step / 12);
    for (let n = 0; n < 12; n++) {
      const next = eye.position.clone().add(v);
      if (!canWalk(model, options.floor, next.x, next.z)) break;
      eye.position.copy(next);
    }
    draw();
  }
  function keyWalk(e: KeyboardEvent) {
    if (
      travelling ||
      !inside ||
      (e.target instanceof HTMLElement &&
        e.target.closest("input,select,textarea,dialog"))
    )
      return;
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.key)) {
      e.preventDefault();
      if (e.key === "ArrowUp" || e.key === "ArrowDown")
        walk(e.key === "ArrowUp" ? 0.6 : -0.6);
      else {
        eye.rotation.y += e.key === "ArrowLeft" ? 0.12 : -0.12;
        draw();
      }
    }
  }
  window.addEventListener("keydown", keyWalk);
  function pan(on: boolean) {
    controls.mouseButtons.LEFT = on ? T.MOUSE.PAN : T.MOUSE.ROTATE;
    controls.touches.ONE = on ? T.TOUCH.PAN : T.TOUCH.ROTATE;
  }
  function reference(evening: boolean) {
    const hidden = overlay.visible;
    try {
      overlay.visible = false;
      renderer.render(scene, inside ? eye : cam);
      const out = document.createElement("canvas");
      const ratio = canvas.width / canvas.height;
      const w = (out.width = ratio > 1.15 ? 512 : ratio < 0.87 ? 384 : 448);
      const h = (out.height = ratio > 1.15 ? 384 : ratio < 0.87 ? 512 : 448);
      const g = out.getContext("2d")!;
      g.fillStyle = evening ? "#efcdab" : "#d1e6f0";
      g.fillRect(0, 0, w, h);
      const scale = inside
        ? Math.max(w / canvas.width, h / canvas.height)
        : Math.min(w / canvas.width, h / canvas.height);
      const dx = canvas.width * scale,
        dy = canvas.height * scale;
      g.drawImage(canvas, (w - dx) / 2, (h - dy) / 2, dx, dy);
      return out.toDataURL("image/png").split(",")[1];
    } finally {
      overlay.visible = hidden;
      draw();
    }
  }
  function snapshot(title: string, subtitle: string, bg: string, pixels=1920) {
    const result = document.createElement("canvas");
    const w = (result.width = Math.round(Math.min(pixels,gl!.getParameter(gl!.MAX_RENDERBUFFER_SIZE))*Math.min(1,canvas.width/canvas.height))),
      h = Math.round((w * canvas.height) / canvas.width),
      pad = Math.round(w * 0.044);
    result.height = h + pad * 3;
    const c = result.getContext("2d")!;
    c.fillStyle = bg;
    c.fillRect(0, 0, w, result.height);
    const size = new T.Vector2();
    renderer.getSize(size);
    const ratio = renderer.getPixelRatio();
    try {
      renderer.setPixelRatio(1);
      renderer.setSize(w, h, false);
      renderer.render(scene, inside ? eye : cam);
      if(renderer.getContext().isContextLost()||canvas.width!==w||canvas.height!==h)throw Error("Render");
      c.drawImage(canvas, 0, 0, w, h);
    } finally {
      renderer.setPixelRatio(ratio);
      renderer.setSize(size.x, size.y, false);
      draw();
    }
    c.fillStyle = "#ffffff";
    c.fillRect(0, h, w, pad * 3);
    c.fillStyle = "#223344";
    c.font = "bold " + Math.floor(pad * 0.56) + "px sans-serif";
    c.fillText(title, pad, h + 1.28 * pad, w - pad * 2);
    c.fillStyle = "#56636c";
    c.font = Math.floor(pad * 0.41) + "px sans-serif";
    c.fillText(subtitle, pad, h + 2.11 * pad, w - pad * 2);
    const link = document.createElement("a");
    link.download = "BuildAI-3D.png";
    link.href = result.toDataURL("image/png");
    link.click();
  }
  resize();
  function climb(
    to: number,
    progress: (n: number) => void,
    done: (id: string) => void,
  ) {
    if (!options || travelling) return;
    const initial = options,
      from = initial.floor,
      pair = stairPair(model, from, to);
    if (!pair) return;
    const landingId = pair.end.id;
    const down = from > to,
      exit = exitYaw(model, to, down);
    update({
      ...initial,
      stack: false,
      tall: true,
      outside: false,
      flight: Math.min(from, to),
      roomId: pair.start.id,
    });
    travelling = true;
    resetTrip = () => progress(-1);
    overlay.visible = false;
    const pose = (n: number) => {
      const p = stairPose(pair.start,n,down,exit,riseAt(model,Math.min(from,to)),model.brief.site?.steps);
      eye.position.set(p.x, p.height + 4.65, p.z);
      eye.rotation.set(p.pitch, p.yaw, 0, "YXZ");
      ceilingLight.position.copy(eye.position);
      ceilingLight.position.y += 1.85;
      draw();
    };
    let last = 0,
      n = 0,
      paused = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    function seek(q: number) {
      n = Math.max(0, Math.min(q, 1));
      pose(n);
      progress(n);
      if (n >= 1) {
        travelling = false;
        cancelAnimationFrame(flightFrame);
        resetTrip = undefined;
        arrival = { id: landingId, down };
        update({
          ...initial,
          outside: false,
          stack: false,
          tall: true,
          roomId: landingId,
          floor: to,
        });
        done(landingId);
      }
    }
    function tick(now: number) {
      if (!travelling || closed || paused) return;
      seek(n + (last ? Math.min(450, now - last) : 0) / 7200);
      last = now;
      if (travelling) flightFrame = requestAnimationFrame(tick);
    }
    seek(0);
    if (!paused) flightFrame = requestAnimationFrame(tick);
    return {
      paused,
      seek(q: number) {
        if (travelling) seek(q);
      },
      pause(value: boolean) {
        paused = value;
        cancelAnimationFrame(flightFrame);
        last = 0;
        if (!value && travelling) flightFrame = requestAnimationFrame(tick);
      },
      cancel() {
        if (travelling) update(initial);
      },
    };
  }
  function follow(x:number,z:number,yaw:number){
    if(!inside||!options||travelling||closed||renderer.xr.isPresenting||!canWalk(model,options.floor,x,z))return false;
    eye.position.set(x,4.65,z);
    eye.rotation.set(-.12,yaw,0,"YXZ");
    ceilingLight.position.set(x,6.7,z);
    draw();return true;
  }
  let session:XRSession|undefined;
  async function immerse(ar:boolean){
    if(!navigator.xr||closed||travelling||!group||session||(!inside&&!ar))throw Error("XR");
    const active=await navigator.xr.requestSession(ar?"immersive-ar":"immersive-vr",{requiredFeatures:ar?[]:["local-floor"]});
    if(closed||!group){await active.end();return}
    session=active;
    const room=new T.Scene(),camera=new T.PerspectiveCamera(64,1,.01,300);
    const copy=group.clone();
    const scale=ar ? .3048/50 : .3048;
    copy.scale.setScalar(scale);
    if(ar)copy.position.set(-W*scale/2,-.27,-.65-D*scale/2);
    else{
      copy.rotation.y=-eye.rotation.y;
      copy.position.set(-eye.position.x*scale,0,-eye.position.z*scale).applyAxisAngle(new T.Vector3(0,1,0),copy.rotation.y);
    }
    room.add(copy,new T.HemisphereLight(0xfff9f2,0xe1d6c6,2.4));
    const key=new T.DirectionalLight(0xfff4dd,1.8);
    key.position.set(-2,5,3);
    room.add(key);
    if(!ar)room.background=new T.Color(0xcddfea);
    active.addEventListener("end",()=>{
      session=undefined;renderer.setAnimationLoop(null);renderer.xr.enabled=false;
      copy.children.forEach(child=>(child as T.InstancedMesh).dispose());
      if(!closed){resize();draw()}
    },{once:true});
    try{
      renderer.xr.enabled=true;
      renderer.xr.setReferenceSpaceType(ar?"local":"local-floor");
      await renderer.xr.setSession(active);
      renderer.setAnimationLoop(()=>{if(!closed)renderer.render(room,camera)});
    }catch(e){await active.end();throw e}
  }
  function dispose() {
    renderer.setAnimationLoop(null);void session?.end().catch(()=>{});
    travelling = false;
    cancelAnimationFrame(flightFrame);
    window.removeEventListener("keydown", keyWalk);
    closed = true;
    watcher.disconnect();
    cancelAnimationFrame(frame);
    canvas.removeEventListener("pointerdown", down);
    canvas.removeEventListener("pointerup", up);
    canvas.removeEventListener("pointercancel", up);
    canvas.removeEventListener("pointermove", move);
    canvas.removeEventListener("wheel", wheel);
    controls.removeEventListener("change", handle);
    controls.dispose();
    free();
    for (const o of [shadow, overlay, line]) {
      o.geometry.dispose();
      o.material.dispose();
    }
    sun.shadow.dispose();
    renderer.dispose();
  }
  return {
    climb, follow, immerse,canvas,
    walk,
    update,
    light,
    highlight,
    pan,
    zoom,
    fit,
    reference,
    snapshot,
    dispose,
  };
}
