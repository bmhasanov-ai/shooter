import * as THREE from 'three';

const colors={health:0x50f080,armor:0x43bfff,grenade:0xff9a32};
const cube=new THREE.BoxGeometry(), hoop=new THREE.TorusGeometry(.39,.022,6,24);
const charcoal=new THREE.MeshStandardMaterial({color:0x202830});
const luminous={};
for(const [type,color] of Object.entries(colors)) luminous[type]=new THREE.MeshBasicMaterial({color});

function kit(type) {
  const root=new THREE.Group();
  const color=luminous[type];
  const box=(x,y,w,h,d,m,z=0)=>{
    const mesh=new THREE.Mesh(cube,m);
    mesh.scale.set(w,h,d);
    mesh.position.set(x,y,z);
    root.add(mesh);
    return mesh;
  };
  const ring=new THREE.Mesh(hoop,color);
  ring.rotation.x=Math.PI/2;
  root.add(ring);
  box(0,.37,.57,.46,.31,charcoal);
  for(const s of [-1,1]) {
    box(.271*s,.37,.043,.47,.329,color);
    if(type==='health') {
      box(0,.37,.104,.32,.021,color,s*.16);
      box(0,.37,.32,.104,.023,color,s*.16);
    } else if(type==='armor') {
      box(0,.408,.286,.196,.025,color,s*.16);
      box(0,.316,.193,.193,.023,color,s*.16).rotation.z=Math.PI/4;
    } else {
      box(0,.324,.202,.215,.024,color,s*.16);
      box(.03,.478,.128,.057,.024,color,s*.16);
    }
  }
  return root;
}

function quota(value,previous) {
  if(value<10) return 10;
  if(value>=70) return 0;
  const min=value<30 ? 7 : value<50 ? 3 : 1;
  // Roll once on entering a band, so nearby kits don't blink in and out.
  return previous===min || previous===min+1 ? previous : min+Math.round(Math.random());
}

export class Supplies {
  constructor(scene,nav) {
    this.nav=nav;
    this.group=new THREE.Group();
    scene.add(this.group);
    this.reset();
  }

  reset() {
    this.group.clear();
    this.items=[];
    this.desired={};
    this.clock=this.refresh=0;
  }

  remove(item) {
    this.group.remove(item.root);
    this.items.splice(this.items.indexOf(item),1);
  }

  place(type,n,extra=false) {
    const root=kit(type);
    root.position.set(n.x,n.y+.056,n.z);
    this.group.add(root);
    this.items.push({type,root,extra,node:n,age:0});
  }

  drop(bot) {
    const pos=bot.model.root.position;
    const types=bot.kind==='boss'?['health','armor','grenade'] :
      Math.random()<.42 ? [['health','armor','grenade'][Math.floor(Math.random()*3)]] : [];
    for(const type of types) {
      let best,score=Infinity;
      for(const n of this.nav.queue) {
        const d=(pos.x-n.x)**2+(pos.z-n.z)**2+4*(pos.y-n.y)**2;
        if(d>=score || n.stairs || this.items.some(it=>it.root.position.distanceToSquared(n)<.97)) continue;
        best=n;score=d;
      }
      if(best) this.place(type,best);
    }
  }

  balance(type,value) {
    const amount=quota(value,this.desired[type]);
    this.desired[type]=amount;
    const nearby=this.items.filter(it=>it.type===type && it.node.cost<48);
    const extra=nearby.filter(it=>it.extra);
    while(nearby.length>amount && extra.length) {
      const item=extra.pop();
      this.remove(item);
      nearby.splice(nearby.indexOf(item),1);
    }
    const cells=this.nav.queue.filter(n=>n.cost>=6 && n.cost<=32 && !n.stairs);
    for(let i=nearby.length;i<amount && cells.length;i++) {
      for(let j=0;j<80;j++) {
        const n=cells[Math.floor(Math.random()*cells.length)];
        if(this.items.some(it=>it.root.position.distanceToSquared(n)<3.24)) continue;
        this.place(type,n,true);
        break;
      }
    }
  }

  update(dt,game) {
    this.clock+=dt;
    this.refresh-=dt;
    const p=game.player;
    for(const item of [...this.items]) {
      const {type,root,node}=item;
      item.age+=dt;
      root.rotation.y+=dt*1.35;
      root.position.y=node.y+.085+.037*Math.sin(this.clock*3+node.x);
      if((item.extra && node.cost>=48) || (!item.extra && item.age>90)) {
        this.remove(item);
        continue;
      }
      if(Math.abs(p.feet-node.y)>.85 || Math.hypot(p.x-node.x,p.z-node.z)>1.17) continue;
      const dest=new THREE.Vector3(node.x,node.y+.45,node.z);
      if(this.nav.blocked(p.camera.position,dest)) continue;
      if(type==='grenade') game.grenades++;
      else if(game[type]<100) game[type]=Math.min(100,game[type]+25);
      else continue;
      this.remove(item);
      this.refresh=0;
    }
    if(this.refresh<=0) {
      this.balance('health',game.health);
      this.balance('armor',game.armor);
      this.refresh=1;
    }
  }
}
