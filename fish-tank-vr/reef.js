import * as THREE from './vendor/three.module.min.js';
import { paintTexture, randomGenerator, tube, waterMaterial } from './materials.js';
import { box } from './wreck.js';

export const floorHeight=(x,z)=>.087*Math.sin(x*1.24+z*.82)+.056*Math.sin(z*2+x*.6)+.13*Math.exp(-((x+3.45)**2+(z+3.02)**2)*.19);

function sandTexture() {
  const random = randomGenerator(721);
  return paintTexture(512,512,(ctx,w,h)=>{
    const image=ctx.createImageData(w,h);
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const ripple=Math.sin(y*.109+.90*Math.sin(x*.037)+Math.sin(x*.012)*1.30);
      const rippleEdge=Math.max(0,ripple)**4;
      const grain=random()*.105 + (random()>.941 ? -.095 : 0);
      const warmth=(grain+rippleEdge*.067-.025)*255;
      const k=(y*w+x)*4;
      image.data[k]=151+warmth;
      image.data[k+1]=132+warmth;
      image.data[k+2]=102+warmth;
      image.data[k+3]=255;
    }
    ctx.putImageData(image,0,0);
    for(let j=0;j<1000;j++){
      const r=random();
      ctx.fillStyle=j%3?'rgba(224,205,162,.46)':'rgba(71,65,44,.39)';
      ctx.beginPath();
      ctx.ellipse(random()*w,random()*h,.6+r*1.8,.4+r*.82,random()*Math.PI,0,2*Math.PI);
      ctx.fill();
    }
  });
}

function rockShape(seed, detail) {
  const g=new THREE.IcosahedronGeometry(1,detail);
  const p=g.attributes.position;
  const tint=[];
  const sand=new THREE.Color('#847e65'),green=new THREE.Color('#3f6256'),dark=new THREE.Color('#484c46');
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    const noise=Math.sin(x*5.1+seed)*Math.cos(z*4.5+y*3.8+seed)+.46*Math.sin(x*12.8+z*7.7+y*11.0);
    const r=1+ .14*noise+.075*Math.cos(y*5.+z*9.1);
    p.setXYZ(i,x*r,y*r*(.95+.15*Math.sin(x+seed)),z*r);
    const band=Math.sin(y*21.+x*4.1+noise*1.49);
    const c=dark.clone().lerp(sand,THREE.MathUtils.clamp(.46+.29*noise+.19*band,0,1))
      .lerp(green,THREE.MathUtils.clamp((y-.12)*.66*noise,0,.68));
    tint.push(c.r,c.g,c.b);
  }
  g.setAttribute('color',new THREE.Float32BufferAttribute(tint,3));
  return g;
}

