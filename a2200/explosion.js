import * as THREE from './vendor/three.module.min.js';

const quad = new THREE.PlaneGeometry(11, 7);
const chunk = new THREE.BoxGeometry();

function glowMap(stops) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const radial = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  stops.forEach(([at, color]) => radial.addColorStop(at, color));
  ctx.fillStyle = radial;
  ctx.fillRect(0, 0, 128, 128);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

export function makeExplosion(scene, origin) {
  const burst = new THREE.Group();
  burst.visible = false;
  scene.add(burst);
  const fireMap = glowMap([[0, '#fff6d4'], [.23, '#ffbe54'], [.49, '#ff6e24a8'], [.74, '#e52f1055'], [1, '#35120a00']]);
  const smokeMap = glowMap([[0, '#342e2d'], [.27, '#352f2fe6'], [.62, '#53444088'], [1, '#352b2d00']]);
  const emberMap = glowMap([[0, '#fff5c5'], [.37, '#ffcb6a'], [1, '#ff6a1900']]);
  const scorchMap = glowMap([[0, '#120c0be8'], [.37, '#1e1512ba'], [.73, '#2317154d'], [1, '#20171600']]);
  const scorch = new THREE.Mesh(quad, new THREE.MeshBasicMaterial({
    map: scorchMap, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1
  }));
  scorch.rotation.x = -Math.PI / 2;
  scorch.position.set(origin.x + .24, .025, origin.z - .26);
  burst.add(scorch);

  const flash = new THREE.PointLight('#ff793e', 0, 17, 1.62);
  flash.position.copy(origin);
  burst.add(flash);
  const ring = new THREE.Mesh(new THREE.RingGeometry(.94, 1, 72), new THREE.MeshBasicMaterial({
    color: '#ffc987', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide
  }));
  ring.position.set(origin.x, .045, origin.z);
  ring.rotation.x = -Math.PI / 2;
  burst.add(ring);

  let seed = 72813;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const clouds = [];
  for (const smoky of [false, true]) {
    const count = smoky ? 22 : 26;
    for (let i = 0; i < count; i++) {
      const material = new THREE.SpriteMaterial({
        map: smoky ? smokeMap : fireMap,
        transparent: true, depthWrite: false, toneMapped: false,
        blending: smoky ? THREE.NormalBlending : THREE.AdditiveBlending,
        rotation: random() * Math.PI * 2
      });
      const sprite = new THREE.Sprite(material);
      sprite.renderOrder = smoky ? 1 : 2;
      burst.add(sprite);
      clouds.push({
        sprite, smoky,
        delay: smoky ? .16 + random() * .65 : random() * .40,
        life: smoky ? 3.2 + random() * 2.5 : .99 + random() * .85,
        start: new THREE.Vector3(origin.x + (random() - .33) * 4.6, origin.y + random() * .55, origin.z + (random() - .5) * 1.83),
        drift: new THREE.Vector3((random() - .5) * (smoky ? 2.1 : 6.0), (smoky ? .9 : 1.45) + random() * 2.6,
          (random() - .5) * (smoky ? 1.6 : 4.6)),
        scale: (smoky ? 1.1 : 1.45) + random() * 2.3
      });
    }
  }

  const scrap = ['#b3c1c7', '#25323b', '#398dc0', '#656664', '#f5e6c8'].map(color =>
    new THREE.MeshStandardMaterial({ color, roughness: .67, metalness: .28 })
  );
  const pieces = Array.from({ length: 37 }, (_, i) => {
    const mesh = new THREE.Mesh(chunk, scrap[i % scrap.length]);
    mesh.receiveShadow = true;
    const size = .065 + random() ** 1.6 * .54;
    mesh.scale.set(size * 1.7, size, .028 + size * .27);
    burst.add(mesh);
    const start = new THREE.Vector3(origin.x + (random() - .22) * 2.55, .96 + random() * 1.65, origin.z + (random() - .5) * 1.38);
    const velocity = new THREE.Vector3((random() - .47) * 12, 1.4 + random() * 5.6, (random() - .38) * 9);
    const floor = mesh.scale.z / 2 + .065;
    const landing = (velocity.y + Math.sqrt(velocity.y ** 2 + 20.4 * (start.y - floor))) / 10.2;
    return { mesh, start, velocity, floor, landing, rotation: [random() * 6, random() * 6, random() * 7] };
  });

  const sparks = Array.from({ length: 83 }, () => new THREE.Vector3((random() - .44) * 26, random() * 10,
    (random() - .48) * 19));
  const sparkGeo = new THREE.BufferGeometry();
  const points = new THREE.BufferAttribute(new Float32Array(sparks.length * 3), 3);
  sparkGeo.setAttribute('position', points);
  const embers = new THREE.Points(sparkGeo, new THREE.PointsMaterial({
    size: .18, map: emberMap, transparent: true, opacity: 1, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending
  }));
  embers.frustumCulled = false;
  embers.renderOrder = 3;
  burst.add(embers);

  function render(age) {
    burst.visible = age !== null;
    if (age === null) return;
    flash.intensity = 215 * Math.exp(-age * 7.4);
    ring.visible = age < .81;
    ring.scale.setScalar(.45 + age * 14);
    ring.material.opacity = .65 * Math.max(0, 1 - age / .81);
    scorch.material.opacity = Math.min(1, age * 4);

    for (const cloud of clouds) {
      const t = (age - cloud.delay) / cloud.life;
      const { sprite, smoky } = cloud;
      sprite.visible = t >= 0 && t < 1;
      if (!sprite.visible) continue;
      const size = cloud.scale * (smoky ? .59 + t * 1.35 : .29 + Math.sqrt(t) * 1.58);
      sprite.scale.set(size * 1.18, size, 1);
      sprite.position.copy(cloud.start).addScaledVector(cloud.drift, t * (smoky ? 1.5 : 1));
      sprite.material.opacity = (smoky ? .59 : .92) * Math.min(1, t * 9 + .25) * (1 - t) ** (smoky ? .70 : 1.4);
    }
    for (const { mesh, start, velocity, floor, landing, rotation } of pieces) {
      const t = Math.min(age, landing);
      mesh.position.copy(start).addScaledVector(velocity, t);
      mesh.position.y = Math.max(floor, mesh.position.y - 5.1 * t * t);
      mesh.rotation.set(rotation[0] * t, rotation[1] * t, rotation[2] * t);
    }
    embers.visible = age < 1.09;
    if (embers.visible) {
      embers.material.opacity = (1 - age / 1.09) ** .65;
      sparks.forEach((velocity, index) => points.setXYZ(index,
        origin.x + age * velocity.x, origin.y + age * velocity.y - 10.5 * age ** 2, origin.z + age * velocity.z
      ));
      points.needsUpdate = true;
    }
  }

  return { render };
}
