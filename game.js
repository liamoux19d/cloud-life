// --- UI ---
const overlay = document.getElementById('overlay');
const playBtn = document.getElementById('playBtn');
const crosshair = document.getElementById('crosshair');
const zoneLabel = document.getElementById('zoneLabel');
const ageLabel = document.getElementById('ageLabel');
const stageLabel = document.getElementById('stageLabel');
const moneyLabel = document.getElementById('moneyLabel');
const xpLabel = document.getElementById('xpLabel');
const energyText = document.getElementById('energyText');
const energyBar = document.getElementById('energyBar');
const upgradeBtn = document.getElementById('upgradeBtn');
const toastEl = document.getElementById('toast');
const hotbarEl = document.getElementById('hotbar');
const promptText = document.getElementById('promptText');
const dayClock = document.getElementById('dayClock');
const guideTitle = document.getElementById('guideTitle');
const guideBody = document.getElementById('guideBody');

// --- Paliers & matériaux ---
const tiers = [
  { name: 'Enfance', age: 10, cost: 220, plansReq: 3, ticket: 10 },
  { name: 'Étudiant', age: 20, cost: 550, plansReq: 8, ticket: 25 },
  { name: 'Carrière', age: 35, cost: 1100, plansReq: 15, ticket: 45 },
  { name: 'Famille', age: 50, cost: 2200, plansReq: 25, ticket: 70 },
  { name: 'Sagesse', age: 75, cost: 0, plansReq: 0, ticket: 100 }
];

// --- Générateur de textures procédurales (zéro image externe) ---
function makeTexture(drawFn) {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const g = c.getContext('2d');
  drawFn(g);
  const tex = new THREE.CanvasTexture(c);
  tex.magFilter = THREE.NearestFilter; // rendu net façon voxel stylisé
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

const texWood = makeTexture((g) => {
  g.fillStyle = '#92400e'; g.fillRect(0, 0, 64, 64);
  for (let y = 0; y < 64; y += 8) {
    g.fillStyle = y % 16 === 0 ? '#78350f' : '#a16207';
    g.fillRect(0, y, 64, 3);
  }
  g.fillStyle = 'rgba(0,0,0,0.18)'; g.fillRect(0, 30, 64, 2);
});

const texStone = makeTexture((g) => {
  g.fillStyle = '#64748b'; g.fillRect(0, 0, 64, 64);
  for (let i = 0; i < 45; i++) {
    g.fillStyle = i % 2 === 0 ? '#475569' : '#94a3b8';
    g.fillRect((i * 19) % 60, (i * 23) % 60, 6, 4);
  }
});

const texBrick = makeTexture((g) => {
  g.fillStyle = '#e2e8f0'; g.fillRect(0, 0, 64, 64); // joints
  g.fillStyle = '#b91c1c';
  for (let row = 0; row < 4; row++) {
    const off = (row % 2) * 16;
    for (let col = -1; col < 3; col++) {
      g.fillStyle = (row + col) % 2 === 0 ? '#b91c1c' : '#991b1b';
      g.fillRect(col * 32 + off + 2, row * 16 + 2, 28, 12);
    }
  }
});

const texGlass = makeTexture((g) => {
  g.fillStyle = '#7dd3fc'; g.fillRect(0, 0, 64, 64);
  g.strokeStyle = '#e0f2fe'; g.lineWidth = 4; g.strokeRect(2, 2, 60, 60);
  g.strokeStyle = 'rgba(255,255,255,0.75)'; g.lineWidth = 5;
  g.beginPath(); g.moveTo(10, 52); g.lineTo(52, 10); g.stroke();
});

const texCloud = makeTexture((g) => {
  g.fillStyle = '#f8fafc'; g.fillRect(0, 0, 64, 64);
  for (let i = 0; i < 18; i++) {
    g.fillStyle = 'rgba(226, 232, 240, 0.55)';
    g.fillRect((i * 17) % 58, (i * 13) % 58, 10, 6);
  }
});

const materials = {
  wood: { map: texWood, cost: 2, pay: 5 },
  stone: { map: texStone, cost: 3, pay: 7 },
  brick: { map: texBrick, cost: 4, pay: 10 },
  glass: { map: texGlass, cost: 5, pay: 12, transparent: true }
};

let zone = 'sky';
let money = 45;
let plansDone = 0;
let energy = 100;
let tier = 0;
let day = 1;
let minutes = 8 * 60;
let selectedMat = 'wood';
let toastTimer = 0;

// --- Three.js Setup avec vraies ombres ---
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x60a5fa);
scene.fog = new THREE.FogExp2(0x93c5fd, 0.015);

