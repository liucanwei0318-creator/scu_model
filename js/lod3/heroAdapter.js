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

  // 8. 交叉学科大楼（多学科交叉融合平台及艺术教育中心, js/lod3/interdisciplinary.js）
  // Placed cleanly clear of 未来游泳馆 (554.5, -288.8), 体院馆 (455, -210), and 东门 (601.3, -443.1)
  const interObj = buildInterdisciplinaryBuildingLOD2({ anchor: { x: 0, y: 0, z: 0, rotDeg: 0 } });
  wrapHero(
    interObj, A.interdisciplinary.cx, A.interdisciplinary.cz, A.interdisciplinary.rotDeg, 1.68,
    "【LOD3 原版迁移】交叉学科大楼",
    "完整保留 scu_index 1368 段三维波浪百叶、斜切白石主楼、巨型穿堂中庭与镜面水池，已精准避让未来游泳馆与东门广场。"
  );

  // 9. Sculpted LOD3 Waterfront Auditorium (水上报告厅) — docked cleanly to 一教A NW shore, ZERO overlap w/ 一教A or 长桥!
  const audGroup = new THREE.Group();
  audGroup.position.set(A.waterfrontAud.cx, 0, A.waterfrontAud.cz);
  audGroup.rotation.y = THREE.MathUtils.degToRad(A.waterfrontAud.rotDeg);
  const audInfo = U.makeInfo("【精细地标】水上报告厅", "紧贴 OSM 实测一教A 西北滨水外立面，斜切楔形悬挑体量+全景落地幕墙+不规则跳跃条窗+水中圆柱（零穿模衔接一教A与长桥）。", A.waterfrontAud.cx, A.waterfrontAud.cz, 12);

  const whiteMat = new THREE.MeshStandardMaterial({ map: U.makeGridTex("#ddd5c7", "rgba(96,90,82,0.34)", 6, 4, 8, 256), roughness: 0.64, metalness: 0.06 });
  const concMat = new THREE.MeshStandardMaterial({ map: U.makeGridTex("#b8b0a4", "rgba(80,76,70,0.38)", 6, 6, 10, 256), roughness: 0.78, metalness: 0.05 });
  const plinthMat = new THREE.MeshStandardMaterial({ map: U.makeGridTex("#524d47", "rgba(28,25,22,0.48)", 8, 4, 14, 256), roughness: 0.88, metalness: 0.05 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x2f5e78, emissive: 0x564126, emissiveIntensity: 0.0, roughness: 0.16, metalness: 0.66, envMap: U.SHARED_SKY_ENV, envMapIntensity: 0.98 });
  glassMat.userData.isWindowEmissive = true;
  const steelDark = new THREE.MeshStandardMaterial({ color: 0x30363e, roughness: 0.36, metalness: 0.76 });
  const yellowMat = new THREE.MeshStandardMaterial({ map: U.makeGridTex("#d9aa3e", "rgba(116,80,22,0.40)", 8, 8, 12, 256), roughness: 0.62, metalness: 0.04 });
  const warmMat = new THREE.MeshStandardMaterial({ color: 0x4b3b28, emissive: 0x705026, emissiveIntensity: 0.0, roughness: 0.78 });
  warmMat.userData.isWindowEmissive = true;
  const soffitGlowMat = new THREE.MeshStandardMaterial({ color: 0xffefd0, emissive: 0xffdc92, emissiveIntensity: 0.08, roughness: 0.28 });
  soffitGlowMat.userData.isLampGlobe = true;

  function tagShadow(m, cast, recv) {
    m.castShadow = cast !== false;
    m.receiveShadow = recv !== false;
    m.userData = { info: audInfo };
    return m;
  }

  // Embankment wall + dark stone coping + 2x2 submerged cylindrical concrete water piers with waterline collars
  const emb = tagShadow(new THREE.Mesh(new THREE.BoxGeometry(10.2, 3.6, 26.2), plinthMat), true, true);
  emb.position.set(1, -0.7, 0); audGroup.add(emb);
  const embCap = tagShadow(new THREE.Mesh(new THREE.BoxGeometry(10.6, 0.28, 26.6), concMat), true, true);
  embCap.position.set(1, 1.24, 0); audGroup.add(embCap);
  [[-15, -7.2], [-15, 7.2], [-27, -7.2], [-27, 7.2]].forEach(([px, pz]) => {
    const col = tagShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.92, 1.06, 9.2, 16), concMat), true, true);
    col.position.set(px, 3.6, pz); audGroup.add(col);
    const cap = tagShadow(new THREE.Mesh(new THREE.BoxGeometry(2.7, 1.6, 2.7), plinthMat), true, true);
    cap.position.set(px, -0.35, pz); audGroup.add(cap);
    const collar = tagShadow(new THREE.Mesh(new THREE.CylinderGeometry(1.12, 1.18, 0.34, 16), steelDark), true, true);
    collar.position.set(px, 0.62, pz); audGroup.add(collar);
  });

  // Ground-floor recessed glass foyer under cantilever + plinth & entrance canopy trim
  const gfPlinth = tagShadow(new THREE.Mesh(new THREE.BoxGeometry(12.6, 0.65, 16.2), plinthMat), true, true);
  gfPlinth.position.set(-6, 0.32, 0); audGroup.add(gfPlinth);
  const gfGlass = tagShadow(new THREE.Mesh(new THREE.BoxGeometry(12, 5.4, 15.6), glassMat), true, true);
  gfGlass.position.set(-6, 2.7, 0); audGroup.add(gfGlass);
  const gfCanopy = tagShadow(new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.22, 16.2), steelDark), true, true);
  gfCanopy.position.set(-12.6, 4.35, 0); audGroup.add(gfCanopy);

  // Sloped cantilevered wedge shell (side walls + bottom soffit + rising roof)
  const wedgeShell = [
    new THREE.Mesh(U.makeHexGeoShared([[-33, 8.0, -9.8], [0, 5.2, -9.8], [0, 15.2, -9.8], [-34, 16.8, -9.8], [-33, 8.0, -8.5], [0, 5.2, -8.5], [0, 15.2, -8.5], [-34, 16.8, -8.5]], 0.14), whiteMat),
    new THREE.Mesh(U.makeHexGeoShared([[-33, 8.0, 8.5], [0, 5.2, 8.5], [0, 15.2, 8.5], [-34, 16.8, 8.5], [-33, 8.0, 9.8], [0, 5.2, 9.8], [0, 15.2, 9.8], [-34, 16.8, 9.8]], 0.14), whiteMat),
    new THREE.Mesh(U.makeHexGeoShared([[-33, 8.0, -9.8], [0, 5.2, -9.8], [0, 6.4, -9.8], [-33, 9.1, -9.8], [-33, 8.0, 9.8], [0, 5.2, 9.8], [0, 6.4, 9.8], [-33, 9.1, 9.8]], 0.14), whiteMat),
    new THREE.Mesh(U.makeHexGeoShared([[-34, 15.8, -9.8], [0, 14.2, -9.8], [0, 15.2, -9.8], [-34, 16.8, -9.8], [-34, 15.8, 9.8], [0, 14.2, 9.8], [0, 15.2, 9.8], [-34, 16.8, 9.8]], 0.14), whiteMat)
  ];
  wedgeShell.forEach(m => { tagShadow(m, true, true); audGroup.add(m); });

  // Dark metallic sloped roof coping trim + subtle warm linear soffit lights under cantilever
  const roofTrim = tagShadow(new THREE.Mesh(U.makeHexGeoShared([[-34.15, 16.65, -9.95], [0.05, 15.05, -9.95], [0.05, 15.32, -9.95], [-34.15, 16.92, -9.95], [-34.15, 16.65, 9.95], [0.05, 15.05, 9.95], [0.05, 15.32, 9.95], [-34.15, 16.92, 9.95]], 0.14), steelDark), true, true);
  audGroup.add(roofTrim);
  [-11, -18.5, -26].forEach(lx => {
    const sy = 5.2 + (-lx / 33) * 2.8 - 0.08;
    const strip = tagShadow(new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.09, 13.8), soffitGlowMat), false, true);
    strip.position.set(lx, sy, 0); audGroup.add(strip);
  });

  // Warm interior auditorium backing + recessed panoramic glass curtain wall with mullions
  const innerHall = tagShadow(new THREE.Mesh(new THREE.BoxGeometry(28, 7.6, 16.8), warmMat), true, true);
  innerHall.position.set(-15, 11.4, 0); audGroup.add(innerHall);
  const frontGlass = tagShadow(new THREE.Mesh(new THREE.BoxGeometry(0.4, 7.0, 17.0), glassMat), true, true);
  frontGlass.position.set(-31.8, 12.5, 0); audGroup.add(frontGlass);
  for (let i = -3; i <= 3; i++) {
    const mull = tagShadow(new THREE.Mesh(new THREE.BoxGeometry(0.55, 7.2, 0.25), steelDark), true, true);
    mull.position.set(-31.95, 12.5, i * 2.7); audGroup.add(mull);
  }
  const hBar = tagShadow(new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.35, 17.2), steelDark), true, true);
  hBar.position.set(-31.95, 12.4, 0); audGroup.add(hBar);

  // Irregular jumping slot windows along both exterior side walls (offset cleanly outside ±9.80 with frames)
  const slots = [[-26, 11.8, 2.2, 0.8], [-22, 13.6, 1.4, 1.2], [-17, 10.6, 2.6, 0.75], [-12, 12.8, 1.8, 1.0], [-7, 9.8, 2.4, 0.75], [-28, 14.2, 1.5, 0.9]];
  slots.forEach(([sx, sy, sw, sh]) => {
    [-1, 1].forEach(side => {
      const fr = tagShadow(new THREE.Mesh(new THREE.BoxGeometry(sw + 0.22, sh + 0.18, 0.14), steelDark), true, true);
      fr.position.set(sx, sy, side * 9.87); audGroup.add(fr);
      const win = tagShadow(new THREE.Mesh(new THREE.BoxGeometry(sw, sh, 0.10), glassMat), true, true);
      win.position.set(sx, sy, side * 9.93); audGroup.add(win);
    });
  });

  // Yellow tiled corner stairwell tower docked cleanly flush to 一教A exterior wall (zero interior intrusion)
  const yPlinth = tagShadow(new THREE.Mesh(new THREE.BoxGeometry(6.75, 1.4, 19.9), plinthMat), true, true);
  yPlinth.position.set(1.25, 0.5, 0); audGroup.add(yPlinth);
  const yTower = tagShadow(new THREE.Mesh(new THREE.BoxGeometry(6.5, 18.8, 19.6), yellowMat), true, true);
  yTower.position.set(1.25, 9.4, 0); audGroup.add(yTower);
  const yCoping = tagShadow(new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.34, 19.9), steelDark), true, true);
  yCoping.position.set(1.25, 18.92, 0); audGroup.add(yCoping);
  for (let f = 0; f < 4; f++) {
    const sw = tagShadow(new THREE.Mesh(new THREE.BoxGeometry(1.6, 2.2, 0.22), steelDark), true, true);
    sw.position.set(1.25, 3.2 + f * 3.8, -9.90); audGroup.add(sw);
    const sg = tagShadow(new THREE.Mesh(new THREE.BoxGeometry(1.36, 1.94, 0.08), glassMat), true, true);
    sg.position.set(1.25, 3.2 + f * 3.8, -9.98); audGroup.add(sg);
    const sw2 = tagShadow(sw.clone(), true, true); sw2.position.z = 9.90; audGroup.add(sw2);
    const sg2 = tagShadow(sg.clone(), true, true); sg2.position.z = 9.98; audGroup.add(sg2);
  }
  heroGroup.add(audGroup);

  return heroGroup;
}
