import * as THREE from './vendor/three.module.min.js';

const gray = (color, roughness = .55, metalness = .20) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
const boxGeometry = new THREE.BoxGeometry();
const cylinderGeometry = new THREE.CylinderGeometry(1, 1, 1, 40);
const roundRing = new THREE.TorusGeometry(.10, .014, 8, 32);

function texture(width, height, paint) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  paint(canvas.getContext('2d'), width, height);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

function makeMaterials() {
  const foil = texture(256, 64, (ctx, w, h) => {
    ctx.fillStyle = '#c6c9cc';
    ctx.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 2) {
      const value = Math.round(192 + 29 * Math.sin(x * 1.3) * Math.cos(x * .27));
      ctx.fillStyle = `rgb(${value}, ${value + 3}, ${value + 5})`;
      ctx.fillRect(x, 0, 2, h);
    }
    for (const x of [0, 64, 128, 192]) {
      ctx.fillStyle = '#a1a5aa';
      ctx.fillRect(x, 0, 2, h);
      ctx.fillStyle = '#e8ebed';
      ctx.fillRect(x + 2, 0, 1, h);
    }
  });
  foil.wrapS = THREE.RepeatWrapping;
  foil.repeat.x = 2;
  return {
    white: gray('#d5d7d6', .37, .18),
    trim: gray('#a8aeb1', .43, .30),
    charcoal: gray('#25292d', .55, .20),
    shell: new THREE.MeshPhysicalMaterial({ color: '#17191c', roughness: .22, metalness: .34, clearcoat: .85, clearcoatRoughness: .14 }),
    frame: gray('#31363d', .60, .25),
    slate: gray('#484d53', .52, .22),
    winder: gray('#6b767d', .49, .25),
    rail: gray('#8f9da9', .30, .67),
    foil: new THREE.MeshStandardMaterial({ map: foil, roughness: .38, metalness: .71 }),
    rubber: gray('#22262a', .89, .05),
    blue: gray('#147eca', .34, .29),
    whitePaper: gray('#fff8ed', .91, 0),
    kraft: gray('#b4956d', .92, 0),
    wood: gray('#a78355', .82, .02),
    stop: gray('#d24236', .46, .10),
    darkGlass: new THREE.MeshStandardMaterial({
      color: '#94acb5', roughness: .19, metalness: .12, transparent: true, opacity: .21, depthWrite: false, side: THREE.DoubleSide
    })
  };
}

function part(parent, geometry, material, x, y, z, shadow = true) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.castShadow = shadow;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function box(parent, material, x, y, z, w, h, d, shadow = true) {
  const mesh = part(parent, boxGeometry, material, x, y, z, shadow);
  mesh.scale.set(w, h, d);
  return mesh;
}

function cylinder(parent, material, x, y, z, radius, length, axis = 'z', shadow = true) {
  const mesh = part(parent, cylinderGeometry, material, x, y, z, shadow);
  mesh.scale.set(radius, length, radius);
  if (axis === 'z') mesh.rotation.x = Math.PI / 2;
  if (axis === 'x') mesh.rotation.z = Math.PI / 2;
  return mesh;
}

function plate(parent, x, y, z, width, height, lines, { backdrop = '', color = '#eef4f6', back = false } = {}) {
  const map = texture(680, 160, (ctx, w, h) => {
    if (backdrop) {
      ctx.fillStyle = backdrop;
      ctx.fillRect(0, 0, w, h);
    }
    ctx.fillStyle = color;
    ctx.textBaseline = 'middle';
    ctx.font = '600 58px system-ui';
    ctx.fillText(lines[0], 16, lines.length > 1 ? 66 : 84, w - 32);
    if (lines[1]) {
      ctx.font = '500 27px system-ui';
      ctx.fillText(lines[1], 18, 125, w - 36);
    }
  });
  const ink = new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false });
  const plaque = part(parent, new THREE.PlaneGeometry(width, height), ink, x, y, z, false);
  if (back) plaque.rotation.y = Math.PI;
  return plaque;
}

