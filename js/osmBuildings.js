// Architectural-grade extruded rendering of all 124 real WGS-84 OSM campus buildings
// (outer footprints + true inner courtyard holes, high-res 512x512 facade textures UV-scaled
// in real meters, parapets, mechanical penthouses, red-roof Gymnasium, blue-roof workshops).
function buildOSMBuildings() {
  const D = window.SCU_OSM_DATA;
  const U = window.SCU_UTILS;
  const group = new THREE.Group();
  group.name = "OSM_Buildings_Metric";

  // High-resolution procedural facade textures (4 bays x 4 floors per 512px tile)
  const texDormRed = U.makeArchFacadeTex({ wall: "#dcd4c9", spandrel: "#c6b3a0", glass: "#2f475c", glassLight: "#587d99", frame: "#eee9e0", cols: 4, rows: 4, balcony: true });
  const texDormGray = U.makeArchFacadeTex({ wall: "#d7dcdf", spandrel: "#bcc4ca", glass: "#2d4354", glassLight: "#537692", frame: "#eceff1", cols: 4, rows: 4, balcony: true });
  const texAcademic = U.makeArchFacadeTex({ wall: "#e7e6e1", spandrel: "#cbc8c0", glass: "#2b4a64", glassLight: "#5b86a8", frame: "#f2f3f0", cols: 4, rows: 4, balcony: false });
  const texTeaching1 = U.makeArchFacadeTex({ wall: "#e6e8ea", spandrel: "#bf664d", glass: "#28485f", glassLight: "#52809e", frame: "#f0f2f3", cols: 5, rows: 4, balcony: false });
  const texLab = U.makeArchFacadeTex({ wall: "#dfe3e6", spandrel: "#b4bdc4", glass: "#2a4e68", glassLight: "#6090b0", frame: "#e9edf0", cols: 5, rows: 4, balcony: false });
  const texAdmin = U.makeArchFacadeTex({ wall: "#d9d6cf", spandrel: "#8f8b84", glass: "#243b4d", glassLight: "#4c6e8a", frame: "#ecebe6", cols: 4, rows: 4, balcony: false });
  const texDining = U.makeArchFacadeTex({ wall: "#ede8e0", spandrel: "#c2b6a4", glass: "#3d7484", glassLight: "#6caab8", frame: "#f5f4f0", cols: 4, rows: 3, balcony: false });
  const texInd = U.makeArchFacadeTex({ wall: "#d0d6dc", spandrel: "#99a5b0", glass: "#325269", glassLight: "#578099", frame: "#dce2e8", cols: 4, rows: 2, balcony: false });

  const mats = {
    dormRed: new THREE.MeshStandardMaterial({ map: texDormRed, roughness: 0.72, metalness: 0.04 }),
    dormGray: new THREE.MeshStandardMaterial({ map: texDormGray, roughness: 0.72, metalness: 0.04 }),
    academic: new THREE.MeshStandardMaterial({ map: texAcademic, roughness: 0.68, metalness: 0.06 }),
    teaching1: new THREE.MeshStandardMaterial({ map: texTeaching1, roughness: 0.66, metalness: 0.08 }),
    lab: new THREE.MeshStandardMaterial({ map: texLab, roughness: 0.66, metalness: 0.10 }),
    admin: new THREE.MeshStandardMaterial({ map: texAdmin, roughness: 0.62, metalness: 0.12 }),
    dining: new THREE.MeshStandardMaterial({ map: texDining, roughness: 0.62, metalness: 0.12 }),
    industrial: new THREE.MeshStandardMaterial({ map: texInd, roughness: 0.72, metalness: 0.15 }),
    gymWall: new THREE.MeshStandardMaterial({ color: 0x4b748e, roughness: 0.18, metalness: 0.68, envMap: U.SHARED_SKY_ENV, envMapIntensity: 1.3 }),
    roofParapet: new THREE.MeshStandardMaterial({ color: 0x676f77, roughness: 0.84 }),
    roofWarm: new THREE.MeshStandardMaterial({ color: 0x8d8276, roughness: 0.84 }),
    roofRedFan: new THREE.MeshStandardMaterial({ color: 0xbf513b, roughness: 0.48, metalness: 0.25 }),
    roofBlueSteel: new THREE.MeshStandardMaterial({ color: 0x3b71a8, roughness: 0.42, metalness: 0.45 }),
    roofDarkFlat: new THREE.MeshStandardMaterial({ color: 0x586068, roughness: 0.86 }),
    penthouse: new THREE.MeshStandardMaterial({ color: 0xd8dce0, roughness: 0.74 }),
    courtyardLawn: new THREE.MeshStandardMaterial({ color: 0x528238, roughness: 0.94 }),
    plinth: new THREE.MeshStandardMaterial({ color: 0x76726c, roughness: 0.86 })
  };

  const edgeLineMat = new THREE.LineBasicMaterial({ color: 0x334155, transparent: true, opacity: 0.22 });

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

  // Recompute planar UV on extruded building geometry so 1 tile ~= 18m wide x 14m tall (4 floors)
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

  for (const b of D.buildings) {
    if (b.replacedByHero) continue;
    if (!b.outer || b.outer.length < 3) continue;

    const isT1 = /^一教/.test(b.name || "");
    const isGym = b.category === "gym";
    const isPool = b.category === "pool";
    const isDining = b.category === "dining";
    const isInd = b.category === "industrial";
    const isEastDorm = /东园|东校园/.test(b.name || "");
    const isDorm = b.category === "dorm";

    let wallMat = mats.academic;
    let roofMat = mats.roofDarkFlat;
    if (isT1) { wallMat = mats.teaching1; roofMat = mats.roofWarm; }
    else if (isGym) { wallMat = mats.gymWall; roofMat = mats.roofRedFan; }
    else if (isPool) { wallMat = mats.dining; roofMat = mats.roofBlueSteel; }
    else if (isDining) { wallMat = mats.dining; roofMat = mats.roofBlueSteel; }
    else if (isInd) { wallMat = mats.industrial; roofMat = mats.roofBlueSteel; }
    else if (b.category === "admin") { wallMat = mats.admin; roofMat = mats.roofParapet; }
    else if (b.category === "lab") { wallMat = mats.lab; roofMat = mats.roofParapet; }
    else if (isEastDorm) { wallMat = mats.dormGray; roofMat = mats.roofParapet; }
    else if (isDorm) { wallMat = mats.dormRed; roofMat = mats.roofWarm; }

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

    // Crisp subtle architectural outline
    const edges = new THREE.LineSegments(new THREE.EdgesGeometry(bodyGeo, 28), edgeLineMat);
    group.add(edges);

    // Overhanging roof parapet lip (slightly raised trim for depth & shadow)
    if (!isGym) {
      const capGeo = new THREE.ExtrudeGeometry(sh, { depth: 0.9, bevelEnabled: true, bevelThickness: 0.2, bevelSize: 0.45, bevelSegments: 1 });
      capGeo.rotateX(-Math.PI / 2);
      const cap = new THREE.Mesh(capGeo, roofMat);
      cap.position.y = b.height - 0.1;
      cap.castShadow = true;
      group.add(cap);
    } else {
      // Sculpted terracotta-red roof cap + standing-seam ribs & skylight band for 体院馆 (Gymnasium)
      const gCapGeo = new THREE.ExtrudeGeometry(sh, { depth: 3.2, bevelEnabled: true, bevelThickness: 1.8, bevelSize: 1.6, bevelSegments: 2 });
      gCapGeo.rotateX(-Math.PI / 2);
      const gCap = new THREE.Mesh(gCapGeo, mats.roofRedFan);
      gCap.position.y = b.height;
      gCap.castShadow = true;
      gCap.userData = { info: U.makeInfo("【实测地标】江安体育馆 (体院馆)", "16 顶点 OSM 实测扇形轮廓 + 标志性红褐色金属坡屋顶与结构肋条。", b.cx, b.cz, b.height + 3) };
      group.add(gCap);
      // Subtle centered skylight dome & inner curved rim on the fan roof (never pokes past edges)
      const skyRing = new THREE.Mesh(new THREE.CylinderGeometry(16, 18.5, 1.5, 28), mats.gymWall);
      skyRing.position.set(b.cx, b.height + 5.1, b.cz);
      group.add(skyRing);
      const innerCap = new THREE.Mesh(new THREE.CylinderGeometry(11.5, 11.5, 1.85, 28), mats.roofBlueSteel);
      innerCap.position.set(b.cx, b.height + 5.2, b.cz);
      group.add(innerCap);
      const ribMat = new THREE.MeshStandardMaterial({ color: 0x993e2d, roughness: 0.48, metalness: 0.3 });
      for (let ri = 0; ri < 7; ri++) {
        const ang = THREE.MathUtils.degToRad(-120 + ri * 24);
        const rib = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.55, 26), ribMat);
        rib.position.set(b.cx + Math.sin(ang) * 28, b.height + 4.88, b.cz + Math.cos(ang) * 28);
        rib.rotation.y = ang;
        group.add(rib);
      }
    }

    // Small rooftop mechanical penthouse on larger academic/lab buildings
    if ((b.category === "teaching" || b.category === "lab" || b.category === "admin") && b.w > 34 && b.d > 34 && (!b.holes || !b.holes.length)) {
      const ph = new THREE.Mesh(new THREE.BoxGeometry(Math.min(18, b.w * 0.26), 2.8, Math.min(14, b.d * 0.22)), mats.penthouse);
      ph.position.set(b.cx, b.height + 2.1, b.cz);
      ph.castShadow = true;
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