const camera = new THREE.PerspectiveCamera(72, window.innerWidth / window.innerHeight, 0.1, 220);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;
document.body.appendChild(renderer.domElement);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// Lumières (ciel chaud + soleil avec ombres douces)
const hemi = new THREE.HemisphereLight(0xe0f2fe, 0x94a3b8, 0.75);
scene.add(hemi);

const sun = new THREE.DirectionalLight(0xfff7ed, 1.15);
sun.position.set(20, 38, 18);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
sun.shadow.camera.near = 5;
sun.shadow.camera.far = 90;
const d = 24;
sun.shadow.camera.left = -d;
sun.shadow.camera.right = d;
sun.shadow.camera.top = d;
sun.shadow.camera.bottom = -d;
scene.add(sun);

const skyWorld = new THREE.Group();
const buildWorld = new THREE.Group();
buildWorld.visible = false;
scene.add(skyWorld);
scene.add(buildWorld);

function addBox(parent, w, h, d, x, y, z, color, opts = {}) {
  const mat = new THREE.MeshStandardMaterial({
    color: opts.map ? 0xffffff : color,
    map: opts.map || null,
    roughness: opts.roughness ?? 0.8,
    metalness: opts.metalness ?? 0.05,
    transparent: !!opts.transparent,
    opacity: opts.opacity ?? 1,
    emissive: opts.emissive ?? 0x000000,
    emissiveIntensity: opts.emissiveIntensity ?? 0
  });
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  mesh.position.set(x, y, z);
  mesh.castShadow = opts.castShadow !== false;
  mesh.receiveShadow = opts.receiveShadow !== false;
  parent.add(mesh);
  return mesh;
}

// --- Monde 1 : Village des Nuages stylisé ---
addBox(skyWorld, 34, 2, 34, 0, -1, 0, 0xffffff, { map: texCloud, castShadow: false });
addBox(skyWorld, 28, 2.2, 28, 0, -3, 0, 0xe2e8f0, { castShadow: false });
addBox(skyWorld, 18, 2, 18, 0, -4.8, 0, 0xcbd5e1, { castShadow: false });

// Nuages moelleux autour du village
for (let i = 0; i < 16; i++) {
  const ang = (i / 16) * Math.PI * 2;
  const dist = 25 + (i % 3) * 8;
  const y = -2 + (i % 4) * 1.5;
  addBox(skyWorld, 7 + (i % 3) * 2, 2, 5 + (i % 2) * 3, Math.cos(ang) * dist, y, Math.sin(ang) * dist, 0xffffff, { castShadow: false });
  addBox(skyWorld, 4, 1.4, 3, Math.cos(ang) * dist + 1.5, y + 1.4, Math.sin(ang) * dist, 0xf8fafc, { castShadow: false });
}

// Chemin de dalles vers le portail
for (let i = -2; i <= 10; i += 2) {
  addBox(skyWorld, 1.6, 0.12, 1.6, i, 0.04, i * 0.8 + 1, 0xdbeafe, { castShadow: false });
}

