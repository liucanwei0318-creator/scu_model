const COMPREHENSIVE_BUILDING_CONFIG = {
  id: "L7_COMPREHENSIVE",
  name: "综合楼群 (B座与C座·逸夫教学楼)",
  replaces: ["L7"],
  anchor: { x: -248.0, y: 0.0, z: -58.0, rotDeg: -18.0 },
  elevationY: 0.22,
  floors: 6,
  floorHeight: 2.10,
  parapetHeight: 0.60,
  cantileverDepth: 2.30
};

function buildComprehensiveBuildingLOD2(buildingConfig) {
  const cfg = Object.assign({}, COMPREHENSIVE_BUILDING_CONFIG, buildingConfig || {});
  const anc = cfg.anchor;
  const group = new THREE.Group();
  group.name = "ComprehensiveBuilding_BC_LOD3";
  group.position.set(anc.x, anc.y || 0, anc.z);
  group.rotation.y = THREE.MathUtils.degToRad(anc.rotDeg);

  const elevY = cfg.elevationY ?? 0.22;
  const flH = cfg.floorHeight ?? 2.10;
  const nFl = cfg.floors ?? 6;
  const bodyTopY = elevY + nFl * flH; // 12.82
  const roofTopY = bodyTopY + (cfg.parapetHeight ?? 0.60); // 13.42
  const cantD = cfg.cantileverDepth ?? 2.30;

  const infoBase = `<strong>【核心地标 LOD3】${cfg.name}</strong><br>锚点: (${anc.x}, ${anc.z}), 朝向: ${anc.rotDeg}° | B座6层细砖主楼 + 4组悬挑遮阳玻璃盒 + 山墙蓝玻楼梯间 + C座逸夫教学楼通高玻璃中庭与二层钢桁架雨篷`;

  // === 1. 程序化标识纹理（竖向“逸夫教学楼”阴刻标识） ===
  const yifuSignTex = (() => {
    const c = document.createElement('canvas'); c.width = 128; c.height = 512;
    const ctx = c.getContext('2d');
    ctx.font = 'bold 60px "KaiTi","STKaiti","Songti SC",serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ['逸', '夫', '教', '学', '楼'].forEach((ch, i) => {
      const y = 66 + i * 94;
      ctx.fillStyle = 'rgba(255,255,255,0.65)'; ctx.fillText(ch, 66, y + 2);
      ctx.fillStyle = '#5a6066'; ctx.fillText(ch, 64, y);
    });
    const t = new THREE.CanvasTexture(c); t.anisotropy = 4; t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();

  const pbrBrick = window.SCU_PBR ? window.SCU_PBR.getPBRSet("scu_brick", 2, 1) : null;
  const pbrConc = window.SCU_PBR ? window.SCU_PBR.getPBRSet("arch_concrete", 2, 2) : null;
  const pbrPlaza = window.SCU_PBR ? window.SCU_PBR.getPBRSet("granite_plaza", 4, 4) : null;
  const pbrStone = window.SCU_PBR ? window.SCU_PBR.getPBRSet("stone_walkway", 3, 3) : null;
  const pbrEmWin = window.SCU_PBR ? window.SCU_PBR.makeSubdividedWindowEmissiveTex({ cols: 8, rows: 5, seed: 3187, litProb: 0.44, mullionPx: 3, transomPx: 4 }) : null;
  const pbrEmAtrium = window.SCU_PBR ? window.SCU_PBR.makeSubdividedWindowEmissiveTex({ cols: 6, rows: 6, seed: 4219, litProb: 0.50, coolProb: 0.18, mullionPx: 4, transomPx: 4 }) : null;

  const mats = {
    brickWall: new THREE.MeshStandardMaterial(pbrConc ? { map: pbrConc.map, normalMap: pbrConc.normalMap, normalScale: new THREE.Vector2(0.85, 0.85), roughnessMap: pbrConc.roughnessMap, aoMap: pbrConc.aoMap, aoMapIntensity: 0.50, color: 0xc2b8a8, roughness: 1.0, metalness: 0.04, envMapIntensity: 1.24 } : { color: 0xc2b8a8, roughness: 0.84, metalness: 0.04 }),
    concreteSlab: new THREE.MeshStandardMaterial(pbrConc ? { map: pbrConc.map, normalMap: pbrConc.normalMap, normalScale: new THREE.Vector2(0.75, 0.75), roughnessMap: pbrConc.roughnessMap, aoMap: pbrConc.aoMap, aoMapIntensity: 0.48, color: 0xa8a094, roughness: 1.0, metalness: 0.05, envMapIntensity: 1.20 } : { color: 0xa49c8f, roughness: 0.82, metalness: 0.05 }),
    concreteDark: new THREE.MeshStandardMaterial(pbrConc ? { map: pbrConc.map, normalMap: pbrConc.normalMap, normalScale: new THREE.Vector2(0.85, 0.85), roughnessMap: pbrConc.roughnessMap, aoMap: pbrConc.aoMap, aoMapIntensity: 0.55, color: 0x5c5852, roughness: 1.0, metalness: 0.04, envMapIntensity: 1.15 } : { color: 0x4f4b46, roughness: 0.88, metalness: 0.04 }),
    spandrelGrey: new THREE.MeshStandardMaterial(pbrBrick ? { map: pbrBrick.map, normalMap: pbrBrick.normalMap, normalScale: new THREE.Vector2(0.80, 0.80), roughnessMap: pbrBrick.roughnessMap, aoMap: pbrBrick.aoMap, aoMapIntensity: 0.48, color: 0xa89b88, roughness: 1.0, metalness: 0.06, envMapIntensity: 1.20 } : { color: 0x807668, roughness: 0.76, metalness: 0.08 }),
    roofDeck: new THREE.MeshStandardMaterial(pbrConc ? { map: pbrConc.map, normalMap: pbrConc.normalMap, normalScale: new THREE.Vector2(0.70, 0.70), roughnessMap: pbrConc.roughnessMap, color: 0x6c6862, roughness: 1.0, metalness: 0.04, envMapIntensity: 1.15 } : { color: 0x66625c, roughness: 0.88, metalness: 0.04 }),
    winGlass: new THREE.MeshStandardMaterial({ color: 0x243b4d, emissiveMap: pbrEmWin, emissive: 0xdca258, emissiveIntensity: 0.0, roughness: 0.14, metalness: 0.66, envMap: SHARED_SKY_ENV, envMapIntensity: 1.18 }),
    boxGlass: new THREE.MeshStandardMaterial({ color: 0x2e5066, emissiveMap: pbrEmWin, emissive: 0xe0aa60, emissiveIntensity: 0.0, roughness: 0.14, metalness: 0.66, transparent: true, opacity: 0.86, envMap: SHARED_SKY_ENV, envMapIntensity: 1.22 }),
    atriumGlass: new THREE.MeshStandardMaterial({ color: 0x2c526e, emissiveMap: pbrEmAtrium, emissive: 0xd69f56, emissiveIntensity: 0.0, roughness: 0.12, metalness: 0.70, envMap: SHARED_SKY_ENV, envMapIntensity: 1.28 }),
    canopyGlass: new THREE.MeshStandardMaterial({ color: 0x6c8a9c, roughness: 0.18, metalness: 0.42, transparent: true, opacity: 0.62, envMap: SHARED_SKY_ENV, envMapIntensity: 1.05 }),
    mullionDark: new THREE.MeshStandardMaterial({ color: 0x2f353d, roughness: 0.36, metalness: 0.76 }),
    louverDark: new THREE.MeshStandardMaterial({ color: 0x343a42, roughness: 0.40, metalness: 0.72 }),
    steelBlueGrey: new THREE.MeshStandardMaterial({ color: 0x3a4856, roughness: 0.42, metalness: 0.70 }),
    railWhite: new THREE.MeshStandardMaterial({ color: 0xbcb7ae, roughness: 0.42, metalness: 0.56 }),
    plazaPave: new THREE.MeshStandardMaterial(pbrPlaza ? { map: pbrPlaza.map, normalMap: pbrPlaza.normalMap, normalScale: new THREE.Vector2(0.95, 0.95), roughnessMap: pbrPlaza.roughnessMap, aoMap: pbrPlaza.aoMap, aoMapIntensity: 0.58, color: 0xb4b0a8, roughness: 1.0, metalness: 0.03, envMapIntensity: 1.15 } : { map: makeGridTex('#aba9a4', 'rgba(78,80,82,0.28)', 8, 8, 10, 256), roughness: 0.86, metalness: 0.03 }),
    pathPave: new THREE.MeshStandardMaterial(pbrStone ? { map: pbrStone.map, normalMap: pbrStone.normalMap, normalScale: new THREE.Vector2(0.90, 0.90), roughnessMap: pbrStone.roughnessMap, aoMap: pbrStone.aoMap, aoMapIntensity: 0.55, color: 0xbebbb4, roughness: 1.0, metalness: 0.03, envMapIntensity: 1.15 } : { map: makeGridTex('#bab8b2', 'rgba(88,88,86,0.24)', 6, 6, 8, 256), roughness: 0.84, metalness: 0.03 }),
    lawn: new THREE.MeshStandardMaterial({ color: 0x45633f, roughness: 0.94 }),
    hedge: new THREE.MeshStandardMaterial({ color: 0x35502d, roughness: 0.90 }),
    rock: new THREE.MeshStandardMaterial({ color: 0x4e5256, roughness: 0.88 }),
    trunk: new THREE.MeshStandardMaterial({ color: 0x524234, roughness: 0.90 }),
    leaf: new THREE.MeshStandardMaterial({ color: 0x3d5c35, roughness: 0.86 }),
    lampGlow: new THREE.MeshStandardMaterial({ color: 0xdcd4c4, emissive: 0xffd084, emissiveIntensity: 0.08, roughness: 0.24 }),
    yifuSign: new THREE.MeshStandardMaterial({ map: yifuSignTex, transparent: true, alphaTest: 0.06, roughness: 0.55, polygonOffset: true, polygonOffsetFactor: -2 })
  };
  mats.winGlass.userData.isWindowEmissive = true;
  mats.winGlass.userData.emissiveMultiplier = 0.68;
  mats.boxGlass.userData.isWindowEmissive = true;
  mats.boxGlass.userData.emissiveMultiplier = 0.62;
  mats.atriumGlass.userData.isWindowEmissive = true;
  mats.atriumGlass.userData.emissiveMultiplier = 0.55;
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
    arr.forEach((it, i) => {
      setter(it, dummy, i);
      dummy.updateMatrix();
      im.setMatrixAt(i, dummy.matrix);
    });
    im.instanceMatrix.needsUpdate = true;
    if (label) im.userData = { info: `${infoBase}<br>子构件: ${label}` };
    group.add(im);
    return im;
  }

  // 批量实例化缓存容器
  const brickPiers = [];
  const windowPanes = [];
  const windowFrames = [];
  const louverFins = [];
  const steelMembers = [];
  const steelCols = [];
  const railPosts = [];
  const railBars = [];

  function addWhiteRailing(x0, y0, z0, x1, y1, z1, height) {
    const h = height || 0.62;
    const dx = x1 - x0, dy = y1 - y0, dz = z1 - z0;
    const lenXZ = Math.hypot(dx, dz), len3D = Math.hypot(dx, dy, dz);
    const yaw = Math.atan2(-dz, dx);
    const pitch = Math.atan2(dy, lenXZ);
    const steps = Math.max(2, Math.round(lenXZ / 0.85));
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      railPosts.push({ x: x0 + dx * t, y: y0 + dy * t + h * 0.5, z: z0 + dz * t, h });
    }
    const xm = (x0 + x1) * 0.5, ym = (y0 + y1) * 0.5, zm = (z0 + z1) * 0.5;
    [h, h * 0.68, h * 0.40, h * 0.16].forEach((ry, idx) => {
      railBars.push({ x: xm, y: ym + ry, z: zm, len: len3D + 0.04, yaw, pitch, thick: idx === 0 ? 0.055 : 0.028 });
    });
  }

  // =========================================================================
  // 2. 场地铺装、B座端头人行主通道、修剪坡地草坪与临路连续绿篱（图1、图3前景）
  // =========================================================================
  addBox(-15.5, 15.0, -0.75, elevY, -25.5, 26.8, mats.plazaPave, '综合楼群基地广场铺装', 0.14);
  // B座端头入口前方宽阔人行广场通道（图1中景通道）
  addBox(-1.6, 4.2, elevY + 0.008, elevY + 0.03, -25.5, -18.5, mats.pathPave, '综合楼B座入口人行广场通道', 0.22);

  // 通道两侧修剪整齐的微坡草坪绿地（图1左右前景斜坡草坪）
  const leftSlopeLawn = new THREE.Mesh(makeHexGeoShared([
    [4.4, elevY, -25.0], [13.2, elevY, -25.0], [13.2, elevY + 0.65, -25.0], [4.4, elevY + 0.10, -25.0],
    [4.4, elevY, -19.2], [13.2, elevY, -19.2], [13.2, elevY + 0.52, -19.2], [4.4, elevY + 0.10, -19.2]
  ], 0.2), mats.lawn);
  leftSlopeLawn.receiveShadow = true;
  leftSlopeLawn.userData = { info: `${infoBase}<br>子构件: 入口东侧修剪坡地草坪` };
  group.add(leftSlopeLawn);

  const rightSlopeLawn = new THREE.Mesh(makeHexGeoShared([
    [-13.5, elevY, -25.0], [-1.8, elevY, -25.0], [-1.8, elevY + 0.10, -25.0], [-13.5, elevY + 0.85, -25.0],
    [-13.5, elevY, -19.2], [-1.8, elevY, -19.2], [-1.8, elevY + 0.10, -19.2], [-13.5, elevY + 0.72, -19.2]
  ], 0.2), mats.lawn);
  rightSlopeLawn.receiveShadow = true;
  rightSlopeLawn.userData = { info: `${infoBase}<br>子构件: 入口西侧修剪坡地草坪` };
  group.add(rightSlopeLawn);

  // 草坪深灰石材挡边与右侧草坪景石（图1右下角）
  addBox(4.25, 4.45, elevY, elevY + 0.16, -25.1, -19.1, mats.concreteDark, '斜坡草坪石材路缘挡边');
  addBox(-1.95, -1.75, elevY, elevY + 0.16, -25.1, -19.1, mats.concreteDark, '斜坡草坪石材路缘挡边');
  const rockM = new THREE.Mesh(new THREE.DodecahedronGeometry(0.62, 1), mats.rock);
  rockM.position.set(-4.2, elevY + 0.58, -22.2); rockM.scale.set(1.1, 1.35, 0.72);
  rockM.castShadow = true; rockM.receiveShadow = true;
  rockM.userData = { info: `${infoBase}<br>子构件: 坡地草坪景观石` };
  group.add(rockM);

  // 沿临路一侧（+X主立面前及端头拐角）连续低矮修剪灌木绿篱（图3、图4前景）
  addBox(13.3, 14.35, elevY, elevY + 0.56, -24.5, 22.2, mats.hedge, '临路连续低矮修剪灌木绿篱带');
  addBox(4.4, 14.35, elevY, elevY + 0.56, -24.8, -23.85, mats.hedge, '端头转角连续灌木绿篱');
  addBox(-13.8, -6.2, elevY, elevY + 0.65, 23.0, 25.4, mats.hedge, 'C座主入口前低矮灌木绿化带');
  [[12.6, -18.2], [12.6, -8.8], [12.6, 2.2], [-2.5, -20.8]].forEach(([bx, bz]) => {
    const bush = new THREE.Mesh(new THREE.SphereGeometry(0.55, 10, 8), mats.hedge);
    bush.position.set(bx, elevY + 0.38, bz); bush.scale.set(1.2, 0.82, 1.2);
    bush.castShadow = true; bush.receiveShadow = true; group.add(bush);
  });

  // =========================================================================
  // 3. 组件一：综合楼 B 座 6 层主体与 4 组错落悬挑玻璃盒子群（图1、图3、图4）
  // =========================================================================
  const bX0 = -2.0, bX1 = 9.6, bZ0 = -18.5, bZ1 = 12.5;
  // 内核实墙体略内退 0.24u，使竖向细砖肋柱与深凹长条窗产生真实的建筑阴影层次
  addBox(bX0 + 0.24, bX1 - 0.24, elevY, bodyTopY, bZ0, bZ1, mats.brickWall, '综合楼B座6层浅灰白细砖主体核心', 0.22);
  // 屋顶女儿墙与压顶 + 底层花岗岩勒脚基座
  addBox(bX0 - 0.06, bX1 + 0.06, elevY, elevY + 0.56, bZ0 - 0.06, bZ1 + 0.06, mats.concreteDark, 'B座花岗岩勒脚基座');
  addBox(bX0, bX1, bodyTopY, roofTopY, bZ0, bZ1, mats.brickWall, '综合楼B座屋顶浅灰白女儿墙', 0.22);
  // Hollow perimeter coping strips so recessed roofDeck remains visible
  addBox(bX0 - 0.08, bX1 + 0.08, roofTopY, roofTopY + 0.14, bZ0 - 0.08, bZ0 + 0.38, mats.mullionDark, 'B座北女儿墙金属压顶');
  addBox(bX0 - 0.08, bX1 + 0.08, roofTopY, roofTopY + 0.14, bZ1 - 0.38, bZ1 + 0.08, mats.mullionDark, 'B座南女儿墙金属压顶');
  addBox(bX0 - 0.08, bX0 + 0.38, roofTopY, roofTopY + 0.14, bZ0 + 0.38, bZ1 - 0.38, mats.mullionDark, 'B座西女儿墙金属压顶');
  addBox(bX1 - 0.38, bX1 + 0.08, roofTopY, roofTopY + 0.14, bZ0 + 0.38, bZ1 - 0.38, mats.mullionDark, 'B座东女儿墙金属压顶');
  addBox(bX0 + 0.35, bX1 - 0.35, bodyTopY + 0.15, roofTopY - 0.12, bZ0 + 0.35, bZ1 - 0.35, mats.roofDeck, '综合楼B座上人平屋面');
  // 屋顶突出电梯/楼梯小机房（图3屋顶可见）
  addBox(0.2, 2.4, roofTopY, roofTopY + 1.05, -16.8, -14.2, mats.concreteSlab, 'B座屋顶楼梯间出屋面小机房');
  addBox(0.12, 2.48, roofTopY + 1.05, roofTopY + 1.16, -16.88, -14.12, mats.mullionDark, 'B座屋顶机房金属压顶');

  // B座 +X 主立面 & -X 背立面高密度规整竖向窄长条双层窗洞阵列（18 列 × 6 层）
  const nColsB = 18;
  const colPitchB = (bZ1 - bZ0 - 1.2) / nColsB; // ~1.655u
  const zBayStart = bZ0 + 0.6;

  // 4 组错落悬挑玻璃盒定义（严格匹配图3、图4：低-高-低-高两层通高）
  const cantBoxes = [
    { name: '下排右悬挑玻璃盒(2F-3F)', z0: -15.8, z1: -9.8, y0: elevY + 1 * flH + 0.20, y1: elevY + 3 * flH + 0.20 },
    { name: '上排右悬挑玻璃盒(4F-5F)', z0: -8.2,  z1: -1.8, y0: elevY + 3 * flH + 0.20, y1: elevY + 5 * flH + 0.20 },
    { name: '下排左悬挑玻璃盒(2F-3F)', z0: -0.4,  z1:  4.8, y0: elevY + 1 * flH + 0.20, y1: elevY + 3 * flH + 0.20 },
    { name: '上排左悬挑玻璃盒(4F-5F)', z0:  5.4,  z1: 10.4, y0: elevY + 3 * flH + 0.20, y1: elevY + 5 * flH + 0.20 }
  ];

  // B座东西两长立面竖向壁柱与 6 层双层窄条窗
  [1, -1].forEach((side) => {
    const xFace = side > 0 ? bX1 : bX0;
    for (let c = 0; c <= nColsB; c++) {
      const zc = zBayStart + c * colPitchB;
      brickPiers.push({ x: xFace - side * 0.13, y: (elevY + bodyTopY) * 0.5, z: zc, w: 0.28, h: bodyTopY - elevY, d: 0.54 });
    }
    for (let c = 0; c < nColsB; c++) {
      const zMid = zBayStart + (c + 0.5) * colPitchB;
      const winW = colPitchB - 0.56;
      for (let fl = 0; fl < nFl; fl++) {
        const yBot = elevY + fl * flH + 0.36;
        const yTop = elevY + (fl + 1) * flH - 0.18;
        const yMid = (yBot + yTop) * 0.5;
        // 若位于 +X 面悬挑盒内部则跳过外层多余窗框，避免穿模重叠
        if (side > 0 && cantBoxes.some(cb => zMid > cb.z0 + 0.2 && zMid < cb.z1 - 0.2 && yMid > cb.y0 + 0.1 && yMid < cb.y1 - 0.1)) continue;
        // 窗间墙浅灰水平腰板
        windowFrames.push({ x: xFace - side * 0.18, y: elevY + fl * flH + 0.18, z: zMid, w: 0.16, h: 0.36, d: winW + 0.04, isSpandrel: true });
        // 深凹双层玻璃窗面
        windowPanes.push({ x: xFace - side * 0.22, y: yMid, z: zMid, w: 0.08, h: yTop - yBot, d: winW });
        // 深灰窗框外沿 + 中间水平双层窗横梃
        windowFrames.push({ x: xFace - side * 0.18, y: yMid + 0.14, z: zMid, w: 0.12, h: 0.06, d: winW, isSpandrel: false });
        windowFrames.push({ x: xFace - side * 0.18, y: yBot, z: zMid, w: 0.14, h: 0.07, d: winW + 0.02, isSpandrel: false });
        windowFrames.push({ x: xFace - side * 0.18, y: yTop, z: zMid, w: 0.14, h: 0.07, d: winW + 0.02, isSpandrel: false });
      }
    }
  });

  // 构建 4 组两层通高错落悬挑玻璃盒 + 密排深灰竖向金属遮阳肋片（图4精雕）
  cantBoxes.forEach((cb) => {
    const xIn = bX1 - 0.12;
    const xOut = bX1 + cantD; // +11.90u
    const boxH = cb.y1 - cb.y0;
    const boxLen = cb.z1 - cb.z0;
    const yMidFloor = (cb.y0 + cb.y1) * 0.5;

    // 底部平整浅灰混凝土悬挑底板 + 顶檐板
    addBox(xIn, xOut, cb.y0, cb.y0 + 0.24, cb.z0, cb.z1, mats.concreteSlab, `${cb.name}清水混凝土悬挑底板`);
    addBox(xIn, xOut, cb.y1 - 0.22, cb.y1, cb.z0, cb.z1, mats.concreteSlab, `${cb.name}顶部薄檐板`);
    // 盒内中层结构楼板（透过玻璃可见两层通高结构层次）
    addBox(xIn, xOut - 0.18, yMidFloor - 0.12, yMidFloor + 0.12, cb.z0 + 0.18, cb.z1 - 0.18, mats.concreteDark, `${cb.name}内部夹层楼板`);
    // 三面通透玻璃幕墙主盒
    addBox(xIn + 0.06, xOut - 0.10, cb.y0 + 0.24, cb.y1 - 0.22, cb.z0 + 0.10, cb.z1 - 0.10, mats.boxGlass, `${cb.name}两层通高玻璃幕墙`);

    // 悬挑盒外框水平金属收边梁（顶、中、底）
    [cb.y0 + 0.26, yMidFloor, cb.y1 - 0.24].forEach((hy) => {
      steelMembers.push({ x: xOut - 0.05, y: hy, z: (cb.z0 + cb.z1) * 0.5, sx: 0.10, sy: 0.08, sz: boxLen });
      steelMembers.push({ x: (xIn + xOut) * 0.5, y: hy, z: cb.z0 + 0.05, sx: xOut - xIn, sy: 0.08, sz: 0.10 });
      steelMembers.push({ x: (xIn + xOut) * 0.5, y: hy, z: cb.z1 - 0.05, sx: xOut - xIn, sy: 0.08, sz: 0.10 });
    });

    // 正面密排深灰色竖向金属遮阳百叶/肋片（间距 ~0.28u，完全复刻图4刀片竖肋韵律）
    const nFrontFins = Math.max(8, Math.round(boxLen / 0.28));
    for (let i = 0; i <= nFrontFins; i++) {
      const fz = cb.z0 + (i / nFrontFins) * boxLen;
      louverFins.push({ x: xOut + 0.04, y: yMidFloor, z: fz, sx: 0.24, sy: boxH - 0.10, sz: 0.048 });
    }
    // 左右两侧面竖向遮阳肋片与窗框竖梃
    const nSideFins = Math.max(5, Math.round((xOut - xIn) / 0.36));
    for (let i = 1; i < nSideFins; i++) {
      const fx = xIn + (i / nSideFins) * (xOut - xIn);
      louverFins.push({ x: fx, y: yMidFloor, z: cb.z0 - 0.04, sx: 0.048, sy: boxH - 0.10, sz: 0.22 });
      louverFins.push({ x: fx, y: yMidFloor, z: cb.z1 + 0.04, sx: 0.048, sy: boxH - 0.10, sz: 0.22 });
    }
  });

  // =========================================================================
  // 4. 组件二：B 座端头山墙与通高蓝色玻璃楼梯间（图1、图3右侧面）
  // =========================================================================
  // 山墙中偏右从首层贯通至屋顶的蓝色玻璃幕墙楼梯间采光带（x ∈ [0.4, 2.0]）
  const stX0 = 0.40, stX1 = 2.00;
  addBox(stX0, stX1, elevY + 0.10, roofTopY - 0.08, bZ0 - 0.12, bZ0 + 0.10, mats.atriumGlass, 'B座端头山墙通高蓝色玻璃楼梯间');
  // 楼梯间深灰竖梃与每层水平横梃
  [stX0, (stX0 + stX1) * 0.5, stX1].forEach((sx) => {
    steelMembers.push({ x: sx, y: (elevY + roofTopY) * 0.5, z: bZ0 - 0.13, sx: 0.09, sy: roofTopY - elevY - 0.15, sz: 0.12 });
  });
  for (let fl = 0; fl <= nFl; fl++) {
    steelMembers.push({ x: (stX0 + stX1) * 0.5, y: elevY + fl * flH + 0.10, z: bZ0 - 0.13, sx: stX1 - stX0 + 0.06, sy: 0.10, sz: 0.12 });
  }

  // 山墙大面积浅灰白实墙上错落排布的极窄竖向条形采光窗（严格复刻图1、图3节奏）
  const gableSlots = [
    // 左侧大墙面（x ∈ [2.6, 9.0]）每层错落 3 条极窄竖窗
    [3.6, 1], [6.2, 1], [8.3, 1],
    [4.4, 2], [7.2, 2],
    [3.5, 3], [6.0, 3], [8.2, 3],
    [4.6, 4], [7.3, 4],
    [3.6, 5], [6.2, 5], [8.3, 5],
    // 右侧实墙面（x ∈ [-1.6, 0.0]）每层错落 2 条极窄竖窗
    [-1.2, 1], [-0.3, 2], [-1.3, 3], [-0.4, 4], [-1.2, 5], [-0.3, 5]
  ];
  gableSlots.forEach(([gx, flIdx]) => {
    const gy = elevY + (flIdx - 0.5) * flH + 0.35;
    windowPanes.push({ x: gx, y: gy, z: bZ0 - 0.06, w: 0.24, h: 1.12, d: 0.14 });
    windowFrames.push({ x: gx, y: gy + 0.58, z: bZ0 - 0.07, w: 0.30, h: 0.06, d: 0.16, isSpandrel: false });
    windowFrames.push({ x: gx, y: gy - 0.58, z: bZ0 - 0.07, w: 0.30, h: 0.06, d: 0.16, isSpandrel: false });
  });

  // 山墙底部入口平顶金属雨篷、入口抬高平台与无障碍斜坡/护栏（图3右下角）
  addBox(stX0 - 0.45, stX1 + 0.45, elevY + 2.15, elevY + 2.30, bZ0 - 1.45, bZ0, mats.mullionDark, 'B座端头入口平顶金属雨篷');
  addBox(stX0 - 0.35, stX1 + 0.35, elevY + 2.29, elevY + 2.35, bZ0 - 1.38, bZ0 - 0.04, mats.canopyGlass, 'B座入口雨篷玻璃面板');
  // 入口平台与无障碍斜坡
  addBox(-1.4, stX1 + 0.6, elevY, elevY + 0.80, bZ0 - 2.10, bZ0, mats.concreteSlab, 'B座山墙入口抬高平台');
  const rampMesh = new THREE.Mesh(makeHexGeoShared([
    [-1.4, elevY, bZ0 - 2.10], [2.4, elevY, bZ0 - 2.10], [2.4, elevY + 0.12, bZ0 - 2.10], [-1.4, elevY + 0.80, bZ0 - 2.10],
    [-1.4, elevY, bZ0 - 3.05], [2.4, elevY, bZ0 - 3.05], [2.4, elevY + 0.12, bZ0 - 3.05], [-1.4, elevY + 0.80, bZ0 - 3.05]
  ], 0.25), mats.concreteSlab);
  rampMesh.castShadow = true; rampMesh.receiveShadow = true;
  rampMesh.userData = { info: `${infoBase}<br>子构件: B座入口无障碍缓坡` };
  group.add(rampMesh);
  addWhiteRailing(-1.35, elevY + 0.80, bZ0 - 2.05, stX1 + 0.55, elevY + 0.80, bZ0 - 2.05, 0.58);
  addWhiteRailing(-1.35, elevY + 0.80, bZ0 - 3.00, 2.35, elevY + 0.12, bZ0 - 3.00, 0.58);

  // =========================================================================
  // 5. 组件三：综合楼 C 座（逸夫教学楼）双翼夹通高玻璃中庭 + 二层大台阶与钢桁架玻璃雨篷（图2）
  // =========================================================================
  const cX0 = -13.8, cX1 = 9.6, cZ0 = 12.5, cZ1 = 21.8;
  const atrX0 = -5.6, atrX1 = 2.2, atrZ = 20.8;

  // C座左翼（含「逸夫教学楼」竖向标识实墙）与右翼（含规整竖向窗阵列）
  addBox(cX0, atrX0, elevY, roofTopY, cZ0, cZ1, mats.brickWall, '综合楼C座(逸夫教学楼)西翼细砖主体', 0.22);
  addBox(atrX1, cX1, elevY, roofTopY, cZ0, cZ1, mats.brickWall, '综合楼C座东翼教学体量', 0.22);
  addBox(cX0 - 0.06, atrX0 + 0.04, elevY, elevY + 0.56, cZ0 - 0.06, cZ1 + 0.06, mats.concreteDark, 'C座西翼花岗岩勒脚基座');
  addBox(atrX1 - 0.04, cX1 + 0.06, elevY, elevY + 0.56, cZ0 - 0.06, cZ1 + 0.06, mats.concreteDark, 'C座东翼花岗岩勒脚基座');
  addBox(cX0 - 0.08, cX1 + 0.08, roofTopY, roofTopY + 0.14, cZ0 - 0.08, cZ0 + 0.36, mats.mullionDark, 'C座北屋顶金属压顶');
  addBox(cX0 - 0.08, atrX0 + 0.04, roofTopY, roofTopY + 0.14, cZ1 - 0.36, cZ1 + 0.08, mats.mullionDark, 'C座西翼南金属压顶');
  addBox(atrX1 - 0.04, cX1 + 0.08, roofTopY, roofTopY + 0.14, cZ1 - 0.36, cZ1 + 0.08, mats.mullionDark, 'C座东翼南金属压顶');
  addBox(cX0 - 0.08, cX0 + 0.36, roofTopY, roofTopY + 0.14, cZ0 + 0.36, cZ1 - 0.36, mats.mullionDark, 'C座西端金属压顶');
  addBox(cX1 - 0.36, cX1 + 0.08, roofTopY, roofTopY + 0.14, cZ0 + 0.36, cZ1 - 0.36, mats.mullionDark, 'C座东端金属压顶');
  // 中央中庭后部主体楼体（内退至 atrZ = 20.8）
  addBox(atrX0, atrX1, elevY, roofTopY, cZ0, atrZ, mats.brickWall, '综合楼C座中庭核心体量', 0.22);
  addBox(cX0 + 0.35, cX1 - 0.35, bodyTopY + 0.15, roofTopY - 0.12, cZ0 + 0.35, atrZ - 0.35, mats.roofDeck, 'C座平屋面');

  // 左侧实墙竖向「逸夫教学楼」阴刻/立体标识位 + 顶部细长竖窗（严格还原图2左上）
  const yifuPlane = new THREE.Mesh(new THREE.PlaneGeometry(1.45, 5.4), mats.yifuSign);
  yifuPlane.position.set(atrX0 - 1.15, elevY + 7.2, cZ1 + 0.04);
  yifuPlane.receiveShadow = true;
  yifuPlane.userData = { info: `${infoBase}<br>子构件: 综合楼C座「逸夫教学楼」竖向建筑标识` };
  group.add(yifuPlane);
  windowPanes.push({ x: atrX0 - 1.15, y: elevY + 11.4, z: cZ1 + 0.02, w: 0.34, h: 1.55, d: 0.12 });

  // C座右翼（x ∈ [atrX1, cX1]）正面 +Z 规整竖向双层条窗阵列（还原图2右侧）
  const nColsC = 4;
  const colPitchC = (cX1 - atrX1 - 1.2) / nColsC;
  for (let c = 0; c <= nColsC; c++) {
    const cx = atrX1 + 0.6 + c * colPitchC;
    brickPiers.push({ x: cx, y: (elevY + bodyTopY) * 0.5, z: cZ1 + 0.10, w: 0.48, h: bodyTopY - elevY, d: 0.26 });
  }
  for (let c = 0; c < nColsC; c++) {
    const cxMid = atrX1 + 0.6 + (c + 0.5) * colPitchC;
    const wC = colPitchC - 0.52;
    for (let fl = 0; fl < nFl; fl++) {
      const yb = elevY + fl * flH + 0.36, yt = elevY + (fl + 1) * flH - 0.18;
      windowPanes.push({ x: cxMid, y: (yb + yt) * 0.5, z: cZ1 + 0.02, w: wC, h: yt - yb, d: 0.10 });
      windowFrames.push({ x: cxMid, y: elevY + fl * flH + 0.18, z: cZ1 + 0.05, w: wC + 0.04, h: 0.36, d: 0.14, isSpandrel: true });
    }
  }

  // 中央内凹巨幅通高蓝色网格玻璃幕墙（atrX0..atrX1，1F贯通至屋顶）
  addBox(atrX0, atrX1, elevY + 0.05, roofTopY - 0.10, atrZ - 0.08, atrZ + 0.08, mats.atriumGlass, 'C座逸夫教学楼通高蓝色网格玻璃幕墙');
  const nAtrCols = 8, nAtrRows = 12;
  for (let i = 0; i <= nAtrCols; i++) {
    const mx = atrX0 + (i / nAtrCols) * (atrX1 - atrX0);
    steelMembers.push({ x: mx, y: (elevY + roofTopY) * 0.5, z: atrZ + 0.10, sx: 0.09, sy: roofTopY - elevY - 0.10, sz: 0.14 });
  }
  for (let j = 0; j <= nAtrRows; j++) {
    const my = elevY + 0.15 + (j / nAtrRows) * (roofTopY - elevY - 0.30);
    steelMembers.push({ x: (atrX0 + atrX1) * 0.5, y: my, z: atrZ + 0.10, sx: atrX1 - atrX0 + 0.08, sy: 0.08, sz: 0.14 });
  }

  // 二层架空钢结构平台（Y = 2.45u，深灰工字钢主梁 + 圆柱支撑）
  const platY = elevY + 2.23; // 2.45
  const pX0 = -6.2, pX1 = 2.8, pZ0 = atrZ, pZ1 = 25.0;
  addBox(pX0, pX1, platY - 0.16, platY, pZ0, pZ1, mats.concreteSlab, 'C座二层架空入口平台板');
  // 平台外缘深蓝灰粗壮工字钢边梁
  addBox(pX0 - 0.06, pX1 + 0.06, platY - 0.48, platY - 0.12, pZ1 - 0.24, pZ1 + 0.06, mats.steelBlueGrey, '二层架空平台工字钢主梁');
  addBox(pX0 - 0.06, pX0 + 0.24, platY - 0.48, platY - 0.12, pZ0, pZ1 + 0.06, mats.steelBlueGrey, '二层架空平台侧边钢梁');
  addBox(pX1 - 0.24, pX1 + 0.06, platY - 0.48, platY - 0.12, pZ0, pZ1 + 0.06, mats.steelBlueGrey, '二层架空平台侧边钢梁');
  // 平台下方钢圆管支撑柱
  [-5.6, -2.8, 0.0, 2.4].forEach((cx) => {
    steelCols.push({ x: cx, y: (elevY + platY - 0.46) * 0.5, z: pZ1 - 0.22, r: 0.14, h: platY - 0.46 - elevY });
    steelCols.push({ x: cx, y: (elevY + platY - 0.46) * 0.5, z: pZ0 + 1.4, r: 0.14, h: platY - 0.46 - elevY });
  });

  // 折返式室外钢结构大台阶（14 级踏步，宽 2.4u，从二层平台右侧直落地面广场）
  const stRunX0 = pX1, stRunX1 = pX1 + 3.80;
  const stZ0 = 22.6, stZ1 = pZ1;
  const nSteps = 14;
  for (let s = 0; s < nSteps; s++) {
    const sx0 = stRunX0 + (s / nSteps) * (stRunX1 - stRunX0);
    const sx1 = stRunX0 + ((s + 1) / nSteps) * (stRunX1 - stRunX0) + 0.05;
    const syTop = platY - ((s + 1) / nSteps) * (platY - elevY);
    addBox(sx0, sx1, syTop - 0.16, syTop, stZ0, stZ1, mats.concreteDark, 'C座室外大台阶踏步');
  }
  // 台阶两侧斜向深灰钢槽梁
  const stLen = Math.hypot(stRunX1 - stRunX0, platY - elevY);
  const stAng = Math.atan2(-(platY - elevY), stRunX1 - stRunX0);
  [stZ0 + 0.08, stZ1 - 0.08].forEach((szBeam) => {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(stLen + 0.2, 0.34, 0.14), mats.steelBlueGrey);
    beam.position.set((stRunX0 + stRunX1) * 0.5, (platY + elevY) * 0.5 - 0.18, szBeam);
    beam.rotation.z = stAng;
    beam.castShadow = true; beam.receiveShadow = true;
    beam.userData = { info: `${infoBase}<br>子构件: C座室外钢结构大台阶斜梁` };
    group.add(beam);
  });

  // 二层平台与大台阶全线白色金属细杆护栏（图2前景）
  addWhiteRailing(pX0 + 0.08, platY, pZ1 - 0.08, pX1 - 0.04, platY, pZ1 - 0.08, 0.62);
  addWhiteRailing(pX0 + 0.08, platY, pZ0 + 0.10, pX0 + 0.08, platY, pZ1 - 0.08, 0.62);
  addWhiteRailing(stRunX0, platY, stZ1 - 0.08, stRunX1, elevY, stZ1 - 0.08, 0.62);
  addWhiteRailing(stRunX0, platY, stZ0 + 0.08, stRunX1, elevY, stZ0 + 0.08, 0.62);

  // 大跨度水平钢桁架透明玻璃雨篷（从二层幕墙上方水平探出 4.4u，还原图2中部）
  const canX0 = -5.8, canX1 = 2.4, canZ0 = atrZ, canZ1 = 25.2, canY = platY + 2.50; // 4.95
  addBox(canX0, canX1, canY + 0.12, canY + 0.18, canZ0, canZ1, mats.canopyGlass, 'C座大跨度水平钢桁架透明玻璃雨篷');
  // 主纵钢梁（沿Z外挑，7 道工字钢主梁）
  for (let i = 0; i <= 6; i++) {
    const cx = canX0 + (i / 6) * (canX1 - canX0);
    steelMembers.push({ x: cx, y: canY, z: (canZ0 + canZ1) * 0.5, sx: 0.10, sy: 0.22, sz: canZ1 - canZ0 });
  }
  // 横向次钢梁（沿X，6 道网格次梁）
  for (let j = 0; j <= 5; j++) {
    const cz = canZ0 + (j / 5) * (canZ1 - canZ0);
    steelMembers.push({ x: (canX0 + canX1) * 0.5, y: canY + 0.04, z: cz, sx: canX1 - canX0 + 0.08, sy: 0.12, sz: 0.09 });
  }
  // 支撑雨篷的细长钢圆管立柱（落在二层架空平台上）
  [-5.2, -2.8, -0.4, 2.0].forEach((cx) => {
    steelCols.push({ x: cx, y: (platY + canY - 0.08) * 0.5, z: canZ1 - 0.85, r: 0.09, h: canY - 0.08 - platY });
    steelCols.push({ x: cx, y: (platY + canY - 0.08) * 0.5, z: canZ0 + 1.20, r: 0.09, h: canY - 0.08 - platY });
  });

  // =========================================================================
  // 6. 提交高频重复实例化网格（InstancedMesh）与庭院灯柱/行道乔木
  // =========================================================================
  addInst(brickPiers, new THREE.BoxGeometry(1, 1, 1), mats.brickWall, (p, d) => {
    d.position.set(p.x, p.y, p.z); d.rotation.set(0, 0, 0); d.scale.set(p.w, p.h, p.d);
  }, `B座与C座立面竖向细砖肋柱阵列 (${brickPiers.length} 根)`);

  addInst(windowPanes, new THREE.BoxGeometry(1, 1, 1), mats.winGlass, (w, d) => {
    d.position.set(w.x, w.y, w.z); d.rotation.set(0, 0, 0); d.scale.set(w.w, w.h, w.d);
  }, `综合楼6层深凹竖向双层条窗玻璃阵列 (${windowPanes.length} 扇)`);

  addInst(windowFrames.filter(f => f.isSpandrel), new THREE.BoxGeometry(1, 1, 1), mats.spandrelGrey, (f, d) => {
    d.position.set(f.x, f.y, f.z); d.rotation.set(0, 0, 0); d.scale.set(f.w, f.h, f.d);
  }, '立面楼层窗间浅灰腰板');

  addInst(windowFrames.filter(f => !f.isSpandrel), new THREE.BoxGeometry(1, 1, 1), mats.mullionDark, (f, d) => {
    d.position.set(f.x, f.y, f.z); d.rotation.set(0, 0, 0); d.scale.set(f.w, f.h, f.d);
  }, '立面深灰铝合金窗框横梃');

  addInst(louverFins, new THREE.BoxGeometry(1, 1, 1), mats.louverDark, (f, d) => {
    d.position.set(f.x, f.y, f.z); d.rotation.set(0, 0, 0); d.scale.set(f.sx, f.sy, f.sz);
  }, `4组悬挑玻璃盒密排深灰竖向金属遮阳肋片 (${louverFins.length} 片)`);

  addInst(steelMembers, new THREE.BoxGeometry(1, 1, 1), mats.steelBlueGrey, (s, d) => {
    d.position.set(s.x, s.y, s.z); d.rotation.set(0, 0, 0); d.scale.set(s.sx, s.sy, s.sz);
  }, `玻璃幕墙铝梃与C座水平钢桁架骨架 (${steelMembers.length} 根)`);

  addInst(steelCols, new THREE.CylinderGeometry(1, 1, 1, 10), mats.steelBlueGrey, (c, d) => {
    d.position.set(c.x, c.y, c.z); d.rotation.set(0, 0, 0); d.scale.set(c.r, c.h, c.r);
  }, `C座架空平台与玻璃雨篷钢圆管柱 (${steelCols.length} 根)`);
  addInst(steelCols, new THREE.CylinderGeometry(1, 1, 1, 10), mats.concreteDark, (c, d) => {
    d.position.set(c.x, c.y - c.h * 0.5 + 0.10, c.z); d.rotation.set(0, 0, 0); d.scale.set(c.r * 1.45, 0.20, c.r * 1.45);
  });

  addInst(railPosts, new THREE.BoxGeometry(0.042, 1, 0.042), mats.railWhite, (p, d) => {
    d.position.set(p.x, p.y, p.z); d.rotation.set(0, 0, 0); d.scale.set(1, p.h, 1);
  }, `二层平台与无障碍坡道白色金属细杆护栏 (${railPosts.length} 柱)`);

  addInst(railBars, new THREE.BoxGeometry(1, 1, 1), mats.railWhite, (b, d) => {
    d.position.set(b.x, b.y, b.z); d.rotation.set(0, b.yaw, b.pitch); d.scale.set(b.len, b.thick, b.thick);
  });

  // 通道旁现代平顶单臂庭院路灯（图1、图3前景）
  const lamps = [
    { x: 4.5, z: -22.5, dir: -1 }, { x: 4.5, z: -19.8, dir: -1 },
    { x: 12.6, z: -16.2, dir: 1 }, { x: 12.6, z: -5.5, dir: 1 }, { x: 12.6, z: 5.8, dir: 1 }
  ];
  addInst(lamps, new THREE.CylinderGeometry(0.045, 0.07, 3.2, 8), mats.mullionDark, (l, d) => {
    d.position.set(l.x, elevY + 1.6, l.z); d.rotation.set(0, 0, 0); d.scale.set(1, 1, 1);
  }, `综合楼前现代平顶单臂庭院灯 (${lamps.length} 盏)`);
  addInst(lamps, new THREE.BoxGeometry(0.75, 0.07, 0.22), mats.mullionDark, (l, d) => {
    d.position.set(l.x + l.dir * 0.30, elevY + 3.22, l.z); d.rotation.set(0, 0, 0); d.scale.set(1, 1, 1);
  });
  addInst(lamps, new THREE.BoxGeometry(0.42, 0.04, 0.16), mats.lampGlow, (l, d) => {
    d.position.set(l.x + l.dir * 0.42, elevY + 3.17, l.z); d.rotation.set(0, 0, 0); d.scale.set(1, 1, 1);
  });

  // 入口人行通道东侧行道乔木列（图1左侧行道树，避让主立面悬挑盒视野）
  const trees = [
    { x: 6.2, z: -23.4, h: 4.6, r: 1.25 }, { x: 8.6, z: -23.4, h: 4.8, r: 1.30 },
    { x: 11.2, z: -23.4, h: 4.5, r: 1.22 }, { x: -11.5, z: -22.5, h: 5.2, r: 1.45 },
    { x: -12.8, z: 24.4, h: 4.8, r: 1.35 }, { x: 11.8, z: 22.8, h: 5.0, r: 1.38 }
  ];
  addInst(trees, new THREE.CylinderGeometry(0.09, 0.16, 1, 6), mats.trunk, (t, d) => {
    d.position.set(t.x, elevY + t.h * 0.36, t.z); d.rotation.set(0, 0, 0); d.scale.set(1, t.h * 0.72, 1);
  });
  const crowns = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), mats.leaf, trees.length * 2);
  crowns.castShadow = true; crowns.receiveShadow = true;
  trees.forEach((t, i) => {
    dummy.position.set(t.x, elevY + t.h * 0.64, t.z); dummy.rotation.set(0, i * 0.85, 0); dummy.scale.set(t.r, t.h * 0.28, t.r); dummy.updateMatrix();
    crowns.setMatrixAt(i * 2, dummy.matrix);
    dummy.position.set(t.x + 0.12, elevY + t.h * 0.85, t.z - 0.1); dummy.scale.set(t.r * 0.72, t.h * 0.22, t.r * 0.72); dummy.updateMatrix();
    crowns.setMatrixAt(i * 2 + 1, dummy.matrix);
  });
  crowns.instanceMatrix.needsUpdate = true;
  crowns.userData = { info: `${infoBase}<br>子构件: 综合楼前广场行道乔木阵列 (${trees.length} 株)` };
  group.add(crowns);

  return group;
}