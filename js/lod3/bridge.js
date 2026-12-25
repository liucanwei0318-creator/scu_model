const LONG_BRIDGE_CONFIG = {
  id: "S5",
  name: "长桥 (Long Bridge)",
  start: [-95.0, -55.0],
  end: [42.0, -202.0],
  deckTrimEndU: 187.5,
  railTrimEndU: 186.68,
  totalWidth: 12.0,
  deckWidth: 4.8,
  slotWidth: 2.4,
  lightWells: [[0.025,0.165],[0.195,0.340],[0.370,0.505],[0.695,0.810],[0.835,0.905]],
  crossBridges: [[0.165,0.195],[0.340,0.370],[0.665,0.695],[0.810,0.835]],
  islandSpan: [0.505,0.665],
  waterY: -0.5,
  bankY: 0.22,
  camberPeak: 0.30
};

function buildLongBridgeLOD2(bridgeConfig) {
  const group = new THREE.Group(); group.name = "LongBridge_LOD2_LOD3";
  const sx = bridgeConfig.start[0], sz = bridgeConfig.start[1], ex = bridgeConfig.end[0], ez = bridgeConfig.end[1];
  const dx = ex - sx, dz = ez - sz, L = Math.hypot(dx, dz);
  const uDeckEnd = bridgeConfig.deckTrimEndU || L, uRailEnd = bridgeConfig.railTrimEndU || uDeckEnd;
  group.position.set(sx, 0, sz); group.rotation.y = Math.atan2(-dz, dx);

  const bankY = bridgeConfig.bankY ?? 0.22, camber = bridgeConfig.camberPeak ?? 0.30, waterY = bridgeConfig.waterY ?? -0.5;
  const deckY = u => bankY + camber * Math.sin(Math.min(1, Math.max(0, u / uDeckEnd)) * Math.PI);

  const pbrDeck = window.SCU_PBR ? window.SCU_PBR.getPBRSet("stone_walkway", 2, 2) : null;
  const pbrConc = window.SCU_PBR ? window.SCU_PBR.getPBRSet("arch_concrete", 2, 2) : null;

  const mats = {
    deck: new THREE.MeshStandardMaterial(pbrDeck ? { map: pbrDeck.map, normalMap: pbrDeck.normalMap, normalScale: new THREE.Vector2(0.88, 0.88), roughnessMap: pbrDeck.roughnessMap, aoMap: pbrDeck.aoMap, aoMapIntensity: 0.50, color: 0xbcb8b0, roughness: 1.0, metalness: 0.04, envMapIntensity: 1.22 } : { map: makeGridTex('#b8b4ac','rgba(72,68,62,0.34)',8,8,10,256,'#aea9a0'), roughness: 0.84, metalness: 0.04 }),
    girder: new THREE.MeshStandardMaterial(pbrConc ? { map: pbrConc.map, normalMap: pbrConc.normalMap, normalScale: new THREE.Vector2(0.80, 0.80), roughnessMap: pbrConc.roughnessMap, aoMap: pbrConc.aoMap, aoMapIntensity: 0.50, color: 0x948e86, roughness: 1.0, metalness: 0.06, envMapIntensity: 1.22 } : { color: 0x86817a, roughness: 0.82, metalness: 0.06 }),
    curb: new THREE.MeshStandardMaterial(pbrConc ? { map: pbrConc.map, normalMap: pbrConc.normalMap, normalScale: new THREE.Vector2(0.75, 0.75), roughnessMap: pbrConc.roughnessMap, aoMap: pbrConc.aoMap, aoMapIntensity: 0.50, color: 0x8c877f, roughness: 1.0, metalness: 0.05, envMapIntensity: 1.20 } : { color: 0x7c7870, roughness: 0.82, metalness: 0.05 }),
    pier: new THREE.MeshStandardMaterial(pbrConc ? { map: pbrConc.map, normalMap: pbrConc.normalMap, normalScale: new THREE.Vector2(0.90, 0.90), roughnessMap: pbrConc.roughnessMap, aoMap: pbrConc.aoMap, aoMapIntensity: 0.55, color: 0x7d7870, roughness: 1.0, metalness: 0.04, envMapIntensity: 1.20 } : { color: 0x6c6860, roughness: 0.88, metalness: 0.04 }),
    pierCollar: new THREE.MeshStandardMaterial(pbrConc ? { map: pbrConc.map, normalMap: pbrConc.normalMap, normalScale: new THREE.Vector2(0.95, 0.95), roughnessMap: pbrConc.roughnessMap, aoMap: pbrConc.aoMap, aoMapIntensity: 0.55, color: 0x5c5852, roughness: 1.0, metalness: 0.05, envMapIntensity: 1.18 } : { color: 0x494540, roughness: 0.88, metalness: 0.05 }),
    railMetal: new THREE.MeshStandardMaterial({ color: 0xaab0b4, roughness: 0.34, metalness: 0.72 }),
    lampPole: new THREE.MeshStandardMaterial({ color: 0x9ea4a9, roughness: 0.36, metalness: 0.74 }),
    lampHead: new THREE.MeshStandardMaterial({ color: 0x353b42, roughness: 0.40, metalness: 0.74 }),
    lampGlow: new THREE.MeshStandardMaterial({ color: 0xffd896, emissive: 0xff981c, emissiveIntensity: 0.08, roughness: 0.24 }),
    islandSoil: new THREE.MeshStandardMaterial({ color: 0x4b633c, roughness: 0.92 }),
    islandShore: new THREE.MeshStandardMaterial({ color: 0x5c7246, roughness: 0.94 }),
    willowLeaf: new THREE.MeshStandardMaterial({ color: 0x4d6b41, roughness: 0.86 }),
    bambooLeaf: new THREE.MeshStandardMaterial({ color: 0x46633c, roughness: 0.84 }),
    shrubLeaf: new THREE.MeshStandardMaterial({ color: 0x35502d, roughness: 0.88 }),
    trunk: new THREE.MeshStandardMaterial({ color: 0x524234, roughness: 0.9 })
  };
  mats.lampGlow.userData.isLampGlobe = true;
  const bInfo = `<strong>【核心地标 LOD3】${bridgeConfig.name}</strong><br>起点: (${sx},${sz}) → 接驳青春广场外缘 u=${uRailEnd.toFixed(1)} | 5 天井 + 中段绿岛 + 水下墩柱 + 路灯`;
  const addBM = (geo, mat, lbl, x, y, z) => {
    const m = new THREE.Mesh(geo, mat); if (x!==undefined) m.position.set(x,y,z);
    m.castShadow = true; m.receiveShadow = true; m.userData = { info: lbl ? `${bInfo}<br>子构件: ${lbl}` : bInfo };
    group.add(m); return m;
  };
  const camSlab = (u0, u1, v0, v1, thk, segU, tileS) => {
    const uLen=u1-u0, vLen=v1-v0, geo=new THREE.BoxGeometry(uLen,thk,vLen,segU||1,1,1);
    const pos=geo.attributes.position, uv=geo.attributes.uv, nm=geo.attributes.normal, um=(u0+u1)*0.5, vm=(v0+v1)*0.5;
    for(let i=0;i<pos.count;i++){
      const u=um+pos.getX(i); pos.setXYZ(i,u,pos.getY(i)-thk*0.5+deckY(u),vm+pos.getZ(i));
      if(tileS){ if(Math.abs(nm.getY(i))>0.5) uv.setXY(i,uv.getX(i)*uLen*tileS,uv.getY(i)*vLen*tileS); else uv.setXY(i,uv.getX(i)*uLen*0.15,uv.getY(i)*thk*0.5); }
    }
    pos.needsUpdate=true; uv.needsUpdate=true; geo.computeVertexNormals(); return geo;
  };

  const hTot = bridgeConfig.totalWidth * 0.5, hSlt = bridgeConfig.slotWidth * 0.5;
  addBM(camSlab(0,uDeckEnd,-hTot,-hSlt,0.36,36,0.34), mats.deck, '西幅主桥面');
  addBM(camSlab(0,uDeckEnd, hSlt, hTot,0.36,36,0.34), mats.deck, '东幅主桥面');
  // Edge girders positioned strictly outside the deck slab (zero Z-fighting) with crisp overhang lip
  addBM(camSlab(0,uDeckEnd,-hTot-0.22,-hTot-0.01,0.46,36,0), mats.girder, '西侧边梁');
  addBM(camSlab(0,uDeckEnd, hTot+0.01, hTot+0.22,0.46,36,0), mats.girder, '东侧边梁');
  addBM(camSlab(0,0.025*L,-hSlt,hSlt,0.36,3,0.34), mats.deck, '图书馆侧桥台');
  addBM(camSlab(0.905*L,uDeckEnd,-hSlt,hSlt,0.36,4,0.34), mats.deck, '青春广场侧接驳板');
  bridgeConfig.crossBridges.forEach(([t0,t1],i) => addBM(camSlab(t0*L,t1*L,-hSlt,hSlt,0.34,2,0.34), mats.deck, `横向连廊 #${i+1}`));

  // Solid shore abutment headwalls at both ends extending deep below waterline
  addBM(new THREE.BoxGeometry(1.6, bankY - waterY + 1.15, bridgeConfig.totalWidth + 0.6), mats.pierCollar, '起点端头桥台承台', 0.4, (bankY + waterY - 1.15) * 0.5, 0);
  addBM(new THREE.BoxGeometry(1.6, bankY - waterY + 1.15, bridgeConfig.totalWidth + 0.6), mats.pierCollar, '终点端头桥台承台', uDeckEnd - 0.4, (bankY + waterY - 1.15) * 0.5, 0);

  const islU0=bridgeConfig.islandSpan[0]*L, islU1=bridgeConfig.islandSpan[1]*L, islUM=(islU0+islU1)*0.5;
  addBM(new THREE.BoxGeometry(islU1-islU0,0.62,bridgeConfig.slotWidth-0.12), mats.curb, '中段绿岛花池', islUM, deckY(islUM)-0.10, 0);
  addBM(new THREE.BoxGeometry(islU1-islU0-0.5,0.25,bridgeConfig.slotWidth-0.55), mats.islandSoil, '中段绿岛种植土', islUM, deckY(islUM)+0.16, 0);
  addBM(new THREE.BoxGeometry(islU1-islU0+0.08,0.10,0.20), mats.pier, '绿岛花池北压顶', islUM, deckY(islUM)+0.24, -(hSlt-0.08));
  addBM(new THREE.BoxGeometry(islU1-islU0+0.08,0.10,0.20), mats.pier, '绿岛花池南压顶', islUM, deckY(islUM)+0.24, (hSlt-0.08));

  const lakeIsl = (rx, rz, h) => {
    const sh = new THREE.Shape();
    for(let i=0;i<=22;i++){ const a=(i/22)*Math.PI*2, w=1+0.14*Math.sin(a*3+0.7)+0.08*Math.cos(a*5); i===0?sh.moveTo(Math.cos(a)*rx*w,Math.sin(a)*rz*w):sh.lineTo(Math.cos(a)*rx*w,Math.sin(a)*rz*w); }
    const g=new THREE.ExtrudeGeometry(sh,{depth:h+0.75,bevelEnabled:true,bevelThickness:0.22,bevelSize:0.45,bevelSegments:2}); g.rotateX(-Math.PI/2); return g;
  };
  addBM(lakeIsl(19.5,6.2,0.28), mats.islandShore, '西侧湖心生态岛', 0.62*L, waterY-0.65, -10.8);
  addBM(lakeIsl(16.5,7.6,0.32), mats.islandShore, '东侧生态绿洲', 0.58*L, waterY-0.65, 13.6);
  addBM(lakeIsl(11.0,6.8,0.24), mats.islandShore, '湖心浅滩绿岛', 0.34*L, waterY-0.65, 31.5);

  const trees = [
    {u:islU0+3,y:deckY(islUM)+0.22,v:-0.35,r:0.95,h:1.5,t:'s'},{u:islU0+6.5,y:deckY(islUM)+0.22,v:0.3,r:1.15,h:2.6,t:'b'},
    {u:islU0+10.5,y:deckY(islUM)+0.22,v:-0.2,r:1.25,h:3.1,t:'b'},{u:islU0+14.5,y:deckY(islUM)+0.22,v:0.25,r:1.1,h:2.3,t:'s'},
    {u:islU0+18.5,y:deckY(islUM)+0.22,v:-0.15,r:1.35,h:3.4,t:'w'},{u:islU0+23,y:deckY(islUM)+0.22,v:0.2,r:1.2,h:2.8,t:'b'},
    {u:islU0+27.5,y:deckY(islUM)+0.22,v:-0.25,r:1.0,h:1.7,t:'s'},{u:0.65*L,y:0.18,v:-8.6,r:2.4,h:5.4,t:'w'},
    {u:0.61*L,y:0.18,v:-11.4,r:2.1,h:4.8,t:'w'},{u:0.56*L,y:0.18,v:-9.8,r:1.8,h:3.5,t:'s'},{u:0.68*L,y:0.18,v:-12,r:1.7,h:3.2,t:'b'},
    {u:0.54*L,y:0.2,v:9.8,r:2.0,h:4.0,t:'b'},{u:0.59*L,y:0.2,v:12.2,r:2.2,h:4.6,t:'w'},{u:0.63*L,y:0.2,v:15,r:1.9,h:3.8,t:'b'},
    {u:0.51*L,y:0.2,v:13.8,r:1.5,h:2.6,t:'s'},{u:0.66*L,y:0.2,v:11,r:1.6,h:2.8,t:'s'}
  ];
  const dummy = new THREE.Object3D();
  const trk = trees.filter(x=>x.t!=='s'), wlw = trees.filter(x=>x.t==='w'), bmb = trees.filter(x=>x.t==='b'), shb = trees.filter(x=>x.t==='s');
  const addIm = (arr, geo, mat, fn, info) => {
    if(!arr.length) return;
    const im = new THREE.InstancedMesh(geo, mat, arr.length); im.castShadow=true; im.receiveShadow=true;
    arr.forEach((it,i)=>{fn(it,dummy,i);dummy.updateMatrix();im.setMatrixAt(i,dummy.matrix);});
    im.instanceMatrix.needsUpdate=true; if(info) im.userData={info}; group.add(im);
  };
  addIm(trk, new THREE.CylinderGeometry(0.12,0.22,1,6), mats.trunk, (t,d)=>{d.position.set(t.u,t.y+t.h*0.24,t.v);d.rotation.set(0,0,0);d.scale.set(1,t.h*0.48,1);});
  if(wlw.length){ const wi=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1,1),mats.willowLeaf,wlw.length*2); wi.castShadow=true; wi.receiveShadow=true; wlw.forEach((t,i)=>{dummy.position.set(t.u,t.y+t.h*0.68,t.v);dummy.rotation.set(0.1,i*1.1,0);dummy.scale.set(t.r,t.r*0.95,t.r);dummy.updateMatrix();wi.setMatrixAt(i*2,dummy.matrix);dummy.position.set(t.u+0.4,t.y+t.h*0.5,t.v-0.35);dummy.scale.set(t.r*0.85,t.r*1.1,t.r*0.85);dummy.updateMatrix();wi.setMatrixAt(i*2+1,dummy.matrix);}); wi.instanceMatrix.needsUpdate=true; group.add(wi); }
  addIm(bmb, new THREE.DodecahedronGeometry(1,0), mats.bambooLeaf, (t,d,i)=>{d.position.set(t.u,t.y+t.h*0.62,t.v);d.rotation.set(0,i*0.8,0);d.scale.set(t.r*0.95,t.h*0.52,t.r*0.95);});
  addIm(shb, new THREE.DodecahedronGeometry(1,0), mats.shrubLeaf, (t,d,i)=>{d.position.set(t.u,t.y+t.h*0.38,t.v);d.rotation.set(0,i*1.4,0);d.scale.set(t.r,t.h*0.45,t.r);});

  const pCols=[], pCaps=[], pFoot=waterY-0.95;
  for(let u=7;u<=uRailEnd-4;u+=9.8){
    const sy=deckY(u)-0.30, hc=sy-pFoot;
    [-5.1,-2.1,2.1,5.1].forEach(v=>pCols.push({u,v,ym:pFoot+hc*0.5,h:hc}));
    pCaps.push({u,v:-3.6,y:sy-0.14},{u,v:3.6,y:sy-0.14});
  }
  addIm(pCols, new THREE.BoxGeometry(0.62,1,0.55), mats.pier, (p,d)=>{d.position.set(p.u,p.ym,p.v);d.rotation.set(0,0,0);d.scale.set(1,p.h,1);}, `${bInfo}<br>子构件: 水下矩形桥墩 (${pCols.length} 柱)`);
  addIm(pCols, new THREE.BoxGeometry(0.84,0.30,0.78), mats.pierCollar, (p,d)=>{d.position.set(p.u,waterY+0.02,p.v);d.rotation.set(0,0,0);d.scale.set(1,1,1);});
  addIm(pCaps, new THREE.BoxGeometry(0.76,0.28,4.1), mats.pier, (c,d)=>{d.position.set(c.u,c.y,c.v);d.rotation.set(0,0,0);d.scale.set(1,1,1);});

  const rPosts=[], rBars=[];
  const addSpan=(uA,vA,uB,vB)=>{
    const len=Math.hypot(uB-uA,vB-vA), ang=Math.atan2(-(vB-vA),uB-uA), segs=Math.max(1,Math.round(len/1.8));
    for(let i=0;i<=segs;i++){
      const t=i/segs, u=uA+(uB-uA)*t, v=vA+(vB-vA)*t;
      if(i<segs){
        const uN=uA+(uB-uA)*((i+1)/segs), vN=vA+(vB-vA)*((i+1)/segs), sl=Math.hypot(uN-u,vN-v), ym=(deckY(u)+deckY(uN))*0.5, um=(u+uN)*0.5, vm=(v+vN)*0.5;
        rBars.push({u:um,y:ym+0.08,v:vm,len:sl+0.03,ang,c:1},{u:um,y:ym+0.30,v:vm,len:sl+0.03,ang,c:0},{u:um,y:ym+0.48,v:vm,len:sl+0.03,ang,c:0},{u:um,y:ym+0.66,v:vm,len:sl+0.03,ang,c:0});
      }
      rPosts.push({u,y:deckY(u),v});
    }
  };
  addSpan(0.5,-hTot+0.12,uRailEnd,-hTot+0.12); addSpan(0.5,hTot-0.12,uRailEnd,hTot-0.12);
  bridgeConfig.lightWells.forEach(([t0,t1])=>{ const u0=t0*L,u1=t1*L; addSpan(u0,-hSlt-0.08,u1,-hSlt-0.08); addSpan(u0,hSlt+0.08,u1,hSlt+0.08); addSpan(u0,-hSlt-0.08,u0,hSlt+0.08); addSpan(u1,-hSlt-0.08,u1,hSlt+0.08); });
  addSpan(islU0,-hSlt-0.08,islU1,-hSlt-0.08); addSpan(islU0,hSlt+0.08,islU1,hSlt+0.08);

  addIm(rPosts, new THREE.BoxGeometry(0.08,0.70,0.08), mats.railMetal, (p,d)=>{d.position.set(p.u,p.y+0.35,p.v);d.rotation.set(0,0,0);d.scale.set(1,1,1);}, `${bInfo}<br>子构件: 四向混合护栏`);
  addIm(rBars.filter(b=>b.c), new THREE.BoxGeometry(1,0.16,0.16), mats.curb, (b,d)=>{d.position.set(b.u,b.y,b.v);d.rotation.set(0,b.ang,0);d.scale.set(b.len,1,1);});
  addIm(rBars.filter(b=>!b.c), new THREE.BoxGeometry(1,0.045,0.045), mats.railMetal, (b,d)=>{d.position.set(b.u,b.y,b.v);d.rotation.set(0,b.ang,0);d.scale.set(b.len,1,1);});

  const lamps=[]; for(let u=6;u<=uRailEnd-4;u+=12.4){ lamps.push({u,y:deckY(u),v:-hTot+0.22,dir:1},{u,y:deckY(u),v:hTot-0.22,dir:-1}); }
  addIm(lamps, new THREE.CylinderGeometry(0.10,0.14,0.22,8), mats.lampHead, (l,d)=>{d.position.set(l.u,l.y+0.11,l.v);d.rotation.set(0,0,0);d.scale.set(1,1,1);});
  addIm(lamps, new THREE.CylinderGeometry(0.05,0.08,3.1,8), mats.lampPole, (l,d)=>{d.position.set(l.u,l.y+1.55,l.v);d.rotation.set(0,0,0);d.scale.set(1,1,1);}, `${bInfo}<br>子构件: 对称单臂路灯 (${lamps.length} 盏)`);
  addIm(lamps, new THREE.BoxGeometry(0.06,0.06,0.95), mats.lampPole, (l,d)=>{d.position.set(l.u,l.y+3.05,l.v+l.dir*0.42);d.rotation.set(l.dir*-0.18,0,0);d.scale.set(1,1,1);});
  addIm(lamps, new THREE.BoxGeometry(0.24,0.09,0.46), mats.lampHead, (l,d)=>{d.position.set(l.u,l.y+3.17,l.v+l.dir*0.82);d.rotation.set(0,0,0);d.scale.set(1,1,1);});
  addIm(lamps, new THREE.BoxGeometry(0.18,0.06,0.36), mats.lampGlow, (l,d)=>{d.position.set(l.u,l.y+3.10,l.v+l.dir*0.82);d.rotation.set(0,0,0);d.scale.set(1,1,1);});
  return group;
}