import * as THREE from 'three';
import { rockShape, rockMat } from './machines.js';
import { floorAt } from './layout.js';

const ball=new THREE.IcosahedronGeometry(.143,1);
const beam=new THREE.BoxGeometry(1,1,1);
const fireball=new THREE.IcosahedronGeometry(1,1);
const hot=new THREE.MeshBasicMaterial({color:0xff9f40});
const red=new THREE.MeshBasicMaterial({color:0xff3d1a});
const chip=new THREE.BoxGeometry(.13,.14,.18);
const smoke=new THREE.MeshLambertMaterial({color:0x505664});
const gravity=15;

export class Projectiles {
  constructor(scene,game) {
    this.game=game;
    this.group=new THREE.Group();
    scene.add(this.group);
    this.reset();
  }

  reset() {
    this.group.clear();
    this.flying=[];
    for(const fx of this.effects??[]) if(fx.fade) fx.mesh.material.dispose();
    this.effects=[];
    this.lock=0;
  }

  tracer(a,b) {
    const mesh=new THREE.Mesh(beam,red);
    mesh.scale.set(.023,.023,a.distanceTo(b));
    mesh.position.lerpVectors(a,b,.5);
    mesh.lookAt(b);
    this.group.add(mesh);
    this.effects.push({mesh,life:.083});
  }

  throwRock(from,to) {
    this.game.sound.play('throw',from);
    const time=THREE.MathUtils.clamp(from.distanceTo(to)/12,.51,1.52);
    const v=to.clone().sub(from).divideScalar(time);
    v.y+=.5*gravity*time;
    this.launch(new THREE.Mesh(rockShape,rockMat),from,v,false);
  }

  grenade() {
    if(this.game.grenades<=0 || this.lock>0 || !this.game.health) return;
    this.game.grenades--;
    this.lock=.45;
    const camera=this.game.player.camera;
    const v=camera.getWorldDirection(new THREE.Vector3()).multiplyScalar(18);
    v.y+=4;
    this.launch(new THREE.Mesh(ball,hot),camera.position,v,true);
  }

  launch(mesh,from,v,grenade) {
    mesh.position.copy(from);
    this.group.add(mesh);
    this.flying.push({mesh,v,grenade,age:0});
  }

  burst(pos,big=false) {
    const glow=new THREE.MeshBasicMaterial({color:0xffac41,blending:THREE.AdditiveBlending,
      transparent:true,depthWrite:false,wireframe:false});
    const mesh=new THREE.Mesh(fireball,glow);
    mesh.position.copy(pos);
    this.group.add(mesh);
    this.effects.push({mesh,life:.32,fade:big?3.7:.76});
    for(let i=0;i<(big?25:10);i++) {
      const debris=new THREE.Mesh(chip,i%2?hot:smoke);
      debris.position.copy(pos);
      this.group.add(debris);
      const v=new THREE.Vector3(Math.random()-.5,Math.random()*.92,Math.random()-.5);
      this.effects.push({mesh:debris,life:.53,v:v.multiplyScalar(big?10:5)});
    }
  }

  detonate(pos) {
    this.game.sound.play('explosion',pos);
    this.burst(pos,true);
    for(const bot of [...this.game.active]) {
      const center=bot.model.root.position.clone();
      center.y+=1.17;
      if(center.distanceTo(pos)<=5.5 && !this.game.nav.blocked(pos,center)) {
        this.game.hit(bot,false,3);
      }
    }
  }

  update(dt) {
    this.lock=Math.max(0,this.lock-dt);
    for(const fx of [...this.effects]) {
      fx.life-=dt;
      if(fx.life<=0) {
        this.group.remove(fx.mesh);
        if(fx.fade) fx.mesh.material.dispose();
        this.effects.splice(this.effects.indexOf(fx),1);
      } else if(fx.fade) {
        fx.mesh.scale.setScalar(.14+fx.fade*(1-fx.life/.32));
        fx.mesh.material.opacity=fx.life/.32;
      } else if(fx.v) {
        fx.v.y-=gravity*dt;
        fx.mesh.position.addScaledVector(fx.v,dt);
        fx.mesh.rotation.x+=dt*9;
        fx.mesh.rotation.z+=dt*6;
      }
    }
    const p=this.game.player;
    for(const item of [...this.flying]) {
      const {mesh,v,grenade}=item;
      const pos=mesh.position;
      mesh.rotation.x+=dt*6;
      mesh.rotation.z+=dt*3;
      const steps=Math.ceil(dt*120);
      for(let i=0;i<steps;i++) {
        const d=dt/steps;
        item.age+=d;
        const next=pos.clone().addScaledVector(v,d);
        next.y-=gravity*d*d*.5;
        v.y-=gravity*d;
        let stop=item.age>=3 || next.y<=floorAt(next.x,next.z)+.1 || this.game.nav.blocked(pos,next);
        if(!stop && grenade) {
          stop=this.game.active.some(bot=>{
            const b=bot.model.root.position;
            return Math.hypot(next.x-b.x,next.z-b.z)<.62 && next.y>b.y && next.y<b.y+2.2;
          });
        }
        if(!stop && !grenade && Math.hypot(next.x-p.x,next.z-p.z)<.52 &&
          next.y>p.feet-.16 && next.y<p.feet+p.height+.16) {
          this.game.damage();
          stop=true;
        }
        if(!stop) {pos.copy(next);continue;}
        if(grenade) this.detonate(pos);
        else {
          this.game.sound.play('stone',pos);
          this.burst(pos);
        }
        this.group.remove(mesh);
        this.flying.splice(this.flying.indexOf(item),1);
        break;
      }
    }
  }
}