function addInkCabinet(parent, m, x) {
  const bay = new THREE.Group();
  bay.position.set(x, .03, 0);
  bay.rotation.y = Math.PI;
  bay.scale.set(.72, 1.24, 1.07);
  parent.add(bay);
  const frame = new THREE.Group();
  bay.add(frame);
  box(frame, m.charcoal, 0, .135, 0, 1.57, .27, 2.05);
  box(frame, m.white, 0, 1.35, -.94, 1.53, 2.15, .12);
  for (const side of [-1, 1]) box(frame, m.white, .709 * side, 1.35, 0, .112, 2.15, 1.87);
  for (const y of [.31, 2.39]) box(frame, m.white, 0, y, 0, 1.53, .085, 1.98);
  box(frame, m.frame, 0, 1.34, -.41, 1.31, 1.96, .09, false);
  box(frame, m.trim, 0, .66, .17, 1.31, .075, 1.13, false);
  box(frame, m.trim, 0, 1.46, .17, 1.31, .075, 1.13, false);
  box(frame, m.blue, 0, 2.18, .81, 1.25, .027, .045, false);

  const reservoirs = new THREE.Group();
  reservoirs.userData.action = 'pour';
  frame.add(reservoirs);
  for (const [i, [name, color]] of [['C', '#25a9db'], ['M', '#d9338c'], ['Y', '#ebc252'], ['K', '#424c57']].entries()) {
    const x = (i - 1.5) * .30;
    box(reservoirs, gray(color, .38, .06), x, .94, .62, .24, .47, .32, false);
    cylinder(reservoirs, m.charcoal, x, 1.206, .63, .067, .067, 'y', false);
    plate(reservoirs, x, .96, .784, .16, .096, [name], { backdrop: '#1b2836' });
  }
  plate(frame, 0, .707, .746, 1.20, .105, ['INK'], { color: '#1a2933' });

  const bottle = new THREE.Group();
  bottle.userData.action = 'bottle';
  frame.add(bottle);
  cylinder(bottle, gray('#e1eadf', .54, .04), 0, .199, 0, .136, .39, 'y');
  cylinder(bottle, m.trim, 0, .399, 0, .090, .030, 'y', false);
  cylinder(bottle, gray('#c78938', .52, .04), 0, .443, 0, .092, .076, 'y', false);
  plate(bottle, 0, .236, .138, .234, .167, ['IMAGING', 'AGENT'], { backdrop: '#c78039', color: '#14212b' });

  const door = new THREE.Group();
  door.position.set(-.735, 1.35, .993);
  door.userData.action = 'ink';
  frame.add(door);
  box(door, m.white, .728, .005, 0, 1.49, 2.11, .064);
  plate(door, .728, .77, .035, 1.07, .11, ['INK DELIVERY'], { color: '#3c4447' });
  box(door, m.charcoal, 1.315, -.025, .038, .052, .37, .028, false);

  const wreck = new THREE.Group();
  wreck.visible = false;
  bay.add(wreck);
  box(wreck, m.charcoal, 0, .16, 0, 1.58, .29, 2.01);
  const scorched = gray('#212329', .86, .18);
  const back = box(wreck, scorched, -.15, .84, -.77, 1.53, 1.38, .11);
  back.rotation.x = -.30;
  const bentSide = box(wreck, scorched, -.79, .63, -.06, .11, .93, 1.52);
  bentSide.rotation.z = .48;
  const fallenDoor = box(wreck, m.trim, -.08, .26, 1.15, 1.21, .083, 1.35);
  fallenDoor.rotation.set(-.36, .16, -.19);
  return { frame, door, bottle, reservoirs, wreck, impactPoint: frame.localToWorld(new THREE.Vector3(0, 1.37, 1.12)) };
}

function addArch(parent, m) {
  const slope = new THREE.CubicBezierCurve(
    new THREE.Vector2(-3.10, .25), new THREE.Vector2(-3.05, 1.51),
    new THREE.Vector2(-2.45, 2.76), new THREE.Vector2(-1.48, 3.08)
  );
  const shape = new THREE.Shape();
  shape.moveTo(slope.v0.x, slope.v0.y);
  shape.bezierCurveTo(slope.v1.x, slope.v1.y, slope.v2.x, slope.v2.y, slope.v3.x, slope.v3.y);
  shape.quadraticCurveTo(-1.32, 3.13, -1.10, 3.12);
  shape.lineTo(-.50, 3.12);
  shape.lineTo(-.50, .25);
  shape.closePath();
  const cover = new THREE.ExtrudeGeometry(shape, {
    depth: 2.13, bevelEnabled: true, bevelSegments: 3, bevelSize: .040, bevelThickness: .041, curveSegments: 22
  });
  part(parent, cover, m.shell, 0, 0, -1.065);
  for (const side of [-1, 1]) {
    const edge = new THREE.CatmullRomCurve3(slope.getPoints(16).map(({ x, y }) => new THREE.Vector3(x - .025, y, side * 1.094)));
    part(parent, new THREE.TubeGeometry(edge, 48, .024, 9, false), m.blue, 0, 0, 0, false);
    box(parent, m.charcoal, -.91, 2.64, side * 1.104, .60, .51, .036, false);
    plate(parent, -.91, 2.66, side * 1.125, .53, .39, ['HP PageWide', 'ADVANTAGE 2200'], { back: side < 0 });
    box(parent, m.trim, -1.77, .274, side * 1.105, 2.68, .11, .028, false);
  }
  for (const t of [.13, .38, .64, .90]) {
    const point = slope.getPoint(t);
    cylinder(parent, m.charcoal, point.x - .038, point.y + .017, 0, .021, 2.11, 'z', false);
  }
  box(parent, m.frame, -1.72, .16, 0, 2.80, .25, 2.23);
  box(parent, m.rubber, -3.108, .61, 0, .16, .18, 1.52, false);
}

