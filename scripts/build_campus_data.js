// Compiles real WGS-84 OpenStreetMap data (data/osm_raw.json) into metric
// 1 unit = 1 meter Three.js coordinates (data/campusData.js).
// Origin (0,0,0) = 30.55900°N, 103.99850°E, +X = East, -Z = North, +Y = Up.
const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const RAW_PATH = path.join(ROOT, "data", "osm_raw.json");
const OUT_PATH = path.join(ROOT, "data", "campusData.js");

const ORIGIN_LAT = 30.55900;
const ORIGIN_LNG = 103.99850;
const DATUM_ASL = 480.0;
const M_LAT = 110860.0;
const M_LNG = 95860.0; // 111320 * cos(30.559°)

const BOUNDS = { minX: -1200, maxX: 940, minZ: -900, maxZ: 740 };

function toXZ(lat, lon) {
  return [
    +((lon - ORIGIN_LNG) * M_LNG).toFixed(2),
    +(-(lat - ORIGIN_LAT) * M_LAT).toFixed(2)
  ];
}

// Sutherland-Hodgman polygon clipping to rectangle BOUNDS
function clipPolygon(pts, b) {
  if (!pts || pts.length < 3) return [];
  const edges = [
    { inside: p => p[0] >= b.minX, intersect: (p1, p2) => [b.minX, p1[1] + (p2[1] - p1[1]) * (b.minX - p1[0]) / (p2[0] - p1[0] || 1e-9)] },
    { inside: p => p[0] <= b.maxX, intersect: (p1, p2) => [b.maxX, p1[1] + (p2[1] - p1[1]) * (b.maxX - p1[0]) / (p2[0] - p1[0] || 1e-9)] },
    { inside: p => p[1] >= b.minZ, intersect: (p1, p2) => [p1[0] + (p2[0] - p1[0]) * (b.minZ - p1[1]) / (p2[1] - p1[1] || 1e-9), b.minZ] },
    { inside: p => p[1] <= b.maxZ, intersect: (p1, p2) => [p1[0] + (p2[0] - p1[0]) * (b.maxZ - p1[1]) / (p2[1] - p1[1] || 1e-9), b.maxZ] }
  ];
  let output = pts.slice();
  for (const edge of edges) {
    const input = output;
    output = [];
    if (!input.length) break;
    let s = input[input.length - 1];
    for (const e of input) {
      if (edge.inside(e)) {
        if (!edge.inside(s)) output.push(edge.intersect(s, e).map(v => +v.toFixed(2)));
        output.push(e);
      } else if (edge.inside(s)) {
        output.push(edge.intersect(s, e).map(v => +v.toFixed(2)));
      }
      s = e;
    }
  }
  return output;
}

// Stitch OSM multipolygon way chains into closed node-ID rings
function stitchRings(ways) {
  const remaining = ways.map(w => w.nodes.slice());
  const rings = [];
  while (remaining.length > 0) {
    let ring = remaining.shift();
    let changed = true;
    while (changed && ring[0] !== ring[ring.length - 1]) {
      changed = false;
      const tail = ring[ring.length - 1];
      const head = ring[0];
      for (let i = 0; i < remaining.length; i++) {
        const w = remaining[i];
        if (w[0] === tail) {
          ring = ring.concat(w.slice(1));
          remaining.splice(i, 1);
          changed = true; break;
        } else if (w[w.length - 1] === tail) {
          ring = ring.concat(w.slice(0, -1).reverse());
          remaining.splice(i, 1);
          changed = true; break;
        } else if (w[w.length - 1] === head) {
          ring = w.slice(0, -1).concat(ring);
          remaining.splice(i, 1);
          changed = true; break;
        } else if (w[0] === head) {
          ring = w.slice(1).reverse().concat(ring);
          remaining.splice(i, 1);
          changed = true; break;
        }
      }
    }
    if (ring.length >= 4) rings.push(ring);
  }
  return rings;
}

