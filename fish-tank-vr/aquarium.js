import * as THREE from './vendor/three.module.min.js';
import { randomGenerator } from './materials.js';
import { addFish } from './fish.js?v=2';
import { addReef, floorHeight } from './reef.js';
import { addWreck, addTreasure } from './wreck.js';

const glassCenter = 2.63;
const eyeDistance = 8.7;

export function frameGlass(camera, width, height, view) {
  const aspect = width / height;
  const halfHeight = (5.5 + Math.max(0,1.58-aspect)*.72) * .5;
  const halfWidth = halfHeight * aspect;
  const {x,y,distance} = view;
  const z = eyeDistance * distance;
  const near = camera.near, scale = near / z;
  camera.position.set(x,glassCenter+y,z);
  // Keep the four glass corners on the viewport boundaries as the eye moves.
  camera.projectionMatrix.makePerspective(
    (-halfWidth-x)*scale, (halfWidth-x)*scale,
    (halfHeight-y)*scale, (-halfHeight-y)*scale,
    near,camera.far
  );
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  camera.updateMatrixWorld();
}

function addWater(scene,clock) {
  const water = new THREE.ShaderMaterial({
    uniforms: { time:clock },
    side: THREE.DoubleSide,
    vertexShader: `
      varying vec2 waves;
      void main(){
        waves = position.xy;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0);
      }
    `,
    fragmentShader: `
      varying vec2 waves;
      uniform float time;
      void main(){
        vec2 p=waves*.9;
        float ripple=sin(p.x*3.3+sin(p.y*2.8-time*.74)*1.6+time*.85);
        ripple+=sin(p.y*4.4+sin(p.x*2.7-time*.65)*.92-time*.75);
        float net=pow(max(0.0,1.0-abs(ripple)),8.3);
        float window=exp(-.05*dot(p+vec2(1.4,-1.0),p+vec2(1.4,-1.0)));
        vec3 base=mix(vec3(.055,.218,.283),vec3(.24,.56,.62), window*.72+.29*net);
        gl_FragColor=vec4(base,1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });
  const surface=new THREE.Mesh(new THREE.PlaneGeometry(29,23),water);
  surface.rotation.x=-Math.PI*.5;
  surface.position.set(0,5.59,-9.40);
  scene.add(surface);

  const horizon=new THREE.ShaderMaterial({
    uniforms: { time:clock },
    vertexShader: `
      varying vec2 wall;
      void main(){
        wall = position.xy;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0);
      }
    `,
    fragmentShader: `
      uniform float time;
      varying vec2 wall;
      void main(){
        float gradient = smoothstep(-2.4,4.9,wall.y);
        vec2 o=wall-vec2(-3.4,2.9);
        float glow=exp(-.046*dot(o,o));
        float rays=pow(.5+.5*sin(2.4*wall.x+.59*wall.y+sin(wall.x*.55-time*.28)),5.0);
        vec3 waterColor=mix(vec3(.008,.054,.083),vec3(.036,.235,.276),gradient);
        gl_FragColor=vec4(waterColor + glow*vec3(.022,.150,.154) + rays*gradient*glow*.055,1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });
  const back = new THREE.Mesh(new THREE.PlaneGeometry(48,18),horizon);
  back.position.set(0,0,-21);
  scene.add(back);

  for(const [x,z,w,lean,opacity] of [[-5,-5.9,2.3,3.9,.13],[-3.7,-4.4,1.5,3.0,.12],[-1.9,-8.5,1.51,3.8,.15],[-.1,-10.0,2.3,2.9,.10],[2.5,-8.9,1.30,2.2,.065]]) {
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute([
      x-w*.31,5.58,z,x+w*.31,5.58,z,
      x+lean-w*.94,.03,z-.7,x+lean+w*.94,.03,z-.7
    ],3));
    geometry.setAttribute('uv',new THREE.Float32BufferAttribute([0,1,1,1,0,0,1,0],2));
    geometry.setIndex([0,2,1,1,2,3]);
    const material=new THREE.ShaderMaterial({
      uniforms:{ time:clock, strength:{value:opacity} },
      transparent:true, depthWrite:false, blending:THREE.AdditiveBlending, side:THREE.DoubleSide,
      vertexShader:`
        varying vec2 beam;
        void main(){beam=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
      `,
      fragmentShader:`
        uniform float time;
        uniform float strength;
        varying vec2 beam;
        void main(){
          float edge=pow(max(0.0,sin(beam.x*3.14159)),2.1);
          float fall=smoothstep(0.0,.82,beam.y)*(1.0-smoothstep(.91,1.04,beam.y));
          float shimmer=.71+.29*sin(17.0*beam.x+time*.76+2.1*beam.y);
          gl_FragColor=vec4(.22,.76,.75,strength*edge*fall*shimmer);
        }
      `
    });
    scene.add(new THREE.Mesh(geometry,material));
  }
}

