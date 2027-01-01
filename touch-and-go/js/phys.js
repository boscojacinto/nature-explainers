// Ballistic entry of the 81 cm capsule: point mass, round Earth, US Standard Atmosphere 1976 density.
const RE = 6371e3, GM = 3.986004418e14, OM = 7.292e-5;
const A = [[0, 1.225], [5, .7364], [10, .4135], [15, .1948], [20, .08891], [25, .04008], [30, .01841], [35, .008463], [40, .003996], [45, .001966], [50, .001027], [55, 5.681e-4], [60, 3.097e-4], [65, 1.632e-4], [70, 8.283e-5], [75, 3.992e-5], [80, 1.846e-5], [85, 8.22e-6], [90, 3.416e-6], [95, 1.393e-6], [100, 5.604e-7], [110, 9.708e-8], [120, 2.222e-8], [140, 3.831e-9]];
const Tm = [[0, 288], [11, 217], [20, 217], [32, 229], [47, 271], [51, 271], [71, 215], [86, 187], [140, 560]];
const lin = (t, h, log) => { if (h <= 0) return t[0][1]; for (let i = 1; i < t.length; i++) if (h < t[i][0]) { const [a, p] = t[i - 1], [b, q] = t[i], k = (h - a) / (b - a); return log ? p * (q / p) ** k : p + (q - p) * k; } return 0; };
export const rho = h => lin(A, h / 1e3, true), sound = h => Math.sqrt(1.4 * 287 * Math.max(180, lin(Tm, h / 1e3) || 560));
export const CAP = { m: 46, d: .811, rn: .232, cd: 1.52, drogue: { a: Math.PI * .4 ** 2, cd: .52 }, main: { a: Math.PI * 3.65 ** 2, cd: .84 } };
export class Entry {
  constructor(vIn, gamma, extra = 0) { this.v = vIn - 420 * .75; this.g = gamma * Math.PI / 180; this.h = 125e3; this.x = 0; this.t = 0; this.m = CAP.m + extra; this.drogue = 0; this.main = 0; this.maxG = 0; this.maxQ = 0; this.load = 0; this.G = 0; this.q = 0; this.M = 30; }
  step(dt) {
    const n = Math.max(1, Math.ceil(dt / .05)), d = dt / n; for (let k = 0; k < n; k++) {
      const r = RE + this.h, p = rho(this.h), v = this.v, gr = GM / (r * r), S = Math.PI * CAP.d ** 2 / 4, mach = v / sound(this.h); let cd = mach > 5 ? CAP.cd : mach > 1.2 ? 1.35 : mach > .8 ? 1.15 : .9, CA = cd * S; CA += this.drogue * CAP.drogue.cd * CAP.drogue.a + this.main * CAP.main.cd * CAP.main.a;
      const D = .5 * p * v * v * CA / this.m, qc = 1.7415e-4 * Math.sqrt(p / CAP.rn) * v ** 3 / 1e4, qr = v > 8500 ? 4.736e4 * CAP.rn ** .9 * p ** 1.22 * Math.max(0, (v - 9000) / 3500) ** 2.4 * 480 : 0; this.q = qc + qr; this.load += this.q * d; this.G = D / 9.81; this.M = mach; if (!this.drogue && !this.main) this.maxG = Math.max(this.maxG, this.G); this.maxQ = Math.max(this.maxQ, this.q);
      const dv = -D - gr * Math.sin(this.g), dg = (v / r - gr / v) * Math.cos(this.g); const nv = v + dv * d; this.v = Math.max(1, nv); this.g = Math.max(-Math.PI / 2, this.g + dg * d); this.h += v * Math.sin(this.g) * d; this.x += v * Math.cos(this.g) * d * RE / r; this.t += d; if (this.h <= 0) { this.h = 0; break; }
    }
  }
}
export function predict(v, gamma, auto = true) { const e = new Entry(v * 1e3, gamma); while (e.t < 3000 && e.h > 0) { e.step(.1); if (e.h > 140e3 || (e.g > 0 && e.h > 90e3)) return { skip: true, maxG: e.maxG, maxQ: e.maxQ }; if (auto && e.M < 1.4 && e.h < 36e3) e.drogue = 1; if (auto && e.h < 3e3) e.main = 1; } return { skip: false, maxG: e.maxG, maxQ: e.maxQ, load: e.load, t: e.t, x: e.x / 1e3, v: e.v }; }
