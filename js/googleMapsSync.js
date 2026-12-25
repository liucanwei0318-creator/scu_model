// Optional Google Maps Platform Satellite split-screen synchronization module.
// Strictly uses modern dynamic library loading (importLibrary("maps") & importLibrary("marker")),
// AdvancedMarkerElement, mapId: "DEMO_MAP_ID", internalUsageAttributionIds, and error latching.
(function () {
  let map = null;
  let marker = null;
  let loaded = false;
  let initFailed = false;
  let suppressSync = false;

  function loadGoogleMapsBootstrap(apiKey) {
    return new Promise((resolve) => {
      if (window.google && window.google.maps && window.google.maps.importLibrary) {
        resolve();
        return;
      }
      // Source: Google Maps Platform Code Assist (official dynamic bootstrap loader)
      ((g) => {
        var h, a, k, p = "The Google Maps JavaScript API", c = "google", l = "importLibrary", q = "__ib__", m = document, b = window;
        b = b[c] || (b[c] = {});
        var d = b.maps || (b.maps = {}), r = new Set(), e = new URLSearchParams(), u = () => h || (h = new Promise(async (f, n) => {
          await (a = m.createElement("script"));
          e.set("libraries", [...r] + "");
          for (k in g) e.set(k.replace(/[A-Z]/g, t => "_" + t[0].toLowerCase()), g[k]);
          e.set("callback", c + ".maps." + q);
          a.src = `https://maps.${c}apis.com/maps/api/js?` + e;
          d[q] = f;
          a.onerror = () => h = n(Error(p + " could not load."));
          a.nonce = m.querySelector("script[nonce]")?.nonce || "";
          m.head.append(a);
        }));
        d[l] ? console.warn(p + " only loads once. Ignoring:", g) : d[l] = (f, ...n) => r.add(f) && u().then(() => d[l](f, ...n));
      })({
        key: apiKey,
        v: "weekly",
        language: "zh-CN",
        region: "CN"
      });
      resolve();
    });
  }

  async function initMapsPane(containerEl, statusEl, onMapClickXZ) {
    if (loaded) return true;
    if (initFailed) return false; // Latch error; never auto-retry

    try {
      let apiKey = window.SCU_MAPS_API_KEY || null;
      if (!apiKey) {
        statusEl.textContent = "正在读取本地 /api/config...";
        const resp = await fetch("/api/config", { cache: "no-store" });
        if (!resp.ok) throw new Error("本地预览服务未返回有效配置 (HTTP " + resp.status + ")");
        const cfg = await resp.json();
        if (!cfg.hasMapsKey || !cfg.mapsApiKey) {
          throw new Error("未在 .env 中检测到 GOOGLE_MAPS_API_KEY");
        }
        apiKey = cfg.mapsApiKey;
      }

      statusEl.textContent = "正在加载 Google Maps 卫星底图...";
      await loadGoogleMapsBootstrap(apiKey);
      const { Map } = await google.maps.importLibrary("maps");
      const { AdvancedMarkerElement, PinElement } = await google.maps.importLibrary("marker");

      const M = window.SCU_OSM_DATA.meta;
      const U = window.SCU_UTILS;
      map = new Map(containerEl, {
        center: { lat: M.originLat, lng: M.originLng },
        zoom: 16,
        mapTypeId: "satellite",
        mapId: "DEMO_MAP_ID",
        internalUsageAttributionIds: ["gmp_git_agentskills_v1"],
        tilt: 0,
        gestureHandling: "greedy",
        streetViewControl: false,
        mapTypeControl: true
      });

      const pin = new PinElement({
        background: "#e11d48",
        borderColor: "#ffffff",
        glyphColor: "#ffffff",
        scale: 1.0
      });
      marker = new AdvancedMarkerElement({
        map,
        position: { lat: M.originLat, lng: M.originLng },
        title: "当前 3D 视点中心"
      });
      marker.append(pin);

      map.addListener("click", (ev) => {
        if (!ev.latLng) return;
        const lat = ev.latLng.lat();
        const lng = ev.latLng.lng();
        const xz = U.latLngToXZ(lat, lng);
        marker.position = { lat, lng };
        suppressSync = true;
        if (typeof onMapClickXZ === "function") onMapClickXZ(xz.x, xz.z, lat, lng);
        setTimeout(() => { suppressSync = false; }, 350);
      });

      loaded = true;
      statusEl.style.display = "none";
      return true;
    } catch (err) {
      initFailed = true; // Halt cleanly without auto-retry
      statusEl.style.display = "flex";
      statusEl.innerHTML = `<div style="max-width:340px;text-align:center;line-height:1.6;">
        <strong>卫星底图暂未加载</strong><br>
        <span style="font-size:12px;color:#cbd5e1;">${err.message || "网络受限或 API Key 受限制"}</span><br>
        <span style="font-size:11px;color:#94a3b8;display:block;margin-top:8px;">请通过 <code>一键启动预览.bat</code> (<code>node server.js</code>) 启动本地服务，并确认 <code>.env</code> 中已填入有效的 Google Maps Platform API Key。左侧 3D 场景可正常独立浏览。</span>
        <button id="btn-maps-retry" type="button" style="margin-top:10px;padding:6px 14px;border-radius:999px;border:1px solid rgba(255,255,255,0.28);background:rgba(255,255,255,0.12);color:#f8fafc;cursor:pointer;font-size:12px;">重试加载</button>
      </div>`;
      const retryBtn = statusEl.querySelector("#btn-maps-retry");
      if (retryBtn) {
        retryBtn.addEventListener("click", () => {
          initFailed = false;
          initMapsPane(containerEl, statusEl, onMapClickXZ);
        }, { once: true });
      }
      return false;
    }
  }

  function syncFromThreeTarget(x, z) {
    if (!loaded || !map || !marker || suppressSync) return;
    const ll = window.SCU_UTILS.xzToLatLng(x, z);
    marker.position = { lat: ll.lat, lng: ll.lng };
    map.panTo({ lat: ll.lat, lng: ll.lng });
  }

  window.SCU_MAPS_SYNC = {
    initMapsPane,
    syncFromThreeTarget,
    isLoaded: () => loaded
  };
})();
