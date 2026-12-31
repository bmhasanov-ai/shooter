import * as THREE from 'three';
import { bounds, floorAt, residences, storey, pavement } from './layout.js';

const stride=512;
const key=(x,z)=>Math.round(x*2)*stride+Math.round(z*2);
const offset=[-stride,stride,-1,1];
const near=(box,x,z,r)=>x+r>box.minX && x-r<box.maxX && z+r>box.minZ && z-r<box.maxZ;

// A shared reverse breadth-first search lets every robot follow the player.
// A single x/z cell may contain a room below another room.
export class Navigation {
  constructor(nearby) {
    this.nearby=nearby;
    this.cells=new Map();
    this.nodes=[];
    const blocks=new Set();
    for(let x=-25;x<=25;x+=.5) for(let z=bounds.north+1;z<=bounds.south-1;z+=.5) {
      const boxes=nearby(x,z);
      for(const b of boxes) blocks.add(b);
      const center=residences.find(c=>Math.abs(z-c)<7.5 && Math.abs(x)>12.5 && Math.abs(x)<23);
      let base=floorAt(x,z);
      let stairs=false;
      if(center!==undefined && Math.abs(x)>=19.5 && Math.abs(x)<22.45 && Math.abs(z-center)<=3.5) {
        stairs=true;
        for(const b of boxes) {
          if(b.minY===pavement && b.maxY<=pavement+storey+.001 && near(b,x,z,.41))
            base=Math.max(base,b.maxY);
        }
      }
      const levels=center===undefined || (stairs && z>=center-3) ? [base] : [base,storey+pavement];
      for(const y of levels) {
        if(boxes.some(b=>near(b,x,z,.41) && b.minY<y+2.35 && b.maxY>y+.001)) continue;
        const id=key(x,z);
        const node={id,x,y,z,links:[],cost:Infinity,stairs};
        if(!this.cells.has(id)) this.cells.set(id,[]);
        this.cells.get(id).push(node);
        this.nodes.push(node);
      }
    }
    for(const n of this.nodes) {
      for(const step of offset) {
        const adj=this.cells.get(n.id+step)?.find(m=>Math.abs(m.y-n.y)<.41);
        if(adj) n.links.push(adj);
      }
    }
    for(const n of this.nodes) {
      for(const dx of [-stride,stride]) for(const dz of [-1,1]) {
        const a=n.links.find(m=>m.id===n.id+dx), b=n.links.find(m=>m.id===n.id+dz);
        const diagonal=a?.links.find(m=>m.id===n.id+dx+dz);
        if(diagonal && b?.links.includes(diagonal)) n.links.push(diagonal);
      }
    }
    // Ignore narrow, disconnected slivers between rubble and walls.
    const connected=[this.cells.get(key(0,23))[0]];
    connected[0].reachable=true;
    for(const n of connected) for(const m of n.links) {
      if(!m.reachable) {m.reachable=true;connected.push(m);}
    }
    this.queue=[];
    this.boxes=[...blocks].map(b=>new THREE.Box3(
      new THREE.Vector3(b.minX,b.minY,b.minZ),new THREE.Vector3(b.maxX,b.maxY,b.maxZ)));
    this.ray=new THREE.Ray();
    this.contact=new THREE.Vector3();
  }

  closest(x,y,z) {
    let best,score=Infinity;
    const k=key(x,z);
    for(let r=0;r<=12;r++) {
      for(let i=-r;i<=r;i++) for(let j=-r;j<=r;j++) {
        if(Math.max(Math.abs(i),Math.abs(j))!==r) continue;
        const cell=this.cells.get(k+i*stride+j);
        if(!cell) continue;
        for(const n of cell) {
          if(!n.reachable) continue;
          const d=(n.x-x)**2+(n.z-z)**2+2*(n.y-y)**2;
          if(d<score) {score=d; best=n;}
        }
      }
      if(best && score<((r+.5)*.5)**2) break;
    }
    return best;
  }

  aimAt(player) {
    const goal=this.closest(player.x,player.feet,player.z);
    if(!goal || goal===this.goal) return;
    this.goal=goal;
    for(const n of this.queue) n.cost=Infinity;
    this.queue.length=0;
    this.queue.push(goal);
    goal.cost=0;
    for(let i=0;i<this.queue.length;i++) {
      const n=this.queue[i];
      for(const m of n.links) {
        if(m.cost!==Infinity) continue;
        m.cost=n.cost+1;
        this.queue.push(m);
      }
    }
  }

  // Test the whole segment, including thin walls between two simulated frames.
  blocked(a,b) {
    const length=a.distanceTo(b);
    if(length<.0001) return false;
    this.ray.origin.copy(a);
    this.ray.direction.subVectors(b,a).divideScalar(length);
    for(const box of this.boxes) {
      if(box.containsPoint(a)) return true;
      const p=this.ray.intersectBox(box,this.contact);
      if(p && p.distanceToSquared(a)<length*length) return true;
    }
    return false;
  }

  free(n,radius) {
    return n && Number.isFinite(n.cost) && !n.stairs &&
      !this.nearby(n.x,n.z).some(b=>near(b,n.x,n.z,radius) && b.minY<n.y+2.65 && b.maxY>n.y+.001);
  }
}