function dedupeRing(pts) {
  const out = [];
  for (const p of pts) {
    if (!out.length || Math.hypot(p[0] - out[out.length - 1][0], p[1] - out[out.length - 1][1]) > 0.05) {
      out.push(p);
    }
  }
  if (out.length > 2 && Math.hypot(out[0][0] - out[out.length - 1][0], out[0][1] - out[out.length - 1][1]) < 0.1) {
    out.pop();
  }
  return out;
}

function signedArea(pts) {
  let a = 0;
  for (let i = 0; i < pts.length; i++) {
    const p1 = pts[i], p2 = pts[(i + 1) % pts.length];
    a += p1[0] * p2[1] - p2[0] * p1[1];
  }
  return a * 0.5;
}

function ensureCCW(pts) {
  // In Shape coordinates (x, -z), flip check handles orientation smoothly in Three.js too
  return signedArea(pts) < 0 ? pts.slice().reverse() : pts;
}

function bboxOf(pts) {
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity, sx = 0, sz = 0;
  for (const [x, z] of pts) {
    if (x < minX) minX = x; if (x > maxX) maxX = x;
    if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
    sx += x; sz += z;
  }
  const n = pts.length || 1;
  return { cx: +(sx / n).toFixed(2), cz: +(sz / n).toFixed(2), w: +(maxX - minX).toFixed(1), d: +(maxZ - minZ).toFixed(1), minX, maxX, minZ, maxZ };
}

function inBounds(bb) {
  return !(bb.maxX < BOUNDS.minX || bb.minX > BOUNDS.maxX || bb.maxZ < BOUNDS.minZ || bb.minZ > BOUNDS.maxZ);
}

// Compute principal long-axis orientation angle (in degrees, Three.js rotation.y convention)
function principalAngleDeg(pts) {
  const bb = bboxOf(pts);
  let sxx = 0, szz = 0, sxz = 0;
  for (const [x, z] of pts) {
    const dx = x - bb.cx, dz = z - bb.cz;
    sxx += dx * dx; szz += dz * dz; sxz += dx * dz;
  }
  const theta = 0.5 * Math.atan2(2 * sxz, sxx - szz);
  return +(-theta * 180 / Math.PI).toFixed(1);
}

function categorizeBuilding(tags, name, area) {
  const nm = name || "";
  if (/宿舍|舍|公寓/.test(nm) || tags.building === "dormitory") return "dorm";
  if (/体院馆|体育馆/.test(nm)) return "gym";
  if (/游泳/.test(nm)) return "pool";
  if (/餐厅|食堂|小吃/.test(nm)) return "dining";
  if (/医院|门诊/.test(nm)) return "hospital";
  if (/工程训练|车间|梦工厂|制造/.test(nm)) return "industrial";
  if (/行政/.test(nm)) return "admin";
  if (/实验|力学|材料|纳米|土木|水利|能源/.test(nm)) return "lab";
  if (/一教|二教|文科|法学|外语|建筑|艺术|体育学院|综合/.test(nm) || tags.building === "school" || tags.building === "university") return "teaching";
  if (/菜鸟|收发/.test(nm)) return "service";
  if (area > 2000) return "teaching";
  return "generic";
}

function estimateHeight(tags, name, cat) {
  const lv = Number(tags["building:levels"]);
  if (Number.isFinite(lv) && lv > 0) return { levels: lv, height: +(lv * 3.6 + 1.0).toFixed(1) };
  const nm = name || "";
  if (/一教/.test(nm)) return { levels: 5, height: 21.0 };
  if (/实验大楼/.test(nm)) return { levels: 6, height: 24.5 };
  if (/体院馆/.test(nm)) return { levels: 3, height: 18.5 };
  if (/行政楼/.test(nm)) return { levels: 7, height: 27.5 };
  if (/综合楼/.test(nm)) return { levels: 6, height: 24.0 };
  if (/法学院|文科楼一区/.test(nm)) return { levels: 7, height: 26.5 };
  if (/文科楼|外国语|建筑与环境/.test(nm)) return { levels: 6, height: 23.0 };
  if (/喜马拉雅|马会/.test(nm)) return { levels: 5, height: 20.0 };
  if (/东校园学生宿舍/.test(nm)) return { levels: 15, height: 48.0 };
  if (/东园/.test(nm) && /舍/.test(nm)) return { levels: 10, height: 32.0 };
  if (/宿舍\d+舍/.test(nm)) return { levels: 6, height: 21.5 };
  if (/餐厅|食堂/.test(nm)) return { levels: 3, height: 13.5 };
  if (/医院|门诊/.test(nm)) return { levels: 4, height: 16.5 };
  if (/制造|车间|工坊|梦工厂|靶场/.test(nm)) return { levels: 2, height: 11.5 };
  if (/网球训练/.test(nm)) return { levels: 2, height: 12.0 };
  if (/菜鸟|收发/.test(nm)) return { levels: 1, height: 5.5 };
  if (cat === "dorm") return { levels: 6, height: 21.5 };
  if (cat === "lab") return { levels: 5, height: 20.0 };
  if (cat === "teaching") return { levels: 5, height: 21.0 };
  return { levels: 4, height: 16.0 };
}