// Maisons détaillées
function addHouse(x, z, wallColor, roofColor) {
  addBox(skyWorld, 5.4, 0.4, 5.4, x, 0.2, z, 0x64748b, { map: texStone }); // fondation
  addBox(skyWorld, 5, 3.2, 5, x, 2.0, z, wallColor);
  const roof = new THREE.Mesh(
    new THREE.ConeGeometry(4.4, 2.5, 4),
    new THREE.MeshStandardMaterial({ color: roofColor, roughness: 0.7 })
  );
  roof.position.set(x, 4.85, z);
  roof.rotation.y = Math.PI / 4;
  roof.castShadow = true;
  skyWorld.add(roof);
  // Cheminée
  addBox(skyWorld, 0.7, 1.8, 0.7, x + 1.4, 5.2, z - 0.8, 0x991b1b, { map: texBrick });
  // Porte & fenêtres lumineuses
  addBox(skyWorld, 1.1, 1.9, 0.2, x, 1.3, z + 2.52, 0x78350f, { map: texWood });
  addBox(skyWorld, 1.0, 1.0, 0.2, x - 1.5, 2.2, z + 2.52, 0xfef08a, { emissive: 0xfacc15, emissiveIntensity: 0.55 });
  addBox(skyWorld, 1.0, 1.0, 0.2, x + 1.5, 2.2, z + 2.52, 0xfef08a, { emissive: 0xfacc15, emissiveIntensity: 0.55 });
}
addHouse(-8, -7, 0xfef3c7, 0xdc2626);
addHouse(7, -8, 0xdbeafe, 0x2563eb);
addHouse(-9, 8, 0xdcfce7, 0x16a34a);

// Arbres stylisés
function addTree(x, z) {
  addBox(skyWorld, 0.7, 2.4, 0.7, x, 1.2, z, 0x78350f, { map: texWood });
  addBox(skyWorld, 2.8, 1.4, 2.8, x, 2.8, z, 0x16a34a);
  addBox(skyWorld, 2.0, 1.3, 2.0, x, 4.0, z, 0x22c55e);
  addBox(skyWorld, 1.1, 0.9, 1.1, x, 4.9, z, 0x4ade80);
}
addTree(0, -10);
addTree(-3, 9);
addTree(11, 2);
addTree(2, -12);

// Lampadaires
function addLamp(x, z) {
  addBox(skyWorld, 0.2, 3.2, 0.2, x, 1.6, z, 0x334155);
  addBox(skyWorld, 0.55, 0.55, 0.55, x, 3.3, z, 0xfef08a, { emissive: 0xfde047, emissiveIntensity: 0.9 });
}
addLamp(3, 4);
addLamp(8, 8);
addLamp(-4, -3);

// Pièces d'or rotatives dans le village
const coins = [];
function spawnCoins() {
  for (const c of coins) skyWorld.remove(c.mesh);
  coins.length = 0;
  const spots = [[-2, 3], [4, 2], [2, -4], [-5, 4], [7, 5]];
  for (const [x, z] of spots) {
    const mesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 0.45, 0.16, 18),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xca8a04, emissiveIntensity: 0.55, metalness: 0.6, roughness: 0.25 })
    );
    mesh.rotation.x = Math.PI / 2;
    mesh.position.set(x, 1.1, z);
    mesh.castShadow = true;
    skyWorld.add(mesh);
    coins.push({ mesh, x, z, active: true });
  }
}
spawnCoins();

// Portail de descente animé
const skyPortalFrame = new THREE.Group();
skyPortalFrame.position.set(11, 0, 10);
addBox(skyPortalFrame, 0.5, 4.6, 0.6, -1.7, 2.3, 0, 0x1e293b);
addBox(skyPortalFrame, 0.5, 4.6, 0.6, 1.7, 2.3, 0, 0x1e293b);
addBox(skyPortalFrame, 3.9, 0.5, 0.6, 0, 4.6, 0, 0x1e293b);
const skyPortalCore = addBox(skyPortalFrame, 2.9, 4.2, 0.25, 0, 2.1, 0, 0x38bdf8, {
  transparent: true, opacity: 0.78, emissive: 0x0284c7, emissiveIntensity: 0.9, castShadow: false
});
skyWorld.add(skyPortalFrame);

