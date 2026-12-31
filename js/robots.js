import * as THREE from 'three';
import { Navigation } from './navigation.js';
import { makeMachine } from './machines.js';
import { Projectiles } from './projectiles.js';
import { Supplies } from './supplies.js';

const recordKey='dreamCity.highScore';
const kinds=['gun','rock','fist'];
const styles={
  gun:  {speed:2.55,reach:24,windup:.5,delay:2.7},
  rock: {speed:2.1,reach:17,windup:1.28,delay:3.1},
  fist: {speed:4.15,reach:1.95,windup:.43,delay:1.12},
  boss: {speed:2.95,reach:21,windup:.5,delay:1.28}
};

export class Robots {
  constructor(scene,player,weapons,nearby,sound) {
    this.sound=sound;
    this.scene=scene;
    this.player=player;
    this.weapons=weapons;
    this.nav=new Navigation(nearby);
    this.shots=new Projectiles(scene,this);
    this.loot=new Supplies(scene,this.nav);
    this.active=[];
    this.best=0;
    try {this.best=Math.max(0,Number(localStorage.getItem(recordKey))||0);} catch {}
    weapons.range.enemies=this;
    this.health=this.armor=100;
    this.wave=0;
  }

  reset() {
    for(const bot of this.active) this.removeModel(bot);
    this.active=[];
    this.shots.reset();
    this.loot.reset();
    this.player.reset();
    this.weapons.reset();
    this.health=this.armor=100;
    this.grenades=2;
    this.score=this.kills=this.wave=0;
    this.hurt=this.wait=this.spawnDelay=this.bonusTime=0;
    this.bonus='';
    this.nav.aimAt(this.player);
    this.beginWave();
  }

  beginWave() {
    this.wave++;
    this.wait=this.spawnDelay=0;
    this.pending=this.wave*2+1;
    this.serial=0;
    this.announce=1.65;
    this.boss=null;
    this.fill();
  }

  fill() {
    while(this.pending && this.active.length<12) {
      const kind=this.wave%5===0 && this.serial===0 ? 'boss' : kinds[(this.serial+this.wave-1)%3];
      const n=this.spawnPoint();
      if(!n) break;
      const model=makeMachine(kind);
      const hp=kind==='boss'?this.wave:3;
      const bot={kind,hp,model,node:n,goal:null,step:0,charge:0,hitTime:0,
        delay:.85+.17*(this.serial%5),visible:false,scan:0,charging:false,advance:0};
      if(kind==='boss') this.boss=bot;
      model.root.position.set(n.x,n.y,n.z);
      model.root.rotation.y=Math.atan2(this.player.x-n.x,this.player.z-n.z);
      for(const mesh of model.hits) mesh.userData.bot=bot;
      model.pose(0,0,0,0);
      model.root.updateMatrixWorld(true);
      this.scene.add(model.root);
      this.active.push(bot);
      this.pending--;
      this.serial++;
    }
    this.spawnDelay=.55;
  }

  spawnPoint() {
    const p=this.player;
    const legal=n=>n && n.y<.2 && Math.hypot(n.x-p.x,n.z-p.z)>=14 &&
      this.nav.free(n,1.05) && this.active.every(b=>b.model.root.position.distanceToSquared(n)>8);
    if(this.wave===1) {
      const [x,z]=[[-2.5,8],[4,-1],[.5,2]][this.serial];
      const start=this.nav.closest(x,0,z);
      if(legal(start)) return start;
      const front=this.nav.queue.find(n=>n.z<p.z-12 && Math.abs(n.x-x)<3 && legal(n));
      if(front) return front;
    }
    const cells=this.nav.queue;
    for(let i=0;i<600;i++) {
      const n=cells[Math.floor(Math.random()*cells.length)];
      if(n && n.cost<=85 && legal(n)) return n;
    }
    return cells.find(legal);
  }

  removeModel(bot) {
    this.scene.remove(bot.model.root);
    bot.model.dispose();
  }

  hit(bot,head=false,amount=1) {
    if(!this.health || bot.hp<=0) return false;
    bot.hp=Math.max(0,bot.hp-amount);
    bot.hitTime=.135;
    if(bot.hp>0) return true;
    const points=bot.kind==='boss'?400:head?150:100;
    this.score+=points;
    this.bonus='+'+points+(bot.kind==='boss'?'  БОСС':head?'  В ГОЛОВУ':'');
    this.bonusTime=1.2;
    this.kills++;
    const center=bot.model.root.position.clone();
    center.y+=1;
    this.shots.burst(center);
    this.loot.drop(bot);
    this.removeModel(bot);
    this.active.splice(this.active.indexOf(bot),1);
    if(bot===this.boss) this.boss=null;
    return true;
  }