const data = JSON.parse(fs.readFileSync(RAW_PATH, "utf8"));
const nodeMap = new Map();
const wayMap = new Map();
const rels = [];
for (const e of data.elements) {
  if (e.type === "node") nodeMap.set(e.id, e);
  else if (e.type === "way") wayMap.set(e.id, e);
  else if (e.type === "relation") rels.push(e);
}

const relMemberWayIds = new Set();
for (const r of rels) {
  for (const m of (r.members || [])) if (m.type === "way") relMemberWayIds.add(m.ref);
}

const HERO_REPLACED_IDS = new Set([
  599647565, // 江安图书馆 -> js/lod3/library.js
  604434193, // 艺术学院 -> js/lod3/artCollege.js
  604461377  // 综合楼 -> js/lod3/comprehensive.js
]);

// Duplicate unnamed sub-polygons overlapping larger named OSM parent buildings
const DUPLICATE_OVERLAP_IDS = new Set([
  337931369, // overlaps 工程基础实验中心
  599589117, // overlaps 西园一餐厅、小吃城
  599589114, // overlaps 四川大学江安医院 & 599589115
  599589115, // overlaps 599589114 & road 604500132
  681334496  // overlaps 第二基础教学实验楼
]);

function pointInPoly(px, pz, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0], zi = poly[i][1];
    const xj = poly[j][0], zj = poly[j][1];
    if (((zi > pz) !== (zj > pz)) && (px < (xj - xi) * (pz - zi) / (zj - zi + 1e-12) + xi)) inside = !inside;
  }
  return inside;
}

function pointInBuildingPoly(px, pz, b) {
  if (!pointInPoly(px, pz, b.outer)) return false;
  for (const h of (b.holes || [])) if (pointInPoly(px, pz, h)) return false;
  return true;
}

function segDistToPt(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz;
  if (l2 < 1e-6) return Math.hypot(px - ax, pz - az);
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / l2));
  return Math.hypot(px - (ax + t * dx), pz - (az + t * dz));
}

function distToPolyEdge(px, pz, poly) {
  let minD = Infinity;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    const d = segDistToPt(px, pz, a[0], a[1], b[0], b[1]);
    if (d < minD) minD = d;
  }
  return minD;
}

function heroPoly(cx, cz, rotDeg, scale, lx0, lx1, lz0, lz1) {
  const rad = rotDeg * Math.PI / 180;
  const cos = Math.cos(rad), sin = Math.sin(rad);
  return [[lx0, lz0], [lx1, lz0], [lx1, lz1], [lx0, lz1]].map(([lx, lz]) => [
    +(cx + (lx * cos + lz * sin) * scale).toFixed(2),
    +(cz + (-lx * sin + lz * cos) * scale).toFixed(2)
  ]);
}

function wayPts(w) {
  return (w.nodes || []).map(id => nodeMap.get(id)).filter(Boolean).map(n => toXZ(n.lat, n.lon));
}

