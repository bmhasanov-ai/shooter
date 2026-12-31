import * as THREE from 'three';

const graphite=0x343b43, dark=0x15191e, alloy=0x707781, steel=0x49525b;
const orange=0xff6419, grip=0x23272c, sand=0xad9980;

// Bake the coloured parts of each moving assembly into a single draw call.
function assembly(parent,build) {
  const pos=[],norm=[],colors=[];
  const transform=new THREE.Object3D();
  function add(shape,x,y,z,color,angle=0) {
    transform.position.set(x,y,z);
    transform.rotation.set(angle,0,0);
    transform.updateMatrix();
    const geometry=shape.index ? shape.toNonIndexed() : shape;
    geometry.applyMatrix4(transform.matrix);
    pos.push(...geometry.attributes.position.array);
    norm.push(...geometry.attributes.normal.array);
    const c=new THREE.Color(color);
    for(let i=0;i<geometry.attributes.position.count;i++) colors.push(c.r,c.g,c.b);
    geometry.dispose();
    if(geometry!==shape) shape.dispose();
  }
  function box(x,y,z,w,h,d,c,angle) {
    add(new THREE.BoxGeometry(w,h,d),x,y,z,c,angle);
  }
  function barrel(x,y,z,r,length,c) {
    add(new THREE.CylinderGeometry(r,r,length,16),x,y,z,c,Math.PI/2);
  }
  function casing(y,z,w,h,d,bevel,c) {
    const shape=new THREE.Shape();
    const a=w/2,b=h/2,t=bevel;
    shape.moveTo(-a+t,-b);
    for(const [x,y] of [[a-t,-b],[a,-b+t],[a,b-t],[a-t,b],[-a+t,b],[-a,b-t],[-a,-b+t]]) shape.lineTo(x,y);
    shape.closePath();
    add(new THREE.ExtrudeGeometry(shape,{depth:d,bevelEnabled:false}),0,y,z-d/2,c);
  }
  build(box,barrel,casing);
  const geometry=new THREE.BufferGeometry();
  for(const [key,data] of [['position',pos],['normal',norm],['color',colors]]) {
    geometry.setAttribute(key,new THREE.Float32BufferAttribute(data,3));
  }
  const mesh=new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({
    vertexColors:true,metalness:.34,roughness:.43
  }));
  parent.add(mesh);
  return mesh;
}

function pistol(root) {
  assembly(root,(box,barrel,casing)=>{
    casing(-.049,-.143,.073,.043,.272,.009,dark);
    box(0,-.116,-.047,.07,.159,.082,grip,-.19);
    for(let j=0;j<9;j++) box(0,-.078-j*.012,-.056+j*.0024,.073,.004,.079,dark,-.19);
    box(0,-.109,-.111,.028,.012,.08,graphite);
    box(0,-.082,-.15,.027,.064,.012,graphite,-.17);
    box(0,-.082,-.111,.014,.032,.011,orange,.22);
    for(let j=0;j<5;j++) box(0,-.072,-.194-j*.016,.063,.01,.009,steel);
    barrel(0,.002,-.288,.018,.079,dark);
    barrel(0,.002,-.313,.019,.009,orange);
  });
  const slide=assembly(root,(box,barrel,casing)=>{
    casing(.001,-.15,.077,.064,.30,.011,steel);
    casing(.001,-.004,.072,.054,.014,.009,graphite);
    barrel(0,.002,.004,.015,.006,dark);
    barrel(0,.002,.008,.009,.005,alloy);
    for(const side of [-1,1]) {
      box(side*.025,.041,-.028,.018,.018,.029,dark);
      box(side*.022,.045,-.012,.006,.007,.003,0xffcd6e);
      box(side*.038,.007,-.165,.003,.012,.103,graphite);
      box(side*.039,.007,-.197,.004,.009,.038,orange);
      for(let j=0;j<7;j++) box(side*.0385,.001,-.022-j*.01,.004,.043,.004,dark,-.32);
      for(let j=0;j<4;j++) box(side*.0385,.001,-.243-j*.011,.004,.043,.005,graphite,-.32);
    }
    box(0,.0329,-.141,.041,.002,.06,dark);
    box(0,.0335,-.156,.034,.002,.026,alloy);
    box(0,.041,-.28,.013,.018,.02,dark);
    box(0,.046,-.268,.007,.009,.005,orange);
  });
  const magazine=assembly(root,box=>{
    box(0,-.122,-.043,.056,.148,.055,alloy,-.19);
    box(0,-.199,-.028,.077,.022,.087,dark,-.19);
    box(0,-.19,-.03,.076,.005,.085,orange,-.19);
  });
  return {slide,magazine,sight:.052,muzzle:-.334};
}

