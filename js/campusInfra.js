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
  // 1. Exact SCU Jiang'an Campus Red-Line Boundary & Clipped Grass vs Urban Context (Plan B)
  // ---------------------------------------------------------------------------
  const CAMPUS_BOUNDARY_POLY = [
    [-950, 622],   // SW corner (inside 川大路二段 / 长城路一段)
    [-745, 588],
    [-525, 522],
    [-304, 480],
    [-35,  398],
    [183,  344],
    [391,  276],
    [570,  146],
    [735,  5],
    [905, -125],   // SE/E corner (inside 川大路二段 / 黄河中路一段)
    [790, -280],
    [706, -388],
    [630, -482],
    [552, -578],
    [468, -672],
    [360, -725],   // NE notch keeping 东园5栋 inside
    [180, -715],
    [-80, -675],
    [-290, -650],
    [-515, -660],
    [-760, -655],
    [-960, -615],  // NW corner
    [-1050, -340], // W edge keeping 纳米医学技术实验楼 & 21舍 inside
    [-1048, -100],
    [-1038, 80],
    [-1015, 290],
    [-985, 480]
  ];
  const isInsideCampus = (wx, wz) => ptInPoly2D(wx, wz, CAMPUS_BOUNDARY_POLY);
  window.SCU_CAMPUS_BOUNDARY = {
    poly: CAMPUS_BOUNDARY_POLY,
    isInside: isInsideCampus
  };

  // On-campus PBR lush grass strictly clipped to real campus red-line polygon (Y = 0.0)
  const grassPBR = window.SCU_PBR ? window.SCU_PBR.getPBRSet("campus_grass", 1, 1) : null;
  const groundMat = new THREE.MeshStandardMaterial(grassPBR ? {
    map: grassPBR.map,
    normalMap: grassPBR.normalMap,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughnessMap: grassPBR.roughnessMap,
    aoMap: grassPBR.aoMap,
    aoMapIntensity: 0.65,
    color: 0x8ea67c,
    roughness: 1.0,
    metalness: 0.0,
    envMapIntensity: 0.85
  } : { color: 0x5c724c, roughness: 0.94, metalness: 0.0 });
  const groundGeo = new THREE.ShapeGeometry(ptsToShape(CAMPUS_BOUNDARY_POLY, []));
  {
    const gPos = groundGeo.attributes.position;
    const gUv = groundGeo.attributes.uv;
    for (let i = 0; i < gPos.count; i++) {
      gUv.setXY(i, gPos.getX(i) / 58, gPos.getY(i) / 58);
    }
    gUv.needsUpdate = true;
    groundGeo.setAttribute("uv2", new THREE.BufferAttribute(gUv.array.slice(), 2));
  }
  const groundMesh = new THREE.Mesh(groundGeo, groundMat);
  groundMesh.rotation.x = -Math.PI / 2;
  groundMesh.position.y = 0.0;
  groundMesh.receiveShadow = true;
  groundMesh.name = "Campus_RedLine_Grass";
  groundMesh.userData = { info: U.makeInfo("江安校区红线地坪", "沿川大路二段、黄河中路一段、大件路文星段、长城路一段精准裁剪的校园基准面 (Y = 0m = 480m ASL)。", 0, 0, 0) };
  groundGroup.add(groundMesh);

  // Off-campus muted low-saturation urban ground plane (Plan B: subtle urban gray-beige + city grid)
  function makeOuterUrbanTex() {
    const sz = 512;
    const c = document.createElement("canvas");
    c.width = sz; c.height = sz;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#919391";
    ctx.fillRect(0, 0, sz, sz);
    let s = 31337;
    const ur = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
    for (let i = 0; i < 420; i++) {
      const gx = ur() * sz, gy = ur() * sz, rw = 10 + ur() * 32, rh = 10 + ur() * 32;
      ctx.fillStyle = ur() > 0.5 ? "rgba(164,166,162,0.16)" : "rgba(116,118,116,0.14)";
      ctx.fillRect(gx, gy, rw, rh);
    }
    ctx.strokeStyle = "rgba(96,100,104,0.16)";
    ctx.lineWidth = 2;
    for (let i = 0; i <= sz; i += 128) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, sz); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(sz, i); ctx.stroke();
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(32, 32);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  }
  const outerUrbanMat = new THREE.MeshStandardMaterial({
    map: makeOuterUrbanTex(),
    color: 0xaab0ad,
    roughness: 0.95,
    metalness: 0.0,
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 1
  });
  const outerApron = new THREE.Mesh(
    new THREE.PlaneGeometry(7600, 7600),
    outerUrbanMat
  );
  outerApron.rotation.x = -Math.PI / 2;
  outerApron.position.set(-120, -0.08, -100);
  outerApron.receiveShadow = true;
  outerApron.name = "OffCampus_Urban_Base";
  groundGroup.add(outerApron);

  // ---------------------------------------------------------------------------
  // 2. Exact OSM Water Polygons (crisp dark-stone embankment rims + reflective water)
  // ---------------------------------------------------------------------------
  const stoneWalkPBR = window.SCU_PBR ? window.SCU_PBR.getPBRSet("stone_walkway", 24, 2) : null;
  const rimPBR = window.SCU_PBR ? window.SCU_PBR.getPBRSet("arch_concrete", 10, 1) : null;
  const rimMat = new THREE.MeshStandardMaterial(rimPBR ? {
    map: rimPBR.map, normalMap: rimPBR.normalMap, normalScale: new THREE.Vector2(0.75, 0.75),
    roughnessMap: rimPBR.roughnessMap, aoMap: rimPBR.aoMap, aoMapIntensity: 0.55,
    color: 0x86817a, roughness: 1.0, metalness: 0.04, polygonOffset: true, polygonOffsetFactor: -1
  } : { color: 0x706c64, roughness: 0.88, polygonOffset: true, polygonOffsetFactor: -1 });
  const lakeMat = new THREE.MeshStandardMaterial({
    color: 0x253e4a, roughness: 0.11, metalness: 0.06,
    envMap: U.SHARED_SKY_ENV, envMapIntensity: 1.25, side: THREE.DoubleSide,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2
  });
  const riverMat = (window.SCU_WATER && typeof window.SCU_WATER.createLightweightWaterMaterial === "function")
    ? window.SCU_WATER.createLightweightWaterMaterial({
        deepColor: 0x162d38, shallowColor: 0x294a58,
        tileScale: 0.032, normalScale: 0.112, reflectMix: 0.86, lampBoost: 1.15,
        polygonOffsetFactor: -2, polygonOffsetUnits: -2
      })
    : new THREE.MeshStandardMaterial({
        color: 0x2a4552, roughness: 0.13, metalness: 0.06,
        envMap: U.SHARED_SKY_ENV, envMapIntensity: 1.20, side: THREE.DoubleSide,
        polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2
      });
  const canalMat = (window.SCU_WATER && typeof window.SCU_WATER.createLightweightWaterMaterial === "function")
    ? window.SCU_WATER.createLightweightWaterMaterial({
        deepColor: 0x152c3a, shallowColor: 0x254556,
        tileScale: 0.045, normalScale: 0.108, reflectMix: 0.88, lampBoost: 1.25,
        polygonOffsetFactor: -3, polygonOffsetUnits: -3
      })
    : new THREE.MeshStandardMaterial({
        color: 0x274352, roughness: 0.10, metalness: 0.06,
        envMap: U.SHARED_SKY_ENV, envMapIntensity: 1.35, side: THREE.DoubleSide,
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
    let m;
    if (w.kind === "lake" && window.SCU_WATER && typeof window.SCU_WATER.createReflectiveWater === "function") {
      // Note: Reflector expects local plane facing +Z before rotation.x = -PI/2
      let cx = 0, cz = 0;
      for (const p of w.outer) { cx += p[0]; cz += p[1]; }
      cx /= Math.max(1, w.outer.length);
      cz /= Math.max(1, w.outer.length);
      m = window.SCU_WATER.createReflectiveWater(geo, {
        isCircular: false,
        centerXZ: [cx, cz],
        radius: 180,
        maxReflectDist: 560,
        textureSize: 512,
        tileScale: 0.042,
        normalScale: 0.105,
        deepColor: 0x18303c,
        shallowColor: 0x2b4b5c,
        reflectMix: 0.92,
        lampBoost: 1.15
      });
      m.rotation.x = -Math.PI / 2;
      m.position.y = 0.14;
    } else {
      geo.rotateX(-Math.PI / 2);
      const mat = w.kind === "lake" ? lakeMat : (w.kind === "canal" ? canalMat : riverMat);
      const yLvl = w.kind === "canal" ? 0.16 : (w.kind === "lake" ? 0.12 : 0.08);
      m = new THREE.Mesh(geo, mat);
      m.position.y = yLvl;
      m.receiveShadow = true;
    }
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
  // Upgraded History & Culture Corridor: 36 sculpted open-calendar granite monoliths (5 chapters)
  const monolithPBR = window.SCU_PBR ? window.SCU_PBR.getPBRSet("arch_concrete", 1, 1) : null;
  const monolithMat = new THREE.MeshStandardMaterial(monolithPBR ? {
    map: monolithPBR.map, normalMap: monolithPBR.normalMap, normalScale: new THREE.Vector2(0.65, 0.65),
    roughnessMap: monolithPBR.roughnessMap, aoMap: monolithPBR.aoMap, aoMapIntensity: 0.50,
    color: 0xcfc8be, roughness: 1.0, metalness: 0.05
  } : { color: 0xcfc8be, roughness: 0.72, metalness: 0.05 });
  const monolithCapMat = new THREE.MeshStandardMaterial({ color: 0x6c2c24, roughness: 0.62, metalness: 0.12 });
  const walkwayMat = new THREE.MeshStandardMaterial(stoneWalkPBR ? {
    map: stoneWalkPBR.map, normalMap: stoneWalkPBR.normalMap, normalScale: new THREE.Vector2(0.85, 0.85),
    roughnessMap: stoneWalkPBR.roughnessMap, aoMap: stoneWalkPBR.aoMap, aoMapIntensity: 0.55,
    color: 0xcac4ba, roughness: 1.0, metalness: 0.04
  } : { color: 0xd4cdc3, roughness: 0.80 });
  const chapters = [
    { no: "01", title: "源头活水", sub: "1896 — 1949", note: "锦江书院 · 四川大学溯源" },
    { no: "02", title: "治校方略", sub: "1950 — 1977", note: "院系调整 · 学科奠基" },
    { no: "03", title: "群贤毕至", sub: "先贤名家", note: "大师云集 · 学术薪传" },
    { no: "04", title: "勇立潮头", sub: "1978 — 1999", note: "改革开放 · 合并振兴" },
    { no: "05", title: "春华秋实", sub: "2000 — 今", note: "海纳百川 · 建设一流" }
  ];
  function makeCalendarChapterTex(ch) {
    const c = document.createElement("canvas");
    c.width = 256; c.height = 320;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#2b2f35";
    ctx.fillRect(0, 0, 256, 320);
    ctx.fillStyle = "#8c1d24";
    ctx.fillRect(0, 0, 256, 48);
    ctx.fillStyle = "#f2ece1";
    ctx.font = "bold 24px sans-serif";
    ctx.textAlign = "left";
    ctx.fillText(`第 ${ch.no} 篇`, 20, 33);
    ctx.fillStyle = "#e8d29d";
    ctx.font = "bold 40px serif";
    ctx.textAlign = "center";
    ctx.fillText(ch.title, 128, 128);
    ctx.fillStyle = "#cbd0d6";
    ctx.font = "20px sans-serif";
    ctx.fillText(ch.sub, 128, 174);
    ctx.strokeStyle = "rgba(232,210,157,0.45)";
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(42, 198); ctx.lineTo(214, 198); ctx.stroke();
    ctx.fillStyle = "#d9d4cb";
    ctx.font = "18px sans-serif";
    ctx.fillText(ch.note, 128, 240);
    // Subtle decorative horizontal text lines evoking engraved chronicle text
    ctx.fillStyle = "rgba(217,212,203,0.35)";
    ctx.fillRect(36, 266, 184, 5);
    ctx.fillRect(36, 280, 152, 5);
    ctx.fillRect(36, 294, 170, 5);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  }
  const chapterMats = chapters.map(ch => new THREE.MeshStandardMaterial({
    map: makeCalendarChapterTex(ch), roughness: 0.52, metalness: 0.14,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2
  }));

  const mItems = [];
  for (let u = -252; u <= 252; u += 28) {
    if (u > -34 && u < 34) continue;
    if (Math.abs(u + 155) < 6 || Math.abs(u + 75) < 6 || Math.abs(u - 85) < 6 || Math.abs(u - 185) < 6) continue;
    mItems.push({ x: u, z: -15.5, side: -1, chIdx: Math.floor(Math.abs(u + 252) / 28) % 5 });
    mItems.push({ x: u + 8, z: 15.5, side: 1, chIdx: (Math.floor(Math.abs(u + 252) / 28) + 2) % 5 });
  }
  // Keep 36 exact monuments max
  const calItems = mItems.slice(0, 36);
  const mDummy = new THREE.Object3D();
  const calBodyIm = new THREE.InstancedMesh(new THREE.BoxGeometry(2.7, 3.5, 0.92), monolithMat, calItems.length);
  const calCapIm = new THREE.InstancedMesh(new THREE.BoxGeometry(2.86, 0.28, 1.06), monolithCapMat, calItems.length);
  calBodyIm.castShadow = true; calBodyIm.receiveShadow = true;
  calCapIm.castShadow = true; calCapIm.receiveShadow = true;
  const faceGeo = new THREE.PlaneGeometry(2.26, 2.75);
  const chapterBuckets = chapters.map(() => []);
  calItems.forEach((it, i) => {
    const yaw = it.side < 0 ? 0.24 : Math.PI - 0.24;
    const tilt = -0.14;
    mDummy.position.set(it.x, 1.72, it.z);
    mDummy.rotation.set(tilt, yaw, 0);
    mDummy.scale.set(1, 1, 1);
    mDummy.updateMatrix();
    calBodyIm.setMatrixAt(i, mDummy.matrix);
    // Angled red-brown top spine cap
    mDummy.position.set(it.x + Math.sin(yaw) * (-0.25), 3.48, it.z + Math.cos(yaw) * (-0.25));
    mDummy.updateMatrix();
    calCapIm.setMatrixAt(i, mDummy.matrix);
    // Sloped engraved chapter face offset proud of stone surface (zero Z-fighting)
    const fx = it.x + Math.sin(yaw) * 0.49;
    const fz = it.z + Math.cos(yaw) * 0.49;
    chapterBuckets[it.chIdx].push({ x: fx, y: 1.76, z: fz, tilt, yaw });
  });
  calBodyIm.instanceMatrix.needsUpdate = true;
  calCapIm.instanceMatrix.needsUpdate = true;
  const calInfo = U.makeInfo("【文化景观】四川大学历史文化长廊", "沿景观水道双侧布设 36 座翻开台历造型花岗岩校史碑，分「源头活水、治校方略、群贤毕至、勇立潮头、春华秋实」五篇章。", cMidX, cMidZ, 2.0);
  calBodyIm.userData = { info: calInfo };
  calCapIm.userData = { info: calInfo };
  cGroup.add(calBodyIm, calCapIm);
  chapterBuckets.forEach((list, chIdx) => {
    if (!list.length) return;
    const fIm = new THREE.InstancedMesh(faceGeo, chapterMats[chIdx], list.length);
    fIm.castShadow = false; fIm.receiveShadow = true;
    fIm.userData = { info: calInfo };
    list.forEach((it, i) => {
      mDummy.position.set(it.x, it.y, it.z);
      mDummy.rotation.set(it.tilt, it.yaw, 0);
      mDummy.scale.set(1, 1, 1);
      mDummy.updateMatrix();
      fIm.setMatrixAt(i, mDummy.matrix);
    });
    fIm.instanceMatrix.needsUpdate = true;
    cGroup.add(fIm);
  });

  // Subtle paved promenades flanking the canal
  [-16.5, 16.5].forEach(zSide => {
    const p = new THREE.Mesh(new THREE.BoxGeometry(580, 0.16, 10), walkwayMat);
    p.position.set(0, 0.10, zSide);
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

  // Roundabout / Knowledge Plaza hub (Benchmark Zone: 4-channel PBR + chamfered curbs + live Reflector water!)
  const plazaPBR = window.SCU_PBR ? window.SCU_PBR.getPBRSet("granite_plaza", 14, 14) : null;
  const concPBR = window.SCU_PBR ? window.SCU_PBR.getPBRSet("arch_concrete", 8, 2) : null;
  const curbPBRMat = new THREE.MeshStandardMaterial(concPBR ? {
    map: concPBR.map, normalMap: concPBR.normalMap, normalScale: new THREE.Vector2(0.85, 0.85),
    roughnessMap: concPBR.roughnessMap, aoMap: concPBR.aoMap, aoMapIntensity: 0.8,
    color: 0xa29d94, roughness: 1.0, metalness: 0.04
  } : { color: 0x8d8880, roughness: 0.86, metalness: 0.04 });

  const rPlazaGeo = new THREE.CylinderGeometry(36, 36.2, 0.24, 64);
  const rPlazaMat = new THREE.MeshStandardMaterial(plazaPBR ? {
    map: plazaPBR.map, normalMap: plazaPBR.normalMap, normalScale: new THREE.Vector2(1.15, 1.15),
    roughnessMap: plazaPBR.roughnessMap, aoMap: plazaPBR.aoMap, aoMapIntensity: 0.85,
    color: 0xc2beb6, roughness: 1.0, metalness: 0.04
  } : { map: U.makeGridTex("#cbc3b8", "rgba(92,84,76,0.28)", 10, 10, 10, 256), roughness: 0.80 });
  const rPlaza = new THREE.Mesh(rPlazaGeo, rPlazaMat);
  rPlaza.position.set(0, 0.12, 0);
  rPlaza.receiveShadow = true;
  rPlaza.userData = { info: U.makeInfo("知识广场 / 景行圆盘", "校园核心枢纽（基准原点 0,0），1K 四通道 PBR 花岗岩地砖 + 倒角路缘石 + 实时 Reflector 镜面水池。", 0, 0, 0.3) };
  roadsGroup.add(rPlaza);

  // Outer 14cm chamfered granite curb ring around Knowledge Plaza
  const outerCurbProfile = [
    new THREE.Vector2(35.85, 0.0),
    new THREE.Vector2(36.50, 0.0),
    new THREE.Vector2(36.48, 0.20),
    new THREE.Vector2(36.38, 0.27),
    new THREE.Vector2(35.92, 0.27),
    new THREE.Vector2(35.85, 0.22)
  ];
  const outerCurb = new THREE.Mesh(new THREE.LatheGeometry(outerCurbProfile, 72), curbPBRMat);
  outerCurb.castShadow = true;
  outerCurb.receiveShadow = true;
  roadsGroup.add(outerCurb);

  // Inner chamfered coping wall for circular reflecting pool
  const poolWallProfile = [
    new THREE.Vector2(19.05, 0.20),
    new THREE.Vector2(20.65, 0.20),
    new THREE.Vector2(20.62, 0.62),
    new THREE.Vector2(20.48, 0.72),
    new THREE.Vector2(19.22, 0.72),
    new THREE.Vector2(19.05, 0.60)
  ];
  const fRing = new THREE.Mesh(new THREE.LatheGeometry(poolWallProfile, 72), curbPBRMat);
  fRing.castShadow = true;
  fRing.receiveShadow = true;
  roadsGroup.add(fRing);

  // Dark wet stone pool basin floor
  const poolFloor = new THREE.Mesh(
    new THREE.CircleGeometry(19.2, 64),
    new THREE.MeshStandardMaterial({ color: 0x162229, roughness: 0.75, metalness: 0.08 })
  );
  poolFloor.rotation.x = -Math.PI / 2;
  poolFloor.position.set(0, 0.26, 0);
  poolFloor.receiveShadow = true;
  roadsGroup.add(poolFloor);

  // Live HDR-safe Reflector water with dual ripples, Fresnel, depth gradient & lamp streaks
  let fWater;
  if (window.SCU_WATER && typeof window.SCU_WATER.createReflectiveWater === "function") {
    fWater = window.SCU_WATER.createReflectiveWater(new THREE.CircleGeometry(19.25, 64), {
      isCircular: true,
      centerXZ: [0, 0],
      radius: 19.25,
      maxReflectDist: 280,
      textureSize: 512,
      tileScale: 0.068,
      normalScale: 0.115,
      deepColor: 0x10212d,
      shallowColor: 0x244252,
      reflectMix: 0.94,
      lampBoost: 1.40
    });
    fWater.rotation.x = -Math.PI / 2;
    fWater.position.set(0, 0.62, 0);
  } else {
    fWater = new THREE.Mesh(new THREE.CircleGeometry(19.25, 64), lakeMat);
    fWater.rotation.x = -Math.PI / 2;
    fWater.position.set(0, 0.62, 0);
  }
  roadsGroup.add(fWater);

  // ---------------------------------------------------------------------------
  // 3. Exact OSM Leisure / Sports / Parks (15 real polygons)
  // ---------------------------------------------------------------------------
  const parkMat = new THREE.MeshStandardMaterial({ color: 0x536644, roughness: 0.94, polygonOffset: true, polygonOffsetFactor: -1 });
  const trackMat = new THREE.MeshStandardMaterial({ color: 0x8c4d41, roughness: 0.88, polygonOffset: true, polygonOffsetFactor: -2 });
  const soccerMat = new THREE.MeshStandardMaterial({ color: 0x45633f, roughness: 0.92, polygonOffset: true, polygonOffsetFactor: -3 });
  const tennisMat = new THREE.MeshStandardMaterial({ color: 0x3e586e, roughness: 0.84, polygonOffset: true, polygonOffsetFactor: -2 });
  const poolMat = (window.SCU_WATER && typeof window.SCU_WATER.createLightweightWaterMaterial === "function")
    ? window.SCU_WATER.createLightweightWaterMaterial({
        deepColor: 0x1d4e5c, shallowColor: 0x357584,
        tileScale: 0.085, normalScale: 0.095, reflectMix: 0.72, lampBoost: 0.9,
        polygonOffsetFactor: -2, polygonOffsetUnits: -2, fixedTint: true
      })
    : new THREE.MeshStandardMaterial({ color: 0x346773, roughness: 0.12, metalness: 0.08, polygonOffset: true, polygonOffsetFactor: -2 });
  const courtMat = new THREE.MeshStandardMaterial({ color: 0x8c5c49, roughness: 0.86, polygonOffset: true, polygonOffsetFactor: -2 });

  for (const lz of D.leisure) {
    if (!lz.pts || lz.pts.length < 3) continue;
    const sh = ptsToShape(lz.pts, []);
    const geo = new THREE.ShapeGeometry(sh);
    geo.rotateX(-Math.PI / 2);
    let mat = parkMat, y = 0.06;
    if (lz.kind === "track") { mat = trackMat; y = 0.19; }
    else if (lz.kind === "soccer") { mat = soccerMat; y = 0.21; }
    else if (lz.kind === "tennis") { mat = tennisMat; y = 0.19; }
    else if (lz.kind === "swimming") { mat = poolMat; y = 0.19; }
    else if (lz.kind === "court") { mat = courtMat; y = 0.19; }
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
      im.position.y = 0.23; im.receiveShadow = true;
      sportsGroup.add(im);
    }
  }

  // ---------------------------------------------------------------------------
  // 3b. Hardscape Aprons (水泥硬化地坪 vs 花岗岩广场 vs 天然草坪) — ONLY 2 merged Draw Calls!
  // ---------------------------------------------------------------------------
  function polygonSignedArea2D(pts) {
    let area = 0;
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length];
      area += a[0] * b[1] - b[0] * a[1];
    }
    return area * 0.5;
  }

  function expandPolygonOutward(pts, dist) {
    if (!pts || pts.length < 3 || !dist) return pts;
    const n = pts.length;
    const area = polygonSignedArea2D(pts);
    // For signedArea > 0 (CCW in XZ), outward normal of (dx, dz) is (dz, -dx); opposite for CW.
    const sign = area >= 0 ? 1 : -1;
    const out = new Array(n);
    for (let i = 0; i < n; i++) {
      const pPrev = pts[(i - 1 + n) % n];
      const pCur = pts[i];
      const pNext = pts[(i + 1) % n];
      let d1x = pCur[0] - pPrev[0], d1z = pCur[1] - pPrev[1];
      let d2x = pNext[0] - pCur[0], d2z = pNext[1] - pCur[1];
      const l1 = Math.hypot(d1x, d1z) || 1;
      const l2 = Math.hypot(d2x, d2z) || 1;
      const n1x = (sign * d1z) / l1, n1z = (-sign * d1x) / l1;
      const n2x = (sign * d2z) / l2, n2z = (-sign * d2x) / l2;
      let mx = n1x + n2x, mz = n1z + n2z;
      const ml = Math.hypot(mx, mz);
      let ox, oz;
      if (ml < 0.001) {
        ox = n1x * dist;
        oz = n1z * dist;
      } else {
        mx /= ml; mz /= ml;
        const denom = Math.max(0.45, mx * n1x + mz * n1z);
        const miterLen = Math.min(dist * 1.6, dist / denom);
        ox = mx * miterLen;
        oz = mz * miterLen;
      }
      out[i] = [pCur[0] + ox, pCur[1] + oz];
    }
    return out;
  }

  function mergeShapesWorldUV(shapes, yElev, uvScale) {
    const posArr = [], normArr = [], uvArr = [];
    for (let si = 0; si < shapes.length; si++) {
      const g = new THREE.ShapeGeometry(shapes[si]);
      g.rotateX(-Math.PI / 2);
      const nonIdx = g.index ? g.toNonIndexed() : g;
      const p = nonIdx.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), z = p.getZ(i);
        posArr.push(x, yElev, z);
        normArr.push(0, 1, 0);
        uvArr.push(x * uvScale, z * uvScale);
      }
      g.dispose();
      if (nonIdx !== g) nonIdx.dispose();
    }
    const merged = new THREE.BufferGeometry();
    merged.setAttribute("position", new THREE.Float32BufferAttribute(posArr, 3));
    merged.setAttribute("normal", new THREE.Float32BufferAttribute(normArr, 3));
    merged.setAttribute("uv", new THREE.Float32BufferAttribute(uvArr, 2));
    return merged;
  }

  const concreteShapes = [];
  const graniteShapes = [];
  const graniteCats = new Set(["teaching", "admin", "dining", "gym"]);

  for (const b of D.buildings) {
    if (!b || !b.outer || b.outer.length < 3 || b.replacedByHero) continue;
    // Skip Teaching 1 cluster buildings whose front cantilevers directly over Mingyuan Lake
    if (b.name && /一教|第一教学/.test(b.name)) continue;
    if (graniteCats.has(b.category)) {
      graniteShapes.push(ptsToShape(expandPolygonOutward(b.outer, 8.5), b.holes || []));
    } else if (b.category === "industrial" || b.category === "lab" || b.category === "hospital") {
      concreteShapes.push(ptsToShape(expandPolygonOutward(b.outer, 7.5), b.holes || []));
    } else {
      // dorm, service, generic — keep interior courtyard holes as lush green lawn!
      concreteShapes.push(ptsToShape(expandPolygonOutward(b.outer, 5.0), b.holes || []));
    }
  }

  // Hard-surface sports courts sit on concrete surrounds instead of floating on grass
  for (const lz of D.leisure) {
    if (!lz.pts || lz.pts.length < 3) continue;
    if (lz.kind === "court" || lz.kind === "tennis" || lz.kind === "swimming") {
      concreteShapes.push(ptsToShape(expandPolygonOutward(lz.pts, 3.5), []));
    }
  }

  // Unified South Gate – Fountain Plaza apron (real entrance at 88.5, 355.0) + Admin – Comprehensive Civic Plaza
  const civicPlazaPts = [
    [150, 210], [250, 210], [250, 265], [150, 265]
  ];
  const southGatePlazaPts = [
    [30, 268], [135, 268], [135, 378], [30, 378]
  ];
  const civicPlazaShape = ptsToShape(civicPlazaPts, []);
  const southGatePlazaShape = ptsToShape(southGatePlazaPts, []);

  const apronConcPBR = window.SCU_PBR ? window.SCU_PBR.getPBRSet("arch_concrete", 1, 1) : null;
  const apronGranPBR = window.SCU_PBR ? window.SCU_PBR.getPBRSet("granite_plaza", 1, 1) : null;

  const concreteApronMat = new THREE.MeshStandardMaterial(apronConcPBR ? {
    map: apronConcPBR.map, normalMap: apronConcPBR.normalMap, normalScale: new THREE.Vector2(0.75, 0.75),
    roughnessMap: apronConcPBR.roughnessMap, aoMap: apronConcPBR.aoMap, aoMapIntensity: 0.55,
    color: 0xa6a39c, roughness: 1.0, metalness: 0.03, envMapIntensity: 1.05,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1
  } : { color: 0xa09d96, roughness: 0.88, polygonOffset: true, polygonOffsetFactor: -1 });

  const graniteApronMat = new THREE.MeshStandardMaterial(apronGranPBR ? {
    map: apronGranPBR.map, normalMap: apronGranPBR.normalMap, normalScale: new THREE.Vector2(0.80, 0.80),
    roughnessMap: apronGranPBR.roughnessMap, aoMap: apronGranPBR.aoMap, aoMapIntensity: 0.58,
    color: 0xb2aea6, roughness: 1.0, metalness: 0.04, envMapIntensity: 1.08,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1
  } : { color: 0xaca8a0, roughness: 0.84, polygonOffset: true, polygonOffsetFactor: -1 });

  if (concreteShapes.length) {
    const concGeo = mergeShapesWorldUV(concreteShapes, 0.044, 0.14);
    const concMesh = new THREE.Mesh(concGeo, concreteApronMat);
    concMesh.receiveShadow = true;
    concMesh.name = "Campus_Concrete_Aprons";
    roadsGroup.add(concMesh);
  }
  if (graniteShapes.length) {
    const granGeo = mergeShapesWorldUV(graniteShapes, 0.046, 0.12);
    const granMesh = new THREE.Mesh(granGeo, graniteApronMat);
    granMesh.receiveShadow = true;
    granMesh.name = "Campus_Granite_Aprons";
    roadsGroup.add(granMesh);
  }
  {
    const civicGeo = mergeShapesWorldUV([civicPlazaShape, southGatePlazaShape], 0.048, 0.12);
    const civicMesh = new THREE.Mesh(civicGeo, graniteApronMat);
    civicMesh.receiveShadow = true;
    civicMesh.name = "Civic_SouthGate_Plaza_Apron";
    roadsGroup.add(civicMesh);
  }

  // ---------------------------------------------------------------------------
  // 4. Exact OSM Road Network (203 ways with hierarchy-driven widths & surfaces)
  // ---------------------------------------------------------------------------
  const asphaltPBR = window.SCU_PBR ? window.SCU_PBR.getPBRSet("asphalt_road", 1, 1) : null;
  const walkPBR = window.SCU_PBR ? window.SCU_PBR.getPBRSet("stone_walkway", 1, 1) : null;
  const makeAsphaltMat = (hex) => new THREE.MeshStandardMaterial(asphaltPBR ? {
    map: asphaltPBR.map, normalMap: asphaltPBR.normalMap, normalScale: new THREE.Vector2(0.95, 0.95),
    roughnessMap: asphaltPBR.roughnessMap, aoMap: asphaltPBR.aoMap, aoMapIntensity: 0.65,
    color: hex, roughness: 1.0, metalness: 0.04, side: THREE.DoubleSide
  } : { color: hex, roughness: 0.82, side: THREE.DoubleSide });
  const makeWalkMat = (hex) => new THREE.MeshStandardMaterial(walkPBR ? {
    map: walkPBR.map, normalMap: walkPBR.normalMap, normalScale: new THREE.Vector2(0.88, 0.88),
    roughnessMap: walkPBR.roughnessMap, aoMap: walkPBR.aoMap, aoMapIntensity: 0.75,
    color: hex, roughness: 1.0, metalness: 0.03, side: THREE.DoubleSide
  } : { color: hex, roughness: 0.86, side: THREE.DoubleSide });

  const roadMats = {
    primary: makeAsphaltMat(0x767b82),
    secondary: makeAsphaltMat(0x7e838a),
    tertiary: makeAsphaltMat(0x888d94),
    residential: makeAsphaltMat(0x90959c),
    unclassified: makeAsphaltMat(0x989da4),
    service: makeAsphaltMat(0xa4a8ae),
    pedestrian: makeWalkMat(0xc4beb3),
    footway: makeWalkMat(0xcac4b8),
    path: makeWalkMat(0xc0baae),
    cycleway: makeWalkMat(0x9c7b70)
  };
  // Distinct muted light gray-beige municipal road style for off-campus streets (Plan B)
  const offCampusRoadMat = new THREE.MeshStandardMaterial({
    color: 0x9fa19e, roughness: 0.92, metalness: 0.0, side: THREE.DoubleSide
  });
  const roadCurbMat = new THREE.MeshStandardMaterial(concPBR ? {
    map: concPBR.map, normalMap: concPBR.normalMap, normalScale: new THREE.Vector2(0.65, 0.65),
    roughnessMap: concPBR.roughnessMap, color: 0x9b968e, roughness: 1.0, metalness: 0.03
  } : { color: 0x8f8a82, roughness: 0.86 });
  const bridgeMat = new THREE.MeshStandardMaterial({ color: 0xb0aea8, roughness: 0.72, side: THREE.DoubleSide });

  function buildRoadRibbon(r) {
    // Skip Long Bridge & Baishi Bridge road segments (handled by migrated LOD3 bridges!)
    if (/长桥/.test(r.name)) return null;
    if (r.id === 487495696) return null;

    const pts = r.pts;
    const hw = r.width * 0.5;
    const y = r.bridge ? 0.62 : (r.cls === "primary" ? 0.19 : (r.cls === "secondary" ? 0.18 : (r.cls === "tertiary" ? 0.17 : (r.cls === "residential" || r.cls === "unclassified" ? 0.16 : 0.15))));
    const positions = [];
    const uvs = [];
    const indices = [];
    let arcLen = 0;
    const tileLen = (r.cls === "pedestrian" || r.cls === "footway" || r.cls === "path") ? 6.0 : 8.5;
    const uSpan = Math.max(0.5, r.width / tileLen);

    for (let i = 0; i < pts.length; i++) {
      if (i > 0) arcLen += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
      const pP = pts[Math.max(0, i - 1)];
      const pN = pts[Math.min(pts.length - 1, i + 1)];
      const dx = pN[0] - pP[0], dz = pN[1] - pP[1];
      const len = Math.hypot(dx, dz) || 1;
      const nx = -dz / len, nz = dx / len;
      positions.push(
        pts[i][0] + nx * hw, y, pts[i][1] + nz * hw,
        pts[i][0] - nx * hw, y, pts[i][1] - nz * hw
      );
      const vCoord = arcLen / tileLen;
      uvs.push(0, vCoord, uSpan, vCoord);
      if (i < pts.length - 1) {
        const b = i * 2;
        indices.push(b, b + 2, b + 1, b + 1, b + 2, b + 3);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    const midPt = pts[Math.floor(pts.length / 2)];
    const isOffCampusRoad = !r.bridge && !isInsideCampus(midPt[0], midPt[1]);
    const m = new THREE.Mesh(geo, r.bridge ? bridgeMat : (isOffCampusRoad ? offCampusRoadMat : (roadMats[r.cls] || roadMats.residential)));
    m.receiveShadow = true;
    if (r.name) {
      const mid = pts[Math.floor(pts.length / 2)];
      m.userData = { info: U.makeInfo(`【实测道路】${r.name}`, `等级: ${r.cls} | 宽度约 ${r.width}m${r.bridge ? " (桥梁)" : ""}。`, mid[0], mid[1], y) };
    }

    // Add 12cm physical chamfered stone curbs along roads & walkways (eliminates floating paper tape!)
    if (!r.bridge && (r.cls === "pedestrian" || r.cls === "footway" || r.cls === "primary" || r.cls === "secondary" || r.cls === "tertiary")) {
      const grp = new THREE.Group();
      grp.add(m);
      const cPos = [];
      const cIdx = [];
      const curbW = 0.24;
      const curbH = 0.13;
      const curbTop = y + curbH * 0.65;
      const curbBot = -0.02;
      [-1, 1].forEach(side => {
        const baseOff = cPos.length / 3;
        for (let i = 0; i < pts.length; i++) {
          const pP = pts[Math.max(0, i - 1)];
          const pN = pts[Math.min(pts.length - 1, i + 1)];
          const dx = pN[0] - pP[0], dz = pN[1] - pP[1];
          const len = Math.hypot(dx, dz) || 1;
          const nx = (-dz / len) * side, nz = (dx / len) * side;
          const xIn = pts[i][0] + nx * hw, zIn = pts[i][1] + nz * hw;
          const xMid = pts[i][0] + nx * (hw + 0.05), zMid = pts[i][1] + nz * (hw + 0.05);
          const xOut = pts[i][0] + nx * (hw + curbW), zOut = pts[i][1] + nz * (hw + curbW);
          // 4-point chamfered curb cross-section per station
          cPos.push(
            xIn, curbBot, zIn,
            xMid, curbTop, zMid,
            xOut - nx * 0.04, curbTop, zOut - nz * 0.04,
            xOut, curbBot, zOut
          );
          if (i < pts.length - 1) {
            const k0 = baseOff + i * 4;
            const k1 = baseOff + (i + 1) * 4;
            cIdx.push(k0 + 0, k1 + 0, k0 + 1, k0 + 1, k1 + 0, k1 + 1);
            cIdx.push(k0 + 1, k1 + 1, k0 + 2, k0 + 2, k1 + 1, k1 + 2);
            cIdx.push(k0 + 2, k1 + 2, k0 + 3, k0 + 3, k1 + 2, k1 + 3);
          }
        }
      });
      const cGeo = new THREE.BufferGeometry();
      cGeo.setAttribute("position", new THREE.Float32BufferAttribute(cPos, 3));
      cGeo.setIndex(cIdx);
      cGeo.computeVertexNormals();
      const cMesh = new THREE.Mesh(cGeo, roadCurbMat);
      cMesh.castShadow = false;
      cMesh.receiveShadow = true;
      grp.add(cMesh);
      return grp;
    }
    return m;
  }

  for (const r of D.roads) {
    const mesh = buildRoadRibbon(r);
    if (mesh) roadsGroup.add(mesh);
  }

  // Round 7: Rounded road junction caps eliminating polyline corner gaps in dorm zones
  const junctionMat = new THREE.MeshStandardMaterial({ color: 0x42474e, roughness: 0.82, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
  const juncGeo = new THREE.CircleGeometry(1, 16);
  juncGeo.rotateX(-Math.PI / 2);
  const juncMap = new Map();
  for (const r of D.roads) {
    if (r.bridge) continue;
    if (r.cls !== "primary" && r.cls !== "secondary" && r.cls !== "tertiary" && r.cls !== "residential") continue;
    [r.pts[0], r.pts[r.pts.length - 1]].forEach(p => {
      const k = `${Math.round(p[0] / 12) * 12},${Math.round(p[1] / 12) * 12}`;
      if (!juncMap.has(k)) juncMap.set(k, { x: p[0], z: p[1], r: r.width * 0.5 + 1.8, n: 0 });
      const e = juncMap.get(k);
      e.n++;
      e.r = Math.max(e.r, r.width * 0.5 + 1.8);
    });
  }
  const juncList = [...juncMap.values()].filter(e => e.n >= 2);
  if (juncList.length) {
    const jDummy = new THREE.Object3D();
    const jIm = new THREE.InstancedMesh(juncGeo, junctionMat, juncList.length);
    jIm.receiveShadow = true;
    juncList.forEach((it, i) => {
      jDummy.position.set(it.x, 0.255, it.z);
      jDummy.rotation.set(0, 0, 0);
      jDummy.scale.set(it.r, 1, it.r);
      jDummy.updateMatrix();
      jIm.setMatrixAt(i, jDummy.matrix);
    });
    jIm.instanceMatrix.needsUpdate = true;
    roadsGroup.add(jIm);
  }

  // Round 7: Continuous 14m warm-stone pedestrian avenue 「i创街 / 西园商业街」 linking dorms to 青春广场
  const iChuangPts = [[-915, 380], [-740, 310], [-610, 224], [-580.2, 201.6]];
  const iChuangPBR = window.SCU_PBR ? window.SCU_PBR.getPBRSet("stone_walkway", 28, 3) : null;
  const iChuangMat = new THREE.MeshStandardMaterial(iChuangPBR ? {
    map: iChuangPBR.map, normalMap: iChuangPBR.normalMap, normalScale: new THREE.Vector2(0.95, 0.95),
    roughnessMap: iChuangPBR.roughnessMap, aoMap: iChuangPBR.aoMap, aoMapIntensity: 0.65,
    color: 0x8f8678, roughness: 1.0, metalness: 0.04, side: THREE.DoubleSide,
    polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3
  } : {
    color: 0x8f8678, roughness: 0.84, side: THREE.DoubleSide,
    polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3
  });
  const iCurbMat = new THREE.MeshStandardMaterial({
    color: 0x6f6558, roughness: 0.86, side: THREE.DoubleSide,
    polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4
  });
  function buildPavedRibbon(pts, halfW, y, mat) {
    const pos = [], idx = [];
    for (let i = 0; i < pts.length; i++) {
      const pP = pts[Math.max(0, i - 1)];
      const pN = pts[Math.min(pts.length - 1, i + 1)];
      const dx = pN[0] - pP[0], dz = pN[1] - pP[1];
      const len = Math.hypot(dx, dz) || 1;
      const nx = -dz / len, nz = dx / len;
      pos.push(
        pts[i][0] + nx * halfW, y, pts[i][1] + nz * halfW,
        pts[i][0] - nx * halfW, y, pts[i][1] - nz * halfW
      );
      if (i < pts.length - 1) {
        const b = i * 2;
        idx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat);
    m.receiveShadow = true;
    return m;
  }
  const icMain = buildPavedRibbon(iChuangPts, 7.0, 0.27, iChuangMat);
  icMain.userData = { info: U.makeInfo("i创街 · 西园商业步行街", "贯通西园 1–9 舍与 10–22 舍的 14m 宽暖石商业大道，直抵青春广场。", -720, 300, 0.3) };
  roadsGroup.add(icMain);
  const icCurb = buildPavedRibbon(iChuangPts, 7.6, 0.258, iCurbMat);
  roadsGroup.add(icCurb);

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

  const hillMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.94, metalness: 0.0 });

  function buildSculptedHill(cx, cz, rx, rz, peakH, rotDeg, label, detail) {
    const seg = 64;
    const geo = new THREE.PlaneGeometry(rx * 2.4, rz * 2.4, seg, seg);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const cTmp = new THREE.Color();
    const cPeak = new THREE.Color(0x32402b);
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
      cTmp.setHex(0x4e5d41).lerp(cPeak, k).convertSRGBToLinear();
      colors[i * 3] = cTmp.r; colors[i * 3 + 1] = cTmp.g; colors[i * 3 + 2] = cTmp.b;
    }
    geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();

    const mesh = new THREE.Mesh(geo, hillMat);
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
  const ginkgoTrees = []; // Dedicated real branching fan-leaf ginkgo trees (no sphere blobs!)
  const leafColors = [0x364d2f, 0x425c38, 0x2c4027, 0x4d663e];
  const ginkgoColors = [0xcaa03b, 0xd6ad48];
  let seed = 20261221;
  const rand = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

  function pushOrganicTree(x, y, z, height, crownR, isGinkgo, forcedIdx) {
    const trunkH = height * (isGinkgo ? 0.62 : 0.58);
    const trunkR = Math.max(0.22, crownR * 0.09);
    trunks.push({ x, y, z, h: trunkH, r: trunkR, whitewash: !!isGinkgo });
    if (isGinkgo && typeof forcedIdx !== "number") {
      // Check if located along the iconic axial canal History Corridor avenue
      const dxC = x - cMidX, dzC = z - cMidZ;
      const proj = dxC * ac.ux + dzC * ac.uz;
      const perp = Math.abs(-dxC * ac.uz + dzC * ac.ux);
      const isAvenue = Math.abs(proj) < 275 && perp < 32;
      ginkgoTrees.push({
        x, z, baseY: y, height, crownR, trunkH, trunkR,
        yaw: rand() * Math.PI * 2,
        isAvenue
      });
      return;
    }
    // 3 overlapping soft organic canopy spheres per non-ginkgo tree
    const baseC = typeof forcedIdx === "number" ? forcedIdx : Math.floor(rand() * 4);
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

  // (d) Round 10: Unified Accurate Clearance (isTreeSpotClear) + Spatial Hash Anti-Overlap
  //     Covers all 7 real OSM parks, Jiang'an River dual banks, Lake rim, avenues & dorm/academic lawns.
  const bBoxes = D.buildings.map(b => [b.cx - b.w * 0.56, b.cx + b.w * 0.56, b.cz - b.d * 0.56, b.cz + b.d * 0.56]);
  // Tight hero plaza / landmark footprints (no bloated 170m blank cutouts!)
  const clearZones = [
    [A.eastGate.cx - 34, A.eastGate.cx + 34, A.eastGate.cz - 24, A.eastGate.cz + 24],
    [214 - 30, 214 + 30, 294 - 22, 294 + 22], // South Gate
    [569 - 14, 569 + 14, -431 - 14, -431 + 14], // Motto Stone
    [-565 - 26, -565 + 26, -145 - 26, -145 + 26] // Baishi Bridge
  ];
  const sportsNonParks = D.leisure.filter(l => l.kind !== "park" && l.pts && l.pts.length >= 3);
  const sportsBoxes = sportsNonParks.map(l => [
    Math.min(...l.pts.map(p => p[0])), Math.max(...l.pts.map(p => p[0])),
    Math.min(...l.pts.map(p => p[1])), Math.max(...l.pts.map(p => p[1]))
  ]);
  const treeRoads = D.roads
    .filter(r => !r.bridge && (r.cls === "primary" || r.cls === "secondary" || r.cls === "tertiary" || r.cls === "residential" || r.cls === "unclassified" || r.cls === "pedestrian"))
    .map(r => {
      const xs = r.pts.map(p => p[0]), zs = r.pts.map(p => p[1]);
      const margin = r.width * 0.5 + 3.0;
      return { pts: r.pts, margin, minX: Math.min(...xs) - margin, maxX: Math.max(...xs) + margin, minZ: Math.min(...zs) - margin, maxZ: Math.max(...zs) + margin };
    });
  const LB_START = [-71.74, 81.33];
  const LB_END = [-432.32, 172.31];
  const ICHUANG_PTS = [[-915, 380], [-740, 310], [-610, 224], [-580.2, 201.6]];
  function nearLongBridgeCorridor(wx, wz, halfW) {
    return segDist2D(wx, wz, LB_START[0], LB_START[1], LB_END[0], LB_END[1]) < halfW;
  }
  function nearIChuangCorridor(wx, wz, halfW) {
    for (let i = 0; i < ICHUANG_PTS.length - 1; i++) {
      if (segDist2D(wx, wz, ICHUANG_PTS[i][0], ICHUANG_PTS[i][1], ICHUANG_PTS[i + 1][0], ICHUANG_PTS[i + 1][1]) < halfW) return true;
    }
    return false;
  }
  const waterBoxes = D.waterPolygons.map(w => ({
    w,
    minX: Math.min(...w.outer.map(p => p[0])), maxX: Math.max(...w.outer.map(p => p[0])),
    minZ: Math.min(...w.outer.map(p => p[1])), maxZ: Math.max(...w.outer.map(p => p[1]))
  }));
  function inAnyWater(wx, wz) {
    for (let i = 0; i < waterBoxes.length; i++) {
      const wb = waterBoxes[i];
      if (wx < wb.minX || wx > wb.maxX || wz < wb.minZ || wz > wb.maxZ) continue;
      const w = wb.w;
      const inO = ptInPoly2D(wx, wz, w.outer);
      const inH = (w.holes || []).some(h => ptInPoly2D(wx, wz, h));
      if (inO && !inH) return true;
    }
    return false;
  }
  function hitBuildingOrPlaza(wx, wz) {
    for (let i = 0; i < bBoxes.length; i++) {
      const bb = bBoxes[i];
      if (wx > bb[0] && wx < bb[1] && wz > bb[2] && wz < bb[3]) return true;
    }
    for (let i = 0; i < clearZones.length; i++) {
      const cz = clearZones[i];
      if (wx > cz[0] && wx < cz[1] && wz > cz[2] && wz < cz[3]) return true;
    }
    if (wx > -192 && wx < -170 && wz > -34 && wz < -10) return true; // boardwalk entrance
    if (nearLongBridgeCorridor(wx, wz, 14.5)) return true; // Long Bridge deck
    if (Math.hypot(wx + 158, wz - 146) < 34) return true; // Waterfront Aud
    if (Math.hypot(wx + 95.81, wz + 56.61) < 54) return true; // Library core
    if (Math.hypot(wx + 514.06, wz - 24.63) < 48) return true; // Art College core
    if (Math.hypot(wx - 660, wz + 335) < 46) return true; // 55m Interdisciplinary core
    if (Math.hypot(wx + 539.9, wz - 171.2) < 55) return true; // Youth Plaza center
    if (Math.hypot(wx - 222, wz - 174) < 50) return true; // Comprehensive B/C core
    if (Math.hypot(wx - 0, wz - 0) < 38) return true; // Knowledge Plaza fountain
    return false;
  }
  function hitSportsOrRoad(wx, wz) {
    for (let i = 0; i < sportsBoxes.length; i++) {
      const sb = sportsBoxes[i];
      if (wx < sb[0] || wx > sb[1] || wz < sb[2] || wz > sb[3]) continue;
      if (ptInPoly2D(wx, wz, sportsNonParks[i].pts)) return true;
    }
    if (nearIChuangCorridor(wx, wz, 10.0)) return true;
    for (let i = 0; i < treeRoads.length; i++) {
      const rd = treeRoads[i];
      if (wx < rd.minX || wx > rd.maxX || wz < rd.minZ || wz > rd.maxZ) continue;
      const m2 = rd.margin * rd.margin;
      for (let j = 0; j < rd.pts.length - 1; j++) {
        const a = rd.pts[j], b = rd.pts[j + 1];
        const dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz;
        const t = l2 > 1e-6 ? Math.max(0, Math.min(1, ((wx - a[0]) * dx + (wz - a[1]) * dz) / l2)) : 0;
        const px = a[0] + t * dx - wx, pz = a[1] + t * dz - wz;
        if (px * px + pz * pz < m2) return true;
      }
    }
    return false;
  }

  // 9m spatial hash grid preventing trunk clumping while allowing fluffy overlapping canopies
  const treeGrid = new Map();
  const TREE_CELL = 9.0;
  const MAX_TOTAL_TREES = 4650;
  trunks.forEach(t => {
    const k = `${Math.floor(t.x / TREE_CELL)},${Math.floor(t.z / TREE_CELL)}`;
    let arr = treeGrid.get(k);
    if (!arr) { arr = []; treeGrid.set(k, arr); }
    arr.push([t.x, t.z]);
  });
  function isTreeSpotClear(wx, wz, minSpacing, skipRoadCheck) {
    if (trunks.length >= MAX_TOTAL_TREES) return false;
    if (!isInsideCampus(wx, wz)) return false;
    if (inAnyWater(wx, wz) || hitBuildingOrPlaza(wx, wz)) return false;
    if (!skipRoadCheck && hitSportsOrRoad(wx, wz)) return false;
    const cx = Math.floor(wx / TREE_CELL), cz = Math.floor(wz / TREE_CELL);
    const ms2 = minSpacing * minSpacing;
    const reach = Math.ceil(minSpacing / TREE_CELL);
    for (let dx = -reach; dx <= reach; dx++) {
      for (let dz = -reach; dz <= reach; dz++) {
        const arr = treeGrid.get(`${cx + dx},${cz + dz}`);
        if (!arr) continue;
        for (let i = 0; i < arr.length; i++) {
          const p = arr[i];
          if ((p[0] - wx) * (p[0] - wx) + (p[1] - wz) * (p[1] - wz) < ms2) return false;
        }
      }
    }
    return true;
  }
  function addHashedTree(wx, wy, wz, height, crownR, isGinkgo, forcedIdx, minSpacing, skipRoadCheck) {
    if (!isTreeSpotClear(wx, wz, minSpacing, skipRoadCheck)) return false;
    pushOrganicTree(wx, wy, wz, height, crownR, isGinkgo, forcedIdx);
    const k = `${Math.floor(wx / TREE_CELL)},${Math.floor(wz / TREE_CELL)}`;
    let arr = treeGrid.get(k);
    if (!arr) { arr = []; treeGrid.set(k, arr); }
    arr.push([wx, wz]);
    return true;
  }

  // (d1) All 7 real OSM `park` forest polygons (>500,000 m²!) planted via jittered forest grid
  const parkForestCounts = {};
  const osmParks = D.leisure.filter(l => l.kind === "park" && l.pts && l.pts.length >= 3);
  for (const park of osmParks) {
    const minX = Math.min(...park.pts.map(p => p[0])), maxX = Math.max(...park.pts.map(p => p[0]));
    const minZ = Math.min(...park.pts.map(p => p[1])), maxZ = Math.max(...park.pts.map(p => p[1]));
    let count = 0;
    const step = 12.8;
    for (let gx = minX + 4; gx <= maxX - 4; gx += step) {
      for (let gz = minZ + 4; gz <= maxZ - 4; gz += step) {
        const px = gx + (rand() - 0.5) * 8.4;
        const pz = gz + (rand() - 0.5) * 8.4;
        if (!ptInPoly2D(px, pz, park.pts)) continue;
        const roll = rand();
        const isGinkgo = roll > 0.88;
        const forcedIdx = roll > 0.78 && roll <= 0.88 ? 3 : undefined;
        if (addHashedTree(px, 0.05, pz, 8.2 + rand() * 7.0, 3.8 + rand() * 2.9, isGinkgo, forcedIdx, 7.6, false)) {
          count++;
        }
      }
    }
    parkForestCounts[park.id] = count;
  }

  // (d2) Jiang'an River dual banks & Mingyuan Lake outer green corridor (~18m spacing)
  for (const w of D.waterPolygons) {
    if (w.kind !== "river" && w.kind !== "lake") continue;
    const pts = w.outer;
    let distAcc = 0;
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length];
      const dx = b[0] - a[0], dz = b[1] - a[1];
      const segLen = Math.hypot(dx, dz);
      if (segLen < 0.5) continue;
      distAcc += segLen;
      if (distAcc < 18) continue;
      distAcc = 0;
      const nx = -dz / segLen, nz = dx / segLen;
      const off = 6.5 + rand() * 14.5;
      let tx = a[0] + nx * off, tz = a[1] + nz * off;
      if (inAnyWater(tx, tz)) {
        tx = a[0] - nx * off; tz = a[1] - nz * off;
      }
      if (inAnyWater(tx, tz)) continue;
      addHashedTree(tx, 0.05, tz, 8.5 + rand() * 5.8, 3.8 + rand() * 2.4, rand() > 0.88, rand() > 0.84 ? 3 : undefined, 8.0, false);
    }
  }

  // (d3) Tree-lined avenues every ~24m along primary/secondary/tertiary roads (fixed short-segment accumulator!)
  for (const r of D.roads) {
    if (r.bridge) continue;
    if (r.cls !== "primary" && r.cls !== "secondary" && r.cls !== "tertiary") continue;
    if (/长桥/.test(r.name || "") || r.id === 487495696) continue;
    const off = r.width * 0.5 + 3.8;
    let acc = 10;
    for (let i = 0; i < r.pts.length - 1; i++) {
      const a = r.pts[i], b = r.pts[i + 1];
      const dx = b[0] - a[0], dz = b[1] - a[1];
      const segLen = Math.hypot(dx, dz);
      if (segLen < 0.5) continue;
      const nx = -dz / segLen, nz = dx / segLen;
      let d = acc;
      while (d < segLen) {
        const t = Math.max(0, d / segLen);
        [-1, 1].forEach(side => {
          const tx = a[0] + dx * t + nx * off * side;
          const tz = a[1] + dz * t + nz * off * side;
          addHashedTree(tx, 0.05, tz, 9.0 + rand() * 4.0, 3.6 + rand() * 1.5, r.cls === "primary" && rand() > 0.52, undefined, 10.0, true);
        });
        d += 24;
      }
      acc = d - segLen;
    }
  }

  // (d4) Open dorm courtyards, academic lawns & campus perimeter shelter belts
  for (let i = 0; i < 2400; i++) {
    const px = -1080 + rand() * 2040;
    const pz = -980 + rand() * 1840;
    addHashedTree(px, 0.05, pz, 8.2 + rand() * 6.0, 3.6 + rand() * 2.5, rand() > 0.84, rand() > 0.88 ? 3 : undefined, 11.2, false);
  }

  // (d5) Dense Friendship Forest Island (holes[0]: 58+ tall trees) & West Lake Island (holes[1]: 38+ trees)
  const lakeRef = D.waterPolygons.find(w => w.kind === "lake");
  const islandTreeSpecs = [
    { hIdx: 0, target: 58, minH: 9.2, maxH: 15.2 },
    { hIdx: 1, target: 38, minH: 8.6, maxH: 14.2 }
  ];
  if (lakeRef && lakeRef.holes) {
    islandTreeSpecs.forEach(spec => {
      const hole = lakeRef.holes[spec.hIdx];
      if (!hole || hole.length < 3) return;
      const minX = Math.min(...hole.map(p => p[0])), maxX = Math.max(...hole.map(p => p[0]));
      const minZ = Math.min(...hole.map(p => p[1])), maxZ = Math.max(...hole.map(p => p[1]));
      let added = 0, tries = 0;
      while (added < spec.target && tries < spec.target * 25) {
        tries++;
        const px = minX + rand() * (maxX - minX);
        const pz = minZ + rand() * (maxZ - minZ);
        if (!ptInPoly2D(px, pz, hole)) continue;
        if (polyEdgeDist2D(px, pz, hole) < 1.8) continue;
        if (addHashedTree(px, 0.05, pz, spec.minH + rand() * (spec.maxH - spec.minH), 3.8 + rand() * 2.2, rand() > 0.84, rand() > 0.86 ? 3 : undefined, 6.2, true)) {
          added++;
        }
      }
    });
  }

  // (d6) Lush shoreline framing around Long Bridge east & west ends (exact 14.5m bridge corridor kept clear)
  [[-76, 82, 26], [-428, 172, 28]].forEach(([ex, ez, rad]) => {
    let added = 0, tries = 0;
    while (added < 10 && tries < 180) {
      tries++;
      const a = rand() * Math.PI * 2;
      const r = 15 + rand() * rad;
      const px = ex + Math.cos(a) * r;
      const pz = ez + Math.sin(a) * r;
      if (addHashedTree(px, 0.05, pz, 8.8 + rand() * 4.5, 3.8 + rand() * 1.8, false, rand() > 0.78 ? 3 : undefined, 7.5, false)) {
        added++;
      }
    }
  });

  // (e) Signature weeping crabapple / late cherry clusters (cIdx=3 -> pink in spring!)
  const crabappleZones = [
    { cx: -6, cz: -75, rx: 22, rz: 28, n: 8 },      // Mingyuan Lake east bank
    { cx: -815, cz: 165, rx: 32, rz: 24, n: 6 },    // West Dorm 15 舍
    { cx: -610, cz: 338, rx: 30, rz: 22, n: 6 }     // West Dorm 9 舍
  ];
  crabappleZones.forEach(z => {
    let added = 0, tries = 0;
    while (added < z.n && tries < z.n * 10) {
      tries++;
      const px = z.cx + (rand() - 0.5) * z.rx * 2;
      const pz = z.cz + (rand() - 0.5) * z.rz * 2;
      if (inAnyWater(px, pz)) continue;
      if (bBoxes.some(bb => px > bb[0] && px < bb[1] && pz > bb[2] && pz < bb[3])) continue;
      pushOrganicTree(px, 0.05, pz, 7.6 + rand() * 3.0, 3.6 + rand() * 1.4, false, 3);
      added++;
    }
  });

  // (f) Purple-leaf plum (紫叶李) accents around Admin & Lab buildings
  const plumCanopies = [];
  const plumZones = [
    { cx: 182.7, cz: 236.0, rx: 40, rz: 36, n: 5 },   // 行政楼
    { cx: 81.9, cz: -166.3, rx: 112, rz: 96, n: 5 },  // 第二基础教学实验楼 perimeter
    { cx: 373.3, cz: 55.2, rx: 132, rz: 112, n: 5 }   // 实验大楼 perimeter
  ];
  plumZones.forEach(z => {
    let added = 0, tries = 0;
    while (added < z.n && tries < z.n * 18) {
      tries++;
      const ang = rand() * Math.PI * 2;
      const px = z.cx + Math.cos(ang) * z.rx;
      const pz = z.cz + Math.sin(ang) * z.rz;
      if (inAnyWater(px, pz)) continue;
      if (bBoxes.some(bb => px > bb[0] && px < bb[1] && pz > bb[2] && pz < bb[3])) continue;
      const h = 6.8 + rand() * 2.4, cr = 2.9 + rand() * 1.0;
      trunks.push({ x: px, y: 0.05, z: pz, h: h * 0.56, r: Math.max(0.20, cr * 0.09), whitewash: false });
      plumCanopies.push({ x: px, y: 0.05 + h * 0.68, z: pz, r: cr, sy: 0.80 });
      plumCanopies.push({ x: px + (rand() - 0.5) * cr * 0.65, y: 0.05 + h * 0.58, z: pz + (rand() - 0.5) * cr * 0.65, r: cr * 0.72, sy: 0.78 });
      added++;
    }
  });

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

  // Iconic SCU ginkgo trunk anti-pest whitewash sleeves (0..1.35m)
  const wwTrunks = trunks.filter(t => t.whitewash);
  if (wwTrunks.length) {
    const wwMat = new THREE.MeshStandardMaterial({ color: 0xc8c5be, roughness: 0.92, metalness: 0.0 });
    const wwIm = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.95, 1.06, 1.35, 7), wwMat, wwTrunks.length);
    wwIm.castShadow = true; wwIm.receiveShadow = true;
    wwTrunks.forEach((t, i) => {
      dummy.position.set(t.x, t.y + 0.675, t.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(t.r * 1.06, 1, t.r * 1.06);
      dummy.updateMatrix();
      wwIm.setMatrixAt(i, dummy.matrix);
    });
    wwIm.instanceMatrix.needsUpdate = true;
    treesGroup.add(wwIm);
  }

  // Round 12: High-res neutral-bright 512x512 broadleaf (camphor/pittosporum) & blossom (cherry/crabapple) sprays
  function drawOvateLeaf(ctx, cx, cy, len, wid, rot, shade) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);
    const vBase = Math.round(212 * shade);
    const vHi = Math.min(255, Math.round(248 * shade));
    const g = ctx.createLinearGradient(0, len * 0.5, 0, -len * 0.5);
    g.addColorStop(0.0, `rgb(${Math.round(vBase * 0.88)},${Math.round(vBase * 0.90)},${Math.round(vBase * 0.86)})`);
    g.addColorStop(0.55, `rgb(${vHi},${vHi},${Math.round(vHi * 0.97)})`);
    g.addColorStop(1.0, `rgb(${Math.round(vBase * 0.96)},${Math.round(vBase * 0.96)},${Math.round(vBase * 0.92)})`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(0, len * 0.5);
    ctx.quadraticCurveTo(wid * 0.72, len * 0.08, 0, -len * 0.52);
    ctx.quadraticCurveTo(-wid * 0.72, len * 0.08, 0, len * 0.5);
    ctx.closePath();
    ctx.fill();
    // Midrib vein
    ctx.strokeStyle = `rgba(116, 120, 110, 0.36)`;
    ctx.lineWidth = Math.max(1.0, wid * 0.04);
    ctx.beginPath();
    ctx.moveTo(0, len * 0.44);
    ctx.lineTo(0, -len * 0.42);
    ctx.stroke();
    ctx.restore();
  }

  function makeBroadleafSprayTex() {
    const sz = 512;
    const c = document.createElement("canvas");
    c.width = sz; c.height = sz;
    const ctx = c.getContext("2d");
    ctx.clearRect(0, 0, sz, sz);
    // Fine branching twigs holding the dense micro-leaf canopy
    ctx.strokeStyle = "rgba(108, 96, 80, 0.85)";
    ctx.lineWidth = 3.5;
    for (let t = 0; t < 5; t++) {
      const a = (t / 5) * Math.PI * 2 + 0.3;
      ctx.beginPath();
      ctx.moveTo(sz * 0.5, sz * 0.55);
      ctx.quadraticCurveTo(sz * 0.5 + Math.cos(a) * 85, sz * 0.5 + Math.sin(a) * 85, sz * 0.5 + Math.cos(a) * 185, sz * 0.5 + Math.sin(a) * 185);
      ctx.stroke();
    }
    let bs = 9187;
    const br = () => { bs = (bs * 16807) % 2147483647; return (bs - 1) / 2147483646; };
    // 310 fine realistic pointed-ovate camphor/pittosporum leaves (~3.5x smaller!)
    for (let i = 0; i < 310; i++) {
      const a = br() * Math.PI * 2;
      const dist = Math.pow(br(), 0.58) * 195;
      const lx = sz * 0.5 + Math.cos(a) * dist;
      const ly = sz * 0.5 + Math.sin(a) * dist;
      const len = 24 + br() * 16;
      const wid = len * (0.46 + br() * 0.16);
      const rot = a + Math.PI * 0.5 + (br() - 0.5) * 1.6;
      const shade = 0.72 + br() * 0.34;
      drawOvateLeaf(ctx, lx, ly, len, wid, rot, shade);
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  }

  function makeBlossomSprayTex() {
    const sz = 512;
    const c = document.createElement("canvas");
    c.width = sz; c.height = sz;
    const ctx = c.getContext("2d");
    ctx.clearRect(0, 0, sz, sz);
    let bs = 6151;
    const br = () => { bs = (bs * 16807) % 2147483647; return (bs - 1) / 2147483646; };
    // 64 dainty tender leaf backing accents
    for (let i = 0; i < 64; i++) {
      const a = br() * Math.PI * 2;
      const d = Math.pow(br(), 0.62) * 188;
      drawOvateLeaf(ctx, sz * 0.5 + Math.cos(a) * d, sz * 0.5 + Math.sin(a) * d, 22 + br() * 12, 11 + br() * 6, a + (br() - 0.5), 0.74 + br() * 0.22);
    }
    // 210 dainty 5-petal sakura / crabapple blossom clusters (~3x smaller!)
    for (let i = 0; i < 210; i++) {
      const a = br() * Math.PI * 2;
      const d = Math.pow(br(), 0.58) * 194;
      const fx = sz * 0.5 + Math.cos(a) * d;
      const fy = sz * 0.5 + Math.sin(a) * d;
      const fr = 8 + br() * 6;
      const shade = 0.84 + br() * 0.18;
      const v = Math.min(255, Math.round(250 * shade));
      const baseRot = br() * Math.PI * 2;
      for (let p = 0; p < 5; p++) {
        const pa = baseRot + (p / 5) * Math.PI * 2;
        ctx.save();
        ctx.translate(fx + Math.cos(pa) * fr * 0.55, fy + Math.sin(pa) * fr * 0.55);
        ctx.rotate(pa);
        ctx.fillStyle = `rgb(${v},${Math.round(v * 0.96)},${Math.round(v * 0.96)})`;
        ctx.beginPath();
        ctx.moveTo(-fr * 0.25, 0);
        ctx.quadraticCurveTo(0, fr * 0.45, fr * 0.52, 0);
        ctx.quadraticCurveTo(0, -fr * 0.45, -fr * 0.25, 0);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      ctx.fillStyle = `rgba(176, 158, 142, 0.76)`;
      ctx.beginPath();
      ctx.moveTo(fx + fr * 0.18, fy);
      ctx.lineTo(fx, fy + fr * 0.18);
      ctx.lineTo(fx - fr * 0.18, fy);
      ctx.lineTo(fx, fy - fr * 0.18);
      ctx.closePath();
      ctx.fill();
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  }

  // Volumetric 3-card intersecting arched broadleaf spray (18 triangles total, full from side & top-down!)
  function makeBroadleafSprayGeo() {
    const pos = [], uvs = [], idx = [];
    const addQuadCard = (yaw, tiltX, bow, w, h, yOff) => {
      const b = pos.length / 3;
      const ca = Math.cos(yaw), sa = Math.sin(yaw);
      const ct = Math.cos(tiltX), st = Math.sin(tiltX);
      // 2x1 gently arched card (2 quads = 4 tris, wait: 3 cards x 6 tris = 18 tris!)
      const cols = 1, rows = 1;
      for (let r = 0; r <= rows; r++) {
        const v = r / rows;
        const ly = (v - 0.5) * h * 2.0;
        for (let c = 0; c <= cols; c++) {
          const u = c / cols;
          const lx = (u - 0.5) * w * 2.0;
          const lz = bow * (1.0 - Math.abs(u - 0.5) * 1.6);
          const rx = lx;
          const ry = ly * ct - lz * st + yOff;
          const rz = ly * st + lz * ct;
          pos.push(rx * ca + rz * sa, ry, -rx * sa + rz * ca);
          uvs.push(u, v);
        }
      }
      idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
    };
    // 2 crossed upright-tilted arched sprays + 1 gently tilted horizontal crown cap (6 tris? Let's make 18 tris for arched curvature!)
    const addArched3x2 = (yaw, tiltX, bow, w, h, yOff) => {
      const b = pos.length / 3;
      const ca = Math.cos(yaw), sa = Math.sin(yaw);
      const ct = Math.cos(tiltX), st = Math.sin(tiltX);
      const verts = [
        [-w, -h, 0], [0, -h, bow], [w, -h, 0],
        [-w,  h, 0], [0,  h, bow * 0.8], [w,  h, 0]
      ];
      const uv = [[0, 0], [0.5, 0], [1, 0], [0, 1], [0.5, 1], [1, 1]];
      for (let i = 0; i < 6; i++) {
        const [lx, ly, lz] = verts[i];
        const ry = ly * ct - lz * st + yOff;
        const rz = ly * st + lz * ct;
        pos.push(lx * ca + rz * sa, ry, -lx * sa + rz * ca);
        uvs.push(uv[i][0], uv[i][1]);
      }
      idx.push(b, b + 1, b + 3, b + 1, b + 4, b + 3, b + 1, b + 2, b + 4, b + 2, b + 5, b + 4);
    };
    addArched3x2(0.0, 0.22, 0.28, 1.0, 0.88, 0.0);
    addArched3x2(Math.PI * 0.52, -0.18, 0.28, 1.0, 0.88, 0.0);
    // Slightly domed top crown cap for rich aerial/top-down silhouette (6 tris -> total 14 tris, super lean!)
    addQuadCard(0.45, Math.PI * 0.44, 0.24, 1.02, 1.02, 0.22);
    addQuadCard(Math.PI * 0.5 + 0.45, -Math.PI * 0.44, 0.24, 1.02, 1.02, 0.16);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    return geo;
  }

  const broadleafSprayTex = makeBroadleafSprayTex();
  const blossomSprayTex = makeBlossomSprayTex();
  const broadleafSprayGeo = makeBroadleafSprayGeo();

  // Dedicated purple-leaf plum canopy InstancedMesh (upgraded to broadleaf alpha-tested sprays!)
  const plumMat = new THREE.MeshStandardMaterial({
    map: broadleafSprayTex, color: 0x6b2f3d, alphaTest: 0.30,
    side: THREE.DoubleSide, roughness: 0.74, metalness: 0.02
  });
  if (plumCanopies.length) {
    const plumIm = new THREE.InstancedMesh(broadleafSprayGeo, plumMat, plumCanopies.length);
    plumIm.castShadow = true; plumIm.receiveShadow = true;
    plumCanopies.forEach((it, i) => {
      const s = it.r * 1.12;
      dummy.position.set(it.x, it.y, it.z);
      dummy.rotation.set(((i * 37) % 10 - 5) * 0.03, i * 1.3, ((i * 23) % 10 - 5) * 0.03);
      dummy.scale.set(s, s * it.sy, s);
      dummy.updateMatrix();
      plumIm.setMatrixAt(i, dummy.matrix);
    });
    plumIm.instanceMatrix.needsUpdate = true;
    treesGroup.add(plumIm);
  }

  const paletteHex = leafColors;
  const leafMats = [];
  const canopyIms = [];
  paletteHex.forEach((hex, cIdx) => {
    const sub = canopies.filter(c => c.cIdx === cIdx);
    const kind = cIdx === 3 ? "cherry" : "foliage";
    const lMat = new THREE.MeshStandardMaterial({
      map: kind === "cherry" ? blossomSprayTex : broadleafSprayTex,
      color: hex,
      alphaTest: 0.30,
      side: THREE.DoubleSide,
      roughness: 0.74,
      metalness: 0.02
    });
    leafMats.push({ mat: lMat, kind, idx: cIdx });
    if (!sub.length) return;
    const im = new THREE.InstancedMesh(broadleafSprayGeo, lMat, sub.length);
    im.castShadow = true;
    im.receiveShadow = true;
    sub.forEach((it, i) => {
      const s = it.r * 1.12;
      dummy.position.set(it.x, it.y, it.z);
      dummy.rotation.set(((i * 31) % 10 - 5) * 0.03, i * 1.1, ((i * 19) % 10 - 5) * 0.03);
      dummy.scale.set(s, s * it.sy, s);
      dummy.updateMatrix();
      im.setMatrixAt(i, dummy.matrix);
    });
    im.instanceMatrix.needsUpdate = true;
    treesGroup.add(im);
    canopyIms.push({ im, items: sub, kind, baseMult: 1.12 });
  });

  // ---------------------------------------------------------------------------
  // 6b. Round 11: Real Bilobed Fan-Shaped Ginkgo Trees (branch skeleton,
  //     high-res alpha-tested fan-leaf spray clusters, 550 shedding 3D leaves
  //     & 1,400+ golden leaf carpet — ZERO sphere blobs!)
  // ---------------------------------------------------------------------------
  function drawBilobedFanLeaf(ctx, cx, cy, size, rot, shade) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);
    // Petiole stem (soft warm ochre)
    ctx.strokeStyle = `rgb(${Math.round(176 * shade)},${Math.round(162 * shade)},${Math.round(126 * shade)})`;
    ctx.lineWidth = Math.max(1.2, size * 0.06);
    ctx.beginPath();
    ctx.moveTo(0, size * 0.38);
    ctx.lineTo(0, 0);
    ctx.stroke();

    // Neutral luminous bilobed fan silhouette (multiplied cleanly by pure-gold sprayMat.color per season)
    const r = size;
    const baseV = Math.min(255, Math.round(244 * shade));
    const hiV = Math.min(255, Math.round(255 * shade));
    const g = ctx.createRadialGradient(0, -r * 0.08, r * 0.06, 0, -r * 0.15, r * 1.05);
    g.addColorStop(0.0, `rgb(${Math.min(255, Math.round(baseV * 0.96))},${Math.min(255, Math.round(baseV * 0.95))},${Math.min(255, Math.round(baseV * 0.91))})`);
    g.addColorStop(0.62, `rgb(${hiV},${hiV},${Math.min(255, Math.round(hiV * 0.98))})`);
    g.addColorStop(1.0, `rgb(${Math.min(255, Math.round(baseV * 0.98))},${Math.min(255, Math.round(baseV * 0.97))},${Math.min(255, Math.round(baseV * 0.94))})`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    // Left half of fan arc with wavy scalloped outer edge
    const steps = 6;
    for (let i = 0; i <= steps; i++) {
      const a = -Math.PI * 0.84 + (i / steps) * (Math.PI * 0.30);
      const wave = 1.0 + Math.sin(i * 2.1) * 0.045;
      ctx.lineTo(Math.cos(a) * r * wave, Math.sin(a) * r * wave);
    }
    // Iconic central V-shaped bilobed notch
    ctx.lineTo(0, -r * 0.54);
    // Right half of fan arc with wavy scalloped outer edge
    for (let i = 0; i <= steps; i++) {
      const a = -Math.PI * 0.46 + (i / steps) * (Math.PI * 0.30);
      const wave = 1.0 + Math.sin(i * 2.1 + 0.8) * 0.045;
      ctx.lineTo(Math.cos(a) * r * wave, Math.sin(a) * r * wave);
    }
    ctx.closePath();
    ctx.fill();

    // Dichotomous radiating veins (soft warm ochre, sunlit translucent look)
    ctx.strokeStyle = `rgba(185, 165, 118, 0.28)`;
    ctx.lineWidth = Math.max(0.8, size * 0.025);
    for (let v = 0; v < 9; v++) {
      const a = -Math.PI * 0.80 + (v / 8) * (Math.PI * 0.60);
      if (Math.abs(a + Math.PI * 0.5) < 0.05) continue;
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.04);
      ctx.lineTo(Math.cos(a) * r * 0.88, Math.sin(a) * r * 0.88);
      ctx.stroke();
    }
    ctx.restore();
  }

  function makeGinkgoSprayTex() {
    const sz = 512;
    const c = document.createElement("canvas");
    c.width = sz; c.height = sz;
    const ctx = c.getContext("2d");
    ctx.clearRect(0, 0, sz, sz);
    // Fine branching woody twig skeleton (warm lightened tone so foliage never reads muddy)
    ctx.strokeStyle = "rgba(138, 120, 92, 0.78)";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(sz * 0.5, sz * 0.92);
    ctx.quadraticCurveTo(sz * 0.48, sz * 0.52, sz * 0.51, sz * 0.12);
    ctx.stroke();
    ctx.lineWidth = 2.4;
    const twigs = [
      [0.50, 0.76, 0.24, 0.62], [0.50, 0.72, 0.78, 0.58],
      [0.49, 0.54, 0.18, 0.40], [0.50, 0.52, 0.82, 0.38],
      [0.50, 0.34, 0.28, 0.22], [0.50, 0.32, 0.74, 0.20]
    ];
    twigs.forEach(([x0, y0, x1, y1]) => {
      ctx.beginPath();
      ctx.moveTo(sz * x0, sz * y0);
      ctx.quadraticCurveTo(sz * ((x0 + x1) * 0.5), sz * (y0 - 0.04), sz * x1, sz * y1);
      ctx.stroke();
    });
    // 310 delicate real-scale bilobed fan-shaped ginkgo leaves (lSize=14..23px, ~3.8x smaller!)
    let ls = 7731;
    const lr = () => { ls = (ls * 16807) % 2147483647; return (ls - 1) / 2147483646; };
    for (let i = 0; i < 310; i++) {
      const t = lr();
      const spread = (1.0 - Math.abs(t - 0.50) * 1.45) * 176 + 38;
      const side = (lr() * 2 - 1) * spread;
      const lx = sz * 0.5 + side;
      const ly = sz * (0.10 + t * 0.78) + (lr() - 0.5) * 20;
      const lSize = 14 + lr() * 9;
      const rot = (side / 190) * 0.95 + (lr() - 0.5) * 0.9;
      const shade = 0.88 + lr() * 0.14;
      drawBilobedFanLeaf(ctx, lx, ly, lSize, rot, shade);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  }

  function makeSingleGinkgoLeafTex() {
    const sz = 128;
    const c = document.createElement("canvas");
    c.width = sz; c.height = sz;
    const ctx = c.getContext("2d");
    ctx.clearRect(0, 0, sz, sz);
    drawBilobedFanLeaf(ctx, sz * 0.5, sz * 0.68, sz * 0.58, 0, 1.0);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  }

  // Gently arched 3-card intersecting spray cluster (full volume from side, front & top-down!)
  function makeGinkgoSprayGeo() {
    const pos = [], uvs = [], idx = [];
    const addCard = (yaw, tiltX, arch) => {
      const b = pos.length / 3;
      const ca = Math.cos(yaw), sa = Math.sin(yaw);
      const ct = Math.cos(tiltX), st = Math.sin(tiltX);
      const w = 1.05, h = 1.05;
      const cols = 2, rows = 2;
      for (let r = 0; r <= rows; r++) {
        const v = r / rows;
        const ly = (v - 0.15) * h * 1.15;
        const zBow = Math.sin(v * Math.PI) * arch;
        for (let c = 0; c <= cols; c++) {
          const u = c / cols;
          const lx = (u - 0.5) * w * 2.0;
          const rx = lx;
          const ry = ly * ct - zBow * st;
          const rz = ly * st + zBow * ct;
          pos.push(rx * ca + rz * sa, ry, -rx * sa + rz * ca);
          uvs.push(u, v);
        }
      }
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const i0 = b + r * (cols + 1) + c;
          const i1 = i0 + 1, i2 = i0 + (cols + 1), i3 = i2 + 1;
          idx.push(i0, i1, i2, i1, i3, i2);
        }
      }
    };
    addCard(0.0, 0.28, 0.22);
    addCard(Math.PI * 0.34, 0.36, 0.20);
    addCard(Math.PI * 0.67, 0.42, 0.24);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    return geo;
  }

  // Sculpted gently cupped 3D single bilobed fan leaf (for tumbling falling leaves & ground carpet)
  function makeGinkgoLeafGeo() {
    const pos = [
      // Base -> left lobe (arched slightly up)
      0.0, 0.0, 0.30,
      -0.46, 0.09, -0.04,
      -0.32, 0.05, -0.44,
      // Base -> left center notch
      0.0, 0.0, 0.30,
      -0.32, 0.05, -0.44,
      0.0, 0.02, -0.22,
      // Base -> right center notch
      0.0, 0.0, 0.30,
      0.0, 0.02, -0.22,
      0.32, 0.05, -0.44,
      // Base -> right lobe
      0.0, 0.0, 0.30,
      0.32, 0.05, -0.44,
      0.46, 0.09, -0.04
    ];
    const uvs = [
      0.50, 0.20, 0.08, 0.56, 0.22, 0.94,
      0.50, 0.20, 0.22, 0.94, 0.50, 0.72,
      0.50, 0.20, 0.50, 0.72, 0.78, 0.94,
      0.50, 0.20, 0.78, 0.94, 0.92, 0.56
    ];
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
    geo.computeVertexNormals();
    return geo;
  }

  // Build upward-forking dark bark branch skeleton (ginkgoBranchIm)
  const branchMat = new THREE.MeshStandardMaterial({ color: 0x4b3d30, roughness: 0.92, metalness: 0.0 });
  const branchItems = [];
  const sprayItems = [];
  ginkgoTrees.forEach(tr => {
    const bCount = 4 + (rand() > 0.5 ? 1 : 0);
    for (let b = 0; b < bCount; b++) {
      const az = tr.yaw + (b / bCount) * Math.PI * 2 + (rand() - 0.5) * 0.45;
      const tiltDeg = 32 + rand() * 16; // 32°–48° upward forking angle
      const tilt = THREE.MathUtils.degToRad(tiltDeg);
      const bLen = tr.height * (0.30 + rand() * 0.14);
      const attachY = tr.baseY + tr.trunkH * (0.56 + (b / bCount) * 0.34);
      const bRad = tr.trunkR * 0.52;
      branchItems.push({
        x: tr.x + Math.sin(az) * Math.sin(tilt) * (bLen * 0.48),
        y: attachY + Math.cos(tilt) * (bLen * 0.48),
        z: tr.z + Math.cos(az) * Math.sin(tilt) * (bLen * 0.48),
        len: bLen, r: bRad, az, tilt
      });
    }
    // 8 layered pyramidal-ovoid fan-leaf spray clusters per ginkgo tree
    const layers = 8;
    for (let l = 0; l < layers; l++) {
      const t = l / (layers - 1);
      const profile = Math.sin(Math.pow(1.0 - t * 0.78, 0.85) * Math.PI * 0.78);
      const layerY = tr.baseY + tr.trunkH * 0.56 + t * (tr.height * 0.54);
      const ringR = tr.crownR * (0.52 * profile + 0.08);
      const az = tr.yaw + l * 2.39996 + (rand() - 0.5) * 0.3; // golden-angle spiral
      const sx = tr.x + Math.cos(az) * ringR;
      const sz = tr.z + Math.sin(az) * ringR;
      const sc = tr.crownR * (0.48 + 0.24 * profile) * (0.88 + rand() * 0.22);
      sprayItems.push({
        x: sx, y: layerY, z: sz,
        rx: (rand() - 0.5) * 0.32,
        ry: az + rand() * Math.PI,
        rz: (rand() - 0.5) * 0.28,
        s: sc,
        shade: 0.86 + rand() * 0.26
      });
    }
    // Crown apex spray
    sprayItems.push({
      x: tr.x, y: tr.baseY + tr.height * 0.96, z: tr.z,
      rx: 0, ry: tr.yaw, rz: 0,
      s: tr.crownR * 0.52,
      shade: 1.06
    });
  });

  const ginkgoBranchIm = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.32, 0.86, 1, 5), branchMat, Math.max(1, branchItems.length)
  );
  ginkgoBranchIm.castShadow = true;
  ginkgoBranchIm.receiveShadow = true;
  dummy.rotation.order = "YXZ";
  branchItems.forEach((it, i) => {
    dummy.position.set(it.x, it.y, it.z);
    dummy.rotation.set(it.tilt, it.az, 0);
    dummy.scale.set(it.r, it.len, it.r);
    dummy.updateMatrix();
    ginkgoBranchIm.setMatrixAt(i, dummy.matrix);
  });
  dummy.rotation.order = "XYZ";
  ginkgoBranchIm.instanceMatrix.needsUpdate = true;
  treesGroup.add(ginkgoBranchIm);

  const ginkgoSprayTex = makeGinkgoSprayTex();
  const ginkgoSprayGeo = makeGinkgoSprayGeo();
  const ginkgoSprayMat = new THREE.MeshStandardMaterial({
    map: ginkgoSprayTex,
    color: 0x5da246,
    emissive: new THREE.Color(0x000000),
    emissiveIntensity: 0.0,
    alphaTest: 0.30,
    side: THREE.DoubleSide,
    roughness: 0.68,
    metalness: 0.02
  });
  const ginkgoSprayIm = new THREE.InstancedMesh(
    ginkgoSprayGeo, ginkgoSprayMat, Math.max(1, sprayItems.length)
  );
  ginkgoSprayIm.castShadow = true;
  ginkgoSprayIm.receiveShadow = true;
  const gColTmp = new THREE.Color();
  sprayItems.forEach((it, i) => {
    dummy.position.set(it.x, it.y, it.z);
    dummy.rotation.set(it.rx, it.ry, it.rz);
    dummy.scale.set(it.s, it.s * 0.92, it.s);
    dummy.updateMatrix();
    ginkgoSprayIm.setMatrixAt(i, dummy.matrix);
    if (ginkgoSprayIm.setColorAt) {
      gColTmp.setRGB(it.shade, it.shade, it.shade);
      ginkgoSprayIm.setColorAt(i, gColTmp);
    }
  });
  ginkgoSprayIm.instanceMatrix.needsUpdate = true;
  if (ginkgoSprayIm.instanceColor) ginkgoSprayIm.instanceColor.needsUpdate = true;
  treesGroup.add(ginkgoSprayIm);

  // Single 3D bilobed fan-leaf geometry & texture shared by shedding leaves + golden leaf carpet
  const ginkgoLeafGeo = makeGinkgoLeafGeo();
  const ginkgoLeafTex = makeSingleGinkgoLeafTex();

  // Round 14: 900 Real-Scale Falling 3D Ginkgo Leaves (scale 0.15..0.24 ≈ 14–22cm)
  const ginkgoShedCount = 900;
  const avenueGinkgos = ginkgoTrees.filter(t => t.isAvenue);
  const shedPool = avenueGinkgos.length ? avenueGinkgos : ginkgoTrees;
  const shedMat = new THREE.MeshStandardMaterial({
    map: ginkgoLeafTex,
    color: 0xcfa43e,
    alphaTest: 0.28,
    side: THREE.DoubleSide,
    roughness: 0.68,
    metalness: 0.02
  });
  const ginkgoShedIm = new THREE.InstancedMesh(ginkgoLeafGeo, shedMat, ginkgoShedCount);
  ginkgoShedIm.castShadow = false;
  ginkgoShedIm.receiveShadow = true;
  ginkgoShedIm.visible = false;
  const shedPos = new Float32Array(ginkgoShedCount * 3);
  const shedRot = new Float32Array(ginkgoShedCount * 3);
  const shedSeeds = new Float32Array(ginkgoShedCount * 3); // speed, phase, scale
  const shedRest = new Float32Array(ginkgoShedCount);
  const shedTreeIdx = new Int32Array(ginkgoShedCount);
  const shedPalette = [0xd6ad48, 0xcaa03b, 0xdeb854, 0xbc8e30, 0xa87a2a];
  for (let i = 0; i < ginkgoShedCount; i++) {
    // Weight 60% of falling leaves to the scenic History Corridor ginkgo avenue
    const srcTree = (i % 5 < 3 && avenueGinkgos.length)
      ? avenueGinkgos[Math.floor(rand() * avenueGinkgos.length)]
      : ginkgoTrees[Math.floor(rand() * Math.max(1, ginkgoTrees.length))];
    const tIdx = ginkgoTrees.indexOf(srcTree);
    shedTreeIdx[i] = tIdx >= 0 ? tIdx : 0;
    const baseT = srcTree || { x: 304, z: -224, baseY: 0, height: 10, crownR: 4 };
    const ang = rand() * Math.PI * 2;
    const rad = rand() * baseT.crownR * 0.95;
    shedPos[i * 3] = baseT.x + Math.cos(ang) * rad;
    shedPos[i * 3 + 1] = baseT.baseY + 0.4 + rand() * (baseT.height * 0.9);
    shedPos[i * 3 + 2] = baseT.z + Math.sin(ang) * rad;
    shedRot[i * 3] = rand() * Math.PI * 2;
    shedRot[i * 3 + 1] = rand() * Math.PI * 2;
    shedRot[i * 3 + 2] = rand() * Math.PI * 2;
    shedSeeds[i * 3] = 0.7 + rand() * 0.65;
    shedSeeds[i * 3 + 1] = rand() * Math.PI * 2;
    shedSeeds[i * 3 + 2] = 0.15 + rand() * 0.09;
    dummy.position.set(shedPos[i * 3], shedPos[i * 3 + 1], shedPos[i * 3 + 2]);
    dummy.rotation.set(shedRot[i * 3], shedRot[i * 3 + 1], shedRot[i * 3 + 2]);
    dummy.scale.setScalar(shedSeeds[i * 3 + 2]);
    dummy.updateMatrix();
    ginkgoShedIm.setMatrixAt(i, dummy.matrix);
    if (ginkgoShedIm.setColorAt) {
      gColTmp.setHex(shedPalette[i % shedPalette.length]);
      ginkgoShedIm.setColorAt(i, gColTmp);
    }
  }
  ginkgoShedIm.instanceMatrix.needsUpdate = true;
  if (ginkgoShedIm.instanceColor) ginkgoShedIm.instanceColor.needsUpdate = true;
  treesGroup.add(ginkgoShedIm);

  // ---------------------------------------------------------------------------
  // 7. Round 2 Seasonal Ecosystem (pure-water lotus ponds, reeds, soaring egrets,
  //    autumn canal ginkgo leaves, and 450-particle ambient atmosphere system)
  // ---------------------------------------------------------------------------
  const lakePoly = D.waterPolygons.find(w => w.kind === "lake");
  function lakeWaterClearance(wx, wz) {
    if (!lakePoly) return -1;
    if (!ptInPoly2D(wx, wz, lakePoly.outer)) return -1;
    for (const h of lakePoly.holes || []) {
      if (ptInPoly2D(wx, wz, h)) return -1;
    }
    let d = polyEdgeDist2D(wx, wz, lakePoly.outer);
    for (const h of lakePoly.holes || []) d = Math.min(d, polyEdgeDist2D(wx, wz, h));
    // Clear Long Bridge corridor ([-71.74, 81.33] -> [-432.32, 172.31])
    d = Math.min(d, segDist2D(wx, wz, -71.74, 81.33, -432.32, 172.31) - 18);
    // Clear Waterfront Auditorium (-158, 146)
    d = Math.min(d, Math.hypot(wx + 158, wz - 146) - 34);
    // Clear Library footprint (-95.81, -56.61)
    d = Math.min(d, Math.hypot(wx + 95.81, wz + 56.61) - 66);
    return d;
  }

  // Procedural lotus leaf texture with radial veins
  function makeLotusPadTex() {
    const sz = 128;
    const c = document.createElement("canvas");
    c.width = sz; c.height = sz;
    const ctx = c.getContext("2d");
    const cx = sz * 0.5, cy = sz * 0.5, r = sz * 0.48;
    const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, r);
    g.addColorStop(0.0, "#75a664");
    g.addColorStop(0.18, "#4b8248");
    g.addColorStop(0.85, "#3a6b38");
    g.addColorStop(1.0, "#2c532c");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, sz, sz);
    ctx.strokeStyle = "rgba(182, 214, 152, 0.38)";
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 16; i++) {
      const ang = (i / 16) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(ang) * r * 0.96, cy + Math.sin(ang) * r * 0.96);
      ctx.stroke();
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }

  // Build sculpted multi-whorl lotus flower BufferGeometry (1 draw call per color)
  function makeLotusFlowerGeo() {
    const pos = [];
    const norm = [];
    const addPetal = (angle, tilt, len, width, yOff) => {
      const segs = 1;
      const ca = Math.cos(angle), sa = Math.sin(angle);
      const tx = -sa, tz = ca;
      const cosT = Math.cos(tilt), sinT = Math.sin(tilt);
      const rMid = len * 0.52 * cosT, yMid = yOff + len * 0.46 * sinT;
      const rTip = len * cosT, yTip = yOff + len * sinT;
      const p0 = [0, yOff, 0];
      const pL = [ca * rMid + tx * width * 0.5, yMid + 0.04, sa * rMid + tz * width * 0.5];
      const pR = [ca * rMid - tx * width * 0.5, yMid + 0.04, sa * rMid - tz * width * 0.5];
      const pT = [ca * rTip, yTip, sa * rTip];
      pos.push(...p0, ...pL, ...pT, ...p0, ...pT, ...pR);
      for (let k = 0; k < 6; k++) norm.push(ca * 0.3, 0.92, sa * 0.3);
    };
    for (let i = 0; i < 6; i++) addPetal((i / 6) * Math.PI * 2, 0.46, 0.72, 0.36, 0.0);
    for (let i = 0; i < 6; i++) addPetal(((i + 0.5) / 6) * Math.PI * 2, 0.92, 0.58, 0.30, 0.05);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute("normal", new THREE.Float32BufferAttribute(norm, 3));
    geo.computeVertexNormals();
    return geo;
  }

  // Deterministic lotus clusters strictly inside pure Mingyuan Lake water
  const lotusGroup = new THREE.Group();
  lotusGroup.name = "Mingyuan_Lotus_Ponds";
  const clusterDefs = [
    { cx: -250, cz: -20, rx: 32, rz: 24, count: 78, minClear: 6.5 },
    { cx: -282, cz: -145, rx: 34, rz: 25, count: 74, minClear: 7.5 },
    { cx: -348, cz: -212, rx: 28, rz: 20, count: 56, minClear: 7.5 }
  ];
  const padItems = [];
  const stemItems = [];
  const pinkItems = [];
  const whiteItems = [];
  const budItems = [];
  const podItems = [];

  for (const cl of clusterDefs) {
    let placed = 0;
    let guard = 0;
    while (placed < cl.count && guard < cl.count * 8) {
      guard++;
      const a = rand() * Math.PI * 2;
      const rr = Math.pow(rand(), 0.65);
      const px = cl.cx + Math.cos(a) * cl.rx * rr;
      const pz = cl.cz + Math.sin(a) * cl.rz * rr;
      if (lakeWaterClearance(px, pz) < cl.minClear) continue;
      // Avoid clipping the wooden viewing boardwalk & deck at z=-22, x in [-235, -178]
      if (px > -235 && px < -178 && pz > -30 && pz < -14) continue;
      placed++;
      const padR = 1.15 + rand() * 1.15;
      const yaw = rand() * Math.PI * 2;
      padItems.push({ x: px, y: 0.26 + (placed % 4) * 0.010, z: pz, r: padR, yaw });

      // Flowers / buds / seedpods rising organically among pads
      const roll = rand();
      if (roll < 0.24) {
        const sh = 0.72 + rand() * 0.55;
        stemItems.push({ x: px + (rand() - 0.5) * 0.6, z: pz + (rand() - 0.5) * 0.6, h: sh, r: 0.095 });
        const last = stemItems[stemItems.length - 1];
        if (rand() < 0.62) pinkItems.push({ x: last.x, y: 0.12 + sh, z: last.z, s: 0.85 + rand() * 0.45, yaw: rand() * Math.PI * 2 });
        else whiteItems.push({ x: last.x, y: 0.12 + sh, z: last.z, s: 0.82 + rand() * 0.42, yaw: rand() * Math.PI * 2 });
      } else if (roll < 0.36) {
        const sh = 0.68 + rand() * 0.48;
        const sx = px + (rand() - 0.5) * 0.6, sz = pz + (rand() - 0.5) * 0.6;
        stemItems.push({ x: sx, z: sz, h: sh, r: 0.085 });
        budItems.push({ x: sx, y: 0.12 + sh + 0.16, z: sz, s: 0.9 + rand() * 0.35, yaw: rand() * Math.PI * 2 });
      } else if (roll < 0.45) {
        const sh = 0.64 + rand() * 0.44;
        const sx = px + (rand() - 0.5) * 0.6, sz = pz + (rand() - 0.5) * 0.6;
        stemItems.push({ x: sx, z: sz, h: sh, r: 0.085 });
        podItems.push({ x: sx, y: 0.12 + sh + 0.10, z: sz, s: 0.85 + rand() * 0.35, yaw: rand() * Math.PI * 2 });
      }
    }
  }

  const padMat = new THREE.MeshStandardMaterial({
    map: makeLotusPadTex(), color: 0xffffff, roughness: 0.62, metalness: 0.0, side: THREE.DoubleSide,
    polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4
  });
  const stemMat = new THREE.MeshStandardMaterial({ color: 0x45733e, roughness: 0.78 });
  const pinkMat = new THREE.MeshStandardMaterial({
    color: 0xea8eac, roughness: 0.46, emissive: 0x260c14, emissiveIntensity: 0.14, side: THREE.DoubleSide
  });
  const whiteMat = new THREE.MeshStandardMaterial({
    color: 0xf4efe8, roughness: 0.44, emissive: 0x1c1810, emissiveIntensity: 0.10, side: THREE.DoubleSide
  });
  const budMat = new THREE.MeshStandardMaterial({
    color: 0xee9fb9, roughness: 0.46, emissive: 0x240b14, emissiveIntensity: 0.12
  });
  const podMat = new THREE.MeshStandardMaterial({ color: 0x7e8a42, roughness: 0.72 });

  const padGeo = new THREE.CircleGeometry(1, 14, 0.16, Math.PI * 2 - 0.32);
  padGeo.rotateX(-Math.PI / 2);
  const padIm = new THREE.InstancedMesh(padGeo, padMat, Math.max(1, padItems.length));
  padIm.receiveShadow = true;
  padIm.renderOrder = 2;
  padItems.forEach((it, i) => {
    dummy.position.set(it.x, it.y, it.z);
    dummy.rotation.set(0, it.yaw, 0);
    dummy.scale.set(it.r, 1, it.r);
    dummy.updateMatrix();
    padIm.setMatrixAt(i, dummy.matrix);
  });
  padIm.instanceMatrix.needsUpdate = true;
  lotusGroup.add(padIm);

  const stemIm = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.85, 1.0, 1, 5), stemMat, Math.max(1, stemItems.length));
  stemIm.castShadow = true; stemIm.receiveShadow = true;
  stemItems.forEach((it, i) => {
    const extH = it.h + 0.12;
    dummy.position.set(it.x, 0.12 + it.h - extH * 0.5, it.z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(it.r, extH, it.r);
    dummy.updateMatrix();
    stemIm.setMatrixAt(i, dummy.matrix);
  });
  stemIm.instanceMatrix.needsUpdate = true;
  lotusGroup.add(stemIm);

  const flowerGeo = makeLotusFlowerGeo();
  const pinkIm = new THREE.InstancedMesh(flowerGeo, pinkMat, Math.max(1, pinkItems.length));
  pinkIm.castShadow = true; pinkIm.receiveShadow = true;
  pinkItems.forEach((it, i) => {
    dummy.position.set(it.x, it.y, it.z);
    dummy.rotation.set(0, it.yaw, 0);
    dummy.scale.set(it.s, it.s, it.s);
    dummy.updateMatrix();
    pinkIm.setMatrixAt(i, dummy.matrix);
  });
  pinkIm.instanceMatrix.needsUpdate = true;
  lotusGroup.add(pinkIm);

  const whiteIm = new THREE.InstancedMesh(flowerGeo, whiteMat, Math.max(1, whiteItems.length));
  whiteIm.castShadow = true; whiteIm.receiveShadow = true;
  whiteItems.forEach((it, i) => {
    dummy.position.set(it.x, it.y, it.z);
    dummy.rotation.set(0, it.yaw, 0);
    dummy.scale.set(it.s, it.s, it.s);
    dummy.updateMatrix();
    whiteIm.setMatrixAt(i, dummy.matrix);
  });
  whiteIm.instanceMatrix.needsUpdate = true;
  lotusGroup.add(whiteIm);

  const budGeo = new THREE.ConeGeometry(0.28, 0.72, 7);
  const budIm = new THREE.InstancedMesh(budGeo, budMat, Math.max(1, budItems.length));
  budIm.castShadow = true; budIm.receiveShadow = true;
  budItems.forEach((it, i) => {
    dummy.position.set(it.x, it.y, it.z);
    dummy.rotation.set(0, it.yaw, 0);
    dummy.scale.set(it.s, it.s, it.s);
    dummy.updateMatrix();
    budIm.setMatrixAt(i, dummy.matrix);
  });
  budIm.instanceMatrix.needsUpdate = true;
  lotusGroup.add(budIm);

  const podGeo = new THREE.CylinderGeometry(0.36, 0.14, 0.34, 8);
  const podIm = new THREE.InstancedMesh(podGeo, podMat, Math.max(1, podItems.length));
  podIm.castShadow = true; podIm.receiveShadow = true;
  podItems.forEach((it, i) => {
    dummy.position.set(it.x, it.y, it.z);
    dummy.rotation.set(0, it.yaw, 0);
    dummy.scale.set(it.s, it.s, it.s);
    dummy.updateMatrix();
    podIm.setMatrixAt(i, dummy.matrix);
  });
  podIm.instanceMatrix.needsUpdate = true;
  lotusGroup.add(podIm);

  waterGroup.add(lotusGroup);

  // Shoreline reeds anchored neatly along the island holes & sheltered Mingyuan Lake margins
  const reedGroup = new THREE.Group();
  const reedItems = [];
  if (lakePoly) {
    for (const h of lakePoly.holes || []) {
      for (let i = 0; i < h.length; i++) {
        const pt = h[i];
        for (let k = 0; k < 2; k++) {
          const rx = pt[0] + (rand() - 0.5) * 4.5;
          const rz = pt[1] + (rand() - 0.5) * 4.5;
          if (lakeWaterClearance(rx, rz) > 0.4 && segDist2D(rx, rz, -71.74, 81.33, -432.32, 172.31) > 14) {
            reedItems.push({ x: rx, z: rz, h: 1.5 + rand() * 1.1, yaw: rand() * Math.PI * 2, tilt: (rand() - 0.5) * 0.22 });
          }
        }
      }
    }
  }
  const reedStalkMat = new THREE.MeshStandardMaterial({ color: 0x5c7f43, roughness: 0.85 });
  const reedPlumeMat = new THREE.MeshStandardMaterial({ color: 0xd9cbb0, roughness: 0.90 });
  if (reedItems.length) {
    const rStalkIm = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.04, 0.08, 1, 4), reedStalkMat, reedItems.length);
    const rPlumeIm = new THREE.InstancedMesh(new THREE.ConeGeometry(0.14, 0.52, 5), reedPlumeMat, reedItems.length);
    rStalkIm.castShadow = true; rStalkIm.receiveShadow = true;
    rPlumeIm.receiveShadow = true;
    reedItems.forEach((it, i) => {
      dummy.position.set(it.x, 0.12 + it.h * 0.45, it.z);
      dummy.rotation.set(it.tilt, it.yaw, 0);
      dummy.scale.set(1, it.h, 1);
      dummy.updateMatrix();
      rStalkIm.setMatrixAt(i, dummy.matrix);
      dummy.position.set(it.x, 0.12 + it.h * 0.92, it.z);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      rPlumeIm.setMatrixAt(i, dummy.matrix);
    });
    rStalkIm.instanceMatrix.needsUpdate = true;
    rPlumeIm.instanceMatrix.needsUpdate = true;
    reedGroup.add(rStalkIm, rPlumeIm);
    waterGroup.add(reedGroup);
  }

  // Soaring low-poly white egrets circling above Mingyuan Lake & 不高山
  const egretsGroup = new THREE.Group();
  egretsGroup.name = "Campus_Egrets";
  const egretBodyMat = new THREE.MeshStandardMaterial({ color: 0xdad8d2, roughness: 0.62, side: THREE.DoubleSide });
  const egretBeakMat = new THREE.MeshStandardMaterial({ color: 0xd98a38, roughness: 0.62 });
  const wingLeftGeo = new THREE.BufferGeometry();
  wingLeftGeo.setAttribute("position", new THREE.Float32BufferAttribute([
    0.0, 0.0, 0.55,
    -2.6, 0.12, -0.35,
    0.0, 0.0, -0.55,
    -2.6, 0.12, -0.35,
    -1.6, 0.05, -1.05,
    0.0, 0.0, -0.55
  ], 3));
  wingLeftGeo.computeVertexNormals();
  const wingRightGeo = new THREE.BufferGeometry();
  wingRightGeo.setAttribute("position", new THREE.Float32BufferAttribute([
    0.0, 0.0, 0.55,
    0.0, 0.0, -0.55,
    2.6, 0.12, -0.35,
    2.6, 0.12, -0.35,
    0.0, 0.0, -0.55,
    1.6, 0.05, -1.05
  ], 3));
  wingRightGeo.computeVertexNormals();
  const egretBodyGeo = new THREE.ConeGeometry(0.32, 2.2, 6);
  egretBodyGeo.rotateX(Math.PI / 2);
  const egretBeakGeo = new THREE.ConeGeometry(0.08, 0.65, 5);
  egretBeakGeo.rotateX(Math.PI / 2);

  const egretConfigs = [
    // Mingyuan Lake & Long Bridge soaring flock (readable 3.8m–4.6m wingspan)
    { cx: -240, cz: -65, rx: 95, rz: 70, y: 28, speed: 0.24, phase: 0.0, flap: 4.8, scale: 1.55 },
    { cx: -255, cz: -95, rx: 112, rz: 82, y: 36, speed: 0.20, phase: 1.8, flap: 4.3, scale: 1.65 },
    { cx: -220, cz: -38, rx: 78, rz: 58, y: 22, speed: 0.28, phase: 3.4, flap: 5.2, scale: 1.48 },
    { cx: -275, cz: -125, rx: 88, rz: 66, y: 42, speed: 0.18, phase: 5.1, flap: 4.0, scale: 1.72 },
    { cx: -245, cz: 115, rx: 118, rz: 64, y: 24, speed: 0.25, phase: 0.7, flap: 4.9, scale: 1.58 },
    { cx: -215, cz: 92, rx: 86, rz: 52, y: 32, speed: 0.21, phase: 2.6, flap: 4.5, scale: 1.52 },
    // 不高山 circling flock
    { cx: bh.cx, cz: bh.cz, rx: 105, rz: 78, y: 38, speed: 0.20, phase: 0.9, flap: 4.5, scale: 1.70 },
    { cx: bh.cx + 15, cz: bh.cz - 10, rx: 84, rz: 62, y: 46, speed: 0.23, phase: 2.9, flap: 4.9, scale: 1.62 },
    { cx: bh.cx - 20, cz: bh.cz + 15, rx: 122, rz: 88, y: 33, speed: 0.16, phase: 4.6, flap: 3.9, scale: 1.75 },
    { cx: bh.cx - 5, cz: bh.cz + 5, rx: 70, rz: 54, y: 48, speed: 0.22, phase: 1.3, flap: 4.4, scale: 1.55 },
    // Axial Canal / History Corridor soaring pair + Mingyuan south-west glide
    { cx: cMidX, cz: cMidZ, rx: 115, rz: 68, y: 30, speed: 0.22, phase: 0.4, flap: 4.7, scale: 1.60 },
    { cx: cMidX + 20, cz: cMidZ - 15, rx: 92, rz: 54, y: 38, speed: 0.19, phase: 3.1, flap: 4.2, scale: 1.68 },
    { cx: -335, cz: -185, rx: 82, rz: 62, y: 19, speed: 0.27, phase: 2.2, flap: 5.1, scale: 1.46 },
    { cx: -190, cz: 35, rx: 74, rz: 56, y: 26, speed: 0.23, phase: 4.1, flap: 4.6, scale: 1.54 }
  ];
  const egrets = egretConfigs.map(cfg => {
    const g = new THREE.Group();
    const body = new THREE.Mesh(egretBodyGeo, egretBodyMat);
    body.castShadow = true;
    const beak = new THREE.Mesh(egretBeakGeo, egretBeakMat);
    beak.position.set(0, 0.02, 1.32);
    const lw = new THREE.Mesh(wingLeftGeo, egretBodyMat);
    lw.castShadow = true;
    const rw = new THREE.Mesh(wingRightGeo, egretBodyMat);
    rw.castShadow = true;
    g.add(body, beak, lw, rw);
    g.scale.setScalar(cfg.scale || 1.55);
    g.position.set(cfg.cx + cfg.rx, cfg.y, cfg.cz);
    egretsGroup.add(g);
    return {
      group: g, leftWing: lw, rightWing: rw,
      cx: cfg.cx, cz: cfg.cz, rx: cfg.rx, rz: cfg.rz,
      baseY: cfg.y, speed: cfg.speed, phase: cfg.phase, flapSpeed: cfg.flap
    };
  });
  treesGroup.add(egretsGroup);

  // ---------------------------------------------------------------------------
  // 8. Round 3 Campus Details: Wooden Lotus Boardwalk, Street & 5-Globe Lamps,
  //    Sports Floodlights & Goals, Willows, Cedars, Standing Egrets & Ducks
  // ---------------------------------------------------------------------------
  const lampPoleMat = new THREE.MeshStandardMaterial({ color: 0x2e3338, roughness: 0.56, metalness: 0.55 });
  const lampGlobeMat = new THREE.MeshStandardMaterial({
    color: 0xffd896, emissive: 0xff9e24, emissiveIntensity: 0.06, roughness: 0.25, metalness: 0.05
  });
  lampGlobeMat.userData.isLampGlobe = true;
  const floodHeadMat = new THREE.MeshStandardMaterial({
    color: 0xd8d2c6, emissive: 0xffd084, emissiveIntensity: 0.06, roughness: 0.28, metalness: 0.10
  });
  floodHeadMat.userData.isLampGlobe = true;
  const lampGlobeMats = [lampGlobeMat, floodHeadMat];

  // (a) Wooden Lotus Viewing Boardwalk (Library west embankment x=-180 -> deck x=-226.5, z=-22)
  const boardwalkGroup = new THREE.Group();
  boardwalkGroup.name = "Lotus_Viewing_Boardwalk";
  const timberDeckMat = new THREE.MeshStandardMaterial({ color: 0x8e6642, roughness: 0.80, metalness: 0.04 });
  const timberPostMat = new THREE.MeshStandardMaterial({ color: 0x5c422a, roughness: 0.86, metalness: 0.02 });
  const timberRailMat = new THREE.MeshStandardMaterial({ color: 0x7a5637, roughness: 0.78, metalness: 0.04 });
  const bwInfo = U.makeInfo("明远湖赏荷栈桥", "自图书馆西岸探入明远湖纯水域的原木亲水栈桥，直抵荷花塘核心观赏面。", -212, -22, 0.7);
  // Approach bridge span (x=-180 to -221, width 3.6m)
  const spanMesh = new THREE.Mesh(new THREE.BoxGeometry(41, 0.28, 3.6), timberDeckMat);
  spanMesh.position.set(-200.5, 0.62, -22);
  spanMesh.castShadow = true; spanMesh.receiveShadow = true;
  spanMesh.userData = { info: bwInfo };
  boardwalkGroup.add(spanMesh);
  // Bank entry step firmly grounded on shore
  const entryStep = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.72, 4.4), timberPostMat);
  entryStep.position.set(-179.4, 0.34, -22);
  entryStep.castShadow = true; entryStep.receiveShadow = true;
  boardwalkGroup.add(entryStep);
  // Viewing deck (11m x 9m) centered at (-226.5, -22)
  const deckMesh = new THREE.Mesh(new THREE.BoxGeometry(11, 0.34, 9), timberDeckMat);
  deckMesh.position.set(-226.5, 0.66, -22);
  deckMesh.castShadow = true; deckMesh.receiveShadow = true;
  deckMesh.userData = { info: bwInfo };
  boardwalkGroup.add(deckMesh);
  // Grounded underwater pilings (y=-1.2..0.6)
  const pilingCoords = [];
  for (let px = -182; px >= -220; px -= 6.2) {
    pilingCoords.push([px, -23.5], [px, -20.5]);
  }
  [[-222, -26], [-222, -18], [-226.5, -26], [-226.5, -18], [-231, -26], [-231, -18]].forEach(c => pilingCoords.push(c));
  const pilingIm = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.18, 0.22, 1.85, 7), timberPostMat, pilingCoords.length);
  pilingIm.castShadow = true; pilingIm.receiveShadow = true;
  pilingCoords.forEach(([px, pz], i) => {
    dummy.position.set(px, -0.25, pz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    pilingIm.setMatrixAt(i, dummy.matrix);
  });
  pilingIm.instanceMatrix.needsUpdate = true;
  boardwalkGroup.add(pilingIm);
  // Top handrails along span & deck edges
  [-23.65, -20.35].forEach(rz => {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(41, 0.10, 0.12), timberRailMat);
    rail.position.set(-200.5, 1.56, rz);
    rail.castShadow = true; rail.receiveShadow = true;
    boardwalkGroup.add(rail);
    const midR = new THREE.Mesh(new THREE.BoxGeometry(41, 0.08, 0.08), timberRailMat);
    midR.position.set(-200.5, 1.12, rz);
    boardwalkGroup.add(midR);
  });
  [
    { x: -231.8, z: -22, w: 0.12, d: 8.8 },
    { x: -226.5, z: -26.35, w: 10.8, d: 0.12 },
    { x: -226.5, z: -17.65, w: 10.8, d: 0.12 }
  ].forEach(r => {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(r.w, 0.10, r.d), timberRailMat);
    rail.position.set(r.x, 1.62, r.z);
    rail.castShadow = true; rail.receiveShadow = true;
    boardwalkGroup.add(rail);
  });
  // Railing posts + 4 low warm bollard lanterns on viewing platform
  const postCoords = [];
  for (let px = -182; px >= -220; px -= 4.7) {
    postCoords.push([px, -23.65], [px, -20.35]);
  }
  const postIm = new THREE.InstancedMesh(new THREE.BoxGeometry(0.14, 0.96, 0.14), timberPostMat, postCoords.length);
  postIm.castShadow = true;
  postCoords.forEach(([px, pz], i) => {
    dummy.position.set(px, 1.12, pz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    postIm.setMatrixAt(i, dummy.matrix);
  });
  postIm.instanceMatrix.needsUpdate = true;
  boardwalkGroup.add(postIm);
  [[-222, -26], [-222, -18], [-231.2, -26], [-231.2, -18]].forEach(([lx, lz]) => {
    const lp = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.45, 0.24), lampPoleMat);
    lp.position.set(lx, 1.48, lz);
    lp.castShadow = true; lp.receiveShadow = true;
    const lg = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 6), lampGlobeMat);
    lg.position.set(lx, 2.34, lz);
    boardwalkGroup.add(lp, lg);
  });
  waterGroup.add(boardwalkGroup);

  // (b) Round 9: Campus-wide Uniform Street Lamp Network (max 650 lamps, zero dark zones)
  const streetLampCoords = [];
  const usedLampBuckets = new Map();
  function canPlaceLamp(lx, lz, minDist) {
    if (lx < -1060 || lx > 820 || lz < -740 || lz > 620) return false;
    if (!isInsideCampus(lx, lz)) return false;
    if (inAnyWater(lx, lz)) return false;
    for (let i = 0; i < bBoxes.length; i++) {
      const bb = bBoxes[i];
      if (lx > bb[0] && lx < bb[1] && lz > bb[2] && lz < bb[3]) return false;
    }
    const cell = 26;
    const cx = Math.floor(lx / cell), cz = Math.floor(lz / cell);
    const md2 = minDist * minDist;
    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        const arr = usedLampBuckets.get(`${cx + dx},${cz + dz}`);
        if (!arr) continue;
        for (let k = 0; k < arr.length; k++) {
          const p = arr[k];
          if ((p[0] - lx) * (p[0] - lx) + (p[1] - lz) * (p[1] - lz) < md2) return false;
        }
      }
    }
    return true;
  }
  function pushLamp(lx, lz, ang, minDist) {
    if (streetLampCoords.length >= 650) return false;
    if (!canPlaceLamp(lx, lz, minDist)) return false;
    const cell = 26;
    const key = `${Math.floor(lx / cell)},${Math.floor(lz / cell)}`;
    let arr = usedLampBuckets.get(key);
    if (!arr) { arr = []; usedLampBuckets.set(key, arr); }
    arr.push([lx, lz]);
    streetLampCoords.push({ x: lx, z: lz, ang });
    return true;
  }

  // (b1) Priority: 14m i创街 commercial boulevard dual-side warm lamps every ~22m
  for (let s = 0; s < iChuangPts.length - 1; s++) {
    const a = iChuangPts[s], b = iChuangPts[s + 1];
    const dx = b[0] - a[0], dz = b[1] - a[1];
    const segLen = Math.hypot(dx, dz);
    if (segLen < 1) continue;
    const nx = -dz / segLen, nz = dx / segLen;
    const ang = Math.atan2(-dz, dx);
    for (let d = 8; d < segLen; d += 22) {
      const t = d / segLen;
      pushLamp(a[0] + dx * t + nx * 8.1, a[1] + dz * t + nz * 8.1, ang, 18);
      pushLamp(a[0] + dx * t - nx * 8.1, a[1] + dz * t - nz * 8.1, ang, 18);
    }
  }

  // (b2) Priority: Mingyuan Lake lakeside ring & Youth/Library plazas courtyard lamps
  if (lakePoly && lakePoly.outer) {
    for (let i = 0; i < lakePoly.outer.length; i += 8) {
      const p = lakePoly.outer[i];
      const next = lakePoly.outer[(i + 1) % lakePoly.outer.length];
      const dx = next[0] - p[0], dz = next[1] - p[1];
      const len = Math.hypot(dx, dz) || 1;
      const nx = -dz / len, nz = dx / len;
      let lx = p[0] + nx * 3.8, lz = p[1] + nz * 3.8;
      if (ptInPoly2D(lx, lz, lakePoly.outer)) { lx = p[0] - nx * 3.8; lz = p[1] - nz * 3.8; }
      if (!nearLongBridgeCorridor(lx, lz, 14.5)) {
        pushLamp(lx, lz, Math.atan2(-dz, dx), 20);
      }
    }
  }
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    pushLamp(-539.9 + Math.cos(a) * 51.0, 171.2 + Math.sin(a) * 51.0, a, 18);
  }
  [[-60, -8], [-96, -8], [-132, -8], [-44, -40], [-44, -74], [-148, -42]].forEach(([lx, lz]) => {
    pushLamp(lx, lz, 0, 18);
  });
  // Knowledge Plaza perimeter warm lamps illuminating chamfered pool & granite PBR tiles
  for (let i = 0; i < 4; i++) {
    const a = THREE.MathUtils.degToRad(45 + i * 90);
    pushLamp(Math.cos(a) * 26.5, Math.sin(a) * 26.5, a, 12);
  }

  // (b3) All campus roads: primary/secondary/tertiary/residential/unclassified/pedestrian (no 155 cap!)
  const roadOrder = ["primary", "secondary", "tertiary", "residential", "unclassified", "pedestrian"];
  for (const clsName of roadOrder) {
    const stepTarget = clsName === "primary" ? 36 : (clsName === "secondary" ? 40 : (clsName === "tertiary" ? 44 : 48));
    const minDist = clsName === "pedestrian" ? 20 : 24;
    for (const r of D.roads) {
      if (r.bridge || r.cls !== clsName) continue;
      if (/长桥/.test(r.name || "") || r.id === 487495696) continue;
      let acc = 14;
      let sideFlip = 1;
      const off = r.width * 0.5 + 1.8;
      for (let i = 0; i < r.pts.length - 1; i++) {
        const a = r.pts[i], b = r.pts[i + 1];
        const dx = b[0] - a[0], dz = b[1] - a[1];
        const segLen = Math.hypot(dx, dz);
        if (segLen < 1) continue;
        const nx = -dz / segLen, nz = dx / segLen;
        let d = acc;
        while (d < segLen && streetLampCoords.length < 650) {
          const t = d / segLen;
          const lx = a[0] + dx * t + nx * off * sideFlip;
          const lz = a[1] + dz * t + nz * off * sideFlip;
          sideFlip *= -1;
          pushLamp(lx, lz, Math.atan2(-dz, dx), minDist);
          d += stepTarget;
        }
        acc = d - segLen;
      }
    }
  }
  if (streetLampCoords.length) {
    const sPoleIm = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.11, 0.17, 6.2, 6), lampPoleMat, streetLampCoords.length);
    const sArmIm = new THREE.InstancedMesh(new THREE.BoxGeometry(0.12, 0.12, 1.1), lampPoleMat, streetLampCoords.length);
    const sGlobeIm = new THREE.InstancedMesh(new THREE.SphereGeometry(0.34, 8, 6), lampGlobeMat, streetLampCoords.length);
    sPoleIm.castShadow = true; sPoleIm.receiveShadow = true;
    streetLampCoords.forEach((it, i) => {
      dummy.position.set(it.x, 3.1, it.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      sPoleIm.setMatrixAt(i, dummy.matrix);
      dummy.position.set(it.x, 6.15, it.z);
      dummy.rotation.set(0, it.ang, 0);
      dummy.updateMatrix();
      sArmIm.setMatrixAt(i, dummy.matrix);
      dummy.position.set(it.x, 6.45, it.z);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      sGlobeIm.setMatrixAt(i, dummy.matrix);
    });
    sPoleIm.instanceMatrix.needsUpdate = true;
    sArmIm.instanceMatrix.needsUpdate = true;
    sGlobeIm.instanceMatrix.needsUpdate = true;
    roadsGroup.add(sPoleIm, sArmIm, sGlobeIm);
  }

  // (c) Iconic SCU Classic 5-Globe Lamps flanking the History & Culture Corridor (axialCanal)
  const fiveLampCoords = [];
  for (let u = -242; u <= 242; u += 44) {
    if (u > -34 && u < 34) continue;
    if (Math.abs(u + 155) < 8 || Math.abs(u + 75) < 8 || Math.abs(u - 85) < 8 || Math.abs(u - 185) < 8) continue;
    fiveLampCoords.push({ x: u, z: -13.0 }, { x: u, z: 13.0 });
  }
  if (fiveLampCoords.length) {
    const fBaseIm = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.18, 0.28, 1.1, 7), lampPoleMat, fiveLampCoords.length);
    const fPoleIm = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.10, 0.14, 6.8, 7), lampPoleMat, fiveLampCoords.length);
    const fCrossIm = new THREE.InstancedMesh(new THREE.BoxGeometry(1.9, 0.10, 0.10), lampPoleMat, fiveLampCoords.length);
    const fCrossZIm = new THREE.InstancedMesh(new THREE.BoxGeometry(0.10, 0.10, 1.9), lampPoleMat, fiveLampCoords.length);
    const fGlobeIm = new THREE.InstancedMesh(new THREE.SphereGeometry(0.30, 8, 6), lampGlobeMat, fiveLampCoords.length * 5);
    fBaseIm.castShadow = true; fPoleIm.castShadow = true;
    const gOffsets = [[0, 7.65, 0], [-0.92, 6.95, 0], [0.92, 6.95, 0], [0, 6.95, -0.92], [0, 6.95, 0.92]];
    fiveLampCoords.forEach((it, i) => {
      dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, 1);
      dummy.position.set(it.x, 0.55, it.z); dummy.updateMatrix(); fBaseIm.setMatrixAt(i, dummy.matrix);
      dummy.position.set(it.x, 3.9, it.z); dummy.updateMatrix(); fPoleIm.setMatrixAt(i, dummy.matrix);
      dummy.position.set(it.x, 6.62, it.z); dummy.updateMatrix(); fCrossIm.setMatrixAt(i, dummy.matrix);
      dummy.position.set(it.x, 6.62, it.z); dummy.updateMatrix(); fCrossZIm.setMatrixAt(i, dummy.matrix);
      gOffsets.forEach(([ox, oy, oz], gi) => {
        dummy.position.set(it.x + ox, oy, it.z + oz);
        dummy.scale.setScalar(gi === 0 ? 1.18 : 0.92);
        dummy.updateMatrix();
        fGlobeIm.setMatrixAt(i * 5 + gi, dummy.matrix);
      });
    });
    fBaseIm.instanceMatrix.needsUpdate = true;
    fPoleIm.instanceMatrix.needsUpdate = true;
    fCrossIm.instanceMatrix.needsUpdate = true;
    fCrossZIm.instanceMatrix.needsUpdate = true;
    fGlobeIm.instanceMatrix.needsUpdate = true;
    cGroup.add(fBaseIm, fPoleIm, fCrossIm, fCrossZIm, fGlobeIm);
  }

  // (d) Sports Field High-Mast Floodlights & White Football Goals
  const goalMat = new THREE.MeshStandardMaterial({ color: 0xecedea, roughness: 0.55 });
  const floodMastCoords = [];
  const targetFields = D.leisure.filter(l => l.kind === "track" || l.kind === "soccer");
  targetFields.forEach(fl => {
    const hw = fl.w * 0.44, hd = fl.d * 0.42;
    [[-hw, -hd], [hw, -hd], [-hw, hd], [hw, hd]].forEach(([ox, oz]) => {
      floodMastCoords.push({ x: fl.cx + ox, z: fl.cz + oz, yaw: Math.atan2(-ox, -oz) });
    });
    // White football goals along longer axis
    const isZLong = fl.d >= fl.w;
    const gSpan = 7.3, gH = 2.5, gD = 2.0;
    const offAxis = (isZLong ? fl.d : fl.w) * (fl.kind === "track" ? 0.31 : 0.36);
    [-offAxis, offAxis].forEach(pos => {
      const gg = new THREE.Group();
      gg.position.set(fl.cx + (isZLong ? 0 : pos), 0.18, fl.cz + (isZLong ? pos : 0));
      if (!isZLong) gg.rotation.y = Math.PI / 2;
      const bar = new THREE.Mesh(new THREE.BoxGeometry(gSpan, 0.18, 0.18), goalMat);
      bar.position.y = gH; bar.castShadow = true;
      const postL = new THREE.Mesh(new THREE.BoxGeometry(0.18, gH, 0.18), goalMat);
      postL.position.set(-gSpan * 0.5, gH * 0.5, 0); postL.castShadow = true;
      const postR = new THREE.Mesh(new THREE.BoxGeometry(0.18, gH, 0.18), goalMat);
      postR.position.set(gSpan * 0.5, gH * 0.5, 0); postR.castShadow = true;
      const backSign = pos > 0 ? 1 : -1;
      const topBack = new THREE.Mesh(new THREE.BoxGeometry(gSpan, 0.10, 0.10), goalMat);
      topBack.position.set(0, gH - 0.15, backSign * gD);
      gg.add(bar, postL, postR, topBack);
      sportsGroup.add(gg);
    });
  });
  if (floodMastCoords.length) {
    const fmPoleIm = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.28, 0.52, 22, 7), lampPoleMat, floodMastCoords.length);
    const fmHeadIm = new THREE.InstancedMesh(new THREE.BoxGeometry(4.2, 1.5, 0.65), floodHeadMat, floodMastCoords.length);
    fmPoleIm.castShadow = true; fmPoleIm.receiveShadow = true;
    floodMastCoords.forEach((it, i) => {
      dummy.position.set(it.x, 11, it.z);
      dummy.rotation.set(0, it.yaw, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      fmPoleIm.setMatrixAt(i, dummy.matrix);
      dummy.position.set(it.x, 22.2, it.z);
      dummy.rotation.set(0.32, it.yaw, 0);
      dummy.updateMatrix();
      fmHeadIm.setMatrixAt(i, dummy.matrix);
    });
    fmPoleIm.instanceMatrix.needsUpdate = true;
    fmHeadIm.instanceMatrix.needsUpdate = true;
    sportsGroup.add(fmPoleIm, fmHeadIm);
  }

  // Collect ALL world-space streetlamp globe coordinates for DynamicLampLightPool (NO fake stickers!)
  const lampPositions = [];
  streetLampCoords.forEach(it => lampPositions.push({ x: it.x, y: 6.45, z: it.z }));
  // Classic 5-globe canal lamps converted from canal local space to world space
  if (fiveLampCoords.length) {
    const cRad = THREE.MathUtils.degToRad(ac.angleDeg);
    const cosC = Math.cos(cRad), sinC = Math.sin(cRad);
    fiveLampCoords.forEach(it => {
      const wx = cMidX + it.x * cosC + it.z * sinC;
      const wz = cMidZ - it.x * sinC + it.z * cosC;
      lampPositions.push({ x: wx, y: 7.4, z: wz });
    });
  }

  // Zero-cost campus-wide warm golden ground glow pools (1 InstancedMesh draw call)
  function makeWarmLightPoolTex() {
    const sz = 128;
    const c = document.createElement("canvas");
    c.width = sz; c.height = sz;
    const ctx = c.getContext("2d");
    const g = ctx.createRadialGradient(sz * 0.5, sz * 0.5, 2, sz * 0.5, sz * 0.5, sz * 0.5);
    g.addColorStop(0.0, "rgba(255, 200, 96, 1.0)");
    g.addColorStop(0.28, "rgba(255, 168, 48, 0.72)");
    g.addColorStop(0.62, "rgba(255, 140, 22, 0.24)");
    g.addColorStop(1.0, "rgba(255, 125, 10, 0.0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, sz, sz);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }
  const poolCoords = [];
  lampPositions.forEach(lp => poolCoords.push({ x: lp.x, y: 0.26, z: lp.z, d: 16.0 }));
  // 18 warm golden glow pools along Long Bridge twin decks (matches ledger/heroAdapter scale[1])
  const lbLedger = (window.SCU_LEDGER && Array.isArray(window.SCU_LEDGER.heroes))
    ? window.SCU_LEDGER.heroes.find(h => h.id === "longBridge")
    : null;
  const lbStart = (lbLedger && lbLedger.start) ? lbLedger.start : A.longBridge.start;
  const lbEnd = (lbLedger && lbLedger.end) ? lbLedger.end : A.longBridge.end;
  const lbScaleY = (lbLedger && Array.isArray(lbLedger.scale)) ? lbLedger.scale[1] : 1.15;
  for (let i = 0; i < 18; i++) {
    const t = (i + 0.5) / 18;
    const deckYWorld = (0.72 + 0.55 * Math.sin(t * Math.PI)) * lbScaleY + 0.14;
    poolCoords.push({
      x: lbStart[0] + (lbEnd[0] - lbStart[0]) * t,
      y: deckYWorld,
      z: lbStart[1] + (lbEnd[1] - lbStart[1]) * t,
      d: 15.0
    });
  }
  const lightPoolTex = makeWarmLightPoolTex();
  const lightPoolMat = new THREE.MeshStandardMaterial({
    map: lightPoolTex,
    color: 0xffa828,
    emissive: 0xff9820,
    emissiveMap: lightPoolTex,
    emissiveIntensity: 0.0,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    roughness: 1.0,
    metalness: 0.0,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3
  });
  lightPoolMat.userData.isLightPool = true;
  const lightPoolGeo = new THREE.PlaneGeometry(1, 1);
  lightPoolGeo.rotateX(-Math.PI / 2);
  const lightPoolIm = new THREE.InstancedMesh(lightPoolGeo, lightPoolMat, Math.max(1, poolCoords.length));
  lightPoolIm.castShadow = false;
  lightPoolIm.receiveShadow = false;
  lightPoolIm.visible = false;
  lightPoolIm.name = "Campus_Warm_LightPools";
  poolCoords.forEach((p, i) => {
    dummy.position.set(p.x, p.y, p.z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(p.d, 1, p.d);
    dummy.updateMatrix();
    lightPoolIm.setMatrixAt(i, dummy.matrix);
  });
  lightPoolIm.instanceMatrix.needsUpdate = true;
  roadsGroup.add(lightPoolIm);

  // ---------------------------------------------------------------------------
  // 8b. SCU Perimeter Wall (Red-Brick Pillars + Dark Wrought-Iron Fence, 3 Draw Calls)
  // ---------------------------------------------------------------------------
  const gateOpenings = [
    [601.3, -443.1, 38],  // East Gate
    [88.5, 355.0, 36],    // South Gate (real)
    [214.0, 294.0, 28],   // South Gate plaza gap
    [-967, 644, 32],      // SW Gate / Wenxing corner
    [-925, 385, 24]       // i创街 west exit
  ];
  const wallPlinths = [];
  const wallPillars = [];
  const wallFences = [];
  function isWallGap(mx, mz) {
    if (inAnyWater(mx, mz)) return true;
    for (let i = 0; i < gateOpenings.length; i++) {
      const g = gateOpenings[i];
      if (Math.hypot(mx - g[0], mz - g[1]) < g[2]) return true;
    }
    return false;
  }
  for (let i = 0; i < CAMPUS_BOUNDARY_POLY.length; i++) {
    const a = CAMPUS_BOUNDARY_POLY[i];
    const b = CAMPUS_BOUNDARY_POLY[(i + 1) % CAMPUS_BOUNDARY_POLY.length];
    const dx = b[0] - a[0], dz = b[1] - a[1];
    const len = Math.hypot(dx, dz);
    if (len < 2) continue;
    const yaw = Math.atan2(-dz, dx);
    const step = 12.0;
    const nSegs = Math.max(1, Math.round(len / step));
    for (let s = 0; s < nSegs; s++) {
      const t0 = s / nSegs, t1 = (s + 1) / nSegs;
      const x0 = a[0] + dx * t0, z0 = a[1] + dz * t0;
      const x1 = a[0] + dx * t1, z1 = a[1] + dz * t1;
      const mx = (x0 + x1) * 0.5, mz = (z0 + z1) * 0.5;
      const sl = Math.hypot(x1 - x0, z1 - z0);
      if (isWallGap(mx, mz)) continue;
      wallPlinths.push({ x: mx, z: mz, len: sl + 0.1, yaw });
      wallFences.push({ x: mx, z: mz, len: sl, yaw });
      if (!isWallGap(x0, z0)) wallPillars.push({ x: x0, z: z0, yaw });
    }
  }
  if (wallPlinths.length) {
    const wPlinthMat = new THREE.MeshStandardMaterial({ color: 0x7c7974, roughness: 0.88, metalness: 0.04 });
    const wPillarMat = new THREE.MeshStandardMaterial({ color: 0x863a2e, roughness: 0.82, metalness: 0.04 });
    const wFenceMat = new THREE.MeshStandardMaterial({ color: 0x2c3238, roughness: 0.52, metalness: 0.65 });
    const wPlinthIm = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.72, 0.48), wPlinthMat, wallPlinths.length);
    const wPillarIm = new THREE.InstancedMesh(new THREE.BoxGeometry(0.84, 2.75, 0.84), wPillarMat, Math.max(1, wallPillars.length));
    const wFenceIm = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1.80, 0.14), wFenceMat, wallFences.length);
    wPlinthIm.castShadow = true; wPlinthIm.receiveShadow = true;
    wPillarIm.castShadow = true; wPillarIm.receiveShadow = true;
    wFenceIm.castShadow = true; wFenceIm.receiveShadow = true;
    wPlinthIm.name = "SCU_Wall_Plinth";
    wPillarIm.name = "SCU_Wall_BrickPillars";
    wFenceIm.name = "SCU_Wall_IronFence";
    wallPlinths.forEach((w, i) => {
      dummy.position.set(w.x, 0.34, w.z);
      dummy.rotation.set(0, w.yaw, 0);
      dummy.scale.set(w.len, 1, 1);
      dummy.updateMatrix();
      wPlinthIm.setMatrixAt(i, dummy.matrix);
    });
    wallFences.forEach((w, i) => {
      dummy.position.set(w.x, 1.56, w.z);
      dummy.rotation.set(0, w.yaw, 0);
      dummy.scale.set(w.len, 1, 1);
      dummy.updateMatrix();
      wFenceIm.setMatrixAt(i, dummy.matrix);
    });
    wallPillars.forEach((w, i) => {
      dummy.position.set(w.x, 1.35, w.z);
      dummy.rotation.set(0, w.yaw, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      wPillarIm.setMatrixAt(i, dummy.matrix);
    });
    wPlinthIm.instanceMatrix.needsUpdate = true;
    wPillarIm.instanceMatrix.needsUpdate = true;
    wFenceIm.instanceMatrix.needsUpdate = true;
    roadsGroup.add(wPlinthIm, wPillarIm, wFenceIm);
  }

  // ---------------------------------------------------------------------------
  // 8c. Real Surrounding Urban Districts (Plan B: Low-Saturation Matte Context Blocks, 2 Draw Calls)
  //     Mapped to 川大江安花园, 南门商业, 金色校园广场/文星镇, 花红小区, 泰新路航空港, 大件路园区
  // ---------------------------------------------------------------------------
  function makeMutedUrbanTex(baseHex, winHex, cols, rows) {
    const c = document.createElement("canvas");
    c.width = 256; c.height = 256;
    const ctx = c.getContext("2d");
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, 256, 256);
    const cw = 256 / cols, rh = 256 / rows;
    ctx.fillStyle = winHex;
    for (let r = 0; r < rows; r++) {
      for (let col = 0; col < cols; col++) {
        ctx.fillRect(col * cw + cw * 0.20, r * rh + rh * 0.28, cw * 0.60, rh * 0.44);
      }
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.RepeatWrapping;
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }
  const offResBlocks = [];
  const offComBlocks = [];
  function distToPolyEdge(px, pz) {
    let best = 1e9;
    for (let i = 0; i < CAMPUS_BOUNDARY_POLY.length; i++) {
      const a = CAMPUS_BOUNDARY_POLY[i];
      const b = CAMPUS_BOUNDARY_POLY[(i + 1) % CAMPUS_BOUNDARY_POLY.length];
      best = Math.min(best, segDist2D(px, pz, a[0], a[1], b[0], b[1]));
    }
    return best;
  }
  function isOffCampusSpotClear(cx, cz, hw, hd) {
    if (isInsideCampus(cx, cz)) return false;
    if (distToPolyEdge(cx, cz) < Math.max(hw, hd) + 22) return false;
    if (inAnyWater(cx, cz)) return false;
    for (let i = 0; i < bBoxes.length; i++) {
      const bb = bBoxes[i];
      if (cx + hw + 6 > bb[0] && cx - hw - 6 < bb[1] && cz + hd + 6 > bb[2] && cz - hd - 6 < bb[3]) return false;
    }
    for (let i = 0; i < treeRoads.length; i++) {
      const rd = treeRoads[i];
      const pad = Math.max(hw, hd) + 5;
      if (cx + pad < rd.minX || cx - pad > rd.maxX || cz + pad < rd.minZ || cz - pad > rd.maxZ) continue;
      for (let j = 0; j < rd.pts.length - 1; j++) {
        const a = rd.pts[j], b = rd.pts[j + 1];
        if (segDist2D(cx, cz, a[0], a[1], b[0], b[1]) < rd.margin + Math.min(hw, hd) * 0.72) return false;
      }
    }
    return true;
  }
  function addDistrictGrid(x0, x1, z0, z1, stepX, stepZ, minH, maxH, minW, maxW, isComm, yawDeg) {
    const yaw = THREE.MathUtils.degToRad(yawDeg || 0);
    for (let gx = x0; gx <= x1; gx += stepX) {
      for (let gz = z0; gz <= z1; gz += stepZ) {
        const cx = gx + (rand() - 0.5) * stepX * 0.24;
        const cz = gz + (rand() - 0.5) * stepZ * 0.24;
        const w = minW + rand() * (maxW - minW);
        const d = (isComm ? 18 : 14) + rand() * (isComm ? 14 : 10);
        const h = minH + rand() * (maxH - minH);
        if (!isOffCampusSpotClear(cx, cz, w * 0.5, d * 0.5)) continue;
        (isComm ? offComBlocks : offResBlocks).push({ x: cx, z: cz, w, d, h, yaw: yaw + (rand() - 0.5) * 0.08 });
      }
    }
  }
  // Real surrounding neighborhoods mapped around SCU Jiang'an
  addDistrictGrid(-480, 420, 440, 820, 74, 62, 18, 34, 34, 52, false, 16);   // South: 川大江安花园
  addDistrictGrid(-280, 320, 390, 560, 68, 48, 8, 14, 28, 44, true, 16);     // South: 川大路二段商业裙楼
  addDistrictGrid(440, 960, 120, 760, 78, 66, 18, 32, 34, 52, false, -14);   // SE: 花红小区 / 羊双路
  addDistrictGrid(-1180, -560, 640, 920, 66, 54, 8, 15, 28, 42, true, 14);   // SW: 金色校园广场 / 文星镇商业街
  addDistrictGrid(-1280, -640, 760, 980, 78, 64, 20, 38, 34, 48, false, 14); // SW: 文星花园公寓群
  addDistrictGrid(-1420, -1100, -480, 600, 72, 68, 15, 26, 26, 40, false, 10); // West: 长城路一段公寓带
  addDistrictGrid(560, 1080, -820, -80, 82, 74, 22, 44, 32, 52, false, -52); // NE: 黄河中路一段 / 泰新路航空港
  addDistrictGrid(-1060, 260, -960, -730, 86, 68, 10, 18, 36, 58, true, 8);  // NW/N: 大件路文星段园区

  const offResMat = new THREE.MeshStandardMaterial({
    map: makeMutedUrbanTex("#b4b5b0", "rgba(92,98,104,0.34)", 6, 8),
    color: 0xc2c4c0, roughness: 0.90, metalness: 0.02
  });

  const offComMat = new THREE.MeshStandardMaterial({
    map: makeMutedUrbanTex("#a9a69f", "rgba(84,88,94,0.38)", 8, 4),
    color: 0xbab7b0, roughness: 0.88, metalness: 0.03
  });

  const offBlockGeo = new THREE.BoxGeometry(1, 1, 1);
  if (offResBlocks.length) {
    const offResIm = new THREE.InstancedMesh(offBlockGeo, offResMat, offResBlocks.length);
    offResIm.castShadow = false;
    offResIm.receiveShadow = true;
    offResIm.name = "OffCampus_Urban_Residential";
    offResBlocks.forEach((b, i) => {
      dummy.position.set(b.x, b.h * 0.5 - 0.05, b.z);
      dummy.rotation.set(0, b.yaw, 0);
      dummy.scale.set(b.w, b.h, b.d);
      dummy.updateMatrix();
      offResIm.setMatrixAt(i, dummy.matrix);
    });
    offResIm.instanceMatrix.needsUpdate = true;
    roadsGroup.add(offResIm);
  }
  if (offComBlocks.length) {
    const offComIm = new THREE.InstancedMesh(offBlockGeo, offComMat, offComBlocks.length);
    offComIm.castShadow = false;
    offComIm.receiveShadow = true;
    offComIm.name = "OffCampus_Urban_Commercial";
    offComBlocks.forEach((b, i) => {
      dummy.position.set(b.x, b.h * 0.5 - 0.05, b.z);
      dummy.rotation.set(0, b.yaw, 0);
      dummy.scale.set(b.w, b.h, b.d);
      dummy.updateMatrix();
      offComIm.setMatrixAt(i, dummy.matrix);
    });
    offComIm.instanceMatrix.needsUpdate = true;
    roadsGroup.add(offComIm);
  }
  // (e) Standing Lakeside Egrets (5 birds poised on shallow island banks)
  const standingEgrets = [];
  const legMat = new THREE.MeshStandardMaterial({ color: 0x3b3d38, roughness: 0.7 });
  const standSpots = [
    [-245, 56, 0.8], [-253, 58, 1.4], [-312, -14, -0.5], [-292, 6, 2.1], [-228, 59, -1.2]
  ];
  standSpots.forEach(([sx, sz, yaw], i) => {
    const g = new THREE.Group();
    g.position.set(sx, 0.12, sz);
    g.rotation.y = yaw;
    const legL = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.03, 1.15, 5), legMat);
    legL.position.set(-0.11, 0.52, 0);
    const legR = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.03, 1.15, 5), legMat);
    legR.position.set(0.11, 0.52, 0);
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.38, 7, 6), egretBodyMat);
    body.scale.set(0.75, 0.82, 1.42); body.position.set(0, 1.24, 0); body.castShadow = true;
    const neckPivot = new THREE.Group();
    neckPivot.position.set(0, 1.45, 0.36);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 0.95, 5), egretBodyMat);
    neck.position.set(0, 0.44, 0.08); neck.rotation.x = 0.18; neck.castShadow = true;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.12, 6, 5), egretBodyMat);
    head.position.set(0, 0.90, 0.16);
    const beak = new THREE.Mesh(egretBeakGeo, egretBeakMat);
    beak.position.set(0, 0.88, 0.45);
    neckPivot.add(neck, head, beak);
    g.add(legL, legR, body, neckPivot);
    g.scale.setScalar(1.18);
    waterGroup.add(g);
    standingEgrets.push({ group: g, neckPivot, phase: i * 1.4 });
  });

  // (f) 8 Swimming Ducks with animated concentric water ripple rings
  const ducks = [];
  const duckBodyMat = new THREE.MeshStandardMaterial({ color: 0x6e543e, roughness: 0.72 });
  const duckHeadMat = new THREE.MeshStandardMaterial({ color: 0x245a46, roughness: 0.62 });
  const duckBeakMat = new THREE.MeshStandardMaterial({ color: 0xdca432, roughness: 0.58 });
  const rippleMat = new THREE.MeshStandardMaterial({
    color: 0xd9eef5, roughness: 0.5, transparent: true, opacity: 0.34,
    side: THREE.DoubleSide, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3
  });
  const duckRippleGeo = new THREE.RingGeometry(0.55, 0.78, 18);
  duckRippleGeo.rotateX(-Math.PI / 2);
  const duckConfigs = [
    { cx: -242, cz: -4, rx: 14, rz: 10, speed: 0.36, phase: 0.0 },
    { cx: -238, cz: -8, rx: 12, rz: 9, speed: 0.41, phase: 1.9 },
    { cx: -268, cz: -36, rx: 16, rz: 11, speed: 0.33, phase: 3.1 },
    { cx: -275, cz: -128, rx: 18, rz: 13, speed: 0.30, phase: 0.7 },
    { cx: -292, cz: -158, rx: 15, rz: 12, speed: 0.35, phase: 2.5 },
    { cx: -335, cz: -198, rx: 16, rz: 12, speed: 0.32, phase: 4.3 },
    { cx: -215, cz: 32, rx: 14, rz: 9, speed: 0.38, phase: 5.2 },
    { cx: -262, cz: 17, rx: 12, rz: 8, speed: 0.34, phase: 1.2 }
  ];
  duckConfigs.forEach((cfg, i) => {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.42, 7, 6), duckBodyMat);
    body.scale.set(0.82, 0.62, 1.32); body.position.set(0, 0.24, 0); body.castShadow = true;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.20, 6, 5), duckHeadMat);
    head.position.set(0, 0.56, 0.40); head.castShadow = true;
    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.26, 5), duckBeakMat);
    beak.rotation.x = Math.PI / 2; beak.position.set(0, 0.52, 0.62);
    const ripple = new THREE.Mesh(duckRippleGeo, rippleMat);
    ripple.position.set(0, 0.14, 0);
    g.add(body, head, beak, ripple);
    g.scale.setScalar(1.22);
    waterGroup.add(g);
    ducks.push({ group: g, ripple, cx: cfg.cx, cz: cfg.cz, rx: cfg.rx, rz: cfg.rz, speed: cfg.speed, phase: cfg.phase, idx: i });
  });

  // (g) Long Bridge pier concentric water ripple rings
  const pierRipples = [];
  const pierRippleGeo = new THREE.RingGeometry(1.8, 2.35, 22);
  pierRippleGeo.rotateX(-Math.PI / 2);
  const pierRippleMat = new THREE.MeshStandardMaterial({
    color: 0xd0e9f2, roughness: 0.55, transparent: true, opacity: 0.26,
    side: THREE.DoubleSide, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3
  });
  for (let i = 1; i <= 9; i++) {
    const t = i / 10;
    const px = -71.74 + (-432.32 - (-71.74)) * t;
    const pz = 81.33 + (172.31 - 81.33) * t;
    if (lakeWaterClearance(px, pz) > -16) {
      const m = new THREE.Mesh(pierRippleGeo, pierRippleMat);
      m.position.set(px, 0.21, pz);
      waterGroup.add(m);
      pierRipples.push({ mesh: m, phase: i * 0.85 });
    }
  }

  // (h) Lakeside Weeping Willows (垂柳): outer lake rim + 12 on 友谊林岛 + 8 on 湖心西岛
  const willows = [];
  const willowSpots = [];
  if (lakePoly) {
    for (let i = 0; i < lakePoly.outer.length && willowSpots.length < 34; i += 9) {
      const p = lakePoly.outer[i];
      const next = lakePoly.outer[(i + 1) % lakePoly.outer.length];
      const dx = next[0] - p[0], dz = next[1] - p[1];
      const len = Math.hypot(dx, dz) || 1;
      const nx = -dz / len, nz = dx / len;
      let wx = p[0] + nx * 4.5, wz = p[1] + nz * 4.5;
      if (ptInPoly2D(wx, wz, lakePoly.outer)) {
        wx = p[0] - nx * 4.5; wz = p[1] - nz * 4.5;
      }
      if (ptInPoly2D(wx, wz, lakePoly.outer)) continue;
      if (wx > -192 && wx < -170 && wz > -36 && wz < -8) continue; // boardwalk entry
      if (Math.hypot(wx + 95.8, wz + 56.6) < 54) continue; // Library
      if (nearLongBridgeCorridor(wx, wz, 15.0)) continue; // Long Bridge
      if (Math.hypot(wx + 158, wz - 146) < 34) continue; // Waterfront Aud
      willowSpots.push([wx, wz]);
    }
    // Add 12 willows hugging 友谊林岛 (holes[0]) & 8 hugging 湖心西岛 (holes[1])
    [{ hIdx: 0, count: 12 }, { hIdx: 1, count: 8 }].forEach(sp => {
      const hole = lakePoly.holes && lakePoly.holes[sp.hIdx];
      if (!hole || hole.length < 3) return;
      const step = Math.max(1, Math.floor(hole.length / sp.count));
      let added = 0;
      for (let i = 0; i < hole.length && added < sp.count; i += step) {
        const p = hole[i];
        if (nearLongBridgeCorridor(p[0], p[1], 14.8)) continue;
        willowSpots.push([p[0], p[1]]);
        added++;
      }
    });
  }
  // Add ~24 weeping willows along Jiang'an River banks (total willows ~74-82)
  for (const w of D.waterPolygons) {
    if (w.kind !== "river") continue;
    let added = 0;
    for (let i = 0; i < w.outer.length && added < 12 && willowSpots.length < 80; i += 10) {
      const p = w.outer[i];
      const next = w.outer[(i + 1) % w.outer.length];
      const dx = next[0] - p[0], dz = next[1] - p[1];
      const len = Math.hypot(dx, dz) || 1;
      const nx = -dz / len, nz = dx / len;
      let wx = p[0] + nx * 4.2, wz = p[1] + nz * 4.2;
      if (inAnyWater(wx, wz)) { wx = p[0] - nx * 4.2; wz = p[1] - nz * 4.2; }
      if (inAnyWater(wx, wz) || hitBuildingOrPlaza(wx, wz)) continue;
      willowSpots.push([wx, wz]);
      added++;
    }
  }
  // Alpha-cutout drooping willow frond & layered cedar pine-bough textures (ZERO ConeGeometry toys!)
  function makePineBoughTex() {
    const c = document.createElement("canvas");
    c.width = 256; c.height = 256;
    const ctx = c.getContext("2d");
    ctx.clearRect(0, 0, 256, 256);
    let s = 3307;
    const r = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
    for (let i = 0; i < 160; i++) {
      const ang = r() * Math.PI * 2;
      const dist = 12 + Math.pow(r(), 0.72) * 98;
      const x = 128 + Math.cos(ang) * dist;
      const y = 128 + Math.sin(ang) * dist * 0.92;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(ang + (r() - 0.5) * 0.5);
      const dark = dist < 45;
      ctx.fillStyle = dark ? "#1d2e1e" : (r() > 0.45 ? "#2d452c" : "#3b5635");
      ctx.beginPath();
      ctx.ellipse(0, 0, 14 + r() * 14, 4.5 + r() * 3.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  }

  function makeWillowFrondTex() {
    const c = document.createElement("canvas");
    c.width = 256; c.height = 256;
    const ctx = c.getContext("2d");
    ctx.clearRect(0, 0, 256, 256);
    let s = 7717;
    const r = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
    for (let i = 0; i < 42; i++) {
      const sx = 24 + r() * 208;
      const len = 110 + r() * 130;
      ctx.strokeStyle = r() > 0.4 ? "#4d6b41" : "#3c5733";
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(sx, 8 + r() * 24);
      ctx.quadraticCurveTo(sx + (r() - 0.5) * 18, len * 0.55, sx + (r() - 0.5) * 26, len);
      ctx.stroke();
      for (let d = 16; d < len; d += 12) {
        ctx.fillStyle = r() > 0.35 ? "#5a7a4b" : "#446138";
        ctx.beginPath();
        ctx.ellipse(sx + (r() - 0.5) * 14, d, 3.2, 6.8, (r() - 0.5) * 0.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  }

  const pineBoughTex = makePineBoughTex();
  const willowFrondTex = makeWillowFrondTex();
  const willowMat = new THREE.MeshStandardMaterial({
    color: 0xbacaa8, map: willowFrondTex, alphaTest: 0.32, side: THREE.DoubleSide, roughness: 0.84, metalness: 0.0
  });
  const cedarMat = new THREE.MeshStandardMaterial({
    color: 0xbfd0b8, map: pineBoughTex, alphaTest: 0.32, side: THREE.DoubleSide, roughness: 0.88, metalness: 0.0
  });
  const wTrunkGeo = new THREE.CylinderGeometry(0.24, 0.42, 6.2, 6);
  const wCardGeo = new THREE.PlaneGeometry(5.6, 6.4);
  willowSpots.forEach(([wx, wz], i) => {
    const g = new THREE.Group();
    g.position.set(wx, 0.0, wz);
    const trunk = new THREE.Mesh(wTrunkGeo, timberPostMat);
    trunk.position.set(0, 2.9, 0);
    trunk.rotation.z = 0.14;
    trunk.castShadow = true;
    const crown = new THREE.Group();
    crown.position.set(0.35, 5.2, 0);
    // 4 crossed drooping frond cards replace the toy cone
    for (let k = 0; k < 4; k++) {
      const card = new THREE.Mesh(wCardGeo, willowMat);
      card.rotation.y = (k / 4) * Math.PI + (i % 3) * 0.25;
      card.position.set(Math.cos(k * 1.57) * 0.4, -0.6, Math.sin(k * 1.57) * 0.4);
      card.castShadow = true;
      card.receiveShadow = true;
      crown.add(card);
    }
    g.add(trunk, crown);
    treesGroup.add(g);
    willows.push({ crown, phase: i * 0.7 });
  });

  // (i) 12 Layered Alpha-Cutout Cedars (雪松) framing Library peninsula & 不高山 (zero ConeGeometry!)
  const cedarCoords = [
    // Library peninsula accents (outside building box)
    [-38, -28, 12.5], [-42, -88, 13.5], [-152, -96, 11.8], [-158, -12, 12.2], [-96, -118, 13.0], [-48, -56, 11.5],
    // 不高山 shoulders
    [bh.cx - 72, bh.cz + 26, 15.0], [bh.cx - 58, bh.cz - 34, 14.2], [bh.cx + 68, bh.cz - 22, 14.8],
    [bh.cx + 54, bh.cz + 38, 13.6], [bh.cx - 12, bh.cz + 58, 14.5], [bh.cx + 22, bh.cz - 52, 15.2]
  ];
  const cedarBoughGeo = new THREE.PlaneGeometry(1.0, 1.0);
  cedarCoords.forEach(([cx, cz, h], idx) => {
    const g = new THREE.Group();
    const isHill = Math.hypot(cx - bh.cx, cz - bh.cz) < 120;
    const baseY = isHill ? Math.max(0, bugao.heightFn(cx - bh.cx, cz - bh.cz) - 0.3) : 0.0;
    g.position.set(cx, baseY, cz);
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.44, h * 0.88, 7), timberPostMat);
    trunk.position.y = h * 0.44;
    trunk.castShadow = true;
    trunk.receiveShadow = true;
    g.add(trunk);
    // 7 irregular layered pine-bough decks + subtle vertical cross cards
    for (let t = 0; t < 7; t++) {
      const frac = t / 6;
      const span = (1.0 - frac * 0.68) * (7.2 + (idx % 3) * 0.8);
      const y = h * (0.28 + frac * 0.64);
      const flat = new THREE.Mesh(cedarBoughGeo, cedarMat);
      flat.rotation.x = -Math.PI / 2 + (Math.sin(idx + t * 2.1) * 0.14);
      flat.rotation.z = t * 1.15 + idx * 0.7;
      flat.scale.set(span, span * 0.92, 1);
      flat.position.set(Math.cos(t * 2.3) * 0.35, y, Math.sin(t * 1.9) * 0.35);
      flat.castShadow = true;
      flat.receiveShadow = true;
      g.add(flat);
      if (t % 2 === 0) {
        const tilt = new THREE.Mesh(cedarBoughGeo, cedarMat);
        tilt.rotation.y = t * 1.4 + idx;
        tilt.rotation.x = 0.25;
        tilt.scale.set(span * 0.78, span * 0.50, 1);
        tilt.position.set(0, y + 0.3, 0);
        tilt.castShadow = true;
        g.add(tilt);
      }
    }
    treesGroup.add(g);
  });

  // ---------------------------------------------------------------------------
  // 9. Round 5 Cultural Details: 3-Tier Shrub Borders & Flower Beds, East Gate
  //    Motto Stone, Bugao Hill Inscribed Boulder & 9 SCU VIS Wayfinding Signs
  // ---------------------------------------------------------------------------
  // (a) 3-tier trimmed shrubs (红继木 / 金叶女贞 / 冬青球) & seasonal flower clusters
  const loropetalumMat = new THREE.MeshStandardMaterial({ color: 0x693137, roughness: 0.88 });
  const privetMat = new THREE.MeshStandardMaterial({ color: 0x829140, roughness: 0.86 });
  const boxwoodMat = new THREE.MeshStandardMaterial({ color: 0x2f4828, roughness: 0.86 });
  const flowerMats = [
    new THREE.MeshStandardMaterial({ color: 0x944348, roughness: 0.82 }), // muted rose/cosmos
    new THREE.MeshStandardMaterial({ color: 0xb57b88, roughness: 0.82 }), // dusty pink
    new THREE.MeshStandardMaterial({ color: 0xb89448, roughness: 0.82 })  // muted marigold
  ];
  const shrubRed = [], shrubGold = [], shrubGreen = [], flowerBuckets = [[], [], []];
  function scatterShrubPatch(cx, cz, rx, rz, count, withFlowers) {
    let placed = 0, guard = 0;
    while (placed < count && guard < count * 8) {
      guard++;
      const px = cx + (rand() - 0.5) * rx * 2;
      const pz = cz + (rand() - 0.5) * rz * 2;
      if (inAnyWater(px, pz)) continue;
      if (bBoxes.some(bb => px > bb[0] - 2 && px < bb[1] + 2 && pz > bb[2] - 2 && pz < bb[3] + 2)) continue;
      const r = rand();
      const s = 0.95 + rand() * 0.75;
      if (r < 0.34) shrubRed.push({ x: px, z: pz, s });
      else if (r < 0.66) shrubGold.push({ x: px, z: pz, s });
      else shrubGreen.push({ x: px, z: pz, s: s * 0.92 });
      if (withFlowers && rand() < 0.58) {
        const fi = Math.floor(rand() * 3);
        flowerBuckets[fi].push({ x: px + (rand() - 0.5) * 2.2, z: pz + (rand() - 0.5) * 2.2, s: 0.55 + rand() * 0.45 });
      }
      placed++;
    }
  }
  scatterShrubPatch(565, -420, 26, 20, 26, true);   // East Gate inner plaza
  scatterShrubPatch(218, 266, 24, 14, 22, true);    // South Gate welcome plaza
  scatterShrubPatch(-96, -12, 34, 10, 20, true);    // Library south promenade
  scatterShrubPatch(-168, -22, 10, 18, 12, true);   // Library west boardwalk entry
  // Friendship Forest island (holes[0]) shrub understory
  if (lakePoly && lakePoly.holes && lakePoly.holes[0]) {
    const h0 = lakePoly.holes[0];
    let added = 0, tries = 0;
    while (added < 22 && tries < 220) {
      tries++;
      const px = -260 + rand() * 90, pz = 50 + rand() * 75;
      if (!ptInPoly2D(px, pz, h0) || nearLongBridgeCorridor(px, pz, 14.5)) continue;
      const r = rand(), s = 1.0 + rand() * 0.65;
      if (r < 0.34) shrubRed.push({ x: px, z: pz, s });
      else if (r < 0.66) shrubGold.push({ x: px, z: pz, s });
      else shrubGreen.push({ x: px, z: pz, s: s * 0.92 });
      added++;
    }
  }
  // Youth Plaza outer landscaped ring
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const px = -539.9 + Math.cos(a) * 55.5;
    const pz = 171.2 + Math.sin(a) * 55.5;
    if (inAnyWater(px, pz)) continue;
    if (i % 3 === 0) shrubRed.push({ x: px, z: pz, s: 1.15 });
    else if (i % 3 === 1) shrubGold.push({ x: px, z: pz, s: 1.08 });
    else shrubGreen.push({ x: px, z: pz, s: 1.05 });
    if (i % 2 === 0) flowerBuckets[i % 3].push({ x: px + Math.cos(a) * 1.8, z: pz + Math.sin(a) * 1.8, s: 0.72 });
  }
  // Axial Canal greenbelt accents
  for (let s = -220; s <= 220; s += 38) {
    if (s > -36 && s < 36) continue;
    [-24.2, 24.2].forEach((off, idx) => {
      const px = cMidX + cUx * s + cPx * off;
      const pz = cMidZ + cUz * s + cPz * off;
      if (!inAnyWater(px, pz)) {
        if ((Math.abs(s) + idx) % 2 === 0) shrubRed.push({ x: px, z: pz, s: 1.05 });
        else shrubPrivOrGold(px, pz);
        flowerBuckets[Math.abs(s + idx) % 3].push({ x: px + cPx * (off > 0 ? 1.5 : -1.5), z: pz + cPz * (off > 0 ? 1.5 : -1.5), s: 0.65 });
      }
    });
  }
  function shrubPrivOrGold(px, pz) { shrubGold.push({ x: px, z: pz, s: 1.0 }); }

  const shrubGeo = new THREE.SphereGeometry(1.0, 8, 6);
  const bedFlowerGeo = new THREE.DodecahedronGeometry(0.62, 0);
  const flowerImList = [];
  [
    { list: shrubRed, mat: loropetalumMat, sy: 0.58 },
    { list: shrubGold, mat: privetMat, sy: 0.56 },
    { list: shrubGreen, mat: boxwoodMat, sy: 0.78 }
  ].forEach(b => {
    if (!b.list.length) return;
    const im = new THREE.InstancedMesh(shrubGeo, b.mat, b.list.length);
    im.castShadow = true; im.receiveShadow = true;
    b.list.forEach((it, i) => {
      dummy.position.set(it.x, it.s * b.sy * 0.55, it.z);
      dummy.rotation.set(0, i * 0.7, 0);
      dummy.scale.set(it.s * 1.15, it.s * b.sy, it.s * 1.15);
      dummy.updateMatrix();
      im.setMatrixAt(i, dummy.matrix);
    });
    im.instanceMatrix.needsUpdate = true;
    treesGroup.add(im);
  });
  flowerBuckets.forEach((list, fi) => {
    if (!list.length) return;
    const im = new THREE.InstancedMesh(bedFlowerGeo, flowerMats[fi], list.length);
    im.castShadow = false; im.receiveShadow = true;
    list.forEach((it, i) => {
      dummy.position.set(it.x, 0.34, it.z);
      dummy.rotation.set(0, i * 1.1, 0);
      dummy.scale.set(it.s * 1.25, it.s * 0.55, it.s * 1.25);
      dummy.updateMatrix();
      im.setMatrixAt(i, dummy.matrix);
    });
    im.instanceMatrix.needsUpdate = true;
    treesGroup.add(im);
    flowerImList.push(im);
  });

  // (b) East Gate 「海纳百川 有容乃大」校训石 (axial canal NE plaza at 569.2, -431.0)
  function makeStoneTextTex(bg, line1, line2, textCol, accentCol) {
    const c = document.createElement("canvas");
    c.width = 512; c.height = 256;
    const ctx = c.getContext("2d");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 512, 256);
    ctx.strokeStyle = "rgba(80,74,66,0.28)";
    ctx.lineWidth = 6;
    ctx.strokeRect(10, 10, 492, 236);
    ctx.fillStyle = textCol;
    ctx.textAlign = "center";
    ctx.font = "bold 68px serif";
    ctx.fillText(line1, 256, line2 ? 112 : 148);
    if (line2) {
      ctx.font = "bold 64px serif";
      ctx.fillText(line2, 256, 198);
    }
    if (accentCol) {
      ctx.fillStyle = accentCol;
      ctx.fillRect(430, 178, 34, 34);
      ctx.fillStyle = "#f4efe6";
      ctx.font = "bold 18px serif";
      ctx.fillText("川大", 447, 202);
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  }
  const mottoGroup = new THREE.Group();
  mottoGroup.position.set(567.2, 0.0, -438.0);
  mottoGroup.rotation.y = THREE.MathUtils.degToRad(128);
  const mottoBaseMat = new THREE.MeshStandardMaterial({ color: 0x67635c, roughness: 0.84 });
  const mottoRockMat = new THREE.MeshStandardMaterial({ color: 0xbcb6ac, roughness: 0.80 });
  const mottoInfo = U.makeInfo("四川大学校训石", "东门中轴迎宾广场花岗岩校训石，正面镌刻「海纳百川 有容乃大」，背面镌刻校风「严谨 勤奋 求是 创新」。", 567.2, -438.0, 2.5);
  const mPlinth = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.85, 3.2), mottoBaseMat);
  mPlinth.position.y = 0.25; mPlinth.castShadow = true; mPlinth.receiveShadow = true; mPlinth.userData = { info: mottoInfo };
  const mSlab = new THREE.Mesh(new THREE.BoxGeometry(7.2, 4.2, 1.45), mottoRockMat);
  mSlab.position.y = 2.65; mSlab.castShadow = true; mSlab.receiveShadow = true; mSlab.userData = { info: mottoInfo };
  const mShoulderL = new THREE.Mesh(new THREE.BoxGeometry(1.4, 3.1, 1.32), mottoRockMat);
  mShoulderL.position.set(-3.9, 2.05, 0.04); mShoulderL.rotation.z = 0.12; mShoulderL.castShadow = true; mShoulderL.receiveShadow = true;
  const mShoulderR = new THREE.Mesh(new THREE.BoxGeometry(1.3, 2.8, 1.28), mottoRockMat);
  mShoulderR.position.set(3.85, 1.9, -0.04); mShoulderR.rotation.z = -0.10; mShoulderR.castShadow = true; mShoulderR.receiveShadow = true;
  const mottoFrontMat = new THREE.MeshStandardMaterial({
    map: makeStoneTextTex("#c2bcb2", "海纳百川", "有容乃大", "#8c1d24", "#8c1d24"),
    roughness: 0.72, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2
  });
  const mottoBackMat = new THREE.MeshStandardMaterial({
    map: makeStoneTextTex("#c2bcb2", "严谨 勤奋", "求是 创新", "#8a682a", "#8c1d24"),
    roughness: 0.72, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2
  });
  const mFront = new THREE.Mesh(new THREE.PlaneGeometry(6.6, 3.4), mottoFrontMat);
  mFront.position.set(0, 2.68, 0.76); mFront.receiveShadow = true; mFront.userData = { info: mottoInfo };
  const mBack = new THREE.Mesh(new THREE.PlaneGeometry(6.6, 3.4), mottoBackMat);
  mBack.position.set(0, 2.68, -0.76); mBack.rotation.y = Math.PI; mBack.receiveShadow = true; mBack.userData = { info: mottoInfo };
  // Flanking low warm washlights (isLampGlobe)
  [-3.4, 3.4].forEach(lx => {
    const wlBase = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.55, 0.42), lampPoleMat);
    wlBase.position.set(lx, 0.90, 1.25); wlBase.castShadow = true;
    const wlGlow = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), lampGlobeMat);
    wlGlow.position.set(lx, 1.26, 1.25);
    mottoGroup.add(wlBase, wlGlow);
  });
  mottoGroup.add(mPlinth, mSlab, mShoulderL, mShoulderR, mFront, mBack);
  roadsGroup.add(mottoGroup);

  // (c) 不高山 「不高山」红字景石碑 at approach trail (-635, -295) grounded to terrain
  const bgStoneX = -635, bgStoneZ = -295;
  const bgLocalX = (bgStoneX - bh.cx) * bugao.cosR - (bgStoneZ - bh.cz) * bugao.sinR;
  const bgLocalZ = (bgStoneX - bh.cx) * bugao.sinR + (bgStoneZ - bh.cz) * bugao.cosR;
  const bgGroundY = Math.max(0.0, bugao.heightFn(bgLocalX, bgLocalZ));
  const bugaoStoneGroup = new THREE.Group();
  bugaoStoneGroup.position.set(bgStoneX, bgGroundY - 0.15, bgStoneZ);
  bugaoStoneGroup.rotation.y = THREE.MathUtils.degToRad(58);
  const bgInfo = U.makeInfo("不高山景石碑", "不高山步道入口青灰自然景石，正面朱红阴刻「不高山」三字。", bgStoneX, bgStoneZ, bgGroundY + 2);
  const bgRockMat = new THREE.MeshStandardMaterial({ color: 0x7c8082, roughness: 0.88 });
  const bgRock = new THREE.Mesh(new THREE.BoxGeometry(4.4, 3.3, 1.7), bgRockMat);
  bgRock.position.y = 1.45; bgRock.castShadow = true; bgRock.receiveShadow = true; bgRock.userData = { info: bgInfo };
  const bgFace = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 2.3), new THREE.MeshStandardMaterial({
    map: makeStoneTextTex("#828688", "不 高 山", "", "#a82424", null),
    roughness: 0.78, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2
  }));
  bgFace.position.set(0, 1.55, 0.88); bgFace.receiveShadow = true; bgFace.userData = { info: bgInfo };
  bugaoStoneGroup.add(bgRock, bgFace);
  hillsGroup.add(bugaoStoneGroup);

  // (d) 9 SCU VIS Campus Wayfinding Signs (gray metal pillar + crimson top bar + bilingual white text)
  function makeVisSignTex(titleZh, titleEn, dirLine) {
    const c = document.createElement("canvas");
    c.width = 512; c.height = 256;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#484e56";
    ctx.fillRect(0, 0, 512, 256);
    ctx.fillStyle = "#8c1d24";
    ctx.fillRect(0, 0, 512, 52);
    ctx.fillStyle = "#f7f4ef";
    ctx.font = "bold 24px sans-serif";
    ctx.textAlign = "left";
    ctx.fillText("四川大学  SICHUAN UNIVERSITY", 24, 34);
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 46px sans-serif";
    ctx.fillText(titleZh, 28, 128);
    ctx.fillStyle = "#d5dae0";
    ctx.font = "22px sans-serif";
    ctx.fillText(titleEn, 28, 166);
    ctx.fillStyle = "#e5c886";
    ctx.font = "bold 22px sans-serif";
    ctx.fillText(dirLine, 28, 218);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  }
  const visPostMat = new THREE.MeshStandardMaterial({ color: 0x4b5158, roughness: 0.56, metalness: 0.48 });
  const visCapMat = new THREE.MeshStandardMaterial({ color: 0x8c1d24, roughness: 0.48, metalness: 0.22 });
  const visSigns = [
    { x: 574, z: -418, yaw: -0.88, zh: "东门广场", en: "East Gate Plaza", dir: "↑ 校训石 · 交叉学科大楼" },
    { x: 232, z: 266, yaw: 0.15, zh: "南门迎宾广场", en: "South Gate Plaza", dir: "↑ 综合楼 · 知识广场" },
    { x: -32, z: -26, yaw: -0.55, zh: "江安图书馆", en: "Jiangan Library", dir: "← 赏荷栈桥 · 明远湖" },
    { x: -482, z: 224, yaw: 0.65, zh: "青春广场", en: "Youth Plaza", dir: "← 西园一餐厅 · 宿舍区" },
    { x: -32, z: 62, yaw: -0.30, zh: "第一教学楼", en: "No.1 Teaching Bldg", dir: "← 水上报告厅 · 长桥" },
    { x: 432, z: -398, yaw: -0.78, zh: "文科楼群", en: "Liberal Arts Complex", dir: "→ 东门 · 景观水道" },
    { x: 142, z: 248, yaw: 0.35, zh: "明远楼 · 行政楼", en: "Admin Building", dir: "→ 南门 · 综合楼" },
    { x: 612, z: -305, yaw: -1.10, zh: "交叉学科大楼", en: "Interdisciplinary Bldg", dir: "↑ 体育馆 · 东门" },
    { x: 118, z: -72, yaw: 0.85, zh: "历史文化长廊", en: "History Corridor", dir: "→ 景观水道 · 五球灯" }
  ];
  visSigns.forEach(vs => {
    const sg = new THREE.Group();
    sg.position.set(vs.x, 0.0, vs.z);
    sg.rotation.y = vs.yaw;
    const sInfo = U.makeInfo(`【VIS 导视】${vs.zh}`, `${vs.en} · ${vs.dir}`, vs.x, vs.z, 2.2);
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.24, 0.55), mottoBaseMat);
    base.position.y = 0.12; base.castShadow = true; base.receiveShadow = true;
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.28, 3.6, 0.22), visPostMat);
    post.position.set(-1.05, 1.8, 0); post.castShadow = true; post.receiveShadow = true;
    const postR = new THREE.Mesh(new THREE.BoxGeometry(0.28, 3.6, 0.22), visPostMat);
    postR.position.set(1.05, 1.8, 0); postR.castShadow = true; postR.receiveShadow = true;
    const board = new THREE.Mesh(new THREE.BoxGeometry(2.65, 1.35, 0.18), visPostMat);
    board.position.set(0, 2.85, 0); board.castShadow = true; board.receiveShadow = true; board.userData = { info: sInfo };
    const topStrip = new THREE.Mesh(new THREE.BoxGeometry(2.68, 0.16, 0.21), visCapMat);
    topStrip.position.set(0, 3.58, 0); topStrip.castShadow = true;
    const faceMat = new THREE.MeshStandardMaterial({
      map: makeVisSignTex(vs.zh, vs.en, vs.dir), roughness: 0.45, metalness: 0.12,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2
    });
    const f1 = new THREE.Mesh(new THREE.PlaneGeometry(2.56, 1.28), faceMat);
    f1.position.set(0, 2.85, 0.105); f1.receiveShadow = true; f1.userData = { info: sInfo };
    const f2 = new THREE.Mesh(new THREE.PlaneGeometry(2.56, 1.28), faceMat);
    f2.position.set(0, 2.85, -0.105); f2.rotation.y = Math.PI; f2.receiveShadow = true; f2.userData = { info: sInfo };
    sg.add(base, post, postR, board, topStrip, f1, f2);
    roadsGroup.add(sg);
  });

  // Round 14: Real-Scale 3D Golden Ginkgo Carpet (2,000 canal + 1,200 under-tree = 3,200 leaves, 15–25cm!)
  const fallenGinkgoItems = [];
  const cosC = Math.cos(THREE.MathUtils.degToRad(ac.angleDeg));
  const sinC = Math.sin(THREE.MathUtils.degToRad(ac.angleDeg));
  // 2,000 crisp real-scale fan leaves along axial canal promenades (y=0.295+ clear of carpet strip y=0.288)
  for (let i = 0; i < 2000; i++) {
    const u = -265 + rand() * 530;
    if (u > -36 && u < 36) continue;
    if (Math.abs(u + 155) < 5 || Math.abs(u + 75) < 5 || Math.abs(u - 85) < 5 || Math.abs(u - 185) < 5) continue;
    const side = rand() < 0.5 ? -1 : 1;
    const zLocal = side * (12.0 + rand() * 10.2);
    const wx = cMidX + u * cosC + zLocal * sinC;
    const wz = cMidZ - u * sinC + zLocal * cosC;
    fallenGinkgoItems.push({ x: wx, y: 0.295 + (i % 4) * 0.004, z: wz, s: 0.16 + rand() * 0.12, yaw: rand() * Math.PI * 2 });
  }
  // 1,200 real-scale leaves beneath campus ginkgoTrees[]
  for (let i = 0; i < 1200 && ginkgoTrees.length; i++) {
    const tr = ginkgoTrees[i % ginkgoTrees.length];
    const ang = rand() * Math.PI * 2;
    const rad = 0.6 + rand() * (tr.crownR * 1.15);
    const wx = tr.x + Math.cos(ang) * rad;
    const wz = tr.z + Math.sin(ang) * rad;
    if (inAnyWater(wx, wz)) continue;
    fallenGinkgoItems.push({ x: wx, y: tr.baseY + 0.30 + (i % 3) * 0.004, z: wz, s: 0.16 + rand() * 0.12, yaw: rand() * Math.PI * 2 });
  }
  const fallenMat = new THREE.MeshStandardMaterial({
    map: ginkgoLeafTex,
    color: 0xebb022,
    alphaTest: 0.26,
    roughness: 0.76,
    metalness: 0.02,
    transparent: true,
    opacity: 0.0,
    side: THREE.DoubleSide,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2
  });
  const fallenGinkgoIm = new THREE.InstancedMesh(ginkgoLeafGeo, fallenMat, Math.max(1, fallenGinkgoItems.length));
  fallenGinkgoIm.receiveShadow = true;
  fallenGinkgoIm.castShadow = false;
  fallenGinkgoIm.visible = false;
  const carpetPalette = [0xffe033, 0xffcc18, 0xf7b810, 0xffe85c, 0xf2a90e];
  fallenGinkgoItems.forEach((it, i) => {
    dummy.position.set(it.x, it.y, it.z);
    dummy.rotation.set((rand() - 0.5) * 0.14, it.yaw, (rand() - 0.5) * 0.14);
    dummy.scale.set(it.s, it.s, it.s);
    dummy.updateMatrix();
    fallenGinkgoIm.setMatrixAt(i, dummy.matrix);
    if (fallenGinkgoIm.setColorAt) {
      gColTmp.setHex(carpetPalette[i % carpetPalette.length]);
      fallenGinkgoIm.setColorAt(i, gColTmp);
    }
  });
  fallenGinkgoIm.instanceMatrix.needsUpdate = true;
  if (fallenGinkgoIm.instanceColor) fallenGinkgoIm.instanceColor.needsUpdate = true;
  treesGroup.add(fallenGinkgoIm);
  const fallenIm = fallenGinkgoIm;

  // Fine micro-leaf golden carpet decal strips flanking the axial canal avenue (y=0.288, feathered edges)
  function makeGinkgoCarpetTex() {
    const sz = 512;
    const c = document.createElement("canvas");
    c.width = sz; c.height = sz;
    const ctx = c.getContext("2d");
    ctx.clearRect(0, 0, sz, sz);
    let cs = 4421;
    const cr = () => { cs = (cs * 16807) % 2147483647; return (cs - 1) / 2147483646; };
    const cols = ["#ffe033", "#ffcc18", "#f7b810", "#ffe85c", "#f2a90e"];
    for (let i = 0; i < 820; i++) {
      const u = cr();
      const v = cr();
      // Feather density gently along lateral walkway edges only (seamless across U repeat!)
      const edgeY = Math.min(v, 1 - v);
      const edgeKeep = Math.min(1, edgeY * 4.6);
      if (cr() > edgeKeep + 0.06) continue;
      const lx = u * sz;
      const ly = v * sz;
      // repeat(20, 1) on 215x10.6m => ~2.08cm/px isotropic! r=4.5..7.5 => ~15–25cm real leaves
      const r = 4.5 + cr() * 3.0;
      const rot = cr() * Math.PI * 2;
      const alpha = 0.66 + cr() * 0.30;
      const col = cols[i % cols.length];
      // Wrap horizontally if leaf touches U=0/1 seam
      const xOffsets = [0];
      if (lx < r * 1.2) xOffsets.push(sz);
      else if (lx > sz - r * 1.2) xOffsets.push(-sz);
      for (let xo = 0; xo < xOffsets.length; xo++) {
        ctx.save();
        ctx.translate(lx + xOffsets[xo], ly);
        ctx.rotate(rot);
        ctx.fillStyle = col;
        ctx.globalAlpha = alpha;
        ctx.beginPath();
        ctx.moveTo(0, r * 0.28);
        ctx.lineTo(-r * 0.85, -r * 0.38);
        ctx.lineTo(-r * 0.42, -r * 0.90);
        ctx.lineTo(0, -r * 0.56);
        ctx.lineTo(r * 0.42, -r * 0.90);
        ctx.lineTo(r * 0.85, -r * 0.38);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(20, 1);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  }
  const carpetMat = new THREE.MeshStandardMaterial({
    map: makeGinkgoCarpetTex(),
    color: 0xffffff,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
    roughness: 0.80,
    metalness: 0.0,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2
  });
  const carpetGroup = new THREE.Group();
  carpetGroup.visible = false;
  const carpetGeo = new THREE.PlaneGeometry(215, 10.6);
  carpetGeo.rotateX(-Math.PI / 2);
  // 4 organic carpet strips covering SW & NE segments on both sides (skipping central gap [-36, 36])
  [[-154, -16.8], [-154, 16.8], [154, -16.8], [154, 16.8]].forEach(([cu, cz]) => {
    const strip = new THREE.Mesh(carpetGeo, carpetMat);
    strip.position.set(cu, 0.288, cz);
    strip.receiveShadow = true;
    strip.castShadow = false;
    carpetGroup.add(strip);
  });
  cGroup.add(carpetGroup);

  // Round 7: 3D Aerodynamic Tumbling Particles (600 InstancedMesh curved petals/leaves/snowflakes)
  const particleCount = 600;
  const pPos = new Float32Array(particleCount * 3);
  const pRot = new Float32Array(particleCount * 3);
  const pRotSpeed = new Float32Array(particleCount * 3);
  const pSeeds = new Float32Array(particleCount * 3);
  for (let i = 0; i < particleCount; i++) {
    pPos[i * 3] = -820 + rand() * 1440;
    pPos[i * 3 + 1] = 2 + rand() * 88;
    pPos[i * 3 + 2] = -500 + rand() * 920;
    pRot[i * 3] = rand() * Math.PI * 2;
    pRot[i * 3 + 1] = rand() * Math.PI * 2;
    pRot[i * 3 + 2] = rand() * Math.PI * 2;
    pRotSpeed[i * 3] = (rand() - 0.5) * 3.8;
    pRotSpeed[i * 3 + 1] = (rand() - 0.5) * 2.6;
    pRotSpeed[i * 3 + 2] = (rand() - 0.5) * 3.4;
    pSeeds[i * 3] = 0.65 + rand() * 0.78;     // speed factor
    pSeeds[i * 3 + 1] = rand() * Math.PI * 2; // phase
    pSeeds[i * 3 + 2] = 0.55 + rand() * 1.15; // flutter amplitude
  }
  // Gently cupped 3D petal / leaf / snowflake blade (2 arched triangles)
  const petalGeo = new THREE.BufferGeometry();
  petalGeo.setAttribute("position", new THREE.Float32BufferAttribute([
    0.0, 0.0, -0.58,
    0.44, 0.14, 0.0,
    -0.44, 0.14, 0.0,
    -0.44, 0.14, 0.0,
    0.44, 0.14, 0.0,
    0.0, -0.06, 0.58
  ], 3));
  petalGeo.computeVertexNormals();
  const pMat = new THREE.MeshStandardMaterial({
    color: 0xf6de90,
    emissive: 0x000000,
    emissiveIntensity: 0.0,
    roughness: 0.56,
    metalness: 0.0,
    side: THREE.DoubleSide
  });
  const particleIm = new THREE.InstancedMesh(petalGeo, pMat, particleCount);
  particleIm.frustumCulled = false;
  particleIm.castShadow = false;
  particleIm.receiveShadow = false;
  particleIm.name = "Seasonal_3D_Particles";
  for (let i = 0; i < particleCount; i++) {
    dummy.position.set(pPos[i * 3], pPos[i * 3 + 1], pPos[i * 3 + 2]);
    dummy.rotation.set(pRot[i * 3], pRot[i * 3 + 1], pRot[i * 3 + 2]);
    dummy.scale.setScalar(1.0);
    dummy.updateMatrix();
    particleIm.setMatrixAt(i, dummy.matrix);
  }
  particleIm.instanceMatrix.needsUpdate = true;
  treesGroup.add(particleIm);

  const seasonalAssets = {
    groundMat,
    outerUrbanMat,
    offCampusCounts: {
      residential: offResBlocks.length,
      commercial: offComBlocks.length,
      wallPillars: wallPillars.length,
      wallFences: wallFences.length
    },
    parkMat,
    hillMat,
    leafMats,
    canopyIms,
    lotus: {
      group: lotusGroup,
      padIm, padItems, padMat,
      stemIm, stemItems, stemMat,
      pinkIm, pinkItems, pinkMat,
      whiteIm, whiteItems, whiteMat,
      budIm, budItems, budMat,
      podIm, podItems, podMat
    },
    reeds: {
      group: reedGroup,
      stalkMat: reedStalkMat,
      plumeMat: reedPlumeMat
    },
    egrets,
    standingEgrets,
    ducks,
    pierRipples,
    willows,
    willowMat,
    parkForestCounts,
    cedarMat,
    plumMat,
    shrubMats: { loropetalumMat, privetMat, boxwoodMat },
    flowerMats,
    flowerImList,
    lampGlobeMats,
    lampPositions,
    lightPool: {
      im: lightPoolIm,
      mat: lightPoolMat,
      count: poolCoords.length
    },
    fallenLeaves: {
      mesh: fallenGinkgoIm,
      mat: fallenMat,
      carpetMesh: carpetGroup,
      carpetMat
    },
    ginkgo: {
      sprayMat: ginkgoSprayMat,
      sprayIm: ginkgoSprayIm,
      sprayItems,
      branchIm: ginkgoBranchIm,
      branchMat,
      shedIm: ginkgoShedIm,
      shedMat,
      shedPos,
      shedRot,
      shedSeeds,
      shedRest,
      shedTreeIdx,
      shedCount: ginkgoShedCount,
      fallenIm: fallenGinkgoIm,
      fallenMat,
      trees: ginkgoTrees
    },
    sharedFoliage: {
      broadleafGeo: broadleafSprayGeo,
      broadleafTex: broadleafSprayTex,
      ginkgoSprayGeo,
      ginkgoSprayTex
    },
    particles3D: {
      im: particleIm,
      mat: pMat,
      pos: pPos,
      rot: pRot,
      rotSpeed: pRotSpeed,
      seeds: pSeeds,
      count: particleCount
    }
  };

  const waterMaterials = { lakeMat, riverMat, canalMat, rimMat, poolMat };

  return { groundGroup, waterGroup, roadsGroup, sportsGroup, hillsGroup, treesGroup, waterMaterials, seasonalAssets };
}