// 1. Buildings (ways + multipolygon relations)
const rawBuildings = [];
for (const w of wayMap.values()) {
  if (!w.tags || !w.tags.building) continue;
  if (relMemberWayIds.has(w.id)) continue;
  if (DUPLICATE_OVERLAP_IDS.has(w.id)) continue;
  const pts = dedupeRing(wayPts(w));
  if (pts.length < 3) continue;
  const bb = bboxOf(pts);
  if (!inBounds(bb)) continue;
  const area = Math.abs(signedArea(pts));
  const name = w.tags.name || "";
  const cat = categorizeBuilding(w.tags, name, area);
  const { levels, height } = estimateHeight(w.tags, name, cat);
  rawBuildings.push({
    id: w.id, name, category: cat, levels, height, area,
    outer: ensureCCW(pts), holes: [],
    cx: bb.cx, cz: bb.cz, w: bb.w, d: bb.d,
    rotDeg: principalAngleDeg(pts),
    replacedByHero: HERO_REPLACED_IDS.has(w.id)
  });
}

for (const r of rels) {
  if (!r.tags || !r.tags.building) continue;
  if (DUPLICATE_OVERLAP_IDS.has(r.id)) continue;
  const outerWays = (r.members || []).filter(m => m.type === "way" && m.role === "outer").map(m => wayMap.get(m.ref)).filter(Boolean);
  const innerWays = (r.members || []).filter(m => m.type === "way" && m.role === "inner").map(m => wayMap.get(m.ref)).filter(Boolean);
  const outerRings = stitchRings(outerWays);
  const innerRings = stitchRings(innerWays);
  if (!outerRings.length) continue;
  const outerPts = dedupeRing(outerRings[0].map(id => nodeMap.get(id)).filter(Boolean).map(n => toXZ(n.lat, n.lon)));
  if (outerPts.length < 3) continue;
  const holes = innerRings.map(rg => dedupeRing(rg.map(id => nodeMap.get(id)).filter(Boolean).map(n => toXZ(n.lat, n.lon)))).filter(h => h.length >= 3);
  const bb = bboxOf(outerPts);
  if (!inBounds(bb)) continue;
  const name = r.tags.name || "";
  const area = Math.abs(signedArea(outerPts));
  const cat = categorizeBuilding(r.tags, name, area);
  const { levels, height } = estimateHeight(r.tags, name, cat);
  rawBuildings.push({
    id: r.id, name, category: cat, levels, height, area,
    outer: ensureCCW(outerPts), holes,
    cx: bb.cx, cz: bb.cz, w: bb.w, d: bb.d,
    rotDeg: principalAngleDeg(outerPts),
    replacedByHero: HERO_REPLACED_IDS.has(r.id)
  });
}

// General deduplication: drop any unnamed building that overlaps a larger named building
const namedParents = rawBuildings.filter(b => b.name && !b.replacedByHero);
const buildings = rawBuildings.filter(b => {
  if (b.name || b.replacedByHero) return true;
  for (const p of namedParents) {
    if (Math.abs(b.cx - p.cx) > (b.w + p.w) * 0.55 || Math.abs(b.cz - p.cz) > (b.d + p.d) * 0.55) continue;
    const hit = b.outer.some(([x, z]) => pointInPoly(x, z, p.outer)) || p.outer.some(([x, z]) => pointInPoly(x, z, b.outer));
    if (hit) return false;
  }
  return true;
}).map(({ area, ...rest }) => rest);

// 2. Water polygons (明远湖 multipolygon + clipped 江安河 + 景观水道 + campus ponds)
const waterPolygons = [];
for (const r of rels) {
  if (!r.tags || r.tags.natural !== "water") continue;
  const outerWays = (r.members || []).filter(m => m.type === "way" && m.role === "outer").map(m => wayMap.get(m.ref)).filter(Boolean);
  const innerWays = (r.members || []).filter(m => m.type === "way" && m.role === "inner").map(m => wayMap.get(m.ref)).filter(Boolean);
  const outerRings = stitchRings(outerWays);
  const innerRings = stitchRings(innerWays);
  for (const or of outerRings) {
    const pts = dedupeRing(or.map(id => nodeMap.get(id)).filter(Boolean).map(n => toXZ(n.lat, n.lon)));
    if (pts.length < 3) continue;
    const holes = innerRings.map(rg => dedupeRing(rg.map(id => nodeMap.get(id)).filter(Boolean).map(n => toXZ(n.lat, n.lon)))).filter(h => h.length >= 3);
    waterPolygons.push({ id: r.id, name: r.tags.name || "明远湖", kind: "lake", outer: pts, holes });
  }
}

