// HUD, season & sky preset switchers, landmark search with smooth fly-to,
// campus flight tour, Long Bridge stroll, auto orbit, keyboard free-roam,
// layer toggles, camera presets, and minimalist click-to-inspect.
// Exposes window.SCU_UI_NAV = { init, update }.
window.SCU_UI_NAV = (function () {
  const MIN_CAM_Y = 2.0;
  const UP_VEC = new THREE.Vector3(0, 1, 0);

  let cameraRef = null;
  let controlsRef = null;
  let mapsOpen = false;
  let syncTimer = null;

  // Active camera motion state: null | "fly" | "flight" | "stroll" | "orbit"
  let activeMode = null;
  let modeButtons = [];

  // Smooth fly-to state (pre-allocated vectors, zero per-frame allocations)
  const flyCamGoal = new THREE.Vector3();
  const flyTgtGoal = new THREE.Vector3();

  // Campus Flight Tour curves (Round 3 closed CatmullRomCurve3 showcasing colored roofs,
  // lotus ponds & boardwalk, soaring egrets, Long Bridge, five-globe canal, gym, East Gate & Liberal Arts)
  const flightPosCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-225, 44, 255),  // 1. 一教弧翼与水上报告厅
    new THREE.Vector3(-312, 32, 185),  // 2. 长桥中段低空
    new THREE.Vector3(-278, 28, -58),  // 3. 明远湖荷花塘与赏荷栈桥
    new THREE.Vector3(18, 42, 42),     // 4. 江安图书馆半岛
    new THREE.Vector3(182, 36, -138),  // 5. 五球灯景观水道
    new THREE.Vector3(422, 52, -98),   // 6. 红顶体育馆（体院馆）
    new THREE.Vector3(712, 48, -420),  // 7. 东门三拱牌坊与交叉学科
    new THREE.Vector3(555, 60, -588),  // 8. 文科楼群（深炭石材/朱红柱廊）
    new THREE.Vector3(120, 52, -330),  // 9. 明远湖北湾与盘旋白鹭
    new THREE.Vector3(-455, 50, -125)  // 10. 艺术学院绿坡与白石桥
  ], true, "catmullrom", 0.5);

  const flightLookCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-118, 10, 158),
    new THREE.Vector3(-235, 6, 88),
    new THREE.Vector3(-245, 3, -95),
    new THREE.Vector3(-95.8, 12, -56.6),
    new THREE.Vector3(310, 5, -228),
    new THREE.Vector3(454.7, 11, -210.4),
    new THREE.Vector3(605, 11, -422),
    new THREE.Vector3(445, 13, -465),
    new THREE.Vector3(-210, 8, -110),
    new THREE.Vector3(-514.1, 10, 24.6)
  ], true, "catmullrom", 0.5);

  const FLIGHT_PERIOD_SEC = 104;
  let flightT = 0;

  // Long Bridge Stroll parameters (exact OSM endpoints & scaled deck elevation)
  let bridgeStartX = -71.74, bridgeStartZ = 81.33;
  let bridgeEndX = -432.32, bridgeEndZ = 172.31;
  let bridgeNormX = 0, bridgeNormZ = 0;
  let strollU = 0.04;
  let strollDir = 1;
  const STROLL_DECK_OFFSET = 5.6; // On the paved twin walkway clear of central trees
  const STROLL_EYE_HEIGHT = 4.5;  // ~4.5m above bridge deck
  const STROLL_BASE_SPEED = 0.022;

  // Pre-allocated scratch vectors for tours, orbit, and keyboard free-roam
  const tourCamGoal = new THREE.Vector3();
  const tourLookGoal = new THREE.Vector3();
  const orbitOffset = new THREE.Vector3();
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

  // Extract strictly clean title + single concise sentence from mesh userData.info HTML
  function extractMinimalInfo(rawHtml) {
    const tmp = document.createElement("div");
    tmp.innerHTML = String(rawHtml || "");

    const strongEl = tmp.querySelector("strong");
    let title = strongEl ? strongEl.textContent.trim() : "";
    title = title.replace(/^【[^】]*】\s*/, "").trim();

    if (strongEl) strongEl.remove();

    // Remove secondary metadata spans (coords, WGS-84, elevation)
    tmp.querySelectorAll("span").forEach(sp => {
      const t = sp.textContent || "";
      if (/米制|WGS-84|高程|海拔/.test(t)) sp.remove();
    });

    const rawText = (tmp.innerHTML || "")
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<[^>]+>/g, " ");
    const lines = rawText
      .split(/\n+/)
      .map(s => s.replace(/\s+/g, " ").trim())
      .filter(s => s && !/^(米制|WGS-84|起点|子构件|高程|海拔)/.test(s));

    let summary = lines.length > 0 ? lines[0] : "";
    // Keep only first sentence if multi-sentence
    const pipeIdx = summary.indexOf("|");
    if (pipeIdx > 0 && /起点|米制|WGS/.test(summary)) {
      summary = summary.slice(0, pipeIdx).trim();
    }
    const periodIdx = summary.indexOf("。");
    if (periodIdx >= 0 && periodIdx < summary.length - 1) {
      summary = summary.slice(0, periodIdx + 1).trim();
    }
    if (!title && summary) {
      title = summary;
      summary = "";
    }
    if (!summary) {
      summary = "四川大学江安校区实测建筑与景观构件。";
    }
    return { title: title || "校园地标", summary };
  }

  function updateModeButtonsUI() {
    modeButtons.forEach(btn => {
      const active = btn.dataset.mode === activeMode;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-pressed", active ? "true" : "false");
    });
  }

  function cancelCameraMotion() {
    if (activeMode !== null) {
      activeMode = null;
      updateModeButtonsUI();
    }
  }

  function scheduleMapsSync() {
    if (!mapsOpen || !controlsRef || !window.SCU_MAPS_SYNC || !window.SCU_MAPS_SYNC.isLoaded()) return;
    clearTimeout(syncTimer);
    syncTimer = setTimeout(() => {
      window.SCU_MAPS_SYNC.syncFromThreeTarget(controlsRef.target.x, controlsRef.target.z);
    }, 220);
  }

  function computeBridgeBasis() {
    const lb = window.SCU_OSM_DATA && window.SCU_OSM_DATA.anchors && window.SCU_OSM_DATA.anchors.longBridge;
    if (lb && Array.isArray(lb.start) && Array.isArray(lb.end)) {
      bridgeStartX = lb.start[0];
      bridgeStartZ = lb.start[1];
      bridgeEndX = lb.end[0];
      bridgeEndZ = lb.end[1];
    }
    const dx = bridgeEndX - bridgeStartX;
    const dz = bridgeEndZ - bridgeStartZ;
    const len = Math.hypot(dx, dz) || 1;
    // Perpendicular unit vector pointing toward the lake/north-east paved lane
    bridgeNormX = dz / len;
    bridgeNormZ = -dx / len;
  }

  function bridgeDeckY(u) {
    // Matches heroAdapter.js: scale 1.65, bankY 0.72, camberPeak 0.55
    const t = Math.min(1, Math.max(0, u));
    return (0.72 + 0.55 * Math.sin(t * Math.PI)) * 1.65;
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
    computeBridgeBasis();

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

    // Minimalist Info Card: strictly 3 elements (title, 1-line summary, ×)
    const infoCard = document.getElementById("info-card");
    infoCard.innerHTML = "";
    const infoTitleEl = document.createElement("div");
    infoTitleEl.className = "info-card-title";
    const infoSummaryEl = document.createElement("div");
    infoSummaryEl.className = "info-card-summary";
    const infoCloseBtn = document.createElement("button");
    infoCloseBtn.type = "button";
    infoCloseBtn.className = "info-card-close";
    infoCloseBtn.setAttribute("aria-label", "关闭信息卡");
    infoCloseBtn.textContent = "×";
    infoCard.appendChild(infoTitleEl);
    infoCard.appendChild(infoSummaryEl);
    infoCard.appendChild(infoCloseBtn);

    function showMinimalCard(title, summary) {
      infoTitleEl.textContent = title || "校园地标";
      infoSummaryEl.textContent = summary || "";
      infoSummaryEl.style.display = summary ? "" : "none";
      infoCard.classList.remove("is-hidden");
    }

    function hideInfoCard() {
      infoCard.classList.add("is-hidden");
    }

    infoCloseBtn.addEventListener("click", hideInfoCard);
    showMinimalCard("四川大学江安校区", "点击建筑查看简介，或使用左侧搜索与漫游模式。");

    // Anchor insertion point in #hud-body (no index.html edits)
    const toggleMapsBtn = document.getElementById("btn-toggle-maps");

    // 1. Minimal Search Bar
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

    // 2. Seasons Switcher (春樱 / 夏荷 / 秋杏 / 冬雪)
    const seasonLabel = document.createElement("div");
    seasonLabel.className = "section-label";
    seasonLabel.textContent = "四季风物";

    const seasonSeg = document.createElement("div");
    seasonSeg.className = "seg-group seg-4";
    seasonSeg.setAttribute("role", "group");
    seasonSeg.setAttribute("aria-label", "四季切换");

    const SEASONS = [
      { id: "spring", label: "春樱" },
      { id: "summer", label: "夏荷" },
      { id: "autumn", label: "秋杏" },
      { id: "winter", label: "冬雪" }
    ];
    const seasonBtns = [];

    function applySeason(season, skipControllerCall) {
      const target = (season === "spring" || season === "autumn" || season === "winter") ? season : "summer";
      if (!skipControllerCall && lightingController && typeof lightingController.setSeason === "function") {
        lightingController.setSeason(target);
      }
      document.body.setAttribute("data-season", target);
      seasonBtns.forEach(b => {
        const active = b.dataset.season === target;
        b.classList.toggle("active", active);
        b.setAttribute("aria-pressed", active ? "true" : "false");
      });
    }

    SEASONS.forEach(s => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.dataset.season = s.id;
      btn.textContent = s.label;
      btn.setAttribute("aria-pressed", "false");
      btn.addEventListener("click", () => applySeason(s.id, false));
      seasonSeg.appendChild(btn);
      seasonBtns.push(btn);
    });

    // 3. Sky / Lighting Preset Switcher (晴白 / 暮瓷 / 月夜)
    const lightingLabel = document.createElement("div");
    lightingLabel.className = "section-label";
    lightingLabel.textContent = "天光氛围";

    const lightingSeg = document.createElement("div");
    lightingSeg.className = "seg-group seg-3";
    lightingSeg.setAttribute("role", "group");
    lightingSeg.setAttribute("aria-label", "天光预设");

    const LIGHTING_MODES = [
      { id: "day", label: "晴白" },
      { id: "dusk", label: "暮瓷" },
      { id: "night", label: "月夜" }
    ];
    const lightingBtns = [];

    function applyLightingPreset(preset, skipControllerCall) {
      const target = preset === "dusk" || preset === "night" ? preset : "day";
      if (!skipControllerCall && lightingController && typeof lightingController.setPreset === "function") {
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
      btn.addEventListener("click", () => applyLightingPreset(mode.id, false));
      lightingSeg.appendChild(btn);
      lightingBtns.push(btn);
    });

    // 4. Tour & Camera Modes (飞行巡航 / 长桥漫步 / 自动环绕)
    const modeLabel = document.createElement("div");
    modeLabel.className = "section-label";
    modeLabel.textContent = "漫游模式";

    const modeSeg = document.createElement("div");
    modeSeg.className = "seg-group seg-3";
    modeSeg.setAttribute("role", "group");
    modeSeg.setAttribute("aria-label", "漫游模式");

    const CAMERA_MODES = [
      { id: "flight", label: "飞行巡航" },
      { id: "stroll", label: "长桥漫步" },
      { id: "orbit", label: "自动环绕" }
    ];
    modeButtons = [];

    function toggleCameraMode(modeId) {
      if (activeMode === modeId) {
        cancelCameraMotion();
        return;
      }
      if (modeId === "flight") {
        activeMode = "flight";
        flightT = 0;
        showMinimalCard("飞行巡航", "掠过一教、水上报告厅、长桥、明远湖荷塘、图书馆、五球灯水道、体育馆、东门与文科楼。");
      } else if (modeId === "stroll") {
        activeMode = "stroll";
        strollU = 0.05;
        strollDir = 1;
        showMinimalCard("长桥漫步", "沿长桥桥面人眼视角穿行中央天井与绿岛之间。");
      } else if (modeId === "orbit") {
        activeMode = "orbit";
      }
      updateModeButtonsUI();
    }

    CAMERA_MODES.forEach(m => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.dataset.mode = m.id;
      btn.textContent = m.label;
      btn.setAttribute("aria-pressed", "false");
      btn.addEventListener("click", () => toggleCameraMode(m.id));
      modeSeg.appendChild(btn);
      modeButtons.push(btn);
    });

    // Inject controls into #hud-body before Maps sync button
    hudBody.insertBefore(searchWrap, toggleMapsBtn);
    hudBody.insertBefore(seasonLabel, toggleMapsBtn);
    hudBody.insertBefore(seasonSeg, toggleMapsBtn);
    hudBody.insertBefore(lightingLabel, toggleMapsBtn);
    hudBody.insertBefore(lightingSeg, toggleMapsBtn);
    hudBody.insertBefore(modeLabel, toggleMapsBtn);
    hudBody.insertBefore(modeSeg, toggleMapsBtn);

    // Sync initial season & sky state (default summer + day)
    const initSeason = lightingController && typeof lightingController.getSeason === "function"
      ? lightingController.getSeason()
      : "summer";
    applySeason(initSeason, true);

    const initPreset = lightingController && typeof lightingController.getPreset === "function"
      ? lightingController.getPreset()
      : "day";
    applyLightingPreset(initPreset, true);

    // Footer hint
    const roamHint = document.createElement("div");
    roamHint.className = "roam-hint";
    roamHint.textContent = "WASD/方向键 漫游 · Q/E 升降 · Shift 加速 · 拖拽/滚轮 环视";
    hudBody.appendChild(roamHint);

    // Load read-only campus ledger for search & fly-to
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

    function selectEntry(entry) {
      if (!entry) return;
      searchInput.value = entry.name || "";
      updateClearVisibility();
      setDropdownOpen(false);
      searchInput.blur();

      cancelCameraMotion();
      if (
        Array.isArray(entry.focusCam) && entry.focusCam.length === 3 &&
        Array.isArray(entry.focusTarget) && entry.focusTarget.length === 3
      ) {
        flyCamGoal.set(entry.focusCam[0], entry.focusCam[1], entry.focusCam[2]);
        flyTgtGoal.set(entry.focusTarget[0], entry.focusTarget[1], entry.focusTarget[2]);
        activeMode = "fly";
      }
      showMinimalCard(entry.name, entry.summary || "");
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

    window.addEventListener("keyup", e => pressedKeys.delete(e.code));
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
      cancelCameraMotion();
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

    // Any mouse drag or wheel zoom immediately cancels flight/stroll/orbit/fly-to
    controls.addEventListener("start", cancelCameraMotion);
    renderer.domElement.addEventListener("wheel", cancelCameraMotion, { passive: true });

    // Click-to-inspect (formatted cleanly into 3-element minimalist card)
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
        const parsed = extractMinimalInfo(hits[0].object.userData.info);
        showMinimalCard(parsed.title, parsed.summary);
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
            cancelCameraMotion();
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

    controls.addEventListener("change", () => scheduleMapsSync());
    window.addEventListener("resize", handleResize);
    return api;
  }

  function update(dt) {
    if (!cameraRef || !controlsRef || dt <= 0) return;

    // 1. Keyboard free-roam (always ignored when typing inside form fields)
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
      cancelCameraMotion();

      const sprint = pressedKeys.has("ShiftLeft") || pressedKeys.has("ShiftRight") ? 2.4 : 1.0;
      const baseSpeed = Math.min(Math.max(cameraRef.position.y * 0.4, 22), 180);
      const speed = baseSpeed * sprint;

      moveForward.subVectors(controlsRef.target, cameraRef.position);
      moveForward.y = 0;
      if (moveForward.lengthSq() < 1e-6) {
        cameraRef.getWorldDirection(moveForward);
        moveForward.y = 0;
      }
      if (moveForward.lengthSq() < 1e-6) {
        moveForward.set(0, 0, -1); // North (-Z) fallback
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

    // 2. Search smooth damped fly-to
    if (activeMode === "fly") {
      const alpha = 1 - Math.exp(-5.0 * dt);
      cameraRef.position.lerp(flyCamGoal, alpha);
      controlsRef.target.lerp(flyTgtGoal, alpha);
      if (cameraRef.position.y < MIN_CAM_Y) cameraRef.position.y = MIN_CAM_Y;

      if (
        cameraRef.position.distanceTo(flyCamGoal) < 0.35 &&
        controlsRef.target.distanceTo(flyTgtGoal) < 0.25
      ) {
        cameraRef.position.copy(flyCamGoal);
        controlsRef.target.copy(flyTgtGoal);
        activeMode = null;
        controlsRef.update();
        scheduleMapsSync();
      }
      return;
    }

    // 3. Campus Flight Tour (smooth closed CatmullRomCurve3 loop)
    if (activeMode === "flight") {
      flightT = (flightT + dt / FLIGHT_PERIOD_SEC) % 1;
      flightPosCurve.getPointAt(flightT, tourCamGoal);
      flightLookCurve.getPointAt(flightT, tourLookGoal);
      const alpha = 1 - Math.exp(-3.0 * dt);
      cameraRef.position.lerp(tourCamGoal, alpha);
      controlsRef.target.lerp(tourLookGoal, alpha);
      if (cameraRef.position.y < MIN_CAM_Y) cameraRef.position.y = MIN_CAM_Y;
      return;
    }

    // 4. Long Bridge Stroll (eye-level ~4.5m above paved twin walkway)
    if (activeMode === "stroll") {
      // Gentle slowdown near both bridge ends for smooth turnaround
      const edgeDist = Math.min(strollU - 0.04, 0.96 - strollU);
      const easeFactor = edgeDist < 0.08 ? Math.max(0.32, edgeDist / 0.08) : 1.0;
      strollU += strollDir * STROLL_BASE_SPEED * easeFactor * dt;
      if (strollU >= 0.96) {
        strollU = 0.96;
        strollDir = -1;
      } else if (strollU <= 0.04) {
        strollU = 0.04;
        strollDir = 1;
      }

      const cx = bridgeStartX + (bridgeEndX - bridgeStartX) * strollU;
      const cz = bridgeStartZ + (bridgeEndZ - bridgeStartZ) * strollU;
      const camY = bridgeDeckY(strollU) + STROLL_EYE_HEIGHT;

      const lookU = Math.min(1, Math.max(0, strollU + strollDir * 0.11));
      const lx = bridgeStartX + (bridgeEndX - bridgeStartX) * lookU;
      const lz = bridgeStartZ + (bridgeEndZ - bridgeStartZ) * lookU;
      const lookY = bridgeDeckY(lookU) + 2.4;

      tourCamGoal.set(cx + bridgeNormX * STROLL_DECK_OFFSET, camY, cz + bridgeNormZ * STROLL_DECK_OFFSET);
      tourLookGoal.set(lx + bridgeNormX * (STROLL_DECK_OFFSET * 0.35), lookY, lz + bridgeNormZ * (STROLL_DECK_OFFSET * 0.35));

      const alpha = 1 - Math.exp(-3.8 * dt);
      cameraRef.position.lerp(tourCamGoal, alpha);
      controlsRef.target.lerp(tourLookGoal, alpha);
      return;
    }

    // 5. Auto Orbit around current target (zero allocations)
    if (activeMode === "orbit") {
      orbitOffset.subVectors(cameraRef.position, controlsRef.target);
      orbitOffset.applyAxisAngle(UP_VEC, 0.14 * dt);
      cameraRef.position.copy(controlsRef.target).add(orbitOffset);
    }
  }

  const api = { init, update };
  return api;
})();
