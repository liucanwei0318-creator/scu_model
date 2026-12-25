const YOUTH_PLAZA_CONFIG = {
  id: "N2",
  name: "青春广场与西园一餐厅",
  center: [45.0, -205.0],
  outerRadius: 18.5,
  outerLawnRadius: 21.4,
  elevationY: 0.22,
  courtSize: 16.0,
  courtRotDeg: 15.5,
  canteenAnchor: { x: 36.5, y: 0.0, z: -236.5, rotDeg: 15.5 }
};

function buildYouthPlazaLOD2(plazaConfig) {
  const rootGroup = new THREE.Group();
  rootGroup.name = "YouthPlazaAndCanteen_LOD2_LOD3";
  const px = plazaConfig.center[0], pz = plazaConfig.center[1], elevY = plazaConfig.elevationY || 0.22;
  const outerR = plazaConfig.outerRadius || 18.5, courtRotRad = THREE.MathUtils.degToRad(plazaConfig.courtRotDeg || 15.5);

  const canteenSignTex = (() => {
    const c = document.createElement('canvas'); c.width = 128; c.height = 512;
    const ctx = c.getContext('2d');
    ctx.font = 'bold 58px "KaiTi","STKaiti","Songti SC",serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ['西', '園', '一', '餐', '廳'].forEach((ch, i) => {
      const y = 70 + i * 92;
      ctx.fillStyle = 'rgba(40,22,8,0.55)'; ctx.fillText(ch, 67, y + 3);
      ctx.fillStyle = '#c88d2c'; ctx.fillText(ch, 64, y);
    });
    const t = new THREE.CanvasTexture(c); t.anisotropy = 4; t.colorSpace = THREE.SRGBColorSpace; return t;
  })();

  const pbrPlaza = window.SCU_PBR ? window.SCU_PBR.getPBRSet("granite_plaza", 6, 6) : null;
  const pbrStone = window.SCU_PBR ? window.SCU_PBR.getPBRSet("stone_walkway", 5, 5) : null;
  const pbrConc = window.SCU_PBR ? window.SCU_PBR.getPBRSet("arch_concrete", 2, 2) : null;
  const pbrBrick = window.SCU_PBR ? window.SCU_PBR.getPBRSet("scu_brick", 2, 1) : null;
  const pbrEmCanteen = window.SCU_PBR ? window.SCU_PBR.makeSubdividedWindowEmissiveTex({ cols: 8, rows: 3, seed: 8317, litProb: 0.64, coolProb: 0.08, mullionPx: 3, transomPx: 4 }) : null;
  const pbrEmAnnex = window.SCU_PBR ? window.SCU_PBR.makeSubdividedWindowEmissiveTex({ cols: 6, rows: 4, seed: 9421, litProb: 0.46, mullionPx: 3, transomPx: 4 }) : null;

  const mats = {
    outerPave: new THREE.MeshStandardMaterial(pbrPlaza ? { map: pbrPlaza.map, normalMap: pbrPlaza.normalMap, normalScale: new THREE.Vector2(0.95, 0.95), roughnessMap: pbrPlaza.roughnessMap, aoMap: pbrPlaza.aoMap, aoMapIntensity: 0.58, color: 0xb6b2aa, roughness: 1.0, metalness: 0.04, envMapIntensity: 1.15 } : { color: 0xb5babd, roughness: 0.84, metalness: 0.04 }),
    innerPave: new THREE.MeshStandardMaterial(pbrStone ? { map: pbrStone.map, normalMap: pbrStone.normalMap, normalScale: new THREE.Vector2(0.88, 0.88), roughnessMap: pbrStone.roughnessMap, aoMap: pbrStone.aoMap, aoMapIntensity: 0.55, color: 0xc2beb6, roughness: 1.0, metalness: 0.03, envMapIntensity: 1.15 } : { color: 0xb39f8e, roughness: 0.82, metalness: 0.03 }),
    curb: new THREE.MeshStandardMaterial(pbrConc ? { map: pbrConc.map, normalMap: pbrConc.normalMap, normalScale: new THREE.Vector2(0.75, 0.75), roughnessMap: pbrConc.roughnessMap, aoMap: pbrConc.aoMap, aoMapIntensity: 0.50, color: 0xaba69d, roughness: 1.0, metalness: 0.05, envMapIntensity: 1.18 } : { color: 0xa6a198, roughness: 0.80, metalness: 0.05 }),
    lawn: new THREE.MeshStandardMaterial({ color: 0x45633f, roughness: 0.92 }),
    flowerRed: new THREE.MeshStandardMaterial({ color: 0x8a3634, roughness: 0.86 }),
    shrubMix: new THREE.MeshStandardMaterial({ color: 0x3b502c, roughness: 0.88 }),
    stoneBench: new THREE.MeshStandardMaterial(pbrConc ? { map: pbrConc.map, normalMap: pbrConc.normalMap, normalScale: new THREE.Vector2(0.70, 0.70), roughnessMap: pbrConc.roughnessMap, color: 0xb8b3a9, roughness: 1.0, metalness: 0.05, envMapIntensity: 1.18 } : { color: 0xb5b0a6, roughness: 0.76, metalness: 0.05 }),
    lampMast: new THREE.MeshStandardMaterial({ color: 0x243e36, roughness: 0.44, metalness: 0.58 }),
    lampGlobe: new THREE.MeshStandardMaterial({ color: 0xdcd4c4, emissive: 0xffd084, emissiveIntensity: 0.08, roughness: 0.22 }),
    treeTrunk: new THREE.MeshStandardMaterial({ color: 0x524234, roughness: 0.9 }),
    treeStake: new THREE.MeshStandardMaterial({ color: 0x765e44, roughness: 0.88 }),
    treeLeaf: new THREE.MeshStandardMaterial({ color: 0x3d5c35, roughness: 0.86 }),
    canteenRoof: new THREE.MeshStandardMaterial({ color: 0x3a5875, roughness: 0.48, metalness: 0.42, envMap: SHARED_SKY_ENV, envMapIntensity: 1.08 }),
    canteenRib: new THREE.MeshStandardMaterial({ color: 0x283e54, roughness: 0.46, metalness: 0.56 }),
    canteenCream: new THREE.MeshStandardMaterial(pbrConc ? { map: pbrConc.map, normalMap: pbrConc.normalMap, normalScale: new THREE.Vector2(0.70, 0.70), roughnessMap: pbrConc.roughnessMap, aoMap: pbrConc.aoMap, aoMapIntensity: 0.48, color: 0xcac4b8, roughness: 1.0, metalness: 0.04, envMapIntensity: 1.24 } : { color: 0xc8c2b6, roughness: 0.80, metalness: 0.04 }),
    canteenCol: new THREE.MeshStandardMaterial(pbrConc ? { map: pbrConc.map, normalMap: pbrConc.normalMap, normalScale: new THREE.Vector2(0.65, 0.65), roughnessMap: pbrConc.roughnessMap, color: 0xb8b3a9, roughness: 1.0, metalness: 0.10, envMapIntensity: 1.22 } : { color: 0xb5b0a6, roughness: 0.68, metalness: 0.10 }),
    canteenGlass: new THREE.MeshStandardMaterial({ color: 0x3e625e, emissiveMap: pbrEmCanteen, emissive: 0xdfa65e, emissiveIntensity: 0.0, roughness: 0.14, metalness: 0.62, transparent: true, opacity: 0.82, envMap: SHARED_SKY_ENV, envMapIntensity: 1.18 }),
    canteenPortal: new THREE.MeshStandardMaterial(pbrConc ? { map: pbrConc.map, normalMap: pbrConc.normalMap, normalScale: new THREE.Vector2(0.70, 0.70), roughnessMap: pbrConc.roughnessMap, color: 0xb8b3a9, roughness: 1.0, metalness: 0.08, envMapIntensity: 1.22 } : { color: 0xb5b0a6, roughness: 0.70, metalness: 0.08 }),
    canteenDoor: new THREE.MeshStandardMaterial({ color: 0x1b262c, emissiveMap: pbrEmCanteen, emissive: 0xd99c50, emissiveIntensity: 0.0, roughness: 0.25, metalness: 0.55 }),
    canteenFloorWarm: new THREE.MeshStandardMaterial({ color: 0xc7b598, emissiveMap: pbrEmCanteen, emissive: 0xc48b44, emissiveIntensity: 0.0, roughness: 0.82 }),
    annexCoral: new THREE.MeshStandardMaterial(pbrBrick ? { map: pbrBrick.map, normalMap: pbrBrick.normalMap, normalScale: new THREE.Vector2(0.95, 0.95), roughnessMap: pbrBrick.roughnessMap, aoMap: pbrBrick.aoMap, aoMapIntensity: 0.50, color: 0xc68874, roughness: 1.0, metalness: 0.04, envMapIntensity: 1.26 } : { color: 0x9e5948, roughness: 0.80, metalness: 0.04 }),
    annexRedStrip: new THREE.MeshStandardMaterial({ color: 0x7a3330, roughness: 0.72 }),
    annexBayGlass: new THREE.MeshStandardMaterial({ color: 0x274c6d, emissiveMap: pbrEmAnnex, emissive: 0xd69f56, emissiveIntensity: 0.0, roughness: 0.14, metalness: 0.70, envMap: SHARED_SKY_ENV, envMapIntensity: 1.22 }),
    canteenSign: new THREE.MeshStandardMaterial({ map: canteenSignTex, transparent: true, alphaTest: 0.05, emissive: 0xc28f34, emissiveIntensity: 0.08, roughness: 0.34, metalness: 0.70, polygonOffset: true, polygonOffsetFactor: -2 })
  };
  mats.lampGlobe.userData.isLampGlobe = true;
  mats.canteenSign.userData.isLampGlobe = true;
  mats.canteenGlass.userData.isWindowEmissive = true;
  mats.canteenGlass.userData.emissiveMultiplier = 0.65;
  mats.canteenDoor.userData.isWindowEmissive = true;
  mats.canteenDoor.userData.emissiveMultiplier = 0.45;
  mats.canteenFloorWarm.userData.isWindowEmissive = true;
  mats.canteenFloorWarm.userData.emissiveMultiplier = 0.35;
  mats.annexBayGlass.userData.isWindowEmissive = true;
  mats.annexBayGlass.userData.emissiveMultiplier = 0.62;

  const dummy = new THREE.Object3D();
  const plazaGroup = new THREE.Group();
  plazaGroup.position.set(px, 0, pz);
  if (plazaConfig.plazaScale) plazaGroup.scale.set(plazaConfig.plazaScale, 1.15, plazaConfig.plazaScale);
  rootGroup.add(plazaGroup);
  const plazaInfo = `<strong>【核心广场 LOD3】青春广场 (Youth Plaza)</strong><br>锚点: (${px}, ${pz}) | 半径: ${outerR}u | 双色铺装 + 11 座石墩斜凳花坛 + 高杆多球灯 + 外环林带`;

  const outerMesh = new THREE.Mesh(new THREE.CylinderGeometry(outerR, outerR, elevY + 0.15, 48), mats.outerPave);
  outerMesh.position.set(0, (elevY - 0.15) * 0.5, 0);
  outerMesh.receiveShadow = true;
  outerMesh.userData = { info: plazaInfo };
  plazaGroup.add(outerMesh);

  const apronGroup = new THREE.Group();
  apronGroup.rotation.y = courtRotRad;
  plazaGroup.add(apronGroup);
  if (plazaConfig.includeApron !== false) {
    const apronMesh = new THREE.Mesh(new THREE.BoxGeometry(28.5, elevY + 0.10, 14.5), mats.outerPave);
    apronMesh.position.set(-2.5, (elevY - 0.10) * 0.5, -21.0);
    apronMesh.receiveShadow = true;
    apronMesh.userData = { info: `${plazaInfo}<br>北侧衔接西园一餐厅门前广场` };
    apronGroup.add(apronMesh);
  }

  const cSize = plazaConfig.courtSize || 16.0;
  const innerCourt = new THREE.Mesh(new THREE.BoxGeometry(cSize, 0.04, cSize), mats.innerPave);
  innerCourt.position.set(0, elevY + 0.015, 0);
  innerCourt.receiveShadow = true;
  innerCourt.userData = { info: `${plazaInfo}<br>子构件: 内圈暖浅棕方砖庭院 (${cSize}×${cSize}u)` };
  apronGroup.add(innerCourt);

  [[0, -cSize / 2, cSize + 0.28, 0.28], [0, cSize / 2, cSize + 0.28, 0.28], [-cSize / 2, 0, 0.28, cSize], [cSize / 2, 0, 0.28, cSize]].forEach(([fx, fz, fw, fd]) => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(fw, 0.05, fd), mats.curb);
    b.position.set(fx, elevY + 0.02, fz); b.receiveShadow = true; apronGroup.add(b);
  });

  const planterCoords = [];
  for (let ix = -1; ix <= 1; ix++) for (let iz = -1; iz <= 1; iz++) planterCoords.push([ix * 5.4, iz * 5.4]);
  planterCoords.push([10.4, -2.8], [10.4, 2.8]);

  const pN = planterCoords.length;
  const pCurb = new THREE.InstancedMesh(new THREE.BoxGeometry(2.05, 0.22, 2.05), mats.curb, pN);
  const pShrb = new THREE.InstancedMesh(new THREE.BoxGeometry(1.75, 0.18, 1.75), mats.shrubMix, pN);
  const pFlwr = new THREE.InstancedMesh(new THREE.BoxGeometry(1.45, 0.22, 1.45), mats.flowerRed, pN);
  const pCube = new THREE.InstancedMesh(new THREE.BoxGeometry(0.56, 0.58, 0.56), mats.stoneBench, pN);
  const wSh = new THREE.Shape(); wSh.moveTo(0, 0); wSh.lineTo(1.25, 0); wSh.lineTo(1.25, 0.22); wSh.lineTo(0, 0.52); wSh.closePath();
  const wGeo = new THREE.ExtrudeGeometry(wSh, { depth: 0.42, bevelEnabled: false }); wGeo.translate(0, 0, -0.21);
  const pWdg = new THREE.InstancedMesh(wGeo, mats.stoneBench, pN);
  [pCurb, pShrb, pFlwr, pCube, pWdg].forEach(im => { im.castShadow = true; im.receiveShadow = true; });
  pCube.userData = { info: `${plazaInfo}<br>子构件: 矩阵式花坛与立方石墩+斜切面石凳 (${pN} 组)` };

  planterCoords.forEach(([cx, cz], i) => {
    dummy.position.set(cx, elevY + 0.11, cz); dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, 1); dummy.updateMatrix(); pCurb.setMatrixAt(i, dummy.matrix);
    dummy.position.set(cx, elevY + 0.18, cz); dummy.updateMatrix(); pShrb.setMatrixAt(i, dummy.matrix);
    dummy.position.set(cx, elevY + 0.20, cz); dummy.updateMatrix(); pFlwr.setMatrixAt(i, dummy.matrix);
    dummy.position.set(cx + 0.82, elevY + 0.29, cz + 0.82); dummy.updateMatrix(); pCube.setMatrixAt(i, dummy.matrix);
    dummy.position.set(cx - 0.72, elevY + 0.02, cz + 0.82); dummy.rotation.set(0, Math.PI, 0); dummy.updateMatrix(); pWdg.setMatrixAt(i, dummy.matrix);
  });
  [pCurb, pShrb, pFlwr, pCube, pWdg].forEach(im => { im.instanceMatrix.needsUpdate = true; apronGroup.add(im); });

  function createArcSlab(rIn, rOut, d0, d1, yBot, yTop, mat) {
    const sh = new THREE.Shape(), a0 = THREE.MathUtils.degToRad(d0), a1 = THREE.MathUtils.degToRad(d1);
    for (let i = 0; i <= 18; i++) { const a = a0 + (a1 - a0) * (i / 18); i === 0 ? sh.moveTo(Math.cos(a) * rOut, Math.sin(a) * rOut) : sh.lineTo(Math.cos(a) * rOut, Math.sin(a) * rOut); }
    for (let i = 18; i >= 0; i--) { const a = a0 + (a1 - a0) * (i / 18); sh.lineTo(Math.cos(a) * rIn, Math.sin(a) * rIn); }
    sh.closePath();
    const g = new THREE.ExtrudeGeometry(sh, { depth: yTop - yBot, bevelEnabled: false }); g.rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(g, mat); m.position.y = yBot; m.castShadow = true; m.receiveShadow = true; return m;
  }

  [{ d0: -110, d1: -66, r0: outerR, r1: outerR + 2.9, l: '南侧弧形草坪带' }, { d0: -25, d1: 28, r0: outerR, r1: outerR + 3.0, l: '东侧弧形草坪带' }, { d0: 140, d1: 162, r0: outerR, r1: outerR + 2.8, l: '西北弧形草坪带' }].forEach(ls => {
    const lw = createArcSlab(ls.r0, ls.r1, ls.d0, ls.d1, 0, elevY + 0.14, mats.lawn);
    lw.userData = { info: `${plazaInfo}<br>子构件: ${ls.l}` };
    plazaGroup.add(lw, createArcSlab(ls.r0 - 0.18, ls.r0 + 0.04, ls.d0, ls.d1, elevY - 0.02, elevY + 0.16, mats.curb), createArcSlab(ls.r0 + 0.04, ls.r0 + 0.42, ls.d0, ls.d1, elevY + 0.10, elevY + 0.24, mats.flowerRed));
  });

  const crSh = new THREE.Shape();
  for (let i = 0; i <= 18; i++) { const a = THREE.MathUtils.degToRad(-24 + 54 * (i / 18)); i === 0 ? crSh.moveTo(Math.cos(a) * 17.5, Math.sin(a) * 17.5) : crSh.lineTo(Math.cos(a) * 17.5, Math.sin(a) * 17.5); }
  for (let i = 18; i >= 0; i--) { const t = i / 18, a = THREE.MathUtils.degToRad(-24 + 54 * t), r = 17.5 - 3.6 * Math.sin(t * Math.PI); crSh.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
  crSh.closePath();
  const crGeo = new THREE.ExtrudeGeometry(crSh, { depth: 0.16, bevelEnabled: false }); crGeo.rotateX(-Math.PI / 2);
  const crMesh = new THREE.Mesh(crGeo, mats.lawn); crMesh.position.y = elevY; crMesh.receiveShadow = true;
  crMesh.userData = { info: `${plazaInfo}<br>子构件: 东侧月牙形景观绿岛` };
  plazaGroup.add(crMesh);

  function addMultiGlobeLantern(xP, zP) {
    const lg = new THREE.Group(); lg.position.set(xP, elevY + 0.14, zP);
    const pG = new THREE.CylinderGeometry(0.032, 0.042, 5.2, 6);
    [[-0.14, -0.14], [0.14, -0.14], [-0.14, 0.14], [0.14, 0.14]].forEach(([ox, oz]) => {
      const p = new THREE.Mesh(pG, mats.lampMast); p.position.set(ox, 2.6, oz); p.castShadow = true; lg.add(p);
    });
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.45, 8), mats.lampMast); b.position.y = 0.22; b.castShadow = true; b.receiveShadow = true;
    const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.04, 1.0, 6), mats.lampMast); sp.position.y = 5.4; sp.castShadow = true; sp.receiveShadow = true; lg.add(b, sp);
    const glG = new THREE.SphereGeometry(0.16, 10, 8), armG = new THREE.CylinderGeometry(0.018, 0.018, 0.72, 5);
    [{ y: 3.45, r: 0.55, r0: 0 }, { y: 4.15, r: 0.46, r0: Math.PI / 4 }, { y: 4.78, r: 0.36, r0: 0 }].forEach(tr => {
      for (let k = 0; k < 4; k++) {
        const a = tr.r0 + (k / 4) * Math.PI * 2, arm = new THREE.Mesh(armG, mats.lampMast);
        arm.position.set(Math.cos(a) * tr.r * 0.5, tr.y, Math.sin(a) * tr.r * 0.5); arm.rotation.z = Math.PI / 2; arm.rotation.y = -a; arm.castShadow = true; arm.receiveShadow = true;
        const gl = new THREE.Mesh(glG, mats.lampGlobe); gl.position.set(Math.cos(a) * tr.r, tr.y + 0.14, Math.sin(a) * tr.r); gl.castShadow = false; gl.receiveShadow = true; lg.add(arm, gl);
      }
    });
    const topG = new THREE.Mesh(new THREE.SphereGeometry(0.20, 10, 8), mats.lampGlobe); topG.position.y = 5.10; topG.receiveShadow = true; lg.add(topG);
    plazaGroup.add(lg);
  }
  addMultiGlobeLantern(15.2, -0.8);
  addMultiGlobeLantern(-16.5, -13.5);

  const treeLocs = [
    { x: 15.6, z: 2.2, h: 5.8, r: 1.55 }, { x: 16.0, z: -3.2, h: 5.4, r: 1.45 }, { x: 14.8, z: -6.8, h: 5.0, r: 1.35 },
    { x: 19.8, z: -3.0, h: 5.6, r: 1.50 }, { x: 20.1, z: 4.5, h: 5.4, r: 1.40 }, { x: -1.5, z: 20.0, h: 5.5, r: 1.45 },
    { x: 4.2, z: 19.6, h: 5.2, r: 1.40 }, { x: -6.8, z: 18.8, h: 5.0, r: 1.35 }, { x: -16.8, z: -11.5, h: 5.6, r: 1.50 },
    { x: -18.5, z: -15.5, h: 5.4, r: 1.45 }, { x: -14.0, z: -19.0, h: 5.2, r: 1.38 }, { x: -7.0, z: -21.0, h: 5.1, r: 1.35 },
    { x: 0.5, z: -20.6, h: 5.0, r: 1.35 }, { x: 8.5, z: -19.2, h: 5.3, r: 1.40 }
  ];
  const tN = treeLocs.length;
  const trkI = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.11, 0.22, 1, 6), mats.treeTrunk, tN);
  const crnI = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), mats.treeLeaf, tN * 3);
  const stkI = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.03, 0.035, 1.85, 5), mats.treeStake, tN * 4);
  trkI.castShadow = true; crnI.castShadow = true; crnI.receiveShadow = true;
  treeLocs.forEach((tr, idx) => {
    const y0 = elevY + 0.14;
    dummy.position.set(tr.x, y0 + tr.h * 0.42, tr.z); dummy.rotation.set(0, 0, 0); dummy.scale.set(1, tr.h * 0.84, 1); dummy.updateMatrix(); trkI.setMatrixAt(idx, dummy.matrix);
    for (let k = 0; k < 3; k++) {
      const rad = tr.r * (1 - k * 0.22);
      dummy.position.set(tr.x + (k % 2 === 0 ? 0.12 : -0.10), y0 + tr.h * (0.50 + k * 0.22), tr.z);
      dummy.rotation.set(0, idx * 0.9 + k, 0); dummy.scale.set(rad, tr.h * 0.24, rad); dummy.updateMatrix();
      crnI.setMatrixAt(idx * 3 + k, dummy.matrix);
    }
    for (let s = 0; s < 4; s++) {
      const a = (s / 4) * Math.PI * 2 + 0.4;
      dummy.position.set(tr.x + Math.cos(a) * 0.42, y0 + 0.78, tr.z + Math.sin(a) * 0.42);
      dummy.rotation.set(0, -a, 0.38); dummy.scale.set(1, 1, 1); dummy.updateMatrix();
      stkI.setMatrixAt(idx * 4 + s, dummy.matrix);
    }
  });
  trkI.instanceMatrix.needsUpdate = true; crnI.instanceMatrix.needsUpdate = true; stkI.instanceMatrix.needsUpdate = true;
  crnI.userData = { info: `${plazaInfo}<br>子构件: 外环乔木与四向木桩支撑阵列 (${tN} 株)` };
  plazaGroup.add(trkI, crnI, stkI);

  const cA = plazaConfig.canteenAnchor, canteenGroup = new THREE.Group();
  canteenGroup.position.set(cA.x, 0, cA.z);
  canteenGroup.rotation.y = THREE.MathUtils.degToRad(cA.rotDeg);
  if (cA.scale) canteenGroup.scale.set(cA.scale, cA.scaleY || cA.scale, cA.scale);
  rootGroup.add(canteenGroup);
  const cInfo = `<strong>【核心地标 LOD3】西园一餐厅及左翼连廊建筑</strong><br>锚点: (${cA.x}, ${cA.z}), 朝向: ${cA.rotDeg}° | 扇形蓝金属屋面 + 2层通高玻璃幕墙 + 3 门廊 + 橙红斜窗副楼`;
  const addCB = (x0, x1, y0, y1, z0, z1, mat, lbl) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), mat);
    m.position.set((x0 + x1) * 0.5, (y0 + y1) * 0.5, (z0 + z1) * 0.5);
    m.castShadow = true; m.receiveShadow = true;
    m.userData = { info: `${cInfo}<br>子构件: ${lbl}` };
    canteenGroup.add(m); return m;
  };

  addCB(-7.4, 13.0, elevY, 8.0, -7.0, 0.5, mats.canteenCream, '主餐厅乳白高层背景体块');
  addCB(-9.5, -7.4, elevY, 7.6, -5.8, 2.2, mats.canteenCream, '「西園一餐廳」竖向招牌墙墩');
  const sPlane = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 4.2), mats.canteenSign);
  sPlane.position.set(-8.45, 4.95, 2.23); sPlane.receiveShadow = true; canteenGroup.add(sPlane);
  addCB(-7.2, 12.8, 8.38, 8.46, 0.25, 0.35, mats.canteenCol, '主楼屋顶女儿墙扶手');
  const rPostXs = []; for (let x = -7.0; x <= 12.6; x += 1.4) rPostXs.push(x);
  const rpI = new THREE.InstancedMesh(new THREE.BoxGeometry(0.06, 0.42, 0.06), mats.canteenCol, rPostXs.length);
  rpI.castShadow = true; rpI.receiveShadow = true;
  rPostXs.forEach((rx, i) => { dummy.position.set(rx, 8.20, 0.30); dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, 1); dummy.updateMatrix(); rpI.setMatrixAt(i, dummy.matrix); });
  rpI.instanceMatrix.needsUpdate = true; canteenGroup.add(rpI);

  const fanCx = 2.25, fanCz = 0.5, fanRx = 10.4, fanRz = 11.8;
  const intSh = new THREE.Shape(); intSh.absellipse(0, 0, fanRx - 0.35, fanRz - 0.35, Math.PI, Math.PI * 2, false, 0); intSh.closePath();
  const intG = new THREE.ExtrudeGeometry(intSh, { depth: 0.24, bevelEnabled: false, curveSegments: 24 }); intG.rotateX(-Math.PI / 2);
  const int2F = new THREE.Mesh(intG, mats.canteenFloorWarm); int2F.position.set(fanCx, 2.75, fanCz); int2F.receiveShadow = true; canteenGroup.add(int2F);
  const esc = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.5, 4.2), mats.canteenDoor); esc.position.set(fanCx + 0.5, 1.55, fanCz + 5.8); esc.rotation.x = THREE.MathUtils.degToRad(-32); esc.castShadow = true; esc.receiveShadow = true; canteenGroup.add(esc);

  const buildEllShell = (rx, rz, thk, yB, yT, segs) => {
    const pos = [], uvs = [], idx = [];
    for (let i = 0; i <= segs; i++) {
      const a = (i / segs) * Math.PI, ox = fanCx + Math.cos(a) * rx, oz = fanCz + Math.sin(a) * rz, ix = fanCx + Math.cos(a) * (rx - thk), iz = fanCz + Math.sin(a) * (rz - thk), u = i / segs;
      pos.push(ox, yB, oz, ox, yT, oz, ix, yB, iz, ix, yT, iz); uvs.push(u * 8, 0, u * 8, 1, u * 8, 0, u * 8, 1);
    }
    for (let i = 0; i < segs; i++) { const b = i * 4, n = (i + 1) * 4; idx.push(b, n, n + 1, b, n + 1, b + 1, b + 2, n + 3, n + 2, b + 2, b + 3, n + 3, b + 1, n + 1, n + 3, b + 1, n + 3, b + 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
  };
  const baseArc = new THREE.Mesh(buildEllShell(fanRx + 0.1, fanRz + 0.1, 0.35, elevY, elevY + 0.25, 32), mats.canteenDoor);
  baseArc.castShadow = true; baseArc.receiveShadow = true; canteenGroup.add(baseArc);
  const glArc = new THREE.Mesh(buildEllShell(fanRx - 0.1, fanRz - 0.1, 0.12, elevY + 0.25, 5.32, 36), mats.canteenGlass);
  glArc.castShadow = true; glArc.receiveShadow = true;
  glArc.userData = { info: `${cInfo}<br>子构件: 两层通高弧形反光玻璃幕墙` }; canteenGroup.add(glArc);
  const band2F = new THREE.Mesh(buildEllShell(fanRx + 0.04, fanRz + 0.04, 0.22, 2.70, 2.94, 36), mats.canteenCol);
  band2F.castShadow = true; band2F.receiveShadow = true;
  const topFsc = new THREE.Mesh(buildEllShell(fanRx + 0.55, fanRz + 0.55, 0.65, 5.26, 5.52, 36), mats.canteenRib); topFsc.castShadow = true; topFsc.receiveShadow = true;
  canteenGroup.add(band2F, topFsc);

  const colI = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.18, 0.20, 5.10, 10), mats.canteenCol, 9);
  colI.castShadow = true; colI.receiveShadow = true;
  for (let i = 0; i <= 8; i++) {
    const a = (i / 8) * Math.PI;
    dummy.position.set(fanCx + Math.cos(a) * fanRx, elevY + 2.65, fanCz + Math.sin(a) * fanRz);
    dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, 1); dummy.updateMatrix(); colI.setMatrixAt(i, dummy.matrix);
  }
  colI.instanceMatrix.needsUpdate = true; canteenGroup.add(colI);

  const mulI = new THREE.InstancedMesh(new THREE.BoxGeometry(0.07, 5.05, 0.14), mats.canteenCol, 27);
  mulI.castShadow = true; mulI.receiveShadow = true;
  for (let i = 1; i < 28; i++) {
    const a = (i / 28) * Math.PI, mx = fanCx + Math.cos(a) * (fanRx - 0.03), mz = fanCz + Math.sin(a) * (fanRz - 0.03);
    dummy.position.set(mx, elevY + 2.68, mz); dummy.rotation.set(0, Math.atan2(-(Math.cos(a) * fanRz), -Math.sin(a) * fanRx), 0);
    dummy.scale.set(1, 1, 1); dummy.updateMatrix(); mulI.setMatrixAt(i - 1, dummy.matrix);
  }
  mulI.instanceMatrix.needsUpdate = true; canteenGroup.add(mulI);

  const buildFanRoof = (rxO, rzO, rxI, rzI, yE, yP, segs) => {
    const pos = [], uvs = [], idx = [];
    for (let i = 0; i <= segs; i++) { const a = (i / segs) * Math.PI, u = i / segs; pos.push(fanCx + Math.cos(a) * rxO, yE, fanCz + Math.sin(a) * rzO, fanCx + Math.cos(a) * rxI, yP, fanCz + Math.sin(a) * rzI); uvs.push(u * 12, 0, u * 12, 1); }
    for (let i = 0; i < segs; i++) { const b = i * 2, n = (i + 1) * 2; idx.push(b, b + 1, n + 1, b, n + 1, n); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
  };
  const fanRoof = new THREE.Mesh(buildFanRoof(fanRx + 0.58, fanRz + 0.58, 1.4, 1.4, 5.48, 7.35, 36), mats.canteenRoof);
  fanRoof.castShadow = true; fanRoof.receiveShadow = true; fanRoof.userData = { info: `${cInfo}<br>子构件: 蓝灰色放射状金属坡屋顶` }; canteenGroup.add(fanRoof);

  const ribI = new THREE.InstancedMesh(new THREE.BoxGeometry(0.07, 0.08, 1.0), mats.canteenRib, 23);
  ribI.castShadow = true; ribI.receiveShadow = true;
  for (let i = 0; i < 23; i++) {
    const a = (i / 22) * Math.PI, pO = new THREE.Vector3(fanCx + Math.cos(a) * (fanRx + 0.54), 5.50, fanCz + Math.sin(a) * (fanRz + 0.54)), pI = new THREE.Vector3(fanCx + Math.cos(a) * 1.4, 7.37, fanCz + Math.sin(a) * 1.4);
    dummy.position.copy(pO).add(pI).multiplyScalar(0.5); dummy.lookAt(pI); dummy.scale.set(1, 1, pI.distanceTo(pO)); dummy.updateMatrix(); ribI.setMatrixAt(i, dummy.matrix);
  }
  ribI.instanceMatrix.needsUpdate = true; canteenGroup.add(ribI);

  [52, 90, 128].forEach(deg => {
    const a = THREE.MathUtils.degToRad(deg), p = new THREE.Group();
    p.position.set(fanCx + Math.cos(a) * (fanRx - 0.05), elevY, fanCz + Math.sin(a) * (fanRz - 0.05));
    p.rotation.y = Math.atan2(-(Math.cos(a) * fanRz), -Math.sin(a) * fanRx);
    const pL = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.95, 0.75), mats.canteenPortal); pL.position.set(-1.12, 0.975, 0.25);
    const pR = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.95, 0.75), mats.canteenPortal); pR.position.set(1.12, 0.975, 0.25);
    const pT = new THREE.Mesh(new THREE.BoxGeometry(2.52, 0.34, 0.78), mats.canteenPortal); pT.position.set(0, 1.92, 0.25);
    const dr = new THREE.Mesh(new THREE.BoxGeometry(1.96, 1.72, 0.14), mats.canteenDoor); dr.position.set(0, 0.86, 0.05);
    [pL, pR, pT, dr].forEach(m => { m.castShadow = true; m.receiveShadow = true; }); p.add(pL, pR, pT, dr); canteenGroup.add(p);
  });

  addCB(-13.2, -9.2, elevY, 0.35, -4.4, 2.2, mats.canteenCream, '连接连廊一层平台');
  addCB(-13.2, -9.2, 2.55, 2.80, -4.4, 2.2, mats.canteenCream, '连接连廊二层楼板');
  addCB(-13.2, -9.2, 4.95, 5.30, -4.4, 2.2, mats.canteenCream, '连接连廊三层屋面');
  addCB(-13.0, -9.4, 0.35, 5.0, -4.0, 0.6, mats.canteenGlass, '连接连廊后侧玻璃面');

  addCB(-19.8, -13.0, 2.35, 6.15, -4.5, 3.2, mats.annexCoral, '左翼橙红色食堂副楼');
  addCB(-19.8, -13.0, elevY, 2.35, -4.5, -1.2, mats.canteenDoor, '橙红副楼底层内退门厅');
  addCB(-19.6, -18.8, elevY, 2.35, 2.4, 3.2, mats.annexCoral, '橙红副楼底层边柱');
  addCB(-13.8, -13.0, elevY, 2.35, 2.4, 3.2, mats.annexCoral, '橙红副楼底层边柱');

  const addBay = (x0, x1, yB, yT, zB, zPB, zPT) => {
    const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.Float32BufferAttribute([x0, yB, zPB, x1, yB, zPB, x1, yT, zPT, x0, yT, zPT], 3));
    fg.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); fg.setIndex([0, 1, 2, 0, 2, 3]); fg.computeVertexNormals();
    const gm = new THREE.Mesh(fg, mats.annexBayGlass); gm.castShadow = true; gm.receiveShadow = true; gm.userData = { info: `${cInfo}<br>子构件: 橙红副楼斜向突出蓝玻窗盒` }; canteenGroup.add(gm);
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute([x0, yB, zB, x1, yB, zB, x1, yT, zB, x0, yT, zB, x0, yB, zPB, x1, yB, zPB, x1, yT, zPT, x0, yT, zPT], 3));
    sg.setIndex([0, 4, 7, 0, 7, 3, 1, 2, 6, 1, 6, 5, 3, 7, 6, 3, 6, 2, 0, 1, 5, 0, 5, 4]); sg.computeVertexNormals();
    const sm = new THREE.Mesh(sg, mats.canteenPortal); sm.castShadow = true; sm.receiveShadow = true; canteenGroup.add(sm);
  };
  addBay(-15.7, -13.1, 2.55, 4.05, 3.15, 3.55, 4.25);
  addBay(-15.7, -13.1, 4.35, 5.85, 3.15, 3.55, 4.25);

  addCB(-23.2, -19.8, elevY, 6.45, -4.0, 2.4, mats.canteenCream, '最左端白色楼梯间塔体');
  [1.0, 2.8, 4.6].forEach(wy => addCB(-22.2, -20.5, wy, wy + 1.25, 2.32, 2.45, mats.canteenDoor, '楼梯间采光窗洞'));
  const fg = new THREE.BufferGeometry();
  fg.setAttribute('position', new THREE.Float32BufferAttribute([-24.2, elevY, 2.45, -19.8, elevY, 2.45, -19.8, 6.25, 2.45, -24.2, 7.85, 2.45, -24.2, elevY, 1.95, -19.8, elevY, 1.95, -19.8, 6.25, 1.95, -24.2, 7.85, 1.95], 3));
  fg.setIndex([0, 1, 2, 0, 2, 3, 4, 6, 5, 4, 7, 6, 3, 2, 6, 3, 6, 7, 0, 3, 7, 0, 7, 4, 1, 5, 6, 1, 6, 2]); fg.computeVertexNormals();
  const fm = new THREE.Mesh(fg, mats.canteenCream); fm.castShadow = true; fm.receiveShadow = true;
  fm.userData = { info: `${cInfo}<br>子构件: 白色斜翼墙楼梯塔` }; canteenGroup.add(fm);
  [5.55, 6.10, 6.65].forEach((sy, idx) => addCB(-23.6 + idx * 0.45, -20.2, sy, sy + 0.16, 2.43, 2.52, mats.annexRedStrip, '白色翼墙红色装饰横条'));

  return rootGroup;
}