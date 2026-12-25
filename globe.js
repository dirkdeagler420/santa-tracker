// The 3D scene: snowy Earth with real day and night, route, towns, sleigh and cameras.
const view = {mode: 'follow', lon: 0, lat: 20, dist: {globe: 395, follow: 62, ride: 14.5}, yaw: .5, pitch: .3, from: null, k: 1, vlon: 0, vlat: 0};
var setView, lookAtStop; // var, so tracker.js can see them on window
try {
  const T = THREE, cv = $('gl'), stage = $('stage'), calm = matchMedia('(prefers-reduced-motion: reduce)');
  const V = a => new T.Vector3(a[0], a[1], a[2]), RAD = 100;
  const gl = new T.WebGLRenderer({canvas: cv, antialias: true, alpha: true}); gl.setPixelRatio(Math.min(2, devicePixelRatio || 1));
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(36, 1, .5, 1500); scene.add(cam);
  scene.add(new T.HemisphereLight('#fff1e0', '#5a3a58', 2.1)); const key = new T.DirectionalLight('#fff3dd', 2.6); key.position.set(-6, 9, 5); key.target.position.set(0, 0, -10); cam.add(key, key.target);

  // Earth. The map texture holds land in red, borders in green, town lights in blue.
  const mapC = document.createElement('canvas'), big = Math.min(4096, gl.capabilities.maxTextureSize); mapC.width = big; mapC.height = big / 2;
  const mx = mapC.getContext('2d', {willReadFrequently: true}); mx.fillStyle = '#000'; mx.fillRect(0, 0, big, big / 2);
  const map = new T.CanvasTexture(mapC); map.anisotropy = Math.min(8, gl.capabilities.getMaxAnisotropy()); map.wrapS = T.RepeatWrapping;
  const earthM = new T.ShaderMaterial({uniforms: {map: {value: map}, sun: {value: new T.Vector3(1, 0, 0)}, px: {value: 1 / big}},
    vertexShader: `varying vec2 u;varying vec3 n,w;void main(){u=uv;n=normalize(position);w=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `uniform sampler2D map;uniform vec3 sun;uniform float px;varying vec2 u;varying vec3 n,w;
      float h(vec3 p){return fract(sin(dot(p,vec3(12.9,78.2,37.7)))*43758.5);}
      float ns(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}
      void main(){vec3 N=normalize(n),E=normalize(cameraPosition-w);vec4 m=texture2D(map,u);
        float r=ns(N*14.)*.6+ns(N*37.)*.4,ice=smoothstep(.955,.962,N.y+(r-.5)*.035),land=max(smoothstep(.35,.65,m.r),ice);
        float e=texture2D(map,u+vec2(-1.4,1.4)*px).r-texture2D(map,u+vec2(1.4,-1.4)*px).r;
        float day=smoothstep(-.12,.22,dot(N,sun)),cold=max(smoothstep(.42,.72,N.y+(r-.5)*.25),smoothstep(-.86,-.92,N.y));
        vec3 ld=mix(vec3(.70,.79,.60),vec3(1.,.975,.94),cold)-r*.06,ln=mix(vec3(.17,.37,.36),vec3(.50,.68,.72),cold)-r*.05;
        vec3 sd=vec3(.07,.42,.41)+r*.03,sn=vec3(.02,.17,.19)+r*.015;
        vec3 c=mix(mix(sn,sd,day),mix(ln,ld,day),land);
        c-=e*mix(.10,.16,day)*(1.-ice);
        c=mix(c,c*.72,m.g*land*(1.-ice)*.8);
        c+=vec3(1.,.72,.30)*pow(m.b,1.2)*(1.-day)*1.15;
        float f=max(0.,dot(N,E)); c*=mix(.62,1.05,pow(f,.6)); c+=vec3(1.,.78,.72)*pow(1.-f,3.5)*.55;
        float g=pow(max(0.,dot(reflect(-sun,N),E)),40.)*(1.-land)*day; c+=g*.2;
        gl_FragColor=vec4(c,1.);}`});
  scene.add(new T.Mesh(new T.SphereGeometry(RAD, 160, 96), earthM));
  scene.add(new T.Mesh(new T.SphereGeometry(RAD * 1.12, 64, 48), new T.ShaderMaterial({side: T.BackSide, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    vertexShader: `varying vec3 n,w;void main(){n=normalize(position);w=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec3 n,w;void main(){vec3 d=normalize(w-cameraPosition);float b=length(cross(cameraPosition,d));float a=smoothstep(112.,99.,b);gl_FragColor=vec4(1.,.62,.58,a*a*.55);}`})));

  // Sun direction for a time: declination and equation of time, good to a fraction of a degree.
  function sunAt(t) { const d = (t - Date.UTC(2000, 0, 1, 12)) / 864e5, g = rad(357.529 + .98560028 * d), q = 280.459 + .98564736 * d, L = rad(q + 1.915 * Math.sin(g) + .02 * Math.sin(2 * g)), e = rad(23.439 - 3.6e-7 * d);
    const ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L)) * 180 / Math.PI, gm = 280.46061837 + 360.98564737 * d; return V(vec(Math.asin(Math.sin(e) * Math.sin(L)) * 180 / Math.PI, ra - gm)); }

  // Route ribbon: gold behind Santa, dashed ahead
  const pos = [], side = [], tim = [], len = [], idx = [];
  for (let i = 0; i < F.p.length - 1; i++) { const a = F.p[i], b = F.p[i + 1], n = Math.max(20, Math.ceil(angle(a.v, b.v) * 90)), base = pos.length / 3;
    for (let k = 0; k <= n; k++) { const t = a.dep + (b.arr - a.dep) * k / n, s = at(F, k === n ? b.arr - 1 : t), p = V(s.v), r = p.clone().cross(V(s.fwd)); p.multiplyScalar(RAD + s.alt);
      for (const q of [-1, 1]) { pos.push(p.x, p.y, p.z); side.push(r.x * q, r.y * q, r.z * q); tim.push(t); len.push(s.km); }
      if (k) { const o = base + k * 2; idx.push(o - 2, o - 1, o, o - 1, o + 1, o); } } }
  const rg = new T.BufferGeometry(); [['position', pos, 3], ['side', side, 3], ['tm', tim.map(t => (t - F.takeoff) / HOUR), 1], ['len', len, 1]].forEach(([n, a, s]) => rg.setAttribute(n, new T.Float32BufferAttribute(a, s))); rg.setIndex(idx);
  const routeM = new T.ShaderMaterial({transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: {now: {value: 0}, wid: {value: .3}},
    vertexShader: `attribute vec3 side;attribute float tm,len;uniform float wid;varying float t,l;void main(){t=tm;l=len;gl_Position=projectionMatrix*modelViewMatrix*vec4(position+side*wid,1.);}`,
    fragmentShader: `uniform float now;varying float t,l;void main(){float d=now-t;if(d>0.)gl_FragColor=vec4(1.,.84,.45,mix(.95,.3,smoothstep(0.,4.,d)));else{if(fract(l/160.)>.5)discard;gl_FragColor=vec4(1.,.97,.92,.8*smoothstep(3.,.3,-d));}}`});
  const route = new T.Mesh(rg, routeM); route.frustumCulled = false; scene.add(route);

  // Towns
  const tg = new T.BufferGeometry(); tg.setAttribute('position', new T.Float32BufferAttribute(F.stops.flatMap(s => s.v.map(c => c * RAD * 1.003)), 3)); tg.setAttribute('tm', new T.Float32BufferAttribute(F.stops.map(s => (F.p[s.i + 1].arr - F.takeoff) / HOUR), 1));
  const townM = new T.ShaderMaterial({transparent: true, depthWrite: false, uniforms: {now: {value: 0}, dpr: {value: gl.getPixelRatio()}},
    vertexShader: `attribute float tm;uniform float now,dpr;varying float d;void main(){d=step(tm,now);vec4 p=modelViewMatrix*vec4(position,1.);gl_PointSize=dpr*clamp(2200./-p.z,7.,22.)*mix(.8,1.25,d);gl_Position=projectionMatrix*p;}`,
    fragmentShader: `varying float d;void main(){float r=length(gl_PointCoord-.5)*2.;if(r>1.)discard;if(d>.5){float c=smoothstep(.42,.34,r);gl_FragColor=vec4(mix(vec3(1.,.70,.25),vec3(1.,.95,.72),c),max(c,(1.-r)*.65));}else{float a=smoothstep(.95,.85,r);gl_FragColor=vec4(mix(vec3(1.,.96,.92),vec3(.83,.13,.24),smoothstep(.62,.5,r)),a);}}`});
  scene.add(new T.Points(tg, townM));

  // Sleigh, workshop, shadow, falling presents
  const rig = makeSleigh(T), RU = rig.userData; scene.add(rig);
  const shop = makeWorkshop(T); shop.position.y = RAD; shop.scale.setScalar(1.5); scene.add(shop);
  const shade = new T.Mesh(new T.CircleGeometry(1, 32), new T.MeshBasicMaterial({color: '#04191c', transparent: true, opacity: .35, depthWrite: false})); scene.add(shade);
  const drops = [[RU.M.red, RU.M.white], [RU.M.white, RU.M.red], [RU.M.blue, RU.M.gold], [RU.M.pine, RU.M.gold], [RU.M.gold, RU.M.red]].map(([a, b], i) => { const g = RU.gift(a, b); g.userData = {i, x: (i * 37 % 5 - 2) * .7, z: (i * 53 % 7 - 3) * .5}; scene.add(g); return g; });

  // Magic dust and snow
  const DN = 220, dp = new Float32Array(DN * 3), dl = new Float32Array(DN), dv = [...Array(DN)].map(() => new T.Vector3()); let dh = 0, spawn = 0;
  const dg = new T.BufferGeometry(); dg.setAttribute('position', new T.BufferAttribute(dp, 3)); dg.setAttribute('life', new T.BufferAttribute(dl, 1));
  const dustM = new T.ShaderMaterial({transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: {s: {value: 1}, dpr: {value: gl.getPixelRatio()}},
    vertexShader: `attribute float life;uniform float s,dpr;varying float l;void main(){l=life;vec4 p=modelViewMatrix*vec4(position,1.);gl_PointSize=dpr*clamp(s*240./-p.z,2.,16.)*(.4+life);gl_Position=projectionMatrix*p;}`,
    fragmentShader: `varying float l;void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(1.,.85,.5,max(0.,1.-r)*l);}`});
  const dust = new T.Points(dg, dustM); dust.frustumCulled = false; scene.add(dust);
  const SN = 260, sp = new Float32Array(SN * 3); for (let i = 0; i < SN; i++) { sp[i * 3] = (Math.random() - .5) * 110; sp[i * 3 + 1] = (Math.random() - .5) * 60; sp[i * 3 + 2] = -25 - Math.random() * 60; }
  const sg = new T.BufferGeometry(); sg.setAttribute('position', new T.BufferAttribute(sp, 3));
  const snow = new T.Points(sg, new T.ShaderMaterial({transparent: true, depthWrite: false, depthTest: false, uniforms: {dpr: {value: gl.getPixelRatio()}},
    vertexShader: `uniform float dpr;varying float a;void main(){vec4 p=modelViewMatrix*vec4(position,1.);a=.75;gl_PointSize=dpr*170./-p.z;gl_Position=projectionMatrix*p;}`,
    fragmentShader: `varying float a;void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(1.,.96,.93,smoothstep(1.,.4,r)*a);}`})); snow.frustumCulled = false; cam.add(snow);

  // Map data, with real progress while it downloads
  async function load(url, done) { const r = await fetch(url); if (!r.ok) throw Error(url); if (!r.body) return r.json(); const rd = r.body.getReader(), parts = []; for (;;) { const {done: d, value} = await rd.read(); if (d) break; parts.push(value); done(value.length); } return JSON.parse(await new Blob(parts).text()); }
  (async () => {
    let got = 0; const say = n => { got += n; $('msg').textContent = `Loading the map, ${Math.round(got / 1024)} KB`; };
    const [w, li] = await Promise.all([load('world.json', say), load('lights.json', say)]);
    const X = lon => (lon + 180) / 360 * big, Y = lat => (90 - lat) / 180 * big / 2;
    // Shapes that cross the date line are unwrapped, then drawn a full turn either side so both map edges are covered.
    const trace = (rings, fill) => rings.forEach(r => { let turn = 0; const u = r.map(([a, b], i) => { if (i) { const d = a - r[i - 1][0]; if (d > 180) turn -= 360; else if (d < -180) turn += 360; } return [a + turn, b]; });
      if (fill && turn) u.push([u.at(-1)[0], -90], [u[0][0], -90]); // Antarctica circles the pole
      for (const o of [-360, 0, 360]) u.forEach(([a, b], i) => i ? mx.lineTo(X(a + o), Y(b)) : mx.moveTo(X(a + o), Y(b))); });
    mx.globalCompositeOperation = 'lighter'; mx.fillStyle = '#f00'; mx.beginPath();
    topojson.feature(w, w.objects.land).features.forEach(f => (f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates).forEach(rs => trace(rs, true))); mx.fill('evenodd');
    mx.strokeStyle = '#0f0'; mx.lineWidth = big / 3000; mx.beginPath(); trace(topojson.mesh(w, w.objects.countries, (a, b) => a !== b).coordinates); mx.stroke();
    // Conifers across the northern forests
    const px = mx.getImageData(0, 0, big, big / 2).data, spots = []; let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    for (let i = 0; i < 9000 && spots.length < 520; i++) { const lat = 47 + rnd() * 21, lon = rnd() * 360 - 180, o = (Math.floor(Y(lat)) * big + Math.floor(X(lon))) * 4, v = vec(lat, lon); if (px[o] > 200 && !F.stops.some(s => dot(s.v, v) > .9994)) spots.push([v, .7 + rnd() * .7]); }
    const m4 = new T.Matrix4(), q = new T.Quaternion(), up = new T.Vector3(0, 1, 0);
    [['#1f6f5b', .5, 1.2, .6], ['#3b8a72', .38, .95, 1.2], ['#fff8f0', .24, .7, 1.65]].forEach(([c, r, h, y]) => { const im = new T.InstancedMesh(new T.ConeGeometry(r, h, 7), new T.MeshStandardMaterial({color: c, roughness: .9, flatShading: true}), spots.length);
      spots.forEach(([v, s], i) => { const n = V(v); q.setFromUnitVectors(up, n); im.setMatrixAt(i, m4.compose(n.multiplyScalar(RAD + y * s), q, new T.Vector3(s, s, s))); }); im.frustumCulled = false; scene.add(im); });
    li.forEach(([lon, lat, k]) => { const r = big / 4096 * Math.min(9, 1.5 + Math.sqrt(k) * .085), x = X(lon), y = Y(lat), c = 1 / Math.max(.3, Math.cos(rad(lat))), g = mx.createRadialGradient(0, 0, 0, 0, 0, r), a = Math.min(1, .45 + k / 4000);
      g.addColorStop(0, `rgba(0,0,255,${a})`); g.addColorStop(.35, `rgba(0,0,255,${a * .4})`); g.addColorStop(1, 'rgba(0,0,255,0)'); mx.save(); mx.translate(x, y); mx.scale(c, 1); mx.fillStyle = g; mx.fillRect(-r, -r, 2 * r, 2 * r); mx.restore(); });
    map.needsUpdate = true; $('msg').hidden = true;
  })().catch(() => { $('msg').textContent = "The map didn't load. Reload the page to try again."; });

  // Cameras
  const eye = {p: new T.Vector3(), t: new T.Vector3(), u: new T.Vector3()}, want = {p: new T.Vector3(), t: new T.Vector3(), u: new T.Vector3()}, head = new T.Vector3(0, 0, 1);
  const LIM = {globe: [150, 560], follow: [22, 260], ride: [9, 60]};
  setView = (m, glide) => { if (m === 'globe' && view.mode !== 'globe') { const n = eye.p.clone().normalize(); view.lat = Math.asin(n.y) * 180 / Math.PI; view.lon = Math.atan2(-n.z, n.x) * 180 / Math.PI; }
    if (m !== view.mode || glide) { view.from = {p: eye.p.clone(), t: eye.t.clone(), u: eye.u.clone()}; view.k = calm.matches ? 1 : 0; }
    view.mode = m; view.vlon = view.vlat = 0; for (const k of ['globe', 'follow', 'ride']) $('v-' + k).setAttribute('aria-pressed', k === m); };
  for (const k of ['globe', 'follow', 'ride']) $('v-' + k).onclick = () => setView(k);
  lookAtStop = s => { setView('globe', true); const small = innerWidth <= 600, pane = innerWidth < 900; view.lon = s.lon + (pane && !small ? 24 : 0); view.lat = Math.max(-85, Math.min(75, s.lat - (small ? 20 : 4))); view.dist.globe = Math.min(view.dist.globe, 260); };
  const zoom = f => { const m = view.mode, [a, b] = LIM[m]; view.dist[m] = Math.min(b, Math.max(a, m === 'globe' ? RAD + (view.dist[m] - RAD) * f : view.dist[m] * f)); };
  $('zin').onclick = () => zoom(.78); $('zout').onclick = () => zoom(1.28);
  cv.addEventListener('wheel', e => { e.preventDefault(); zoom(Math.exp(Math.max(-80, Math.min(80, e.deltaY)) * .0022)); }, {passive: false});

  const fingers = new Map(); let moved = 0, pinch = 0;
  cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); fingers.set(e.pointerId, [e.clientX, e.clientY]); if (fingers.size === 1) moved = 0; pinch = 0; view.vlon = view.vlat = 0; });
  cv.addEventListener('pointermove', e => { const o = fingers.get(e.pointerId); if (!o) return; const dx = e.clientX - o[0], dy = e.clientY - o[1]; fingers.set(e.pointerId, [e.clientX, e.clientY]);
    if (fingers.size === 2) { const [a, b] = [...fingers.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) zoom(pinch / d); pinch = d; moved = 99; return; }
    moved += Math.abs(dx) + Math.abs(dy); if (moved < 6) return;
    if (view.mode === 'ride') { view.yaw -= dx * .006; view.pitch = Math.min(1.3, Math.max(.06, view.pitch + dy * .005)); return; }
    if (view.mode === 'follow') setView('globe');
    const k = (view.dist.globe - RAD) / stage.clientHeight * .4; view.vlon = -dx * k; view.vlat = dy * k; view.lon += view.vlon; view.lat = Math.max(-85, Math.min(85, view.lat + view.vlat)); });
  const lift = e => { if (!fingers.delete(e.pointerId)) return; pinch = 0; if (e.type === 'pointerup' && moved < 6) tap(e); };
  cv.addEventListener('pointerup', lift); cv.addEventListener('pointercancel', lift);

  let W = 0, H = 0; const tmp = new T.Vector3();
  function screen(p) { tmp.copy(p).project(cam); return [(tmp.x + 1) / 2 * W, (1 - tmp.y) / 2 * H, tmp.z < 1]; }
  const facing = p => tmp.copy(cam.position).sub(p).dot(p) > 0;
  const spot = s => V(s.v).multiplyScalar(RAD * 1.003);
  function tap(e) { const b = cv.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top; let best = null, bd = 26; F.stops.forEach(s => { const p = spot(s); if (!facing(p)) return; const [sx, sy] = screen(p), d = Math.hypot(sx - x, sy - y); if (d < bd) { bd = d; best = s; } }); if (best) pick(best); else $('shut').click(); }

  function size() { W = stage.clientWidth; H = stage.clientHeight; gl.setSize(W, H, false); cam.aspect = W / H; const wide = innerWidth >= 900; cam.fov = W / H < .9 ? 46 : 36;
    if (wide) cam.setViewOffset(W, H, -$('panel').offsetWidth / 2, $('time').offsetHeight / 2 - 10, W, H); else cam.clearViewOffset(); cam.updateProjectionMatrix(); }
  const stageRO = new ResizeObserver(size); stageRO.observe(stage); size();

  const tag = c => { const e = document.createElement('span'); e.className = 'tag ' + c; $('tags').append(e); return e; }, tagS = tag('santa'), tagN = tag('next'), tagH = tag('mine'), tagP = tag('santa');
  function place(el, p, text, dy, on) { const [x, y, ok] = on && facing(p) ? screen(p) : [0, 0, false]; const vis = ok && x > 0 && x < W && y > 0 && y < H; el.style.visibility = vis ? 'visible' : 'hidden'; if (vis) { put2(el, text); el.style.transform = `translate(${x}px,${y}px) translate(-50%,${dy})`; } }
  const put2 = (e, s) => { if (e.textContent !== s) e.textContent = s; };

  // Sleigh bells
  let ac = null, ring = 0, wasHover = false;
  function jingle(v) { if (!ac) return; const t = ac.currentTime; [2093, 2637, 3520, 4186].forEach((f, i) => { const o = ac.createOscillator(), g = ac.createGain(); o.type = 'triangle'; o.frequency.value = f * (1 + (Math.random() - .5) * .02); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v / (i + 2), t + .004); g.gain.exponentialRampToValueAtTime(1e-4, t + .22 + i * .04); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + .5); }); }
  $('bells').onclick = async e => { const on = !ac; if (on) { try { ac = new (window.AudioContext || webkitAudioContext)(); await ac.resume(); } catch { ac = null; return; } } else { ac.close(); ac = null; } e.currentTarget?.setAttribute('aria-pressed', on); $('bells').textContent = on ? 'Bells on' : 'Bells off'; };

  const basis = new T.Matrix4(), rq = new T.Quaternion(), right = new T.Vector3(), Yup = new T.Vector3(0, 1, 0), Zf = new T.Vector3(0, 0, 1);
  const S = new T.Vector3(), up = new T.Vector3(), south = new T.Vector3(), east = new T.Vector3(); let last = performance.now(), init = false;
  function frame(n) {
    requestAnimationFrame(frame); const dt = Math.min(.1, (n - last) / 1000); last = n; const t = now(), s = at(F, t), sec = n / 1000, still = calm.matches, parked = t < F.takeoff || t >= F.landing;
    up.copy(V(s.v)); S.copy(up).multiplyScalar(RAD + (parked ? 0 : s.alt)); if (parked) S.set(0, RAD, 7);
    const fw = V(parked ? [1, 0, 0] : s.fwd); init ? head.lerp(fw, 1 - Math.exp(-dt * (view.mode === 'ride' ? 2.5 : 5))) : head.copy(fw); head.addScaledVector(up, -head.dot(up)); if (head.lengthSq() < 1e-4) head.copy(fw); head.normalize();
    east.crossVectors(Yup, up); if (east.lengthSq() < 1e-6) east.set(0, 0, -1); east.normalize(); south.crossVectors(east, up).normalize(); if (south.y > 0) south.negate();

    // Camera
    if (view.mode === 'globe') { if (!fingers.size) { view.lon += view.vlon; view.lat = Math.max(-85, Math.min(85, view.lat + view.vlat)); view.vlon *= .93; view.vlat *= .93; }
      const fit = view.dist.globe * Math.max(1, .82 / cam.aspect * (cam.fov > 40 ? .8 : 1)); want.p.copy(V(vec(view.lat, view.lon))).multiplyScalar(fit); want.t.set(0, 0, 0); want.u.set(0, 1, 0); }
    else if (view.mode === 'follow') { const d = view.dist.follow; want.p.copy(S).addScaledVector(up, d * .62).addScaledVector(south, d * .78); want.t.copy(S); want.u.copy(up).addScaledVector(south, -1).normalize(); }
    else { right.crossVectors(up, head); const d = view.dist.ride, c = Math.cos(view.pitch) * d; want.p.copy(S).addScaledVector(head, -Math.cos(view.yaw) * c).addScaledVector(right, Math.sin(view.yaw) * c).addScaledVector(up, Math.sin(view.pitch) * d + 1); want.t.copy(S).addScaledVector(up, .8); want.u.copy(up); }
    if (view.k < 1 && view.from) { view.k = Math.min(1, view.k + dt / 1.5); const k = view.k * view.k * (3 - 2 * view.k), a = view.from.p, r = T.MathUtils.lerp(a.length(), want.p.length(), k) + Math.sin(Math.PI * k) * a.angleTo(want.p) * 45;
      eye.p.copy(a).normalize().lerp(tmp.copy(want.p).normalize(), k); if (eye.p.lengthSq() < .01) eye.p.y += .2; eye.p.normalize().multiplyScalar(r); eye.t.lerpVectors(view.from.t, want.t, k); eye.u.lerpVectors(view.from.u, want.u, k).normalize(); }
    else { eye.p.copy(want.p); eye.t.copy(want.t); eye.u.copy(want.u); }
    cam.position.copy(eye.p); cam.up.copy(eye.u); cam.lookAt(eye.t); cam.updateMatrixWorld(); init = true;

    // Sleigh grows as the camera pulls back, so it always reads
    const far = cam.position.distanceTo(S), sc = Math.min(2.6, Math.max(.45, far * .0125)); right.crossVectors(up, head).normalize(); basis.makeBasis(right, up, head); rq.setFromRotationMatrix(basis);
    rig.quaternion.copy(rq); rig.scale.setScalar(parked ? .55 : sc); rig.position.copy(S); if (!still && !parked) rig.position.addScaledVector(up, Math.sin(sec * 1.6) * .12 * sc);
    RU.move(still ? 0 : sec, parked ? 0 : s.hover ? .45 : 1); RU.halo.material.opacity = Math.min(.42, far / 500);
    shade.position.copy(up).multiplyScalar(RAD * 1.0015); shade.quaternion.setFromUnitVectors(Zf, up); shade.scale.setScalar(sc * 1.6); shade.visible = !parked;
    drops.forEach(g => { const u = g.userData, k = (sec * .3 + u.i / 5) % 1; g.visible = s.hover && !still; if (!g.visible) return; g.position.copy(up).multiplyScalar(RAD + s.alt * (1 - k * k)).addScaledVector(right, u.x * sc * k).addScaledVector(head, (u.z - 3 - 1.2 * (1 - k)) * sc * .5); g.quaternion.copy(rq); g.rotateY(sec * 2 + u.i); g.rotateX(k * 3); g.scale.setScalar(sc * .42 * Math.min(1, (1 - k) * 8)); });

    // Dust streams backwards from the sleigh
    spawn += still || parked ? 0 : dt * 70; while (spawn > 1) { spawn--; dl[dh] = 1; const r = () => (Math.random() - .5) * sc; const p = tmp.copy(rig.position).addScaledVector(head, -6 * sc).addScaledVector(right, r() * 1.4).addScaledVector(up, r() * .8 + .5 * sc); dp.set([p.x, p.y, p.z], dh * 3); dv[dh].copy(head).multiplyScalar(-4.5 * sc).addScaledVector(up, r() * .8).addScaledVector(right, r() * 1.2); dh = (dh + 1) % DN; }
    for (let i = 0; i < DN; i++) if (dl[i] > 0) { dl[i] = Math.max(0, dl[i] - dt * .4); dp[i * 3] += dv[i].x * dt; dp[i * 3 + 1] += dv[i].y * dt; dp[i * 3 + 2] += dv[i].z * dt; }
    dg.attributes.position.needsUpdate = dg.attributes.life.needsUpdate = true; dustM.uniforms.s.value = sc * 1.6;
    if (!still) { for (let i = 0; i < SN; i++) { sp[i * 3 + 1] -= dt * (2.2 + i % 5 * .5); sp[i * 3] += Math.sin(sec * .6 + i) * dt * .8; if (sp[i * 3 + 1] < -30) sp[i * 3 + 1] = 30; } sg.attributes.position.needsUpdate = true; }

    const hr = (Math.min(F.landing + 1, t) - F.takeoff) / HOUR; routeM.uniforms.now.value = townM.uniforms.now.value = hr; routeM.uniforms.wid.value = Math.min(.75, Math.max(.05, Math.min(far, cam.position.length() - RAD + 12) * .0022)); earthM.uniforms.sun.value.copy(sunAt(t));
    gl.render(scene, cam);

    // Labels
    const nx = s.hover ? s.a : s.b, hs = home;
    place(tagS, tmp.copy(S).addScaledVector(up, 3 * sc).clone(), 'Santa', '-130%', view.mode === 'globe' && !parked);
    place(tagN, nx.home ? new T.Vector3(0, RAD * 1.1, 0) : spot(nx), nx.name, '60%', !parked || nx.home);
    place(tagH, spot(hs), hs.name, '60%', !(nx.i === hs.i));
    if (picked) place(tagP, spot(picked), picked.name, '60%', picked !== hs && picked.i !== nx.i); else tagP.style.visibility = 'hidden';
    if (ac && !parked && sec - ring > (s.hover ? 1.1 : .34)) { ring = sec; jingle(s.hover ? .03 : .045); } if (s.hover && !wasHover) for (let i = 0; i < 3; i++) setTimeout(() => jingle(.12), i * 130); wasHover = s.hover;
  }
  requestAnimationFrame(frame);
} catch (err) { console.error(err); $('msg').hidden = false; $('msg').textContent = 'This browser can’t draw the 3D globe. The flight plan still updates live.'; }
