// The suit as pieces: a head, a torso with its pack, and the limbs. Since there is one suit the figure (figure.js) is drawn over them; their joints, their paint and their light are what it is hung on (render.js).
// A point's colour is a slot: 0 its own, 1 the army's, 2 the soldier's second colour, 3 his accent, 4 glass, 5 a light in the army's colour. Metres, in the body's own frame (X right, Y head, Z chest).
// A limb lies along Y, its length 1 from -0.5 (the joint it hangs from) to 0.5, its width in metres. No DOM and no WebGL here
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const SLOT = { own: 0, army: 1, second: 2, accent: 3, glass: 4, light: 5 };
const { own, army, second, accent, glass, light } = SLOT, TAU = Math.PI * 2;
const lin = hex => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; }, W = [1, 1, 1], SHADE = [0.62, 0.62, 0.62], RUBBER = lin(0x15181b), METAL = lin(0x8b949c), DARK = lin(0x262b30), GLASS = lin(0x0b1218);

function finish(P, I, C, S, v) {
  const g = new THREE.BufferGeometry(), n = P.length / 3; g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  g.setAttribute('aSlot', new THREE.Float32BufferAttribute(S, 1)); g.setIndex(I); g.computeVertexNormals(); return g;
}
// a closed shape swept up through rings [y, rx, rz, paint, n, cz]: n is how square the ring is (2 round, 4 a rounded box), cz how far ahead its middle is. paint: [slot, shade], or a function of the angle (0 is ahead) giving one
const NONE = [own, W];
function sweep(v, rings, sides = 16, cx = 0, cz = 0) {
  const P = [], C = [], S = [], I = [];
  for (const [y, rx, rz, paint = NONE, n = 2, z = 0] of rings) for (let j = 0; j <= sides; j++) { const a = TAU * j / sides, s = Math.sin(a), c = Math.cos(a), k = (Math.abs(s) ** n + Math.abs(c) ** n) ** (-1 / n);
    P.push(cx + rx * s * k, y, cz + z + rz * c * k); const p = typeof paint === 'function' ? paint(a > Math.PI ? a - TAU : a) : paint; S.push(p[0]); C.push(...(p[1] || W)); }
  for (let i = 0; i + 1 < rings.length; i++) for (let j = 0; j < sides; j++) { const a = i * (sides + 1) + j, b = a + 1, c = a + sides + 1, d = c + 1; I.push(a, b, d, c, a, d); } // (both end on d: a colour is flat, the last point's, so a quad is one colour)
  return seam(finish(P, I, C, S, v), rings.length, sides);
}
// the two ends of a ring are one place: one normal
function seam(g, rows, sides) { const N = g.attributes.normal; for (let i = 0; i < rows; i++) { const a = i * (sides + 1), b = a + sides, v = new THREE.Vector3(N.getX(a) + N.getX(b), N.getY(a) + N.getY(b), N.getZ(a) + N.getZ(b)).normalize(); N.setXYZ(a, v.x, v.y, v.z); N.setXYZ(b, v.x, v.y, v.z); } return g; }
// a block with soft edges
function block(v, w, h, d, at, paint, r = 0.02, rot = null) {
  const q = [[-h / 2, 0, 0], [-h / 2, w / 2 - r, d / 2 - r], [-h / 2 + r, w / 2, d / 2], [h / 2 - r, w / 2, d / 2], [h / 2, w / 2 - r, d / 2 - r], [h / 2, 0, 0]].map(([y, a, b]) => [y, a, b, paint, 7]);
  const g = sweep(v, q, 16); if (rot) g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...rot))); return g.translate(...at);
}
const ball = (v, rx, ry, rz, at, paint, sides = 14, rows = 8) => sweep(v, Array.from({ length: rows + 1 }, (_, i) => { const t = Math.PI * i / rows; return [-Math.cos(t) * ry, Math.sin(t) * rx, Math.sin(t) * rz, paint]; }), sides).translate(...at);
const join = list => { const g = mergeGeometries(list); g.computeBoundingSphere(); return g; };
const A = [army, W], Ad = [army, SHADE], S2 = [second, W], S2d = [second, SHADE], X = [accent, W], K = [own, RUBBER], M = [own, METAL], D = [own, DARK], G = [glass, GLASS], L = [light, W];