// Habitants 3D
const npcs = [];
function createNpc(x, z, scale, shirtColor, speed) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(0.75 * scale, 1.15 * scale, 0.45 * scale),
    new THREE.MeshStandardMaterial({ color: shirtColor, roughness: 0.7 })
  );
  body.position.y = 0.6 * scale;
  body.castShadow = true;
  const head = new THREE.Mesh(
    new THREE.BoxGeometry(0.55 * scale, 0.55 * scale, 0.55 * scale),
    new THREE.MeshStandardMaterial({ color: 0xfde68a, roughness: 0.6 })
  );
  head.position.y = 1.45 * scale;
  head.castShadow = true;
  g.add(body, head);
  g.position.set(x, 0, z);
  skyWorld.add(g);
  npcs.push({ group: g, baseZ: z, dir: 1, speed, range: 4 + Math.random() * 4 });
}
createNpc(-3, -2, 0.72, 0xf43f5e, 0.045);
createNpc(2, 1, 0.72, 0x22c55e, 0.05);
createNpc(-6, -1, 1.0, 0x3b82f6, 0.025);
createNpc(-5, 0, 0.96, 0xec4899, 0.022);
createNpc(4, -3, 1.0, 0x6366f1, 0.028);

// --- Monde 2 : Chantier 3D Minecraft ---
addBox(buildWorld, 30, 1, 30, 0, -0.5, 0, 0x475569, { map: texStone, castShadow: false });
const gridHelper = new THREE.GridHelper(30, 30, 0x38bdf8, 0x334155);
gridHelper.position.y = 0.01;
buildWorld.add(gridHelper);

const buildPortal = addBox(buildWorld, 3.2, 4.2, 0.4, -10, 2.1, 10, 0xf59e0b, {
  transparent: true, opacity: 0.85, emissive: 0xd97706, emissiveIntensity: 0.7
});

const raycaster = new THREE.Raycaster();
const placedBlocks = [];
const blueprintGhosts = [];

// Petites particules quand on pose/casse un bloc
const particles = [];
function spawnParticles(x, y, z, color) {
  for (let i = 0; i < 6; i++) {
    const p = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.14, 0.14),
      new THREE.MeshBasicMaterial({ color })
    );
    p.position.set(x, y, z);
    buildWorld.add(p);
    particles.push({
      mesh: p,
      vx: (Math.random() - 0.5) * 0.12,
      vy: Math.random() * 0.12 + 0.04,
      vz: (Math.random() - 0.5) * 0.12,
      life: 24
    });
  }
}

const blueprints = [
  [
    [0, 0, -4, 'wood'], [1, 0, -4, 'wood'], [2, 0, -4, 'wood'], [3, 0, -4, 'wood'],
    [0, 1, -4, 'wood'], [1, 1, -4, 'glass'], [2, 1, -4, 'glass'], [3, 1, -4, 'wood'],
    [0, 2, -4, 'brick'], [1, 2, -4, 'brick'], [2, 2, -4, 'brick'], [3, 2, -4, 'brick']
  ],
  [
    [-1, 0, -5, 'stone'], [0, 0, -5, 'stone'], [1, 0, -5, 'stone'], [2, 0, -5, 'stone'], [3, 0, -5, 'stone'],
    [-1, 1, -5, 'brick'], [0, 1, -5, 'glass'], [1, 1, -5, 'brick'], [2, 1, -5, 'glass'], [3, 1, -5, 'brick']
  ]
];

function clearBuildScene() {
  for (const b of placedBlocks) buildWorld.remove(b.mesh);
  for (const g of blueprintGhosts) buildWorld.remove(g.mesh);
  placedBlocks.length = 0;
  blueprintGhosts.length = 0;
}

function loadBlueprint() {
  clearBuildScene();
  const plan = blueprints[Math.floor(Math.random() * blueprints.length)];
  for (const [x, y, z, mat] of plan) {
    const m = materials[mat];
    const ghost = new THREE.Mesh(
      new THREE.BoxGeometry(0.96, 0.96, 0.96),
      new THREE.MeshBasicMaterial({ map: m.map, transparent: true, opacity: 0.34 })
    );
    ghost.position.set(x, y + 0.5, z);
    buildWorld.add(ghost);
    blueprintGhosts.push({ mesh: ghost, x, y, z, mat });
  }
}