for (const w of wayMap.values()) {
  if (!w.tags || w.tags.natural !== "water") continue;
  if (relMemberWayIds.has(w.id)) continue;
  const rawPts = dedupeRing(wayPts(w));
  if (rawPts.length < 3) continue;
  const bb = bboxOf(rawPts);
  if (!inBounds(bb)) continue;
  const name = w.tags.name || "";
  const isRiver = bb.w > 900 || bb.d > 900 || /江安河/.test(name);
  const isCanal = /景观水道/.test(name);
  const clipped = isRiver ? dedupeRing(clipPolygon(rawPts, BOUNDS)) : rawPts;
  if (clipped.length < 3) continue;
  waterPolygons.push({
    id: w.id,
    name: name || (isRiver ? "江安河" : (isCanal ? "景观水道" : "校园水体")),
    kind: isRiver ? "river" : (isCanal ? "canal" : "pond"),
    outer: clipped,
    holes: []
  });
}

// 3. Roads (realistic inner-campus widths, later geometrically clipped against buildings/heroes)
const ROAD_WIDTH = {
  primary: 22, secondary: 18, tertiary: 11,
  unclassified: 6.5, residential: 5.6, service: 4.0,
  pedestrian: 4.8, footway: 2.8, path: 2.4, cycleway: 2.8
};
const rawRoads = [];
for (const w of wayMap.values()) {
  if (!w.tags || !w.tags.highway) continue;
  const cls = w.tags.highway;
  if (!ROAD_WIDTH[cls]) continue;
  const pts = wayPts(w);
  if (pts.length < 2) continue;
  const bb = bboxOf(pts);
  if (!inBounds(bb)) continue;
  // Filter individual points generously outside bounds
  const segPts = pts.filter(([x, z]) => x >= BOUNDS.minX - 180 && x <= BOUNDS.maxX + 180 && z >= BOUNDS.minZ - 180 && z <= BOUNDS.maxZ + 180);
  if (segPts.length < 2) continue;
  rawRoads.push({
    id: w.id,
    name: w.tags.name || "",
    cls,
    bridge: Boolean(w.tags.bridge && w.tags.bridge !== "no"),
    width: ROAD_WIDTH[cls],
    pts: segPts
  });
}

// 4. Leisure / Sports / Parks
const leisure = [];
for (const w of wayMap.values()) {
  if (!w.tags || !w.tags.leisure) continue;
  const pts = dedupeRing(wayPts(w));
  if (pts.length < 3) continue;
  const bb = bboxOf(pts);
  if (!inBounds(bb)) continue;
  let kind = "park";
  if (w.tags.leisure === "park" || w.tags.leisure === "garden") kind = "park";
  else if (/游泳/.test(w.tags.name || "") || w.tags.sport === "swimming") kind = "swimming";
  else if (/网球/.test(w.tags.name || "") || w.tags.sport === "tennis") kind = "tennis";
  else if (/二号运动场/.test(w.tags.name || "") && pts.length > 20) kind = "track";
  else if (w.tags.sport === "soccer" || /运动场/.test(w.tags.name || "")) kind = "soccer";
  else kind = "court";
  leisure.push({
    id: w.id,
    name: w.tags.name || "",
    kind,
    pts: clipPolygon(pts, BOUNDS),
    cx: bb.cx, cz: bb.cz, w: bb.w, d: bb.d
  });
}

// 5. Compute exact hero anchors directly from OSM geometry
const findBldg = id => buildings.find(b => b.id === id);
const findWay = id => wayMap.get(id);
const libB = findBldg(599647565);
const artB = findBldg(604434193);
const compB = findBldg(604461377);
const adminB = findBldg(604461376);
const t1A = findBldg(604436540);
const t1B = findBldg(604436543);
const t1C = findBldg(604436542);
const t1D = findBldg(604436541);

