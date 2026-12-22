const SOUTH_GATE_CONFIG = {
  id: "G1_SOUTH_GATE",
  name: "四川大学江安校区南门 (双层错位花岗岩门楼与题字照壁)",
  replaces: ["G1"],
  replacesPlaza: "南门广场",
  anchor: { x: -252.0, y: 0.0, z: -118.0, rotDeg: 45.0 },
  elevationY: 0.22,
  frontTowerHeight: 7.85,
  rearTowerHeight: 7.35,
  portalHeight: 4.55,
  screenWallHeight: 1.85,
  hedgeHeight: 2.85
};

function buildSouthGateLOD2(gateConfig) {
  const cfg = Object.assign({}, SOUTH_GATE_CONFIG, gateConfig || {});
  const anc = cfg.anchor;
  const group = new THREE.Group();
  group.name = "SouthGate_TwinStoneTowers_LOD3";
  group.position.set(anc.x, anc.y || 0, anc.z);
  group.rotation.y = THREE.MathUtils.degToRad(anc.rotDeg);

  const elevY = cfg.elevationY ?? 0.22;
  const frontH = cfg.frontTowerHeight ?? 7.85;
  const rearH = cfg.rearTowerHeight ?? 7.35;
  const portalH = cfg.portalHeight ?? 4.55;
  const screenH = cfg.screenWallHeight ?? 1.85;
  const hedgeH = cfg.hedgeHeight ?? 2.85;

  const infoBase = `<strong>【核心地标 LOD3】${cfg.name}</strong><br>锚点: (${anc.x}, ${anc.z}), 朝向: ${anc.rotDeg}° | 对称双层错位浅灰白花岗岩门楼(前塔高7.85u / 后塔高7.35u) + 通透人行门洞金属栅栏门 + 深青铜圆形校徽盘 + 中央「四川大学」金字照壁 + 背衬常绿绿篱与红花镶边带`;

  // =========================================================================
  // 1. 程序化高精 PBR 材质与纹理 (严格过滤移动拒马/木花箱/塔吊等临时噪点)
  // =========================================================================

  // 1.1 浅灰白色花岗岩干挂石材纹理 (门楼与照壁主材)
  const graniteTex = (() => {
    const c = document.createElement('canvas'); c.width = 512; c.height = 512;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#d7d8d3'; ctx.fillRect(0, 0, 512, 512);
    let seed = 7411;
    const rand = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
    const tones = ['#dcdcd7', '#d4d5d0', '#e0e1dc', '#cecfca', '#d9dad4', '#d1d2cd'];
    const rows = 12, cols = 6;
    const rh = 512 / rows, cw = 512 / cols;
    for (let r = 0; r < rows; r++) {
      for (let col = 0; col < cols; col++) {
        ctx.fillStyle = tones[Math.floor(rand() * tones.length)];
        ctx.fillRect(col * cw + 1.5, r * rh + 1.5, cw - 3, rh - 3);
      }
    }
    // 细微花岗岩矿物斑点
    for (let i = 0; i < 4800; i++) {
      const gx = rand() * 512, gy = rand() * 512;
      ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.12)' : 'rgba(65,68,72,0.12)';
      ctx.fillRect(gx, gy, 2, 2);
    }
    ctx.strokeStyle = 'rgba(95,98,102,0.34)'; ctx.lineWidth = 2;
    for (let r = 0; r <= rows; r++) {
      ctx.beginPath(); ctx.moveTo(0, r * rh); ctx.lineTo(512, r * rh); ctx.stroke();
    }
    for (let col = 0; col <= cols; col++) {
      ctx.beginPath(); ctx.moveTo(col * cw, 0); ctx.lineTo(col * cw, 512); ctx.stroke();
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
    return t;
  })();

  // 1.2 中央照壁“四 川 大 學”金色立体书法题字贴图 (图1、图2 居中金色校名)
  const scuCalligraphyTex = (() => {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 256;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, 1024, 256);
    const chars = ['四', '川', '大', '學'];
    ctx.font = 'italic bold 118px "KaiTi","STKaiti","Xingkai SC","Songti SC",serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    chars.forEach((ch, idx) => {
      const cx = 192 + idx * 213;
      const cy = 128;
      // 立体浮雕投影与暗边
      ctx.fillStyle = 'rgba(58,40,10,0.62)';
      ctx.fillText(ch, cx + 4, cy + 5);
      // 鎏金渐变填充
      const g = ctx.createLinearGradient(cx, cy - 55, cx, cy + 55);
      g.addColorStop(0.0, '#ffe89a');
      g.addColorStop(0.45, '#d8a234');
      g.addColorStop(1.0, '#8f6314');
      ctx.fillStyle = g;
      ctx.fillText(ch, cx, cy);
      ctx.strokeStyle = 'rgba(255,244,196,0.55)';
      ctx.lineWidth = 2;
      ctx.strokeText(ch, cx, cy);
    });
    const t = new THREE.CanvasTexture(c); t.anisotropy = 4;
    return t;
  })();

  // 1.3 深青铜色/黑灰色圆形校徽浮雕盘贴图 (图1、图2 门洞上方内凹框正中圆盘)
  const emblemDiscTex = (() => {
    const c = document.createElement('canvas'); c.width = 256; c.height = 256;
    const ctx = c.getContext('2d');
    const bg = ctx.createRadialGradient(128, 128, 16, 128, 128, 128);
    bg.addColorStop(0.0, '#46443f');
    bg.addColorStop(0.75, '#34332f');
    bg.addColorStop(1.0, '#22221f');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, 256, 256);

    // 浮雕外环与内环
    ctx.strokeStyle = '#6c685c'; ctx.lineWidth = 10;
    ctx.beginPath(); ctx.arc(128, 128, 114, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = '#858070'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(128, 128, 96, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(128, 128, 68, 0, Math.PI * 2); ctx.stroke();

    // 锦江/望江钟楼与校徽年份浮雕意象
    ctx.fillStyle = '#7b7667';
    ctx.fillRect(114, 80, 28, 72);
    ctx.beginPath(); ctx.moveTo(104, 82); ctx.lineTo(128, 58); ctx.lineTo(152, 82); ctx.closePath(); ctx.fill();
    ctx.fillRect(92, 152, 72, 14);
    ctx.font = 'bold 20px "Segoe UI",Arial,sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#8d8877';
    ctx.fillText('SICHUAN UNIV.', 128, 44);
    ctx.fillText('1896', 128, 194);
    const t = new THREE.CanvasTexture(c); t.anisotropy = 4;
    return t;
  })();

  // 1.4 规整常绿灌木绿篱墙茂密叶片纹理
  const hedgeFoliageTex = (() => {
    const c = document.createElement('canvas'); c.width = 256; c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#25481d'; ctx.fillRect(0, 0, 256, 256);
    let seed = 8831;
    const rand = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
    const greens = ['#2f5a24', '#23441b', '#38682b', '#1c3815', '#407430', '#2a5020'];
    for (let i = 0; i < 3400; i++) {
      ctx.fillStyle = greens[Math.floor(rand() * greens.length)];
      const lx = rand() * 256, ly = rand() * 256;
      ctx.beginPath();
      ctx.ellipse(lx, ly, 2.5 + rand() * 4.5, 2.0 + rand() * 3.5, rand() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
    return t;
  })();

  // 1.5 大尺度方格分缝广场铺装纹理 (图1、图2 前景浅灰白方格分缝石材地面)
  const plazaGridTex = makeGridTex('#c8c9c4', 'rgba(72,76,80,0.42)', 6, 6, 14, 256, '#cecfca');

  const mats = {
    graniteLight: new THREE.MeshStandardMaterial({ map: graniteTex, color: 0xe6dccb, roughness: 0.72, metalness: 0.04 }),
    graniteRecess: new THREE.MeshStandardMaterial({ map: graniteTex, color: 0xc9beac, roughness: 0.78, metalness: 0.04 }),
    graniteTrim: new THREE.MeshStandardMaterial({ color: 0xcabfaa, roughness: 0.64, metalness: 0.05 }),
    graniteBaseDark: new THREE.MeshStandardMaterial({ color: 0x524c45, roughness: 0.86, metalness: 0.05 }),
    emblemBronze: new THREE.MeshStandardMaterial({ map: emblemDiscTex, roughness: 0.40, metalness: 0.62 }),
    emblemRim: new THREE.MeshStandardMaterial({ color: 0x26221e, roughness: 0.40, metalness: 0.70 }),
    grilleMetal: new THREE.MeshStandardMaterial({ color: 0x464f58, roughness: 0.36, metalness: 0.74 }),
    scuGoldSign: new THREE.MeshStandardMaterial({
      map: scuCalligraphyTex, transparent: true, alphaTest: 0.05,
      emissive: 0xe6a832, emissiveIntensity: 0.08,
      roughness: 0.24, metalness: 0.86, envMap: SHARED_SKY_ENV, envMapIntensity: 1.12,
      polygonOffset: true, polygonOffsetFactor: -2
    }),
    lampGlow: new THREE.MeshStandardMaterial({ color: 0xfff3d2, emissive: 0xffe0a3, emissiveIntensity: 0.08, roughness: 0.24 }),
    hedgeWall: new THREE.MeshStandardMaterial({ map: hedgeFoliageTex, roughness: 0.92 }),
    flowerBorderRed: new THREE.MeshStandardMaterial({ color: 0x9c2228, roughness: 0.88 }),
    plazaStone: new THREE.MeshStandardMaterial({ map: plazaGridTex, roughness: 0.82, metalness: 0.04 }),
    laneAsphaltStone: new THREE.MeshStandardMaterial({
      map: makeGridTex('#abaead', 'rgba(65,68,72,0.34)', 8, 8, 12, 256), roughness: 0.84, metalness: 0.04
    }),
    curbStone: new THREE.MeshStandardMaterial({ color: 0xb6babd, roughness: 0.76, metalness: 0.05 }),
    manholeSteel: new THREE.MeshStandardMaterial({ color: 0x6c7278, roughness: 0.52, metalness: 0.65 })
  };
  mats.scuGoldSign.userData.isLampGlobe = true;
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
  // 2. 组件四（基底先行）：南门入口浅灰白大尺度方格分缝石材广场与双翼车行通道
  // =========================================================================
  // 广场总范围：lx ∈ [-18.5, +18.5], lz ∈ [-9.5, +22.0] (无缝接驳川大路外缘与景行路入口)
  addBox(-18.5, 18.5, -0.75, elevY, -9.5, 22.0, mats.plazaStone, '南门浅灰白大尺度方格分缝石材入口广场', 0.16);

  // 左右双翼车行通道铺装带 (位于照壁/绿篱与门楼之间：lx ∈ [-10.65, -6.75] 与 [+6.75, +10.65])
  [-1, 1].forEach((side) => {
    const sideLbl = side < 0 ? '西翼' : '东翼';
    const xA = side < 0 ? -10.65 : 6.75;
    const xB = side < 0 ? -6.75  : 10.65;
    addBox(xA, xB, elevY + 0.004, elevY + 0.018, -9.2, 21.8, mats.laneAsphaltStone, `南门${sideLbl}机动车出入口通道`, 0.22);
    // 车行道两侧低矮花岗岩路缘分界石
    addBox(xA - 0.10, xA + 0.06, elevY, elevY + 0.08, -8.5, 18.0, mats.curbStone, `南门${sideLbl}车行道边界路缘石`);
    addBox(xB - 0.06, xB + 0.10, elevY, elevY + 0.08, -8.5, 18.0, mats.curbStone, `南门${sideLbl}车行道边界路缘石`);
  });

  // 广场地面横向及中轴石材分割线与前景圆形石材嵌边检修井盖 (图2前景细节)
  [-5.5, 0.0, 6.0, 12.5].forEach((pz) => {
    addBox(-18.2, 18.2, elevY + 0.006, elevY + 0.022, pz - 0.07, pz + 0.07, mats.curbStone, '广场横向石材分缝线条');
  });
  const manhole = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.44, 0.03, 20), mats.manholeSteel);
  manhole.position.set(-1.6, elevY + 0.015, -5.8);
  manhole.castShadow = true;
  manhole.receiveShadow = true;
  group.add(manhole);

  // =========================================================================
  // 3. 组件一：左右对称双层错位花岗岩门楼 + 通透矩形人行门洞 + 圆形校徽浮雕盘
  // =========================================================================
  const grilleBars = [];

  [-1, 1].forEach((side) => {
    const sideName = side < 0 ? '西侧' : '东侧';
    // 前段主门楼 X 范围: |lx| ∈ [10.80, 14.80] (宽 4.00u), Z ∈ [-2.00, +1.80]
    // 后段副门楼 X 范围: |lx| ∈ [10.00, 14.00] (向中轴内移 0.80u), Z ∈ [+1.20, +5.40]
    // 贯通矩形人行门洞 X 范围: |lx| ∈ [11.75, 13.75] (宽 2.00u), 净高 Y ∈ [0.22, 4.77]
    const fX0 = side < 0 ? -14.80 : 10.80;
    const fX1 = side < 0 ? -10.80 : 14.80;
    const rX0 = side < 0 ? -14.00 : 10.00;
    const rX1 = side < 0 ? -10.00 : 14.00;
    const pX0 = side < 0 ? -13.75 : 11.75;
    const pX1 = side < 0 ? -11.75 : 13.75;

    const fZ0 = -2.00, fZ1 = 1.80;
    const rZ0 = 1.20,  rZ1 = 5.40;
    const topF = elevY + frontH; // 8.07
    const topR = elevY + rearH;  // 7.57
    const portTopY = elevY + portalH; // 4.77

    // --- 3.1 前段主门楼体块 (左柱 + 右柱 + 顶部实墙门楣 + 内凹石框) ---
    addBox(fX0, pX0, elevY, topF, fZ0, fZ1, mats.graniteLight, `${sideName}前门楼外侧石柱体`, 0.24);
    addBox(pX1, fX1, elevY, topF, fZ0, fZ1, mats.graniteLight, `${sideName}前门楼内侧石柱体`, 0.24);
    // 深灰花岗岩勒脚底座
    addBox(fX0 - 0.08, pX0 + 0.02, elevY, elevY + 0.40, fZ0 - 0.08, fZ1 + 0.08, mats.graniteBaseDark, `${sideName}前门楼外侧石材勒脚`);
    addBox(pX1 - 0.02, fX1 + 0.08, elevY, elevY + 0.40, fZ0 - 0.08, fZ1 + 0.08, mats.graniteBaseDark, `${sideName}前门楼内侧石材勒脚`);

    // 门洞上方内凹矩形石框区域 (Y ∈ [portTopY, 7.05]，核心墙体向内退缩 0.18u，形成清晰凹框立体阴影)
    const nicheTopY = 7.05;
    addBox(pX0, pX1, portTopY, nicheTopY, fZ0 + 0.18, fZ1 - 0.18, mats.graniteRecess, `${sideName}前门楼内凹矩形石框壁龛`, 0.26);
    // 前门楼顶部横额石梁 (Y ∈ [nicheTopY, topF])
    addBox(pX0, pX1, nicheTopY, topF, fZ0, fZ1, mats.graniteLight, `${sideName}前门楼顶部实心石楣`, 0.24);
    // 前门楼顶面微挑压顶石板线条 + 金属滴水收边
    addBox(fX0 - 0.06, fX1 + 0.06, topF - 0.18, topF + 0.06, fZ0 - 0.06, fZ1 + 0.06, mats.graniteTrim, `${sideName}前门楼顶部石材压顶`);
    addBox(fX0 - 0.09, fX1 + 0.09, topF + 0.06, topF + 0.15, fZ0 - 0.09, fZ1 + 0.09, mats.emblemRim, `${sideName}前门楼金属压顶`);
    // 门洞顶部石材过梁贴面线脚 + 内凹暖光门楣灯带
    addBox(pX0 - 0.05, pX1 + 0.05, portTopY - 0.14, portTopY + 0.06, fZ0 + 0.04, fZ1 - 0.04, mats.graniteTrim, `${sideName}人行门洞石门楣线脚`);
    addBox(pX0 + 0.12, pX1 - 0.12, portTopY - 0.18, portTopY - 0.12, fZ0 + 0.45, fZ1 - 0.45, mats.lampGlow, `${sideName}门洞顶部暖光条`);

    // --- 3.2 后段错位副门楼体块 (与前段一前一后、高低错落 0.50u，且保留贯通人行门洞) ---
    addBox(rX0, pX0, elevY, topR, rZ0, rZ1, mats.graniteLight, `${sideName}后段错位副门楼外侧柱体`, 0.24);
    addBox(pX1, rX1, elevY, topR, rZ0, rZ1, mats.graniteLight, `${sideName}后段错位副门楼内侧柱体`, 0.24);
    addBox(rX0 - 0.08, pX0 + 0.02, elevY, elevY + 0.40, rZ0 - 0.06, rZ1 + 0.08, mats.graniteBaseDark, `${sideName}后段副门楼石材勒脚`);
    addBox(pX1 - 0.02, rX1 + 0.08, elevY, elevY + 0.40, rZ0 - 0.06, rZ1 + 0.08, mats.graniteBaseDark, `${sideName}后段副门楼石材勒脚`);
    addBox(pX0, pX1, portTopY, topR, rZ0, rZ1, mats.graniteLight, `${sideName}后段错位副门楼上部门楣`, 0.24);
    addBox(rX0 - 0.05, rX1 + 0.05, topR - 0.16, topR + 0.04, rZ0 - 0.04, rZ1 + 0.06, mats.graniteTrim, `${sideName}后段副门楼顶部石材压顶`);
    addBox(rX0 - 0.08, rX1 + 0.08, topR + 0.04, topR + 0.12, rZ0 - 0.06, rZ1 + 0.08, mats.emblemRim, `${sideName}后段副门楼金属压顶`);

    // --- 3.3 深青铜色/黑灰色圆形校徽浮雕盘 (嵌于门洞上方内凹石框正中) ---
    const embX = (pX0 + pX1) * 0.5;
    const embY = 5.95;
    const embR = 0.72;
    // 正面 (-Z) 与背面 (+Z) 双面配置圆形校徽浮雕盘
    [-1, 1].forEach((dirZ) => {
      const ez = dirZ < 0 ? (fZ0 + 0.14) : (fZ1 - 0.14);
      const discRim = new THREE.Mesh(new THREE.CylinderGeometry(embR, embR + 0.03, 0.12, 28), mats.emblemRim);
      discRim.rotation.x = Math.PI * 0.5;
      discRim.position.set(embX, embY, ez);
      discRim.castShadow = true; discRim.receiveShadow = true;
      discRim.userData = { info: `${infoBase}<br>子构件: ${sideName}门楼深青铜色圆形校徽浮雕盘` };
      group.add(discRim);

      const facePlane = new THREE.Mesh(new THREE.CircleGeometry(embR - 0.02, 28), mats.emblemBronze);
      facePlane.position.set(embX, embY, ez + dirZ * 0.072);
      if (dirZ < 0) facePlane.rotation.y = Math.PI;
      facePlane.receiveShadow = true;
      facePlane.userData = { info: `${infoBase}<br>子构件: ${sideName}门楼圆形校徽浮雕表面` };
      group.add(facePlane);
    });

    // --- 3.4 门洞内金属栅栏门结构 (InstancedMesh 批量生成高挑细杆金属栏门) ---
    const gateZ = -0.35;
    // 门框左右立框与顶底横框
    addBox(pX0, pX0 + 0.07, elevY, portTopY - 0.14, gateZ - 0.04, gateZ + 0.04, mats.grilleMetal, `${sideName}人行门洞金属门框`);
    addBox(pX1 - 0.07, pX1, elevY, portTopY - 0.14, gateZ - 0.04, gateZ + 0.04, mats.grilleMetal, `${sideName}人行门洞金属门框`);
    [elevY + 0.18, elevY + 1.45, elevY + 2.85, portTopY - 0.22].forEach((hy) => {
      addBox(pX0 + 0.04, pX1 - 0.04, hy - 0.035, hy + 0.035, gateZ - 0.035, gateZ + 0.035, mats.grilleMetal, `${sideName}金属栅栏门横梁`);
    });
    // 门洞上方固定装饰竖栅与中下段对开金属栅栏竖杆
    const nBars = 11;
    for (let b = 1; b < nBars; b++) {
      const bx = pX0 + (b / nBars) * (pX1 - pX0);
      grilleBars.push({ x: bx, y: (elevY + portTopY - 0.16) * 0.5, z: gateZ, h: portTopY - 0.16 - elevY });
    }
  });

  addInst(grilleBars, new THREE.BoxGeometry(0.032, 1, 0.032), mats.grilleMetal, (b, d) => {
    d.position.set(b.x, b.y, b.z); d.rotation.set(0, 0, 0); d.scale.set(1, b.h, 1);
  }, `左右人行门洞高挑金属栅栏门竖杆阵列 (${grilleBars.length} 根)`);

  // =========================================================================
  // 4. 组件二：中央“四川大学”校名题字照壁 (lx ∈ [-6.30, +6.30], lz ∈ [-0.38, +0.38])
  // =========================================================================
  const swX0 = -6.30, swX1 = 6.30;
  const swZ0 = -0.38, swZ1 = 0.38;
  const swTopY = elevY + screenH; // 2.07

  // 照壁微外凸深灰花岗岩底座线脚 (Y ∈ [0.22, 0.36])
  addBox(swX0 - 0.08, swX1 + 0.08, elevY, elevY + 0.14, swZ0 - 0.07, swZ1 + 0.07, mats.graniteBaseDark, '中央照壁深灰花岗岩底座线脚');
  // 照壁主体浅灰白色干挂花岗岩墙体 (Y ∈ [0.36, 1.95])
  addBox(swX0, swX1, elevY + 0.14, swTopY - 0.12, swZ0, swZ1, mats.graniteLight, '中央「四川大学」浅灰白花岗岩照壁墙体', 0.28);
  // 照壁顶部微挑浅灰石材压顶线条 (Y ∈ [1.95, 2.11])
  addBox(swX0 - 0.06, swX1 + 0.06, swTopY - 0.12, swTopY + 0.04, swZ0 - 0.05, swZ1 + 0.05, mats.graniteTrim, '中央照壁顶部石材压顶线脚');

  // 照壁正面 (-Z 朝向校外主立面) 居中嵌入金色立体「四 川 大 學」毛笔校名题字
  const scuSignFront = new THREE.Mesh(new THREE.PlaneGeometry(8.2, 1.45), mats.scuGoldSign);
  scuSignFront.position.set(0, elevY + screenH * 0.54, swZ0 - 0.035);
  scuSignFront.rotation.y = Math.PI;
  scuSignFront.receiveShadow = true;
  scuSignFront.userData = { info: `${infoBase}<br>子构件: 中央照壁正面金色立体「四 川 大 學」校名题字` };
  group.add(scuSignFront);

  // 照壁前低矮景观洗墙灯柱阵列（InstancedMesh 2次draw call，昼隐夜显）
  const bollards = [-5.2, -2.6, 0, 2.6, 5.2].map(bx => ({ x: bx, z: swZ0 - 0.85 }));
  addInst(bollards, new THREE.CylinderGeometry(0.08, 0.10, 0.48, 8), mats.emblemRim, (b, d) => {
    d.position.set(b.x, elevY + 0.24, b.z); d.rotation.set(0, 0, 0); d.scale.set(1, 1, 1);
  }, '照壁前景观洗墙矮灯柱');
  addInst(bollards, new THREE.CylinderGeometry(0.07, 0.07, 0.12, 8), mats.lampGlow, (b, d) => {
    d.position.set(b.x, elevY + 0.50, b.z); d.rotation.set(0, 0, 0); d.scale.set(1, 1, 1);
  });

  // =========================================================================
  // 5. 组件三：背衬高大规整修剪绿篱墙与底部红花镶边带 (参考图1、图2)
  // =========================================================================
  const hgX0 = -6.75, hgX1 = 6.75;
  const hgZ0 = 0.48,  hgZ1 = 2.10;
  const hgTopY = elevY + hedgeH; // 3.07

  // 紧贴照壁正后方的高大深绿色常绿灌木绿篱墙 (高度 2.85u > 照壁 1.85u)
  addBox(hgX0, hgX1, elevY + 0.18, hgTopY, hgZ0, hgZ1, mats.hedgeWall, '背衬高大修剪常绿灌木绿篱墙 (高2.85u)', 0.45);
  // 绿篱底部深灰种植台沿挡边
  addBox(hgX0 - 0.12, hgX1 + 0.12, elevY, elevY + 0.22, hgZ0 - 0.08, hgZ1 + 0.08, mats.graniteBaseDark, '绿篱种植池底部石材挡边');

  // 绿篱底部前方两侧点缀低矮红花镶边带 (参考图2照壁左右两端底部的深红花卉带)
  [-1, 1].forEach((side) => {
    const sideLbl = side < 0 ? '西侧' : '东侧';
    const fx0 = side < 0 ? -7.55 : 6.32;
    const fx1 = side < 0 ? -6.32 : 7.55;
    addBox(fx0, fx1, elevY, elevY + 0.16, -0.45, 1.95, mats.graniteBaseDark, `照壁端头${sideLbl}花坛石材挡边`);
    addBox(fx0 + 0.08, fx1 - 0.08, elevY + 0.16, elevY + 0.44, -0.35, 1.85, mats.flowerBorderRed, `绿篱底部${sideLbl}低矮红色花卉镶边带`);
    // 两侧花带后方过渡矮绿篱包角
    addBox(fx0 + 0.10, fx1 - 0.10, elevY + 0.44, elevY + 1.45, 0.55, 1.95, mats.hedgeWall, `${sideLbl}过渡修剪常绿灌木`, 0.45);
  });

  return group;
}