// Adapter that mounts all 10 handcrafted LOD3 hero building modules onto their REAL WGS-84
// survey anchors from the Single Source of Truth (window.SCU_OSM_DATA.ledger / campus_ledger.json)
// with non-uniform [scaleX, scaleY, scaleZ] so building heights match real-world meters.
function buildMigratedLOD3Heroes() {
  const D = window.SCU_OSM_DATA;
  const A = D.anchors;
  const U = window.SCU_UTILS;
  const L = D.ledger || {};
  const byId = {};
  [...(L.landmarks || []), ...(L.bridges || []), ...(L.keyPlaces || [])].forEach(e => { byId[e.id] = e; });

  const heroGroup = new THREE.Group();
  heroGroup.name = "Migrated_LOD3_Heroes";

  function applyScale(obj, scale) {
    if (Array.isArray(scale) && scale.length === 3) {
      obj.scale.set(scale[0], scale[1], scale[2]);
    } else if (typeof scale === "number") {
      obj.scale.setScalar(scale);
    }
  }

  function wrapHero(child, x, z, rotDeg, scale, label, detail) {
    const wrapper = new THREE.Group();
    wrapper.position.set(x, 0, z);
    wrapper.rotation.y = THREE.MathUtils.degToRad(rotDeg || 0);
    applyScale(wrapper, scale);
    wrapper.add(child);
    const info = U.makeInfo(label, detail, x, z, 12);
    child.traverse(obj => {
      if (obj.isMesh && (!obj.userData || !obj.userData.info)) {
        obj.userData = { info };
      }
      if (obj.isMesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
      }
    });
    heroGroup.add(wrapper);
    return wrapper;
  }

  // 1. 江安图书馆 (js/lod3/library.js) — ~96m plan, calibrated ~30m height
  const libE = byId.library || { x: A.library.cx, z: A.library.cz, rotDeg: 136, scale: [2.38, 1.25, 2.38] };
  const libObj = buildLibraryLOD2({ id: "L1", name: "江安图书馆", x: 0, y: 0, z: 0, rotDeg: 0 });
  wrapHero(
    libObj, libE.x, libE.z, libE.rotDeg, libE.scale,
    "【LOD3 原版迁移】江安图书馆",
    libE.summary || "完整保留贝塞尔曲面幕墙、螺旋塔冠与金色「圖書館」题字，平面 ≈96m、实高 ≈30m。"
  );

  // 2. 长桥 (js/lod3/bridge.js) — Averaged OSM north & south deck centerline, western 友谊林 island [0.72, 0.83]
  const lbE_cfg = byId.longBridge || {};
  const lbS = lbE_cfg.start || A.longBridge.start;
  const lbE = lbE_cfg.end || A.longBridge.end;
  const lbLen = Math.hypot(lbE[0] - lbS[0], lbE[1] - lbS[1]);
  const lbScaleArr = Array.isArray(lbE_cfg.scale) ? lbE_cfg.scale : [1.65, 1.15, 1.65];
  const lbLocalLen = lbLen / lbScaleArr[0];
  const lbRot = Math.atan2(-(lbE[1] - lbS[1]), lbE[0] - lbS[0]);
  const lbIsland = lbE_cfg.islandSpan || [0.72, 0.83];
  const bridgeObj = buildLongBridgeLOD2({
    id: "S5",
    name: "长桥 (Long Bridge)",
    start: [0, 0],
    end: [lbLocalLen, 0],
    deckTrimEndU: lbLocalLen,
    railTrimEndU: lbLocalLen,
    totalWidth: 12.0,
    deckWidth: 4.8,
    slotWidth: 2.4,
    lightWells: [[0.03, 0.16], [0.20, 0.34], [0.38, 0.56], [0.58, 0.70], [0.85, 0.95]],
    crossBridges: [[0.16, 0.20], [0.34, 0.38], [0.56, 0.58], [0.70, 0.72], [0.83, 0.85]],
    islandSpan: lbIsland,
    waterY: 0.04,
    bankY: 0.72,
    camberPeak: 0.55
  });
  const lbWrap = new THREE.Group();
  lbWrap.position.set(lbS[0], 0, lbS[1]);
  lbWrap.rotation.y = lbRot;
  applyScale(lbWrap, lbScaleArr);
  lbWrap.add(bridgeObj);
  heroGroup.add(lbWrap);

  // 3. 白石桥 (js/lod3/baishiBridge.js) — Exact OSM span, ~24m real width
  const bsCfg = byId.baishiBridge || {};
  const bsS = bsCfg.start || A.baishiBridge.start;
  const bsE = bsCfg.end || A.baishiBridge.end;
  const bsLen = Math.hypot(bsE[0] - bsS[0], bsE[1] - bsS[1]);
  const bsMidX = (bsS[0] + bsE[0]) * 0.5;
  const bsMidZ = (bsS[1] + bsE[1]) * 0.5;
  const bsRot = Math.atan2(-(bsE[1] - bsS[1]), bsE[0] - bsS[0]);
  const bsScaleArr = Array.isArray(bsCfg.scale) ? bsCfg.scale : [1.04, 1.12, 2.15];
  const bsObj = buildBaishiBridgeLOD2({
    start: [-30, 0],
    end: [30, 0],
    waterY: 0.03,
    bedY: -0.6,
    roadY: 0.14
  });
  const bsWrap = new THREE.Group();
  bsWrap.position.set(bsMidX, 0.0, bsMidZ);
  bsWrap.rotation.y = bsRot;
  bsWrap.scale.set((bsLen / 60) * bsScaleArr[0], bsScaleArr[1], bsScaleArr[2]);
  bsWrap.add(bsObj);
  heroGroup.add(bsWrap);

  // 4. 艺术学院与美术馆 (js/lod3/artCollege.js) — aligned with OSM -72.8°, ~20m height
  const artE = byId.artCollege || { x: A.artCollege.cx, z: A.artCollege.cz, rotDeg: 107, scale: [3.20, 1.22, 2.60] };
  const artObj = buildArtCollegeLOD2({ anchor: { x: 0, y: 0, z: 0, rotDeg: 0 } });
  wrapHero(
    artObj, artE.x, artE.z, artE.rotDeg, artE.scale,
    "【LOD3 原版迁移】艺术学院与美术馆",
    artE.summary || "江安河西岸 15.74° 覆土绿坡屋面、7 座圆形采光井、ART 钟楼与毛石长墙。"
  );

  // 5. 综合楼 B/C 座·逸夫教学楼 (js/lod3/comprehensive.js) — 127° flips L-corner NE embracing Admin
  const compE = byId.comprehensive || { x: 198.16, z: 186.88, rotDeg: 127, scale: [1.72, 1.55, 1.72] };
  const compObj = buildComprehensiveBuildingLOD2({ anchor: { x: 0, y: 0, z: 0, rotDeg: 0 } });
  wrapHero(
    compObj, compE.x, compE.z, compE.rotDeg, compE.scale,
    "【LOD3 原版迁移】综合楼 B/C 座（逸夫教学楼）",
    compE.summary || "4 组悬挑百叶玻璃盒、蓝玻中庭与二层钢桁架雨篷，L 型拐角朝 NE 合抱行政楼。"
  );

  // 6. 东门·国立四川大学古典三拱牌坊 (js/lod3/eastGate.js) — ~13m height, includeCanal=false avoids 文科楼一区 overlap
  const egE = byId.eastGate || { x: A.eastGate.cx, z: A.eastGate.cz, rotDeg: 128, scale: [1.35, 1.05, 1.35], includeCanal: false };
  const egObj = buildEastGateLOD2({ anchor: { x: 0, y: 0, z: 0, rotDeg: 0 }, includeCanal: egE.includeCanal !== undefined ? egE.includeCanal : false });
  wrapHero(
    egObj, egE.x, egE.z, egE.rotDeg, egE.scale,
    "【LOD3 原版迁移】东门（国立四川大学三拱牌坊）",
    egE.summary || "三拱古典牌坊、红砂岩须弥座与校训景墙，实高 ≈13m。"
  );

  // 7. 南门·双层错位花岗岩门楼与题字照壁 (js/lod3/southGate.js) — real entrance (88.5, 355.0), ~9m height
  const sgE = byId.southGate || { x: 88.5, z: 355.0, rotDeg: 196, scale: [1.55, 1.05, 1.55] };
  const sgObj = buildSouthGateLOD2({ anchor: { x: 0, y: 0, z: 0, rotDeg: 0 } });
  wrapHero(
    sgObj, sgE.x, sgE.z, sgE.rotDeg, sgE.scale,
    "【LOD3 原版迁移】南门（双石塔与四川大学金字照壁）",
    sgE.summary || "川大路二段北侧真实南门入口，双层错位花岗岩门楼与金色「四川大學」照壁。"
  );

  // 8. 交叉学科大楼（55m 多学科交叉融合平台及艺术教育中心, js/lod3/interdisciplinary.js）
  const intE = byId.interdisciplinary || { x: A.interdisciplinary.cx, z: A.interdisciplinary.cz, rotDeg: 128, scale: [1.22, 1.68, 1.18] };
  const interObj = buildInterdisciplinaryBuildingLOD2({ anchor: { x: 0, y: 0, z: 0, rotDeg: 0 } });
  wrapHero(
    interObj, intE.x, intE.z, intE.rotDeg, intE.scale,
    "【LOD3 重塑地标】交叉学科大楼（55m）",
    intE.summary || "55m 实高多学科交叉融合平台及艺术教育中心，紧邻东门南侧与未来游泳馆东北。"
  );

  // 9. 第一教学楼组团与水上报告厅 (js/lod3/teaching1.js) — ~20m height
  const t1E = byId.teaching1 || { x: -96, z: 174, rotDeg: 216, scale: [2.05, 1.55, 2.05] };
  const t1Obj = buildFirstTeachingComplexLOD2({
    id: "L2_FIRST_TEACHING",
    name: "第一教学楼组团与水上报告厅",
    anchor: { x: 0, y: 0, z: 0, rotDeg: 0 },
    elevationY: 0.22,
    waterY: 0.02,
    embankmentLocalZ: 16.5,
    cantileverEndZ: 25.0
  });
  wrapHero(
    t1Obj, t1E.x, t1E.z, t1E.rotDeg, t1E.scale,
    "【LOD3 原版迁移】第一教学楼组团与水上报告厅",
    t1E.summary || "一教 A/B/C/D 白框砖红教学楼、双空中玻璃连廊与悬挑水上报告厅，实高 ≈20m。"
  );

  // 10. 青春广场与西园一餐厅 (js/lod3/plaza.js) — OSM 925856181 & 599571305 exact centers
  const ypE = byId.youthPlaza || { x: -539.9, z: 171.2, plazaScale: 2.95 };
  const wcE = byId.westCanteen || { x: -627.7, z: 223.9, rotDeg: 105, scale: [2.45, 1.55, 2.45] };
  const wcScaleArr = Array.isArray(wcE.scale) ? wcE.scale : [2.45, 1.55, 2.45];
  const plazaObj = buildYouthPlazaLOD2({
    id: "N2",
    name: "青春广场与西园一餐厅",
    center: [ypE.x, ypE.z],
    plazaScale: ypE.plazaScale || 2.95,
    includeApron: false,
    outerRadius: 18.5,
    outerLawnRadius: 21.4,
    elevationY: 0.22,
    courtSize: 16.0,
    courtRotDeg: 15.5,
    canteenAnchor: { x: wcE.x, y: 0.0, z: wcE.z, rotDeg: wcE.rotDeg || 105, scale: wcScaleArr[0], scaleY: wcScaleArr[1] }
  });
  wrapHero(
    plazaObj, 0, 0, 0, 1.0,
    "【LOD3 原版迁移】青春广场与西园一餐厅",
    "对齐 OSM 925856181 实测青春广场中心及 ≈110m 直径，与西园一餐厅（599571305）精确落位。"
  );

  return heroGroup;
}
