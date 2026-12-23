const LIBRARY_ANCHOR = {
  id: "L1",
  name: "江安图书馆",
  x: -72.0,
  y: 0.0,
  z: -28.0,
  width: 42.0,
  depth: 42.0,
  height: 22.0,
  rotDeg: 18.0
};

function buildLibraryPlazaAndPromenade() {
  const pGroup = new THREE.Group();
  const c = document.createElement('canvas'); c.width = 256; c.height = 256;
  const ctx = c.getContext('2d'); ctx.fillStyle = '#b48b78'; ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = 'rgba(70,48,38,0.24)'; ctx.lineWidth = 1.5;
  for (let i = 0; i <= 256; i += 32) {
    ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, 256); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(256, i); ctx.stroke();
  }
  ctx.fillStyle = 'rgba(225,220,215,0.55)'; ctx.fillRect(0, 108, 256, 22);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(0.065, 0.065);
  tex.colorSpace = THREE.SRGBColorSpace;

  const pts = [[-101.66,-63.26],[-112.23,-51.92],[-136.0,-14.0],[-125.0,14.0],[-85.7,-2.9],[-97.8,-40.2],[-68.0,-53.0],[-64.0,-57.5],[-85.93,-48.6]];
  const sh = new THREE.Shape(); sh.moveTo(pts[0][0], -pts[0][1]);
  for (let i = 1; i < pts.length; i++) sh.lineTo(pts[i][0], -pts[i][1]); sh.closePath();
  const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.97, bevelEnabled: false }); geo.rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.86, metalness: 0.04 }));
  mesh.position.y = -0.75; mesh.receiveShadow = true;
  mesh.userData = { info: '<strong>【景观广场】图书馆前广场与亲水平台</strong><br>暖色石材铺装 + 临水石栏杆，无缝衔接长桥起点。' };
  pGroup.add(mesh);

  const wallMat = new THREE.MeshStandardMaterial({ color: 0x9b9084, roughness: 0.8 });
  [[[-101.66,-63.26],[-99.09,-59.39]],[[-90.31,-51.20],[-85.93,-48.60]],[[-85.93,-48.60],[-64.00,-57.50]],[[-64.00,-57.50],[-42.00,-55.00]]].forEach(([a,b]) => {
    const dx = b[0] - a[0], dz = b[1] - a[1];
    const bar = new THREE.Mesh(new THREE.BoxGeometry(Math.hypot(dx, dz), 0.58, 0.28), wallMat);
    bar.position.set((a[0]+b[0])*0.5, 0.50, (a[1]+b[1])*0.5); bar.rotation.y = Math.atan2(-dz, dx);
    bar.castShadow = true; bar.receiveShadow = true; pGroup.add(bar);
  });
  const hedgeMat = new THREE.MeshStandardMaterial({ color: 0x35502d, roughness: 0.9 }), curbMat = new THREE.MeshStandardMaterial({ color: 0x999187, roughness: 0.85 });
  [{cx:-96.5,cz:-45.5,rot:43,s:2.2},{cx:-102.0,cz:-51.0,rot:43,s:2.0},{cx:-106.5,cz:-43.0,rot:-47,s:2.2},{cx:-99.5,cz:-38.0,rot:-47,s:1.9}].forEach(ps => {
    const tri = new THREE.Shape(); tri.moveTo(-ps.s,-ps.s*0.6); tri.lineTo(ps.s,-ps.s*0.6); tri.lineTo(0,ps.s*1.1); tri.closePath();
    const cG = new THREE.ExtrudeGeometry(tri, { depth: 0.22, bevelEnabled: false }); cG.rotateX(-Math.PI / 2);
    const cM = new THREE.Mesh(cG, curbMat); cM.position.set(ps.cx, 0.22, ps.cz); cM.rotation.y = THREE.MathUtils.degToRad(ps.rot); cM.receiveShadow = true; pGroup.add(cM);
    const hG = new THREE.ExtrudeGeometry(tri, { depth: 0.35, bevelEnabled: false }); hG.rotateX(-Math.PI / 2);
    const hM = new THREE.Mesh(hG, hedgeMat); hM.scale.set(0.84,1,0.84); hM.position.set(ps.cx, 0.38, ps.cz); hM.rotation.y = THREE.MathUtils.degToRad(ps.rot); hM.castShadow = true; pGroup.add(hM);
  });
  return pGroup;
}