function addStones(scene,clock,random) {
  const material=waterMaterial(clock,{vertexColors:true,roughness:.94});
  const geos=[rockShape(1.5,5),rockShape(5.6,5),rockShape(9.2,5)];
  const formations=[
    [-2.57,-1.92,1.01,.79,.51,.47,0],[-3.31,-2.28,.92,.60,.60,.34,1],[-2.80,-2.74,.87,1.06,.61,.53,2],
    [-2.20,-2.30,.55,.49,.32,.32,2],[-3.53,-1.82,.47,.32,.36,.19,0],[-2.94,-1.73,.58,.38,.42,.25,1],
    [3.61,-2.89,.81,.65,.62,.30,0],[3.12,-3.05,.88,.58,.54,.33,1],[4.15,-3.64,.56,.55,.65,.32,2],
    [4.16,-5.1,1.17,.94,.76,.38,1],[2.63,-6.78,.67,.28,.47,.14,1],[-2.93,-5.9,.92,.68,.66,.40,1],
    [-5.38,-8.4,1.34,1.04,1.13,.50,0],[5.6,-8.1,1.44,.87,1.03,.45,2],
    [-4.9,-10.6,1.79,2.07,1.61,.68,2],[4.0,-11.2,2.25,1.83,1.08,.65,2],[-.7,-12.8,2.44,.97,1.5,.38,1],
    [-6.54,-4.9,1.89,1.70,1.29,.82,0],[6.53,-5.85,1.51,1.58,1.26,.53,1],
    [-5.97,-12.9,1.94,1.99,1.8,.45,0],[6.6,-12.4,2.21,2.01,1.51,.76,1]
  ];
  for (const [x,z,sx,sy,sz,y,index] of formations) {
    const mesh=new THREE.Mesh(geos[index],material);
    mesh.position.set(x,y+floorHeight(x,z),z);
    mesh.scale.set(sx,sy,sz);
    mesh.rotation.set((random()-.5)*.44,random()*Math.PI,(random()-.5)*.25);
    mesh.castShadow=mesh.receiveShadow=true;
    scene.add(mesh);
  }
  const rubble=new THREE.InstancedMesh(rockShape(2,1),material,475);
  rubble.receiveShadow=true;
  const transform=new THREE.Object3D();
  for(let i=0;i<rubble.count;i++){
    const x=(random()-.5)*20,z=-.44-random()*15;
    const size=.019+random()**2*.16;
    transform.position.set(x,floorHeight(x,z)+size*.22,z);
    transform.scale.set(size*(.69+random()),size*(.32+random()*.48),size*(.53+random()*.64));
    transform.rotation.set(.3,random()*6.28,random()*.34);
    transform.updateMatrix();
    rubble.setMatrixAt(i,transform.matrix);
    rubble.setColorAt(i,new THREE.Color().setHSL(.09+random()*.15,.10+random()*.19,.45+random()*.30));
  }
  scene.add(rubble);
}

function leafMesh(x,z,angle,height,width,type) {
  const geometry=new THREE.PlaneGeometry(1,1,6,22);
  const v=geometry.attributes.position, colors=[];
  const dark=new THREE.Color(type===0?'#203d25':'#183b2b');
  const fresh=new THREE.Color(type===0?'#748449':'#50725a');
  const c=new THREE.Color();
  for(let i=0;i<v.count;i++){
    const t=v.getY(i)+.5, side=v.getX(i)*2;
    const blade= width*(.025+.975*Math.sin(t*Math.PI)**.72)*(1+.13*Math.sin(t*27+angle));
    const lean=.44*Math.pow(t,1.68);
    v.setXYZ(i,x+Math.cos(angle)*lean+Math.sin(angle)*side*blade,height*t,z+Math.sin(angle)*lean-Math.cos(angle)*side*blade+.061*(1-side*side)*Math.sin(t*4));
    c.copy(dark).lerp(fresh,t*.68+(1-Math.abs(side))*.22+.06*Math.cos(t*18+angle));
    colors.push(c.r,c.g,c.b);
  }
  geometry.computeVertexNormals();
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  return geometry;
}

function addKelp(scene,clock,random) {
  const blade = waterMaterial(clock,{vertexColors:true,side:THREE.DoubleSide,roughness:.76},{kind:'plant'});
  for(const [x,z,longest,count,type] of [[-4.27,-2.95,1.77,12,0],[-3.44,-5.46,1.88,9,0],[4.81,-5.80,2.91,13,1],[4.62,-9.4,3.63,15,1],[-5.28,-9.49,3.52,12,1],[.36,-12.95,2.96,11,0],[-1.25,-3.13,.55,6,0],[2.65,-3.63,.73,8,1]]){
    const group=new THREE.Group();
    group.position.set(x,floorHeight(x,z)-.03,z);
    scene.add(group);
    for(let i=0;i<count;i++){
      const a=6.28*random(),h=longest*(.45+random()*.57);
      const g=leafMesh((random()-.5)*.49,(random()-.5)*.42,a,h,(.055+random()*.063)*(longest>2?1.15:1),type);
      group.add(new THREE.Mesh(g,blade));
    }
  }
}

