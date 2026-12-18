import * as THREE from './vendor/three.module.min.js';
import { paintTexture, randomGenerator, tube, waterMaterial } from './materials.js';

export function box(parent, material, width, height, depth, x, y, z) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(width,height,depth),material);
  mesh.position.set(x,y,z);
  mesh.castShadow = mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function timberTexture() {
  return paintTexture(512,256,(ctx,w,h)=>{
    const random = randomGenerator(1420);
    const gradient = ctx.createLinearGradient(0,0,16,h);
    gradient.addColorStop(0,'#3e3327');
    gradient.addColorStop(.24,'#79543a');
    gradient.addColorStop(.71,'#6d4b38');
    gradient.addColorStop(1,'#44372b');
    ctx.fillStyle=gradient;
    ctx.fillRect(0,0,w,h);
    for (let i=0; i<570; i++) {
      const x=random()*w, y=random()*h, length=32+random()*190;
      ctx.strokeStyle=i%3===0?'rgba(195,144,89,.21)':'rgba(28,25,18,.22)';
      ctx.lineWidth=.38+random()*1.8;
      ctx.beginPath();
      ctx.moveTo(x-length,y-1);
      ctx.bezierCurveTo(x-length*.35,y+random()*10,x+length*.11,y-random()*7,x+length,y+2);
      ctx.stroke();
    }
    for (let i=0; i<100; i++) {
      const x=random()*w,y=random()*h, size=1+random()*12;
      ctx.fillStyle='rgba(44,72,39,.21)';
      ctx.beginPath();
      ctx.ellipse(x,y,size*2.0,size*.38,0,0,Math.PI*2);
      ctx.fill();
    }
  });
}

function hullPoint(x,t,side) {
  const along = x / 2.77;
  const taper = Math.pow(Math.max(.009, 1 - Math.pow(Math.abs(along), 2.65)), x>0?.78:.49);
  const y = .074 + t*1.22 + .21*along*along + .12*Math.max(0,along);
  const z = side * (.11+.77*Math.sin(t*1.62)) * taper;
  return [x,y,z];
}