function buildLibraryLOD2(anchorConfig) {
  const group = new THREE.Group(); group.name = "JiangAnLibrary_LOD2_LOD3";
  group.position.set(anchorConfig.x, anchorConfig.y || 0, anchorConfig.z);
  group.rotation.y = THREE.MathUtils.degToRad(anchorConfig.rotDeg || 0);

  const glassTex = (() => {
    const c = document.createElement('canvas'); c.width = 256; c.height = 512;
    const ctx = c.getContext('2d'), g = ctx.createLinearGradient(0,0,0,512);
    g.addColorStop(0,'#5a819b'); g.addColorStop(0.5,'#416278'); g.addColorStop(1,'#30495c');
    ctx.fillStyle = g; ctx.fillRect(0,0,256,512);
    for (let i=0;i<4;i++) {
      const y0=i*128; ctx.fillStyle='rgba(218,230,240,0.42)'; ctx.fillRect(0,y0,256,22);
      ctx.fillStyle='rgba(200,218,232,0.22)'; ctx.fillRect(0,y0+24,256,4); ctx.fillRect(0,y0+64,256,5);
      if (i%2===1) { ctx.fillStyle='rgba(255,226,175,0.08)'; ctx.fillRect(64,y0+28,60,92); }
    }
    ctx.strokeStyle='rgba(25,35,45,0.45)'; ctx.lineWidth=2;
    for (let x=0;x<=256;x+=64) { ctx.beginPath(); ctx.moveTo(x,0); ctx.lineTo(x,512); ctx.stroke(); }
    const t = new THREE.CanvasTexture(c); t.wrapS=THREE.RepeatWrapping; t.wrapT=THREE.RepeatWrapping; t.anisotropy=4; t.colorSpace = THREE.SRGBColorSpace; return t;
  })();

  const signTex = (() => {
    const c = document.createElement('canvas'); c.width = 512; c.height = 128;
    const ctx = c.getContext('2d'); ctx.font='bold 64px "KaiTi","STKaiti","Songti SC",serif'; ctx.textAlign='center'; ctx.textBaseline='middle';
    ctx.fillStyle='rgba(40,26,12,0.55)'; ctx.fillText('圖   書   館',259,68);
    const g = ctx.createLinearGradient(0,24,0,102); g.addColorStop(0,'#d9b86c'); g.addColorStop(0.45,'#b88c3a'); g.addColorStop(1,'#7a5a1e');
    ctx.fillStyle=g; ctx.fillText('圖   書   館',256,64);
    const t = new THREE.CanvasTexture(c); t.anisotropy=4; t.colorSpace = THREE.SRGBColorSpace; return t;
  })();

  const glassEmissiveTex = (() => {
    const c = document.createElement('canvas'); c.width = 256; c.height = 512;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#000000'; ctx.fillRect(0, 0, 256, 512);
    let s = 3187;
    const rand = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
    for (let i = 0; i < 4; i++) {
      const y0 = i * 128;
      for (let bx = 0; bx < 4; bx++) {
        const roll = rand();
        if (roll < 0.42) continue; // unlit dark room
        const isBright = roll > 0.76;
        const alpha = isBright ? (0.62 + rand() * 0.24) : (0.18 + rand() * 0.24);
        const x0 = bx * 64 + 6;
        const wy = y0 + 26;
        const ww = 52;
        const wh = 90;
        const g = ctx.createLinearGradient(x0, wy, x0, wy + wh);
        g.addColorStop(0.0, isBright ? '#ffd898' : '#d89b52');
        g.addColorStop(0.32, isBright ? '#df9a48' : '#9c6228');
        g.addColorStop(0.82, '#4d2b12');
        g.addColorStop(1.0, '#180c04');
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = g;
        ctx.fillRect(x0, wy, ww, wh);
        ctx.restore();
        // Crisp dark window mullions
        ctx.fillStyle = '#000000';
        ctx.fillRect(x0 + ww * 0.48, wy, 2.5, wh);
        ctx.fillRect(x0, wy + wh * 0.44, ww, 2);
      }
      // Dark spandrel slab separating floors
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, y0, 256, 26);
    }
    const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; t.colorSpace = THREE.SRGBColorSpace; return t;
  })();

  // Dedicated subdivided emissiveMap for vertical stair slits & entrance hall (eliminates flat white lightboxes!)
  const doorGlassEmissiveTex = (() => {
    const c = document.createElement('canvas'); c.width = 256; c.height = 512;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#000000'; ctx.fillRect(0, 0, 256, 512);
    let s = 9277;
    const rand = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
    const cols = 4, rows = 8;
    const cw = 256 / cols, rh = 512 / rows;
    for (let r = 0; r < rows; r++) {
      const y0 = r * rh;
      for (let col = 0; col < cols; col++) {
        const roll = rand();
        if (roll < 0.28) continue; // unlit bay
        const isWarmPeak = roll > 0.72;
        const alpha = isWarmPeak ? (0.56 + rand() * 0.24) : (0.16 + rand() * 0.22);
        const wx = col * cw + 5;
        const wy = y0 + 8;
        const ww = cw - 10;
        const wh = rh - 14;
        const g = ctx.createLinearGradient(wx, wy, wx, wy + wh);
        g.addColorStop(0.0, isWarmPeak ? '#f5c278' : '#b87d3a');
        g.addColorStop(0.42, isWarmPeak ? '#c27b32' : '#78461c');
        g.addColorStop(1.0, '#201106');
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = g;
        ctx.fillRect(wx, wy, ww, wh);
        ctx.restore();
        // Fine dark steel sub-mullion
        ctx.fillStyle = '#000000';
        ctx.fillRect(wx + ww * 0.5 - 1, wy, 2, wh);
      }
      // Thick dark floor-slab beam / transom
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, y0, 256, 8);
    }
    const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; t.colorSpace = THREE.SRGBColorSpace; return t;
  })();

  const libBrickPBR = window.SCU_PBR ? window.SCU_PBR.getPBRSet("scu_brick", 2.0, 2.0) : null;
  const libConcPBR = window.SCU_PBR ? window.SCU_PBR.getPBRSet("arch_concrete", 2.0, 2.0) : null;
  const mats = {
    plinth: new THREE.MeshStandardMaterial(libConcPBR ? {
      map: libConcPBR.map, normalMap: libConcPBR.normalMap, normalScale: new THREE.Vector2(0.85, 0.85),
      roughnessMap: libConcPBR.roughnessMap, aoMap: libConcPBR.aoMap, aoMapIntensity: 0.55,
      color: 0x7c746a, roughness: 1.0, metalness: 0.04, envMapIntensity: 1.15
    } : { map: makeGridTex('#504942','rgba(28,24,20,0.54)',10,4,22,256), roughness: 0.90, metalness: 0.05 }),
    granite: new THREE.MeshStandardMaterial(libConcPBR ? {
      map: libConcPBR.map, normalMap: libConcPBR.normalMap, normalScale: new THREE.Vector2(0.75, 0.75),
      roughnessMap: libConcPBR.roughnessMap, aoMap: libConcPBR.aoMap, aoMapIntensity: 0.45,
      color: 0xc8baa6, roughness: 1.0, metalness: 0.05, envMapIntensity: 1.25
    } : { map: makeGridTex('#8f7f6e','rgba(54,44,36,0.40)',6,8,16,256), roughness: 0.82, metalness: 0.05 }),
    terracotta: new THREE.MeshStandardMaterial(libBrickPBR ? {
      map: libBrickPBR.map, normalMap: libBrickPBR.normalMap, normalScale: new THREE.Vector2(1.15, 1.15),
      roughnessMap: libBrickPBR.roughnessMap, aoMap: libBrickPBR.aoMap, aoMapIntensity: 0.48,
      color: 0xdca88a, roughness: 1.0, metalness: 0.03, envMapIntensity: 1.35
    } : { map: makeGridTex('#945b3f','rgba(74,38,22,0.40)',8,8,20,256), roughness: 0.80, metalness: 0.04 }),
    crown: new THREE.MeshStandardMaterial({ map: makeGridTex('#9e7c56','rgba(68,52,32,0.36)',12,6,14,256), roughness: 0.66, metalness: 0.12 }),
    roofDeck: new THREE.MeshStandardMaterial({ color: 0x6a635b, roughness: 0.88, metalness: 0.05 }),
    glass: new THREE.MeshStandardMaterial({ map: glassTex, emissiveMap: glassEmissiveTex, color: 0x2c485c, emissive: 0xe6a24c, emissiveIntensity: 0.0, roughness: 0.08, metalness: 0.72, envMap: SHARED_SKY_ENV, envMapIntensity: 1.25 }),
    hopperGlass: new THREE.MeshStandardMaterial({ color: 0x425e6e, emissive: 0x6b4b24, emissiveIntensity: 0.0, roughness: 0.08, metalness: 0.76, envMap: SHARED_SKY_ENV, envMapIntensity: 1.25 }),
    doorGlass: new THREE.MeshStandardMaterial({ color: 0x1a2c38, emissiveMap: doorGlassEmissiveTex, emissive: 0xd49448, emissiveIntensity: 0.0, roughness: 0.08, metalness: 0.72, envMap: SHARED_SKY_ENV, envMapIntensity: 1.25 }),
    mullion: new THREE.MeshStandardMaterial({ color: 0x282d34, roughness: 0.34, metalness: 0.82 }),
    spandrelBand: new THREE.MeshStandardMaterial({ color: 0xa69d91, roughness: 0.52, metalness: 0.36 }),
    railing: new THREE.MeshStandardMaterial({ color: 0x8d9398, roughness: 0.36, metalness: 0.68 }),
    darkRecess: new THREE.MeshStandardMaterial({ color: 0x2a2724, roughness: 0.9, metalness: 0.1 }),
    sconceWarm: new THREE.MeshStandardMaterial({ color: 0xdcd4c4, emissive: 0xffc66d, emissiveIntensity: 0.12, roughness: 0.25 }),
    signage: new THREE.MeshStandardMaterial({ map: signTex, transparent: true, alphaTest: 0.05, emissive: 0xdca03a, emissiveIntensity: 0.12, roughness: 0.28, metalness: 0.82, envMap: SHARED_SKY_ENV, envMapIntensity: 1.08, polygonOffset: true, polygonOffsetFactor: -2 })
  };
  mats.glass.userData.isWindowEmissive = true;
  mats.glass.userData.emissiveMultiplier = 0.78;
  mats.hopperGlass.userData.isWindowEmissive = true;
  mats.hopperGlass.userData.emissiveMultiplier = 0.28;
  mats.doorGlass.userData.isWindowEmissive = true;
  mats.doorGlass.userData.emissiveMultiplier = 0.50;
  mats.sconceWarm.userData.isLampGlobe = true;
  mats.signage.userData.isLampGlobe = true;

  function pushQuad(pos, uvs, idx, p0, p1, p2, p3, uv0, uv1, uv2, uv3, expN) {
    const b = pos.length / 3;
    pos.push(p0[0],p0[1],p0[2], p1[0],p1[1],p1[2], p2[0],p2[1],p2[2], p3[0],p3[1],p3[2]);
    uvs.push(uv0[0],uv0[1], uv1[0],uv1[1], uv2[0],uv2[1], uv3[0],uv3[1]);
    const ax=p1[0]-p0[0], ay=p1[1]-p0[1], az=p1[2]-p0[2], bx=p2[0]-p0[0], by=p2[1]-p0[1], bz=p2[2]-p0[2];
    const dot = (ay*bz-az*by)*expN[0] + (az*bx-ax*bz)*expN[1] + (ax*by-ay*bx)*expN[2];
    if (dot >= 0) idx.push(b, b+1, b+2, b, b+2, b+3); else idx.push(b, b+2, b+1, b, b+3, b+2);
  }

  function createStripSolid(fPts, bPts, ybA, ytA, su, sv) {
    const n = fPts.length - 1, pos = [], uvs = [], idx = [], arc = [0];
    for (let i=0;i<n;i++) arc.push(arc[i]+Math.hypot(fPts[i+1][0]-fPts[i][0], fPts[i+1][1]-fPts[i][1]));
    su = su || 0.18; sv = sv || 0.16;
    for (let i=0;i<n;i++) {
      const f0=fPts[i], f1=fPts[i+1], b0=bPts[i], b1=bPts[i+1], yb0=ybA[i], yb1=ybA[i+1], yt0=ytA[i], yt1=ytA[i+1];
      const u0=arc[i]*su, u1=arc[i+1]*su, ox=((f0[0]+f1[0])-(b0[0]+b1[0]))*0.5, oz=((f0[1]+f1[1])-(b0[1]+b1[1]))*0.5;
      pushQuad(pos,uvs,idx,[f0[0],yb0,f0[1]],[f1[0],yb1,f1[1]],[f1[0],yt1,f1[1]],[f0[0],yt0,f0[1]],[u0,yb0*sv],[u1,yb1*sv],[u1,yt1*sv],[u0,yt0*sv],[ox,0,oz]);
      pushQuad(pos,uvs,idx,[b0[0],yb0,b0[1]],[b1[0],yb1,b1[1]],[b1[0],yt1,b1[1]],[b0[0],yt0,b0[1]],[u0,yb0*sv],[u1,yb1*sv],[u1,yt1*sv],[u0,yt0*sv],[-ox,0,-oz]);
      pushQuad(pos,uvs,idx,[f0[0],yt0,f0[1]],[f1[0],yt1,f1[1]],[b1[0],yt1,b1[1]],[b0[0],yt0,b0[1]],[u0,0],[u1,0],[u1,1],[u0,1],[0,1,0]);
      pushQuad(pos,uvs,idx,[f0[0],yb0,f0[1]],[f1[0],yb1,f1[1]],[b1[0],yb1,b1[1]],[b0[0],yb0,b0[1]],[u0,0],[u1,0],[u1,1],[u0,1],[0,-1,0]);
    }
    pushQuad(pos,uvs,idx,[fPts[0][0],ybA[0],fPts[0][1]],[bPts[0][0],ybA[0],bPts[0][1]],[bPts[0][0],ytA[0],bPts[0][1]],[fPts[0][0],ytA[0],fPts[0][1]],[0,ybA[0]*sv],[1,ybA[0]*sv],[1,ytA[0]*sv],[0,ytA[0]*sv],[fPts[0][0]-fPts[1][0],0,fPts[0][1]-fPts[1][1]]);
    pushQuad(pos,uvs,idx,[fPts[n][0],ybA[n],fPts[n][1]],[bPts[n][0],ybA[n],bPts[n][1]],[bPts[n][0],ytA[n],bPts[n][1]],[fPts[n][0],ytA[n],fPts[n][1]],[0,ybA[n]*sv],[1,ybA[n]*sv],[1,ytA[n]*sv],[0,ytA[n]*sv],[fPts[n][0]-fPts[n-1][0],0,fPts[n][1]-fPts[n-1][1]]);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos,3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs,2)); g.setIndex(idx); g.computeVertexNormals(); return g;
  }

  function offsetXZ(pts, d, hx, hz) {
    return pts.map((p, i) => {
      const p0=pts[Math.max(0,i-1)], p1=pts[Math.min(pts.length-1,i+1)], tx=p1[0]-p0[0], tz=p1[1]-p0[1], len=Math.hypot(tx,tz)||1;
      let nx=-tz/len, nz=tx/len; if (nx*hx+nz*hz<0) { nx=-nx; nz=-nz; } return [p[0]+nx*d, p[1]+nz*d];
    });
  }

  function addMesh(geo, mat, label, rx, ry, rz) {
    const m = new THREE.Mesh(geo, mat); if (rx!==undefined) m.position.set(rx,ry,rz);
    m.castShadow = true; m.receiveShadow = true;
    m.userData = { info: `<strong>【核心地标 LOD3】江安图书馆 · ${label}</strong><br>锚点: (X=${anchorConfig.x}, Z=${anchorConfig.z}) | 朝向: ${anchorConfig.rotDeg}°` };
    group.add(m); return m;
  }

  function addBox(x0,x1,y0,y1,z0,z1,mat,label,uvS) {
    const w=x1-x0, h=y1-y0, d=z1-z0, geo=new THREE.BoxGeometry(w,h,d);
    if (uvS) {
      const uv=geo.attributes.uv, nm=geo.attributes.normal;
      for (let i=0;i<uv.count;i++) {
        const nx=Math.abs(nm.getX(i)), ny=Math.abs(nm.getY(i));
        uv.setXY(i, uv.getX(i)*(ny>0.5?w:(nx>0.5?d:w))*uvS, uv.getY(i)*(ny>0.5?d:h)*uvS);
      }
      uv.needsUpdate = true;
    }
    return addMesh(geo, mat, label, (x0+x1)*0.5, (y0+y1)*0.5, (z0+z1)*0.5);
  }

  const mullions=[], spandrels=[], hoppers=[], rPosts=[], rBars=[];
  function regFacade(pts, yb, yt, hx, hz, fStep, gMat, label) {
    addMesh(createStripSolid(offsetXZ(pts,-0.14,hx,hz), offsetXZ(pts,-0.58,hx,hz), yb, yt, 0.25, 0.125), gMat, label);
    const arc=[0]; for(let i=0;i<pts.length-1;i++) arc.push(arc[i]+Math.hypot(pts[i+1][0]-pts[i][0],pts[i+1][1]-pts[i][1]));
    const tot=arc[arc.length-1], nB=Math.max(2,Math.round(tot/1.05)), bP=[], bYb=[], bYt=[];
    for(let b=0;b<=nB;b++){
      const ts=(b/nB)*tot; let ix=0; while(ix<arc.length-2 && arc[ix+1]<ts) ix++;
      const t=Math.min(1,Math.max(0,(ts-arc[ix])/Math.max(1e-5,arc[ix+1]-arc[ix])));
      bP.push([pts[ix][0]+(pts[ix+1][0]-pts[ix][0])*t, pts[ix][1]+(pts[ix+1][1]-pts[ix][1])*t]);
      bYb.push(yb[ix]+(yb[ix+1]-yb[ix])*t); bYt.push(yt[ix]+(yt[ix+1]-yt[ix])*t);
    }
    for(let b=0;b<=nB;b++){ const p0=bP[Math.max(0,b-1)], p1=bP[Math.min(nB,b+1)]; mullions.push({x:bP[b][0],y0:bYb[b],y1:bYt[b],z:bP[b][1],angleY:Math.atan2(-(p1[1]-p0[1]),p1[0]-p0[0])}); }
    const minY=Math.min(...bYb), maxY=Math.max(...bYt), st=fStep||2.0; let fi=0;
    for(let y=Math.ceil(minY);y<=maxY-0.25;y+=st*0.5){
      const isB=(fi++%2===0);
      for(let b=0;b<nB;b++){
        const ybm=Math.max(bYb[b],bYb[b+1]), ytm=Math.min(bYt[b],bYt[b+1]);
        if(y>=ybm+0.12 && y<=ytm-0.16){
          const pA=bP[b], pB=bP[b+1], dx=pB[0]-pA[0], dz=pB[1]-pA[1], len=Math.hypot(dx,dz), ang=Math.atan2(-dz,dx);
          spandrels.push({x:(pA[0]+pB[0])*0.5, y, z:(pA[1]+pB[1])*0.5, len:len+0.04, angleY:ang, isBand:isB});
          if(!isB && ((b*7+fi*13)%11===0) && y+0.85<=ytm){
            let nx=-dz/(len||1), nz=dx/(len||1); if(nx*hx+nz*hz<0){nx=-nx;nz=-nz;}
            hoppers.push({x:(pA[0]+pB[0])*0.5+nx*0.08, y:y-0.38, z:(pA[1]+pB[1])*0.5+nz*0.08, w:len*0.84, h:0.72, angleY:ang});
          }
        }
      }
    }
  }
  function addRailRun(pts, yb) {
    for(let i=0;i<pts.length-1;i++){
      const p0=pts[i], p1=pts[i+1], dx=p1[0]-p0[0], dz=p1[1]-p0[1], len=Math.hypot(dx,dz), ang=Math.atan2(-dz,dx), steps=Math.max(1,Math.round(len/1.1));
      for(let s=0;s<steps;s++) rPosts.push({x:p0[0]+dx*(s/steps), y0:yb, y1:yb+0.65, z:p0[1]+dz*(s/steps)});
      rBars.push({x:(p0[0]+p1[0])*0.5, y:yb+0.63, z:(p0[1]+p1[1])*0.5, len:len+0.04, angleY:ang});
      rBars.push({x:(p0[0]+p1[0])*0.5, y:yb+0.34, z:(p0[1]+p1[1])*0.5, len:len+0.04, angleY:ang});
    }
    rPosts.push({x:pts[pts.length-1][0], y0:yb, y1:yb+0.65, z:pts[pts.length-1][1]});
  }
  const bez = (a,b,c,d,u) => { const k=1-u; return k*k*k*a+3*k*k*u*b+3*k*u*u*c+u*u*u*d; };

  // Grounded deep into peninsula (y=-0.55) to prevent shoreline floating gaps
  addBox(-18.2,17.5,-0.55,1.2,-19.6,19.6,mats.plinth,'花岗岩台基平台',0.16);
  addBox(-18.30,17.60,1.10,1.26,-19.70,19.70,mats.crown,'台基石材压顶收边',0.18);
  for(let s=0;s<6;s++) addBox(-20.8+(s/6)*2.6,-18.2,-0.25,((s+1)/6)*1.2,-15.5,17.5,mats.plinth,'主入口大台阶',0.18);
  addBox(-20.85,-18.2,-0.25,1.24,-15.95,-15.50,mats.granite,'主入口左侧台阶挡墙',0.18);
  addBox(-20.85,-18.2,-0.25,1.24,17.50,17.95,mats.granite,'主入口右侧台阶挡墙',0.18);
  addBox(-18.2,-6.5,-0.35,0.7,-20.5,-19.4,mats.plinth,'前左入口侧步级',0.18);
  addBox(-17.0,-5.8,1.2,2.95,-18.4,-7.0,mats.doorGlass,'前左一层玻璃幕墙厅',0.25);
  addBox(-18.0,-5.5,2.92,3.22,-19.4,-6.8,mats.crown,'前左一层外挑薄屋面檐口',0.2);
  addBox(-18.05,-5.45,3.16,3.26,-19.45,-6.75,mats.granite,'一层露台压顶线条',0.2);
  addRailRun([[-17.8,-7.2],[-17.8,-19.2],[-5.7,-19.2],[-5.7,-16.2]], 3.26);

  const pFront=[]; for(let i=0;i<=28;i++){ const u=i/28; pFront.push([bez(-14.6,-17.6,-15.6,-14.3,u), -7.0+u*13.2]); }
  const pLF=[],pLB=[],pRF=[],pRB=[],pCF=[],pCB=[];
  pFront.forEach(([lx,lz])=>{ if(lz<=-3.35){pLF.push([lx,lz]);pLB.push([-11.5,lz]);} if(lz>=-3.45&&lz<=2.85){pCF.push([lx,lz]);pCB.push([-11.5,lz]);} if(lz>=2.75){pRF.push([lx,lz]);pRB.push([-11.5,lz]);} });
  addMesh(createStripSolid(pLF,pLB,pLF.map(()=>1.2),pLF.map(()=>6.4),0.16,0.16),mats.granite,'弧形花岗岩门厅左墩');
  addMesh(createStripSolid(pRF,pRB,pRF.map(()=>1.2),pRF.map(()=>6.4),0.16,0.16),mats.granite,'弧形花岗岩门厅右墩');
  addMesh(createStripSolid(pCF,pCB,pCF.map(()=>4.1),pCF.map(()=>6.4),0.16,0.16),mats.granite,'弧形主入口深挑檐门楣');
  addBox(-13.2,-11.5,1.2,4.12,-3.5,2.9,mats.doorGlass,'主入口内凹玻璃门廊',0.35);
  addBox(-13.38,-13.15,3.96,4.08,-3.55,2.95,mats.mullion,'主入口门廊金属收口楣框');
  addBox(-13.45,-12.65,3.92,3.98,-3.25,2.65,mats.sconceWarm,'主入口门楣暖光洗墙灯带');
  addBox(-13.35,-13.15,1.2,4.1,-1.35,-1.15,mats.mullion,'主入口门柱'); addBox(-13.35,-13.15,1.2,4.1,0.65,0.85,mats.mullion,'主入口门柱');

  const sF=[],sB=[]; for(let i=0;i<=14;i++){ const u=(i/14)*(4.8/13.2)+(4.3/13.2), lx=bez(-14.6,-17.6,-15.6,-14.3,u), lz=-7.0+u*13.2; sF.push([lx-0.05,lz]); sB.push([lx+0.02,lz]); }
  const sG=createStripSolid(sF,sB,sF.map(()=>4.55),sF.map(()=>5.65),1,1);
  for(let i=0;i<sG.attributes.position.count;i++) sG.attributes.uv.setXY(i,(sG.attributes.position.getZ(i)+2.7)/4.8,(sG.attributes.position.getY(i)-4.55)/1.1);
  sG.attributes.uv.needsUpdate=true; addMesh(sG,mats.signage,'主入口「圖書館」金色题字');

  addBox(-14.3,4.0,1.2,5.4,6.2,18.2,mats.granite,'前右花岗岩实墙基座',0.16);
  addBox(-14.42,4.08,5.25,5.48,6.15,18.28,mats.plinth,'前右基座顶压线',0.18);
  for(let k=0;k<5;k++){ const sz=7.8+k*2.15; addBox(-14.38,-14.22,4.05,4.88,sz-0.16,sz+0.16,mats.darkRecess,'基座壁灯槽'); addBox(-14.41,-14.32,4.25,4.72,sz-0.08,sz+0.08,mats.sconceWarm,'基座壁灯'); }
  addBox(4.0,12.6,1.2,3.4,8.0,16.5,mats.darkRecess,'右后底层架空内退壁');
  addBox(3.5,16.2,3.4,5.5,10.0,19.6,mats.granite,'右后悬挑方盒雨篷',0.16);
  addBox(3.45,16.25,5.36,5.58,9.95,19.66,mats.plinth,'悬挑方盒檐口线',0.18);

  addBox(-10.0,13.5,1.2,14.5,-13.8,14.0,mats.terracotta,'主体核心阅览体量',0.16); addBox(-9.8,13.3,14.52,14.72,-13.6,13.8,mats.roofDeck,'主体屋面');
  addBox(-11.8,-5.8,3.2,16.2,-16.2,-13.2,mats.terracotta,'前左陶土墙墩',0.16); addBox(-11.95,-5.65,16.05,16.32,-16.35,-13.05,mats.mullion,'前左金属压顶'); addBox(-9.2,-8.3,4.0,15.2,-16.32,-16.05,mats.doorGlass,'左侧竖窗');
  addBox(-10.6,-7.8,14.5,16.0,-13.4,-1.6,mats.terracotta,'前左高位陶土女儿墙',0.16);
  addBox(-11.2,-5.5,5.4,15.0,14.0,16.6,mats.terracotta,'前右陶土墙墩',0.16); addBox(-11.35,-5.35,14.85,15.12,13.85,16.75,mats.mullion,'前右金属压顶');
  addBox(12.5,16.8,1.2,15.2,-18.5,-13.2,mats.terracotta,'后左陶土锚固角墩',0.16); addBox(12.35,16.95,15.05,15.32,-18.65,-13.05,mats.mullion,'后左金属压顶'); addBox(14.3,15.1,2.2,14.2,-18.62,-18.35,mats.doorGlass,'后左竖窗');
  addBox(11.5,16.0,1.2,15.6,7.0,9.6,mats.terracotta,'后右中隔陶土墙墩',0.16); addBox(8.5,14.0,5.5,15.2,16.5,19.0,mats.terracotta,'后右外端角墩',0.16); addBox(8.2,12.8,5.5,14.7,9.2,17.0,mats.terracotta,'后右内衬体块',0.16);

  const addWing = (pts, back, yb, yt, hx, hz, name) => {
    addMesh(createStripSolid(offsetXZ(pts,-0.5,hx,hz), back, yb, yt, 0.16, 0.16), mats.terracotta, name+'内衬');
    addMesh(createStripSolid(offsetXZ(pts,0.14,hx,hz), back, yt.map(y=>y-0.34), yt.map(y=>y+0.14), 0.18, 0.18), mats.crown, name+'檐口');
    regFacade(pts, yb, yt, hx, hz, 2.0, mats.glass, name);
  };
  const flP=[],flB=[],flYb=[],flYt=[], frP=[],frB=[],frYb=[],frYt=[];
  for(let i=0;i<=22;i++){
    const u=i/22;
    flP.push([bez(-11.4,-9.5,-16.0,-10.2,u),-13.5+u*12.0]); flB.push([-9.2,-13.5+u*12.0]); flYb.push(3.2); flYt.push(15.2);
    frP.push([bez(-10.2,-15.8,-8.7,-11.2,u),0.8+u*13.4]); frB.push([-9.0,0.8+u*13.4]); frYb.push(5.4); frYt.push(14.5);
  }
  addWing(flP,flB,flYb,flYt,-1,0,'前左S形玻璃幕墙'); addWing(frP,frB,frYb,frYt,-1,0,'前右S形玻璃幕墙');
  regFacade([[-10.2,-1.5],[-10.2,0.8]],[6.4,6.4],[14.8,14.8],-1,0,2.0,mats.glass,'正中内凹玻璃峡谷');

  const lbP=[[-5.8,-16.2],[-5.4,-18.5],[-1.8,-18.8],[1.8,-18.5],[2.0,-16.2]], lbB=[[-5.8,-13.5],[-5.4,-13.5],[-1.8,-13.5],[1.8,-13.5],[2.0,-13.5]];
  addWing(lbP,lbB,lbP.map(()=>3.2),lbP.map(()=>15.0),0,-1,'左侧凸出玻璃塔');
  const lwP=[],lwB=[],lwYb=[],lwYt=[]; for(let i=0;i<=10;i++){ const u=i/10, lx=2+u*10.5; lwP.push([lx,-18.6+u*1.6]); lwB.push([lx,-13.5]); lwYb.push(1.2); lwYt.push(11.4+u*2.4); }
  addWing(lwP,lwB,lwYb,lwYt,0,-1,'左侧斜坡楔形玻璃厅');
  const rmP=[[-5.5,16.5],[-2.0,17.0],[3.5,17.0],[8.5,16.6]], rmB=[[-5.5,13.6],[-2.0,13.6],[3.5,13.6],[8.5,13.6]];
  addWing(rmP,rmB,rmP.map(()=>5.4),rmP.map(()=>14.3),0,1,'右侧中段玻璃幕墙');

  const bdP=[],bdB=[],bdYb=[],bdYt=[], bbP=[],bbB=[],bbYb=[],bbYt=[], rrP=[],rrB=[],rrYb=[],rrYt=[];
  for(let i=0;i<=14;i++){ const u=i/14; bdP.push([14.6+3.4*Math.sin(u*Math.PI),-13.2+u*7.7]); bdB.push([13,-13.2+u*7.7]); bdYb.push(1.2); bdYt.push(16.0); rrP.push([13.5+2.7*Math.sin(u*Math.PI),9.6+u*7.2]); rrB.push([11.8,9.6+u*7.2]); rrYb.push(5.5); rrYt.push(15.6); }
  addWing(bdP,bdB,bdYb,bdYt,1,0,'临湖半圆玻璃塔'); addWing(rrP,rrB,rrYb,rrYt,1,0,'后右弧形玻璃翼楼');
  for(let i=0;i<=20;i++){ const u=i/20, lz=-5.5+u*12.7; bbP.push([14.5+3.8*Math.sin(u*Math.PI),lz]); bbB.push([12.5,lz]); bbYb.push(1.2); bbYt.push(16.5-4.4*u); }
  addMesh(createStripSolid(offsetXZ(bbP,-0.5,1,0),bbB,bbYb,bbYt,0.16,0.16),mats.terracotta,'临湖主弧幕墙内衬');
  addMesh(createStripSolid(offsetXZ(bbP,0.18,1,0),bbB,bbYt.map(y=>y-0.15),bbYt.map(y=>y+1.85),0.16,0.16),mats.terracotta,'临湖斜屋面陶土女儿墙');
  regFacade(bbP,bbYb,bbYt,1,0,2.0,mats.glass,'临湖大弧形斜屋面玻璃幕墙');

  const atrP=[],atrB=[],atrYb=[],atrYt=[];
  for(let i=0;i<=20;i++){ const u=i/20, a=THREE.MathUtils.degToRad(-125+u*235); atrP.push([-0.5+8.8*Math.cos(a),-2.2+8.6*Math.sin(a)]); atrB.push([-0.5,-2.2]); atrYb.push(14.2); atrYt.push(17.6+1.9*Math.max(0,Math.sin(u*Math.PI))); }
  addWing(atrP,atrB,atrYb,atrYt,-1,0,'中央采光玻璃中庭');
  addMesh(new THREE.CylinderGeometry(7.2,7.2,1.8,28),mats.crown,'屋顶圆环鼓座',0.2,15.6,-2.8);
  addMesh(new THREE.CylinderGeometry(7.35,7.35,0.22,28),mats.mullion,'屋顶圆环金属压顶',0.2,16.56,-2.8);

  const spP=[],spB=[],spYb=[],spYt=[];
  for(let i=0;i<=24;i++){ const u=i/24, a=THREE.MathUtils.degToRad(50-u*255); spP.push([-0.2+6.2*Math.cos(a),-2.2+6.2*Math.sin(a)]); spB.push([-0.2+4.0*Math.cos(a),-2.2+4.0*Math.sin(a)]); spYb.push(15.5); spYt.push(16.6+Math.pow(u,1.15)*5.4); }
  addMesh(createStripSolid(spP,spB,spYb,spYt,0.16,0.16),mats.crown,'螺旋上升塔冠石材墙');
  const spCapO=[],spCapI=[];
  for(let i=0;i<=24;i++){ const u=i/24, a=THREE.MathUtils.degToRad(50-u*255); spCapO.push([-0.2+6.32*Math.cos(a),-2.2+6.32*Math.sin(a)]); spCapI.push([-0.2+3.88*Math.cos(a),-2.2+3.88*Math.sin(a)]); }
  addMesh(createStripSolid(spCapO,spCapI,spYt,spYt.map(y=>y+0.18),0.16,0.16),mats.mullion,'螺旋塔冠金属压顶');
  const pk=spP[spP.length-1], pkb=spB[spB.length-1];
  addBox(Math.min(pk[0],pkb[0])-0.15,Math.max(pk[0],pkb[0])+0.15,15.5,22.05,Math.min(pk[1],pkb[1])-0.15,Math.max(pk[1],pkb[1])+0.15,mats.crown,'螺旋塔冠收口墙');
  addMesh(new THREE.CylinderGeometry(0.05,0.11,2.0,8),mats.mullion,'顶冠避雷针塔尖',(pk[0]+pkb[0])*0.5,23.0,(pk[1]+pkb[1])*0.5);

  const dummy = new THREE.Object3D();
  const mkInst = (items, geo, mat, fn, info) => {
    if (!items.length) return;
    const im = new THREE.InstancedMesh(geo, mat, items.length); im.castShadow = true; im.receiveShadow = true;
    items.forEach((it, i) => { fn(it, dummy); dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix); });
    im.instanceMatrix.needsUpdate = true; if (info) im.userData = { info }; group.add(im);
  };
  mkInst(mullions, new THREE.BoxGeometry(0.13,1,0.24), mats.mullion, (it,d)=>{d.position.set(it.x,(it.y0+it.y1)*0.5,it.z);d.rotation.set(0,it.angleY,0);d.scale.set(1,Math.max(0.1,it.y1-it.y0),1);}, '<strong>【核心地标 LOD3】江安图书馆 · 幕墙立梃</strong>');
  mkInst(spandrels.filter(s=>s.isBand), new THREE.BoxGeometry(1,0.16,0.26), mats.spandrelBand, (it,d)=>{d.position.set(it.x,it.y,it.z);d.rotation.set(0,it.angleY,0);d.scale.set(it.len,1,1);}, '<strong>【核心地标 LOD3】江安图书馆 · 遮阳腰线</strong>');
  mkInst(spandrels.filter(s=>!s.isBand), new THREE.BoxGeometry(1,0.09,0.20), mats.mullion, (it,d)=>{d.position.set(it.x,it.y,it.z);d.rotation.set(0,it.angleY,0);d.scale.set(it.len,1,1);});
  mkInst(hoppers, new THREE.BoxGeometry(1,1,0.08), mats.hopperGlass, (it,d)=>{d.position.set(it.x,it.y,it.z);d.rotation.set(0,it.angleY,0);d.rotateX(THREE.MathUtils.degToRad(-12));d.scale.set(it.w,it.h,1);}, '<strong>【核心地标 LOD3】江安图书馆 · 上悬开启扇</strong>');
  mkInst(rPosts, new THREE.CylinderGeometry(0.035,0.035,1,6), mats.railing, (it,d)=>{d.position.set(it.x,(it.y0+it.y1)*0.5,it.z);d.rotation.set(0,0,0);d.scale.set(1,it.y1-it.y0,1);});
  mkInst(rBars, new THREE.BoxGeometry(1,0.05,0.05), mats.railing, (it,d)=>{d.position.set(it.x,it.y,it.z);d.rotation.set(0,it.angleY,0);d.scale.set(it.len,1,1);});
  return group;
}