function addCorals(scene,clock,random) {
  const stems=new THREE.CylinderGeometry(.40,1,1,6);
  const colors=['#c88171','#ab605b','#cf9c7e','#846d9c'];
  const branches=[];
  for(const [x,z,height,type] of [[3.0,-2.28,1.21,1],[2.79,-2.39,.83,0],[3.6,-3.17,1.18,2],[-3.09,-2.47,.76,2],[-1.93,-4.12,.55,3],[3.37,-6.0,.93,3],[4.85,-6.51,1.17,1],[-3.66,-7.84,1.20,0]]){
    const origin=new THREE.Vector3(x,floorHeight(x,z)-.05,z);
    for(let i=0;i<7;i++){
      const angle=i*2.399+random()*.3, spread=height*(.16+random()*.51), rise=height*(.46+random()*.53);
      const mid=origin.clone().add(new THREE.Vector3(Math.cos(angle)*spread*.48,rise*.49,Math.sin(angle)*spread*.45));
      const end=origin.clone().add(new THREE.Vector3(Math.cos(angle)*spread,rise,Math.sin(angle)*spread));
      branches.push([origin,mid,height*.057,colors[type]],[mid,end,height*.041,colors[type]]);
      for(let fork=0;fork<2;fork++){
        const root=mid.clone().lerp(end,.25+fork*.33);
        const f=angle+(fork===0?-1:1)*(.45+random()*.71);
        const tip=root.clone().add(new THREE.Vector3(Math.cos(f)*height*.22,height*(.11+random()*.18),Math.sin(f)*height*.24));
        branches.push([root,tip,height*.024,colors[type]]);
      }
    }
  }
  const material=waterMaterial(clock,{roughness:.83});
  const flora=new THREE.InstancedMesh(stems,material,branches.length),transform=new THREE.Object3D();
  const unitY=new THREE.Vector3(0,1,0);
  for(const [i,[a,b,thickness,color]] of branches.entries()){
    const direction=b.clone().sub(a);
    transform.scale.set(thickness,direction.length()+.012,thickness);
    transform.position.copy(a).addScaledVector(direction,.5);
    transform.quaternion.setFromUnitVectors(unitY,direction.normalize());
    transform.updateMatrix();
    flora.setMatrixAt(i,transform.matrix);
    flora.setColorAt(i,new THREE.Color(color).multiplyScalar(.76+random()*.37));
  }
  flora.castShadow=flora.receiveShadow=true;
  scene.add(flora);
}

function starfish(scene,clock,x,z,scale) {
  const body=waterMaterial(clock,{color:'#cb8955',roughness:.83});
  const bumps=waterMaterial(clock,{color:'#e3b982',roughness:.70});
  const group=new THREE.Group(),shape=new THREE.SphereGeometry(1,14,9);
  group.position.set(x,floorHeight(x,z)+.034,z);
  group.scale.setScalar(scale);
  group.rotation.y=.48;
  scene.add(group);
  const center=new THREE.Mesh(shape,body);
  center.scale.set(.12,.058,.113);
  group.add(center);
  for(let i=0;i<5;i++){
    const angle=i/5*Math.PI*2,arm=new THREE.Group();
    arm.rotation.y=angle;
    group.add(arm);
    const base=new THREE.Mesh(shape,body);
    base.scale.set(.183,.037,.054);
    base.position.set(.143,-.014,0);
    arm.add(base);
    for(let j=0;j<8;j++){
      const bump=new THREE.Mesh(shape,bumps);
      bump.scale.setScalar(.008*(1.2-j/12));
      bump.position.set(.069+j*.028,.023-j*.0019,Math.sin(j*4.3)*.018);
      arm.add(bump);
    }
  }
}