// ---------- heads, about the head's middle (0, 0.8, 0 on the body) ----------
const round = (r, rows, paint, sq = 1) => Array.from({ length: rows + 1 }, (_, i) => { const t = Math.PI * i / rows, y = -Math.cos(t); return [y * r * sq, Math.sin(t) * r, Math.sin(t) * r, paint(y)]; });
const HEADS = [
  // Cadet: a smooth round helmet, a wide dark visor across the front, a collar
  v => [sweep(v, round(0.2, 22, y => a => Math.abs(a) < 1.12 && y > -0.42 && y < 0.5 ? G : Math.abs(a) < 1.28 && y > -0.52 && y < 0.6 ? K : y > 0.86 ? A : S2), 40), sweep(v, [[-0.2, 0.12, 0.12, K], [-0.2, 0.16, 0.16, A], [-0.15, 0.17, 0.17, A], [-0.13, 0.15, 0.15, K]], 24),
    ...[-1, 1].map(s => ball(v, 0.03, 0.055, 0.055, [s * 0.195, 0, 0], A, 12, 6))],
];
// ---------- torsos, in the body's frame: hips at -0.06, shoulders at 0.47, the neck at 0.62 ----------
const shoulders = (v, r, p) => [-1, 1].map(s => ball(v, r, r * 0.95, r, [s * 0.3, 0.47, 0.01], p, 16, 8));
const TORSOS = [
  // Cadet: a soft one-piece suit, a chest panel, a belt
  v => [sweep(v, [[-0.17, 0, 0, K], [-0.15, 0.12, 0.1, S2], [-0.06, 0.2, 0.145, S2, 2.4], [0.03, 0.195, 0.14, S2, 2.4], [0.035, 0.205, 0.15, K, 2.4], [0.075, 0.205, 0.15, K, 2.4], [0.08, 0.195, 0.14, A, 2.4], [0.2, 0.22, 0.155, A, 2.5], [0.36, 0.265, 0.175, A, 2.6], [0.47, 0.255, 0.165, A, 2.5], [0.55, 0.17, 0.13, S2, 2.2], [0.6, 0.12, 0.115, K], [0.66, 0.11, 0.11, K]], 30),
    ...shoulders(v, 0.105, A), block(v, 0.19, 0.13, 0.04, [0, 0.33, 0.175], S2, 0.015), ...[-1, 0, 1].map(i => ball(v, 0.014, 0.014, 0.01, [i * 0.05, 0.35, 0.197], i ? X : L, 8, 4)), block(v, 0.12, 0.02, 0.01, [0, 0.3, 0.196], K, 0.004)],
];
// ---------- packs, on the back (the torso's back is at about -0.16) ----------
const PACKS = [
  v => [block(v, 0.3, 0.34, 0.13, [0, 0.32, -0.235], S2, 0.035), block(v, 0.2, 0.05, 0.14, [0, 0.42, -0.24], A, 0.015), ...[-1, 1].map(s => sweep(v, [[0.1, 0, 0, L], [0.1, 0.032, 0.032, L], [0.1, 0.04, 0.04, M], [0.16, 0.032, 0.032, M]], 12, s * 0.085, -0.235))],
];
// ---------- limbs: [from the joint it hangs from (-0.5) to the next (0.5)], widths in metres ----------
const tube = (v, prof, sides = 14) => sweep(v, prof.map(([y, r, p, n, z, rz]) => [y, r, rz ?? r, p, n, z]), sides);
// four fingers side by side, not one slab: the outer two a little shorter
const fingers = v => [[-1.5, 0.86], [-0.5, 1], [0.5, 0.97], [1.5, 0.8]].map(([i, l]) => block(v, 0.023, l, 0.034, [i * 0.0265, (l - 1) / 2, 0], K, 0.008));
const LIMBS = [
  // Cadet: soft sleeves with a ring at each joint
  { upper: v => [tube(v, [[-0.55, 0, A], [-0.5, 0.06, A], [-0.35, 0.078, A], [0.1, 0.072, A], [0.12, 0.074, S2], [0.4, 0.066, S2], [0.5, 0.062, S2], [0.58, 0, S2]])], fore: v => [tube(v, [[-0.6, 0, S2], [-0.5, 0.06, S2], [-0.3, 0.07, S2], [0.1, 0.066, S2], [0.24, 0.06, S2], [0.25, 0.07, A], [0.42, 0.07, A], [0.43, 0.055, K], [0.5, 0.05, K], [0.52, 0, K]])],
    thigh: v => [tube(v, [[-0.56, 0, S2], [-0.5, 0.09, S2], [-0.3, 0.112, S2], [0.1, 0.1, S2], [0.4, 0.083, S2], [0.5, 0.08, S2], [0.58, 0, S2]])], shin: v => [tube(v, [[-0.58, 0, S2], [-0.5, 0.078, S2], [-0.36, 0.088, A], [-0.16, 0.088, A], [-0.15, 0.082, S2], [0.2, 0.074, S2], [0.21, 0.085, K], [0.4, 0.085, K], [0.5, 0.07, K], [0.52, 0, K]])],
    hand: v => [tube(v, [[-0.5, 0, K], [-0.45, 0.05, K], [0, 0.06, K], [0.5, 0.055, K], [0.6, 0, K]], 12)], fing: v => fingers(v), boot: v => [tube(v, [[-0.5, 0, K], [-0.42, 0.07, K, 2.4], [0.1, 0.072, K, 2.4], [0.3, 0.075, K, 2.6], [0.31, 0.08, A, 2.6], [0.46, 0.075, A, 2.6], [0.5, 0, A]])] },
];
// what a soldier can be: everyone is `base`, the one suit, and the movement's body work (render.js: the run, the stance, the hips) is made for it. fig: which figure he is drawn by (figure.js)
export const SUITS = {
  base: { name: 'Base', second: 0xc9ced3, accent: 0xffb545, fig: 'suit' },
  weirdo: { name: 'Weirdo', second: 0x6f7a80, accent: 0xffb545, fig: 'boss' },
};

