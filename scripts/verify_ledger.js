// Validates Single Source of Truth consistency between data/campus_ledger.json and data/campusData.js
const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const ledger = JSON.parse(fs.readFileSync(path.join(ROOT, "data", "campus_ledger.json"), "utf8"));
global.window = {};
eval(fs.readFileSync(path.join(ROOT, "data", "campusData.js"), "utf8"));
const D = window.SCU_OSM_DATA;

let errors = 0;
function check(cond, msg) {
  if (!cond) { console.error("FAIL:", msg); errors++; }
  else console.log("OK:  ", msg);
}

const byId = {};
for (const e of [...(ledger.landmarks || []), ...(ledger.bridges || []), ...(ledger.keyPlaces || [])]) {
  check(!byId[e.id], `Unique ledger id: ${e.id}`);
  byId[e.id] = e;
}

// Check anchor sync
for (const id of ["library", "artCollege", "comprehensive", "eastGate", "southGate", "interdisciplinary", "teaching1", "waterfrontAud", "youthPlaza", "westCanteen", "bugaoHill"]) {
  const e = byId[id];
  const a = D.anchors[id];
  check(Boolean(e && a), `Anchor present in both ledger and campusData: ${id}`);
  if (e && a) {
    check(Math.abs(e.x - a.cx) < 0.01 && Math.abs(e.z - a.cz) < 0.01, `Coords match for ${id}: (${e.x}, ${e.z})`);
    if (typeof e.rotDeg === "number" && typeof a.rotDeg === "number") {
      check(Math.abs(e.rotDeg - a.rotDeg) < 0.01, `rotDeg match for ${id}: ${e.rotDeg}°`);
    }
  }
}

// Check replacedOsmIds match campusData.buildings[].replacedByHero
const expectedReplaced = new Set();
for (const e of (ledger.landmarks || [])) {
  for (const rid of (e.replacedOsmIds || [])) expectedReplaced.add(Number(rid));
}
const actualReplaced = new Set(D.buildings.filter(b => b.replacedByHero).map(b => Number(b.id)));
const missingInData = [...expectedReplaced].filter(id => !actualReplaced.has(id));
const extraInData = [...actualReplaced].filter(id => !expectedReplaced.has(id));
check(missingInData.length === 0 && extraInData.length === 0, `replacedByHero exact match (${actualReplaced.size} buildings)`);

// Check 未来游泳馆 extruded as building
const swim = D.buildings.find(b => b.id === 1174250744);
check(Boolean(swim && swim.height >= 12), `未来游泳馆 (1174250744) extruded as building (h=${swim && swim.height}m)`);

// Check ledger embedded in campusData
check(Boolean(D.ledger && D.ledger.schemaVersion === ledger.schemaVersion), `campusData.ledger schemaVersion=${ledger.schemaVersion}`);

console.log(`\nSUMMARY: ${errors === 0 ? "ALL CHECKS PASSED" : errors + " FAILURE(S)"}`);
process.exit(errors === 0 ? 0 : 1);
