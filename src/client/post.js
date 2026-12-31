// The picture after the scene is drawn: bloom, tone mapping and the room's colour grade, with as few full-screen passes as it takes. Only the scene is drawn into a multisampled target; everything after it
// works on the resolved picture, and the last pass puts the glow, the tone and the grade on in one go, straight to the canvas.
// three's EffectComposer did the same maths, but both its targets are multisampled, so the glow's blend and the toned picture were each written and resolved at 4 samples a pixel again: at 1080p on an
// integrated GPU that was a third of the frame.
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { GRADE_GLSL, GRADE_KEYS, gradeValues } from './steellook.js';

// the glow alone: the pass's own blend over its input is left out (its last quad is skipped), and the last pass adds `glow` instead, through the same linear filter
class GlowPass extends UnrealBloomPass {
  constructor(...a) { super(...a); const quad = this.fsQuad, draw = quad.render.bind(quad); quad.render = r => { if (quad.material !== this.blendMaterial) draw(r); }; }
  get glow() { return this.renderTargetsHorizontal[0].texture; }
}
// everyone stopped (src/sim/stop.js): cold spreads from the middle of the view as a ring (ice 0 to 1), and what it has passed is blue and white; what has a strong colour, an army's, keeps some of it
const COLD = `uniform float ice;
  vec3 cold(vec3 c){ if (ice <= 0.) return c; float r = length((vUv - .5) * vec2(px.y / px.x, 1.)), R = ice * 1.25, in_ = 1. - smoothstep(R - .05, R, r), l = dot(c, vec3(.2126,.7152,.0722)), hi = max(c.r, max(c.g, c.b)), s = hi > .02 ? (hi - min(c.r, min(c.g, c.b))) / hi : 0.;
    vec3 b = mix(vec3(.015,.06,.15), vec3(.84,.96,1.), smoothstep(0., .95, l)); c = mix(c, b, in_ * (.86 - .5 * smoothstep(.55, .85, s))); return c + vec3(.45,.8,1.) * (ice < 1. ? smoothstep(.07, 0., abs(r - R)) * .7 : 0.); }`;
const FINAL = {
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 1., 1.); }',
  // the glow times its own alpha (the sum of its layers' strengths, over 1 in some rooms): the additive blend it stands in for weighted it so
  // `toned` is the finished picture at a point, so the sharpen reads its neighbours toned, as it did when it had a pass of its own
  fragmentShader: `#include <tonemapping_pars_fragment>
  uniform sampler2D tScene, tGlow; uniform vec2 px; varying vec2 vUv;
  vec3 tone1(vec3 c){ return sRGBTransferOETF(vec4(ACESFilmicToneMapping(c), 1.)).rgb; }
  vec3 toned(vec2 uv){ vec4 g = texture2D(tGlow, uv); return tone1(texture2D(tScene, uv).rgb + g.rgb * g.a); }
  ${COLD}
  ${GRADE_GLSL}
  void main(){
  #ifdef GRADE
    gl_FragColor = vec4(cold(graded(vUv)), 1.);
  #else
    gl_FragColor = vec4(cold(toned(vUv)), 1.);
  #endif
  }`,
};
/* the comic look: flat bands of colour, ink round every shape, printed dots where a band turns into the next. Depth as the buffer holds it is a straight line over any flat face, so its second
   difference is nothing inside a face and jumps at an outline or a crease: that is the ink. Grey parts go through a four-step ladder from ink to paper; what has a colour (an army, ice, a lamp) keeps it, stronger */
