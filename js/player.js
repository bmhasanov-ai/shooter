import { bounds, floorAt } from './layout.js';

const radius = 0.34;
const stepHeight = 0.215;
const standing = 1.84;
const crouching = 1.11;
const clamp = (x, min, max) => Math.max(min, Math.min(max, x));

export class Player {
  constructor(camera, obstacles) {
    this.camera = camera;
    this.nearby = obstacles;
    this.eyeOffset = 0;
    this.keys = new Set();
    this.reset();
  }

  reset() {
    this.clear();
    this.eyeOffset = 0;
    this.stridePhase = .7;
    this.leftFoot = true;
    this.x = 0;
    this.z = 23;
    this.feet = this.vy = this.yaw = this.pitch = 0;
    this.height = standing;
    this.onGround = true;
    this.jump = false;
    this.update(0);
  }

  clear() {
    this.keys.clear();
    this.jump = false;
  }

  key(code, pressed) {
    if (pressed && code === 'Space' && !this.keys.has(code)) this.jump = true;
    if (pressed) this.keys.add(code);
    else this.keys.delete(code);
  }

  look(dx, dy) {
    // MovementX/Y are already displacements accumulated between events.
    this.yaw -= dx * 0.002;
    this.pitch = clamp(this.pitch - dy * 0.002, -1.54, 1.54);
  }

  overlaps(box, x, z) {
    const dx = x - clamp(x, box.minX, box.maxX);
    const dz = z - clamp(z, box.minZ, box.maxZ);
    return dx * dx + dz * dz < radius * radius;
  }

  blocked(x, z, height, feet=this.feet) {
    return this.nearby(x,z).some(b => b.maxY > feet + 0.001 &&
      b.minY < feet + height && this.overlaps(b, x, z));
  }

  move(x,z) {
    if (x===this.x && z===this.z) return;
    let support=floorAt(x,z);
    for(const b of this.nearby(x,z)) {
      if(b.maxY <= this.feet + stepHeight && this.overlaps(b,x,z)) {
        support=Math.max(support,b.maxY);
      }
    }
    const canStep=this.onGround && Math.abs(support-this.feet)<=stepHeight;
    const feet=canStep ? support : this.feet;
    if(this.blocked(x,z,this.height,feet) || floorAt(x,z)>feet+.001) return;
    if(canStep) {
      this.eyeOffset+=this.feet-feet;
      this.feet=feet;
    }
    this.x=x;
    this.z=z;
  }

  step(dt) {
    const held = code => Number(this.keys.has(code));
    const crouch = held('ControlLeft') || held('ControlRight');
    const run = held('ShiftLeft') || held('ShiftRight');
    const target = crouch ? crouching : standing;
    const height = this.height + clamp(target - this.height, -5 * dt, 5 * dt);
    if (height <= this.height || !this.blocked(this.x, this.z, height)) this.height = height;

    const forward = held('KeyW') - held('KeyS');
    const right = held('KeyD') - held('KeyA');
    const distance = (crouch ? 2 : run ? 7.6 : 4.4) * dt / Math.max(1, Math.hypot(forward, right));
    const cos = Math.cos(this.yaw), sin = Math.sin(this.yaw);
    const x = clamp(this.x + (right * cos - forward * sin) * distance,
      -bounds.halfWidth+.45, bounds.halfWidth-.45);
    const z = clamp(this.z - (forward * cos + right * sin) * distance,
      bounds.north+.45, bounds.south-.45);
    const oldX=this.x, oldZ=this.z, grounded=this.onGround;
    this.move(x,this.z);
    this.move(this.x,z);
    this.eyeOffset*=Math.exp(-dt*20);

    if (this.jump && this.onGround) this.vy = 6.6;
    this.jump = false;
    let floor = floorAt(this.x,this.z);
    let ceiling = Infinity;
    for (const b of this.nearby(this.x,this.z)) {
      if (!this.overlaps(b, this.x, this.z)) continue;
      if (b.maxY <= this.feet + 0.001) floor = Math.max(floor, b.maxY);
      if (b.minY >= this.feet + this.height) ceiling = Math.min(ceiling, b.minY);
    }
    const next = this.feet + (this.vy - 9 * dt) * dt;
    this.vy -= 18 * dt;
    this.feet = clamp(next, floor, ceiling - this.height);
    this.onGround = this.feet <= floor;
    if (this.onGround || this.feet >= ceiling - this.height) this.vy = 0;

    // Use actual grounded motion after collisions, including sliding along walls.
    if (grounded && this.onGround) {
      const stride = crouch ? 1.22 : run ? 2 : 1.65;
      this.stridePhase += Math.hypot(this.x-oldX,this.z-oldZ)/stride;
      if (this.stridePhase >= 1) {
        this.stridePhase -= 1;
        this.onFootstep?.(this.leftFoot, !!crouch, !!run && !crouch);
        this.leftFoot = !this.leftFoot;
      }
    }
  }

  update(dt) {
    // Limit distance per collision test even if a frame takes 100 ms.
    const count = Math.ceil(dt * 120);
    for (let i = 0; i < count; i++) this.step(dt / count);
    const offset=clamp(this.eyeOffset,-.28,.045);
    this.camera.position.set(this.x, this.feet + this.height - 0.12 + offset, this.z);
    this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
  }
}
