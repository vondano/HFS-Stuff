// Erdansicht: links der Globus mit verschiebbarem Standort, daneben das Erdfeld an diesem Ort.
// Feldlinien und Ortswerte kommen aus dem IGRF (igrf.js), das Blatt zeigt den Dipolanteil.
function ErdAnsicht(T, { std, tex, sMat, headG, clamp, lerp, ss }) {
  const R = 10, D = Math.PI / 180, V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), Y = V(0, 1, 0);
  const dir = (lo, la) => V(Math.cos(la * D) * Math.cos(lo * D), Math.sin(la * D), -Math.cos(la * D) * Math.sin(lo * D));
  const add = (p, g, m, x = 0, y = 0, z = 0, ro = 0) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); o.renderOrder = ro; p.add(o); return o };
  const light = s => { s.add(new T.HemisphereLight(0xffffff, 0xaab2ba, .8)); const l = new T.DirectionalLight(0xffffff, .4); l.position.set(-20, 14, 26); s.add(l); return s };
  const basic = (c, o = 1) => new T.MeshBasicMaterial({ color: c, transparent: true, opacity: o });
  // Pfeil, dessen Enden sich live setzen lassen
  const arrow = (p, r, mat, head, ro = 8) => { const g = new T.Group(); p.add(g); const s = add(g, new T.CylinderGeometry(r, r, 1, 14), mat, 0, 0, 0, ro), h = head ? add(g, new T.ConeGeometry(r * 2.8, head, 20), mat, 0, 0, 0, ro) : null; return (a, b) => { const v = b.clone().sub(a), L = v.length(); g.visible = L > .05; if (!g.visible) return; const k = head ? Math.min(1, L / head * .8) : 0, hl = (head || 0) * k; g.position.copy(a); g.quaternion.setFromUnitVectors(Y, v.divideScalar(L)); s.scale.y = Math.max(L - hl, .001); s.position.y = (L - hl) / 2; if (h) { h.scale.setScalar(k); h.position.y = L - hl / 2 } } };

  // ---------- Globus
  const G = light(new T.Scene()), cv = document.createElement('canvas'); cv.width = 4096; cv.height = 2048;
  { const x = cv.getContext('2d'), W = 4096, H = 2048, path = p => { x.beginPath(); for (let i = 0; i < p.length; i += 2) x.lineTo((p[i] + 180) / 360 * W, (90 - p[i + 1]) / 180 * H); x.closePath() };
    x.fillStyle = '#d3e0ea'; x.fillRect(0, 0, W, H); x.fillStyle = '#a9b59c'; for (const p of ERDE.land) { path(p); x.fill() }
    x.strokeStyle = '#14191f22'; x.lineWidth = 2; x.beginPath(); for (let i = 0; i < 24; i++) { x.moveTo(i * W / 24, 0); x.lineTo(i * W / 24, H) } for (let i = 1; i < 12; i++) { x.moveTo(0, i * H / 12); x.lineTo(W, i * H / 12) } x.stroke();
    path(ERDE.de); x.fillStyle = '#8fa07e'; x.fill(); x.strokeStyle = '#14191f'; x.lineWidth = 3; x.stroke() }
  const map = new T.CanvasTexture(cv); map.encoding = T.sRGBEncoding; map.anisotropy = 8;
  const gM = std('#fff', 0, 0, { map }), globe = add(G, new T.SphereGeometry(R, 96, 64), gM, 0, 0, 0, 3), axM = std('#56626e'); add(G, new T.CylinderGeometry(.06, .06, 25, 12), axM, 0, 0, 0, 2);
  const m = V(-Igrf.G[1][1], -Igrf.G[1][0], Igrf.H[1][1]).normalize();              // Achse des Dipolanteils, Nordende
  const bAt = (p, N = 6) => { const r = p.length(), la = Math.asin(p.y / r) / D, lo = Math.atan2(-p.z, p.x) / D, [n, e, d] = Igrf.ned(r, la, lo, N), u = p.clone().divideScalar(r), E = V(-Math.sin(lo * D), 0, -Math.cos(lo * D)), No = V().crossVectors(u, E); return No.multiplyScalar(n).addScaledVector(E, e).addScaledVector(u, -d) };
  const trace = (p, s, far) => { const l = [p.clone()]; let q = p.clone(); for (let i = 0; i < 260; i++) { const h = .035 * q.length() ** 1.15, a = bAt(q).normalize(), b = bAt(q.clone().addScaledVector(a, s * h / 2)).normalize(); q = q.clone().addScaledVector(b, s * h); l.push(q); if (q.length() < 1 || q.length() > far) break } return l };
  const lines = new T.Group(); G.add(lines); const lM = basic('#1450d2', .5), hM = basic('#1450d2'), cone = (p, mat, r, h, at, d) => { const c = add(p, new T.ConeGeometry(r, h, 14), mat, 0, 0, 0, 4); c.position.copy(at); c.quaternion.setFromUnitVectors(Y, d.normalize()); return c };
  { const e1 = V().crossVectors(m, V(1, 0, 0)).normalize(), e2 = V().crossVectors(m, e1); for (let i = 0; i < 6; i++) for (const L of [1.3, 1.75, 2.45]) { const a = (i + .5) * Math.PI / 3, p = V().addScaledVector(e1, L * Math.cos(a)).addScaledVector(e2, L * Math.sin(a)), l = [...trace(p, -1, 4).reverse(), ...trace(p, 1, 4).slice(1)].map(v => v.multiplyScalar(R)); add(lines, new T.TubeGeometry(new T.CatmullRomCurve3(l), 80, .045, 6), lM, 0, 0, 0, 4); cone(lines, lM, .24, .68, p.clone().multiplyScalar(R), bAt(p)) } }
  // magnetischer Pol im Norden: Ort, an dem die Feldlinien senkrecht stehen
  let pole = [140, 86]; { let st = 4; const f = (lo, la) => { const [n, e] = Igrf.ned(1, la, lo); return n * n + e * e }; while (st > .02) { let b = f(...pole), ch = false; for (const [x, y] of [[st * 6, 0], [-st * 6, 0], [0, st], [0, -st]]) { const c = [pole[0] + x, Math.min(89.9, pole[1] + y)], v = f(...c); if (v < b) { b = v; pole = c; ch = true } } if (!ch) st /= 2 } }
  const poleP = dir(...pole).multiplyScalar(R), poM = std('#1f8a4c'); add(G, new T.SphereGeometry(.2, 20, 14), poM, ...poleP.toArray(), 5);
  const bar = new T.Group(); G.add(bar); bar.quaternion.setFromUnitVectors(Y, m); const bG = std('#1f8a4c'), bR = std('#d3202a'); add(bar, new T.BoxGeometry(1.9, 5, 1.9), bG, 0, 2.5, 0, 1); add(bar, new T.BoxGeometry(1.9, 5, 1.9), bR, 0, -2.5, 0, 1);
  const pinM = std('#c8202a'), pin = add(G, new T.SphereGeometry(.34, 24, 16), pinM, 0, 0, 0, 6); let own = null, ownK = ''; const cones = [0, 1].map(() => cone(G, hM, .36, .95, V(), V(0, 1, 0)));

  // ---------- Blatt durch den Erdmittelpunkt: Dipol, Linien r = L sin²
  const PW = 46, PH = 34, sheet = new T.Group(); G.add(sheet);
  const pM = new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { mp: { value: new T.Vector2() }, al: { value: 0 }, ln: { value: 1 }, px: { value: 1 }, ext: { value: new T.Vector2() } },
    vertexShader: 'varying vec2 p;void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec2 p;uniform vec2 mp;uniform float al,ln,px;uniform vec2 ext;void main(){float r=length(p)/${R.toFixed(1)},M=length(mp);vec2 u=mp/max(M,1e-4);float c=(u.x*p.y-u.y*p.x)/${R.toFixed(1)};
