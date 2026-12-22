const INTERDISCIPLINARY_CONFIG = {
  id: "L12_INTERDISCIPLINARY",
  name: "交叉学科大楼 (多学科交叉融合平台及艺术教育中心)",
  replaces: ["L12"],
  anchor: { x: -242.0, y: 0.0, z: 182.0, rotDeg: -18.0 },
  elevationY: 0.22,
  poolWaterY: 0.08,
  peakRoofY: 23.60,
  eaveLowY: 20.20,
  knuckleY: 4.60,
  floors: 9
};

function buildInterdisciplinaryBuildingLOD2(buildingConfig) {
  const cfg = Object.assign({}, INTERDISCIPLINARY_CONFIG, buildingConfig || {});
  const anc = cfg.anchor;
  const group = new THREE.Group();
  group.name = "InterdisciplinaryBuilding_LOD3";
  group.position.set(anc.x, anc.y || 0, anc.z);
  group.rotation.y = THREE.MathUtils.degToRad(anc.rotDeg);

  const elevY = cfg.elevationY ?? 0.22;
  const poolY = cfg.poolWaterY ?? 0.08;
  const knuckleY = cfg.knuckleY ?? 4.60;

  const infoBase = `<strong>【核心地标 LOD3】${cfg.name}</strong><br>锚点: (${anc.x}, ${anc.z}), 朝向: ${anc.rotDeg}° | 斜切多面体白石主楼(峰值 23.6u) + 1368段三维波浪渐变竖向百叶 + 侧面巨型穿堂中庭洞口(蓝玻+暖木格栅+斜向空间钢网架) + 滨水镜面水池与银杏树阵`;

  // =========================================================================
  // 1. 程序化 PBR 材质与精细立面肌理贴图
  // =========================================================================
  const whiteStoneTex = (() => {
    const c = document.createElement('canvas'); c.width = 256; c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#eeefe9'; ctx.fillRect(0, 0, 256, 256);
    let seed = 9183;
    const rand = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
    const tones = ['#f4f5f0', '#eceee8', '#e6e8e2', '#f0f1ec', '#f7f8f4', '#e3e5df'];
    const rows = 16, cols = 8;
    const rh = 256 / rows, cw = 256 / cols;
    for (let r = 0; r < rows; r++) {
      const off = (r % 2) * (cw * 0.5);
      for (let col = -1; col <= cols; col++) {
        ctx.fillStyle = tones[Math.floor(rand() * tones.length)];
        ctx.fillRect(col * cw + off + 0.8, r * rh + 0.8, cw - 1.6, rh - 1.6);
      }
    }
    ctx.strokeStyle = 'rgba(135,140,145,0.24)'; ctx.lineWidth = 1;
    for (let r = 0; r <= rows; r++) {
      ctx.beginPath(); ctx.moveTo(0, r * rh); ctx.lineTo(256, r * rh); ctx.stroke();
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
    return t;
  })();

  const blueCurtainTex = (() => {
    const c = document.createElement('canvas'); c.width = 256; c.height = 512;
    const ctx = c.getContext('2d');
    const g = ctx.createLinearGradient(0, 0, 0, 512);
    g.addColorStop(0.0, '#1e5b94');
    g.addColorStop(0.45, '#2b6da8');
    g.addColorStop(1.0, '#174470');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 256, 512);
    for (let r = 0; r < 16; r++) {
      const y = r * 32;
      ctx.fillStyle = 'rgba(195,228,255,0.28)';
      ctx.fillRect(0, y, 256, 3);
      if (r % 2 === 0) {
        ctx.fillStyle = 'rgba(130,190,240,0.16)';
        ctx.fillRect(0, y + 4, 256, 12);
      }
    }
    ctx.strokeStyle = 'rgba(215,232,245,0.38)'; ctx.lineWidth = 2;
    for (let x = 0; x <= 256; x += 32) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 512); ctx.stroke();
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
    return t;
  })();

  const warmWoodGrilleTex = (() => {
    const c = document.createElement('canvas'); c.width = 256; c.height = 256;
    const ctx = c.getContext('2d');
    const g = ctx.createLinearGradient(0, 0, 256, 256);
    g.addColorStop(0, '#9c622b');
    g.addColorStop(0.5, '#b87636');
    g.addColorStop(1, '#7d4b1e');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 8) {
      ctx.fillStyle = (y % 16 === 0) ? 'rgba(255,210,140,0.32)' : 'rgba(48,26,10,0.42)';
      ctx.fillRect(0, y, 256, 3);
    }
    for (let x = 0; x < 256; x += 32) {
      ctx.fillStyle = 'rgba(55,30,12,0.38)';
      ctx.fillRect(x, 0, 3, 256);
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
    return t;
  })();

  const mats = {
    whiteStone: new THREE.MeshStandardMaterial({ map: whiteStoneTex, color: 0xe6dccb, roughness: 0.70, metalness: 0.05 }),
    whiteStoneBevel: new THREE.MeshStandardMaterial({ map: whiteStoneTex, color: 0xdbd0bc, roughness: 0.64, metalness: 0.06 }),
    louverWhite: new THREE.MeshStandardMaterial({ color: 0xdfd5c4, roughness: 0.50, metalness: 0.14 }),
    underSoffit: new THREE.MeshStandardMaterial({ color: 0xbeb5a6, roughness: 0.72, metalness: 0.06 }),
    roofDeck: new THREE.MeshStandardMaterial({ color: 0x7b756c, roughness: 0.88, metalness: 0.04 }),
    louverBackGlass: new THREE.MeshStandardMaterial({
      color: 0x45708b, emissive: 0x523e24, emissiveIntensity: 0.0,
      roughness: 0.16, metalness: 0.64,
      transparent: true, opacity: 0.80, envMap: SHARED_SKY_ENV, envMapIntensity: 1.02
    }),
    slotGlass: new THREE.MeshStandardMaterial({
      color: 0x6a95ad, emissive: 0x574228, emissiveIntensity: 0.0,
      roughness: 0.15, metalness: 0.66,
      transparent: true, opacity: 0.76, envMap: SHARED_SKY_ENV, envMapIntensity: 1.06
    }),
    atriumBlueGlass: new THREE.MeshStandardMaterial({
      map: blueCurtainTex, emissive: 0x483824, emissiveIntensity: 0.0,
      roughness: 0.14, metalness: 0.70,
      envMap: SHARED_SKY_ENV, envMapIntensity: 1.15
    }),
    warmWoodWall: new THREE.MeshStandardMaterial({
      map: warmWoodGrilleTex, emissive: 0x8a4e18, emissiveIntensity: 0.22,
      roughness: 0.58, metalness: 0.08
    }),
    warmInteriorGlow: new THREE.MeshStandardMaterial({
      color: 0xffdea4, emissive: 0x7d5828, emissiveIntensity: 0.0, roughness: 0.38
    }),
    undercutDarkGlass: new THREE.MeshStandardMaterial({
      color: 0x26323a, emissive: 0x4a3820, emissiveIntensity: 0.0,
      roughness: 0.18, metalness: 0.64, envMap: SHARED_SKY_ENV, envMapIntensity: 0.92
    }),
    steelTruss: new THREE.MeshStandardMaterial({ color: 0x343940, roughness: 0.38, metalness: 0.74 }),
    mullionSilver: new THREE.MeshStandardMaterial({ color: 0xbec2c4, roughness: 0.36, metalness: 0.66 }),
    plazaDarkSlate: new THREE.MeshStandardMaterial({
      map: makeGridTex('#575856', 'rgba(30,30,32,0.38)', 10, 10, 14, 256), roughness: 0.82, metalness: 0.05
    }),
    plazaLightStone: new THREE.MeshStandardMaterial({
      map: makeGridTex('#c8c5bc', 'rgba(104,102,96,0.28)', 8, 8, 10, 256), roughness: 0.84, metalness: 0.04
    }),
    benchStone: new THREE.MeshStandardMaterial({
      map: makeGridTex('#d6d2c8', 'rgba(122,120,114,0.22)', 6, 6, 8, 256), roughness: 0.68, metalness: 0.04
    }),
    archMonumentStone: new THREE.MeshStandardMaterial({
      map: makeGridTex('#d2cabd', 'rgba(110,100,88,0.30)', 8, 8, 14, 256), roughness: 0.76, metalness: 0.04
    }),
    mirrorWater: new THREE.MeshStandardMaterial({
      color: 0x3a6f86, roughness: 0.24, metalness: 0.16,
      envMap: SHARED_SKY_ENV, envMapIntensity: 0.72
    }),
    poolBasin: new THREE.MeshStandardMaterial({ color: 0x26323a, roughness: 0.88 }),
    lawn: new THREE.MeshStandardMaterial({ color: 0x4d8233, roughness: 0.92 }),
    hedge: new THREE.MeshStandardMaterial({ color: 0x335e24, roughness: 0.90 }),
    mapleRed: new THREE.MeshStandardMaterial({ color: 0x9e3b24, roughness: 0.86 }),
    trunk: new THREE.MeshStandardMaterial({ color: 0x5c4938, roughness: 0.90 }),
    ginkgoLeaf: new THREE.MeshStandardMaterial({ color: 0x9ab332, roughness: 0.82 }),
    lampGlow: new THREE.MeshStandardMaterial({ color: 0xfff8e2, emissive: 0xffe0a3, emissiveIntensity: 0.08, roughness: 0.22 })
  };
  mats.louverBackGlass.userData.isWindowEmissive = true;
  mats.slotGlass.userData.isWindowEmissive = true;
  mats.atriumBlueGlass.userData.isWindowEmissive = true;
  mats.warmInteriorGlow.userData.isWindowEmissive = true;
  mats.undercutDarkGlass.userData.isWindowEmissive = true;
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

  function addHex(eightPts, mat, label, uvScale) {
    const geo = makeHexGeoShared(eightPts, uvScale || 0.16);
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = true; m.receiveShadow = true;
    if (label) m.userData = { info: `${infoBase}<br>子构件: ${label}` };
    group.add(m);
    return m;
  }

  // 构建带法向校验与平面投影 UV 的精确多面体网格（支持任意三角/四边斜切折面）
  function addFacetedFaces(facesList, mat, label, uvScale) {
    const s = uvScale || 0.14;
    const pos = [], uvs = [], idx = [];
    facesList.forEach((f) => {
      const pts = f.pts;
      const nExp = f.normal || [0, 0, 1];
      const base = pos.length / 3;
      const p0 = pts[0], p1 = pts[1], p2 = pts[2];
      const ax = p1[0] - p0[0], ay = p1[1] - p0[1], az = p1[2] - p0[2];
      const bx = p2[0] - p0[0], by = p2[1] - p0[1], bz = p2[2] - p0[2];
      const cx = ay * bz - az * by, cy = az * bx - ax * bz, cz = ax * by - ay * bx;
      const flip = (cx * nExp[0] + cy * nExp[1] + cz * nExp[2]) < 0;

      const uLen = Math.hypot(ax, ay, az) || 1;
      const ux = ax / uLen, uy = ay / uLen, uz = az / uLen;
      const nLen = Math.hypot(cx, cy, cz) || 1;
      const nx = cx / nLen, ny = cy / nLen, nz = cz / nLen;
      const vx = ny * uz - nz * uy, vy = nz * ux - nx * uz, vz = nx * uy - ny * ux;

      pts.forEach((p) => {
        pos.push(p[0], p[1], p[2]);
        const dx = p[0] - p0[0], dy = p[1] - p0[1], dz = p[2] - p0[2];
        uvs.push((dx * ux + dy * uy + dz * uz) * s, (dx * vx + dy * vy + dz * vz) * s);
      });

      if (pts.length === 3) {
        if (!flip) idx.push(base, base + 1, base + 2);
        else idx.push(base, base + 2, base + 1);
      } else if (pts.length === 4) {
        if (!flip) idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
        else idx.push(base, base + 2, base + 1, base, base + 3, base + 2);
      }
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, mat);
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
  // 2. 组件四（基底先行）：滨水石材广场、矩形镜面水池、折线石材坐凳、三孔牌坊与树阵
  // =========================================================================
  // 主楼浅灰花岗岩基座地坪 + 东侧临水深灰板岩亲水平台
  addBox(-28.5, 16.0, -0.75, elevY, -33.0, 33.0, mats.plazaLightStone, '交叉学科大楼浅灰花岗岩主广场铺装', 0.14);
  addBox(16.0, 38.5, -0.75, elevY, -33.0, 33.0, mats.plazaDarkSlate, '东侧滨水深灰板岩亲水平台铺装', 0.18);

  // 规整矩形镜面水池/景观水渠（x ∈ [23.8, 34.2], z ∈ [-29.5, 29.5]）
  const pX0 = 23.8, pX1 = 34.2, pZ0 = -29.5, pZ1 = 29.5;
  addBox(pX0, pX1, -0.45, -0.15, pZ0, pZ1, mats.poolBasin, '滨水矩形镜面水池深灰池底');
  addBox(pX0 + 0.25, pX1 - 0.25, -0.15, poolY, pZ0 + 0.25, pZ1 - 0.25, mats.mirrorWater, '矩形镜面水池（高反射倒影水面）');
  // 水池四周波浪纹浅灰花岗岩压顶池壁与亲水汀步叠水堰
  addBox(pX0 - 0.35, pX0 + 0.25, elevY, elevY + 0.12, pZ0 - 0.35, pZ1 + 0.35, mats.benchStone, '镜面水池西侧花岗岩池沿压顶');
  addBox(pX1 - 0.25, pX1 + 0.35, elevY, elevY + 0.12, pZ0 - 0.35, pZ1 + 0.35, mats.benchStone, '镜面水池东侧花岗岩池沿压顶');
  addBox(pX0 - 0.35, pX1 + 0.35, elevY, elevY + 0.12, pZ0 - 0.35, pZ0 + 0.25, mats.benchStone, '镜面水池北侧池沿压顶');
  addBox(pX0 - 0.35, pX1 + 0.35, elevY, elevY + 0.12, pZ1 - 0.25, pZ1 + 0.35, mats.benchStone, '镜面水池南侧池沿压顶');
  [-10.0, 10.0].forEach((wz) => {
    addBox(pX0 + 0.25, pX1 - 0.25, poolY - 0.04, poolY + 0.06, wz - 0.35, wz + 0.35, mats.plazaDarkSlate, '水池横向景观叠水石堰');
  });

  // 折线/斜切面石材景观坐凳（严格还原图1右前景标志性梯形斜切混凝土长凳）
  const benchConfigs = [
    { x0: 19.2, x1: 20.3, z0: 10.5, z1: 21.5, bevelZ: 0.95 },
    { x0: 19.2, x1: 20.3, z0: -21.5, z1: -10.5, bevelZ: 0.95 },
    { x0: 8.5,  x1: 16.5, z0: 21.8, z1: 22.9, bevelX: 0.85 }
  ];
  benchConfigs.forEach((b, idx) => {
    const bh = 0.82;
    if (b.bevelZ) {
      addHex([
        [b.x0, elevY, b.z0], [b.x1, elevY, b.z0],
        [b.x1 - 0.12, elevY + bh, b.z0 + b.bevelZ], [b.x0 + 0.12, elevY + bh, b.z0 + b.bevelZ],
        [b.x0, elevY, b.z1], [b.x1, elevY, b.z1],
        [b.x1 - 0.12, elevY + bh, b.z1 - b.bevelZ], [b.x0 + 0.12, elevY + bh, b.z1 - b.bevelZ]
      ], mats.benchStone, `滨水广场折线斜切石材景观坐凳 #${idx + 1}`, 0.25);
    } else {
      addHex([
        [b.x0, elevY, b.z0], [b.x1, elevY, b.z0],
        [b.x1 - b.bevelX, elevY + bh, b.z0 + 0.12], [b.x0 + b.bevelX, elevY + bh, b.z0 + 0.12],
        [b.x0, elevY, b.z1], [b.x1, elevY, b.z1],
        [b.x1 - b.bevelX, elevY + bh, b.z1 - 0.12], [b.x0 + b.bevelX, elevY + bh, b.z1 - 0.12]
      ], mats.benchStone, `南侧广场折线斜切石材景观坐凳`, 0.25);
    }
  });

  // 临街嵌入式石材景墙墩与修剪绿篱（还原图2右下前景石材框景墙）
  const wallPiers = [];
  for (let zp = -26.0; zp <= -14.0; zp += 4.0) {
    wallPiers.push({ x: 21.5, y: elevY + 0.75, z: zp, w: 0.45, h: 1.50, d: 1.85 });
  }
  addInst(wallPiers, new THREE.BoxGeometry(1, 1, 1), mats.benchStone, (p, d) => {
    d.position.set(p.x, p.y, p.z); d.rotation.set(0, 0, 0); d.scale.set(p.w, p.h, p.d);
  }, '北侧临街石材框景矮墙阵列');
  addBox(21.3, 21.7, elevY, elevY + 0.95, -27.2, -13.0, mats.hedge, '北侧景墙间修剪绿篱带');

  // 水渠北端三孔拱门石材景观坊（还原图1左中远景水渠尽头标志性三孔拱门）
  const archX = 29.0, archZ = -31.2;
  addBox(archX - 4.4, archX + 4.4, elevY, elevY + 4.6, archZ - 0.55, archZ + 0.55, mats.archMonumentStone, '水渠端头三孔石材景观拱门坊', 0.22);
  addBox(archX - 4.65, archX + 4.65, elevY + 4.45, elevY + 4.85, archZ - 0.70, archZ + 0.70, mats.benchStone, '三孔拱门顶部石材挑檐');
  [-2.75, 0.0, 2.75].forEach((ox, i) => {
    const aw = i === 1 ? 1.75 : 1.35, ah = i === 1 ? 3.25 : 2.85;
    addBox(archX + ox - aw * 0.5, archX + ox + aw * 0.5, elevY, elevY + ah, archZ - 0.62, archZ + 0.62, mats.poolBasin, `三孔景观坊券洞 #${i + 1}`);
  });

  // =========================================================================
  // 3. 组件一：斜切多面体主轮廓、顶部微倾双翼、中央采光中缝与底部锐角内收造型
  // =========================================================================
  // 3.1 参数化高程与斜切轮廓包络函数
  // 南翼 (+Z, 图1右侧主力立面): 屋顶由 +X 门框角 (20.60u) 向 -X 外翼角 (23.60u) 微倾抬升
  const yRoofSouth = (x) => 22.10 - 1.50 * (x / 16.4);
  // 北翼 (-Z, 图2左侧主力立面): 屋顶由 -X 外翼角 (20.20u) 向 +X 主棱角 (23.20u) 挺拔抬升
  const yRoofNorth = (x) => 21.70 + 1.50 * (x / 16.4);
  // 底部锐角内收线 (图1、图4 底层局部内收斜切悬挑角): 沿 X 从 1.85u 斜切抬升至 3.65u
  const yUndercut = (x) => 2.75 - 0.90 * (x / 16.4);

  // 3.2 底层内退暗色玻璃基座与暖光门厅（位于底部锐角悬挑角下方，x ∈ [-14.2, 14.2], z ∈ [-13.6, 13.6]）
  addBox(-14.2, 14.2, elevY, 4.20, -13.6, -4.6, mats.undercutDarkGlass, '北翼底层内收暗色玻璃架空基座');
  addBox(-14.2, 14.2, elevY, 4.20, 4.6, 13.6, mats.undercutDarkGlass, '南翼底层内收暗色玻璃架空基座');
  addBox(-13.6, 13.6, elevY + 0.3, 3.85, -13.2, -5.0, mats.warmInteriorGlow, '北翼底层架空门厅暖色内透光核');
  addBox(-13.6, 13.6, elevY + 0.3, 3.85, 5.0, 13.2, mats.warmInteriorGlow, '南翼底层架空门厅暖色内透光核');

  // 3.3 南北两翼主楼核心体（夹 X ∈ [-3.2, +1.2] 贯通上下内凹玻璃采光中缝，以及 Z ∈ [-5.2, +5.2] 穿堂中庭峡谷）
  // 我们将南北两翼各拆解为：西段翼体 (x ∈ [-15.8, -3.2]) 与 东段翼体 (x ∈ [+1.2, +14.8])
  const wingSegmentsX = [
    { name: '西段翼体', x0: -15.8, x1: -3.2 },
    { name: '东段翼体', x0: 1.2,   x1: 14.8 }
  ];

  wingSegmentsX.forEach((seg) => {
    // 南翼 (+Z 侧, z ∈ [5.2, 15.8]) 斜顶主体与底部锐角斜切悬挑底板 (Soffit)
    const ys0 = yRoofSouth(seg.x0) - 0.35, ys1 = yRoofSouth(seg.x1) - 0.35;
    const yb0 = yUndercut(seg.x0), yb1 = yUndercut(seg.x1);
    addHex([
      [seg.x0, yb0, 5.2], [seg.x1, yb1, 5.2], [seg.x1, ys1, 5.2], [seg.x0, ys0, 5.2],
      [seg.x0, yb0, 15.6], [seg.x1, yb1, 15.6], [seg.x1, ys1, 15.6], [seg.x0, ys0, 15.6]
    ], mats.louverBackGlass, `南翼${seg.name}半透明浅蓝灰玻璃幕墙核心`, 0.20);

    // 南翼幕墙背后的暖黄色室内发光楼层带（还原图4夜间/傍晚百叶内透暖光）
    for (let fl = 1; fl <= 7; fl++) {
      const fy0 = 2.8 + fl * 2.35, fy1 = fy0 + 1.15;
      addBox(seg.x0 + 0.4, seg.x1 - 0.4, fy0, fy1, 14.5, 15.25, mats.warmInteriorGlow, `南翼${seg.name}第${fl + 1}层室内暖光透射层`);
    }

    // 南翼底部锐角内切悬挑石材底板（从 z=13.6, y=elevY+1.4 斜切外挑至 z=16.2, y=yb）
    addHex([
      [seg.x0, elevY + 1.35, 13.5], [seg.x1, elevY + 1.35, 13.5],
      [seg.x1, yb1 + 0.30, 13.5], [seg.x0, yb0 + 0.30, 13.5],
      [seg.x0, yb0, 16.25], [seg.x1, yb1, 16.25],
      [seg.x1, yb1 + 0.32, 16.25], [seg.x0, yb0 + 0.32, 16.25]
    ], mats.underSoffit, `南翼${seg.name}底部锐角内收斜切悬挑角底板`, 0.18);

    // 南翼顶部微倾纯白石材压顶挑檐
    addHex([
      [seg.x0 - 0.1, ys0 - 0.1, 5.1], [seg.x1 + 0.1, ys1 - 0.1, 5.1],
      [seg.x1 + 0.1, ys1 + 0.38, 5.1], [seg.x0 - 0.1, ys0 + 0.38, 5.1],
      [seg.x0 - 0.1, ys0 - 0.1, 16.35], [seg.x1 + 0.1, ys1 - 0.1, 16.35],
      [seg.x1 + 0.1, ys1 + 0.38, 16.35], [seg.x0 - 0.1, ys0 + 0.38, 16.35]
    ], mats.whiteStone, `南翼${seg.name}顶部微倾石材檐口`, 0.16);

    // 北翼 (-Z 侧, z ∈ [-15.8, -5.2]) 斜顶主体与底部锐角斜切悬挑底板
    const yn0 = yRoofNorth(seg.x0) - 0.35, yn1 = yRoofNorth(seg.x1) - 0.35;
    addHex([
      [seg.x0, yb0, -15.6], [seg.x1, yb1, -15.6], [seg.x1, yn1, -15.6], [seg.x0, yn0, -15.6],
      [seg.x0, yb0, -5.2], [seg.x1, yb1, -5.2], [seg.x1, yn1, -5.2], [seg.x0, yn0, -5.2]
    ], mats.louverBackGlass, `北翼${seg.name}半透明浅蓝灰玻璃幕墙核心`, 0.20);

    for (let fl = 1; fl <= 7; fl++) {
      const fy0 = 2.8 + fl * 2.35, fy1 = fy0 + 1.15;
      addBox(seg.x0 + 0.4, seg.x1 - 0.4, fy0, fy1, -15.25, -14.5, mats.warmInteriorGlow, `北翼${seg.name}第${fl + 1}层室内暖光透射层`);
    }

    addHex([
      [seg.x0, yb0, -16.25], [seg.x1, yb1, -16.25],
      [seg.x1, yb1 + 0.32, -16.25], [seg.x0, yb0 + 0.32, -16.25],
      [seg.x0, elevY + 1.35, -13.5], [seg.x1, elevY + 1.35, -13.5],
      [seg.x1, yb1 + 0.30, -13.5], [seg.x0, yb0 + 0.30, -13.5]
    ], mats.underSoffit, `北翼${seg.name}底部锐角内收斜切悬挑角底板`, 0.18);

    addHex([
      [seg.x0 - 0.1, yn0 - 0.1, -16.35], [seg.x1 + 0.1, yn1 - 0.1, -16.35],
      [seg.x1 + 0.1, yn1 + 0.38, -16.35], [seg.x0 - 0.1, yn0 + 0.38, -16.35],
      [seg.x0 - 0.1, yn0 - 0.1, -5.1], [seg.x1 + 0.1, yn1 - 0.1, -5.1],
      [seg.x1 + 0.1, yn1 + 0.38, -5.1], [seg.x0 - 0.1, yn0 + 0.38, -5.1]
    ], mats.whiteStone, `北翼${seg.name}顶部微倾石材檐口`, 0.16);
  });

  // 3.4 两翼体块之间贯通上下的内凹玻璃采光中缝（x ∈ [-3.2, +1.2]，参考图2、图4）
  const slotX0 = -3.2, slotX1 = 1.2;
  addBox(slotX0, slotX1, elevY, 21.4, 13.8, 14.8, mats.slotGlass, '南立面贯通上下内凹玻璃采光中缝');
  addBox(slotX0, slotX1, elevY, 21.4, -14.8, -13.8, mats.slotGlass, '北立面贯通上下内凹玻璃采光中缝');
  addBox(slotX0 + 0.3, slotX1 - 0.3, elevY + 1.0, 20.6, 13.2, 13.75, mats.warmInteriorGlow, '南侧采光中缝暖色内透光腔');
  addBox(slotX0 + 0.3, slotX1 - 0.3, elevY + 1.0, 20.6, -13.75, -13.2, mats.warmInteriorGlow, '北侧采光中缝暖色内透光腔');
  // 采光中缝两侧白色石材内折封边墙
  [slotX0, slotX1].forEach((sx) => {
    addBox(sx - 0.18, sx + 0.18, elevY, 21.5, 14.6, 16.0, mats.whiteStone, '南侧采光中缝竖向石材内退侧壁');
    addBox(sx - 0.18, sx + 0.18, elevY, 21.5, -16.0, -14.6, mats.whiteStone, '北侧采光中缝竖向石材内退侧壁');
  });

  // 3.5 东侧 (+X) 与西侧 (-X) 雕塑感斜切多面体巨型白石门框（含侧面斜切折线与底部锐角内切）
  // 东侧 (+X, x ∈ [13.2, 16.8]) 南北两座多面体斜切白石巨墩（还原图1左、图2右、图3正面的立体折面）
  // 北巨墩 (-Z 侧): 底部由 z=-11.8 斜切外展至 z=-16.4 (Y=knuckleY=4.6)，再向内收分至顶部 z=-13.6 (Y=23.20)
  const eastNorthPierFaces = [
    // 正东外立面折面 (+X)
    { pts: [[16.6, elevY, -10.4], [16.6, elevY, -14.8], [16.8, knuckleY, -16.4], [16.6, knuckleY, -10.2]], normal: [1, 0, 0] },
    { pts: [[16.6, knuckleY, -10.2], [16.8, knuckleY, -16.4], [16.4, 23.20, -13.6], [16.4, 18.20, -9.6]], normal: [1, 0.1, 0] },
    // 侧面斜切三角折面 (还原图2右侧标志性对角斜切折线 Crease)
    { pts: [[16.8, knuckleY, -16.4], [13.5, knuckleY, -16.2], [16.4, 23.20, -13.6]], normal: [0.25, 0.15, -1] },
    { pts: [[13.5, knuckleY, -16.2], [13.5, 22.85, -16.0], [16.4, 23.20, -13.6]], normal: [0.1, 0.1, -1] },
    { pts: [[16.6, elevY, -14.8], [13.5, elevY, -14.8], [13.5, knuckleY, -16.2], [16.8, knuckleY, -16.4]], normal: [0, -0.3, -1] },
    // 内侧斜切壁面 (朝向中庭洞口 +Z)
    { pts: [[16.6, elevY, -10.4], [16.6, knuckleY, -10.2], [13.2, knuckleY, -9.8], [13.2, elevY, -10.0]], normal: [0, 0, 1] },
    { pts: [[16.6, knuckleY, -10.2], [16.4, 18.20, -9.6], [13.2, 18.20, -9.4], [13.2, knuckleY, -9.8]], normal: [0, 0, 1] },
    // 顶部封盖
    { pts: [[13.5, 22.85, -16.0], [16.4, 23.20, -13.6], [16.4, 18.20, -9.6], [13.2, 18.20, -9.4]], normal: [0, 1, 0] }
  ];
  addFacetedFaces(eastNorthPierFaces, mats.whiteStoneBevel, '东立面北侧斜切多面体白石巨墩（带对角斜切折线）', 0.14);

  // 南巨墩 (+Z 侧): 还原图1左下角极具视觉冲击力的「底部锐角内切悬挑角」与内倾侧壁
  // 底部从 (z=3.2, y=elevY) 沿锐角斜线直切至外侧折点 (z=16.4, y=knuckleY=4.60)，再向顶部 (z=13.6, y=20.60) 收分
  const eastSouthPierFaces = [
    // 正东外立面下三角锐角悬挑面 (+X)
    { pts: [[16.6, elevY, 3.2], [16.6, knuckleY, 9.8], [16.8, knuckleY, 16.4]], normal: [1, 0, 0] },
    // 正东外立面上梯形主折面 (+X)
    { pts: [[16.6, knuckleY, 9.8], [16.8, knuckleY, 16.4], [16.4, 20.60, 13.6], [16.4, 17.60, 9.2]], normal: [1, 0.1, 0] },
    // 底部锐角斜切悬挑底板 (Soffit, 朝向东南下方)
    { pts: [[16.6, elevY, 3.2], [16.8, knuckleY, 16.4], [13.5, knuckleY, 16.2], [13.5, elevY, 3.2]], normal: [0, -0.8, 0.6] },
    // 南侧外立面斜切三角折面 (+Z)
    { pts: [[16.8, knuckleY, 16.4], [16.4, 20.60, 13.6], [13.5, knuckleY, 16.2]], normal: [0.2, 0.15, 1] },
    { pts: [[13.5, knuckleY, 16.2], [16.4, 20.60, 13.6], [13.5, 20.85, 16.0]], normal: [0.1, 0.1, 1] },
    // 内侧斜切壁面 (朝向中庭洞口 -Z)
    { pts: [[16.6, elevY, 3.2], [13.5, elevY, 3.2], [13.2, knuckleY, 9.4], [16.6, knuckleY, 9.8]], normal: [0, 0.4, -1] },
    { pts: [[16.6, knuckleY, 9.8], [13.2, knuckleY, 9.4], [13.2, 17.60, 9.0], [16.4, 17.60, 9.2]], normal: [0, 0, -1] },
    // 顶部封盖
    { pts: [[16.4, 17.60, 9.2], [16.4, 20.60, 13.6], [13.5, 20.85, 16.0], [13.2, 17.60, 9.0]], normal: [0, 1, 0] }
  ];
  addFacetedFaces(eastSouthPierFaces, mats.whiteStoneBevel, '东立面南侧斜切多面体白石巨墩（含底部锐角内切悬挑角）', 0.14);

  // 东立面巨型洞口顶部斜切白石过梁 (连接南北两巨墩顶部，Y 从北端 23.20u 斜切过渡至南端 20.60u)
  addHex([
    [13.2, 18.20, -10.2], [16.4, 18.20, -10.2], [16.4, 23.20, -13.6], [13.2, 22.85, -13.6],
    [13.2, 17.60, 10.2],  [16.4, 17.60, 10.2],  [16.4, 20.60, 13.6],  [13.2, 20.85, 13.6]
  ], mats.whiteStoneBevel, '东立面巨型中庭洞口顶部斜切白石过梁', 0.14);

  // 西立面 (-X, x ∈ [-16.6, -13.8]) 斜切多面体门框墩与高空连桥过梁（与东立面呼应，形成穿堂峡谷）
  addHex([
    [-16.6, elevY, -14.8], [-14.2, elevY, -14.8], [-14.2, 20.25, -16.0], [-16.4, 20.25, -13.8],
    [-16.6, elevY, -6.5],  [-14.2, elevY, -6.5],  [-14.2, 20.25, -6.2],  [-16.4, 20.25, -6.2]
  ], mats.whiteStone, '西立面北侧斜切白石门墩', 0.15);
  addHex([
    [-16.6, elevY, 6.5],  [-14.2, elevY, 6.5],  [-14.2, 23.55, 6.2],  [-16.4, 23.55, 6.2],
    [-16.6, elevY, 14.8], [-14.2, elevY, 14.8], [-14.2, 23.55, 16.0], [-16.4, 23.55, 13.8]
  ], mats.whiteStone, '西立面南侧高耸斜切白石门墩(峰值23.6u)', 0.15);
  addHex([
    [-16.4, 16.8, -10.0], [-14.0, 16.8, -10.0], [-14.0, 20.25, -10.0], [-16.4, 20.25, -10.0],
    [-16.4, 16.8, 10.0],  [-14.0, 16.8, 10.0],  [-14.0, 23.55, 10.0],  [-16.4, 23.55, 10.0]
  ], mats.whiteStone, '西立面穿堂中庭顶部斜向连体过梁', 0.15);

  // =========================================================================
  // 4. 组件二：渐变律动竖向百叶幕墙系统（1368 段三维空间波浪扭转 InstancedMesh）
  // =========================================================================
  // 提取南(+Z)、北(-Z)双主立面左翼与右翼的 X 坐标序列（避开中间 [-3.2, +1.2] 采光中缝）
  const louverColsX = [];
  for (let x = -15.4; x <= -3.55; x += 0.78) louverColsX.push(x); // 西翼 16 列
  for (let x = 1.55; x <= 14.90; x += 0.70) louverColsX.push(x);  // 东翼 20 列 (共 36 列/面 × 2 面 = 72 列)

  const nSegY = 18;
  const louverSegments = [];

  [1, -1].forEach((sideZ) => {
    const zBase = sideZ * 15.82;
    louverColsX.forEach((x0, cIdx) => {
      const yBot = yUndercut(x0);
      const yTop = (sideZ > 0 ? yRoofSouth(x0) : yRoofNorth(x0)) - 0.18;
      const totalH = yTop - yBot;
      const dy = totalH / nSegY;

      // 三维波浪律动函数：在建筑中段高度处产生流畅的传播波浪折线位移(dx)、外凸深度渐变(dOut)与叶片扭转角(twist)
      const evalWave = (y) => {
        const yn = (y - yBot) / totalH; // 0..1
        // 钟形包络集中在中段高度 (yn ∈ [0.18, 0.85])，上下两端平滑归零收口于檐口与底板
        const env = Math.pow(Math.sin(Math.PI * yn), 2.2);
        // 沿立面斜向传播的双频波浪相位（还原图1、图2中段斜向起伏的波浪折线韵律）
        const phase1 = (y - 11.2) * 0.52 - sideZ * x0 * 0.24;
        const phase2 = (y - 8.5) * 0.85 + x0 * 0.32;
        const wave = Math.sin(phase1) + 0.42 * Math.cos(phase2);
        const dx = env * 0.34 * wave;
        const dOut = 0.36 + env * 0.36 * (0.5 + 0.5 * Math.cos(phase1 - 0.4));
        const twist = env * 0.56 * Math.cos(phase1) * sideZ;
        return { x: x0 + dx, y, dOut, twist };
      };

      for (let s = 0; s < nSegY; s++) {
        const w0 = evalWave(yBot + s * dy);
        const w1 = evalWave(yBot + (s + 1) * dy);
        const xm = (w0.x + w1.x) * 0.5;
        const ym = (w0.y + w1.y) * 0.5;
        const dm = (w0.dOut + w1.dOut) * 0.5;
        const zm = zBase + sideZ * (dm * 0.5);
        const segLen = Math.hypot(w1.x - w0.x, w1.y - w0.y) + 0.03;
        const tiltZ = -Math.atan2(w1.x - w0.x, w1.y - w0.y);
        const tiltX = sideZ * Math.atan2(w1.dOut - w0.dOut, w1.y - w0.y) * 0.5;
        louverSegments.push({
          x: xm, y: ym, z: zm,
          len: segLen, depth: dm, thick: 0.085,
          rx: tiltX, ry: (w0.twist + w1.twist) * 0.5, rz: tiltZ
        });
      }

      // 底层锐角内收悬挑区斜向收分百叶肋条（从外缘 (x0, yBot, zBase) 斜向内收连接至地面基座）
      const zIn = sideZ * 13.55, yIn = elevY + 0.25;
      const dzU = (zBase - zIn), dyU = (yBot - yIn);
      const uLen = Math.hypot(dzU, dyU);
      louverSegments.push({
        x: x0,
        y: (yBot + yIn) * 0.5,
        z: (zBase + zIn) * 0.5,
        len: uLen,
        depth: 0.28,
        thick: 0.09,
        rx: -Math.atan2(dzU, dyU),
        ry: 0,
        rz: 0
      });
    });
  });

  addInst(louverSegments, new THREE.BoxGeometry(1, 1, 1), mats.louverWhite, (seg, d) => {
    d.position.set(seg.x, seg.y, seg.z);
    d.rotation.set(seg.rx, seg.ry, seg.rz);
    d.scale.set(seg.thick, seg.len, seg.depth);
  }, `双主立面三维波浪渐变扭转纯白竖向遮阳百叶阵列 (${louverSegments.length} 段)`);

  // =========================================================================
  // 5. 组件三：侧面巨型异形穿堂中庭洞口（深蓝反光玻璃幕墙 + 暖木色内庭院格栅 + 斜向钢网架）
  // =========================================================================
  // 5.1 洞口两侧斜切内壁深蓝色反光网格玻璃幕墙（参考图2右、图3正面左右两翼蓝色玻璃面）
  // 北侧斜切蓝玻翼墙 (z ∈ [-9.8, -5.0], x ∈ [11.8, 15.6], 外沿随巨墩斜切、内沿垂直)
  const blueGlassFaces = [
    // 东立面北侧梯形深蓝反光玻璃幕墙 (+X 朝向)
    { pts: [[14.6, elevY, -9.8], [14.6, elevY, -5.0], [14.6, 17.8, -5.0], [15.4, 18.0, -9.4]], normal: [1, 0, 0.15] },
    // 东立面南侧梯形深蓝反光玻璃幕墙 (+X 朝向)
    { pts: [[14.6, elevY, 5.0], [15.2, knuckleY, 9.4], [15.2, 17.4, 9.0], [14.6, 17.4, 5.0]], normal: [1, 0, -0.15] },
    // 洞口北侧向内斜切蓝色玻璃侧壁 (朝向 +Z 中庭开口)
    { pts: [[14.6, elevY, -5.0], [10.2, elevY, -5.0], [10.2, 17.6, -5.0], [14.6, 17.8, -5.0]], normal: [0, 0, 1] },
    // 洞口南侧向内斜切蓝色玻璃侧壁 (朝向 -Z 中庭开口)
    { pts: [[10.2, elevY, 5.0], [14.6, elevY, 5.0], [14.6, 17.4, 5.0], [10.2, 17.4, 5.0]], normal: [0, 0, -1] }
  ];
  addFacetedFaces(blueGlassFaces, mats.atriumBlueGlass, '巨型中庭洞口内壁深蓝色反光玻璃幕墙', 0.18);

  // 5.2 穿堂中庭核心温暖木色/琥珀色格栅立面与斜切内壁（参考图1、图4洞口内部温暖琥珀木色）
  // 中庭南北两道通高暖木色主格栅内墙 (x ∈ [-10.5, 10.2], z = ±5.15)
  addBox(-10.5, 10.2, elevY, 18.2, -5.35, -5.05, mats.warmWoodWall, '穿堂中庭北侧温暖木色/琥珀色通高格栅立面', 0.22);
  addBox(-10.5, 10.2, elevY, 18.2, 5.05, 5.35, mats.warmWoodWall, '穿堂中庭南侧温暖木色/琥珀色通高格栅立面', 0.22);
  // 中庭深处挑空暖木色格栅背景核与连廊挑台 (x ∈ [-4.5, 4.5], z ∈ [-5.1, 5.1])
  addBox(-4.2, 3.8, elevY, 17.8, -5.1, 5.1, mats.warmWoodWall, '中庭核心挑空暖木色竖向格栅体块', 0.20);
  // 洞口左侧（南巨墩内壁）斜向琥珀木色内衬折面（严格还原图1洞口左侧大面积斜切暖木色内壁）
  addFacetedFaces([
    { pts: [[15.8, elevY, 3.3], [10.2, elevY, 5.0], [10.2, 17.4, 5.0], [15.4, 17.4, 8.8]], normal: [-0.25, 0, -1] },
    { pts: [[10.2, 17.4, -5.0], [15.4, 18.0, -9.2], [15.4, 17.4, 8.8], [10.2, 17.4, 5.0]], normal: [0, -1, 0] }
  ], mats.warmWoodWall, '巨型洞口斜切琥珀木色内衬侧壁与顶棚底面', 0.18);

  // 中庭大开口底部斜向石材大台阶与暖光迎宾地坪（图1洞口底部斜坡大台阶）
  for (let st = 0; st < 10; st++) {
    const sx0 = 4.2 + st * 1.15, sx1 = 16.2;
    const sy0 = elevY + st * 0.16, sy1 = sy0 + 0.16;
    addBox(sx0, sx1, sy0, sy1, -4.9, 3.2 + st * 0.18, mats.benchStone, '穿堂中庭入口斜向大台阶');
  }
  addBox(3.8, 10.5, elevY + 1.60, elevY + 1.78, -5.0, 5.0, mats.warmInteriorGlow, '中庭入口二层暖光迎宾平台');

  // 中庭内部斜向结构巨柱与多层挑空天桥连廊（还原图3洞口深处可见的斜柱与楼层挑板）
  const atriumStruts = [];
  [-2.5, 0.0, 2.5].forEach((az) => {
    atriumStruts.push({ x: 6.8, y: 9.2, z: az, len: 16.8, rx: 0.18, rz: -0.14, w: 0.34 });
  });
  for (let fl = 2; fl <= 6; fl++) {
    const by = elevY + fl * 2.45;
    addBox(3.5, 7.2, by - 0.18, by, -5.0, 5.0, mats.whiteStone, `中庭内部第${fl}层挑空连廊桥板`);
    addBox(3.6, 7.1, by, by + 0.42, -5.0, 5.0, mats.slotGlass, `中庭内部第${fl}层玻璃栏板`);
  }

  // 5.3 洞口顶部横跨斜向深色钢结构空间网格雨篷/连桥（参考图1、图3洞口顶部三角形空间钢网架）
  const trussMembers = [];
  const pushBar3D = (pA, pB, thick) => {
    const dx = pB[0] - pA[0], dy = pB[1] - pA[1], dz = pB[2] - pA[2];
    const len = Math.hypot(dx, dy, dz);
    if (len < 1e-4) return;
    trussMembers.push({
      pA, pB,
      xm: (pA[0] + pB[0]) * 0.5,
      ym: (pA[1] + pB[1]) * 0.5,
      zm: (pA[2] + pB[2]) * 0.5,
      len, thick: thick || 0.12
    });
  };

  // 构建顶部斜向双层空间钢网格桁架 (x ∈ [9.8, 16.3], z ∈ [-9.6, 9.2], y 随斜顶从 17.8 过渡至 17.1)
  const nTrussX = 4, nTrussZ = 10;
  const gridPt = (ix, iz, layer) => {
    const u = ix / nTrussX; // 0..1 (x: 10.0 -> 16.2)
    const v = iz / nTrussZ; // 0..1 (z: -9.4 -> +9.0)
    const x = 10.0 + u * 6.2;
    const zSpan = 5.0 + u * 4.2;
    const z = (-1 + 2 * v) * zSpan;
    const yTop = 17.85 - v * 0.65 - (1 - u) * 0.35;
    const y = layer === 0 ? yTop : (yTop - 0.95);
    return [x, y, z];
  };

  for (let ix = 0; ix <= nTrussX; ix++) {
    for (let iz = 0; iz <= nTrussZ; iz++) {
      const pTop = gridPt(ix, iz, 0);
      const pBot = gridPt(ix, iz, 1);
      pushBar3D(pTop, pBot, 0.09);
      if (ix < nTrussX) {
        pushBar3D(pTop, gridPt(ix + 1, iz, 0), 0.13);
        pushBar3D(pBot, gridPt(ix + 1, iz, 1), 0.11);
        pushBar3D(pTop, gridPt(ix + 1, iz, 1), 0.08);
      }
      if (iz < nTrussZ) {
        pushBar3D(pTop, gridPt(ix, iz + 1, 0), 0.13);
        pushBar3D(pBot, gridPt(ix, iz + 1, 1), 0.11);
        pushBar3D(pTop, gridPt(ix, iz + 1, 1), 0.08);
      }
      if (ix < nTrussX && iz < nTrussZ) {
        pushBar3D(pTop, gridPt(ix + 1, iz + 1, 0), 0.09);
        pushBar3D(gridPt(ix + 1, iz, 0), gridPt(ix, iz + 1, 0), 0.09);
      }
    }
  }

  // 渲染空间钢网架与中庭斜撑柱
  const targetVec = new THREE.Vector3();
  addInst(trussMembers, new THREE.BoxGeometry(1, 1, 1), mats.steelTruss, (b, d) => {
    d.position.set(b.xm, b.ym, b.zm);
    targetVec.set(b.pB[0], b.pB[1], b.pB[2]);
    d.lookAt(targetVec);
    d.scale.set(b.thick, b.thick, b.len);
  }, `中庭洞口顶部斜向深色钢结构空间网格雨篷 (${trussMembers.length} 根杆件)`);

  addInst(atriumStruts, new THREE.BoxGeometry(1, 1, 1), mats.mullionSilver, (s, d) => {
    d.position.set(s.x, s.y, s.z);
    d.rotation.set(s.rx, 0, s.rz);
    d.scale.set(s.w, s.len, s.w);
  }, '中庭洞口内部V形斜向结构支撑柱');

  // 采光中缝与蓝玻幕墙银灰铝框竖梃/横梃阵列
  const mullions = [];
  [1, -1].forEach((sideZ) => {
    for (let mx = slotX0 + 0.4; mx <= slotX1 - 0.3; mx += 0.9) {
      mullions.push({ x: mx, y: 10.8, z: sideZ * 14.85, sx: 0.07, sy: 21.0, sz: 0.12 });
    }
    for (let my = 2.4; my <= 20.5; my += 2.2) {
      mullions.push({ x: (slotX0 + slotX1) * 0.5, y: my, z: sideZ * 14.85, sx: slotX1 - slotX0, sy: 0.08, sz: 0.12 });
    }
  });
  addInst(mullions, new THREE.BoxGeometry(1, 1, 1), mats.mullionSilver, (m, d) => {
    d.position.set(m.x, m.y, m.z); d.rotation.set(0, 0, 0); d.scale.set(m.sx, m.sy, m.sz);
  }, '内凹玻璃采光中缝金属窗框网格');

  // =========================================================================
  // 6. 西侧纯白几何配楼与玻璃连廊（还原图1右侧纯白现代附楼体量）
  // =========================================================================
  addBox(-27.2, -18.2, elevY, 10.8, -11.5, 12.5, mats.whiteStone, '西侧艺术教育中心纯白现代几何配楼', 0.16);
  addBox(-27.28, -18.12, elevY, elevY + 0.52, -11.58, 12.58, mats.plazaDarkSlate, '西侧配楼深灰石材勒脚基座');
  addBox(-27.28, -18.12, 10.8, 11.12, -11.58, -11.24, mats.steelTruss, '西侧配楼北金属女儿墙压顶');
  addBox(-27.28, -18.12, 10.8, 11.12, 12.24, 12.58, mats.steelTruss, '西侧配楼南金属女儿墙压顶');
  addBox(-27.28, -26.94, 10.8, 11.12, -11.24, 12.24, mats.steelTruss, '西侧配楼西金属女儿墙压顶');
  addBox(-18.46, -18.12, 10.8, 11.12, -11.24, 12.24, mats.steelTruss, '西侧配楼东金属女儿墙压顶');
  addBox(-27.0, -18.4, 10.82, 11.02, -11.3, 12.3, mats.roofDeck, '西侧几何配楼平屋面');
  addBox(-18.2, -15.6, elevY, 6.2, -4.5, 4.5, mats.slotGlass, '主楼与西侧配楼之间通透玻璃连廊');
  for (let wy = 1.8; wy <= 9.2; wy += 2.3) {
    addBox(-27.28, -18.12, wy, wy + 1.15, -9.8, 10.8, mats.undercutDarkGlass, '西侧配楼水平条窗带');
  }

  // =========================================================================
  // 7. 规则行列式行道树阵（方形石材树池坐凳 + 金黄绿叶乔木）与红枫景石点缀
  // =========================================================================
  const treeGrid = [];
  // 镜面水池西岸双排树阵（图1右前景树阵）
  for (let tz = -26.0; tz <= -10.0; tz += 5.2) {
    treeGrid.push({ x: 18.2, z: tz, h: 5.4, r: 1.45, hasPlanter: true });
    treeGrid.push({ x: 21.8, z: tz, h: 5.1, r: 1.35, hasPlanter: true });
  }
  for (let tz = 10.0; tz <= 26.0; tz += 5.2) {
    treeGrid.push({ x: 18.2, z: tz, h: 5.5, r: 1.48, hasPlanter: true });
    treeGrid.push({ x: 21.8, z: tz, h: 5.2, r: 1.38, hasPlanter: true });
  }
  // 镜面水池东岸沿路单排银杏树阵（图1左侧沿水渠行道树列）
  for (let tz = -27.5; tz <= 27.5; tz += 4.6) {
    treeGrid.push({ x: 36.4, z: tz, h: 5.6, r: 1.45, hasPlanter: true });
  }
  // 南北两侧行道乔木
  for (let tx = -22.0; tx <= 12.0; tx += 6.8) {
    treeGrid.push({ x: tx, z: -23.5, h: 5.2, r: 1.40, hasPlanter: false });
    treeGrid.push({ x: tx, z: 25.0,  h: 5.3, r: 1.42, hasPlanter: false });
  }

  const planterTrees = treeGrid.filter(t => t.hasPlanter);
  // 方形浅灰花岗岩树池外框与黑色树池格栅（还原图1右下前景方形石材树池坐凳）
  addInst(planterTrees, new THREE.BoxGeometry(2.15, 0.36, 2.15), mats.benchStone, (t, d) => {
    d.position.set(t.x, elevY + 0.18, t.z); d.rotation.set(0, 0, 0); d.scale.set(1, 1, 1);
  }, `滨水广场行列式方形石材树池坐凳 (${planterTrees.length} 座)`);
  addInst(planterTrees, new THREE.BoxGeometry(1.55, 0.38, 1.55), mats.poolBasin, (t, d) => {
    d.position.set(t.x, elevY + 0.18, t.z); d.rotation.set(0, 0, 0); d.scale.set(1, 1, 1);
  });

  // 树干与多层饱满金黄绿乔木树冠
  addInst(treeGrid, new THREE.CylinderGeometry(0.09, 0.16, 1, 7), mats.trunk, (t, d) => {
    d.position.set(t.x, elevY + t.h * 0.36, t.z); d.rotation.set(0, 0, 0); d.scale.set(1, t.h * 0.72, 1);
  });
  const treeCrowns = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 1), mats.ginkgoLeaf, treeGrid.length * 2);
  treeCrowns.castShadow = true; treeCrowns.receiveShadow = true;
  treeGrid.forEach((t, i) => {
    dummy.position.set(t.x, elevY + t.h * 0.65, t.z);
    dummy.rotation.set(0.1, i * 0.9, 0);
    dummy.scale.set(t.r, t.h * 0.28, t.r);
    dummy.updateMatrix();
    treeCrowns.setMatrixAt(i * 2, dummy.matrix);

    dummy.position.set(t.x + 0.12, elevY + t.h * 0.86, t.z - 0.10);
    dummy.scale.set(t.r * 0.74, t.h * 0.22, t.r * 0.74);
    dummy.updateMatrix();
    treeCrowns.setMatrixAt(i * 2 + 1, dummy.matrix);
  });
  treeCrowns.instanceMatrix.needsUpdate = true;
  treeCrowns.userData = { info: `${infoBase}<br>子构件: 滨水广场规则行列式银杏/乔木树阵 (${treeGrid.length} 株)` };
  group.add(treeCrowns);

  // 主楼底部锐角悬挑角前侧的草坪岛与红枫景观树（还原图1建筑底部中前景红叶鸡爪槭与草坪）
  addBox(4.0, 15.5, elevY, elevY + 0.16, 16.5, 20.8, mats.lawn, '南侧底层悬挑角前生态草坪带');
  [-1.5, 1.5].forEach((ox, idx) => {
    const mx = 10.5 + ox, mz = 18.4;
    const mpTrunk = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.12, 1.8, 6), mats.trunk);
    mpTrunk.position.set(mx, elevY + 0.9, mz); mpTrunk.castShadow = true; mpTrunk.receiveShadow = true; group.add(mpTrunk);
    const mpCrown = new THREE.Mesh(new THREE.DodecahedronGeometry(1.15, 1), mats.mapleRed);
    mpCrown.position.set(mx, elevY + 2.05, mz); mpCrown.scale.set(1.3, 0.75, 1.2);
    mpCrown.castShadow = true; mpCrown.receiveShadow = true;
    mpCrown.userData = { info: `${infoBase}<br>子构件: 底部悬挑角前红叶鸡爪槭景观树 #${idx + 1}` };
    group.add(mpCrown);
  });

  // 滨水广场现代立柱庭院灯阵列
  const lamps = [];
  for (let lz = -24.0; lz <= 24.0; lz += 12.0) {
    lamps.push({ x: 22.8, z: lz }, { x: 35.0, z: lz });
  }
  addInst(lamps, new THREE.CylinderGeometry(0.11, 0.14, 0.22, 8), mats.plazaDarkSlate, (l, d) => {
    d.position.set(l.x, elevY + 0.11, l.z); d.rotation.set(0, 0, 0); d.scale.set(1, 1, 1);
  });
  addInst(lamps, new THREE.CylinderGeometry(0.05, 0.07, 3.4, 8), mats.steelTruss, (l, d) => {
    d.position.set(l.x, elevY + 1.7, l.z); d.rotation.set(0, 0, 0); d.scale.set(1, 1, 1);
  }, `滨水平台现代庭院灯柱 (${lamps.length} 盏)`);
  addInst(lamps, new THREE.CylinderGeometry(0.14, 0.14, 0.35, 10), mats.lampGlow, (l, d) => {
    d.position.set(l.x, elevY + 3.48, l.z); d.rotation.set(0, 0, 0); d.scale.set(1, 1, 1);
  });

  return group;
}