const BAISHI_BRIDGE_CONFIG = {
  id: "S_BAISHI",
  name: "白石桥 (Baishi Bridge)",
  replacesRoadName: "白石桥 (Baishi Bridge)",
  start: [116.30, -117.40],
  end: [142.37, -63.36],
  totalWidth: 11.0,
  carriagewayWidth: 6.20,
  curbWidth: 0.18,
  sidewalkWidth: 1.82,
  railPlinthWidth: 0.40,
  waterY: -0.50,
  bedY: -1.65,
  roadY: 0.105,
  crownDeckY: 2.38,
  archEndDeckY: 1.44,
  archEndS: 19.60,
  mainArchHalfSpan: 11.75,
  mainArchSpringY: -0.54,
  mainArchCrownInY: 1.68,
  mainArchRingThick: 0.34,
  smallArchRadius: 0.88,
  spandrelArchS: 10.10,
  openArchCentersS: [13.38, 15.78, 18.18]
};

function buildBaishiBridgeLOD2(bridgeConfig) {
  const cfg = Object.assign({}, BAISHI_BRIDGE_CONFIG, bridgeConfig || {});
  const group = new THREE.Group();
  group.name = "BaishiBridge_LOD3";

  const sx = cfg.start[0], sz = cfg.start[1];
  const ex = cfg.end[0], ez = cfg.end[1];
  const dx = ex - sx, dz = ez - sz;
  const L = Math.hypot(dx, dz);
  const halfL = L * 0.5;
  const midX = (sx + ex) * 0.5, midZ = (sz + ez) * 0.5;
  const rotY = Math.atan2(-dz, dx);

  group.position.set(midX, 0, midZ);
  group.rotation.y = rotY;

  const W = cfg.totalWidth;
  const halfW = W * 0.5;
  const waterY = cfg.waterY;
  const bedY = cfg.bedY;
  const roadY = cfg.roadY;
  const yCrown = cfg.crownDeckY;
  const yArchEnd = cfg.archEndDeckY;
  const sArchEnd = cfg.archEndS;

  const kPara = (yCrown - yArchEnd) / (sArchEnd * sArchEnd);
  const mArchEnd = -2.0 * kPara * sArchEnd;
  const dRamp = halfL - sArchEnd;

  const deckY = (s) => {
    const x = Math.abs(s);
    if (x <= sArchEnd) return yCrown - kPara * x * x;
    if (x >= halfL) return roadY;
    const t = (x - sArchEnd) / dRamp;
    const t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * yArchEnd + (t3 - 2 * t2 + t) * (mArchEnd * dRamp) + (-2 * t3 + 3 * t2) * roadY;
  };

  const deckSlope = (s) => {
    const eps = 0.04;
    return (deckY(s + eps) - deckY(s - eps)) / (2 * eps);
  };

  const sSpring = cfg.mainArchHalfSpan;
  const ySpring = cfg.mainArchSpringY;
  const yMainIn = cfg.mainArchCrownInY;
  const fRise = yMainIn - ySpring;
  const R_in = (sSpring * sSpring + fRise * fRise) / (2.0 * fRise);
  const ycArch = yMainIn - R_in;
  const R_ex = R_in + cfg.mainArchRingThick;

  const mainInY = (s) => ycArch + Math.sqrt(Math.max(0, R_in * R_in - s * s));
  const mainExY = (s) => ycArch + Math.sqrt(Math.max(0, R_ex * R_ex - s * s));

  const rSmall = cfg.smallArchRadius;
  const spandrelS = cfg.spandrelArchS;
  const openCenters = cfg.openArchCentersS;

  const infoBase = `<strong>【核心地标 LOD3】${cfg.name}</strong><br>跨度: ${L.toFixed(1)}u (~${(L * 1.8).toFixed(0)}m) × 宽 ${W.toFixed(1)}u | “4+1+4”敞肩坦拱(主跨 ${(sSpring * 2).toFixed(1)}u) + 三幅桥面 + 圆柱头白石栏杆 + 单臂高杆路灯`;

  // === 1. Shared 1K PBR 材质 ===
  const pbrConc = window.SCU_PBR ? window.SCU_PBR.getPBRSet("arch_concrete", 2, 2) : null;
  const pbrStone = window.SCU_PBR ? window.SCU_PBR.getPBRSet("stone_walkway", 2, 2) : null;
  const pbrAsph = window.SCU_PBR ? window.SCU_PBR.getPBRSet("asphalt_road", 4, 2) : null;
  const pbrBrick = window.SCU_PBR ? window.SCU_PBR.getPBRSet("scu_brick", 2, 1) : null;

  const mats = {
    bridgeBody: new THREE.MeshStandardMaterial(pbrConc ? { map: pbrConc.map, normalMap: pbrConc.normalMap, normalScale: new THREE.Vector2(0.88, 0.88), roughnessMap: pbrConc.roughnessMap, aoMap: pbrConc.aoMap, aoMapIntensity: 0.50, color: 0xbcb8b0, roughness: 1.0, metalness: 0.04, envMapIntensity: 1.24 } : { color: 0xb8b4ac, roughness: 0.86, metalness: 0.04 }),
    archRing: new THREE.MeshStandardMaterial(pbrConc ? { map: pbrConc.map, normalMap: pbrConc.normalMap, normalScale: new THREE.Vector2(0.80, 0.80), roughnessMap: pbrConc.roughnessMap, aoMap: pbrConc.aoMap, aoMapIntensity: 0.48, color: 0x9c9890, roughness: 1.0, metalness: 0.05, envMapIntensity: 1.22 } : { color: 0x928e86, roughness: 0.78, metalness: 0.05 }),
    archTrim: new THREE.MeshStandardMaterial(pbrConc ? { map: pbrConc.map, normalMap: pbrConc.normalMap, normalScale: new THREE.Vector2(0.70, 0.70), roughnessMap: pbrConc.roughnessMap, color: 0xc2bdb3, roughness: 1.0, metalness: 0.05, envMapIntensity: 1.24 } : { color: 0xbab5ab, roughness: 0.74, metalness: 0.05 }),
    pierFoot: new THREE.MeshStandardMaterial(pbrConc ? { map: pbrConc.map, normalMap: pbrConc.normalMap, normalScale: new THREE.Vector2(0.95, 0.95), roughnessMap: pbrConc.roughnessMap, aoMap: pbrConc.aoMap, aoMapIntensity: 0.55, color: 0x56534e, roughness: 1.0, metalness: 0.04, envMapIntensity: 1.18 } : { color: 0x484542, roughness: 0.92, metalness: 0.04 }),
    corniceWhite: new THREE.MeshStandardMaterial(pbrConc ? { map: pbrConc.map, normalMap: pbrConc.normalMap, normalScale: new THREE.Vector2(0.65, 0.65), roughnessMap: pbrConc.roughnessMap, color: 0xcfcac0, roughness: 1.0, metalness: 0.04, envMapIntensity: 1.26 } : { color: 0xcbc6bc, roughness: 0.72, metalness: 0.04 }),
    asphalt: new THREE.MeshStandardMaterial(pbrAsph ? { map: pbrAsph.map, normalMap: pbrAsph.normalMap, normalScale: new THREE.Vector2(0.95, 0.95), roughnessMap: pbrAsph.roughnessMap, aoMap: pbrAsph.aoMap, aoMapIntensity: 0.60, color: 0x585c60, roughness: 1.0, metalness: 0.03, envMapIntensity: 1.10 } : { color: 0x383c42, roughness: 0.88, metalness: 0.03 }),
    curbGrey: new THREE.MeshStandardMaterial(pbrConc ? { map: pbrConc.map, normalMap: pbrConc.normalMap, normalScale: new THREE.Vector2(0.75, 0.75), roughnessMap: pbrConc.roughnessMap, color: 0x8e8a82, roughness: 1.0, metalness: 0.04, envMapIntensity: 1.18 } : { color: 0x827e76, roughness: 0.82, metalness: 0.04 }),
    sidewalkBrick: new THREE.MeshStandardMaterial(pbrStone ? { map: pbrStone.map, normalMap: pbrStone.normalMap, normalScale: new THREE.Vector2(0.90, 0.90), roughnessMap: pbrStone.roughnessMap, aoMap: pbrStone.aoMap, aoMapIntensity: 0.55, color: 0xb6a496, roughness: 1.0, metalness: 0.03, envMapIntensity: 1.15 } : { color: 0x8e634d, roughness: 0.86, metalness: 0.03 }),
    railStone: new THREE.MeshStandardMaterial(pbrConc ? { map: pbrConc.map, normalMap: pbrConc.normalMap, normalScale: new THREE.Vector2(0.65, 0.65), roughnessMap: pbrConc.roughnessMap, color: 0xcfcac0, roughness: 1.0, metalness: 0.04, envMapIntensity: 1.26 } : { color: 0xcbc6bc, roughness: 0.74, metalness: 0.04 }),
    railRelief: new THREE.MeshStandardMaterial(pbrConc ? { map: pbrConc.map, normalMap: pbrConc.normalMap, normalScale: new THREE.Vector2(0.72, 0.72), roughnessMap: pbrConc.roughnessMap, color: 0xc4beb4, roughness: 1.0, metalness: 0.04, envMapIntensity: 1.24 } : { color: 0xbeb8ae, roughness: 0.74, metalness: 0.04 }),
    lampPole: new THREE.MeshStandardMaterial({ color: 0xa4aaaf, roughness: 0.36, metalness: 0.74 }),
    lampHead: new THREE.MeshStandardMaterial({ color: 0x353b42, roughness: 0.40, metalness: 0.74 }),
    lampGlow: new THREE.MeshStandardMaterial({ color: 0xdcd4c4, emissive: 0xffd084, emissiveIntensity: 0.08, roughness: 0.24 }),
    shorePost: new THREE.MeshStandardMaterial(pbrBrick ? { map: pbrBrick.map, normalMap: pbrBrick.normalMap, normalScale: new THREE.Vector2(0.95, 0.95), roughnessMap: pbrBrick.roughnessMap, aoMap: pbrBrick.aoMap, aoMapIntensity: 0.55, color: 0x9c7b6a, roughness: 1.0, metalness: 0.04, envMapIntensity: 1.18 } : { color: 0x6a4a3b, roughness: 0.88, metalness: 0.04 }),
    chainBlack: new THREE.MeshStandardMaterial({ color: 0x22262a, roughness: 0.48, metalness: 0.78 }),
    hedge: new THREE.MeshStandardMaterial({ color: 0x35502d, roughness: 0.92 }),
    grassSlope: new THREE.MeshStandardMaterial({ color: 0x45633f, roughness: 0.94 }),
    trunk: new THREE.MeshStandardMaterial({ color: 0x524234, roughness: 0.90 }),
    willow: new THREE.MeshStandardMaterial({ color: 0x4d6b41, roughness: 0.86 })
  };
  mats.lampGlow.userData.isLampGlobe = true;

  const dummy = new THREE.Object3D();

  const addMesh = (geo, mat, label, x, y, z) => {
    const m = new THREE.Mesh(geo, mat);
    if (x !== undefined) m.position.set(x, y, z);
    m.castShadow = true; m.receiveShadow = true;
    m.userData = { info: label ? `${infoBase}<br>子构件: ${label}` : infoBase };
    group.add(m);
    return m;
  };

  const addInst = (arr, geo, mat, setter, label) => {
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
  };

  // === 2. 组件一：“4+1+4”腹拱式主桥身（精确 2D 镂空挤压 + 立体拱券饰带） ===
  const bodyWidth = W - 0.56; // 10.44u 桥身主体，两侧挑檐略宽于桥身
  const bodyShape = new THREE.Shape();
  bodyShape.moveTo(-halfL, bedY);

  // 左侧外侧 3 个直落式半圆小拱洞（由外向内：#1, #2, #3）
  [-openCenters[2], -openCenters[1], -openCenters[0]].forEach((sc) => {
    const ySemi = deckY(sc) - 0.36 - rSmall;
    bodyShape.lineTo(sc - rSmall, bedY);
    for (let i = 0; i <= 16; i++) {
      const ang = Math.PI - (i / 16) * Math.PI;
      bodyShape.lineTo(sc + rSmall * Math.cos(ang), ySemi + rSmall * Math.sin(ang));
    }
    bodyShape.lineTo(sc + rSmall, bedY);
  });

  // 左侧主拱拱座墩底 -> 中央大跨度坦拱内缘圆弧 -> 右侧主拱拱座墩底
  bodyShape.lineTo(-sSpring, bedY);
  for (let i = 0; i <= 44; i++) {
    const s = -sSpring + (2.0 * sSpring) * (i / 44);
    bodyShape.lineTo(s, mainInY(s));
  }
  bodyShape.lineTo(sSpring, bedY);

  // 右侧外侧 3 个直落式半圆小拱洞（由内向外：#3, #2, #1）
  [openCenters[0], openCenters[1], openCenters[2]].forEach((sc) => {
    const ySemi = deckY(sc) - 0.36 - rSmall;
    bodyShape.lineTo(sc - rSmall, bedY);
    for (let i = 0; i <= 16; i++) {
      const ang = Math.PI - (i / 16) * Math.PI;
      bodyShape.lineTo(sc + rSmall * Math.cos(ang), ySemi + rSmall * Math.sin(ang));
    }
    bodyShape.lineTo(sc + rSmall, bedY);
  });

  bodyShape.lineTo(halfL, bedY);
  // 桥身顶部沿 deckY(s) - 0.14 回闭合
  for (let i = 0; i <= 64; i++) {
    const s = halfL - (2.0 * halfL) * (i / 64);
    bodyShape.lineTo(s, deckY(s) - 0.14);
  }
  bodyShape.closePath();

  // 左右对称第 4 个敞肩腹拱孔（骑跨主拱拱背，严格 CW 孔洞）
  [-spandrelS, spandrelS].forEach((sc) => {
    const ySemi = deckY(sc) - 0.36 - rSmall;
    const hole = new THREE.Path();
    for (let i = 0; i <= 16; i++) {
      const ang = Math.PI - (i / 16) * Math.PI;
      const hx = sc + rSmall * Math.cos(ang);
      const hy = ySemi + rSmall * Math.sin(ang);
      if (i === 0) hole.moveTo(hx, hy); else hole.lineTo(hx, hy);
    }
    for (let i = 0; i <= 16; i++) {
      const s = (sc + rSmall) - (2.0 * rSmall) * (i / 16);
      hole.lineTo(s, mainExY(s) + 0.06);
    }
    hole.closePath();
    bodyShape.holes.push(hole);
  });

  const bodyGeo = new THREE.ExtrudeGeometry(bodyShape, { depth: bodyWidth, bevelEnabled: false, curveSegments: 1 });
  bodyGeo.translate(0, 0, -bodyWidth * 0.5);
  // 归一化 UV 以避免大尺度拉伸
  {
    const uv = bodyGeo.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 0.16, uv.getY(i) * 0.16);
    uv.needsUpdate = true;
  }
  addMesh(bodyGeo, mats.bridgeBody, '“4+1+4”深灰石材腹拱式主桥身');

  // 立体凸出中央主拱双面石材拱圈饰带（Arch Ring）
  const mainRingShape = new THREE.Shape();
  for (let i = 0; i <= 44; i++) {
    const s = -sSpring + (2.0 * sSpring) * (i / 44);
    const y = mainInY(s) - 0.02;
    if (i === 0) mainRingShape.moveTo(s, y); else mainRingShape.lineTo(s, y);
  }
  for (let i = 44; i >= 0; i--) {
    const s = -sSpring + (2.0 * sSpring) * (i / 44);
    mainRingShape.lineTo(s, mainExY(s) + 0.02);
  }
  mainRingShape.closePath();
  const mainRingGeo = new THREE.ExtrudeGeometry(mainRingShape, { depth: bodyWidth + 0.28, bevelEnabled: false });
  mainRingGeo.translate(0, 0, -(bodyWidth + 0.28) * 0.5);
  addMesh(mainRingGeo, mats.archRing, '中央大跨度坦拱立体凸出主拱圈');

  // 8 个小拱洞的半圆形浅灰白石材拱券线脚（InstancedMesh 沿左右两侧立面批量布置）
  const smallTrimShape = new THREE.Shape();
  const rTrimIn = rSmall - 0.01, rTrimOut = rSmall + 0.15;
  for (let i = 0; i <= 16; i++) {
    const a = Math.PI - (i / 16) * Math.PI;
    const x = rTrimOut * Math.cos(a), y = rTrimOut * Math.sin(a);
    if (i === 0) smallTrimShape.moveTo(x, y); else smallTrimShape.lineTo(x, y);
  }
  for (let i = 16; i >= 0; i--) {
    const a = Math.PI - (i / 16) * Math.PI;
    smallTrimShape.lineTo(rTrimIn * Math.cos(a), rTrimIn * Math.sin(a));
  }
  smallTrimShape.closePath();
  const smallTrimGeo = new THREE.ExtrudeGeometry(smallTrimShape, { depth: 0.18, bevelEnabled: false });
  smallTrimGeo.translate(0, 0, -0.09);

  const smallArchList = [];
  [-1, 1].forEach((sgn) => {
    [spandrelS, ...openCenters].forEach((scAbs) => {
      const sc = sgn * scAbs;
      const ySemi = deckY(sc) - 0.36 - rSmall;
      [-1, 1].forEach((side) => {
        smallArchList.push({ x: sc, y: ySemi, z: side * (bodyWidth * 0.5 + 0.04) });
      });
    });
  });
  addInst(smallArchList, smallTrimGeo, mats.archTrim, (it, d) => {
    d.position.set(it.x, it.y, it.z); d.rotation.set(0, 0, 0); d.scale.set(1, 1, 1);
  }, '两侧8个半圆小拱洞石材拱券线脚 (16 处)');

  // Carved keystone blocks on central arch crown + 8 small arch crowns (single InstancedMesh)
  const keystones = [
    { x: 0, y: (mainInY(0) + mainExY(0)) * 0.5 + 0.02, z: -(bodyWidth * 0.5 + 0.14), w: 0.52, h: 0.54, d: 0.22 },
    { x: 0, y: (mainInY(0) + mainExY(0)) * 0.5 + 0.02, z:  (bodyWidth * 0.5 + 0.14), w: 0.52, h: 0.54, d: 0.22 }
  ];
  smallArchList.forEach(it => {
    keystones.push({ x: it.x, y: it.y + rSmall + 0.09, z: it.z + Math.sign(it.z) * 0.05, w: 0.26, h: 0.28, d: 0.16 });
  });
  addInst(keystones, new THREE.BoxGeometry(1, 1, 1), mats.corniceWhite, (k, d) => {
    d.position.set(k.x, k.y, k.z); d.rotation.set(0, 0, 0); d.scale.set(k.w, k.h, k.d);
  }, '主副拱券顶拱心石');

  // 桥墩起拱线横向墩帽线脚 + 水下扩大基础承台（InstancedMesh）
  const pierCenters = [];
  [-1, 1].forEach((sgn) => {
    // 主拱拱座墩 [11.75, 12.50] 中心 12.125
    pierCenters.push({ s: sgn * 12.125, w: 0.88, yCap: deckY(12.125) - 0.36 - rSmall });
    // #3-#2 间墩中心 14.58
    pierCenters.push({ s: sgn * 14.58, w: 0.76, yCap: deckY(14.58) - 0.36 - rSmall });
    // #2-#1 间墩中心 16.98
    pierCenters.push({ s: sgn * 16.98, w: 0.76, yCap: deckY(16.98) - 0.36 - rSmall });
    // 外桥台缘墩 19.38
    pierCenters.push({ s: sgn * 19.38, w: 0.82, yCap: deckY(19.38) - 0.36 - rSmall });
  });
  addInst(pierCenters, new THREE.BoxGeometry(1, 0.14, bodyWidth + 0.24), mats.archTrim, (p, d) => {
    d.position.set(p.s, p.yCap - 0.04, 0); d.rotation.set(0, 0, 0); d.scale.set(p.w, 1, 1);
  }, '引桥小拱桥墩横向墩帽线脚 (8 座)');
  addInst(pierCenters, new THREE.BoxGeometry(1, 0.90, bodyWidth + 0.52), mats.pierFoot, (p, d) => {
    d.position.set(p.s, bedY + 0.45, 0); d.rotation.set(0, 0, 0); d.scale.set(p.w + 0.28, 1, 1);
  }, '水下河床桥墩扩大基础承台 (8 座)');

  // === 3. 组件二：三幅式微拱桥面横断面（64 段连续贴合纵坡曲线） ===
  const buildCamberStrip = (z0, z1, yOffTop, thick, segs, uTile, vTile) => {
    const zLen = z1 - z0, zMid = (z0 + z1) * 0.5;
    const geo = new THREE.BoxGeometry(L, thick, zLen, segs, 1, 1);
    const pos = geo.attributes.position, uv = geo.attributes.uv, nm = geo.attributes.normal;
    for (let i = 0; i < pos.count; i++) {
      const s = pos.getX(i);
      const dy = deckY(s) + yOffTop - thick * 0.5;
      pos.setY(i, pos.getY(i) + dy);
      pos.setZ(i, pos.getZ(i) + zMid);
      if (uTile) {
        if (Math.abs(nm.getY(i)) > 0.5) {
          uv.setXY(i, ((s + halfL) / L) * uTile, uv.getY(i) * (vTile || 1));
        } else {
          uv.setXY(i, ((s + halfL) / L) * uTile, uv.getY(i) * 0.4);
        }
      }
    }
    pos.needsUpdate = true; uv.needsUpdate = true;
    geo.computeVertexNormals();
    return geo;
  };

  const hCar = cfg.carriagewayWidth * 0.5; // 3.10
  const zCurbOut = hCar + cfg.curbWidth;   // 3.28
  const zWalkOut = zCurbOut + cfg.sidewalkWidth; // 5.10
  const zRailOut = halfW;                  // 5.50

  // 中央沥青车行道（带白色中心虚实标线与边线）
  addMesh(buildCamberStrip(-hCar, hCar, 0.0, 0.20, 64, 14, 1), mats.asphalt, '中央深灰沥青车行道（带白标线）');

  // 两侧路缘石 + 砖红色方砖人行道 + 白色花岗岩栏杆基座 + 悬挑白石压顶线脚
  [-1, 1].forEach((side) => {
    const sideName = side < 0 ? '北侧' : '南侧';
    const za = side < 0 ? -zCurbOut : hCar, zb = side < 0 ? -hCar : zCurbOut;
    // Slight +0.03 reveal over sidewalk brick to avoid coplanar side flicker and sharpen shadow line
    addMesh(buildCamberStrip(za, zb, 0.13, 0.28, 64, 0, 0), mats.curbGrey, `${sideName}花岗岩路缘石`);

    const wa = side < 0 ? -zWalkOut : zCurbOut, wb = side < 0 ? -zCurbOut : zWalkOut;
    addMesh(buildCamberStrip(wa, wb, 0.10, 0.26, 64, 34, 2.2), mats.sidewalkBrick, `${sideName}暖褐砖红色方砖人行步道`);

    const pa = side < 0 ? -zRailOut : zWalkOut, pb = side < 0 ? -zWalkOut : zRailOut;
    addMesh(buildCamberStrip(pa, pb, 0.22, 0.34, 64, 16, 1), mats.corniceWhite, `${sideName}白色花岗岩栏杆基座条石`);

    // 外挑白色花岗岩檐口压顶线条（图1/图3 深灰桥身顶部的醒目白线）
    const ca = side < 0 ? -(halfW + 0.14) : (bodyWidth * 0.5 - 0.15);
    const cb = side < 0 ? -(bodyWidth * 0.5 - 0.15) : (halfW + 0.14);
    addMesh(buildCamberStrip(ca, cb, -0.02, 0.18, 64, 18, 1), mats.corniceWhite, `${sideName}白色花岗岩悬挑压顶线脚`);
  });

  // === 4. 组件三：白色中式石栏杆与粗壮圆柱形望柱阵列（InstancedMesh） ===
  const zRailCenter = zWalkOut + cfg.railPlinthWidth * 0.5; // 5.30
  const nBays = 40;
  const sRailStart = -halfL + 0.40, sRailEnd = halfL - 0.40;
  const bayLen = (sRailEnd - sRailStart) / nBays; // ~1.48u

  const posts = [];
  const railSpans = [];
  const blockSpacers = [];

  [-1, 1].forEach((side) => {
    const zr = side * zRailCenter;
    for (let i = 0; i <= nBays; i++) {
      const s = sRailStart + i * bayLen;
      posts.push({ s, yBase: deckY(s) + 0.22, z: zr });
      if (i < nBays) {
        const s0 = s, s1 = s + bayLen;
        const y0 = deckY(s0) + 0.22, y1 = deckY(s1) + 0.22;
        const sm = (s0 + s1) * 0.5, ym = (y0 + y1) * 0.5;
        const ds = s1 - s0, dy = y1 - y0;
        const spanLen = Math.hypot(ds, dy);
        const pitch = Math.atan2(dy, ds);
        railSpans.push({ s: sm, yBase: ym, z: zr, len: spanLen - 0.18, pitch });
        // 上扶手与中栏板之间镂空隙的两个短方垫块（图2近景特征）
        [-0.36, 0.36].forEach((off) => {
          const sxp = sm + off * ds;
          blockSpacers.push({ s: sxp, yBase: deckY(sxp) + 0.22, z: zr, pitch });
        });
      }
    }
  });

  // 方形石立柱
  addInst(posts, new THREE.BoxGeometry(0.22, 0.52, 0.22), mats.railStone, (p, d) => {
    d.position.set(p.s, p.yBase + 0.26, p.z); d.rotation.set(0, 0, 0); d.scale.set(1, 1, 1);
  }, `白色花岗岩方形栏杆主立柱 (${posts.length} 根)`);
  // 方柱顶微挑方形小座
  addInst(posts, new THREE.BoxGeometry(0.26, 0.05, 0.26), mats.railStone, (p, d) => {
    d.position.set(p.s, p.yBase + 0.545, p.z); d.rotation.set(0, 0, 0); d.scale.set(1, 1, 1);
  });
  // 标志性粗壮平顶圆柱形望柱头（图2右侧前景）
  addInst(posts, new THREE.CylinderGeometry(0.095, 0.098, 0.20, 14), mats.railStone, (p, d) => {
    d.position.set(p.s, p.yBase + 0.67, p.z); d.rotation.set(0, 0, 0); d.scale.set(1, 1, 1);
  }, `标志性粗壮圆柱形石望柱头 (${posts.length} 座)`);

  // 上扶手横梁（寻杖）
  addInst(railSpans, new THREE.BoxGeometry(1, 0.11, 0.16), mats.railStone, (r, d) => {
    d.position.set(r.s, r.yBase + 0.44, r.z); d.rotation.set(0, 0, r.pitch); d.scale.set(r.len, 1, 1);
  }, `白色中式石栏杆连续扶手与栏板 (${railSpans.length} 跨)`);
  // 下横梁（地袱）
  addInst(railSpans, new THREE.BoxGeometry(1, 0.09, 0.15), mats.railStone, (r, d) => {
    d.position.set(r.s, r.yBase + 0.05, r.z); d.rotation.set(0, 0, r.pitch); d.scale.set(r.len, 1, 1);
  });
  // 中间主体石栏板
  addInst(railSpans, new THREE.BoxGeometry(1, 0.24, 0.09), mats.railStone, (r, d) => {
    d.position.set(r.s, r.yBase + 0.22, r.z); d.rotation.set(0, 0, r.pitch); d.scale.set(r.len, 1, 1);
  });
  // 石栏板双面浅浮雕内凹回字框板
  addInst(railSpans, new THREE.BoxGeometry(1, 0.15, 0.115), mats.railRelief, (r, d) => {
    d.position.set(r.s, r.yBase + 0.22, r.z); d.rotation.set(0, 0, r.pitch); d.scale.set(r.len * 0.78, 1, 1);
  });
  // 栏板与扶手之间镂空透风隙短垫块
  addInst(blockSpacers, new THREE.BoxGeometry(0.10, 0.08, 0.11), mats.railStone, (b, d) => {
    d.position.set(b.s, b.yBase + 0.365, b.z); d.rotation.set(0, 0, b.pitch); d.scale.set(1, 1, 1);
  });

  // Four carved terminal abutment piers anchoring the balustrades at both bridge ends
  const endPiers = [];
  [-1, 1].forEach((endSgn) => {
    [-1, 1].forEach((side) => {
      endPiers.push({ x: endSgn * (halfL - 0.12), z: side * zRailCenter, yBase: deckY(halfL - 0.12) });
    });
  });
  addInst(endPiers, new THREE.BoxGeometry(0.56, 1.48, 0.54), mats.corniceWhite, (p, d) => {
    d.position.set(p.x, p.yBase + 0.32, p.z); d.rotation.set(0, 0, 0); d.scale.set(1, 1, 1);
  }, '桥头两端栏杆端柱墩台 (4 座)');
  addInst(endPiers, new THREE.BoxGeometry(0.68, 0.12, 0.66), mats.pierFoot, (p, d) => {
    d.position.set(p.x, p.yBase + 1.08, p.z); d.rotation.set(0, 0, 0); d.scale.set(1, 1, 1);
  });

  // === 5. 组件四：现代单臂高杆路灯 + 桥头滨水石柱铁链护栏与垂柳景观 ===
  const lampList = [];
  [-21.0, -10.5, 0.0, 10.5, 21.0].forEach((s) => {
    [-1, 1].forEach((side) => {
      lampList.push({ s, yBase: deckY(s) + 0.10, z: side * (zWalkOut - 0.18), inward: -side });
    });
  });

  // 高杆路灯锥形金属灯柱
  addInst(lampList, new THREE.CylinderGeometry(0.045, 0.085, 4.15, 10), mats.lampPole, (l, d) => {
    d.position.set(l.s, l.yBase + 2.075, l.z); d.rotation.set(0, 0, 0); d.scale.set(1, 1, 1);
  }, `现代单臂高杆路灯阵列 (${lampList.length} 盏)`);
  // 路灯石质基座与金属法兰
  addInst(lampList, new THREE.CylinderGeometry(0.16, 0.19, 0.16, 10), mats.curbGrey, (l, d) => {
    d.position.set(l.s, l.yBase + 0.06, l.z); d.rotation.set(0, 0, 0); d.scale.set(1, 1, 1);
  });
  addInst(lampList, new THREE.CylinderGeometry(0.11, 0.14, 0.22, 10), mats.lampHead, (l, d) => {
    d.position.set(l.s, l.yBase + 0.18, l.z); d.rotation.set(0, 0, 0); d.scale.set(1, 1, 1);
  });
  // 上扬单臂挑梁
  addInst(lampList, new THREE.CylinderGeometry(0.032, 0.042, 1.38, 8), mats.lampPole, (l, d) => {
    d.position.set(l.s, l.yBase + 4.28, l.z + l.inward * 0.62);
    d.rotation.set(l.inward * 1.24, 0, 0);
    d.scale.set(1, 1, 1);
  });
  // 现代流线型灯头外壳
  addInst(lampList, new THREE.BoxGeometry(0.24, 0.10, 0.54), mats.lampHead, (l, d) => {
    d.position.set(l.s, l.yBase + 4.46, l.z + l.inward * 1.24);
    d.rotation.set(0, 0, 0); d.scale.set(1, 1, 1);
  });
  // 暖白自发光灯罩（零动态光源开销，保持高帧率）
  addInst(lampList, new THREE.BoxGeometry(0.18, 0.05, 0.42), mats.lampGlow, (l, d) => {
    d.position.set(l.s, l.yBase + 4.40, l.z + l.inward * 1.24);
    d.rotation.set(0, 0, 0); d.scale.set(1, 1, 1);
  });

  // 桥头两岸岸线衔接：低矮绿篱草坡 + 滨水石柱铁链护栏（图1右下） + 垂柳体块
  const shorePosts = [];
  const chainLinks = [];
  const hedges = [];
  const willows = [];

  [-1, 1].forEach((endSgn) => {
    [-1, 1].forEach((side) => {
      // 桥台旁岸坡绿地基垫（稳稳贴合 -0.80 地面至河岸线）
      const sBank = endSgn * 22.8;
      hedges.push({ x: sBank, y: -0.45, z: side * (halfW + 3.2), sx: 7.5, sy: 0.72, sz: 5.4, isSlope: true });
      hedges.push({ x: endSgn * 26.2, y: -0.10, z: side * (halfW + 1.35), sx: 5.2, sy: 0.52, sz: 1.15, isSlope: false });

      // 沿河岸横向延伸的 5 根滨水红褐毛石方柱 + 悬垂黑色铁链
      const sShoreLine = endSgn * 17.8;
      const nPosts = 5;
      for (let k = 0; k < nPosts; k++) {
        const zp = side * (halfW + 1.1 + k * 2.15);
        shorePosts.push({ x: sShoreLine, y: -0.42, z: zp });
        if (k < nPosts - 1) {
          const zNext = side * (halfW + 1.1 + (k + 1) * 2.15);
          const nLinks = 7;
          for (let j = 1; j <= nLinks; j++) {
            const t = j / (nLinks + 1);
            const sag = 0.22 * 4 * t * (1 - t);
            chainLinks.push({
              x: sShoreLine,
              y: -0.10 - sag,
              z: zp + (zNext - zp) * t,
              angX: side * (0.45 * (1 - 2 * t))
            });
          }
        }
      }

      // 桥头滨水垂柳（避让所有拱洞视线，点缀岸线）
      willows.push({ x: endSgn * 21.8, y: -0.25, z: side * (halfW + 4.4), h: 4.8, r: 1.75 });
      willows.push({ x: endSgn * 25.5, y: -0.20, z: side * (halfW + 7.2), h: 4.2, r: 1.48 });
    });
  });

  addInst(hedges.filter(h => h.isSlope), new THREE.BoxGeometry(1, 1, 1), mats.grassSlope, (h, d) => {
    d.position.set(h.x, h.y, h.z); d.rotation.set(0, 0, 0); d.scale.set(h.sx, h.sy, h.sz);
  }, '桥头两岸滨水护坡草地');
  addInst(hedges.filter(h => !h.isSlope), new THREE.BoxGeometry(1, 1, 1), mats.hedge, (h, d) => {
    d.position.set(h.x, h.y, h.z); d.rotation.set(0, 0, 0); d.scale.set(h.sx, h.sy, h.sz);
  }, '桥头引坡低矮修剪绿篱');
  addInst(shorePosts, new THREE.BoxGeometry(0.32, 0.86, 0.32), mats.shorePost, (p, d) => {
    d.position.set(p.x, p.y, p.z); d.rotation.set(0, 0, 0); d.scale.set(1, 1, 1);
  }, `两岸滨水毛石方柱护栏 (${shorePosts.length} 柱)`);
  addInst(chainLinks, new THREE.TorusGeometry(0.085, 0.026, 6, 10), mats.chainBlack, (c, d) => {
    d.position.set(c.x, c.y, c.z); d.rotation.set(c.angX, Math.PI * 0.5, 0); d.scale.set(1, 1, 1);
  }, `滨水石柱悬垂黑色铁链 (${chainLinks.length} 环)`);
  addInst(willows, new THREE.CylinderGeometry(0.11, 0.21, 1, 6), mats.trunk, (w, d) => {
    d.position.set(w.x, w.y + w.h * 0.30, w.z); d.rotation.set(0, 0, 0); d.scale.set(1, w.h * 0.60, 1);
  });

  const willowCrown = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), mats.willow, willows.length * 3);
  willowCrown.castShadow = true; willowCrown.receiveShadow = true;
  willows.forEach((w, i) => {
    dummy.position.set(w.x, w.y + w.h * 0.68, w.z); dummy.rotation.set(0.1, i * 1.1, 0); dummy.scale.set(w.r, w.r * 0.92, w.r); dummy.updateMatrix();
    willowCrown.setMatrixAt(i * 3, dummy.matrix);
    dummy.position.set(w.x + 0.35, w.y + w.h * 0.50, w.z - 0.32); dummy.scale.set(w.r * 0.82, w.r * 1.12, w.r * 0.82); dummy.updateMatrix();
    willowCrown.setMatrixAt(i * 3 + 1, dummy.matrix);
    dummy.position.set(w.x - 0.30, w.y + w.h * 0.52, w.z + 0.34); dummy.scale.set(w.r * 0.78, w.r * 1.05, w.r * 0.78); dummy.updateMatrix();
    willowCrown.setMatrixAt(i * 3 + 2, dummy.matrix);
  });
  willowCrown.instanceMatrix.needsUpdate = true;
  willowCrown.userData = { info: `${infoBase}<br>子构件: 江安河两岸桥头垂柳群 (${willows.length} 株)` };
  group.add(willowCrown);

  return group;
}