function checkBlueprintComplete() {
  let ok = 0;
  for (const g of blueprintGhosts) {
    if (placedBlocks.some(b => b.x === g.x && b.y === g.y && b.z === g.z && b.mat === g.mat)) ok++;
  }
  if (blueprintGhosts.length > 0 && ok === blueprintGhosts.length) {
    const bonus = 40 + tier * 15;
    money += bonus;
    plansDone++;
    showToast(`Plan 3D terminé ! Bonus +${bonus} € (+1 plan)`);
    loadBlueprint();
    updateUI();
  }
}

// --- Contrôles FPS ---
const player = { x: 0, y: 1.7, z: 6, vy: 0, yaw: 0, pitch: 0, onGround: true };
let locked = false;
const keys = {};

playBtn.addEventListener('click', () => {
  renderer.domElement.requestPointerLock();
});

document.addEventListener('pointerlockchange', () => {
  locked = document.pointerLockElement === renderer.domElement;
  overlay.classList.toggle('hidden', locked);
  crosshair.classList.toggle('hidden', !locked);
});

document.addEventListener('mousemove', (e) => {
  if (!locked) return;
  player.yaw -= e.movementX * 0.0022;
  player.pitch = Math.max(-1.45, Math.min(1.45, player.pitch - e.movementY * 0.0022));
});

window.addEventListener('keydown', (e) => {
  keys[e.code] = true;
  if (e.code === 'Digit1') selectMat('wood');
  if (e.code === 'Digit2') selectMat('stone');
  if (e.code === 'Digit3') selectMat('brick');
  if (e.code === 'Digit4') selectMat('glass');
  if (e.code === 'KeyE') handleInteract();
});
window.addEventListener('keyup', (e) => keys[e.code] = false);

function selectMat(mat) {
  selectedMat = mat;
  document.querySelectorAll('.slot').forEach(s => {
    s.classList.toggle('active', s.dataset.mat === mat);
  });
}

window.addEventListener('contextmenu', e => e.preventDefault());
window.addEventListener('mousedown', (e) => {
  if (!locked || zone !== 'build') return;
  raycaster.setFromCamera(new THREE.Vector2(0, 0), camera);

  if (e.button === 0) {
    const hits = raycaster.intersectObjects(placedBlocks.map(b => b.mesh));
    if (hits.length > 0 && hits[0].distance < 10) {
      const idx = placedBlocks.findIndex(b => b.mesh === hits[0].object);
      if (idx !== -1) {
        const b = placedBlocks[idx];
        spawnParticles(b.x, b.y + 0.5, b.z, 0xe2e8f0);
        buildWorld.remove(b.mesh);
        placedBlocks.splice(idx, 1);
        energy = Math.max(0, energy - 1.5);
        updateUI();
      }
    }
  } else if (e.button === 2) {
    const ghostMeshes = blueprintGhosts.map(g => g.mesh);
    const hits = raycaster.intersectObjects(ghostMeshes);
    if (hits.length > 0 && hits[0].distance < 12) {
      const target = blueprintGhosts.find(g => g.mesh === hits[0].object);
      if (target && !placedBlocks.some(b => b.x === target.x && b.y === target.y && b.z === target.z)) {
        const m = materials[selectedMat];
        if (energy < m.cost) {
          showToast('Pas assez d’énergie ! Remonte au village.');
          return;
        }
        const mesh = new THREE.Mesh(
          new THREE.BoxGeometry(1, 1, 1),
          new THREE.MeshStandardMaterial({
            map: m.map,
            transparent: !!m.transparent,
            opacity: m.transparent ? 0.72 : 1,
            roughness: m.transparent ? 0.1 : 0.75
          })
        );
        mesh.position.set(target.x, target.y + 0.5, target.z);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        buildWorld.add(mesh);
        placedBlocks.push({ mesh, x: target.x, y: target.y, z: target.z, mat: selectedMat });
        spawnParticles(target.x, target.y + 0.5, target.z, 0x4ade80);
        energy = Math.max(0, energy - m.cost);
        if (selectedMat === target.mat) {
          money += m.pay;
          showToast(`+${m.pay} € (bon bloc !)`);
        }
        checkBlueprintComplete();
        updateUI();
      }
    }
  }
});

