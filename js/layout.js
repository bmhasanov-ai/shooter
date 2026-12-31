// World coordinates in metres. The same layout drives rendering and collision.
export const bounds = { halfWidth: 26, north: -98, south: 78 };
export const crossings = [-61.5, -1.5, 43.5];
export const residences = [-31.5, 13.5];
export const pavement = 0.12;
export const storey = 3.42;
export const blocks = Array.from({length:12}, (_, i) => -91.5 + 15*i);
export const atCrossing = z => crossings.some(c => Math.abs(z-c) < 7.5);
export const floorAt = (x,z) => Math.abs(x) > 9 && !atCrossing(z) ? pavement : 0;
