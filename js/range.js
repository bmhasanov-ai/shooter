import * as THREE from 'three';

const up=new THREE.Vector3(0,0,1);
const centre=new THREE.Vector2();

function impactMaterial() {
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=96;
  const g=canvas.getContext('2d');
  g.translate(48,48);
  for(const [size,color] of [[39,'#29221c77'],[31,'#d8c9aa'],[25,'#392c25'],[18,'#100f11']]) {
    g.beginPath();
    for(let i=0;i<32;i++) {
      const r=size*(.72+Math.random()*.47), angle=i*Math.PI/16;
      g.lineTo(Math.cos(angle)*r,Math.sin(angle)*r);
    }
    g.closePath();
    g.fillStyle=color;
    g.fill();
  }
  const map=new THREE.CanvasTexture(canvas);
  map.colorSpace=THREE.SRGBColorSpace;
  return new THREE.MeshBasicMaterial({map,transparent:true,depthWrite:false,
    polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2});
}

export class Range {
  constructor(scene) {
    this.scene=scene;
    // Register the solid arena once. Exclude particles, sky, cables and decals.
    this.solids=scene.children.filter(m=>m.isMesh && !m.material.isShaderMaterial);
    this.enemies=null;
    this.ray=new THREE.Raycaster();
    this.ray.far=215;
    this.marks=[];
    this.nextMark=0;
    this.material=impactMaterial();
    this.geometry=new THREE.PlaneGeometry(.128,.128);
    this.matrix=new THREE.Matrix4();
  }

  reset() {
    for(const mark of this.marks) this.scene.remove(mark);
    this.marks.length=0;
    this.nextMark=0;
  }

  shoot(camera) {
    camera.updateMatrixWorld();
    this.ray.setFromCamera(centre,camera);
    const parts=this.enemies.active.flatMap(bot=>bot.model.hits);
    const [hit]=this.ray.intersectObjects(this.solids.concat(parts),false);
    if(!hit) return false;
    const {bot,head}=hit.object.userData;
    if(bot) return this.enemies.hit(bot,!!head);

    let mark=this.marks[this.nextMark];
    if(!mark) {
      mark=new THREE.Mesh(this.geometry,this.material);
      this.scene.add(mark);
      this.marks.push(mark);
    }
    this.nextMark=(this.nextMark+1)%50;
    // Instance normals live in box space, even for rotated debris.
    const normal=hit.face.normal.clone();
    if(hit.instanceId!==undefined) {
      hit.object.getMatrixAt(hit.instanceId,this.matrix);
      this.matrix.premultiply(hit.object.matrixWorld);
    } else this.matrix.copy(hit.object.matrixWorld);
    normal.applyNormalMatrix(new THREE.Matrix3().getNormalMatrix(this.matrix));
    mark.quaternion.setFromUnitVectors(up,normal);
    mark.rotateZ(Math.random()*Math.PI*2);
    mark.position.copy(hit.point).addScaledVector(normal,.002);
    return false;
  }
}
