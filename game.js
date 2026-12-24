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

// --- État du jeu ---
const tiers = [
  { name: 'Enfance', age: 10, cost: 220, plansReq: 3, ticket: 12 },
  { name: 'Étudiant', age: 20, cost: 550, plansReq: 8, ticket: 25 },
  { name: 'Carrière', age: 35, cost: 1100, plansReq: 15, ticket: 45 },
  { name: 'Famille', age: 50, cost: 2200, plansReq: 25, ticket: 70 },
  { name: 'Sagesse', age: 75, cost: 0, plansReq: 0, ticket: 100 }
];

const materials = {
  wood: { color: 0x92400e, cost: 2, pay: 5 },
  stone: { color: 0x64748b, cost: 3, pay: 7 },
  brick: { color: 0xb91c1c, cost: 4, pay: 10 },
  glass: { color: 0x7dd3fc, cost: 5, pay: 12, transparent: true }
};

let zone = 'sky'; // 'sky' ou 'build'
let money = 45;
let plansDone = 0;
let energy = 100;
let tier = 0;
let day = 1;
let minutes = 8 * 60;
let selectedMat = 'wood';
let toastTimer = 0;

// --- Three.js Setup ---
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x38bdf8);
scene.fog = new THREE.Fog(0x7dd3fc, 22, 95);

const camera = new THREE.PerspectiveCamera(72, window.innerWidth / window.innerHeight, 0.1, 200);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
document.body.appendChild(renderer.domElement);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// Lumières
const ambient = new THREE.AmbientLight(0xffffff, 0.65);
scene.add(ambient);
const sun = new THREE.DirectionalLight(0xffffff, 0.9);
sun.position.set(18, 36, 16);
scene.add(sun);

// Groupes de mondes
const skyWorld = new THREE.Group();
const buildWorld = new THREE.Group();
buildWorld.visible = false;
scene.add(skyWorld);
scene.add(buildWorld);

// --- Monde 1 : Village des Nuages 3D ---
function addBox(parent, w, h, d, x, y, z, color, opts = {}) {
  const mat = new THREE.MeshStandardMaterial({
    color,
    roughness: 0.75,
    transparent: !!opts.transparent,
    opacity: opts.opacity ?? 1
  });
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

// Grande île principale en nuage
addBox(skyWorld, 34, 2, 34, 0, -1, 0, 0xf8fafc);
addBox(skyWorld, 28, 2, 28, 0, -2.8, 0, 0xe2e8f0);
// Nuages décoratifs autour
for (let i = 0; i < 14; i++) {
  const ang = (i / 14) * Math.PI * 2;
  const dist = 26 + (i % 3) * 7;
  addBox(skyWorld, 8 + (i % 3) * 2, 2.2, 6 + (i % 2) * 3, Math.cos(ang) * dist, -2 + (i % 4), Math.sin(ang) * dist, 0xffffff);
}

// Maisons du village
function addHouse(x, z, wallColor, roofColor) {
  addBox(skyWorld, 5, 3.2, 5, x, 1.6, z, wallColor);
  const roof = new THREE.Mesh(
    new THREE.ConeGeometry(4.2, 2.4, 4),
    new THREE.MeshStandardMaterial({ color: roofColor })
  );
  roof.position.set(x, 4.4, z);
  roof.rotation.y = Math.PI / 4;
  skyWorld.add(roof);
  addBox(skyWorld, 1, 1.8, 0.2, x, 0.9, z + 2.52, 0x78350f);
  addBox(skyWorld, 1, 0.9, 0.2, x - 1.5, 1.8, z + 2.52, 0xfef08a);
  addBox(skyWorld, 1, 0.9, 0.2, x + 1.5, 1.8, z + 2.52, 0xfef08a);
}
addHouse(-8, -7, 0xfef3c7, 0xdc2626);
addHouse(7, -8, 0xdbeafe, 0x2563eb);
addHouse(-9, 8, 0xdcfce7, 0x16a34a);

// Arbres du parc
function addTree(x, z) {
  addBox(skyWorld, 0.7, 2.4, 0.7, x, 1.2, z, 0x78350f);
  addBox(skyWorld, 2.4, 2.2, 2.4, x, 3.2, z, 0x22c55e);
}
addTree(0, -10);
addTree(-3, 9);
addTree(11, 2);

// Portail de descente (en 3D)
const skyPortal = addBox(skyWorld, 3.2, 4.2, 0.5, 11, 2.1, 10, 0x0284c7, { transparent: true, opacity: 0.78 });

// Habitants 3D (enfants, parents/famille, adultes)
const npcs = [];
function createNpc(x, z, scale, shirtColor, speed) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(0.8 * scale, 1.2 * scale, 0.5 * scale),
    new THREE.MeshStandardMaterial({ color: shirtColor })
  );
  body.position.y = 0.6 * scale;
  const head = new THREE.Mesh(
    new THREE.BoxGeometry(0.6 * scale, 0.6 * scale, 0.6 * scale),
    new THREE.MeshStandardMaterial({ color: 0xfde68a })
  );
  head.position.y = 1.5 * scale;
  g.add(body, head);
  g.position.set(x, 0, z);
  skyWorld.add(g);
  npcs.push({ group: g, baseZ: z, dir: 1, speed, range: 4 + Math.random() * 4 });
}
createNpc(-3, -2, 0.72, 0xf43f5e, 0.045); // enfant
createNpc(2, 1, 0.72, 0x22c55e, 0.05);   // enfant
createNpc(-6, -1, 1.0, 0x3b82f6, 0.025); // parent
createNpc(-5, 0, 0.96, 0xec4899, 0.022); // parent
createNpc(4, -3, 1.0, 0x6366f1, 0.028);  // adulte

