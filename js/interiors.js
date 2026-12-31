import * as THREE from 'three';
import { pavement, residences, storey } from './layout.js';

// The orange stencil is painted locally, with no external textures.
function stencil(scene,side,x,y,z,label,stairs=false) {
  const canvas=document.createElement('canvas');
  canvas.width=384;
  canvas.height=192;
  const g=canvas.getContext('2d');
  g.fillStyle='#df6826';
  g.fillRect(0,0,384,192);
  g.fillStyle='#221e1b';
  if(stairs) {
    for(let i=0;i<4;i++) g.fillRect(30+39*i,142-32*i,40,32+32*i);
    g.font='bold 142px Arial';
    g.fillText(side>0?'→':'←',198,134);
  } else {
    g.font='bold 136px Impact, sans-serif';
    g.textAlign='center';
    g.fillText(label,192,153);
    for(let i=0;i<3;i++) g.fillRect(18+i*19,25,10,142);
  }
  const map=new THREE.CanvasTexture(canvas);
  map.colorSpace=THREE.SRGBColorSpace;
  const mesh=new THREE.Mesh(new THREE.PlaneGeometry(1.48,.74),
    new THREE.MeshBasicMaterial({map}));
  mesh.rotation.y=stairs ? 0 : -side*Math.PI/2;
  mesh.position.set(side*x,y,z);
  scene.add(mesh);

}

