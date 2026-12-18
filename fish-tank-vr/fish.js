import * as THREE from './vendor/three.module.min.js';
import { paintTexture, randomGenerator, waterMaterial } from './materials.js';

const types = {
  tang: {
    colors: ['#0c234d', '#285aa5', '#398ad1', '#afcddf'],
    fins: ['#071633', '#2869b7', '#f3ce41'],
    profile: [[-.93,.016,.016,.013],[-.76,.11,.10,.050],[-.45,.29,.26,.108],[-.10,.37,.34,.154],[.36,.32,.27,.124],[.72,.21,.17,.074],[.94,.06,.09,.035],[1,.032,.042,.011]],
    eye: [.67,.11,.087,.045], tail: [.37,.48], dorsal: .59, swim: 7.4
  },
  clown: {
    colors: ['#66220f', '#e05f1c', '#f38d31', '#ffd991'],
    fins: ['#3a1912', '#ea792c', '#d77732'],
    profile: [[-.95,.018,.015,.015],[-.71,.12,.11,.073],[-.36,.22,.23,.126],[.05,.29,.28,.172],[.46,.24,.22,.148],[.76,.18,.16,.095],[.95,.10,.105,.040],[1,.035,.035,.012]],
    eye: [.72,.086,.11,.060], tail: [.29,.39], dorsal: .41, swim: 8.6
  },
  butterfly: {
    colors: ['#666b58','#d5d3aa','#ecebd5','#f8edbd'],
    fins: ['#aa6621','#e6b954','#e9c267'],
    profile: [[-.97,.016,.030,.012],[-.74,.16,.16,.054],[-.50,.37,.31,.095],[-.15,.46,.41,.108],[.28,.39,.31,.089],[.57,.22,.17,.059],[.75,.090,.055,.034],[1,.035,.021,.011]],
    eye: [.59,.112,.066,.039], tail: [.26,.36], dorsal: .63, swim: 8.1
  },
  chromis: {
    colors: ['#284549', '#54857c', '#77b2a8', '#bfd5c0'],
    fins: ['#37585d', '#639e96', '#75b1ab'],
    profile: [[-.94,.011,.013,.009],[-.68,.080,.074,.042],[-.37,.16,.14,.077],[.06,.202,.17,.105],[.43,.17,.14,.081],[.75,.102,.10,.053],[.96,.036,.055,.028],[1,.020,.025,.010]],
    eye: [.70,.070,.066,.061], tail: [.22,.43], dorsal: .33, swim: 11.2
  }
};

