import * as THREE from 'three';
import { Range } from './range.js';
import { makeView } from './models.js';

const capacity=30, interval=1/8, reloadTime=1.5, swapTime=.42;
const mix=THREE.MathUtils.lerp;
const damp=THREE.MathUtils.damp;
const smooth=t=>t*t*(3-2*t);
const pi=Math.PI;

export class Weapons {
  constructor(scene,camera,player,sound) {
    this.sound=sound;
    this.camera=camera;
    this.baseFov=camera.fov;
    this.player=player;
    this.range=new Range(scene);
    this.view=makeView();
    this.reset();
  }

  reset() {
    this.range.reset();
    this.camera.fov=this.baseFov;
    this.camera.updateProjectionMatrix();
    this.ammo=[capacity,capacity];
    this.index=this.next=0;
    this.cooldown=this.reloadLeft=this.swapLeft=0;
    this.flash=this.hitMarker=this.recoil=this.kick=this.aim=0;
    this.phase=this.stride=0;
    this.clear();
  }

  clear() {
    this.held=this.press=this.aiming=this.burst=false;
  }

  trigger(down) {
    // Capture a quick click even if both events arrive between two frames.
    if(down && !this.held && !this.reloadLeft && !this.swapLeft) this.press=true;
    this.held=down;
    if(!down) this.burst=false;
  }

  reload() {
    if(this.swapLeft || this.reloadLeft || this.ammo[this.index]===capacity) return;
    this.reloadLeft=reloadTime;
    this.press=false;
  }

  select(index) {
    if(index===this.index || this.swapLeft || this.reloadLeft) return;
    this.next=index;
    this.swapLeft=swapTime;
    this.press=false;
  }

  fire() {
    this.ammo[this.index]--;
    this.sound.play(this.index ? 'rifle' : 'pistol');
    if(this.range.shoot(this.camera)) this.hitMarker=.18;
    this.flash=.052;
    this.kick=1;
    this.recoil=Math.min(.056,this.recoil+(this.index ? .014 : .022)*(1-.48*this.aim));
    const flash=this.view.models[this.index].flash;
    flash.rotation.z=Math.random()*pi;
    flash.scale.setScalar(.78+Math.random()*.32);
  }

  update(dt) {
    // Robots and projectiles are advanced by the wave controller.
    this.hitMarker=Math.max(0,this.hitMarker-dt);
    this.flash=Math.max(0,this.flash-dt);
    this.kick=Math.max(0,this.kick-dt*7.5);
    this.recoil*=Math.exp(-dt*(this.index?6:15));
    if(this.reloadLeft) {
      this.reloadLeft=Math.max(0,this.reloadLeft-dt);
      if(this.reloadLeft<1e-8) {
        this.reloadLeft=0;
        this.ammo[this.index]=capacity;
      }
    }
    if(this.swapLeft) {
      this.swapLeft=Math.max(0,this.swapLeft-dt);
      if(this.swapLeft<=swapTime/2) this.index=this.next;
      if(this.swapLeft<1e-8) this.swapLeft=0;
    }
    const ready=!this.swapLeft && !this.reloadLeft;
    this.aim=damp(this.aim,this.aiming && ready ? 1:0,17,dt);
    const fov=mix(this.baseFov,this.index?45:51,this.aim);
    if(Math.abs(this.camera.fov-fov)>.001) {
      this.camera.fov=fov;
      this.camera.updateProjectionMatrix();
    }

    // Player.update restores the mouse angle each frame. Recoil never moves that baseline.
    this.camera.rotation.x=this.player.pitch+this.recoil;
    const firing=ready && (this.press || (this.index===1 && this.held)) && this.ammo[this.index]>0;
    const continuing=this.burst && firing;
    this.burst=Boolean(firing && this.index && this.held);
    this.cooldown-=dt;
    if(firing && this.cooldown<=1e-8) {
      this.fire();
      // Carry fractional frame time for sustained automatic fire only.
      this.cooldown=interval+(continuing ? this.cooldown : 0);
      this.camera.rotation.x=this.player.pitch+this.recoil;
    } else this.cooldown=Math.max(0,this.cooldown);
    this.press=false;
    this.animate(dt);
  }

  animate(dt) {
    const keys=this.player.keys;
    const moving=['KeyW','KeyS','KeyA','KeyD'].some(k=>keys.has(k));
    const run=keys.has('ShiftLeft') || keys.has('ShiftRight');
    this.stride=damp(this.stride,moving && this.player.onGround ? (run?1.7:1) : 0,11,dt);
    this.phase+=dt*(run?12:8.7);
    const motion=this.stride*(1-this.aim*.93);
    const bob=Math.sin(this.phase)*.008*motion;
    const lift=Math.cos(2*this.phase)*.004*motion;
    const swapping=Math.sin(pi*this.swapLeft/swapTime);
    const progress=this.reloadLeft ? 1-this.reloadLeft/reloadTime : 0;
    const reload=Math.sin(pi*progress);
    const eject=smooth(Math.min(1,Math.max(0,(progress-.13)*4))) *
      (1-smooth(Math.min(1,Math.max(0,(progress-.54)*3.8))));
    const rifle=this.index===1;
    const weapon=this.view.models[this.index];
    const {root,magazine,slide,flash,sight}=weapon;
    this.view.models[1-this.index].root.visible=false;
    root.visible=true;
    root.position.set(
      mix(rifle ? .154 : .139,0,this.aim)+bob-.053*reload,
      mix(rifle?-.183:-.127,-sight,this.aim)+lift-.34*swapping+.06*reload,
      mix(rifle?-.244:-.353,rifle?-.34:-.405,this.aim)+.023*this.kick-.08*reload
    );
    root.rotation.set(
      this.kick*(rifle ? .037 : .088)*(1-this.aim*.62)-.52*swapping+.10*reload,
      (1-this.aim)*.095+.52*reload,
      -.055*(1-this.aim)+bob*1.6+1.15*reload-.44*swapping,'YXZ'
    );
    magazine.position.y=-.32*eject;
    magazine.position.z=.06*eject;
    if(slide) slide.position.z=.037*this.kick;
    flash.visible=this.flash>0;
  }

  draw(renderer) {
    const {scene,camera}=this.view;
    if(camera.aspect!==this.camera.aspect) {
      camera.aspect=this.camera.aspect;
      camera.updateProjectionMatrix();
    }
    renderer.autoClear=false;
    renderer.clearDepth();
    renderer.render(scene,camera);
    renderer.autoClear=true;
  }
}
