import * as THREE from 'three';

const grey=0x5c6873, black=0x20262f, white=0xe0d8c8;
const colors={gun:0xff3f24,rock:0xff981b,fist:0x20ceff,boss:0xc272ff};
const metal=new THREE.MeshStandardMaterial({vertexColors:true,metalness:.27,roughness:.48});
const cache=new Map();

// Each rigid body section uses a single vertex-coloured mesh shared across waves.
function section(key,build) {
  if(!cache.has(key)) {
    const vertices=[],normals=[],colors=[];
    function part(x,y,z,w,h,d,paint,tilt=0) {
      const g=new THREE.BoxGeometry(w,h,d).toNonIndexed();
      g.rotateZ(tilt);
      g.translate(x,y,z);
      vertices.push(...g.attributes.position.array);
      normals.push(...g.attributes.normal.array);
      const c=new THREE.Color(paint);
      for(let j=0;j<g.attributes.position.count;j++) colors.push(c.r,c.g,c.b);
    }
    build(part);
    const geometry=new THREE.BufferGeometry();
    for(const [name,array] of [['position',vertices],['normal',normals],['color',colors]]) {
      geometry.setAttribute(name,new THREE.Float32BufferAttribute(array,3));
    }
    cache.set(key,geometry);
  }
  return new THREE.Mesh(cache.get(key),metal);
}

const cube=new THREE.BoxGeometry();
const shadowShape=new THREE.CircleGeometry(.65,16);
const shadowMat=new THREE.MeshBasicMaterial({color:0x080a10,transparent:true,opacity:.45,depthWrite:false});
export const rockShape=new THREE.DodecahedronGeometry(.21,0);
export const rockMat=new THREE.MeshStandardMaterial({color:0x888785,flatShading:true});

let auraMap;
function lightMap() {
  if(!auraMap) {
    const canvas=document.createElement('canvas');
    canvas.width=canvas.height=96;
    const ctx=canvas.getContext('2d');
    const radial=ctx.createRadialGradient(48,48,0,48,48,48);
    radial.addColorStop(0,'#fff');
    radial.addColorStop(.24,'#ffffffaa');
    radial.addColorStop(1,'#ffffff00');
    ctx.fillStyle=radial;
    ctx.fillRect(0,0,96,96);
    auraMap=new THREE.CanvasTexture(canvas);
  }
  return auraMap;
}

