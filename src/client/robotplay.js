// The annoying robot companion (src/sim/robot.js) as it is seen and heard: a small brass-and-slate floating drone
// with a glowing expressive eye, flapping side fins, dry remarks from words.js, and procedural chirps. Reads the world and changes nothing in it.
import * as THREE from 'three';
import { ROBOT, ROBOT_MOOD } from '../sim/index.js';
import { scene } from './render.js';
import { Audio } from './audio.js';
import { WORDS } from './words.js';
import { SET } from './settings.js';
import { sayAloud, hush, NOT_A_MAN } from './aloud.js';

let rig = null, eyeMat = null, ringMat = null, finL = null, finR = null, el = null;
let sayText = '', sayLeft = 0, talking = false; // talking: he has said something aloud in this world, to be cut short when he is gone
const _p = new THREE.Vector3(), _v = new THREE.Vector3(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), _q = new THREE.Quaternion(), _spin = new THREE.Euler();

function make() {
  const g = new THREE.Group();
  const hullMat = new THREE.MeshStandardMaterial({ color: 0xc9963b, metalness: 0.55, roughness: 0.35 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x242a34, metalness: 0.6, roughness: 0.45 });
  const finMat = new THREE.MeshStandardMaterial({ color: 0x7a8a9a, metalness: 0.5, roughness: 0.35 });
  eyeMat = new THREE.MeshBasicMaterial({ color: 0x44e8ff });
  ringMat = new THREE.MeshBasicMaterial({ color: 0x44e8ff, transparent: true, opacity: 0.75, side: THREE.DoubleSide });

  // main spherical chassis
  g.add(new THREE.Mesh(new THREE.SphereGeometry(ROBOT.r * 0.82, 18, 14), hullMat));
  // dark equatorial band
  const band = new THREE.Mesh(new THREE.TorusGeometry(ROBOT.r * 0.81, 0.032, 8, 24), trimMat);
  band.rotation.x = Math.PI / 2; g.add(band);
  // front visor housing + glowing eye + pupil
  const visor = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.09, 16), trimMat);
  visor.rotation.x = Math.PI / 2; visor.position.z = ROBOT.r * 0.74; g.add(visor);
  const iris = new THREE.Mesh(new THREE.SphereGeometry(0.105, 14, 10), eyeMat);
  iris.scale.set(1, 1, 0.55); iris.position.z = ROBOT.r * 0.82; g.add(iris);
  const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.042, 10, 8), trimMat);
  pupil.position.z = ROBOT.r * 0.88; g.add(pupil);
  // little antenna on top
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.016, 0.18, 8), trimMat);
  stem.position.y = ROBOT.r * 0.95; g.add(stem);
  const tip = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), eyeMat);
  tip.position.y = ROBOT.r * 1.2; g.add(tip);
  // two tiny flapping side stabilizer fins
  const finGeo = new THREE.BoxGeometry(0.18, 0.04, 0.12);
  finL = new THREE.Mesh(finGeo, finMat); finL.position.set(-ROBOT.r * 0.95, 0.04, -0.02); g.add(finL);
  finR = new THREE.Mesh(finGeo, finMat); finR.position.set(ROBOT.r * 0.95, 0.04, -0.02); g.add(finR);
  // thruster glow halo underneath
  const halo = new THREE.Mesh(new THREE.RingGeometry(0.09, 0.17, 18), ringMat);
  halo.rotation.x = Math.PI / 2; halo.position.y = -ROBOT.r * 0.86; g.add(halo);

  g.visible = false;
  scene.add(g);
  rig = g;
}

function showLine(text) {
  if (!el) {
    el = document.createElement('div');
    el.id = 'robotSay';
    el.innerHTML = '<b></b><span></span>';
    document.body.append(el);
  }
  el.firstChild.textContent = WORDS.robot.name;
  el.lastChild.textContent = text;
  el.hidden = false;
  sayText = text;
  sayLeft = 3.6;
}