function addParticles(scene, clock, pixelRatio) {
  const random=randomGenerator(2029);
  for(const bubbles of [false,true]){
    const count=bubbles?47:315;
    const positions=[], phasing=[];
    for(let i=0;i<count;i++){
      positions.push(bubbles? 2.7+random()*.85 : (random()-.5)*20,
        random()*5.3,bubbles? -7.35+random()*.67 : -.45-random()*16);
      phasing.push(random()*7);
    }
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    geo.setAttribute('phase',new THREE.Float32BufferAttribute(phasing,1));
    const material=new THREE.ShaderMaterial({
      uniforms:{ time:clock, bubble:{value:Number(bubbles)}, dpr:pixelRatio },
      transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
      vertexShader:`
        uniform float time;
        uniform float bubble;
        uniform float dpr;
        attribute float phase;
        varying float glint;
        void main(){
          vec3 pos=position;
          pos.x+=sin(time*.53+phase+pos.y)*(.09+bubble*.18);
          pos.y=mod(pos.y+time*(.09+bubble*.46)+phase,5.55);
          vec4 point=modelViewMatrix*vec4(pos,1.0);
          gl_Position=projectionMatrix*point;
          gl_PointSize=clamp((19.+bubble*38.)*(.62+fract(phase)*.55)/(-point.z),.85,8.6)*dpr;
          glint=(.6+.4*sin(time+phase))*smoothstep(.0,.35,pos.y)*(1.0-smoothstep(4.9,5.55,pos.y));
        }
      `,
      fragmentShader:`
        uniform float bubble;
        varying float glint;
        void main(){
          vec2 p=gl_PointCoord-.5;
          float radius=length(p);
          float mote=(1.0-smoothstep(.06,.48,radius))*.23;
          float ring=(1.0-smoothstep(.36,.50,radius))*smoothstep(.26,.40,radius)*.58;
          float gleam=(1.0-smoothstep(.0,.18,length(p-vec2(-.18,-.20))))*.50;
          gl_FragColor=vec4(.66,.9,.84,glint*mix(mote,ring+gleam,bubble));
        }
      `
    });
    scene.add(new THREE.Points(geo,material));
  }
}

export function openAquarium(container) {
  const renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'});
  renderer.outputColorSpace=THREE.SRGBColorSpace;
  renderer.toneMapping=THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure=.92;
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate=false;
  renderer.shadowMap.needsUpdate=true;
  renderer.domElement.setAttribute('aria-hidden','true');
  container.append(renderer.domElement);

  const scene=new THREE.Scene();
  scene.background=new THREE.Color('#143e48');
  scene.fog=new THREE.Fog('#247781',8.6,31.3);
  const camera=new THREE.PerspectiveCamera(43,1,.12,64);
  const clock={value:0}, pixelRatio={value:1};

  const ambient=new THREE.HemisphereLight('#addfdb','#6c7259',2.07);
  scene.add(ambient);
  const sun=new THREE.DirectionalLight('#fff2cb',2.27);
  sun.position.set(-4.1,8,2.3);
  sun.target.position.set(.8,.2,-5.5);
  sun.castShadow=true;
  Object.assign(sun.shadow.camera,{left:-9,right:9,top:8,bottom:-8,near:.5,far:26});
  sun.shadow.mapSize.set(1024,1024);
  sun.shadow.normalBias=.031;
  sun.shadow.bias=-.00037;
  scene.add(sun,sun.target);
  const rim=new THREE.DirectionalLight('#76dce3',1.02);
  rim.position.set(2.3,5.2,-10.6);
  scene.add(rim);

  addWater(scene,clock);
  addReef(scene,clock);
  const {wood,metal}=addWreck(scene,clock,floorHeight);
  addTreasure(scene,clock,floorHeight,wood,metal);
  const swim=addFish(scene,clock);
  addParticles(scene,clock,pixelRatio);

  let width=1,height=1,needsRender=true;
  const lastView={x:0,y:0,distance:1};
  function fit(){
    width=Math.max(1,container.clientWidth);
    height=Math.max(1,container.clientHeight);
    const ratio=Math.min(window.devicePixelRatio||1,1.65,Math.sqrt(2_350_000/(width*height)));
    pixelRatio.value=ratio;
    renderer.setPixelRatio(ratio);
    renderer.setSize(width,height,false);
    needsRender=true;
  }
  new ResizeObserver(fit).observe(container);
  fit();

  return (view,time)=>{
    if(!needsRender&&time===clock.value&&Math.abs(view.x-lastView.x)<.0005&&
      Math.abs(view.y-lastView.y)<.0005&&Math.abs(view.distance-lastView.distance)<.0001)return;
    needsRender=false;
    Object.assign(lastView,view);
    clock.value=time;
    swim(time);
    frameGlass(camera,width,height,view);
    renderer.render(scene,camera);
  };
}