export function interiors({box,collider,scene,rand}) {
  const metal=0x323132, orange=0xf67722, floor=0x81796f, concrete=0xa29785;
  const second=pavement+storey, roof=second+storey;
  let number=0;
  for(const center of residences) for(const side of [-1,1]) {
    const paint=[0x9b8a73,0x89908d,0x948778,0xb19778][number++];
    const stripe=side===1 ? 0x37525a : 0x714431;
    const part=(x,y,z,w,h,d,c,rx=0,rz=0)=>
      box(side*x,y,center+z,w,h,d,c,0,rz*side,rx);
    // Solids use bottom and top elevations so floor and collision align exactly.
    function solid(x,z,w,d,bottom,top,color) {
      part(x,(top+bottom)/2,z,w,top-bottom,d,color);
      collider(side*x,center+z,w,d,top,bottom);
    }

    // Open stairwell between the landing and the foot of the stairs.
    solid(16.2,0,6.6,15,second-.24,second,floor);
    for(const s of [-1,1]) solid(21.15,s*5.25,3.3,4.5,second-.24,second,floor);
    for(const y of [pavement,second]) {
      const upper=y===second;
      // Expansion joints and trim continue through the hall and front rooms.
      for(let j=0;j<9;j++) part(16.36,y+.003,-6+j*1.5,6.1,.005,.021,0x514d47);
      for(let j=0;j<4;j++) part(14.55+j*1.5,y+.005,0,.019,.005,14.4,0x514d47);
      for(const z of [-5.36,-2.1,1.14]) part(13.3,y+.09,z,.09,.18,2.96,stripe);
      for(const z of [-6.9,-3.74,-.45,2.83,6.65]) {
        part(12.83,y+1.53,z,.13,3.04,.21,concrete);
      }
      for(const s of [-1,1]) {
        solid(17.91,7.32*s,9.78,.34,y,y+storey-.22,paint);
        part(17.91,y+.62,7.137*s,9.7,1.14,.04,stripe);
        part(17.91,y+1.26,7.137*s,9.7,.059,.044,metal);
        for(let i=0;i<5;i++) {
          part(14+i*1.86,y+2.86,7.09*s,.15,.57,.16,metal);
        }
      }
      // Frames are separate solids. No invisible glass in the window openings.
      for(const front of [true,false]) {
        const x=front?13.08:22.64;
        solid(x,0,.4,15,y+2.62,y+storey-.22,paint);
        let edge=-7.5;
        for(const [a,b] of [[-6.64,-4.05],[-3.46,-.75],[-.12,2.44],[3.22,5.78]]) {
          solid(x,(edge+a)/2,.4,a-edge,y,y+2.62,paint);
          if(upper || a!==3.22) {
            solid(x,(a+b)/2,.4,b-a,y,y+.85,paint);
            solid(x,(a+b)/2,.57,b-a,y+.85,y+.93,concrete);
            part(x,y+2.55,(a+b)/2,.24,.1,b-a,metal);
            if(front && a<0) part(x,y+2.3,a+.39,.08,.51,.08,metal,.28);
          }
          edge=b;
        }
        solid(x,(edge+7.5)/2,.4,7.5-edge,y,y+2.62,paint);
      }
      // Broken interior partition, a short hallway and a room at each end.
      solid(16.62,-3.58,2.72,.24,y,y+3.18,concrete);
      solid(18.14,-4.54,.32,2.16,y,y+3.18,paint);
      solid(15.35,-1.84,.26,3.28,y,y+1.04,concrete);
      for(let j=0;j<7;j++) part(15.35,y+1.11,-3.18+j*.43,.24,.15+rand()*.28,.36,floor,rand()-.5);
      solid(16.22,2.72,2.48,.28,y,y+3.18,paint);
      part(16.22,y+.56,2.72,2.5,1.1,.31,stripe);
      solid(18.1,6.03,.22,2.24,y,y+3.18,concrete);
      part(16,y+3.02,5.1,4.9,.18,.18,metal);
      for(const z of [-5.8,1.5,5.6]) {
        part(14.25,y+3.06,z,.38,.16,1.55,metal);
        part(14.25,y+2.97,z,.29,.04,1.38,0xe3c996);
      }
      for(let i=0;i<70;i++) {
        const x=13.45+rand()*5.42;
        const z=rand()<.5 ? -6.86+rand()*2.2 : .1+rand()*2.15;
        part(x,y+.045,z,.07+rand()*.28,.09,.07+rand()*.29,rand()<.5?floor:0x544943,rand()*.37);
      }
    }

    // A continuous flight of 18 steps, each 19 cm high.
    const rise=storey/18;
    solid(19.37,0,.26,6,pavement,second,paint);
    for(let i=0;i<18;i++) {
      const y=pavement+(i+1)*rise, z=3-(i+.5)/3;
      solid(20.97,z,2.94,1/3,pavement,y,i%2?floor:concrete);
      part(20.97,y-.035,z+.17,2.91,.067,.018,i%3===0?orange:stripe);
    }
    // Guard rails around the second floor opening.
    for(let i=0;i<=6;i++) part(19.41,second+.51,-3+i,.075,1.02,.08,metal);
    solid(19.41,0,.12,6,second+.96,second+1.05,metal);
    collider(side*19.41,center,.12,6,second+.97,second);
    solid(21,3.08,3.13,.14,second,second+1.04,stripe);
    part(21,second+1.05,3.08,3.16,.071,.18,orange);
    part(22.36,second-1.71+.97,0,.074,.09,6.86,orange,Math.atan(storey/6));
    for(let i=0;i<5;i++) part(22.38,pavement+1.13+i*rise*4,2.7-i*1.33,.16,.09,.1,metal);

    // The next flight ends at a jagged gap, well below the third floor.
    for(let i=0;i<5;i++) {
      solid(17.28,-2.61+i/3,1.95,1/3,second,second+(i+1)*rise,concrete);
    }
    for(let i=0;i<8;i++) {
      part(16.47+i*.224,second+.86,-1.09,.043,.05,.52+rand()*.48,metal,rand()*.66);
    }
    solid(14.48,0,3.16,15,roof-.25,roof,concrete);
    solid(20.85,0,3.9,15,roof-.25,roof,concrete);
    for(const s of [-1,1]) solid(17.48,s*5.25,2.84,4.5,roof-.25,roof,concrete);
    part(17.38,roof-.35,2.55,2.42,.3,1.7,floor,-.46);
    for(let i=0;i<13;i++) {
      part(16.15+i*.217,roof-.35,2.3,.048,.08,1.96,metal,-rand()*.7);
    }
    for(let i=0;i<5;i++) {
      const z=6-i*3;
      part(22.1,roof+1.22,z,.42,2.6,3,paint);
      part(13.13,roof+.84,z,.48,1.7+rand()*1.37,.44,concrete);
      part(13.16,roof+.25,z,.55,.42+rand(),2.89,paint);
      part(14.6,roof+.65,z,2.74,.22,2.6,floor,rand()*.65,rand()-.5);
      for(let j=0;j<6;j++) part(13.1+rand(),roof+.72,z+rand(),.049,2.2,.051,metal,rand()-.5);
    }
    // Exposed pipework and cable brackets on the back of each house.
    for(const z of [-3.76,2.84]) {
      part(22.98,3.59,z,.19,6.94,.18,metal);
      for(const y of [.6,2.63,4.52,6.4]) part(22.96,y,z,.32,.11,.29,concrete);
    }
    // Bright lintels mark both entrances. The sign faces the foot of the stairs.
    for(const x of [13.08,22.64]) {
      for(const s of [-1,1]) part(x,1.43,4.5+s*1.33,.52,2.63,.105,orange);
      part(x,2.79,4.5,.57,.17,2.76,orange);
    }
    part(12.54,3.45,4.5,1.42,.17,3.8,metal);
    part(12.71,2.03,6.62,.17,.87,1.61,metal);
    stencil(scene,side,12.61,2.03,center+6.62,'0'+number);
    part(19.35,1.82,3.05,1.6,.84,.105,metal);
    stencil(scene,side,19.35,1.82,center+3.12,'',true);
    for(const s of [-1,1]) {
      part(13.08,3.36,4.5+s*1.53,.84,.12,.12,metal,0,.61);
      part(13.08,3.59,4.5+s*1.53,.55,.09,.09,orange);
    }
  }
}
