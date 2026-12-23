// Rebuilt iconic 55m-tall Multidisciplinary Cross-Fusion Platform & Art Education Center
// (交叉学科大楼 / 多学科交叉融合平台及艺术教育中心)
// Local height ~32.7u x heroAdapter scale 1.68 = ~55.0m real height.
// Signature design:
//   - Sculpted chamfered white-stone massing pierced N-S by a tilted trapezoidal sky portal
//   - Inward-bowed pleated white vertical louver fins along the long facades + central vertical blue glass slit
//   - Portal interior lined with blue-silver grid curtain-wall glass, charcoal soffit, and diagonal steel struts
//   - Grounded dark granite plinth (baseY = 0), soft reflecting pool, and subtle amber night emissiveMap
const INTERDISCIPLINARY_CONFIG = {
  id: "L12_INTERDISCIPLINARY",
  name: "交叉学科大楼 (多学科交叉融合平台及艺术教育中心)",
  replaces: ["L12"],
  anchor: { x: 660.0, y: 0.0, z: -335.0, rotDeg: -52.0 },
  elevationY: 0.24,
  poolWaterY: 0.12,
  peakRoofY: 32.70,
  eaveLowY: 28.40
};

function buildInterdisciplinaryBuildingLOD2(buildingConfig) {
  const cfg = Object.assign({}, INTERDISCIPLINARY_CONFIG, buildingConfig || {});
  const anc = cfg.anchor || INTERDISCIPLINARY_CONFIG.anchor;
  const group = new THREE.Group();
  group.name = "InterdisciplinaryBuilding_55m_LOD4";
  group.position.set(anc.x || 0, anc.y || 0, anc.z || 0);
  group.rotation.y = THREE.MathUtils.degToRad(anc.rotDeg || 0);

  const elevY = cfg.elevationY ?? 0.24;
  const poolY = cfg.poolWaterY ?? 0.12;
  const peakY = cfg.peakRoofY ?? 32.70; // ~55m at scale 1.68
  const lowY = cfg.eaveLowY ?? 28.40;
  const depthZ = 22.0; // z ∈ [-11.0, +11.0]
  const halfZ = depthZ * 0.5;
  const infoBase = `<strong>【核心地标 LOD3】${cfg.name}</strong><br>实高约 55m | 倾斜梯形巨型穿堂洞口 + 腰部微弯密排白色折肋立面 + 中央蓝灰玻璃裂隙 + 镜面水池`;

  // === 1. Procedural Glass Mullion Texture (zero external CDN) ===
  function makeBlueGlassTex() {
    const c = document.createElement("canvas"); c.width = 256; c.height = 512;
    const ctx = c.getContext("2d");
    const g = ctx.createLinearGradient(0, 0, 0, 512);
    g.addColorStop(0.0, "#28455c"); g.addColorStop(0.5, "#345874"); g.addColorStop(1.0, "#1d3345");
    ctx.fillStyle = g; ctx.fillRect(0, 0, 256, 512);
    ctx.strokeStyle = "rgba(195,212,224,0.36)"; ctx.lineWidth = 2;
    for (let x = 0; x <= 256; x += 32) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 512); ctx.stroke(); }
    for (let y = 0; y <= 512; y += 32) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(256, y); ctx.stroke(); }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }

  const pbrConc = window.SCU_PBR ? window.SCU_PBR.getPBRSet("arch_concrete", 2, 2) : null;
  const pbrPlaza = window.SCU_PBR ? window.SCU_PBR.getPBRSet("granite_plaza", 4, 4) : null;
  const blueTex = makeBlueGlassTex();
  const emTexA = window.SCU_PBR ? window.SCU_PBR.makeSubdividedWindowEmissiveTex({ cols: 8, rows: 12, seed: 6143, litProb: 0.42, coolProb: 0.24, mullionPx: 3, transomPx: 4 }) : null;
  const emTexB = window.SCU_PBR ? window.SCU_PBR.makeSubdividedWindowEmissiveTex({ cols: 6, rows: 12, seed: 7307, litProb: 0.38, coolProb: 0.22, mullionPx: 3, transomPx: 4 }) : null;

  const mats = {
    stone: new THREE.MeshStandardMaterial(pbrConc ? { map: pbrConc.map, normalMap: pbrConc.normalMap, normalScale: new THREE.Vector2(0.80, 0.80), roughnessMap: pbrConc.roughnessMap, aoMap: pbrConc.aoMap, aoMapIntensity: 0.48, color: 0xc8c2b6, roughness: 1.0, metalness: 0.05, envMapIntensity: 1.28 } : { color: 0xc8c2b6, roughness: 0.78, metalness: 0.05 }),
    louverFin: new THREE.MeshStandardMaterial({ color: 0xbdb8ae, roughness: 0.68, metalness: 0.12 }),
    plinthDark: new THREE.MeshStandardMaterial(pbrConc ? { map: pbrConc.map, normalMap: pbrConc.normalMap, normalScale: new THREE.Vector2(0.90, 0.90), roughnessMap: pbrConc.roughnessMap, aoMap: pbrConc.aoMap, aoMapIntensity: 0.55, color: 0x56524c, roughness: 1.0, metalness: 0.05, envMapIntensity: 1.15 } : { map: makeGridTex("#484642", "rgba(26,25,24,0.45)", 8, 8, 12, 256), roughness: 0.88, metalness: 0.05 }),
    portalSoffit: new THREE.MeshStandardMaterial({ color: 0x363d45, roughness: 0.72, metalness: 0.18 }),
    roofDeck: new THREE.MeshStandardMaterial({ color: 0x66625c, roughness: 0.88, metalness: 0.05 }),
    steelDark: new THREE.MeshStandardMaterial({ color: 0x2f353c, roughness: 0.38, metalness: 0.74 }),
    blueGlass: new THREE.MeshStandardMaterial({
      map: blueTex, emissiveMap: emTexA, emissive: new THREE.Color(0xdca45a), emissiveIntensity: 0.0,
      roughness: 0.12, metalness: 0.68, envMap: SHARED_SKY_ENV, envMapIntensity: 1.24
    }),
    slitGlass: new THREE.MeshStandardMaterial({
      map: blueTex, emissiveMap: emTexB, emissive: new THREE.Color(0xe0ac62), emissiveIntensity: 0.0,
      roughness: 0.12, metalness: 0.68, envMap: SHARED_SKY_ENV, envMapIntensity: 1.28
    }),
    plazaLight: new THREE.MeshStandardMaterial(pbrPlaza ? { map: pbrPlaza.map, normalMap: pbrPlaza.normalMap, normalScale: new THREE.Vector2(0.95, 0.95), roughnessMap: pbrPlaza.roughnessMap, aoMap: pbrPlaza.aoMap, aoMapIntensity: 0.55, color: 0xb6b2a8, roughness: 1.0, metalness: 0.04, envMapIntensity: 1.15 } : { map: makeGridTex("#b0aca2", "rgba(82,78,72,0.28)", 8, 8, 10, 256), roughness: 0.86, metalness: 0.04 }),
    plazaDark: new THREE.MeshStandardMaterial(pbrPlaza ? { map: pbrPlaza.map, normalMap: pbrPlaza.normalMap, normalScale: new THREE.Vector2(0.90, 0.90), roughnessMap: pbrPlaza.roughnessMap, aoMap: pbrPlaza.aoMap, aoMapIntensity: 0.58, color: 0x5c5e5c, roughness: 1.0, metalness: 0.05, envMapIntensity: 1.15 } : { map: makeGridTex("#4e504f", "rgba(28,30,32,0.38)", 10, 10, 14, 256), roughness: 0.84, metalness: 0.05 }),
    poolBasin: new THREE.MeshStandardMaterial({ color: 0x1d262d, roughness: 0.90, metalness: 0.04 }),
    mirrorWater: (window.SCU_WATER && typeof window.SCU_WATER.createLightweightWaterMaterial === "function")
      ? window.SCU_WATER.createLightweightWaterMaterial({ deepColor: 0x162d38, shallowColor: 0x264858, tileScale: 0.06, normalScale: 0.10, reflectMix: 0.88, lampBoost: 1.25 })
      : new THREE.MeshStandardMaterial({ color: 0x253e4a, roughness: 0.10, metalness: 0.06, envMap: SHARED_SKY_ENV, envMapIntensity: 1.25 }),
    lawn: new THREE.MeshStandardMaterial({ color: 0x45633f, roughness: 0.92 }),
    trunk: new THREE.MeshStandardMaterial({ color: 0x524234, roughness: 0.90 }),
    leaf: new THREE.MeshStandardMaterial({ color: 0x7c8a42, roughness: 0.84 }),
    lampGlow: new THREE.MeshStandardMaterial({ color: 0xdcd4c4, emissive: 0xffd084, emissiveIntensity: 0.08, roughness: 0.22 })
  };
  mats.blueGlass.userData.isWindowEmissive = true;
  mats.blueGlass.userData.emissiveMultiplier = 0.68;
  mats.slitGlass.userData.isWindowEmissive = true;
  mats.slitGlass.userData.emissiveMultiplier = 0.64;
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

  // === 2. Grounded Stone Plinth Terrace & Soft Reflecting Pool ===
  addBox(-28.0, 28.0, -0.80, elevY, -21.5, 21.5, mats.plazaLight, "55m 交叉学科大楼花岗岩台基", 0.14);
  addBox(-24.5, 24.5, elevY, elevY + 0.14, -14.5, 14.5, mats.plinthDark, "主楼深灰石材承台", 0.18);
  // Subtle front reflecting pool framing the tilted sky portal
  const pX0 = -15.5, pX1 = 15.5, pZ0 = 15.2, pZ1 = 20.6;
  addBox(pX0, pX1, -0.25, -0.02, pZ0, pZ1, mats.poolBasin, "前庭镜面水池池底");
  addBox(pX0 + 0.25, pX1 - 0.25, -0.02, poolY, pZ0 + 0.25, pZ1 - 0.25, mats.mirrorWater, "前庭镜面水池（柔光倒影）");
  addBox(pX0 - 0.28, pX0 + 0.25, elevY, elevY + 0.14, pZ0 - 0.28, pZ1 + 0.28, mats.plinthDark, "水池西池沿");
  addBox(pX1 - 0.25, pX1 + 0.28, elevY, elevY + 0.14, pZ0 - 0.28, pZ1 + 0.28, mats.plinthDark, "水池东池沿");
  addBox(pX0 - 0.28, pX1 + 0.28, elevY, elevY + 0.14, pZ0 - 0.28, pZ0 + 0.25, mats.plinthDark, "水池北池沿");
  addBox(pX0 - 0.28, pX1 + 0.28, elevY, elevY + 0.14, pZ1 - 0.25, pZ1 + 0.28, mats.plinthDark, "水池南池沿");
  // Pedestrian causeway across reflecting pool aligned with portal center
  addBox(-3.6, 3.6, elevY - 0.04, elevY + 0.08, pZ0 - 0.3, pZ1 + 0.3, mats.plazaDark, "主入口镜面池汀步桥");

  // === 3. Sculptural White-Stone Main Body with Tilted Trapezoidal Sky Portal ===
  // Single simple CCW polygon tracing cleanly around the tilted trapezoidal through-portal
  // (avoids degenerate hole-touching-boundary triangulation in ExtrudeGeometry)
  const bodyShape = new THREE.Shape();
  bodyShape.moveTo(-21.2, elevY + 0.12);
  bodyShape.lineTo(-6.6, elevY + 0.12);
  bodyShape.lineTo(-9.2, 23.2);
  bodyShape.lineTo(8.2, 20.6);
  bodyShape.lineTo(6.2, elevY + 0.12);
  bodyShape.lineTo(21.2, elevY + 0.12);
  bodyShape.lineTo(22.6, 15.2);   // Subtle waist flare outward
  bodyShape.lineTo(19.6, lowY);   // Dynamic inward chamfer toward upper roof
  bodyShape.lineTo(-18.8, peakY); // Signature rising chamfer crest (32.7u = 55m!)
  bodyShape.lineTo(-22.8, 15.8);  // Opposite waist flare
  bodyShape.closePath();

  const bodyGeo = new THREE.ExtrudeGeometry(bodyShape, {
    depth: depthZ,
    bevelEnabled: true,
    bevelThickness: 0.35,
    bevelSize: 0.28,
    bevelSegments: 2
  });
  bodyGeo.translate(0, 0, -halfZ);
  {
    const pos = bodyGeo.attributes.position, nm = bodyGeo.attributes.normal, uv = bodyGeo.attributes.uv;
    for (let i = 0; i < pos.count; i++) {
      if (Math.abs(nm.getZ(i)) > 0.6) uv.setXY(i, pos.getX(i) * 0.08, pos.getY(i) * 0.08);
      else if (Math.abs(nm.getY(i)) > 0.6) uv.setXY(i, pos.getX(i) * 0.08, pos.getZ(i) * 0.08);
      else uv.setXY(i, pos.getZ(i) * 0.08, pos.getY(i) * 0.08);
    }
    uv.needsUpdate = true;
  }
  const bodyMesh = new THREE.Mesh(bodyGeo, mats.stone);
  bodyMesh.castShadow = true; bodyMesh.receiveShadow = true;
  bodyMesh.userData = { info: `${infoBase}<br>子构件: 55m 雕塑斜切白石主楼（倾斜梯形巨型穿堂洞口）` };
  group.add(bodyMesh);

  // Dark metallic sloping roof coping rim (follows crest line cleanly)
  const capW = Math.hypot(19.6 - (-18.8), lowY - peakY) + 0.6;
  const capAng = Math.atan2(lowY - peakY, 19.6 - (-18.8));
  const roofCap = new THREE.Mesh(new THREE.BoxGeometry(capW, 0.55, depthZ + 0.9), mats.steelDark);
  roofCap.position.set((-18.8 + 19.6) * 0.5, (peakY + lowY) * 0.5 + 0.32, 0);
  roofCap.rotation.z = capAng;
  roofCap.castShadow = true; roofCap.receiveShadow = true;
  group.add(roofCap);

  // Recessed blue-silver grid glass curtain walls lining the trapezoidal portal interior
  // Left sloping flank: (-6.6, 0.36) -> (-9.2, 23.2)
  function addSlopedPanel(x0, y0, x1, y1, thk, zLen, mat, shiftNormal) {
    const len = Math.hypot(x1 - x0, y1 - y0);
    const ang = Math.atan2(y1 - y0, x1 - x0);
    const nx = -(y1 - y0) / len, ny = (x1 - x0) / len;
    const m = new THREE.Mesh(new THREE.BoxGeometry(len, thk, zLen), mat);
    m.position.set((x0 + x1) * 0.5 + nx * shiftNormal, (y0 + y1) * 0.5 + ny * shiftNormal, 0);
    m.rotation.z = ang;
    m.castShadow = true; m.receiveShadow = true;
    m.userData = { info: `${infoBase}<br>子构件: 穿堂洞口蓝银网格玻璃幕墙与深灰吊顶` };
    group.add(m);
    return m;
  }
  const yPortalBot = elevY + 0.12;
  const xL = (y) => -6.6 + (-9.2 - (-6.6)) * ((y - yPortalBot) / (23.2 - yPortalBot));
  const xR = (y) => 6.2 + (8.2 - 6.2) * ((y - yPortalBot) / (20.6 - yPortalBot));

  // Blue-silver grid glass curtain walls proud of ExtrudeGeometry bevelSize (0.28)
  addSlopedPanel(-6.6, yPortalBot, -9.2, 23.2, 0.62, depthZ + 0.4, mats.blueGlass, -0.60);
  addSlopedPanel(6.2, yPortalBot, 8.2, 20.6, 0.62, depthZ + 0.4, mats.blueGlass, 0.60);
  // Dark charcoal sloped portal soffit lining the top of the trapezoidal opening
  addSlopedPanel(-9.2, 23.2, 8.2, 20.6, 0.62, depthZ + 0.4, mats.portalSoffit, -0.55);

  // Dramatic diagonal steel bracing struts anchored deep (+0.45u) into both inclined flank walls
  const strutEnds = [
    [xL(7.0) - 0.45, 7.0, xR(12.6) + 0.45, 12.6],
    [xR(6.2) + 0.45, 6.2, xL(14.8) - 0.45, 14.8],
    [xL(15.0) - 0.45, 15.0, xR(19.6) + 0.45, 19.6]
  ];
  const strutData = strutEnds.map(([x0, y0, x1, y1]) => ({
    x: (x0 + x1) * 0.5, y: (y0 + y1) * 0.5, z: -2.2,
    len: Math.hypot(x1 - x0, y1 - y0), ang: Math.atan2(y1 - y0, x1 - x0)
  }));
  addInst(strutData, new THREE.BoxGeometry(1, 0.44, 0.44), mats.steelDark, (s, d) => {
    d.position.set(s.x, s.y, s.z); d.rotation.set(0, 0, s.ang); d.scale.set(s.len, 1, 1);
  }, "穿堂洞口内部斜向钢结构连廊撑杆");
  // Elevated skybridge deck anchored cleanly into both flank walls at y = 11.7
  const sbXL = xL(11.7) - 0.45, sbXR = xR(11.7) + 0.45;
  addBox(sbXL, sbXR, 11.4, 12.0, -3.2, 3.2, mats.portalSoffit, "穿堂洞口空中连廊甲板");
  addBox(sbXL + 0.2, sbXR - 0.2, 12.0, 13.0, 2.95, 3.15, mats.slitGlass, "空中连廊南侧玻璃栏板");
  addBox(sbXL + 0.2, sbXR - 0.2, 12.0, 13.0, -3.15, -2.95, mats.slitGlass, "空中连廊北侧玻璃栏板");

  // === 4. Central Vertical Blue Glass Slit & Inward-Bowed White Vertical Louver Fins ===
  // Deep vertical blue-grey curtain-wall slits centered on both flanking white wings (+Z & -Z)
  [-13.8, 13.2].forEach((sx) => {
    const hMax = sx < 0 ? peakY - 1.8 : lowY - 1.6;
    addBox(sx - 1.35, sx + 1.35, elevY + 0.3, hMax, halfZ + 0.10, halfZ + 0.44, mats.slitGlass, "翼楼中央竖向蓝灰玻璃裂隙");
    addBox(sx - 1.35, sx + 1.35, elevY + 0.3, hMax, -halfZ - 0.44, -halfZ - 0.10, mats.slitGlass, "翼楼北侧竖向蓝灰玻璃裂隙");
  });

  // Pleated white vertical louver fins bowing smoothly outward at mid-height (waist inflection)
  const fins = [];
  const ySegs = 10;
  function pushFinColumn(xBase, yBot, yTop, zSign, isEndFace) {
    const dy = (yTop - yBot) / ySegs;
    for (let s = 0; s < ySegs; s++) {
      const y0 = yBot + s * dy, y1 = y0 + dy;
      const ym = (y0 + y1) * 0.5;
      const yn = (ym - yBot) / (yTop - yBot);
      const bow = Math.sin(Math.PI * yn); // Smooth waist curvature peaking at mid-height
      const dOut = 0.45 + 0.65 * bow;
      const twist = (bow - 0.3) * 0.28 * zSign;
      if (!isEndFace) {
        fins.push({
          x: xBase + 0.22 * Math.sin(xBase * 0.35 + yn * Math.PI),
          y: ym,
          z: zSign * (halfZ + 0.28 + dOut * 0.5),
          sx: 0.13, sy: dy + 0.08, sz: dOut, ry: twist
        });
      } else {
        fins.push({
          x: zSign * (21.2 + 1.35 * bow + dOut * 0.45),
          y: ym,
          z: xBase,
          sx: dOut, sy: dy + 0.08, sz: 0.14, ry: twist * 0.6
        });
      }
    }
  }

  // Front (+Z) & back (-Z) flanking wings outside portal & glass slit
  [-1, 1].forEach((sideZ) => {
    for (let x = -19.8; x <= -15.6; x += 0.95) pushFinColumn(x, elevY + 0.4, peakY - 1.2, sideZ, false);
    for (let x = -12.0; x <= -9.6; x += 0.95) pushFinColumn(x, elevY + 0.4, 29.8, sideZ, false);
    for (let x = 9.0; x <= 11.4; x += 0.95) pushFinColumn(x, elevY + 0.4, 27.6, sideZ, false);
    for (let x = 15.0; x <= 18.8; x += 0.95) pushFinColumn(x, elevY + 0.4, lowY - 1.2, sideZ, false);
  });
  // East (+X) & West (-X) sculptural bowed end-wall ribs
  [-1, 1].forEach((sideX) => {
    const yTopEnd = sideX < 0 ? peakY - 0.8 : lowY - 0.8;
    for (let z = -9.6; z <= 9.6; z += 1.2) pushFinColumn(z, elevY + 0.4, yTopEnd, sideX, true);
  });

  addInst(fins, new THREE.BoxGeometry(1, 1, 1), mats.louverFin, (f, d) => {
    d.position.set(f.x, f.y, f.z); d.rotation.set(0, f.ry, 0); d.scale.set(f.sx, f.sy, f.sz);
  }, `腰部微弯密排白色折肋立面 (${fins.length} 段)`);

  // Ground-floor dark stone entrance framing beneath both wings
  addBox(-20.4, -7.2, elevY + 0.14, 3.8, halfZ - 0.1, halfZ + 0.45, mats.blueGlass, "西翼底层架空大厅幕墙");
  addBox(6.8, 20.0, elevY + 0.14, 3.8, halfZ - 0.1, halfZ + 0.45, mats.blueGlass, "东翼底层架空大厅幕墙");
  addBox(-20.4, -7.2, elevY + 0.14, 3.8, -halfZ - 0.45, -halfZ + 0.1, mats.blueGlass, "西翼北向底层大厅幕墙");
  addBox(6.8, 20.0, elevY + 0.14, 3.8, -halfZ - 0.45, -halfZ + 0.1, mats.blueGlass, "东翼北向底层大厅幕墙");

  // === 5. Courtyard Landscaping & Modern Bollard Lamps ===
  addBox(-26.8, -17.2, elevY, elevY + 0.14, 14.8, 20.2, mats.lawn, "西侧入口草坪");
  addBox(17.2, 26.8, elevY, elevY + 0.14, 14.8, 20.2, mats.lawn, "东侧入口草坪");

  const trees = [
    { x: -24.5, z: 17.5, h: 6.4, r: 1.8 }, { x: -20.0, z: 17.8, h: 5.8, r: 1.6 },
    { x: 20.0, z: 17.8, h: 6.2, r: 1.7 }, { x: 24.5, z: 17.5, h: 6.5, r: 1.8 },
    { x: -24.8, z: -16.5, h: 6.6, r: 1.85 }, { x: 24.8, z: -16.5, h: 6.3, r: 1.75 }
  ];
  addInst(trees, new THREE.CylinderGeometry(0.11, 0.20, 1, 7), mats.trunk, (t, d) => {
    d.position.set(t.x, elevY + t.h * 0.36, t.z); d.rotation.set(0, 0, 0); d.scale.set(1, t.h * 0.72, 1);
  });
  const crowns = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 1), mats.leaf, trees.length * 2);
  crowns.castShadow = true; crowns.receiveShadow = true;
  trees.forEach((t, i) => {
    dummy.position.set(t.x, elevY + t.h * 0.66, t.z); dummy.rotation.set(0, i * 0.9, 0); dummy.scale.set(t.r, t.h * 0.26, t.r); dummy.updateMatrix();
    crowns.setMatrixAt(i * 2, dummy.matrix);
    dummy.position.set(t.x + 0.14, elevY + t.h * 0.88, t.z - 0.12); dummy.scale.set(t.r * 0.74, t.h * 0.20, t.r * 0.74); dummy.updateMatrix();
    crowns.setMatrixAt(i * 2 + 1, dummy.matrix);
  });
  crowns.instanceMatrix.needsUpdate = true;
  crowns.userData = { info: `${infoBase}<br>子构件: 广场庭院乔木 (${trees.length} 株)` };
  group.add(crowns);

  const lamps = [
    { x: -12.0, z: 13.8 }, { x: -4.6, z: 13.8 }, { x: 4.6, z: 13.8 }, { x: 12.0, z: 13.8 },
    { x: -12.0, z: -13.8 }, { x: 12.0, z: -13.8 }
  ];
  addInst(lamps, new THREE.CylinderGeometry(0.08, 0.11, 2.8, 8), mats.steelDark, (l, d) => {
    d.position.set(l.x, elevY + 1.4, l.z); d.rotation.set(0, 0, 0); d.scale.set(1, 1, 1);
  }, "交叉学科大楼广场庭院灯柱");
  addInst(lamps, new THREE.SphereGeometry(0.22, 10, 8), mats.lampGlow, (l, d) => {
    d.position.set(l.x, elevY + 2.94, l.z); d.rotation.set(0, 0, 0); d.scale.set(1, 1, 1);
  });

  return group;
}
