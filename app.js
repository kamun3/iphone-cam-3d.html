// ===== Helpers =====
const qs = (s, r=document) => r.querySelector(s);
const qsa = (s, r=document) => [...r.querySelectorAll(s)];
const deviceList = qs('#deviceList');
const searchInput = qs('#search');
const deviceName = qs('#deviceName');
const deviceYear = qs('#deviceYear');
const lensBadge = qs('#lensBadge');
const chipBadge = qs('#chipBadge');
const colorPalette = qs('#colorPalette');
const modeTabs = qs('#modeTabs');
const presetView = qs('#presetView');
const viewer3d = qs('#viewer3d');

let state = { deviceId: DEVICES[DEVICES.length-1].id, modeKey: 'photo', color: null };

function lensLabel(n){
  if(n===1) return 'عدسة واحدة';
  if(n===2) return 'عدستان';
  return '٣ عدسات';
}

// ===== Sidebar list =====
function renderDeviceList(filter=''){
  deviceList.innerHTML = '';
  DEVICES.filter(d => d.name.toLowerCase().includes(filter.toLowerCase()))
    .forEach(d => {
      const btn = document.createElement('button');
      btn.className = 'device-btn' + (state.deviceId===d.id? ' active':'');
      btn.innerHTML = `<div>${d.name}</div><div class="small">${d.year} • ${lensLabel(d.lenses)}</div>`;
      btn.onclick = () => { state.deviceId = d.id; state.modeKey = 'photo'; state.color = d.colors?.[0] || '#0f1116'; renderAll(); };
      deviceList.appendChild(btn);
    });
}
searchInput.addEventListener('input', e => renderDeviceList(e.target.value));

// ===== Modes & Preset =====
function labelFor(k){
  const map = { hdr:'HDR', live:'Live Photo', exposure:'التعريض', lens:'العدسة', proRaw:'Apple ProRAW', proRes:'Apple ProRes', log:'Log',
    nightSeconds:'وضع الليل (ث)', iso:'ISO', fstop:'فتحة العدسة', resolution:'الدقة', fps:'الإطارات/ث', stabilization:'تثبيت' };
  return map[k] || k;
}
function renderModes(device){
  modeTabs.innerHTML='';
  const keys = Object.keys(device.modes);
  keys.forEach(k => {
    const tab = document.createElement('button');
    tab.className = 'tab' + (state.modeKey===k? ' active':'');
    tab.textContent = ({photo:'صورة', night:'ليلي', portrait:'بورتريه', macro:'ماكرو', video:'فيديو', cinematic:'Cinematic', action:'Action', slo:'Slo‑Mo'}[k] || k);
    tab.onclick = () => { state.modeKey = k; renderPreset(device); };
    modeTabs.appendChild(tab);
  });
}
function renderPreset(device){
  presetView.innerHTML='';
  const mode = device.modes[state.modeKey];
  if(!mode){ presetView.textContent='لا يوجد إعدادات لهذا الوضع.'; return;}

  if(mode.note){
    const row = document.createElement('div');
    row.className = 'kv'; row.innerHTML = `<span>ملاحظة</span><span>${mode.note}</span>`;
    presetView.appendChild(row);
    return;
  }

  Object.entries(mode).forEach(([k,v]) => {
    const row = document.createElement('div');
    row.className = 'kv';
    row.innerHTML = `<span>${labelFor(k)}</span><span>${typeof v==='boolean'?(v?'تشغيل':'إيقاف'):v}</span>`;
    presetView.appendChild(row);
  });
}

// ===== 3D Phone Builder =====
let three = { scene:null, renderer:null, camera:null, controls:null, phone:null };

function clear3D(){
  if(three.renderer){ three.renderer.dispose(); qs('#viewer3d').innerHTML=''; }
  three = { scene:null, renderer:null, camera:null, controls:null, phone:null };
}
function makeRoundedRectShape(w,h,r){
  const s = new THREE.Shape();
  const x = -w/2, y = -h/2;
  s.moveTo(x+r, y);
  s.lineTo(x+w-r, y); s.quadraticCurveTo(x+w, y, x+w, y+r);
  s.lineTo(x+w, y+h-r); s.quadraticCurveTo(x+w, y+h, x+w-r, y+h);
  s.lineTo(x+r, y+h); s.quadraticCurveTo(x, y+h, x, y+h-r);
  s.lineTo(x, y+r); s.quadraticCurveTo(x, y, x+r, y);
  return s;
}

