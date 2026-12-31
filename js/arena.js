import * as THREE from 'three';
import { buildings } from './buildings.js';
import { props } from './props.js';
import { bounds, blocks, crossings, pavement } from './layout.js';
import { interiors } from './interiors.js';

function asphalt(scene, rand) {
  const canvas = document.createElement('canvas');
  canvas.width=1024;
  canvas.height=4096;
  const g=canvas.getContext('2d');
  g.fillStyle='#48484b';
  g.fillRect(0,0,1024,4096);
  for(let i=0;i<3200;i++) {
    g.fillStyle=rand()<.5?'#161c2119':'#a79c8c0d';
    g.beginPath();
    g.ellipse(rand()*1024,rand()*4096,rand()*65,rand()*86,rand()*6.28,0,Math.PI*2);
    g.fill();
  }
  g.fillStyle='#d5ccad';
  for(let x of [77,938]) g.fillRect(x,0,7,4096);
  for(let y=0;y<4096;y+=270) {
    for(let x of [297,719]) g.fillRect(x,y,8,104);
  }
  g.fillStyle='#e7a444';
  for(let x of [498,519]) g.fillRect(x,0,8,4096);
  for(const z of crossings) {
    const y=(z+100)*4096/180;
    g.fillStyle='#48484b';
    g.fillRect(0,y-170,1024,340);
    g.fillStyle='#d5ccad';
    for(let x=85;x<924;x+=68) {
      for(const offset of [-194,136]) g.fillRect(x,y+offset,41,58);
    }
  }
  function crack(x,y,angle,n,width) {
    g.beginPath();
    g.moveTo(x,y);
    const forks=[];
    for (let j=0;j<n;j++) {
      angle+=(rand()-.5)*1.5;
      x+=Math.sin(angle)*13;
      y+=Math.cos(angle)*13;
      g.lineTo(x,y);
      if (width>1 && rand()<.14) forks.push([x,y,angle+1.1,7,width*.45]);
    }
    g.strokeStyle='#1b1b1ef5';
    g.lineWidth=width;
    g.stroke();
    for(const fork of forks) crack(...fork);
  }
  for(let i=0;i<225;i++) crack(rand()*1024,rand()*4096,rand()*6,rand()*29,rand()*4);
  for(let j=0;j<32000;j++) {
    g.fillStyle=rand()<.5?'#20232960':'#535152cf';
    g.fillRect(rand()*1024,rand()*4096,rand()*8,rand()*5);
  }
  const pixels=g.getImageData(0,0,1024,4096);
  for(let i=0;i<pixels.data.length;i+=4) {
    const n=(rand()-.5)*44;
    for(let j=0;j<3;j++) pixels.data[i+j]+=n;
  }
  g.putImageData(pixels,0,0);
  const texture=new THREE.CanvasTexture(canvas);
  texture.colorSpace=THREE.SRGBColorSpace;
  texture.anisotropy=4;
  const road=new THREE.Mesh(new THREE.PlaneGeometry(18.1,180), new THREE.MeshStandardMaterial({map:texture,roughness:.79}));
  road.rotation.x=-Math.PI/2;
  road.position.z=-10;
  road.receiveShadow=true;
  scene.add(road);
  for(const side of [-1,1]) {
    const extension=road.clone();
    extension.position.z+=side*180;
    scene.add(extension);
  }
  // Continuous ground under the entire skyline, also visible from upper floors.
  const ground=new THREE.Mesh(new THREE.PlaneGeometry(700,800),
    new THREE.MeshLambertMaterial({color:0x57534f}));
  ground.position.y=-.065;
  ground.rotation.x=-Math.PI/2;
  ground.receiveShadow=true;
  scene.add(ground);

  // Paint soft contact shadows onto the road before its first GPU upload.
  return (x,z,w,d,angle=0) => {
    g.save();
    g.scale(canvas.width/18.1,canvas.height/180);
    g.translate(x+9.05,z+100);
    g.rotate(-angle);
    g.scale(w*.76,d*.76);
    const shade=g.createRadialGradient(0,0,.24,0,0,1);
    shade.addColorStop(0,'#06070ce6');
    shade.addColorStop(.64,'#0c101487');
    shade.addColorStop(1,'#0a0c1100');
    g.fillStyle=shade;
    g.fillRect(-1,-1,2,2);
    g.restore();
  };
}

function fence(scene,box,offset,sideways=false) {
  const points=[];
  const half=sideways ? (bounds.south-bounds.north)/2 : bounds.halfWidth;
  const position=(u,y)=>sideways ? [offset,y,u-10] : [u,y,offset];
  for(let u=-half;u<=half;u+=2) {
    box(...position(u,1.97),.105,4.1,.105,0x444442);
    box(...position(u,4.18),.09,.75,.09,0x3d3a39,0,sideways?0:.49,sideways?.49:0);
  }
  for(const y of [.15,1.9,3.8,4.15,4.5]) {
    box(...position(0,y),sideways?.055:2*half,.055,sideways?2*half:.055,0x373a38);
  }
  for(let u=-half-3.8;u<half;u+=.29) {
    const start=Math.max(0,-half-u), end=Math.min(3.8,half-u);
    for(const s of [-1,1]) points.push(...position(s*(u+start),start),...position(s*(u+end),end));
  }
  const wire=new THREE.BufferGeometry();
  wire.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
  scene.add(new THREE.LineSegments(wire,new THREE.LineBasicMaterial({color:0x1e2224})));
}

