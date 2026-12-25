const EAST_GATE_CONFIG = {
  id: "G3_EAST_GATE",
  name: "四川大学江安校区东门 (国立四川大学古典三拱牌坊与中轴水渠广场)",
  replaces: ["G3"],
  replacesPlaza: "东门广场",
  anchor: { x: -242.0, y: 0.0, z: 369.2, rotDeg: -18.0 },
  elevationY: 0.22,
  canalWaterY: 0.08,
  totalWidth: 24.00,
  topBatteredWidth: 21.70,
  wallDepth: 4.60,
  plinthDepth: 5.20,
  mainArchSpan: 4.60,
  mainArchSpringY: 4.90,
  mainArchCrownY: 7.20,
  sideArchSpan: 3.80,
  sideArchSpringY: 4.55,
  sideArchCrownY: 6.45,
  peakCrownY: 12.25
};

function buildEastGateLOD2(gateConfig) {
  const cfg = Object.assign({}, EAST_GATE_CONFIG, gateConfig || {});
  const anc = cfg.anchor;
  const group = new THREE.Group();
  group.name = "EastGateMemorialArchway_LOD3";
  group.position.set(anc.x, anc.y || 0, anc.z);
  group.rotation.y = THREE.MathUtils.degToRad(anc.rotDeg);

  const elevY = cfg.elevationY ?? 0.22;
  const waterY = cfg.canalWaterY ?? 0.08;
  const wallD = cfg.wallDepth ?? 4.60;
  const halfD = wallD * 0.5; // 2.30

  const infoBase = `<strong>【核心地标 LOD3】${cfg.name}</strong><br>锚点: (${anc.x}, ${anc.z}), 朝向: ${anc.rotDeg}° | 24.0u 三拱古典牌坊(“中高两边低”+纯白拱腹+红砂岩须弥座+「學大川四立國」匾额+5望柱与中央弧形宝顶) + 两侧三角形截面校训景墙 + 60.0u 门后中轴镜面水渠(接驳W6) + 34株涂白树干银杏树阵`;

  // =========================================================================
  // 1. 程序化高精 PBR 材质与古典肌理贴图 (严滤水印噪点，仅提取真实建筑材质)
  // =========================================================================
  const spandrelReliefTex = (() => {
    const c = document.createElement('canvas'); c.width = 512; c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#8b7660'; ctx.fillRect(0, 0, 512, 256);
    ctx.strokeStyle = '#5c4b3b'; ctx.lineWidth = 10;
    ctx.strokeRect(8, 8, 496, 240);
    ctx.strokeStyle = '#b49e84'; ctx.lineWidth = 4;
    ctx.strokeRect(16, 16, 480, 224);
    ctx.save();
    for (let side of [-1, 1]) {
      for (let k = 0; k < 4; k++) {
        const cx = 256 + side * (52 + k * 48);
        const cy = 78 + (k % 2) * 34;
        const r = 28 - k * 2;
        ctx.strokeStyle = 'rgba(58,45,32,0.55)';
        ctx.lineWidth = 7;
        ctx.beginPath(); ctx.arc(cx, cy + 3, r, 0, Math.PI * 1.65); ctx.stroke();
        ctx.strokeStyle = '#ab957a';
        ctx.lineWidth = 5;
        ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 1.65); ctx.stroke();
        ctx.beginPath(); ctx.arc(cx + side * 10, cy + 6, r * 0.48, 0, Math.PI * 1.8); ctx.stroke();
      }
    }
    ctx.strokeStyle = '#b8a287'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(256, 72, 26, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
    const t = new THREE.CanvasTexture(c); t.anisotropy = 4; t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();

  const plaqueSignTex = (() => {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 256;
    const ctx = c.getContext('2d');
    const g = ctx.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, '#5a4336');
    g.addColorStop(0.5, '#6d5040');
    g.addColorStop(1, '#4c372b');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 1024, 256);
    ctx.strokeStyle = '#38251c'; ctx.lineWidth = 14;
    ctx.strokeRect(10, 10, 1004, 236);
    ctx.strokeStyle = '#9e755e'; ctx.lineWidth = 5;
    ctx.strokeRect(22, 22, 980, 212);
    const chars = ['學', '大', '川', '四', '立', '國'];
    ctx.font = 'bold 104px "KaiTi","STKaiti","Songti SC","SimSun",serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    chars.forEach((ch, idx) => {
      const cx = 132 + idx * 152;
      const cy = 130;
      ctx.fillStyle = 'rgba(20,16,12,0.72)';
      ctx.fillText(ch, cx + 4, cy + 5);
      const cg = ctx.createLinearGradient(cx, cy - 48, cx, cy + 48);
      cg.addColorStop(0, '#a3be98');
      cg.addColorStop(0.45, '#688c64');
      cg.addColorStop(1, '#3b593f');
      ctx.fillStyle = cg;
      ctx.fillText(ch, cx, cy);
      ctx.strokeStyle = 'rgba(218,228,195,0.45)';
      ctx.lineWidth = 2;
      ctx.strokeText(ch, cx, cy);
    });
    const t = new THREE.CanvasTexture(c); t.anisotropy = 4; t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();

  function makeMottoSlopeTex(mainChars, subQuote) {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#c8c8c2'; ctx.fillRect(0, 0, 1024, 256);
    ctx.strokeStyle = 'rgba(110,114,118,0.35)'; ctx.lineWidth = 3;
    for (let x = 128; x < 1024; x += 128) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 256); ctx.stroke();
    }
    ctx.strokeStyle = '#8b9094'; ctx.lineWidth = 8;
    ctx.strokeRect(10, 10, 1004, 236);
    ctx.fillStyle = 'rgba(125,130,134,0.28)';
    ctx.fillRect(24, 24, 130, 208);
    ctx.fillRect(870, 24, 130, 208);
    ctx.strokeStyle = '#686d72'; ctx.lineWidth = 4;
    for (let sx of [89, 935]) {
      ctx.beginPath(); ctx.arc(sx, 90, 32, 0, Math.PI * 1.5); ctx.stroke();
      ctx.beginPath(); ctx.arc(sx, 166, 32, Math.PI * 0.5, Math.PI * 2); ctx.stroke();
    }
    ctx.font = 'bold 92px "KaiTi","STKaiti","Songti SC",serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const step = 620 / Math.max(1, mainChars.length);
    mainChars.forEach((ch, i) => {
      const cx = 240 + (i + 0.5) * step;
      ctx.fillStyle = 'rgba(255,255,255,0.7)';
      ctx.fillText(ch, cx + 2, 130 + 2);
      ctx.fillStyle = '#2d3136';
      ctx.fillText(ch, cx, 130);
    });
    if (subQuote) {
      ctx.font = 'bold 24px "Songti SC","SimSun",serif';
      ctx.fillStyle = '#555a60';
      ctx.fillText(subQuote, 512, 218);
    }
    const t = new THREE.CanvasTexture(c); t.anisotropy = 4; t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }

  const mottoTexLeftA  = makeMottoSlopeTex(['海', '納', '百', '川'], 'SICHUAN UNIVERSITY · 有容乃大');
  const mottoTexLeftB  = makeMottoSlopeTex(['嚴', '謹', '勤', '奮'], 'SICHUAN UNIVERSITY · 校訓');
  const mottoTexRightA = makeMottoSlopeTex(['求', '是', '創', '新'], 'SICHUAN UNIVERSITY · 校訓');
  const mottoTexRightB = makeMottoSlopeTex(['壁', '立', '千', '仞'], 'SICHUAN UNIVERSITY · 無欲則剛');

  const mottoEndCapTex = (() => {
    const c = document.createElement('canvas'); c.width = 256; c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#6c3226'; ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = '#4e2219'; ctx.lineWidth = 8;
    ctx.strokeRect(6, 6, 244, 244);
    ctx.strokeStyle = '#c99c4a'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.arc(128, 122, 42, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(128, 122, 30, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#c99c4a';
    ctx.fillRect(118, 98, 20, 44);
    ctx.fillRect(104, 140, 48, 8);
    ctx.fillRect(92, 184, 72, 16);
    const t = new THREE.CanvasTexture(c); t.anisotropy = 4; t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();

  const pbrBrick = window.SCU_PBR ? window.SCU_PBR.getPBRSet("scu_brick", 2, 1) : null;
  const pbrConc = window.SCU_PBR ? window.SCU_PBR.getPBRSet("arch_concrete", 2, 2) : null;
  const pbrPlaza = window.SCU_PBR ? window.SCU_PBR.getPBRSet("granite_plaza", 4, 4) : null;
  const pbrStone = window.SCU_PBR ? window.SCU_PBR.getPBRSet("stone_walkway", 3, 3) : null;

  const mats = {
    retroBrick: new THREE.MeshStandardMaterial(pbrBrick ? { map: pbrBrick.map, normalMap: pbrBrick.normalMap, normalScale: new THREE.Vector2(1.0, 1.0), roughnessMap: pbrBrick.roughnessMap, aoMap: pbrBrick.aoMap, aoMapIntensity: 0.50, color: 0xbda896, roughness: 1.0, metalness: 0.04, envMapIntensity: 1.28 } : { color: 0x85796f, roughness: 0.88, metalness: 0.04 }),
    redSandstone: new THREE.MeshStandardMaterial(pbrBrick ? { map: pbrBrick.map, normalMap: pbrBrick.normalMap, normalScale: new THREE.Vector2(0.95, 0.95), roughnessMap: pbrBrick.roughnessMap, aoMap: pbrBrick.aoMap, aoMapIntensity: 0.50, color: 0xba846c, roughness: 1.0, metalness: 0.04, envMapIntensity: 1.28 } : { color: 0x91553f, roughness: 0.84, metalness: 0.04 }),
    redSandstoneDark: new THREE.MeshStandardMaterial(pbrBrick ? { map: pbrBrick.map, normalMap: pbrBrick.normalMap, normalScale: new THREE.Vector2(0.95, 0.95), roughnessMap: pbrBrick.roughnessMap, aoMap: pbrBrick.aoMap, aoMapIntensity: 0.55, color: 0x966450, roughness: 1.0, metalness: 0.04, envMapIntensity: 1.22 } : { color: 0x7e4733, roughness: 0.86, metalness: 0.04 }),
    graniteFoot: new THREE.MeshStandardMaterial(pbrConc ? { map: pbrConc.map, normalMap: pbrConc.normalMap, normalScale: new THREE.Vector2(0.90, 0.90), roughnessMap: pbrConc.roughnessMap, aoMap: pbrConc.aoMap, aoMapIntensity: 0.55, color: 0x44403c, roughness: 1.0, metalness: 0.05, envMapIntensity: 1.15 } : { color: 0x36322e, roughness: 0.88, metalness: 0.05 }),
    whiteSoffit: new THREE.MeshStandardMaterial(pbrConc ? { map: pbrConc.map, normalMap: pbrConc.normalMap, normalScale: new THREE.Vector2(0.65, 0.65), roughnessMap: pbrConc.roughnessMap, color: 0xc9c3b8, roughness: 1.0, metalness: 0.04, envMapIntensity: 1.22 } : { color: 0xc7c1b6, roughness: 0.75, metalness: 0.04 }),
    soffitGlow: new THREE.MeshStandardMaterial({ color: 0xdcd4c4, emissive: 0xffd084, emissiveIntensity: 0.08, roughness: 0.28 }),
    spandrelRelief: new THREE.MeshStandardMaterial({ map: spandrelReliefTex, roughness: 0.78, metalness: 0.06 }),
    plaqueSign: new THREE.MeshStandardMaterial({ map: plaqueSignTex, emissive: 0xb68648, emissiveIntensity: 0.08, roughness: 0.46, metalness: 0.30 }),
    plazaDarkStone: new THREE.MeshStandardMaterial(pbrPlaza ? { map: pbrPlaza.map, normalMap: pbrPlaza.normalMap, normalScale: new THREE.Vector2(0.95, 0.95), roughnessMap: pbrPlaza.roughnessMap, aoMap: pbrPlaza.aoMap, aoMapIntensity: 0.60, color: 0x6f6962, roughness: 1.0, metalness: 0.04, envMapIntensity: 1.15 } : { color: 0x635e58, roughness: 0.86, metalness: 0.04 }),
    plazaLightBand: new THREE.MeshStandardMaterial(pbrStone ? { map: pbrStone.map, normalMap: pbrStone.normalMap, normalScale: new THREE.Vector2(0.85, 0.85), roughnessMap: pbrStone.roughnessMap, aoMap: pbrStone.aoMap, aoMapIntensity: 0.55, color: 0xb2aea6, roughness: 1.0, metalness: 0.04, envMapIntensity: 1.15 } : { color: 0xa8a49c, roughness: 0.82, metalness: 0.04 }),
    canalCopingStone: new THREE.MeshStandardMaterial(pbrConc ? { map: pbrConc.map, normalMap: pbrConc.normalMap, normalScale: new THREE.Vector2(0.75, 0.75), roughnessMap: pbrConc.roughnessMap, aoMap: pbrConc.aoMap, aoMapIntensity: 0.50, color: 0xc2beb4, roughness: 1.0, metalness: 0.04, envMapIntensity: 1.20 } : { color: 0xc2beb4, roughness: 0.76, metalness: 0.04 }),
    canalBasin: new THREE.MeshStandardMaterial({ color: 0x1d262d, roughness: 0.90 }),
    mirrorWater: (window.SCU_WATER && typeof window.SCU_WATER.createLightweightWaterMaterial === "function")
      ? window.SCU_WATER.createLightweightWaterMaterial({ deepColor: 0x162d38, shallowColor: 0x264858, tileScale: 0.055, normalScale: 0.105, reflectMix: 0.88, lampBoost: 1.25 })
      : new THREE.MeshStandardMaterial({ color: 0x253e4a, roughness: 0.10, metalness: 0.06, envMap: SHARED_SKY_ENV, envMapIntensity: 1.25 }),
    balustradeWhite: new THREE.MeshStandardMaterial(pbrConc ? { map: pbrConc.map, normalMap: pbrConc.normalMap, normalScale: new THREE.Vector2(0.60, 0.60), roughnessMap: pbrConc.roughnessMap, color: 0xcbc5ba, roughness: 1.0, metalness: 0.04, envMapIntensity: 1.22 } : { color: 0xcbc5ba, roughness: 0.72, metalness: 0.04 }),
    mottoRedBase: new THREE.MeshStandardMaterial({ color: 0x6c3226, roughness: 0.78, metalness: 0.06 }),
    mottoEndCap: new THREE.MeshStandardMaterial({ map: mottoEndCapTex, roughness: 0.72, metalness: 0.12 }),
    mottoLeftA: new THREE.MeshStandardMaterial({ map: mottoTexLeftA, roughness: 0.70, metalness: 0.05 }),
    mottoLeftB: new THREE.MeshStandardMaterial({ map: mottoTexLeftB, roughness: 0.70, metalness: 0.05 }),
    mottoRightA: new THREE.MeshStandardMaterial({ map: mottoTexRightA, roughness: 0.70, metalness: 0.05 }),
    mottoRightB: new THREE.MeshStandardMaterial({ map: mottoTexRightB, roughness: 0.70, metalness: 0.05 }),
    planterWoodRed: new THREE.MeshStandardMaterial({ color: 0x703428, roughness: 0.80 }),
    flowerRed: new THREE.MeshStandardMaterial({ color: 0x853536, roughness: 0.86 }),
    shrubGreen: new THREE.MeshStandardMaterial({ color: 0x35502d, roughness: 0.88 }),
    treeLawn: new THREE.MeshStandardMaterial({ color: 0x45633f, roughness: 0.92 }),
    trunkWhitewash: new THREE.MeshStandardMaterial({ color: 0xc4c2bc, roughness: 0.88 }),
    trunkBrown: new THREE.MeshStandardMaterial({ color: 0x524234, roughness: 0.90 }),
    ginkgoGreenGold: new THREE.MeshStandardMaterial({ color: 0x6d823b, roughness: 0.84 }),
    ginkgoAutumnGold: new THREE.MeshStandardMaterial({ color: 0xcaa03b, roughness: 0.82 }),
    lampPole: new THREE.MeshStandardMaterial({ color: 0xb0b6bc, roughness: 0.36, metalness: 0.72 }),
    lampGlow: new THREE.MeshStandardMaterial({ color: 0xdcd4c4, emissive: 0xffd084, emissiveIntensity: 0.08, roughness: 0.22 })
  };
  mats.soffitGlow.userData.isLampGlobe = true;
  mats.plaqueSign.userData.isWindowEmissive = true;
  mats.plaqueSign.userData.emissiveMultiplier = 0.72;
  mats.lampGlow.userData.isLampGlobe = true;

  const dummy = new THREE.Object3D();

  function addBox(x0, x1, y0, y1, z0, z1, mat, label, uvS) {
    const w = x1 - x0, h = y1 - y0, d = z1 - z0;
    const geo = new THREE.BoxGeometry(w, h, d);
    if (uvS) {
      const uv = geo.attributes.uv, nm = geo.attributes.normal;
      for (let i = 0; i < uv.count; i++) {
        const nx = Math.abs(nm.getX(i)), ny = Math.abs(nm.getY(i));
        uv.setXY(
          i,
          uv.getX(i) * (ny > 0.5 ? w : (nx > 0.5 ? d : w)) * uvS,
          uv.getY(i) * (ny > 0.5 ? d : h) * uvS
        );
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

  // =========================================================================
  // 2. 组件三（基底先行）：东门内外石材入口广场、外环路斜切接驳坪与门后中轴镜面水渠
  // =========================================================================
  const includeCanal = cfg.includeCanal !== false;

  // 2.1 东门外侧迎宾广场
  // 独立模式下按东侧外环路斜向内路缘斜切收边；全校模式下采用与中轴水渠严格正交的对称矩形礼仪广场
  const outerApronShape = new THREE.Shape();
  if (includeCanal) {
    outerApronShape.moveTo(-16.0, 17.5);
    outerApronShape.lineTo(16.0, 17.5);
    outerApronShape.lineTo(16.0, -29.2);
    outerApronShape.lineTo(-16.0, -10.9);
  } else {
    outerApronShape.moveTo(-16.0, 16.5);
    outerApronShape.lineTo(16.0, 16.5);
    outerApronShape.lineTo(16.0, -16.5);
    outerApronShape.lineTo(-16.0, -16.5);
  }
  outerApronShape.closePath();
  const outerApronGeo = new THREE.ExtrudeGeometry(outerApronShape, { depth: elevY + 0.75, bevelEnabled: false });
  outerApronGeo.rotateX(-Math.PI / 2);
  {
    const pos = outerApronGeo.attributes.position, uv = outerApronGeo.attributes.uv;
    for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) * 0.16, pos.getZ(i) * 0.16);
    uv.needsUpdate = true;
  }
  const outerApronMesh = new THREE.Mesh(outerApronGeo, mats.plazaDarkStone);
  outerApronMesh.position.y = -0.75;
  outerApronMesh.receiveShadow = true;
  outerApronMesh.userData = { info: `${infoBase}<br>子构件: 东门深灰褐色大尺度石材礼仪广场（${includeCanal ? '与东侧外环路斜切无缝接驳' : '与中轴水渠正交对称矩形铺装'}）` };
  group.add(outerApronMesh);

  // 门后中轴线两侧对称人行步道与银杏林荫大道 (z ∈ [-67.5, -17.5]) — 仅在独立模式 (includeCanal !== false) 构建
  if (includeCanal) {
    addBox(-16.0, -3.6, -0.75, elevY, -67.5, -17.5, mats.plazaDarkStone, '门后中轴水渠西侧对称银杏林荫步道', 0.16);
    addBox(3.6, 16.0, -0.75, elevY, -67.5, -17.5, mats.plazaDarkStone, '门后中轴水渠东侧对称银杏林荫步道', 0.16);
    addBox(-3.6, 3.6, -0.75, elevY, -67.5, -65.5, mats.plazaDarkStone, '中轴水渠远端横向亲水跨桥衔接坪', 0.16);
  }

  // 贯穿三座拱门洞口的浅灰花岗岩礼仪引导条带
  [-2.30, 2.30, -9.10, -5.30, 5.30, 9.10].forEach((gx) => {
    const zMin = includeCanal ? -16.5 : -16.0;
    const zMax = includeCanal ? Math.min(18.5, 19.8 + gx * 0.57) : 16.0;
    addBox(gx - 0.18, gx + 0.18, elevY + 0.008, elevY + 0.028, zMin, zMax, mats.plazaLightBand, '三拱轴线浅灰花岗岩地面分格导引带', 0.25);
  });
  [-12.5, -6.5, 0.0, 6.5].forEach((gz) => {
    addBox(-15.5, 15.5, elevY + 0.008, elevY + 0.028, gz - 0.18, gz + 0.18, mats.plazaLightBand, '广场横向浅灰花岗岩分格条石', 0.25);
  });

  // 2.2 穿过中央主拱门后的中轴线长条形景观水渠/镜面水池 (独立模式启用；全校模式下由 OSM 景观水道接管，避免穿模文科楼一区)
  if (includeCanal) {
  const cX0 = -3.60, cX1 = 3.60, cZ0 = -65.50, cZ1 = -6.50;
  addBox(cX0, cX1, -0.50, -0.18, cZ0, cZ1, mats.canalBasin, '门后中轴线长条形景观水渠深灰池底');
  addBox(cX0 + 0.32, cX1 - 0.32, -0.18, waterY, cZ0 + 0.32, cZ1 - 0.32, mats.mirrorWater, '门后中轴线镜面水渠（高反射倒影水面，直连W6景观水渠3）');

  // 水渠四周浅灰花岗岩压顶池壁与内侧斜坡石材驳岸
  addBox(cX0 - 0.28, cX0 + 0.32, elevY, elevY + 0.12, cZ0 - 0.28, cZ1 + 0.28, mats.canalCopingStone, '中轴水渠西岸花岗岩池沿压顶', 0.22);
  addBox(cX1 - 0.32, cX1 + 0.28, elevY, elevY + 0.12, cZ0 - 0.28, cZ1 + 0.28, mats.canalCopingStone, '中轴水渠东岸花岗岩池沿压顶', 0.22);
  addBox(cX0 - 0.28, cX1 + 0.28, elevY, elevY + 0.12, cZ1 - 0.32, cZ1 + 0.28, mats.canalCopingStone, '中轴水渠近门端花岗岩池沿压顶', 0.22);
  addBox(cX0 - 0.28, cX1 + 0.28, elevY, elevY + 0.12, cZ0 - 0.28, cZ0 + 0.32, mats.canalCopingStone, '中轴水渠远端花岗岩池沿压顶', 0.22);

  const leftBankSlope = new THREE.Mesh(makeHexGeoShared([
    [cX0 + 0.32, waterY - 0.05, cZ0 + 0.32], [cX0 + 0.95, waterY - 0.05, cZ0 + 0.32],
    [cX0 + 0.32, elevY + 0.08, cZ0 + 0.32],  [cX0 + 0.25, elevY + 0.08, cZ0 + 0.32],
    [cX0 + 0.32, waterY - 0.05, cZ1 - 0.32], [cX0 + 0.95, waterY - 0.05, cZ1 - 0.32],
    [cX0 + 0.32, elevY + 0.08, cZ1 - 0.32],  [cX0 + 0.25, elevY + 0.08, cZ1 - 0.32]
  ], 0.20), mats.canalCopingStone);
  const rightBankSlope = new THREE.Mesh(makeHexGeoShared([
    [cX1 - 0.95, waterY - 0.05, cZ0 + 0.32], [cX1 - 0.32, waterY - 0.05, cZ0 + 0.32],
    [cX1 - 0.25, elevY + 0.08, cZ0 + 0.32],  [cX1 - 0.32, elevY + 0.08, cZ0 + 0.32],
    [cX1 - 0.95, waterY - 0.05, cZ1 - 0.32], [cX1 - 0.32, waterY - 0.05, cZ1 - 0.32],
    [cX1 - 0.25, elevY + 0.08, cZ1 - 0.32],  [cX1 - 0.32, elevY + 0.08, cZ1 - 0.32]
  ], 0.20), mats.canalCopingStone);
  leftBankSlope.castShadow = true; leftBankSlope.receiveShadow = true;
  leftBankSlope.userData = { info: `${infoBase}<br>子构件: 中轴水渠西岸斜坡石材驳岸` };
  rightBankSlope.castShadow = true; rightBankSlope.receiveShadow = true;
  rightBankSlope.userData = { info: `${infoBase}<br>子构件: 中轴水渠东岸斜坡石材驳岸` };
  group.add(leftBankSlope, rightBankSlope);

  [-24.0, -44.0].forEach((wz, idx) => {
    addBox(cX0 + 0.35, cX1 - 0.35, waterY - 0.04, waterY + 0.08, wz - 0.30, wz + 0.30, mats.canalCopingStone, `中轴水渠横向叠水石堰 #${idx + 1}`);
  });

  // 水渠两侧连续古典白石护栏 (InstancedMesh)
  const canalPosts = [], canalRails = [];
  [-3.68, 3.68].forEach((rx) => {
    const nSpans = 24;
    const zStart = cZ0 - 0.1, zEnd = cZ1 + 0.1;
    const dz = (zEnd - zStart) / nSpans;
    for (let i = 0; i <= nSpans; i++) {
      const zp = zStart + i * dz;
      canalPosts.push({ x: rx, y: elevY + 0.44, z: zp });
      if (i < nSpans) {
        canalRails.push({ x: rx, y: elevY + 0.64, z: zp + dz * 0.5, len: dz - 0.12, h: 0.09, w: 0.12 });
        canalRails.push({ x: rx, y: elevY + 0.38, z: zp + dz * 0.5, len: dz - 0.14, h: 0.24, w: 0.07 });
      }
    }
  });
  addInst(canalPosts, new THREE.BoxGeometry(0.18, 0.66, 0.18), mats.balustradeWhite, (p, d) => {
    d.position.set(p.x, p.y, p.z); d.rotation.set(0, 0, 0); d.scale.set(1, 1, 1);
  }, `中轴镜面水渠两侧白石望柱阵列 (${canalPosts.length} 根)`);
  addInst(canalRails, new THREE.BoxGeometry(1, 1, 1), mats.balustradeWhite, (r, d) => {
    d.position.set(r.x, r.y, r.z); d.rotation.set(0, 0, 0); d.scale.set(r.w, r.h, r.len);
  }, `中轴镜面水渠两侧白石栏板阵列 (${canalRails.length} 跨)`);
  } // end if (includeCanal)

  // =========================================================================
  // 3. 组件一：“中高两边低”三拱门主体与梯形收分墩体 (参考图1、图3)
  // =========================================================================
  const pierDefs = [
    { name: '左外侧梯形主墩', x0: -12.00, x1: -9.10 },
    { name: '左中主拱墩',     x0: -5.30,  x1: -2.30 },
    { name: '右中主拱墩',     x0:  2.30,  x1:  5.30 },
    { name: '右外侧梯形主墩', x0:  9.10,  x1: 12.00 }
  ];

  pierDefs.forEach((p) => {
    addBox(p.x0 - 0.32, p.x1 + 0.32, elevY, 0.45, -halfD - 0.32, halfD + 0.32, mats.graniteFoot, `${p.name}深灰花岗岩底座压脚石`);
    addBox(p.x0 - 0.26, p.x1 + 0.26, 0.45, 0.72, -halfD - 0.26, halfD + 0.26, mats.redSandstoneDark, `${p.name}暖棕红砂岩须弥座下枋`, 0.24);
    addBox(p.x0 - 0.21, p.x1 + 0.21, 0.72, 0.88, -halfD - 0.21, halfD + 0.21, mats.redSandstone, `${p.name}须弥座下枭线脚`, 0.24);
    addBox(p.x0 - 0.14, p.x1 + 0.14, 0.88, 1.66, -halfD - 0.14, halfD + 0.14, mats.redSandstone, `${p.name}须弥座束腰`, 0.24);
    addBox(p.x0 + 0.18, p.x1 - 0.18, 1.00, 1.54, -halfD - 0.19, halfD + 0.19, mats.redSandstoneDark, `${p.name}束腰正背浮雕框线`);
    addBox(p.x0 - 0.22, p.x1 + 0.22, 1.66, 1.82, -halfD - 0.22, halfD + 0.22, mats.redSandstone, `${p.name}须弥座上枭挑檐`, 0.24);
    addBox(p.x0 - 0.28, p.x1 + 0.28, 1.82, 1.98, -halfD - 0.28, halfD + 0.28, mats.redSandstoneDark, `${p.name}须弥座上枋压顶线脚`, 0.24);
    addBox(p.x0 - 0.16, p.x1 + 0.16, 1.98, 2.05, -halfD - 0.16, halfD + 0.16, mats.redSandstone, `${p.name}须弥座过渡台基面`, 0.24);

    [-halfD - 0.62, halfD + 0.62].forEach((fz) => {
      addBox(p.x0 + 0.15, p.x1 - 0.15, elevY, elevY + 0.26, fz - 0.28, fz + 0.28, mats.planterWoodRed, `${p.name}底部红褐花箱`);
      addBox(p.x0 + 0.22, p.x1 - 0.22, elevY + 0.26, elevY + 0.42, fz - 0.22, fz + 0.22, mats.flowerRed, `${p.name}底部时令红花带`);
      addBox(p.x0 + 0.40, p.x1 - 0.40, elevY + 0.42, elevY + 0.68, fz - 0.16, fz + 0.16, mats.shrubGreen, `${p.name}底部修剪绿植灌木`);
    });
  });

  // 3.2 中段青灰/暖灰褐色复古清水砖墙身
  const yBrickBot = 2.05, yBrickTop = 8.65;
  const rMain = 2.30, yMainSp = 4.90;
  const rSide = 1.90, ySideSp = 4.55;
  const soffitThk = 0.15;

  const brickShape = new THREE.Shape();
  brickShape.moveTo(-11.88, yBrickBot);
  brickShape.lineTo(-10.85, yBrickTop);
  brickShape.lineTo(10.85, yBrickTop);
  brickShape.lineTo(11.88, yBrickBot);

  const arches = [
    { cx:  7.20, r: rSide + soffitThk, ySp: ySideSp, xR:  9.10, xL:  5.30, yPlasterStart: 4.00 },
    { cx:  0.00, r: rMain + soffitThk, ySp: yMainSp, xR:  2.30, xL: -2.30, yPlasterStart: 4.35 },
    { cx: -7.20, r: rSide + soffitThk, ySp: ySideSp, xR: -5.30, xL: -9.10, yPlasterStart: 4.00 }
  ];

  arches.forEach((a) => {
    brickShape.lineTo(a.xR, yBrickBot);
    brickShape.lineTo(a.xR, a.yPlasterStart);
    brickShape.lineTo(a.cx + a.r, a.yPlasterStart);
    brickShape.lineTo(a.cx + a.r, a.ySp);
    const segs = 32;
    for (let i = 1; i <= segs; i++) {
      const ang = (i / segs) * Math.PI;
      brickShape.lineTo(a.cx + a.r * Math.cos(ang), a.ySp + a.r * Math.sin(ang));
    }
    brickShape.lineTo(a.cx - a.r, a.yPlasterStart);
    brickShape.lineTo(a.xL, a.yPlasterStart);
    brickShape.lineTo(a.xL, yBrickBot);
  });
  brickShape.closePath();

  const brickGeo = new THREE.ExtrudeGeometry(brickShape, { depth: wallD, bevelEnabled: false, curveSegments: 1 });
  brickGeo.translate(0, 0, -halfD);
  {
    const pos = brickGeo.attributes.position, uv = brickGeo.attributes.uv, nm = brickGeo.attributes.normal;
    for (let i = 0; i < pos.count; i++) {
      const px = pos.getX(i), py = pos.getY(i), pz = pos.getZ(i);
      const nx = Math.abs(nm.getX(i));
      const uCoord = nx > 0.5 ? pz : px;
      uv.setXY(i, uCoord * 0.42, py * 0.42);
    }
    uv.needsUpdate = true;
  }
  const brickWallMesh = new THREE.Mesh(brickGeo, mats.retroBrick);
  brickWallMesh.castShadow = true; brickWallMesh.receiveShadow = true;
  brickWallMesh.userData = { info: `${infoBase}<br>子构件: “中高两边低”三拱门复古青灰/暖褐清水砖主体墙身（外侧梯形向内收分）` };
  group.add(brickWallMesh);

  // 3.3 三座拱洞内部纯白色光滑抹灰拱腹内壁与拱上浮雕装饰板
  const archSpecs = [
    { name: '中央主拱洞纯白光滑抹灰拱腹 (净宽4.60u, 拱顶7.20u)', cx:  0.00, rIn: rMain, rOut: rMain + soffitThk + 0.02, ySp: yMainSp, yStart: 4.35, yPanelTop: 8.22 },
    { name: '左副拱洞纯白光滑抹灰拱腹 (净宽3.80u, 拱顶6.45u)',   cx: -7.20, rIn: rSide, rOut: rSide + soffitThk + 0.02, ySp: ySideSp, yStart: 4.00, yPanelTop: 7.62 },
    { name: '右副拱洞纯白光滑抹灰拱腹 (净宽3.80u, 拱顶6.45u)',   cx:  7.20, rIn: rSide, rOut: rSide + soffitThk + 0.02, ySp: ySideSp, yStart: 4.00, yPanelTop: 7.62 }
  ];

  archSpecs.forEach((sp) => {
    const soffitShape = new THREE.Shape();
    soffitShape.moveTo(sp.cx + sp.rIn, sp.yStart);
    soffitShape.lineTo(sp.cx + sp.rOut, sp.yStart);
    soffitShape.lineTo(sp.cx + sp.rOut, sp.ySp);
    const segs = 32;
    for (let i = 1; i <= segs; i++) {
      const ang = (i / segs) * Math.PI;
      soffitShape.lineTo(sp.cx + sp.rOut * Math.cos(ang), sp.ySp + sp.rOut * Math.sin(ang));
    }
    soffitShape.lineTo(sp.cx - sp.rOut, sp.yStart);
    soffitShape.lineTo(sp.cx - sp.rIn, sp.yStart);
    for (let i = segs; i >= 0; i--) {
      const ang = (i / segs) * Math.PI;
      soffitShape.lineTo(sp.cx + sp.rIn * Math.cos(ang), sp.ySp + sp.rIn * Math.sin(ang));
    }
    soffitShape.closePath();

    const soffitGeo = new THREE.ExtrudeGeometry(soffitShape, { depth: wallD + 0.06, bevelEnabled: false });
    soffitGeo.translate(0, 0, -(wallD + 0.06) * 0.5);
    const soffitMesh = new THREE.Mesh(soffitGeo, mats.whiteSoffit);
    soffitMesh.castShadow = true; soffitMesh.receiveShadow = true;
    soffitMesh.userData = { info: `${infoBase}<br>子构件: ${sp.name}` };
    group.add(soffitMesh);
    // Subtle warm recessed uplight strip inside each arch soffit for night legibility
    const archStrip = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.08, wallD - 0.6), mats.soffitGlow);
    archStrip.position.set(sp.cx, sp.ySp + sp.rIn - 0.05, 0);
    archStrip.receiveShadow = true;
    group.add(archStrip);

    const rPan = sp.rOut + 0.01;
    const halfW = sp.rOut + 0.14;
    const panelShape = new THREE.Shape();
    panelShape.moveTo(sp.cx + rPan, sp.ySp);
    for (let i = 1; i <= segs; i++) {
      const ang = (i / segs) * Math.PI;
      panelShape.lineTo(sp.cx + rPan * Math.cos(ang), sp.ySp + rPan * Math.sin(ang));
    }
    panelShape.lineTo(sp.cx - halfW, sp.ySp);
    panelShape.lineTo(sp.cx - halfW, sp.yPanelTop);
    panelShape.lineTo(sp.cx + halfW, sp.yPanelTop);
    panelShape.lineTo(sp.cx + halfW, sp.ySp);
    panelShape.closePath();

    const panGeo = new THREE.ExtrudeGeometry(panelShape, { depth: 0.12, bevelEnabled: false });
    {
      const pos = panGeo.attributes.position, uv = panGeo.attributes.uv;
      const xMin = sp.cx - halfW, wSpan = halfW * 2;
      const yMin = sp.ySp, hSpan = sp.yPanelTop - sp.ySp;
      for (let i = 0; i < pos.count; i++) {
        uv.setXY(i, (pos.getX(i) - xMin) / wSpan, (pos.getY(i) - yMin) / hSpan);
      }
      uv.needsUpdate = true;
    }
    [-halfD - 0.09, halfD - 0.03].forEach((pz, sIdx) => {
      const pm = new THREE.Mesh(panGeo, mats.spandrelRelief);
      pm.position.z = pz;
      pm.castShadow = true; pm.receiveShadow = true;
      pm.userData = { info: `${infoBase}<br>子构件: ${sp.cx === 0 ? '中央主拱' : '侧副拱'}上方浅棕褐色祥云浮雕装饰板 (${sIdx === 0 ? '校内侧' : '校外侧'})` };
      group.add(pm);
    });
  });

  // 3.4 顶部连续红砂岩挑檐、两侧女儿墙、中跨「學大川四立國」匾额墙与5望柱+中央弧形宝顶
  addBox(-11.02, 11.02, 8.55, 8.78, -halfD - 0.14, halfD + 0.14, mats.redSandstoneDark, '牌坊顶部贯通红砂岩下额枋', 0.22);
  addBox(-11.16, 11.16, 8.78, 9.08, -halfD - 0.26, halfD + 0.26, mats.redSandstone, '牌坊顶部贯通红砂岩挑檐线脚', 0.22);

 [-1, 1].forEach((side) => {
    const xA = side < 0 ? -10.75 : 4.35;
    const xB = side < 0 ? -4.35  : 10.75;
    const wingLabel = side < 0 ? '左翼' : '右翼';
    addBox(xA, xB, 9.08, 9.96, -halfD + 0.12, halfD - 0.12, mats.redSandstone, `${wingLabel}红砂岩女儿墙主体`, 0.24);
    addBox(xA - 0.10, xB + 0.10, 9.96, 10.18, -halfD - 0.04, halfD + 0.04, mats.redSandstoneDark, `${wingLabel}女儿墙压顶挑檐`, 0.24);
    const bayW = (xB - xA - 0.60) / 5;
    for (let k = 0; k < 5; k++) {
      const bx0 = xA + 0.30 + k * bayW + 0.08;
      const bx1 = xA + 0.30 + (k + 1) * bayW - 0.08;
      addBox(bx0, bx1, 9.24, 9.80, -halfD + 0.04, halfD - 0.04, mats.redSandstoneDark, `${wingLabel}女儿墙内凹装饰壁龛 #${k + 1}`);
    }
  });

  addBox(-4.35, 4.35, 9.08, 10.95, -halfD + 0.06, halfD - 0.06, mats.redSandstone, '中跨高起红砂岩牌楼匾额墙', 0.22);
  addBox(-4.48, 4.48, 10.95, 11.18, -halfD - 0.10, halfD + 0.10, mats.redSandstoneDark, '中跨匾额墙顶部挑檐压顶', 0.22);
  addBox(-3.42, 3.42, 9.32, 10.72, -halfD - 0.04, halfD + 0.04, mats.redSandstoneDark, '「国立四川大学」匾额红砂岩外框', 0.25);

  const frontPlaque = new THREE.Mesh(new THREE.PlaneGeometry(6.40, 1.18), mats.plaqueSign);
  frontPlaque.position.set(0, 10.02, halfD + 0.075);
  frontPlaque.receiveShadow = true;
  frontPlaque.userData = { info: `${infoBase}<br>子构件: 正立面「學 大 川 四 立 國」古典横匾 (从右至左题字)` };
  const backPlaque = new THREE.Mesh(new THREE.PlaneGeometry(6.40, 1.18), mats.plaqueSign);
  backPlaque.position.set(0, 10.02, -halfD - 0.075);
  backPlaque.rotation.y = Math.PI;
  backPlaque.receiveShadow = true;
  backPlaque.userData = { info: `${infoBase}<br>子构件: 校内侧「學 大 川 四 立 國」古典横匾` };
  group.add(frontPlaque, backPlaque);

 [-10.60, 10.60].forEach((px, idx) => {
    const lbl = idx === 0 ? '左端外角古典望柱' : '右端外角古典望柱';
    addBox(px - 0.28, px + 0.28, 9.08, 10.42, -halfD - 0.02, halfD + 0.02, mats.redSandstone, lbl, 0.25);
   [-halfD + 0.30, halfD - 0.30].forEach((pz) => {
      addBox(px - 0.32, px + 0.32, 10.42, 10.65, pz - 0.32, pz + 0.32, mats.redSandstoneDark, `${lbl}仰莲柱头座`);
      const capCone = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.24, 0.34, 8), mats.redSandstone);
      capCone.position.set(px, 10.82, pz); capCone.castShadow = true; capCone.receiveShadow = true; group.add(capCone);
    });
  });

 [-4.10, 4.10].forEach((px, idx) => {
    const lbl = idx === 0 ? '中跨左侧高耸牌楼望柱' : '中跨右侧高耸牌楼望柱';
    addBox(px - 0.36, px + 0.36, 9.08, 11.30, -halfD - 0.08, halfD + 0.08, mats.redSandstone, lbl, 0.25);
    addBox(px - 0.20, px + 0.20, 9.25, 11.10, -halfD - 0.14, halfD + 0.14, mats.redSandstoneDark, `${lbl}竖向凹槽线脚`);
   [-halfD + 0.32, halfD - 0.32].forEach((pz) => {
      addBox(px - 0.40, px + 0.40, 11.30, 11.54, pz - 0.40, pz + 0.40, mats.redSandstoneDark, `${lbl}柱头压顶座`);
      const finial = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.28, 0.34, 8), mats.redSandstone);
      finial.position.set(px, 11.71, pz); finial.castShadow = true; finial.receiveShadow = true; group.add(finial);
    });
  });

  const crownShape = new THREE.Shape();
  crownShape.moveTo(-0.98, 11.18);
  crownShape.quadraticCurveTo(-0.58, 11.35, -0.52, 11.78);
  const cSegs = 20;
  for (let i = 0; i <= cSegs; i++) {
    const ang = Math.PI - (i / cSegs) * Math.PI;
    crownShape.lineTo(0.52 * Math.cos(ang), 11.78 + 0.47 * Math.sin(ang));
  }
  crownShape.quadraticCurveTo(0.58, 11.35, 0.98, 11.18);
  crownShape.closePath();
  const crownGeo = new THREE.ExtrudeGeometry(crownShape, { depth: wallD - 0.24, bevelEnabled: false });
  crownGeo.translate(0, 0, -(wallD - 0.24) * 0.5);
  const crownMesh = new THREE.Mesh(crownGeo, mats.redSandstone);
  crownMesh.castShadow = true; crownMesh.receiveShadow = true;
  crownMesh.userData = { info: `${infoBase}<br>子构件: 牌坊正中弧形钟罩状宝顶 (峰值 Y=12.25u)` };
  group.add(crownMesh);
  addBox(-0.28, 0.28, 11.30, 12.02, -halfD + 0.04, halfD - 0.04, mats.redSandstoneDark, '中央弧形宝顶竖向浮雕心板');

  // =========================================================================
  // 4. 组件二：两侧对称三角形截面校训景墙 (参考图2、图3 左右前景)
  // =========================================================================
  function buildTriangularMottoWall(cx, cz, length, rotYDeg, matFaceA, matFaceB, label) {
    const wg = new THREE.Group();
    wg.position.set(cx, elevY, cz);
    wg.rotation.y = THREE.MathUtils.degToRad(rotYDeg);

    const baseW = 1.48;
    const hBase = 0.28;
    const hPeak = 1.28;
    const halfL = length * 0.5;
    const capLen = 0.42;
    const bodyL = length - capLen * 2;

    const baseM = new THREE.Mesh(new THREE.BoxGeometry(length + 0.16, hBase, baseW + 0.14), mats.mottoRedBase);
    baseM.position.set(0, hBase * 0.5, 0);
    baseM.castShadow = true; baseM.receiveShadow = true;
    wg.add(baseM);

    const triShape = new THREE.Shape();
    triShape.moveTo(-baseW * 0.5, 0);
    triShape.lineTo(baseW * 0.5, 0);
    triShape.lineTo(0, hPeak - hBase);
    triShape.closePath();

    const capGeo = new THREE.ExtrudeGeometry(triShape, { depth: capLen, bevelEnabled: false });
    capGeo.rotateY(Math.PI * 0.5);
   [-halfL, halfL - capLen].forEach((xPos) => {
      const capM = new THREE.Mesh(capGeo, mats.mottoRedBase);
      capM.position.set(xPos, hBase, 0);
      capM.castShadow = true; capM.receiveShadow = true;
      wg.add(capM);
    });

    const endTriGeo = new THREE.ShapeGeometry(triShape);
    {
      const pos = endTriGeo.attributes.position, uv = endTriGeo.attributes.uv;
      for (let i = 0; i < pos.count; i++) {
        uv.setXY(i, (pos.getX(i) + baseW * 0.5) / baseW, pos.getY(i) / (hPeak - hBase));
      }
      uv.needsUpdate = true;
    }
    const endCapL = new THREE.Mesh(endTriGeo, mats.mottoEndCap);
    endCapL.position.set(-halfL - 0.01, hBase, 0);
    endCapL.rotation.y = -Math.PI * 0.5;
    endCapL.receiveShadow = true;
    const endCapR = new THREE.Mesh(endTriGeo, mats.mottoEndCap);
    endCapR.position.set(halfL + 0.01, hBase, 0);
    endCapR.rotation.y = Math.PI * 0.5;
    endCapR.receiveShadow = true;
    wg.add(endCapL, endCapR);

    const bodyGeo = new THREE.ExtrudeGeometry(triShape, { depth: bodyL, bevelEnabled: false });
    bodyGeo.rotateY(Math.PI * 0.5);
    const bodyM = new THREE.Mesh(bodyGeo, mats.balustradeWhite);
    bodyM.position.set(-bodyL * 0.5, hBase, 0);
    bodyM.castShadow = true; bodyM.receiveShadow = true;
    wg.add(bodyM);

    const slopeH = Math.hypot(baseW * 0.5, hPeak - hBase);
    const tiltAng = Math.atan2(baseW * 0.5, hPeak - hBase);
    const zMid = baseW * 0.25 + 0.012;
    const yMid = hBase + (hPeak - hBase) * 0.5;

    const faceFront = new THREE.Mesh(new THREE.PlaneGeometry(bodyL - 0.08, slopeH - 0.06), matFaceA);
    faceFront.position.set(0, yMid, zMid);
    faceFront.rotation.x = -tiltAng;

    faceFront.receiveShadow = true;

    const faceBack = new THREE.Mesh(new THREE.PlaneGeometry(bodyL - 0.08, slopeH - 0.06), matFaceB);
    faceBack.position.set(0, yMid, -zMid);
    faceBack.rotation.y = Math.PI;
    faceBack.rotation.x = -tiltAng;
    faceBack.receiveShadow = true;

    wg.add(faceFront, faceBack);
    wg.traverse((ch) => {
      if (ch.isMesh) ch.userData = { info: `${infoBase}<br>子构件: ${label}` };
    });
    group.add(wg);
  }

  // 在东门前广场与门后内侧广场两侧对称排布 4 座三角形截面校训景墙 (完全位于外环路内侧净空内)
  buildTriangularMottoWall(-11.0,  7.8, 5.2,  8.0, mats.mottoLeftB,  mats.mottoLeftA,  '西侧前景三角形截面校训景墙（「嚴謹 勤奮」/「海納百川」）');
  buildTriangularMottoWall( 11.0,  7.8, 5.2, -8.0, mats.mottoRightA, mats.mottoRightB, '东侧前景三角形截面校训景墙（「求是 創新」/「壁立千仞」）');
  buildTriangularMottoWall(-10.8, -9.8, 5.4, -6.0, mats.mottoLeftA,  mats.mottoLeftB,  '门后西侧三角形截面校训景墙（「海納百川，有容乃大」）');
  buildTriangularMottoWall( 10.8, -9.8, 5.4,  6.0, mats.mottoRightB, mats.mottoRightA, '门后东侧三角形截面校训景墙（「壁立千仞，無欲則剛」）');

  // =========================================================================
  // 5. 组件四：银杏树阵绿化 (圆形草皮树池 + 白色涂白树干基底 + 高大黄绿银杏树冠)
  // =========================================================================
  const ginkgoList = [];
  // (a) 东门外侧前景广场对称银杏树阵 (严格控制在外环路内侧边界内)
 [5.4, 9.6].forEach((gz, idx) => {
    ginkgoList.push({ x: -7.2,  z: gz, h: 6.8 + (idx % 2) * 0.4, r: 1.60, gold: idx === 1 });
    ginkgoList.push({ x: -13.8, z: gz, h: 7.0 - (idx % 2) * 0.3, r: 1.68, gold: idx !== 1 });
    ginkgoList.push({ x:  7.2,  z: gz, h: 6.8 + (idx % 2) * 0.4, r: 1.60, gold: idx === 1 });
    ginkgoList.push({ x:  13.8, z: gz, h: 7.0 - (idx % 2) * 0.3, r: 1.68, gold: idx !== 1 });
  });
  // 东侧迎宾广场因斜向路缘空间更宽，补植前排两株迎宾银杏
  ginkgoList.push({ x: 7.2,  z: 14.2, h: 6.9, r: 1.62, gold: false });
  ginkgoList.push({ x: 13.8, z: 14.2, h: 7.1, r: 1.70, gold: true });

  // (b) 门后中轴线镜面水渠两侧对称双排银杏林荫大道 (共 24 株，仅独立模式启用)
  if (includeCanal) {
  for (let gz = -14.0; gz >= -62.0; gz -= 9.6) {
    const isGold = Math.abs(Math.round(gz)) % 2 === 1;
    ginkgoList.push({ x: -6.4,  z: gz, h: 6.4, r: 1.52, gold: isGold });
    ginkgoList.push({ x: -12.6, z: gz, h: 6.8, r: 1.62, gold: !isGold });
    ginkgoList.push({ x:  6.4,  z: gz, h: 6.4, r: 1.52, gold: isGold });
    ginkgoList.push({ x:  12.6, z: gz, h: 6.8, r: 1.62, gold: !isGold });
  }
  }

  addInst(ginkgoList, new THREE.CylinderGeometry(0.95, 1.12, 0.14, 14), mats.treeLawn, (t, d) => {
    d.position.set(t.x, elevY + 0.05, t.z); d.rotation.set(0, 0, 0); d.scale.set(1, 1, 1);
  }, `东门广场与水渠大道圆形草皮树池 (${ginkgoList.length} 座)`);

  addInst(ginkgoList, new THREE.CylinderGeometry(0.14, 0.21, 1.30, 7), mats.trunkWhitewash, (t, d) => {
    d.position.set(t.x, elevY + 0.65, t.z); d.rotation.set(0, 0, 0); d.scale.set(1, 1, 1);
  }, `银杏乔木白色涂白树干基底 (${ginkgoList.length} 株)`);

  addInst(ginkgoList, new THREE.CylinderGeometry(0.08, 0.14, 1.0, 7), mats.trunkBrown, (t, d) => {
    const upperH = t.h * 0.62 - 1.25;
    d.position.set(t.x, elevY + 1.25 + upperH * 0.5, t.z);
    d.rotation.set(0, 0, 0);
    d.scale.set(1, upperH, 1);
  }, `银杏乔木上段树干 (${ginkgoList.length} 株)`);

  const buildGinkgoCanopy = (subArr, mat, label) => {
    if (!subArr.length) return;
    const im = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), mat, subArr.length * 3);
    im.castShadow = true; im.receiveShadow = true;
    subArr.forEach((t, i) => {
      dummy.position.set(t.x, elevY + t.h * 0.56, t.z);
      dummy.rotation.set(0.08, i * 1.1, 0);
      dummy.scale.set(t.r, t.h * 0.24, t.r);
      dummy.updateMatrix();
      im.setMatrixAt(i * 3, dummy.matrix);

      dummy.position.set(t.x + 0.14, elevY + t.h * 0.76, t.z - 0.12);
      dummy.rotation.set(-0.06, i * 1.7 + 0.5, 0);
      dummy.scale.set(t.r * 0.80, t.h * 0.22, t.r * 0.80);
      dummy.updateMatrix();
      im.setMatrixAt(i * 3 + 1, dummy.matrix);

      dummy.position.set(t.x - 0.10, elevY + t.h * 0.92, t.z + 0.08);
      dummy.scale.set(t.r * 0.56, t.h * 0.18, t.r * 0.56);
      dummy.updateMatrix();
      im.setMatrixAt(i * 3 + 2, dummy.matrix);
    });
    im.instanceMatrix.needsUpdate = true;
    im.userData = { info: `${infoBase}<br>子构件: ${label}` };
    group.add(im);
  };
  buildGinkgoCanopy(ginkgoList.filter(t => !t.gold), mats.ginkgoGreenGold, '东门广场高大翠绿金黄银杏树冠阵列');
  buildGinkgoCanopy(ginkgoList.filter(t => t.gold),  mats.ginkgoAutumnGold, '东门广场高大金秋明黄银杏树冠阵列');

  const avenueLamps = [];
  for (let lz = -10.0; lz >= -60.0; lz -= 12.5) {
    avenueLamps.push({ x: -9.4, z: lz }, { x: 9.4, z: lz });
  }
  addInst(avenueLamps, new THREE.CylinderGeometry(0.11, 0.14, 0.24, 8), mats.graniteFoot, (l, d) => {
    d.position.set(l.x, elevY + 0.12, l.z); d.rotation.set(0, 0, 0); d.scale.set(1, 1, 1);
  });
  addInst(avenueLamps, new THREE.CylinderGeometry(0.045, 0.075, 4.2, 8), mats.lampPole, (l, d) => {
    d.position.set(l.x, elevY + 2.1, l.z); d.rotation.set(0, 0, 0); d.scale.set(1, 1, 1);
  }, `东门中轴大道银白高杆路灯阵列 (${avenueLamps.length} 盏)`);
  addInst(avenueLamps, new THREE.SphereGeometry(0.18, 10, 8), mats.lampGlow, (l, d) => {
    d.position.set(l.x, elevY + 4.28, l.z); d.rotation.set(0, 0, 0); d.scale.set(1, 1, 1);
  });

  return group;
}