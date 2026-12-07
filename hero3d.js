/* Hero 3D — an "automation network": a glowing node graph with data packets flowing along its edges.
   Needs THREE (three.min.js, r160). Loaded lazily by index.html; safe to fail. */
(function () {
  const hero = document.getElementById('hero');
  if (!hero || !window.THREE) return;
  const T = THREE;

  const canvas = document.createElement('canvas');
  canvas.id = 'hero-3d';
  canvas.setAttribute('aria-hidden', 'true');
  hero.prepend(canvas);

  let renderer;
  try {
    renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' });
  } catch (e) { canvas.remove(); return; }
  renderer.setClearColor(0x000000, 0);

  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(40, 1, 0.1, 100);
  camera.position.z = 9;
  const root = new T.Group();
  scene.add(root);
  const group = new T.Group();   // rotates
  root.add(group);

  const small = Math.min(innerWidth, innerHeight) < 700;
  const peach = new T.Color(0xffb48a), rose = new T.Color(0xff7a9c), iris = new T.Color(0x8e86ff), mint = new T.Color(0x6ef0c2);
  const grad = (y, r) => {                       // y in [-r, r] → peach → rose → iris
    const t = (y / r + 1) / 2;
    return t < 0.5 ? peach.clone().lerp(rose, t * 2) : rose.clone().lerp(iris, (t - 0.5) * 2);
  };

  /* round soft sprite for points */
  const sprite = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,.85)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    return new T.CanvasTexture(c);
  })();

  /* ── main graph: icosahedron edges + nodes ── */
  const R = 2.6;
  const ico = new T.IcosahedronGeometry(R, small ? 1 : 2);
  const edges = new T.EdgesGeometry(ico, 1);
  const ep = edges.attributes.position;
  const ecol = new Float32Array(ep.count * 3);
  for (let i = 0; i < ep.count; i++) {
    const c = grad(ep.getY(i), R);
    ecol[i * 3] = c.r; ecol[i * 3 + 1] = c.g; ecol[i * 3 + 2] = c.b;
  }
  edges.setAttribute('color', new T.BufferAttribute(ecol, 3));
  group.add(new T.LineSegments(edges, new T.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.5 })));

  /* unique vertices + adjacency (for flowing packets) */
  const key = (x, y, z) => Math.round(x * 100) + ',' + Math.round(y * 100) + ',' + Math.round(z * 100);
  const nodes = new Map();           // key → Vector3
  const adj = new Map();             // key → [ {a:Vector3,b:Vector3} ] oriented away from key
  const V = (i) => new T.Vector3(ep.getX(i), ep.getY(i), ep.getZ(i));
  for (let i = 0; i < ep.count; i += 2) {
    const a = V(i), b = V(i + 1), ka = key(a.x, a.y, a.z), kb = key(b.x, b.y, b.z);
    nodes.set(ka, a); nodes.set(kb, b);
    (adj.get(ka) || adj.set(ka, []).get(ka)).push({ a, b });
    (adj.get(kb) || adj.set(kb, []).get(kb)).push({ a: b, b: a });
  }
  const npos = new Float32Array(nodes.size * 3), ncol = new Float32Array(nodes.size * 3);
  let ni = 0;
  nodes.forEach((v) => {
    npos.set([v.x, v.y, v.z], ni * 3);
    const c = grad(v.y, R).lerp(new T.Color(0xffffff), 0.35);
    ncol.set([c.r, c.g, c.b], ni * 3); ni++;
  });
  const ng = new T.BufferGeometry();
  ng.setAttribute('position', new T.BufferAttribute(npos, 3));
  ng.setAttribute('color', new T.BufferAttribute(ncol, 3));
  group.add(new T.Points(ng, new T.PointsMaterial({ size: 0.16, map: sprite, vertexColors: true, transparent: true, depthWrite: false, opacity: 0.95, sizeAttenuation: true })));

  /* data packets travelling node → node */
  const nodeKeys = [...adj.keys()];
  const N = small ? 10 : 18;
  const packets = [];
  for (let i = 0; i < N; i++) {
    const list = adj.get(nodeKeys[(Math.random() * nodeKeys.length) | 0]);
    packets.push({ seg: list[(Math.random() * list.length) | 0], t: Math.random(), speed: 0.35 + Math.random() * 0.5 });
  }
  const pp = new Float32Array(N * 3);
  const pg = new T.BufferGeometry();
  pg.setAttribute('position', new T.BufferAttribute(pp, 3));
  group.add(new T.Points(pg, new T.PointsMaterial({ size: 0.3, map: sprite, color: mint, transparent: true, depthWrite: false, blending: T.AdditiveBlending, opacity: 0.95 })));

  /* inner core + rings + dust */
  const core = new T.LineSegments(new T.EdgesGeometry(new T.IcosahedronGeometry(1.35, 0)), new T.LineBasicMaterial({ color: 0xff7a9c, transparent: true, opacity: 0.55 }));
  group.add(core);
  const mkRing = (r, color, op, tilt) => {
    const m = new T.Mesh(new T.TorusGeometry(r, 0.012, 8, 200), new T.MeshBasicMaterial({ color, transparent: true, opacity: op }));
    m.rotation.set(tilt[0], tilt[1], tilt[2]); root.add(m); return m;
  };
  const ring1 = mkRing(3.5, 0x6ef0c2, 0.4, [1.15, 0.2, 0]);
  const ring2 = mkRing(4.1, 0x8e86ff, 0.35, [0.5, -0.6, 0.3]);
  const orb = new T.Points(new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(new Float32Array(3), 3)),
    new T.PointsMaterial({ size: 0.34, map: sprite, color: 0xffb48a, transparent: true, depthWrite: false, blending: T.AdditiveBlending }));
  root.add(orb);

  const dustN = small ? 60 : 140, dp = new Float32Array(dustN * 3);
  for (let i = 0; i < dustN; i++) {
    const r = 5 + Math.random() * 4, th = Math.random() * 6.283, ph = Math.acos(2 * Math.random() - 1);
    dp.set([r * Math.sin(ph) * Math.cos(th), r * Math.cos(ph), r * Math.sin(ph) * Math.sin(th)], i * 3);
  }
  const dg = new T.BufferGeometry(); dg.setAttribute('position', new T.BufferAttribute(dp, 3));
  const dust = new T.Points(dg, new T.PointsMaterial({ size: 0.07, map: sprite, color: 0xffffff, transparent: true, opacity: 0.45, depthWrite: false }));
  scene.add(dust);

  /* ── layout ── */
  let baseOpacity = 0.9, W = 1, H = 1;
  function layout() {
    W = hero.clientWidth; H = hero.clientHeight;
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
    renderer.setSize(W, H, false);
    camera.aspect = W / H; camera.updateProjectionMatrix();
    const halfH = Math.tan((camera.fov * Math.PI) / 360) * camera.position.z, halfW = halfH * camera.aspect;
    if (W > 1020) {            // sits behind the portrait on the right
      root.position.set((0.775 - 0.5) * 2 * halfW, halfH * 0.14, 0);
      root.scale.setScalar(Math.max(0.5, Math.min(0.72, (H / 1100) * 0.66)));
      baseOpacity = 0.95;
    } else {                    // centred, subtle, behind the text
      root.position.set(0, halfH * 0.1, 0);
      root.scale.setScalar(Math.min(0.95, W / 520));
      baseOpacity = 0.4;
    }
  }
  layout();
  new ResizeObserver(layout).observe(hero);

  /* ── interaction ── */
  let tx = 0, ty = 0, cx = 0, cy = 0;
  addEventListener('pointermove', (e) => { tx = (e.clientX / innerWidth - 0.5) * 2; ty = (e.clientY / innerHeight - 0.5) * 2; }, { passive: true });

  let visible = true, running = false, last = performance.now(), time = 0;
  new IntersectionObserver((en) => { visible = en[0].isIntersecting; if (visible) kick(); }).observe(hero);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) kick(); });

  function frame(now) {
    running = false;
    if (!visible || document.hidden) return;
    const dt = Math.min(0.05, (now - last) / 1000); last = now; time += dt;

    cx += (tx - cx) * 0.05; cy += (ty - cy) * 0.05;
    const sy = scrollY;
    group.rotation.y += dt * 0.14;
    root.rotation.y = cx * 0.35;
    root.rotation.x = cy * 0.22 + sy * 0.0012;
    core.rotation.y -= dt * 0.4; core.rotation.x += dt * 0.25;
    ring1.rotation.z += dt * 0.12; ring2.rotation.z -= dt * 0.09;
    dust.rotation.y += dt * 0.02;

    /* orbiting bead on ring1 */
    const a = time * 0.8, rr = 3.5, m = new T.Matrix4().makeRotationFromEuler(ring1.rotation);
    const op = new T.Vector3(Math.cos(a) * rr, Math.sin(a) * rr, 0).applyMatrix4(m);
    orb.geometry.attributes.position.setXYZ(0, op.x, op.y, op.z); orb.geometry.attributes.position.needsUpdate = true;

    /* packets */
    for (let i = 0; i < N; i++) {
      const p = packets[i];
      p.t += dt * p.speed;
      if (p.t >= 1) {
        const list = adj.get(key(p.seg.b.x, p.seg.b.y, p.seg.b.z));
        p.seg = list[(Math.random() * list.length) | 0]; p.t = 0;
      }
      const { a: A, b: B } = p.seg;
      pp[i * 3] = A.x + (B.x - A.x) * p.t; pp[i * 3 + 1] = A.y + (B.y - A.y) * p.t; pp[i * 3 + 2] = A.z + (B.z - A.z) * p.t;
    }
    pg.attributes.position.needsUpdate = true;

    canvas.style.setProperty('--o', String(baseOpacity * Math.max(0, 1 - sy / (H * 0.85))));
    renderer.render(scene, camera);
    running = true; requestAnimationFrame(frame);
  }
  function kick() { if (!running) { last = performance.now(); running = true; requestAnimationFrame(frame); } }
  canvas.classList.add('on');
  kick();
})();