export function robotEvent(e, eye) {
  const list = WORDS.robot[e.line];
  const text = list && list.length ? list[e.idx % list.length] : '';
  if (text) showLine(text);
  const d = Math.hypot(e.pos[0] - eye.x, e.pos[1] - eye.y, e.pos[2] - eye.z);
  const near = Math.max(0.2, 1 - d / 45);
  // and aloud: high and quick, no policeman; quieter the further off he is, as loud as Settings has the effects
  if (text && !Audio.muted && sayAloud(text, { likes: NOT_A_MAN, pitch: 1.7, rate: 1.15, vol: near * SET.sfx / 100 })) talking = true;
  if (e.what === 'hit') {
    Audio.clink(0.7 * near);
    Audio.chirp('hit', 0.85 * near);
  } else if (e.line === 'block') {
    Audio.chirp('block', 0.7 * near);
  } else if (e.line === 'miss' || e.line === 'idle' || e.line === 'hurt') {
    Audio.chirp('dry', 0.65 * near);
  } else {
    Audio.chirp('talk', 0.6 * near);
  }
}

export function robotFrame(world, camera, now, dt) {
  const rb = world && world.robot;
  if (!rb) {
    if (rig) rig.visible = false;
    if (el) el.hidden = true;
    if (talking) { talking = false; hush(); }
    return;
  }
  if (!rig) make();
  rig.visible = true;

  // smooth position follow (snap if teleported)
  _p.copy(rb.pos);
  if (rig.position.distanceToSquared(_p) > 25) rig.position.copy(_p);
  else rig.position.lerp(_p, Math.min(1, dt * 22 || 1));

  if (rb.mood === ROBOT_MOOD.stunned) {
    _spin.x += rb.spin.x * dt; _spin.y += rb.spin.y * dt; _spin.z += rb.spin.z * dt;
    rig.rotation.copy(_spin);
  } else {
    const dx = camera.position.x - rb.pos.x, dy = camera.position.y - rb.pos.y, dz = camera.position.z - rb.pos.z;
    const hl = Math.hypot(dx, dz);
    const yaw = hl > 1e-4 ? Math.atan2(dx, dz) : 0, pitch = hl > 1e-4 ? Math.atan2(dy, hl) : 0;
    _e.set(-pitch, yaw, Math.sin(now / 380) * 0.14);
    _q.setFromEuler(_e);
    rig.quaternion.slerp(_q, Math.min(1, dt * 14 || 1));
    _spin.copy(rig.rotation);
  }

  // expressive eye & thruster color + fin flutter
  const col = rb.mood === ROBOT_MOOD.stunned ? 0xff3b2f : rb.mood === ROBOT_MOOD.block ? 0xffc83d : 0x44e8ff;
  eyeMat.color.setHex(col);
  ringMat.color.setHex(col);
  ringMat.opacity = 0.45 + 0.35 * Math.abs(Math.sin(now / 140));
  const flap = Math.sin(now / (rb.mood === ROBOT_MOOD.block ? 75 : 160)) * 0.32;
  finL.rotation.z = 0.25 + flap;
  finR.rotation.z = -0.25 - flap;

  // position dry speech pill cleanly above robot when in front of camera, else lower-center (timed by dt so pause/slow frames never hide it early)
  if (el) {
    if (sayLeft > 0) sayLeft -= Math.min(dt, 0.1);
    if (!sayText || sayLeft <= 0) {
      el.hidden = true;
    } else {
      el.hidden = false;
      _v.copy(rig.position); _v.y += ROBOT.r + 0.28;
      _v.project(camera);
      if (_v.z < 1 && Math.abs(_v.x) < 0.85 && Math.abs(_v.y) < 0.82) {
        const sx = Math.max(160, Math.min(window.innerWidth - 160, (_v.x * 0.5 + 0.5) * window.innerWidth));
        const sy = Math.max(95, Math.min(window.innerHeight - 130, (-_v.y * 0.5 + 0.5) * window.innerHeight));
        el.style.left = sx.toFixed(0) + 'px';
        el.style.top = sy.toFixed(0) + 'px';
      } else {
        el.style.left = '50%';
        el.style.top = '74%';
      }
    }
  }
}