// --- Monde 2 : Chantier 3D Minecraft ---
addBox(buildWorld, 30, 1, 30, 0, -0.5, 0, 0x334155);
const buildPortal = addBox(buildWorld, 3.2, 4.2, 0.5, -10, 2.1, 10, 0xf59e0b, { transparent: true, opacity: 0.8 });

const raycaster = new THREE.Raycaster();
const placedBlocks = []; // { mesh, x, y, z, mat }
const blueprintGhosts = []; // { mesh, x, y, z, mat }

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
      new THREE.MeshBasicMaterial({ color: m.color, transparent: true, opacity: 0.28, wireframe: false })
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

// Clics Minecraft (gauche casser / droit poser)
window.addEventListener('contextmenu', e => e.preventDefault());
window.addEventListener('mousedown', (e) => {
  if (!locked || zone !== 'build') return;
  raycaster.setFromCamera(new THREE.Vector2(0, 0), camera);

  if (e.button === 0) {
    // Casser un bloc posé
    const hits = raycaster.intersectObjects(placedBlocks.map(b => b.mesh));
    if (hits.length > 0 && hits[0].distance < 10) {
      const idx = placedBlocks.findIndex(b => b.mesh === hits[0].object);
      if (idx !== -1) {
        buildWorld.remove(placedBlocks[idx].mesh);
        placedBlocks.splice(idx, 1);
        energy = Math.max(0, energy - 1.5);
        updateUI();
      }
    }
  } else if (e.button === 2) {
    // Poser un bloc sur un fantôme ou sur le sol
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
          new THREE.MeshStandardMaterial({ color: m.color, transparent: !!m.transparent, opacity: m.transparent ? 0.72 : 1 })
        );
        mesh.position.set(target.x, target.y + 0.5, target.z);
        buildWorld.add(mesh);
        placedBlocks.push({ mesh, x: target.x, y: target.y, z: target.z, mat: selectedMat });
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

// Portails
function handleInteract() {
  if (zone === 'sky') {
    const dist = Math.hypot(player.x - skyPortal.position.x, player.z - skyPortal.position.z);
    if (dist < 4.5) {
      const hour = (minutes / 60) % 24;
      const ticket = tiers[tier].ticket;
      if (hour < 6 || hour >= 20) {
        showToast('Portail fermé la nuit (06:00 - 20:00).');
        return;
      }
      if (energy < 50) {
        showToast('Trop fatigué ! Il faut au moins 50% d’énergie.');
        return;
      }
      if (money < ticket) {
        showToast(`Billet de descente : ${ticket} € nécessaires.`);
        return;
      }
      money -= ticket;
      zone = 'build';
      skyWorld.visible = false;
      buildWorld.visible = true;
      hotbarEl.classList.remove('hidden');
      scene.background = new THREE.Color(0x0f172a);
      scene.fog = new THREE.Fog(0x1e293b, 18, 70);
      player.x = 1.5; player.y = 1.7; player.z = 4; player.yaw = 0;
      loadBlueprint();
      showToast(`Descente payée (-${ticket} €). Remplis les blocs fantômes !`);
      updateUI();
    }
  } else {
    const dist = Math.hypot(player.x - buildPortal.position.x, player.z - buildPortal.position.z);
    if (dist < 5.0) {
      zone = 'sky';
      skyWorld.visible = true;
      buildWorld.visible = false;
      hotbarEl.classList.add('hidden');
      scene.background = new THREE.Color(0x38bdf8);
      scene.fog = new THREE.Fog(0x7dd3fc, 22, 95);
      player.x = 0; player.y = 1.7; player.z = 6;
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
    ? `Portail bleu [E] : ${cur.ticket}€ • min 50% Énergie • 06:00-20:00`
    : 'Vise un bloc fantôme : Clic Droit pour poser • Clic Gauche pour casser • Portail orange [E]';
}

// --- Boucle principale ---
function animate() {
  requestAnimationFrame(animate);

  minutes += 0.12;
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

  // Mouvement PNJ dans le village
  for (const n of npcs) {
    n.group.position.z += n.speed * n.dir;
    if (Math.abs(n.group.position.z - n.baseZ) > n.range) n.dir *= -1;
  }

  if (locked) {
    const forward = new THREE.Vector3(-Math.sin(player.yaw), 0, -Math.cos(player.yaw));
    const right = new THREE.Vector3(Math.cos(player.yaw), 0, -Math.sin(player.yaw));
    const spd = 0.14;
    if (keys['KeyW'] || keys['KeyZ'] || keys['ArrowUp']) { player.x += forward.x * spd; player.z += forward.z * spd; }
    if (keys['KeyS'] || keys['ArrowDown']) { player.x -= forward.x * spd; player.z -= forward.z * spd; }
    if (keys['KeyA'] || keys['KeyQ'] || keys['ArrowLeft']) { player.x -= right.x * spd; player.z -= right.z * spd; }
    if (keys['KeyD'] || keys['ArrowRight']) { player.x += right.x * spd; player.z += right.z * spd; }

    if (keys['Space'] && player.onGround) {
      player.vy = 0.18;
      player.onGround = false;
    }
  }

  // Gravité simple + repos sur le village
  player.vy -= 0.01;
  player.y += player.vy;
  if (player.y <= 1.7) {
    player.y = 1.7;
    player.vy = 0;
    player.onGround = true;
    if (zone === 'sky' && energy < 100) energy = Math.min(100, energy + 0.08);
  }

  // Limites des îles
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
