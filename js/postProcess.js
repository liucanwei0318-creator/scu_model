// Modern Three.js r170 HDR Post-Processing Pipeline:
// RenderPass -> GTAOPass (Ground Truth AO) -> UnrealBloomPass (HDR threshold) -> OutputPass (AgX + sRGB) -> SMAAPass.
// Exposes window.SCU_POST = { init, setQuality, getQuality, getConfig, resize, render, onPresetChange }.
window.SCU_POST = (function () {
  const QUALITY_PRESETS = {
    high: {
      id: "high",
      label: "极高",
      dprCap: 1.5,
      shadowSize: 2048,
      gtaoEnabled: true,
      gtaoScale: 0.75,
      gtaoSamples: 12,
      bloomEnabled: true,
      smaaEnabled: true,
      reflectorEnabled: true,
      maxDynamicLamps: 10
    },
    balanced: {
      id: "balanced",
      label: "均衡",
      dprCap: 1.25,
      shadowSize: 1024,
      gtaoEnabled: true,
      gtaoScale: 0.5,
      gtaoSamples: 8,
      bloomEnabled: true,
      smaaEnabled: true,
      reflectorEnabled: true,
      maxDynamicLamps: 8
    },
    fast: {
      id: "fast",
      label: "流畅",
      dprCap: 1.0,
      shadowSize: 1024,
      gtaoEnabled: false,
      gtaoScale: 0.5,
      gtaoSamples: 4,
      bloomEnabled: true,
      smaaEnabled: false,
      reflectorEnabled: false,
      maxDynamicLamps: 6
    }
  };

  let rendererRef = null;
  let sceneRef = null;
  let cameraRef = null;
  let containerRef = null;
  let composer = null;
  let renderPass = null;
  let gtaoPass = null;
  let bloomPass = null;
  let outputPass = null;
  let smaaPass = null;
  let currentQuality = "high";
  let currentPreset = "day";

  const BLOOM_BY_PRESET = {
    day: { strength: 0.14, radius: 0.35, threshold: 1.25 },
    dusk: { strength: 0.28, radius: 0.42, threshold: 1.08 },
    night: { strength: 0.38, radius: 0.46, threshold: 1.02 }
  };

  function buildComposer(w, h, cfg) {
    const dpr = Math.min(window.devicePixelRatio || 1, cfg.dprCap);
    rendererRef.setPixelRatio(dpr);
    rendererRef.setSize(w, h);

    const rt = new THREE.WebGLRenderTarget(
      Math.max(1, Math.floor(w * dpr)),
      Math.max(1, Math.floor(h * dpr)),
      { type: THREE.HalfFloatType }
    );
    composer = new THREE.EffectComposer(rendererRef, rt);
    composer.setPixelRatio(dpr);
    composer.setSize(w, h);

    renderPass = new THREE.RenderPass(sceneRef, cameraRef);
    composer.addPass(renderPass);

    if (typeof THREE.GTAOPass === "function") {
      const gtaoW = Math.max(1, Math.floor(w * dpr * cfg.gtaoScale));
      const gtaoH = Math.max(1, Math.floor(h * dpr * cfg.gtaoScale));
      gtaoPass = new THREE.GTAOPass(sceneRef, cameraRef, gtaoW, gtaoH);
      gtaoPass.output = THREE.GTAOPass.OUTPUT.Default;
      gtaoPass.blendIntensity = 0.85;
      gtaoPass.updateGtaoMaterial({
        radius: 1.65,
        distanceExponent: 1.5,
        thickness: 1.15,
        scale: 1.15,
        samples: cfg.gtaoSamples,
        distanceFallOff: 0.9,
        screenSpaceRadius: false
      });
      gtaoPass.updatePdMaterial({
        lumaPhi: 10,
        depthPhi: 2,
        normalPhi: 3,
        radius: 4,
        radiusExponent: 1,
        rings: 2,
        samples: 8
      });
      gtaoPass.enabled = cfg.gtaoEnabled;
      composer.addPass(gtaoPass);
    }

    if (typeof THREE.UnrealBloomPass === "function") {
      const bp = BLOOM_BY_PRESET[currentPreset] || BLOOM_BY_PRESET.day;
      bloomPass = new THREE.UnrealBloomPass(
        new THREE.Vector2(Math.max(1, Math.floor(w * 0.5)), Math.max(1, Math.floor(h * 0.5))),
        bp.strength,
        bp.radius,
        bp.threshold
      );
      bloomPass.enabled = cfg.bloomEnabled;
      composer.addPass(bloomPass);
    }

    if (typeof THREE.OutputPass === "function") {
      outputPass = new THREE.OutputPass();
      composer.addPass(outputPass);
    }

    if (typeof THREE.SMAAPass === "function") {
      smaaPass = new THREE.SMAAPass(
        Math.max(1, Math.floor(w * dpr)),
        Math.max(1, Math.floor(h * dpr))
      );
      smaaPass.enabled = cfg.smaaEnabled;
      composer.addPass(smaaPass);
    }
  }

  function init(ctx) {
    rendererRef = ctx.renderer;
    sceneRef = ctx.scene;
    cameraRef = ctx.camera;
    containerRef = ctx.container;
    currentQuality = (ctx.initialQuality && QUALITY_PRESETS[ctx.initialQuality]) ? ctx.initialQuality : "high";
    const cfg = QUALITY_PRESETS[currentQuality];
    const w = containerRef ? containerRef.clientWidth : window.innerWidth;
    const h = containerRef ? containerRef.clientHeight : window.innerHeight;

    if (window.EffectComposer && !THREE.EffectComposer) THREE.EffectComposer = window.EffectComposer;
    buildComposer(w, h, cfg);
    applySideEffects(cfg);
    return api;
  }

  function applySideEffects(cfg) {
    if (window.SCU_WATER && typeof window.SCU_WATER.setReflectorEnabled === "function") {
      window.SCU_WATER.setReflectorEnabled(cfg.reflectorEnabled);
    }
    if (window.SCU_LIGHTING && typeof window.SCU_LIGHTING.setMaxDynamicLamps === "function") {
      window.SCU_LIGHTING.setMaxDynamicLamps(cfg.maxDynamicLamps);
    }
  }

  function setQuality(q) {
    const key = QUALITY_PRESETS[q] ? q : "balanced";
    currentQuality = key;
    const cfg = QUALITY_PRESETS[key];
    if (rendererRef && containerRef) {
      const w = containerRef.clientWidth || window.innerWidth;
      const h = containerRef.clientHeight || window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, cfg.dprCap);
      rendererRef.setPixelRatio(dpr);
      rendererRef.setSize(w, h);
      if (composer) {
        composer.setPixelRatio(dpr);
        composer.setSize(w, h);
      }
      if (gtaoPass) {
        gtaoPass.enabled = cfg.gtaoEnabled;
        gtaoPass.setSize(Math.max(1, Math.floor(w * dpr * cfg.gtaoScale)), Math.max(1, Math.floor(h * dpr * cfg.gtaoScale)));
        gtaoPass.updateGtaoMaterial({ samples: cfg.gtaoSamples });
      }
      if (bloomPass) bloomPass.enabled = cfg.bloomEnabled;
      if (smaaPass) {
        smaaPass.enabled = cfg.smaaEnabled;
        smaaPass.setSize(Math.max(1, Math.floor(w * dpr)), Math.max(1, Math.floor(h * dpr)));
      }
    }
    applySideEffects(cfg);
    return cfg;
  }

  function onPresetChange(presetName) {
    currentPreset = presetName;
    if (bloomPass) {
      const bp = BLOOM_BY_PRESET[presetName] || BLOOM_BY_PRESET.day;
      bloomPass.strength = bp.strength;
      bloomPass.radius = bp.radius;
      bloomPass.threshold = bp.threshold;
    }
  }

  function resize(w, h) {
    if (!composer || !rendererRef) return;
    const cfg = QUALITY_PRESETS[currentQuality];
    const dpr = Math.min(window.devicePixelRatio || 1, cfg.dprCap);
    rendererRef.setPixelRatio(dpr);
    rendererRef.setSize(w, h);
    composer.setPixelRatio(dpr);
    composer.setSize(w, h);
    if (gtaoPass) {
      gtaoPass.setSize(Math.max(1, Math.floor(w * dpr * cfg.gtaoScale)), Math.max(1, Math.floor(h * dpr * cfg.gtaoScale)));
    }
    if (smaaPass) {
      smaaPass.setSize(Math.max(1, Math.floor(w * dpr)), Math.max(1, Math.floor(h * dpr)));
    }
  }

  function render() {
    if (composer) {
      composer.render();
    } else if (rendererRef && sceneRef && cameraRef) {
      rendererRef.render(sceneRef, cameraRef);
    }
  }

  const api = {
    init,
    setQuality,
    getQuality: () => currentQuality,
    getConfig: () => QUALITY_PRESETS[currentQuality],
    resize,
    render,
    onPresetChange
  };
  return api;
})();
