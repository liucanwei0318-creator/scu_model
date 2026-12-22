// HUD, lighting preset switcher, landmark search with smooth fly-to,
// layer toggles, camera presets, keyboard free-roam, and click-to-inspect.
// Exposes window.SCU_UI_NAV = { init, update }.
window.SCU_UI_NAV = (function () {
  const MIN_CAM_Y = 2.0;
  const UP_VEC = new THREE.Vector3(0, 1, 0);

  let cameraRef = null;
  let controlsRef = null;
  let mapsOpen = false;
  let syncTimer = null;

  // Smooth fly-to state (pre-allocated vectors, zero per-frame allocations)
  const flyState = {
    active: false,
    camGoal: new THREE.Vector3(),
    tgtGoal: new THREE.Vector3()
  };

  // Keyboard free-roam state & scratch vectors
  const pressedKeys = new Set();
  const moveForward = new THREE.Vector3();
  const moveRight = new THREE.Vector3();
  const moveDelta = new THREE.Vector3();
  let roamWasMoving = false;

  function escapeHtml(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function isFormField(el) {
    if (!el) return false;
    const tag = el.tagName ? el.tagName.toUpperCase() : "";
    return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || el.isContentEditable;
  }

  function isSubsequence(needle, haystack) {
    let i = 0;
    for (let j = 0; j < haystack.length && i < needle.length; j++) {
      if (haystack[j] === needle[i]) i++;
    }
    return i === needle.length;
  }

  function scoreEntry(entry, q) {
    if (!q) return 1;
    const name = entry._nameLower;
    if (name === q) return 100;
    if (name.startsWith(q)) return 90;
    if (name.includes(q)) return 80;
    for (let i = 0; i < entry._aliasesLower.length; i++) {
      const a = entry._aliasesLower[i];
      if (a === q) return 85;
      if (a.startsWith(q)) return 75;
      if (a.includes(q)) return 65;
    }
    if (entry._catLower.includes(q)) return 50;
    if (isSubsequence(q, name)) return 30;
    for (let i = 0; i < entry._aliasesLower.length; i++) {
      if (isSubsequence(q, entry._aliasesLower[i])) return 20;
    }
    return 0;
  }

  function cancelFly() {
    flyState.active = false;
  }

  function scheduleMapsSync() {
    if (!mapsOpen || !controlsRef || !window.SCU_MAPS_SYNC || !window.SCU_MAPS_SYNC.isLoaded()) return;
    clearTimeout(syncTimer);
    syncTimer = setTimeout(() => {
      window.SCU_MAPS_SYNC.syncFromThreeTarget(controlsRef.target.x, controlsRef.target.z);
    }, 220);
  }

  function init(ctx) {
    const {
      camera,
      renderer,
      controls,
      infra,
      osmBuildingsGroup,
      heroesGroup,
      metricGrid,
      lightingController,
      container
    } = ctx;

    cameraRef = camera;
    controlsRef = controls;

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

    // Enhance info card with close button and content container
    const infoCard = document.getElementById("info-card");
    const initialHtml = infoCard.innerHTML;
    infoCard.innerHTML = "";
    const infoContent = document.createElement("div");
    infoContent.className = "info-card-content";
    infoContent.innerHTML = initialHtml;
    const infoCloseBtn = document.createElement("button");
    infoCloseBtn.type = "button";
    infoCloseBtn.className = "info-card-close";
    infoCloseBtn.setAttribute("aria-label", "关闭信息卡");
    infoCloseBtn.textContent = "×";
    infoCard.appendChild(infoContent);
    infoCard.appendChild(infoCloseBtn);

    function showInfoHtml(html) {
      infoContent.innerHTML = html;
      infoCard.classList.remove("is-hidden");
    }

    function hideInfoCard() {
      infoCard.classList.add("is-hidden");
    }

    infoCloseBtn.addEventListener("click", hideInfoCard);

    let ledgerDatum = {
      originLat: 30.559,
      originLng: 103.9985,
      datumASL: 480
    };

    function getLatLng(x, z) {
      if (window.SCU_UTILS && typeof window.SCU_UTILS.xzToLatLng === "function") {
        return window.SCU_UTILS.xzToLatLng(x, z);
      }
      const M = (window.SCU_OSM_DATA && window.SCU_OSM_DATA.meta) || {};
      const mLat = M.metersPerDegLat || 110860;
      const mLng = M.metersPerDegLng || 95860;
      return {
        lat: ledgerDatum.originLat - z / mLat,
        lng: ledgerDatum.originLng + x / mLng
      };
    }

    function showLedgerInfo(entry) {
      const x = Number(entry.x) || 0;
      const z = Number(entry.z) || 0;
      const baseY = Number(entry.baseY) || 0;
      const ll = getLatLng(x, z);
      const aslBase = (ledgerDatum.datumASL + baseY).toFixed(1);
      const heightText = typeof entry.height === "number"
        ? ` · 峰高 ≈${(ledgerDatum.datumASL + entry.height).toFixed(1)}m`
        : ` · 基准高程 ≈${aslBase}m`;

      const html = [
        `<div class="info-card-head">`,
        `<span class="info-card-title">${escapeHtml(entry.name)}</span>`,
        entry.category ? `<span class="info-card-cat">${escapeHtml(entry.category)}</span>` : "",
        `</div>`,
        entry.summary ? `<div class="info-card-summary">${escapeHtml(entry.summary)}</div>` : "",
        `<div class="info-card-meta">`,
        `米制: (${x.toFixed(1)}m, ${z.toFixed(1)}m) · 基底 Y = ${baseY}m${heightText}<br>`,
        `WGS-84: ${ll.lat.toFixed(5)}°N, ${ll.lng.toFixed(5)}°E`,
        `</div>`
      ].join("");
      showInfoHtml(html);
    }

    // Build injected controls in #hud-body (no index.html changes)
    const toggleMapsBtn = document.getElementById("btn-toggle-maps");

    // 1. Landmark Search UI (inserted near top of #hud-body, right below .hud-sub)
    const searchWrap = document.createElement("div");
    searchWrap.className = "search-wrap";

    const searchInputRow = document.createElement("div");
    searchInputRow.className = "search-input-row";

    const searchInput = document.createElement("input");
    searchInput.type = "text";
    searchInput.id = "landmark-search";
    searchInput.className = "search-input";
    searchInput.placeholder = "搜索地标、桥梁或景点...";
    searchInput.autocomplete = "off";
    searchInput.setAttribute("role", "combobox");
    searchInput.setAttribute("aria-label", "搜索校园地标");
    searchInput.setAttribute("aria-expanded", "false");
    searchInput.setAttribute("aria-controls", "landmark-search-list");

    const searchClearBtn = document.createElement("button");
    searchClearBtn.type = "button";
    searchClearBtn.className = "search-clear";
    searchClearBtn.setAttribute("aria-label", "清空搜索");
    searchClearBtn.textContent = "×";

    const searchDropdown = document.createElement("div");
    searchDropdown.id = "landmark-search-list";
    searchDropdown.className = "search-dropdown";
    searchDropdown.setAttribute("role", "listbox");

    searchInputRow.appendChild(searchInput);
    searchInputRow.appendChild(searchClearBtn);
    searchWrap.appendChild(searchInputRow);
    searchWrap.appendChild(searchDropdown);

    // 2. Lighting Preset Switcher (白昼 / 黄昏 / 夜晚)
    const lightingLabel = document.createElement("div");
    lightingLabel.className = "section-label";
    lightingLabel.textContent = "光影预设 (Lighting)";

    const lightingSeg = document.createElement("div");
    lightingSeg.className = "lighting-seg";
    lightingSeg.setAttribute("role", "group");
    lightingSeg.setAttribute("aria-label", "光影预设");

    const LIGHTING_MODES = [
      { id: "day", label: "白昼" },
      { id: "dusk", label: "黄昏" },
      { id: "night", label: "夜晚" }
    ];
    const lightingBtns = [];

    function applyLightingPreset(preset) {
      const target = preset === "dusk" || preset === "night" ? preset : "day";
      if (lightingController && typeof lightingController.setPreset === "function") {
        lightingController.setPreset(target);
      }
      document.body.setAttribute("data-lighting-preset", target);
      lightingBtns.forEach(b => {
        const active = b.dataset.preset === target;
        b.classList.toggle("active", active);
        b.setAttribute("aria-pressed", active ? "true" : "false");
      });
    }

    LIGHTING_MODES.forEach(mode => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.dataset.preset = mode.id;
      btn.textContent = mode.label;
      btn.setAttribute("aria-pressed", "false");
      btn.addEventListener("click", () => applyLightingPreset(mode.id));
      lightingSeg.appendChild(btn);
      lightingBtns.push(btn);
    });

    // Insert Search + Lighting controls before Google Maps sync button
    hudBody.insertBefore(searchWrap, toggleMapsBtn);
    hudBody.insertBefore(lightingLabel, toggleMapsBtn);
    hudBody.insertBefore(lightingSeg, toggleMapsBtn);

    // Sync initial lighting preset state
    const initialPreset = lightingController && typeof lightingController.getPreset === "function"
      ? lightingController.getPreset()
      : "day";
    applyLightingPreset(initialPreset);

    // 3. Minimalist free-roam hint at bottom of #hud-body
    const roamHint = document.createElement("div");
    roamHint.className = "roam-hint";
    roamHint.textContent = "WASD/方向键 漫游 · Q/E 升降 · Shift 加速 · 拖拽/滚轮 环视";
    hudBody.appendChild(roamHint);

    // Load read-only ledger for landmark search & fly-to
    let ledgerEntries = [];
    let ledgerStatus = "loading";
    let filteredEntries = [];
    let activeIndex = -1;
    let dropdownOpen = false;

    fetch("data/campus_ledger.json")
      .then(res => {
        if (!res.ok) throw new Error("HTTP " + res.status);
        return res.json();
      })
      .then(data => {
        if (data && data.datum) {
          ledgerDatum = Object.assign({}, ledgerDatum, data.datum);
        }
        const raw = [
          ...(Array.isArray(data.landmarks) ? data.landmarks : []),
          ...(Array.isArray(data.bridges) ? data.bridges : []),
          ...(Array.isArray(data.keyPlaces) ? data.keyPlaces : [])
        ];
        ledgerEntries = raw.map(item => ({
          ...item,
          _nameLower: String(item.name || "").toLowerCase(),
          _aliasesLower: Array.isArray(item.aliases) ? item.aliases.map(a => String(a).toLowerCase()) : [],
          _catLower: String(item.category || "").toLowerCase()
        }));
        ledgerStatus = "ready";
        if (dropdownOpen) renderDropdown(searchInput.value);
      })
      .catch(err => {
        ledgerStatus = "error";
        console.warn("[uiNav] Failed to load data/campus_ledger.json:", err);
        if (dropdownOpen) renderDropdown(searchInput.value);
      });

    function setDropdownOpen(open) {
      dropdownOpen = open;
      searchDropdown.classList.toggle("open", open);
      searchInput.setAttribute("aria-expanded", open ? "true" : "false");
      if (!open) activeIndex = -1;
    }

    function updateClearVisibility() {
      searchClearBtn.classList.toggle("visible", searchInput.value.length > 0);
    }

    function setActiveOption(idx) {
      const options = searchDropdown.querySelectorAll(".search-option");
      if (options.length === 0) {
        activeIndex = -1;
        return;
      }
      activeIndex = (idx + options.length) % options.length;
      options.forEach((opt, i) => {
        const isActive = i === activeIndex;
        opt.classList.toggle("active", isActive);
        opt.setAttribute("aria-selected", isActive ? "true" : "false");
        if (isActive) opt.scrollIntoView({ block: "nearest" });
      });
    }

    function flyToEntry(entry) {
      if (
        Array.isArray(entry.focusCam) && entry.focusCam.length === 3 &&
        Array.isArray(entry.focusTarget) && entry.focusTarget.length === 3
      ) {
        flyState.camGoal.set(entry.focusCam[0], entry.focusCam[1], entry.focusCam[2]);
        flyState.tgtGoal.set(entry.focusTarget[0], entry.focusTarget[1], entry.focusTarget[2]);
        flyState.active = true;
      }
    }

    function selectEntry(entry) {
      if (!entry) return;
      searchInput.value = entry.name || "";
      updateClearVisibility();
      setDropdownOpen(false);
      searchInput.blur();
      flyToEntry(entry);
      showLedgerInfo(entry);
    }

    function renderDropdown(queryText) {
      searchDropdown.innerHTML = "";
      activeIndex = -1;

      if (ledgerStatus === "loading") {
        searchDropdown.innerHTML = '<div class="search-empty">正在加载校园地标...</div>';
        filteredEntries = [];
        return;
      }
      if (ledgerStatus === "error") {
        searchDropdown.innerHTML = '<div class="search-empty">地标账本暂不可用</div>';
        filteredEntries = [];
        return;
      }

      const q = String(queryText || "").trim().toLowerCase();
      if (!q) {
        filteredEntries = ledgerEntries.slice();
      } else {
        filteredEntries = ledgerEntries
          .map((entry, order) => ({ entry, score: scoreEntry(entry, q), order }))
          .filter(x => x.score > 0)
          .sort((a, b) => (b.score - a.score) || (a.order - b.order))
          .map(x => x.entry);
      }

      if (filteredEntries.length === 0) {
        searchDropdown.innerHTML = '<div class="search-empty">未找到匹配地标</div>';
        return;
      }

      filteredEntries.forEach((entry, idx) => {
        const row = document.createElement("div");
        row.className = "search-option";
        row.setAttribute("role", "option");
        row.setAttribute("aria-selected", "false");
        row.dataset.index = String(idx);
        row.innerHTML = `<span class="search-option-name">${escapeHtml(entry.name)}</span><span class="search-option-cat">${escapeHtml(entry.category || "")}</span>`;
        row.addEventListener("mousedown", e => {
          // Use mousedown so selection fires before input blur
          e.preventDefault();
          selectEntry(entry);
        });
        row.addEventListener("mouseenter", () => setActiveOption(idx));
        searchDropdown.appendChild(row);
      });

      if (q && filteredEntries.length > 0) {
        setActiveOption(0);
      }
    }

    searchInput.addEventListener("focus", () => {
      pressedKeys.clear();
      renderDropdown(searchInput.value);
      setDropdownOpen(true);
    });

    searchInput.addEventListener("input", () => {
      updateClearVisibility();
      renderDropdown(searchInput.value);
      setDropdownOpen(true);
    });

    searchInput.addEventListener("keydown", e => {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        if (!dropdownOpen) {
          renderDropdown(searchInput.value);
          setDropdownOpen(true);
        }
        setActiveOption(activeIndex + 1);
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        if (!dropdownOpen) {
          renderDropdown(searchInput.value);
          setDropdownOpen(true);
        }
        setActiveOption(activeIndex <= 0 ? filteredEntries.length - 1 : activeIndex - 1);
      } else if (e.key === "Enter") {
        if (!dropdownOpen) {
          renderDropdown(searchInput.value);
          setDropdownOpen(true);
        }
        if (filteredEntries.length > 0) {
          e.preventDefault();
          const chosen = activeIndex >= 0 ? filteredEntries[activeIndex] : filteredEntries[0];
          selectEntry(chosen);
        }
      } else if (e.key === "Escape") {
        if (dropdownOpen) {
          e.preventDefault();
          e.stopPropagation();
          setDropdownOpen(false);
          searchInput.blur();
        }
      }
    });

    searchClearBtn.addEventListener("click", () => {
      searchInput.value = "";
      updateClearVisibility();
      renderDropdown("");
      setDropdownOpen(true);
      searchInput.focus();
    });

    document.addEventListener("pointerdown", e => {
      if (dropdownOpen && !searchWrap.contains(e.target)) {
        setDropdownOpen(false);
      }
    });

    // Global keyboard handling for free-roam and Esc closing info card
    window.addEventListener("keydown", e => {
      if (e.key === "Escape" && !dropdownOpen && !infoCard.classList.contains("is-hidden")) {
        hideInfoCard();
        return;
      }
      if (isFormField(document.activeElement)) {
        pressedKeys.clear();
        return;
      }
      const code = e.code;
      if (
        code === "KeyW" || code === "KeyA" || code === "KeyS" || code === "KeyD" ||
        code === "ArrowUp" || code === "ArrowDown" || code === "ArrowLeft" || code === "ArrowRight" ||
        code === "KeyQ" || code === "KeyE" || code === "ShiftLeft" || code === "ShiftRight"
      ) {
        if (code.startsWith("Arrow")) e.preventDefault();
        pressedKeys.add(code);
      }
    });

    window.addEventListener("keyup", e => {
      pressedKeys.delete(e.code);
    });

    window.addEventListener("blur", () => pressedKeys.clear());
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) pressedKeys.clear();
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

    // Calibrated OSM Camera Presets (all 14 preserved)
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
      cancelFly();
      camera.position.set(cx, cy, cz);
      controls.target.set(tx, ty, tz);
      controls.update();
      if (window.SCU_MAPS_SYNC && window.SCU_MAPS_SYNC.isLoaded()) {
        window.SCU_MAPS_SYNC.syncFromThreeTarget(tx, tz);
      }
    };
    const presetEl = document.getElementById("preset-buttons");
    PRESETS.forEach(p => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.textContent = p.label;
      if (p.cat === "core") btn.className = "btn-core";
      else if (p.cat === "axis") btn.className = "btn-axis";
      else if (p.cat === "hill") btn.className = "btn-hill";
      btn.onclick = () => window.setCam(...p.cam, ...p.tgt);
      presetEl.appendChild(btn);
    });

    // Cancel fly-to immediately on user mouse drag or wheel zoom
    controls.addEventListener("start", cancelFly);
    renderer.domElement.addEventListener("wheel", cancelFly, { passive: true });

    // Click-to-inspect
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let downPos = { x: 0, y: 0 };
    renderer.domElement.addEventListener("pointerdown", e => {
      downPos = { x: e.clientX, y: e.clientY };
    });
    renderer.domElement.addEventListener("pointerup", e => {
      if (Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y) > 5) return;
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(pickables, false);
      if (hits.length > 0 && hits[0].object.userData.info) {
        showInfoHtml(hits[0].object.userData.info);
      }
    });

    // Google Maps Satellite split-screen toggle
    const mapsPane = document.getElementById("maps-pane");
    const mapsStatus = document.getElementById("maps-status");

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
            cancelFly();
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
      scheduleMapsSync();
    });

    window.addEventListener("resize", handleResize);
    return api;
  }

  function update(dt) {
    if (!cameraRef || !controlsRef || dt <= 0) return;

    // 1. Check keyboard free-roam input (ignored when typing in form fields)
    let fwd = 0;
    let strafe = 0;
    let elev = 0;
    if (!isFormField(document.activeElement) && pressedKeys.size > 0) {
      if (pressedKeys.has("KeyW") || pressedKeys.has("ArrowUp")) fwd += 1;
      if (pressedKeys.has("KeyS") || pressedKeys.has("ArrowDown")) fwd -= 1;
      if (pressedKeys.has("KeyD") || pressedKeys.has("ArrowRight")) strafe += 1;
      if (pressedKeys.has("KeyA") || pressedKeys.has("ArrowLeft")) strafe -= 1;
      if (pressedKeys.has("KeyE")) elev += 1;
      if (pressedKeys.has("KeyQ")) elev -= 1;
    }

    const moving = fwd !== 0 || strafe !== 0 || elev !== 0;
    if (moving) {
      // Any keyboard roaming immediately cancels smooth fly-to
      flyState.active = false;

      const sprint = pressedKeys.has("ShiftLeft") || pressedKeys.has("ShiftRight") ? 2.4 : 1.0;
      const baseSpeed = Math.min(Math.max(cameraRef.position.y * 0.4, 22), 180);
      const speed = baseSpeed * sprint;

      // Compute horizontal yaw basis from camera -> target
      moveForward.subVectors(controlsRef.target, cameraRef.position);
      moveForward.y = 0;
      if (moveForward.lengthSq() < 1e-6) {
        cameraRef.getWorldDirection(moveForward);
        moveForward.y = 0;
      }
      if (moveForward.lengthSq() < 1e-6) {
        moveForward.set(0, 0, -1); // Fallback north (-Z)
      }
      moveForward.normalize();
      moveRight.crossVectors(moveForward, UP_VEC).normalize();

      moveDelta.set(0, 0, 0);
      if (fwd !== 0) moveDelta.addScaledVector(moveForward, fwd);
      if (strafe !== 0) moveDelta.addScaledVector(moveRight, strafe);
      if (moveDelta.lengthSq() > 0) {
        moveDelta.normalize().multiplyScalar(speed * dt);
      }

      let dy = elev * speed * 0.65 * dt;
      if (cameraRef.position.y + dy < MIN_CAM_Y) {
        dy = MIN_CAM_Y - cameraRef.position.y;
      }
      moveDelta.y = dy;

      cameraRef.position.add(moveDelta);
      controlsRef.target.add(moveDelta);
      if (cameraRef.position.y < MIN_CAM_Y) cameraRef.position.y = MIN_CAM_Y;
      if (controlsRef.target.y < -2) controlsRef.target.y = -2;

      roamWasMoving = true;
      return;
    } else if (roamWasMoving) {
      roamWasMoving = false;
      scheduleMapsSync();
    }

    // 2. Smooth damped fly-to interpolation
    if (flyState.active) {
      const alpha = 1 - Math.exp(-5.0 * dt);
      cameraRef.position.lerp(flyState.camGoal, alpha);
      controlsRef.target.lerp(flyState.tgtGoal, alpha);

      if (cameraRef.position.y < MIN_CAM_Y) {
        cameraRef.position.y = MIN_CAM_Y;
      }

      if (
        cameraRef.position.distanceTo(flyState.camGoal) < 0.35 &&
        controlsRef.target.distanceTo(flyState.tgtGoal) < 0.25
      ) {
        cameraRef.position.copy(flyState.camGoal);
        controlsRef.target.copy(flyState.tgtGoal);
        flyState.active = false;
        controlsRef.update();
        scheduleMapsSync();
      }
    }
  }

  const api = { init, update };
  return api;
})();
