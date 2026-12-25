// Real 1K CC0 PBR Texture Loader (Poly Haven assets in assets/pbr/) +
// Pixel-aligned Architectural Facade Normal/Roughness Map Generator.
// Exposes window.SCU_PBR = { getPBRSet, getRawSet, makeFacadePBRMaps, makeWaterNormalTex, whenReady, getStats }.
window.SCU_PBR = (function () {
  const SLOTS = {
    granite_plaza: "assets/pbr/granite_plaza",
    asphalt_road: "assets/pbr/asphalt_road",
    stone_walkway: "assets/pbr/stone_walkway",
    campus_grass: "assets/pbr/campus_grass",
    scu_brick: "assets/pbr/scu_brick",
    arch_concrete: "assets/pbr/arch_concrete"
  };

  const loader = new THREE.TextureLoader();
  const rawCache = {};
  const cloneMap = new WeakMap();
  const loadPromises = [];
  let maxAniso = 8;
  let loadedCount = 0;
  let totalCount = 0;
  let progressCb = null;

  function loadMap(url, isColor) {
    let resolveFn;
    totalCount++;
    const p = new Promise(res => { resolveFn = res; });
    loadPromises.push(p);
    const done = (tex) => {
      loadedCount++;
      if (typeof progressCb === "function") progressCb(loadedCount, totalCount);
      resolveFn(tex);
    };
    const tex = loader.load(
      url,
      (loaded) => {
        const img = loaded && loaded.image ? loaded.image : tex.image;
        tex.image = img;
        tex.needsUpdate = true;
        const clones = cloneMap.get(tex);
        if (clones) {
          for (let i = 0; i < clones.length; i++) {
            clones[i].image = img;
            clones[i].needsUpdate = true;
          }
        }
        done(tex);
      },
      undefined,
      (err) => {
        console.error("[SCU_PBR] Failed to load PBR texture:", url, err);
        done(tex);
      }
    );
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = maxAniso;
    tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    cloneMap.set(tex, []);
    return tex;
  }

  function ensureRawSet(name) {
    if (rawCache[name]) return rawCache[name];
    const base = SLOTS[name];
    if (!base) return null;
    const set = {
      map: loadMap(`${base}/diff.jpg`, true),
      normalMap: loadMap(`${base}/nor_gl.jpg`, false),
      roughnessMap: loadMap(`${base}/rough.jpg`, false),
      aoMap: loadMap(`${base}/ao.jpg`, false)
    };
    rawCache[name] = set;
    return set;
  }

  function init(renderer, onProgress) {
    if (renderer && renderer.capabilities && typeof renderer.capabilities.getMaxAnisotropy === "function") {
      maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    }
    loadedCount = 0;
    totalCount = 0;
    progressCb = typeof onProgress === "function" ? onProgress : null;
    // Pre-warm all 6 1K PBR sets
    Object.keys(SLOTS).forEach(ensureRawSet);
  }

  function whenReady() {
    return Promise.all(loadPromises);
  }

  function cloneTexWithRepeat(tex, rx, ry) {
    const t = tex.clone();
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(rx, ry);
    t.anisotropy = maxAniso;
    t.colorSpace = tex.colorSpace;
    if (tex.image) {
      t.image = tex.image;
      t.needsUpdate = true;
    } else {
      const list = cloneMap.get(tex);
      if (list) list.push(t);
    }
    return t;
  }

  function getRawSet(name) {
    return ensureRawSet(name);
  }

  const repeatCache = {};
  const winEmissiveCache = {};

  function getPBRSet(name, repeatX, repeatY) {
    const raw = ensureRawSet(name);
    if (!raw) return null;
    const rx = repeatX || 1;
    const ry = repeatY || 1;
    if (rx === 1 && ry === 1) return raw;
    const key = `${name}_${rx}_${ry}`;
    if (repeatCache[key]) return repeatCache[key];
    const set = {
      map: cloneTexWithRepeat(raw.map, rx, ry),
      normalMap: cloneTexWithRepeat(raw.normalMap, rx, ry),
      roughnessMap: cloneTexWithRepeat(raw.roughnessMap, rx, ry),
      aoMap: cloneTexWithRepeat(raw.aoMap, rx, ry)
    };
    repeatCache[key] = set;
    return set;
  }

  // Shared 3-tier uneven architectural night window emissiveMap with crisp dark mullions & floor bands
  function makeSubdividedWindowEmissiveTex(opts) {
    const o = opts || {};
    const cols = o.cols || 8;
    const rows = o.rows || 6;
    const seed = o.seed || 48271;
    const litProb = typeof o.litProb === "number" ? o.litProb : 0.42;
    const coolProb = typeof o.coolProb === "number" ? o.coolProb : 0.14;
    const mullionPx = o.mullionPx || 3;
    const transomPx = o.transomPx || 4;
    const sz = o.sz || 512;
    const key = `${cols}_${rows}_${seed}_${litProb}_${coolProb}_${mullionPx}_${transomPx}_${sz}`;
    if (winEmissiveCache[key]) return winEmissiveCache[key];

    const c = document.createElement("canvas");
    c.width = sz;
    c.height = sz;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#000000";
    ctx.fillRect(0, 0, sz, sz);

    const cw = sz / cols;
    const rh = sz / rows;
    let s = seed;
    const rand = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };

    const warmBright = ["#ffdfa8", "#f7cc84", "#ffebc2"];
    const warmDim = ["#c48a46", "#b37a3a", "#cfa05e"];
    const coolTones = ["#c2d6eb", "#a9c3de"];

    for (let r = 0; r < rows; r++) {
      const y0 = r * rh;
      for (let col = 0; col < cols; col++) {
        const roll = rand();
        if (roll > litProb) continue;
        const x0 = col * cw;
        const padX = Math.max(2, cw * 0.08);
        const padY = Math.max(2, rh * 0.10);
        const wx = x0 + padX;
        const wy = y0 + padY;
        const ww = cw - padX * 2;
        const wh = rh - padY * 2;
        if (ww <= 2 || wh <= 2) continue;

        // 3-tier interior brightness distribution: bright (~28%), dim (~50%), accent cool/warm (~22%)
        const tier = rand();
        let topCol, midCol, botCol, alpha;
        if (tier < coolProb) {
          const ct = coolTones[Math.floor(rand() * coolTones.length)];
          topCol = "#e4effa";
          midCol = ct;
          botCol = "#44586c";
          alpha = 0.42 + rand() * 0.28;
        } else if (tier < 0.36) {
          const wb = warmBright[Math.floor(rand() * warmBright.length)];
          topCol = "#fff2d6";
          midCol = wb;
          botCol = "#8a5220";
          alpha = 0.72 + rand() * 0.24;
        } else {
          const wd = warmDim[Math.floor(rand() * warmDim.length)];
          topCol = "#e0b878";
          midCol = wd;
          botCol = "#4a2c14";
          alpha = 0.34 + rand() * 0.28;
        }

        const g = ctx.createLinearGradient(wx, wy, wx, wy + wh);
        g.addColorStop(0.0, topCol);
        g.addColorStop(0.32, midCol);
        g.addColorStop(1.0, botCol);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = g;
        ctx.fillRect(wx, wy, ww, wh);
        ctx.restore();

        // Crisp dark vertical sub-mullions inside each window bay
        ctx.fillStyle = "#000000";
        ctx.fillRect(wx + ww * 0.5 - mullionPx * 0.5, wy, mullionPx, wh);
        if (ww > 28) {
          ctx.fillRect(wx + ww * 0.25 - 1, wy, 2, wh);
          ctx.fillRect(wx + ww * 0.75 - 1, wy, 2, wh);
        }
        // Horizontal transom bar
        ctx.fillRect(wx, wy + wh * 0.34, ww, Math.max(1.5, transomPx * 0.6));
      }
      // Solid dark floor-slab spandrel band across entire row
      ctx.fillStyle = "#000000";
      ctx.fillRect(0, y0, sz, Math.max(2, transomPx));
    }

    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = 4;
    tex.colorSpace = THREE.SRGBColorSpace;
    winEmissiveCache[key] = tex;
    return tex;
  }

  // Pixel-aligned Sobel normalMap + split wall/glass roughnessMap for architectural facades
  // Matches makeArchFacadeTex geometry exactly (spandrel 0..0.14, window 0.12..0.88 x 0.24..0.80/0.86)
  function makeFacadePBRMaps(opts) {
    const cols = opts.cols || 4;
    const rows = opts.rows || 4;
    const balcony = !!opts.balcony;
    const sz = 512;
    const height = new Float32Array(sz * sz);

    const rCanvas = document.createElement("canvas");
    rCanvas.width = sz;
    rCanvas.height = sz;
    const rCtx = rCanvas.getContext("2d");

    // Default matte masonry wall roughness (~0.86 = 219)
    rCtx.fillStyle = "rgb(219,219,219)";
    rCtx.fillRect(0, 0, sz, sz);
    height.fill(0.88);

    const cw = sz / cols;
    const rh = sz / rows;

    for (let r = 0; r < rows; r++) {
      const y0 = Math.floor(r * rh);
      const spH = Math.floor(rh * 0.14);
      // Slight proud floor slab spandrel band + drip groove underneath
      for (let y = y0; y < Math.min(sz, y0 + spH); y++) {
        const off = y * sz;
        for (let x = 0; x < sz; x++) height[off + x] = 0.96;
      }
      rCtx.fillStyle = "rgb(212,212,212)";
      rCtx.fillRect(0, y0, sz, spH);
      const grooveY = Math.min(sz - 2, y0 + spH);
      for (let y = grooveY; y < grooveY + 2; y++) {
        const off = y * sz;
        for (let x = 0; x < sz; x++) height[off + x] = 0.55;
      }

      for (let col = 0; col < cols; col++) {
        const wx = Math.floor(col * cw + cw * 0.12);
        const wy = Math.floor(r * rh + rh * 0.24);
        const ww = Math.floor(cw * 0.76);
        const wh = Math.floor(rh * (balcony ? 0.62 : 0.56));

        // Frame bevel (proud 0.92, roughness 0.52 = 133)
        rCtx.strokeStyle = "rgb(133,133,133)";
        rCtx.lineWidth = 4;
        rCtx.strokeRect(wx, wy, ww, wh);
        // Glossy glass pane (recessed deep 0.18, roughness 0.09 = 23)
        rCtx.fillStyle = "rgb(23,23,23)";
        rCtx.fillRect(wx + 2, wy + 2, ww - 4, wh - 4);
        // Center mullion (roughness 0.42 = 107)
        const midX = Math.floor(wx + ww * 0.5);
        rCtx.fillStyle = "rgb(107,107,107)";
        rCtx.fillRect(midX - 1, wy, 3, wh);

        // Carve recessed window opening depth (~15cm visual chamfer)
        const bevel = 4;
        for (let y = wy; y < Math.min(sz, wy + wh); y++) {
          const dy = Math.min(y - wy, wy + wh - 1 - y);
          const off = y * sz;
          for (let x = wx; x < Math.min(sz, wx + ww); x++) {
            const dx = Math.min(x - wx, wx + ww - 1 - x);
            const edge = Math.min(dx, dy);
            if (Math.abs(x - midX) <= 1) {
              height[off + x] = 0.52;
            } else if (edge < bevel) {
              height[off + x] = 0.20 + (edge / bevel) * 0.02 + (1.0 - edge / bevel) * 0.68;
            } else {
              height[off + x] = 0.18;
            }
          }
        }

        if (balcony) {
          const railY = Math.floor(wy + wh * 0.66);
          rCtx.fillStyle = "rgb(148,148,148)";
          rCtx.fillRect(wx - 2, railY, ww + 4, 4);
          for (let y = railY; y < Math.min(sz, railY + 4); y++) {
            const off = y * sz;
            for (let x = Math.max(0, wx - 2); x < Math.min(sz, wx + ww + 2); x++) {
              height[off + x] = 0.94;
            }
          }
        }
      }
    }

    // Sobel filter -> tangent-space OpenGL normal map
    const nCanvas = document.createElement("canvas");
    nCanvas.width = sz;
    nCanvas.height = sz;
    const nCtx = nCanvas.getContext("2d");
    const img = nCtx.createImageData(sz, sz);
    const data = img.data;
    const strength = 3.2;

    const sampleH = (x, y) => {
      const ix = (x + sz) % sz;
      const iy = (y + sz) % sz;
      return height[iy * sz + ix];
    };

    for (let y = 0; y < sz; y++) {
      for (let x = 0; x < sz; x++) {
        const tl = sampleH(x - 1, y - 1), tc = sampleH(x, y - 1), tr = sampleH(x + 1, y - 1);
        const ml = sampleH(x - 1, y),                             mr = sampleH(x + 1, y);
        const bl = sampleH(x - 1, y + 1), bc = sampleH(x, y + 1), br = sampleH(x + 1, y + 1);
        const dx = (tr + 2 * mr + br) - (tl + 2 * ml + bl);
        const dy = (bl + 2 * bc + br) - (tl + 2 * tc + tr);
        let nx = -dx * strength;
        let ny = dy * strength; // OpenGL Y+ up
        let nz = 1.0;
        const inv = 1.0 / Math.hypot(nx, ny, nz);
        nx *= inv; ny *= inv; nz *= inv;
        const idx = (y * sz + x) * 4;
        data[idx] = Math.max(0, Math.min(255, Math.round((nx * 0.5 + 0.5) * 255)));
        data[idx + 1] = Math.max(0, Math.min(255, Math.round((ny * 0.5 + 0.5) * 255)));
        data[idx + 2] = Math.max(0, Math.min(255, Math.round((nz * 0.5 + 0.5) * 255)));
        data[idx + 3] = 255;
      }
    }
    nCtx.putImageData(img, 0, 0);

    const normalMap = new THREE.CanvasTexture(nCanvas);
    normalMap.wrapS = THREE.RepeatWrapping;
    normalMap.wrapT = THREE.RepeatWrapping;
    normalMap.anisotropy = maxAniso;
    normalMap.colorSpace = THREE.NoColorSpace;

    const roughnessMap = new THREE.CanvasTexture(rCanvas);
    roughnessMap.wrapS = THREE.RepeatWrapping;
    roughnessMap.wrapT = THREE.RepeatWrapping;
    roughnessMap.anisotropy = maxAniso;
    roughnessMap.colorSpace = THREE.NoColorSpace;

    return { normalMap, roughnessMap };
  }

  function makeWaterNormalTex(repeatScale) {
    const sz = 256;
    const c = document.createElement("canvas");
    c.width = sz;
    c.height = sz;
    const ctx = c.getContext("2d");
    const img = ctx.createImageData(sz, sz);
    const data = img.data;
    const TAU = Math.PI * 2;
    const waves = [
      { kx: 2, ky: 1, amp: 0.28, ph: 0.3 },
      { kx: -1, ky: 3, amp: 0.22, ph: 1.5 },
      { kx: 3, ky: -2, amp: 0.16, ph: 2.7 },
      { kx: 5, ky: 4, amp: 0.09, ph: 0.9 },
      { kx: -4, ky: -3, amp: 0.08, ph: 4.2 },
      { kx: 7, ky: -5, amp: 0.04, ph: 1.1 }
    ];
    for (let y = 0; y < sz; y++) {
      const v = y / sz;
      for (let x = 0; x < sz; x++) {
        const u = x / sz;
        let dx = 0, dy = 0;
        for (let i = 0; i < waves.length; i++) {
          const w = waves[i];
          const phase = (w.kx * u + w.ky * v) * TAU + w.ph;
          const dc = Math.cos(phase) * w.amp;
          dx += dc * w.kx;
          dy += dc * w.ky;
        }
        const scale = 0.085;
        let nx = -dx * scale, ny = -dy * scale, nz = 1.0;
        const inv = 1.0 / Math.hypot(nx, ny, nz);
        nx *= inv; ny *= inv; nz *= inv;
        const idx = (y * sz + x) * 4;
        data[idx] = Math.round((nx * 0.5 + 0.5) * 255);
        data[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
        data[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
        data[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatScale || 1, repeatScale || 1);
    tex.anisotropy = maxAniso;
    tex.colorSpace = THREE.NoColorSpace;
    return tex;
  }

  function getStats() {
    return {
      slotsLoaded: Object.keys(rawCache),
      cachedRepeats: Object.keys(repeatCache).length,
      cachedWinEmissives: Object.keys(winEmissiveCache).length,
      anisotropy: maxAniso
    };
  }

  return { init, whenReady, getRawSet, getPBRSet, makeFacadePBRMaps, makeSubdividedWindowEmissiveTex, makeWaterNormalTex, getStats };
})();