function buildPhone3D(device, color){
  const scene = new THREE.Scene();
  scene.background = null;

  const camera = new THREE.PerspectiveCamera(40, viewer3d.clientWidth / viewer3d.clientHeight, 0.1, 1000);
  camera.position.set(0, 2.2, 7);

  const renderer = new THREE.WebGLRenderer({ antialias:true, alpha:true });
  renderer.setSize(viewer3d.clientWidth, viewer3d.clientHeight);
  viewer3d.appendChild(renderer.domElement);

  const controls = new THREE.OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true; controls.target.set(0, 0, 0);

  // Lights
  const amb = new THREE.AmbientLight(0xffffff, 0.6); scene.add(amb);
  const key = new THREE.DirectionalLight(0xffffff, 1.0); key.position.set(3, 5, 4); scene.add(key);
  const rim = new THREE.DirectionalLight(0xffffff, 0.6); rim.position.set(-4, 3, -5); scene.add(rim);

  const phone = new THREE.Group();

  // Body
  const bodyW=3.2, bodyH=6.4, thickness=0.24, radius=0.35;
  const bodyShape = makeRoundedRectShape(bodyW, bodyH, radius);
  const extrude = new THREE.ExtrudeGeometry(bodyShape, { depth: thickness, bevelEnabled: false });
  const shellMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(color || '#0f1116'), metalness: 0.6, roughness: 0.4 });
  const body = new THREE.Mesh(extrude, shellMat);
  body.position.z = -thickness/2;
  phone.add(body);

  // Screen glass (front)
  const glassGeo = new THREE.PlaneGeometry(bodyW*0.94, bodyH*0.94);
  const glassMat = new THREE.MeshPhysicalMaterial({ color: 0x111317, metalness: 0.1, roughness: 0.15, transmission: 0.0, clearcoat: 1, clearcoatRoughness: 0.2 });
  const glass = new THREE.Mesh(glassGeo, glassMat);
  glass.position.set(0, 0, thickness/2 + 0.02);
  phone.add(glass);

  // Camera island on back
  const islandGroup = new THREE.Group();
  const islandW = device.lenses===3? 1.7 : (device.lenses===2? 1.4 : 1.0);
  const islandH = device.lenses===3? 1.7 : (device.lenses===2? 1.8 : 1.0);
  const islandR = 0.18;
  const islandShape = makeRoundedRectShape(islandW, islandH, islandR);
  const islandGeo = new THREE.ExtrudeGeometry(islandShape, { depth: 0.16, bevelEnabled:false });
  const islandMat = new THREE.MeshStandardMaterial({ color: new THREE.Color('#1a1d23'), metalness:0.4, roughness:0.45 });
  const island = new THREE.Mesh(islandGeo, islandMat);
  island.position.set(bodyW/2 - islandW/2 - 0.3, bodyH/2 - islandH/2 - 0.5, -thickness);
  islandGroup.add(island);

  // Lenses (spheres)
  const lensMat = new THREE.MeshPhysicalMaterial({ color: 0x222833, metalness: 0.6, roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.15 });
  function addLens(x,y){
    const lens = new THREE.Mesh(new THREE.SphereGeometry(0.28, 32, 32), lensMat);
    lens.position.set(x,y,-thickness-0.02);
    islandGroup.add(lens);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.30, 0.03, 16, 50), new THREE.MeshStandardMaterial({color:0x3a4150, metalness:0.8, roughness:0.35}));
    ring.position.set(x,y,-thickness-0.02);
    ring.rotation.x = Math.PI/2;
    islandGroup.add(ring);
  }

  if(device.lenses===1){
    addLens(island.position.x, island.position.y);
  } else if(device.lenses===2){
    if(device.layout==='dual-vert'){
      addLens(island.position.x, island.position.y+0.32);
      addLens(island.position.x, island.position.y-0.32);
    } else { // diagonal
      addLens(island.position.x-0.32, island.position.y+0.32);
      addLens(island.position.x+0.32, island.position.y-0.32);
    }
  } else { // triple
    addLens(island.position.x-0.35, island.position.y+0.35);
    addLens(island.position.x+0.35, island.position.y+0.35);
    addLens(island.position.x-0.0, island.position.y-0.35);
  }

  phone.add(islandGroup);

  // Slight rotation for hero view
  phone.rotation.x = -0.15; phone.rotation.y = 0.45;
  scene.add(phone);

  // Ground shadow (fake)
  const plane = new THREE.Mesh(new THREE.CircleGeometry(5, 64),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent:true, opacity: 0.22 }));
  plane.rotation.x = -Math.PI/2; plane.position.y = -3.4; plane.position.z = -0.5;
  scene.add(plane);

  function onResize(){
    const w = viewer3d.clientWidth, h = viewer3d.clientHeight;
    camera.aspect = w/h; camera.updateProjectionMatrix(); renderer.setSize(w,h);
  }
  window.addEventListener('resize', onResize);

  function animate(){
    controls.update();
    renderer.render(scene, camera);
    requestAnimationFrame(animate);
  }
  animate();

  three = { scene, renderer, camera, controls, phone };
}

function render3D(device){
  clear3D();
  // prefer picked color or first device color
  const color = state.color || device.colors?.[0] || '#0f1116';
  buildPhone3D(device, color);
}

// ===== Color Palette =====
function renderColors(device){
  colorPalette.innerHTML='';
  const colors = device.colors?.length? device.colors : ['#0f1116','#e6ebf3','#b39d8e'];
  colors.forEach(c => {
    const sw = document.createElement('button');
    sw.className = 'swatch' + ((state.color===c)? ' active':'');
    sw.style.background = c;
    sw.title = c;
    sw.onclick = () => { state.color = c; render3D(device); qsa('.swatch').forEach(x=>x.classList.remove('active')); sw.classList.add('active'); };
    colorPalette.appendChild(sw);
  });
}

// ===== Main render =====
function renderAll(){
  renderDeviceList(searchInput.value || '');
  const device = DEVICES.find(d => d.id === state.deviceId) || DEVICES[0];
  deviceName.textContent = device.name;
  deviceYear.textContent = device.year;
  lensBadge.textContent = lensLabel(device.lenses);
  chipBadge.textContent = device.layout==='triple' ? 'Pro-Class' : (device.lenses===2? 'Dual':'Single');

  renderColors(device);
  renderModes(device);
  renderPreset(device);
  render3D(device);
}

// initial
renderAll();
