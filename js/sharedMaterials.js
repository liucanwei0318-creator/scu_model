// Shared procedural PBR textures, sky reflection cubemap, and geometry helpers.
// Also exposes global window.makeGridTex, window.makeHexGeoShared, window.SHARED_SKY_ENV
// required by the migrated high-detail LOD3 hero modules in js/lod3/.
(function () {
  function makeGridTex(baseHex, lineHex, cols, rows, noiseAmt, size, accentHex) {
    const sz = size || 256;
    const c = document.createElement("canvas");
    c.width = sz;
    c.height = sz;
    const ctx = c.getContext("2d");
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, sz, sz);
    const cw = sz / cols;
    const rh = sz / rows;
    let seed = 1337;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    for (let r = 0; r < rows; r++) {
      for (let col = 0; col < cols; col++) {
        if (accentHex && (r + col) % 2 === 0) {
          ctx.fillStyle = accentHex;
          ctx.fillRect(col * cw + 1, r * rh + 1, cw - 2, rh - 2);
        } else if (noiseAmt) {
          const d = Math.floor((rand() - 0.5) * noiseAmt);
          ctx.fillStyle = d >= 0
            ? `rgba(255,245,235,${(d / 255).toFixed(3)})`
            : `rgba(30,20,15,${(-d / 255).toFixed(3)})`;
          ctx.fillRect(col * cw, r * rh, cw, rh);
        }
      }
    }
    ctx.strokeStyle = lineHex;
    ctx.lineWidth = Math.max(1, sz / 180);
    for (let i = 0; i <= cols; i++) {
      ctx.beginPath();
      ctx.moveTo(i * cw, 0);
      ctx.lineTo(i * cw, sz);
      ctx.stroke();
    }
    for (let i = 0; i <= rows; i++) {
      ctx.beginPath();
      ctx.moveTo(0, i * rh);
      ctx.lineTo(sz, i * rh);
      ctx.stroke();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = 4;
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function makeHexGeoShared(v, uvScale) {
    const s = uvScale || 0.22;
    const faces = [[0, 3, 2, 1], [4, 5, 6, 7], [0, 1, 5, 4], [3, 7, 6, 2], [0, 4, 7, 3], [1, 2, 6, 5]];
    const pos = [], uvs = [], idx = [];
    faces.forEach(f => {
      const b = pos.length / 3;
      const p0 = v[f[0]], p1 = v[f[1]], p2 = v[f[2]], p3 = v[f[3]];
      pos.push(...p0, ...p1, ...p2, ...p3);
      const uLen = Math.hypot(p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]) * s;
      const vLen = Math.hypot(p3[0] - p0[0], p3[1] - p0[1], p3[2] - p0[2]) * s;
      uvs.push(0, 0, uLen, 0, uLen, vLen, 0, vLen);
      idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    return geo;
  }

  const SHARED_SKY_ENV = (() => {
    const mk = fn => {
      const c = document.createElement("canvas");
      c.width = 64;
      c.height = 64;
      fn(c.getContext("2d"));
      return c;
    };
    const side = sun => mk(ctx => {
      const g = ctx.createLinearGradient(0, 0, 0, 64);
      g.addColorStop(0, "#3b7cb8");
      g.addColorStop(0.42, "#9ec6e4");
      g.addColorStop(0.50, sun ? "#fff5df" : "#e1ecf5");
      g.addColorStop(0.56, "#7b8a72");
      g.addColorStop(1, "#414e48");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 64, 64);
      if (sun) {
        const rg = ctx.createRadialGradient(32, 24, 2, 32, 24, 24);
        rg.addColorStop(0, "rgba(255,250,235,0.92)");
        rg.addColorStop(1, "rgba(255,250,235,0)");
        ctx.fillStyle = rg;
        ctx.fillRect(0, 0, 64, 64);
      }
    });
    const cube = new THREE.CubeTexture([
      side(false), side(true),
      mk(x => { x.fillStyle = "#3470a8"; x.fillRect(0, 0, 64, 64); }),
      mk(x => { x.fillStyle = "#53604e"; x.fillRect(0, 0, 64, 64); }),
      side(false), side(true)
    ]);
    cube.needsUpdate = true;
    return cube;
  })();

  // High-res 512x512 architectural facade texture generator for real OSM buildings
  function makeArchFacadeTex(opts) {
    const {
      wall = "#e4e0d8",
      spandrel = "#d4cfc6",
      glass = "#334d63",
      glassLight = "#5c82a0",
      frame = "#f0eee8",
      cols = 4,
      rows = 4,
      balcony = false
    } = opts;
    const sz = 512;
    const c = document.createElement("canvas");
    c.width = sz;
    c.height = sz;
    const ctx = c.getContext("2d");
    ctx.fillStyle = wall;
    ctx.fillRect(0, 0, sz, sz);

    const cw = sz / cols;
    const rh = sz / rows;
    let seed = 48271;
    const rand = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

    for (let r = 0; r < rows; r++) {
      // Floor slab band
      ctx.fillStyle = spandrel;
      ctx.fillRect(0, r * rh, sz, rh * 0.14);
      ctx.fillStyle = "rgba(0,0,0,0.08)";
      ctx.fillRect(0, r * rh + rh * 0.14, sz, 2);

      for (let col = 0; col < cols; col++) {
        const wx = col * cw + cw * 0.12;
        const wy = r * rh + rh * 0.24;
        const ww = cw * 0.76;
        const wh = rh * (balcony ? 0.62 : 0.56);

        // Glass gradient + subtle interior tone variation
        const g = ctx.createLinearGradient(wx, wy, wx, wy + wh);
        const lit = rand() > 0.72;
        g.addColorStop(0, lit ? "#7aa2be" : glassLight);
        g.addColorStop(0.5, glass);
        g.addColorStop(1, "#223444");
        ctx.fillStyle = g;
        ctx.fillRect(wx, wy, ww, wh);

        // Mullions
        ctx.strokeStyle = frame;
        ctx.lineWidth = 3;
        ctx.strokeRect(wx, wy, ww, wh);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(wx + ww * 0.5, wy);
        ctx.lineTo(wx + ww * 0.5, wy + wh);
        ctx.stroke();

        // Balcony rail shadow for dorms
        if (balcony) {
          ctx.fillStyle = "rgba(25,30,36,0.28)";
          ctx.fillRect(wx, wy + wh * 0.68, ww, wh * 0.32);
          ctx.fillStyle = frame;
          ctx.fillRect(wx - 2, wy + wh * 0.66, ww + 4, 4);
        }
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = 4;
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function makeInfo(title, detail, x, z, y) {
    const M = window.SCU_OSM_DATA.meta;
    const lat = M.originLat - z / M.metersPerDegLat;
    const lng = M.originLng + x / M.metersPerDegLng;
    const asl = (M.datumASL + (y || 0)).toFixed(1);
    return `<strong>${title}</strong><br>${detail}<br><span style="color:#94a3b8;font-size:11px;">米制: (${x.toFixed(1)}m, ${z.toFixed(1)}m) | WGS-84: ${lat.toFixed(5)}°N, ${lng.toFixed(5)}°E | 高程≈${asl}m</span>`;
  }

  function xzToLatLng(x, z) {
    const M = window.SCU_OSM_DATA.meta;
    return { lat: M.originLat - z / M.metersPerDegLat, lng: M.originLng + x / M.metersPerDegLng };
  }

  function latLngToXZ(lat, lng) {
    const M = window.SCU_OSM_DATA.meta;
    return { x: (lng - M.originLng) * M.metersPerDegLng, z: -(lat - M.originLat) * M.metersPerDegLat };
  }

  // Expose legacy globals expected by migrated scu_index LOD3 modules
  window.makeGridTex = makeGridTex;
  window.makeHexGeoShared = makeHexGeoShared;
  window.SHARED_SKY_ENV = SHARED_SKY_ENV;

  window.SCU_UTILS = {
    makeGridTex,
    makeHexGeoShared,
    makeArchFacadeTex,
    SHARED_SKY_ENV,
    makeInfo,
    xzToLatLng,
    latLngToXZ
  };
})();