function rifle(root) {
  assembly(root,(box,barrel,casing)=>{
    casing(0,-.125,.109,.115,.31,.019,graphite);
    casing(-.004,.017,.101,.103,.057,.015,dark);
    casing(0,-.338,.093,.092,.167,.016,sand);
    casing(0,-.478,.086,.084,.144,.012,grip);
    barrel(0,0,-.586,.022,.144,steel);
    barrel(0,0,-.668,.031,.087,dark);
    for(let j=0;j<4;j++) barrel(0,0,-.639-j*.018,.032,.008,steel);
    barrel(0,0,-.699,.032,.008,orange);
    box(0,-.099,-.059,.077,.151,.078,grip,-.3);
    box(0,-.094,-.134,.028,.012,.101,dark);
    box(0,-.075,-.17,.029,.045,.013,dark);
    box(0,-.071,-.125,.015,.036,.012,orange,.3);
    box(0,-.066,-.228,.096,.043,.123,steel);
    box(0,.054,-.259,.055,.014,.536,steel);
    for(let j=0;j<31;j++) box(0,.064,-.006-j*.017,.066,.009,.01,dark);
    for(const s of [-1,1]) {
      box(.054*s,0,-.128,.006,.048,.207,steel);
      box(.058*s,.007,-.125,.006,.022,.141,dark);
      box(.059*s,.007,-.083,.007,.014,.035,orange);
      for(let j=0;j<7;j++) box(s*.047,.012,-.292-j*.034,.005,.019,.023,dark);
      for(let j=0;j<8;j++) box(.045*s,-.022,-.411-j*.017,.009,.034,.009,alloy);
      for(const z of [-.044,-.212]) barrel(.049*s,-.027,z,.008,.017,dark);
    }
    box(0,.075,-.172,.108,.023,.163,graphite);
    // Open reflex sight with a clear line through the centre.
    for(const s of [-1,1]) {
      box(s*.047,.124,-.173,.014,.086,.052,dark);
      box(s*.048,.122,-.171,.015,.037,.054,steel);
      box(s*.047,.101,-.145,.009,.012,.003,orange);
    }
    box(0,.165,-.173,.104,.013,.052,graphite);
    box(0,.172,-.173,.078,.003,.041,alloy);
    box(0,.083,-.104,.094,.026,.024,dark);
    for(let i=0;i<3;i++) box(-.012+i*.012,.086,-.091,.007,.008,.003,orange);
    box(0,.008,.048,.067,.053,.012,steel);
    box(0,.006,.055,.055,.034,.005,dark);
  });
  const magazine=assembly(root,box=>{
    box(0,-.159,-.24,.08,.19,.107,graphite,.14);
    box(0,-.25,-.254,.088,.017,.118,dark,.14);
    box(0,-.21,-.247,.084,.021,.109,orange,.14);
    for(const s of [-1,1]) for(let j=0;j<3;j++)
      box(s*.041,-.15,-.201-j*.03,.005,.107,.012,dark,.14);
  });
  return {magazine,sight:.124,muzzle:-.725};
}

function flash(root,z) {
  const group=new THREE.Group();
  root.add(group);
  group.position.set(0,0,z);
  const hot=new THREE.MeshBasicMaterial({color:0xfff6af});
  const fire=new THREE.MeshBasicMaterial({color:0xff850b,transparent:true,opacity:.8,blending:THREE.AdditiveBlending});
  for(let i=0;i<9;i++) {
    const a=i*Math.PI/4;
    const jet=new THREE.Mesh(new THREE.ConeGeometry(i===8?.047:.023,i===8?.24:.144,6),i%2?hot:fire);
    jet.position.set(Math.sin(a),Math.cos(a),-.44);
    if(i===8) jet.position.set(0,0,-1);
    jet.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),jet.position.normalize());
    jet.position.multiplyScalar(i===8?.09:.061);
    group.add(jet);
  }
  const light=new THREE.PointLight(0xff982d,1.4,1.25);
  light.position.z=.084;
  group.add(light);
  group.visible=false;
  return group;
}

export function makeView() {
  const scene=new THREE.Scene();
  const camera=new THREE.PerspectiveCamera(54,1,.015,3);
  const key=new THREE.DirectionalLight(0xffdec0,2.7);
  key.position.set(-2,3,-2);
  const rim=new THREE.DirectionalLight(0xb7d3ff,1.58);
  rim.position.set(3,1,2);
  scene.add(key,rim,new THREE.HemisphereLight(0xfffaff,0x9394ac,1.38));
  const models=[pistol,rifle].map(make=>{
    const root=new THREE.Group();
    scene.add(root);
    const model=make(root);
    root.visible=false;
    return {...model,root,flash:flash(root,model.muzzle)};
  });
  return {scene,camera,models};
}