function fishSkin(kind, species) {
  return paintTexture(768, 384, (ctx, w, h) => {
    ctx.scale(w, h);
    const color = ctx.createLinearGradient(0, 0, .09, 1);
    species.colors.forEach((shade, index) => color.addColorStop([0,.26,.51,1][index], shade));
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, 1, 1);
    function band(x, width, bend, inside, outside) {
      ctx.beginPath();
      ctx.moveTo(x, -.05);
      ctx.bezierCurveTo(x + bend, .17, x - bend * .8, .73, x + bend * .5, 1.05);
      ctx.lineWidth = width + .014;
      ctx.strokeStyle = outside;
      ctx.stroke();
      ctx.lineWidth = width;
      ctx.strokeStyle = inside;
      ctx.stroke();
    }
    if (kind === 'clown') {
      band(.16, .050, -.022, '#f6efe1', '#291b22');
      band(.43, .086, .066, '#f3f1dc', '#301d1a');
      band(.74, .057, .052, '#fcf5e4', '#291a20');
    }
    if (kind === 'butterfly') {
      for (const [x, width, bend] of [[.16,.051,.038],[.40,.077,.053],[.64,.057,-.041],[.83,.043,.032]]) {
        band(x, width, bend, '#dfa041', '#a16029');
      }
      ctx.fillStyle = '#292634';
      ctx.beginPath();
      ctx.ellipse(.135, .26, .040, .068, .12, 0, Math.PI * 2);
      ctx.fill();
    }
    if (kind === 'tang') {
      ctx.fillStyle = '#111c46';
      ctx.beginPath();
      ctx.moveTo(.03,.40);
      ctx.bezierCurveTo(.17,-.04,.64,.035,.81,.36);
      ctx.bezierCurveTo(.60,.245,.37,.20,.28,.42);
      ctx.bezierCurveTo(.24,.57,.43,.67,.59,.52);
      ctx.bezierCurveTo(.68,.42,.72,.34,.81,.36);
      ctx.bezierCurveTo(.76,.67,.47,.87,.21,.64);
      ctx.bezierCurveTo(.12,.54,.07,.49,.03,.53);
      ctx.closePath();
      ctx.fill();
    }
    const random = randomGenerator(39);
    for (let r = 0; r < 31; r++) {
      for (let c = 0; c < 56; c++) {
        const x = (c + r % 2 * .48) / 54 + (random() - .5) * .005;
        const y = r / 30 + (random() - .5) * .009;
        const scale = .010 + random() * .003;
        ctx.beginPath();
        ctx.ellipse(x, y, scale * .67, scale, 0, -.97, 1.0);
        ctx.strokeStyle = 'rgba(217,245,225,' + (random() * .20 + .035) + ')';
        ctx.lineWidth = .0014;
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(x + .002, y, scale * .63, scale, 0, -.97, 1.0);
        ctx.strokeStyle = 'rgba(8,24,39,.16)';
        ctx.stroke();
      }
    }
    const light = ctx.createRadialGradient(.64,.45,0,.64,.45,.53);
    light.addColorStop(0, 'rgba(238,248,229,.18)');
    light.addColorStop(1, 'rgba(241,248,229,0)');
    ctx.fillStyle = light;
    ctx.fillRect(0,0,1,1);
    ctx.lineWidth = .007;
    ctx.strokeStyle = 'rgba(36,37,27,.42)';
    ctx.beginPath();
    ctx.moveTo(.718,.304);
    ctx.bezierCurveTo(.635,.42,.645,.53,.74,.644);
    ctx.moveTo(.91,.56);
    ctx.quadraticCurveTo(.969,.545,.998,.555);
    ctx.stroke();
  });
}

