// Architectural-grade extruded rendering of all 124 real WGS-84 OSM campus buildings
// with vivid Sichuan University Jiang'an Campus color palettes, procedural window emissiveMaps
// for night illumination ("万家灯火"), crisp parapets, Wenke crimson top frieze,
// crimson-roof Gymnasium with white structural ribs, and grounded stone plinths.
function buildOSMBuildings() {
  const D = window.SCU_OSM_DATA;
  const U = window.SCU_UTILS;
  const group = new THREE.Group();
  group.name = "OSM_Buildings_Metric";

  // Procedural window emissiveMap aligned exactly with U.makeArchFacadeTex window cells
  function makeWindowEmissiveTex(opts) {
    const {
      cols = 4,
      rows = 4,
      balcony = false,
      seed = 48271,
      litProb = 0.36
    } = opts;
    const sz = 512;
    const c = document.createElement("canvas");
    c.width = sz;
    c.height = sz;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#000000";
    ctx.fillRect(0, 0, sz, sz);

    const cw = sz / cols;
    const rh = sz / rows;
    let s = seed;
    const rand = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
    const tones = ["#ffd68a", "#ffbe66", "#fff0c4", "#f5b05e", "#ffe2a6", "#ffd07a"];

    for (let r = 0; r < rows; r++) {
      for (let col = 0; col < cols; col++) {
        if (rand() > litProb) continue;
        const wx = col * cw + cw * 0.14;
        const wy = r * rh + rh * 0.26;
        const ww = cw * 0.72;
        const wh = rh * (balcony ? 0.56 : 0.52);
        const tone = tones[Math.floor(rand() * tones.length)];
        const alpha = 0.58 + rand() * 0.42;
        const g = ctx.createLinearGradient(wx, wy, wx, wy + wh);
        g.addColorStop(0, tone);
        g.addColorStop(1, "#cc7a2e");
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = g;
        ctx.fillRect(wx, wy, ww, wh);
        // Dark window center mullion
        ctx.fillStyle = "#000000";
        ctx.fillRect(wx + ww * 0.48, wy, 2.5, wh);
        // Balcony railing silhouette for dorm rooms
        if (balcony) {
          ctx.fillRect(wx - 1, wy + wh * 0.64, ww + 2, wh * 0.38);
        }
        ctx.restore();
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = 4;
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  // Subtle solar-panel roof texture for East Dorms
  function makeSolarRoofTex() {
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#3c4652";
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = "#26364a";
    for (let r = 0; r < 4; r++) {
      for (let col = 0; col < 4; col++) {
        ctx.fillRect(col * 64 + 6, r * 64 + 8, 52, 48);
        ctx.strokeStyle = "rgba(180,205,228,0.28)";
        ctx.lineWidth = 1.5;
        ctx.strokeRect(col * 64 + 6, r * 64 + 8, 52, 48);
      }
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 4;
    t.encoding = THREE.sRGBEncoding;
    return t;
  }

  function makeFacadeMat(opts, emOpts, extra) {
    const mat = new THREE.MeshStandardMaterial(Object.assign({
      map: U.makeArchFacadeTex(opts),
      emissiveMap: makeWindowEmissiveTex(Object.assign({
        cols: opts.cols,
        rows: opts.rows,
        balcony: opts.balcony
      }, emOpts)),
      emissive: new THREE.Color(0xffd28a),
      emissiveIntensity: 0.0,
      roughness: 0.72,
      metalness: 0.05
    }, extra || {}));
    mat.userData.isWindowEmissive = true;
    return mat;
  }

  // Subtle dark-mullion curtain wall emissiveMap for 体院馆 (Gymnasium) night interior glow
  function makeGymEmissiveTex() {
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#000000";
    ctx.fillRect(0, 0, 256, 256);
    const cols = 8, rows = 4, cw = 256 / cols, rh = 256 / rows;
    let s = 9941;
    const rand = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
    for (let r = 0; r < rows; r++) {
      for (let col = 0; col < cols; col++) {
        if (r === 0 || rand() > 0.35) {
          const b = r === 0 ? 0.30 : (0.38 + rand() * 0.44);
          ctx.fillStyle = `rgba(218, 162, 92, ${b.toFixed(2)})`;
          ctx.fillRect(col * cw + 3, r * rh + 5, cw - 6, rh - 10);
        }
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = 4;
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  // Distinct, vivid Jiang'an Campus building materials (zero washed-out white walls)
  const mats = {
    // 文科楼群：深炭灰石材 + 顶层朱红柱廊带 + 川西灰瓦坡顶/女儿墙
    wenke: makeFacadeMat(
      { wall: "#3f444a", spandrel: "#32373d", glass: "#243442", glassLight: "#4c6a82", frame: "#6d747c", cols: 5, rows: 4, balcony: false },
      { seed: 1207, litProb: 0.34 },
      { roughness: 0.76, metalness: 0.08 }
    ),
    wenkeCrimsonBand: new THREE.MeshStandardMaterial({ color: 0x7a2e2e, roughness: 0.62, metalness: 0.08 }),
    wenkeRoof: new THREE.MeshStandardMaterial({ color: 0x4a5058, roughness: 0.80, metalness: 0.08 }),

    // 一教 A/B/C/D：暖石灰 + 醒目珊瑚砖红腰带 + 暖棕压顶
    teaching1: makeFacadeMat(
      { wall: "#dcd8d0", spandrel: "#c9694c", glass: "#28485f", glassLight: "#5582a2", frame: "#ede8de", cols: 5, rows: 4, balcony: false },
      { seed: 2309, litProb: 0.42 },
      { roughness: 0.68, metalness: 0.06 }
    ),
    roofT1: new THREE.MeshStandardMaterial({ color: 0x9c7f6c, roughness: 0.80, metalness: 0.05 }),

    // 西园宿舍群 3 套温暖院落色板
    dormOchre: makeFacadeMat(
      { wall: "#d8c29d", spandrel: "#b66850", glass: "#2f475c", glassLight: "#587d99", frame: "#ede5d8", cols: 4, rows: 4, balcony: true },
      { seed: 3413, litProb: 0.44 },
      { roughness: 0.74, metalness: 0.04 }
    ),
    roofDormOchre: new THREE.MeshStandardMaterial({ color: 0xb66850, roughness: 0.78, metalness: 0.04 }),

    dormSage: makeFacadeMat(
      { wall: "#9eb597", spandrel: "#6f886e", glass: "#2d4352", glassLight: "#55798f", frame: "#e6ece4", cols: 4, rows: 4, balcony: true },
      { seed: 4517, litProb: 0.42 },
      { roughness: 0.76, metalness: 0.04 }
    ),
    roofDormSage: new THREE.MeshStandardMaterial({ color: 0x6f886e, roughness: 0.78, metalness: 0.04 }),

    dormTerracotta: makeFacadeMat(
      { wall: "#d4b49a", spandrel: "#a9644e", glass: "#2f4456", glassLight: "#587890", frame: "#ece2d8", cols: 4, rows: 4, balcony: true },
      { seed: 5623, litProb: 0.40 },
      { roughness: 0.74, metalness: 0.04 }
    ),
    roofDormTerracotta: new THREE.MeshStandardMaterial({ color: 0xa9644e, roughness: 0.78, metalness: 0.04 }),

    // 东园宿舍群：暖赭石 与 青灰 交替 + 深灰太阳能板顶
    eastDormOchre: makeFacadeMat(
      { wall: "#d6c7ab", spandrel: "#a99272", glass: "#2d4456", glassLight: "#557992", frame: "#ebe3d4", cols: 4, rows: 4, balcony: true },
      { seed: 6733, litProb: 0.45 },
      { roughness: 0.74, metalness: 0.04 }
    ),
    eastDormSage: makeFacadeMat(
      { wall: "#b6c2bc", spandrel: "#7f928b", glass: "#2b4354", glassLight: "#50788f", frame: "#e4ebe7", cols: 4, rows: 4, balcony: true },
      { seed: 7841, litProb: 0.42 },
      { roughness: 0.74, metalness: 0.04 }
    ),
    roofSolar: new THREE.MeshStandardMaterial({ map: makeSolarRoofTex(), roughness: 0.56, metalness: 0.32 }),

    // 实验楼 / 一基 / 二基：珊瑚砖红 与 暖砂岩 交替 + 蓝青幕墙窗
    labBrick: makeFacadeMat(
      { wall: "#ce725a", spandrel: "#a65542", glass: "#365d78", glassLight: "#5d90b0", frame: "#ece3d9", cols: 5, rows: 4, balcony: false },
      { seed: 8951, litProb: 0.38 },
      { roughness: 0.68, metalness: 0.08 }
    ),
    labSand: makeFacadeMat(
      { wall: "#e0d9cc", spandrel: "#bfa98d", glass: "#365d78", glassLight: "#6093b2", frame: "#ede8de", cols: 5, rows: 4, balcony: false },
      { seed: 9067, litProb: 0.36 },
      { roughness: 0.68, metalness: 0.08 }
    ),

    // 餐厅：陶红挑檐 + 暖砂岩 + 通透暖窗
    dining: makeFacadeMat(
      { wall: "#e3d3bc", spandrel: "#c45d44", glass: "#3b6572", glassLight: "#76a2ad", frame: "#f0e8dc", cols: 4, rows: 3, balcony: false },
      { seed: 1123, litProb: 0.58 },
      { roughness: 0.64, metalness: 0.08 }
    ),
    roofDiningRed: new THREE.MeshStandardMaterial({ color: 0xc45d44, roughness: 0.66, metalness: 0.08 }),

    // 行政楼：暖石灰岩 + 深青铜玻璃
    admin: makeFacadeMat(
      { wall: "#cfc5b6", spandrel: "#8f8372", glass: "#2e4254", glassLight: "#54728a", frame: "#e6dfd4", cols: 4, rows: 4, balcony: false },
      { seed: 2237, litProb: 0.35 },
      { roughness: 0.62, metalness: 0.12 }
    ),

    // 工训 / 工业车间：钢蓝彩钢顶 + 暖灰墙
    industrial: makeFacadeMat(
      { wall: "#dcd7ce", spandrel: "#9a958c", glass: "#35536a", glassLight: "#5e839c", frame: "#e2ded6", cols: 4, rows: 2, balcony: false },
      { seed: 3343, litProb: 0.30 },
      { roughness: 0.74, metalness: 0.12 }
    ),
    roofBlueSteel: new THREE.MeshStandardMaterial({ color: 0x567396, roughness: 0.44, metalness: 0.46 }),

    // 体育馆：鲜明绛红弧顶 + 白色结构肋 + 蓝灰反光幕墙（带暗格内透 emissiveMap）
    gymWall: new THREE.MeshStandardMaterial({
      color: 0x3f647c,
      emissiveMap: makeGymEmissiveTex(),
      emissive: new THREE.Color(0x9a7542),
      emissiveIntensity: 0.0,
      roughness: 0.22,
      metalness: 0.60,
      envMap: U.SHARED_SKY_ENV,
      envMapIntensity: 0.92
    }),
    roofRedFan: new THREE.MeshStandardMaterial({ color: 0xc43c2e, roughness: 0.46, metalness: 0.24 }),
    gymRibWhite: new THREE.MeshStandardMaterial({ color: 0xebe6dc, roughness: 0.50, metalness: 0.16 }),

    // 医院：温润米砂岩 + 青灰压顶
    hospital: makeFacadeMat(
      { wall: "#dfd7ca", spandrel: "#8da39d", glass: "#2e4c5e", glassLight: "#5a8298", frame: "#ede8de", cols: 5, rows: 4, balcony: false },
      { seed: 4451, litProb: 0.48 },
      { roughness: 0.68, metalness: 0.06 }
    ),

    // 教学/通用学院楼：暖象牙砂岩 + 赭石腰线 + 青灰压顶
    academic: makeFacadeMat(
      { wall: "#ded6c6", spandrel: "#bfa98d", glass: "#2f4e66", glassLight: "#5d84a2", frame: "#ece6da", cols: 4, rows: 4, balcony: false },
      { seed: 5563, litProb: 0.34 },
      { roughness: 0.70, metalness: 0.05 }
    ),
    roofParapet: new THREE.MeshStandardMaterial({ color: 0x5d656e, roughness: 0.80, metalness: 0.08 }),
    roofLabSlate: new THREE.MeshStandardMaterial({ color: 0x505a64, roughness: 0.78, metalness: 0.10 }),
    penthouse: new THREE.MeshStandardMaterial({ color: 0xcbc4b8, roughness: 0.74, metalness: 0.06 }),
    courtyardLawn: new THREE.MeshStandardMaterial({ color: 0x528238, roughness: 0.94 }),
    plinth: new THREE.MeshStandardMaterial({ color: 0x5a5650, roughness: 0.88, metalness: 0.05 })
  };
  mats.gymWall.userData.isWindowEmissive = true;

  const edgeLineMat = new THREE.LineBasicMaterial({ color: 0x262d35, transparent: true, opacity: 0.24 });

  function makeShape(outer, holes) {
    const sh = new THREE.Shape();
    sh.moveTo(outer[0][0], -outer[0][1]);
    for (let i = 1; i < outer.length; i++) sh.lineTo(outer[i][0], -outer[i][1]);
    sh.closePath();
    if (holes && holes.length) {
      for (const h of holes) {
        if (!h || h.length < 3) continue;
        const p = new THREE.Path();
        p.moveTo(h[0][0], -h[0][1]);
        for (let i = 1; i < h.length; i++) p.lineTo(h[i][0], -h[i][1]);
        p.closePath();
        sh.holes.push(p);
      }
    }
    return sh;
  }

  function applyMetricUV(geo, uScale, vScale) {
    const pos = geo.attributes.position;
    const nm = geo.attributes.normal;
    const uv = geo.attributes.uv;
    for (let i = 0; i < pos.count; i++) {
      const ny = Math.abs(nm.getY(i));
      if (ny > 0.7) {
        uv.setXY(i, pos.getX(i) * 0.04, pos.getZ(i) * 0.04);
      } else {
        const horiz = Math.abs(nm.getX(i)) > Math.abs(nm.getZ(i)) ? pos.getZ(i) : pos.getX(i);
        uv.setXY(i, horiz * uScale, pos.getY(i) * vScale);
      }
    }
    uv.needsUpdate = true;
  }

  const westDormMats = [
    [mats.dormOchre, mats.roofDormOchre],
    [mats.dormSage, mats.roofDormSage],
    [mats.dormTerracotta, mats.roofDormTerracotta]
  ];
  const eastDormMats = [
    [mats.eastDormOchre, mats.roofSolar],
    [mats.eastDormSage, mats.roofSolar]
  ];
  const labMats = [
    [mats.labBrick, mats.roofLabSlate],
    [mats.labSand, mats.roofLabSlate]
  ];

  // Deterministic integer hash so paired dorm wings share a cohesive courtyard palette
  function hashStr(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return Math.abs(h);
  }

  // Skip OSM buildings replaced by dedicated migrated LOD3 hero modules (一教A/B/C/D & 西园一餐厅、小吃城)
  const REPLACED_BY_HERO_IDS = new Set([604436540, 604436541, 604436542, 604436543, 599571305]);

  let labIdx = 0;
  let eastIdx = 0;
  for (const b of D.buildings) {
    if (b.replacedByHero || REPLACED_BY_HERO_IDS.has(b.id)) continue;
    if (!b.outer || b.outer.length < 3) continue;

    const name = b.name || "";
    const isWenke = /文科/.test(name);
    const isT1 = /^一教/.test(name);
    const isGym = b.category === "gym";
    const isPool = b.category === "pool";
    const isDining = b.category === "dining";
    const isInd = b.category === "industrial";
    const isHospital = b.category === "hospital";
    const isEastDorm = /东园|东校园/.test(name);
    const isDorm = b.category === "dorm";

    let wallMat = mats.academic;
    let roofMat = mats.roofParapet;

    if (isWenke) {
      wallMat = mats.wenke;
      roofMat = mats.wenkeRoof;
    } else if (isT1) {
      wallMat = mats.teaching1;
      roofMat = mats.roofT1;
    } else if (isGym) {
      wallMat = mats.gymWall;
      roofMat = mats.roofRedFan;
    } else if (isPool) {
      wallMat = mats.dining;
      roofMat = mats.roofBlueSteel;
    } else if (isDining) {
      wallMat = mats.dining;
      roofMat = mats.roofDiningRed;
    } else if (isInd) {
      wallMat = mats.industrial;
      roofMat = mats.roofBlueSteel;
    } else if (isHospital) {
      wallMat = mats.hospital;
      roofMat = mats.roofParapet;
    } else if (b.category === "admin") {
      wallMat = mats.admin;
      roofMat = mats.roofParapet;
    } else if (b.category === "lab") {
      const pair = labMats[(hashStr(name || String(b.id)) + labIdx++) % labMats.length];
      wallMat = pair[0];
      roofMat = pair[1];
    } else if (isEastDorm) {
      const pair = eastDormMats[eastIdx++ % eastDormMats.length];
      wallMat = pair[0];
      roofMat = pair[1];
    } else if (isDorm) {
      // Group West dorms by building number name (e.g. 学生宿舍21舍) so twin wings match nicely
      const pair = westDormMats[hashStr(name || String(b.id)) % westDormMats.length];
      wallMat = pair[0];
      roofMat = pair[1];
    }

    const sh = makeShape(b.outer, b.holes);
    const bodyGeo = new THREE.ExtrudeGeometry(sh, { depth: b.height, bevelEnabled: false });
    bodyGeo.rotateX(-Math.PI / 2);
    applyMetricUV(bodyGeo, 1 / 16, 1 / 14.4);

    // ExtrudeGeometry assigns group 0 = top/bottom caps, group 1 = side walls
    const mesh = new THREE.Mesh(bodyGeo, [roofMat, wallMat]);
    mesh.position.y = 0.0;
    mesh.castShadow = true;
    mesh.receiveShadow = true;

    const label = b.name ? `【OSM 实测建筑】${b.name}` : `【OSM 实测建筑】#${b.id}`;
    const detail = `类型: ${b.category} | 估算层数: ${b.levels}F | 高度: ${b.height}m | 实测包络: ${b.w}m × ${b.d}m`;
    mesh.userData = { info: U.makeInfo(label, detail, b.cx, b.cz, b.height) };
    group.add(mesh);

    // Grounded dark stone plinth collar on prominent buildings for maquette weight
    if (!isGym && (isWenke || isT1 || isDining || isHospital || b.category === "admin" || b.category === "lab" || (b.w * b.d > 900))) {
      const pGeo = new THREE.ExtrudeGeometry(sh, { depth: 1.15, bevelEnabled: true, bevelThickness: 0.12, bevelSize: 0.24, bevelSegments: 1 });
      pGeo.rotateX(-Math.PI / 2);
      const pMesh = new THREE.Mesh(pGeo, mats.plinth);
      pMesh.position.y = -0.10;
      pMesh.castShadow = true;
      pMesh.receiveShadow = true;
      group.add(pMesh);
    }

    // Crisp subtle architectural outline
    const edges = new THREE.LineSegments(new THREE.EdgesGeometry(bodyGeo, 28), edgeLineMat);
    group.add(edges);

    // Iconic Wenke crimson top colonnade frieze band below Sichuan grey tile parapet
    if (isWenke && b.height >= 10) {
      const friezeGeo = new THREE.ExtrudeGeometry(sh, { depth: 2.9, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.18, bevelSegments: 1 });
      friezeGeo.rotateX(-Math.PI / 2);
      const frieze = new THREE.Mesh(friezeGeo, mats.wenkeCrimsonBand);
      frieze.position.y = b.height - 3.0;
      frieze.castShadow = true;
      frieze.receiveShadow = true;
      group.add(frieze);
    }

    // Overhanging roof parapet lip (slightly raised trim for depth & shadow)
    if (!isGym) {
      const capGeo = new THREE.ExtrudeGeometry(sh, { depth: 0.9, bevelEnabled: true, bevelThickness: 0.2, bevelSize: 0.45, bevelSegments: 1 });
      capGeo.rotateX(-Math.PI / 2);
      const cap = new THREE.Mesh(capGeo, roofMat);
      cap.position.y = b.height - 0.1;
      cap.castShadow = true;
      cap.receiveShadow = true;
      group.add(cap);
    } else {
      // Sculpted crimson-red fan roof + crisp white structural ribs & skylight band for 体院馆 (Gymnasium)
      const gCapGeo = new THREE.ExtrudeGeometry(sh, { depth: 3.2, bevelEnabled: true, bevelThickness: 1.8, bevelSize: 1.6, bevelSegments: 2 });
      gCapGeo.rotateX(-Math.PI / 2);
      const gCap = new THREE.Mesh(gCapGeo, mats.roofRedFan);
      gCap.position.y = b.height;
      gCap.castShadow = true;
      gCap.receiveShadow = true;
      gCap.userData = { info: U.makeInfo("【实测地标】江安体育馆 (体院馆)", "16 顶点 OSM 实测扇形轮廓 + 标志性绛红色弧顶与白色结构肋条。", b.cx, b.cz, b.height + 3) };
      group.add(gCap);

      const skyRing = new THREE.Mesh(new THREE.CylinderGeometry(16, 18.5, 1.5, 28), mats.gymWall);
      skyRing.position.set(b.cx, b.height + 5.1, b.cz);
      skyRing.castShadow = true;
      skyRing.receiveShadow = true;
      group.add(skyRing);

      const innerCap = new THREE.Mesh(new THREE.CylinderGeometry(11.5, 11.5, 1.85, 28), mats.roofBlueSteel);
      innerCap.position.set(b.cx, b.height + 5.2, b.cz);
      innerCap.castShadow = true;
      innerCap.receiveShadow = true;
      group.add(innerCap);

      for (let ri = 0; ri < 7; ri++) {
        const ang = THREE.MathUtils.degToRad(-120 + ri * 24);
        const rib = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.62, 26), mats.gymRibWhite);
        rib.position.set(b.cx + Math.sin(ang) * 28, b.height + 4.92, b.cz + Math.cos(ang) * 28);
        rib.rotation.y = ang;
        rib.castShadow = true;
        rib.receiveShadow = true;
        group.add(rib);
      }
    }

    // Small rooftop mechanical penthouse on larger academic/lab buildings
    if ((b.category === "teaching" || b.category === "lab" || b.category === "admin") && b.w > 34 && b.d > 34 && (!b.holes || !b.holes.length)) {
      const ph = new THREE.Mesh(new THREE.BoxGeometry(Math.min(18, b.w * 0.26), 2.8, Math.min(14, b.d * 0.22)), mats.penthouse);
      ph.position.set(b.cx, b.height + 2.1, b.cz);
      ph.castShadow = true;
      ph.receiveShadow = true;
      group.add(ph);
    }

    // Green inner courtyard lawns inside multipolygon holes
    if (b.holes && b.holes.length) {
      for (const h of b.holes) {
        if (h.length < 3) continue;
        const hGeo = new THREE.ShapeGeometry(makeShape(h, []));
        hGeo.rotateX(-Math.PI / 2);
        const hMesh = new THREE.Mesh(hGeo, mats.courtyardLawn);
        hMesh.position.y = 0.08;
        hMesh.receiveShadow = true;
        group.add(hMesh);
      }
    }
  }

  return group;
}