function plankMesh(min,max,start,end,side) {
  const v=[],uv=[],indices=[];
  const segments = Math.max(2,Math.ceil((max-min)*8));
  for (let i=0; i<=segments; i++) {
    const p=i/segments,x=THREE.MathUtils.lerp(min,max,p);
    for (const t of [start,end]) {
      v.push(...hullPoint(x,t,side));
      uv.push(p, t===start?.02:.98);
    }
    if (i<segments) {
      const a=i*2;
      indices.push(a,a+2,a+1,a+1,a+2,a+3);
    }
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(v,3));
  geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function cloth() {
  const vertices=[],uvs=[],indices=[];
  const cols=26, rows=14;
  for(let i=0;i<=cols;i++) {
    const u=i/cols;
    const length= .82 + .30*Math.sin(u*3.12) - .43*u + .08*Math.sin(u*27) + .067*Math.sin(u*51);
    for(let j=0;j<=rows;j++){
      const v=j/rows;
      vertices.push(.36+u*1.61-.17*v,3.22-u*.33-v*length,-.02+Math.sin(u*3.2)*v*.35+.08*Math.sin(u*8-v*3));
      uvs.push(u,1-v);
      if(i===cols||j===rows)continue;
      const a=i*(rows+1)+j,b=a+rows+1;
      if((i>13&&i<17&&j>7&&j<12)||(i>22&&j>10))continue;
      indices.push(a,b,a+1,b,b+1,a+1);
    }
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

export function addWreck(scene,clock,floor) {
  const random = randomGenerator(82);
  const group = new THREE.Group();
  group.position.set(.73,floor(.73,-7.03)-.13,-7.03);
  group.rotation.set(.06,-.32,-.062);
  scene.add(group);
  const wood = timberTexture();
  const dark = waterMaterial(clock,{ color:'#433427',map:wood,roughness:.91 });
  const trim = waterMaterial(clock,{ color:'#a37e59',map:wood,roughness:.89 });
  const metal = waterMaterial(clock,{ color:'#806745',metalness:.42,roughness:.65 });
  const rope = waterMaterial(clock,{ color:'#584d2e',roughness:1 });
  const planks=Array.from({ length:6 },()=>waterMaterial(clock,{
    color:new THREE.Color().setHSL(.102+random()*.033,.15+random()*.17,.46+random()*.27),
    map:wood,side:THREE.DoubleSide,roughness:.92
  }));
  for (const side of [-1,1]) {
    for (let strip=0;strip<8;strip++){
      const t=strip/8, ending=(strip+1)/8-.0057;
      const cuts=[-2.72,-1.87+(strip%3)*.23,-.60+(strip%2)*.36,.78+(strip%3)*.13,1.85,2.75];
      for (let i=0;i<cuts.length-1;i++){
        if ((side===1 && strip>=5 && ((i===1 && strip!==6)||(i===2 && strip===7))) ||
            (side===-1 && ((i===2 && strip===7)||(i===3 && strip===6)))) continue;
        const board=new THREE.Mesh(plankMesh(cuts[i],cuts[i+1]-.012,t,ending,side),planks[(i+strip+side+2)%planks.length]);
        board.receiveShadow=board.castShadow=true;
        group.add(board);
      }
    }
    for (const [start,end] of [[-2.72,-1.67],[-.56,2.71]]) {
      const points=Array.from({length:16},(_,i)=>{
        const pt=hullPoint(THREE.MathUtils.lerp(start,end,i/15),1,side);
        pt[1]+=.017;
        return pt;
      });
      const rail=tube(points,.042,trim,34);
      rail.castShadow=rail.receiveShadow=true;
      group.add(rail);
    }
  }
  for (let x=-1.66;x<=2.18;x+=.34) {
    const rim=hullPoint(x,.96,1);
    const rib=tube([[x,rim[1]+.02,-rim[2]],[x,.88,-rim[2]*.91],[x,.22,-.15],[x,.22,.15],[x,.87,rim[2]*.90],[x,rim[1]+.035,rim[2]]],.033,trim,18);
    group.add(rib);
  }
  for (let i=0;i<13;i++) {
    const z=-.665+i*.104;
    const length=2.58-Math.abs(z)*1.21;
    box(group,planks[i%planks.length],length,.040,.094,.94,1.16,z);
    if(i!==2 && i!==7)box(group,trim,.96-Math.abs(z)*.27,.044,.094,-1.8,1.24,z);
  }
  for (const x of [-1.52,-2.16]) for (const z of [-.51,.51]) {
    const post=box(group,trim,.074,.63,.071,x,1.50,z);
    post.rotation.z=(random()-.5)*.09;
  }
  for (const z of [-.48,.48]) {
    for (const x of [-1.62,-1.91,-2.18]) {
      box(group,dark,.22,.31,.044,x,1.41,z);
      box(group,trim,.22,.042,.055,x,1.62,z);
    }
  }
  const roof=box(group,trim,.87,.091,1.14,-1.88,1.78,.01);
  roof.rotation.z=.08;
  const beam=box(group,trim,1.18,.075,.10,-1.39,1.15,.26);
  beam.rotation.y=.19;

  const mast=new THREE.Mesh(new THREE.CylinderGeometry(.070,.113,2.35,10),trim);
  mast.position.set(.31,2.25,.03);
  mast.rotation.z=-.062;
  mast.castShadow=mast.receiveShadow=true;
  group.add(mast);
  group.add(tube([[-.38,3.40,.01],[.38,3.29,.0],[1.49,3.08,-.045],[2.03,2.96,-.06]],.047,trim,20));
  group.add(tube([[.40,3.31,.02],[.18,2.71,.08],[-.52,1.65,.38],[-1.08,1.27,.72]],.012,rope,19));
  group.add(tube([[.45,3.33,-.03],[.91,2.85,-.2],[1.73,2.0,-.54],[2.25,1.31,-.64]],.011,rope,20));
  group.add(tube([[2.02,2.96,-.08],[1.93,2.40,-.10],[1.79,1.67,.04],[2.16,1.43,.51]],.010,rope,20));
  const sailMap=paintTexture(380,260,(ctx,w,h)=>{
    ctx.fillStyle='#93876b';
    ctx.fillRect(0,0,w,h);
    for(let i=0;i<800;i++){
      ctx.strokeStyle=i%2?'rgba(81,70,44,.14)':'rgba(226,209,150,.15)';
      ctx.beginPath();
      const x=random()*w,y=random()*h;
      ctx.moveTo(x,y);ctx.lineTo(x+random()*147,y+(random()-.5)*3);
      ctx.stroke();
    }
    for(let x=28;x<w;x+=74){
      ctx.fillStyle='rgba(26,41,32,.22)';
      ctx.fillRect(x,0,2,h);
    }
  });
  const sail = new THREE.Mesh(cloth(),waterMaterial(clock,{ map:sailMap, side:THREE.DoubleSide,roughness:1 }));
  sail.castShadow = sail.receiveShadow = true;
  group.add(sail);

  const bowsprit=box(group,trim,.96,.084,.11,2.76,1.43,0);
  bowsprit.rotation.z=.31;
  for(let i=0;i<10;i++){
    const x=-2.38+i*.51;
    for (const side of [-1,1]) {
      const [px,py,pz]=hullPoint(x,.82,side);
      const fastener=new THREE.Mesh(new THREE.SphereGeometry(.026,8,5),metal);
      fastener.scale.z=.55;
      fastener.position.set(px,py,pz+side*.008);
      group.add(fastener);
    }
  }
  return { wood, metal };
}

export function addTreasure(scene,clock,floor,wood,brass) {
  const group=new THREE.Group();
  const x=-2.22,z=-5.05;
  group.position.set(x,floor(x,z)+.015,z);
  group.rotation.y=-.30;
  scene.add(group);
  const slats=waterMaterial(clock,{map:wood,color:'#ce9a6d',roughness:.81});
  const trim=waterMaterial(clock,{color:'#a9823b',roughness:.41,metalness:.59});
  const lining=waterMaterial(clock,{color:'#39271e',roughness:.9});
  box(group,slats,.94,.36,.53,0,.18,0);
  box(group,lining,.81,.067,.42,0,.366,0);
  for(let i=0;i<4;i++)box(group,slats,.939,.056,.020,0,.066+i*.083,.270);
  for(const x of [-.33,.33]){
    box(group,trim,.074,.38,.026,x,.18,.288);
    box(group,trim,.074,.048,.54,x,.021,0);
  }
  const lid = new THREE.Group();
  lid.position.set(0,.354,-.26);
  lid.rotation.x=-.68;
  group.add(lid);
  for(let i=0;i<5;i++){
    const board=box(lid,slats,.94,.089,.101,0,.062+Math.sin(i/4*Math.PI)*.061,.052+i*.105);
    board.rotation.x=.23-i*.116;
  }
  for(const x of [-.327,.327]){
    lid.add(tube([[x,.09,.014],[x,.159,.23],[x,.123,.44],[x,.071,.542]],.029,trim,12));
  }
  box(group,trim,.14,.116,.045,0,.303,.294);
  box(group,brass,.028,.049,.010,0,.307,.321);
  const random=randomGenerator(719);
  const gold=waterMaterial(clock,{color:'#cfa44b',roughness:.33,metalness:.53});
  const coins=new THREE.InstancedMesh(new THREE.CylinderGeometry(.039,.039,.012,12),gold,45);
  const dummy=new THREE.Object3D();
  for(let i=0;i<45;i++){
    if(i<25)dummy.position.set((random()-.5)*.74,.405+random()*.043,(random()-.5)*.40);
    else dummy.position.set((random()-.5)*1.32,.023+random()*.012,.34+random()*.45);
    dummy.rotation.set(random()*.27,random()*6.28,random()*.34);
    dummy.updateMatrix();
    coins.setMatrixAt(i,dummy.matrix);
  }
  group.add(coins);
  return group;
}