const all = (kinds, off = 0) => kinds.flatMap((f, v) => f(v + off));
// every part's shape, for the meshes render.js draws a soldier with. The torso's carries the packs (a pack's kind is told from a torso's by 10 on top)
export function bodyParts() {
  const limb = k => join(all(LIMBS.map(l => l[k]))), out = { head: join(all(HEADS)), torso: join([...all(TORSOS), ...all(PACKS, 10)]) };
  for (const k of ['upper', 'fore', 'hand', 'fing', 'thigh', 'shin', 'boot']) out[k] = limb(k); return out;
}
// a limb's place from joint A to joint B: its length along Y, its X the body's right, its Z the body's front, so a knee's plate stays on the front of the knee
const _y = new THREE.Vector3(), _x = new THREE.Vector3(), _z = new THREE.Vector3(), _l = new THREE.Vector3();
export function bodyFrame(A, B, out) {
  _y.subVectors(B, A); const len = _y.length() || 1e-3; _y.divideScalar(len); _x.set(1, 0, 0).addScaledVector(_y, -_y.x); if (_x.lengthSq() < 0.12) { const k = _y.x > 0 ? 1 : -1; _x.set(0, k, 0).addScaledVector(_y, -_y.y * k); } _x.normalize(); _z.crossVectors(_x, _y);
  if (_z.z < 0 || (_z.z < 0.2 && _z.y < 0)) { _z.negate(); _x.negate(); } // a limb that hangs has its Y down, so the pair is turned half round to face ahead
  out.makeBasis(_x, _y, _z); out.scale(_l.set(1, len, 1)); return out.setPosition((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2);
}
// one material for every part. part: which of the four picks this mesh reads (0 head, 1 torso and pack, 3 limbs). ICE: a frozen part's colour comes with 4 added to it, and covers everything
export const ICE_MARK = 4;
export function bodyMaterial(part, env) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.55, metalness: 0.05, vertexColors: false, envMap: env, envMapIntensity: 0.45 });
  m.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
attribute vec3 color; attribute float aSlot; attribute vec3 iTwo, iThree; attribute vec2 iBuild; flat varying vec3 vBase; flat varying vec3 vArmy; flat varying float vSlot, vIce;`)
      .replace('#include <color_vertex>', `vec3 ic = vec3(1.);
#ifdef USE_INSTANCING_COLOR
 ic = instanceColor;
#endif
 vIce = step(3., ic.r); vArmy = ic - vIce * ${ICE_MARK.toFixed(1)}; vSlot = aSlot;
 vBase = vIce > .5 ? vArmy : aSlot < .5 ? color : aSlot < 1.5 ? vArmy * color : aSlot < 2.5 ? iTwo * color : aSlot < 3.5 ? iThree * color : aSlot < 4.5 ? color : vArmy;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
 ${part === 0 ? 'transformed *= iBuild.y;' : 'transformed.xz *= iBuild.x;'}`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nflat varying vec3 vBase, vArmy; flat varying float vSlot, vIce;')
      .replace('#include <color_fragment>', 'diffuseColor.rgb = vBase; bool isGlass = vSlot > 3.5 && vSlot < 4.5 && vIce < .5, isLight = vSlot > 4.5 && vIce < .5;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = isGlass ? .08 : vIce > .5 ? .25 : roughness;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = isGlass ? .6 : metalness;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
 float rimF = 1. - clamp(abs(dot(normal, normalize(vViewPosition))), 0., 1.); rimF *= rimF * rimF;
 totalEmissiveRadiance += vArmy * rimF * (vIce > .5 ? .5 : .55) + (isLight ? vArmy * 1.5 : vec3(0.)) + (isGlass ? vArmy * .06 : vec3(0.));`);
  };
  m.customProgramCacheKey = () => 'body-' + part; return m;
}
