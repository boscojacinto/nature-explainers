// Orbital mechanics. Units: AU, days, km/s where named *_kms. Heliocentric J2000 ecliptic frame.
export const AU = 149597870.7, DAY = 86400, MU_SUN = 132712440041.94; // km^3/s^2
export const GM_E = 398600.4418, R_E = 6378.137;
const D2R = Math.PI / 180, K2 = MU_SUN * DAY * DAY / AU ** 3;         // AU^3/day^2
export const VKMS = AU / DAY;                                          // AU/day -> km/s

export const jd = (y, m, d) => Date.UTC(y, m - 1, d) / 864e5 + 2440587.5;
export const jdDate = j => new Date((j - 2440587.5) * 864e5);
export const fmtDate = j => jdDate(j).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

function kepler(M, e) {
  M = ((M + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI;
  let E = M + e * Math.sin(M);
  for (let k = 0; k < 12; k++) { const d = (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E)); E -= d; if (Math.abs(d) < 1e-12) break; }
  return E;
}
export function elState(a, e, i, om, w, M) {                            // radians, AU -> [r, v] AU, AU/day
  const E = kepler(M, e), cE = Math.cos(E), sE = Math.sin(E), b = Math.sqrt(1 - e * e), n = Math.sqrt(K2 / a ** 3);
  const x = a * (cE - e), y = a * b * sE, k = a * n / (1 - e * cE), vx = -k * sE, vy = k * b * cE;
  const cO = Math.cos(om), sO = Math.sin(om), cw = Math.cos(w), sw = Math.sin(w), ci = Math.cos(i), si = Math.sin(i);
  const P = [cO * cw - sO * sw * ci, sO * cw + cO * sw * ci, sw * si], Q = [-cO * sw - sO * cw * ci, -sO * sw + cO * cw * ci, cw * si];
  return [P.map((p, j) => p * x + Q[j] * y), P.map((p, j) => p * vx + Q[j] * vy)];
}
// Earth-Moon barycentre: JPL approximate elements (Standish), 1800-2050
export function earthState(j) {
  const T = (j - 2451545) / 36525, L = 100.46457166 + 35999.37244981 * T, wb = 102.93768193 + 0.32327364 * T;
  return elState(1.00000261 + 0.00000562 * T, 0.01671123 - 0.00004392 * T, (-0.00001531 - 0.01294668 * T) * D2R, 0, wb * D2R, (L - wb) * D2R);
}
// Osculating elements from JPL SBDB / Horizons, propagated as two-body orbits
export function bodyState(el, j) {
  return elState(el.a, el.e, el.i * D2R, el.om * D2R, el.w * D2R, el.ma * D2R + Math.sqrt(K2 / el.a ** 3) * (j - el.epoch));
}
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const len = a => Math.hypot(a[0], a[1], a[2]);
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

// Lambert's problem, prograde, 0..maxRev complete revolutions (Izzo 2015). Returns a list of [v1, v2].
export function lambert(r1, r2, tof, maxRev = 0) {
  const R1 = len(r1), R2 = len(r2), c = len(sub(r2, r1)), s = (R1 + R2 + c) / 2;
  const u1 = r1.map(v => v / R1), u2 = r2.map(v => v / R2);
  let h = cross(u1, u2); const hl = len(h); if (hl < 1e-6) return []; h = h.map(v => v / hl);
  let l = Math.sqrt(Math.max(0, 1 - c / s)), t1, t2;
  if (h[2] < 0) { l = -l; t1 = cross(u1, h); t2 = cross(u2, h); } else { t1 = cross(h, u1); t2 = cross(h, u2); }
  const l2 = l * l, l3 = l2 * l, T = Math.sqrt(2 * K2 / s ** 3) * tof;
  const yOf = x => Math.sqrt(1 - l2 * (1 - x * x));
  const tf = (x, N) => {
    const y = yOf(x);
    if (N === 0 && Math.abs(1 - x) < 1e-3) {               // series near the parabola
      const eta = y - l * x, S1 = 0.5 * (1 - l - x * eta); let q = 1, term = 1;
      for (let k = 0; k < 40; k++) { term *= (3 + k) * (1 + k) / (2.5 + k) / (k + 1) * S1; q += term; if (Math.abs(term) < 1e-12) break; }
      return (eta ** 3 * 4 / 3 * q + 4 * l * eta) / 2;
    }
    const z = 1 - x * x, psi = x < 1 ? Math.acos(Math.max(-1, Math.min(1, x * y + l * z))) : Math.asinh((y - x * l) * Math.sqrt(-z));
    return ((psi + N * Math.PI) / Math.sqrt(Math.abs(z)) - x + l * y) / z;
  };
  const der = (x, t) => {
    const y = yOf(x), z = 1 - x * x, d1 = (3 * t * x - 2 + 2 * l3 * x / y) / z, d2 = (3 * t + 5 * x * d1 + 2 * (1 - l2) * l3 / y ** 3) / z;
    return [d1, d2, (7 * x * d2 + 8 * d1 - 6 * (1 - l2) * l2 * l3 * x / y ** 5) / z];
  };
  const solve = (x, N) => {
    for (let k = 0; k < 25; k++) {
      const t = tf(x, N); if (Math.abs(1 - x * x) < 1e-9) break;
      const [d1, d2, d3] = der(x, t), f = t - T, dx = f * (d1 * d1 - f * d2 / 2) / (d1 * (d1 * d1 - f * d2) + d3 * f * f / 6);
      let nx = x - dx; if (nx <= -1) nx = (x - 1) / 2; x = nx; if (Math.abs(dx) < 1e-10) break;
    }
    return x;
  };
  const T0 = Math.acos(l) + l * Math.sqrt(1 - l2), T1 = 2 / 3 * (1 - l3), xs = [];
  xs.push(solve(T >= T0 ? (T0 / T) ** (2 / 3) - 1 : T < T1 ? 2.5 * T1 * (T1 - T) / (T * (1 - l2 * l3)) + 1 : (T0 / T) ** (Math.LN2 / Math.log(T0 / T1)) - 1, 0));
  for (let N = 1; N <= Math.min(maxRev, Math.floor(T / Math.PI)); N++) {
    let x = 0, t = T0 + N * Math.PI;                         // find the shortest time for N revolutions
    if (T < t) { for (let k = 0; k < 15; k++) { t = tf(x, N); const [d1, d2, d3] = der(x, t), dx = d1 * d2 / (d2 * d2 - d1 * d3 / 2); x -= dx; if (Math.abs(dx) < 1e-10) break; } t = tf(x, N); if (t > T) break; }
    let q = ((N * Math.PI + Math.PI) / (8 * T)) ** (2 / 3); xs.push(solve((q - 1) / (q + 1), N));
    q = (8 * T / (N * Math.PI)) ** (2 / 3); xs.push(solve((q - 1) / (q + 1), N));
  }
  const g = Math.sqrt(K2 * s / 2), rho = (R1 - R2) / c, sg = Math.sqrt(1 - rho * rho), out = [];
  for (const x of xs) {
    const y = yOf(x), a = l * y - x, b = l * y + x, vr1 = g * (a - rho * b) / R1, vr2 = -g * (a + rho * b) / R2, vt = g * sg * (y + l * x);
    if (isFinite(vr1 + vr2 + vt)) out.push([u1.map((u, i) => vr1 * u + vt / R1 * t1[i]), u2.map((u, i) => vr2 * u + vt / R2 * t2[i])]);
  }
  return out;
}
// Two-body propagation by universal variables, for drawing the coast arc
export function propagate(r0, v0, dt) {
  const R = len(r0), vr = dot(r0, v0) / R, al = 2 / R - dot(v0, v0) / K2, sm = Math.sqrt(K2);
  const C = z => z > 1e-6 ? (1 - Math.cos(Math.sqrt(z))) / z : z < -1e-6 ? (Math.cosh(Math.sqrt(-z)) - 1) / -z : .5 - z / 24;
  const S = z => z > 1e-6 ? (Math.sqrt(z) - Math.sin(Math.sqrt(z))) / z ** 1.5 : z < -1e-6 ? (Math.sinh(Math.sqrt(-z)) - Math.sqrt(-z)) / (-z) ** 1.5 : 1 / 6 - z / 120;
  const F = X => { const z = al * X * X, c = C(z), s = S(z); return [R * vr / sm * X * X * c + (1 - al * R) * X ** 3 * s + R * X - sm * dt, R * vr / sm * X * (1 - z * s) + (1 - al * R) * X * X * c + R]; };
  let lo = 0, hi = 1, X; while (F(hi)[0] < 0 && hi < 1e4) { lo = hi; hi *= 1.6; } X = (lo + hi) / 2;   // F rises monotonically: safeguarded Newton
  for (let k = 0; k < 80; k++) { const [f, d] = F(X); if (f > 0) hi = X; else lo = X; let n = X - f / d; if (!(n > lo && n < hi)) n = (lo + hi) / 2; if (Math.abs(n - X) < 1e-12) break; X = n; }
  const z = al * X * X, c = C(z), s = S(z), f = 1 - X * X / R * c, g = dt - X ** 3 * s / sm, r = r0.map((q, i) => f * q + g * v0[i]), rl = len(r);
  const fd = sm / rl / R * (z * s - 1) * X, gd = 1 - X * X / rl * c;
  return [r, r0.map((q, i) => fd * q + gd * v0[i])];
}
const kms = (a, b) => len(sub(a, b)) * VKMS;
export const MAX_C3 = 38, MAX_ENTRY = 12.9;                        // launcher limit (km^2/s^2); fastest capsule flown, Stardust
export function outbound(el, t0, tof) { // launch v-infinity and the burn that matches the asteroid's velocity, km/s
  const [re, ve] = earthState(t0), [ra, va] = bodyState(el, t0 + tof); let best = null;
  for (const L of lambert(re, ra, tof, 1)) {
    const o = { vinf: kms(L[0], ve), dv: kms(L[1], va), r: re, v: L[0] }; o.ok = o.vinf ** 2 <= MAX_C3; o.cost = o.dv + (o.ok ? 0 : 20 + o.vinf);
    if (!best || o.cost < best.cost) best = o;
  }
  return best;
}
export function inbound(el, t0, tof) {  // burn that leaves the asteroid and v-infinity at Earth, km/s
  const [ra, va] = bodyState(el, t0), [re, ve] = earthState(t0 + tof); let best = null;
  for (const L of lambert(ra, re, tof, 2)) {
    const o = { dv: kms(L[0], va), vinf: kms(L[1], ve), r: ra, v: L[0] }; o.ok = entrySpeed(o.vinf) <= MAX_ENTRY; o.cost = o.dv + (o.ok ? 0 : 20 + o.vinf);
    if (!best || o.cost < best.cost) best = o;
  }
  return best;
}
export const entrySpeed = vinf => Math.sqrt(vinf * vinf + 2 * GM_E / (R_E + 125)); // inertial speed at 125 km
