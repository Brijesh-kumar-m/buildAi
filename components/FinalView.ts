import * as T from "three";
import { type Building, type Room } from "../domain/plan";
import { totalHeight, riseAt } from "../domain/walls";
import { makeBuilding } from "./ModelParts";

// Render a single frame with the geometry used by the walkthrough. No animation
// loop or WebGL context stays open while a contractor compares finishes.
export async function finalView(
  model: Building,
  finish: number,
  side: number,
  room: Room | undefined,
  signal: AbortSignal,
) {
  const mobile = window.matchMedia("(max-width: 760px)").matches;
  const env = await new T.TextureLoader()
    .loadAsync(mobile ? "/garden-light-mobile.webp" : "/garden-light.jpg")
    .catch(() => null);
  if (signal.aborted) {
    env?.dispose();
    return "";
  }
  const scene = new T.Scene();
  const renderer = new T.WebGLRenderer({
    antialias: true,
    preserveDrawingBuffer: true,
  });
  const sun = new T.DirectionalLight(0xffeed4, room ? 2.1 : 2.45);
  try {
    renderer.setSize(1440, 1080, false);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFShadowMap;
    scene.background = new T.Color(0xc4dfea);
    if (env) {
      env.colorSpace = T.SRGBColorSpace;
      env.mapping = T.EquirectangularReflectionMapping;
      scene.background = env;
      scene.backgroundRotation.y = 1.2;
    }
    const { width: w, depth: d } = model.brief;
    const h = totalHeight(model);
    const floor = room
      ? model.floors.findIndex((rows) => rows.includes(room))
      : 0;
    const body = makeBuilding(model, {
      floor,
      outside: !room,
      roomId: room?.id,
      tall: true,
      furniture: true,
      finish,
    });
    scene.add(body);
    body.traverse((mesh) => {
      if (
        mesh instanceof T.InstancedMesh &&
        mesh.userData.surface === "glass"
      ) {
        mesh.material.dispose();
        mesh.material = new T.MeshPhongMaterial({
          envMap: env,
          combine: T.MixOperation,
          reflectivity: 0.37,
          shininess: 85,
          transparent: true,
          opacity: room ? 0.36 : 0.76,
          depthWrite: false,
        });
      }
    });
    const camera = new T.PerspectiveCamera(room ? 70 : 36, 4 / 3, 0.07, 2000);
    const center = new T.Vector3(w / 2, h * 0.48, d / 2);
    if (room) {
      const { x, y: z, w: rw, h: rd, type } = room;
      const lounge = type === "Living" || type === "Lounge";
      const kitchen = type === "Kitchen" || type === "Utility";
      const u =
        type === "Bedroom" ? 0.78 : lounge ? 0.74 : kitchen ? 0.47 : 0.18;
      camera.position.set(x + rw * u, 4.65, z + rd - 0.68);
      camera.lookAt(
        x +
          (lounge
            ? Math.min(5, rw * 0.45)
            : type === "Study"
              ? rw - 0.8
              : rw * 0.5),
        2.85,
        z + (type === "Bedroom" ? 2 : rd * (kitchen ? 0.21 : 0.42)),
      );
      center.set(x + rw * 0.5, 4, z + rd * 0.5);
      const light = new T.PointLight(0xffedd4, 78, 26);
      light.position.set(
        center.x,
        Math.min(8, riseAt(model, floor) - 1.2),
        center.z,
      );
      scene.add(light);
    } else {
      const dir = new T.Vector3(
        side === 0 ? 0.27 : side === 1 ? -1 : 1,
        0,
        side === 0 ? 1 : 0.29,
      ).normalize();
      // Fit each projected corner separately, including long and tapered plots.
      const slope = Math.tan(T.MathUtils.degToRad(camera.fov / 2));
      let distance = 0;
      for (const x of [-w / 2, w / 2])
        for (const z of [-d / 2, d / 2]) {
          const across = Math.abs(x * dir.z - z * dir.x);
          distance = Math.max(
            distance,
            x * dir.x +
              z * dir.z +
              (Math.max((across + 1) / camera.aspect, h * 0.52 + 1) * 1.12) /
                slope,
          );
        }
      camera.position.copy(center).addScaledVector(dir, distance);
      camera.lookAt(center);
      const ground = new T.Mesh(
        new T.PlaneGeometry(w + 200, d + 200),
        new T.MeshLambertMaterial({ color: 0x96a47b }),
      );
      ground.rotation.x = -Math.PI / 2;
      ground.position.set(w / 2, -0.87, d / 2);
      ground.receiveShadow = true;
      scene.add(ground);
      const street = new T.Mesh(
        new T.BoxGeometry(w + 185, 0.27, 6.32),
        new T.MeshLambertMaterial({ color: 0x777f85 }),
      );
      street.position.set(w / 2, -0.678, d + 3.15);
      street.receiveShadow = true;
      scene.add(street);
    }
    scene.add(new T.HemisphereLight(0xfff9f4, 0xd2c5b7, room ? 1.54 : 1.58));
    const span = room
      ? Math.max(room.w, room.h, 12)
      : Math.hypot(w, h, d) * 0.55 + 3;
    sun.target.position.copy(center);
    sun.position
      .copy(center)
      .addScaledVector(new T.Vector3(side === 1 ? -1 : 0.85, 1.48, 1), span);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.normalBias = 0.022;
    sun.shadow.bias = -0.00015;
    Object.assign(sun.shadow.camera, {
      left: -span,
      right: span,
      top: span,
      bottom: -span,
      near: 0.2,
      far: span * 5,
    });
    sun.shadow.camera.updateProjectionMatrix();
    scene.add(sun, sun.target);
    renderer.render(scene, camera);
    return renderer.domElement.toDataURL("image/jpeg", 0.93).split(",")[1];
  } finally {
    scene.traverse((mesh) => {
      if (mesh instanceof T.Mesh) {
        mesh.geometry.dispose();
        for (const material of [mesh.material].flat()) material.dispose();
        if (mesh instanceof T.InstancedMesh) mesh.dispose();
      }
    });
    sun.shadow.dispose();
    env?.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
  }
}
