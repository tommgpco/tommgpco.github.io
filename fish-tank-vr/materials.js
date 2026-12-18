import * as THREE from './vendor/three.module.min.js';

export function randomGenerator(seed) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

export function paintTexture(width, height, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext('2d'), width, height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

export function waterMaterial(clock, options, motion = null) {
  const material = new THREE.MeshStandardMaterial(options);
  material.customProgramCacheKey = () => 'aquarium-' + (motion?.kind ?? 'static');
  material.onBeforeCompile = shader => {
    shader.uniforms.waterTime = clock;
    shader.vertexShader = 'uniform float waterTime; varying vec3 waterPoint;\n' + shader.vertexShader;
    if (motion?.kind === 'fish') {
      shader.uniforms.tailSpeed = { value: motion.speed };
      shader.uniforms.tailPhase = { value: motion.phase };
      shader.vertexShader = 'uniform float tailSpeed; uniform float tailPhase;\n' + shader.vertexShader;
      shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', `
        #include <begin_vertex>
        float flex = max(0.0, 0.60 - transformed.x);
        transformed.z += flex * flex * 0.063 * sin(waterTime * tailSpeed + tailPhase + transformed.x * 3.1);
      `);
    } else if (motion?.kind === 'plant') {
      shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', `
        #include <begin_vertex>
        float bend = max(0.0, transformed.y);
        transformed.x += bend * bend * 0.065 * sin(waterTime * 1.3 + modelMatrix[3].x * 2.4 + bend);
        transformed.z += bend * bend * 0.035 * cos(waterTime * 1.13 + modelMatrix[3].z * 2.5 + bend);
      `);
    }
    shader.vertexShader = shader.vertexShader.replace('#include <worldpos_vertex>', `
      #include <worldpos_vertex>
      vec4 aquariumPosition = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
        aquariumPosition = instanceMatrix * aquariumPosition;
      #endif
      waterPoint = (modelMatrix * aquariumPosition).xyz;
    `);
    shader.fragmentShader = 'uniform float waterTime; varying vec3 waterPoint;\n' + shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
      vec2 p = waterPoint.xz * 3.1 + vec2(waterPoint.y * .39, waterPoint.y * .77);
      float u = sin(p.x + sin(p.y * 1.39 + waterTime * .62) * .86 + waterTime * .29);
      float v = cos(p.y + sin(p.x * 1.76 - waterTime * .38) * .61 - waterTime * .44);
      float web = pow(max(0.0, 1.0 - abs(u + v)), 10.0) + .34 * pow(max(0.0, 1.0 - abs(u - v)), 12.0);
      float lightPool = .45 + .55 * exp(-.022 * dot(waterPoint.xz + vec2(2.4, 4.1), waterPoint.xz + vec2(2.4, 4.1)));
      outgoingLight += diffuseColor.rgb * vec3(.38, .55, .45) * web * lightPool;
      #include <opaque_fragment>
    `);
  };
  return material;
}

export function tube(points, radius, material, count = 14) {
  const curve = new THREE.CatmullRomCurve3(points.map(point => new THREE.Vector3(...point)));
  return new THREE.Mesh(new THREE.TubeGeometry(curve, count, radius, 6, false), material);
}
