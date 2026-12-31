import { blocks, bounds, crossings, residences } from './layout.js';

// The facade coordinates point outwards from the road on both sides.
export function buildings({box, rand, collider}) {
  const ash = 0x383939, iron = 0x292b2e, slab = 0x79746e;
  const walls = [0x9b9082, 0x706969, 0x827d72, 0xb5aa94, 0x776659, 0x696b69];
  const windows = [0x161b23, 0x101419, 0x272d31, 0x535756, 0x182028, 0x181a1c];
  for (const side of [-1, 1]) {
    const part = (x,y,z,w,h,d,c,tilt=0) => box(x*side,y,z,w,h,d,c,0,0,tilt);
    for (const center of blocks) {
      if(crossings.includes(center) || residences.includes(center)) continue;
      const start = center-7.5;
      const block = blocks.indexOf(center)%6;
      const paint = walls[(block + (side === 1 ? 2 : 0)) % walls.length];
      const levels = (side === 1 ? [6,9,4,7,5,9] : [8,4,7,5,9,6])[block];
      collider(17.5*side,center,9.74,15,levels*3.35);
      // Close the party walls where a cross street exposes the end of a block.
      for(const end of [-1,1]) {
        const z=center+end*7.38;
        part(17.55,3.35,z,9.46,6.7,.24,paint);
        part(17.55,1.08,z,9.48,1.78,.31,slab);
        for(let x=14;x<22;x+=2) part(x,4.9,z,1.28,1.73,.29,iron);
      }
      const hole = Math.floor(rand()*5);
      const balcony = rand() > .5;
      for (let bay=0; bay<5; bay++) {
        const z = start + 1.5 + bay*3;
        const intact = levels - Math.floor(rand()*2) - Math.max(0, 3-Math.abs(bay-hole));
        for (let floor=0; floor<levels; floor++) {
          const y = floor*3.35;
          if (floor>intact+1 && floor>1) break;
          const broken = floor>0 && (floor>=intact || rand()<.13);
          const base = broken ? ash : paint;
          part(19, y+1.6,z, 6,3.3,3, broken?0x262524:ash);
          part(22.13,y+1.69,z,.28,3.35,3,paint);
          part(22.29,y+1.89,z,.08,1.57,1.52,iron);
          part(17.6,y+.06,z,9.5,.22,3,slab);
          part(14.55,y+1.65,z-1.36,3.08,3.3,.24,base);
          if (broken) {
            part(13.13,y+.48,z-1.22,.42,.9,.42,slab);
            part(14.2,y+.68,z,2.2,.22,2.65,slab,(rand()-.5)*1.2);
            for (let j=0;j<4;j++) part(13+rand(),y+.52,z+rand()*2-1,.09,rand()*1.7,.1,iron,rand()-.5);
            continue;
          }
          part(13.04,y+1.63,z-1.03,.44,3.26,.65,base);
          part(13.05,y+1.62,z+1.23,.42,3.24,.49,base);
          part(13.07,y+3.03,z,.44,.53,2.97,paint);
          const ledge = floor ? .9 : .17;
          part(13.08,y+ledge/2,z,.42,ledge,2.95,base);
          const glass = rand()<.045 ? 0xf99546 : windows[Math.floor(rand()*windows.length)];
          part(13.34,y+1.49,z,.11,2.68,2.2,glass);
          part(13.17,y+1.8,z,.12,2.13,.084,iron);
          part(13.16,y+2.35,z,.12,.074,2.1,iron);
          if (floor && balcony && bay%3===0) {
            part(12.32,y+.14,z,1.52,.17,3.12,slab);
            part(11.62,y+.67,z,.12,.96,2.98,paint);
            part(11.64,y+1.24,z,.095,.07,3,iron);
          } else if (floor && rand()<.2) {
            part(12.66,y+.55,z+.44,.5,.56,.91,0x948c7b);
            part(12.4,y+.55,z+.36,.04,.35,.46,ash);
          }
          if (floor===0) {
            part(12.6,3.18,z,1.3,.24,2.98,block%2?0x763e2a:0x434844);
            part(12.92,1.52,z-1.25,.78,3.05,.44,slab);
          }
        }
        // Jagged roofline with projecting steel reinforcing bars.
        const y = Math.min(levels,intact+2)*3.35;
        part(17.53,y,z,9.54,.21,3,slab);
        for (let j=0;j<6;j++) {
          part(13+rand()*4,y+rand()*.45,z+rand()*2-1,.3+rand(),rand()+.35,1,slab,rand());
          part(13+rand()*3,y+.38,z+rand()*3-1.5,.054,rand()*3,.056,iron,rand()-.5);
        }
      }
    }
  }

  // Foundations extend through the ground. Keep the two roads clear.
  function tower(x,z,w,d,h) {
    box(x,h/2-.4,z,w,h+.8,d,0x55545a);
    box(x,h+1,z,w*.67,2.1,d*.75,0x454143);
    box(x,h+3,z,.16,7,.16,iron);
    const front=Math.abs(x)>28;
    for(let j=2;j<h;j+=3.4) {
      if(front) box(x-Math.sign(x)*w/2,j,z,.16,1.52,d*.9,0x22262b);
      box(x,j,z-Math.sign(z+10)*d/2,w*.92,1.55,.16,0x1d2631);
    }
    for(let i=-1;i<=1;i++) box(x+i*w*.38,h*.5,z,w*.045,h,d+.3,0x625e58);
  }
  for(const s of [-1,1]) {
    const edge=s<0?bounds.north:bounds.south;
    for(let i=0;i<8;i++) {
      for(const k of [-1,1]) {
        tower(k*(20+rand()*3),edge+s*(12+16*i),12,14,12+rand()*27);
        tower(k*(42+rand()*29),edge+s*(10+17*i),17,14,22+rand()*35);
      }
    }
    for(const z of blocks) {
      if(!crossings.includes(z)) tower(s*(35+rand()*2),z,12,14,10+rand()*23);
      tower(s*(60+rand()*13),z,19,14,21+rand()*31);
    }
    tower(-5,edge+s*92,19,14,35);
  }
}