const lbWest = wayPts(findWay(925892660));
const lbEast = wayPts(findWay(681334499));
const bsPts = wayPts(findWay(487495696));
const canalSW = wayPts(findWay(953475819));
const canalNE = wayPts(findWay(604526845));

// Compute exact canal axis direction & East Gate endpoint from NE canal polygon
const cSWbb = bboxOf(canalSW);
const cNEbb = bboxOf(canalNE);
const cDx = cNEbb.cx - cSWbb.cx, cDz = cNEbb.cz - cSWbb.cz;
const cLen = Math.hypot(cDx, cDz) || 1;
const cUx = cDx / cLen, cUz = cDz / cLen;
// Furthest point of canalNE along (cUx, cUz)
let maxProj = -Infinity, eastEnd = [cNEbb.cx, cNEbb.cz];
for (const p of canalNE) {
  const pr = p[0] * cUx + p[1] * cUz;
  if (pr > maxProj) { maxProj = pr; eastEnd = p; }
}
const canalAngleDeg = +(Math.atan2(-cUz, cUx) * 180 / Math.PI).toFixed(2);

const anchors = {
  library: { cx: libB.cx, cz: libB.cz, w: libB.w, d: libB.d, rotDeg: libB.rotDeg },
  artCollege: { cx: artB.cx, cz: artB.cz, w: artB.w, d: artB.d, rotDeg: artB.rotDeg },
  comprehensive: { cx: compB.cx, cz: compB.cz, w: compB.w, d: compB.d, rotDeg: compB.rotDeg },
  admin: { cx: adminB.cx, cz: adminB.cz, w: adminB.w, d: adminB.d, rotDeg: adminB.rotDeg },
  longBridge: {
    start: lbEast[lbEast.length - 1], // Library side (East)
    end: lbWest[0]                    // Youth Plaza side (West)
  },
  baishiBridge: {
    start: bsPts[0],
    end: bsPts[bsPts.length - 1]
  },
  youthPlaza: { cx: -505, cz: 192 },
  axialCanal: {
    swCenter: [cSWbb.cx, cSWbb.cz],
    neCenter: [cNEbb.cx, cNEbb.cz],
    ux: +cUx.toFixed(4),
    uz: +cUz.toFixed(4),
    angleDeg: canalAngleDeg
  },
  eastGate: {
    cx: +(eastEnd[0] + cUx * 45).toFixed(1),
    cz: +(eastEnd[1] + cUz * 45).toFixed(1),
    rotDeg: +(canalAngleDeg - 90).toFixed(1)
  },
  southGate: {
    cx: +(adminB.cx + 35).toFixed(1),
    cz: +(adminB.cz + 108).toFixed(1),
    rotDeg: -164.0
  },
  interdisciplinary: {
    cx: 660, cz: -335,
    rotDeg: +(canalAngleDeg - 90).toFixed(1)
  },
  waterfrontAud: {
    cx: -158, cz: 146,
    rotDeg: 32
  },
  teaching1A: { cx: t1A.cx, cz: t1A.cz, w: t1A.w, d: t1A.d },
  bugaoHill: { cx: -715, cz: -350, rx: 118, rz: 74, height: 15.0 }
};

// Geometric road clipping pass: split non-bridge OSM roads so NO road triangle
// intrudes into any active OSM building or hero LOD3 footprint/plaza buffer.
const activeBuildingsForClip = buildings.filter(b => !b.replacedByHero).map(b => ({
  outer: b.outer,
  holes: b.holes || [],
  bb: bboxOf(b.outer)
}));

const heroClipPolys = [
  heroPoly(anchors.library.cx, anchors.library.cz, 132, 2.38, -21, 19, -20, 20),
  heroPoly(anchors.artCollege.cx, anchors.artCollege.cz, -78, 2.75, -26.5, 27, -13, 11),
  heroPoly(222, 174, -76, 1.72, -15.5, 15, -25.5, 26.8),
  heroPoly(anchors.eastGate.cx, anchors.eastGate.cz, anchors.eastGate.rotDeg, 2.0, -24, 24, -18, 42),
  heroPoly(214, 294, 209, 1.95, -18.5, 18.5, -9.5, 22),
  heroPoly(anchors.interdisciplinary.cx, anchors.interdisciplinary.cz, anchors.interdisciplinary.rotDeg, 1.68, -28.5, 38.5, -33, 33),
  heroPoly(anchors.waterfrontAud.cx, anchors.waterfrontAud.cz, anchors.waterfrontAud.rotDeg, 1.0, -34, 4.5, -10, 10)
].map(poly => ({ outer: poly, holes: [], bb: bboxOf(poly) }));