function paperRoll(parent, m, x, y) {
  const roll = new THREE.Group();
  roll.position.set(x, y, 0);
  parent.add(roll);
  const face = texture(256, 256, (ctx) => {
    ctx.fillStyle = '#f3eadd';
    ctx.fillRect(0, 0, 256, 256);
    for (let r = 25; r < 131; r += 2) {
      ctx.beginPath();
      ctx.strokeStyle = r % 6 === 1 ? '#c7bbaa' : '#e4d8ca';
      ctx.arc(128, 128, r, 0, Math.PI * 2);
      ctx.stroke();
    }
  });
  const cap = new THREE.MeshStandardMaterial({ map: face, color: '#fff7ed', roughness: .87 });
  cylinder(roll, [m.whitePaper, cap, cap], 0, 0, 0, 1, 1.24);
  cylinder(roll, m.kraft, 0, 0, .64, .262, .041, 'z', false);
  cylinder(roll, m.kraft, 0, 0, -.64, .262, .041, 'z', false);
  cylinder(roll, m.blue, .10, 0, .665, .031, .014, 'z', false);
  cylinder(parent, m.rail, x, y, 0, .116, 1.83);
  return roll;
}

function winderFrame(parent, m, x, name) {
  box(parent, m.charcoal, x, .15, 0, 2.01, .28, 1.97);
  box(parent, m.trim, x, .37, 0, 1.90, .15, 1.86);
  box(parent, m.white, x, 1.09, -1.03, 1.97, 1.5, .41);
  box(parent, m.blue, x, 1.87, -1.03, 1.97, .065, .42);
  box(parent, m.white, x - .78, .79, .87, .39, .83, .28);
  box(parent, m.white, x + .78, .79, .87, .39, .83, .28);
  box(parent, m.charcoal, x, .31, 1.0, 1.75, .085, .13);
  plate(parent, x, .31, 1.073, 1.56, .13, [name]);
  for (const end of [-1, 1]) {
    cylinder(parent, m.rail, x, 1.20, end * .83, .135, .17);
    cylinder(parent, m.charcoal, x, 1.20, end * .918, .083, .035, 'z', false);
    box(parent, m.rubber, x - .66, .06, end * .70, .33, .11, .30);
    box(parent, m.rubber, x + .66, .06, end * .70, .33, .11, .30);
  }
}

function guide(parent, m, x, y) {
  const roller = new THREE.Group();
  roller.position.set(x, y, 0);
  parent.add(roller);
  cylinder(roller, m.rail, 0, 0, 0, .093, 1.56, 'z', false);
  for (const end of [-1, 1]) {
    cylinder(roller, m.rubber, 0, 0, end * .65, .097, .075, 'z', false);
    cylinder(roller, m.blue, .065, 0, end * .79, .020, .025, 'z', false);
    box(parent, m.charcoal, x, y, end * .79, .16, .18, .13, false);
  }
  return roller;
}

function tower(parent, m, x, y, z) {
  cylinder(parent, m.rail, x, y + .15, z, .026, .31, 'y', false);
  const lamps = ['#50dc9f', '#fbc061', '#fb5348'].map((shade, i) => {
    const material = new THREE.MeshStandardMaterial({ color: shade, emissive: shade, emissiveIntensity: .06, roughness: .36 });
    cylinder(parent, material, x, y + .36 + i * .106, z, .064, .084, 'y', false);
    cylinder(parent, m.charcoal, x, y + .414 + i * .106, z, .071, .027, 'y', false);
    return material;
  });
  return lamps;
}

function walkPlate(parent, m, x, z, width, depth) {
  box(parent, m.frame, x, .105, z, width, .18, depth);
  box(parent, m.slate, x, .192, z, width - .04, .032, depth - .025, false);
  const tread = new THREE.InstancedMesh(boxGeometry, m.trim, 48);
  const stamp = new THREE.Object3D();
  stamp.scale.set(.035, .011, .008);
  for (let i = 0; i < tread.count; i++) {
    stamp.position.set(x + (i % 16 - 7.5) * width / 17, .212, z + (Math.floor(i / 16) - 1) * depth / 4);
    stamp.rotation.y = i % 2 ? .58 : -.58;
    stamp.updateMatrix();
    tread.setMatrixAt(i, stamp.matrix);
  }
  parent.add(tread);
}

function addEntryDeck(parent, m) {
  for (const z of [-.98, .98]) walkPlate(parent, m, -4.22, z, 2.13, .66);
  box(parent, m.charcoal, -4.23, .12, 0, 2.24, .18, 1.32);
  box(parent, m.white, -4.20, .58, 1.21, 2.15, .77, .22);
  for (const x of [-4.78, -3.62]) box(parent, m.charcoal, x, .64, 1.338, .045, .15, .019, false);
  box(parent, m.trim, -4.88, .756, -.99, .26, 1.33, .25);
  const panel = box(parent, m.frame, -4.87, 1.43, -.99, .53, .115, .43);
  panel.rotation.x = .28;
  const screen = box(parent, m.blue, -4.93, 1.49, -1.02, .28, .017, .17, false);
  screen.rotation.x = .28;
  cylinder(parent, m.stop, -4.69, 1.50, -1.08, .051, .059, 'y', false);
}

