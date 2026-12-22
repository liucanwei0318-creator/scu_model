// Real WGS-84 OSM campus infrastructure:
// - Crisp flat datum ground (Y = 0.0) so every building & road sits flush with zero clipping
// - Exact OSM water polygons (明远湖 multipolygon w/ 2 island holes, 江安河, 景观水道, ponds)
// - History & Culture Corridor monoliths + pedestrian bridges along OSM 景观水道
// - Exact OSM road network (203 ways across primary/secondary/tertiary/residential/footway + bridges)
// - Exact OSM sports & park polygons (二号运动场 red track, 一号运动场, 网球场, 游泳场)
// - Sculpted 3D 不高山 (495m ASL / +15.0m) + 北明远湖土丘 (+3.2m) + organic multi-sphere InstancedMesh trees
function buildCampusInfra() {
  const D = window.SCU_OSM_DATA;
  const U = window.SCU_UTILS;
  const A = D.anchors;

  const groundGroup = new THREE.Group();
  const waterGroup = new THREE.Group();
  const roadsGroup = new THREE.Group();
  const sportsGroup = new THREE.Group();
  const hillsGroup = new THREE.Group();
  const treesGroup = new THREE.Group();

  // Helper: create THREE.Shape in (x, -z) so rotateX(-PI/2) lands at exact world (x, y, z)
  function ptsToShape(outer, holes) {
    const sh = new THREE.Shape();
    sh.moveTo(outer[0][0], -outer[0][1]);
    for (let i = 1; i < outer.length; i++) sh.lineTo(outer[i][0], -outer[i][1]);
    sh.closePath();
    if (holes && holes.length) {
      for (const h of holes) {
        if (!h || h.length < 3) continue;
        const path = new THREE.Path();
        path.moveTo(h[0][0], -h[0][1]);
        for (let i = 1; i < h.length; i++) path.lineTo(h[i][0], -h[i][1]);
        path.closePath();
        sh.holes.push(path);
      }
    }
    return sh;
  }

  // ---------------------------------------------------------------------------
  // 1. Campus Datum Ground Plane (Y = 0.0, subtly textured grass/urban campus base)
  // ---------------------------------------------------------------------------
  const grassTex = (() => {
    const sz = 512;
    const c = document.createElement("canvas");
    c.width = sz; c.height = sz;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#889e76";
    ctx.fillRect(0, 0, sz, sz);
    let seed = 9137;
    const rand = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
    for (let i = 0; i < 6500; i++) {
      const gx = rand() * sz, gy = rand() * sz;
      const r = 1 + rand() * 5;
      ctx.fillStyle = rand() > 0.5 ? "rgba(154,178,132,0.18)" : "rgba(92,116,74,0.18)";
      ctx.fillRect(gx, gy, r, r);
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(36, 30);
    t.anisotropy = 4;
    t.encoding = THREE.sRGBEncoding;
    return t;
  })();

  const groundMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(3400, 2900),
    new THREE.MeshStandardMaterial({ map: grassTex, roughness: 0.96, metalness: 0.0 })
  );
  groundMesh.rotation.x = -Math.PI / 2;
  groundMesh.position.set(-120, 0.0, -100);
  groundMesh.receiveShadow = true;
  groundMesh.userData = { info: U.makeInfo("江安校区基准地坪", "真实 WGS-84 投影基准面 (Y = 0m = 480m ASL)，所有建筑与道路严丝合缝。", 0, 0, 0) };
  groundGroup.add(groundMesh);

  // Subtle exterior context apron (urban beige-gray outside campus ring)
  const outerApron = new THREE.Mesh(
    new THREE.PlaneGeometry(7600, 7600),
    new THREE.MeshStandardMaterial({ color: 0xc2c8c0, roughness: 0.98 })
  );
  outerApron.rotation.x = -Math.PI / 2;
  outerApron.position.set(-120, -0.8, -100);
  groundGroup.add(outerApron);

  // ---------------------------------------------------------------------------
  // 2. Exact OSM Water Polygons (crisp dark-stone embankment rims + reflective water)
  // ---------------------------------------------------------------------------
  // Procedural seamless tileable water ripple normal map (256x256, zero external assets)
  function makeWaterNormalCanvas() {
    const sz = 256;
    const c = document.createElement("canvas");
    c.width = sz;
    c.height = sz;
    const ctx = c.getContext("2d");
    const img = ctx.createImageData(sz, sz);
    const data = img.data;
    const TAU = Math.PI * 2;

    // Gentle low-frequency periodic waves avoid distance aliasing/moiré on world-space UVs
    const waves = [
      { kx: 1, ky: 1, amp: 0.30, ph: 0.4 },
      { kx: -1, ky: 2, amp: 0.24, ph: 1.7 },
      { kx: 2, ky: -1, amp: 0.18, ph: 2.9 },
      { kx: 2, ky: 2, amp: 0.10, ph: 0.8 },
      { kx: -2, ky: -1, amp: 0.08, ph: 4.1 }
    ];

    for (let y = 0; y < sz; y++) {
      const v = y / sz;
      for (let x = 0; x < sz; x++) {
        const u = x / sz;
        let dx = 0;
        let dy = 0;
        for (let i = 0; i < waves.length; i++) {
          const w = waves[i];
          const phase = (w.kx * u + w.ky * v) * TAU + w.ph;
          const dc = Math.cos(phase) * w.amp;
          dx += dc * w.kx;
          dy += dc * w.ky;
        }
        const scale = 0.10;
        let nx = -dx * scale;
        let ny = -dy * scale;
        let nz = 1.0;
        const inv = 1.0 / Math.hypot(nx, ny, nz);
        nx *= inv;
        ny *= inv;
        nz *= inv;
        const idx = (y * sz + x) * 4;
        data[idx] = Math.max(0, Math.min(255, Math.round((nx * 0.5 + 0.5) * 255)));
        data[idx + 1] = Math.max(0, Math.min(255, Math.round((ny * 0.5 + 0.5) * 255)));
        data[idx + 2] = Math.max(0, Math.min(255, Math.round((nz * 0.5 + 0.5) * 255)));
        data[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    return c;
  }

  function makeWaterNormalTex(canvas, repeatScale) {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatScale, repeatScale);
    tex.anisotropy = 4;
    return tex;
  }

  const waterNormalCanvas = makeWaterNormalCanvas();
  const lakeNormalTex = makeWaterNormalTex(waterNormalCanvas, 0.011);
  const riverNormalTex = makeWaterNormalTex(waterNormalCanvas, 0.013);
  const canalNormalTex = makeWaterNormalTex(waterNormalCanvas, 0.016);

  const rimMat = new THREE.MeshStandardMaterial({ color: 0x857f74, roughness: 0.86, polygonOffset: true, polygonOffsetFactor: -1 });
  const lakeMat = new THREE.MeshStandardMaterial({
    color: 0x2d6e84, roughness: 0.28, metalness: 0.14,
    normalMap: lakeNormalTex, normalScale: new THREE.Vector2(0.055, 0.055),
    envMap: U.SHARED_SKY_ENV, envMapIntensity: 0.58, side: THREE.DoubleSide,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2
  });
  const riverMat = new THREE.MeshStandardMaterial({
    color: 0x38798e, roughness: 0.30, metalness: 0.12,
    normalMap: riverNormalTex, normalScale: new THREE.Vector2(0.065, 0.065),
    envMap: U.SHARED_SKY_ENV, envMapIntensity: 0.52, side: THREE.DoubleSide,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2
  });
  const canalMat = new THREE.MeshStandardMaterial({
    color: 0x357e9d, roughness: 0.26, metalness: 0.16,
    normalMap: canalNormalTex, normalScale: new THREE.Vector2(0.050, 0.050),
    envMap: U.SHARED_SKY_ENV, envMapIntensity: 0.65, side: THREE.DoubleSide,
    polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3
  });

  function addPolylineRim(pts, yTop, h, w, mat) {
    if (!pts || pts.length < 2) return;
    const dummy = new THREE.Object3D();
    const items = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length];
      const dx = b[0] - a[0], dz = b[1] - a[1];
      const len = Math.hypot(dx, dz);
      if (len < 0.8 || len > 450) continue;
      items.push({ x: (a[0] + b[0]) * 0.5, z: (a[1] + b[1]) * 0.5, len: len + 0.3, ang: Math.atan2(-dz, dx) });
    }
    if (!items.length) return;
    const im = new THREE.InstancedMesh(new THREE.BoxGeometry(1, h, w), mat, items.length);
    im.receiveShadow = true;
    items.forEach((it, i) => {
      dummy.position.set(it.x, yTop - h * 0.5, it.z);
      dummy.rotation.set(0, it.ang, 0);
      dummy.scale.set(it.len, 1, 1);
      dummy.updateMatrix();
      im.setMatrixAt(i, dummy.matrix);
    });
    im.instanceMatrix.needsUpdate = true;
    waterGroup.add(im);
  }

  for (const w of D.waterPolygons) {
    const sh = ptsToShape(w.outer, w.holes);
    const geo = new THREE.ShapeGeometry(sh);
    geo.rotateX(-Math.PI / 2);
    const mat = w.kind === "lake" ? lakeMat : (w.kind === "canal" ? canalMat : riverMat);
    const yLvl = w.kind === "canal" ? 0.14 : (w.kind === "lake" ? 0.08 : 0.06);
    const m = new THREE.Mesh(geo, mat);
    m.position.y = yLvl;
    m.receiveShadow = true;
    const mid = w.outer[Math.floor(w.outer.length / 2)];
    m.userData = { info: U.makeInfo(`【实测水系】${w.name}`, `OpenStreetMap WGS-84 真实岸线多边形（${w.outer.length} 顶点${w.holes.length ? ` + ${w.holes.length} 湖心岛` : ""}）。`, mid[0], mid[1], -1.8) };
    waterGroup.add(m);

    // Crisp stone coping rim around lake/canal/pond shorelines
    if (w.kind === "canal") {
      addPolylineRim(w.outer, 0.38, 0.42, 1.8, rimMat);
    } else if (w.kind === "pond" || w.kind === "lake") {
      addPolylineRim(w.outer, 0.28, 0.32, 1.4, rimMat);
      for (const h of w.holes) addPolylineRim(h, 0.32, 0.36, 1.6, rimMat);
    }
  }

  // History & Culture Corridor monoliths + pedestrian bridges along the exact OSM 景观水道 axis
  const ac = A.axialCanal;
  const cMidX = (ac.swCenter[0] + ac.neCenter[0]) * 0.5;
  const cMidZ = (ac.swCenter[1] + ac.neCenter[1]) * 0.5;
  const cGroup = new THREE.Group();
  cGroup.position.set(cMidX, 0, cMidZ);
  cGroup.rotation.y = THREE.MathUtils.degToRad(ac.angleDeg);
  const monolithMat = new THREE.MeshStandardMaterial({ color: 0xb66d52, roughness: 0.68 });
  const walkwayMat = new THREE.MeshStandardMaterial({ color: 0xd4cdc3, roughness: 0.80 });
  const mItems = [];
  for (let u = -255; u <= 255; u += 36) {
    if (u > -36 && u < 36) continue; // Gap between SW and NE canal pools
    mItems.push({ x: u, z: -15.5 });
    mItems.push({ x: u + 12, z: 15.5 });
  }
  const mDummy = new THREE.Object3D();
  const mIm = new THREE.InstancedMesh(new THREE.BoxGeometry(2.6, 3.8, 0.9), monolithMat, mItems.length);
  mIm.castShadow = true; mIm.receiveShadow = true;
  mItems.forEach((it, i) => {
    mDummy.position.set(it.x, 2.0, it.z);
    mDummy.rotation.set(0, 0.28, 0);
    mDummy.updateMatrix();
    mIm.setMatrixAt(i, mDummy.matrix);
  });
  mIm.instanceMatrix.needsUpdate = true;
  mIm.userData = { info: U.makeInfo("【文化景观】四川大学历史文化长廊", "沿景观水道双侧布设日历造型雕塑群，呈现学校百年办学历史与先贤名家。", cMidX, cMidZ, 2.0) };
  cGroup.add(mIm);

  // Subtle paved promenades flanking the canal
  [-16.5, 16.5].forEach(zSide => {
    const p = new THREE.Mesh(new THREE.BoxGeometry(580, 0.16, 10), walkwayMat);
    p.position.set(0, 0.09, zSide);
    p.receiveShadow = true;
    cGroup.add(p);
  });

  // Pedestrian stone bridges crossing the canal pools
  [-155, -75, 85, 185].forEach((bx, idx) => {
    const br = new THREE.Mesh(new THREE.BoxGeometry(7.5, 0.55, 24), walkwayMat);
    br.position.set(bx, 0.42, 0);
    br.castShadow = true; br.receiveShadow = true;
    br.userData = { info: U.makeInfo(`景观水道跨桥 #${idx + 1}`, "连通明远路西北侧与东南侧步行廊道。", cMidX, cMidZ, 0.5) };
    cGroup.add(br);
  });
  waterGroup.add(cGroup);

  // Roundabout / Knowledge Plaza hub near Library SE & Canal SW
  const rPlaza = new THREE.Mesh(
    new THREE.CylinderGeometry(36, 37, 0.28, 48),
    new THREE.MeshStandardMaterial({ map: U.makeGridTex("#cbc3b8", "rgba(92,84,76,0.28)", 10, 10, 10, 256), roughness: 0.80 })
  );
  rPlaza.position.set(0, 0.12, 0);
  rPlaza.receiveShadow = true;
  rPlaza.userData = { info: U.makeInfo("知识广场 / 景行圆盘", "校园核心枢纽（基准原点 0,0），衔接图书馆、长桥、历史文化长廊与南门中轴。", 0, 0, 0.3) };
  roadsGroup.add(rPlaza);
  const fRing = new THREE.Mesh(new THREE.CylinderGeometry(20, 21, 0.72, 36), rimMat);
  fRing.position.set(0, 0.38, 0); roadsGroup.add(fRing);
  const fWater = new THREE.Mesh(new THREE.CircleGeometry(18.5, 36), lakeMat);
  fWater.rotation.x = -Math.PI / 2; fWater.position.set(0, 0.76, 0); roadsGroup.add(fWater);

  // ---------------------------------------------------------------------------
  // 3. Exact OSM Leisure / Sports / Parks (15 real polygons)
  // ---------------------------------------------------------------------------
  const parkMat = new THREE.MeshStandardMaterial({ color: 0x628c4a, roughness: 0.94, polygonOffset: true, polygonOffsetFactor: -1 });
  const trackMat = new THREE.MeshStandardMaterial({ color: 0xc2543c, roughness: 0.84, polygonOffset: true, polygonOffsetFactor: -2 });
  const soccerMat = new THREE.MeshStandardMaterial({ color: 0x3b8a3a, roughness: 0.90, polygonOffset: true, polygonOffsetFactor: -3 });
  const tennisMat = new THREE.MeshStandardMaterial({ color: 0x326a99, roughness: 0.82, polygonOffset: true, polygonOffsetFactor: -2 });
  const poolMat = new THREE.MeshStandardMaterial({ color: 0x36b2c9, roughness: 0.15, metalness: 0.25, polygonOffset: true, polygonOffsetFactor: -2 });
  const courtMat = new THREE.MeshStandardMaterial({ color: 0xbf6845, roughness: 0.86, polygonOffset: true, polygonOffsetFactor: -2 });

  for (const lz of D.leisure) {
    if (!lz.pts || lz.pts.length < 3) continue;
    const sh = ptsToShape(lz.pts, []);
    const geo = new THREE.ShapeGeometry(sh);
    geo.rotateX(-Math.PI / 2);
    let mat = parkMat, y = 0.04;
    if (lz.kind === "track") { mat = trackMat; y = 0.15; }
    else if (lz.kind === "soccer") { mat = soccerMat; y = 0.16; }
    else if (lz.kind === "tennis") { mat = tennisMat; y = 0.15; }
    else if (lz.kind === "swimming") { mat = poolMat; y = 0.15; }
    else if (lz.kind === "court") { mat = courtMat; y = 0.15; }
    const m = new THREE.Mesh(geo, mat);
    m.position.y = y;
    m.receiveShadow = true;
    m.userData = { info: U.makeInfo(`【运动/绿地】${lz.name || lz.kind}`, `OSM 实测轮廓 (${Math.round(lz.w)}m × ${Math.round(lz.d)}m)。`, lz.cx, lz.cz, 0.2) };
    sportsGroup.add(m);

    // Add inner green football turf inside the red track oval
    if (lz.kind === "track") {
      const innerPts = lz.pts.map(([x, z]) => [lz.cx + (x - lz.cx) * 0.72, lz.cz + (z - lz.cz) * 0.72]);
      const ig = new THREE.ShapeGeometry(ptsToShape(innerPts, []));
      ig.rotateX(-Math.PI / 2);
      const im = new THREE.Mesh(ig, soccerMat);
      im.position.y = 0.18; im.receiveShadow = true;
      sportsGroup.add(im);
    }
  }

  // ---------------------------------------------------------------------------
  // 4. Exact OSM Road Network (203 ways with hierarchy-driven widths & surfaces)
  // ---------------------------------------------------------------------------
  const roadMats = {
    primary: new THREE.MeshStandardMaterial({ color: 0x3b4046, roughness: 0.85, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4 }),
    secondary: new THREE.MeshStandardMaterial({ color: 0x434950, roughness: 0.85, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4 }),
    tertiary: new THREE.MeshStandardMaterial({ color: 0x52585f, roughness: 0.86, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3 }),
    residential: new THREE.MeshStandardMaterial({ color: 0x62686e, roughness: 0.86, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3 }),
    unclassified: new THREE.MeshStandardMaterial({ color: 0x6a7076, roughness: 0.88, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3 }),
    service: new THREE.MeshStandardMaterial({ color: 0x868b8e, roughness: 0.88, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 }),
    pedestrian: new THREE.MeshStandardMaterial({ color: 0xc8bfb2, roughness: 0.84, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 }),
    footway: new THREE.MeshStandardMaterial({ color: 0xd0c8bc, roughness: 0.86, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 }),
    path: new THREE.MeshStandardMaterial({ color: 0xc7beaf, roughness: 0.88, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 }),
    cycleway: new THREE.MeshStandardMaterial({ color: 0x996d60, roughness: 0.86, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 })
  };
  const bridgeMat = new THREE.MeshStandardMaterial({ color: 0xb0aea8, roughness: 0.72, side: THREE.DoubleSide });

  function buildRoadRibbon(r) {
    // Skip Long Bridge & Baishi Bridge road segments (handled by migrated LOD3 bridges!)
    if (/长桥/.test(r.name)) return null;
    if (r.id === 487495696) return null;

    const pts = r.pts;
    const hw = r.width * 0.5;
    const y = r.bridge ? 0.58 : (r.cls === "primary" ? 0.16 : (r.cls === "secondary" ? 0.15 : (r.cls === "tertiary" ? 0.13 : (r.cls === "residential" || r.cls === "unclassified" ? 0.12 : 0.10))));
    const positions = [];
    const indices = [];
    for (let i = 0; i < pts.length; i++) {
      const pP = pts[Math.max(0, i - 1)];
      const pN = pts[Math.min(pts.length - 1, i + 1)];
      const dx = pN[0] - pP[0], dz = pN[1] - pP[1];
      const len = Math.hypot(dx, dz) || 1;
      const nx = -dz / len, nz = dx / len;
      positions.push(
        pts[i][0] + nx * hw, y, pts[i][1] + nz * hw,
        pts[i][0] - nx * hw, y, pts[i][1] - nz * hw
      );
      if (i < pts.length - 1) {
        const b = i * 2;
        indices.push(b, b + 2, b + 1, b + 1, b + 2, b + 3);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, r.bridge ? bridgeMat : (roadMats[r.cls] || roadMats.residential));
    m.receiveShadow = true;
    if (r.name) {
      const mid = pts[Math.floor(pts.length / 2)];
      m.userData = { info: U.makeInfo(`【实测道路】${r.name}`, `等级: ${r.cls} | 宽度约 ${r.width}m${r.bridge ? " (桥梁)" : ""}。`, mid[0], mid[1], y) };
    }
    return m;
  }

  for (const r of D.roads) {
    const mesh = buildRoadRibbon(r);
    if (mesh) roadsGroup.add(mesh);
  }

  // ---------------------------------------------------------------------------
  // 5. Sculpted 3D Hills (不高山 +15.0m / 495m ASL & 北明远湖土丘 +3.6m)
  // Water- & Road-aware clearance mask ensures ZERO spillover into river/lake/roads.
  // ---------------------------------------------------------------------------
  function ptInPoly2D(px, pz, poly) {
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const xi = poly[i][0], zi = poly[i][1], xj = poly[j][0], zj = poly[j][1];
      if (((zi > pz) !== (zj > pz)) && (px < (xj - xi) * (pz - zi) / (zj - zi + 1e-12) + xi)) inside = !inside;
    }
    return inside;
  }
  function segDist2D(px, pz, ax, az, bx, bz) {
    const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz;
    if (l2 < 1e-6) return Math.hypot(px - ax, pz - az);
    const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / l2));
    return Math.hypot(px - (ax + t * dx), pz - (az + t * dz));
  }
  function polyEdgeDist2D(px, pz, poly) {
    let md = Infinity;
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i], b = poly[(i + 1) % poly.length];
      const d = segDist2D(px, pz, a[0], a[1], b[0], b[1]);
      if (d < md) md = d;
    }
    return md;
  }
  function smoothStep(e0, e1, x) {
    const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
    return t * t * (3 - 2 * t);
  }
  function computeClearanceMask(wx, wz) {
    let minClear = 999;
    // Water margin: 0 inside/within 10m, ramps to 1 at 22m
    for (const w of D.waterPolygons) {
      const inOuter = ptInPoly2D(wx, wz, w.outer);
      const inHole = (w.holes || []).some(h => ptInPoly2D(wx, wz, h));
      if (inOuter && !inHole) return 0;
      const dEdge = polyEdgeDist2D(wx, wz, w.outer);
      const c = dEdge - 10;
      if (c < minClear) minClear = c;
    }
    // Road margin: 0 inside road width/2 + 4m, ramps to 1 over 12m
    for (const r of D.roads) {
      const half = r.width * 0.5 + 4;
      for (let i = 0; i < r.pts.length - 1; i++) {
        const d = segDist2D(wx, wz, r.pts[i][0], r.pts[i][1], r.pts[i + 1][0], r.pts[i + 1][1]) - half;
        if (d < minClear) minClear = d;
      }
    }
    if (minClear <= 0) return 0;
    return smoothStep(0, 12, minClear);
  }

  function buildSculptedHill(cx, cz, rx, rz, peakH, rotDeg, label, detail) {
    const seg = 64;
    const geo = new THREE.PlaneGeometry(rx * 2.4, rz * 2.4, seg, seg);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const cTmp = new THREE.Color();
    const rad = THREE.MathUtils.degToRad(rotDeg);
    const cosR = Math.cos(rad), sinR = Math.sin(rad);

    // Note: Three.js rotation.y: wx = cx + lx*cos + lz*sin, wz = cz - lx*sin + lz*cos
    const heightFn = (lx, lz) => {
      const u = lx / rx, v = lz / rz;
      const r2 = u * u + v * v;
      if (r2 >= 1.45) return -0.18;
      const base = peakH * Math.exp(-r2 * 1.95) * (1 - r2 / 1.45);
      const lobe = peakH * 0.22 * Math.exp(-Math.pow((lx + rx * 0.28) / (rx * 0.55), 2) - Math.pow((lz - rz * 0.15) / (rz * 0.5), 2));
      const rip = 0.35 * Math.sin(lx * 0.08) * Math.cos(lz * 0.09) * Math.max(0, 1 - r2);
      const wx = cx + lx * cosR + lz * sinR;
      const wz = cz - lx * sinR + lz * cosR;
      const mask = computeClearanceMask(wx, wz);
      if (mask < 0.05) return -0.18;
      return Math.max(-0.18, (base + lobe + rip) * mask);
    };

    for (let i = 0; i < pos.count; i++) {
      const lx = pos.getX(i), lz = pos.getZ(i);
      const h = heightFn(lx, lz);
      pos.setY(i, h);
      const k = Math.max(0, Math.min(1, h / peakH));
      cTmp.setRGB(0.28 - k * 0.08, 0.49 - k * 0.07, 0.22 - k * 0.04);
      colors[i * 3] = cTmp.r; colors[i * 3 + 1] = cTmp.g; colors[i * 3 + 2] = cTmp.b;
    }
    geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();

    const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.94, metalness: 0.0 }));
    mesh.position.set(cx, 0, cz);
    mesh.rotation.y = rad;
    mesh.receiveShadow = true;
    mesh.castShadow = true;
    mesh.userData = { info: U.makeInfo(label, detail, cx, cz, peakH) };
    hillsGroup.add(mesh);

    return { heightFn, rad, cosR, sinR };
  }

  const bh = A.bugaoHill;
  const bugao = buildSculptedHill(
    bh.cx, bh.cz, bh.rx, bh.rz, bh.height, -18,
    "【自然地貌】不高山 (495m ASL)",
    "位于江安河西北马蹄弯内，相对周边校园平原高起约 15m，林木葱郁，顶部设观景亭。"
  );

  // Summit viewing pavilion on 不高山
  const pavY = bugao.heightFn(0, 0);
  const pav = new THREE.Group();
  pav.position.set(bh.cx, pavY - 0.2, bh.cz);
  const pavBase = new THREE.Mesh(new THREE.CylinderGeometry(5.5, 6.2, 1.2, 8), rimMat);
  pav.add(pavBase);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 4.8, 8), new THREE.MeshStandardMaterial({ color: 0x7b3328, roughness: 0.7 }));
    col.position.set(Math.cos(a) * 3.8, 2.8, Math.sin(a) * 3.8);
    pav.add(col);
  }
  const pavRoof = new THREE.Mesh(new THREE.ConeGeometry(6.2, 3.2, 6), new THREE.MeshStandardMaterial({ color: 0x454e54, roughness: 0.75 }));
  pavRoof.position.y = 6.6; pavRoof.castShadow = true;
  pav.add(pavRoof);
  hillsGroup.add(pav);

  // Secondary gentle mound north of Mingyuan Lake
  const nm = buildSculptedHill(
    -350, -340, 62, 42, 3.6, 12,
    "北明远湖林地土丘",
    "明远湖北岸缓坡绿地土丘（相对高差约 3.6m）。"
  );

  // ---------------------------------------------------------------------------
  // 6. Organic Multi-Cluster Trees (NO ugly single dodecahedrons!)
  // ---------------------------------------------------------------------------
  const trunks = [];
  const canopies = []; // Each entry: { x, y, z, r, sy, cIdx }
  const leafColors = [0x336629, 0x3f7a31, 0x2b5723, 0x4f8a39];
  const ginkgoColors = [0xc9a82b, 0xdfb834];
  let seed = 20261221;
  const rand = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

  function pushOrganicTree(x, y, z, height, crownR, isGinkgo) {
    trunks.push({ x, y, z, h: height * 0.58, r: Math.max(0.22, crownR * 0.09) });
    // 3 overlapping soft organic canopy spheres per tree
    const baseC = isGinkgo ? 4 + Math.floor(rand() * 2) : Math.floor(rand() * 4);
    canopies.push({ x, y: y + height * 0.68, z, r: crownR, sy: 0.78 + rand() * 0.2, cIdx: baseC });
    canopies.push({ x: x + (rand() - 0.5) * crownR * 0.75, y: y + height * 0.56, z: z + (rand() - 0.5) * crownR * 0.75, r: crownR * 0.72, sy: 0.76, cIdx: baseC });
    canopies.push({ x: x + (rand() - 0.5) * crownR * 0.65, y: y + height * 0.80, z: z + (rand() - 0.5) * crownR * 0.65, r: crownR * 0.68, sy: 0.72, cIdx: baseC });
  }

  // (a) Dense forest covering 不高山 (skip summit pavilion clearing & water/road margins)
  for (let i = 0; i < 165; i++) {
    const a = rand() * Math.PI * 2;
    const rad = 0.14 + Math.sqrt(rand()) * 0.88;
    const lx = Math.cos(a) * bh.rx * rad;
    const lz = Math.sin(a) * bh.rz * rad;
    const y = bugao.heightFn(lx, lz);
    if (y < 0.8) continue;
    const wx = bh.cx + lx * bugao.cosR + lz * bugao.sinR;
    const wz = bh.cz - lx * bugao.sinR + lz * bugao.cosR;
    if (computeClearanceMask(wx, wz) < 0.4) continue;
    pushOrganicTree(wx, y - 0.2, wz, 8.5 + rand() * 6.5, 4.2 + rand() * 3.2, false);
  }

  // (b) Trees on North Mingyuan mound (skip water/road margins)
  for (let i = 0; i < 36; i++) {
    const a = rand() * Math.PI * 2;
    const rad = Math.sqrt(rand()) * 0.85;
    const lx = Math.cos(a) * 60 * rad, lz = Math.sin(a) * 40 * rad;
    const y = nm.heightFn(lx, lz);
    if (y < 0.5) continue;
    const wx = -350 + lx * nm.cosR + lz * nm.sinR;
    const wz = -340 - lx * nm.sinR + lz * nm.cosR;
    if (computeClearanceMask(wx, wz) < 0.4) continue;
    pushOrganicTree(wx, y - 0.1, wz, 8 + rand() * 5, 4.0 + rand() * 2.5, false);
  }

  // (c) Golden ginkgo rows along 历史文化长廊 (Axial Canal)
  const cUx = ac.ux, cUz = ac.uz;
  const cPx = -cUz, cPz = cUx;
  for (let s = -255; s <= 255; s += 26) {
    if (s > -30 && s < 30) continue;
    [-21, 21].forEach(off => {
      pushOrganicTree(cMidX + cUx * s + cPx * off, 0.12, cMidZ + cUz * s + cPz * off, 9.5 + rand() * 2.5, 3.8 + rand() * 0.9, true);
    });
  }

  // (d) Scatter trees along campus perimeter parks & lakeside banks (avoiding buildings, gates & bridges)
  const bBoxes = D.buildings.map(b => [b.cx - b.w * 0.58, b.cx + b.w * 0.58, b.cz - b.d * 0.58, b.cz + b.d * 0.58]);
  // Explicit exclusion zones for hero plazas, gates & bridges so zero trees clip signage/hedges/abutments
  const clearZones = [
    [A.eastGate.cx - 85, A.eastGate.cx + 85, A.eastGate.cz - 85, A.eastGate.cz + 85],
    [214 - 85, 214 + 85, 294 - 75, 294 + 75], // South Gate
    [-565 - 65, -565 + 65, -145 - 65, -145 + 65], // Baishi Bridge
    [A.artCollege.cx - 85, A.artCollege.cx + 85, A.artCollege.cz - 105, A.artCollege.cz + 105], // Art College frontage
    [A.library.cx - 85, A.library.cx + 85, A.library.cz - 85, A.library.cz + 85], // Library plaza
    [A.interdisciplinary.cx - 95, A.interdisciplinary.cx + 95, A.interdisciplinary.cz - 95, A.interdisciplinary.cz + 95], // Interdisciplinary plaza
    [-440, -60, 60, 195] // Long Bridge corridor
  ];
  for (let i = 0; i < 160; i++) {
    const px = -980 + rand() * 1750;
    const pz = -680 + rand() * 1120;
    let blocked = false;
    for (const bb of bBoxes) {
      if (px > bb[0] && px < bb[1] && pz > bb[2] && pz < bb[3]) { blocked = true; break; }
    }
    if (!blocked) {
      for (const cz of clearZones) {
        if (px > cz[0] && px < cz[1] && pz > cz[2] && pz < cz[3]) { blocked = true; break; }
      }
    }
    if (blocked) continue;
    // Also skip Mingyuan Lake central water area
    if (px > -360 && px < 80 && pz > -280 && pz < 60) continue;
    pushOrganicTree(px, 0.05, pz, 8.5 + rand() * 5.0, 3.8 + rand() * 2.4, rand() > 0.82);
  }

  const dummy = new THREE.Object3D();
  const trunkIm = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.65, 1.0, 1, 6), new THREE.MeshStandardMaterial({ color: 0x5d4a38, roughness: 0.92 }), trunks.length);
  trunkIm.castShadow = true;
  trunks.forEach((t, i) => {
    dummy.position.set(t.x, t.y + t.h * 0.5, t.z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(t.r, t.h, t.r);
    dummy.updateMatrix();
    trunkIm.setMatrixAt(i, dummy.matrix);
  });
  trunkIm.instanceMatrix.needsUpdate = true;
  treesGroup.add(trunkIm);

  const paletteHex = leafColors.concat(ginkgoColors);
  const sphGeo = new THREE.SphereGeometry(1, 9, 7);
  paletteHex.forEach((hex, cIdx) => {
    const sub = canopies.filter(c => c.cIdx === cIdx);
    if (!sub.length) return;
    const im = new THREE.InstancedMesh(sphGeo, new THREE.MeshStandardMaterial({ color: hex, roughness: 0.86 }), sub.length);
    im.castShadow = true;
    im.receiveShadow = true;
    sub.forEach((it, i) => {
      dummy.position.set(it.x, it.y, it.z);
      dummy.rotation.set(0, i * 0.5, 0);
      dummy.scale.set(it.r, it.r * it.sy, it.r);
      dummy.updateMatrix();
      im.setMatrixAt(i, dummy.matrix);
    });
    im.instanceMatrix.needsUpdate = true;
    treesGroup.add(im);
  });

  const waterMaterials = { lakeMat, riverMat, canalMat, rimMat, poolMat };

  return { groundGroup, waterGroup, roadsGroup, sportsGroup, hillsGroup, treesGroup, waterMaterials };
}
