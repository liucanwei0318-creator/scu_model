// Adapter that mounts the user's ORIGINAL 8 handcrafted LOD3 hero building modules
// (migrated untouched from scu_index into js/lod3/) onto their REAL WGS-84 OSM survey anchors
// at true 1 unit = 1 meter scale, plus the cantilevered Waterfront Auditorium & skybridges for 一教A/B/C/D.
function buildMigratedLOD3Heroes() {
  const D = window.SCU_OSM_DATA;
  const A = D.anchors;
  const U = window.SCU_UTILS;
  const heroGroup = new THREE.Group();
  heroGroup.name = "Migrated_LOD3_Heroes";

  function wrapHero(child, x, z, rotDeg, scale, label, detail) {
    const wrapper = new THREE.Group();
    wrapper.position.set(x, 0, z);
    wrapper.rotation.y = THREE.MathUtils.degToRad(rotDeg);
    wrapper.scale.setScalar(scale);
    wrapper.add(child);
    // Keep crisp base ground elevation & tag rich info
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

  // 1. 江安图书馆 (js/lod3/library.js, ~40u x 40u local -> scale ~2.35x to match OSM 106m x 96m peninsula)
  // Local -X is front entrance ("圖書館"); rotate so -X faces SE (+X, +Z) toward Roundabout / Knowledge Plaza
  const libObj = buildLibraryLOD2({ id: "L1", name: "江安图书馆", x: 0, y: 0, z: 0, rotDeg: 0 });
  wrapHero(
    libObj, A.library.cx, A.library.cz, 132, 2.38,
    "【LOD3 原版迁移】江安图书馆",
    "完整保留 scu_index 精细贝塞尔曲面幕墙、螺旋塔冠与金色「圖書館」题字，按 OSM 实测圆形半岛坐标与真实比例 (≈96m) 校准。"
  );

  // 2. 长桥 (js/lod3/bridge.js) — Exact OSM span from (-71.74, 81.33) to (-432.32, 172.31)
  const lbS = A.longBridge.start;
  const lbE = A.longBridge.end;
  const lbLen = Math.hypot(lbE[0] - lbS[0], lbE[1] - lbS[1]);
  const lbScale = 1.65; // Makes 12u width -> 19.8m total twin-deck width (matches real satellite!)
  const lbLocalLen = lbLen / lbScale;
  const lbRot = Math.atan2(-(lbE[1] - lbS[1]), lbE[0] - lbS[0]);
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
    lightWells: [[0.03, 0.16], [0.20, 0.34], [0.38, 0.50], [0.68, 0.80], [0.84, 0.94]],
    crossBridges: [[0.16, 0.20], [0.34, 0.38], [0.64, 0.68], [0.80, 0.84]],
    islandSpan: [0.50, 0.64],
    waterY: 0.04,
    bankY: 0.72,
    camberPeak: 0.55
  });
  const lbWrap = new THREE.Group();
  lbWrap.position.set(lbS[0], 0, lbS[1]);
  lbWrap.rotation.y = lbRot;
  lbWrap.scale.setScalar(lbScale);
  lbWrap.add(bridgeObj);
  heroGroup.add(lbWrap);

  // 3. 白石桥 (js/lod3/baishiBridge.js) — Exact OSM span (-554.3, -181.1) -> (-575.6, -109.5)
  // Native local geometry expects L=60u; scale X by osmLen/60 and Y/Z cleanly to preserve exact 4+1+4 arches!
  const bsS = A.baishiBridge.start;
  const bsE = A.baishiBridge.end;
  const bsLen = Math.hypot(bsE[0] - bsS[0], bsE[1] - bsS[1]);
  const bsMidX = (bsS[0] + bsE[0]) * 0.5;
  const bsMidZ = (bsS[1] + bsE[1]) * 0.5;
  const bsRot = Math.atan2(-(bsE[1] - bsS[1]), bsE[0] - bsS[0]);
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
  bsWrap.scale.set((bsLen / 60) * 1.08, 1.45, 1.55);
  bsWrap.add(bsObj);
  heroGroup.add(bsWrap);

  // 4. 艺术学院与美术馆 (js/lod3/artCollege.js)
  // OSM way 604434193: (-514.1, 24.6), bbox 88.4m x 183.1m, long-axis rotDeg -72.8
  // Local module is ~53.5u along X x 24u along Z -> scale ~2.95x to match real riverfront footprint cleanly
  const artObj = buildArtCollegeLOD2({ anchor: { x: 0, y: 0, z: 0, rotDeg: 0 } });
  wrapHero(
    artObj, A.artCollege.cx, A.artCollege.cz, -78, 2.75,
    "【LOD3 原版迁移】艺术学院与美术馆",
    "完整保留 scu_index 15.74° 覆土绿坡屋面、7 座圆形采光井、ART 钟楼、毛石长墙与美术馆，校准至江安河西岸 OSM 实测位置。"
  );

  // 5. 综合楼 B座与C座·逸夫教学楼 (js/lod3/comprehensive.js)
  // OSM way 604461377: (198.2, 186.9), bbox 119m x 73.7m; shift slightly NE clear of 行政楼 (182.7, 236.0)
  // and rotate so C座「逸夫教学楼」glass atrium + B座 4 cantilevered louver boxes face the front/plaza
  const compObj = buildComprehensiveBuildingLOD2({ anchor: { x: 0, y: 0, z: 0, rotDeg: 0 } });
  wrapHero(
    compObj, 222, 174, -76, 1.72,
    "【LOD3 原版迁移】综合楼 B/C 座（逸夫教学楼）",
    "完整保留 scu_index 4 组悬挑百叶玻璃盒、蓝玻中庭与二层钢桁架雨篷，精准落位 OSM 综合楼轮廓并避让行政楼。"
  );

  // 6. 东门·国立四川大学古典三拱牌坊 (js/lod3/eastGate.js)
  // Placed at NE terminus of OSM 景观水道 604526845, facing outward toward 黄河中路一段
  const egObj = buildEastGateLOD2({ anchor: { x: 0, y: 0, z: 0, rotDeg: 0 } });
  wrapHero(
    egObj, A.eastGate.cx, A.eastGate.cz, A.eastGate.rotDeg, 2.0,
    "【LOD3 原版迁移】东门（国立四川大学三拱牌坊）",
    "完整保留 scu_index 24u 三拱古典牌坊、红砂岩须弥座、「學大川四立國」匾额、校训景墙与银杏树阵，归位景观水道东北端。"
  );

  // 7. 南门·双层错位花岗岩门楼与题字照壁 (js/lod3/southGate.js)
  // Flip +180° so the golden 「四 川 大 學」 calligraphy screen wall faces SSE OUTWARD toward 川大路二段!
  const sgObj = buildSouthGateLOD2({ anchor: { x: 0, y: 0, z: 0, rotDeg: 0 } });
  wrapHero(
    sgObj, 214, 294, 209, 1.95,
    "【LOD3 原版迁移】南门（双石塔与四川大学金字照壁）",
    "完整保留 scu_index 双层错位花岗岩门楼、青铜校徽盘与金色「四川大學」照壁，面向东南外侧川大路二段。"
  );

  // 8. 交叉学科大楼（55m 多学科交叉融合平台及艺术教育中心, js/lod3/interdisciplinary.js）
  // Placed cleanly clear of 未来游泳馆 (554.5, -288.8), 体院馆 (455, -210), and 东门 (601.3, -443.1)
  const interObj = buildInterdisciplinaryBuildingLOD2({ anchor: { x: 0, y: 0, z: 0, rotDeg: 0 } });
  wrapHero(
    interObj, A.interdisciplinary.cx, A.interdisciplinary.cz, A.interdisciplinary.rotDeg, 1.68,
    "【LOD3 重塑地标】交叉学科大楼（55m）",
    "55m 实高多学科交叉融合平台及艺术教育中心：斜切白色雕塑主楼、腰部微弯折肋立面、倾斜梯形巨型穿堂洞口与镜面水池。"
  );

  // 9. 第一教学楼组团与水上报告厅 (js/lod3/teaching1.js) — Replaces OSM 一教A/B/C/D (604436540–604436543)
  // Oriented parallel to Mingyuan Lake south shore (rotDeg: 219) so +Z cantilevered auditorium juts out over water, >=34m clear of Long Bridge!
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
    t1Obj, -96, 174, 219, 2.15,
    "【LOD3 原版迁移】第一教学楼组团与水上报告厅",
    "完整保留 scu_index 一教 A/B/C/D 白框砖红教学楼、柠檬黄楼梯间、双空中玻璃连廊与悬挑水上报告厅，精准沿明远湖岸线落位且避让长桥。"
  );

  // 10. 青春广场与西园一餐厅 (js/lod3/plaza.js) — Plaza at A.youthPlaza (-505, 192); Canteen replaces OSM 599571305 (-627.69, 223.87)
  const plazaObj = buildYouthPlazaLOD2({
    id: "N2",
    name: "青春广场与西园一餐厅",
    center: [A.youthPlaza.cx, A.youthPlaza.cz],
    plazaScale: 1.80,
    includeApron: false,
    outerRadius: 18.5,
    outerLawnRadius: 21.4,
    elevationY: 0.22,
    courtSize: 16.0,
    courtRotDeg: 15.5,
    canteenAnchor: { x: -635, y: 0.0, z: 210, rotDeg: 96, scale: 2.35 }
  });
  wrapHero(
    plazaObj, 0, 0, 0, 1.0,
    "【LOD3 原版迁移】青春广场与西园一餐厅",
    "完整保留 scu_index 青春广场双色铺装、11 座石墩斜凳花坛、多球灯阵，以及西园一餐厅蓝色放射金属屋面、「西園一餐廳」匾额与珊瑚红附楼。"
  );

  return heroGroup;
}
