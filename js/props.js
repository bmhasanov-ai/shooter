import * as THREE from 'three';
import { bounds, residences, crossings, floorAt } from './layout.js';

export function props({scene,box,rand,collider,shadow}) {
  const steel=0x323336, tire=0x19191b, rust=0x79432b, glass=0x1e292f;
  const wirePoints=[];
  function cable(x,y,z,xx,yy,zz,sag) {
    for(let i=0;i<24;i++) {
      for(const t of [i/24,(i+1)/24]) {
        wirePoints.push(x+(xx-x)*t,y+(yy-y)*t-4*t*(1-t)*sag,z+(zz-z)*t);
      }
    }
  }

  const wheel=new THREE.CylinderGeometry(.36,.36,.25,14);
  const rubber=new THREE.MeshLambertMaterial({color:tire});
  const wheels=[];
  function wreck(x,z,angle,paint,taxi=false) {
    shadow(x,z,2.4,5.1,angle);
    const s=Math.sin(angle), c=Math.cos(angle);
    const part=(u,y,v,w,h,d,color,tilt=0)=>
      box(x+u*c+v*s,y,z-u*s+v*c,w,h,d,color,angle,0,tilt);
    if(Math.abs(x)<bounds.halfWidth && z>bounds.north && z<bounds.south) {
      for(let v=-1.65;v<2;v+=.55) collider(x+v*s,z+v*c,1.96,1.96,Math.abs(v)<1.1?1.54:.84);
    }
    part(0,.48,0,2,.48,4.52,paint);
    part(0,.75,-.29,2.04,.23,3.98,paint);
    part(0,.85,1.66,1.99,.18,1.42,paint,-.15);
    part(0,1.17,-.26,1.85,.72,1.98,glass);
    part(0,1.19,.86,1.83,.07,1.04,glass,.74);
    part(0,1.16,-1.42,1.8,.07,.87,steel,-.81);
    part(0,1.55,-.32,1.86,.11,1.89,paint,.035);
    for (const k of [-1,1]) {
      part(k*.935,1.16,-.33,.07,.7,.13,steel);
      part(k*.93,1.17,.92,.075,.09,1.08,paint,.74);
      part(k*.93,1.14,-1.39,.1,.12,.98,paint,-.81);
      part(k*1.065,.97,.83,.21,.115,.16,steel);
      part(k*.73,.64,2.267,.45,.17,.04,0xc0ad88);
      part(k*.73,.64,-2.267,.39,.2,.04,0x861c0b);
      part(k*1.024,.55,0,.03,.105,2.2,steel);
      for (const v of [-1.47,1.46]) {
        const mesh=new THREE.Object3D();
        mesh.position.set(x+k*.96*c+v*s,.33,z-k*.96*s+v*c);
        shadow(mesh.position.x,mesh.position.z,.49,.88,angle);
        mesh.rotation.set(0,angle,Math.PI/2,'YXZ');
        mesh.updateMatrix();
        wheels.push(mesh.matrix);
        part(k*1.09,.32,v,.05,.33,.33,steel);
        part(k*1.125,.32,v,.036,.13,.13,0x82786a);
      }
      if(taxi) for(let j=0;j<10;j++) part(k*1.026,.71+(j%2)*.084,j*.17-.78,.02,.09,.16,tire);
    }
    part(0,.38,2.29,2.1,.2,.16,steel,.17);
    part(0,.38,-2.3,1.97,.18,.16,steel);
    part(0,.62,2.27,.91,.2,.07,tire);
    for(let j=0;j<5;j++) part(.16*j-.32,.62,2.32,.04,.16,.03,steel);
    if(taxi) {
      part(0,1.69,-.32,.67,.2,.28,0xffac20);
      for(let j=0;j<4;j++) part(j*.135-.21,1.69,-.17,.075,.1,.02,steel);
    }
    for(let j=0;j<24;j++) {
      const u=rand()<.5?1:-1;
      part(u*1.026,.36+rand()*.45,rand()*3.8-1.9,.026,.05+rand()*.12,rand()*.44,rust,rand()-.5);
    }
  }
  wreck(4.05,14.4,-.79,0xd78c20,true);
  wreck(-5.3,5.2,.57,0x516063);
  wreck(6.6,-7.2,2.83,0x763729);
  wreck(-1,-30,1.31,0x526069);
  wreck(-6.3,-43,-.33,0x79432b);
  wreck(3,29,1.36,0x8c877e);
  wreck(-3,52,.84,0x4d565a);
  wreck(6,68,2.4,0x834c36);
  wreck(4,-69,-.38,0x686b66);
  wreck(-4,-86,-.81,0xa18b69);
  for(const z of crossings) {
    wreck(z<0?17:-17,z-3.68,1.64,0x586365);
  }
  for(const s of [-1,1]) {
    const edge=s<0?bounds.north:bounds.south;
    wreck(s*5,edge+s*10,1.15,0x6a483d);
    wreck(-s*4,edge+s*22,-.44,0x4d5453);
    wreck(s*2,edge+s*38,2.37,0x976842);
  }

  function barrier(x,z) {
    shadow(x,z,4.4,1.2);
    collider(x,z,3.45,.78,1.06);
    box(x,.18,z,3.46,.36,.8,0x908b83);
    box(x,.61,z,3.35,.93,.46,0xa6a098);
    box(x,.75,z,3.36,.41,.475,tire);
    for(let i=-1.35;i<1.46;i+=.51) box(x+i,.75,z,.23,.49,.5,0xf5a123,0,-.55);
    for(let k of [-1,1]) box(x+k,1.09,z,.2,.07,.07,steel);
  }
  for(const [x,z] of [[-5,17],[5,4],[1,-17],[-6,-23],[5,-36],[-4,-52],[6,-52],[-5,32]]) barrier(x,z);

  for(const [x,z] of [[4,-93],[-3,-78],[6,-57],[-5,62],[4,74]]) barrier(x,z);
  for(const z of crossings) {
    for(const s of [-1,1]) barrier(21*s,z+3.1);
  }
  for(const s of [-1,1]) {
    const edge=s<0?bounds.north:bounds.south;
    for(const x of [-6,-2,2,6]) barrier(x,edge+s*(x>0?16:6));
    for(let i=0;i<165;i++) {
      const x=rand()*18-9,z=edge+s*(2+rand()*35);
      box(x,.07,z,.14+rand()*.45,.09+rand()*.34,.25+rand()*.47,0x62584f,rand()*3,rand());
    }
  }

  for(const z of crossings) for(const side of [-1,1]) {
    const s=rand()<.5?-1:1;
    wreck(side*(34+rand()*5),z+s*3.5,side*(1.15+rand()*.84),s>0?0x785046:0x50565b);
    for(const i of [-1,1]) {
      const x=side*(43+i*2);
      box(x,.57,z-i*2.6,1.74,1.14,4.7,0x645d51);
      box(x,1.16,z-i*2.6,1.85,.13,4.8,0x373535);
      for(let k=0;k<4;k++) box(x,1.4,z-i*2.6+k-1.6,.15,.62,.11,rust,0,rand()-.5);
      box(31*side,3.55,z+i*6.6,.16,7.1,.16,steel);
      box(31*side,7.04,z+i*5.7,.16,.13,1.86,steel);
      box(31*side,6.97,z+i*4.62,.38,.21,1.16,0x524f4a);
    }
    for(let i=0;i<78;i++) {
      const size=.07+rand()*.36;
      box(side*(26.2+rand()*19),size*.2,z+rand()*14-7,size*1.35,size*.66,size,
        0x645a55,rand()*3,rand()*.8);
    }
  }
  const tyres=new THREE.InstancedMesh(wheel,rubber,wheels.length);
  wheels.forEach((matrix,index)=>tyres.setMatrixAt(index,matrix));
  tyres.castShadow=tyres.receiveShadow=true;
  scene.add(tyres);

  // Lamps, hanging power lines and damaged traffic lights.
  for(const side of [-1,1]) {
    for(let j=-3;j<=8;j++) {
      const z=24-15*j+(side===1?2:0), x=side*9.46;
      const bent=(j===2 && side===1) || (side===-1 && j===4);
      const tilt=bent?.86:.22;
      collider(x,z,.42,.42,5);
      box(x,.69,z,.36,1.32,.36,steel);
      box(x,3.2,z,.17,6.1,.17,steel);
      box(x-side*Math.sin(tilt)*1.6,6.14+Math.cos(tilt)*1.6,z,.15,3.27,.15,steel,0,side*tilt);
      const tip=x-side*Math.sin(tilt)*3.2;
      const top=6.14+Math.cos(tilt)*3.2;
      box(tip-side*.82,top,z,1.79,.13,.13,steel);
      box(tip-side*1.81,top,z,1.05,.2,.44,steel);
      box(tip-side*1.81,top-.12,z,.88,.05,.38,0xffd69a);
      if (j>-3) for(let u of [.05,.31]) cable(x+u,6,z,x+u,6,z+15,rand()*1.25+.68);
      if (side===1 && (j===1 || j===4)) {
        box(x-3.28,5.8,z,6.61,.14,.15,steel);
        cable(x,8.4,z,x-6.5,5.8,z,.32);
        box(x-6.26,5.36,z,.54,1.38,.42,tire,0,-.18);
        for(let l=-1;l<=1;l++) box(x-6.26+l*.072,5.36+l*.41,z+.23,.285,.28,.05,l===1?0xff2307:0x343233);
      }
    }
  }
  // Attach the cross-street wires to roof masts or to surviving facades.
  for(const s of [-1,1]) {
    box(13.3*s,9.12,7,.17,5.17,.17,steel);
    box(13.3*s,7.23,7,.61,.5,.56,rust);
    for(let i=0;i<4;i++) box(13.3*s,10+i*.36,7,.36,.15,.23,steel);
  }
  for(let i=0;i<4;i++) cable(-13.3,10+i*.36,7,13.3,10+i*.36,7,3+i*.52);
  cable(-13.1,6.73,-26,13.1,8.3,-16,3.6);
  cable(13.2,6.78,15,9.46,5.71,11,1.2);
  const lines=new THREE.BufferGeometry();
  lines.setAttribute('position',new THREE.Float32BufferAttribute(wirePoints,3));
  scene.add(new THREE.LineSegments(lines,new THREE.LineBasicMaterial({color:0x12141a})));

  // Service alleys retain a clear central lane between bins and the mesh.
  for(const s of [-1,1]) {
    for(const z of [-90,-74,-46,-22,27,56,71]) {
      const x=s*22.96;
      collider(x,z,1.09,2.08,1.42);
      box(x,.78,z,1.05,1.24,2.04,0x43504c);
      box(x,1.42,z,1.18,.13,2.17,steel);
      for(const dz of [-.84,-.25,.25,.84]) box(x+s*.55,.76,z+dz,.06,1.12,.065,0x647068);
      box(x+s*.59,1.08,z,.06,.17,1.34,0xbc7431);
      for(let k=0;k<22;k++) {
        box(s*(22.7+rand()*2.9),.164,z+rand()*7-3.5,.1+rand()*.28,.14,.18,0x544d46,rand()*3);
      }
    }
  }
  const stone=[0x675f59,0x494447,0x7d7770,0x938472,0x6a483d,0x303134];
  const rock=()=>stone[Math.floor(rand()*stone.length)];
  for(let i=0;i<78;i++) {
    const x=(rand()<.5?-1:1)*(8+rand()*3.6), z=rand()*170-95;
    if(residences.some(c=>Math.abs(z-c-4.5)<5) || crossings.some(c=>Math.abs(z-c)<6)) continue;
    const r=1+rand()*1.4;
    shadow(x,z,4*r,3*r);
    collider(x,z,r*1.55,r*1.46,r*.78);
    for(let k=0;k<57;k++) {
      const angle=rand()*Math.PI*2, length=rand()*r*1.4;
      const size=.15+rand()*.68;
      box(x+Math.sin(angle)*length,.1+Math.max(0,r-length)*.59,z+Math.cos(angle)*length,
        size*1.37,size*.63,size,rock(),rand()*4,rand()*1.7,rand()*2);
    }
    box(x,r*.77,z,2.64,.26,1.49,0x817c71,rand()*3,rand()-.5,rand()-.5);
    for(let j=0;j<6;j++) box(x+rand()-.5,r*.84,z+rand(),.034,1.2+rand(),.045,rust,0,rand()*2-1,rand());
  }
  for(let i=0;i<3650;i++) {
    const z=rand()*176-98;
    const x=(rand()-.5)*(crossings.some(c=>Math.abs(z-c)<7.3)?51:23);
    const size=.025+Math.pow(rand(),3)*(.17+.023*Math.abs(x));
    if(size>.095) shadow(x,z,size*1.9,size*1.9);
    box(x,floorAt(x,z)+.014+size*.11,z,size*1.6,size*.51,size,rock(),rand()*5,rand()*.6,rand()*.5);
  }
}