float L=log(max(r*r*r/max(c*c,1e-7),1e-4))/log(1.6);float g=max(length(vec2(dFdx(L),dFdy(L))),1e-5),d=abs(fract(L)-.5)/g;float w=1.15*px;
float l=(1.-smoothstep(w-.6,w+.6,d))*(1.-smoothstep(.16,.32,g*px))*step(1.,r)*ln*smoothstep(.12,.4,M);
if(r<1.)l=0.;vec2 q=abs(p)-ext;float e=max(q.x,q.y);vec2 k=abs(fract(p/2.+.5)-.5)*2./fwidth(p);float gr=(1.-smoothstep(.3,1.2,min(k.x,k.y)/px))*.2;
vec3 b=mix(vec3(1.,1.,.992),vec3(.45,.62,.78),gr);float fr=fwidth(r);b=mix(vec3(.87,.9,.92),b,smoothstep(1.-fr,1.+fr,r));b=mix(b,vec3(.34,.39,.43),1.-smoothstep(px*.8,px*1.8,abs(r-1.)/fr));b=mix(b,vec3(.78,.81,.84),smoothstep(.2,.4,e));float o=smoothstep(.45,.55,e);gl_FragColor=mix(vec4(mix(b,vec3(.078,.314,.824),l),al*.96),vec4(.078,.314,.824,l*al*.5*(1.-smoothstep(4.,6.5,r))),o);if(gl_FragColor.a<.004)discard;}` });
  add(sheet, new T.PlaneGeometry(220, 160), pM, 0, 0, 0, 2);
  const aM = basic('#1450d2'), arrows = []; aM.side = T.DoubleSide; aM.depthWrite = false; for (let i = 0; i < 3; i++) for (const s of [1, -1]) { const a = add(sheet, headG, aM, 0, 0, .06, 5); arrows.push([a, 1.6 ** (i + 1.5) * R, s]) }
  const sy = [sMat(false, '#1450d2'), sMat(true, '#1450d2')], syms = []; for (const r of [1.2, 1.5, 1.9]) for (let i = 0; i < 12; i++) { const o = add(sheet, new T.PlaneGeometry(1, 1), sy[0], Math.cos(i * Math.PI / 6) * r * R, Math.sin(i * Math.PI / 6) * r * R, .07, 5); syms.push([o, r]) }

  // ---------- Standort: x = Osten, y = oben, z = Süden, 1 µT = 0,085 Einheiten
  const Lo = light(new T.Scene()), Q = .085, O = V(0, 6, 0);
  add(Lo, new T.CylinderGeometry(8, 8, .25, 72), std('#c4ccb9', 0, 0, { opacity: .85 }), 0, -.13, 0, 1);
  const txt = s => tex(128, x => { x.fillStyle = '#14191f'; x.font = '700 92px system-ui,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(s, 0, 6) });
  for (const [t, x, z] of [['N', 0, -6.9], ['O', 6.9, 0], ['S', 0, 6.9], ['W', -6.9, 0]]) { const o = add(Lo, new T.PlaneGeometry(1.7, 1.7), new T.MeshBasicMaterial({ map: txt(t), transparent: true, depthWrite: false }), x, .02, z, 3); o.rotation.x = -Math.PI / 2 }
  const cr = basic('#14191f', .5); add(Lo, new T.BoxGeometry(.05, .02, 12), cr, 0, .01, 0, 3); add(Lo, new T.BoxGeometry(12, .02, .05), cr, 0, .01, 0, 3);
  const fM = basic('#1450d2', .5), fl = []; for (const [x, y, z] of [[-4.5, 3, -3], [-4.5, 6, 3], [4.5, 3, -3], [4.5, 6, 3], [-4.5, 9, -2], [4.5, 9, 0], [-1.6, 2, 4.6], [1.6, 8, -4.6]]) fl.push([arrow(Lo, .04, fM, 0, 4), arrow(Lo, .04, fM, .75, 4), V(x, y, z)]);
  const dec = new T.Group(); Lo.add(dec); const aB = arrow(dec, .13, basic('#1450d2'), .75), aH = arrow(dec, .1, basic('#14191f'), .6), aV = arrow(dec, .1, basic('#8a5a00'), .6);
  const st = std('#56626e'), stand = new T.Group(); Lo.add(stand); add(stand, new T.CylinderGeometry(.9, .9, .16, 40), st, .75, .08, 0, 5); add(stand, new T.CylinderGeometry(.08, .08, 6, 14), st, .75, 3, 0, 5); const ax = add(stand, new T.CylinderGeometry(.07, .07, .9, 12), st, .35, 6, 0, 5); ax.rotation.z = Math.PI / 2;
  const nd = new T.Group(); nd.position.copy(O); nd.rotation.order = 'YXZ'; Lo.add(nd);
  { const h = (s, mt) => { const g = new T.BufferGeometry(), t = [0, 0, -2.5 * s], a = [-.18, 0, 0], c = [.18, 0, 0], u = [0, .34, 0], d = [0, -.34, 0]; g.setAttribute('position', new T.Float32BufferAttribute([t, a, u, t, u, c, t, d, a, t, c, d].flat(), 3)); g.computeVertexNormals(); mt.side = T.DoubleSide; add(nd, g, mt, 0, 0, 0, 7) }; h(1, std('#d3202a')); h(-1, std('#1f8a4c')) }

  const E = { a: 0, bar: 0, lines: 1, paper: 0, draw: 0, up: 1, ang: 10 * D }, C = { az: -52, el: 14 }, gc = new T.PerspectiveCamera(28, 1, 1, 400), lc = new T.PerspectiveCamera(28, 1, 1, 200), rc = { g: null, l: null };
  let big = false, azT = null, sit = {}, N1 = V(0, 0, 1);
  const inDe = (lo, la) => { let c = false; const p = ERDE.de; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if ((p[i + 1] > la) !== (p[j + 1] > la) && lo < (p[j] - p[i]) * (la - p[i + 1]) / (p[j + 1] - p[i + 1]) + p[i]) c = !c; return c };
  const px = (v, cam, r) => { const p = v.clone().project(cam); return [r.x + (p.x + 1) / 2 * r.w, r.y + (1 - p.y) / 2 * r.h] };
  const fit = (cam, h, w) => { const t = Math.tan(cam.fov * D / 2); return Math.max(h / t, w / t / cam.aspect) };
  const api = {
    labs: [], C,
    site(s) { const [n, e, d] = Igrf.ned(1, s.lat, s.lon), h = Math.hypot(n, e), t = Math.hypot(h, d), i = Math.atan2(d, h), f = (v, a, b) => Math.abs(Math.round(v)) + '° ' + (v >= 0 ? a : b); return { n, e, d, h, t, inc: i / D, decl: Math.atan2(e, n), name: inDe(s.lon, s.lat) ? 'Deutschland' : f(s.lat, 'N', 'S') + ', ' + f(s.lon, 'O', 'W') } },
    // dreht den Globus so, dass das hochkant stehende Blatt nicht von der Kante zu sehen ist
    face(s) { if (s.sheet && Math.abs(Math.sin((s.lon + s.ang / D - C.az) * D)) < .55) azT = s.lon + s.ang / D - 62 },
    drag(dx, dy) { azT = null; C.az -= dx * .3; C.el = clamp(C.el + dy * .25, -75, 80) }, reset() { azT = null; C.az = -52; C.el = 14 },
    nearPin(x, y) { const p = px(pin.position, gc, rc.g); return Math.hypot(p[0] - x, p[1] - y) < 34 },
    // Finger auf der Kugel, am Rand auf den nächsten Randpunkt
    pick(x, y, force) { const r = rc.g, ray = new T.Raycaster(); ray.setFromCamera(new T.Vector2((x - r.x) / r.w * 2 - 1, 1 - (y - r.y) / r.h * 2), gc); const o = ray.ray.origin, d = ray.ray.direction, b = o.dot(d), q = b * b - o.lengthSq() + R * R; if (q < 0 && !force) return null; const p = o.clone().addScaledVector(d, q < 0 ? -b : -b - Math.sqrt(q)).normalize(); return { lat: clamp(Math.asin(p.y) / D, -89, 89), lon: Math.atan2(-p.z, p.x) / D } },
    grip(k) { const a = px(V(PW / 2, k * PH * .42, 0).applyMatrix4(sheet.matrixWorld), gc, rc.g), b = px(V(-PW / 2, k * PH * .42, 0).applyMatrix4(sheet.matrixWorld), gc, rc.g); return a[0] > b[0] ? a : b },
    frame(S, main, side, dt, calm, dpr, full) {
      const s = S.er; let mv = false; const ez = (k, to, tau) => { const d = to - E[k]; if (Math.abs(d) < 1e-3) E[k] = to; else { mv = true; E[k] += d * (1 - Math.exp(-dt / tau)) } }, ct = calm ? .001 : .16;
      ez('a', s.tilt * D, .08); ez('bar', s.bar ? 1 : 0, .15); ez('lines', s.lines ? 1 : 0, .12); ez('paper', S.view ? 1 : 0, ct); ez('draw', S.view === 2 ? 1 : 0, ct); ez('up', s.sheet ? 1 : 0, ct);
      const want = s.lon * D + s.ang; E.ang += 2 * Math.PI * Math.round((want - E.ang) / 2 / Math.PI); ez('ang', want, .06);
      rc.g = s.near ? side : main; rc.l = s.near ? main : side; for (const [c, r] of [[gc, rc.g], [lc, rc.l]]) { c.aspect = r.w / r.h; if (r === main) c.setViewOffset(r.w, r.h, -r.x, -r.y, full.w, full.h); else c.clearViewOffset(); c.updateProjectionMatrix() } if (s.near) rc.l = full; else rc.g = full; big = !!s.near;
      if (azT !== null) { const d = ((azT - C.az + 180) % 360 + 360) % 360 - 180; C.az += d * (1 - Math.exp(-dt / .25)); mv = true; if (Math.abs(d) < .3) azT = null }
      // Standort und seine Feldlinie
      sit = api.site(s); const P = dir(s.lon, s.lat); pin.position.copy(P).multiplyScalar(R);
      const key = s.lat.toFixed(2) + s.lon.toFixed(2); if (key !== ownK) { ownK = key; const l = trace(P.clone().multiplyScalar(1.001), sit.d > 0 ? -1 : 1, 7), q = l.map(v => v.clone().multiplyScalar(R)); if (own) { own.geometry.dispose(); G.remove(own) } own = add(G, new T.TubeGeometry(new T.CatmullRomCurve3(q), 110, .1, 8), hM, 0, 0, 0, 4); cones.forEach((c, i) => { const v = l[Math.floor(l.length * (i ? .72 : .25))]; c.position.copy(v).multiplyScalar(R); c.quaternion.setFromUnitVectors(Y, bAt(v).normalize()); c.visible = l.length > 12 }) }
      // Blatt: Normale zeigt immer zum Betrachter
      const d0 = dir(C.az, C.el); let a = E.ang; if (E.up > .5 && E.draw < .5 && Math.sin(a) * d0.x + Math.cos(a) * d0.z < 0) a += Math.PI;
      sheet.rotation.set(0, 0, 0); sheet.quaternion.setFromAxisAngle(Y, a * E.up).multiply(new T.Quaternion().setFromAxisAngle(V(1, 0, 0), -(1 - E.up) * Math.PI / 2 * (E.draw < .5 && d0.y < 0 ? -1 : 1))); sheet.updateMatrixWorld(); sheet.visible = E.paper > .01;
      const ux = V(1, 0, 0).applyQuaternion(sheet.quaternion), uy = V(0, 1, 0).applyQuaternion(sheet.quaternion); N1 = V(0, 0, 1).applyQuaternion(sheet.quaternion); const mx = m.dot(ux), my = m.dot(uy), mp = Math.hypot(mx, my), mn = m.dot(N1), ph = Math.atan2(my, mx);
      pM.uniforms.mp.value.set(mx, my); { const k = ss(.3, 1, E.draw); pM.uniforms.ext.value.set(PW / 2 - .5 + 85 * k, PH / 2 - .5 + 62 * k) } pM.uniforms.al.value = E.paper; pM.uniforms.ln.value = E.lines; pM.uniforms.px.value = dpr; const pa = E.paper * E.lines * ss(.12, .4, mp); aM.opacity = pa; for (const [o, r, k] of arrows) { o.visible = pa > .02 && r < PW / 2 - 1; o.position.set(Math.cos(ph - k * Math.PI / 2) * r, Math.sin(ph - k * Math.PI / 2) * r, .06); o.rotation.set(Math.PI / 2, 0, 0); o.rotation.order = 'ZXY'; o.rotation.z = ph - Math.PI / 2; if (Math.abs(o.position.y) > PH / 2 - 1) o.visible = false }
      sy[0].opacity = sy[1].opacity = E.paper * E.lines; for (const [o, r] of syms) { const z = 1.9 * Math.abs(mn) / r ** 1.5; o.visible = z > .3 && E.paper > .02 && Math.abs(o.position.y) < PH / 2 - 1; o.material = sy[mn > 0 ? 0 : 1]; o.scale.setScalar(z) }
      // Kamera Globus
      const p1 = N1.clone(), dd = d0.clone().lerp(p1, E.draw).normalize(), up = Y.clone().lerp(uy, E.draw).normalize(), dist = fit(gc, lerp(18, PH / 2 + 1.5, E.paper), lerp(22, PW / 2 + 1, E.paper)); gc.position.copy(dd).multiplyScalar(dist); gc.up.copy(up); gc.near = dist * .3; gc.far = dist * 2.5; gc.lookAt(0, 0, 0); gc.updateProjectionMatrix(); gc.updateMatrixWorld();
      const see = 1 - E.draw, th = lerp(1, .3, E.paper); gM.opacity = Math.min(lerp(1, .42, E.bar), lerp(1, .3, E.paper)) * see; gM.depthWrite = gM.opacity > .9; globe.visible = gM.opacity > .01; axM.opacity = see; poM.opacity = see; lM.opacity = .5 * E.lines * th * see; hM.opacity = E.lines * see; lines.visible = lM.opacity > .01; bar.visible = E.bar > .02; for (const x of [bG, bR]) x.opacity = E.bar;
      // Ortsansicht
      const H = V(sit.e, 0, -sit.n).multiplyScalar(Q), DN = V(0, -sit.d * Q, 0), pH = O.clone().add(H), pB = pH.clone().add(DN), b = pB.clone().sub(O).normalize(); aB(O, pB); aH(O, pH); aV(pH, pB); dec.visible = s.dec; for (const [l, k, c] of fl) { l(c.clone().addScaledVector(b, -6), c.clone().addScaledVector(b, 6)); k(c.clone().addScaledVector(b, -.4), c.clone().addScaledVector(b, .4)) } fM.opacity = .5 * E.lines; fM.visible = E.lines > .02;
      nd.rotation.y = -sit.decl; nd.rotation.x = -E.a; stand.rotation.y = -sit.decl;
      const v1 = V(-.9, .24, .36).normalize(), c1 = V(0, 4.8, 0), d1 = fit(lc, 8.8, 8.8); lc.position.copy(c1).addScaledVector(v1, d1); lc.near = d1 * .3; lc.far = d1 * 3; lc.lookAt(c1); lc.updateProjectionMatrix(); lc.updateMatrixWorld();
      // Beschriftungen
      const L = api.labs; L.length = 0; const g = (v) => px(v, gc, rc.g), front = v => v.dot(gc.position) > R * R * .98 || E.draw > .5; if (!s.near) { if (E.draw < .5) { L.push(['Geografischer Nordpol', g(V(0, 12.7, 0)), 1, 1]); if (front(poleP) || C.el > -5) L.push(['Magnetpol im Norden (ein Südpol)', g(poleP), -1, .5]) } L.push([sit.name, g(pin.position), 1, 1, '#c8202a']) }
      else if (s.dec) { const l = v => px(v, lc, rc.l); L.push([`gesamt ${Math.round(sit.t)} µT`, l(O.clone().lerp(pB, .6)), 1, .5, '#1450d2'], [`waagerecht ${Math.round(sit.h)} µT`, l(pH), -1, 1.1, '#14191f'], [`senkrecht ${Math.round(Math.abs(sit.d))} µT`, l(pH.clone().lerp(pB, .5)), -1, .5, '#8a5a00']) }
      api.cur = sit; return mv;
    },
    draw(gl, view) { if (big) view(Lo, lc, rc.l); view(G, gc, rc.g); if (!big) view(Lo, lc, rc.l) }
  };
  return api;
}