const COMIC = `#include <tonemapping_pars_fragment>
  uniform sampler2D tScene, tDepth; uniform vec2 px; uniform float dotPx; varying vec2 vUv;
  vec3 toned(){ return sRGBTransferOETF(vec4(ACESFilmicToneMapping(texelFetch(tScene, ivec2(gl_FragCoord.xy), 0).rgb), 1.)).rgb; }
  ${COLD}
  float dep(vec2 o){ return texture2D(tDepth, vUv + o * px).r; }
  vec3 ladder(float l){ return l < .30 ? l < .13 ? vec3(.035,.05,.075) : vec3(.09,.25,.29) : l < .52 ? vec3(.25,.50,.50) : l < .78 ? vec3(.56,.78,.70) : vec3(.96,.93,.80); }
  void main(){
    float w = max(1., dotPx / 4.), d = dep(vec2(0.)), far = max(1. - d, 1e-5);
    float e = max(abs(dep(vec2(w,0.)) + dep(vec2(-w,0.)) - 2. * d), abs(dep(vec2(0.,w)) + dep(vec2(0.,-w)) - 2. * d)) / far;
    float ink = d >= 1. ? 0. : smoothstep(.03, .09, e);
    vec3 c = toned(); float l = dot(c, vec3(.2126,.7152,.0722)), hi = max(c.r, max(c.g, c.b)), sat = hi > .02 ? (hi - min(c.r, min(c.g, c.b))) / hi : 0.;
    // (a point is grey or has a colour, hardly ever between: only the half that shows is worked out)
    float k = max(smoothstep(.5, .72, sat) * step(.12, hi), smoothstep(.2, .34, sat) * smoothstep(.5, .6, hi)); vec3 col = vec3(0.);
    vec2 q = mat2(.7071, -.7071, .7071, .7071) * gl_FragCoord.xy / dotPx; float dots = (.5 - length(fract(q) - .5)) * .16 - .04;
    if (k < 1.) col = ladder(pow(l, .8) * 1.12 + dots) * (1. - k);
    if (k > 0.) { vec3 hue = c / max(hi, .02); col += clamp(mix(vec3(dot(hue, vec3(.333))), hue, 1.25), 0., 1.) * floor((hi + dots) * 4. + .5) * .25 * k; }
    gl_FragColor = vec4(mix(cold(col), vec3(.02,.028,.045), ink), 1.);
  }`;
export function makePost(renderer, scene, camera, samples) {
  const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples }); let ratio = 1, wanted = samples;
  const bloom = new GlowPass(new THREE.Vector2(512, 512), 0.42, 0.4, 0.88);
  const mat = graded => new THREE.ShaderMaterial({ ...FINAL, defines: graded ? { GRADE: 1 } : {}, depthTest: false, depthWrite: false, toneMapped: false, uniforms });
  const uniforms = { tScene: { value: target.texture }, tGlow: { value: null }, px: { value: new THREE.Vector2(1, 1) }, toneMappingExposure: { value: 1 }, ice: { value: 0 }, t: { value: 0 }, ...Object.fromEntries(GRADE_KEYS.map(k => [k, { value: 0 }])) };
  let comicMat = null; const comicOf = () => comicMat || (comicMat = new THREE.ShaderMaterial({ vertexShader: FINAL.vertexShader, fragmentShader: COMIC, depthTest: false, depthWrite: false, toneMapped: false, uniforms: { ...uniforms, tDepth: { value: target.depthTexture }, dotPx: { value: 5 } } }));
  const plain = mat(false), withGrade = mat(true), quad = new FullScreenQuad(plain);
  return {
    target, bloom, graded: false, comic: false,
    setComic(on) { if (on === this.comic) return; this.comic = on; if (on && !target.depthTexture) { target.depthTexture = new THREE.DepthTexture(target.width, target.height, THREE.UnsignedIntType); target.dispose(); } this.setSamples(wanted); },
    setGrade(g) { const v = gradeValues(g); for (const k of GRADE_KEYS) uniforms[k].value = v[k]; this.graded = !!g; },
    setSamples(n) { wanted = n; if (this.comic) n = 0; if (target.samples !== n) { target.samples = n; target.dispose(); } }, // (the comic look cuts every edge itself: smoothing them first is paid for and thrown away)
    setIce(k) { uniforms.ice.value = k; },
    setPixelRatio(r) { ratio = r; },
    // w, h: css pixels. The glow is made at a third of them, whatever the pixel ratio
    setSize(w, h) { target.setSize(w * ratio, h * ratio); bloom.setSize(Math.max(256, w / 3), Math.max(256, h / 3)); uniforms.px.value.set(1 / Math.max(1, w * ratio), 1 / Math.max(1, h * ratio)); },
    // glow: with bloom and the room's grade; without, the picture is only toned, as it is on a canvas it is drawn straight to
    render(glow = true) {
      renderer.setRenderTarget(target); renderer.render(scene, camera);
      if (!this.comic && glow) bloom.render(renderer, null, target, 0, false); // (no glow in a comic)
      uniforms.tGlow.value = glow ? bloom.glow : null; uniforms.toneMappingExposure.value = renderer.toneMappingExposure; uniforms.t.value = (performance.now() % 10000) / 1000;
      if (this.comic) comicOf().uniforms.dotPx.value = Math.max(4, target.height / 200);
      quad.material = this.comic ? comicOf() : glow && this.graded ? withGrade : plain; renderer.setRenderTarget(null); quad.render(renderer);
    },
  };
}
