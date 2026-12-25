// Floating glass-pill HUD, dual light/dark theme, projected 3D landmark pins,
// collapsible directory/layer drawer, 3-element info card, season & sky switchers,
// 10-node flight tour, Long Bridge stroll, auto orbit, and keyboard free-roam.
// Exposes window.SCU_UI_NAV = { init, update }.
window.SCU_UI_NAV = (function () {
  const MIN_CAM_Y = 2.0;
  const UP_VEC = new THREE.Vector3(0, 1, 0);

  let cameraRef = null;
  let controlsRef = null;
  let containerRef = null;
  let mapsOpen = false;
  let syncTimer = null;

  // Active camera motion state: null | "fly" | "flight" | "stroll" | "orbit" | "tour"
  let activeMode = null;
  let btnTourRef = null;
  let btnFlightRef = null;
  let btnStrollRef = null;
  let btnOrbitRef = null;

  // 6-Stop Curated Guided Tour (verified world coordinates)
  const TOUR_STOPS = [
    {
      title: "东门 · 国立川大牌坊",
      desc: "仿老川大三拱古典牌坊正对中轴水渠与黄河中路，串联校园礼仪主轴。",
      cam: [720, 92, -520],
      tgt: [583, 8, -442]
    },
    {
      title: "景观水道 · 历史文化长廊",
      desc: "沿 579 米实测景观水道延伸，两侧陈列校史日历造型雕塑与银杏夹道。",
      cam: [185, 58, -110],
      tgt: [330, 6, -240]
    },
    {
      title: "明远湖 · 江安图书馆",
      desc: "坐落明远湖半岛的贝塞尔曲面建筑与螺旋塔冠，与湖面倒影交相辉映。",
      cam: [88, 62, 74],
      tgt: [-95.8, 16, -56.6]
    },
    {
      title: "长桥 · 友谊林与水上报告厅",
      desc: "418 米双幅长桥横跨明远湖，南侧一教弧翼与水上报告厅挑出水面。",
      cam: [-210, 56, 295],
      tgt: [-215, 6, 118]
    },
    {
      title: "青春广场 · 西园生活区",
      desc: "宽阔圆形庆典广场毗邻西园一餐厅与 i创街商业步道，活力十足。",
      cam: [-360, 145, 330],
      tgt: [-565, 6, 190]
    },
    {
      title: "艺术学院 · 白石桥与不高山",
      desc: "江安河西岸覆土绿坡美术馆与 ART 钟楼，北望白石桥与 495m 不高山。",
      cam: [-365, 88, -125],
      tgt: [-555, 8, -35]
    }
  ];
  const TOUR_HOLD_SEC = 7.5;
  let tourIndex = 0;
  let tourElapsed = 0;
  let tourPaused = false;
  let tourBarEl = null;
  let tourIndexEl = null;
  let tourTitleEl = null;
  let tourDescEl = null;
  let tourFillEl = null;
  let tourPauseBtn = null;
  const tourBaseCam = new THREE.Vector3();
  const tourBaseTgt = new THREE.Vector3();
  const tourDriftVec = new THREE.Vector3();

  // Atmospheric caption & season/light labels
  let specSeasonEl = null;
  let captionEl = null;
  let currentSeasonId = "summer";
  let currentLightId = "day";
  const SEASON_LABELS = { spring: "春樱", summer: "夏荷", autumn: "秋杏", winter: "冬雪" };
  const LIGHT_LABELS = { day: "晴白", dusk: "暮瓷", night: "月夜" };

  // Smooth fly-to state (pre-allocated vectors, zero per-frame allocations)
  const flyCamGoal = new THREE.Vector3();
  const flyTgtGoal = new THREE.Vector3();

  // Campus Flight Tour curves (10-node closed CatmullRomCurve3, verified zero building collisions)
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
  let strollU = 0.05;
  let strollDir = 1;
  const STROLL_DECK_OFFSET = 5.6;
  const STROLL_EYE_HEIGHT = 4.5;
  const STROLL_BASE_SPEED = 0.022;

  // Projected 3D Pin state (zero per-frame allocations)
  let pinLayerEl = null;
  let pinsVisible = true;
  let pinRecords = [];
  const pinProjVec = new THREE.Vector3();
  const placedBoxes = []; // Reused array of { x, y, w, h }

  // Pre-allocated scratch vectors for tours, orbit, and keyboard free-roam
  const tourCamGoal = new THREE.Vector3();
  const tourLookGoal = new THREE.Vector3();
  const orbitOffset = new THREE.Vector3();
  const pressedKeys = new Set();
  const moveForward = new THREE.Vector3();
  const moveRight = new THREE.Vector3();
  const moveDelta = new THREE.Vector3();
  let roamWasMoving = false;

  // Active dock & directory references
  let dockButtons = [];
  let dirButtons = [];
  let selectedLedgerId = null;

  // Forza Horizon 4-style season-change cinematic overlay
  let cinematicEl = null;
  let cinematicTitleEl = null;
  let cinematicSubEl = null;
  let cinematicVerseEl = null;
  let cinematicTimer = null;
  const SEASON_CINEMATIC_MS = 2420;
  const SEASON_META = {
    spring: {
      title: "春 · 樱落明远",
      sub: "SPRING · BLOSSOM",
      verse: "三月海棠染碧岸，落樱轻点明远波"
    },
    summer: {
      title: "夏 · 荷风满塘",
      sub: "SUMMER · LOTUS",
      verse: "晴波漾绿盖，白鹭掠荷影"
    },
    autumn: {
      title: "秋 · 金杏漫渠",
      sub: "AUTUMN · GOLDEN GINKGO",
      verse: "金风拂长渠，十里杏叶黄"
    },
    winter: {
      title: "冬 · 瑞雪江安",
      sub: "WINTER · SNOWFALL",
      verse: "轻雪覆琉瓦，长桥静含霜"
    }
  };

  function ensureSeasonCinematic() {
    if (cinematicEl && cinematicEl.parentNode) return cinematicEl;
    if (!document.body) return null;
    const el = document.createElement("div");
    el.id = "season-cinematic";
    el.setAttribute("aria-hidden", "true");
    el.innerHTML = [
      '<div class="sc-backdrop"></div>',
      '<div class="sc-wipe"></div>',
      '<div class="sc-glow"></div>',
      '<div class="sc-streaks">',
      '<span class="sc-streak sc-s1"></span>',
      '<span class="sc-streak sc-s2"></span>',
      '<span class="sc-streak sc-s3"></span>',
      '<span class="sc-streak sc-s4"></span>',
      '<span class="sc-streak sc-s5"></span>',
      '<span class="sc-streak sc-s6"></span>',
      '<span class="sc-streak sc-s7"></span>',
      '<span class="sc-streak sc-s8"></span>',
      '</div>',
      '<div class="sc-bar sc-bar-top"></div>',
      '<div class="sc-bar sc-bar-bottom"></div>',
      '<div class="sc-stage">',
      '<div class="sc-eyebrow">SCU JIANG\'AN · SEASON CHANGE</div>',
      '<div class="sc-title"></div>',
      '<div class="sc-horizon"></div>',
      '<div class="sc-sub"></div>',
      '<div class="sc-verse"></div>',
      '</div>'
    ].join("");
    document.body.appendChild(el);
    cinematicEl = el;
    cinematicTitleEl = el.querySelector(".sc-title");
    cinematicSubEl = el.querySelector(".sc-sub");
    cinematicVerseEl = el.querySelector(".sc-verse");
    return el;
  }

  function triggerSeasonCinematic(seasonId) {
    const key = SEASON_META[seasonId] ? seasonId : "summer";
    const meta = SEASON_META[key];
    const el = ensureSeasonCinematic();
    if (!el) return;

    if (cinematicTimer) {
      clearTimeout(cinematicTimer);
      cinematicTimer = null;
    }

    el.classList.remove("is-playing");
    el.setAttribute("data-season", key);
    cinematicTitleEl.textContent = meta.title;
    cinematicSubEl.textContent = meta.sub;
    cinematicVerseEl.textContent = meta.verse;

    // Force reflow so rapid consecutive clicks cleanly restart GPU animations from t=0
    void el.offsetWidth;
    el.classList.add("is-playing");

    cinematicTimer = setTimeout(() => {
      el.classList.remove("is-playing");
      cinematicTimer = null;
    }, SEASON_CINEMATIC_MS);
  }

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

  function shortPinName(name) {
    return String(name || "")
      .replace(/（[^）]*）/g, "")
      .replace(/\s*\([^)]*\)/g, "")
      .trim();
  }

  function extractMinimalInfo(rawHtml) {
    const tmp = document.createElement("div");
    tmp.innerHTML = String(rawHtml || "");

    const strongEl = tmp.querySelector("strong");
    let title = strongEl ? strongEl.textContent.trim() : "";
    title = title.replace(/^【[^】]*】\s*/, "").trim();
    if (strongEl) strongEl.remove();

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

  function setCaption(text) {
    if (!captionEl) return;
    captionEl.textContent = text;
  }

  function updateEnvLabels() {
    const sTxt = SEASON_LABELS[currentSeasonId] || "夏荷";
    const lTxt = LIGHT_LABELS[currentLightId] || "晴白";
    if (specSeasonEl) specSeasonEl.textContent = `${sTxt} · ${lTxt}`;
    if (!activeMode) {
      setCaption(`${sTxt}${lTxt} · 1u = 1m 测绘级 OSM 矢量化校园 + 10 大 LOD3 地标精模`);
    }
  }

  function syncTourUI() {
    const on = activeMode === "tour";
    if (tourBarEl) tourBarEl.hidden = !on;
    if (!on) return;
    const stop = TOUR_STOPS[tourIndex];
    if (!stop) return;
    if (tourIndexEl) tourIndexEl.textContent = `${tourIndex + 1} / ${TOUR_STOPS.length}`;
    if (tourTitleEl) tourTitleEl.textContent = stop.title;
    if (tourDescEl) tourDescEl.textContent = stop.desc;
    if (tourPauseBtn) tourPauseBtn.textContent = tourPaused ? "继续" : "暂停";
    if (tourFillEl) tourFillEl.style.width = `${Math.min(100, (tourElapsed / TOUR_HOLD_SEC) * 100).toFixed(1)}%`;
  }

  function applyTourStop(idx) {
    const count = TOUR_STOPS.length;
    tourIndex = ((idx % count) + count) % count;
    const stop = TOUR_STOPS[tourIndex];
    tourElapsed = 0;
    tourBaseCam.set(stop.cam[0], stop.cam[1], stop.cam[2]);
    tourBaseTgt.set(stop.tgt[0], stop.tgt[1], stop.tgt[2]);
    syncTourUI();
    setCaption(`全景导览 (${tourIndex + 1}/${count}) · ${stop.title}`);
  }

  function startTour(idx) {
    if (window.SCU_RENDER_CTRL && typeof window.SCU_RENDER_CTRL.notifyActivity === "function") {
      window.SCU_RENDER_CTRL.notifyActivity();
    }
    dockButtons.forEach(b => b.classList.remove("active"));
    tourPaused = false;
    activeMode = "tour";
    applyTourStop(typeof idx === "number" ? idx : 0);
    updateModeButtonsUI();
  }

  function stopTour() {
    if (activeMode === "tour") {
      activeMode = null;
      tourPaused = false;
      syncTourUI();
      updateModeButtonsUI();
      updateEnvLabels();
    }
  }

  function updateModeButtonsUI() {
    if (btnTourRef) {
      const on = activeMode === "tour";
      btnTourRef.classList.toggle("active", on);
      btnTourRef.setAttribute("aria-pressed", on ? "true" : "false");
    }
    if (btnFlightRef) {
      const on = activeMode === "flight";
      btnFlightRef.classList.toggle("active", on);
      btnFlightRef.setAttribute("aria-pressed", on ? "true" : "false");
    }
    if (btnStrollRef) {
      const on = activeMode === "stroll";
      btnStrollRef.classList.toggle("active", on);
      btnStrollRef.setAttribute("aria-pressed", on ? "true" : "false");
    }
    if (btnOrbitRef) {
      const on = activeMode === "orbit";
      btnOrbitRef.classList.toggle("active", on);
      btnOrbitRef.setAttribute("aria-pressed", on ? "true" : "false");
    }
    syncTourUI();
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
    bridgeNormX = dz / len;
    bridgeNormZ = -dx / len;
  }

  function bridgeDeckY(u) {
    const t = Math.min(1, Math.max(0, u));
    return (0.72 + 0.55 * Math.sin(t * Math.PI)) * 1.65;
  }

  function updatePinSelectionUI() {
    pinRecords.forEach(rec => {
      rec.el.classList.toggle("active", rec.entry.id === selectedLedgerId);
    });
    dirButtons.forEach(btn => {
      btn.classList.toggle("active", btn.dataset.id === selectedLedgerId);
    });
  }

  function pinElevationFor(entry) {
    if (entry.id === "interdisciplinary") return 59;
    if (entry.id === "library") return 38;
    if (entry.id === "bugaoHill") return 26;
    if (entry.id === "longBridge" || entry.id === "baishiBridge") return 11;
    if (entry.id === "mingyuanLake" || entry.id === "axialCanal") return 8;
    if (entry.id === "eastGate" || entry.id === "southGate") return 24;
    return 29;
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
    containerRef = container;
    computeBridgeBasis();

    // Register pickables for click-to-inspect
    const pickables = [];
    [infra.groundGroup, infra.waterGroup, infra.roadsGroup, infra.sportsGroup, infra.hillsGroup, osmBuildingsGroup, heroesGroup].forEach(grp => {
      grp.traverse(obj => {
        if (obj.isMesh && obj.userData && obj.userData.info) pickables.push(obj);
      });
    });

    // Core DOM refs (Round 6 final+ skeleton)
    pinLayerEl = document.getElementById("pin-layer");
    specSeasonEl = document.getElementById("spec-season");
    captionEl = document.getElementById("caption");
    const explorerPanel = document.getElementById("explorer-panel");
    const btnToggleDir = document.getElementById("btn-toggle-dir");
    const btnExplorerClose = document.getElementById("btn-explorer-close");
    const btnToggleMaps = document.getElementById("btn-toggle-maps");
    const btnPins = document.getElementById("btn-pins");
    btnTourRef = document.getElementById("btn-tour");
    btnFlightRef = document.getElementById("btn-flight");
    btnStrollRef = document.getElementById("btn-stroll");
    btnOrbitRef = document.getElementById("btn-orbit");
    const btnFps = document.getElementById("btn-fps");
    const btnToggleEnv = document.getElementById("btn-toggle-env");
    tourBarEl = document.getElementById("tour-bar");
    tourIndexEl = document.getElementById("tour-index");
    tourTitleEl = document.getElementById("tour-title");
    tourDescEl = document.getElementById("tour-desc");
    tourFillEl = document.getElementById("tour-progress-fill");
    tourPauseBtn = document.getElementById("btn-tour-pause");
    const btnTourPrev = document.getElementById("btn-tour-prev");
    const btnTourNext = document.getElementById("btn-tour-next");
    const btnTourClose = document.getElementById("btn-tour-close");
    if (btnToggleEnv) {
      btnToggleEnv.addEventListener("click", () => {
        const open = document.body.classList.toggle("mobile-env-open");
        btnToggleEnv.setAttribute("aria-expanded", open ? "true" : "false");
        btnToggleEnv.classList.toggle("active", open);
      });
    }
    if (btnTourRef) {
      btnTourRef.addEventListener("click", () => {
        if (activeMode === "tour") stopTour();
        else startTour(tourIndex);
      });
    }
    if (btnTourPrev) btnTourPrev.addEventListener("click", () => {
      if (activeMode !== "tour") startTour(tourIndex - 1);
      else applyTourStop(tourIndex - 1);
    });
    if (btnTourNext) btnTourNext.addEventListener("click", () => {
      if (activeMode !== "tour") startTour(tourIndex + 1);
      else applyTourStop(tourIndex + 1);
    });
    if (tourPauseBtn) tourPauseBtn.addEventListener("click", () => {
      tourPaused = !tourPaused;
      syncTourUI();
    });
    if (btnTourClose) btnTourClose.addEventListener("click", () => stopTour());
    const seasonGroupEl = document.getElementById("season-group");
    const lightGroupEl = document.getElementById("light-group");
    const searchInput = document.getElementById("landmark-search");
    const searchResults = document.getElementById("search-results");
    const dirBody = document.getElementById("dir-body");
    const dockEl = document.getElementById("preset-buttons");

    // Minimalist 3-Element Info Card (CLOSED by default)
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
      infoCard.classList.add("open");
    }

    function hideInfoCard() {
      infoCard.classList.remove("open");
      selectedLedgerId = null;
      updatePinSelectionUI();
    }

    infoCloseBtn.addEventListener("click", hideInfoCard);

    // Collapsible Left Explorer Drawer (CLOSED by default)
    function setExplorerOpen(open) {
      explorerPanel.classList.toggle("open", open);
      btnToggleDir.classList.toggle("active", open);
      btnToggleDir.setAttribute("aria-expanded", open ? "true" : "false");
    }
    btnToggleDir.setAttribute("aria-expanded", "false");
    btnToggleDir.addEventListener("click", () => setExplorerOpen(!explorerPanel.classList.contains("open")));
    btnExplorerClose.addEventListener("click", () => setExplorerOpen(false));

    // Seasons Switcher (春樱 / 夏荷 / 秋杏 / 冬雪)
    const SEASONS = [
      { id: "spring", label: "春樱" },
      { id: "summer", label: "夏荷" },
      { id: "autumn", label: "秋杏" },
      { id: "winter", label: "冬雪" }
    ];
    const seasonBtns = [];
    function applySeason(season, skipControllerCall) {
      const target = (season === "spring" || season === "autumn" || season === "winter") ? season : "summer";
      const prevSeason = currentSeasonId;
      currentSeasonId = target;
      if (!skipControllerCall && lightingController && typeof lightingController.setSeason === "function") {
        lightingController.setSeason(target);
      }
      document.body.setAttribute("data-season", target);
      seasonBtns.forEach(b => {
        const active = b.dataset.season === target;
        b.classList.toggle("active", active);
        b.setAttribute("aria-pressed", active ? "true" : "false");
      });
      updateEnvLabels();
      if (!skipControllerCall && target !== prevSeason) {
        triggerSeasonCinematic(target);
      }
    }
    SEASONS.forEach(s => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "seg-btn";
      btn.dataset.season = s.id;
      btn.textContent = s.label;
      btn.setAttribute("aria-pressed", "false");
      btn.addEventListener("click", () => applySeason(s.id, false));
      seasonGroupEl.appendChild(btn);
      seasonBtns.push(btn);
    });

    // Lighting / Sky Preset Switcher (晴白 / 暮瓷 / 月夜) + Dual Light/Dark Glass Theme
    const LIGHTS = [
      { id: "day", label: "晴白" },
      { id: "dusk", label: "暮瓷" },
      { id: "night", label: "月夜" }
    ];
    const lightBtns = [];
    function applyLight(preset, skipControllerCall) {
      const target = (preset === "dusk" || preset === "night") ? preset : "day";
      currentLightId = target;
      if (!skipControllerCall && lightingController && typeof lightingController.setPreset === "function") {
        lightingController.setPreset(target);
      }
      document.body.setAttribute("data-lighting-preset", target);
      document.body.classList.toggle("dark-ui", target === "night" || target === "dusk");
      if (window.SCU_POST && typeof window.SCU_POST.onPresetChange === "function") {
        window.SCU_POST.onPresetChange(target);
      }
      lightBtns.forEach(b => {
        const active = b.dataset.preset === target;
        b.classList.toggle("active", active);
        b.setAttribute("aria-pressed", active ? "true" : "false");
      });
      updateEnvLabels();
    }
    LIGHTS.forEach(l => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "seg-btn";
      btn.dataset.preset = l.id;
      btn.textContent = l.label;
      btn.setAttribute("aria-pressed", "false");
      btn.addEventListener("click", () => applyLight(l.id, false));
      lightGroupEl.appendChild(btn);
      lightBtns.push(btn);
    });

    // Sync initial season & sky state
    const initSeason = lightingController && typeof lightingController.getSeason === "function"
      ? lightingController.getSeason() : "summer";
    const initLight = lightingController && typeof lightingController.getPreset === "function"
      ? lightingController.getPreset() : "day";
    applySeason(initSeason, true);
    applyLight(initLight, true);

    // Pin toggle
    btnPins.addEventListener("click", () => {
      pinsVisible = !pinsVisible;
      pinLayerEl.classList.toggle("is-hidden", !pinsVisible);
      btnPins.classList.toggle("active", pinsVisible);
      btnPins.setAttribute("aria-pressed", pinsVisible ? "true" : "false");
    });

    // Tour & camera modes
    function clearDockActive() {
      dockButtons.forEach(b => b.classList.remove("active"));
    }

    function toggleCameraMode(modeId) {
      if (activeMode === modeId) {
        cancelCameraMotion();
        updateEnvLabels();
        return;
      }
      clearDockActive();
      if (modeId === "flight") {
        activeMode = "flight";
        flightT = 0;
        setCaption("飞行巡航 · 掠过一教、长桥、荷塘栈桥、图书馆、五球灯水道、体育馆、东门与文科楼");
        showMinimalCard("飞行巡航", "掠过一教、水上报告厅、长桥、明远湖荷塘、图书馆、五球灯水道、体育馆、东门与文科楼。");
      } else if (modeId === "stroll") {
        activeMode = "stroll";
        strollU = 0.05;
        strollDir = 1;
        setCaption("长桥漫步 · 桥面人眼视角穿行中央天井与友谊林绿岛之间");
        showMinimalCard("长桥漫步", "沿长桥桥面人眼视角穿行中央天井与友谊林绿岛之间。");
      } else if (modeId === "orbit") {
        activeMode = "orbit";
        setCaption("自动环绕 · 拖拽、滚轮或按键可随时接管视角");
      }
      updateModeButtonsUI();
    }

    // Live rotating North compass & click-to-align North (registered once in init)
    const compassBox = document.getElementById("compass-box");
    const compassArrowEl = document.getElementById("compass-arrow");
    if (compassBox) {
      const alignNorth = () => {
        cancelCameraMotion();
        const off = orbitOffset.subVectors(cameraRef.position, controlsRef.target);
        const horiz = Math.hypot(off.x, off.z);
        cameraRef.position.set(controlsRef.target.x, cameraRef.position.y, controlsRef.target.z + horiz);
        controlsRef.update();
      };
      compassBox.addEventListener("click", alignNorth);
      compassBox.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); alignNorth(); }
      });
    }
    window.__scuCompassArrow = compassArrowEl;

    btnFlightRef.addEventListener("click", () => toggleCameraMode("flight"));
    btnStrollRef.addEventListener("click", () => toggleCameraMode("stroll"));
    btnOrbitRef.addEventListener("click", () => toggleCameraMode("orbit"));

    // FPS cap switcher (30fps power-saving default ⇄ 60fps smooth)
    function syncFpsBtn(cap) {
      if (!btnFps) return;
      const is60 = Number(cap) >= 60;
      btnFps.textContent = is60 ? "60fps" : "30fps";
      btnFps.classList.toggle("active", is60);
      btnFps.setAttribute("aria-pressed", is60 ? "true" : "false");
    }
    if (btnFps) {
      const readFpsCap = () => (
        window.SCU_RENDER_CTRL && typeof window.SCU_RENDER_CTRL.getFpsCap === "function"
          ? window.SCU_RENDER_CTRL.getFpsCap()
          : 30
      );
      syncFpsBtn(readFpsCap());
      Promise.resolve().then(() => syncFpsBtn(readFpsCap()));
      btnFps.addEventListener("click", () => {
        const next = readFpsCap() >= 60 ? 30 : 60;
        if (window.SCU_RENDER_CTRL && typeof window.SCU_RENDER_CTRL.setFpsCap === "function") {
          syncFpsBtn(window.SCU_RENDER_CTRL.setFpsCap(next));
        } else {
          syncFpsBtn(next);
        }
      });
    }

    // Load read-only campus ledger -> build Search, Directory & Projected 3D Pins
    let ledgerEntries = [];
    let ledgerStatus = "loading";
    let filteredEntries = [];
    let activeSearchIdx = -1;
    let dropdownOpen = false;

    function selectEntry(entry) {
      if (!entry) return;
      selectedLedgerId = entry.id || null;
      updatePinSelectionUI();
      clearDockActive();
      setDropdownOpen(false);
      searchInput.value = entry.name || "";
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
      setCaption(`${entry.name} · ${entry.category || "校园地标"}`);
      showMinimalCard(entry.name, entry.summary || "");
    }

    function buildPinsAndDirectory(landmarks, bridges, keyPlaces) {
      // 1. Projected 3D pins on #pin-layer
      pinLayerEl.innerHTML = "";
      pinRecords = [];
      const all = [...landmarks, ...bridges, ...keyPlaces];
      all.forEach((entry, i) => {
        const numStr = String(i + 1).padStart(2, "0");
        const isPrimary = i < (landmarks.length + bridges.length);
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "map-pin";
        btn.innerHTML = `<span class="pin-num">${numStr}</span><span class="pin-name">${escapeHtml(shortPinName(entry.name))}</span>`;
        btn.addEventListener("click", e => {
          e.stopPropagation();
          selectEntry(entry);
        });
        pinLayerEl.appendChild(btn);

        const pos = new THREE.Vector3(Number(entry.x) || 0, pinElevationFor(entry), Number(entry.z) || 0);
        pinRecords.push({
          entry,
          el: btn,
          worldPos: pos,
          isPrimary,
          priority: i,
          estWidth: Math.min(136, 36 + shortPinName(entry.name).length * 11),
          lastX: -99999,
          lastY: -99999,
          lastVisible: false
        });
      });

      // 2. Categorized Directory inside #dir-body
      dirBody.innerHTML = "";
      dirButtons = [];
      const sections = [
        { label: "地标建筑", items: landmarks, offset: 1 },
        { label: "桥梁", items: bridges, offset: landmarks.length + 1 },
        { label: "校园景观", items: keyPlaces, offset: landmarks.length + bridges.length + 1 }
      ];
      sections.forEach(sec => {
        if (!sec.items.length) return;
        const grp = document.createElement("div");
        grp.className = "dir-group";
        const lbl = document.createElement("div");
        lbl.className = "dir-group-label";
        lbl.textContent = sec.label;
        const grid = document.createElement("div");
        grid.className = "dir-grid";
        sec.items.forEach((entry, idx) => {
          const itemBtn = document.createElement("button");
          itemBtn.type = "button";
          itemBtn.className = "dir-item";
          itemBtn.dataset.id = entry.id || "";
          const num = String(sec.offset + idx).padStart(2, "0");
          itemBtn.innerHTML = `<span class="dir-item-num">${num}</span><span class="dir-item-name">${escapeHtml(shortPinName(entry.name))}</span>`;
          itemBtn.addEventListener("click", () => selectEntry(entry));
          grid.appendChild(itemBtn);
          dirButtons.push(itemBtn);
        });
        grp.appendChild(lbl);
        grp.appendChild(grid);
        dirBody.appendChild(grp);
      });
    }

    fetch("data/campus_ledger.json")
      .then(res => {
        if (!res.ok) throw new Error("HTTP " + res.status);
        return res.json();
      })
      .then(data => {
        const landmarks = Array.isArray(data.landmarks) ? data.landmarks : [];
        const bridges = Array.isArray(data.bridges) ? data.bridges : [];
        const keyPlaces = Array.isArray(data.keyPlaces) ? data.keyPlaces : [];
        const raw = [...landmarks, ...bridges, ...keyPlaces];
        ledgerEntries = raw.map(item => ({
          ...item,
          _nameLower: String(item.name || "").toLowerCase(),
          _aliasesLower: Array.isArray(item.aliases) ? item.aliases.map(a => String(a).toLowerCase()) : [],
          _catLower: String(item.category || "").toLowerCase()
        }));
        ledgerStatus = "ready";
        buildPinsAndDirectory(landmarks, bridges, keyPlaces);
        if (dropdownOpen) renderSearchResults(searchInput.value);
      })
      .catch(err => {
        ledgerStatus = "error";
        console.warn("[uiNav] Failed to load data/campus_ledger.json:", err);
        if (dropdownOpen) renderSearchResults(searchInput.value);
      });

    // Search dropdown inside drawer
    function setDropdownOpen(open) {
      dropdownOpen = open;
      searchResults.classList.toggle("open", open);
      if (!open) activeSearchIdx = -1;
    }

    function setActiveSearchOption(idx) {
      const opts = searchResults.querySelectorAll(".search-option");
      if (!opts.length) {
        activeSearchIdx = -1;
        return;
      }
      activeSearchIdx = (idx + opts.length) % opts.length;
      opts.forEach((opt, i) => {
        const on = i === activeSearchIdx;
        opt.classList.toggle("active", on);
        opt.setAttribute("aria-selected", on ? "true" : "false");
        if (on) opt.scrollIntoView({ block: "nearest" });
      });
    }

    function renderSearchResults(queryText) {
      searchResults.innerHTML = "";
      activeSearchIdx = -1;
      if (ledgerStatus === "loading") {
        searchResults.innerHTML = '<div class="search-empty">正在加载校园地标…</div>';
        filteredEntries = [];
        return;
      }
      if (ledgerStatus === "error") {
        searchResults.innerHTML = '<div class="search-empty">地标账本暂不可用</div>';
        filteredEntries = [];
        return;
      }
      const q = String(queryText || "").trim().toLowerCase();
      filteredEntries = q
        ? ledgerEntries
            .map((entry, order) => ({ entry, score: scoreEntry(entry, q), order }))
            .filter(x => x.score > 0)
            .sort((a, b) => (b.score - a.score) || (a.order - b.order))
            .map(x => x.entry)
        : ledgerEntries.slice();

      if (!filteredEntries.length) {
        searchResults.innerHTML = '<div class="search-empty">未找到匹配地标</div>';
        return;
      }

      filteredEntries.forEach((entry, idx) => {
        const row = document.createElement("div");
        row.className = "search-option";
        row.setAttribute("role", "option");
        row.setAttribute("aria-selected", "false");
        row.innerHTML = `<span class="search-option-name">${escapeHtml(entry.name)}</span><span class="search-option-cat">${escapeHtml(entry.category || "")}</span>`;
        row.addEventListener("mousedown", e => {
          e.preventDefault();
          selectEntry(entry);
        });
        row.addEventListener("mouseenter", () => setActiveSearchOption(idx));
        searchResults.appendChild(row);
      });
      if (q && filteredEntries.length > 0) setActiveSearchOption(0);
    }

    searchInput.addEventListener("focus", () => {
      pressedKeys.clear();
      renderSearchResults(searchInput.value);
      setDropdownOpen(true);
    });
    searchInput.addEventListener("input", () => {
      renderSearchResults(searchInput.value);
      setDropdownOpen(true);
    });
    searchInput.addEventListener("keydown", e => {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        if (!dropdownOpen) { renderSearchResults(searchInput.value); setDropdownOpen(true); }
        setActiveSearchOption(activeSearchIdx + 1);
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        if (!dropdownOpen) { renderSearchResults(searchInput.value); setDropdownOpen(true); }
        setActiveSearchOption(activeSearchIdx <= 0 ? filteredEntries.length - 1 : activeSearchIdx - 1);
      } else if (e.key === "Enter") {
        if (!dropdownOpen) { renderSearchResults(searchInput.value); setDropdownOpen(true); }
        if (filteredEntries.length > 0) {
          e.preventDefault();
          selectEntry(activeSearchIdx >= 0 ? filteredEntries[activeSearchIdx] : filteredEntries[0]);
        }
      } else if (e.key === "Escape" && dropdownOpen) {
        e.preventDefault();
        e.stopPropagation();
        setDropdownOpen(false);
        searchInput.blur();
      }
    });

    document.addEventListener("pointerdown", e => {
      if (dropdownOpen && !searchInput.contains(e.target) && !searchResults.contains(e.target)) {
        setDropdownOpen(false);
      }
    });

    // Global keyboard handling: Esc priority + Free-roam shortcuts
    window.addEventListener("keydown", e => {
      if (e.key === "Escape") {
        if (dropdownOpen) {
          setDropdownOpen(false);
          return;
        }
        if (infoCard.classList.contains("open")) {
          hideInfoCard();
          return;
        }
        if (explorerPanel.classList.contains("open")) {
          setExplorerOpen(false);
          return;
        }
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
    document.addEventListener("visibilitychange", () => { if (document.hidden) pressedKeys.clear(); });

    // Layer toggles (all 8 IDs preserved; trigger on-demand shadow refresh for geometry layers)
    function requestShadowRefresh() {
      if (lightingController && typeof lightingController.requestShadowUpdate === "function") {
        lightingController.requestShadowUpdate();
      } else if (window.SCU_RENDER_CTRL && typeof window.SCU_RENDER_CTRL.requestShadowUpdate === "function") {
        window.SCU_RENDER_CTRL.requestShadowUpdate();
      }
    }
    document.getElementById("chk-heroes").addEventListener("change", e => { heroesGroup.visible = e.target.checked; requestShadowRefresh(); });
    document.getElementById("chk-buildings").addEventListener("change", e => { osmBuildingsGroup.visible = e.target.checked; requestShadowRefresh(); });
    document.getElementById("chk-water").addEventListener("change", e => { infra.waterGroup.visible = e.target.checked; requestShadowRefresh(); });
    document.getElementById("chk-roads").addEventListener("change", e => { infra.roadsGroup.visible = e.target.checked; requestShadowRefresh(); });
    document.getElementById("chk-sports").addEventListener("change", e => { infra.sportsGroup.visible = e.target.checked; requestShadowRefresh(); });
    document.getElementById("chk-hills").addEventListener("change", e => { infra.hillsGroup.visible = e.target.checked; requestShadowRefresh(); });
    document.getElementById("chk-trees").addEventListener("change", e => { infra.treesGroup.visible = e.target.checked; requestShadowRefresh(); });
    document.getElementById("chk-grid").addEventListener("change", e => metricGrid.visible = e.target.checked);

    // 11 Curated Bottom Dock Presets
    const A = window.SCU_OSM_DATA.anchors;
    const DOCK_PRESETS = [
      { label: "全校全景", cam: [-480, 680, 920], tgt: [-40, 0, -60], cap: "全校全景 · 森林式大学与双水系格局" },
      { label: "明远核心", cam: [35, 195, 295], tgt: [-175, 8, -25], cap: "明远核心 · 图书馆、长桥、荷塘与友谊林岛" },
      { label: "长桥漫步", cam: [-325, 42, 225], tgt: [-195, 6, 95], cap: "长桥远眺 · 点击右上「漫步」开启桥面人眼视角" },
      { label: "图书馆·荷塘", cam: [-290, 64, 52], tgt: [A.library.cx - 48, 8, A.library.cz + 6], cap: "图书馆与荷塘 · 原木赏荷栈桥与环湖垂柳" },
      { label: "一教·报告厅", cam: [-238, 56, 232], tgt: [-110, 10, 162], cap: "第一教学楼与水上报告厅 · 双玻璃空中连廊" },
      { label: "艺术学院", cam: [-345, 86, -45], tgt: [A.artCollege.cx, 8, A.artCollege.cz], cap: "艺术学院与美术馆 · 覆土绿坡与 ART 钟楼" },
      { label: "白石·不高山", cam: [-465, 86, -65], tgt: [-635, 8, -230], cap: "白石桥 4+1+4 与不高山 · 江安河弯与红字景石" },
      { label: "景观水道", cam: [85, 82, 18], tgt: [330, 6, -240], cap: "景观水道 · 36 组日历校史碑、五球灯与银杏大道" },
      { label: "东门·55m艺教", cam: [748, 72, -525], tgt: [622, 18, -395], cap: "东门三拱牌坊与 55m 多学科交叉融合平台" },
      { label: "南门·综合楼", cam: [315, 78, 435], tgt: [212, 12, 235], cap: "南门金字照壁与综合楼 B/C 座" },
      { label: "西园·青春广场", cam: [-385, 92, 345], tgt: [-565, 10, 200], cap: "青春广场、西园一餐厅与三色院落宿舍群" }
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

    dockEl.innerHTML = "";
    dockButtons = [];
    DOCK_PRESETS.forEach((p, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "dock-btn" + (idx === 0 ? " active" : "");
      btn.textContent = p.label;
      btn.addEventListener("click", () => {
        clearDockActive();
        btn.classList.add("active");
        selectedLedgerId = null;
        updatePinSelectionUI();
        cancelCameraMotion();
        flyCamGoal.set(p.cam[0], p.cam[1], p.cam[2]);
        flyTgtGoal.set(p.tgt[0], p.tgt[1], p.tgt[2]);
        activeMode = "fly";
        setCaption(p.cap);
      });
      dockEl.appendChild(btn);
      dockButtons.push(btn);
    });

    // Any mouse drag or wheel zoom immediately cancels tours/fly/stroll/orbit
    controls.addEventListener("start", () => {
      if (activeMode !== null) {
        cancelCameraMotion();
        updateEnvLabels();
      }
    });
    renderer.domElement.addEventListener("wheel", () => {
      if (activeMode !== null) {
        cancelCameraMotion();
        updateEnvLabels();
      }
    }, { passive: true });

    // Click-to-inspect 3D meshes -> minimalist 3-element info card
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
        selectedLedgerId = null;
        updatePinSelectionUI();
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
      if (window.SCU_POST && typeof window.SCU_POST.resize === "function") {
        window.SCU_POST.resize(w, h);
      } else {
        renderer.setSize(w, h);
      }
    }

    btnToggleMaps.addEventListener("click", async () => {
      mapsOpen = !mapsOpen;
      mapsPane.classList.toggle("active", mapsOpen);
      document.body.classList.toggle("maps-open", mapsOpen);
      btnToggleMaps.classList.toggle("active", mapsOpen);
      btnToggleMaps.textContent = mapsOpen ? "关闭对照" : "卫星对照";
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
    ensureSeasonCinematic();
    return api;
  }

  function updateProjectedPins() {
    if (!pinsVisible || !pinLayerEl || !cameraRef || !containerRef || pinRecords.length === 0) return;

    const w = containerRef.clientWidth || window.innerWidth;
    const h = containerRef.clientHeight || window.innerHeight;
    const camDistToTarget = cameraRef.position.distanceTo(controlsRef.target);
    const farZoom = camDistToTarget > 980;
    placedBoxes.length = 0;

    for (let i = 0; i < pinRecords.length; i++) {
      const rec = pinRecords[i];
      let show = true;

      // Declutter secondary labels when zoomed far out
      if (farZoom && !rec.isPrimary && rec.entry.id !== selectedLedgerId) {
        show = false;
      }

      let px = 0;
      let py = 0;
      if (show) {
        const dist = cameraRef.position.distanceTo(rec.worldPos);
        if (dist > 2200 && rec.entry.id !== selectedLedgerId) {
          show = false;
        } else {
          pinProjVec.copy(rec.worldPos).project(cameraRef);
          if (pinProjVec.z < -1 || pinProjVec.z > 1) {
            show = false;
          } else {
            px = (pinProjVec.x * 0.5 + 0.5) * w;
            py = (-pinProjVec.y * 0.5 + 0.5) * h;
            // Keep clear of outer margins & top/bottom floating glass pills
            if (px < 24 || px > w - 24 || py < 66 || py > h - 98) {
              show = false;
            }
          }
        }
      }

      // Simple screen-space overlap decluttering (selected pin always wins)
      if (show && rec.entry.id !== selectedLedgerId) {
        const bw = rec.estWidth;
        const bh = 26;
        const x0 = px - bw * 0.5;
        const y0 = py - bh;
        for (let j = 0; j < placedBoxes.length; j++) {
          const b = placedBoxes[j];
          if (x0 < b.x1 && x0 + bw > b.x0 && y0 < b.y1 && y0 + bh > b.y0) {
            show = false;
            break;
          }
        }
        if (show) {
          placedBoxes.push({ x0, y0, x1: x0 + bw, y1: y0 + bh });
        }
      } else if (show) {
        const bw = rec.estWidth;
        const bh = 26;
        placedBoxes.push({ x0: px - bw * 0.5, y0: py - bh, x1: px + bw * 0.5, y1: py });
      }

      if (show) {
        const rx = Math.round(px);
        const ry = Math.round(py);
        if (!rec.lastVisible) {
          rec.el.style.opacity = "1";
          rec.el.style.pointerEvents = "auto";
          rec.lastVisible = true;
        }
        if (rx !== rec.lastX || ry !== rec.lastY) {
          rec.el.style.transform = `translate3d(${rx}px, ${ry}px, 0) translate(-50%, calc(-100% - 8px))`;
          rec.lastX = rx;
          rec.lastY = ry;
        }
      } else if (rec.lastVisible) {
        rec.el.style.opacity = "0";
        rec.el.style.pointerEvents = "none";
        rec.lastVisible = false;
      }
    }
  }

  function update(dt) {
    if (!cameraRef || !controlsRef || dt <= 0) return;

    // 1. Keyboard free-roam (ignored inside form fields)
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
      if (activeMode !== null) {
        cancelCameraMotion();
        updateEnvLabels();
      }
      clearDockActive();

      const sprint = pressedKeys.has("ShiftLeft") || pressedKeys.has("ShiftRight") ? 2.4 : 1.0;
      const baseSpeed = Math.min(Math.max(cameraRef.position.y * 0.4, 22), 180);
      const speed = baseSpeed * sprint;

      moveForward.subVectors(controlsRef.target, cameraRef.position);
      moveForward.y = 0;
      if (moveForward.lengthSq() < 1e-6) {
        cameraRef.getWorldDirection(moveForward);
        moveForward.y = 0;
      }
      if (moveForward.lengthSq() < 1e-6) moveForward.set(0, 0, -1);
      moveForward.normalize();
      moveRight.crossVectors(moveForward, UP_VEC).normalize();

      moveDelta.set(0, 0, 0);
      if (fwd !== 0) moveDelta.addScaledVector(moveForward, fwd);
      if (strafe !== 0) moveDelta.addScaledVector(moveRight, strafe);
      if (moveDelta.lengthSq() > 0) moveDelta.normalize().multiplyScalar(speed * dt);

      let dy = elev * speed * 0.65 * dt;
      if (cameraRef.position.y + dy < MIN_CAM_Y) dy = MIN_CAM_Y - cameraRef.position.y;
      moveDelta.y = dy;

      cameraRef.position.add(moveDelta);
      controlsRef.target.add(moveDelta);
      if (cameraRef.position.y < MIN_CAM_Y) cameraRef.position.y = MIN_CAM_Y;
      if (controlsRef.target.y < -2) controlsRef.target.y = -2;

      roamWasMoving = true;
    } else if (roamWasMoving) {
      roamWasMoving = false;
      scheduleMapsSync();
    } else if (activeMode === "fly") {
      // 2. Smooth damped fly-to (search / pin / directory / dock)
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
    } else if (activeMode === "flight") {
      // 3. Campus Flight Tour (10-node closed CatmullRomCurve3)
      flightT = (flightT + dt / FLIGHT_PERIOD_SEC) % 1;
      flightPosCurve.getPointAt(flightT, tourCamGoal);
      flightLookCurve.getPointAt(flightT, tourLookGoal);
      const alpha = 1 - Math.exp(-3.0 * dt);
      cameraRef.position.lerp(tourCamGoal, alpha);
      controlsRef.target.lerp(tourLookGoal, alpha);
      if (cameraRef.position.y < MIN_CAM_Y) cameraRef.position.y = MIN_CAM_Y;
    } else if (activeMode === "stroll") {
      // 4. Long Bridge Stroll (~4.5m eye level on paved twin walkway)
      const edgeDist = Math.min(strollU - 0.04, 0.96 - strollU);
      const easeFactor = edgeDist < 0.08 ? Math.max(0.32, edgeDist / 0.08) : 1.0;
      strollU += strollDir * STROLL_BASE_SPEED * easeFactor * dt;
      if (strollU >= 0.96) { strollU = 0.96; strollDir = -1; }
      else if (strollU <= 0.04) { strollU = 0.04; strollDir = 1; }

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
    } else if (activeMode === "tour") {
      // 6. 6-Stop Curated Guided Tour with gentle yaw drift & auto-advance
      if (!tourPaused) {
        tourElapsed += dt;
        if (window.SCU_RENDER_CTRL && typeof window.SCU_RENDER_CTRL.notifyActivity === "function") {
          window.SCU_RENDER_CTRL.notifyActivity();
        }
        if (tourElapsed >= TOUR_HOLD_SEC) {
          applyTourStop(tourIndex + 1);
        } else if (tourFillEl) {
          tourFillEl.style.width = `${Math.min(100, (tourElapsed / TOUR_HOLD_SEC) * 100).toFixed(1)}%`;
        }
      }
      const driftAngle = Math.sin((tourElapsed / TOUR_HOLD_SEC) * Math.PI * 0.5) * 0.14;
      tourDriftVec.subVectors(tourBaseCam, tourBaseTgt).applyAxisAngle(UP_VEC, driftAngle);
      tourCamGoal.copy(tourBaseTgt).add(tourDriftVec);
      const alpha = 1 - Math.exp(-3.2 * dt);
      cameraRef.position.lerp(tourCamGoal, alpha);
      controlsRef.target.lerp(tourBaseTgt, alpha);
      if (cameraRef.position.y < MIN_CAM_Y) cameraRef.position.y = MIN_CAM_Y;
    } else if (activeMode === "orbit") {
      // 5. Auto Orbit around current target (zero allocations)
      orbitOffset.subVectors(cameraRef.position, controlsRef.target);
      orbitOffset.applyAxisAngle(UP_VEC, 0.14 * dt);
      cameraRef.position.copy(controlsRef.target).add(orbitOffset);
    }

    // Live compass azimuth rotation + 3D landmark pin projection (zero allocations)
    const cArrow = window.__scuCompassArrow;
    if (cArrow && cameraRef && controlsRef) {
      const dxC = cameraRef.position.x - controlsRef.target.x;
      const dzC = cameraRef.position.z - controlsRef.target.z;
      const azDeg = (Math.atan2(dxC, dzC) * 180) / Math.PI;
      cArrow.style.transform = `rotate(${azDeg.toFixed(1)}deg)`;
    }
    updateProjectedPins();
  }

  const api = { init, update, triggerSeasonCinematic, startTour, stopTour };
  return api;
})();
