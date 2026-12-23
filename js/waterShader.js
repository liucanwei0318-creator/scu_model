// HDR-safe Planar Reflector Water Shader + Lightweight Non-Reflector River/Canal Water Shader
// with Dual Scrolling Normal Ripples, Schlick Fresnel, Shoreline Depth Gradient, and Real-Time GGX Streetlamp Specular Streaks.
// Exposes window.SCU_WATER = { createReflectiveWater, createLightweightWaterMaterial, update, updateLamps, setStyle, setReflectorEnabled, getStats }.
window.SCU_WATER = (function () {
  const MAX_LAMPS = 10;
  const instances = [];
  let isRenderingReflection = false;
  let globalReflectorEnabled = true;

  // Shared pre-allocated lamp uniforms
  const sharedLampPos = Array.from({ length: MAX_LAMPS }, () => new THREE.Vector3(0, -100, 0));
  const sharedLampColor = new THREE.Color(0xffb860);
  let sharedLampStrength = 0.0;
  let sharedWaterNormalTex = null;

  function ensureNormalTex() {
    if (sharedWaterNormalTex) return sharedWaterNormalTex;
    if (window.SCU_PBR && typeof window.SCU_PBR.makeWaterNormalTex === "function") {
      sharedWaterNormalTex = window.SCU_PBR.makeWaterNormalTex(1.0);
    } else {
      const c = document.createElement("canvas");
      c.width = 4; c.height = 4;
      const ctx = c.getContext("2d");
      ctx.fillStyle = "rgb(128,128,255)";
      ctx.fillRect(0, 0, 4, 4);
      sharedWaterNormalTex = new THREE.CanvasTexture(c);
      sharedWaterNormalTex.wrapS = THREE.RepeatWrapping;
      sharedWaterNormalTex.wrapT = THREE.RepeatWrapping;
      sharedWaterNormalTex.colorSpace = THREE.NoColorSpace;
    }
    return sharedWaterNormalTex;
  }

  function buildShader(isCircular, centerXZ, radius) {
    return {
      name: "SCU_ReflectiveWaterShader",
      uniforms: {
        color: { value: new THREE.Color(0x1f3644) },
        tDiffuse: { value: null },
        textureMatrix: { value: new THREE.Matrix4() },
        tNormal: { value: ensureNormalTex() },
        uTime: { value: 0.0 },
        uNormalScale: { value: 0.112 },
        uRippleSpeed: { value: 1.0 },
        uTileScale: { value: 0.045 },
        uDeepColor: { value: new THREE.Color(0x142632) },
        uShallowColor: { value: new THREE.Color(0x284554) },
        uReflectMix: { value: 0.92 },
        uHasLiveReflect: { value: 1.0 },
        uSunDir: { value: new THREE.Vector3(0.45, 0.72, 0.5).normalize() },
        uSunColor: { value: new THREE.Color(0xfff0d8) },
        uSunSpecStrength: { value: 0.65 },
        uLampPos: { value: sharedLampPos },
        uLampColor: { value: sharedLampColor },
        uLampStrength: { value: sharedLampStrength },
        uLampBoost: { value: 1.0 },
        uFogColor: { value: new THREE.Color(0xbecad4) },
        uFogDensity: { value: 0.00022 },
        uIsCircular: { value: isCircular ? 1.0 : 0.0 },
        uCenterXZ: { value: new THREE.Vector2(centerXZ[0], centerXZ[1]) },
        uRadius: { value: radius || 19.2 }
      },
      vertexShader: [
        "uniform mat4 textureMatrix;",
        "varying vec4 vUvRefl;",
        "varying vec3 vWorldPos;",
        "varying float vFogDepth;",
        "void main() {",
        "  vec4 wp = modelMatrix * vec4(position, 1.0);",
        "  vWorldPos = wp.xyz;",
        "  vUvRefl = textureMatrix * vec4(position, 1.0);",
        "  vec4 mvPos = viewMatrix * wp;",
        "  vFogDepth = -mvPos.z;",
        "  gl_Position = projectionMatrix * mvPos;",
        "}"
      ].join("\n"),
      fragmentShader: [
        "uniform sampler2D tDiffuse;",
        "uniform sampler2D tNormal;",
        "uniform float uTime;",
        "uniform float uNormalScale;",
        "uniform float uRippleSpeed;",
        "uniform float uTileScale;",
        "uniform vec3 uDeepColor;",
        "uniform vec3 uShallowColor;",
        "uniform float uReflectMix;",
        "uniform float uHasLiveReflect;",
        "uniform vec3 uSunDir;",
        "uniform vec3 uSunColor;",
        "uniform float uSunSpecStrength;",
        "uniform vec3 uLampPos[10];",
        "uniform vec3 uLampColor;",
        "uniform float uLampStrength;",
        "uniform float uLampBoost;",
        "uniform vec3 uFogColor;",
        "uniform float uFogDensity;",
        "uniform float uIsCircular;",
        "uniform vec2 uCenterXZ;",
        "uniform float uRadius;",
        "varying vec4 vUvRefl;",
        "varying vec3 vWorldPos;",
        "varying float vFogDepth;",
        "",
        "float ggxSpec(vec3 N, vec3 V, vec3 L, float rough) {",
        "  vec3 H = normalize(V + L);",
        "  float NdotH = max(dot(N, H), 0.0);",
        "  float NdotV = max(dot(N, V), 0.001);",
        "  float NdotL = max(dot(N, L), 0.0);",
        "  float a = rough * rough;",
        "  float a2 = a * a;",
        "  float d = (NdotH * NdotH * (a2 - 1.0) + 1.0);",
        "  float D = a2 / max(3.14159265 * d * d, 0.0001);",
        "  float k = (rough + 1.0) * (rough + 1.0) * 0.125;",
        "  float G = (NdotV / (NdotV * (1.0 - k) + k)) * (NdotL / (NdotL * (1.0 - k) + k));",
        "  return D * G * 0.25 * NdotL;",
        "}",
        "",
        "void main() {",
        "  // Dual scrolling tangent-space normal ripples (+18% perturbation for crisp shimmer)",
        "  float sp = uTime * uRippleSpeed;",
        "  vec2 uv1 = vWorldPos.xz * uTileScale + vec2(sp * 0.032, sp * 0.019);",
        "  vec2 uv2 = vWorldPos.xz * (uTileScale * 1.73) + vec2(-sp * 0.025, sp * 0.031);",
        "  vec3 n1 = texture2D(tNormal, uv1).xyz * 2.0 - 1.0;",
        "  vec3 n2 = texture2D(tNormal, uv2).xyz * 2.0 - 1.0;",
        "  vec3 N = normalize(vec3((n1.x + n2.x) * uNormalScale, 1.0, (n1.y + n2.y) * uNormalScale));",
        "  vec3 V = normalize(cameraPosition - vWorldPos);",
        "  float NdotV = clamp(dot(N, V), 0.0, 1.0);",
        "",
        "  // Physical Schlick Fresnel (water F0 = 0.02)",
        "  float fresnel = 0.02 + 0.98 * pow(max(1.0 - NdotV, 0.0001), 4.2);",
        "  fresnel = clamp(fresnel * uReflectMix, 0.04, 0.94);",
        "",
        "  // Shoreline / radial water depth tint",
        "  float edgeT = 0.0;",
        "  if (uIsCircular > 0.5) {",
        "    float r = length(vWorldPos.xz - uCenterXZ) / max(uRadius, 1.0);",
        "    edgeT = smoothstep(0.55, 0.99, r);",
        "  }",
        "  vec3 bodyCol = mix(uDeepColor, uShallowColor, edgeT);",
        "",
        "  // HDR-safe planar Reflector sample with ripple distortion + pre-bloom clamp",
        "  vec3 reflCol = mix(uShallowColor * 1.25, uFogColor, 0.52);",
        "  if (uHasLiveReflect > 0.5) {",
        "    vec4 projUv = vUvRefl;",
        "    projUv.xy += N.xz * (0.31 * projUv.w);",
        "    vec2 suv = clamp(projUv.xy / max(projUv.w, 0.0001), 0.002, 0.998);",
        "    reflCol = texture2D(tDiffuse, suv).rgb;",
        "    // Clamp planar reflection below bloom threshold so water never glows like a lamp",
        "    reflCol = min(max(reflCol, vec3(0.0)), vec3(0.92));",
        "  }",
        "",
        "  vec3 col = mix(bodyCol, reflCol, fresnel);",
        "",
        "  // Directional sun / moon GGX sparkle",
        "  vec3 Ls = normalize(uSunDir);",
        "  float sSpec = ggxSpec(N, V, Ls, 0.090) * uSunSpecStrength;",
        "  col += uSunColor * min(sSpec, 1.45);",
        "",
        "  // Real-time GGX specular light streaks from 10 nearest dynamic streetlamps (tight + broad glint)",
        "  if (uLampStrength > 0.01) {",
        "    vec3 lampSum = vec3(0.0);",
        "    for (int i = 0; i < 10; i++) {",
        "      vec3 toL = uLampPos[i] - vWorldPos;",
        "      float dist2 = max(dot(toL, toL), 4.0);",
        "      if (dist2 > 16000.0) continue;",
        "      float atten = 1.0 / (1.0 + dist2 * 0.00125);",
        "      vec3 L = toL * inversesqrt(dist2);",
        "      float specTight = ggxSpec(N, V, L, 0.125);",
        "      float specBroad = ggxSpec(N, V, L, 0.24) * 0.42;",
        "      lampSum += uLampColor * min((specTight + specBroad) * atten, 0.98);",
        "    }",
        "    col += lampSum * (uLampStrength * uLampBoost);",
        "  }",
        "",
        "  // Match scene FogExp2 cleanly",
        "  float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * vFogDepth * vFogDepth);",
        "  col = mix(col, uFogColor, clamp(fogFactor, 0.0, 1.0));",
        "",
        "  gl_FragColor = vec4(col, 1.0);",
        "  #include <tonemapping_fragment>",
        "  #include <colorspace_fragment>",
        "}"
      ].join("\n")
    };
  }

  function createReflectiveWater(geometry, opts) {
    const o = opts || {};
    const isCircular = !!o.isCircular;
    const centerXZ = o.centerXZ || [0, 0];
    const radius = o.radius || 19.2;
    const maxReflectDist = o.maxReflectDist || 360;
    const texSize = o.textureSize || 512;

    if (!window.Reflector) {
      console.warn("[SCU_WATER] Reflector not available, creating fallback mesh");
      return new THREE.Mesh(
        geometry,
        new THREE.MeshStandardMaterial({ color: o.deepColor || 0x1e3440, roughness: 0.10, metalness: 0.06 })
      );
    }

    const shader = buildShader(isCircular, centerXZ, radius);
    const reflector = new THREE.Reflector(geometry, {
      color: 0xffffff,
      textureWidth: texSize,
      textureHeight: texSize,
      clipBias: 0.004,
      multisample: 0,
      shader
    });

    const u = reflector.material.uniforms;
    if (o.deepColor !== undefined) u.uDeepColor.value.setHex(o.deepColor);
    if (o.shallowColor !== undefined) u.uShallowColor.value.setHex(o.shallowColor);
    if (o.tileScale !== undefined) u.uTileScale.value = o.tileScale;
    if (o.normalScale !== undefined) u.uNormalScale.value = o.normalScale;
    if (o.reflectMix !== undefined) u.uReflectMix.value = o.reflectMix;
    if (typeof o.lampBoost === "number") u.uLampBoost.value = o.lampBoost;

    const origBeforeRender = reflector.onBeforeRender;
    const camPosTmp = new THREE.Vector3();
    const objCenter = new THREE.Vector3(centerXZ[0], 0, centerXZ[1]);

    reflector.onBeforeRender = function (renderer, scene, camera, geo, mat, group) {
      if (!globalReflectorEnabled || isRenderingReflection) {
        u.uHasLiveReflect.value = 0.0;
        return;
      }
      camera.getWorldPosition(camPosTmp);
      objCenter.y = reflector.position.y;
      const dist = camPosTmp.distanceTo(objCenter);
      if (dist > maxReflectDist) {
        u.uHasLiveReflect.value = 0.0;
        return;
      }
      u.uHasLiveReflect.value = 1.0;
      isRenderingReflection = true;
      try {
        origBeforeRender.call(reflector, renderer, scene, camera, geo, mat, group);
      } finally {
        isRenderingReflection = false;
      }
    };

    reflector.userData = reflector.userData || {};
    reflector.userData.isReflectiveWater = true;
    instances.push({ reflector, uniforms: u, maxReflectDist, isLightweight: false, fixedTint: false });
    return reflector;
  }

  // Low-cost non-Reflector water shader for Jiang'an River & Axial Canal (zero extra render pass!)
  function createLightweightWaterMaterial(opts) {
    const o = opts || {};
    const uniforms = {
      tNormal: { value: ensureNormalTex() },
      uTime: { value: 0.0 },
      uNormalScale: { value: o.normalScale || 0.11 },
      uRippleSpeed: { value: 1.0 },
      uTileScale: { value: o.tileScale || 0.036 },
      uDeepColor: { value: new THREE.Color(o.deepColor !== undefined ? o.deepColor : 0x162d38) },
      uShallowColor: { value: new THREE.Color(o.shallowColor !== undefined ? o.shallowColor : 0x264454) },
      uSkyHorizon: { value: new THREE.Color(0xc4d2de) },
      uSkyZenith: { value: new THREE.Color(0x2b5280) },
      uSkyReflScale: { value: 1.0 },
      uReflectMix: { value: o.reflectMix !== undefined ? o.reflectMix : 0.85 },
      uSunDir: { value: new THREE.Vector3(0.45, 0.72, 0.5).normalize() },
      uSunColor: { value: new THREE.Color(0xfff0d8) },
      uSunSpecStrength: { value: 0.65 },
      uLampPos: { value: sharedLampPos },
      uLampColor: { value: sharedLampColor },
      uLampStrength: { value: sharedLampStrength },
      uLampBoost: { value: typeof o.lampBoost === "number" ? o.lampBoost : 1.05 },
      uFogColor: { value: new THREE.Color(0xbecad4) },
      uFogDensity: { value: 0.00022 }
    };

    const mat = new THREE.ShaderMaterial({
      name: "SCU_LightweightWaterShader",
      uniforms,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: o.polygonOffsetFactor !== undefined ? o.polygonOffsetFactor : -2,
      polygonOffsetUnits: o.polygonOffsetUnits !== undefined ? o.polygonOffsetUnits : -2,
      vertexShader: [
        "varying vec3 vWorldPos;",
        "varying float vFogDepth;",
        "void main() {",
        "  vec4 wp = modelMatrix * vec4(position, 1.0);",
        "  vWorldPos = wp.xyz;",
        "  vec4 mvPos = viewMatrix * wp;",
        "  vFogDepth = -mvPos.z;",
        "  gl_Position = projectionMatrix * mvPos;",
        "}"
      ].join("\n"),
      fragmentShader: [
        "uniform sampler2D tNormal;",
        "uniform float uTime;",
        "uniform float uNormalScale;",
        "uniform float uRippleSpeed;",
        "uniform float uTileScale;",
        "uniform vec3 uDeepColor;",
        "uniform vec3 uShallowColor;",
        "uniform vec3 uSkyHorizon;",
        "uniform vec3 uSkyZenith;",
        "uniform float uSkyReflScale;",
        "uniform float uReflectMix;",
        "uniform vec3 uSunDir;",
        "uniform vec3 uSunColor;",
        "uniform float uSunSpecStrength;",
        "uniform vec3 uLampPos[10];",
        "uniform vec3 uLampColor;",
        "uniform float uLampStrength;",
        "uniform float uLampBoost;",
        "uniform vec3 uFogColor;",
        "uniform float uFogDensity;",
        "varying vec3 vWorldPos;",
        "varying float vFogDepth;",
        "",
        "float ggxSpec(vec3 N, vec3 V, vec3 L, float rough) {",
        "  vec3 H = normalize(V + L);",
        "  float NdotH = max(dot(N, H), 0.0);",
        "  float NdotV = max(dot(N, V), 0.001);",
        "  float NdotL = max(dot(N, L), 0.0);",
        "  float a = rough * rough;",
        "  float a2 = a * a;",
        "  float d = (NdotH * NdotH * (a2 - 1.0) + 1.0);",
        "  float D = a2 / max(3.14159265 * d * d, 0.0001);",
        "  float k = (rough + 1.0) * (rough + 1.0) * 0.125;",
        "  float G = (NdotV / (NdotV * (1.0 - k) + k)) * (NdotL / (NdotL * (1.0 - k) + k));",
        "  return D * G * 0.25 * NdotL;",
        "}",
        "",
        "void main() {",
        "  float sp = uTime * uRippleSpeed;",
        "  vec2 uv1 = vWorldPos.xz * uTileScale + vec2(sp * 0.036, sp * 0.018);",
        "  vec2 uv2 = vWorldPos.xz * (uTileScale * 1.67) + vec2(-sp * 0.022, sp * 0.029);",
        "  vec2 uvMacro = vWorldPos.xz * (uTileScale * 0.34) + vec2(sp * 0.011, -sp * 0.008);",
        "  vec3 n1 = texture2D(tNormal, uv1).xyz * 2.0 - 1.0;",
        "  vec3 n2 = texture2D(tNormal, uv2).xyz * 2.0 - 1.0;",
        "  vec3 nM = texture2D(tNormal, uvMacro).xyz * 2.0 - 1.0;",
        "  vec3 N = normalize(vec3((n1.x + n2.x + nM.x * 0.65) * uNormalScale, 1.0, (n1.y + n2.y + nM.y * 0.65) * uNormalScale));",
        "  vec3 V = normalize(cameraPosition - vWorldPos);",
        "  float NdotV = clamp(dot(N, V), 0.0, 1.0);",
        "",
        "  float fresnel = 0.02 + 0.98 * pow(max(1.0 - NdotV, 0.0001), 4.0);",
        "  fresnel = clamp(fresnel * uReflectMix, 0.06, 0.88);",
        "",
        "  vec3 R = reflect(-V, N);",
        "  float skyT = clamp(R.y * 0.85 + 0.08, 0.0, 1.0);",
        "  vec3 skyRefl = mix(uSkyHorizon, uSkyZenith, pow(max(skyT, 0.0001), 0.65)) * uSkyReflScale;",
        "  // Subtle solar forward shimmer in reflected sky",
        "  float sunAlign = max(dot(R, normalize(uSunDir)), 0.0);",
        "  skyRefl += uSunColor * (pow(max(sunAlign, 0.0001), 6.0) * 0.25 * uSunSpecStrength);",
        "  skyRefl = min(skyRefl, vec3(0.88));",
        "",
        "  float swellShade = 0.72 + 0.56 * (nM.x * 0.5 + 0.5);",
        "  vec3 bodyCol = mix(uDeepColor, uShallowColor, clamp(0.24 + 0.28 * (n1.z * 0.5 + 0.5), 0.0, 1.0)) * swellShade;",
        "  vec3 col = mix(bodyCol, skyRefl, fresnel);",
        "",
        "  float sSpec = ggxSpec(N, V, normalize(uSunDir), 0.095) * uSunSpecStrength;",
        "  col += uSunColor * min(sSpec, 1.35);",
        "",
        "  if (uLampStrength > 0.01) {",
        "    vec3 lampSum = vec3(0.0);",
        "    for (int i = 0; i < 10; i++) {",
        "      vec3 toL = uLampPos[i] - vWorldPos;",
        "      float dist2 = max(dot(toL, toL), 4.0);",
        "      if (dist2 > 16000.0) continue;",
        "      float atten = 1.0 / (1.0 + dist2 * 0.0013);",
        "      vec3 L = toL * inversesqrt(dist2);",
        "      float specTight = ggxSpec(N, V, L, 0.13);",
        "      float specBroad = ggxSpec(N, V, L, 0.24) * 0.36;",
        "      lampSum += uLampColor * min((specTight + specBroad) * atten, 0.92);",
        "    }",
        "    col += lampSum * (uLampStrength * uLampBoost);",
        "  }",
        "",
        "  float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * vFogDepth * vFogDepth);",
        "  col = mix(col, uFogColor, clamp(fogFactor, 0.0, 1.0));",
        "",
        "  gl_FragColor = vec4(col, 1.0);",
        "  #include <tonemapping_fragment>",
        "  #include <colorspace_fragment>",
        "}"
      ].join("\n")
    });
    instances.push({ reflector: null, uniforms, maxReflectDist: 99999, isLightweight: true, fixedTint: !!o.fixedTint });
    return mat;
  }

  function update(elapsed, scene, sunDir, sunColor, sunSpecStrength, rippleSpeed) {
    const fogColor = (scene && scene.fog && scene.fog.color) ? scene.fog.color : null;
    const fogDensity = (scene && scene.fog && typeof scene.fog.density === "number") ? scene.fog.density : 0.00022;
    for (let i = 0; i < instances.length; i++) {
      const u = instances[i].uniforms;
      u.uTime.value = elapsed;
      u.uRippleSpeed.value = rippleSpeed || 1.0;
      if (sunDir) u.uSunDir.value.copy(sunDir);
      if (sunColor) u.uSunColor.value.copy(sunColor);
      if (typeof sunSpecStrength === "number") u.uSunSpecStrength.value = sunSpecStrength;
      u.uLampStrength.value = sharedLampStrength;
      if (fogColor) u.uFogColor.value.copy(fogColor);
      u.uFogDensity.value = fogDensity;
    }
  }

  function updateLamps(lampPositions, strength, colorHex) {
    sharedLampStrength = strength || 0.0;
    if (colorHex !== undefined) sharedLampColor.setHex(colorHex);
    for (let i = 0; i < MAX_LAMPS; i++) {
      if (lampPositions && i < lampPositions.length) {
        const p = lampPositions[i];
        sharedLampPos[i].set(p.x, p.y, p.z);
      } else {
        sharedLampPos[i].set(0, -100, 0);
      }
    }
  }

  function setStyle(styleOpts) {
    if (!styleOpts) return;
    for (let i = 0; i < instances.length; i++) {
      const inst = instances[i];
      const u = inst.uniforms;
      if (!inst.fixedTint) {
        if (styleOpts.deepColor !== undefined) u.uDeepColor.value.setHex(styleOpts.deepColor);
        if (styleOpts.shallowColor !== undefined) u.uShallowColor.value.setHex(styleOpts.shallowColor);
      }
      if (typeof styleOpts.reflectMix === "number") u.uReflectMix.value = styleOpts.reflectMix;
      if (typeof styleOpts.normalScale === "number") u.uNormalScale.value = styleOpts.normalScale;
      if (u.uSkyZenith && styleOpts.skyZenith !== undefined) u.uSkyZenith.value.setHex(styleOpts.skyZenith);
      if (u.uSkyHorizon && styleOpts.skyHorizon !== undefined) u.uSkyHorizon.value.setHex(styleOpts.skyHorizon);
      if (u.uSkyReflScale && typeof styleOpts.skyReflScale === "number") u.uSkyReflScale.value = styleOpts.skyReflScale;
    }
  }

  function setReflectorEnabled(enabled) {
    globalReflectorEnabled = !!enabled;
  }

  function getStats() {
    let reflectors = 0, lightweight = 0;
    for (let i = 0; i < instances.length; i++) {
      if (instances[i].isLightweight) lightweight++; else reflectors++;
    }
    return {
      count: instances.length,
      reflectors,
      lightweight,
      reflectorEnabled: globalReflectorEnabled
    };
  }

  return { createReflectiveWater, createLightweightWaterMaterial, update, updateLamps, setStyle, setReflectorEnabled, getStats };
})();
