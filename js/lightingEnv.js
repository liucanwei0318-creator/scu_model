// Lighting, sky dome, fog, and water environment controller.
// Exposes window.SCU_LIGHTING = { init, setPreset, getPreset, update }.
window.SCU_LIGHTING = (function () {
  let state = {
    scene: null,
    renderer: null,
    infra: null,
    osmBuildingsGroup: null,
    heroesGroup: null,
    currentPreset: "day",
    skyMat: null,
    ambient: null,
    hemi: null,
    sun: null
  };

  function init(ctx) {
    state.scene = ctx.scene;
    state.renderer = ctx.renderer;
    state.infra = ctx.infra;
    state.osmBuildingsGroup = ctx.osmBuildingsGroup;
    state.heroesGroup = ctx.heroesGroup;

    // Procedural Gradient Sky Dome
    const skyGeo = new THREE.SphereGeometry(4200, 32, 16);
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      uniforms: {
        topColor: { value: new THREE.Color(0x4b87c4) },
        bottomColor: { value: new THREE.Color(0xe6eff7) }
      },
      vertexShader: "varying vec3 vW; void main(){ vec4 wp = modelMatrix * vec4(position,1.0); vW = wp.xyz; gl_Position = projectionMatrix * viewMatrix * wp; }",
      fragmentShader: "uniform vec3 topColor; uniform vec3 bottomColor; varying vec3 vW; void main(){ float h = normalize(vW + vec3(0.0,150.0,0.0)).y; gl_FragColor = vec4(mix(bottomColor, topColor, pow(max(h, 0.0), 0.55)), 1.0); }"
    });
    state.skyMat = skyMat;
    state.scene.add(new THREE.Mesh(skyGeo, skyMat));

    // Balanced outdoor daylighting with crisp 4096x4096 shadows
    state.ambient = new THREE.AmbientLight(0xffffff, 0.34);
    state.scene.add(state.ambient);

    state.hemi = new THREE.HemisphereLight(0xedf5ff, 0x9aa88c, 0.62);
    state.scene.add(state.hemi);

    const sun = new THREE.DirectionalLight(0xfff6e5, 1.05);
    sun.position.set(780, 1080, 620);
    sun.castShadow = true;
    sun.shadow.mapSize.set(4096, 4096);
    sun.shadow.camera.near = 100;
    sun.shadow.camera.far = 3600;
    sun.shadow.bias = -0.00035;
    sun.shadow.normalBias = 0.08;
    Object.assign(sun.shadow.camera, { left: -1350, right: 1150, top: 1050, bottom: -1050 });
    state.sun = sun;
    state.scene.add(sun);

    setPreset("day");
    return api;
  }

  function setPreset(name) {
    if (!state.scene) return;
    if (name !== "day" && name !== "dusk" && name !== "night") return;
    state.currentPreset = name;
    // Base daylight values preserved; worker @lighting-perf will implement refined day/dusk/night presets.
    state.scene.background = new THREE.Color(0xd7e6f5);
    state.scene.fog = new THREE.FogExp2(0xdce8f4, 0.00018);
    if (state.renderer) state.renderer.toneMappingExposure = 1.06;
  }

  function getPreset() {
    return state.currentPreset;
  }

  function update(_dt, _elapsed) {
    // Reserved for subtle water/sky animation
  }

  const api = { init, setPreset, getPreset, update };
  return api;
})();
