// The police's flying car as a player drives it (src/sim/car.js): where it is drawn, who is seen in it, where the driver's eye is, and what it sounds like. It reads the world and changes nothing in it. The car itself is copcar.js's, the one of the chase
import * as THREE from 'three';
import { DRIVE } from '../sim/index.js';
import { scene } from './render.js';
import { Audio } from './audio.js';
import { makeCar } from './copcar.js';

const UP = new THREE.Vector3(0, 1, 0), _s = new THREE.Vector3(), turn = a => a - Math.round(a / (2 * Math.PI)) * 2 * Math.PI;
// where the driver's eye is in the car: behind the wheel, by its glass
const EYE_AT = [0.46, 1.12, 0.16];
// on: you are at the wheel. eyes: out of your own eyes. at: the car's middle, as it is drawn. t: seconds you have been in it
export const DRV = { on: false, eyes: true, at: new THREE.Vector3(), t: 0 };
let car = null, yaw = 0, roll = 0, tip = 0, was = null;
function make() {
  car = makeCar(); car.drives.g.visible = car.other.g.visible = car.beam.visible = false; car.man.position.set(0.46, 0.04, 0.12); scene.add(car.g);
}
export function driveFrame(world, me, dt, third) {
  const C = world && world.car; DRV.on = !!C && !!me && C.by === me.id && !me.full; if (me && (DRV.on || me.riding && !world.chase)) { me.riding = me.aside = DRV.on; } DRV.t = DRV.on ? DRV.t + dt : 0; DRV.eyes = !third;
  if (!C) { if (car) car.g.visible = false; return DRV; } if (!car) make(); if (was !== world) { was = world; yaw = C.yaw; roll = tip = 0; } car.g.visible = true;
  const d = turn(C.yaw - yaw) * Math.min(1, dt * 22), sp = Math.hypot(C.vel.x, C.vel.z), k = Math.min(1, dt * 4), now = performance.now(), by = C.by == null ? null : world.soldiers[C.by]; yaw += d;
  roll += (Math.max(-0.3, Math.min(0.3, dt > 0 ? -d / dt * 0.16 : 0)) - roll) * k; tip += (Math.min(0.1, sp * 0.0026) - tip) * k;
  // (between two ticks of the rules it is where the body in it is drawn)
  if (by) DRV.at.copy(by.rpos || by.pos).sub(_s.set(...DRIVE.seat).applyAxisAngle(UP, C.yaw)); else DRV.at.copy(C.pos);
  car.g.position.copy(DRV.at); if (!by && C.vel.lengthSq() < 0.01) car.g.position.y += Math.sin(now / 500) * 0.04; car.g.rotation.set(DRV.on && DRV.eyes ? 0 : tip, yaw, DRV.on && DRV.eyes ? 0 : roll);
  car.man.visible = !!by && !(DRV.on && DRV.eyes); car.glass.visible = !(DRV.on && DRV.eyes);
  const beat = Math.floor(now / 170) % 2; car.red.material.color.setRGB(beat ? 4 : 0.5, 0.05, 0.05); car.blue.material.color.setRGB(0.05, beat ? 0.1 : 0.5, beat ? 0.6 : 4); const f = (by ? 2.4 : 1.1) + 0.4 * Math.sin(now / 60); for (const p of car.pads) p.material.color.setRGB(0.4 * f, 0.9 * f, f);
  return DRV;
}
export const driverEye = out => out.set(...EYE_AT).applyAxisAngle(UP, yaw).add(DRV.at);
// what the rules say of it: a door, a wall met, somebody hit. near: 0 to 1, how close it is to you
export function driveEvent(e, near) { if (e.what === 'in' || e.what === 'out') Audio.thud(0.5 * near); else if (e.what === 'bump') Audio.bump(Math.min(1, e.speed / 20) * near); else if (e.what === 'hit') Audio.thud(Math.min(1, e.speed / 20) * near); }