function addPressBank(parent, m, inkPanel) {
  box(parent, m.charcoal, 1.73, .15, 0, 4.46, .27, 2.25);
  box(parent, m.trim, 1.73, 3.049, 0, 4.47, .12, 2.16);
  box(parent, m.frame, 3.99, 1.63, 0, .19, 2.97, 2.16);
  const panels = [.05, 1.17, 2.29, 3.41];
  for (const [index, x] of panels.entries()) {
    if (index === inkPanel) continue;
    box(parent, m.white, x, 1.66, 0, 1.095, 2.72, 2.10);
    for (const side of [-1, 1]) {
      const face = side * 1.07;
      box(parent, m.white, x, 1.659, face, 1.077, 2.71, .049);
      box(parent, m.charcoal, x + (index % 2 ? -.40 : .40), 1.55, face + side * .028, .040, .48, .020, false);
      box(parent, m.trim, x, .31, face + side * .01, 1.08, .041, .032, false);
    }
  }
  return panels[inkPanel];
}

function addCoater(parent, m, x) {
  const warning = gray('#e4ac28', .55, .06);
  for (const z of [-1.06, 1.06]) {
    walkPlate(parent, m, x, z, 2.55, .66);
    for (const offset of [-1.19, 1.19]) {
      box(parent, m.charcoal, x + offset, 1.58, z, .135, 2.97, .14);
      box(parent, m.rail, x + offset, .232, z, .19, .048, .23, false);
    }
  }
  box(parent, m.slate, x, 3.27, 0, 2.63, .92, 2.42);
  box(parent, m.charcoal, x, 2.82, 0, 2.58, .12, 2.39);
  box(parent, m.slate, x - .38, 3.22, -1.21, 1.02, 2.73, .46);
  box(parent, m.frame, x - .38, 3.23, -1.455, .94, 2.65, .072);
  box(parent, m.charcoal, x + .017, 2.32, -1.50, .044, .22, .036, false);
  plate(parent, x - .36, 3.15, -1.50, .83, .26, ['Harris & Bruno', 'COATER'], { back: true, backdrop: '#30343a' });
  box(parent, warning, x - .36, 2.81, -1.50, .15, .048, .027, false);
  box(parent, m.slate, x - .37, 1.04, -1.26, 1.24, 1.61, .64);
  for (const offset of [-.68, -.06]) {
    box(parent, m.frame, x + offset, 1.04, -1.60, .586, 1.56, .064);
    box(parent, m.charcoal, x + offset + (offset < -.4 ? .25 : -.25), 1.01, -1.64, .037, .18, .028, false);
  }
  for (const offset of [-.89, .87]) {
    box(parent, m.frame, x + offset, 1.42, 1.10, .49, 2.22, .30);
    box(parent, warning, x + offset, 1.65, 1.267, .095, .068, .022, false);
  }
  box(parent, m.rubber, x, .17, 0, 2.45, .21, 1.45);
  box(parent, m.rail, x - .99, 1.18, 0, .22, .15, 1.72);
  box(parent, m.charcoal, x + .97, 1.82, -.88, .31, .43, .16);
  plate(parent, x + .97, 1.835, -.969, .235, .27, ['COATER', 'WEB READY'], { back: true, backdrop: '#cbd5db', color: '#284358' });
  cylinder(parent, m.stop, x + 1.065, 1.675, -.977, .042, .065, 'z', false);
  return tower(parent, m, x + 1.06, 3.68, -.66);
}

function addRewinder(parent, m, x) {
  box(parent, m.frame, x, .20, 0, 2.46, .21, 1.68);
  box(parent, m.winder, x, .63, .78, 2.43, .79, .18);
  box(parent, m.winder, x, .63, -.78, 2.43, .79, .18);
  box(parent, m.winder, x + 1.08, .82, 0, .29, .79, 1.65);
  box(parent, m.winder, x - 1.08, .355, 0, .29, .37, 1.65);
  box(parent, m.winder, x - 1.08, .970, 0, .29, .49, 1.65);
  for (const offset of [-1.08, 1.08]) {
    for (const z of [-.65, .65]) cylinder(parent, m.rail, x + offset * .9, .088, z, .092, .12, 'y', false);
  }
  for (const side of [-1, 1]) {
    const z = side * .884;
    box(parent, m.white, x, .819, z, 2.31, .24, .030, false);
    plate(parent, x + (side < 0 ? .38 : -.38), .825, z + side * .019, .69, .113, ['TECNAU'], { back: side < 0, color: '#232a2d' });
    plate(parent, x + (side < 0 ? -.56 : .56), .823, z + side * .019, .65, .102, ['Rewinder r50'], { back: side < 0, color: '#232a2d' });
    box(parent, m.charcoal, x + .37, .592, z + side * .021, .021, .64, .018, false);
    box(parent, m.rail, x, 1.086, side * .771, 2.31, .066, .071);
  }
  const cover = new THREE.Shape();
  cover.moveTo(-.76, 1.10);
  cover.bezierCurveTo(-.63, 1.51, .63, 1.51, .76, 1.10);
  cover.lineTo(.74, 1.10);
  cover.bezierCurveTo(.60, 1.47, -.60, 1.47, -.74, 1.10);
  cover.closePath();
  part(parent, new THREE.ExtrudeGeometry(cover, { depth: 1.88, bevelEnabled: false, curveSegments: 18 }),
    m.darkGlass, x - .94, 0, 0, false).rotation.y = Math.PI / 2;
  box(parent, m.rail, x + .20, 1.434, 0, .33, .057, .064, false);
  const control = box(parent, m.charcoal, x + .91, 1.28, -.41, .36, .37, .13);
  control.rotation.x = -.34;
  plate(parent, x + .91, 1.28, -.493, .29, .24, ['r50', 'WEB SPEED'], { back: true, backdrop: '#152d3a', color: '#aed9e9' });
  cylinder(parent, m.stop, x + 1.13, 1.218, -.41, .046, .060, 'y', false);
}