function streets({scene,box}) {
  for(const side of [-1,1]) {
    fence(scene,box,side*bounds.halfWidth,true);
    for(const z of blocks) {
      if(crossings.includes(z)) {
        box(side*46,-.08,z,73.9,.16,15,0x48484b);
        for(let x=11;x<80;x+=4) box(x*side,.005,z,1.8,.01,.115,0xc0ad76);
        for(let i=-5;i<=5;i++) box(11*side,.005,z+i,2,.01,.52,0xcac3b0);
        continue;
      }
      box(side*17.5,pavement-.14,z,17,.28,15,0x706f6d);
      for(let j=0;j<10;j++) {
        const pos=z-6.75+j*1.5;
        box(9.11*side,.06,pos,.22,.14,1.47,0x99938c);
        box(11*side,.121,pos,3.72,.013,1.474,0x88847b);
      }
    }
    const edge=side<0 ? bounds.north : bounds.south;
    fence(scene,box,edge);
    for(const s of [-1,1]) {
      box(s*12.1,-.052,edge+side*51,6.1,.19,98,0x777470);
      for(let i=1;i<=7;i++) {
        const z=edge+side*(i*13);
        box(s*10,.99,z,.31,2,.31,0x43403d);
        box(s*10,3.9,z,.14,6,.14,0x323336);
        box(s*9,6.8,z,2.2,.15,.14,0x323336);
        box(s*8,6.72,z,.97,.2,.4,0x544e42);
      }
    }
  }
}

// World-space noise keeps concrete grain consistent on boxes of any size.
function weatheredMaterial(rand) {
  const pixels=new Uint8Array(256*256);
  for(let i=0;i<pixels.length;i++) pixels[i]=rand()*255;
  const map=new THREE.DataTexture(pixels,256,256,THREE.RedFormat);
  map.wrapS=map.wrapT=THREE.RepeatWrapping;
  map.magFilter=THREE.LinearFilter;
  map.generateMipmaps=true;
  map.minFilter=THREE.LinearMipmapLinearFilter;
  map.needsUpdate=true;
  const material=new THREE.MeshLambertMaterial();
  material.onBeforeCompile=shader=>{
    shader.uniforms.grain={value:map};
    shader.vertexShader='varying vec3 worldPos;\n'+shader.vertexShader.replace('#include <project_vertex>',
      '#include <project_vertex>\nworldPos=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;');
    shader.fragmentShader='varying vec3 worldPos; uniform sampler2D grain;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 uvG=worldPos.xz + worldPos.y*vec2(.72,-.83);
      float patina=texture2D(grain,uvG*.015).r*.29+texture2D(grain,uvG*.32).r*.39;
      diffuseColor.rgb *= (.64+patina)*mix(.64,1.,smoothstep(0.,2.8,worldPos.y));
    `);
  };
  return material;
}

export function createArena(scene) {
  let seed=942;
  function rand() {
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return seed/4294967296;
  }
  const obstacles=[], batches=new Map(), dummy=new THREE.Object3D();
  function collider(x,z,w,d,maxY,minY=0) {
    obstacles.push({minX:x-w/2,maxX:x+w/2,minZ:z-d/2,maxZ:z+d/2,minY,maxY});
  }
  function box(x,y,z,w,h,d,color,ry=0,rz=0,rx=0) {
    dummy.position.set(x,y,z);
    dummy.rotation.set(rx,ry,rz,'YXZ');
    dummy.scale.set(w,h,d);
    dummy.updateMatrix();
    const key=Math.floor(z/16)+':'+Math.floor(x/12);
    if(!batches.has(key)) batches.set(key,[]);
    batches.get(key).push([dummy.matrix.clone(),color]);
  }
  const shadow=asphalt(scene,rand);
  const kit={scene,box,rand,collider,shadow};
  streets(kit);
  buildings(kit);
  interiors(kit);
  props(kit);
  const geometry=new THREE.BoxGeometry(), material=weatheredMaterial(rand);
  for(const batch of batches.values()) {
    const mesh=new THREE.InstancedMesh(geometry,material,batch.length);
    batch.forEach(([matrix,color],i)=>{
      mesh.setMatrixAt(i,matrix);
      mesh.setColorAt(i,new THREE.Color(color));
    });
    mesh.receiveShadow=mesh.castShadow=true;
    scene.add(mesh);
  }
  // Keep the physics lookup local even in the most detailed rooms.
  const cells=new Map();
  const cell=n=>Math.floor(n/5);
  for(const b of obstacles) {
    for(let i=cell(b.minX-.5);i<=cell(b.maxX+.5);i++) {
      for(let j=cell(b.minZ-.5);j<=cell(b.maxZ+.5);j++) {
        const key=100*i+j;
        if(!cells.has(key)) cells.set(key,[]);
        cells.get(key).push(b);
      }
    }
  }
  const empty=[];
  return (x,z)=>cells.get(100*cell(x)+cell(z)) ?? empty;
}