function bodyGeometry(profile) {
  const positions = [], indices = [], uvs = [];
  const slices = 42, sides = 28;
  const curve = new THREE.CatmullRomCurve3(profile.map(([x, top, bottom]) => new THREE.Vector3(x, top, bottom)));
  const widths = new THREE.CatmullRomCurve3(profile.map(([x, , , width]) => new THREE.Vector3(x, width, 0)));
  for (let row = 0; row <= slices; row++) {
    const t = row / slices, section = curve.getPoint(t);
    const half = widths.getPoint(t).y;
    for (let ring = 0; ring <= sides; ring++) {
      const angle = ring / sides * Math.PI * 2, side = Math.sin(angle);
      const y = side * (side > 0 ? section.y : section.z);
      positions.push(section.x, y, Math.cos(angle) * half);
      uvs.push((section.x + 1) * .5, .52 + side * .43);
      if (row === slices || ring === sides) continue;
      const a = row * (sides + 1) + ring, b = a + sides + 1;
      indices.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function finGeometry(base, outline) {
  const pts = new THREE.CatmullRomCurve3(outline.map(p => new THREE.Vector3(...p)));
  const positions = [], indices = [], uv = [];
  const spokes = 24, levels = 6;
  for (let s = 0; s <= spokes; s++) {
    const p = pts.getPoint(s / spokes);
    for (let r = 0; r <= levels; r++) {
      const t = r / levels;
      positions.push(
        THREE.MathUtils.lerp(base[0], p.x, t),
        THREE.MathUtils.lerp(base[1], p.y, t),
        THREE.MathUtils.lerp(base[2], p.z, t) + .045 * Math.sin(t * Math.PI) * Math.sin(s / spokes * Math.PI)
      );
      uv.push(s / spokes, t);
      if (s === spokes || r === levels) continue;
      const a = s * (levels + 1) + r, b = a + levels + 1;
      indices.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function finTexture(root, tip) {
  return paintTexture(260, 96, (ctx, w, h) => {
    const color = ctx.createLinearGradient(0,h,0,0);
    color.addColorStop(0, root);
    color.addColorStop(.63, tip);
    color.addColorStop(1, root);
    ctx.fillStyle = color;
    ctx.fillRect(0,0,w,h);
    for (let x = 0; x < w; x += 9) {
      ctx.fillStyle = 'rgba(246,248,212,.27)';
      ctx.fillRect(x,1,1.4,h);
      ctx.fillStyle = 'rgba(20,31,34,.27)';
      ctx.fillRect(x+2,0,2.1,h);
    }
  });
}

function fishKit(kind, species) {
  const [finDark, finLight, tailLight] = species.fins;
  const [tailHeight, tailLength] = species.tail;
  const dorsal = species.dorsal;
  return {
    body: bodyGeometry(species.profile),
    skin: fishSkin(kind, species),
    fins: finTexture(finDark, finLight),
    tailMap: finTexture(kind === 'tang' ? '#cab430' : finDark, tailLight),
    tail: finGeometry([-.87,0,0],[
      [-.94,.058,0],[-1.04,tailHeight*.55,0],[-.96-tailLength,tailHeight,.014],
      [-.94-tailLength*.81,tailHeight*.39,.019],[-.94-tailLength*.67,0,.022],
      [-.94-tailLength*.81,-tailHeight*.43,.011],[-.96-tailLength,-tailHeight*.93,0],
      [-1.06,-tailHeight*.57,0],[-.94,-.046,0]
    ]),
    dorsal: finGeometry([-.23,.14,0],[
      [.60,.16,0],[.39,dorsal*.79,0],[.18,dorsal,0],[-.13,dorsal*.94,.012],
      [-.47,dorsal*.78,.013],[-.74,dorsal*.42,0],[-.86,.05,0]
    ]),
    anal: finGeometry([-.24,-.09,0],[
      [.25,-.13,0],[.02,-dorsal*.81,0],[-.37,-dorsal*.82,0],[-.65,-dorsal*.52,0],[-.86,-.042,0]
    ]),
    sideFin: finGeometry([0,0,0],[[0,.054,0],[-.21,.04,.17],[-.40,-.06,.22],[-.30,-.17,.19],[-.07,-.041,.024]])
  };
}

function swimRoute(points) {
  return new THREE.CatmullRomCurve3(points.map(point => new THREE.Vector3(...point)), true);
}

export function addFish(scene, clock) {
  const kits = Object.fromEntries(Object.entries(types).map(([name, species]) => [name, fishKit(name, species)]));
  const fish = [];
  const pearl = new THREE.MeshStandardMaterial({ color: '#636c4b', roughness: .28, metalness: .16 });
  const pupil = new THREE.MeshPhysicalMaterial({ color: '#080d12', roughness: .075, clearcoat: 1 });
  const gleam = new THREE.MeshBasicMaterial({ color: '#def7e8' });
  const sphere = new THREE.SphereGeometry(1, 16, 12);

  function swimmer(kind, scale, route, speed, start, lift = 0, spacing = 0) {
    const species = types[kind], kit = kits[kind];
    const group = new THREE.Group();
    const phase = start * Math.PI * 2;
    const movement = { kind:'fish', speed: species.swim, phase };
    const body = waterMaterial(clock, { map:kit.skin, roughness:.47, metalness:.13 }, movement);
    const fins = waterMaterial(clock, { map:kit.fins, roughness:.73, side:THREE.DoubleSide }, movement);
    const tail = waterMaterial(clock, { map:kit.tailMap, roughness:.59, side:THREE.DoubleSide }, movement);
    const sideMaterial = waterMaterial(clock, { map:kit.fins, roughness:.69, side:THREE.DoubleSide });
    group.add(new THREE.Mesh(kit.body, body), new THREE.Mesh(kit.tail, tail), new THREE.Mesh(kit.dorsal, fins), new THREE.Mesh(kit.anal, fins));
    const pectorals = [];
    for (const side of [-1, 1]) {
      const [x,y,z,radius] = species.eye;
      for (const [mat, size, dx, dy, dz] of [
        [pearl,1,0,0,0], [pupil,.76,.017,0,.027], [gleam,.21,.021,.015,.044]
      ]) {
        const eye = new THREE.Mesh(sphere, mat);
        eye.position.set(x + dx, y + dy, side * (z + dz));
        eye.scale.set(radius * size, radius * size, radius * size * .59);
        group.add(eye);
      }
      const fin = new THREE.Mesh(kit.sideFin, sideMaterial);
      fin.position.set(.38,-.057,side*species.profile[4][3]);
      fin.scale.z = side;
      group.add(fin);
      pectorals.push(fin);
    }
    group.scale.setScalar(scale);
    scene.add(group);
    fish.push({ group, pectorals, route, rate: speed / route.getLength(), start, lift, spacing, phase });
  }

  const glassPass = swimRoute([
    [-4.55, 2.65, -3.35], [-2.55, 2.9, -1.42], [.42, 3.18, -1.03], [3.86, 2.74, -1.58],
    [4.8, 2.64, -3.48], [2.8, 3.38, -4.65], [-.65, 3.65, -5.35], [-3.65, 3.38, -5.18]
  ]);
  const wreckLoop = swimRoute([
    [-3.18, 3.64, -5.14], [-4.13, 3.81, -6.92], [-2.62, 3.85, -8.96], [1.0, 3.55, -9.78],
    [3.44, 3.69, -8.65], [3.7, 3.75, -6.10], [1.34, 3.83, -5.3], [-1.2, 3.8, -4.85]
  ]);
  const sandPass = swimRoute([
    [-2.36, 1.76, -3.48], [-1.75, 1.85, -1.66], [.98, 2.14, -1.54], [3.16, 1.94, -2.61],
    [2.58, 2.15, -4.68], [.02, 1.83, -5.36], [-1.85, 1.70, -4.77]
  ]);
  const leftCoral = swimRoute([
    [-3.7, 1.84, -1.93], [-2.65, 2.08, -1.36], [-1.9, 1.96, -2.06],
    [-2.28, 1.85, -3.12], [-3.21, 2.04, -3.31], [-3.82, 2.00, -2.62]
  ]);
  const rightCoral = swimRoute([
    [2.55, 1.72, -2.18], [3.51, 1.94, -1.99], [4.09, 2.20, -3.18],
    [3.29, 2.11, -4.15], [2.10, 1.83, -3.36]
  ]);

  swimmer('tang', .80, glassPass, 2.18, .14);
  swimmer('tang', .60, wreckLoop, 1.67, .74);
  swimmer('butterfly', .70, sandPass, 1.75, .27);
  swimmer('butterfly', .57, wreckLoop, 1.67, .29, -.15, .20);
  swimmer('clown', .49, leftCoral, 1.45, .15);
  swimmer('clown', .39, leftCoral, 1.45, .61, -.16);
  swimmer('clown', .47, rightCoral, 1.55, .36);

  const schoolLoop = swimRoute([
    [-4.13, 4.32, -5.18], [-2.45, 4.22, -3.33], [.72, 4.03, -2.50], [3.94, 3.87, -3.22],
    [4.75, 4.12, -5.45], [2.33, 4.32, -7.45], [-.94, 4.38, -7.95], [-3.73, 4.15, -7.0]
  ]);
  const random = randomGenerator(5517);
  for (let i = 0; i < 12; i++) {
    const column = i % 4, row = Math.floor(i / 4);
    swimmer('chromis', .25 + random() * .10, schoolLoop, 2.02,
      .19 + column * .024 + row * .011 + random() * .008,
      (row - 1) * .29 + (random() - .5) * .10, (row - 1) * .33);
  }

  const heading = new THREE.Vector3();
  return time => {
    for (const { group, pectorals, route, rate, start, lift, spacing, phase } of fish) {
      const progress = (start + time * rate) % 1;
      route.getPointAt(progress, group.position);
      route.getTangentAt(progress, heading);
      group.position.x += heading.z * spacing;
      group.position.y += lift + .065 * Math.sin(time * 1.9 + phase);
      group.position.z -= heading.x * spacing;
      group.rotation.set(.083 * Math.sin(time * 1.7 + phase),
        Math.atan2(-heading.z, heading.x), Math.atan2(heading.y, Math.hypot(heading.x, heading.z)), 'YXZ');
      const flap = .24 * Math.sin(time * 9.2 + phase);
      pectorals[0].rotation.y = flap;
      pectorals[1].rotation.y = -flap;
    }
  };
}