function duct(parent, m, joints, radius) {
  const points = joints.map(point => new THREE.Vector3(...point));
  const path = new THREE.CurvePath();
  let last = points[0];
  for (let i = 1; i < points.length - 1; i++) {
    const a = points[i - 1], b = points[i], c = points[i + 1];
    const round = Math.min(radius * 2.5, a.distanceTo(b) * .45, b.distanceTo(c) * .45);
    const before = b.clone().lerp(a, round / a.distanceTo(b));
    const after = b.clone().lerp(c, round / b.distanceTo(c));
    path.add(new THREE.LineCurve3(last, before));
    path.add(new THREE.QuadraticBezierCurve3(before, b, after));
    last = after;
  }
  path.add(new THREE.LineCurve3(last, points.at(-1)));
  part(parent, new THREE.TubeGeometry(path, 64, radius, 12, false), m.foil, 0, 0, 0, false);
}

function addExtraction(parent, m) {
  duct(parent, m, [[-7.40, 5.85, .94], [10.62, 5.85, .94], [10.62, 5.85, 3.19]], .32);
  for (const x of [-.02, 1.16, 2.34, 3.54]) {
    duct(parent, m, [[x, 3.10, .06], [x, 5.48, .06], [x, 5.48, .94], [x, 5.85, .94]], .134);
    for (const y of [3.17, 4.04, 4.84]) cylinder(parent, m.rail, x, y, .06, .158, .045, 'y', false);
  }
  for (const x of [5.78, 6.88]) {
    duct(parent, m, [[x, 3.67, .14], [x, 4.60, .14], [x + .48, 5.28, .14], [x + .48, 5.28, .94], [x + .48, 5.83, .94]], .196);
  }
  for (const x of [-6.10, -2.55, 1.0, 4.55, 8.10]) {
    cylinder(parent, m.rail, x, 5.85, .94, .343, .052, 'x', false);
    cylinder(parent, m.rail, x, 6.55, .94, .016, .80, 'y', false);
  }
}

function addOperatorStation(parent, m) {
  const x = 3.52, z = -1.36;
  box(parent, m.charcoal, x, .066, z, .75, .12, .61);
  box(parent, m.slate, x, .66, z, .28, 1.20, .34);
  box(parent, m.charcoal, x, 1.30, z - .08, .83, .09, .55);
  box(parent, m.rubber, x - .06, 1.359, z - .21, .44, .026, .17, false);
  cylinder(parent, m.stop, x + .30, 1.40, z - .15, .051, .060, 'y', false);
  const monitors = [[1.63, ['A2200', 'WEB CONTROL']], [2.06, ['PRINT QUEUE', 'COATED STOCK']]];
  for (const [y, lines] of monitors) {
    box(parent, m.charcoal, x, y, z + .12, .72, .42, .090);
    plate(parent, x, y, z + .068, .66, .36, lines, { backdrop: '#152d3a', color: '#b7e4ef', back: true });
  }
  const tableX = 4.21, tableZ = -1.59;
  for (const height of [.31, 1.10]) box(parent, height > 1 ? m.wood : m.frame, tableX, height, tableZ, .72, .067, .86);
  for (const dx of [-.31, .31]) for (const dz of [-.37, .37]) {
    box(parent, m.charcoal, tableX + dx, .56, tableZ + dz, .061, 1.036, .061, false);
    cylinder(parent, m.rubber, tableX + dx, .067, tableZ + dz, .064, .045, 'z', false);
  }
  box(parent, m.whitePaper, tableX + .05, 1.145, tableZ - .11, .29, .027, .34, false);
  for (const stoolX of [3.21, 4.48]) {
    const stoolZ = -2.57;
    cylinder(parent, m.rail, stoolX, .45, stoolZ, .046, .77, 'y');
    cylinder(parent, m.rubber, stoolX, .86, stoolZ, .28, .073, 'y');
    const back = box(parent, m.rubber, stoolX, 1.133, stoolZ - .18, .43, .42, .063);
    back.rotation.x = .18;
    box(parent, m.charcoal, stoolX, .11, stoolZ, .55, .064, .088, false);
    box(parent, m.charcoal, stoolX, .11, stoolZ, .088, .064, .55, false);
  }
}

