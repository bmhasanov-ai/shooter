import * as THREE from 'three';
import { Player } from './player.js';
import { createArena } from './arena.js';
import { addLighting } from './lighting.js';
import { setupScreen } from './screen.js';
import { Weapons } from './weapons.js';
import { Robots } from './robots.js';
import { GameAudio } from './audio.js';

const canvas = document.querySelector('#world');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
// The geometry casting shadows stays still in exploration mode.
renderer.shadowMap.autoUpdate = false;
renderer.shadowMap.needsUpdate = true;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(68, 1, 0.055, 290);
const obstacles = createArena(scene);
const atmosphere = addLighting(scene);
const player = new Player(camera, obstacles);
const sound = new GameAudio(player);
player.onFootstep = sound.footstep.bind(sound);
const weapons = new Weapons(scene, camera, player, sound);
const robots = new Robots(scene, player, weapons, obstacles, sound);
const state = setupScreen(canvas, player, weapons, robots, sound);

function resize() {
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5, Math.sqrt(2300000 / (innerWidth * innerHeight))));
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);
resize();

let previous = performance.now();
function frame(now) {
  const dt = Math.min(Math.max(0, now - previous) / 1000, 0.1);
  previous = now;
  if (state.playing) {
    player.update(dt);
    weapons.update(dt);
    robots.update(dt);
    if (!robots.health) state.finish();
    else state.updateHud();
  } else if (!state.started) {
    camera.position.set(-0.25, 1.58, 24.7);
    camera.rotation.set(0.085, Math.min(0.36, camera.aspect * 0.157), 0, 'YXZ');
  }
  if (state.playing || !state.started) atmosphere(dt, camera);
  renderer.render(scene, camera);
  if (state.playing) weapons.draw(renderer);
}
renderer.setAnimationLoop(frame);