// --- Portails (ouvert 24h/24 + descente de secours gratuite) ---
function handleInteract() {
  if (zone === 'sky') {
    const dist = Math.hypot(player.x - 11, player.z - 10);
    if (dist < 4.8) {
      if (energy < 20) {
        showToast('Trop fatigué ! Attends un peu ici (énergie min 20%).');
        return;
      }
      const ticket = tiers[tier].ticket;
      if (money >= ticket) {
        money -= ticket;
        showToast(`Billet payé (-${ticket} €). Bon chantier !`);
      } else {
        showToast('Descente de secours gratuite (pas assez d’argent).');
      }
      zone = 'build';
      skyWorld.visible = false;
      buildWorld.visible = true;
      hotbarEl.classList.remove('hidden');
      scene.background = new THREE.Color(0x0f172a);
      scene.fog = new THREE.FogExp2(0x1e293b, 0.022);
      player.x = 1.5; player.y = 1.7; player.z = 4; player.yaw = 0;
      loadBlueprint();
      guideTitle.textContent = 'Objectif : Chantier 3D';
      guideBody.innerHTML = '• Vise un <strong>bloc fantôme</strong><br>• <kbd>Clic Droit</kbd> : Poser le bloc<br>• <kbd>Clic Gauche</kbd> : Casser<br>• <kbd>1-4</kbd> : Changer de matériau<br>• Portail orange <kbd>E</kbd> : Remonter';
      updateUI();
    }
  } else {
    const dist = Math.hypot(player.x - buildPortal.position.x, player.z - buildPortal.position.z);
    if (dist < 5.2) {
      zone = 'sky';
      skyWorld.visible = true;
      buildWorld.visible = false;
      hotbarEl.classList.add('hidden');
      scene.background = new THREE.Color(0x60a5fa);
      scene.fog = new THREE.FogExp2(0x93c5fd, 0.015);
      player.x = 0; player.y = 1.7; player.z = 6;
      spawnCoins();
      guideTitle.textContent = 'Objectif : Village des Nuages';
      guideBody.innerHTML = '• Marche vers les <strong>pièces d’or</strong> (+5 €)<br>• Va au <strong>portail bleu</strong> et appuie sur <kbd>E</kbd><br>• Tu récupères de l’énergie ici';
      showToast('Retour au Village des Nuages');
      updateUI();
    }
  }
}

upgradeBtn.addEventListener('click', () => {
  const cur = tiers[tier];
  if (tier < tiers.length - 1 && money >= cur.cost && plansDone >= cur.plansReq) {
    money -= cur.cost;
    tier++;
    energy = 100;
    showToast(`Nouveau palier : ${tiers[tier].name} (${tiers[tier].age} ans) !`);
    updateUI();
  }
});

function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.remove('hidden');
  toastTimer = 170;
}

function updateUI() {
  const cur = tiers[tier];
  zoneLabel.textContent = zone === 'sky' ? 'Village des Nuages' : 'Chantier 3D';
  ageLabel.textContent = `${cur.age} ans`;
  stageLabel.textContent = cur.name;
  moneyLabel.textContent = `${Math.floor(money)} €`;
  energyText.textContent = `${Math.floor(energy)}%`;
  energyBar.style.width = `${energy}%`;

  if (tier < tiers.length - 1) {
    xpLabel.textContent = `${plansDone} / ${cur.plansReq}`;
    const ready = money >= cur.cost && plansDone >= cur.plansReq;
    upgradeBtn.textContent = `Vers ${tiers[tier + 1].name} (${cur.cost}€ / ${cur.plansReq}p)`;
    upgradeBtn.disabled = !ready;
  } else {
    xpLabel.textContent = `${plansDone} (MAX)`;
    upgradeBtn.textContent = 'Vie accomplie ✨';
    upgradeBtn.disabled = true;
  }

  const hh = String(Math.floor(minutes / 60) % 24).padStart(2, '0');
  const mm = String(Math.floor(minutes % 60)).padStart(2, '0');
  dayClock.textContent = `Jour ${day} • ${hh}:${mm}`;
  promptText.textContent = zone === 'sky'
    ? `Portail bleu [E] : ouvert 24h/24 (billet ${cur.ticket}€ ou secours gratuit)`
    : 'Clic Droit : poser • Clic Gauche : casser • Portail orange [E] : remonter';
}

