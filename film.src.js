/* Vishnu Ayurved Clinic — scroll film
   A brass khalva, herbs falling in, the pestle grinding, and a Shirodhara
   vessel pouring taila. Everything is driven by window.__film.p (0..1),
   which index.html updates from the scroll position of #film. */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;
const rand = (() => { let s = 20260926; return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646; })();

export function start() {
  const canvas = document.getElementById('film-canvas');
  const stage = canvas && canvas.parentElement;
  if (!canvas || !stage) return false;

  const lowPower = (navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 3;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, lowPower ? 1.25 : 1.75));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.95;

  const FOV = 34;
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 60);
  const tanHalf = Math.tan(THREE.MathUtils.degToRad(FOV / 2));

  const key = new THREE.DirectionalLight(0xfff0d2, 2.2); key.position.set(3, 6, 4); scene.add(key);
  const rim = new THREE.DirectionalLight(0x9fe0b4, 0.9); rim.position.set(-4, 2.5, -3); scene.add(rim);
  scene.add(new THREE.AmbientLight(0xffffff, 0.18));
  const glow = new THREE.PointLight(0xffb640, 0, 4, 2); scene.add(glow);

  const rig = new THREE.Group(); scene.add(rig);

  /* ---------- materials ---------- */
  const brass = new THREE.MeshStandardMaterial({ color: 0xd8a640, metalness: 1, roughness: 0.27 });
  const brassDark = new THREE.MeshStandardMaterial({ color: 0xb98426, metalness: 1, roughness: 0.38 });
  const copper = new THREE.MeshStandardMaterial({ color: 0xc8793c, metalness: 1, roughness: 0.3, side: THREE.DoubleSide });

  function canvasTex(w, h, draw, srgb = true) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c);
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  }

  /* ---------- khalva (mortar) ---------- */
  const lathe = (pts, seg = 96) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(Math.max(0, p[0]), p[1])), seg);
  const profile = (raw, n = 90) => new THREE.SplineCurve(raw.map(p => new THREE.Vector2(p[0], p[1]))).getPoints(n).map(v => [v.x, v.y]);

  const mortarOuter = profile([[0, 0], [0.56, 0], [0.62, 0.05], [0.56, 0.11], [0.44, 0.18], [0.42, 0.26], [0.58, 0.36], [0.92, 0.6], [1.13, 0.92], [1.22, 1.24], [1.28, 1.3], [1.29, 1.36], [1.22, 1.39]], 110);
  const mortarInner = profile([[1.22, 1.39], [1.14, 1.34], [1.1, 1.22], [1.0, 0.95], [0.8, 0.7], [0.48, 0.54], [0, 0.5]], 60);
  const mortar = new THREE.Mesh(lathe(mortarOuter.concat(mortarInner.slice(1))), brass);
  mortar.material = brass.clone(); mortar.material.side = THREE.DoubleSide;
  rig.add(mortar);
  [[1.07, 0.84, 0.022], [0.985, 0.7, 0.016], [0.6, 0.05, 0.03]].forEach(([r, y, t]) => {
    const band = new THREE.Mesh(new THREE.TorusGeometry(r, t, 12, 96), brassDark);
    band.rotation.x = Math.PI / 2; band.position.y = y; rig.add(band);
  });
  const innerR = y => {            // inner bowl radius at height y
    const P = [[0.5, 0], [0.54, 0.48], [0.7, 0.8], [0.95, 1.0], [1.22, 1.1], [1.34, 1.14]];
    for (let i = 1; i < P.length; i++) if (y <= P[i][0]) return lerp(P[i - 1][1], P[i][1], (y - P[i - 1][0]) / (P[i][0] - P[i - 1][0]));
    return 1.14;
  };

  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 5.2), new THREE.MeshBasicMaterial({
    map: canvasTex(256, 256, (g, w, h) => { const r = g.createRadialGradient(w / 2, h / 2, 6, w / 2, h / 2, w / 2); r.addColorStop(0, 'rgba(0,0,0,.72)'); r.addColorStop(.45, 'rgba(0,0,0,.28)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, w, h); }),
    transparent: true, depthWrite: false
  }));
  shadow.scale.setScalar(0.62); shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.004; rig.add(shadow);

  const halo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: canvasTex(256, 256, (g, w, h) => { const r = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); r.addColorStop(0, 'rgba(255,214,120,.5)'); r.addColorStop(.35, 'rgba(120,200,130,.16)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, w, h); }),
    transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, opacity: 0.55
  }));
  halo.scale.setScalar(7.5); halo.position.set(0, 1.2, -1.2); halo.renderOrder = -1; scene.add(halo);

  /* ---------- thali with turmeric and amalaki ---------- */
  const thali = new THREE.Mesh(lathe([[0, -0.07], [1.5, -0.07], [1.66, -0.02], [1.72, 0.07], [1.66, 0.075], [1.56, 0], [0, 0]], 96), brassDark.clone());
  thali.material.roughness = 0.5; thali.material.color.set(0x9a7424); thali.position.y = -0.005; rig.add(thali);
  const haldi = new THREE.MeshStandardMaterial({ color: 0x8a4f12, roughness: 0.9, metalness: 0 });
  const amla = new THREE.MeshStandardMaterial({ color: 0x86a03a, roughness: 0.42, metalness: 0 });
  [[1.05, 0.5, 0.4, 0.3], [1.2, 0.84, 1.9, 0.22], [-1.12, 0.3, 0.9, 0.26]].forEach(([x, z, ry, len]) => {   // turmeric rhizomes
    const root = new THREE.Group(), main = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, len, 5, 10), haldi);
    main.rotation.z = Math.PI / 2; main.scale.set(1, 1, 0.86); root.add(main);
    const knob = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.1, 5, 10), haldi); knob.rotation.set(0.5, 0, 0.5); knob.position.set(len * 0.2, 0.02, 0.09); root.add(knob);
    const nub = new THREE.Mesh(new THREE.SphereGeometry(0.062, 10, 8), haldi); nub.position.set(-len * 0.32, 0.01, -0.08); root.add(nub);
    root.rotation.y = ry; root.position.set(x, 0.08, z); rig.add(root);
  });
  [[-0.92, 0.82, 0.12], [-1.15, 0.66, 0.1], [-0.98, 0.6, 0.085], [0.72, 1.08, 0.1]].forEach(([x, z, r]) => {
    const b = new THREE.Mesh(new THREE.SphereGeometry(r, 20, 14), amla); b.position.set(x, r, z); rig.add(b);
  });

  /* ---------- pestle ---------- */
  const pestle = new THREE.Mesh(lathe(profile([[0, 0], [0.17, 0.015], [0.26, 0.12], [0.27, 0.3], [0.19, 0.5], [0.115, 0.72], [0.1, 1.62], [0.125, 1.7], [0.2, 1.78], [0.215, 1.9], [0.15, 2.0], [0, 2.03]], 70), 40), brass);
  pestle.scale.setScalar(0.82); rig.add(pestle);
  const Y = new THREE.Vector3(0, 1, 0);

  /* ---------- leaves ---------- */
  function leafGeometry() {
    const g = new THREE.PlaneGeometry(1, 1, 8, 20), pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const u = pos.getX(i) * 2, v = pos.getY(i) + 0.5;
      const w = 0.36 * Math.pow(Math.sin(Math.PI * Math.min(1, v)), 0.72) * (1 - 0.42 * v) + 0.006;
      pos.setXYZ(i, u * w, (v - 0.5) * 1.25, Math.abs(u) * w * 0.6 - 0.26 * (v - 0.4) * (v - 0.4) + 0.05);
    }
    g.computeVertexNormals(); return g;
  }
  const leafTex = canvasTex(128, 256, (g, w, h) => {
    const gr = g.createLinearGradient(0, h, 0, 0); gr.addColorStop(0, '#17512f'); gr.addColorStop(.55, '#35803c'); gr.addColorStop(1, '#7fb84c');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(232,250,190,.42)'; g.lineCap = 'round';
    g.lineWidth = 3; g.beginPath(); g.moveTo(w / 2, h); g.lineTo(w / 2, 0); g.stroke();
    g.lineWidth = 1.4;
    for (let k = 1; k < 9; k++) { const y = h - k * (h / 9.5); g.beginPath(); g.moveTo(w / 2, y); g.quadraticCurveTo(w * .28, y - 12, 4, y - 34); g.moveTo(w / 2, y); g.quadraticCurveTo(w * .72, y - 12, w - 4, y - 34); g.stroke(); }
  });
  const leafGeo = leafGeometry();
  const leafMats = [0xffffff, 0xe4f3c8, 0xcfe8d0].map(c => new THREE.MeshStandardMaterial({ map: leafTex, color: c, roughness: 0.48, metalness: 0, side: THREE.DoubleSide, envMapIntensity: 0.7 }));
  const N = lowPower ? 12 : 19;
  const fan = [                              // three leaves that stay standing: vata, pitta, kapha
    { base: [-0.34, 0.74, -0.46], dir: [-0.72, 0.68, -0.12], s: 1.02 },
    { base: [0.02, 0.76, -0.6], dir: [-0.12, 0.98, -0.16], s: 1.22 },
    { base: [0.46, 0.74, -0.42], dir: [0.86, 0.5, -0.1], s: 0.82 }
  ];
  const leaves = [];
  for (let i = 0; i < N; i++) {
    const m = new THREE.Mesh(leafGeo, leafMats[i % 3]);
    const L = { m, a: (i / N) * Math.PI * 2 + rand() * 0.5, r: 1.6 + rand() * 0.75, y: 0.5 + rand() * 2.1, ph: rand() * 6.28, sp: 0.25 + rand() * 0.35,
      s: 0.46 + rand() * 0.34, e0: new THREE.Euler(rand() * 6.28, rand() * 6.28, rand() * 6.28), bowlP: new THREE.Vector3(), bowlQ: new THREE.Quaternion(), fan: i < 3 };
    if (L.fan) {
      const f = fan[i], d = new THREE.Vector3(...f.dir).normalize();
      L.s = f.s; L.bowlQ.setFromUnitVectors(Y, d);
      L.bowlP.set(...f.base).addScaledVector(d, 0.62 * f.s);
    } else {
      const a = rand() * 6.28, rr = 0.12 + rand() * 0.46;
      L.bowlP.set(Math.cos(a) * rr, 0.66 + rand() * 0.2, Math.sin(a) * rr + 0.1);
      L.bowlQ.setFromEuler(new THREE.Euler(-Math.PI / 2 + (rand() - .5) * 0.9, rand() * 6.28, (rand() - .5) * 0.8));
    }
    leaves.push(L); rig.add(m);
  }

  /* ---------- kalka (herb paste) and taila (oil) ---------- */
  const disc = new THREE.CircleGeometry(1, 72);
  const pasteTex = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#4c6a22'; g.fillRect(0, 0, w, h);
    for (let k = 0; k < 2600; k++) { const x = rand() * w, y = rand() * h, r = 0.8 + rand() * 3.2; g.fillStyle = ['rgba(120,160,60,.5)', 'rgba(40,70,20,.55)', 'rgba(170,190,90,.35)', 'rgba(70,100,30,.5)'][k % 4]; g.beginPath(); g.arc(x, y, r, 0, 6.3); g.fill(); }
  });
  const paste = new THREE.Mesh(disc, new THREE.MeshStandardMaterial({ map: pasteTex, bumpMap: pasteTex, bumpScale: 1.4, roughness: 0.92, metalness: 0, transparent: true, opacity: 0 }));
  paste.rotation.x = -Math.PI / 2; rig.add(paste);
  const oil = new THREE.Mesh(disc, new THREE.MeshStandardMaterial({ color: 0xc8780c, emissive: 0x5a2a00, emissiveIntensity: 0.35, roughness: 0.1, metalness: 0.65, envMapIntensity: 0.8, transparent: true, opacity: 0 }));
  oil.rotation.x = -Math.PI / 2; rig.add(oil);
  const ripples = [0, 1, 2].map(() => {
    const r = new THREE.Mesh(new THREE.RingGeometry(0.93, 1, 64), new THREE.MeshBasicMaterial({ color: 0xffe2a0, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
    r.rotation.x = -Math.PI / 2; rig.add(r); return r;
  });

  /* ---------- dhara patra (Shirodhara vessel) ---------- */
  const vessel = new THREE.Group(); rig.add(vessel);
  const pot = new THREE.Mesh(lathe(profile([[0.03, 0], [0.05, 0.07], [0.1, 0.12], [0.34, 0.2], [0.66, 0.4], [0.82, 0.68], [0.84, 0.94], [0.9, 0.98], [0.9, 1.03], [0.82, 1.03], [0.78, 0.92], [0.74, 0.66], [0.58, 0.44], [0.3, 0.28], [0.03, 0.22]], 90), 72), copper);
  vessel.add(pot);
  const lip = new THREE.Mesh(new THREE.TorusGeometry(0.87, 0.035, 12, 72), brass); lip.rotation.x = Math.PI / 2; lip.position.y = 1.0; vessel.add(lip);
  const apex = new THREE.Vector3(0, 3.1, 0);
  for (let k = 0; k < 3; k++) {
    const a = k * 2.094 + 0.5, from = new THREE.Vector3(Math.cos(a) * 0.87, 1.0, Math.sin(a) * 0.87);
    const len = from.distanceTo(apex), chain = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, len, 6), brassDark);
    chain.position.copy(from).lerp(apex, 0.5); chain.quaternion.setFromUnitVectors(Y, apex.clone().sub(from).normalize()); vessel.add(chain);
  }
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 6, 6), brassDark); rod.position.y = 6.1; vessel.add(rod);
  const knot = new THREE.Mesh(new THREE.SphereGeometry(0.06, 16, 12), brass); knot.position.copy(apex); vessel.add(knot);

  const flowTex = canvasTex(64, 256, (g, w, h) => {
    g.fillStyle = '#9a5400'; g.fillRect(0, 0, w, h);
    for (let k = 0; k < 46; k++) { g.fillStyle = `rgba(255,${190 + (k * 37) % 60},${70 + (k * 53) % 80},${0.25 + ((k * 29) % 50) / 100})`; g.fillRect((k * 23) % w, (k * 71) % h, 2 + (k % 5), 26 + (k * 13) % 70); }
  });
  flowTex.wrapS = flowTex.wrapT = THREE.RepeatWrapping; flowTex.repeat.set(2, 3);
  const streamGeo = new THREE.CylinderGeometry(0.03, 0.021, 1, 14, 1, true); streamGeo.translate(0, -0.5, 0);
  const stream = new THREE.Mesh(streamGeo, new THREE.MeshStandardMaterial({ color: 0xd4850f, emissive: 0xc06a00, emissiveMap: flowTex, emissiveIntensity: 0.55, roughness: 0.15, metalness: 0.55 }));
  rig.add(stream);

  /* ---------- gold dust ---------- */
  const DN = lowPower ? 140 : 300, dpos = new Float32Array(DN * 3), dsp = new Float32Array(DN);
  for (let i = 0; i < DN; i++) { const a = rand() * 6.28, r = 0.6 + rand() * 3.4; dpos[i * 3] = Math.cos(a) * r; dpos[i * 3 + 1] = rand() * 5.2 - 0.2; dpos[i * 3 + 2] = Math.sin(a) * r; dsp[i] = 0.04 + rand() * 0.12; }
  const dustGeo = new THREE.BufferGeometry(); dustGeo.setAttribute('position', new THREE.BufferAttribute(dpos, 3));
  const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({
    size: 0.05, sizeAttenuation: true, color: 0xf6dc94, transparent: true, opacity: 0.75, depthWrite: false, blending: THREE.AdditiveBlending,
    map: canvasTex(64, 64, (g, w, h) => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.35, 'rgba(255,240,190,.55)'); r.addColorStop(1, 'rgba(255,240,190,0)'); g.fillStyle = r; g.fillRect(0, 0, w, h); })
  }));
  scene.add(dust);

  /* ---------- camera choreography ---------- */
  // dir: from target toward camera. fit: half-extent the frame must hold. side: where the subject sits on wide screens.
  const K = [
    { t: [0, 1.12, 0], d: [0, 0.2, 1], w: 2.25, wp: 1.55, h: 1.8, side: 1 },
    { t: [0, 0.98, 0], d: [0.36, 0.72, 1], w: 2.35, wp: 1.45, h: 1.55, side: -1 },
    { t: [0, 0.92, 0], d: [-0.3, 1.12, 0.9], w: 2.2, wp: 1.38, h: 1.4, side: 1 },
    { t: [0, 2.0, 0], d: [0.16, 0.2, 1], w: 2.0, wp: 1.4, h: 2.5, side: -1 }
  ].map(k => ({ ...k, t: new THREE.Vector3(...k.t), d: new THREE.Vector3(...k.d).normalize() }));
  const cur = { t: new THREE.Vector3(), d: new THREE.Vector3() };
  let aspect = 1, portrait = false;

  function placeCamera(p, px, py) {
    const s1 = smooth(0.2, 0.36, p), s2 = smooth(0.46, 0.58, p), s3 = smooth(0.7, 0.83, p);
    const i = s3 > 0 ? 2 : s2 > 0 ? 1 : 0, f = [s1, s2, s3][i], A = K[i], B = K[i + 1];
    cur.t.lerpVectors(A.t, B.t, f); cur.d.lerpVectors(A.d, B.d, f).normalize();
    const w = lerp(portrait ? A.wp : A.w, portrait ? B.wp : B.w, f), h = lerp(A.h, B.h, f), side = lerp(A.side, B.side, f);
    const push = 1 - 0.06 * smooth(0, 0.2, p);
    const dist = Math.max(h / tanHalf / (portrait ? 0.56 : 1), w / (tanHalf * aspect * (portrait ? 1 : 0.5))) * push;
    camera.position.copy(cur.t).addScaledVector(cur.d, dist);
    camera.lookAt(cur.t);
    const halfH = dist * tanHalf, halfW = halfH * aspect;
    camera.translateX(-(portrait ? 0 : side * 0.47) * halfW - px * 0.08);
    camera.translateY(-(portrait ? 0.4 : 0.02) * halfH + py * 0.05);
  }

  function resize() {
    const w = stage.clientWidth, h = stage.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    aspect = w / h; portrait = innerWidth / innerHeight < 1.05;
    camera.aspect = aspect; camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(stage); resize();

  /* ---------- per-frame ---------- */
  const film = (window.__film = window.__film || { p: 0 });
  let p = film.p || 0, px = 0, py = 0, tx = 0, ty = 0, running = false, visible = true, last = performance.now(), time = 0, raf = 0;
  if (matchMedia('(pointer:fine)').matches) addEventListener('pointermove', e => { tx = (e.clientX / innerWidth) * 2 - 1; ty = (e.clientY / innerHeight) * 2 - 1; }, { passive: true });
  const v = new THREE.Vector3(), q = new THREE.Quaternion(), e = new THREE.Euler();
  const floatP = new THREE.Vector3(), floatD = new THREE.Vector3(), grindP = new THREE.Vector3(), grindD = new THREE.Vector3(), restP = new THREE.Vector3(0.52, 0.86, 0.3), restD = new THREE.Vector3(0.66, 0.72, 0.22).normalize();

  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000); last = now; time += dt;
    p += (film.p - p) * Math.min(1, dt * 6);
    px += (tx - px) * Math.min(1, dt * 3); py += (ty - py) * Math.min(1, dt * 3);

    const fall = smooth(0.2, 0.44, p);          // herbs fall into the khalva
    const grind = smooth(0.46, 0.7, p);         // pestle grinds
    const descend = smooth(0.7, 0.8, p);        // vessel lowers
    const pour = smooth(0.79, 0.86, p);         // stream reaches the bowl
    const fill = smooth(0.85, 0.99, p);         // taila rises

    rig.rotation.y = Math.sin(time * 0.22) * 0.12 + px * 0.28 + p * 0.5;

    // leaves
    const orbitR = portrait ? 0.74 : 1;
    leaves.forEach((L, i) => {
      const a = L.a + time * 0.1 * (0.6 + L.sp);
      v.set(Math.cos(a) * L.r * orbitR, L.y + Math.sin(time * L.sp + L.ph) * 0.16, Math.sin(a) * L.r * orbitR);
      e.set(L.e0.x + time * L.sp * 0.5, L.e0.y + time * L.sp * 0.35, L.e0.z); q.setFromEuler(e);
      const f = smooth(0, 1, clamp(fall * (1 + 0.036 * (N - 1)) - i * 0.036));
      L.m.position.lerpVectors(v, L.bowlP, f); L.m.position.y += Math.sin(Math.PI * f) * (1.1 + Math.max(0, 1.5 - L.y) * 0.9);
      L.m.quaternion.copy(q).slerp(L.bowlQ, f);
      let s = L.s;
      if (!L.fan) s *= 1 - smooth(0.04 + (i % 5) * 0.05, 0.5 + (i % 5) * 0.06, grind);
      else L.m.rotation.z += Math.sin(time * 1.1 + i) * 0.03 * f;
      L.m.scale.setScalar(Math.max(0.0001, s));
    });

    // pestle: floats beside the bowl, grinds, then rests on the rim
    const enter = smooth(0.4, 0.5, p), restT = smooth(0.7, 0.78, p), th = grind * Math.PI * 7 + time * 1.5;
    floatP.set(0.95, (portrait ? 1.9 : 2.25) + Math.sin(time * 0.7) * 0.1, -0.85);
    floatD.set(0.62 + Math.sin(time * 0.5) * 0.08, 0.74, 0.1).normalize();
    grindP.set(Math.cos(th) * 0.36, 0.63 + grind * 0.06, Math.sin(th) * 0.36);
    grindD.set(Math.cos(th) * 0.36, 0.93, Math.sin(th) * 0.36).normalize();
    pestle.position.lerpVectors(floatP, grindP, enter).lerp(restP, restT);
    pestle.position.y += Math.sin(Math.PI * enter) * 0.5 * (1 - restT);
    v.lerpVectors(floatD, grindD, enter).lerp(restD, restT).normalize();
    pestle.quaternion.setFromUnitVectors(Y, v);

    // paste and oil levels
    const py1 = lerp(0.56, 0.72, grind);
    paste.position.y = py1; paste.scale.setScalar(innerR(py1) * 0.99); paste.material.opacity = smooth(0.05, 0.4, grind);
    const oy = lerp(0.73, 1.02, fill);
    oil.position.y = oy; oil.scale.setScalar(innerR(oy) * 0.99); oil.material.opacity = smooth(0, 0.12, fill) * 0.96;

    // vessel and stream
    const vy = lerp(7.2, 3.02, descend);
    vessel.position.set(0, vy, 0.12); vessel.rotation.z = Math.sin(time * 0.8) * 0.025 * descend; vessel.rotation.x = Math.cos(time * 0.63) * 0.02;
    vessel.visible = descend > 0.001;
    const surface = fill > 0.001 ? oy : py1, len = (vy - surface) * pour;
    stream.visible = pour > 0.001; stream.position.set(0, vy + 0.01, 0.12);
    stream.scale.set(1 + Math.sin(time * 9) * 0.06, Math.max(0.001, len), 1 + Math.cos(time * 7) * 0.06);
    flowTex.offset.y = (time * 1.6) % 1;
    const hit = pour >= 0.999 ? 1 : 0;
    glow.intensity = hit * 2.4; glow.position.set(0, surface + 0.25, 0.12).applyAxisAngle(Y, rig.rotation.y);
    ripples.forEach((r, k) => {
      const fr = (time * 0.55 + k / 3) % 1;
      r.position.set(0, surface + 0.004, 0.12); r.scale.setScalar(0.06 + fr * innerR(surface) * 0.8);
      r.material.opacity = hit * (1 - fr) * 0.55;
    });

    // dust drifts upward, brighter while grinding
    for (let i = 0; i < DN; i++) { dpos[i * 3 + 1] += dsp[i] * dt * (1 + grind * (1 - restT) * 3); if (dpos[i * 3 + 1] > 5) dpos[i * 3 + 1] = -0.2; }
    dustGeo.attributes.position.needsUpdate = true; dust.rotation.y = time * 0.02;
    dust.material.opacity = 0.55 + 0.35 * grind * (1 - restT);

    placeCamera(p, px, py);
    renderer.render(scene, camera);
  }
  function setRunning(on) {
    if (on === running) return; running = on;
    if (on) { last = performance.now(); raf = requestAnimationFrame(frame); } else cancelAnimationFrame(raf);
  }
  new IntersectionObserver(es => { visible = es[0].isIntersecting; setRunning(visible && !document.hidden); }, { rootMargin: '80px' }).observe(stage);
  document.addEventListener('visibilitychange', () => setRunning(visible && !document.hidden));
  canvas.addEventListener('webglcontextlost', ev => { ev.preventDefault(); setRunning(false); document.documentElement.classList.remove('film-on'); });

  placeCamera(p, 0, 0); renderer.render(scene, camera);
  setRunning(true);
  document.documentElement.classList.add('film-on');
  return true;
}
