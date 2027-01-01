// Liegendes Kabel, das sich zur Schleife und weiter zu mehreren Windungen formen lässt.
// Einheiten: cm, A, µT. x = Osten, y = oben, z = Süden. Strom I > 0 fließt am linken Leiterstück nach Norden (-z).
const Kabel = (() => {
  const X = { t: 0, R: 4, N: 1, I: 0, g: .9 }, MAXA = .97 * Math.PI; let P = [], loops = [], near = 60;
  const xw = () => -X.R * X.t;                                       // linkes Leiterstück im Schnitt
  const at = s => { const k = X.t / X.R, a = k * s; return k < 1e-5 ? [xw(), -s] : [xw() + (1 - Math.cos(a)) / k, -Math.sin(a) / k] };   // [x, z]
  const update = () => {
    const S = X.R * MAXA, n = 56; P = [];
    if (X.t >= 1) { loops = []; for (let i = 0; i < X.N; i++) loops.push((i - (X.N - 1) / 2) * X.g); return }
    const e = at(S), f = X.t * Math.PI / 2, dx = Math.sin(f) * 400, dz = -Math.cos(f) * 400;
    P.push([e[0] + dx, -e[1] - dz]); for (let i = 0; i <= n; i++) P.push(at(-S + 2 * S * i / n)); P.push([e[0] + dx, e[1] + dz]);
  };
  // vollständige elliptische Integrale über das arithmetisch-geometrische Mittel
  const KE = m => { let a = 1, b = Math.sqrt(1 - m), c = Math.sqrt(m), s = c * c / 2, p = 1; for (let i = 0; i < 7 && Math.abs(c) > 1e-9; i++) { const q = (a + b) / 2; c = (a - b) / 2; b = Math.sqrt(a * b); a = q; s += p * c * c; p *= 2 } const K = Math.PI / 2 / a; return [K, K * (1 - s)] };
  const B = (x, y, z) => {
    let bx = 0, by = 0, bz = 0; near = 60; if (!X.I) return [0, 0, 0];
    if (X.t >= 1) {
      const r = Math.hypot(x, z), a = X.R;
      for (const yi of loops) {
        const h = y - yi, d = Math.hypot(r - a, h); if (d < near) near = d; const w = d < .25 ? .25 / Math.max(d, .02) : 1, R = d < .25 ? a + (r - a) * w : r, H = d < .25 ? h * w : h;
        const q = a * a + R * R + H * H, A2 = q - 2 * a * R, S2 = q + 2 * a * R, b = Math.sqrt(S2), [K, E] = KE(Math.min(1 - A2 / S2, .9999999)), C = 40 * X.I / (2 * A2 * b), f = d < .25 ? (d / .25) : 1;
        by -= f * C * ((a * a - R * R - H * H) * E + A2 * K); if (r > 1e-6) { const br = -f * C * H / R * (q * E - A2 * K); bx += br * x / r; bz += br * z / r }
      }
      return [bx, by, bz];
    }
    for (let i = 1; i < P.length; i++) {
      const ax = P[i - 1][0] - x, az = P[i - 1][1] - z, cx = P[i][0] - x, cz = P[i][1] - z, ay = -y, a = Math.sqrt(ax * ax + y * y + az * az) + 1e-9, c = Math.sqrt(cx * cx + y * y + cz * cz) + 1e-9;
      const ux = P[i][0] - P[i - 1][0], uz = P[i][1] - P[i - 1][1], L2 = ux * ux + uz * uz, t = Math.max(0, Math.min(1, -(ax * ux + az * uz) / L2)), d = Math.sqrt((ax + t * ux) ** 2 + y * y + (az + t * uz) ** 2); if (d < near) near = d;
      const dot = ax * cx + y * y + az * cz, den = a * c * (a * c + dot), k = 10 * X.I * (a + c) / Math.max(den, 1e-9) * (d < .25 ? (d / .25) ** 2 : 1);
      bx += k * (ay * cz - az * ay); by += k * (az * cx - ax * cz); bz += k * (ax * ay - ay * cx);
    }
    return [bx, by, bz];
  };
  // obere Hälfte einer Feldlinie ab der Leiterebene y = 0; die untere ist ihr Spiegelbild
  const trace = (x, z, plane) => {
    const l = [[x, 0, z]]; let b = B(x, 1e-4, z), s = b[1] >= 0 ? 1 : -1, p = [x, 0, z];
    for (let i = 0; i < 260; i++) {
      const n = Math.hypot(...b); if (n < 1e-6) break; const h = Math.max(.05, Math.min(4, .16 * near)) * s, q = [p[0] + b[0] / n * h / 2, p[1] + b[1] / n * h / 2, plane ? 0 : p[2] + b[2] / n * h / 2]; b = B(...q); const m = Math.hypot(...b); if (m < 1e-6) break;
      const w = [p[0] + b[0] / m * h, p[1] + b[1] / m * h, plane ? 0 : p[2] + b[2] / m * h];
      if (w[1] <= 0 && i) { const f = p[1] / (p[1] - w[1] || 1); l.push([p[0] + (w[0] - p[0]) * f, 0, p[2] + (w[2] - p[2]) * f]); break }
      l.push(w); p = w; if (Math.hypot(...p) > 55) break; b = B(...p);
    }
    return { l, s };
  };
  const full = ({ l, s }) => ({ p: [...l.slice(1).reverse().map(v => [v[0], -v[1], v[2]]), ...l], s });
  // Startpunkte auf der Mittellinie: gleich viel Feld zwischen zwei Linien
  const seeds = step => {
    const a = xw() + .3; let b = X.t >= 1 ? X.R - .3 : 14; const by = x => B(x, 1e-4, 0)[1], s0 = by(a) < 0 ? -1 : 1;
    if (X.t < 1) { let u = a, v = by(a); for (let i = 1; i <= 110; i++) { const x = a - .3 + .3 * Math.pow(47, i / 110) * 1; if (x <= a) continue; const w = by(x); if (w * s0 <= 0) { b = u + (x - u) * v / (v - w || 1); break } u = x; v = w; if (x > 14) break } }
    if (X.t > .5 && X.t < 1) { const u = (X.t - .5) / .45, e = at(X.R * MAXA)[0] - .3; b = Math.min(b, b + (e - b) * Math.min(1, u * u)) }   // Lücke am Ende der Schleife
    const n = 150, xs = [], c = [0]; let v0 = 0; for (let i = 0; i <= n; i++) { const x = a + (b - a) * (1 - Math.cos(Math.PI * i / n)) / 2, v = Math.abs(by(x)); xs.push(x); if (i) c.push(c[i - 1] + (v + v0) / 2 * (x - xs[i - 1])); v0 = v }
    const F = c[n], out = [], m = Math.floor(F / 2 / step); for (let j = -m; j <= m; j++) { const f = F / 2 + j * step; let i = 1; while (i < n && c[i] < f) i++; out.push(xs[i - 1] + (xs[i] - xs[i - 1]) * (f - c[i - 1]) / (c[i] - c[i - 1] || 1)) }
    return out.slice(0, 40);
  };
  const lines = step => {
    if (!X.I) return { a: [], b: [] }; const sd = seeds(step), a = sd.map(x => full(trace(x, 0, true))), b = [], w = xw(), pick = sd.map(x => x - w).filter(d => d < X.R - .02 || X.t < .02 && d < 8), k = Math.max(1, Math.ceil(pick.length / 4));
    for (const f of [1 / 3, 2 / 3]) for (let j = pick.length - 1; j >= 0; j -= k) {
      const s = X.R * Math.PI * f, d = pick[j], c = X.t * Math.PI * f, q = at(s); let r;
      if (X.t >= 1) { const o = a[sd.findIndex(x => Math.abs(x - w - d) < 1e-9)]; r = { s: o.s, p: o.p.map(v => [v[0] * Math.cos(c), v[1], v[0] * Math.sin(c)]) } }
      else r = full(trace(q[0] + Math.cos(c) * d, q[1] + Math.sin(c) * d));
      b.push(r, { s: r.s, p: r.p.map(v => [v[0], v[1], -v[2]]) });
    }
    return { a, b };
  };
  const path = () => { const S = X.R * MAXA, l = []; for (let i = 0; i <= 80; i++) l.push(at(-S + 2 * S * i / 80)); return l };
  return { X, update, B, at, xw, lines, path, MAXA, loops: () => loops };
})();
if (typeof module !== 'undefined') module.exports = Kabel;