function pointBlockedForRoad(px, pz, pad) {
  for (const h of heroClipPolys) {
    if (px < h.bb.minX - pad || px > h.bb.maxX + pad || pz < h.bb.minZ - pad || pz > h.bb.maxZ + pad) continue;
    if (pointInPoly(px, pz, h.outer)) return true;
    if (distToPolyEdge(px, pz, h.outer) < pad) return true;
  }
  for (const b of activeBuildingsForClip) {
    if (px < b.bb.minX - pad || px > b.bb.maxX + pad || pz < b.bb.minZ - pad || pz > b.bb.maxZ + pad) continue;
    if (pointInBuildingPoly(px, pz, b)) return true;
    if (distToPolyEdge(px, pz, b.outer) < pad) return true;
  }
  return false;
}

function polylineLen(pts) {
  let L = 0;
  for (let i = 0; i < pts.length - 1; i++) L += Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
  return L;
}

const roads = [];
let clippedSegmentsRemoved = 0;
for (const r of rawRoads) {
  if (r.bridge || /长桥/.test(r.name) || r.id === 487495696) {
    roads.push(r);
    continue;
  }
  const pad = r.width * 0.5 + 0.85;
  const samples = [];
  for (let i = 0; i < r.pts.length - 1; i++) {
    const a = r.pts[i], b = r.pts[i + 1];
    const d = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const steps = Math.max(1, Math.ceil(d / 2.5));
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      samples.push([+(a[0] + (b[0] - a[0]) * t).toFixed(2), +(a[1] + (b[1] - a[1]) * t).toFixed(2)]);
    }
  }
  samples.push(r.pts[r.pts.length - 1]);

  let current = [];
  let partIdx = 0;
  for (const p of samples) {
    if (!pointBlockedForRoad(p[0], p[1], pad)) {
      current.push(p);
    } else {
      clippedSegmentsRemoved++;
      if (current.length >= 2 && polylineLen(current) >= 3.0) {
        roads.push({ ...r, pts: current, split: partIdx++ });
      }
      current = [];
    }
  }
  if (current.length >= 2 && polylineLen(current) >= 3.0) {
    roads.push({ ...r, pts: current, ...(partIdx > 0 ? { split: partIdx } : {}) });
  }
}
console.log("ROAD_CLIP_PASS:", { rawRoads: rawRoads.length, outputRoads: roads.length, blockedSamplePts: clippedSegmentsRemoved });

const outputObj = {
  meta: {
    originLat: ORIGIN_LAT,
    originLng: ORIGIN_LNG,
    datumASL: DATUM_ASL,
    metersPerDegLat: M_LAT,
    metersPerDegLng: M_LNG,
    bounds: BOUNDS,
    source: "OpenStreetMap WGS-84 Overpass Survey + Google Earth Elevation"
  },
  anchors,
  waterPolygons,
  roads,
  leisure,
  buildings
};

const jsContent =
  "// Auto-generated from data/osm_raw.json by scripts/build_campus_data.js\n" +
  "// Real WGS-84 OpenStreetMap building/water/road/sports footprints (1 unit = 1 meter).\n" +
  "window.SCU_OSM_DATA = " + JSON.stringify(outputObj) + ";\n";

fs.writeFileSync(OUT_PATH, jsContent, "utf8");
console.log("BUILT campusData.js:", {
  sizeKB: Math.round(jsContent.length / 1024),
  buildings: buildings.length,
  replacedByHero: buildings.filter(b => b.replacedByHero).map(b => b.name),
  waterPolygons: waterPolygons.length,
  roads: roads.length,
  leisure: leisure.length
});
console.log("ANCHORS:", JSON.stringify(anchors, null, 2));
