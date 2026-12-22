// HUD, layer toggles, camera presets, landmark search, free-roam, and click-to-inspect.
// Exposes window.SCU_UI_NAV = { init, update }.
window.SCU_UI_NAV = (function () {
  let ctxRef = null;

  function init(ctx) {
    ctxRef = ctx;
    const { camera, renderer, controls, infra, osmBuildingsGroup, heroesGroup, metricGrid, container } = ctx;

    // Register pickables for click-to-inspect
    const pickables = [];
    [infra.groundGroup, infra.waterGroup, infra.roadsGroup, infra.sportsGroup, infra.hillsGroup, osmBuildingsGroup, heroesGroup].forEach(grp => {
      grp.traverse(obj => {
        if (obj.isMesh && obj.userData && obj.userData.info) pickables.push(obj);
      });
    });

    // Collapsible HUD toggle
    const hudBody = document.getElementById("hud-body");
    const hudCollapseBtn = document.getElementById("btn-hud-collapse");
    hudCollapseBtn.addEventListener("click", () => {
      const hidden = hudBody.style.display === "none";
      hudBody.style.display = hidden ? "" : "none";
      hudCollapseBtn.textContent = hidden ? "收起" : "展开";
    });

    // Layer toggles
    document.getElementById("chk-heroes").addEventListener("change", e => heroesGroup.visible = e.target.checked);
    document.getElementById("chk-buildings").addEventListener("change", e => osmBuildingsGroup.visible = e.target.checked);
    document.getElementById("chk-water").addEventListener("change", e => infra.waterGroup.visible = e.target.checked);
    document.getElementById("chk-roads").addEventListener("change", e => infra.roadsGroup.visible = e.target.checked);
    document.getElementById("chk-sports").addEventListener("change", e => infra.sportsGroup.visible = e.target.checked);
    document.getElementById("chk-hills").addEventListener("change", e => infra.hillsGroup.visible = e.target.checked);
    document.getElementById("chk-trees").addEventListener("change", e => infra.treesGroup.visible = e.target.checked);
    document.getElementById("chk-grid").addEventListener("change", e => metricGrid.visible = e.target.checked);

    // Calibrated OSM Camera Presets
    const A = window.SCU_OSM_DATA.anchors;
    const PRESETS = [
      { label: "全校西南俯瞰", cam: [-480, 680, 920], tgt: [-40, 0, -60], cat: "" },
      { label: "正北正射俯视", cam: [-60, 1950, 1], tgt: [-60, 0, -60], cat: "" },
      { label: "图书馆·明远湖", cam: [65, 95, 78], tgt: [A.library.cx, 12, A.library.cz], cat: "core" },
      { label: "长桥与一教弧翼", cam: [-255, 118, 395], tgt: [-215, 6, 145], cat: "core" },
      { label: "水上报告厅·一教A", cam: [-245, 48, 195], tgt: [-135, 10, 148], cat: "core" },
      { label: "艺术学院与绿坡", cam: [-345, 86, -45], tgt: [A.artCollege.cx, 8, A.artCollege.cz], cat: "core" },
      { label: "白石桥 4+1+4", cam: [-495, 42, -92], tgt: [-565, 4, -145], cat: "hill" },
      { label: "不高山与河弯", cam: [-980, 145, -180], tgt: [A.bugaoHill.cx, 12, A.bugaoHill.cz], cat: "hill" },
      { label: "东门三拱牌坊", cam: [705, 48, -535], tgt: [A.eastGate.cx, 12, A.eastGate.cz], cat: "axis" },
      { label: "景观水道·长廊", cam: [80, 110, 35], tgt: [320, 6, -225], cat: "axis" },
      { label: "南门·综合楼B/C", cam: [315, 78, 435], tgt: [212, 12, 235], cat: "axis" },
      { label: "交叉学科·体育馆", cam: [840, 128, -145], tgt: [555, 14, -275], cat: "axis" },
      { label: "西园围合公寓群", cam: [-1120, 220, 420], tgt: [-760, 10, 140], cat: "hill" },
      { label: "东园宿舍与文科楼", cam: [480, 210, -820], tgt: [360, 12, -480], cat: "hill" }
    ];

    window.setCam = (cx, cy, cz, tx, ty, tz) => {
      camera.position.set(cx, cy, cz);
      controls.target.set(tx, ty, tz);
      controls.update();
      if (window.SCU_MAPS_SYNC.isLoaded()) window.SCU_MAPS_SYNC.syncFromThreeTarget(tx, tz);
    };
    const presetEl = document.getElementById("preset-buttons");
    PRESETS.forEach(p => {
      const btn = document.createElement("button");
      btn.textContent = p.label;
      if (p.cat === "core") btn.className = "btn-core";
      else if (p.cat === "axis") btn.className = "btn-axis";
      else if (p.cat === "hill") btn.className = "btn-hill";
      btn.onclick = () => window.setCam(...p.cam, ...p.tgt);
      presetEl.appendChild(btn);
    });

    // Click-to-inspect
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let downPos = { x: 0, y: 0 };
    renderer.domElement.addEventListener("pointerdown", e => { downPos = { x: e.clientX, y: e.clientY }; });
    renderer.domElement.addEventListener("pointerup", e => {
      if (Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y) > 5) return;
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(pickables, false);
      if (hits.length > 0 && hits[0].object.userData.info) {
        document.getElementById("info-card").innerHTML = hits[0].object.userData.info;
      }
    });

    // Google Maps Satellite split-screen toggle
    const mapsPane = document.getElementById("maps-pane");
    const mapsStatus = document.getElementById("maps-status");
    const toggleMapsBtn = document.getElementById("btn-toggle-maps");
    let mapsOpen = false;
    let syncTimer = null;

    function handleResize() {
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    }

    toggleMapsBtn.addEventListener("click", async () => {
      mapsOpen = !mapsOpen;
      mapsPane.classList.toggle("active", mapsOpen);
      toggleMapsBtn.classList.toggle("on", mapsOpen);
      toggleMapsBtn.textContent = mapsOpen ? "关闭 Google Maps 卫星实景对照" : "开启 Google Maps 卫星实景联动对照";
      document.getElementById("compass-box").style.right = mapsOpen ? "calc(44vw + 14px)" : "14px";
      handleResize();
      if (mapsOpen) {
        await window.SCU_MAPS_SYNC.initMapsPane(
          document.getElementById("google-map"),
          mapsStatus,
          (nx, nz) => {
            const dx = nx - controls.target.x;
            const dz = nz - controls.target.z;
            controls.target.set(nx, 0, nz);
            camera.position.x += dx;
            camera.position.z += dz;
            controls.update();
          }
        );
        window.SCU_MAPS_SYNC.syncFromThreeTarget(controls.target.x, controls.target.z);
      }
    });

    controls.addEventListener("change", () => {
      if (!mapsOpen || !window.SCU_MAPS_SYNC.isLoaded()) return;
      clearTimeout(syncTimer);
      syncTimer = setTimeout(() => {
        window.SCU_MAPS_SYNC.syncFromThreeTarget(controls.target.x, controls.target.z);
      }, 220);
    });

    window.addEventListener("resize", handleResize);
    return api;
  }

  function update(_dt) {
    // Reserved for smooth fly-to camera interpolation and keyboard free-roam
  }

  const api = { init, update };
  return api;
})();
