// Feldrechnung in der Plattenebene. Einheiten: cm, A, µT. e = Osten, n = Norden.
// Alle Quellen sind senkrecht zur Platte sehr lang gedacht (wie der Leiter). Dann gibt es eine
// Flussfunktion A mit B = (dA/dn, -dA/de), und die Feldlinien sind genau ihre Höhenlinien.
const Feld = (() => {
  const K = 20, NH = 8, MAX = 16;               // Leiter: B = K*I/r
  const M = { L: 6, w: 1.6, j: 7.5 }, H = { L: 5, W: 4.4, t: 1.1, j: 9 }, C = { L: 6, d: 3, core: 3.5 }, FE = { a: 1.1, mu: .98 };
  const X = { w: [], b: 0, seg: [], fe: null };

  // Strombelag auf einer Strecke: Anfang (x,n), Richtung (te,tn), Länge L, j in A/cm
  const seg = (id, x, n, te, tn, L, j) => ({ id, x, n, te, tn, L, j });
  const local = (o, u, v) => [o.x + u * Math.cos(o.a) - v * Math.sin(o.a), -o.z + u * Math.sin(o.a) + v * Math.cos(o.a)];
  const line = (id, o, a, b, j) => { const p = local(o, ...a), q = local(o, ...b), L = Math.hypot(q[0] - p[0], q[1] - p[1]); return seg(id, p[0], p[1], (q[0] - p[0]) / L, (q[1] - p[1]) / L, L, j) };
  const slab = (id, o, L, w, j) => [line(id, o, [-L / 2, w / 2], [L / 2, w / 2], j), line(id, o, [-L / 2, -w / 2], [L / 2, -w / 2], -j)];
  const magnet = (id, o, s) => slab(id, o, M.L, M.w, M.j * s);
  const coilJ = (N, I, L, d) => N * I / Math.hypot(L, d) / (2 / Math.PI * Math.atan(L / d));
  const coil = (id, o, j) => slab(id, o, o.L, o.D, j);
  const horse = (id, o, s) => {
    const h = H.L / 2, w = H.W / 2, t = H.t, j = H.j * s, m = -Math.SQRT2 * j;
    return [line(id, o, [h, -w], [-h, -w], j), line(id, o, [-h, -w], [-h, w], j), line(id, o, [-h, w], [h, w], j),
      line(id, o, [h, -w + t], [-h + t, -w + t], -j), line(id, o, [-h + t, -w + t], [-h + t, w - t], -j), line(id, o, [-h + t, w - t], [h, w - t], -j),
      line(id, o, [-h, -w], [-h + t, -w + t], m), line(id, o, [-h, w], [-h + t, w - t], m)];
  };

  const G = (u, v) => { const w = Math.abs(v) + 1e-6; return .5 * u * Math.log(u * u + w * w) - u + w * Math.atan(u / w) };
  const srcA = (e, n, not) => {
    let A = -X.b * e; if (not !== 'wire') for (const w of X.w) A -= w.k * Math.log(Math.max(Math.hypot(e - w.x, n), .25) / 14);
    for (const s of X.seg) if (s.id !== not) { const x = e - s.x, y = n - s.n, u = x * s.te + y * s.tn, v = y * s.te - x * s.tn; A -= K * s.j * (G(u, v) - G(u - s.L, v)) }
    return A;
  };
  const srcB = (e, n, not) => {
    let be = 0, bn = X.b;
    if (not !== 'wire') for (const w of X.w) { const x = e - w.x, r2 = Math.max(x * x + n * n, .0625); be -= w.k * n / r2; bn += w.k * x / r2 }
    for (const s of X.seg) if (s.id !== not) {
      const x = e - s.x, y = n - s.n, u = x * s.te + y * s.tn, v = y * s.te - x * s.tn, w = u - s.L, v2 = v * v + 1e-9, vv = v || 1e-9;
      const gu = .5 * Math.log((u * u + v2) / (w * w + v2)), gv = Math.atan(u / vv) - Math.atan(w / vv);
      be -= K * s.j * (gu * s.tn + gv * s.te); bn += K * s.j * (gu * s.te - gv * s.tn);
    }
    return [be, bn];
  };
  // Weicheisen (runder Stab): Antwort über die Kreisharmonischen des äußeren Felds
  const iron = f => {
    if (!f || f.on < .01) { X.fe = null; return }
    const c = new Array(NH).fill(0), s = new Array(NH).fill(0), N = 40, E = f.x, n0 = -f.z; let A0 = 0;
    for (let i = 0; i < N; i++) { const t = i / N * 2 * Math.PI, A = srcA(E + FE.a * Math.cos(t), n0 + FE.a * Math.sin(t)); A0 += A / N; for (let h = 0; h < NH; h++) { c[h] += 2 / N * A * Math.cos((h + 1) * t); s[h] += 2 / N * A * Math.sin((h + 1) * t) } }
    X.fe = { e: E, n: n0, beta: FE.mu * f.on, c, s, A0 };
  };
  const feA = (e, n) => { const f = X.fe, x = e - f.e, y = n - f.n, r2 = x * x + y * y, a = FE.a * x / r2, b = FE.a * y / r2; let p = a, q = b, A = 0; for (let h = 0; h < NH; h++) { A += f.c[h] * p + f.s[h] * q; const t = p * a - q * b; q = p * b + q * a; p = t } return A * f.beta };
  const feB = (e, n) => { const h = .004; return [(feA(e, n + h) - feA(e, n - h)) / (2 * h), -(feA(e + h, n) - feA(e - h, n)) / (2 * h)] };
  const inFe = (e, n) => X.fe && Math.hypot(e - X.fe.e, n - X.fe.n) < FE.a;
  const A = (e, n) => { const a = srcA(e, n); return !X.fe ? a : inFe(e, n) ? (1 + X.fe.beta) * (a - X.fe.A0) + X.fe.A0 : a + feA(e, n) };
  const B = (e, n, not) => { const b = srcB(e, n, not); if (!X.fe || not === 'fe') return b; if (inFe(e, n)) return [b[0] * (1 + X.fe.beta), b[1] * (1 + X.fe.beta)]; const f = feB(e, n); return [b[0] + f[0], b[1] + f[1]] };

  // Kraft je cm Höhe auf ein Teil: Summe I x B über seine Ströme; Eisen über das Gegenwirkungsprinzip
  const each = (id, f) => { if (id === 'wire') for (const w of X.w) f(w.x, 0, w.k / K); else for (const s of X.seg) if (s.id === id) for (let i = 0; i < 12; i++) { const u = (i + .5) / 12 * s.L; f(s.x + s.te * u, s.n + s.tn * u, s.j * s.L / 12) } };
  const force = id => {
    let fe = 0, fn = 0; if (id === 'fe') { if (!X.fe) return [0, 0]; for (const o of ['wire', ...new Set(X.seg.map(s => s.id))]) each(o, (e, n, I) => { const b = feB(e, n); fe += I * b[1]; fn -= I * b[0] }); return [fe, fn] }
    each(id, (e, n, I) => { const b = B(e, n, id); fe -= I * b[1]; fn += I * b[0] }); return [fe, fn];
  };
  return { K, NH, MAX, M, H, C, FE, X, magnet, horse, coil, coilJ, iron, A, B, force, local };
})();
if (typeof module !== 'undefined') module.exports = Feld;