export function makeMachine(kind) {
  const boss=kind==='boss', heavy=kind==='rock', quick=kind==='fist';
  const accent=colors[kind], shell=boss?0xe7a548:quick?0x4c798b:heavy?0xc3782c:white;
  const root=new THREE.Group(), torso=new THREE.Group();
  root.add(torso);
  if(boss) root.scale.setScalar(1.25);
  const shadow=new THREE.Mesh(shadowShape,shadowMat);
  shadow.rotation.x=-Math.PI/2;
  shadow.position.y=.018;
  root.add(shadow);
  const glow=new THREE.MeshBasicMaterial({color:accent,fog:false});
  const lit=(parent,x,y,z,w,h,d)=>{
    const mesh=new THREE.Mesh(cube,glow);
    mesh.scale.set(w,h,d);
    mesh.position.set(x,y,z);
    parent.add(mesh);
    return mesh;
  };
  const body=section(kind+'body',part=>{
    part(0,.84,0,.49,.25,.37,black);
    part(0,1.08,0,.43,.33,.32,grey);
    part(0,1.38,0,quick?.59:.75,.49,.46,black);
    part(0,1.47,-.26,.49,.57,.23,grey);
    part(0,1.62,0,.25,.22,.21,black);
    for(const s of [-1,1]) {
      part(.23*s,1.43,.2,.26,.34,.14,shell,-s*.2);
      part(.23*s,1.35,-.28,.22,.46,.19,shell);
      part(.21*s,.86,.06,.19,.17,.36,shell);
      if(boss) part(.39*s,1.7,-.19,.17,.86,.24,black,-s*.18);
    }
    for(let i=0;i<3;i++) part(0,.985+i*.086,.16,.34,.045,.095,black);
  });
  torso.add(body);
  lit(torso,0,1.39,.245,.15,.23,.055);
  lit(torso,0,1.35,-.39,.1,.25,.035);
  const head=section(kind+'head',part=>{
    part(0,0,0,.49,.38,.43,black);
    part(0,.154,-.02,.52,.11,.44,shell);
    part(0,-.116,.016,.42,.093,.43,grey);
    for(const s of [-1,1]) {
      part(.259*s,.01,-.02,.085,.24,.25,shell);
      if(boss) part(.22*s,.25,0,.104,.37,.14,accent,-s*.33);
    }
    if(!quick) part(.205,.251,-.16,.031,.24,.036,black);
  });
  head.position.y=1.87;
  torso.add(head);
  const visor=lit(head,0,.025,.225,quick?.31:.435,.086,.036);
  const aura=new THREE.Sprite(new THREE.SpriteMaterial({
    map:lightMap(),color:accent,blending:THREE.AdditiveBlending,depthWrite:false,transparent:true
  }));
  aura.position.set(0,1.42,.34);
  torso.add(aura);
  const arms=[],legs=[];
  for(const s of [-1,1]) {
    const arm=section(kind+'arm'+s,part=>{
      const size=heavy || boss?.37:.265;
      part(0,-.22,0,.176,.52,.21,black);
      part(0,-.008,0,size,.27,.39,shell);
      part(0,-.035,.199,size*.78,.045,.029,accent);
      part(0,-.485,.038,size*.87,.32,.294,grey);
      part(0,-.67,.08,.23,.158,.2,black);
      if(quick || heavy) {
        part(0,-.59,.091,.338,.288,.31,shell);
        for(let i=-1;i<=1;i++) part(.097*i,-.758,.111,.063,.071,.18,black);
      }
      if((s===1 && kind==='gun') || boss) {
        part(0,-.59,.167,.285,.56,.27,black);
        part(0,-.54,.18,.302,.227,.294,grey);
        part(0,-.865,.165,.196,.21,.19,black);
      }
    });
    arm.position.set(s*(heavy || boss?.56:.49),1.49,0);
    if((s===1 && kind==='gun') || boss) lit(arm,0,-.978,.166,.14,.029,.127);
    torso.add(arm);
    arms.push(arm);
    const leg=section(kind+'leg',part=>{
      part(0,-.22,0,.197,.45,.24,black);
      part(0,-.43,.084,.241,.179,.235,shell);
      part(0,-.611,0,.218,.348,.236,grey);
      part(0,-.762,.061,.274,.14,.39,black);
      part(0,-.59,.128,.097,.181,.044,accent);
    });
    leg.position.set(s*.174,.835,0);
    root.add(leg);
    legs.push(leg);
  }
  const stone=new THREE.Mesh(rockShape,rockMat);
  stone.position.set(0,-.92,.1);
  arms[1].add(stone);
  stone.visible=false;
  const hits=[body,head,visor,...arms,...legs];
  head.userData.head=visor.userData.head=true;

  function pose(step,motion,charge,hit) {
    const move=Math.sin(step)*motion;
    const crouch=heavy?Math.sin(Math.min(charge*2,1)*Math.PI):0;
    torso.position.y=Math.abs(move)*.044-crouch*.4;
    torso.rotation.x=crouch*.45-hit*.22;
    legs[0].rotation.x=move*.62;
    legs[1].rotation.x=-move*.62;
    for(const leg of legs) leg.scale.y=1-crouch*.42;
    arms[0].rotation.x=-.19-move*.35;
    arms[1].rotation.x=-.19+move*.35;
    if(kind==='gun' || boss) {
      arms[1].rotation.x=-1.38-charge*.16;
      if(boss) arms[0].rotation.x=arms[1].rotation.x;
    } else if(heavy) {
      stone.visible=charge>=.32;
      arms[1].rotation.x=-.22-2.42*THREE.MathUtils.smoothstep(charge,.29,.8)
        +1.24*THREE.MathUtils.smoothstep(charge,.8,1);
    } else if(charge) {
      arms[1].rotation.x=charge<.5?charge*1.65:.83-(charge-.5)*5;
    }
    glow.color.setHex(hit>0?0xffffff:accent);
    glow.color.multiplyScalar(1+charge*4);
    visor.scale.y=.086+charge*.116;
    for(const mesh of hits) mesh.material=hit>0 ? glow : metal;
    visor.material=glow;
    aura.visible=charge>0 && !heavy && !quick;
    aura.scale.setScalar(1.65+charge*.85);
    aura.material.opacity=.7+.3*charge;
  }
  return {root,pose,hits,stone,arms,dispose(){
    glow.dispose();
    aura.material.dispose();
  }};
}
