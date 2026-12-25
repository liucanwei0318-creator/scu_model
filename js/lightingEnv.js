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
            "  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.66, 0.71, 0.77), gkSnow);",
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
                  "  float scuSparkle = smoothstep(0.88, 0.99, scuSnowNoise(vSnowWorldPos.xz * 1.45 + vec2(uSnowTime * 0.18, -uSnowTime * 0.12))) * 0.04 * scuSnowMask;",
                  "  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.66, 0.71, 0.77) + vec3(scuSparkle), scuSnowMask);",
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
      bgColor: 0xbecad4,
      fogColor: 0xbecad4,
      fogDensity: 0.00022,
      exposure: 1.02,
      skyTop: 0x2b5280,
      skyMid: 0x6e92b5,
      skyBottom: 0xc4d2de,
      sunColor: 0xfff0d8,
      sunDirColor: 0xfff2dc,
      sunStrength: 0.56,
      sunIntensity: 2.85,
      shadowBias: -0.00034,
      shadowNormalBias: 0.09,
      fillColor: 0x8eaac7,
      fillPos: [-780, 440, -680],
      fillIntensity: 0.35,
      hemiSky: 0xa4c0dc,
      hemiGround: 0x4c5446,
      hemiIntensity: 0.62,
      ambientColor: 0xd8e2ec,
      ambientIntensity: 0.14,
      starIntensity: 0.0,
      dayFactor: 1.0,
      emissiveScale: 0.35,
      windowEmissive: 0.0,
      lampEmissive: 0.06,
      lightPoolOpacity: 0.0,
      lightPoolEmissive: 0.0,
      dynamicLampIntensity: 0.0,
      waterLampStrength: 0.0,
      waterSunSpec: 0.72,
      water: {
        lake: { color: 0x253e4a, roughness: 0.10, metalness: 0.06, envMapIntensity: 1.25, normalScale: 0.055 },
        river: { color: 0x2a4552, roughness: 0.12, metalness: 0.06, envMapIntensity: 1.20, normalScale: 0.065 },
        canal: { color: 0x274352, roughness: 0.10, metalness: 0.06, envMapIntensity: 1.35, normalScale: 0.050 },
        rim: { color: 0x706c64, roughness: 0.88 },
        pool: { color: 0x2e5e6b, roughness: 0.10, metalness: 0.08 }
      }
    },
    dusk: {
      bgColor: 0x624d4e,
      fogColor: 0x866256,
      fogDensity: 0.00032,
      exposure: 0.98,
      skyTop: 0x18223d,
      skyMid: 0x4c5573,
      skyBottom: 0xd18a5c,
      sunColor: 0xffa860,
      sunDirColor: 0xffbe78,
      sunStrength: 0.88,
      sunIntensity: 2.40,
      shadowBias: -0.00042,
      shadowNormalBias: 0.14,
      fillColor: 0x55648a,
      fillPos: [920, 460, -600],
      fillIntensity: 0.28,
      hemiSky: 0x6d7798,
      hemiGround: 0x2b2421,
      hemiIntensity: 0.42,
      ambientColor: 0x302e3b,
      ambientIntensity: 0.09,
      starIntensity: 0.24,
      dayFactor: 0.42,
      emissiveScale: 1.35,
      windowEmissive: 1.25,
      lampEmissive: 1.60,
      lightPoolOpacity: 0.42,
      lightPoolEmissive: 0.85,
      dynamicLampIntensity: 110.0,
      waterLampStrength: 0.85,
      waterSunSpec: 0.95,
      water: {
        lake: { color: 0x1f3142, roughness: 0.09, metalness: 0.06, envMapIntensity: 1.35, normalScale: 0.060 },
        river: { color: 0x233748, roughness: 0.11, metalness: 0.06, envMapIntensity: 1.30, normalScale: 0.070 },
        canal: { color: 0x213548, roughness: 0.09, metalness: 0.06, envMapIntensity: 1.40, normalScale: 0.055 },
        rim: { color: 0x625a54, roughness: 0.88 },
        pool: { color: 0x244958, roughness: 0.10, metalness: 0.08 }
      }
    },
    night: {
      bgColor: 0x070d19,
      fogColor: 0x091120,
      fogDensity: 0.00032,
      exposure: 0.94,
      skyTop: 0x030710,
      skyMid: 0x081224,
      skyBottom: 0x112036,
      sunColor: 0x7ea2d4,
      sunDirColor: 0xa4c2ea,
      sunStrength: 0.34,
      sunIntensity: 0.34,
      shadowBias: -0.00034,
      shadowNormalBias: 0.10,
      fillColor: 0x2d3e5e,
      fillPos: [-680, 420, 620],
      fillIntensity: 0.12,
      hemiSky: 0x2c4470,
      hemiGround: 0x141c2c,
      hemiIntensity: 0.23,
      ambientColor: 0x14223a,
      ambientIntensity: 0.065,
      starIntensity: 1.0,
      dayFactor: 0.04,
      emissiveScale: 1.95,
      windowEmissive: 1.65,
      lampEmissive: 2.15,
      lightPoolOpacity: 0.68,
      lightPoolEmissive: 1.35,
      dynamicLampIntensity: 210.0,
      waterLampStrength: 1.45,
      waterSunSpec: 0.28,
      water: {
        lake: { color: 0x0c1724, roughness: 0.10, metalness: 0.06, envMapIntensity: 0.92, normalScale: 0.045 },
        river: { color: 0x0e1a28, roughness: 0.12, metalness: 0.06, envMapIntensity: 0.88, normalScale: 0.052 },
        canal: { color: 0x0d1928, roughness: 0.10, metalness: 0.06, envMapIntensity: 0.98, normalScale: 0.040 },
        rim: { color: 0x424a56, roughness: 0.88 },
        pool: { color: 0x122a38, roughness: 0.12, metalness: 0.08 }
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
      sunTempTint: 0xfff3de,
      windSpeed: 1.05,
      windDir: [3.2, -3.4, 1.4],
      waterSpeedMult: 1.0,
      waterRoughShift: 0.0,
      snowAmount: 0.0,
      canopyScale: { foliage: 1.0, ginkgo: 0.94, cherry: 1.06 },
      groundColor: 0x9ab384,
      parkColor: 0x527344,
      hillTint: 0xb0c29e,
      exposureOffset: 0.0,
      fogDensityMult: 1.12,
      fogTint: 0xc4d0cc,
      fogTintMix: 0.18,
      waterTint: 0x9ab8c0,
      waterTintMix: 0.18,
      foliage: [0x456b3c, 0x527a46, 0x3a5c33, 0xc99ca8],
      ginkgo: [0x6d944a, 0x7ca355],
      ginkgoSprayColor: 0x789e4e,
      ginkgoEmissive: 0x000000,
      ginkgoEmissiveInt: 0.0,
      ginkgoSprayScale: 0.90,
      ginkgoActiveShed: false,
      willowColor: 0xc5d8b2,
      cedarColor: 0xc0ceb8,
      plumColor: 0x693a46,
      shrubRed: 0x6f353b,
      shrubGold: 0x8f9c46,
      shrubGreen: 0x35502d,
      flowersVisible: true,
      fallenOpacity: 0.0,
      lotus: {
        padVisible: true, padScale: 0.64, padColor: 0x84a874,
        stemVisible: true, pinkVisible: false, whiteVisible: false,
        budVisible: true, podVisible: false, podColor: 0x6b7d46,
        reedStalk: 0x5c7d48, reedPlume: 0xc4b8a0
      },
      p3d: {
        color: 0xd9a8b8, emissive: 0x2a0f18, emissiveInt: 0.06,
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
      sunTempTint: 0xfff7ea,
      windSpeed: 0.72,
      windDir: [1.5, 0.9, 1.1],
      waterSpeedMult: 0.85,
      waterRoughShift: -0.01,
      snowAmount: 0.0,
      canopyScale: { foliage: 1.0, ginkgo: 1.0, cherry: 1.0 },
      groundColor: 0x8ea67c,
      parkColor: 0x4b683e,
      hillTint: 0xffffff,
      exposureOffset: 0.0,
      fogDensityMult: 1.0,
      fogTint: 0xbecad4,
      fogTintMix: 0.0,
      waterTint: 0xffffff,
      waterTintMix: 0.0,
      foliage: [0x364d2f, 0x425c38, 0x2c4027, 0x4d663e],
      ginkgo: [0x8b8a42, 0x99984c],
      ginkgoSprayColor: 0x4d733c,
      ginkgoEmissive: 0x000000,
      ginkgoEmissiveInt: 0.0,
      ginkgoSprayScale: 1.0,
      ginkgoActiveShed: false,
      willowColor: 0xb8c8a8,
      cedarColor: 0xb8c8b0,
      plumColor: 0x5f343d,
      shrubRed: 0x693137,
      shrubGold: 0x829140,
      shrubGreen: 0x2f4828,
      flowersVisible: true,
      fallenOpacity: 0.0,
      lotus: {
        padVisible: true, padScale: 1.0, padColor: 0xffffff,
        stemVisible: true, pinkVisible: true, whiteVisible: true,
        budVisible: true, podVisible: true, podColor: 0x6d7840,
        reedStalk: 0x526b3e, reedPlume: 0xc2b69e
      },
      p3d: {
        color: 0xdcb862, emissive: 0xd9a848, emissiveInt: 0.0, nightEmissiveInt: 1.45,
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
      sunTempTint: 0xffd9a3,
      windSpeed: 1.25,
      windDir: [3.8, -4.2, -1.6],
      waterSpeedMult: 1.18,
      waterRoughShift: 0.01,
      snowAmount: 0.0,
      canopyScale: { foliage: 0.94, ginkgo: 0.98, cherry: 0.90 },
      groundColor: 0x9fa374,
      parkColor: 0x626c42,
      hillTint: 0xc0ae82,
      exposureOffset: -0.02,
      fogDensityMult: 1.18,
      fogTint: 0xcab89e,
      fogTintMix: 0.22,
      waterTint: 0x8ea2aa,
      waterTintMix: 0.16,
      foliage: [0x596e3c, 0xcaa03b, 0xb56d34, 0xd6ad48],
      ginkgo: [0xcaa03b, 0xd6ad48],
      ginkgoSprayColor: 0xcfa43e,
      ginkgoEmissive: 0x000000,
      ginkgoEmissiveInt: 0.0,
      ginkgoSprayScale: 1.0,
      ginkgoActiveShed: true,
      willowColor: 0xd4c486,
      cedarColor: 0xb8c4a8,
      plumColor: 0x623632,
      shrubRed: 0x6e3630,
      shrubGold: 0x9e8b3c,
      shrubGreen: 0x3b4d2b,
      flowersVisible: true,
      fallenOpacity: 0.94,
      lotus: {
        padVisible: true, padScale: 0.88, padColor: 0xa89862,
        stemVisible: true, pinkVisible: false, whiteVisible: false,
        budVisible: false, podVisible: true, podColor: 0x786036,
        reedStalk: 0x827446, reedPlume: 0xc2b28c
      },
      p3d: {
        color: 0xcfa43e, emissive: 0x000000, emissiveInt: 0.0,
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
      sunTempTint: 0xdce8f8,
      windSpeed: 1.45,
      windDir: [2.2, -5.6, 1.8],
      waterSpeedMult: 1.32,
      waterRoughShift: 0.03,
      snowAmount: 1.0,
      canopyScale: { foliage: 0.68, ginkgo: 0.58, cherry: 0.60 }, // Deciduous thinning; cedars stay 1.0!
      groundColor: 0xb0bcc0,
      parkColor: 0x94a2a8,
      hillTint: 0xb0bac8,
      exposureOffset: -0.05,
      fogDensityMult: 1.35,
      fogTint: 0xaebac8,
      fogTintMix: 0.28,
      waterTint: 0x7f95a8,
      waterTintMix: 0.24,
      foliage: [0x768584, 0x849494, 0x617072, 0xa8b4be],
      ginkgo: [0x99a2aa, 0xa6afb8],
      ginkgoSprayColor: 0x8d979f,
      ginkgoEmissive: 0x000000,
      ginkgoEmissiveInt: 0.0,
      ginkgoSprayScale: 0.12,
      ginkgoActiveShed: false,
      willowColor: 0xaab4b0,
      cedarColor: 0xb0beb0,    // Evergreen conifers remain rich dark green!
      plumColor: 0x6e5f66,
      shrubRed: 0x736366,
      shrubGold: 0x909384,
      shrubGreen: 0x50625a,
      flowersVisible: false,
      fallenOpacity: 0.0,
      lotus: {
        padVisible: false, padScale: 0.5, padColor: 0x645e52,
        stemVisible: true, pinkVisible: false, whiteVisible: false,
        budVisible: false, podVisible: true, podColor: 0x524538,
        reedStalk: 0x7d776a, reedPlume: 0xb5b1a8
      },
      p3d: {
        color: 0xd8e0e8, emissive: 0x1c2633, emissiveInt: 0.10,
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
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }

  function makeSkyCubeEnv(topHex, midHex, horizHex, groundTop, groundBot, orbColor, orbAlpha, size) {
    const sz = size || 256;
    const mk = fn => {
      const c = document.createElement("canvas");
      c.width = sz; c.height = sz;
      fn(c.getContext("2d"));
      return c;
    };
    const side = withOrb => mk(ctx => {
      const g = ctx.createLinearGradient(0, 0, 0, sz);
      g.addColorStop(0.0, topHex);
      g.addColorStop(0.32, midHex);
      g.addColorStop(0.50, horizHex);
      g.addColorStop(0.58, groundTop);
      g.addColorStop(1.0, groundBot);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, sz, sz);
      // Soft procedural cloud wisps in upper sky band so PMREM & water reflections match sky dome
      const isNightEnv = topHex === "#03070e" || topHex === "#030710";
      ctx.save();
      const cloudCol = isNightEnv ? "rgba(42,60,92,0.12)" : (horizHex === "#d18a5c" ? "rgba(255,186,132,0.18)" : "rgba(240,245,252,0.20)");
      ctx.fillStyle = cloudCol;
      const wisps = [
        [0.18, 0.24, 0.26, 0.045], [0.58, 0.18, 0.30, 0.05], [0.80, 0.32, 0.22, 0.036],
        [0.34, 0.36, 0.28, 0.038], [0.68, 0.39, 0.19, 0.028]
      ];
      for (let wi = 0; wi < wisps.length; wi++) {
        const [wx, wy, rx, ry] = wisps[wi];
        ctx.beginPath();
        ctx.ellipse(wx * sz, wy * sz, rx * sz, ry * sz, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      if (withOrb && orbAlpha > 0) {
        const rg = ctx.createRadialGradient(sz * 0.5, sz * 0.40, sz * 0.03, sz * 0.5, sz * 0.40, sz * 0.42);
        rg.addColorStop(0, orbColor);
        rg.addColorStop(1, "rgba(0,0,0,0)");
        ctx.save();
        ctx.globalAlpha = orbAlpha;
        ctx.fillStyle = rg;
        ctx.fillRect(0, 0, sz, sz);
        ctx.restore();
      }
    });
    const cube = new THREE.CubeTexture([
      side(false), side(true),
      mk(ctx => { ctx.fillStyle = topHex; ctx.fillRect(0, 0, sz, sz); }),
      mk(ctx => { ctx.fillStyle = groundBot; ctx.fillRect(0, 0, sz, sz); }),
      side(false), side(true)
    ]);
    cube.colorSpace = THREE.SRGBColorSpace;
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

  function bakePmremEnv(renderer, topHex, midHex, horizHex, groundTop, groundBot, orbColor, orbAlpha) {
    const cube = makeSkyCubeEnv(topHex, midHex, horizHex, groundTop, groundBot, orbColor, orbAlpha, 256);
    if (!renderer || typeof THREE.PMREMGenerator !== "function") return cube;
    let pmrem = null;
    try {
      pmrem = new THREE.PMREMGenerator(renderer);
      if (typeof pmrem.compileCubemapShader === "function") pmrem.compileCubemapShader();
      const rt = pmrem.fromCubemap(cube);
      cube.dispose();
      pmrem.dispose();
      return (rt && rt.texture) ? rt.texture : cube;
    } catch (e) {
      if (pmrem) pmrem.dispose();
      return cube;
    }
  }

  function clearLegacySharedEnv(groups) {
    const legacyEnv = (window.SCU_UTILS && window.SCU_UTILS.SHARED_SKY_ENV) || window.SHARED_SKY_ENV;
    if (!legacyEnv) return;
    for (let i = 0; i < groups.length; i++) {
      const grp = groups[i];
      if (!grp) continue;
      grp.traverse(obj => {
        if (!obj.isMesh || !obj.material) return;
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (let m = 0; m < mats.length; m++) {
          const mat = mats[m];
          if (mat && mat.envMap === legacyEnv) {
            mat.envMap = null;
            mat.needsUpdate = true;
          }
        }
      });
    }
  }

  function init(ctx) {
    state.scene = ctx.scene;
    state.renderer = ctx.renderer;
    state.camera = ctx.camera || null;
    state.controls = ctx.controls || null;
    state.infra = ctx.infra;
    state.osmBuildingsGroup = ctx.osmBuildingsGroup;
    state.heroesGroup = ctx.heroesGroup;
    if (typeof state.maxDynamicLamps !== "number") state.maxDynamicLamps = 10;
    state.lastLampCamPos = new THREE.Vector3(1e9, 1e9, 1e9);
    state.activeLampPosList = [];
    state.lampCandidateIdx = [];

    if (state.infra && state.infra.seasonalAssets && state.infra.seasonalAssets.groundMat) {
      state.baseGroundTex = state.infra.seasonalAssets.groundMat.map;
      state.snowGroundTex = makeSnowGroundTex();
    }

    state.envMaps.day = bakePmremEnv(
      state.renderer, "#2b5280", "#6e92b5", "#c4d2de", "#4c5446", "#333930", "#fff0d8", 0.78
    );
    state.envMaps.dusk = bakePmremEnv(
      state.renderer, "#18223d", "#4c5573", "#d18a5c", "#2b2421", "#1a1514", "#ffbe78", 0.72
    );
    // Darker night PMREM (~55% dimmed) so unlit plaza tiles & asphalt stay genuinely dark
    state.envMaps.night = bakePmremEnv(
      state.renderer, "#03070e", "#08101f", "#101b2e", "#0a0f18", "#05080f", "#7a98c4", 0.22
    );

    clearLegacySharedEnv([
      state.heroesGroup,
      state.osmBuildingsGroup,
      state.infra && state.infra.waterGroup,
      state.infra && state.infra.sportsGroup
    ]);

    // Physical Rayleigh + Mie Atmospheric Scattering Sky Dome (radius 3200 fits well inside far=4200!)
    const skyGeo = new THREE.SphereGeometry(3200, 40, 24);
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
        "float valueNoise(vec2 p) {",
        "  vec2 i = floor(p);",
        "  vec2 f = fract(p);",
        "  f = f * f * (3.0 - 2.0 * f);",
        "  float a = hash21(i);",
        "  float b = hash21(i + vec2(1.0, 0.0));",
        "  float c = hash21(i + vec2(0.0, 1.0));",
        "  float d = hash21(i + vec2(1.0, 1.0));",
        "  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);",
        "}",
        "float fbmClouds(vec2 p) {",
        "  float v = 0.0;",
        "  float a = 0.50;",
        "  mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);",
        "  for (int i = 0; i < 4; i++) {",
        "    v += a * valueNoise(p);",
        "    p = rot * p * 2.03 + vec2(1.7, 9.2);",
        "    a *= 0.50;",
        "  }",
        "  return v;",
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
        "  // Restrained multi-layer procedural FBM clouds (altocumulus + wispy cirrus)",
        "  if (d.y > 0.025) {",
        "    float cFade = smoothstep(0.03, 0.24, d.y) * (1.0 - smoothstep(0.90, 1.0, d.y) * 0.18);",
        "    vec2 cuv = d.xz / (d.y + 0.18) * 1.45 + vec2(uTime * 0.004, -uTime * 0.0025);",
        "    float nAlto = fbmClouds(cuv);",
        "    float nCirrus = fbmClouds(cuv * vec2(2.4, 0.95) + vec2(7.3, -4.1) + vec2(uTime * 0.002, 0.0));",
        "    float cAlto = smoothstep(0.41, 0.72, nAlto) * 0.74;",
        "    float cCirrus = smoothstep(0.52, 0.80, nCirrus) * 0.38;",
        "    float cDensity = clamp(cAlto + cCirrus * (1.0 - cAlto * 0.55), 0.0, 0.78) * cFade;",
        "    float sunCatch = smoothstep(-0.15, 0.85, cosTheta);",
        "    // Sample slightly toward sun for soft underside shading",
        "    float nShade = fbmClouds(cuv + sd.xz * 0.08);",
        "    float lit = clamp(0.58 + (nAlto - nShade) * 2.5, 0.22, 1.0);",
        "    vec3 dayCloud = mix(midColor * 1.12, vec3(0.95, 0.96, 0.99), 0.76 * lit);",
        "    vec3 duskCloudBase = mix(midColor * 0.88, vec3(0.36, 0.33, 0.44), 0.45);",
        "    vec3 duskCloudLit = mix(duskCloudBase, sunColor * 1.14, clamp(0.28 + 0.68 * sunCatch * lit, 0.0, 1.0));",
        "    vec3 nightCloud = mix(midColor, topColor, 0.40) * 1.25;",
        "    float duskW = clamp(1.0 - abs(uDayFactor - 0.42) * 2.8, 0.0, 1.0);",
        "    float dayW = smoothstep(0.45, 0.85, uDayFactor);",
        "    vec3 cCol = mix(nightCloud, duskCloudLit, duskW);",
        "    cCol = mix(cCol, dayCloud, dayW);",
        "    float nightAlphaScale = mix(0.20, 0.78, smoothstep(0.06, 0.36, uDayFactor));",
        "    col = mix(col, cCol, cDensity * nightAlphaScale);",
        "  }",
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

    // DynamicLampLightPool: 10 real physical PointLights (decay: 2) snapped to the nearest streetlamps
    state.dynamicLampLights = [];
    for (let i = 0; i < 10; i++) {
      const pl = new THREE.PointLight(0xffb860, 0.0, 42, 2.0);
      pl.position.set(0, -100, 0);
      pl.castShadow = false;
      pl.visible = false;
      state.scene.add(pl);
      state.dynamicLampLights.push(pl);
    }
    state.lampPositions = (state.infra && state.infra.seasonalAssets && state.infra.seasonalAssets.lampPositions) || [];

    // Camera-distance-culled landmark architectural accent wall-wash pool (MAX 6 active PointLights!)
    state.landmarkAccentLights = [];
    state.landmarkAccentAnchors = [];
    state.lastAccentCamPos = new THREE.Vector3(1e9, 1e9, 1e9);
    state.accentCandidateIdx = [];
    state.activeAccentAnchors = [];
    const AN = (window.SCU_OSM_DATA && window.SCU_OSM_DATA.anchors) || {};
    const addAccent = (x, y, z, color, dist, nightI, duskI) => {
      state.landmarkAccentAnchors.push({ x, y, z, color, dist: dist || 60, nightI, duskI });
    };
    const addLocalAccents = (anc, rotDeg, sc, defs) => {
      if (!anc) return;
      const rad = THREE.MathUtils.degToRad(rotDeg);
      const c = Math.cos(rad), s = Math.sin(rad);
      defs.forEach(d => {
        addAccent(
          anc.cx + (d.lx * c + d.lz * s) * sc,
          d.ly * sc,
          anc.cz + (-d.lx * s + d.lz * c) * sc,
          d.color, d.dist, d.nightI, d.duskI
        );
      });
    };
    // 1. Library (calibrated scale [2.38, 1.25, 2.38])
    addLocalAccents(AN.library, 136, 2.38, [
      { lx: -12, ly: 2.3, lz: -22.5, color: 0xffc680, dist: 58, nightI: 260, duskI: 115 },
      { lx: 12,  ly: 4.5, lz: -23.5, color: 0xffcca0, dist: 62, nightI: 240, duskI: 100 },
      { lx: -21, ly: 2.2, lz: 0,     color: 0xffbe72, dist: 54, nightI: 250, duskI: 110 },
      { lx: -4,  ly: 13.0, lz: -18,  color: 0x9ec0e8, dist: 85, nightI: 220, duskI: 90 }
    ]);
    // 2. Teaching 1 & Waterfront Auditorium (lakeside front facing Mingyuan Lake)
    addAccent(-138, 14, 128, 0xffcc8c, 85, 340, 120);
    addAccent(-84, 14, 138, 0xffcca0, 82, 310, 110);
    // 3. Comprehensive B/C (calibrated center 198.16, 186.88)
    addAccent(184, 13, 198, 0xffc888, 68, 230, 100);
    addAccent(212, 13, 168, 0xffca96, 65, 220, 95);
    // 4. Art College
    if (AN.artCollege) {
      addAccent(AN.artCollege.cx - 16, 10, AN.artCollege.cz + 18, 0xffd096, 62, 215, 92);
      addAccent(AN.artCollege.cx + 18, 10, AN.artCollege.cz - 14, 0xffca90, 60, 205, 88);
    }
    // 5. Interdisciplinary 55m (calibrated 594, -355)
    if (AN.interdisciplinary) {
      addAccent(AN.interdisciplinary.cx - 20, 12, AN.interdisciplinary.cz + 16, 0xffca90, 75, 240, 100);
      addAccent(AN.interdisciplinary.cx + 14, 34, AN.interdisciplinary.cz - 12, 0xa8c6ea, 85, 230, 95);
    }
    // 6. East Gate (calibrated 588, -436)
    if (AN.eastGate) {
      addAccent(AN.eastGate.cx - 8, 8, AN.eastGate.cz + 10, 0xffc478, 52, 220, 100);
      addAccent(AN.eastGate.cx + 10, 7, AN.eastGate.cz - 8, 0xffca8a, 48, 205, 90);
    }
    // 7. South Gate (calibrated real entrance 88.5, 355.0)
    if (AN.southGate) {
      addAccent(AN.southGate.cx - 10, 7, AN.southGate.cz - 8, 0xffc478, 50, 215, 95);
      addAccent(AN.southGate.cx + 10, 7, AN.southGate.cz + 8, 0xffca8a, 50, 205, 90);
    }
    // 8. Youth Plaza & West Canteen (calibrated centers)
    addAccent(-620, 9, 220, 0xffc680, 64, 225, 95);
    addAccent(-540, 8, 171, 0xffd094, 62, 215, 90);
    // 9. Long Bridge (averaged centerline — warm golden-amber lamps)
    addAccent(-255, 9, 119, 0xffb042, 72, 195, 85);
    addAccent(-135, 8, 89, 0xffa83c, 68, 185, 80);
    // 10. Baishi Bridge (warm golden-amber)
    addAccent(-562, 9, -145, 0xffb858, 58, 195, 82);
    addAccent(-570, 8, -124, 0xffb042, 56, 185, 78);

    for (let i = 0; i < 6; i++) {
      const pl = new THREE.PointLight(0xffc888, 0.0, 62, 2.0);
      pl.position.set(0, -100, 0);
      pl.castShadow = false;
      pl.visible = false;
      pl.userData = { nightI: 0, duskI: 0, distFade: 1.0 };
      state.scene.add(pl);
      state.landmarkAccentLights.push(pl);
    }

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
    const env = state.envMaps[presetName] || state.envMaps.day;
    if (!env) return;
    if (state.scene && state.scene.environment !== env) {
      state.scene.environment = env;
    }
    const wm = state.infra && state.infra.waterMaterials;
    if (wm) {
      [wm.lakeMat, wm.riverMat, wm.canalMat].forEach(mat => {
        if (mat && !mat.isShaderMaterial && mat.envMap !== null) mat.envMap = null;
      });
    }
    if (state.heroSynergy && state.heroSynergy.waterMats) {
      const hwm = state.heroSynergy.waterMats;
      for (let i = 0; i < hwm.length; i++) {
        if (hwm[i] && !hwm[i].isShaderMaterial && hwm[i].envMap !== null) hwm[i].envMap = null;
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
    const gkEmPresetScale = 0.0;
    state.targetGinkgoEmissiveInt = 0.0;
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
    updateDynamicLampPool(true);
    requestShadowUpdate();
  }

  function requestShadowUpdate() {
    if (state.renderer && state.renderer.shadowMap) {
      state.renderer.shadowMap.needsUpdate = true;
    }
  }

  function setPreset(name, instant) {
    if (!state.scene) return;
    if (name !== "day" && name !== "dusk" && name !== "night") return;
    state.currentPreset = name;
    if (state.lastAccentCamPos) state.lastAccentCamPos.set(1e9, 1e9, 1e9);
    recomputeTargets(!!instant);
  }

  function getPreset() {
    return state.currentPreset;
  }

  function setSeason(name, instant) {
    if (!state.scene) return;
    if (name !== "spring" && name !== "summer" && name !== "autumn" && name !== "winter") return;
    state.currentSeason = name;
    recomputeTargets(!!instant);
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
        if (!mat || mat.isShaderMaterial) return;
        const targetR = Math.max(0.08, Math.min(0.32, spec.roughness + rShift));
        if (mat.color) mat.color.lerp(targetCol, t);
        if (typeof mat.roughness === "number") mat.roughness = isSnap ? targetR : lerpVal(mat.roughness, targetR, t);
        if (typeof spec.metalness === "number" && typeof mat.metalness === "number") {
          mat.metalness = isSnap ? spec.metalness : lerpVal(mat.metalness, spec.metalness, t);
        }
        if (typeof spec.envMapIntensity === "number" && typeof mat.envMapIntensity === "number") {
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
        if (!wmat || wmat.isShaderMaterial) continue;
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
      if (sa.outerUrbanMat) {
        const urbanTarget = state.currentSeason === "winter" ? 0xc2c8ce : (state.currentPreset === "night" ? 0x62666c : 0xaab0ad);
        if (!state._urbanTargetCol) state._urbanTargetCol = new THREE.Color();
        state._urbanTargetCol.setHex(urbanTarget);
        sa.outerUrbanMat.color.lerp(state._urbanTargetCol, t);
      }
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
      const mult = (mat.userData && typeof mat.userData.emissiveMultiplier === "number") ? mat.userData.emissiveMultiplier : 1.0;
      const goal = p.windowEmissive * mult;
      mat.emissiveIntensity = isSnap ? goal : lerpVal(mat.emissiveIntensity, goal, t);
    }
    const lampMats = state.lampGlobeCache;
    for (let i = 0; i < lampMats.length; i++) {
      const mat = lampMats[i];
      mat.emissiveIntensity = isSnap ? p.lampEmissive : lerpVal(mat.emissiveIntensity, p.lampEmissive, t);
    }
    const lpAsset = state.infra && state.infra.seasonalAssets && state.infra.seasonalAssets.lightPool;
    if (lpAsset && lpAsset.mat && lpAsset.im) {
      const goalOp = p.lightPoolOpacity || 0.0;
      const goalEm = p.lightPoolEmissive || 0.0;
      const nextOp = isSnap ? goalOp : lerpVal(lpAsset.mat.opacity, goalOp, t);
      const nextEm = isSnap ? goalEm : lerpVal(lpAsset.mat.emissiveIntensity, goalEm, t);
      lpAsset.mat.opacity = nextOp;
      lpAsset.mat.emissiveIntensity = nextEm;
      lpAsset.im.visible = nextOp > 0.015;
    }
    const dls = state.dynamicLampLights;
    if (dls) {
      const targetDynI = p.dynamicLampIntensity || 0.0;
      for (let i = 0; i < dls.length; i++) {
        const pl = dls[i];
        const active = i < (state.maxDynamicLamps || 10) && targetDynI > 0.5 && state.activeLampPosList && i < state.activeLampPosList.length;
        const nextI = active ? (isSnap ? targetDynI : lerpVal(pl.intensity, targetDynI, t)) : 0.0;
        pl.intensity = nextI;
        pl.visible = nextI > 0.5;
      }
    }
    const las = state.landmarkAccentLights;
    if (las && las.length) {
      const isNight = state.currentPreset === "night";
      const isDusk = state.currentPreset === "dusk";
      for (let i = 0; i < las.length; i++) {
        const pl = las[i];
        const fade = pl.userData.distFade || 0.0;
        const goalI = (isNight ? pl.userData.nightI : (isDusk ? pl.userData.duskI : 0.0)) * fade;
        const nextI = isSnap ? goalI : lerpVal(pl.intensity, goalI, t);
        pl.intensity = nextI;
        pl.visible = nextI > 0.5;
      }
    }
    if (window.SCU_WATER && typeof window.SCU_WATER.setStyle === "function") {
      if (state.currentPreset === "night") {
        window.SCU_WATER.setStyle({
          deepColor: 0x050b12, shallowColor: 0x0c1824, reflectMix: 0.90, normalScale: 0.112,
          skyZenith: 0x030710, skyHorizon: 0x0b1626, skyReflScale: 0.42
        });
      } else if (state.currentPreset === "dusk") {
        window.SCU_WATER.setStyle({
          deepColor: 0x101c28, shallowColor: 0x1e3446, reflectMix: 0.92, normalScale: 0.116,
          skyZenith: PRESETS.dusk.skyTop, skyHorizon: PRESETS.dusk.skyBottom, skyReflScale: 0.85
        });
      } else {
        window.SCU_WATER.setStyle({
          deepColor: 0x18303c, shallowColor: 0x2b4e5e, reflectMix: 0.88, normalScale: 0.108,
          skyZenith: PRESETS.day.skyTop, skyHorizon: PRESETS.day.skyBottom, skyReflScale: 1.0
        });
      }
    }
  }

  function updateLandmarkAccentPool(force) {
    const las = state.landmarkAccentLights;
    const anchors = state.landmarkAccentAnchors;
    if (!las || !las.length || !anchors || !anchors.length || !state.camera) return;
    if (!force && state.lastAccentCamPos.distanceToSquared(state.camera.position) < 9.0) return;
    state.lastAccentCamPos.copy(state.camera.position);

    const cx = state.camera.position.x;
    const cy = state.camera.position.y;
    const cz = state.camera.position.z;
    const isNight = state.currentPreset === "night";
    const isDusk = state.currentPreset === "dusk";

    const scored = state.accentCandidateIdx;
    if (scored.length !== anchors.length) {
      scored.length = anchors.length;
      for (let i = 0; i < anchors.length; i++) scored[i] = { idx: i, d2: 0 };
    }
    for (let i = 0; i < anchors.length; i++) {
      const a = anchors[i];
      const dx = a.x - cx, dy = a.y - cy, dz = a.z - cz;
      scored[i].idx = i;
      scored[i].d2 = dx * dx + dy * dy + dz * dz;
    }
    scored.sort((a, b) => a.d2 - b.d2);

    const maxDist = 220.0;
    const fadeStart = 160.0;
    for (let i = 0; i < las.length; i++) {
      const pl = las[i];
      const cand = scored[i];
      const dist = cand ? Math.sqrt(cand.d2) : 1e9;
      if (cand && dist < maxDist && (isNight || isDusk)) {
        const a = anchors[cand.idx];
        const fade = dist <= fadeStart ? 1.0 : Math.max(0.0, 1.0 - (dist - fadeStart) / (maxDist - fadeStart));
        pl.position.set(a.x, a.y, a.z);
        pl.color.setHex(a.color);
        pl.distance = a.dist;
        pl.userData.nightI = a.nightI;
        pl.userData.duskI = a.duskI;
        pl.userData.distFade = fade;
        const goalI = (isNight ? a.nightI : a.duskI) * fade;
        pl.intensity = goalI;
        pl.visible = goalI > 0.5;
      } else {
        pl.userData.distFade = 0.0;
        pl.intensity = 0.0;
        pl.visible = false;
      }
    }
  }

  function updateDynamicLampPool(force) {
    const dls = state.dynamicLampLights;
    const lamps = state.lampPositions;
    if (!dls || !lamps || !lamps.length || !state.camera) return;
    // Focus selection around 70% controls.target + 30% camera.position so high-angle views light what user inspects
    const hasTgt = state.controls && state.controls.target;
    const cx = hasTgt ? (state.controls.target.x * 0.7 + state.camera.position.x * 0.3) : state.camera.position.x;
    const cy = hasTgt ? (state.controls.target.y * 0.7 + state.camera.position.y * 0.3) : state.camera.position.y;
    const cz = hasTgt ? (state.controls.target.z * 0.7 + state.camera.position.z * 0.3) : state.camera.position.z;
    const dxL = cx - state.lastLampCamPos.x, dyL = cy - state.lastLampCamPos.y, dzL = cz - state.lastLampCamPos.z;
    if (!force && (dxL * dxL + dyL * dyL + dzL * dzL) < 4.0) return;
    state.lastLampCamPos.set(cx, cy, cz);

    const k = Math.min(state.maxDynamicLamps || 10, dls.length, lamps.length);
    // Select k nearest lamps to camera with minimal allocations
    const scored = state.lampCandidateIdx;
    if (scored.length !== lamps.length) {
      scored.length = lamps.length;
      for (let i = 0; i < lamps.length; i++) scored[i] = { idx: i, d2: 0 };
    }
    for (let i = 0; i < lamps.length; i++) {
      const lp = lamps[i];
      const dx = lp.x - cx, dy = lp.y - cy, dz = lp.z - cz;
      scored[i].idx = i;
      scored[i].d2 = dx * dx + dy * dy + dz * dz;
    }
    scored.sort((a, b) => a.d2 - b.d2);

    const p = state.targetPreset;
    const intensity = p.dynamicLampIntensity || 0.0;
    const activePositions = [];
    for (let i = 0; i < dls.length; i++) {
      const pl = dls[i];
      if (i < k) {
        const lp = lamps[scored[i].idx];
        pl.position.set(lp.x, lp.y + 0.15, lp.z);
        pl.intensity = intensity;
        pl.visible = intensity > 0.5;
        activePositions.push(lp);
      } else {
        pl.intensity = 0;
        pl.visible = false;
      }
    }
    state.activeLampPosList = activePositions;
    if (window.SCU_WATER && typeof window.SCU_WATER.updateLamps === "function") {
      window.SCU_WATER.updateLamps(activePositions, p.waterLampStrength || 0.0, 0xffb860);
    }
  }

  function setMaxDynamicLamps(n) {
    state.maxDynamicLamps = Math.max(0, Math.min(10, Number(n) || 8));
    updateDynamicLampPool(true);
  }

  function setShadowMapSize(size) {
    if (!state.sun || !state.sun.shadow) return;
    const sz = Math.max(512, Math.min(4096, Number(size) || 2048));
    if (state.sun.shadow.mapSize.x === sz && state.sun.shadow.mapSize.y === sz) return;
    state.sun.shadow.mapSize.set(sz, sz);
    if (state.sun.shadow.map) {
      state.sun.shadow.map.dispose();
      state.sun.shadow.map = null;
    }
    requestShadowUpdate();
  }

  function update(dt, elapsed) {
    if (!state.scene) return;
    const safeDt = dt > 0 && dt < 0.2 ? dt : 0.016;
    const safeElapsed = elapsed || 0;
    const s = state.targetSeason;

    if (state.skyMat) state.skyMat.uniforms.uTime.value = safeElapsed;

    // Keep 10 dynamic physical streetlamp PointLights, 6 distance-culled landmark accents & water streaks synced
    updateDynamicLampPool(false);
    updateLandmarkAccentPool(false);
    if (window.SCU_WATER && typeof window.SCU_WATER.update === "function") {
      window.SCU_WATER.update(
        safeElapsed,
        state.scene,
        targets.sunDir,
        targets.sunDirColor,
        state.targetPreset.waterSunSpec || 0.4,
        s.waterSpeedMult || 1.0
      );
    }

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

    const sa = state.infra && state.infra.seasonalAssets;
    if (sa) {
      const windAmp = s.windSpeed || 1.0;
      const wMult = s.waterSpeedMult || 1.0;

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

  const api = { init, setPreset, getPreset, setSeason, getSeason, getSnowCover, getSynergyStats, requestShadowUpdate, setMaxDynamicLamps, setShadowMapSize, update };
  return api;
})();