  damage() {
    if(!this.health) return;
    const absorb=Math.min(10,this.armor);
    this.armor-=absorb;
    this.health=Math.max(0,this.health-10+absorb);
    this.hurt=.48;
    this.loot.refresh=0;
    if(!this.health) {
      this.best=Math.max(this.best,this.score);
      try {localStorage.setItem(recordKey,String(this.best));} catch {}
    }
  }

  walk(bot,dt) {
    const pos=bot.model.root.position;
    let distance=styles[bot.kind].speed*dt;
    while(distance>.00001) {
      if(!bot.goal) {
        let best=Infinity;
        for(const n of bot.node.links) {
          if(n.cost>=bot.node.cost) continue;
          let cost=n.cost+.015*Math.hypot(n.x-this.player.x,n.z-this.player.z);
          for(const other of this.active) {
            if(other!==bot && other.model.root.position.distanceToSquared(n)<.97) cost+=1.2;
          }
          if(cost<best) {best=cost;bot.goal=n;}
        }
      }
      if(!bot.goal) break;
      const n=bot.goal, d=pos.distanceTo(n);
      const step=Math.min(d,distance);
      if(d>0) pos.lerp(n,step/d);
      distance-=step;
      bot.step+=step*4.8;
      if(d<=step+.00001) {bot.node=n;bot.goal=null;}
    }
    if(bot.goal) bot.model.root.rotation.y=Math.atan2(bot.goal.x-pos.x,bot.goal.z-pos.z);
  }

  act(bot,dt) {
    const {model,kind}=bot;
    const spec=styles[kind],pos=model.root.position;
    const eye=pos.clone();
    eye.y+=1.49*model.root.scale.y;
    const p=this.player;
    const target=new THREE.Vector3(p.x,p.feet+p.height*.68,p.z);
    const dist=eye.distanceTo(target);
    bot.delay=Math.max(0,bot.delay-dt);
    bot.scan-=dt;
    bot.hitTime=Math.max(0,bot.hitTime-dt);
    bot.advance=Math.max(0,bot.advance-dt);
    if(bot.scan<=0 || bot.charging || bot.delay<=0) {
      bot.visible=dist<=spec.reach && !this.nav.blocked(eye,target);
      bot.scan=.14;
    }
    const canAttack=bot.visible && dist<=spec.reach && !bot.advance;
    const walking=!canAttack || (dist>spec.reach*.67 && bot.delay>0);
    if(!canAttack) {
      bot.charge=0;
      bot.charging=false;
    }
    if(walking && dist>1.16) this.walk(bot,dt);
    if(canAttack) {
      model.root.rotation.y=Math.atan2(target.x-pos.x,target.z-pos.z);
      if(bot.delay<=0) {
        if(bot.charging) bot.charge+=dt;
        bot.charging=true;
      }
    }
    const windup=bot.charging ? Math.max(.001,Math.min(bot.charge/spec.windup,1)) : 0;
    model.pose(bot.step,walking?1:0,windup,bot.hitTime/.135);
    model.root.updateMatrixWorld(true);
    if(windup<1-1e-8) return;
    // The target may have ducked behind cover during the warning.
    if(!this.nav.blocked(eye,target)) {
      if(kind==='rock') {
        const hand=model.stone.getWorldPosition(new THREE.Vector3());
        if(!this.nav.blocked(eye,hand)) this.shots.throwRock(hand,target);
        else bot.advance=1;
        model.stone.visible=false;
      } else if(kind==='fist') {
        if(dist<=spec.reach) {
          this.sound.play('punch',eye);
          this.damage();
        }
      } else {
        const muzzle=model.arms[1].localToWorld(new THREE.Vector3(0,-.975,.167));
        if(!this.nav.blocked(eye,muzzle) && !this.nav.blocked(muzzle,target)) {
          this.shots.tracer(muzzle,target);
          this.sound.play('pulse',muzzle,kind==='boss' ? .7 : 1);
          this.damage();
        } else bot.advance=1;
      }
    }
    bot.delay=spec.delay;
    bot.charging=false;
    bot.charge=0;
  }

  update(dt) {
    if(!this.health) return;
    this.nav.aimAt(this.player);
    this.hurt=Math.max(0,this.hurt-dt);
    this.announce=Math.max(0,this.announce-dt);
    this.bonusTime=Math.max(0,this.bonusTime-dt);
    this.spawnDelay-=dt;
    if(this.pending && this.spawnDelay<=0) this.fill();
    for(const bot of this.active) {
      this.act(bot,dt);
      if(!this.health) return;
    }
    this.shots.update(dt);
    if(!this.health) return;
    this.loot.update(dt,this);
    if(!this.active.length && !this.pending) {
      if(!this.wait) this.wait=5;
      else {
        this.wait-=dt;
        if(this.wait<1e-8) this.beginWave();
      }
    }
  }
}