function vessel(scene,clock,x,z,scale,colors) {
  const group = new THREE.Group();
  group.position.set(x,floorHeight(x,z)+.30*scale,z);
  group.rotation.set(-.27,.5,.91);
  group.scale.setScalar(scale);
  scene.add(group);
  const clay=waterMaterial(clock,{color:colors[0],roughness:.73});
  const rim=waterMaterial(clock,{color:colors[1],roughness:.82});
  const opening=new THREE.MeshBasicMaterial({color:'#182a25'});
  const contour=[[0,0],[.14,0],[.21,.1],[.27,.3],[.26,.47],[.22,.55],[.126,.64],[.102,.68],[.107,.77],[.145,.785],[.146,.82],[.116,.835],[.111,.79]].map(pt=>new THREE.Vector2(...pt));
  const jar=new THREE.Mesh(new THREE.LatheGeometry(contour,28),clay);
  jar.receiveShadow=jar.castShadow=true;
  group.add(jar);
  const hole=new THREE.Mesh(new THREE.CircleGeometry(.107,24),opening);
  hole.rotation.x=-Math.PI*.5;
  hole.position.y=.773;
  group.add(hole);
  for(const side of [-1,1]){
    group.add(tube([[side*.12,.72,0],[side*.28,.67,0],[side*.305,.53,.007],[side*.244,.44,0]],.033,rim,18));
  }
  for(const [rad,y] of [[.25,.48],[.264,.44],[.260,.40]]){
    const band=new THREE.Mesh(new THREE.TorusGeometry(rad,.011,5,28),rim);
    band.rotation.x=Math.PI*.5;
    band.position.y=y;
    group.add(band);
  }
}

function addDebris(scene,clock,random) {
  starfish(scene,clock,.75,-1.36,1.28);
  starfish(scene,clock,-3.4,-4.8,.92);
  vessel(scene,clock,2.52,-4.75,1.16,['#936a50','#644b37']);
  vessel(scene,clock,-.52,-5.4,.74,['#557c70','#34564d']);
  const shellMat=waterMaterial(clock,{color:'#c4b39e',vertexColors:true,roughness:.61});
  const shapes=rockShape(9,3);
  for(let i=0;i<13;i++){
    const x=(random()-.5)*9.7,z=-1.2-random()*6.4;
    const shell=new THREE.Mesh(shapes,shellMat);
    shell.position.set(x,floorHeight(x,z)+.021,z);
    shell.scale.set(.095+random()*.05,.059,.12);
    shell.rotation.y=random()*6.28;
    scene.add(shell);
  }
  const iron=waterMaterial(clock,{color:'#465955',roughness:.75,metalness:.41});
  const anchor=new THREE.Group();
  anchor.position.set(1.64,floorHeight(1.64,-4.23)+.09,-4.23);
  anchor.rotation.set(-1.37,.08,.69);
  scene.add(anchor);
  box(anchor,iron,.081,.87,.081,0,.14,0);
  box(anchor,iron,.42,.066,.085,0,.36,0);
  const ring=new THREE.Mesh(new THREE.TorusGeometry(.088,.019,7,19),iron);
  ring.position.y=.63;
  anchor.add(ring);
  anchor.add(tube([[-.39,-.13,0],[-.30,-.29,0],[0,-.35,0],[.30,-.29,0],[.39,-.13,0]],.036,iron,18));
}

export function addReef(scene,clock) {
  const sand=sandTexture();
  sand.wrapS=sand.wrapT=THREE.RepeatWrapping;
  sand.repeat.set(5.0,4.0);
  const ground=new THREE.PlaneGeometry(29,23,100,86);
  ground.rotateX(-Math.PI/2);
  ground.translate(0,0,-9.41);
  const p=ground.attributes.position;
  for(let i=0; i<p.count; i++)p.setY(i,floorHeight(p.getX(i),p.getZ(i)));
  ground.computeVertexNormals();
  const mesh=new THREE.Mesh(ground,waterMaterial(clock,{map:sand,roughness:.98}));
  mesh.receiveShadow=true;
  scene.add(mesh);
  const random=randomGenerator(313);
  addStones(scene,clock,random);
  addKelp(scene,clock,random);
  addCorals(scene,clock,random);
  addDebris(scene,clock,random);
}