const palettes = {
  postcards: ['#1065a3', '#e89b39', '#f1d690', '#1f4768'],
  catalog: ['#278b76', '#b44d62', '#e9a898', '#244854'],
  statements: ['#384556', '#54616d', '#b2bbc4', '#313e49']
};

function printedPaper(mode) {
  const [blue, accent, tint, dark] = palettes[mode];
  const map = texture(384, 512, (ctx, w) => {
    ctx.fillStyle = '#fff8ec';
    ctx.fillRect(0, 0, w, 512);
    for (let y = 9; y < 512; y += 128) {
      ctx.fillStyle = blue;
      ctx.fillRect(17, y, 350, 15);
      ctx.fillStyle = tint;
      ctx.fillRect(17, y + 22, 145, 83);
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.moveTo(17, y + 105);
      ctx.lineTo(99, y + 23);
      ctx.lineTo(162, y + 105);
      ctx.fill();
      ctx.fillStyle = dark;
      ctx.fillRect(179, y + 31, 162, 9);
      for (let i = 0; i < 6; i++) ctx.fillRect(179, y + 50 + i * 9, 129 + (i * 23) % 48, 3);
      ctx.fillRect(5, y + 37, 5, 5);
      ctx.fillRect(374, y + 37, 6, 5);
      ctx.fillStyle = '#c4bba8';
      ctx.fillRect(0, y + 115, w, 1);
    }
  });
  map.wrapT = THREE.RepeatWrapping;
  return map;
}

