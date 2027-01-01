// The inner solar system, to scale in distance. 1 AU = 10 units; ecliptic plane is y = 0.
import * as T from 'three';
import { Line2 } from 'three/addons/lines/Line2.js';
import { LineGeometry } from 'three/addons/lines/LineGeometry.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import { starfield, glow, Q } from './gfx.js';
import * as A from './astro.js';
export const S3 = r => new T.Vector3(r[0] * 10, r[2] * 10, -r[1] * 10);
const PL = { venus: { epoch: 2451545, a: .72333566, e: .00677672, i: 3.39467605, om: 76.67984255, w: 54.92262463, ma: 50.37663232 }, mars: { epoch: 2451545, a: 1.52371034, e: .0933941, i: 1.84969142, om: 49.55953891, w: -73.5031685, ma: 19.39019754 } };
export function solar() {
  const scene = new T.Scene(), sg = starfield(); sg.userData.k.value = .7; scene.add(sg); const gt = glow();
  const spr = (c, s, o = 1) => { const m = new T.Sprite(new T.SpriteMaterial({ map: gt, color: c, transparent: true, opacity: o, depthWrite: false, blending: T.AdditiveBlending })); m.scale.setScalar(s); return m; };
  const sun = new T.Mesh(new T.SphereGeometry(.16, 32, 20), new T.MeshBasicMaterial({ color: new T.Color(40, 34, 24) })); scene.add(sun, spr(new T.Color(3, 2.1, 1.1), 3.4, .5));
  const line = (pts, c, w, o = 1) => { const g = new LineGeometry(); g.setPositions(pts.flatMap(p => [p.x, p.y, p.z])); const m = new LineMaterial({ color: c, linewidth: w * Q.dpr, transparent: true, opacity: o, depthWrite: false, toneMapped: false }); m.resolution.set(innerWidth * Q.dpr, innerHeight * Q.dpr); const l = new Line2(g, m); l.frustumCulled = false; scene.add(l); return l; };
  const orbit = (fn, per, c, w, o) => line(Array.from({ length: 241 }, (_, i) => S3(fn(i / 240 * per)[0])), c, w, o);
  const t0 = A.jd(2030, 1, 1); orbit(t => A.earthState(t0 + t), 365.256, 0x5fa8ff, 1.5, .8); orbit(t => A.bodyState(PL.venus, t0 + t), 224.7, 0x8d8877, 1, .28); orbit(t => A.bodyState(PL.mars, t0 + t), 686.98, 0xb36a4c, 1, .34);
  const ball = (c, s) => { const m = new T.Mesh(new T.SphereGeometry(s, 20, 14), new T.MeshBasicMaterial({ color: c })); m.add(spr(c, s * 7, .5)); scene.add(m); return m; };
  const P = { earth: ball(new T.Color(.5, 1.2, 3), .1), venus: ball(new T.Color(1.2, 1.1, .8), .05), mars: ball(new T.Color(1.3, .6, .35), .055), body: ball(new T.Color(1.7, 1.5, 1.2), .07), ship: ball(new T.Color(4, 1.5, .7), .05) };
  let el = null, bl = null, arcs = []; const api = { scene, P, cam: { az: .6, el: .95, d: 42 },
    body(e) { if (bl) { scene.remove(bl); bl.geometry.dispose(); } el = e; bl = orbit(t => A.bodyState(e, t0 + t), 2 * Math.PI / Math.sqrt(A.MU_SUN * 86400 ** 2 / A.AU ** 3 / e.a ** 3), 0xe8dcc4, 1.5, .75); },
    arc(r, v, tof, c = 0xff6a3a) { const l = line(Array.from({ length: 181 }, (_, i) => S3(A.propagate(r, v, tof * i / 180 + 1e-6)[0])), c, 3, 1); arcs.push(l); return l; }, clearArcs() { arcs.forEach(a => { scene.remove(a); a.geometry.dispose(); }); arcs = []; },
    at(t) { P.earth.position.copy(S3(A.earthState(t)[0])); P.venus.position.copy(S3(A.bodyState(PL.venus, t)[0])); P.mars.position.copy(S3(A.bodyState(PL.mars, t)[0])); if (el) P.body.position.copy(S3(A.bodyState(el, t)[0])); },
    look(st, o) { const c = api.cam, a = c.az + o.az, e = Math.max(.12, Math.min(1.5, c.el + o.el - .3)), d = c.d * o.d; st.cam.near = .1; st.cam.far = 600; st.cam.position.set(Math.cos(a) * Math.cos(e) * d, Math.sin(e) * d, Math.sin(a) * Math.cos(e) * d); st.cam.up.set(0, 1, 0); st.cam.lookAt(0, 0, 0); } };
  return api;
}
