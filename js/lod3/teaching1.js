const FIRST_TEACHING_CONFIG = {
  id: "L2_FIRST_TEACHING",
  name: "第一教学楼组团与水上报告厅",
  replaces: ["L2a", "L2b"],
  anchor: { x: -109.06, y: 0.0, z: -92.71, rotDeg: 47.02 },
  elevationY: 0.22,
  waterY: -0.50,
  embankmentLocalZ: 16.5,
  cantileverEndZ: 25.0
};

function buildFirstTeachingComplexLOD2(complexConfig) {
  const group = new THREE.Group();
  group.name = "FirstTeachingComplex_WaterfrontAuditorium_LOD3";
  const anc = complexConfig.anchor;
  group.position.set(anc.x, anc.y || 0, anc.z);
  group.rotation.y = THREE.MathUtils.degToRad(anc.rotDeg);

  const elevY = complexConfig.elevationY ?? 0.22;
  const waterY = complexConfig.waterY ?? -0.50;
  const embZ = complexConfig.embankmentLocalZ ?? 16.5;
  const baseInfo = `<strong>【核心地标 LOD3】${complexConfig.name}</strong><br>锚点: (${anc.x}, ${anc.z}), 朝向: ${anc.rotDeg}° | 水上报告厅悬挑 8.3u + 一教 A/B/C/D 白框砖红教学楼 + 双空中玻璃连廊`;

  const pbrBrick = window.SCU_PBR ? window.SCU_PBR.getPBRSet("scu_brick", 2, 1) : null;
  const pbrConc = window.SCU_PBR ? window.SCU_PBR.getPBRSet("arch_concrete", 2, 2) : null;
  const pbrPlaza = window.SCU_PBR ? window.SCU_PBR.getPBRSet("granite_plaza", 4, 4) : null;
  const pbrEmA = window.SCU_PBR ? window.SCU_PBR.makeSubdividedWindowEmissiveTex({ cols: 8, rows: 5, seed: 4817, litProb: 0.48, mullionPx: 3, transomPx: 4 }) : null;
  const pbrEmB = window.SCU_PBR ? window.SCU_PBR.makeSubdividedWindowEmissiveTex({ cols: 6, rows: 4, seed: 5903, litProb: 0.42, mullionPx: 3, transomPx: 4 }) : null;
  const pbrEmWarm = window.SCU_PBR ? window.SCU_PBR.makeSubdividedWindowEmissiveTex({ cols: 6, rows: 3, seed: 6121, litProb: 0.62, coolProb: 0.05, mullionPx: 4, transomPx: 4 }) : null;

  const mats = {
    concreteWhite: new THREE.MeshStandardMaterial(pbrConc ? { map: pbrConc.map, normalMap: pbrConc.normalMap, normalScale: new THREE.Vector2(0.75, 0.75), roughnessMap: pbrConc.roughnessMap, aoMap: pbrConc.aoMap, aoMapIntensity: 0.48, color: 0xc2bcb2, roughness: 1.0, metalness: 0.04, envMapIntensity: 1.22 } : { map: makeGridTex('#bfb9af', 'rgba(92,88,82,0.28)', 8, 8, 10, 256), roughness: 0.82, metalness: 0.04 }),
    concreteLight: new THREE.MeshStandardMaterial(pbrConc ? { map: pbrConc.map, normalMap: pbrConc.normalMap, normalScale: new THREE.Vector2(0.80, 0.80), roughnessMap: pbrConc.roughnessMap, aoMap: pbrConc.aoMap, aoMapIntensity: 0.50, color: 0xb6b0a6, roughness: 1.0, metalness: 0.04, envMapIntensity: 1.20 } : { map: makeGridTex('#b4afa5', 'rgba(84,80,76,0.34)', 8, 6, 12, 256), roughness: 0.84, metalness: 0.04 }),
    panelWhite: new THREE.MeshStandardMaterial(pbrConc ? { map: pbrConc.map, normalMap: pbrConc.normalMap, normalScale: new THREE.Vector2(0.65, 0.65), roughnessMap: pbrConc.roughnessMap, aoMap: pbrConc.aoMap, aoMapIntensity: 0.45, color: 0xc4beb4, roughness: 1.0, metalness: 0.06, envMapIntensity: 1.22 } : { map: makeGridTex('#bfb9af', 'rgba(92,88,82,0.34)', 6, 4, 8, 256), roughness: 0.82, metalness: 0.06 }),
    brickRed: new THREE.MeshStandardMaterial(pbrBrick ? { map: pbrBrick.map, normalMap: pbrBrick.normalMap, normalScale: new THREE.Vector2(1.0, 1.0), roughnessMap: pbrBrick.roughnessMap, aoMap: pbrBrick.aoMap, aoMapIntensity: 0.50, color: 0xc48b7c, roughness: 1.0, metalness: 0.04, envMapIntensity: 1.30 } : { map: makeGridTex('#8f4c3d', 'rgba(58,24,18,0.36)', 12, 6, 22, 256), roughness: 0.82, metalness: 0.04 }),
    yellowTile: new THREE.MeshStandardMaterial(pbrConc ? { map: pbrConc.map, normalMap: pbrConc.normalMap, normalScale: new THREE.Vector2(0.75, 0.75), roughnessMap: pbrConc.roughnessMap, color: 0xb69e60, roughness: 1.0, metalness: 0.06, envMapIntensity: 1.20 } : { map: makeGridTex('#b39b5d', 'rgba(88,72,34,0.38)', 10, 10, 14, 256), roughness: 0.76, metalness: 0.06 }),
    embankment: new THREE.MeshStandardMaterial(pbrConc ? { map: pbrConc.map, normalMap: pbrConc.normalMap, normalScale: new THREE.Vector2(0.95, 0.95), roughnessMap: pbrConc.roughnessMap, aoMap: pbrConc.aoMap, aoMapIntensity: 0.55, color: 0x5c5852, roughness: 1.0, metalness: 0.04, envMapIntensity: 1.15 } : { map: makeGridTex('#4f4c47', 'rgba(28,26,24,0.52)', 8, 4, 20, 256), roughness: 0.90, metalness: 0.04 }),
    plazaPave: new THREE.MeshStandardMaterial(pbrPlaza ? { map: pbrPlaza.map, normalMap: pbrPlaza.normalMap, normalScale: new THREE.Vector2(0.95, 0.95), roughnessMap: pbrPlaza.roughnessMap, aoMap: pbrPlaza.aoMap, aoMapIntensity: 0.60, color: 0xbcb8b0, roughness: 1.0, metalness: 0.04, envMapIntensity: 1.15 } : { color: 0xa39388, roughness: 0.86, metalness: 0.04 }),
    courtDarkPave: new THREE.MeshStandardMaterial(pbrPlaza ? { map: pbrPlaza.map, normalMap: pbrPlaza.normalMap, normalScale: new THREE.Vector2(0.90, 0.90), roughnessMap: pbrPlaza.roughnessMap, aoMap: pbrPlaza.aoMap, aoMapIntensity: 0.60, color: 0x62666b, roughness: 1.0, metalness: 0.04, envMapIntensity: 1.15 } : { map: makeGridTex('#565a5e', 'rgba(34,36,38,0.36)', 10, 10, 16, 256), roughness: 0.86, metalness: 0.04 }),
    windowGlass: new THREE.MeshStandardMaterial({ color: 0x20323e, emissiveMap: pbrEmB, emissive: 0xdca45c, emissiveIntensity: 0.0, roughness: 0.14, metalness: 0.66, envMap: SHARED_SKY_ENV, envMapIntensity: 1.15 }),
    curtainGlass: new THREE.MeshStandardMaterial({ color: 0x355460, emissiveMap: pbrEmA, emissive: 0xdca65e, emissiveIntensity: 0.0, roughness: 0.14, metalness: 0.64, transparent: true, opacity: 0.80, envMap: SHARED_SKY_ENV, envMapIntensity: 1.20 }),
    skybridgeGlass: new THREE.MeshStandardMaterial({ color: 0x5c7d88, emissiveMap: pbrEmB, emissive: 0xb88b4e, emissiveIntensity: 0.0, roughness: 0.16, metalness: 0.56, transparent: true, opacity: 0.48, envMap: SHARED_SKY_ENV, envMapIntensity: 1.15 }),
    canopyGlass: new THREE.MeshStandardMaterial({ color: 0x7c929a, roughness: 0.22, metalness: 0.38, transparent: true, opacity: 0.72, envMap: SHARED_SKY_ENV, envMapIntensity: 1.05 }),
    warmInterior: new THREE.MeshStandardMaterial({ color: 0x3b3022, emissiveMap: pbrEmWarm, emissive: 0xd09446, emissiveIntensity: 0.0, roughness: 0.78 }),
    steelGrey: new THREE.MeshStandardMaterial({ color: 0x5c646c, roughness: 0.42, metalness: 0.68 }),
    steelDark: new THREE.MeshStandardMaterial({ color: 0x32373e, roughness: 0.40, metalness: 0.74 }),
    redAccent: new THREE.MeshStandardMaterial({ color: 0x8c352f, roughness: 0.72, metalness: 0.08 }),
    lawn: new THREE.MeshStandardMaterial({ color: 0x45633f, roughness: 0.92 }),
    hedge: new THREE.MeshStandardMaterial({ color: 0x35502d, roughness: 0.90 }),
    trunk: new THREE.MeshStandardMaterial({ color: 0x524234, roughness: 0.90 }),
    leaf: new THREE.MeshStandardMaterial({ color: 0x3d5c35, roughness: 0.86 })
  };
  mats.windowGlass.userData.isWindowEmissive = true;
  mats.windowGlass.userData.emissiveMultiplier = 0.68;
  mats.curtainGlass.userData.isWindowEmissive = true;
  mats.curtainGlass.userData.emissiveMultiplier = 0.72;
  mats.skybridgeGlass.userData.isWindowEmissive = true;
  mats.skybridgeGlass.userData.emissiveMultiplier = 0.42;
  mats.warmInterior.userData.isWindowEmissive = true;
  mats.warmInterior.userData.emissiveMultiplier = 0.48;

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
    if (label) m.userData = { info: `${baseInfo}<br>子构件: ${label}` };
    group.add(m);
    return m;
  }

  function addInstanced(arr, geo, mat, setter, label) {
    if (!arr.length) return null;
    const im = new THREE.InstancedMesh(geo, mat, arr.length);
    im.castShadow = true; im.receiveShadow = true;
    arr.forEach((it, i) => { setter(it, dummy, i); dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix); });
    im.instanceMatrix.needsUpdate = true;
    if (label) im.userData = { info: `${baseInfo}<br>子构件: ${label}` };
    group.add(im);
    return im;
  }

  const winDarkBoxes = [], framePillars = [], frameBands = [], steelCyls = [], steelBeams = [], railPosts = [], railBars = [];

  function pushGridFacade(x0, x1, y0, y1, zFace, nCols, nRows, inwardDir, pillarMatType) {
    const w = x1 - x0, h = y1 - y0, dx = w / nCols, dy = h / nRows;
    for (let c = 0; c <= nCols; c++) framePillars.push({ x: x0 + c * dx, y: (y0 + y1) * 0.5, z: zFace, w: 0.24, h: h + 0.04, d: 0.36, type: pillarMatType });
    for (let r = 0; r <= nRows; r++) frameBands.push({ x: (x0 + x1) * 0.5, y: y0 + r * dy, z: zFace, w: w + 0.08, h: r === nRows ? 0.42 : 0.34, d: 0.38, type: pillarMatType });
    for (let c = 0; c < nCols; c++) for (let r = 0; r < nRows; r++) {
      winDarkBoxes.push({ x: x0 + (c + 0.5) * dx, y: y0 + (r + 0.5) * dy, z: zFace - inwardDir * 0.14, w: dx - 0.26, h: dy - 0.36, d: 0.14 });
    }
  }

  addBox(-34.0, 35.5, -0.75, elevY, -21.0, embZ, mats.plazaPave, '第一教学楼滨水广场与院落地坪', 0.12);
  addBox(-31.5, 14.5, elevY + 0.005, elevY + 0.03, -7.8, 3.6, mats.courtDarkPave, '一教内部景观庭院铺装', 0.16);

  addBox(-22.5, 36.0, waterY - 0.65, elevY + 0.04, embZ - 0.55, embZ + 0.12, mats.embankment, '明远湖深灰石材驳岸墙', 0.25);
  addBox(-22.5, 36.0, elevY + 0.02, elevY + 0.18, embZ - 0.62, embZ + 0.18, mats.concreteLight, '滨水驳岸石材压顶', 0.20);
  for (let x = -21.5; x <= 35.0; x += 2.6) {
    framePillars.push({ x, y: (waterY - 0.45 + elevY) * 0.5, z: embZ + 0.14, w: 0.30, h: elevY - (waterY - 0.45), d: 0.14, type: 'embank' });
    railPosts.push({ x, y: elevY + 0.50, z: embZ - 0.20, h: 0.72 });
  }
  for (let x = -21.5; x < 34.5; x += 2.6) {
    const xm = x + 1.3;
    railBars.push({ x: xm, y: elevY + 0.80, z: embZ - 0.20, len: 2.52, rotY: 0, thick: 0.11 });
    railBars.push({ x: xm, y: elevY + 0.46, z: embZ - 0.20, len: 2.52, rotY: 0, thick: 0.06 });
  }

  const audX0 = -1.2, audX1 = 7.6, audZ0 = 10.6, audZ1 = complexConfig.cantileverEndZ || 25.0;
  const audYb0 = 2.45, audYb1 = 4.35, audYt0 = 7.45, audYt1 = 8.15, frontTilt = 0.65, wallT = 0.52, roofT = 0.48, floorT = 0.55;
  const audYBot = z => audYb0 + (audYb1 - audYb0) * ((z - audZ0) / (audZ1 - audZ0));
  const audYTop = z => audYt0 + (audYt1 - audYt0) * ((z - audZ0) / (audZ1 - audZ0));
  const zFrontTop = audZ1 + frontTilt;

  [
    [makeHexGeoShared([[audX0, audYb0, audZ0], [audX0 + wallT, audYb0, audZ0], [audX0 + wallT, audYt0, audZ0], [audX0, audYt0, audZ0], [audX0, audYb1, audZ1], [audX0 + wallT, audYb1, audZ1], [audX0 + wallT, audYt1, zFrontTop], [audX0, audYt1, zFrontTop]], 0.22), '水上报告厅西南侧悬挑斜切外墙'],
    [makeHexGeoShared([[audX1 - wallT, audYb0, audZ0], [audX1, audYb0, audZ0], [audX1, audYt0, audZ0], [audX1 - wallT, audYt0, audZ0], [audX1 - wallT, audYb1, audZ1], [audX1, audYb1, audZ1], [audX1, audYt1, zFrontTop], [audX1 - wallT, audYt1, zFrontTop]], 0.22), '水上报告厅东北侧悬挑斜切外墙'],
    [makeHexGeoShared([[audX0, audYt0 - roofT, audZ0], [audX1, audYt0 - roofT, audZ0], [audX1, audYt0, audZ0], [audX0, audYt0, audZ0], [audX0, audYt1 - roofT, zFrontTop - 0.12], [audX1, audYt1 - roofT, zFrontTop - 0.12], [audX1, audYt1, zFrontTop], [audX0, audYt1, zFrontTop]], 0.22), '水上报告厅微抬斜屋面'],
    [makeHexGeoShared([[audX0, audYb0, audZ0], [audX1, audYb0, audZ0], [audX1, audYb0 + floorT, audZ0], [audX0, audYb0 + floorT, audZ0], [audX0, audYb1, audZ1], [audX1, audYb1, audZ1], [audX1, audYb1 + floorT, audZ1 + 0.08], [audX0, audYb1 + floorT, audZ1 + 0.08]], 0.22), '水上报告厅斜切悬挑底板']
  ].forEach(([g, lbl]) => {
    const m = new THREE.Mesh(g, mats.panelWhite); m.castShadow = true; m.receiveShadow = true;
    m.userData = { info: `${baseInfo}<br>子构件: ${lbl}` }; group.add(m);
  });

  const recZ = audZ1 - 0.85, gZBot = audZ1 - 0.72, gZTop = zFrontTop - 0.75;
  addBox(audX0 + wallT, audX1 - wallT, audYb0 + floorT, audYt0 - roofT, audZ0, recZ - 0.55, mats.warmInterior, '水上报告厅内部阶梯大厅');
  const frontGlassMesh = new THREE.Mesh(makeHexGeoShared([
    [audX0 + wallT - 0.04, audYb1 + floorT - 0.05, gZBot - 0.10], [audX1 - wallT + 0.04, audYb1 + floorT - 0.05, gZBot - 0.10], [audX1 - wallT + 0.04, audYt1 - roofT + 0.05, gZTop - 0.10], [audX0 + wallT - 0.04, audYt1 - roofT + 0.05, gZTop - 0.10],
    [audX0 + wallT - 0.04, audYb1 + floorT - 0.05, gZBot], [audX1 - wallT + 0.04, audYb1 + floorT - 0.05, gZBot], [audX1 - wallT + 0.04, audYt1 - roofT + 0.05, gZTop], [audX0 + wallT - 0.04, audYt1 - roofT + 0.05, gZTop]
  ], 0.5), mats.curtainGlass);
  frontGlassMesh.castShadow = true; frontGlassMesh.receiveShadow = true;
  frontGlassMesh.userData = { info: `${baseInfo}<br>子构件: 水上报告厅临湖内凹全景玻璃幕墙` }; group.add(frontGlassMesh);

  for (let i = 1; i <= 5; i++) {
    const mx = audX0 + wallT + ((audX1 - audX0 - 2 * wallT) * i) / 6;
    const mBar = new THREE.Mesh(makeHexGeoShared([
      [mx - 0.06, audYb1 + floorT, gZBot - 0.04], [mx + 0.06, audYb1 + floorT, gZBot - 0.04], [mx + 0.06, audYt1 - roofT, gZTop - 0.04], [mx - 0.06, audYt1 - roofT, gZTop - 0.04],
      [mx - 0.06, audYb1 + floorT, gZBot + 0.08], [mx + 0.06, audYb1 + floorT, gZBot + 0.08], [mx + 0.06, audYt1 - roofT, gZTop + 0.08], [mx - 0.06, audYt1 - roofT, gZTop + 0.08]
    ], 1), mats.steelDark);
    mBar.castShadow = true; mBar.receiveShadow = true;
    group.add(mBar);
  }
  const midT = 0.45, midY = audYb1 + floorT + (audYt1 - roofT - audYb1 - floorT) * midT, midZ = gZBot + (gZTop - gZBot) * midT;
  addBox(audX0 + wallT, audX1 - wallT, midY - 0.09, midY + 0.09, midZ - 0.06, midZ + 0.12, mats.steelDark, '报告厅全景窗水平横梁');

  const sideSlots = [
    [0.14, 0.25, 0.85, 0.28], [0.16, 0.72, 0.48, 0.56], [0.29, 0.54, 0.92, 0.26], [0.34, 0.24, 0.44, 0.42],
    [0.44, 0.78, 0.88, 0.28], [0.51, 0.36, 0.46, 0.44], [0.60, 0.62, 0.96, 0.26], [0.66, 0.28, 0.82, 0.26],
    [0.75, 0.75, 0.46, 0.48], [0.80, 0.44, 0.92, 0.28], [0.88, 0.64, 0.50, 0.44]
  ];
  const slotInstances = [];
  sideSlots.forEach(([tz, ty, slen, sh]) => {
    const zc = audZ0 + 0.8 + tz * (audZ1 - audZ0 - 1.6), yb = audYBot(zc) + floorT + 0.22, yt = audYTop(zc) - roofT - 0.22;
    slotInstances.push({ x: audX1 + 0.03, y: yb + ty * (yt - yb), z: zc, w: 0.12, h: sh, d: slen });
    slotInstances.push({ x: audX0 - 0.03, y: yb + (1 - ty * 0.82) * (yt - yb) * 0.88, z: zc - 0.25, w: 0.12, h: sh, d: slen });
  });
  addInstanced(slotInstances, new THREE.BoxGeometry(1, 1, 1), mats.windowGlass, (s, d) => {
    d.position.set(s.x, s.y, s.z); d.rotation.set(0, 0, 0); d.scale.set(s.w, s.h, s.d);
  }, '水上报告厅两侧墙不规则跳跃小条窗 (22 扇)');

  const pierFootY = waterY - 0.95;
  [[audX0 + 1.6, 19.6], [audX1 - 1.6, 19.6], [audX0 + 1.6, 22.8], [audX1 - 1.6, 22.8]].forEach(([cx, cz]) => {
    const topY = audYBot(cz) + 0.12, hCol = topY - pierFootY;
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.43, 0.46, hCol, 16), mats.concreteWhite);
    col.position.set(cx, pierFootY + hCol * 0.5, cz); col.castShadow = true; col.receiveShadow = true;
    col.userData = { info: `${baseInfo}<br>子构件: 水上报告厅水中巨型圆形支撑柱` }; group.add(col);
    addBox(cx - 0.58, cx + 0.58, pierFootY, waterY + 0.18, cz - 0.58, cz + 0.58, mats.concreteLight, '水中圆柱基础承台');
  });
  [audX0 + 1.6, audX1 - 1.6].forEach(bx => {
    const gZ0 = 16.5, gZ1 = 23.6;
    const bm = new THREE.Mesh(makeHexGeoShared([
      [bx - 0.36, audYBot(gZ0) - 0.32, gZ0], [bx + 0.36, audYBot(gZ0) - 0.32, gZ0], [bx + 0.36, audYBot(gZ0) + 0.12, gZ0], [bx - 0.36, audYBot(gZ0) + 0.12, gZ0],
      [bx - 0.36, audYBot(gZ1) - 0.32, gZ1], [bx + 0.36, audYBot(gZ1) - 0.32, gZ1], [bx + 0.36, audYBot(gZ1) + 0.12, gZ1], [bx - 0.36, audYBot(gZ1) + 0.12, gZ1]
    ], 0.3), mats.concreteLight); bm.castShadow = true; bm.receiveShadow = true; group.add(bm);
  });

  addBox(audX0 + 0.4, audX1 - 0.4, elevY, 3.05, 11.0, 14.8, mats.curtainGlass, '水上报告厅底层架空玻璃门厅');
  for (let x = audX0 + 1.1; x <= audX1 - 1.0; x += 1.45) steelCyls.push({ x, y: (elevY + 3.05) * 0.5, z: 14.9, r: 0.14, h: 3.05 - elevY });

  addBox(-2.2, 11.4, elevY, 9.25, 4.2, 11.2, mats.yellowTile, '水上报告厅后部明黄色面砖过渡转角体量', 0.24);
  addBox(7.6, 11.4, elevY, 9.25, 11.2, 14.0, mats.yellowTile, '明黄色转角临湖侧翼墙', 0.24);
  for (let f = 0; f < 4; f++) winDarkBoxes.push({ x: 10.95, y: 1.55 + f * 1.95, z: 14.02, w: 0.55, h: 1.05, d: 0.16 });
  addBox(11.4, 15.8, elevY, 11.15, 5.2, 14.2, mats.concreteWhite, '报告厅东侧白色竖向楼梯塔楼', 0.16);
  addBox(11.35, 15.85, 10.95, 11.22, 5.15, 14.25, mats.concreteLight, '楼梯塔楼屋顶压顶');
  for (let f = 0; f < 5; f++) winDarkBoxes.push({ x: 13.6, y: 1.55 + f * 1.85, z: 14.22, w: 0.95, h: 1.15, d: 0.14 });

  const bZ0 = 3.5, bZ1 = 13.8, bTopY = 11.6, holeX0 = -19.8, holeX1 = -14.2, holeY0 = 6.1, holeY1 = 9.7, redX0 = -12.8, redX1 = -1.5, redTopY = 6.1;
  addBox(-26.0, holeX0, elevY, bTopY, bZ0, bZ1, mats.concreteLight, '一教B座西段6层主体', 0.16);
  addBox(holeX0, holeX1, elevY, holeY0, bZ0, bZ1, mats.concreteLight, '一教B座挑空中庭下部(1F-3F)', 0.16);
  addBox(holeX0, holeX1, holeY1, bTopY, bZ0, bZ1, mats.concreteLight, '一教B座挑空中庭上部过梁(6F)', 0.16);
  addBox(holeX0, holeX1, holeY0, holeY0 + 0.55, bZ0 + 0.25, bZ1 - 0.25, mats.brickRed, '5F挑空露台砖红色女儿墙基座', 0.25);
  addBox(holeX0 + 0.25, holeX1 - 0.25, holeY0 + 0.55, holeY1, bZ0 + 2.6, bZ1 - 2.6, mats.curtainGlass, '5F挑空中庭内退玻璃幕墙');
  addBox(holeX1, redX0, elevY, bTopY, bZ0, bZ1, mats.concreteLight, '一教B座中段衔接柱体', 0.16);
  addBox(redX0, redX1, redTopY, bTopY, bZ0, bZ1, mats.concreteLight, '一教B座东段上部(4F-6F)', 0.16);
  addBox(redX0, redX1, elevY, redTopY, bZ0 + 0.25, bZ1 - 0.25, mats.brickRed, '一教B座下部嵌套砖红色教学体块(1F-3F)', 0.22);
  addBox(-26.2, -1.3, bTopY, bTopY + 0.35, bZ0 - 0.15, bZ1 + 0.15, mats.concreteWhite, '一教B座女儿墙顶檐');
  addBox(-11.5, -5.0, bTopY + 0.35, bTopY + 1.20, 6.2, 10.6, mats.concreteWhite, '一教B座屋顶设备间');

  pushGridFacade(-25.6, holeX0 - 0.2, elevY + 0.4, bTopY - 0.2, bZ1 + 0.06, 4, 6, 1, 'light');
  pushGridFacade(-25.6, holeX0 - 0.2, elevY + 0.4, bTopY - 0.2, bZ0 - 0.06, 4, 6, -1, 'light');
  pushGridFacade(holeX0 + 0.1, holeX1 - 0.1, elevY + 0.4, holeY0 - 0.1, bZ1 + 0.06, 4, 3, 1, 'light');
  pushGridFacade(holeX0 + 0.1, holeX1 - 0.1, holeY1 + 0.1, bTopY - 0.2, bZ1 + 0.06, 4, 1, 1, 'light');
  pushGridFacade(holeX0 + 0.1, holeX1 - 0.1, elevY + 0.4, holeY0 - 0.1, bZ0 - 0.06, 4, 3, -1, 'light');
  pushGridFacade(holeX0 + 0.1, holeX1 - 0.1, holeY1 + 0.1, bTopY - 0.2, bZ0 - 0.06, 4, 1, -1, 'light');
  pushGridFacade(redX0 + 0.1, redX1 - 0.1, redTopY + 0.1, bTopY - 0.2, bZ1 + 0.06, 8, 3, 1, 'light');
  pushGridFacade(redX0 + 0.1, redX1 - 0.1, redTopY + 0.1, bTopY - 0.2, bZ0 - 0.06, 8, 3, -1, 'light');
  pushGridFacade(redX0 + 0.2, redX1 - 0.2, elevY + 0.4, redTopY - 0.1, bZ1 - 0.18, 10, 3, 1, 'red');
  pushGridFacade(redX0 + 0.2, redX1 - 0.2, elevY + 0.4, redTopY - 0.1, bZ0 + 0.18, 10, 3, -1, 'red');

  addBox(-28.4, -26.0, elevY, bTopY + 0.25, bZ0 + 0.2, bZ1 - 0.2, mats.curtainGlass, '一教B座西南端通高玻璃楼梯间');
  for (let fy = 1.8; fy <= bTopY; fy += 1.9) {
    frameBands.push({ x: -27.2, y: fy, z: bZ1 - 0.16, w: 2.45, h: 0.14, d: 0.18, type: 'steel' });
    frameBands.push({ x: -27.2, y: fy, z: bZ0 + 0.16, w: 2.45, h: 0.14, d: 0.18, type: 'steel' });
  }
  addBox(-29.8, -28.4, elevY, bTopY + 0.30, bZ0 + 3.2, bZ1 + 0.05, mats.yellowTile, '一教B座西南端明黄色面砖山墙', 0.24);
  addBox(-29.8, -28.4, 7.6, bTopY + 0.30, bZ0 - 0.05, bZ0 + 3.2, mats.yellowTile, '明黄色山墙顶部悬挑转折梁', 0.24);
  addBox(-13.8, -8.2, elevY, 7.8, bZ0 - 0.95, bZ0 + 0.10, mats.curtainGlass, 'B座庭院侧连廊衔接玻璃门厅');
  for (let gx = -13.4; gx <= -8.6; gx += 1.2) framePillars.push({ x: gx, y: (elevY + 7.8) * 0.5, z: bZ0 - 0.96, w: 0.10, h: 7.8 - elevY, d: 0.14, type: 'steel' });
  for (let gy = 1.4; gy <= 7.6; gy += 1.25) frameBands.push({ x: -11.0, y: gy, z: bZ0 - 0.96, w: 5.65, h: 0.10, d: 0.14, type: 'steel' });
  for (let st = 0; st < 4; st++) addBox(-22.5, -4.5, elevY + st * 0.12, elevY + (st + 1) * 0.12, bZ0 - 1.9 + st * 0.35, bZ0 - 0.2, mats.concreteLight, '一教主楼前花岗岩入户大台阶');

  addBox(15.8, 21.5, elevY, 8.8, 5.8, 12.8, mats.curtainGlass, '一教中段玻璃幕墙采光连体');
  for (let cx = 16.2; cx <= 21.2; cx += 1.0) framePillars.push({ x: cx, y: 4.5, z: 12.82, w: 0.09, h: 8.5, d: 0.14, type: 'steel' });
  for (let cy = 1.4; cy <= 8.4; cy += 1.2) frameBands.push({ x: 18.65, y: cy, z: 12.82, w: 5.7, h: 0.09, d: 0.14, type: 'steel' });
  addBox(21.5, 27.2, elevY, 9.8, 4.8, 12.6, mats.concreteLight, '一教C座玻璃框架教学翼', 0.16);
  pushGridFacade(21.8, 26.9, elevY + 0.4, 9.4, 12.66, 4, 5, 1, 'light');
  addBox(27.2, 33.5, elevY, 11.4, 5.2, 13.6, mats.concreteWhite, '一教C座东北端白色实体主楼', 0.16);
  addBox(27.8, 30.2, 11.4, 12.35, 6.4, 9.6, mats.concreteWhite, 'C座屋顶电梯机房');
  for (let f = 0; f < 5; f++) winDarkBoxes.push({ x: 28.6, y: 1.55 + f * 1.9, z: 13.64, w: 0.85, h: 1.25, d: 0.12 });
  addBox(27.6, 32.8, elevY, 2.6, 13.4, 13.85, mats.curtainGlass, 'C座底层临湖玻璃门厅');

  function buildWhiteFrameRedWing(x0, x1, z0, z1, hFrame, hRed, glassSideSign, labelPrefix) {
    const ft = 1.15;
    addBox(x0, x0 + ft, elevY, hFrame, z0, z1, mats.concreteWhite, `${labelPrefix}白色巨型门框左柱`, 0.16);
    addBox(x1 - ft, x1, elevY, hFrame, z0, z1, mats.concreteWhite, `${labelPrefix}白色巨型门框右柱`, 0.16);
    addBox(x0, x1, hFrame - 1.35, hFrame, z0, z1, mats.concreteWhite, `${labelPrefix}白色巨型门框顶部横梁`, 0.16);
    const redStart = glassSideSign < 0 ? x0 + ft + 3.6 : x0 + ft, redEnd = glassSideSign < 0 ? x1 - ft : x1 - ft - 3.6;
    addBox(redStart, redEnd, elevY, hRed, z0 + 0.55, z1 - 0.55, mats.brickRed, `${labelPrefix}内嵌砖红色教学楼体`, 0.22);
    addBox(redStart + 0.2, redEnd - 0.2, hRed, hRed + 0.85, z0 + 1.2, z1 - 1.2, mats.curtainGlass, `${labelPrefix}顶层退台采光窗带`);
    const nRedCols = Math.max(4, Math.round((redEnd - redStart) / 1.15));
    pushGridFacade(redStart + 0.2, redEnd - 0.2, elevY + 0.4, hRed - 0.2, z1 - 0.50, nRedCols, 4, 1, 'red');
    pushGridFacade(redStart + 0.2, redEnd - 0.2, elevY + 0.4, hRed - 0.2, z0 + 0.50, nRedCols, 4, -1, 'red');
    const gX0 = glassSideSign < 0 ? x0 + ft : x1 - ft - 3.6, gX1 = glassSideSign < 0 ? x0 + ft + 3.6 : x1 - ft;
    addBox(gX0, gX1, elevY, hFrame - 1.35, z0 + 0.25, z1 - 0.25, mats.curtainGlass, `${labelPrefix}端部全玻璃楼梯间`);
    for (let fl = 0; fl < 4; fl++) {
      const stMesh = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.16, 1.15), mats.concreteWhite);
      stMesh.position.set((gX0 + gX1) * 0.5, elevY + 1.15 + fl * 1.95, (z0 + z1) * 0.5);
      stMesh.rotation.z = (fl % 2 === 0 ? 0.36 : -0.36); stMesh.castShadow = true; stMesh.receiveShadow = true; group.add(stMesh);
    }
    const ywX0 = glassSideSign < 0 ? x0 - 0.08 : x1 - 0.92;
    addBox(ywX0, ywX0 + 1.0, elevY, hFrame - 1.35, z0 + 0.35, z1 - 0.35, mats.yellowTile, `${labelPrefix}侧翼明黄色面砖竖条`, 0.26);
    for (let f = 0; f < 4; f++) {
      winDarkBoxes.push({ x: x1 + 0.04, y: 1.5 + f * 1.9, z: z0 + 2.4, w: 0.14, h: 1.0, d: 0.72 });
      winDarkBoxes.push({ x: x1 + 0.04, y: 1.5 + f * 1.9, z: z1 - 2.4, w: 0.14, h: 1.0, d: 0.72 });
    }
  }
  buildWhiteFrameRedWing(-22.5, -4.0, -18.5, -7.5, 10.6, 8.2, -1, '一教D1座');
  buildWhiteFrameRedWing(-32.2, -24.0, -17.5, -7.5, 10.2, 8.0, -1, '一教D2座');
  addBox(0.5, 13.5, elevY, 9.6, -13.5, -7.2, mats.concreteLight, '一教A座庭院北侧玻璃翼楼', 0.16);
  addBox(0.7, 13.3, elevY + 0.3, 9.3, -7.22, -7.08, mats.curtainGlass, '一教A座玻璃幕墙立面');
  for (let ax = 1.0; ax <= 13.0; ax += 1.2) framePillars.push({ x: ax, y: 4.9, z: -7.08, w: 0.10, h: 9.0, d: 0.14, type: 'steel' });
  for (let ay = 1.6; ay <= 9.0; ay += 1.4) frameBands.push({ x: 7.0, y: ay, z: -7.08, w: 12.6, h: 0.10, d: 0.14, type: 'steel' });

  function buildSteelGlassSkybridge(xCenter, zStart, zEnd, yDeck, height, width, hasRedPanel, label) {
    const len = zEnd - zStart, zMid = (zStart + zEnd) * 0.5, hw = width * 0.5;
    addBox(xCenter - hw - 0.12, xCenter + hw + 0.12, yDeck - 0.36, yDeck, zStart, zEnd, mats.concreteLight, `${label}桥面底梁`);
    addBox(xCenter - hw - 0.22, xCenter + hw + 0.22, yDeck + height, yDeck + height + 0.14, zStart, zEnd, mats.canopyGlass, `${label}透明玻璃顶棚`);
    addBox(xCenter - hw - 0.04, xCenter - hw + 0.04, yDeck, yDeck + height, zStart, zEnd, mats.skybridgeGlass, `${label}西侧玻璃幕墙`);
    addBox(xCenter + hw - 0.04, xCenter + hw + 0.04, yDeck, yDeck + height, zStart, zEnd, mats.skybridgeGlass, `${label}东侧玻璃幕墙`);
    if (hasRedPanel) {
      addBox(xCenter - hw - 0.09, xCenter - hw - 0.03, yDeck + 0.25, yDeck + 1.05, zStart + 0.8, zEnd - 0.8, mats.redAccent, `${label}红色立面装饰栏板`);
      addBox(xCenter + hw + 0.03, xCenter + hw + 0.09, yDeck + 0.25, yDeck + 1.05, zStart + 0.8, zEnd - 0.8, mats.redAccent, `${label}红色立面装饰栏板`);
    }
    const nBays = Math.max(4, Math.round(len / 1.55)), dz = len / nBays;
    [-hw, hw].forEach(ox => {
      const sx = xCenter + ox;
      steelBeams.push({ x: sx, y: yDeck + height, z: zMid, sx: 0.10, sy: 0.10, sz: len, rx: 0 });
      [0.35, 0.70, 1.05].forEach(ry => steelBeams.push({ x: sx, y: yDeck + ry, z: zMid, sx: 0.05, sy: 0.05, sz: len, rx: 0 }));
      for (let i = 0; i <= nBays; i++) {
        const zp = zStart + i * dz;
        steelBeams.push({ x: sx, y: yDeck + height * 0.5, z: zp, sx: 0.08, sy: height, sz: 0.08, rx: 0 });
        if (i < nBays) {
          const zm = zp + dz * 0.5, diagLen = Math.hypot(dz, height), tilt = Math.atan2(dz, height);
          steelBeams.push({ x: sx, y: yDeck + height * 0.5, z: zm, sx: 0.04, sy: diagLen, sz: 0.04, rx: tilt });
          steelBeams.push({ x: sx, y: yDeck + height * 0.5, z: zm, sx: 0.04, sy: diagLen, sz: 0.04, rx: -tilt });
        }
      }
    });
    for (let i = 0; i <= nBays; i++) steelBeams.push({ x: xCenter, y: yDeck + height + 0.02, z: zStart + i * dz, sx: width + 0.35, sy: 0.08, sz: 0.08, rx: 0 });
    [[xCenter - hw + 0.05, zStart + 0.85], [xCenter + hw - 0.05, zStart + 0.85], [xCenter - hw + 0.05, zEnd - 0.85], [xCenter + hw - 0.05, zEnd - 0.85]].forEach(([cx, cz]) => {
      steelCyls.push({ x: cx, y: (elevY + yDeck - 0.34) * 0.5, z: cz, r: 0.22, h: yDeck - 0.34 - elevY });
    });
  }
  buildSteelGlassSkybridge(-11.0, -7.5, 3.5, 4.40, 2.05, 2.4, false, '一教1号主钢结构玻璃空中连廊');
  buildSteelGlassSkybridge(5.4, -7.2, 4.2, 4.40, 2.05, 2.3, true, '一教2号红栏空中玻璃连廊');

  const canX0 = -24.5, canX1 = 3.2, canZ0 = -4.3, canZ1 = -1.1, canY = 2.96;
  addBox(canX0, canX1, canY, canY + 0.14, canZ0, canZ1, mats.canopyGlass, '底层庭院平顶玻璃防雨连廊');
  steelBeams.push({ x: (canX0 + canX1) * 0.5, y: canY - 0.04, z: canZ0, sx: canX1 - canX0, sy: 0.16, sz: 0.12, rx: 0 });
  steelBeams.push({ x: (canX0 + canX1) * 0.5, y: canY - 0.04, z: canZ1, sx: canX1 - canX0, sy: 0.16, sz: 0.12, rx: 0 });
  for (let cx = canX0; cx <= canX1 + 0.1; cx += 2.3) steelBeams.push({ x: cx, y: canY + 0.01, z: (canZ0 + canZ1) * 0.5, sx: 0.07, sy: 0.10, sz: canZ1 - canZ0 + 0.12, rx: 0 });
  [-23.8, -19.2, -14.6, -7.4, -2.8, 2.2].forEach(cx => {
    steelCyls.push({ x: cx, y: (elevY + canY) * 0.5, z: canZ0 + 0.25, r: 0.12, h: canY - elevY });
    steelCyls.push({ x: cx, y: (elevY + canY) * 0.5, z: canZ1 - 0.25, r: 0.12, h: canY - elevY });
  });

  addInstanced(winDarkBoxes, new THREE.BoxGeometry(1, 1, 1), mats.windowGlass, (w, d) => { d.position.set(w.x, w.y, w.z); d.rotation.set(0, 0, 0); d.scale.set(w.w, w.h, w.d); }, `一教规整立面深灰窗洞阵列 (${winDarkBoxes.length} 扇)`);
  const splitCommit = (arr, type, mat, label) => {
    const sub = arr.filter(it => it.type === type);
    addInstanced(sub, new THREE.BoxGeometry(1, 1, 1), mat, (it, d) => { d.position.set(it.x, it.y, it.z); d.rotation.set(0, 0, 0); d.scale.set(it.w, it.h, it.d); }, label);
  };
  splitCommit(framePillars, 'light', mats.concreteLight, '一教浅灰框架立柱阵列');
  splitCommit(frameBands, 'light', mats.concreteLight, '一教浅灰楼层腰线阵列');
  splitCommit(framePillars, 'red', mats.brickRed, '一教砖红立面竖向窗间墙');
  splitCommit(frameBands, 'red', mats.brickRed, '一教砖红立面水平腰带');
  splitCommit(framePillars, 'steel', mats.steelDark, '幕墙竖向铝梃');
  splitCommit(frameBands, 'steel', mats.steelDark, '幕墙水平横梃');
  splitCommit(framePillars, 'embank', mats.embankment, '驳岸石材壁柱');
  addInstanced(steelCyls, new THREE.CylinderGeometry(1, 1, 1, 10), mats.steelGrey, (c, d) => { d.position.set(c.x, c.y, c.z); d.rotation.set(0, 0, 0); d.scale.set(c.r, c.h, c.r); }, '空中天桥与防雨连廊圆柱支撑阵列');
  addInstanced(steelBeams, new THREE.BoxGeometry(1, 1, 1), mats.steelDark, (b, d) => { d.position.set(b.x, b.y, b.z); d.rotation.set(b.rx || 0, 0, 0); d.scale.set(b.sx, b.sy, b.sz); }, '空中连廊钢桁架与X型斜撑阵列');
  addInstanced(railPosts, new THREE.BoxGeometry(0.16, 1, 0.16), mats.concreteWhite, (p, d) => { d.position.set(p.x, p.y, p.z); d.rotation.set(0, 0, 0); d.scale.set(1, p.h, 1); }, '滨水连续白色石材护栏柱');
  addInstanced(railBars, new THREE.BoxGeometry(1, 1, 1), mats.concreteWhite, (b, d) => { d.position.set(b.x, b.y, b.z); d.rotation.set(0, b.rotY, 0); d.scale.set(b.len, b.thick, b.thick); }, '滨水连续白色护栏横梁');

  addBox(-23.5, 2.5, elevY + 0.01, elevY + 0.16, -0.7, 1.3, mats.lawn, '庭院中央长条绿带');
  addBox(-29.5, -24.2, elevY + 0.01, elevY + 0.18, 4.5, 13.0, mats.lawn, '西南入口草坪绿地');
  addBox(-26.0, -21.0, elevY + 0.18, elevY + 0.65, -2.5, -1.6, mats.hedge, '修剪绿篱');
  addBox(16.0, 21.0, elevY + 0.01, elevY + 0.18, 13.4, 15.2, mats.lawn, 'C座前滨水绿化带');

  const treePts = [
    { x: -22.0, z: 0.3, h: 4.6, r: 1.15 }, { x: -18.4, z: 0.3, h: 5.0, r: 1.25 }, { x: -14.8, z: 0.3, h: 4.8, r: 1.20 },
    { x: -7.2, z: 0.3, h: 5.8, r: 1.45 }, { x: -3.0, z: 0.3, h: 4.7, r: 1.15 }, { x: 1.2, z: 0.3, h: 4.5, r: 1.10 },
    { x: -20.0, z: -5.6, h: 4.4, r: 1.15 }, { x: -15.0, z: -5.6, h: 4.6, r: 1.20 }, { x: -6.0, z: -5.6, h: 4.8, r: 1.25 },
    { x: 18.5, z: 14.2, h: 5.0, r: 1.30 }, { x: 20.2, z: 14.3, h: 4.6, r: 1.15 }, { x: 34.2, z: 11.5, h: 5.2, r: 1.45 },
    { x: 34.5, z: 8.0, h: 4.9, r: 1.35 }, { x: -31.5, z: 2.5, h: 5.1, r: 1.40 }, { x: -31.8, z: 8.5, h: 4.8, r: 1.35 }, { x: -28.5, z: -4.2, h: 5.2, r: 1.42 }
  ];
  addInstanced(treePts, new THREE.CylinderGeometry(0.09, 0.17, 1, 6), mats.trunk, (t, d) => {
    d.position.set(t.x, elevY + t.h * 0.35, t.z); d.rotation.set(0, 0, 0); d.scale.set(1, t.h * 0.70, 1);
  });
  const crownInst = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), mats.leaf, treePts.length * 2);
  crownInst.castShadow = true; crownInst.receiveShadow = true;
  treePts.forEach((t, i) => {
    dummy.position.set(t.x, elevY + t.h * 0.62, t.z); dummy.rotation.set(0, i * 0.7, 0); dummy.scale.set(t.r, t.h * 0.28, t.r); dummy.updateMatrix();
    crownInst.setMatrixAt(i * 2, dummy.matrix);
    dummy.position.set(t.x + 0.1, elevY + t.h * 0.84, t.z - 0.1); dummy.scale.set(t.r * 0.72, t.h * 0.22, t.r * 0.72); dummy.updateMatrix();
    crownInst.setMatrixAt(i * 2 + 1, dummy.matrix);
  });
  crownInst.instanceMatrix.needsUpdate = true;
  crownInst.userData = { info: `${baseInfo}<br>子构件: 庭院及滨水行道乔木阵列 (${treePts.length} 株)` };
  group.add(crownInst);
  return group;
}