function ribbon(parent, material, points, ragged = '') {
  const curve = new THREE.CatmullRomCurve3(points.map(([x, y]) => new THREE.Vector3(x, y, 0)));
  const rows = 36, cols = 10;
  const vertices = [], uv = [], faces = [];
  const teeth = [.04, -.05, .09, -.03, .08, -.06, .03, -.07, .08, -.02, .05];
  for (let i = 0; i <= rows; i++) {
    const t = i / rows;
    const p = curve.getPointAt(t);
    const edge = ragged === 'start' ? Math.max(0, 1 - t * 9) : ragged === 'end' ? Math.max(0, 1 - (1 - t) * 9) : 0;
    for (let j = 0; j <= cols; j++) {
      const u = j / cols;
      vertices.push(p.x + teeth[j] * edge, p.y + Math.sin(j * 1.7) * .08 * edge, (u - .5) * 1.22);
      uv.push(u, t * curve.getLength() * .66);
      if (i < rows && j < cols) {
        const a = i * (cols + 1) + j, b = a + cols + 1;
        faces.push(a, b, a + 1, a + 1, b, b + 1);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  const position = new THREE.Float32BufferAttribute(vertices, 3);
  geometry.setIndex(faces);
  geometry.setAttribute('position', position);
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.computeVertexNormals();
  const web = part(parent, geometry, material, 0, 0, 0, false);
  web.frustumCulled = false;
  let previousStart = Infinity, previousEnd = Infinity;
  return {
    web,
    ends(start, end) {
      if (Math.abs(previousStart - start) < .004 && Math.abs(previousEnd - end) < .004) return;
      previousStart = start;
      previousEnd = end;
      for (let i = 0; i <= rows; i++) {
        const t = i / rows;
        const delta = start * Math.max(0, 1 - t * 3) ** 2 + end * Math.max(0, 1 - (1 - t) * 3) ** 2;
        for (let j = 0; j <= cols; j++) {
          const index = i * (cols + 1) + j;
          position.setY(index, vertices[index * 3 + 1] + delta);
        }
      }
      position.needsUpdate = true;
    }
  };
}

export function buildPress(scene) {
  const press = new THREE.Group();
  const m = makeMaterials();
  const engine = new THREE.Group();
  const dryers = new THREE.Group();
  addFloor(scene, m);
  scene.add(press);
  press.add(engine, dryers);

  const inputX = -6.62, coaterX = 6.28, rewindX = 9.03;
  winderFrame(press, m, inputX, 'UNWINDER');
  const supply = paperRoll(press, m, inputX, 1.20);
  addEntryDeck(press, m);
  const inkX = addPressBank(dryers, m, 2);
  const ink = addInkCabinet(press, m, inkX);
  addOperatorStation(press, m);
  addArch(engine, m);
  addExtraction(press, m);
  const outputLamps = addCoater(press, m, coaterX);
  addRewinder(press, m, rewindX);
  const takeup = paperRoll(press, m, rewindX, .80);
  for (const z of [-.90, .90]) {
    box(press, m.white, 4.48, .67, z, .69, 1.21, .46);
    box(press, m.trim, 4.48, 1.284, z, .71, .045, .48);
  }
  box(press, m.charcoal, 4.45, .14, 0, .80, .23, 1.43);
  plate(press, 4.48, 1.03, -1.138, .54, .107, ['WEB TRANSFER'], { back: true, color: '#39424b' });
  const guidePositions = [[-5.77, 1.80], [-5.11, .92], [-3.87, .71], [4.28, .68], [4.83, .52], [5.49, .38], [7.13, .38], [7.84, .56]];
  const rollers = guidePositions.map(([x, y]) => guide(press, m, x, y));
  const lamps = tower(press, m, 3.86, 2.71, -1.12);

  const guard = new THREE.Group();
  guard.userData.action = 'guard';
  guard.position.set(coaterX + .61, 1.51, -1.13);
  press.add(guard);
  for (const x of [-.49, .49]) box(guard, m.rail, x, -.455, 0, .063, .91, .074);
  for (const y of [0, -.91]) box(guard, m.rail, 0, y, 0, 1.04, .063, .077);
  box(guard, m.darkGlass, 0, -.455, 0, .94, .88, .027, false);
  box(guard, m.charcoal, 0, -.78, -.068, .25, .057, .086, false);
  box(press, m.charcoal, coaterX + .61, 1.57, -.96, 1.03, .12, .33);
  const light = new THREE.MeshStandardMaterial({ color: '#ff583f', emissive: '#ff4434', emissiveIntensity: 1.2 });
  const alarm = part(press, roundRing, light, coaterX + .60, 1.36, -1.185, false);
  alarm.visible = false;

  const raw = new THREE.MeshStandardMaterial({ color: '#fff8ec', side: THREE.DoubleSide, roughness: .92 });
  const print = new THREE.MeshStandardMaterial({ color: '#ffffff', side: THREE.DoubleSide, roughness: .92 });
  const lead = ribbon(press, raw, [[inputX, 2.20], [-6.13, 2.08], [-5.77, 1.895], [-5.11, 1.014], [-3.87, .805], [-3.03, .747]]);
  const beforeGuard = [[4.06, .785], [4.28, .776], [4.83, .616], [5.49, .476], [6.06, .446]];
  const afterGuard = [[7.13, .476], [7.84, .656], [8.33, .622], [rewindX, .54]];
  const finish = ribbon(press, print, [...beforeGuard, ...afterGuard]);
  const looseLeft = ribbon(press, print, [...beforeGuard, [6.42, .378], [6.62, .29]], 'end');
  const looseRight = ribbon(press, print, [[6.89, .29], [7.02, .33], ...afterGuard], 'start');
  const inks = Object.fromEntries(Object.keys(palettes).map(job => [job, printedPaper(job)]));
  let loadedJob;
  let guardAngle = 0;

  function update(run, time, dt, { atInk, bottleHeld, blastAge }) {
    if (run.job.id !== loadedJob) {
      loadedJob = run.job.id;
      print.map = inks[loadedJob];
      print.needsUpdate = true;
    }
    const progress = Math.min(1, run.good / run.job.length);
    const feedRadius = 1.0 - Math.min(.29, (run.good + run.waste) / run.job.length * .29);
    const outRadius = .26 + .32 * progress;
    supply.scale.set(feedRadius, feedRadius, 1);
    takeup.scale.set(outRadius, outRadius, 1);
    supply.rotation.z = -run.footage / feedRadius * .084;
    takeup.rotation.z = -run.good / outRadius * .087;
    rollers.forEach(roller => { roller.rotation.z = -run.footage * .62; });
    print.map.offset.y = -(run.footage * .018 % 1);
    lead.ends(feedRadius - 1, 0);
    finish.ends(0, .26 - outRadius);
    looseRight.ends(0, .26 - outRadius);

    const destroyed = run.phase === 'destroyed';
    const open = run.phase === 'open' || run.phase === 'cleared';
    const broken = run.phase === 'torn' || run.phase === 'open';
    const fault = broken || run.phase === 'cleared';
    guardAngle += ((open ? 1.28 : 0) - guardAngle) * (1 - Math.exp(-11 * dt));
    guard.rotation.x = guardAngle;
    lead.web.visible = !destroyed;
    finish.web.visible = !fault && !destroyed;
    looseLeft.web.visible = looseRight.web.visible = broken;
    looseLeft.web.rotation.z = broken ? Math.sin(time * 12) * .012 * run.actual / 800 : 0;
    alarm.visible = fault;
    if (fault) light.emissiveIntensity = 1.20 + .5 * Math.sin(time * 7);

    const ease = 1 - Math.exp(-12 * dt);
    ink.door.rotation.y += ((atInk ? -1.96 : 0) - ink.door.rotation.y) * ease;
    ink.bottle.position.x += ((bottleHeld ? .29 : -.17) - ink.bottle.position.x) * ease;
    ink.bottle.position.y += ((bottleHeld ? 1.73 : 1.5) - ink.bottle.position.y) * ease;
    ink.bottle.position.z += ((bottleHeld ? 1.22 : .64) - ink.bottle.position.z) * ease;
    ink.bottle.rotation.z = bottleHeld ? -.2 : 0;
    ink.frame.visible = !destroyed || blastAge < .10;
    ink.wreck.visible = !ink.frame.visible;
    const shove = destroyed ? 1 - (1 - Math.min(1, blastAge / .83)) ** 3 : 0;
    const kick = destroyed && blastAge < .83 ? Math.sin(Math.PI * blastAge / .83) : 0;
    engine.position.set(-.24 * shove, .35 * kick, .37 * shove);
    engine.rotation.set(.07 * shove, -.16 * shove, -.06 * shove);
    dryers.position.set(.52 * shove, .26 * kick, .53 * shove);
    dryers.rotation.set(-.065 * shove, .085 * shove, .035 * shove);

    const lamp = destroyed || fault ? 2 : run.strain > 0 ? 1 : run.phase === 'running' || run.phase === 'complete' ? 0 : 1;
    for (const bank of [lamps, outputLamps]) {
      bank.forEach((material, i) => { material.emissiveIntensity = i === lamp ? .94 : .045; });
    }
  }

  return { update, guard, ink };
}

function addFloor(scene, m) {
  const surface = texture(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#88867e';
    ctx.fillRect(0, 0, w, h);
    let seed = 14409;
    for (let i = 0; i < 5600; i++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const x = seed % w, y = (seed >>> 16) % h;
      ctx.fillStyle = i % 2 ? '#34363128' : '#cfcbbd39';
      ctx.fillRect(x, y, i % 3 + 1, 1);
    }
    ctx.strokeStyle = '#545550';
    ctx.lineWidth = 1;
    ctx.strokeRect(0, 0, w, h);
  });
  surface.wrapS = surface.wrapT = THREE.RepeatWrapping;
  surface.repeat.set(24, 24);
  const ground = new THREE.MeshStandardMaterial({ map: surface, roughness: .88, metalness: .06 });
  const floor = part(scene, new THREE.PlaneGeometry(105, 105), ground, 0, -.022, 0, false);
  floor.rotation.x = -Math.PI / 2;

  const tape = new THREE.MeshBasicMaterial({ color: '#d9a63c' });
  for (const z of [-3.37, 2.84]) box(scene, tape, 1.14, -.013, z, 19.36, .008, .034, false);
  for (const x of [-8.54, 10.82]) box(scene, tape, x, -.013, -.265, .034, .008, 6.21, false);
  for (const x of [-10.0, -3.1, 3.8, 10.7]) {
    box(scene, m.frame, x, 3.52, 5.5, .25, 7.04, .30, false);
    box(scene, tape, x, .57, 5.495, .27, 1.12, .32, false);
    box(scene, m.slate, x, 6.96, 2.25, .18, .24, 6.78, false);
  }
  for (const z of [-.62, 5.5]) box(scene, m.frame, .32, 7.08, z, 21.11, .23, .21, false);
  const light = new THREE.MeshBasicMaterial({ color: '#f4f6ef', toneMapped: false });
  for (const x of [-7.3, -.40, 6.48]) {
    box(scene, m.trim, x, 6.91, -.62, 2.90, .077, .19, false);
    box(scene, light, x, 6.859, -.62, 2.70, .019, .133, false);
  }
  const barrel = gray('#314d75', .64, .12);
  cylinder(scene, barrel, 6.42, .52, 2.06, .35, 1.01, 'y');
  cylinder(scene, m.charcoal, 6.42, 1.04, 2.06, .358, .055, 'y', false);
  for (const y of [.20, .89]) cylinder(scene, barrel, 6.42, y, 2.06, .365, .06, 'y', false);
  for (const [x, z] of [[-5.54, 4.04], [-6.98, 4.18]]) {
    for (const offset of [-.48, 0, .48]) box(scene, m.wood, x, .078, z + offset, 1.42, .14, .17, false);
    cylinder(scene, m.whitePaper, x, .73, z, .58, 1.08, 'z');
    cylinder(scene, m.kraft, x, .73, z - .553, .133, .045, 'z', false);
  }

  const reflection = texture(512, 256, (ctx, w, h) => {
    const tone = ctx.createLinearGradient(0, 0, 0, h);
    tone.addColorStop(0, '#85888a');
    tone.addColorStop(.49, '#525a60');
    tone.addColorStop(.62, '#33393c');
    tone.addColorStop(1, '#56524a');
    ctx.fillStyle = tone;
    ctx.fillRect(0, 0, w, h);
    for (let x = 15; x < w; x += 48) {
      ctx.fillStyle = '#41474b';
      ctx.fillRect(x, 0, 4, 102);
      ctx.fillStyle = '#fffdf5';
      ctx.fillRect(x + 8, 28, 29, 7);
      ctx.fillStyle = '#a4a8a5';
      ctx.fillRect(x + 5, 67, 35, 4);
    }
  });
  reflection.mapping = THREE.EquirectangularReflectionMapping;
  scene.environment = reflection;
}
