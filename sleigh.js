// Santa's sleigh, reindeer and workshop, built from simple shapes. Forward is +z, up is +y.
function makeSleigh(T) {
  const mat = (c, o = {}) => new T.MeshStandardMaterial({color: c, roughness: .65, ...o});
  const M = {fur: mat('#8a5432'), pale: mat('#d9b48c'), dark: mat('#2c1a14'), bone: mat('#f0dcb8'), red: mat('#d11f38', {roughness: .4}), white: mat('#fffaf2', {roughness: .95}),
    gold: mat('#ffc848', {metalness: .55, roughness: .3, emissive: '#5a3500'}), skin: mat('#f3b793'), pine: mat('#1c6b58'), blue: mat('#4aa3c7'),
    nose: new T.MeshBasicMaterial({color: '#ff2a35'})};
  const ball = new T.SphereGeometry(1, 20, 14);
  const add = (g, geo, m, p, s, r) => { const o = new T.Mesh(geo, m); o.position.set(...p); if (s) Array.isArray(s) ? o.scale.set(...s) : o.scale.setScalar(s); if (r) o.rotation.set(...r); g.add(o); return o; };
  const curve = pts => new T.CatmullRomCurve3(pts.map(p => new T.Vector3(...p)));
  const tube = (pts, r, n = 16, closed) => { const c = curve(pts); c.closed = !!closed; return new T.TubeGeometry(c, n, r, 6, !!closed); };
  const cyl = (a, b, h) => new T.CylinderGeometry(a, b, h, 10), cap = (r, l) => new T.CapsuleGeometry(r, l, 5, 12);

  const G = {body: cap(.29, .75), neck: cap(.15, .42), upper: cyl(.085, .055, .46), lower: cyl(.05, .04, .44), hoof: cyl(.05, .065, .1),
    a1: tube([[.07, 1.68, .68], [.2, 1.9, .56], [.34, 2.12, .6], [.32, 2.38, .78]], .035), a2: tube([[.2, 1.9, .56], [.24, 2.0, .74], [.2, 2.14, .86]], .028, 8), a3: tube([[.33, 2.1, .6], [.46, 2.22, .56], [.52, 2.38, .6]], .026, 8),
    ear: new T.ConeGeometry(.07, .22, 8), collar: new T.TorusGeometry(.18, .045, 8, 18), band: new T.CylinderGeometry(.305, .305, .16, 20, 1, true)};
  const legs = [];
  function deer(red) {
    const g = new T.Group();
    add(g, G.body, M.fur, [0, 1, 0], 0, [Math.PI / 2, 0, 0]); add(g, ball, M.pale, [0, .93, .38], [.25, .25, .27]); add(g, ball, M.pale, [0, 1.12, -.66], [.09, .13, .1]);
    add(g, G.neck, M.fur, [0, 1.32, .57], 0, [.55, 0, 0]); add(g, ball, M.fur, [0, 1.6, .8], [.18, .18, .28]); add(g, ball, M.pale, [0, 1.54, 1.02], [.115, .105, .16]);
    add(g, ball, red ? M.nose : M.dark, [0, 1.58, 1.18], red ? .095 : .05);
    for (const x of [-1, 1]) {
      add(g, ball, M.dark, [x * .14, 1.66, .95], .035); add(g, G.ear, M.fur, [x * .22, 1.7, .66], 0, [0, 0, -x * 1.2]);
      for (const a of [G.a1, G.a2, G.a3]) add(g, a, M.bone, [0, 0, 0], [x, 1, 1]);
      for (const z of [-1, 1]) {
        const hip = new T.Group(), knee = new T.Group(); hip.position.set(x * .16, .9, z * .38 - .02); knee.position.y = -.44; hip.add(knee); g.add(hip);
        add(hip, G.upper, M.fur, [0, -.2, 0]); add(knee, G.lower, M.fur, [0, -.2, 0]); add(knee, G.hoof, M.dark, [0, -.44, .01]);
        legs.push({hip, knee, ph: (z > 0 ? 0 : 2.6) + (x > 0 ? .45 : 0), z});
      }
    }
    add(g, G.collar, M.red, [0, 1.26, .53], 0, [Math.PI / 2 + .55, 0, 0]); add(g, ball, M.gold, [0, 1.06, .7], .07); add(g, G.band, M.red, [0, 1, -.05], 0, [Math.PI / 2, 0, 0]);
    return g;
  }

  const rig = new T.Group(), team = [], inner = new T.Group(); inner.position.z = -4.2; rig.add(inner);
  [2.9, 4.7, 6.5, 8.3].forEach((z, r) => [-.62, .62].forEach((x, k) => { const d = deer(); d.position.set(x, 0, z); d.userData.ph = r * .9 + k * .5; inner.add(d); team.push(d); }));
  const rud = deer(true); rud.position.set(0, 0, 10.2); rud.userData.ph = 4; inner.add(rud); team.push(rud);
  add(inner, cyl(.035, .035, 8), M.gold, [0, 1.0, 5.6], 0, [Math.PI / 2, 0, 0]);
  for (const z of [2.9, 4.7, 6.5, 8.3]) add(inner, cyl(.035, .035, 1.24), M.red, [0, 1.0, z], 0, [0, 0, Math.PI / 2]);

  // Sleigh body: a side profile given width, with gold piping
  const sh = new T.Shape(); sh.moveTo(-1.5, .5); sh.lineTo(1, .5); sh.bezierCurveTo(1.9, .5, 2.25, 1.15, 1.85, 1.6); sh.bezierCurveTo(1.6, 1.85, 1.3, 1.6, 1.5, 1.4);
  sh.bezierCurveTo(1.45, 1.0, .9, .95, .3, 1.05); sh.bezierCurveTo(-.6, 1.2, -1.2, 1.5, -1.6, 2.2); sh.bezierCurveTo(-1.85, 2.45, -2.2, 2.25, -2.05, 1.9); sh.bezierCurveTo(-1.95, 1.4, -2.1, .7, -1.5, .5);
  const W = 1.3, hull = new T.ExtrudeGeometry(sh, {depth: W, bevelEnabled: true, bevelSize: .06, bevelThickness: .06, bevelSegments: 3, curveSegments: 14});
  add(inner, hull, M.red, [W / 2, 0, 0], 0, [0, -Math.PI / 2, 0]);
  const rim = sh.getPoints(10).slice(0, -1);
  for (const x of [-1, 1]) {
    add(inner, tube(rim.map(p => [x * (W / 2 + .07), p.y, p.x]), .05, 120, true), M.gold, [0, 0, 0]);
    add(inner, tube([[x * .6, .16, -2.1], [x * .6, .06, -1], [x * .6, .06, 1.2], [x * .6, .3, 2.2], [x * .6, .85, 2.5], [x * .6, 1.08, 2.2], [x * .6, .88, 2.02]], .06, 40), M.gold, [0, 0, 0]);
    for (const z of [-1.1, .9]) add(inner, cyl(.04, .04, .46), M.gold, [x * .6, .28, z]);
    add(inner, ball, M.gold, [x * (W / 2 + .06), .95, -1.3], [.03, .16, .16]);
  }
  // Santa
  const st = new T.Group(); st.position.set(0, 1.25, .1); inner.add(st);
  add(st, ball, M.red, [0, .3, 0], [.52, .58, .46]); add(st, new T.TorusGeometry(.5, .06, 8, 28), M.dark, [0, .22, 0], [1, .9, 1], [Math.PI / 2, 0, 0]); add(st, new T.BoxGeometry(.2, .15, .06), M.gold, [0, .22, .48]);
  add(st, ball, M.white, [0, .78, .02], [.36, .11, .34]); add(st, ball, M.skin, [0, 1.02, .04], .29); add(st, ball, M.white, [0, .86, .2], [.29, .27, .2]); add(st, ball, M.white, [0, 1.03, -.08], [.31, .22, .26]);
  add(st, ball, M.skin, [0, 1.04, .34], .06); for (const x of [-1, 1]) { add(st, ball, M.dark, [x * .1, 1.11, .3], .032); add(st, ball, M.white, [x * .09, .97, .34], [.11, .05, .06]); }
  add(st, new T.TorusGeometry(.27, .08, 10, 24), M.white, [0, 1.2, .02], 0, [Math.PI / 2 - .12, 0, 0]);
  const hat = curve([[0, 1.2, 0], [0, 1.5, -.05], [.06, 1.68, -.2], [.12, 1.6, -.42]]), hg = new T.TubeGeometry(hat, 14, .26, 14), hp = hg.attributes.position, c = new T.Vector3();
  for (let i = 0; i < hp.count; i++) { const f = Math.floor(i / 15) / 14; hat.getPointAt(f, c); const k = 1 - f * .8; hp.setXYZ(i, c.x + (hp.getX(i) - c.x) * k, c.y + (hp.getY(i) - c.y) * k, c.z + (hp.getZ(i) - c.z) * k); }
  hg.computeVertexNormals(); add(st, hg, M.red, [0, 0, 0]); add(st, ball, M.white, [.13, 1.57, -.46], .1);
  const arms = [-1, 1].map(x => { const a = new T.Group(); a.position.set(x * .42, .58, .08); st.add(a); add(a, cap(.13, .4), M.red, [0, -.08, .24], 0, [1.25, 0, 0]); add(a, new T.TorusGeometry(.12, .045, 8, 16), M.white, [0, -.15, .46]); add(a, ball, M.dark, [0, -.17, .57], .12); return a; });
  // Sack with presents
  add(inner, ball, M.pine, [0, 1.95, -1], [.68, .75, .62]); add(inner, new T.TorusGeometry(.36, .09, 8, 20), M.gold, [0, 2.55, -1], 0, [Math.PI / 2, 0, 0]);
  const cube = new T.BoxGeometry(1, 1, 1);
  function gift(m, r) { const g = new T.Group(); add(g, cube, m, [0, 0, 0]); add(g, cube, r, [0, 0, 0], [1.03, 1.03, .2]); add(g, cube, r, [0, 0, 0], [.2, 1.03, 1.03]); add(g, ball, r, [.14, .57, 0], [.18, .1, .1]); add(g, ball, r, [-.14, .57, 0], [.18, .1, .1]); return g; }
  [[M.white, M.red, -.2, 2.72, -.9, .4], [M.blue, M.gold, .22, 2.68, -1.1, .38], [M.red, M.white, .05, 2.86, -1.2, .34]].forEach(([a, b, x, y, z, s], i) => { const g = gift(a, b); g.position.set(x, y, z); g.scale.setScalar(s); g.rotation.set(.2 * i, i, .25); inner.add(g); });

  const glow = c => { const k = document.createElement('canvas'); k.width = k.height = 64; const x = k.getContext('2d'), r = x.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, c + 'ff'); r.addColorStop(.35, c + '66'); r.addColorStop(1, c + '00'); x.fillStyle = r; x.fillRect(0, 0, 64, 64);
    return new T.Sprite(new T.SpriteMaterial({map: new T.CanvasTexture(k), blending: T.AdditiveBlending, depthWrite: false, transparent: true})); };
  const ng = glow('#ff3040'); ng.position.set(0, 1.58, 1.25); ng.scale.setScalar(1.5); rud.add(ng);
  const halo = glow('#ffb84d'); halo.position.set(0, 1.2, 0); halo.material.opacity = .4; halo.scale.setScalar(20); rig.add(halo);

  rig.userData = {gift, M, halo, move(t, run) {
    const w = t * 9 * run;
    legs.forEach(l => { const s = Math.sin(w + l.ph); l.hip.rotation.x = -s * .75 * run - (l.z > 0 ? .25 : -.2); l.knee.rotation.x = (l.z > 0 ? 1 : .75) * (.35 + .55 * Math.max(0, Math.cos(w + l.ph))); });
    team.forEach(d => { d.position.y = Math.sin(w + d.userData.ph) * .09; d.rotation.x = Math.cos(w + d.userData.ph) * .05; });
    ng.scale.setScalar(1.5 + Math.sin(t * 3) * .25); arms[1].rotation.x = -.15 - Math.max(0, Math.sin(t * 1.3)) * .5; inner.rotation.z = Math.sin(t * 1.1) * .03;
  }};
  return rig;
}

