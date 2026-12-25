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
    const brightTones = ["#ffdfa8", "#f7cc84", "#ffebc2"];
    const dimTones = ["#c48a46", "#b37a3a", "#cfa05e"];
    const coolTones = ["#c0d4ea", "#a6c0dc"];

    for (let r = 0; r < rows; r++) {
      for (let col = 0; col < cols; col++) {
        if (rand() > litProb) continue;
        const wx = col * cw + cw * 0.14;
        const wy = r * rh + rh * 0.26;
        const ww = cw * 0.72;
        const wh = rh * (balcony ? 0.56 : 0.52);
        // 3-tier uneven brightness distribution: bright (~28%), dim (~48%), cool/warm accent (~24%)
        const tier = rand();
        let topCol, midCol, botCol, alpha;
        if (tier < 0.14) {
          topCol = "#e4effa";
          midCol = coolTones[Math.floor(rand() * coolTones.length)];
          botCol = "#44586c";
          alpha = 0.42 + rand() * 0.26;
        } else if (tier < 0.42) {
          topCol = "#fff2d6";
          midCol = brightTones[Math.floor(rand() * brightTones.length)];
          botCol = "#8a5220";
          alpha = 0.72 + rand() * 0.24;
        } else {
          topCol = "#dfb676";
          midCol = dimTones[Math.floor(rand() * dimTones.length)];
          botCol = "#4a2c14";
          alpha = 0.34 + rand() * 0.26;
        }
        const g = ctx.createLinearGradient(wx, wy, wx, wy + wh);
        g.addColorStop(0.0, topCol);
        g.addColorStop(0.30, midCol);
        g.addColorStop(1.0, botCol);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = g;
        ctx.fillRect(wx, wy, ww, wh);
        // Crisp dark window center mullion & horizontal transom bar
        ctx.fillStyle = "#000000";
        ctx.fillRect(wx + ww * 0.48, wy, 2.5, wh);
        ctx.fillRect(wx, wy + wh * 0.34, ww, 2.0);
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
    tex.colorSpace = THREE.SRGBColorSpace;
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
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }

  const facadePBRCache = {};
  function getFacadePBR(opts) {
    const key = `${opts.cols || 4}_${opts.rows || 4}_${opts.balcony ? 1 : 0}`;
    if (facadePBRCache[key]) return facadePBRCache[key];
    if (window.SCU_PBR && typeof window.SCU_PBR.makeFacadePBRMaps === "function") {
      facadePBRCache[key] = window.SCU_PBR.makeFacadePBRMaps(opts);
      return facadePBRCache[key];
    }
    return null;
  }

  function makeFacadeMat(opts, emOpts, extra) {
    const pbr = getFacadePBR(opts);
    const baseOpts = {
      map: U.makeArchFacadeTex(opts),
      emissiveMap: makeWindowEmissiveTex(Object.assign({
        cols: opts.cols,
        rows: opts.rows,
        balcony: opts.balcony
      }, emOpts)),
      emissive: new THREE.Color(0xffbe6b),
      emissiveIntensity: 0.0,
      roughness: 1.0,
      metalness: 0.06,
      envMapIntensity: 1.15
    };
    if (pbr) {
      baseOpts.normalMap = pbr.normalMap;
      baseOpts.normalScale = new THREE.Vector2(0.85, 0.85);
      baseOpts.roughnessMap = pbr.roughnessMap;
    }
    const merged = Object.assign(baseOpts, extra || {});
    // Keep roughness = 1.0 when roughnessMap drives wall (0.86) vs glass (0.09)
    if (pbr) merged.roughness = 1.0;
    const mat = new THREE.MeshStandardMaterial(merged);
    mat.userData.isWindowEmissive = true;
    mat.userData.emissiveMultiplier = 0.72;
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
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  // Distinct, vivid Jiang'an Campus building materials (zero washed-out white walls)
  const mats = {
    // 文科楼群：深炭灰石材 + 顶层朱红柱廊带 + 川西灰瓦坡顶/女儿墙
    wenke: makeFacadeMat(
      { wall: "#42464b", spandrel: "#34383d", glass: "#202e3a", glassLight: "#445f75", frame: "#666d75", cols: 5, rows: 4, balcony: false },
      { seed: 1207, litProb: 0.34 },
      { roughness: 0.84, metalness: 0.06 }
    ),
    wenkeCrimsonBand: new THREE.MeshStandardMaterial({ color: 0x632e2c, roughness: 0.78, metalness: 0.06 }),
    wenkeRoof: new THREE.MeshStandardMaterial({ color: 0x464b52, roughness: 0.85, metalness: 0.06 }),

    // 一教 A/B/C/D：暖石灰 + 醒目珊瑚砖红腰带 + 暖棕压顶
    teaching1: makeFacadeMat(
      { wall: "#c2bdb4", spandrel: "#945443", glass: "#223240", glassLight: "#446076", frame: "#cfc9be", cols: 5, rows: 4, balcony: false },
      { seed: 2309, litProb: 0.42 },
      { roughness: 0.80, metalness: 0.04 }
    ),
    roofT1: new THREE.MeshStandardMaterial({ color: 0x826d5e, roughness: 0.84, metalness: 0.04 }),

    // 西园宿舍群 3 套温暖院落色板
    dormOchre: makeFacadeMat(
      { wall: "#b8a68a", spandrel: "#8f5c4c", glass: "#223240", glassLight: "#446076", frame: "#c7c0b4", cols: 4, rows: 4, balcony: true },
      { seed: 3413, litProb: 0.44 },
      { roughness: 0.84, metalness: 0.04 }
    ),
    roofDormOchre: new THREE.MeshStandardMaterial({ color: 0x8f5c4c, roughness: 0.84, metalness: 0.04 }),

    dormSage: makeFacadeMat(
      { wall: "#869682", spandrel: "#5e6e5d", glass: "#223240", glassLight: "#446076", frame: "#c4cbc2", cols: 4, rows: 4, balcony: true },
      { seed: 4517, litProb: 0.42 },
      { roughness: 0.84, metalness: 0.04 }
    ),
    roofDormSage: new THREE.MeshStandardMaterial({ color: 0x5e6e5d, roughness: 0.84, metalness: 0.04 }),

    dormTerracotta: makeFacadeMat(
      { wall: "#b39a86", spandrel: "#855748", glass: "#223240", glassLight: "#446076", frame: "#c9c0b6", cols: 4, rows: 4, balcony: true },
      { seed: 5623, litProb: 0.40 },
      { roughness: 0.84, metalness: 0.04 }
    ),
    roofDormTerracotta: new THREE.MeshStandardMaterial({ color: 0x855748, roughness: 0.84, metalness: 0.04 }),

    // 东园宿舍群：暖赭石 与 青灰 交替 + 深灰太阳能板顶
    eastDormOchre: makeFacadeMat(
      { wall: "#b5a892", spandrel: "#8e7c64", glass: "#223240", glassLight: "#446076", frame: "#c4bdb0", cols: 4, rows: 4, balcony: true },
      { seed: 6733, litProb: 0.45 },
      { roughness: 0.84, metalness: 0.04 }
    ),
    eastDormSage: makeFacadeMat(
      { wall: "#96a19c", spandrel: "#6c7c76", glass: "#223240", glassLight: "#446076", frame: "#c2c9c6", cols: 4, rows: 4, balcony: true },
      { seed: 7841, litProb: 0.42 },
      { roughness: 0.84, metalness: 0.04 }
    ),
    roofSolar: new THREE.MeshStandardMaterial({ map: makeSolarRoofTex(), roughness: 0.42, metalness: 0.38 }),

    // 实验楼 / 一基 / 二基：珊瑚砖红 与 暖砂岩 交替 + 蓝青幕墙窗
    labBrick: makeFacadeMat(
      { wall: "#9c5c4c", spandrel: "#7d473b", glass: "#274458", glassLight: "#496d84", frame: "#c8c0b6", cols: 5, rows: 4, balcony: false },
      { seed: 8951, litProb: 0.38 },
      { roughness: 0.82, metalness: 0.06 }
    ),
    labSand: makeFacadeMat(
      { wall: "#beb7aa", spandrel: "#9c8c76", glass: "#274458", glassLight: "#496d84", frame: "#cbc5ba", cols: 5, rows: 4, balcony: false },
      { seed: 9067, litProb: 0.36 },
      { roughness: 0.82, metalness: 0.06 }
    ),

    // 餐厅：陶红挑檐 + 暖砂岩 + 通透暖窗
    dining: makeFacadeMat(
      { wall: "#c4b6a2", spandrel: "#8f4e40", glass: "#2c4c56", glassLight: "#587d86", frame: "#cec6ba", cols: 4, rows: 3, balcony: false },
      { seed: 1123, litProb: 0.58 },
      { roughness: 0.78, metalness: 0.06 }
    ),
    roofDiningRed: new THREE.MeshStandardMaterial({ color: 0x8f4e40, roughness: 0.78, metalness: 0.06 }),

    // 行政楼：暖石灰岩 + 深青铜玻璃
    admin: makeFacadeMat(
      { wall: "#b8b0a2", spandrel: "#807566", glass: "#263846", glassLight: "#486175", frame: "#c8c2b6", cols: 4, rows: 4, balcony: false },
      { seed: 2237, litProb: 0.35 },
      { roughness: 0.78, metalness: 0.08 }
    ),

    // 工训 / 工业车间：钢蓝彩钢顶 + 暖灰墙
    industrial: makeFacadeMat(
      { wall: "#bcb7ae", spandrel: "#858078", glass: "#2a4152", glassLight: "#4d697d", frame: "#c4c0b8", cols: 4, rows: 2, balcony: false },
      { seed: 3343, litProb: 0.30 },
      { roughness: 0.82, metalness: 0.10 }
    ),
    roofBlueSteel: new THREE.MeshStandardMaterial({ color: 0x485c70, roughness: 0.48, metalness: 0.45 }),

    // 体育馆：鲜明绛红弧顶 + 白色结构肋 + 蓝灰反光幕墙（带暗格内透 emissiveMap）
    gymWall: new THREE.MeshStandardMaterial({
      color: 0x2d4454,
      emissiveMap: makeGymEmissiveTex(),
      emissive: new THREE.Color(0x9a7542),
      emissiveIntensity: 0.0,
      roughness: 0.16,
      metalness: 0.55,
      envMap: U.SHARED_SKY_ENV,
      envMapIntensity: 0.92
    }),
    roofRedFan: new THREE.MeshStandardMaterial({ color: 0x853932, roughness: 0.56, metalness: 0.22 }),
    gymRibWhite: new THREE.MeshStandardMaterial({ color: 0xcbc6bc, roughness: 0.65, metalness: 0.12 }),

    // 医院：温润米砂岩 + 青灰压顶
    hospital: makeFacadeMat(
      { wall: "#c2bbb0", spandrel: "#788a85", glass: "#263e4d", glassLight: "#4a6b7d", frame: "#c8c2b6", cols: 5, rows: 4, balcony: false },
      { seed: 4451, litProb: 0.48 },
      { roughness: 0.80, metalness: 0.04 }
    ),

    // 教学/通用学院楼：暖象牙砂岩 + 赭石腰线 + 青灰压顶
    academic: makeFacadeMat(
      { wall: "#bfb8aa", spandrel: "#9c8c76", glass: "#263e50", glassLight: "#4a6a82", frame: "#c8c2b6", cols: 4, rows: 4, balcony: false },
      { seed: 5563, litProb: 0.34 },
      { roughness: 0.82, metalness: 0.04 }
    ),
    roofParapet: new THREE.MeshStandardMaterial({ color: 0x565d65, roughness: 0.84, metalness: 0.06 }),
    roofLabSlate: new THREE.MeshStandardMaterial({ color: 0x49515a, roughness: 0.82, metalness: 0.08 }),
    penthouse: new THREE.MeshStandardMaterial({ color: 0xb5afa4, roughness: 0.80, metalness: 0.05 }),
    courtyardLawn: new THREE.MeshStandardMaterial({ color: 0x45633f, roughness: 0.94 }),
    plinth: new THREE.MeshStandardMaterial({ color: 0x504d47, roughness: 0.88, metalness: 0.05 })
  };
  mats.gymWall.userData.isWindowEmissive = true;
  mats.gymWall.userData.emissiveMultiplier = 0.65;

  // Aliases matching Round 7 seasonal snow contract & pre-recording base colors/roughness
  mats.roofWarm = mats.roofT1;
  mats.roofDarkFlat = mats.roofLabSlate;
  mats.roofLiberalArts = mats.wenkeRoof;
  const seasonalRoofMats = [
    mats.roofParapet,
    mats.roofWarm,
    mats.roofDarkFlat,
    mats.roofLiberalArts,
    mats.roofSolar,
    mats.roofBlueSteel,
    mats.roofRedFan
  ];
  for (const rm of seasonalRoofMats) {
    rm.userData.baseColor = rm.color.clone();
    rm.userData.baseRoughness = rm.roughness;
  }

  const edgeLineMat = new THREE.LineBasicMaterial({ color: 0x262d35, transparent: true, opacity: 0.14 });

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

  // === Round 5: Procedural HD Architectural Facade Signage & College Plaques ===
  function pointInPolyXZ(x, z, poly) {
    let ins = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const xi = poly[i][0], zi = poly[i][1], xj = poly[j][0], zj = poly[j][1];
      if (((zi > z) !== (zj > z)) && (x < (xj - xi) * (z - zi) / (zj - zi + 1e-12) + xi)) ins = !ins;
    }
    return ins;
  }

  function polySignedAreaXZ(poly) {
    let a = 0;
    for (let i = 0; i < poly.length; i++) {
      const p = poly[i], q = poly[(i + 1) % poly.length];
      a += p[0] * q[1] - q[0] * p[1];
    }
    return a * 0.5;
  }

  // Pick the longest exterior-facing wall edge, mathematically verified outward normal
  function findLongestExteriorEdge(outer) {
    const n = outer.length;
    const areaSign = polySignedAreaXZ(outer) >= 0 ? 1 : -1;
    let best = null;
    for (let i = 0; i < n; i++) {
      const a = outer[i], c = outer[(i + 1) % n];
      const dx = c[0] - a[0], dz = c[1] - a[1];
      const len = Math.hypot(dx, dz);
      if (len < 8.0) continue;
      const ux = dx / len, uz = dz / len;
      let nx = areaSign * uz, nz = -areaSign * ux;
      const mx = (a[0] + c[0]) * 0.5, mz = (a[1] + c[1]) * 0.5;
      // Verify outward against polygon interior; flip if concave edge faced inward
      if (pointInPolyXZ(mx + nx * 0.65, mz + nz * 0.65, outer)) {
        if (!pointInPolyXZ(mx - nx * 0.65, mz - nz * 0.65, outer)) {
          nx = -nx; nz = -nz;
        } else {
          continue; // Deep internal notch edge — skip
        }
      }
      if (!best || len > best.len) {
        best = { mx, mz, len, nx, nz };
      }
    }
    return best;
  }

  // Classify OSM building -> display text & SCU VIS visual style
  function resolveSignSpec(b) {
    const raw = (b.name || "").trim();
    if (!raw && b.category !== "pool") return null;

    if (/文科楼一区/.test(raw)) {
      return { text: "文科楼一区", bg: null, fg: "#dce2e8", border: null, seal: true, emColor: 0x8a95a0, font: "serif", maxW: 19 };
    }
    if (/文科楼二区/.test(raw)) {
      return { text: "文科楼二区", bg: null, fg: "#dce2e8", border: null, seal: true, emColor: 0x8a95a0, font: "serif", maxW: 19 };
    }
    if (/文科楼三区/.test(raw)) {
      return { text: "文科楼三区", bg: null, fg: "#dce2e8", border: null, seal: true, emColor: 0x8a95a0, font: "serif", maxW: 19 };
    }
    if (/外国语学院/.test(raw)) {
      return { text: "文科楼四区 · 外国语学院", bg: null, fg: "#dce2e8", border: null, seal: true, emColor: 0x8a95a0, font: "serif", maxW: 22 };
    }
    if (/法学院/.test(raw)) {
      return { text: "四川大学法学院", bg: "rgba(38,40,44,0.92)", fg: "#e0b352", border: "#b88a34", seal: true, emColor: 0xa67c32, font: "serif", maxW: 21 };
    }
    if (/建筑与环境/.test(raw)) {
      return { text: "建筑与环境学院 · 筑景楼", bg: "rgba(42,48,54,0.90)", fg: "#e4e8ec", border: "#9aa4ae", seal: false, emColor: 0x7c8690, font: "sans", maxW: 22 };
    }
    if (b.category === "admin" || /行政/.test(raw)) {
      return { text: "明远楼 · 行政楼", bg: "rgba(40,38,34,0.92)", fg: "#e0b352", border: "#b88a34", seal: true, emColor: 0xa67c32, font: "serif", maxW: 18 };
    }
    if (b.category === "gym") {
      return { text: "四川大学江安体育馆", bg: null, fg: "#f5f4f0", border: null, seal: false, emColor: 0x9c8e78, font: "sans", maxW: 24 };
    }
    if (b.category === "pool" || /游泳馆/.test(raw)) {
      return { text: "未来游泳馆", sub: "FUTURE AQUATICS", bg: null, fg: "#f2f5f8", border: null, seal: false, emColor: 0x8094a6, font: "sans", maxW: 20 };
    }
    if (b.category === "lab" || /实验|研究院/.test(raw)) {
      return { text: raw, bg: "rgba(38,44,52,0.88)", fg: "#f0eee8", border: "#a8b0b8", seal: false, emColor: 0x786852, font: "sans", maxW: 20 };
    }
    if (/东园|东校园/.test(raw) && b.category === "dorm") {
      const label = raw.replace("东校园学生宿舍", "东校园").replace("东园学生宿舍", "东园");
      return { text: label, bg: "#343940", fg: "#e6bc5c", border: "#9c8248", seal: false, emColor: 0x7d623c, font: "sans", maxW: 15 };
    }
    if (/学生宿舍7舍|西园7舍|西园七舍/.test(raw)) {
      const label = (b.id === 599579629) ? "西园7舍 · 一站式学生社区" : "西园7舍";
      return { text: label, bg: "#8b2226", fg: "#ffffff", border: "#e0b65c", seal: false, emColor: 0x8a6c44, font: "sans", maxW: 18 };
    }
    const westDormM = raw.match(/学生宿舍(\d+)舍/);
    if (westDormM) {
      const num = Number(westDormM[1]);
      const isRed = (num % 2 === 1);
      return {
        text: `西园${num}舍`,
        bg: isRed ? "#8b2226" : "#343940",
        fg: isRed ? "#ffffff" : "#e6bc5c",
        border: isRed ? "#e0c8a8" : "#9c8248",
        seal: false,
        emColor: 0x7d623c,
        font: "sans",
        maxW: 14
      };
    }
    if (b.category === "dining") {
      return { text: raw, bg: "#8b2226", fg: "#fff8ec", border: "#e0b65c", seal: false, emColor: 0x8f6b3e, font: "serif", maxW: 18 };
    }
    if (b.category === "hospital") {
      return { text: raw, bg: "rgba(38,68,62,0.92)", fg: "#f4f6f4", border: "#9ec2b8", seal: false, emColor: 0x6e857e, font: "sans", maxW: 19 };
    }
    if (b.category === "service") {
      return { text: raw, bg: "#4a4e54", fg: "#f0eee8", border: "#b4b8bc", seal: false, emColor: 0x6e6250, font: "sans", maxW: 12 };
    }
    return { text: raw, bg: "rgba(42,46,52,0.88)", fg: "#ece6da", border: "#bfa472", seal: false, emColor: 0x7a6544, font: "serif", maxW: 18 };
  }

  function makeSignTextures(spec) {
    const W = 512, H = 128;
    const c = document.createElement("canvas"); c.width = W; c.height = H;
    const ctx = c.getContext("2d");
    const ec = document.createElement("canvas"); ec.width = W; ec.height = H;
    const ectx = ec.getContext("2d");

    ctx.clearRect(0, 0, W, H);
    ectx.fillStyle = "#000000"; ectx.fillRect(0, 0, W, H);

    if (spec.bg) {
      ctx.fillStyle = spec.bg;
      ctx.fillRect(4, 8, W - 8, H - 16);
      if (spec.border) {
        ctx.strokeStyle = spec.border;
        ctx.lineWidth = 4;
        ctx.strokeRect(10, 14, W - 20, H - 28);
      }
    }

    const padL = spec.seal ? 86 : 26;
    const availW = W - padL - 24;
    if (spec.seal) {
      ctx.fillStyle = "#8f1f24";
      ctx.fillRect(24, 34, 50, 58);
      ctx.strokeStyle = "#e4c278";
      ctx.lineWidth = 2;
      ctx.strokeRect(27, 37, 44, 52);
      ctx.fillStyle = "#fff6e6";
      ctx.font = 'bold 20px "Songti SC","KaiTi","SimSun",serif';
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText("川大", 49, 63);
    }

    const fontFam = spec.font === "serif"
      ? '"Songti SC","KaiTi","STKaiti","Microsoft YaHei",serif'
      : '"PingFang SC","Microsoft YaHei","Segoe UI",sans-serif';
    let fSize = spec.sub ? 46 : (spec.text.length <= 5 ? 58 : (spec.text.length <= 8 ? 46 : 36));
    const drawText = (target, color, yOff) => {
      target.font = `bold ${fSize}px ${fontFam}`;
      while (fSize > 22 && target.measureText(spec.text).width > availW) {
        fSize -= 2;
        target.font = `bold ${fSize}px ${fontFam}`;
      }
      target.textAlign = spec.seal ? "left" : "center";
      target.textBaseline = "middle";
      const tx = spec.seal ? padL : W * 0.5;
      const ty = spec.sub ? 50 : 65 + (yOff || 0);
      if (target === ctx) {
        target.fillStyle = "rgba(0,0,0,0.45)";
        target.fillText(spec.text, tx + 2, ty + 2);
      }
      target.fillStyle = color;
      target.fillText(spec.text, tx, ty);
      if (spec.sub) {
        target.font = 'bold 18px "Segoe UI","Microsoft YaHei",sans-serif';
        target.fillStyle = target === ctx ? "rgba(235,240,245,0.88)" : "#b0b8c0";
        target.fillText(spec.sub, tx, 94);
      }
    };
    drawText(ctx, spec.fg, 0);
    drawText(ectx, "#e8d2a6", 0);

    const mapTex = new THREE.CanvasTexture(c);
    mapTex.anisotropy = 4; mapTex.colorSpace = THREE.SRGBColorSpace;
    const emTex = new THREE.CanvasTexture(ec);
    emTex.anisotropy = 4; emTex.colorSpace = THREE.SRGBColorSpace;
    return { mapTex, emTex };
  }

  // === Round 7: Dorm Group Normalization (West 1–22, East 1–8) & Street-Facing Edge Selection ===
  const I_CHUANG_STREET = [[-915, 380], [-740, 310], [-570, 239], [-505, 192]];
  const CN_NUM = { "一": 1, "二": 2, "三": 3, "四": 4, "五": 5, "六": 6, "七": 7, "八": 8 };

  function getDormGroupInfo(b) {
    if (b.id === 956998276) {
      return { key: "east_6", isEast: true, num: 6, label: "东园6舍", normalizedName: "东园六舍" };
    }
    const raw = (b.name || "").trim();
    if (/东园|东校园/.test(raw) && b.category === "dorm") {
      let num = 0;
      const dm = raw.match(/(\d+)/);
      if (dm) num = Number(dm[1]);
      else {
        for (const [ch, val] of Object.entries(CN_NUM)) {
          if (raw.includes(ch)) { num = val; break; }
        }
      }
      return { key: `east_${num || b.id}`, isEast: true, num: num || 1, label: num ? `东园${num}舍` : raw, normalizedName: num ? `东园${num}舍` : raw };
    }
    const wm = raw.match(/学生宿舍(\d+)舍/);
    if (wm && b.category === "dorm") {
      const num = Number(wm[1]);
      const label = num === 7 ? "西园7舍 · 一站式学生社区" : `西园${num}舍`;
      return { key: `west_${num}`, isEast: false, num, label, normalizedName: `西园${num}舍` };
    }
    return null;
  }

  function closestPointOnPolyline(px, pz, pts) {
    let bestD = Infinity, bestX = px, bestZ = pz;
    for (let i = 0; i < pts.length - 1; i++) {
      const ax = pts[i][0], az = pts[i][1], bx = pts[i + 1][0], bz = pts[i + 1][1];
      const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz;
      const t = l2 > 1e-6 ? Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / l2)) : 0;
      const qx = ax + dx * t, qz = az + dz * t;
      const d = Math.hypot(px - qx, pz - qz);
      if (d < bestD) { bestD = d; bestX = qx; bestZ = qz; }
    }
    return { d: bestD, x: bestX, z: bestZ };
  }

  function nearestRoadPoint(px, pz, isEast) {
    // West dorms prioritize i创街 / main campus roads; East dorms prioritize nearby campus roads
    let best = isEast ? { d: Infinity, x: px, z: pz } : closestPointOnPolyline(px, pz, I_CHUANG_STREET);
    if (D.roads && D.roads.length) {
      for (const r of D.roads) {
        if (!r.pts || r.pts.length < 2) continue;
        const c = closestPointOnPolyline(px, pz, r.pts);
        if (c.d < best.d) best = c;
      }
    }
    return best;
  }

  // Group all active dorm polygons so twin wings share palette and receive EXACTLY ONE street-facing plaque
  const dormGroups = new Map();
  for (const b of D.buildings) {
    if (b.replacedByHero || REPLACED_BY_HERO_IDS.has(b.id)) continue;
    if (!b.outer || b.outer.length < 3) continue;
    const dg = getDormGroupInfo(b);
    if (!dg) continue;
    if (!dormGroups.has(dg.key)) dormGroups.set(dg.key, { info: dg, wings: [], plaqueTarget: null });
    dormGroups.get(dg.key).wings.push(b);
  }

  // Select the single best outward, non-courtyard, road/i创街-facing exterior edge per dorm group
  for (const grp of dormGroups.values()) {
    const wings = grp.wings;
    let bestScore = -1e9;
    let bestChoice = null;
    for (const b of wings) {
      const outer = b.outer;
      const n = outer.length;
      const areaSign = polySignedAreaXZ(outer) >= 0 ? 1 : -1;
      for (let i = 0; i < n; i++) {
        const a = outer[i], c = outer[(i + 1) % n];
        const dx = c[0] - a[0], dz = c[1] - a[1];
        const len = Math.hypot(dx, dz);
        if (len < 10.0) continue;
        const ux = dx / len, uz = dz / len;
        let nx = areaSign * uz, nz = -areaSign * ux;
        const mx = (a[0] + c[0]) * 0.5, mz = (a[1] + c[1]) * 0.5;
        if (pointInPolyXZ(mx + nx * 0.65, mz + nz * 0.65, outer)) {
          if (!pointInPolyXZ(mx - nx * 0.65, mz - nz * 0.65, outer)) { nx = -nx; nz = -nz; }
          else continue;
        }
        // Reject edges pointing across the inner courtyard into a sibling wing!
        let facesSibling = false;
        for (const sib of wings) {
          if (sib === b) continue;
          for (const dist of [4, 12, 22, 34]) {
            if (pointInPolyXZ(mx + nx * dist, mz + nz * dist, sib.outer)) { facesSibling = true; break; }
          }
          if (facesSibling) break;
        }
        if (facesSibling) continue;

        const road = nearestRoadPoint(mx, mz, grp.info.isEast);
        const rdx = road.x - mx, rdz = road.z - mz;
        const rLen = Math.hypot(rdx, rdz) || 1;
        const dotRoad = (nx * rdx + nz * rdz) / rLen;
        let bonusIC = 0;
        if (!grp.info.isEast) {
          const ic = closestPointOnPolyline(mx, mz, I_CHUANG_STREET);
          const icdx = ic.x - mx, icdz = ic.z - mz;
          const icLen = Math.hypot(icdx, icdz) || 1;
          const dotIC = (nx * icdx + nz * icdz) / icLen;
          if (ic.d < 150) bonusIC = dotIC * 24 - ic.d * 0.08;
        }
        const score = dotRoad * 52 - Math.min(road.d, 140) * 0.25 + Math.min(len, 60) * 0.45 + bonusIC;
        if (score > bestScore) {
          bestScore = score;
          bestChoice = { b, edge: { mx, mz, len, nx, nz } };
        }
      }
    }
    // Fallback if every long edge was penalized
    if (!bestChoice) {
      const b = wings[0];
      const edge = findLongestExteriorEdge(b.outer);
      if (edge) bestChoice = { b, edge };
    }
    grp.plaqueTarget = bestChoice;
  }

  const offCampusWallMat = new THREE.MeshStandardMaterial({
    color: 0xb2b4b0, roughness: 0.92, metalness: 0.02
  });
  const offCampusRoofMat = new THREE.MeshStandardMaterial({
    color: 0x9ea2a0, roughness: 0.94, metalness: 0.02
  });

  let mountedSignCount = 0;
  let labIdx = 0;
  for (const b of D.buildings) {
    if (b.replacedByHero || REPLACED_BY_HERO_IDS.has(b.id)) continue;
    if (!b.outer || b.outer.length < 3) continue;

    const isOffCampus = Boolean(window.SCU_CAMPUS_BOUNDARY && !window.SCU_CAMPUS_BOUNDARY.isInside(b.cx, b.cz));
    const dormInfo = isOffCampus ? null : getDormGroupInfo(b);
    const name = dormInfo ? dormInfo.normalizedName : (b.name || "");
    const bHeight = (b.id === 12871433) ? Math.max(b.height, 21.5) : b.height;
    const isWenke = /文科/.test(name);
    const isT1 = /^一教/.test(name);
    const isGym = b.category === "gym";
    const isPool = b.category === "pool";
    const isDining = b.category === "dining";
    const isInd = b.category === "industrial";
    const isHospital = b.category === "hospital";
    const isEastDorm = dormInfo ? dormInfo.isEast : false;
    const isDorm = b.category === "dorm" || Boolean(dormInfo);

    let wallMat = mats.academic;
    let roofMat = mats.roofParapet;

    if (isOffCampus) {
      wallMat = offCampusWallMat;
      roofMat = offCampusRoofMat;
    } else if (isWenke) {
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
      // Consistent palette by East dorm number (1–8)
      const pair = eastDormMats[(dormInfo ? dormInfo.num : 0) % eastDormMats.length];
      wallMat = pair[0];
      roofMat = pair[1];
    } else if (isDorm) {
      // Consistent palette across both wings of the same West dorm number (1–22)
      const pair = westDormMats[(dormInfo ? dormInfo.num : hashStr(name || String(b.id))) % westDormMats.length];
      wallMat = pair[0];
      roofMat = pair[1];
    }

    const sh = makeShape(b.outer, b.holes);
    const bodyGeo = new THREE.ExtrudeGeometry(sh, { depth: bHeight, bevelEnabled: false });
    bodyGeo.rotateX(-Math.PI / 2);
    applyMetricUV(bodyGeo, 1 / 16, 1 / 14.4);

    // ExtrudeGeometry assigns group 0 = top/bottom caps, group 1 = side walls
    const mesh = new THREE.Mesh(bodyGeo, [roofMat, wallMat]);
    mesh.position.y = 0.0;
    mesh.castShadow = true;
    mesh.receiveShadow = true;

    const label = name ? `【OSM 实测建筑】${name}` : `【OSM 实测建筑】#${b.id}`;
    const levels = (b.id === 12871433) ? Math.max(b.levels || 6, 6) : b.levels;
    const detail = `类型: ${b.category} | 估算层数: ${levels}F | 高度: ${bHeight}m | 实测包络: ${b.w}m × ${b.d}m`;
    mesh.userData = { info: U.makeInfo(label, detail, b.cx, b.cz, bHeight) };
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
    if (isWenke && bHeight >= 10) {
      const friezeGeo = new THREE.ExtrudeGeometry(sh, { depth: 2.9, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.18, bevelSegments: 1 });
      friezeGeo.rotateX(-Math.PI / 2);
      const frieze = new THREE.Mesh(friezeGeo, mats.wenkeCrimsonBand);
      frieze.position.y = bHeight - 3.0;
      frieze.castShadow = true;
      frieze.receiveShadow = true;
      group.add(frieze);
    }

    // Overhanging roof parapet lip (slightly raised trim for depth & shadow)
    if (!isGym) {
      const capGeo = new THREE.ExtrudeGeometry(sh, { depth: 0.9, bevelEnabled: true, bevelThickness: 0.2, bevelSize: 0.45, bevelSegments: 1 });
      capGeo.rotateX(-Math.PI / 2);
      const cap = new THREE.Mesh(capGeo, roofMat);
      cap.position.y = bHeight - 0.1;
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

    // Round 5 + Round 7: Mount crisp facade signage / college plaque
    // Dorms: EXACTLY ONE plaque per normalized dorm group (West 1–22, East 1–8), street/i创街-facing, never inner courtyard!
    let signSpec = null;
    let edge = null;
    if (isOffCampus) {
      // Skip campus facade plaques for off-campus context buildings
    } else if (dormInfo) {
      const grp = dormGroups.get(dormInfo.key);
      if (grp && grp.plaqueTarget && grp.plaqueTarget.b === b) {
        edge = grp.plaqueTarget.edge;
        const isRed = !dormInfo.isEast && (dormInfo.num % 2 === 1);
        signSpec = {
          text: dormInfo.label,
          bg: dormInfo.num === 7 && !dormInfo.isEast ? "#8b2226" : (isRed ? "#8b2226" : "#343940"),
          fg: dormInfo.num === 7 && !dormInfo.isEast ? "#ffffff" : (isRed ? "#ffffff" : "#e6bc5c"),
          border: isRed ? "#e0c8a8" : "#9c8248",
          seal: false,
          emColor: 0x7d623c,
          font: "sans",
          maxW: dormInfo.num === 7 && !dormInfo.isEast ? 18 : 15
        };
      }
    } else {
      signSpec = resolveSignSpec(b);
      if (signSpec && bHeight >= 4.2) edge = findLongestExteriorEdge(b.outer);
    }

    if (signSpec && edge && bHeight >= 4.2) {
      const sW = Math.min(signSpec.maxW, edge.len * 0.72);
      const sH = Math.min(sW * 0.25, Math.max(1.4, bHeight * 0.28));
      if (sW >= 4.0) {
        const { mapTex, emTex } = makeSignTextures(signSpec);
        const signMat = new THREE.MeshStandardMaterial({
          map: mapTex,
          emissiveMap: emTex,
          emissive: new THREE.Color(signSpec.emColor || 0x6e5534),
          emissiveIntensity: 0.0,
          transparent: !signSpec.bg,
          alphaTest: signSpec.bg ? 0.0 : 0.08,
          roughness: 0.42,
          metalness: signSpec.bg ? 0.14 : 0.35,
          polygonOffset: true,
          polygonOffsetFactor: -2,
          polygonOffsetUnits: -2
        });
        signMat.userData.isWindowEmissive = true;

        const signMesh = new THREE.Mesh(new THREE.PlaneGeometry(sW, sH), signMat);
        // Avoid overhanging parapet (top) and Wenke crimson frieze (top 3m); keep above plinth
        const yTopLimit = isWenke ? (bHeight - 3.35) : (bHeight - 1.35);
        const signY = Math.max(2.0 + sH * 0.5, Math.min(yTopLimit - sH * 0.5, bHeight * 0.74));
        signMesh.position.set(edge.mx + edge.nx * 0.24, signY, edge.mz + edge.nz * 0.24);
        // PlaneGeometry normal +Z -> (sin(rotY), 0, cos(rotY)) matches outward (nx, nz), never mirrored
        signMesh.rotation.y = Math.atan2(edge.nx, edge.nz);
        signMesh.castShadow = true;
        signMesh.receiveShadow = true;
        signMesh.userData = { info: U.makeInfo(`【立面铭牌】${signSpec.text}`, `所属建筑: ${name || b.id} | 朝向法线: (${edge.nx.toFixed(2)}, ${edge.nz.toFixed(2)})`, edge.mx, edge.mz, signY) };
        group.add(signMesh);
        mountedSignCount++;
      }
    }
  }

  group.userData.mountedSignCount = mountedSignCount;
  group.userData.seasonalRoofMats = seasonalRoofMats;
  return group;
}
