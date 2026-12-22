// Lighting, procedural sky dome (day/dusk/night + horizon glow + stars), fog, and water environment controller.
// Exposes window.SCU_LIGHTING = { init, setPreset, getPreset, update }.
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

  // Pre-allocated scratch Color / Vector3 objects to ensure zero per-frame allocations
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
    poolColor: new THREE.Color()
  };

  const state = {
    scene: null,
    renderer: null,
    infra: null,
    osmBuildingsGroup: null,
    heroesGroup: null,
    currentPreset: "day",
    skyMat: null,
    ambient: null,
    hemi: null,
    sun: null,
    fill: null,
    envMaps: { day: null, dusk: null, night: null },
    emissiveCache: [],
    transitioning: false,
    targetPreset: PRESETS.day
  };

  function makeSkyCubeEnv(topHex, midHex, horizHex, groundTop, groundBot, orbColor, orbAlpha) {
    const mk = fn => {
      const c = document.createElement("canvas");
      c.width = 64;
      c.height = 64;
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
        "  // Soft solar / lunar glow + subtle crisp disk",
        "  float mu = max(dot(d, normalize(sunDir)), 0.0001);",
        "  float wideGlow = pow(mu, 6.0) * 0.34 * sunStrength;",
        "  float tightGlow = pow(mu, 64.0) * 0.65 * sunStrength;",
        "  float disk = smoothstep(0.9986, 0.9994, mu) * 1.15 * sunStrength;",
        "  col += sunColor * (wideGlow + tightGlow + disk) * smoothstep(-0.08, 0.08, d.y);",
        "  // Subtle horizon band scatter",
        "  float band = pow(max(1.0 - min(abs(d.y), 1.0), 0.0001), 7.0) * 0.14;",
        "  col = mix(col, bottomColor, band);",
        "  // Procedural starfield for dusk / night",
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

    // Ensure scene background and fog objects exist before lerping
    state.scene.background = new THREE.Color(PRESETS.day.bgColor);
    state.scene.fog = new THREE.FogExp2(PRESETS.day.fogColor, PRESETS.day.fogDensity);

    // Balanced outdoor lighting rig
    state.ambient = new THREE.AmbientLight(PRESETS.day.ambientColor, PRESETS.day.ambientIntensity);
    state.scene.add(state.ambient);

    state.hemi = new THREE.HemisphereLight(PRESETS.day.hemiSky, PRESETS.day.hemiGround, PRESETS.day.hemiIntensity);
    state.scene.add(state.hemi);

    // Primary shadow-casting directional light (sun in day/dusk, moon in night)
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

    // Subtle non-shadow opposite fill light for crisp readability in shadow sides & night mode
    const fill = new THREE.DirectionalLight(PRESETS.day.fillColor, PRESETS.day.fillIntensity);
    fill.position.set(...PRESETS.day.fillPos);
    fill.castShadow = false;
    state.fill = fill;
    state.scene.add(fill);

    // Discover all emissive architectural/lantern materials once
    cacheEmissiveMaterials([
      state.heroesGroup,
      state.osmBuildingsGroup,
      state.infra && state.infra.hillsGroup,
      state.infra && state.infra.waterGroup
    ]);

    // Apply initial preset immediately with zero lerp flash
    applyPresetTargets("day", true);
    return api;
  }

  function applyWaterEnvMap(presetName) {
    const wm = state.infra && state.infra.waterMaterials;
    if (!wm) return;
    const env = state.envMaps[presetName] || state.envMaps.day;
    if (!env) return;
    [wm.lakeMat, wm.riverMat, wm.canalMat].forEach(mat => {
      if (mat && mat.envMap !== env) {
        mat.envMap = env;
      }
    });
  }

  function applyPresetTargets(name, instant) {
    const p = PRESETS[name];
    if (!p) return;
    state.currentPreset = name;
    state.targetPreset = p;

    targets.bgColor.setHex(p.bgColor);
    targets.fogColor.setHex(p.fogColor);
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
    targets.rimColor.setHex(p.water.rim.color);
    targets.poolColor.setHex(p.water.pool.color);

    applyWaterEnvMap(name);
    state.sun.shadow.bias = p.shadowBias;
    state.sun.shadow.normalBias = p.shadowNormalBias;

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
    applyPresetTargets(name, false);
  }

  function getPreset() {
    return state.currentPreset;
  }

  function lerpVal(a, b, t) {
    return a + (b - a) * t;
  }

  function stepTransition(t) {
    const p = state.targetPreset;
    const isSnap = t >= 0.999;

    if (state.scene.background && state.scene.background.isColor) {
      state.scene.background.lerp(targets.bgColor, t);
    }
    if (state.scene.fog) {
      state.scene.fog.color.lerp(targets.fogColor, t);
      state.scene.fog.density = isSnap ? p.fogDensity : lerpVal(state.scene.fog.density, p.fogDensity, t);
    }
    if (state.renderer) {
      state.renderer.toneMappingExposure = isSnap ? p.exposure : lerpVal(state.renderer.toneMappingExposure, p.exposure, t);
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

    // Gently modulate architectural emissive accents (lanterns, sconces, interior glass)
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

    // 1. Subtle sky star twinkle timer
    if (state.skyMat) {
      state.skyMat.uniforms.uTime.value = safeElapsed;
    }

    // 2. Smooth preset transition (snaps cleanly once converged)
    if (state.transitioning) {
      const alpha = 1.0 - Math.exp(-safeDt * 4.5);
      stepTransition(alpha);
      const distSq = state.sun.position.distanceToSquared(targets.sunPos);
      const expDiff = state.renderer ? Math.abs(state.renderer.toneMappingExposure - state.targetPreset.exposure) : 0;
      const ambDiff = Math.abs(state.ambient.intensity - state.targetPreset.ambientIntensity);
      if (distSq < 1.0 && expDiff < 0.002 && ambDiff < 0.002) {
        stepTransition(1.0);
        state.transitioning = false;
      }
    }

    // 3. Gentle continuous water ripple drift (zero allocations)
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
  }

  const api = { init, setPreset, getPreset, update };
  return api;
})();