function makeWorkshop(T) {
  const g = new T.Group(), mat = (c, o) => new T.MeshStandardMaterial({color: c, roughness: .8, ...o}), add = (geo, m, x, y, z, ry = 0) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); o.rotation.y = ry; g.add(o); return o; };
  const log = mat('#a2402f'), snow = mat('#fff8f0'), win = new T.MeshBasicMaterial({color: '#ffd98a'}), pine = mat('#1c6b58'), red = mat('#d11f38');
  add(new T.BoxGeometry(3, 1.6, 2.2), log, 0, .8, 0);
  const r = new T.Shape(); r.moveTo(-1.45, 0); r.lineTo(0, 1.35); r.lineTo(1.45, 0); add(new T.ExtrudeGeometry(r, {depth: 3.4, bevelEnabled: true, bevelSize: .08, bevelThickness: .08}), snow, -1.7, 1.55, 0, Math.PI / 2);
  add(new T.BoxGeometry(.45, 1.2, .45), log, .8, 2.7, .4); add(new T.BoxGeometry(.6, .18, .6), snow, .8, 3.35, .4);
  for (const z of [-1.12, 1.12]) { for (const x of [-.95, .95]) add(new T.BoxGeometry(.55, .55, .05), win, x, .9, z); add(new T.BoxGeometry(.6, 1.05, .05), mat('#1c6b58'), 0, .53, z); }
  for (let i = 0; i < 10; i++) add(new T.CylinderGeometry(.16, .16, .32, 14), i % 2 ? snow : red, 3, .16 + i * .32, .6); add(new T.SphereGeometry(.34, 16, 12), mat('#ffc848', {metalness: .5, roughness: .3}), 3, 3.5, .6);
  [[-2.6, -1, 1.2], [-3.1, .8, .9], [2.4, -1.7, 1.3], [-1.4, -2.3, 1], [1, 2.6, .8], [4, -.8, .9]].forEach(([x, z, s]) => { for (let k = 0; k < 3; k++) { const c = add(new T.ConeGeometry((.85 - k * .2) * s, 1.1 * s, 9), k === 2 ? snow : pine, x, (.7 + k * .62) * s, z); c.rotation.y = k; } });
  return g;
}
