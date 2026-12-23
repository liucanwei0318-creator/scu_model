// Physical lighting, astronomical solar declination (30.559°N Chengdu),
// Rayleigh-Mie atmospheric scattering sky dome (logDepthBuf compatible),
// 3D aerodynamic tumbling InstancedMesh particles, winter rooftop snow & crown thinning,
// 6 real warm-gold night PointLights, and smooth orthogonal 4-season x 3-preset controller.
// Exposes window.SCU_LIGHTING = { init, setPreset, getPreset, setSeason, getSeason, getSnowCover, getSynergyStats, requestShadowUpdate, update }.
window.SCU_LIGHTING = (function () {
  const LAT_RAD = 30.559 * Math.PI / 180;
  const DEG = Math.PI / 180;

  // Shared physical snow uniforms injected into opaque MeshStandardMaterials via onBeforeCompile
  const snowUniforms = {
    uSnowCover: { value: 0.0 },
    uSnowTime: { value: 0.0 },
    uWindTime: { value: 0.0 },
    uWindStrength: { value: 1.0 }
  };

  function injectGinkgoSprayShader(ginkgo) {
    if (!ginkgo || !ginkgo.sprayMat) return;
    const mat = ginkgo.sprayMat;
    if (mat.userData && mat.userData.__scuGinkgoPatched) return;
    mat.userData = mat.userData || {};
    mat.userData.__scuGinkgoPatched = true;
    mat.userData.__scuSnowPatched = true; // Prevent generic snow shader from overwriting custom wind+snow shader
    mat.onBeforeCompile = function (shader) {
      shader.uniforms.uWindTime = snowUniforms.uWindTime;
      shader.uniforms.uWindStrength = snowUniforms.uWindStrength;
      shader.uniforms.uSnowCover = snowUniforms.uSnowCover;
      shader.vertexShader = shader.vertexShader
        .replace(
          "#include <common>",
          [
            "#include <common>",
            "uniform float uWindTime;",
            "uniform float uWindStrength;",
            "varying vec3 vGkWorldNormal;"
          ].join("\n")
        )
        .replace(
          "#include <begin_vertex>",
          [
            "#include <begin_vertex>",
            "vec4 gkWpBase = vec4(transformed, 1.0);",
            "vec3 gkWn = objectNormal;",
            "#ifdef USE_INSTANCING",
            "  gkWpBase = instanceMatrix * gkWpBase;",
            "  gkWn = mat3(instanceMatrix) * gkWn;",
            "#endif",
            "gkWpBase = modelMatrix * gkWpBase;",
            "gkWn = mat3(modelMatrix) * gkWn;",
            "float gkNl = length(gkWn);",
            "vGkWorldNormal = gkNl > 0.0001 ? gkWn / gkNl : vec3(0.0, 1.0, 0.0);",
            "float gkFlex = clamp(transformed.y + 0.35, 0.0, 1.6);",
            "float gkLow = sin(uWindTime * 1.45 + gkWpBase.x * 0.14 + gkWpBase.z * 0.12);",
            "float gkHigh = sin(uWindTime * 3.8 + gkWpBase.x * 0.55 - gkWpBase.z * 0.42);",
            "float gkAmp = (gkLow * 0.12 + gkHigh * 0.035) * uWindStrength * gkFlex;",
            "transformed.x += gkAmp;",
            "transformed.z += gkAmp * 0.68;"
          ].join("\n")
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          "#include <common>",
          "#include <common>\nuniform float uSnowCover;\nvarying vec3 vGkWorldNormal;"
        )
        .replace(
          "#include <color_fragment>",
          [
            "#include <color_fragment>",
            "if (uSnowCover > 0.005) {",
            "  float gkUp = smoothstep(0.45, 0.88, normalize(vGkWorldNormal).y);",
            "  float gkSnow = clamp(uSnowCover * gkUp * 0.85, 0.0, 0.88);",
            "  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.90, 0.94, 0.98), gkSnow);",
            "}"
          ].join("\n")
        );
    };
    mat.customProgramCacheKey = () => "scu_ginkgo_spray_v1";
    mat.needsUpdate = true;
  }

  // Spatial height grid (160 x 120 covering x:[-1100,900], z:[-850,650]) for particle surface collisions
  const HGRID_W = 160;
  const HGRID_H = 120;
  const HGRID_X0 = -1100;
  const HGRID_Z0 = -850;
  const HGRID_DX = 2000 / HGRID_W;
  const HGRID_DZ = 1500 / HGRID_H;
  const heightGrid = new Float32Array(HGRID_W * HGRID_H);

  function stampBoxHeight(cx, cz, hw, hd, h) {
    const ix0 = Math.max(0, Math.floor((cx - hw - HGRID_X0) / HGRID_DX));
    const ix1 = Math.min(HGRID_W - 1, Math.ceil((cx + hw - HGRID_X0) / HGRID_DX));
    const iz0 = Math.max(0, Math.floor((cz - hd - HGRID_Z0) / HGRID_DZ));
    const iz1 = Math.min(HGRID_H - 1, Math.ceil((cz + hd - HGRID_Z0) / HGRID_DZ));
    for (let iz = iz0; iz <= iz1; iz++) {
      const row = iz * HGRID_W;
      for (let ix = ix0; ix <= ix1; ix++) {
        if (h > heightGrid[row + ix]) heightGrid[row + ix] = h;
      }
    }
  }

  function buildSurfaceHeightGrid() {
    heightGrid.fill(0.0);
    const D = window.SCU_OSM_DATA;
    if (!D) return;
    if (D.buildings) {
      for (let i = 0; i < D.buildings.length; i++) {
        const b = D.buildings[i];
        if (!b || !b.height) continue;
        stampBoxHeight(b.cx, b.cz, (b.w || 16) * 0.5, (b.d || 16) * 0.5, b.height);
      }
    }
    const A = D.anchors || {};
    if (A.library) stampBoxHeight(A.library.cx, A.library.cz, 56, 50, 24);
    if (A.interdisciplinary) stampBoxHeight(A.interdisciplinary.cx, A.interdisciplinary.cz, 45, 45, 55);
    if (A.artCollege) stampBoxHeight(A.artCollege.cx, A.artCollege.cz, 52, 48, 18);
    if (A.eastGate) stampBoxHeight(A.eastGate.cx, A.eastGate.cz, 34, 16, 18);
    stampBoxHeight(222, 174, 54, 42, 24);   // 综合楼 B/C
    stampBoxHeight(214, 294, 28, 12, 14);   // 南门
    stampBoxHeight(-96, 174, 52, 36, 20);   // 一教组团
    stampBoxHeight(-158, 146, 22, 18, 14);  // 水上报告厅
    stampBoxHeight(-635, 210, 32, 24, 15);  // 西园一餐厅
    // Long Bridge deck height sample
    for (let s = 0; s <= 32; s++) {
      const t = s / 32;
      stampBoxHeight(-71.74 + (-432.32 + 71.74) * t, 81.33 + (172.31 - 81.33) * t, 10, 10, 4.2);
    }
    // 不高山 Gaussian elevation
    if (A.bugaoHill) {
      const bh = A.bugaoHill;
      const ix0 = Math.max(0, Math.floor((bh.cx - bh.rx * 1.3 - HGRID_X0) / HGRID_DX));
      const ix1 = Math.min(HGRID_W - 1, Math.ceil((bh.cx + bh.rx * 1.3 - HGRID_X0) / HGRID_DX));
      const iz0 = Math.max(0, Math.floor((bh.cz - bh.rz * 1.3 - HGRID_Z0) / HGRID_DZ));
      const iz1 = Math.min(HGRID_H - 1, Math.ceil((bh.cz + bh.rz * 1.3 - HGRID_Z0) / HGRID_DZ));
      for (let iz = iz0; iz <= iz1; iz++) {
        const wz = HGRID_Z0 + (iz + 0.5) * HGRID_DZ;
        const v = (wz - bh.cz) / bh.rz;
        const row = iz * HGRID_W;
        for (let ix = ix0; ix <= ix1; ix++) {
          const wx = HGRID_X0 + (ix + 0.5) * HGRID_DX;
          const u = (wx - bh.cx) / bh.rx;
          const r2 = u * u + v * v;
          if (r2 < 1.45) {
            const h = bh.height * Math.exp(-r2 * 1.95) * (1 - r2 / 1.45);
            if (h > heightGrid[row + ix]) heightGrid[row + ix] = h;
          }
        }
      }
    }
  }

  function sampleSurfaceHeight(x, z) {
    const ix = Math.floor((x - HGRID_X0) / HGRID_DX);
    const iz = Math.floor((z - HGRID_Z0) / HGRID_DZ);
    if (ix < 0 || ix >= HGRID_W || iz < 0 || iz >= HGRID_H) return 0.0;
    return heightGrid[iz * HGRID_W + ix];
  }

  function injectPhysicalSnowShader(groups, skipMatSet) {
    const patched = new Set();
    for (let gi = 0; gi < groups.length; gi++) {
      const grp = groups[gi];
      if (!grp) continue;
      grp.traverse(obj => {
        if (!obj.isMesh || !obj.material) return;
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (let mi = 0; mi < mats.length; mi++) {
          const mat = mats[mi];
          if (!mat || patched.has(mat) || skipMatSet.has(mat)) continue;
          if (!mat.isMeshStandardMaterial) continue;
          const ud = mat.userData || {};
          if (ud.__scuSnowPatched || ud.isLampGlobe || ud.isWindowEmissive || ud.isLightPool) continue;
          if (mat.transparent && typeof mat.opacity === "number" && mat.opacity < 0.85) continue;
          if (typeof THREE.BackSide !== "undefined" && mat.side === THREE.BackSide) continue;
          ud.__scuSnowPatched = true;
          mat.userData = ud;
          patched.add(mat);
          const prevCompile = mat.onBeforeCompile;
          mat.onBeforeCompile = function (shader, renderer) {
            if (typeof prevCompile === "function") prevCompile(shader, renderer);
            shader.uniforms.uSnowCover = snowUniforms.uSnowCover;
            shader.uniforms.uSnowTime = snowUniforms.uSnowTime;
            shader.vertexShader = shader.vertexShader
              .replace(
                "#include <common>",
                "#include <common>\nvarying vec3 vSnowWorldPos;\nvarying vec3 vSnowWorldNormal;"
              )
              .replace(
                "#include <worldpos_vertex>",
                [
                  "#include <worldpos_vertex>",
                  "vec4 scuWp = vec4(transformed, 1.0);",
                  "vec3 scuWn = objectNormal;",
                  "#ifdef USE_INSTANCING",
                  "  scuWp = instanceMatrix * scuWp;",
                  "  scuWn = mat3(instanceMatrix) * scuWn;",
                  "#endif",
                  "scuWp = modelMatrix * scuWp;",
                  "scuWn = mat3(modelMatrix) * scuWn;",
                  "vSnowWorldPos = scuWp.xyz;",
                  "float scuNl = length(scuWn);",
                  "vSnowWorldNormal = scuNl > 0.0001 ? scuWn / scuNl : vec3(0.0, 1.0, 0.0);"
                ].join("\n")
              );
            shader.fragmentShader = shader.fragmentShader
              .replace(
                "#include <common>",
                [
                  "#include <common>",
                  "uniform float uSnowCover;",
                  "uniform float uSnowTime;",
                  "varying vec3 vSnowWorldPos;",
                  "varying vec3 vSnowWorldNormal;",
                  "float scuSnowHash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }",
                  "float scuSnowNoise(vec2 p){",
                  "  vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);",
                  "  return mix(mix(scuSnowHash(i), scuSnowHash(i + vec2(1.0, 0.0)), f.x),",
                  "             mix(scuSnowHash(i + vec2(0.0, 1.0)), scuSnowHash(i + vec2(1.0, 1.0)), f.x), f.y);",
                  "}"
                ].join("\n")
              )
              .replace(
                "#include <color_fragment>",
                [
                  "#include <color_fragment>",
                  "float scuSnowMask = 0.0;",
                  "if (uSnowCover > 0.002) {",
                  "  float scuUp = smoothstep(0.42, 0.86, normalize(vSnowWorldNormal).y);",
                  "  float scuN1 = scuSnowNoise(vSnowWorldPos.xz * 0.055);",
                  "  float scuN2 = scuSnowNoise(vSnowWorldPos.xz * 0.19 + vec2(13.7, -7.3));",
                  "  float scuDrift = clamp(0.62 + 0.34 * scuN1 + 0.22 * scuN2, 0.0, 1.15);",
                  "  scuSnowMask = clamp(uSnowCover * scuUp * scuDrift, 0.0, 0.94);",
                  "  float scuSparkle = smoothstep(0.88, 0.99, scuSnowNoise(vSnowWorldPos.xz * 1.45 + vec2(uSnowTime * 0.18, -uSnowTime * 0.12))) * 0.06 * scuSnowMask;",
                  "  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.90, 0.94, 0.98) + vec3(scuSparkle), scuSnowMask);",
                  "}"
                ].join("\n")
              )
              .replace(
                "#include <roughnessmap_fragment>",
                "#include <roughnessmap_fragment>\nif (scuSnowMask > 0.002) { roughnessFactor = mix(roughnessFactor, 0.86, scuSnowMask); }"
              )
              .replace(
                "#include <metalnessmap_fragment>",
                "#include <metalnessmap_fragment>\nif (scuSnowMask > 0.002) { metalnessFactor = mix(metalnessFactor, 0.02, scuSnowMask); }"
              );
          };
          mat.customProgramCacheKey = () => "scu_phys_snow_v1";
          mat.needsUpdate = true;
        }
      });
    }
    return patched.size;
  }

  function computeSolarPos(declDeg, hourAngleDeg, radius) {
    const dec = declDeg * DEG;
    const H = hourAngleDeg * DEG;
    const sinEl = Math.sin(LAT_RAD) * Math.sin(dec) + Math.cos(LAT_RAD) * Math.cos(dec) * Math.cos(H);
    const clamped = Math.max(-0.99, Math.min(0.99, sinEl));
    const el = Math.asin(clamped);
    // Coordinate system: +X East, +Y Up, +Z South (-Z North)
    const east = -Math.sin(H) * Math.cos(dec);
    const south = -Math.cos(LAT_RAD) * Math.sin(dec) + Math.sin(LAT_RAD) * Math.cos(dec) * Math.cos(H);
    const r = radius || 1380;
    const px = east * r;
    const py = Math.sin(el) * r;
    const pz = south * r;
    return [px, py, pz];
  }

  function computeSunsetHourAngle(declDeg, targetElDeg) {
    const dec = declDeg * DEG;
    const num = Math.sin(targetElDeg * DEG) - Math.sin(LAT_RAD) * Math.sin(dec);
    const den = Math.max(0.001, Math.cos(LAT_RAD) * Math.cos(dec));
    const c = Math.max(-0.98, Math.min(0.98, num / den));
    return Math.acos(c) / DEG; // positive = western sunset
  }

  const PRESETS = {
    day: {
      bgColor: 0xcce2f5,
      fogColor: 0xd4e5f4,
      fogDensity: 0.00015,
      exposure: 0.96,
      skyTop: 0x3574b8,
      skyMid: 0x7cb2df,
      skyBottom: 0xe6f0fa,
      sunColor: 0xfff3dc,
      sunDirColor: 0xfff2d6,
      sunStrength: 0.56,
      sunIntensity: 1.08,
      shadowBias: -0.00034,
      shadowNormalBias: 0.09,
      fillColor: 0xb6d4f2,
      fillPos: [-780, 440, -680],
      fillIntensity: 0.24,
      hemiSky: 0xd4eaff,
      hemiGround: 0x7e8f72,
      hemiIntensity: 0.48,
      ambientColor: 0xeef5fc,
      ambientIntensity: 0.19,
      starIntensity: 0.0,
      dayFactor: 1.0,
      emissiveScale: 0.45,
      windowEmissive: 0.0,
      lampEmissive: 0.08,
      pointLightIntensity: 0.0,
      lightPoolOpacity: 0.0,
      lightPoolEmissive: 0.0,
      water: {
        lake: { color: 0x2d6e84, roughness: 0.28, metalness: 0.14, envMapIntensity: 0.58, normalScale: 0.055 },
        river: { color: 0x38798e, roughness: 0.30, metalness: 0.12, envMapIntensity: 0.52, normalScale: 0.065 },
        canal: { color: 0x357e9d, roughness: 0.26, metalness: 0.16, envMapIntensity: 0.65, normalScale: 0.050 },
        rim: { color: 0x857f74, roughness: 0.86 },
        pool: { color: 0x36b2c9, roughness: 0.24, metalness: 0.12 }
      }
    },
    dusk: {
      bgColor: 0xb77e78,
      fogColor: 0xc88972,
      fogDensity: 0.00027,
      exposure: 1.02,
      skyTop: 0x222d5e,
      skyMid: 0x8f5378,
      skyBottom: 0xf49352,
      sunColor: 0xffa44c,
      sunDirColor: 0xffc67c,
      sunStrength: 0.96,
      sunIntensity: 1.26,
      shadowBias: -0.00042,
      shadowNormalBias: 0.14,
      fillColor: 0x6f73b0,
      fillPos: [920, 460, -600],
      fillIntensity: 0.34,
      hemiSky: 0xa279a6,
      hemiGround: 0x604a3e,
      hemiIntensity: 0.48,
      ambientColor: 0x584960,
      ambientIntensity: 0.21,
      starIntensity: 0.24,
      dayFactor: 0.42,
      emissiveScale: 1.30,
      windowEmissive: 0.65,
      lampEmissive: 1.15,
      pointLightIntensity: 0.45,
      lightPoolOpacity: 0.32,
      lightPoolEmissive: 0.85,
      water: {
        lake: { color: 0x334c66, roughness: 0.26, metalness: 0.18, envMapIntensity: 0.72, normalScale: 0.060 },
        river: { color: 0x3c556e, roughness: 0.28, metalness: 0.15, envMapIntensity: 0.66, normalScale: 0.070 },
        canal: { color: 0x3e5974, roughness: 0.24, metalness: 0.20, envMapIntensity: 0.78, normalScale: 0.055 },
        rim: { color: 0x7c6f66, roughness: 0.86 },
        pool: { color: 0x348ea8, roughness: 0.24, metalness: 0.14 }
      }
    },
    night: {
      bgColor: 0x101c32,
      fogColor: 0x132139,
      fogDensity: 0.00023,
      exposure: 0.88,
      skyTop: 0x060d1c,
      skyMid: 0x101f3b,
      skyBottom: 0x223a60,
      sunColor: 0x8db2e8,
      sunDirColor: 0xb8d4fa,
      sunStrength: 0.48,
      sunIntensity: 0.36,
      shadowBias: -0.00034,
      shadowNormalBias: 0.10,
      fillColor: 0x4b6a9e,
      fillPos: [-680, 420, 620],
      fillIntensity: 0.18,
      hemiSky: 0x33507d,
      hemiGround: 0x1d2738,
      hemiIntensity: 0.28,
      ambientColor: 0x203456,
      ambientIntensity: 0.17,
      starIntensity: 1.0,
      dayFactor: 0.05,
      emissiveScale: 2.20,
      windowEmissive: 1.45,
      lampEmissive: 2.40,
      pointLightIntensity: 1.25,
      lightPoolOpacity: 0.62,
      lightPoolEmissive: 1.45,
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
      declination: 0.0,        // 春分
      dayHourAngle: -42.0,     // 晴朗上午 ~9:12 (el ~40°)
      duskTargetEl: 10.5,
      turbidity: 2.4,
      rayleigh: 1.05,
      mie: 0.88,
      sunTempTint: 0xfff5e4,
      windSpeed: 1.05,
      windDir: [3.2, -3.4, 1.4],
      waterSpeedMult: 1.0,
      waterRoughShift: 0.0,
      snowAmount: 0.0,
      canopyScale: { foliage: 1.0, ginkgo: 0.94, cherry: 1.06 },
      groundColor: 0xadc996,
      parkColor: 0x76aa59,
      hillTint: 0xc2d8a8,
      exposureOffset: 0.0,
      fogDensityMult: 1.05,
      fogTint: 0xdfe9e8,
      fogTintMix: 0.12,
      waterTint: 0xb6dbe2,
      waterTintMix: 0.22,
      foliage: [0x4c8a42, 0x5ea04f, 0x3f7837, 0xebb2c5],
      ginkgo: [0x7eb050, 0x8fc05b],
      ginkgoSprayColor: 0x8ec050,
      ginkgoEmissive: 0x000000,
      ginkgoEmissiveInt: 0.0,
      ginkgoSprayScale: 0.90,
      ginkgoActiveShed: false,
      willowColor: 0x7ab858,
      cedarColor: 0x2d5a35,
      plumColor: 0x733242,
      shrubRed: 0x7e2e36,
      shrubGold: 0xaac046,
      shrubGreen: 0x356430,
      flowersVisible: true,
      fallenOpacity: 0.0,
      lotus: {
        padVisible: true, padScale: 0.64, padColor: 0x9cd486,
        stemVisible: true, pinkVisible: false, whiteVisible: false,
        budVisible: true, podVisible: false, podColor: 0x7c9648,
        reedStalk: 0x6f9e52, reedPlume: 0xdccfb4
      },
      p3d: {
        color: 0xf4b2c8, emissive: 0x2a0f18, emissiveInt: 0.08,
        scale: [0.95, 0.95, 1.05], dayVisible: true, nightVisible: true,
        speedY: -3.2, driftX: 3.1, driftZ: 1.4, spinMult: 1.15
      }
    },
    summer: {
      declination: 23.44,      // 夏至
      dayHourAngle: -42.0,     // 高仰角清晰短影 (el ~50°)
      duskTargetEl: 11.0,
      turbidity: 2.8,
      rayleigh: 1.15,
      mie: 0.95,
      sunTempTint: 0xfffaf0,
      windSpeed: 0.72,
      windDir: [1.5, 0.9, 1.1],
      waterSpeedMult: 0.85,
      waterRoughShift: -0.02,
      snowAmount: 0.0,
      canopyScale: { foliage: 1.0, ginkgo: 1.0, cherry: 1.0 },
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
      ginkgoSprayColor: 0x5da246,
      ginkgoEmissive: 0x000000,
      ginkgoEmissiveInt: 0.0,
      ginkgoSprayScale: 1.0,
      ginkgoActiveShed: false,
      willowColor: 0x679a4e,
      cedarColor: 0x264d2f,
      plumColor: 0x6b2f3d,
      shrubRed: 0x742a32,
      shrubGold: 0x9eb242,
      shrubGreen: 0x2f5a2b,
      flowersVisible: true,
      fallenOpacity: 0.0,
      lotus: {
        padVisible: true, padScale: 1.0, padColor: 0xffffff,
        stemVisible: true, pinkVisible: true, whiteVisible: true,
        budVisible: true, podVisible: true, podColor: 0x7e8a42,
        reedStalk: 0x5c7f43, reedPlume: 0xd9cbb0
      },
      p3d: {
        color: 0xf7e08a, emissive: 0xffcf5a, emissiveInt: 0.0, nightEmissiveInt: 1.85,
        scale: [0.42, 0.42, 0.42], nightScale: [0.72, 0.72, 0.72], dayVisible: true, nightVisible: true,
        speedY: 0.9, driftX: 1.3, driftZ: 0.9, spinMult: 0.55
      }
    },
    autumn: {
      declination: -8.0,       // 深秋斜阳
      dayHourAngle: 38.0,      // 暖色西南斜阳 (el ~37°)
      duskTargetEl: 9.5,
      turbidity: 2.6,
      rayleigh: 0.96,
      mie: 1.18,
      sunTempTint: 0xffdfa8,
      windSpeed: 1.25,
      windDir: [3.8, -4.2, -1.6],
      waterSpeedMult: 1.18,
      waterRoughShift: 0.02,
      snowAmount: 0.0,
      canopyScale: { foliage: 0.94, ginkgo: 0.98, cherry: 0.90 },
      groundColor: 0xdcc492,
      parkColor: 0x8f8a4c,
      hillTint: 0xd6c08c,
      exposureOffset: 0.01,
      fogDensityMult: 1.12,
      fogTint: 0xe3cfb2,
      fogTintMix: 0.16,
      waterTint: 0x9eb6be,
      waterTintMix: 0.18,
      foliage: [0x5d8236, 0xe6a825, 0xd97a28, 0xf2be32],
      ginkgo: [0xf5cb24, 0xffdc3c],
      ginkgoSprayColor: 0xffd21e,
      ginkgoEmissive: 0x7a4f00,
      ginkgoEmissiveInt: 0.28,
      ginkgoSprayScale: 1.0,
      ginkgoActiveShed: true,
      willowColor: 0xa89b44,
      cedarColor: 0x2e4a2f,
      plumColor: 0x6d3330,
      shrubRed: 0x7c332d,
      shrubGold: 0xb59c38,
      shrubGreen: 0x3d552c,
      flowersVisible: true,
      fallenOpacity: 0.96,
      lotus: {
        padVisible: true, padScale: 0.88, padColor: 0xc2b06a,
        stemVisible: true, pinkVisible: false, whiteVisible: false,
        budVisible: false, podVisible: true, podColor: 0x8a6d36,
        reedStalk: 0x94824a, reedPlume: 0xdcc89b
      },
      p3d: {
        color: 0xebb836, emissive: 0x332005, emissiveInt: 0.05,
        scale: [1.18, 1.05, 1.18], dayVisible: true, nightVisible: true,
        speedY: -4.1, driftX: 3.6, driftZ: -1.5, spinMult: 1.45
      }
    },
    winter: {
      declination: -23.44,     // 冬至低斜阳长影
      dayHourAngle: 32.0,      // (el ~28°)
      duskTargetEl: 8.5,
      turbidity: 1.9,
      rayleigh: 1.12,
      mie: 0.65,
      sunTempTint: 0xeaf2ff,
      windSpeed: 1.45,
      windDir: [2.2, -5.6, 1.8],
      waterSpeedMult: 1.32,
      waterRoughShift: 0.06,
      snowAmount: 1.0,
      canopyScale: { foliage: 0.68, ginkgo: 0.58, cherry: 0.60 }, // Deciduous thinning; cedars stay 1.0!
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
      ginkgoSprayColor: 0x9aa4ad,
      ginkgoEmissive: 0x000000,
      ginkgoEmissiveInt: 0.0,
      ginkgoSprayScale: 0.12,
      ginkgoActiveShed: false,
      willowColor: 0x8d9c96,
      cedarColor: 0x264d2f,    // Evergreen conifers remain rich dark green!
      plumColor: 0x7d6b74,
      shrubRed: 0x826f73,
      shrubGold: 0xa2a594,
      shrubGreen: 0x5a6e65,
      flowersVisible: false,
      fallenOpacity: 0.0,
      lotus: {
        padVisible: false, padScale: 0.5, padColor: 0x6f685a,
        stemVisible: true, pinkVisible: false, whiteVisible: false,
        budVisible: false, podVisible: true, podColor: 0x5c4c3c,
        reedStalk: 0x8d8676, reedPlume: 0xcbc7bc
      },
      p3d: {
        color: 0xf2f6fb, emissive: 0x263242, emissiveInt: 0.14,
        scale: [0.85, 0.85, 0.85], dayVisible: true, nightVisible: true,
        speedY: -5.6, driftX: 2.0, driftZ: 1.5, spinMult: 0.95
      }
    }
  };

  // Pre-allocated scratch objects (zero per-frame allocations)
  const targets = {
    bgColor: new THREE.Color(),
    fogColor: new THREE.Color(),
    skyTop: new THREE.Color(),
    skyMid: new THREE.Color(),
    skyBottom: new THREE.Color(),
    sunColor: new THREE.Color(),
    sunDirColor: new THREE.Color(),
    sunTempTint: new THREE.Color(),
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
    willowColor: new THREE.Color(),
    cedarColor: new THREE.Color(),
    plumColor: new THREE.Color(),
    shrubRed: new THREE.Color(),
    shrubGold: new THREE.Color(),
    shrubGreen: new THREE.Color(),
    ginkgoSprayColor: new THREE.Color(),
    ginkgoEmissive: new THREE.Color(0x000000),
    snowColor: new THREE.Color(0xdde4ec),
    particleColor: new THREE.Color(),
    particleEmissive: new THREE.Color(),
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
    windowEmissiveCache: [],
    lampGlobeCache: [],
    nightPointLights: [],
    transitioning: false,
    targetPreset: PRESETS.day,
    targetSeason: SEASONS.summer,
    curPadScale: 1.0,
    curCanopyScale: { foliage: 1.0, ginkgo: 1.0, cherry: 1.0 },
    curGinkgoSprayScale: 1.0,
    curSnowAmount: 0.0,
    targetExposure: PRESETS.day.exposure,
    targetFogDensity: PRESETS.day.fogDensity,
    targetParticleEmissive: 0.0,
    targetGinkgoEmissiveInt: 0.0,
    targetParticleScale: [0.42, 0.42, 0.42],
    pRestTimer: null,
    pVel: null,
    patchedSnowCount: 0,
    heroSynergy: null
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
    const general = [];
    const winMats = [];
    const lampMats = [];
    for (let i = 0; i < groups.length; i++) {
      const grp = groups[i];
      if (!grp) continue;
      grp.traverse(obj => {
        if (!obj.isMesh || !obj.material) return;
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (let m = 0; m < mats.length; m++) {
          const mat = mats[m];
          if (!mat || seen.has(mat)) continue;
          const ud = mat.userData || {};
          if (ud.isLightPool) continue;
          if (ud.isLampGlobe) {
            seen.add(mat);
            lampMats.push(mat);
          } else if (ud.isWindowEmissive) {
            seen.add(mat);
            winMats.push(mat);
          } else if (mat.emissive && (mat.emissive.r + mat.emissive.g + mat.emissive.b) > 0.01) {
            seen.add(mat);
            general.push({
              mat: mat,
              base: typeof mat.emissiveIntensity === "number" ? mat.emissiveIntensity : 1.0
            });
          }
        }
      });
    }
    const sa = state.infra && state.infra.seasonalAssets;
    if (sa && sa.lampGlobeMats) {
      sa.lampGlobeMats.forEach(mat => {
        if (mat && !seen.has(mat)) {
          seen.add(mat);
          lampMats.push(mat);
        }
      });
    }
    state.emissiveCache = general;
    state.windowEmissiveCache = winMats;
    state.lampGlobeCache = lampMats;
  }

  const _synTmpCol = new THREE.Color();
  const SYN_MAPPED_LAWN_TINT = {
    spring: new THREE.Color(0xf2ffe0),
    summer: new THREE.Color(0xffffff),
    autumn: new THREE.Color(0xf2d084),
    winter: new THREE.Color(0xcfd9e2)
  };
  const SYN_MAPPED_HEDGE_TINT = {
    spring: new THREE.Color(0xf4ffe8),
    summer: new THREE.Color(0xffffff),
    autumn: new THREE.Color(0xe6d69a),
    winter: new THREE.Color(0xc6d2dc)
  };

  function bindHeroSeasonalSynergy(heroesGroup, sa, skipSnow) {
    const syn = {
      ginkgos: [],
      ginkgoMats: [],
      deciduous: [],
      deciduousMats: [],
      willows: [],
      willowMats: [],
      lawns: [],
      lawnMats: [],
      hedges: [],
      hedgeMats: [],
      flowers: [],
      waters: [],
      waterMats: []
    };
    if (!heroesGroup) return syn;

    const sf = sa && sa.sharedFoliage;
    // Share ONE centered clone per spray geometry so hero crowns stay anchored on their trunks
    let heroBroadleafGeo = null;
    let heroGinkgoGeo = null;
    if (sf && sf.broadleafGeo && typeof sf.broadleafGeo.clone === "function") {
      heroBroadleafGeo = sf.broadleafGeo.clone();
      heroBroadleafGeo.computeBoundingBox();
      if (heroBroadleafGeo.boundingBox) {
        const bc = new THREE.Vector3();
        heroBroadleafGeo.boundingBox.getCenter(bc);
        heroBroadleafGeo.translate(0, -bc.y, 0);
      }
    }
    if (sf && sf.ginkgoSprayGeo && typeof sf.ginkgoSprayGeo.clone === "function") {
      heroGinkgoGeo = sf.ginkgoSprayGeo.clone();
      heroGinkgoGeo.computeBoundingBox();
      if (heroGinkgoGeo.boundingBox) {
        const gc = new THREE.Vector3();
        heroGinkgoGeo.boundingBox.getCenter(gc);
        heroGinkgoGeo.translate(0, -gc.y, 0);
      }
    }

    const ginkgoMatSet = new Set();
    const deciduousMatSet = new Set();
    const willowMatSet = new Set();
    const lawnMatSet = new Set();
    const hedgeMatSet = new Set();
    const waterMatSet = new Set();

    const getSat = (c) => {
      if (!c) return 0;
      const mx = Math.max(c.r, c.g, c.b);
      const mn = Math.min(c.r, c.g, c.b);
      return mx - mn;
    };
    const isGreenish = (c) => c && c.g > 0.12 && c.g > c.r * 1.08 && c.g > c.b * 1.08;
    const isYellowGreen = (c) => c && c.r > 0.20 && c.g > 0.28 && c.b < 0.22;

    heroesGroup.traverse((obj) => {
      if (!obj || !obj.isMesh || !obj.material || Array.isArray(obj.material)) return;
      const mat = obj.material;
      if (!mat.isMeshStandardMaterial) return;
      const gt = obj.geometry ? obj.geometry.type : "";
      const raw = (obj.userData && obj.userData.info) ? String(obj.userData.info) : "";
      const clean = raw.replace(/<br\s*\/?>/gi, " | ").replace(/<[^>]+>/g, "");
      const subM = clean.match(/子构件:\s*([^|]+)/);
      const sub = subM ? subM[1].trim() : "";
      const col = mat.color;
      const sat = getSat(col);
      const hex = col ? col.getHex() : 0;

      // 1) Mirror water canals / reflecting pools (strictly exclude pool bottoms & skylights)
      const isWaterSub = /镜面水渠|镜面水池/.test(sub) && !/池底|池沿|驳岸|压顶|汀步桥|栏|望柱|跨桥|石堰/.test(sub);
      if (isWaterSub && gt === "BoxGeometry" && col && col.b >= col.r * 1.25) {
        syn.waters.push(obj);
        if (!waterMatSet.has(mat)) {
          waterMatSet.add(mat);
          syn.waterMats.push(mat);
        }
        if (skipSnow) skipSnow.add(mat);
        return;
      }

      // 2) Willows (bridge & baishiBridge IcosahedronGeometry crowns)
      if (gt === "IcosahedronGeometry" && obj.isInstancedMesh && isGreenish(col)) {
        if (heroBroadleafGeo && sf && sf.broadleafTex) {
          obj.geometry = heroBroadleafGeo;
          mat.map = sf.broadleafTex;
          mat.alphaTest = 0.30;
          mat.side = THREE.DoubleSide;
          mat.roughness = 0.74;
          mat.metalness = 0.02;
          mat.needsUpdate = true;
        }
        syn.willows.push(obj);
        if (!willowMatSet.has(mat)) {
          willowMatSet.add(mat);
          syn.willowMats.push(mat);
        }
        if (skipSnow) skipSnow.add(mat);
        return;
      }

      // 3) Ginkgos & deciduous tree crowns (DodecahedronGeometry; strictly exclude stone sculptures/rocks)
      if (gt === "DodecahedronGeometry") {
        const isStone = /石|岩|雕塑/.test(sub) || sat < 0.14 || !obj.isInstancedMesh;
        if (isStone) return;
        const isGinkgo = /银杏/.test(sub) || (clean.includes("交叉学科") && /乔木/.test(sub) && isYellowGreen(col));
        if (isGinkgo) {
          if (heroGinkgoGeo && sf && sf.ginkgoSprayTex) {
            obj.geometry = heroGinkgoGeo;
            mat.map = sf.ginkgoSprayTex;
            mat.alphaTest = 0.30;
            mat.side = THREE.DoubleSide;
            mat.roughness = 0.68;
            mat.metalness = 0.02;
            mat.needsUpdate = true;
          }
          if (!ginkgoMatSet.has(mat)) {
            mat.emissive.setHex(0x000000);
            mat.emissiveIntensity = 0.0;
            ginkgoMatSet.add(mat);
            syn.ginkgoMats.push(mat);
            injectGinkgoSprayShader({ sprayMat: mat });
          }
          syn.ginkgos.push(obj);
          if (skipSnow) skipSnow.add(mat);
        } else if (isGreenish(col)) {
          if (heroBroadleafGeo && sf && sf.broadleafTex) {
            obj.geometry = heroBroadleafGeo;
            mat.map = sf.broadleafTex;
            mat.alphaTest = 0.30;
            mat.side = THREE.DoubleSide;
            mat.roughness = 0.74;
            mat.metalness = 0.02;
            mat.needsUpdate = true;
          }
          syn.deciduous.push(obj);
          if (!deciduousMatSet.has(mat)) {
            deciduousMatSet.add(mat);
            syn.deciduousMats.push(mat);
          }
          if (skipSnow) skipSnow.add(mat);
        }
        return;
      }

      // 4) Seasonal flowers (strictly exclude planters, curbs, and coral-red canteen annex!)
      const isEastFlower = /时令红花带/.test(sub) && !/花箱/.test(sub);
      const isSouthFlower = /红色花卉镶边带/.test(sub) && !/挡边/.test(sub);
      const isPlazaFlower = clean.includes("青春广场") && obj.isInstancedMesh && gt === "BoxGeometry" && hex === 0xb32d29;
      const isArtFlower = clean.includes("艺术学院") && gt === "CylinderGeometry" && (hex === 0x9c2e2c || hex === 0xd4b634);
      if (isEastFlower || isSouthFlower || isPlazaFlower || isArtFlower) {
        syn.flowers.push(obj);
        return;
      }

      // 5) Hedges / shrubs / trailing vines (strictly exclude stone walls/curbs/roofs)
      const isRockOrWall = /石|岩|墙体|女儿墙|压顶|挡边|花箱|台阶|门|柱|梁|檐|屋面|雕塑|路缘/.test(sub);
      const isHedgeSub = (/修剪绿篱|背景绿篱|修剪绿植灌木|修剪常绿灌木|低矮灌木绿化带|灌木绿篱|垂直垂落绿藤/.test(sub) && !/挡边|花箱|压顶/.test(sub));
      const isCompSphereHedge = clean.includes("综合楼") && gt === "SphereGeometry" && hex === 0x386927;
      const isPlazaPlanterShrub = clean.includes("青春广场") && obj.isInstancedMesh && gt === "BoxGeometry" && hex === 0x455c2b;
      if (isHedgeSub || isCompSphereHedge || isPlazaPlanterShrub) {
        syn.hedges.push(obj);
        if (!hedgeMatSet.has(mat)) {
          hedgeMatSet.add(mat);
          syn.hedgeMats.push({ mat, hasMap: !!mat.map, baseColor: mat.color.clone() });
        }
        return;
      }

      // 6) Lawns / eco green roofs / planted tree-pit grass / ecological islands
      const isLawnSub = (
        /草坪|草地|长条绿带|滨水绿化带|景观绿岛|生态绿洲|浅滩绿岛|生态岛|种植土|草皮树池|绿植屋面/.test(sub)
        && !isRockOrWall
      ) || (/草坪屋面|绿植屋面|屋面草坪/.test(sub) && !/石材步道|台阶|收边|压顶|挡条|女儿墙|檐口/.test(sub));
      if (isLawnSub && (isGreenish(col) || (mat.map && !mat.transparent))) {
        syn.lawns.push(obj);
        if (!lawnMatSet.has(mat)) {
          lawnMatSet.add(mat);
          syn.lawnMats.push({ mat, hasMap: !!mat.map, baseColor: mat.color.clone() });
        }
      }
    });

    return syn;
  }

  function getSynergyStats() {
    const syn = state.heroSynergy;
    if (!syn) {
      return { ginkgos: 0, deciduous: 0, willows: 0, lawns: 0, hedges: 0, flowers: 0, waters: 0 };
    }
    return {
      ginkgos: syn.ginkgos.length,
      deciduous: syn.deciduous.length,
      willows: syn.willows.length,
      lawns: syn.lawns.length,
      hedges: syn.hedges.length,
      flowers: syn.flowers.length,
      waters: syn.waters.length
    };
  }

  function init(ctx) {
    state.scene = ctx.scene;
    state.renderer = ctx.renderer;
    state.infra = ctx.infra;
    state.osmBuildingsGroup = ctx.osmBuildingsGroup;
    state.heroesGroup = ctx.heroesGroup;

    if (state.infra && state.infra.seasonalAssets && state.infra.seasonalAssets.groundMat) {
      state.baseGroundTex = state.infra.seasonalAssets.groundMat.map;
      state.snowGroundTex = makeSnowGroundTex();
    }

    state.envMaps.day = (window.SCU_UTILS && window.SCU_UTILS.SHARED_SKY_ENV) || makeSkyCubeEnv(
      "#3470a8", "#8ec0e6", "#e4f0fa", "#7b8a72", "#414e48", "#fff5df", 0.9
    );
    state.envMaps.dusk = makeSkyCubeEnv(
      "#283466", "#9a5d7f", "#f29a5e", "#5b4844", "#2f262c", "#ffd28a", 0.55
    );
    state.envMaps.night = makeSkyCubeEnv(
      "#091224", "#152645", "#294169", "#182130", "#0e1522", "#a8c6f2", 0.32
    );

    // Physical Rayleigh + Mie Atmospheric Scattering Sky Dome (logDepthBuf compatible)
    const skyGeo = new THREE.SphereGeometry(4200, 40, 24);
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        topColor: { value: new THREE.Color(PRESETS.day.skyTop) },
        midColor: { value: new THREE.Color(PRESETS.day.skyMid) },
        bottomColor: { value: new THREE.Color(PRESETS.day.skyBottom) },
        sunDir: { value: new THREE.Vector3(0.5, 0.7, 0.5).normalize() },
        sunColor: { value: new THREE.Color(PRESETS.day.sunDirColor) },
        sunStrength: { value: PRESETS.day.sunStrength },
        uTurbidity: { value: SEASONS.summer.turbidity },
        uRayleigh: { value: SEASONS.summer.rayleigh },
        uMie: { value: SEASONS.summer.mie },
        uDayFactor: { value: PRESETS.day.dayFactor },
        starIntensity: { value: PRESETS.day.starIntensity },
        uTime: { value: 0.0 }
      },
      vertexShader: [
        "#include <common>",
        "#include <logdepthbuf_pars_vertex>",
        "varying vec3 vDir;",
        "void main() {",
        "  vec4 wp = modelMatrix * vec4(position, 1.0);",
        "  vDir = normalize(wp.xyz);",
        "  gl_Position = projectionMatrix * viewMatrix * wp;",
        "  #include <logdepthbuf_vertex>",
        "}"
      ].join("\n"),
      fragmentShader: [
        "#include <common>",
        "#include <logdepthbuf_pars_fragment>",
        "uniform vec3 topColor;",
        "uniform vec3 midColor;",
        "uniform vec3 bottomColor;",
        "uniform vec3 sunDir;",
        "uniform vec3 sunColor;",
        "uniform float sunStrength;",
        "uniform float uTurbidity;",
        "uniform float uRayleigh;",
        "uniform float uMie;",
        "uniform float uDayFactor;",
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
        "  vec3 sd = normalize(sunDir);",
        "  float h = max(d.y, 0.0);",
        "  float cosTheta = dot(d, sd);",
        "  // Optical air-mass approximation at horizon vs zenith",
        "  float zenithAngle = max(h, 0.03);",
        "  float rayleighPhase = 0.75 * (1.0 + cosTheta * cosTheta);",
        "  float g = 0.78;",
        "  float g2 = g * g;",
        "  float mieDenom = pow(max(1.0 + g2 - 2.0 * g * cosTheta, 0.001), 1.5);",
        "  float miePhase = (1.0 - g2) / (4.0 * 3.14159 * mieDenom);",
        "  // Base sky gradient modulated by Rayleigh optical depth",
        "  float t1 = smoothstep(0.0, 0.28, h);",
        "  float t2 = pow(max(smoothstep(0.18, 1.0, h), 0.0001), 0.78);",
        "  vec3 col = mix(bottomColor, midColor, t1);",
        "  col = mix(col, topColor, t2);",
        "  // Add physical Rayleigh sky luminance boost toward zenith & horizon scatter",
        "  vec3 rayleighTint = vec3(0.28, 0.56, 0.96) * uRayleigh * uDayFactor;",
        "  col += rayleighTint * (rayleighPhase * 0.075 * (1.0 - zenithAngle * 0.45));",
        "  // Henyey-Greenstein Mie forward-scattering solar aureole & disk",
        "  float horizonMask = smoothstep(-0.08, 0.08, d.y);",
        "  float mieGlow = min(miePhase * 0.14, 1.2) * uMie * (0.45 + 0.22 * uTurbidity) * sunStrength;",
        "  float disk = smoothstep(0.9986, 0.9994, max(cosTheta, 0.0)) * 1.15 * sunStrength;",
        "  col += sunColor * (mieGlow + disk) * horizonMask;",
        "  // Atmospheric turbidity horizon haze band",
        "  float band = pow(max(1.0 - min(abs(d.y), 1.0), 0.0001), 6.2) * (0.10 + 0.03 * uTurbidity);",
        "  col = mix(col, bottomColor, min(band, 0.42));",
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
        "  #include <logdepthbuf_fragment>",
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
    sun.position.set(800, 900, 400);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.near = 100;
    sun.shadow.camera.far = 3600;
    sun.shadow.bias = PRESETS.day.shadowBias;
    sun.shadow.normalBias = PRESETS.day.shadowNormalBias;
    sun.shadow.radius = 2.2;
    Object.assign(sun.shadow.camera, { left: -1400, right: 1400, top: 1200, bottom: -1200 });
    sun.shadow.camera.updateProjectionMatrix();
    state.sun = sun;
    state.scene.add(sun);

    // On-demand shadow updates (eliminates full-campus shadow re-render when scene is static)
    if (state.renderer && state.renderer.shadowMap) {
      state.renderer.shadowMap.autoUpdate = false;
      requestShadowUpdate();
    }

    const fill = new THREE.DirectionalLight(PRESETS.day.fillColor, PRESETS.day.fillIntensity);
    fill.position.set(...PRESETS.day.fillPos);
    fill.castShadow = false;
    state.fill = fill;
    state.scene.add(fill);

    const poolDefs = [
      { pos: [-95.8, 18, -10], color: 0xffcf86, dist: 175, decay: 1.6 },  // Library plaza
      { pos: [-252, 16, 127], color: 0xffd28c, dist: 185, decay: 1.6 },   // Long Bridge
      { pos: [-158, 18, 146], color: 0xffca7a, dist: 170, decay: 1.6 },   // Waterfront Aud / T1
      { pos: [304, 18, -224], color: 0xffd38e, dist: 215, decay: 1.5 },   // Axial Canal
      { pos: [601, 20, -443], color: 0xffcf86, dist: 175, decay: 1.6 },   // East Gate
      { pos: [214, 18, 294], color: 0xffcf86, dist: 165, decay: 1.6 },    // South Gate
      { pos: [-505, 16, 192], color: 0xffcf86, dist: 185, decay: 1.6 },   // Youth Plaza
      { pos: [-710, 16, 295], color: 0xffd28c, dist: 195, decay: 1.55 },  // i创街 mid
      { pos: [-720, 18, 460], color: 0xffc97e, dist: 210, decay: 1.55 },  // West South Dorms
      { pos: [-840, 18, 80], color: 0xffc97e, dist: 215, decay: 1.55 },   // West North Dorms
      { pos: [190, 22, -560], color: 0xffcf86, dist: 225, decay: 1.55 },  // East Dorms & Dining
      { pos: [180, 18, -280], color: 0xffd188, dist: 215, decay: 1.55 }   // Liberal Arts / Academic Core
    ];
    state.nightPointLights = poolDefs.map(def => {
      const pl = new THREE.PointLight(def.color, 0.0, def.dist, def.decay);
      pl.position.set(def.pos[0], def.pos[1], def.pos[2]);
      pl.castShadow = false;
      pl.visible = false;
      state.scene.add(pl);
      return pl;
    });

    cacheEmissiveMaterials([
      state.heroesGroup,
      state.osmBuildingsGroup,
      state.infra && state.infra.hillsGroup,
      state.infra && state.infra.waterGroup,
      state.infra && state.infra.roadsGroup,
      state.infra && state.infra.sportsGroup
    ]);

    // Build spatial surface height grid for realistic particle landing & resting
    buildSurfaceHeightGrid();
    const pt = state.infra && state.infra.seasonalAssets && state.infra.seasonalAssets.particles3D;
    if (pt && pt.count) {
      state.pRestTimer = new Float32Array(pt.count);
      state.pVel = new Float32Array(pt.count * 3);
    }

    // Inject global world-space upward-normal physical snow shader onto opaque campus materials
    const skipSnow = new Set();
    const wm = state.infra && state.infra.waterMaterials;
    if (wm) {
      [wm.lakeMat, wm.riverMat, wm.canalMat, wm.poolMat].forEach(m => { if (m) skipSnow.add(m); });
    }
    const gkRef = state.infra && state.infra.seasonalAssets && state.infra.seasonalAssets.ginkgo;
    if (gkRef) {
      injectGinkgoSprayShader(gkRef);
      if (gkRef.sprayMat) skipSnow.add(gkRef.sprayMat);
      if (gkRef.shedMat) skipSnow.add(gkRef.shedMat);
      if (gkRef.fallenMat) skipSnow.add(gkRef.fallenMat);
    }
    // Round 15: Bind all 10 LOD3 hero modules into unified seasonal foliage, flowers & water synergy
    state.heroSynergy = bindHeroSeasonalSynergy(
      state.heroesGroup,
      state.infra && state.infra.seasonalAssets,
      skipSnow
    );
    state.patchedSnowCount = injectPhysicalSnowShader([
      state.heroesGroup,
      state.osmBuildingsGroup,
      state.infra && state.infra.groundGroup,
      state.infra && state.infra.hillsGroup,
      state.infra && state.infra.roadsGroup,
      state.infra && state.infra.sportsGroup
    ], skipSnow);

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
    if (state.heroSynergy && state.heroSynergy.waterMats) {
      const hwm = state.heroSynergy.waterMats;
      for (let i = 0; i < hwm.length; i++) {
        if (hwm[i] && hwm[i].envMap !== env) hwm[i].envMap = env;
      }
    }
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

  function updateCanopyScales(canopyIms, scaleMap) {
    if (!canopyIms) return;
    for (let b = 0; b < canopyIms.length; b++) {
      const bucket = canopyIms[b];
      if (!bucket || !bucket.im || !bucket.items) continue;
      const sc = (scaleMap[bucket.kind] || 1.0) * (bucket.baseMult || 1.0);
      const items = bucket.items;
      for (let i = 0; i < items.length; i++) {
        const it = items[i];
        instDummy.position.set(it.x, it.y, it.z);
        instDummy.rotation.set(((i * 31) % 10 - 5) * 0.03, i * 1.1, ((i * 19) % 10 - 5) * 0.03);
        instDummy.scale.set(it.r * sc, it.r * it.sy * sc, it.r * sc);
        instDummy.updateMatrix();
        bucket.im.setMatrixAt(i, instDummy.matrix);
      }
      bucket.im.instanceMatrix.needsUpdate = true;
    }
  }

  function recomputeTargets(instant) {
    const p = PRESETS[state.currentPreset];
    const s = SEASONS[state.currentSeason];
    if (!p || !s) return;
    state.targetPreset = p;
    state.targetSeason = s;

    // Astronomical solar position (30.559°N Chengdu latitude + seasonal declination)
    let sunArr;
    if (state.currentPreset === "day") {
      sunArr = computeSolarPos(s.declination, s.dayHourAngle, 1380);
    } else if (state.currentPreset === "dusk") {
      const sunsetH = computeSunsetHourAngle(s.declination, s.duskTargetEl);
      sunArr = computeSolarPos(s.declination, sunsetH, 1380);
    } else {
      // High cool moonlight (el ~45°–54°) opposite the afternoon west sun
      sunArr = computeSolarPos(18.0 - s.declination * 0.25, -42.0, 1180);
    }
    targets.sunPos.set(sunArr[0], Math.max(sunArr[1], 140), sunArr[2]);
    targets.sunDir.copy(targets.sunPos).normalize();

    // Color temperature shift blended subtly with day/dusk solar hue
    targets.sunColor.setHex(p.sunColor);
    targets.sunDirColor.setHex(p.sunDirColor);
    if (state.currentPreset !== "night") {
      targets.sunTempTint.setHex(s.sunTempTint);
      targets.sunColor.lerp(targets.sunTempTint, 0.35);
      targets.sunDirColor.lerp(targets.sunTempTint, 0.25);
    }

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
    targets.fillColor.setHex(p.fillColor);
    targets.fillPos.set(-targets.sunPos.x * 0.65, 460, -targets.sunPos.z * 0.65);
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

    targets.groundColor.setHex(s.groundColor);
    targets.parkColor.setHex(s.parkColor);
    targets.hillTint.setHex(s.hillTint);
    targets.padColor.setHex(s.lotus.padColor);
    targets.podColor.setHex(s.lotus.podColor);
    targets.reedStalk.setHex(s.lotus.reedStalk);
    targets.reedPlume.setHex(s.lotus.reedPlume);
    targets.willowColor.setHex(s.willowColor);
    targets.cedarColor.setHex(s.cedarColor);
    targets.plumColor.setHex(s.plumColor);
    targets.shrubRed.setHex(s.shrubRed);
    targets.shrubGold.setHex(s.shrubGold);
    targets.shrubGreen.setHex(s.shrubGreen);
    targets.ginkgoSprayColor.setHex(s.ginkgoSprayColor);
    targets.ginkgoEmissive.setHex(s.ginkgoEmissive || 0x000000);
    const gkEmPresetScale = state.currentPreset === "night" ? (0.06 / 0.28)
      : state.currentPreset === "dusk" ? (0.22 / 0.28) : 1.0;
    state.targetGinkgoEmissiveInt = (s.ginkgoEmissiveInt || 0.0) * gkEmPresetScale;
    for (let i = 0; i < 4; i++) targets.leafTargets[i].setHex(s.foliage[i]);
    for (let i = 0; i < 2; i++) targets.leafTargets[4 + i].setHex(s.ginkgo[i]);

    // 3D particle style targets
    const p3 = s.p3d;
    targets.particleColor.setHex(p3.color);
    targets.particleEmissive.setHex(p3.emissive);
    const isNight = state.currentPreset === "night";
    state.targetParticleEmissive = (isNight && typeof p3.nightEmissiveInt === "number") ? p3.nightEmissiveInt : p3.emissiveInt;
    state.targetParticleScale = (isNight && p3.nightScale) ? p3.nightScale : p3.scale;

    const sa = state.infra && state.infra.seasonalAssets;
    if (sa && sa.groundMat && state.baseGroundTex && state.snowGroundTex) {
      const wantTex = state.currentSeason === "winter" ? state.snowGroundTex : state.baseGroundTex;
      if (sa.groundMat.map !== wantTex) sa.groundMat.map = wantTex;
    }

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
      if (sa.fallenLeaves.carpetMesh) sa.fallenLeaves.carpetMesh.visible = true;
    }
    if (sa && sa.ginkgo) {
      if (sa.ginkgo.shedIm) sa.ginkgo.shedIm.visible = !!s.ginkgoActiveShed;
      if (sa.ginkgo.sprayIm && s.ginkgoSprayScale > 0.2) sa.ginkgo.sprayIm.visible = true;
    }
    if (sa && sa.flowerImList) {
      for (let i = 0; i < sa.flowerImList.length; i++) {
        sa.flowerImList[i].visible = !!s.flowersVisible;
      }
    }
    if (state.heroSynergy && state.heroSynergy.flowers) {
      const hf = state.heroSynergy.flowers;
      for (let i = 0; i < hf.length; i++) {
        hf[i].visible = !!s.flowersVisible;
      }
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
    requestShadowUpdate();
  }

  function requestShadowUpdate() {
    if (state.renderer && state.renderer.shadowMap) {
      state.renderer.shadowMap.needsUpdate = true;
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

  function getSnowCover() {
    return snowUniforms.uSnowCover.value;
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
      u.uTurbidity.value = isSnap ? s.turbidity : lerpVal(u.uTurbidity.value, s.turbidity, t);
      u.uRayleigh.value = isSnap ? s.rayleigh : lerpVal(u.uRayleigh.value, s.rayleigh, t);
      u.uMie.value = isSnap ? s.mie : lerpVal(u.uMie.value, s.mie, t);
      u.uDayFactor.value = isSnap ? p.dayFactor : lerpVal(u.uDayFactor.value, p.dayFactor, t);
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

    // Physical water roughness/normal response by season
    const wm = state.infra && state.infra.waterMaterials;
    if (wm) {
      const rShift = s.waterRoughShift || 0;
      const syncWater = (mat, targetCol, spec) => {
        if (!mat) return;
        const targetR = Math.max(0.22, Math.min(0.42, spec.roughness + rShift));
        mat.color.lerp(targetCol, t);
        mat.roughness = isSnap ? targetR : lerpVal(mat.roughness, targetR, t);
        if (typeof spec.metalness === "number") {
          mat.metalness = isSnap ? spec.metalness : lerpVal(mat.metalness, spec.metalness, t);
        }
        if (typeof spec.envMapIntensity === "number") {
          mat.envMapIntensity = isSnap ? spec.envMapIntensity : lerpVal(mat.envMapIntensity, spec.envMapIntensity, t);
        }
        if (mat.normalScale && typeof spec.normalScale === "number") {
          const goalNS = spec.normalScale * (0.85 + 0.15 * s.waterSpeedMult);
          const ns = isSnap ? goalNS : lerpVal(mat.normalScale.x, goalNS, t);
          mat.normalScale.set(ns, ns);
        }
      };
      syncWater(wm.lakeMat, targets.lakeColor, p.water.lake);
      syncWater(wm.riverMat, targets.riverColor, p.water.river);
      syncWater(wm.canalMat, targets.canalColor, p.water.canal);
      syncWater(wm.rimMat, targets.rimColor, p.water.rim);
      syncWater(wm.poolMat, targets.poolColor, p.water.pool);
    }
    if (state.heroSynergy) {
      const syn = state.heroSynergy;
      // Hero mirror canals & reflecting pools
      for (let i = 0; i < syn.waterMats.length; i++) {
        const wmat = syn.waterMats[i];
        wmat.color.lerp(targets.canalColor, t);
        if (typeof p.water.canal.roughness === "number") {
          const goalR = Math.max(0.08, Math.min(0.65, p.water.canal.roughness + s.waterRoughShift));
          wmat.roughness = isSnap ? goalR : lerpVal(wmat.roughness, goalR, t);
        }
        if (typeof p.water.canal.envMapIntensity === "number") {
          wmat.envMapIntensity = isSnap ? p.water.canal.envMapIntensity : lerpVal(wmat.envMapIntensity, p.water.canal.envMapIntensity, t);
        }
      }
      // Hero ginkgos (eastGate & interdisciplinary)
      for (let i = 0; i < syn.ginkgoMats.length; i++) {
        const gmat = syn.ginkgoMats[i];
        gmat.color.lerp(targets.ginkgoSprayColor, t);
        gmat.emissive.lerp(targets.ginkgoEmissive, t);
        gmat.emissiveIntensity = isSnap
          ? state.targetGinkgoEmissiveInt
          : lerpVal(gmat.emissiveIntensity, state.targetGinkgoEmissiveInt, t);
      }
      const showHeroGinkgo = s.ginkgoSprayScale > 0.2;
      for (let i = 0; i < syn.ginkgos.length; i++) {
        syn.ginkgos[i].visible = showHeroGinkgo;
      }
      // Hero deciduous trees (teaching1, artCollege, comprehensive, plaza, bridge)
      for (let i = 0; i < syn.deciduousMats.length; i++) {
        syn.deciduousMats[i].color.lerp(targets.leafTargets[1], t);
      }
      // Hero willows (bridge & baishiBridge)
      for (let i = 0; i < syn.willowMats.length; i++) {
        syn.willowMats[i].color.lerp(targets.willowColor, t);
      }
      // Hero lawns (preserve textured greenRoof natural brightness with balanced seasonal multiply tint)
      const mappedLawnGoal = SYN_MAPPED_LAWN_TINT[state.currentSeason] || SYN_MAPPED_LAWN_TINT.summer;
      for (let i = 0; i < syn.lawnMats.length; i++) {
        const lm = syn.lawnMats[i];
        if (lm.hasMap) {
          _synTmpCol.copy(lm.baseColor).multiply(mappedLawnGoal);
          lm.mat.color.lerp(_synTmpCol, t);
        } else {
          lm.mat.color.lerp(targets.parkColor, t);
        }
      }
      // Hero hedges & vines (same balanced tint for textured southGate evergreen hedge)
      const mappedHedgeGoal = SYN_MAPPED_HEDGE_TINT[state.currentSeason] || SYN_MAPPED_HEDGE_TINT.summer;
      for (let i = 0; i < syn.hedgeMats.length; i++) {
        const hm = syn.hedgeMats[i];
        if (hm.hasMap) {
          _synTmpCol.copy(hm.baseColor).multiply(mappedHedgeGoal);
          hm.mat.color.lerp(_synTmpCol, t);
        } else {
          hm.mat.color.lerp(targets.shrubGreen, t);
        }
      }
    }

    // Let the physical upward-normal shader drive realistic snow drifts;
    // keep seasonalRoofMats gently synchronized (only slight tint boost so zero flat double-white clipping)
    const roofMats = state.osmBuildingsGroup && state.osmBuildingsGroup.userData && state.osmBuildingsGroup.userData.seasonalRoofMats;
    if (roofMats && roofMats.length) {
      state.curSnowAmount = isSnap ? s.snowAmount : lerpVal(state.curSnowAmount, s.snowAmount, t);
      const sn = state.curSnowAmount;
      for (let i = 0; i < roofMats.length; i++) {
        const rm = roofMats[i];
        if (!rm || !rm.userData || !rm.userData.baseColor) continue;
        rm.color.copy(rm.userData.baseColor).lerp(targets.snowColor, sn * 0.12);
        const baseR = typeof rm.userData.baseRoughness === "number" ? rm.userData.baseRoughness : 0.82;
        rm.roughness = lerpVal(baseR, 0.88, sn);
      }
    }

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
      // Winter deciduous canopy thinning (evergreen cedars stay 1.0!)
      if (sa.canopyIms) {
        const cs = s.canopyScale;
        const needScale =
          Math.abs(state.curCanopyScale.foliage - cs.foliage) > 0.008 ||
          Math.abs(state.curCanopyScale.ginkgo - cs.ginkgo) > 0.008 ||
          Math.abs(state.curCanopyScale.cherry - cs.cherry) > 0.008;
        if (needScale || isSnap) {
          state.curCanopyScale.foliage = isSnap ? cs.foliage : lerpVal(state.curCanopyScale.foliage, cs.foliage, t);
          state.curCanopyScale.ginkgo = isSnap ? cs.ginkgo : lerpVal(state.curCanopyScale.ginkgo, cs.ginkgo, t);
          state.curCanopyScale.cherry = isSnap ? cs.cherry : lerpVal(state.curCanopyScale.cherry, cs.cherry, t);
          updateCanopyScales(sa.canopyIms, state.curCanopyScale);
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
      if (sa.willowMat) sa.willowMat.color.lerp(targets.willowColor, t);
      if (sa.cedarMat) sa.cedarMat.color.lerp(targets.cedarColor, t);
      if (sa.plumMat) sa.plumMat.color.lerp(targets.plumColor, t);
      if (sa.shrubMats) {
        if (sa.shrubMats.loropetalumMat) sa.shrubMats.loropetalumMat.color.lerp(targets.shrubRed, t);
        if (sa.shrubMats.privetMat) sa.shrubMats.privetMat.color.lerp(targets.shrubGold, t);
        if (sa.shrubMats.boxwoodMat) sa.shrubMats.boxwoodMat.color.lerp(targets.shrubGreen, t);
      }
      if (sa.fallenLeaves) {
        const nextOp = isSnap ? s.fallenOpacity : lerpVal(sa.fallenLeaves.mat.opacity, s.fallenOpacity, t);
        sa.fallenLeaves.mat.opacity = nextOp;
        const hideLeaves = nextOp <= 0.015 && s.fallenOpacity <= 0.01;
        if (hideLeaves) sa.fallenLeaves.mesh.visible = false;
        if (sa.fallenLeaves.carpetMat) {
          const carpetGoal = Math.min(0.92, s.fallenOpacity * 0.96);
          const nextCOp = isSnap ? carpetGoal : lerpVal(sa.fallenLeaves.carpetMat.opacity, carpetGoal, t);
          sa.fallenLeaves.carpetMat.opacity = nextCOp;
          if (sa.fallenLeaves.carpetMesh) {
            sa.fallenLeaves.carpetMesh.visible = !(nextCOp <= 0.015 && carpetGoal <= 0.01);
          }
        }
      }
      // Round 11 & 16: Real fan-leaf ginkgo seasonal pure-gold color, backlit glow & winter bare-skeleton thinning
      if (sa.ginkgo && sa.ginkgo.sprayMat) {
        sa.ginkgo.sprayMat.color.lerp(targets.ginkgoSprayColor, t);
        sa.ginkgo.sprayMat.emissive.lerp(targets.ginkgoEmissive, t);
        sa.ginkgo.sprayMat.emissiveIntensity = isSnap
          ? state.targetGinkgoEmissiveInt
          : lerpVal(sa.ginkgo.sprayMat.emissiveIntensity, state.targetGinkgoEmissiveInt, t);
        const gk = sa.ginkgo;
        const targetS = s.ginkgoSprayScale;
        if (gk.sprayIm && gk.sprayItems && (Math.abs(state.curGinkgoSprayScale - targetS) > 0.01 || isSnap)) {
          state.curGinkgoSprayScale = isSnap ? targetS : lerpVal(state.curGinkgoSprayScale, targetS, t);
          const scMult = state.curGinkgoSprayScale;
          const items = gk.sprayItems;
          for (let i = 0; i < items.length; i++) {
            const it = items[i];
            instDummy.position.set(it.x, it.y, it.z);
            instDummy.rotation.set(it.rx, it.ry, it.rz);
            instDummy.scale.set(it.s * scMult, it.s * 0.92 * scMult, it.s * scMult);
            instDummy.updateMatrix();
            gk.sprayIm.setMatrixAt(i, instDummy.matrix);
          }
          gk.sprayIm.instanceMatrix.needsUpdate = true;
          gk.sprayIm.visible = scMult > 0.16;
        }
      }
      if (sa.particles3D && sa.particles3D.mat) {
        const pm = sa.particles3D.mat;
        pm.color.lerp(targets.particleColor, t);
        pm.emissive.lerp(targets.particleEmissive, t);
        pm.emissiveIntensity = isSnap ? state.targetParticleEmissive : lerpVal(pm.emissiveIntensity, state.targetParticleEmissive, t);
      }
      if (sa.lightPoolMat) {
        const nextOp = isSnap ? p.lightPoolOpacity : lerpVal(sa.lightPoolMat.opacity, p.lightPoolOpacity, t);
        const nextEm = isSnap ? p.lightPoolEmissive : lerpVal(sa.lightPoolMat.emissiveIntensity, p.lightPoolEmissive, t);
        sa.lightPoolMat.opacity = nextOp;
        sa.lightPoolMat.emissiveIntensity = nextEm;
        const showPools = nextOp > 0.015;
        if (sa.lightPoolMeshes) {
          for (let i = 0; i < sa.lightPoolMeshes.length; i++) {
            sa.lightPoolMeshes[i].visible = showPools;
          }
        }
      }
    }

    const cache = state.emissiveCache;
    for (let i = 0; i < cache.length; i++) {
      const item = cache[i];
      const goal = Math.min(2.2, item.base * p.emissiveScale);
      item.mat.emissiveIntensity = isSnap ? goal : lerpVal(item.mat.emissiveIntensity, goal, t);
    }
    const winMats = state.windowEmissiveCache;
    for (let i = 0; i < winMats.length; i++) {
      const mat = winMats[i];
      mat.emissiveIntensity = isSnap ? p.windowEmissive : lerpVal(mat.emissiveIntensity, p.windowEmissive, t);
    }
    const lampMats = state.lampGlobeCache;
    for (let i = 0; i < lampMats.length; i++) {
      const mat = lampMats[i];
      mat.emissiveIntensity = isSnap ? p.lampEmissive : lerpVal(mat.emissiveIntensity, p.lampEmissive, t);
    }
    const pls = state.nightPointLights;
    for (let i = 0; i < pls.length; i++) {
      const pl = pls[i];
      const nextI = isSnap ? p.pointLightIntensity : lerpVal(pl.intensity, p.pointLightIntensity, t);
      pl.intensity = nextI;
      pl.visible = nextI > 0.02;
    }
  }

  function update(dt, elapsed) {
    if (!state.scene) return;
    const safeDt = dt > 0 && dt < 0.2 ? dt : 0.016;
    const safeElapsed = elapsed || 0;
    const s = state.targetSeason;

    if (state.skyMat) state.skyMat.uniforms.uTime.value = safeElapsed;

    // Physical snowfall accumulation (0 -> 0.92 over ~5.5s in winter) & smooth melt back to 0
    snowUniforms.uSnowTime.value = safeElapsed;
    snowUniforms.uWindTime.value = safeElapsed;
    snowUniforms.uWindStrength.value = s.windSpeed || 1.0;
    const goalSnow = state.currentSeason === "winter" ? 0.92 : 0.0;
    const curSnow = snowUniforms.uSnowCover.value;
    if (curSnow < goalSnow) {
      snowUniforms.uSnowCover.value = Math.min(goalSnow, curSnow + safeDt * 0.18);
    } else if (curSnow > goalSnow) {
      snowUniforms.uSnowCover.value = Math.max(goalSnow, curSnow - safeDt * 0.34);
    }

    if (state.transitioning) {
      const alpha = 1.0 - Math.exp(-safeDt * 4.5);
      stepTransition(alpha);
      requestShadowUpdate();
      const distSq = state.sun.position.distanceToSquared(targets.sunPos);
      const expDiff = state.renderer ? Math.abs(state.renderer.toneMappingExposure - state.targetExposure) : 0;
      const ambDiff = Math.abs(state.ambient.intensity - state.targetPreset.ambientIntensity);
      const padDiff = Math.abs(state.curPadScale - s.lotus.padScale);
      const snowDiff = Math.abs(state.curSnowAmount - s.snowAmount);
      if (distSq < 1.0 && expDiff < 0.002 && ambDiff < 0.002 && padDiff < 0.01 && snowDiff < 0.01) {
        stepTransition(1.0);
        requestShadowUpdate();
        state.transitioning = false;
      }
    }

    // Seasonal physical water ripple drift (zero allocations)
    const wm = state.infra && state.infra.waterMaterials;
    const wMult = s.waterSpeedMult || 1.0;
    if (wm) {
      if (wm.lakeMat && wm.lakeMat.normalMap) {
        wm.lakeMat.normalMap.offset.x = (safeElapsed * 0.008 * wMult) % 1;
        wm.lakeMat.normalMap.offset.y = (safeElapsed * 0.005 * wMult) % 1;
      }
      if (wm.riverMat && wm.riverMat.normalMap) {
        wm.riverMat.normalMap.offset.x = (safeElapsed * 0.012 * wMult) % 1;
        wm.riverMat.normalMap.offset.y = (-safeElapsed * 0.009 * wMult) % 1;
      }
      if (wm.canalMat && wm.canalMat.normalMap) {
        wm.canalMat.normalMap.offset.x = (-safeElapsed * 0.007 * wMult) % 1;
        wm.canalMat.normalMap.offset.y = (safeElapsed * 0.008 * wMult) % 1;
      }
    }

    const sa = state.infra && state.infra.seasonalAssets;
    if (sa) {
      const windAmp = s.windSpeed || 1.0;

      // 14 soaring egrets circling smoothly above Mingyuan Lake, Long Bridge, 不高山 & Canal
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
          e.group.rotation.z = -0.14;
          const flap = Math.sin(safeElapsed * e.flapSpeed + e.phase * 2.0) * 0.42;
          e.leftWing.rotation.z = flap;
          e.rightWing.rotation.z = -flap;
        }
      }

      const stand = sa.standingEgrets;
      if (stand) {
        for (let i = 0; i < stand.length; i++) {
          const se = stand[i];
          se.neckPivot.rotation.x = Math.sin(safeElapsed * 0.8 + se.phase) * 0.12;
          se.neckPivot.rotation.y = Math.sin(safeElapsed * 0.45 + se.phase * 1.3) * 0.20;
        }
      }

      const ducks = sa.ducks;
      if (ducks) {
        for (let i = 0; i < ducks.length; i++) {
          const d = ducks[i];
          const ang = d.phase + safeElapsed * d.speed;
          const x = d.cx + Math.cos(ang) * d.rx;
          const z = d.cz + Math.sin(ang) * d.rz;
          const dx = -Math.sin(ang) * d.rx;
          const dz = Math.cos(ang) * d.rz;
          d.group.position.set(x, 0.12, z);
          d.group.rotation.y = Math.atan2(dx, dz);
          const pulse = 0.85 + ((safeElapsed * 0.65 * wMult + d.idx * 0.37) % 1.0) * 1.15;
          d.ripple.scale.set(pulse, 1, pulse);
        }
      }

      const pr = sa.pierRipples;
      if (pr) {
        for (let i = 0; i < pr.length; i++) {
          const r = pr[i];
          const sPulse = 0.90 + ((safeElapsed * 0.42 * wMult + r.phase) % 1.0) * 0.95;
          r.mesh.scale.set(sPulse, 1, sPulse);
        }
      }

      // Wind-coupled lakeside willow frond sway
      const willows = sa.willows;
      if (willows) {
        const wFreq = 0.85 + 0.35 * windAmp;
        for (let i = 0; i < willows.length; i++) {
          const w = willows[i];
          const gust = Math.sin(safeElapsed * wFreq + w.phase);
          w.crown.rotation.z = gust * 0.042 * windAmp;
          w.crown.rotation.x = Math.cos(safeElapsed * (wFreq * 0.82) + w.phase * 1.2) * 0.030 * windAmp;
        }
      }

      // Round 11: 550 Dynamic Shedding 3D Bilobed Ginkgo Leaves (autumn active!)
      const gk = sa.ginkgo;
      if (gk && gk.shedIm && gk.shedIm.visible && gk.trees && gk.trees.length) {
        const sPos = gk.shedPos;
        const sRot = gk.shedRot;
        const sSeed = gk.shedSeeds;
        const sRest = gk.shedRest;
        const sTreeIdx = gk.shedTreeIdx;
        const trees = gk.trees;
        const scnt = gk.shedCount;
        for (let i = 0; i < scnt; i++) {
          const i3 = i * 3;
          const spd = sSeed[i3];
          const ph = sSeed[i3 + 1];
          const sc = sSeed[i3 + 2];
          let x = sPos[i3], y = sPos[i3 + 1], z = sPos[i3 + 2];

          if (sRest[i] > 0) {
            sRest[i] -= safeDt;
            if (sRest[i] <= 0) {
              // Recycle back into source ginkgo tree crown
              const tr = trees[sTreeIdx[i] % trees.length];
              const a = ph + safeElapsed * 0.7;
              const r = ((i * 37) % 100) / 100 * tr.crownR * 0.9;
              x = tr.x + Math.cos(a) * r;
              y = tr.baseY + tr.trunkH * 0.6 + (((i * 53) % 100) / 100) * tr.height * 0.38;
              z = tr.z + Math.sin(a) * r;
              sPos[i3] = x; sPos[i3 + 1] = y; sPos[i3 + 2] = z;
              instDummy.position.set(x, y, z);
              instDummy.rotation.set(sRot[i3], sRot[i3 + 1], sRot[i3 + 2]);
              instDummy.scale.setScalar(sc);
            } else {
              const fade = sRest[i] < 0.4 ? Math.max(0.02, sRest[i] / 0.4) : 1.0;
              instDummy.position.set(x, y, z);
              instDummy.rotation.set(0, sRot[i3 + 1], 0);
              instDummy.scale.setScalar(sc * fade);
            }
            instDummy.updateMatrix();
            gk.shedIm.setMatrixAt(i, instDummy.matrix);
            continue;
          }

          // Pendulum swing + spiral tumbling descent driven by seasonal wind
          const swingX = Math.sin(safeElapsed * 2.2 * spd + ph) * 2.4 * windAmp;
          const swingZ = Math.cos(safeElapsed * 1.9 * spd + ph * 1.3) * 1.8 * windAmp;
          x += (s.windDir[0] * 0.35 * spd + swingX) * safeDt;
          y += (-2.85 * spd + Math.sin(safeElapsed * 3.0 + ph) * 0.55) * safeDt;
          z += (s.windDir[2] * 0.35 * spd + swingZ) * safeDt;

          const surfY = sampleSurfaceHeight(x, z);
          if (y <= surfY + 0.16) {
            y = surfY + 0.16;
            sRest[i] = 1.6 + (spd * 0.9);
            sPos[i3] = x; sPos[i3 + 1] = y; sPos[i3 + 2] = z;
            instDummy.position.set(x, y, z);
            instDummy.rotation.set(0, sRot[i3 + 1], 0);
            instDummy.scale.setScalar(sc);
            instDummy.updateMatrix();
            gk.shedIm.setMatrixAt(i, instDummy.matrix);
            continue;
          }

          sPos[i3] = x; sPos[i3 + 1] = y; sPos[i3 + 2] = z;
          sRot[i3] += (2.4 * spd) * safeDt;
          sRot[i3 + 1] += (1.7 * spd) * safeDt;
          sRot[i3 + 2] += (2.9 * spd) * safeDt;
          instDummy.position.set(x, y, z);
          instDummy.rotation.set(sRot[i3], sRot[i3 + 1], sRot[i3 + 2]);
          instDummy.scale.setScalar(sc);
          instDummy.updateMatrix();
          gk.shedIm.setMatrixAt(i, instDummy.matrix);
        }
        gk.shedIm.instanceMatrix.needsUpdate = true;
      }

      // 600 3D Aerodynamic Tumbling Particles with Euler drag + real surface collision & landing
      const pt = sa.particles3D;
      if (pt && pt.im) {
        const p3 = s.p3d;
        const pos = pt.pos;
        const rot = pt.rot;
        const rs = pt.rotSpeed;
        const seeds = pt.seeds;
        const rest = state.pRestTimer;
        const vel = state.pVel;
        const sc = state.targetParticleScale;
        const count = pt.count;
        const isFireflyNight = state.currentSeason === "summer" && state.currentPreset === "night";
        const canLand = p3.speedY < -0.5;
        for (let i = 0; i < count; i++) {
          const i3 = i * 3;
          const spd = seeds[i3];
          const ph = seeds[i3 + 1];
          const amp = seeds[i3 + 2];
          let x = pos[i3], y = pos[i3 + 1], z = pos[i3 + 2];

          if (rest && rest[i] > 0) {
            // Resting flat on rooftop, bridge deck, hill, or ground (fades down in final 0.45s)
            rest[i] -= safeDt;
            const rt = rest[i];
            if (rt <= 0) {
              x = -820 + ((i * 73.1 + safeElapsed * 19.3) % 1440);
              z = -500 + ((i * 97.7 + safeElapsed * 13.7) % 920);
              y = 74.0 + (i % 18);
              pos[i3] = x; pos[i3 + 1] = y; pos[i3 + 2] = z;
              if (vel) { vel[i3] = 0; vel[i3 + 1] = 0; vel[i3 + 2] = 0; }
              instDummy.position.set(x, y, z);
              instDummy.rotation.set(rot[i3], rot[i3 + 1], rot[i3 + 2]);
              instDummy.scale.set(sc[0], sc[1], sc[2]);
            } else {
              const fade = rt < 0.45 ? Math.max(0.01, rt / 0.45) : 1.0;
              instDummy.position.set(x, y, z);
              instDummy.rotation.set(0, rot[i3 + 1], 0);
              instDummy.scale.set(sc[0] * fade, sc[1] * fade, sc[2] * fade);
            }
            instDummy.updateMatrix();
            pt.im.setMatrixAt(i, instDummy.matrix);
            continue;
          }

          // Spatially coherent 3D wind gust field + Euler velocity damping
          const gustX = p3.driftX * spd + Math.sin(z * 0.012 + safeElapsed * 0.75 + ph) * amp * 2.8 * windAmp;
          const gustZ = p3.driftZ * spd + Math.cos(x * 0.011 + safeElapsed * 0.62 + ph) * amp * 2.4 * windAmp;
          const termY = p3.speedY * spd + Math.sin(safeElapsed * 1.8 + ph) * amp * 0.65;
          if (vel) {
            const drag = Math.min(1.0, safeDt * 2.6);
            vel[i3] += (gustX - vel[i3]) * drag;
            vel[i3 + 1] += (termY - vel[i3 + 1]) * drag;
            vel[i3 + 2] += (gustZ - vel[i3 + 2]) * drag;
            x += vel[i3] * safeDt;
            y += vel[i3 + 1] * safeDt;
            z += vel[i3 + 2] * safeDt;
          } else {
            x += gustX * safeDt;
            y += termY * safeDt;
            z += gustZ * safeDt;
          }

          if (x < -820) x += 1440;
          else if (x > 620) x -= 1440;
          if (z < -500) z += 920;
          else if (z > 420) z -= 920;

          if (canLand && rest) {
            const surfY = sampleSurfaceHeight(x, z);
            if (y <= surfY + 0.14) {
              y = surfY + 0.14;
              rest[i] = 1.5 + Math.min(1.5, spd * 1.1);
              rot[i3] = 0; rot[i3 + 2] = 0;
              pos[i3] = x; pos[i3 + 1] = y; pos[i3 + 2] = z;
              instDummy.position.set(x, y, z);
              instDummy.rotation.set(0, rot[i3 + 1], 0);
              instDummy.scale.set(sc[0], sc[1], sc[2]);
              instDummy.updateMatrix();
              pt.im.setMatrixAt(i, instDummy.matrix);
              continue;
            }
          } else if (y < 1.5) {
            y = 86.0;
          } else if (y > 88.0) {
            y = 2.0;
          }
          pos[i3] = x; pos[i3 + 1] = y; pos[i3 + 2] = z;

          const rx = (rot[i3] += rs[i3] * p3.spinMult * safeDt);
          const ry = (rot[i3 + 1] += rs[i3 + 1] * p3.spinMult * safeDt);
          const rz = (rot[i3 + 2] += rs[i3 + 2] * p3.spinMult * safeDt);

          instDummy.position.set(x, y, z);
          instDummy.rotation.set(rx, ry, rz);
          const pulse = isFireflyNight ? (0.55 + 0.55 * Math.sin(safeElapsed * 3.1 + ph * 2.0)) : 1.0;
          instDummy.scale.set(sc[0] * pulse, sc[1] * pulse, sc[2] * pulse);
          instDummy.updateMatrix();
          pt.im.setMatrixAt(i, instDummy.matrix);
        }
        pt.im.instanceMatrix.needsUpdate = true;
      }
    }
  }

  const api = { init, setPreset, getPreset, setSeason, getSeason, getSnowCover, getSynergyStats, requestShadowUpdate, update };
  return api;
})();