// --- Boucle principale ---
let tick = 0;
function animate() {
  requestAnimationFrame(animate);
  tick += 0.03;

  minutes += 0.1;
  if (minutes >= 24 * 60) {
    minutes = 0;
    day++;
    const upkeep = Math.min(money, 12 + tier * 10);
    if (upkeep > 0) {
      money -= upkeep;
      showToast(`Jour ${day} : coût de la vie -${Math.floor(upkeep)} €`);
    }
  }
  if (toastTimer > 0 && --toastTimer === 0) toastEl.classList.add('hidden');

  // Animation pièces & portail
  skyPortalCore.material.opacity = 0.65 + Math.sin(tick * 2) * 0.18;
  for (const c of coins) {
    if (!c.active) continue;
    c.mesh.rotation.z += 0.05;
    c.mesh.position.y = 1.05 + Math.sin(tick * 3 + c.x) * 0.12;
    if (zone === 'sky' && Math.hypot(player.x - c.x, player.z - c.z) < 1.3) {
      c.active = false;
      c.mesh.visible = false;
      money += 5;
      showToast('+5 € (pièce ramassée)');
    }
  }

  // Mouvement PNJ
  for (const n of npcs) {
    n.group.position.z += n.speed * n.dir;
    if (Math.abs(n.group.position.z - n.baseZ) > n.range) n.dir *= -1;
  }

  // Particules
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.mesh.position.x += p.vx;
    p.mesh.position.y += p.vy;
    p.mesh.position.z += p.vz;
    p.vy -= 0.006;
    if (--p.life <= 0) {
      buildWorld.remove(p.mesh);
      particles.splice(i, 1);
    }
  }

  if (locked) {
    const forward = new THREE.Vector3(-Math.sin(player.yaw), 0, -Math.cos(player.yaw));
    const right = new THREE.Vector3(Math.cos(player.yaw), 0, -Math.sin(player.yaw));
    const spd = 0.15;
    if (keys['KeyW'] || keys['KeyZ'] || keys['ArrowUp']) { player.x += forward.x * spd; player.z += forward.z * spd; }
    if (keys['KeyS'] || keys['ArrowDown']) { player.x -= forward.x * spd; player.z -= forward.z * spd; }
    if (keys['KeyA'] || keys['KeyQ'] || keys['ArrowLeft']) { player.x -= right.x * spd; player.z -= right.z * spd; }
    if (keys['KeyD'] || keys['ArrowRight']) { player.x += right.x * spd; player.z += right.z * spd; }

    if (keys['Space'] && player.onGround) {
      player.vy = 0.18;
      player.onGround = false;
    }
  }

  player.vy -= 0.01;
  player.y += player.vy;
  if (player.y <= 1.7) {
    player.y = 1.7;
    player.vy = 0;
    player.onGround = true;
    if (zone === 'sky' && energy < 100) energy = Math.min(100, energy + 0.08);
  }

  player.x = Math.max(-15, Math.min(15, player.x));
  player.z = Math.max(-15, Math.min(15, player.z));

  camera.position.set(player.x, player.y, player.z);
  camera.rotation.order = 'YXZ';
  camera.rotation.y = player.yaw;
  camera.rotation.x = player.pitch;

  updateUI();
  renderer.render(scene, camera);
}

updateUI();
animate();
