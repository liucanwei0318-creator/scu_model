const ART_COLLEGE_CONFIG = {
  id: "L10_ART_COLLEGE",
  name: "四川大学艺术学院与美术馆",
  replaces: ["L10"],
  anchor: { x: 63.82, y: 0.0, z: -153.08, rotDeg: -47.29 },
  elevationY: 0.22,
  plateauRoofY: 4.45,
  clockTowerHeight: 16.20,
  teachingHeight: 9.40
};

function buildArtCollegeLOD2(artConfig) {
  const group = new THREE.Group();
  group.name = "ArtCollegeAndMuseum_LOD3";
  const anc = artConfig.anchor;
  group.position.set(anc.x, anc.y || 0, anc.z);
  group.rotation.y = THREE.MathUtils.degToRad(anc.rotDeg);

  const elevY = artConfig.elevationY ?? 0.22;
  const roofY = artConfig.plateauRoofY ?? 4.45;
  const towerH = artConfig.clockTowerHeight ?? 16.20;
  const teachH = artConfig.teachingHeight ?? 9.40;
  const infoBase = `<strong>【核心地标 LOD3】${artConfig.name}</strong><br>锚点: (${anc.x}, ${anc.z}), 朝向: ${anc.rotDeg}° | 15.74° 大地绿坡屋面 + 7 采光井 + 16.2u ART钟楼 + 毛石长墙 + 美术馆`;

  const rubbleStoneTex = (() => {
    const c = document.createElement('canvas'); c.width = 256; c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#a89f92'; ctx.fillRect(0, 0, 256, 256);
    let seed = 8842; const rand = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
    const tones = ['#cfc7ba', '#bfb6a8', '#d6cfc2', '#b3aa9c', '#c7bda9', '#a89f90', '#dcd6cb'];
    const rows = 16, rh = 256 / rows;
    for (let r = 0; r < rows; r++) {
      let x = -(rand() * 24);
      while (x < 256) {
        const bw = 20 + rand() * 34;
        ctx.fillStyle = tones[Math.floor(rand() * tones.length)];
        ctx.fillRect(x + 1, r * rh + 1, bw - 2, rh - 2);
        ctx.fillStyle = 'rgba(255,250,242,0.22)'; ctx.fillRect(x + 1, r * rh + 1, bw - 2, 2);
        ctx.fillStyle = 'rgba(42,36,30,0.34)'; ctx.fillRect(x, r * rh + rh - 1.5, bw, 1.5);
        x += bw;
      }
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
    return t;
  })();

  const mainSignTex = (() => {
    const c = document.createElement('canvas'); c.width = 512; c.height = 128;
    const ctx = c.getContext('2d');
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = 'bold 42px "KaiTi","STKaiti","Songti SC",serif';
    ctx.fillStyle = 'rgba(18,22,26,0.55)'; ctx.fillText('四 川 大 学 艺 术 学 院', 258, 48);
    ctx.fillStyle = '#2d343b'; ctx.fillText('四 川 大 学 艺 术 学 院', 256, 46);
    ctx.font = 'bold 21px "Segoe UI",Arial,sans-serif';
    ctx.fillStyle = '#3a424a'; ctx.fillText('ART COLLEGE OF SICHUAN UNIVERSITY', 256, 88);
    const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t;
  })();

  const museumSignTex = (() => {
    const c = document.createElement('canvas'); c.width = 384; c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#2c333a'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.font = 'bold 18px "Segoe UI",Arial,sans-serif';
    ctx.fillText('S C U', 34, 34); ctx.fillText('A R T', 34, 58); ctx.fillText('MUSEUM', 34, 82);
    ctx.font = 'bold 48px "Songti SC","SimSun",serif';
    ctx.fillText('美 術 館', 132, 60);
    const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t;
  })();

  const artLogoTex = (() => {
    const c = document.createElement('canvas'); c.width = 256; c.height = 128;
    const ctx = c.getContext('2d');
    ctx.font = '900 76px "Arial Black","Segoe UI",sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#2c3238'; ctx.fillText('A', 62, 68);
    ctx.fillStyle = '#7c2b2b'; ctx.fillText('R', 128, 66);
    ctx.fillStyle = '#2c3238'; ctx.fillText('T', 194, 68);
    const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t;
  })();

  const slopeSignTex = (() => {
    const c = document.createElement('canvas'); c.width = 512; c.height = 256;
    const ctx = c.getContext('2d');
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(20,35,20,0.45)'; ctx.shadowBlur = 6; ctx.shadowOffsetY = 4;
    ctx.fillStyle = '#f8fafc';
    ctx.font = '900 58px "Segoe UI",Arial,sans-serif';
    ctx.fillText('COLLEGE of ARTS', 256, 76);
    ctx.font = '700 32px "Segoe UI",Arial,sans-serif';
    ctx.fillText('SICHUAN UNIVERSITY', 310, 146);
    ctx.font = 'bold 34px "PingFang SC","Microsoft YaHei",sans-serif';
    ctx.fillText('四川大学艺术学院', 238, 206);
    const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t;
  })();

  const glassBandEmissiveTex = (() => {
    const c = document.createElement('canvas'); c.width = 256; c.height = 64;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#000000'; ctx.fillRect(0, 0, 256, 64);
    const panes = 8, pw = 256 / panes;
    let s = 5521;
    const rand = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
    for (let i = 0; i < panes; i++) {
      if (rand() < 0.45) continue;
      const a = 0.35 + rand() * 0.45;
      ctx.fillStyle = `rgba(215, 160, 90, ${a.toFixed(2)})`;
      ctx.fillRect(i * pw + 3, 6, pw - 6, 52);
    }
    const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t;
  })();

  const mats = {
    concrete: new THREE.MeshStandardMaterial({ map: makeGridTex('#d4ccbd', 'rgba(110,102,92,0.28)', 8, 8, 8, 256), roughness: 0.78, metalness: 0.04 }),
    concreteLight: new THREE.MeshStandardMaterial({ color: 0xc5bdb0, roughness: 0.80, metalness: 0.04 }),
    plinthDark: new THREE.MeshStandardMaterial({ color: 0x524e48, roughness: 0.88, metalness: 0.04 }),
    rubbleStone: new THREE.MeshStandardMaterial({ map: rubbleStoneTex, color: 0xf2ebe0, roughness: 0.88, metalness: 0.03 }),
    greenRoof: new THREE.MeshStandardMaterial({ map: makeGridTex('#4b8c32', 'rgba(42,88,26,0.16)', 12, 12, 18, 256), roughness: 0.94 }),
    roofPath: new THREE.MeshStandardMaterial({ map: makeGridTex('#ccc5b8', 'rgba(104,98,90,0.34)', 8, 8, 12, 256), roughness: 0.82 }),
    courtPave: new THREE.MeshStandardMaterial({ map: makeGridTex('#bfb7aa', 'rgba(84,78,70,0.30)', 8, 8, 14, 256), roughness: 0.84 }),
    darkGlass: new THREE.MeshStandardMaterial({ color: 0x243a48, emissiveMap: glassBandEmissiveTex, emissive: 0x70522c, emissiveIntensity: 0.0, roughness: 0.16, metalness: 0.66, envMap: SHARED_SKY_ENV, envMapIntensity: 0.96 }),
    museumGlass: new THREE.MeshStandardMaterial({ color: 0x426878, emissive: 0x614828, emissiveIntensity: 0.0, roughness: 0.16, metalness: 0.62, transparent: true, opacity: 0.84, envMap: SHARED_SKY_ENV, envMapIntensity: 1.02 }),
    wellGlass: new THREE.MeshStandardMaterial({ color: 0x86b2c2, emissive: 0x4f3b22, emissiveIntensity: 0.0, roughness: 0.18, metalness: 0.56, transparent: true, opacity: 0.74, envMap: SHARED_SKY_ENV, envMapIntensity: 0.92 }),
    steelDark: new THREE.MeshStandardMaterial({ color: 0x30363e, roughness: 0.36, metalness: 0.76 }),
    railMetal: new THREE.MeshStandardMaterial({ color: 0x7c8288, roughness: 0.36, metalness: 0.70 }),
    woodDoor: new THREE.MeshStandardMaterial({ color: 0x8f4720, roughness: 0.72 }),
    boardArt: new THREE.MeshStandardMaterial({ color: 0xdedad0, roughness: 0.68 }),
    vineGreen: new THREE.MeshStandardMaterial({ color: 0x336524, roughness: 0.92 }),
    flowerRed: new THREE.MeshStandardMaterial({ color: 0x9c2e2c, roughness: 0.88 }),
    flowerYellow: new THREE.MeshStandardMaterial({ color: 0xd4b634, roughness: 0.88 }),
    curbRed: new THREE.MeshStandardMaterial({ color: 0x9e4b36, roughness: 0.82 }),
    sculptureStone: new THREE.MeshStandardMaterial({ color: 0x9a9284, roughness: 0.84 }),
    trunk: new THREE.MeshStandardMaterial({ color: 0x5c4938, roughness: 0.90 }),
    leaf: new THREE.MeshStandardMaterial({ color: 0x3b762d, roughness: 0.85 }),
    lampGlow: new THREE.MeshStandardMaterial({ color: 0xfff3d4, emissive: 0xffe0a3, emissiveIntensity: 0.08, roughness: 0.24 }),
    mainSign: new THREE.MeshStandardMaterial({ map: mainSignTex, transparent: true, alphaTest: 0.05, roughness: 0.45, polygonOffset: true, polygonOffsetFactor: -2 }),
    museumSign: new THREE.MeshStandardMaterial({ map: museumSignTex, transparent: true, alphaTest: 0.05, roughness: 0.45, polygonOffset: true, polygonOffsetFactor: -2 }),
    artLogo: new THREE.MeshStandardMaterial({ map: artLogoTex, transparent: true, alphaTest: 0.08, side: THREE.DoubleSide, roughness: 0.4 }),
    slopeSign: new THREE.MeshStandardMaterial({ map: slopeSignTex, transparent: true, alphaTest: 0.06, side: THREE.DoubleSide, roughness: 0.35 })
  };
  mats.darkGlass.userData.isWindowEmissive = true;
  mats.museumGlass.userData.isWindowEmissive = true;
  mats.wellGlass.userData.isWindowEmissive = true;
  mats.lampGlow.userData.isLampGlobe = true;

  const dummy = new THREE.Object3D();

  function addBox(x0, x1, y0, y1, z0, z1, mat, label, uvS) {
    const w = x1 - x0, h = y1 - y0, d = z1 - z0;
    const geo = new THREE.BoxGeometry(w, h, d);
    if (uvS) {
      const uv = geo.attributes.uv, nm = geo.attributes.normal;
      for (let i = 0; i < uv.count; i++) {
        const nx = Math.abs(nm.getX(i)), ny = Math.abs(nm.getY(i));
        uv.setXY(i, uv.getX(i) * (ny > 0.5 ? w : (nx > 0.5 ? d : w)) * uvS, uv.getY(i) * (ny > 0.5 ? d : h) * uvS);
      }
      uv.needsUpdate = true;
    }
    const m = new THREE.Mesh(geo, mat);
    m.position.set((x0 + x1) * 0.5, (y0 + y1) * 0.5, (z0 + z1) * 0.5);
    m.castShadow = true; m.receiveShadow = true;
    if (label) m.userData = { info: `${infoBase}<br>子构件: ${label}` };
    group.add(m);
    return m;
  }

  function addInst(arr, geo, mat, setter, label) {
    if (!arr.length) return null;
    const im = new THREE.InstancedMesh(geo, mat, arr.length);
    im.castShadow = true; im.receiveShadow = true;
    arr.forEach((it, i) => { setter(it, dummy, i); dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix); });
    im.instanceMatrix.needsUpdate = true;
    if (label) im.userData = { info: `${infoBase}<br>子构件: ${label}` };
    group.add(im);
    return im;
  }

  const railPosts = [], railBars = [], pillars = [], mullions = [], treeList = [], lampList = [];

  function addRailingSegment(x0, z0, x1, z1, yBase, height) {
    const h = height || 0.62, dx = x1 - x0, dz = z1 - z0, len = Math.hypot(dx, dz), ang = Math.atan2(-dz, dx);
    const steps = Math.max(2, Math.round(len / 0.55));
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      railPosts.push({ x: x0 + dx * t, y: yBase + h * 0.5, z: z0 + dz * t, h });
    }
    railBars.push({ x: (x0 + x1) * 0.5, y: yBase + h, z: (z0 + z1) * 0.5, len: len + 0.04, ang, thick: 0.065 });
    railBars.push({ x: (x0 + x1) * 0.5, y: yBase + 0.14, z: (z0 + z1) * 0.5, len: len + 0.04, ang, thick: 0.045 });
  }

  const sitePts = [[-26.5, -13.0], [27.0, -13.0], [27.0, 11.0], [-16.0, 11.0], [-26.5, 2.5]];
  const siteSh = new THREE.Shape();
  siteSh.moveTo(sitePts[0][0], -sitePts[0][1]);
  for (let i = 1; i < sitePts.length; i++) siteSh.lineTo(sitePts[i][0], -sitePts[i][1]);
  siteSh.closePath();
  const siteGeo = new THREE.ExtrudeGeometry(siteSh, { depth: elevY + 0.75, bevelEnabled: false });
  siteGeo.rotateX(-Math.PI / 2);
  const siteMesh = new THREE.Mesh(siteGeo, mats.courtPave);
  siteMesh.position.y = -0.75; siteMesh.receiveShadow = true;
  siteMesh.userData = { info: `${infoBase}<br>子构件: 艺术学院倒角基地与广场铺装` };
  group.add(siteMesh);

  addBox(-25.8, -1.5, elevY + 0.01, elevY + 0.14, -12.8, -9.8, mats.greenRoof, '临街前景生态草坪带');
  addBox(9.8, 25.5, elevY + 0.01, elevY + 0.14, -12.8, -10.4, mats.greenRoof, '美术馆东侧临街草坪');
  const flwOuter = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.3, 0.24, 18), mats.flowerRed);
  flwOuter.position.set(-14.5, elevY + 0.14, -11.3); flwOuter.scale.set(1.6, 1, 0.55); flwOuter.castShadow = true; flwOuter.receiveShadow = true; group.add(flwOuter);
  const flwInner = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 0.28, 16), mats.flowerYellow);
  flwInner.position.set(-14.5, elevY + 0.16, -11.3); flwInner.scale.set(1.5, 1, 0.50); flwInner.castShadow = true; flwInner.receiveShadow = true; group.add(flwInner);

  addBox(-11.0, -1.6, elevY, roofY + 0.35, -9.8, -8.8, mats.rubbleStone, '主入口毛石肌理长墙', 0.28);
  addBox(-1.6, 1.4, roofY - 1.15, roofY + 0.35, -9.8, -5.2, mats.rubbleStone, '主入口方正通透门廊过梁', 0.28);
  addBox(-1.7, 1.5, roofY - 1.24, roofY - 1.12, -9.95, -9.62, mats.steelDark, '主入口金属挑檐雨篷收口');
  addBox(-14.2, -12.6, elevY, 1.85, -9.84, -9.62, mats.woodDoor, '毛石墙内凹木质侧门');

  const slopeWallMesh = new THREE.Mesh(makeHexGeoShared([
    [-25.6, elevY, -9.8], [-11.0, elevY, -9.8], [-11.0, roofY + 0.35, -9.8], [-25.6, elevY + 0.55, -9.8],
    [-25.6, elevY, -8.8], [-11.0, elevY, -8.8], [-11.0, roofY + 0.35, -8.8], [-25.6, elevY + 0.55, -8.8]
  ], 0.28), mats.rubbleStone);
  slopeWallMesh.castShadow = true; slopeWallMesh.receiveShadow = true;
  slopeWallMesh.userData = { info: `${infoBase}<br>子构件: 顺坡毛石肌理长墙` };
  group.add(slopeWallMesh);

  const mainSignPlane = new THREE.Mesh(new THREE.PlaneGeometry(7.8, 1.95), mats.mainSign);
  mainSignPlane.position.set(-6.3, 3.05, -9.84);
  mainSignPlane.rotation.y = Math.PI;
  mainSignPlane.receiveShadow = true;
  group.add(mainSignPlane);

  const vines = [];
  [-10.2, -8.8, -3.2, -2.0, -0.4, 0.8, -12.4, -14.2, -16.0, -17.8].forEach((vx, idx) => {
    const yTop = vx >= -11.0 ? roofY + 0.35 : (elevY + 0.55) + ((vx + 25.6) / 14.6) * (roofY - 0.20 - elevY);
    const vh = 0.85 + (idx % 3) * 0.48;
    vines.push({ x: vx, y: yTop - vh * 0.5, z: -9.83, h: vh });
  });
  addInst(vines, new THREE.BoxGeometry(0.16, 1, 0.08), mats.vineGreen, (v, d) => {
    d.position.set(v.x, v.y, v.z); d.rotation.set(0, 0, 0); d.scale.set(1, v.h, 1);
  }, '毛石墙顶垂直垂落绿藤阵列');

  addBox(-11.0, 3.8, roofY - 0.42, roofY, -8.8, 9.8, mats.concrete, '二层大地艺术平台结构楼板', 0.16);
  addBox(-10.8, 3.6, roofY, roofY + 0.16, -8.6, 9.6, mats.greenRoof, '二层生态覆土绿植屋面', 0.20);
  addBox(-11.0, 3.8, roofY, roofY + 0.42, 9.5, 9.85, mats.concrete, '屋顶临水侧白色女儿墙');
  addBox(3.55, 3.85, roofY, roofY + 0.42, -5.2, 9.85, mats.concrete, '屋顶内庭院侧白色檐口');

  addBox(-10.8, -1.6, elevY, roofY - 0.42, -8.8, 4.8, mats.concreteLight, '覆土屋面下层画室与工作室');
  for (let px = -9.5; px <= 2.8; px += 3.0) {
    pillars.push({ x: px, y: (elevY + roofY - 0.42) * 0.5, z: 9.2, r: 0.28, h: roofY - 0.42 - elevY });
    if (px >= -2.5) pillars.push({ x: px, y: (elevY + roofY - 0.42) * 0.5, z: 2.5, r: 0.28, h: roofY - 0.42 - elevY });
  }

  const slX0 = -25.8, slX1 = -11.0, slY0 = elevY + 0.06, slY1 = roofY, turfOff = 0.16;
  const slopeBaseMesh = new THREE.Mesh(makeHexGeoShared([
    [slX0, elevY, -8.8], [slX1, elevY, -8.8], [slX1, slY1, -8.8], [slX0, slY0, -8.8],
    [slX0, elevY, 2.2], [slX1, elevY, 9.6], [slX1, slY1, 9.6], [slX0, slY0, 2.2]
  ], 0.16), mats.concreteLight);
  slopeBaseMesh.castShadow = true; slopeBaseMesh.receiveShadow = true;
  slopeBaseMesh.userData = { info: `${infoBase}<br>子构件: 15.74° 缓坡大地建筑主体` };
  group.add(slopeBaseMesh);

  const slopeTurfMesh = new THREE.Mesh(makeHexGeoShared([
    [slX0, slY0, -8.7], [slX1, slY1, -8.7], [slX1, slY1 + turfOff, -8.7], [slX0, slY0 + turfOff, -8.7],
    [slX0, slY0, 2.1], [slX1, slY1, 9.5], [slX1, slY1 + turfOff, 9.5], [slX0, slY0 + turfOff, 2.1]
  ], 0.20), mats.greenRoof);
  slopeTurfMesh.receiveShadow = true;
  slopeTurfMesh.userData = { info: `${infoBase}<br>子构件: 缓坡覆土草坪屋面 (15.74° 落地)` };
  group.add(slopeTurfMesh);

  const slopeCurbMesh = new THREE.Mesh(makeHexGeoShared([
    [slX0, slY0, 2.05], [slX1, slY1, 9.45], [slX1, slY1 + 0.42, 9.45], [slX0, slY0 + 0.42, 2.05],
    [slX0, slY0, 2.35], [slX1, slY1, 9.75], [slX1, slY1 + 0.42, 9.75], [slX0, slY0 + 0.42, 2.35]
  ], 0.25), mats.concrete);
  slopeCurbMesh.castShadow = true; slopeCurbMesh.receiveShadow = true;
  slopeCurbMesh.userData = { info: `${infoBase}<br>子构件: 斜坡草坪南侧混凝土收边压顶` };
  group.add(slopeCurbMesh);

  addBox(-10.8, 3.4, roofY + 0.15, roofY + 0.22, 0.6, 1.5, mats.roofPath, '屋顶草坪横向石材步道', 0.4);
  addBox(-4.2, -3.3, roofY + 0.15, roofY + 0.22, -8.2, 9.4, mats.roofPath, '屋顶草坪纵向石材步道', 0.4);
  addBox(-0.6, 0.3, roofY + 0.15, roofY + 0.22, 1.5, 9.4, mats.roofPath, '屋顶临水观景步道', 0.4);

  const slopeStairMesh = new THREE.Mesh(makeHexGeoShared([
    [slX0, slY0 + 0.12, -8.5], [slX1, slY1 + 0.12, -8.5], [slX1, slY1 + 0.24, -8.5], [slX0, slY0 + 0.24, -8.5],
    [slX0, slY0 + 0.12, -6.9], [slX1, slY1 + 0.12, -6.9], [slX1, slY1 + 0.24, -6.9], [slX0, slY0 + 0.24, -6.9]
  ], 0.35), mats.roofPath);
  slopeStairMesh.receiveShadow = true; slopeStairMesh.userData = { info: `${infoBase}<br>子构件: 斜坡草坪侧边石砌大台阶` };
  group.add(slopeStairMesh);

  for (let step = 0; step < 5; step++) {
    const sx = -24.8 + step * 1.65;
    const sy = slY0 + ((sx - slX0) / (slX1 - slX0)) * (slY1 - slY0);
    addBox(sx - 0.08, sx + 0.08, sy + 0.14, sy + 0.34, -6.7, 1.2, mats.concreteLight, '斜坡端头阶梯式绿坡混凝土挡条');
  }
  const slopeSignPl = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 3.6), mats.slopeSign);
  const sigX = -21.2, sigY = slY0 + ((sigX - slX0) / (slX1 - slX0)) * (slY1 - slY0) + 1.35;
  slopeSignPl.position.set(sigX, sigY, -2.6);
  slopeSignPl.rotation.y = -Math.PI / 2;
  slopeSignPl.receiveShadow = true;
  slopeSignPl.userData = { info: `${infoBase}<br>子构件: 斜坡端头白色立体字雕塑标识 (COLLEGE of ARTS)` };
  group.add(slopeSignPl);
  addBox(-17.8, -16.8, slY0 + 2.4, slY0 + 3.4, -6.5, 1.2, mats.vineGreen, '斜坡顶背景绿篱');

  function addLightWell(wx, wz, radius, topElev, isHalf, rotDeg, hasCourtColumn) {
    const arc = isHalf ? Math.PI : Math.PI * 2;
    const hCyl = topElev - (roofY - 0.55);
    const outer = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, hCyl, 24, 1, true, 0, arc), mats.concrete);
    const innerMat = mats.concreteLight.clone(); innerMat.side = THREE.BackSide;
    const inner = new THREE.Mesh(new THREE.CylinderGeometry(radius - 0.22, radius - 0.22, hCyl, 24, 1, true, 0, arc), innerMat);
    const rimGeoW = new THREE.RingGeometry(radius - 0.22, radius, 24, 1, 0, arc);
    rimGeoW.rotateX(-Math.PI / 2);
    const rim = new THREE.Mesh(rimGeoW, mats.concrete);
    const glassDisk = new THREE.Mesh(new THREE.CircleGeometry(radius - 0.20, 22, 0, arc), mats.wellGlass);
    glassDisk.rotation.x = -Math.PI / 2;

    const wg = new THREE.Group();
    wg.position.set(wx, roofY - 0.55, wz);
    wg.rotation.y = THREE.MathUtils.degToRad(rotDeg || 0);
    outer.position.y = hCyl * 0.5; inner.position.y = hCyl * 0.5;
    rim.position.y = hCyl; glassDisk.position.y = 0.22;
    outer.castShadow = true; outer.receiveShadow = true;
    inner.receiveShadow = true; rim.castShadow = true; rim.receiveShadow = true;
    glassDisk.receiveShadow = true;
    outer.userData = { info: `${infoBase}<br>子构件: ${isHalf ? '半圆形' : '圆形'}屋顶混凝土采光井 (R=${radius}u)` };
    wg.add(outer, inner, rim, glassDisk);
    if (isHalf) {
      const backFlat = new THREE.Mesh(new THREE.BoxGeometry(radius * 2, hCyl, 0.22), mats.concrete);
      backFlat.position.set(0, hCyl * 0.5, 0); backFlat.castShadow = true; backFlat.receiveShadow = true; wg.add(backFlat);
    }
    group.add(wg);
    if (hasCourtColumn) {
      pillars.push({ x: wx, y: (elevY + roofY - 0.42) * 0.5, z: wz, r: 0.30, h: roofY - 0.42 - elevY });
      const ringP = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.72, radius * 0.76, 0.22, 18), mats.curbRed);
      ringP.position.set(wx, elevY + 0.11, wz); ringP.castShadow = true; ringP.receiveShadow = true; group.add(ringP);
    }
  }

  addLightWell(-1.8, -1.2, 1.55, roofY + 0.85, false, 0, true);
  addLightWell(-1.4, 2.8, 1.45, roofY + 0.65, false, 0, true);
  addLightWell(1.4, 5.6, 1.55, roofY + 0.75, false, 0, true);
  addLightWell(-2.2, 6.2, 1.35, roofY + 0.90, true, 45, false);
  addLightWell(-5.6, 5.4, 1.25, roofY + 0.70, true, 120, false);
  addLightWell(-7.5, 1.8, 1.40, roofY + 0.80, false, 0, false);
  addLightWell(4.8, -8.2, 1.95, roofY + 0.55, false, 0, false);

  const ctX0 = 10.2, ctX1 = 13.0, ctZ0 = -4.8, ctZ1 = -2.0, openBotY = 12.6, openTopY = 15.25, cp = 0.52;
  addBox(ctX0, ctX1, elevY, openBotY, ctZ0, ctZ1, mats.concrete, '标志性“ART”钟楼清水混凝土塔身', 0.18);
  addBox(ctX0, ctX0 + cp, openBotY, openTopY, ctZ0, ctZ0 + cp, mats.concrete, '钟楼顶镂空角柱');
  addBox(ctX1 - cp, ctX1, openBotY, openTopY, ctZ0, ctZ0 + cp, mats.concrete, '钟楼顶镂空角柱');
  addBox(ctX0, ctX0 + cp, openBotY, openTopY, ctZ1 - cp, ctZ1, mats.concrete, '钟楼顶镂空角柱');
  addBox(ctX1 - cp, ctX1, openBotY, openTopY, ctZ1 - cp, ctZ1, mats.concrete, '钟楼顶镂空角柱');
  addBox(ctX0 - 0.06, ctX1 + 0.06, openTopY, towerH, ctZ0 - 0.06, ctZ1 + 0.06, mats.concrete, '钟楼顶盖');
  addBox(ctX0 - 0.12, ctX1 + 0.12, towerH, towerH + 0.14, ctZ0 - 0.12, ctZ1 + 0.12, mats.steelDark, '钟楼金属顶压顶');
  addBox(ctX0 - 0.08, ctX1 + 0.08, elevY, elevY + 0.55, ctZ0 - 0.08, ctZ1 + 0.08, mats.plinthDark, '钟楼石材勒脚基座');
  addBox(ctX0 + 0.58, ctX1 - 0.58, openBotY + 0.25, openTopY - 0.25, ctZ0 + 0.58, ctZ1 - 0.58, mats.lampGlow, '钟楼顶层镂空暖光核');
  for (let s = 0; s < 5; s++) {
    addBox(ctX0 - 0.04, ctX0 + 0.14, 1.5 + s * 2.15, 2.95 + s * 2.15, ctZ0 + 1.15, ctZ0 + 1.65, mats.darkGlass, '钟楼竖向窄条窗');
    addBox(ctX0 + 1.15, ctX0 + 1.65, 1.5 + s * 2.15, 2.95 + s * 2.15, ctZ0 - 0.04, ctZ0 + 0.14, mats.darkGlass, '钟楼临街窄条窗');
  }
  const artLogoA = new THREE.Mesh(new THREE.PlaneGeometry(1.75, 0.90), mats.artLogo);
  artLogoA.position.set((ctX0 + ctX1) * 0.5, (openBotY + openTopY) * 0.5 + 0.25, (ctZ0 + ctZ1) * 0.5);
  artLogoA.receiveShadow = true;
  const artLogoB = artLogoA.clone(); artLogoB.rotation.y = Math.PI / 2; artLogoB.receiveShadow = true;
  artLogoA.userData = { info: `${infoBase}<br>子构件: 钟楼顶层四面镂空“ART”艺术标识` };
  group.add(artLogoA, artLogoB);

  const twX0 = 16.4, twX1 = 26.2, twZ0 = -10.0, twZ1 = 10.0, fStep = (teachH - elevY - 0.6) / 4;
  addBox(twX0 + 1.8, twX1, elevY, teachH, twZ0, twZ1, mats.concrete, '四层教学翼主体核心楼体', 0.16);
  for (let fl = 0; fl < 4; fl++) {
    const yFl = elevY + fl * fStep;
    if (fl > 0) addBox(twX0, twX0 + 1.85, yFl - 0.24, yFl, twZ0, twZ1, mats.concrete, `四层教学翼第${fl + 1}层开放外廊板`);
    addRailingSegment(twX0 + 0.12, twZ0 + 0.4, twX0 + 0.12, twZ1 - 0.4, yFl, 0.62);
    for (let bz = twZ0 + 2.2; bz <= twZ1 - 2.2; bz += 3.8) {
      addBox(twX0 + 1.72, twX0 + 1.84, yFl + 0.02, yFl + 1.38, bz - 0.42, bz + 0.42, mats.woodDoor, '外廊教室木门');
      addBox(twX0 + 1.74, twX0 + 1.84, yFl + 0.48, yFl + 1.32, bz + 0.72, bz + 2.55, mats.boardArt, '教学翼外廊艺术展板');
    }
  }
  addBox(twX0, twX1, teachH - 0.85, teachH + 0.15, twZ0, twZ1, mats.concrete, '教学翼顶部清水混凝土檐口');
  // Perimeter metal coping around teaching wing roof (keeps interior roof unobstructed)
  addBox(twX0 - 0.08, twX1 + 0.08, teachH + 0.15, teachH + 0.26, twZ0 - 0.08, twZ0 + 0.26, mats.steelDark, '教学翼北金属压顶');
  addBox(twX0 - 0.08, twX1 + 0.08, teachH + 0.15, teachH + 0.26, twZ1 - 0.26, twZ1 + 0.08, mats.steelDark, '教学翼南金属压顶');
  addBox(twX0 - 0.08, twX0 + 0.26, teachH + 0.15, teachH + 0.26, twZ0 + 0.26, twZ1 - 0.26, mats.steelDark, '教学翼西金属压顶');
  addBox(twX1 - 0.26, twX1 + 0.08, teachH + 0.15, teachH + 0.26, twZ0 + 0.26, twZ1 - 0.26, mats.steelDark, '教学翼东金属压顶');
  addBox(twX0 + 1.72, twX1 + 0.08, elevY, elevY + 0.52, twZ0 - 0.08, twZ1 + 0.08, mats.plinthDark, '教学翼石材勒脚基座');
  addBox(12.2, 16.4, elevY, teachH + 0.25, 4.6, 10.2, mats.rubbleStone, '毛石边框通高玻璃幕墙体块', 0.26);
  addBox(12.6, 16.0, elevY + 0.2, teachH - 0.35, 4.35, 4.65, mats.darkGlass, '四层通高深青灰网格玻璃幕墙');
  for (let mx = 12.8; mx <= 15.8; mx += 0.6) mullions.push({ x: mx, y: (elevY + teachH - 0.15) * 0.5, z: 4.32, w: 0.06, h: teachH - elevY - 0.5, d: 0.08 });
  for (let my = 1.2; my <= teachH - 0.6; my += 1.05) mullions.push({ x: 14.3, y: my, z: 4.32, w: 3.45, h: 0.06, d: 0.08 });

  addBox(3.8, 12.2, elevY, 7.2, 5.4, 10.2, mats.concrete, '南侧三层柱廊教学翼', 0.16);
  for (let cx = 4.6; cx <= 11.4; cx += 1.7) addBox(cx - 0.22, cx + 0.22, elevY, 6.8, 4.8, 5.45, mats.concrete, '庭院连廊方柱列');
  addBox(3.8, 12.2, 3.3, 3.6, 4.8, 5.45, mats.concrete, '南侧翼二层走廊挑板');
  addBox(3.8, 12.2, 6.5, 7.2, 4.8, 5.45, mats.concrete, '南侧翼屋顶檐梁');
  addRailingSegment(4.0, 4.92, 12.0, 4.92, 3.6, 0.58);
  for (let st = 0; st < 10; st++) addBox(16.6 + st * 0.72, 16.6 + (st + 1) * 0.72, teachH + 0.15, teachH + 0.15 + (st + 1) * 0.22, -9.8, -5.2, mats.concreteLight, '教学翼屋顶阶梯看台');

  for (let fl = 0; fl < 4; fl++) {
    const yw = elevY + fl * fStep + 0.85;
    addBox(18.0, 25.4, yw - 0.55, yw + 0.55, twZ0 - 0.05, twZ0 + 0.12, mats.darkGlass, '教学翼临街水平条窗');
    addBox(twX1 - 0.12, twX1 + 0.05, yw - 0.55, yw + 0.55, twZ0 + 1.2, twZ1 - 1.2, mats.darkGlass, '教学翼东立面条窗');
  }

  [2.55, 4.75, 6.95].forEach((by, idx) => {
    addBox(12.9, 16.5, by - 0.24, by, -4.45, -2.35, mats.steelDark, `第${idx + 1}层叠落钢结构空中天桥`);
    addRailingSegment(13.0, -4.40, 16.4, -4.40, by, 0.68);
    addRailingSegment(13.0, -2.40, 16.4, -2.40, by, 0.68);
  });
  addBox(12.4, 16.5, 6.2, 9.2, -9.8, -4.6, mats.concrete, '天桥北侧挑空方框露台结构');
  addBox(13.0, 16.4, 6.6, 8.7, -9.4, -4.4, mats.concreteLight, '挑空露台内退暗腔');
  addRailingSegment(13.0, -4.65, 16.2, -4.65, 6.6, 0.58);

  addBox(5.2, 9.6, elevY, 3.65, -4.85, -4.25, mats.rubbleStone, '庭院大台阶粗粝毛石挡土墙', 0.28);
  addBox(5.2, 9.6, elevY, 2.35, -1.75, -1.40, mats.concreteLight, '庭院大台阶侧护墙');
  const nSt = 16;
  for (let s = 0; s < nSt; s++) {
    const sx0 = 9.5 - (s / nSt) * 5.2, sx1 = 9.5 - ((s + 1) / nSt) * 5.2;
    const syTop = elevY + ((s + 1) / nSt) * (roofY - elevY - 0.15);
    addBox(sx1, sx0 + 0.05, elevY, syTop, -4.25, -1.75, mats.concreteLight, '内庭院室外宽大混凝土台阶');
  }
  const hLen = Math.hypot(5.2, roofY - elevY), hAng = Math.atan2(roofY - elevY, 5.2);
  [-4.20, -1.80].forEach(hz => {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(hLen, 0.08, 0.08), mats.railMetal);
    bar.position.set(6.9, (elevY + roofY) * 0.5 + 0.55, hz);
    bar.rotation.z = -hAng; bar.castShadow = true; bar.receiveShadow = true; group.add(bar);
  });

  const cPlanter = new THREE.Mesh(new THREE.CylinderGeometry(2.65, 2.75, 0.36, 24), mats.curbRed);
  cPlanter.position.set(7.4, elevY + 0.18, 1.4); cPlanter.castShadow = true; cPlanter.receiveShadow = true;
  cPlanter.userData = { info: `${infoBase}<br>子构件: 内庭院中心圆形树池` }; group.add(cPlanter);
  const cGrass = new THREE.Mesh(new THREE.CylinderGeometry(2.42, 2.42, 0.40, 22), mats.greenRoof);
  cGrass.position.set(7.4, elevY + 0.18, 1.4); cGrass.receiveShadow = true; group.add(cGrass);

  const mX0 = 1.2, mX1 = 10.6, mZ0 = -11.4, mZ1 = -4.6;
  addBox(mX0, mX1, elevY, roofY + 0.35, mZ0, mZ1, mats.concrete, '四川大学美术馆展厅主体', 0.16);
  addBox(mX0 - 0.06, mX1 + 0.06, elevY, elevY + 0.42, mZ0 - 0.06, mZ1 + 0.06, mats.plinthDark, '美术馆石材勒脚');
  // Hollow perimeter coping so museum green roof remains visible
  addBox(mX0 - 0.08, mX1 + 0.08, roofY + 0.35, roofY + 0.56, mZ0 - 0.08, mZ0 + 0.24, mats.steelDark, '美术馆北金属压顶');
  addBox(mX0 - 0.08, mX1 + 0.08, roofY + 0.35, roofY + 0.56, mZ1 - 0.24, mZ1 + 0.08, mats.steelDark, '美术馆南金属压顶');
  addBox(mX0 - 0.08, mX0 + 0.24, roofY + 0.35, roofY + 0.56, mZ0 + 0.24, mZ1 - 0.24, mats.steelDark, '美术馆西金属压顶');
  addBox(mX1 - 0.24, mX1 + 0.08, roofY + 0.35, roofY + 0.56, mZ0 + 0.24, mZ1 - 0.24, mats.steelDark, '美术馆东金属压顶');
  addBox(mX0 + 0.2, mX1 - 0.2, roofY + 0.35, roofY + 0.50, mZ0 + 0.2, mZ1 - 0.2, mats.greenRoof, '美术馆覆土屋面草坪');
  addBox(mX0 + 1.0, mX1 - 1.2, elevY + 0.12, roofY - 0.65, mZ0 - 0.08, mZ0 + 0.12, mats.museumGlass, '美术馆通高竖向分隔玻璃幕墙');
  for (let mx = mX0 + 1.0; mx <= mX1 - 1.2 + 0.05; mx += 0.90) mullions.push({ x: mx, y: (elevY + roofY - 0.52) * 0.5, z: mZ0 - 0.10, w: 0.07, h: roofY - elevY - 0.72, d: 0.10 });
  for (let my = 1.45; my <= roofY - 1.0; my += 1.25) mullions.push({ x: (mX0 + mX1 - 0.2) * 0.5, y: my, z: mZ0 - 0.10, w: (mX1 - mX0) - 2.2, h: 0.06, d: 0.10 });
  const musSignPlane = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 1.2), mats.museumSign);
  musSignPlane.position.set(mX1 - 2.9, roofY - 0.15, mZ0 - 0.06);
  musSignPlane.rotation.y = Math.PI;
  musSignPlane.receiveShadow = true;
  group.add(musSignPlane);

  addBox(9.8, 10.6, elevY, elevY + 1.35, -12.3, -11.6, mats.sculptureStone, '美术馆门前石质艺术人物胸像雕塑');
  const bustHead = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 10), mats.sculptureStone);
  bustHead.position.set(10.2, elevY + 1.68, -11.95); bustHead.castShadow = true; bustHead.receiveShadow = true; group.add(bustHead);
  const rockA = new THREE.Mesh(new THREE.DodecahedronGeometry(0.28, 0), mats.sculptureStone);
  rockA.position.set(9.4, elevY + 0.18, -12.0); rockA.castShadow = true; rockA.receiveShadow = true; group.add(rockA);

  addInst(railPosts, new THREE.BoxGeometry(0.05, 1, 0.05), mats.railMetal, (p, d) => {
    d.position.set(p.x, p.y, p.z); d.rotation.set(0, 0, 0); d.scale.set(1, p.h, 1);
  }, '教学翼外廊与三层天桥金属护栏立杆');
  addInst(railBars, new THREE.BoxGeometry(1, 1, 1), mats.railMetal, (b, d) => {
    d.position.set(b.x, b.y, b.z); d.rotation.set(0, b.ang, 0); d.scale.set(b.len, b.thick, b.thick);
  }, '教学翼外廊与三层天桥连续护栏横杆');
  addInst(pillars, new THREE.CylinderGeometry(1, 1, 1, 12), mats.concrete, (p, d) => {
    d.position.set(p.x, p.y, p.z); d.rotation.set(0, 0, 0); d.scale.set(p.r, p.h, p.r);
  }, '底层架空柱廊与采光井支撑柱阵');
  addInst(mullions, new THREE.BoxGeometry(1, 1, 1), mats.steelDark, (m, d) => {
    d.position.set(m.x, m.y, m.z); d.rotation.set(0, 0, 0); d.scale.set(m.w, m.h, m.d);
  }, '美术馆与教学翼幕墙竖向铝框阵列');

  [[-12.2, -11.0], [-4.5, -11.2], [5.5, -12.2], [7.2, 2.2]].forEach(([lx, lz]) => lampList.push({ x: lx, z: lz }));
  addInst(lampList, new THREE.CylinderGeometry(0.05, 0.07, 2.8, 8), mats.steelDark, (l, d) => {
    d.position.set(l.x, elevY + 1.4, l.z); d.rotation.set(0, 0, 0); d.scale.set(1, 1, 1);
  }, '艺术学院锥顶庭院灯柱');
  addInst(lampList, new THREE.ConeGeometry(0.32, 0.30, 10), mats.lampGlow, (l, d) => {
    d.position.set(l.x, elevY + 2.88, l.z); d.rotation.set(Math.PI, 0, 0); d.scale.set(1, 1, 1);
  });

  [
    { x: -23.5, z: -11.6, h: 4.8, r: 1.35 }, { x: -18.5, z: -11.6, h: 5.0, r: 1.40 }, { x: -10.2, z: -11.6, h: 4.6, r: 1.25 },
    { x: -2.2, z: -11.8, h: 4.8, r: 1.30 }, { x: 11.6, z: -11.8, h: 5.2, r: 1.40 }, { x: 14.2, z: -11.6, h: 5.0, r: 1.35 },
    { x: 18.5, z: -11.6, h: 4.8, r: 1.30 }, { x: 23.5, z: -11.6, h: 5.2, r: 1.45 }, { x: 7.4, z: 1.2, h: 5.6, r: 1.45 },
    { x: 8.4, z: 2.0, h: 3.6, r: 0.95 }, { x: 6.4, z: 2.0, h: 3.2, r: 0.90 }, { x: -15.0, z: 8.5, h: 4.6, r: 1.30 }
  ].forEach(t => treeList.push(t));
  addInst(treeList, new THREE.CylinderGeometry(0.09, 0.16, 1, 6), mats.trunk, (t, d) => {
    d.position.set(t.x, elevY + t.h * 0.36, t.z); d.rotation.set(0, 0, 0); d.scale.set(1, t.h * 0.72, 1);
  });
  const tCrowns = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), mats.leaf, treeList.length * 2);
  tCrowns.castShadow = true; tCrowns.receiveShadow = true;
  treeList.forEach((t, i) => {
    dummy.position.set(t.x, elevY + t.h * 0.64, t.z); dummy.rotation.set(0, i * 0.8, 0); dummy.scale.set(t.r, t.h * 0.28, t.r); dummy.updateMatrix();
    tCrowns.setMatrixAt(i * 2, dummy.matrix);
    dummy.position.set(t.x + 0.12, elevY + t.h * 0.86, t.z - 0.1); dummy.scale.set(t.r * 0.72, t.h * 0.22, t.r * 0.72); dummy.updateMatrix();
    tCrowns.setMatrixAt(i * 2 + 1, dummy.matrix);
  });
  tCrowns.instanceMatrix.needsUpdate = true;
  tCrowns.userData = { info: `${infoBase}<br>子构件: 临街与庭院乔木阵列 (${treeList.length} 株)` };
  group.add(tCrowns);

  return group;
}