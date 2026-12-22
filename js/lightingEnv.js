// Lighting, procedural sky dome (day/dusk/night + horizon glow + stars), fog,
// orthogonal 4-season ecosystem controller (spring/summer/autumn/winter), and water environment.
// Exposes window.SCU_LIGHTING = { init, setPreset, getPreset, setSeason, getSeason, update }.
window.SCU_LIGHTING = (function () {
  const PRESETS = {
    day: {
      bgColor: 0xcce2f5,
      fogColor: 0xd4e5f4,
      fogDensity: 0.00016,
      exposure: 0.98,
      skyTop: 0x3a78ba,
      skyMid: 0x7eb4e0,
      skyBottom: 0xe4f0fa,
      sunColor: 0xfff6e8,
      sunDirColor: 0xfff5e0,
      sunStrength: 0.45,
      sunPos: [780, 1080, 620],
      sunIntensity: 0.96,
      shadowBias: -0.00032,
      shadowNormalBias: 0.08,
      fillColor: 0xbfd9f2,
      fillPos: [-720, 480, -680],
      fillIntensity: 0.26,
      hemiSky: 0xdbeeff,
      hemiGround: 0x8c9b82,
      hemiIntensity: 0.56,
      ambientColor: 0xf4f8fc,
      ambientIntensity: 0.26,
      starIntensity: 0.0,
      emissiveScale: 0.45,
      water: {
        lake: { color: 0x2d6e84, roughness: 0.28, metalness: 0.14, envMapIntensity: 0.58, normalScale: 0.055 },
        river: { color: 0x38798e, roughness: 0.30, metalness: 0.12, envMapIntensity: 0.52, normalScale: 0.065 },
        canal: { color: 0x357e9d, roughness: 0.26, metalness: 0.16, envMapIntensity: 0.65, normalScale: 0.050 },
        rim: { color: 0x857f74, roughness: 0.86 },
        pool: { color: 0x36b2c9, roughness: 0.24, metalness: 0.12 }
      }
    },
    dusk: {
      bgColor: 0xb98279,
      fogColor: 0xc88d76,
      fogDensity: 0.00028,
      exposure: 1.00,
      skyTop: 0x283466,
      skyMid: 0x8d5b7d,
      skyBottom: 0xf29a5e,
      sunColor: 0xffaa5c,
      sunDirColor: 0xffc680,
      sunStrength: 0.88,
      sunPos: [-1180, 265, 520],
      sunIntensity: 1.14,
      shadowBias: -0.00040,
      shadowNormalBias: 0.14,
      fillColor: 0x7274ad,
      fillPos: [920, 460, -600],
      fillIntensity: 0.36,
      hemiSky: 0x9f7ca6,
      hemiGround: 0x624d42,
      hemiIntensity: 0.52,
      ambientColor: 0x5c4d63,
      ambientIntensity: 0.24,
      starIntensity: 0.22,
      emissiveScale: 1.30,
      water: {
        lake: { color: 0x334c66, roughness: 0.26, metalness: 0.18, envMapIntensity: 0.72, normalScale: 0.060 },
        river: { color: 0x3c556e, roughness: 0.28, metalness: 0.15, envMapIntensity: 0.66, normalScale: 0.070 },
        canal: { color: 0x3e5974, roughness: 0.24, metalness: 0.20, envMapIntensity: 0.78, normalScale: 0.055 },
        rim: { color: 0x7c6f66, roughness: 0.86 },
        pool: { color: 0x348ea8, roughness: 0.24, metalness: 0.14 }
      }
    },
    night: {
      bgColor: 0x111d33,
      fogColor: 0x14223a,
      fogDensity: 0.00024,
      exposure: 0.84,
      skyTop: 0x070e1f,
      skyMid: 0x11203c,
      skyBottom: 0x243b61,
      sunColor: 0x8fb4e8,
      sunDirColor: 0xb8d4fa,
      sunStrength: 0.46,
      sunPos: [580, 780, -560],
      sunIntensity: 0.38,
      shadowBias: -0.00034,
      shadowNormalBias: 0.10,
      fillColor: 0x4b6a9e,
      fillPos: [-680, 420, 620],
      fillIntensity: 0.18,
      hemiSky: 0x34507d,
      hemiGround: 0x1e2838,
      hemiIntensity: 0.28,
      ambientColor: 0x223659,
      ambientIntensity: 0.18,
      starIntensity: 1.0,
      emissiveScale: 2.20,
      water: {
        lake: { color: 0x1b3c5e, roughness: 0.28, metalness: 0.16, envMapIntensity: 0.55, normalScale: 0.045 },
        river: { color: 0x204264, roughness: 0.30, metalness: 0.14, envMapIntensity: 0.50, normalScale: 0.052 },
        canal: { color: 0x214c74, roughness: 0.26, metalness: 0.18, envMapIntensity: 0.60, normalScale: 0.040 },
        rim: { color: 0x5c6473, roughness: 0.86 },
        pool: { color: 0x1f5f7a, roughness: 0.26, metalness: 0.14 }
      }
    }
  };

  const SEASONS = {
    spring: {
      groundColor: 0xadc996,
      parkColor: 0x76aa59,
      hillTint: 0xc2d8a8,
      exposureOffset: 0.0,
      fogDensityMult: 1.05,
      fogTint: 0xdfe9e8,
      fogTintMix: 0.12,
      waterTint: 0xb6dbe2,
      waterTintMix: 0.22,
      foliage: [0x4c8a42, 0x5ea04f, 0x3f7837, 0xebb2c5], // index 3 blooms sakura pink!
      ginkgo: [0x7eb050, 0x8fc05b],
      fallenOpacity: 0.0,
      lotus: {
        padVisible: true, padScale: 0.64, padColor: 0x9cd486,
        stemVisible: true, pinkVisible: false, whiteVisible: false,
        budVisible: true, podVisible: false, podColor: 0x7c9648,
        reedStalk: 0x6f9e52, reedPlume: 0xdccfb4
      },
      particles: {
        color: 0xf4b6ca, size: 2.5, opacity: 0.82, nightOpacity: 0.65,
        speedY: -3.8, driftX: 2.6, driftZ: 1.2
      }
    },
    summer: {
      groundColor: 0xffffff,
      parkColor: 0x628c4a,
      hillTint: 0xffffff,
      exposureOffset: 0.0,
      fogDensityMult: 1.0,
      fogTint: 0xd4e5f4,
      fogTintMix: 0.0,
      waterTint: 0xffffff,
      waterTintMix: 0.0,
      foliage: [0x336629, 0x3f7a31, 0x2b5723, 0x4f8a39],
      ginkgo: [0xc9a82b, 0xdfb834],
      fallenOpacity: 0.0,
      lotus: {
        padVisible: true, padScale: 1.0, padColor: 0xffffff,
        stemVisible: true, pinkVisible: true, whiteVisible: true,
        budVisible: true, podVisible: true, podColor: 0x7e8a42,
        reedStalk: 0x5c7f43, reedPlume: 0xd9cbb0
      },
      particles: {
        color: 0xf6de90, size: 2.1, opacity: 0.36, nightOpacity: 0.82,
        speedY: 1.1, driftX: 1.4, driftZ: 1.0
      }
    },
    autumn: {
      groundColor: 0xdcc492,
      parkColor: 0x8f8a4c,
      hillTint: 0xd6c08c,
      exposureOffset: 0.01,
      fogDensityMult: 1.12,
      fogTint: 0xe3cfb2,
      fogTintMix: 0.16,
      waterTint: 0x9eb6be,
      waterTintMix: 0.18,
      foliage: [0x8c7a38, 0xb87638, 0x6f7332, 0xc9933a],
      ginkgo: [0xe0b228, 0xefc63c],
      fallenOpacity: 0.90,
      lotus: {
        padVisible: true, padScale: 0.88, padColor: 0xc2b06a,
        stemVisible: true, pinkVisible: false, whiteVisible: false,
        budVisible: false, podVisible: true, podColor: 0x8a6d36,
        reedStalk: 0x94824a, reedPlume: 0xdcc89b
      },
      particles: {
        color: 0xebb836, size: 2.8, opacity: 0.86, nightOpacity: 0.65,
        speedY: -4.4, driftX: 2.9, driftZ: -1.3
      }
    },
    winter: {
      groundColor: 0xd8dfe8,
      parkColor: 0xbcc7d4,
      hillTint: 0xbec8d6,
      exposureOffset: -0.04,
      fogDensityMult: 1.32,
      fogTint: 0xd3dce8,
      fogTintMix: 0.24,
      waterTint: 0x8ea6bd,
      waterTintMix: 0.28,
      foliage: [0x8d9e9b, 0x9eb0b0, 0x738485, 0xc4cfd9],
      ginkgo: [0xadb6be, 0xbcc4cc],
      fallenOpacity: 0.0,
      lotus: {
        padVisible: false, padScale: 0.5, padColor: 0x6f685a,
        stemVisible: true, pinkVisible: false, whiteVisible: false,
        budVisible: false, podVisible: true, podColor: 0x5c4c3c,
        reedStalk: 0x8d8676, reedPlume: 0xcbc7bc
      },
      particles: {
        color: 0xf0f5fb, size: 2.4, opacity: 0.88, nightOpacity: 0.78,
        speedY: -6.2, driftX: 1.6, driftZ: 1.2
      }
    }
  };

  // Pre-allocated scratch Color / Vector3 / Object3D objects (zero per-frame allocations)
  const targets = {
    bgColor: new THREE.Color(),
    fogColor: new THREE.Color(),
    skyTop: new THREE.Color(),
    skyMid: new THREE.Color(),
    skyBottom: new THREE.Color(),
    sunColor: new THREE.Color(),
    sunDirColor: new THREE.Color(),
    sunPos: new THREE.Vector3(),
    sunDir: new THREE.Vector3(),
    fillColor: new THREE.Color(),
    fillPos: new THREE.Vector3(),
    hemiSky: new THREE.Color(),
    hemiGround: new THREE.Color(),
    ambientColor: new THREE.Color(),
    lakeColor: new THREE.Color(),
    riverColor: new THREE.Color(),
    canalColor: new THREE.Color(),
    rimColor: new THREE.Color(),
    poolColor: new THREE.Color(),
    seasonTint: new THREE.Color(),
    groundColor: new THREE.Color(),
    parkColor: new THREE.Color(),
    hillTint: new THREE.Color(),
    padColor: new THREE.Color(),
    podColor: new THREE.Color(),
    reedStalk: new THREE.Color(),
    reedPlume: new THREE.Color(),
    particleColor: new THREE.Color(),
    leafTargets: [
      new THREE.Color(), new THREE.Color(), new THREE.Color(),
      new THREE.Color(), new THREE.Color(), new THREE.Color()
    ]
  };
  const instDummy = new THREE.Object3D();

  const state = {
    scene: null,
    renderer: null,
    infra: null,
    osmBuildingsGroup: null,
    heroesGroup: null,
    currentPreset: "day",
    currentSeason: "summer",
    skyMat: null,
    ambient: null,
    hemi: null,
    sun: null,
    fill: null,
    envMaps: { day: null, dusk: null, night: null },
    baseGroundTex: null,
    snowGroundTex: null,
    emissiveCache: [],
    transitioning: false,
    targetPreset: PRESETS.day,
    targetSeason: SEASONS.summer,
    curPadScale: 1.0,
    targetExposure: PRESETS.day.exposure,
    targetFogDensity: PRESETS.day.fogDensity,
    targetParticleOpacity: SEASONS.summer.particles.opacity
  };

  function makeSnowGroundTex() {
    const sz = 256;
    const c = document.createElement("canvas");
    c.width = sz; c.height = sz;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#cfd7e0";
    ctx.fillRect(0, 0, sz, sz);
    let seed = 4243;
    const rand = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
    for (let i = 0; i < 2400; i++) {
      const gx = rand() * sz, gy = rand() * sz;
      const r = 1 + rand() * 6;
      ctx.fillStyle = rand() > 0.45 ? "rgba(232,238,245,0.22)" : "rgba(170,182,196,0.18)";
      ctx.fillRect(gx, gy, r, r);
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(28, 24);
    t.anisotropy = 4;
    t.encoding = THREE.sRGBEncoding;
    return t;
  }

  function makeSkyCubeEnv(topHex, midHex, horizHex, groundTop, groundBot, orbColor, orbAlpha) {
    const mk = fn => {
      const c = document.createElement("canvas");
      c.width = 64; c.height = 64;
      fn(c.getContext("2d"));
      return c;
    };
    const side = withOrb => mk(ctx => {
      const g = ctx.createLinearGradient(0, 0, 0, 64);
      g.addColorStop(0.0, topHex);
      g.addColorStop(0.32, midHex);
      g.addColorStop(0.50, horizHex);
      g.addColorStop(0.58, groundTop);
      g.addColorStop(1.0, groundBot);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 64, 64);
      if (withOrb && orbAlpha > 0) {
        const rg = ctx.createRadialGradient(32, 26, 2, 32, 26, 26);
        rg.addColorStop(0, orbColor);
        rg.addColorStop(1, "rgba(0,0,0,0)");
        ctx.save();
        ctx.globalAlpha = orbAlpha;
        ctx.fillStyle = rg;
        ctx.fillRect(0, 0, 64, 64);
        ctx.restore();
      }
    });
    const cube = new THREE.CubeTexture([
      side(false), side(true),
      mk(ctx => { ctx.fillStyle = topHex; ctx.fillRect(0, 0, 64, 64); }),
      mk(ctx => { ctx.fillStyle = groundBot; ctx.fillRect(0, 0, 64, 64); }),
      side(false), side(true)
    ]);
    cube.needsUpdate = true;
    return cube;
  }

  function cacheEmissiveMaterials(groups) {
    const seen = new Set();
    const list = [];
    for (let i = 0; i < groups.length; i++) {
      const grp = groups[i];
      if (!grp) continue;
      grp.traverse(obj => {
        if (!obj.isMesh || !obj.material) return;
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (let m = 0; m < mats.length; m++) {
          const mat = mats[m];
          if (!mat || seen.has(mat) || !mat.emissive) continue;
          const sum = mat.emissive.r + mat.emissive.g + mat.emissive.b;
          if (sum > 0.01) {
            seen.add(mat);
            list.push({
              mat: mat,
              base: typeof mat.emissiveIntensity === "number" ? mat.emissiveIntensity : 1.0
            });
          }
        }
      });
    }
    state.emissiveCache = list;
  }

  function init(ctx) {
    state.scene = ctx.scene;
    state.renderer = ctx.renderer;
    state.infra = ctx.infra;
    state.osmBuildingsGroup = ctx.osmBuildingsGroup;
    state.heroesGroup = ctx.heroesGroup;

    // Cache ground map & pre-build subtle winter snow ground texture
    if (state.infra && state.infra.seasonalAssets && state.infra.seasonalAssets.groundMat) {
      state.baseGroundTex = state.infra.seasonalAssets.groundMat.map;
      state.snowGroundTex = makeSnowGroundTex();
    }

    // Build preset sky cube environments (reuse SHARED_SKY_ENV for day)
    state.envMaps.day = (window.SCU_UTILS && window.SCU_UTILS.SHARED_SKY_ENV) || makeSkyCubeEnv(
      "#3470a8", "#8ec0e6", "#e4f0fa", "#7b8a72", "#414e48", "#fff5df", 0.9
    );
    state.envMaps.dusk = makeSkyCubeEnv(
      "#283466", "#9a5d7f", "#f29a5e", "#5b4844", "#2f262c", "#ffd28a", 0.55
    );
    state.envMaps.night = makeSkyCubeEnv(
      "#091224", "#152645", "#294169", "#182130", "#0e1522", "#a8c6f2", 0.32
    );

    // Procedural Sky Dome with 3-stop gradient, solar/lunar glow, horizon haze, and twinkling stars
    const skyGeo = new THREE.SphereGeometry(4200, 40, 24);
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        topColor: { value: new THREE.Color(PRESETS.day.skyTop) },
        midColor: { value: new THREE.Color(PRESETS.day.skyMid) },
        bottomColor: { value: new THREE.Color(PRESETS.day.skyBottom) },
        sunDir: { value: new THREE.Vector3(...PRESETS.day.sunPos).normalize() },
        sunColor: { value: new THREE.Color(PRESETS.day.sunDirColor) },
        sunStrength: { value: PRESETS.day.sunStrength },
        starIntensity: { value: PRESETS.day.starIntensity },
        uTime: { value: 0.0 }
      },
      vertexShader: [
        "varying vec3 vDir;",
        "void main() {",
        "  vec4 wp = modelMatrix * vec4(position, 1.0);",
        "  vDir = normalize(wp.xyz);",
        "  gl_Position = projectionMatrix * viewMatrix * wp;",
        "}"
      ].join("\n"),
      fragmentShader: [
        "uniform vec3 topColor;",
        "uniform vec3 midColor;",
        "uniform vec3 bottomColor;",
        "uniform vec3 sunDir;",
        "uniform vec3 sunColor;",
        "uniform float sunStrength;",
        "uniform float starIntensity;",
        "uniform float uTime;",
        "varying vec3 vDir;",
        "float hash21(vec2 p) {",
        "  p = fract(p * vec2(123.34, 456.21));",
        "  p += dot(p, p + 45.32);",
        "  return fract(p.x * p.y);",
        "}",
        "void main() {",
        "  vec3 d = normalize(vDir);",
        "  float h = max(d.y, 0.0);",
        "  float t1 = smoothstep(0.0, 0.28, h);",
        "  float t2 = pow(max(smoothstep(0.18, 1.0, h), 0.0001), 0.78);",
        "  vec3 col = mix(bottomColor, midColor, t1);",
        "  col = mix(col, topColor, t2);",
        "  float mu = max(dot(d, normalize(sunDir)), 0.0001);",
        "  float wideGlow = pow(mu, 6.0) * 0.34 * sunStrength;",
        "  float tightGlow = pow(mu, 64.0) * 0.65 * sunStrength;",
        "  float disk = smoothstep(0.9986, 0.9994, mu) * 1.15 * sunStrength;",
        "  col += sunColor * (wideGlow + tightGlow + disk) * smoothstep(-0.08, 0.08, d.y);",
        "  float band = pow(max(1.0 - min(abs(d.y), 1.0), 0.0001), 7.0) * 0.14;",
        "  col = mix(col, bottomColor, band);",
        "  if (starIntensity > 0.01 && d.y > 0.05) {",
        "    vec2 gridUv = d.xz / (d.y + 0.35) * 42.0;",
        "    vec2 id = floor(gridUv);",
        "    vec2 gv = fract(gridUv) - 0.5;",
        "    float rnd = hash21(id);",
        "    if (rnd > 0.935) {",
        "      vec2 jitter = vec2(hash21(id + 1.7), hash21(id + 3.1)) - 0.5;",
        "      float dist = length(gv - jitter * 0.55);",
        "      float twinkle = 0.65 + 0.35 * sin(uTime * (1.2 + rnd * 2.5) + rnd * 40.0);",
        "      float star = smoothstep(0.11, 0.015, dist) * twinkle;",
        "      float vis = smoothstep(0.05, 0.28, d.y) * starIntensity;",
        "      col += vec3(0.88, 0.93, 1.0) * star * vis * 0.9;",
        "    }",
        "  }",
        "  gl_FragColor = vec4(col, 1.0);",
        "}"
      ].join("\n")
    });
    const skyMesh = new THREE.Mesh(skyGeo, skyMat);
    skyMesh.renderOrder = -1;
    state.skyMat = skyMat;
    state.scene.add(skyMesh);

    state.scene.background = new THREE.Color(PRESETS.day.bgColor);
    state.scene.fog = new THREE.FogExp2(PRESETS.day.fogColor, PRESETS.day.fogDensity);

    state.ambient = new THREE.AmbientLight(PRESETS.day.ambientColor, PRESETS.day.ambientIntensity);
    state.scene.add(state.ambient);

    state.hemi = new THREE.HemisphereLight(PRESETS.day.hemiSky, PRESETS.day.hemiGround, PRESETS.day.hemiIntensity);
    state.scene.add(state.hemi);

    const sun = new THREE.DirectionalLight(PRESETS.day.sunColor, PRESETS.day.sunIntensity);
    sun.position.set(...PRESETS.day.sunPos);
    sun.castShadow = true;
    sun.shadow.mapSize.set(4096, 4096);
    sun.shadow.camera.near = 100;
    sun.shadow.camera.far = 3600;
    sun.shadow.bias = PRESETS.day.shadowBias;
    sun.shadow.normalBias = PRESETS.day.shadowNormalBias;
    sun.shadow.radius = 2.2;
    Object.assign(sun.shadow.camera, { left: -1400, right: 1400, top: 1200, bottom: -1200 });
    sun.shadow.camera.updateProjectionMatrix();
    state.sun = sun;
    state.scene.add(sun);

    const fill = new THREE.DirectionalLight(PRESETS.day.fillColor, PRESETS.day.fillIntensity);
    fill.position.set(...PRESETS.day.fillPos);
    fill.castShadow = false;
    state.fill = fill;
    state.scene.add(fill);

    cacheEmissiveMaterials([
      state.heroesGroup,
      state.osmBuildingsGroup,
      state.infra && state.infra.hillsGroup,
      state.infra && state.infra.waterGroup
    ]);

    recomputeTargets(true);
    return api;
  }

  function applyWaterEnvMap(presetName) {
    const wm = state.infra && state.infra.waterMaterials;
    if (!wm) return;
    const env = state.envMaps[presetName] || state.envMaps.day;
    if (!env) return;
    [wm.lakeMat, wm.riverMat, wm.canalMat].forEach(mat => {
      if (mat && mat.envMap !== env) mat.envMap = env;
    });
  }

  function updateLotusPadScales(lotus, scale) {
    if (!lotus || !lotus.padIm || !lotus.padItems) return;
    const items = lotus.padItems;
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      instDummy.position.set(it.x, it.y, it.z);
      instDummy.rotation.set(0, it.yaw, 0);
      instDummy.scale.set(it.r * scale, 1, it.r * scale);
      instDummy.updateMatrix();
      lotus.padIm.setMatrixAt(i, instDummy.matrix);
    }
    lotus.padIm.instanceMatrix.needsUpdate = true;
  }

  function recomputeTargets(instant) {
    const p = PRESETS[state.currentPreset];
    const s = SEASONS[state.currentSeason];
    if (!p || !s) return;
    state.targetPreset = p;
    state.targetSeason = s;

    // Lighting + subtle seasonal fog/water harmony (orthogonal composition)
    targets.bgColor.setHex(p.bgColor);
    targets.fogColor.setHex(p.fogColor);
    if (s.fogTintMix > 0 && state.currentPreset !== "night") {
      targets.seasonTint.setHex(s.fogTint);
      targets.fogColor.lerp(targets.seasonTint, s.fogTintMix);
      targets.bgColor.lerp(targets.seasonTint, s.fogTintMix * 0.65);
    }
    state.targetFogDensity = p.fogDensity * s.fogDensityMult;
    state.targetExposure = state.currentPreset === "day" ? (p.exposure + s.exposureOffset) : p.exposure;

    targets.skyTop.setHex(p.skyTop);
    targets.skyMid.setHex(p.skyMid);
    targets.skyBottom.setHex(p.skyBottom);
    targets.sunColor.setHex(p.sunColor);
    targets.sunDirColor.setHex(p.sunDirColor);
    targets.sunPos.set(p.sunPos[0], p.sunPos[1], p.sunPos[2]);
    targets.sunDir.copy(targets.sunPos).normalize();
    targets.fillColor.setHex(p.fillColor);
    targets.fillPos.set(p.fillPos[0], p.fillPos[1], p.fillPos[2]);
    targets.hemiSky.setHex(p.hemiSky);
    targets.hemiGround.setHex(p.hemiGround);
    targets.ambientColor.setHex(p.ambientColor);

    targets.lakeColor.setHex(p.water.lake.color);
    targets.riverColor.setHex(p.water.river.color);
    targets.canalColor.setHex(p.water.canal.color);
    if (s.waterTintMix > 0) {
      targets.seasonTint.setHex(s.waterTint);
      targets.lakeColor.lerp(targets.seasonTint, s.waterTintMix);
      targets.riverColor.lerp(targets.seasonTint, s.waterTintMix);
      targets.canalColor.lerp(targets.seasonTint, s.waterTintMix);
    }
    targets.rimColor.setHex(p.water.rim.color);
    targets.poolColor.setHex(p.water.pool.color);

    // Season flora & ground targets
    targets.groundColor.setHex(s.groundColor);
    targets.parkColor.setHex(s.parkColor);
    targets.hillTint.setHex(s.hillTint);
    targets.padColor.setHex(s.lotus.padColor);
    targets.podColor.setHex(s.lotus.podColor);
    targets.reedStalk.setHex(s.lotus.reedStalk);
    targets.reedPlume.setHex(s.lotus.reedPlume);
    targets.particleColor.setHex(s.particles.color);
    state.targetParticleOpacity = state.currentPreset === "night" ? s.particles.nightOpacity : s.particles.opacity;
    for (let i = 0; i < 4; i++) targets.leafTargets[i].setHex(s.foliage[i]);
    for (let i = 0; i < 2; i++) targets.leafTargets[4 + i].setHex(s.ginkgo[i]);

    // Ground texture swap (winter uses clean subtle snow texture, others use grassTex)
    const sa = state.infra && state.infra.seasonalAssets;
    if (sa && sa.groundMat && state.baseGroundTex && state.snowGroundTex) {
      const wantTex = state.currentSeason === "winter" ? state.snowGroundTex : state.baseGroundTex;
      if (sa.groundMat.map !== wantTex) sa.groundMat.map = wantTex;
    }

    // Immediate discrete visibility toggles for lotus parts
    if (sa && sa.lotus) {
      sa.lotus.padIm.visible = s.lotus.padVisible;
      sa.lotus.stemIm.visible = s.lotus.stemVisible;
      sa.lotus.pinkIm.visible = s.lotus.pinkVisible;
      sa.lotus.whiteIm.visible = s.lotus.whiteVisible;
      sa.lotus.budIm.visible = s.lotus.budVisible;
      sa.lotus.podIm.visible = s.lotus.podVisible;
    }
    if (sa && sa.fallenLeaves && s.fallenOpacity > 0.01) {
      sa.fallenLeaves.mesh.visible = true;
    }

    applyWaterEnvMap(state.currentPreset);
    if (state.sun) {
      state.sun.shadow.bias = p.shadowBias;
      state.sun.shadow.normalBias = p.shadowNormalBias;
    }

    if (instant) {
      stepTransition(1.0);
      state.transitioning = false;
    } else {
      state.transitioning = true;
    }
  }

  function setPreset(name) {
    if (!state.scene) return;
    if (name !== "day" && name !== "dusk" && name !== "night") return;
    state.currentPreset = name;
    recomputeTargets(false);
  }

  function getPreset() {
    return state.currentPreset;
  }

  function setSeason(name) {
    if (!state.scene) return;
    if (name !== "spring" && name !== "summer" && name !== "autumn" && name !== "winter") return;
    state.currentSeason = name;
    recomputeTargets(false);
  }

  function getSeason() {
    return state.currentSeason;
  }

  function lerpVal(a, b, t) {
    return a + (b - a) * t;
  }

  function stepTransition(t) {
    const p = state.targetPreset;
    const s = state.targetSeason;
    const isSnap = t >= 0.999;

    if (state.scene.background && state.scene.background.isColor) {
      state.scene.background.lerp(targets.bgColor, t);
    }
    if (state.scene.fog) {
      state.scene.fog.color.lerp(targets.fogColor, t);
      state.scene.fog.density = isSnap ? state.targetFogDensity : lerpVal(state.scene.fog.density, state.targetFogDensity, t);
    }
    if (state.renderer) {
      state.renderer.toneMappingExposure = isSnap ? state.targetExposure : lerpVal(state.renderer.toneMappingExposure, state.targetExposure, t);
    }

    if (state.skyMat) {
      const u = state.skyMat.uniforms;
      u.topColor.value.lerp(targets.skyTop, t);
      u.midColor.value.lerp(targets.skyMid, t);
      u.bottomColor.value.lerp(targets.skyBottom, t);
      u.sunColor.value.lerp(targets.sunDirColor, t);
      u.sunDir.value.lerp(targets.sunDir, t).normalize();
      u.sunStrength.value = isSnap ? p.sunStrength : lerpVal(u.sunStrength.value, p.sunStrength, t);
      u.starIntensity.value = isSnap ? p.starIntensity : lerpVal(u.starIntensity.value, p.starIntensity, t);
    }

    if (state.sun) {
      state.sun.color.lerp(targets.sunColor, t);
      state.sun.position.lerp(targets.sunPos, t);
      state.sun.intensity = isSnap ? p.sunIntensity : lerpVal(state.sun.intensity, p.sunIntensity, t);
    }
    if (state.fill) {
      state.fill.color.lerp(targets.fillColor, t);
      state.fill.position.lerp(targets.fillPos, t);
      state.fill.intensity = isSnap ? p.fillIntensity : lerpVal(state.fill.intensity, p.fillIntensity, t);
    }
    if (state.hemi) {
      state.hemi.color.lerp(targets.hemiSky, t);
      state.hemi.groundColor.lerp(targets.hemiGround, t);
      state.hemi.intensity = isSnap ? p.hemiIntensity : lerpVal(state.hemi.intensity, p.hemiIntensity, t);
    }
    if (state.ambient) {
      state.ambient.color.lerp(targets.ambientColor, t);
      state.ambient.intensity = isSnap ? p.ambientIntensity : lerpVal(state.ambient.intensity, p.ambientIntensity, t);
    }

    const wm = state.infra && state.infra.waterMaterials;
    if (wm) {
      const syncWater = (mat, targetCol, spec) => {
        if (!mat) return;
        mat.color.lerp(targetCol, t);
        mat.roughness = isSnap ? spec.roughness : lerpVal(mat.roughness, spec.roughness, t);
        if (typeof spec.metalness === "number") {
          mat.metalness = isSnap ? spec.metalness : lerpVal(mat.metalness, spec.metalness, t);
        }
        if (typeof spec.envMapIntensity === "number") {
          mat.envMapIntensity = isSnap ? spec.envMapIntensity : lerpVal(mat.envMapIntensity, spec.envMapIntensity, t);
        }
        if (mat.normalScale && typeof spec.normalScale === "number") {
          const ns = isSnap ? spec.normalScale : lerpVal(mat.normalScale.x, spec.normalScale, t);
          mat.normalScale.set(ns, ns);
        }
      };
      syncWater(wm.lakeMat, targets.lakeColor, p.water.lake);
      syncWater(wm.riverMat, targets.riverColor, p.water.river);
      syncWater(wm.canalMat, targets.canalColor, p.water.canal);
      syncWater(wm.rimMat, targets.rimColor, p.water.rim);
      syncWater(wm.poolMat, targets.poolColor, p.water.pool);
    }

    // Seasonal ground, park, hill, foliage, lotus, fallen leaves, and particle styling
    const sa = state.infra && state.infra.seasonalAssets;
    if (sa) {
      if (sa.groundMat) sa.groundMat.color.lerp(targets.groundColor, t);
      if (sa.parkMat) sa.parkMat.color.lerp(targets.parkColor, t);
      if (sa.hillMat) sa.hillMat.color.lerp(targets.hillTint, t);
      if (sa.leafMats) {
        for (let i = 0; i < sa.leafMats.length; i++) {
          const lm = sa.leafMats[i];
          if (lm && lm.mat && targets.leafTargets[lm.idx]) {
            lm.mat.color.lerp(targets.leafTargets[lm.idx], t);
          }
        }
      }
      if (sa.lotus) {
        sa.lotus.padMat.color.lerp(targets.padColor, t);
        sa.lotus.podMat.color.lerp(targets.podColor, t);
        if (Math.abs(state.curPadScale - s.lotus.padScale) > 0.006 || isSnap) {
          state.curPadScale = isSnap ? s.lotus.padScale : lerpVal(state.curPadScale, s.lotus.padScale, t);
          updateLotusPadScales(sa.lotus, state.curPadScale);
        }
      }
      if (sa.reeds) {
        sa.reeds.stalkMat.color.lerp(targets.reedStalk, t);
        sa.reeds.plumeMat.color.lerp(targets.reedPlume, t);
      }
      if (sa.fallenLeaves) {
        const nextOp = isSnap ? s.fallenOpacity : lerpVal(sa.fallenLeaves.mat.opacity, s.fallenOpacity, t);
        sa.fallenLeaves.mat.opacity = nextOp;
        if (isSnap && s.fallenOpacity <= 0.01) sa.fallenLeaves.mesh.visible = false;
      }
      if (sa.particles) {
        sa.particles.mat.color.lerp(targets.particleColor, t);
        sa.particles.mat.size = isSnap ? s.particles.size : lerpVal(sa.particles.mat.size, s.particles.size, t);
        sa.particles.mat.opacity = isSnap ? state.targetParticleOpacity : lerpVal(sa.particles.mat.opacity, state.targetParticleOpacity, t);
      }
    }

    const cache = state.emissiveCache;
    for (let i = 0; i < cache.length; i++) {
      const item = cache[i];
      const goal = Math.min(2.2, item.base * p.emissiveScale);
      item.mat.emissiveIntensity = isSnap ? goal : lerpVal(item.mat.emissiveIntensity, goal, t);
    }
  }

  function update(dt, elapsed) {
    if (!state.scene) return;
    const safeDt = dt > 0 && dt < 0.2 ? dt : 0.016;
    const safeElapsed = elapsed || 0;

    if (state.skyMat) state.skyMat.uniforms.uTime.value = safeElapsed;

    if (state.transitioning) {
      const alpha = 1.0 - Math.exp(-safeDt * 4.5);
      stepTransition(alpha);
      const distSq = state.sun.position.distanceToSquared(targets.sunPos);
      const expDiff = state.renderer ? Math.abs(state.renderer.toneMappingExposure - state.targetExposure) : 0;
      const ambDiff = Math.abs(state.ambient.intensity - state.targetPreset.ambientIntensity);
      const padDiff = Math.abs(state.curPadScale - state.targetSeason.lotus.padScale);
      if (distSq < 1.0 && expDiff < 0.002 && ambDiff < 0.002 && padDiff < 0.01) {
        stepTransition(1.0);
        state.transitioning = false;
      }
    }

    // Calm water ripple drift (zero allocations)
    const wm = state.infra && state.infra.waterMaterials;
    if (wm) {
      if (wm.lakeMat && wm.lakeMat.normalMap) {
        wm.lakeMat.normalMap.offset.x = (safeElapsed * 0.008) % 1;
        wm.lakeMat.normalMap.offset.y = (safeElapsed * 0.005) % 1;
      }
      if (wm.riverMat && wm.riverMat.normalMap) {
        wm.riverMat.normalMap.offset.x = (safeElapsed * 0.012) % 1;
        wm.riverMat.normalMap.offset.y = (-safeElapsed * 0.009) % 1;
      }
      if (wm.canalMat && wm.canalMat.normalMap) {
        wm.canalMat.normalMap.offset.x = (-safeElapsed * 0.007) % 1;
        wm.canalMat.normalMap.offset.y = (safeElapsed * 0.008) % 1;
      }
    }

    const sa = state.infra && state.infra.seasonalAssets;
    if (sa) {
      // Soaring egrets circling smoothly above Mingyuan Lake & 不高山
      const egrets = sa.egrets;
      if (egrets) {
        for (let i = 0; i < egrets.length; i++) {
          const e = egrets[i];
          const ang = e.phase + safeElapsed * e.speed;
          const x = e.cx + Math.cos(ang) * e.rx;
          const z = e.cz + Math.sin(ang) * e.rz;
          const dx = -Math.sin(ang) * e.rx;
          const dz = Math.cos(ang) * e.rz;
          e.group.position.set(x, e.baseY + Math.sin(safeElapsed * 0.9 + e.phase) * 2.2, z);
          e.group.rotation.y = Math.atan2(dx, dz);
          e.group.rotation.z = -0.14; // gentle inward bank
          const flap = Math.sin(safeElapsed * e.flapSpeed + e.phase * 2.0) * 0.42;
          e.leftWing.rotation.z = flap;
          e.rightWing.rotation.z = -flap;
        }
      }

      // Ambient falling seasonal particles (in-place Float32Array update, zero allocations)
      const pt = sa.particles;
      if (pt && pt.points && pt.positions) {
        const sp = state.targetSeason.particles;
        const pos = pt.positions;
        const seeds = pt.seeds;
        const count = pt.count;
        for (let i = 0; i < count; i++) {
          const i3 = i * 3;
          const spd = seeds[i3];
          const ph = seeds[i3 + 1];
          const sw = seeds[i3 + 2];
          let x = pos[i3] + (sp.driftX * spd + Math.sin(safeElapsed * 0.8 + ph) * sw * 2.2) * safeDt;
          let y = pos[i3 + 1] + (sp.speedY * spd) * safeDt;
          let z = pos[i3 + 2] + (sp.driftZ * spd + Math.cos(safeElapsed * 0.7 + ph) * sw * 2.2) * safeDt;
          if (y < 1.5) y = 86.0;
          else if (y > 88.0) y = 2.0;
          if (x < -760) x += 1320;
          else if (x > 560) x -= 1320;
          if (z < -480) z += 860;
          else if (z > 380) z -= 860;
          pos[i3] = x;
          pos[i3 + 1] = y;
          pos[i3 + 2] = z;
        }
        pt.points.geometry.attributes.position.needsUpdate = true;
      }
    }
  }

  const api = { init, setPreset, getPreset, setSeason, getSeason, update };
  return api;
})();
