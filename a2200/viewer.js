import * as THREE from './vendor/three.module.min.js';
import { buildPress } from './press-model.js?v=3';
import { makeExplosion } from './explosion.js?v=3';

const stations = {
  overview: { x: 1.06, y: 2.37, z: 0, span: 18.65, yaw: 3.36, pitch: .265 },
  unwinder: { x: -5.78, y: 1.12, z: -.14, span: 6.40, yaw: 3.68, pitch: .32 },
  arch: { x: -2.05, y: 1.64, z: -.18, span: 6.42, yaw: 3.67, pitch: .25 },
  coater: { x: 6.54, y: 1.69, z: -.81, span: 5.55, yaw: 3.01, pitch: .21 },
  rewinder: { x: 8.49, y: 1.15, z: -.11, span: 5.65, yaw: 2.72, pitch: .26 },
  ink: { x: 2.29, y: 1.84, z: -.86, span: 3.90, yaw: 3.19, pitch: .15 }
};
const clamp = (n, low, high) => Math.min(high, Math.max(low, n));

export function openViewer(container, onAction) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.10;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  renderer.domElement.setAttribute('aria-hidden', 'true');
  container.append(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#4c5a63');
  scene.fog = new THREE.Fog('#4c5a63', 32, 77);
  const camera = new THREE.PerspectiveCamera(37, 1, .12, 110);

  const ambient = new THREE.HemisphereLight('#e4edf3', '#87847d', 1.59);
  const key = new THREE.DirectionalLight('#fff9f0', 2.65);
  key.position.set(-4, 10, -6.7);
  key.castShadow = true;
  key.shadow.mapSize.set(1536, 1536);
  Object.assign(key.shadow.camera, { left: -12, right: 12, top: 8, bottom: -8, near: .9, far: 35 });
  key.shadow.normalBias = .03;
  key.shadow.bias = -.00035;
  const rim = new THREE.DirectionalLight('#dbeeff', 1.42);
  rim.position.set(4.2, 6.0, 7);
  scene.add(ambient, key, rim);
  const press = buildPress(scene);
  const explosion = makeExplosion(scene, press.ink.impactPoint);
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

  const focus = new THREE.Vector3(stations.overview.x, stations.overview.y, stations.overview.z);
  const aim = new THREE.Vector3();
  const ray = new THREE.Raycaster();
  let pose = stations.overview, yaw = pose.yaw, pitch = pose.pitch;
  let distance = 20, zoom = 1, haveSize = false;
  let yawAt = yaw, pitchAt = pitch;
  const hands = new Map();
  let dragDistance = 0;
  let blastStarted = null;
  let updatedWreckShadow = false;
  const pressView = { atInk: false, bottleHeld: false, blastAge: 0 };

  function select(name) {
    pose = stations[name] ?? stations.overview;
    pressView.atInk = name === 'ink';
    yaw = yawAt + THREE.MathUtils.euclideanModulo(pose.yaw - yawAt + Math.PI, Math.PI * 2) - Math.PI;
    pitch = pose.pitch;
    zoom = 1;
  }

  function fitDistance() {
    const aspect = Math.max(.65, Math.min(camera.aspect, 2.0));
    return pose.span / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov * .5)) * aspect) * 1.15 * zoom;
  }

  function resize() {
    const width = Math.max(1, container.clientWidth), height = Math.max(1, container.clientHeight);
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.65, Math.sqrt(2_000_000 / (width * height))));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    if (!haveSize) {
      distance = fitDistance();
      haveSize = true;
    }
  }

  function separation() {
    const [a, b] = hands.values();
    return b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
  }

  container.addEventListener('pointerdown', event => {
    if (event.button !== 0) return;
    if (!hands.size) dragDistance = 0;
    hands.set(event.pointerId, { x: event.clientX, y: event.clientY });
    container.setPointerCapture(event.pointerId);
    container.focus({ preventScroll: true });
    container.dataset.drag = 'true';
  });
  container.addEventListener('pointermove', event => {
    const last = hands.get(event.pointerId);
    if (!last) return;
    const oldSpan = separation();
    const dx = event.clientX - last.x, dy = event.clientY - last.y;
    last.x = event.clientX;
    last.y = event.clientY;
    dragDistance += Math.hypot(dx, dy);
    if (oldSpan > 10) {
      zoom = clamp(zoom * oldSpan / Math.max(10, separation()), .58, 1.85);
    } else {
      yaw -= dx * .0081;
      pitch = clamp(pitch + dy * .0081, .09, 1.27);
    }
  });
  function endPointer(event) {
    if (!hands.has(event.pointerId)) return;
    if (event.type === 'pointerup' && hands.size === 1 && dragDistance < 5) {
      const bounds = container.getBoundingClientRect();
      ray.setFromCamera(new THREE.Vector2(
        2 * (event.clientX - bounds.left) / bounds.width - 1,
        1 - 2 * (event.clientY - bounds.top) / bounds.height
      ), camera);
      if (blastStarted === null) {
        const targets = [press.guard, press.ink.door];
        if (pressView.atInk) targets.push(pressView.bottleHeld ? press.ink.reservoirs : press.ink.bottle);
        const hit = ray.intersectObjects(targets, true)[0];
        let object = hit?.object;
        while (object && !object.userData.action) object = object.parent;
        if (object) onAction(object.userData.action);
      }
    }
    hands.delete(event.pointerId);
    if (!hands.size) container.dataset.drag = 'false';
  }
  container.addEventListener('pointerup', endPointer);
  container.addEventListener('pointercancel', endPointer);
  container.addEventListener('lostpointercapture', endPointer);
  container.addEventListener('wheel', event => {
    event.preventDefault();
    zoom = clamp(zoom * Math.exp(event.deltaY * .0011), .58, 1.85);
  }, { passive: false });
  container.addEventListener('keydown', event => {
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', '+', '-', '='].includes(event.key)) return;
    event.preventDefault();
    if (event.key === 'ArrowLeft') yaw += .13;
    if (event.key === 'ArrowRight') yaw -= .13;
    if (event.key === 'ArrowUp') pitch = clamp(pitch + .09, .09, 1.27);
    if (event.key === 'ArrowDown') pitch = clamp(pitch - .09, .09, 1.27);
    if (event.key === '+' || event.key === '=') zoom = clamp(zoom * .88, .58, 1.85);
    if (event.key === '-') zoom = clamp(zoom / .88, .58, 1.85);
  });

  resize();
  new ResizeObserver(resize).observe(container);

  return {
    select,
    detonate() {
      blastStarted = performance.now() / 1000;
      select('overview');
      focus.set(pose.x, pose.y, pose.z);
      yawAt = yaw;
      pitchAt = pitch;
      distance = fitDistance();
    },
    resetBlast() {
      blastStarted = null;
      updatedWreckShadow = false;
      renderer.shadowMap.needsUpdate = true;
    },
    render(run, time, dt, bottleHeld) {
      const age = blastStarted === null ? null : Math.max(0, time - blastStarted);
      pressView.blastAge = age ?? 0;
      pressView.bottleHeld = bottleHeld;
      press.update(run, time, dt, pressView);
      explosion.render(age);
      if (age !== null && age > .9 && !updatedWreckShadow) {
        updatedWreckShadow = true;
        renderer.shadowMap.needsUpdate = true;
      }
      aim.set(pose.x, pose.y, pose.z);
      const ease = 1 - Math.exp(-9 * dt);
      focus.lerp(aim, ease);
      yawAt += (yaw - yawAt) * ease;
      pitchAt += (pitch - pitchAt) * ease;
      distance += (fitDistance() - distance) * ease;
      const horizontal = Math.cos(pitchAt) * distance;
      camera.position.set(
        focus.x + Math.sin(yawAt) * horizontal,
        focus.y + Math.sin(pitchAt) * distance,
        focus.z + Math.cos(yawAt) * horizontal
      );
      if (age !== null && age < 1.06 && !reducedMotion.matches) {
        const shake = .27 * Math.exp(-age * 4);
        camera.position.x += Math.sin(age * 44) * shake;
        camera.position.y += Math.cos(age * 33) * shake;
      }
      camera.lookAt(focus);
      renderer.render(scene, camera);
    }
  };
}
