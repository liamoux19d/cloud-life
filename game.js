const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

function resize() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
}
window.addEventListener('resize', resize);
resize();

// UI
const zoneLabel = document.getElementById('zoneLabel');
const ageLabel = document.getElementById('ageLabel');
const stageLabel = document.getElementById('stageLabel');
const moneyLabel = document.getElementById('moneyLabel');
const xpLabel = document.getElementById('xpLabel');
const energyText = document.getElementById('energyText');
const energyBar = document.getElementById('energyBar');
const upgradeBtn = document.getElementById('upgradeBtn');
const toastEl = document.getElementById('toast');
const dayClock = document.getElementById('dayClock');

// Mini-jeu UI
const workModal = document.getElementById('workModal');
const workTitle = document.getElementById('workTitle');
const timingZoneEl = document.getElementById('timingZone');
const timingCursorEl = document.getElementById('timingCursor');
const workProgressEl = document.getElementById('workProgress');

// Paliers d'âge (plus exigeants : argent + contrats)
const tiers = [
  { name: 'Enfance', age: 10, cost: 180, xpReq: 2, pay: 95, shirt: '#38bdf8', h: 36 },
  { name: 'Étudiant', age: 20, cost: 450, xpReq: 5, pay: 150, shirt: '#fb7185', h: 42 },
  { name: 'Carrière', age: 35, cost: 900, xpReq: 9, pay: 240, shirt: '#34d399', h: 46 },
  { name: 'Famille', age: 50, cost: 1600, xpReq: 14, pay: 360, shirt: '#a78bfa', h: 46 },
  { name: 'Sagesse', age: 75, cost: 0, xpReq: 0, pay: 520, shirt: '#fde047', h: 44 }
];

// État global
let zone = 'sky'; // 'sky' ou 'city'
let money = 0;
let contractsDone = 0;
let energy = 100;
let tier = 0;
let day = 1;
let minutes = 8 * 60;
let toastTimer = 0;

// Joueur & caméra
const player = {
  x: 240,
  y: 300,
  w: 28,
  h: tiers[0].h,
  vx: 0,
  vy: 0,
  speed: 5.5,
  jump: -12.5,
  gravity: 0.52,
  onGround: false,
  facing: 1
};
let camX = 0;

// Mondes
const SKY_WORLD_W = 1600;
const CITY_WORLD_W = 1800;

const skyPlatforms = [
  { x: 60, y: 460, w: 320, name: 'Cabane de départ' },
  { x: 470, y: 400, w: 280, name: 'Terrasse des rêves' },
  { x: 840, y: 340, w: 280, name: 'Atelier céleste' },
  { x: 1200, y: 420, w: 320, name: 'Portail de Descente' }
];

const cityStations = [
  { x: 430, name: 'Livraison Express', costE: 16, mult: 1.0, hits: 3 },
  { x: 900, name: 'Chantier Urbain', costE: 24, mult: 1.45, hits: 4 },
  { x: 1360, name: 'Bureau / Tech', costE: 30, mult: 1.9, hits: 4 }
];

const SKY_PORTAL_X = 1350;
const CITY_PORTAL_X = 140;

// Mini-jeu state
const mini = {
  active: false,
  station: null,
  cursor: 0,
  dir: 1,
  speed: 1.8,
  zoneStart: 35,
  zoneWidth: 26,
  hits: 0,
  needed: 3
};

// Entrées
const keys = {};
let eJustPressed = false;

window.addEventListener('keydown', (e) => {
  if (e.code === 'KeyE' && !keys['KeyE']) eJustPressed = true;
  keys[e.code] = true;
  if (['Space', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.code)) {
    e.preventDefault();
  }
});
window.addEventListener('keyup', (e) => {
  keys[e.code] = false;
});

function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.remove('hidden');
  toastTimer = 180;
}

upgradeBtn.addEventListener('click', () => {
  const cur = tiers[tier];
  if (tier < tiers.length - 1 && money >= cur.cost && contractsDone >= cur.xpReq) {
    money -= cur.cost;
    tier++;
    energy = 100;
    player.h = tiers[tier].h;
    showToast(`Nouveau palier : ${tiers[tier].name} (${tiers[tier].age} ans) !`);
    updateUI();
  }
});

function startWork(station) {
  if (energy < station.costE) {
    showToast('Pas assez d’énergie ! Remonte te reposer sur les nuages.');
    return;
  }
  mini.active = true;
  mini.station = station;
  mini.cursor = 0;
  mini.dir = 1;
  mini.hits = 0;
  mini.needed = station.hits;
  mini.speed = 1.6 + tier * 0.25 + station.mult * 0.35;
  randomizeZone();
  workTitle.textContent = station.name;
  workProgressEl.textContent = `Réussites : 0 / ${mini.needed}`;
  workModal.classList.remove('hidden');
}

function randomizeZone() {
  mini.zoneWidth = Math.max(14, 28 - tier * 2.5);
  mini.zoneStart = 12 + Math.random() * (88 - mini.zoneWidth - 12);
  timingZoneEl.style.left = `${mini.zoneStart}%`;
  timingZoneEl.style.width = `${mini.zoneWidth}%`;
}

function finishWork(success) {
  const s = mini.station;
  mini.active = false;
  workModal.classList.add('hidden');
  energy = Math.max(0, energy - s.costE);

  if (success) {
    const reward = Math.round(tiers[tier].pay * s.mult);
    money += reward;
    contractsDone++;
    showToast(`Contrat réussi ! +${reward} € (+1 contrat)`);
  } else {
    showToast('Contrat raté... Tu as perdu de l’énergie.');
  }

  // Épuisement réaliste
  if (energy <= 0 && zone === 'city') {
    zone = 'sky';
    player.x = 180;
    player.y = 380;
    energy = 45;
    showToast('Épuisement ! Retour forcé dans les nuages.');
  }
  updateUI();
}

function updateUI() {
  const cur = tiers[tier];
  zoneLabel.textContent = zone === 'sky' ? 'Ciel (Nuages)' : 'Ville (Travail)';
  ageLabel.textContent = `${cur.age} ans`;
  stageLabel.textContent = cur.name;
  moneyLabel.textContent = `${Math.floor(money)} €`;
  energyText.textContent = `${Math.floor(energy)}%`;
  energyBar.style.width = `${energy}%`;

  if (tier < tiers.length - 1) {
    xpLabel.textContent = `${contractsDone} / ${cur.xpReq}`;
    const ready = money >= cur.cost && contractsDone >= cur.xpReq;
    upgradeBtn.textContent = `Vers ${tiers[tier + 1].name} (${cur.cost}€ / ${cur.xpReq}c)`;
    upgradeBtn.disabled = !ready;
  } else {
    xpLabel.textContent = `${contractsDone} (MAX)`;
    upgradeBtn.textContent = 'Vie accomplie ✨';
    upgradeBtn.disabled = true;
  }

  const hh = String(Math.floor(minutes / 60) % 24).padStart(2, '0');
  const mm = String(Math.floor(minutes % 60)).padStart(2, '0');
  dayClock.textContent = `Jour ${day} • ${hh}:${mm}`;
}

function update() {
  // Horloge réaliste
  minutes += 0.14;
  if (minutes >= 24 * 60) {
    minutes = 0;
    day++;
    // Coût de la vie léger chaque jour
    const upkeep = Math.min(money, 15 + tier * 15);
    if (upkeep > 0) {
      money -= upkeep;
      showToast(`Jour ${day} : coût de la vie -${Math.floor(upkeep)} €`);
    }
  }

  if (toastTimer > 0) {
    toastTimer--;
    if (toastTimer === 0) toastEl.classList.add('hidden');
  }

  // Si mini-jeu actif
  if (mini.active) {
    mini.cursor += mini.speed * mini.dir;
    if (mini.cursor >= 100) { mini.cursor = 100; mini.dir = -1; }
    if (mini.cursor <= 0) { mini.cursor = 0; mini.dir = 1; }
    timingCursorEl.style.left = `${mini.cursor}%`;

    if (eJustPressed) {
      eJustPressed = false;
      const inZone = mini.cursor >= mini.zoneStart && mini.cursor <= mini.zoneStart + mini.zoneWidth;
      if (inZone) {
        mini.hits++;
        workProgressEl.textContent = `Réussites : ${mini.hits} / ${mini.needed}`;
        if (mini.hits >= mini.needed) finishWork(true);
        else randomizeZone();
      } else {
        finishWork(false);
      }
    }
    updateUI();
    return;
  }

  // Déplacement
  const left = keys['ArrowLeft'] || keys['KeyA'] || keys['KeyQ'];
  const right = keys['ArrowRight'] || keys['KeyD'];
  if (left) { player.vx = -player.speed; player.facing = -1; }
  else if (right) { player.vx = player.speed; player.facing = 1; }
  else player.vx = 0;

  if (keys['Space'] && player.onGround) {
    player.vy = player.jump;
    player.onGround = false;
  }

  player.vy += player.gravity;
  player.x += player.vx;
  player.y += player.vy;

  const worldW = zone === 'sky' ? SKY_WORLD_W : CITY_WORLD_W;
  if (player.x < 20) player.x = 20;
  if (player.x + player.w > worldW - 20) player.x = worldW - 20 - player.w;

  player.onGround = false;

  if (zone === 'sky') {
    // Collisions nuages
    for (const p of skyPlatforms) {
      if (
        player.vy >= 0 &&
        player.x + player.w > p.x &&
        player.x < p.x + p.w &&
        player.y + player.h >= p.y &&
        player.y + player.h <= p.y + 20
      ) {
        player.y = p.y - player.h;
        player.vy = 0;
        player.onGround = true;
        // Repos sur les nuages
        if (energy < 100) energy = Math.min(100, energy + 0.14);
      }
    }
    // Chute dans le vide = retour sur le nuage de départ
    if (player.y > canvas.height + 100) {
      player.x = 180;
      player.y = 380;
      player.vy = 0;
    }
    // Portail vers la ville
    if (eJustPressed && Math.abs((player.x + player.w / 2) - SKY_PORTAL_X) < 70) {
      zone = 'city';
      player.x = CITY_PORTAL_X + 60;
      player.y = canvas.height - 180;
      player.vy = 0;
      showToast('Arrivée dans la Ville — trouve un contrat !');
    }
  } else {
    // Sol de la ville
    const groundY = canvas.height - 90;
    if (player.y + player.h >= groundY) {
      player.y = groundY - player.h;
      player.vy = 0;
      player.onGround = true;
    }
    // Portail retour vers le ciel
    if (eJustPressed && Math.abs((player.x + player.w / 2) - CITY_PORTAL_X) < 70) {
      zone = 'sky';
      player.x = SKY_PORTAL_X - 80;
      player.y = 350;
      player.vy = 0;
      showToast('Retour dans les Nuages — repose-toi !');
    }
    // Stations de travail
    if (eJustPressed) {
      for (const s of cityStations) {
        if (Math.abs((player.x + player.w / 2) - s.x) < 70) {
          startWork(s);
          break;
        }
      }
    }
  }

  eJustPressed = false;

  // Caméra fluide qui suit le joueur
  const targetCam = player.x - canvas.width / 2 + player.w / 2;
  const maxCam = Math.max(0, worldW - canvas.width);
  camX += (Math.max(0, Math.min(maxCam, targetCam)) - camX) * 0.1;

  updateUI();
}

function drawSky() {
  const hour = (minutes / 60) % 24;
  const isNight = hour < 6 || hour > 20;

  const g = ctx.createLinearGradient(0, 0, 0, canvas.height);
  if (isNight) {
    g.addColorStop(0, '#020617');
    g.addColorStop(1, '#1e3a8a');
  } else {
    g.addColorStop(0, '#0284c7');
    g.addColorStop(0.55, '#7dd3fc');
    g.addColorStop(1, '#e0f2fe');
  }
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.save();
  ctx.translate(-camX, 0);

  // Nuages plateformes
  for (const p of skyPlatforms) {
    ctx.fillStyle = 'rgba(0,0,0,0.12)';
    ctx.beginPath();
    ctx.roundRect(p.x + 6, p.y + 8, p.w, 34, 20);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.roundRect(p.x, p.y, p.w, 34, 20);
    ctx.fill();

    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillText(p.name, p.x + 18, p.y + 22);
  }

  // Portail de descente
  const py = 420;
  ctx.fillStyle = 'rgba(56, 189, 248, 0.25)';
  ctx.beginPath();
  ctx.ellipse(SKY_PORTAL_X, py - 48, 36, 54, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#0284c7';
  ctx.lineWidth = 4;
  ctx.stroke();

  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('[E] Descendre en ville', SKY_PORTAL_X, py - 114);
  ctx.textAlign = 'left';

  drawPlayer();
  ctx.restore();
}

function drawCity() {
  const groundY = canvas.height - 90;

  const g = ctx.createLinearGradient(0, 0, 0, canvas.height);
  g.addColorStop(0, '#0f172a');
  g.addColorStop(1, '#334155');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.save();
  ctx.translate(-camX, 0);

  // Sol
  ctx.fillStyle = '#020617';
  ctx.fillRect(0, groundY, CITY_WORLD_W, 120);
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(0, groundY, CITY_WORLD_W, 3);

  // Portail retour ciel
  ctx.fillStyle = 'rgba(253, 224, 71, 0.22)';
  ctx.beginPath();
  ctx.ellipse(CITY_PORTAL_X, groundY - 52, 34, 52, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 4;
  ctx.stroke();

  ctx.fillStyle = '#fef08a';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('[E] Remonter au ciel', CITY_PORTAL_X, groundY - 118);

  // Stations de travail
  for (const s of cityStations) {
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.roundRect(s.x - 52, groundY - 82, 104, 82, 10);
    ctx.fill();
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillText(s.name, s.x, groundY - 94);
    ctx.fillStyle = '#4ade80';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillText(`[E] Travailler (-${s.costE}% E)`, s.x, groundY - 40);
  }
  ctx.textAlign = 'left';

  drawPlayer();
  ctx.restore();
}

function drawPlayer() {
  const cx = player.x + player.w / 2;
  ctx.fillStyle = tiers[tier].shirt;
  ctx.beginPath();
  ctx.roundRect(player.x + 2, player.y + 16, player.w - 4, player.h - 16, 8);
  ctx.fill();

  ctx.fillStyle = '#fde68a';
  ctx.beginPath();
  ctx.arc(cx, player.y + 10, 11, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#0f172a';
  const off = player.facing * 3;
  ctx.beginPath();
  ctx.arc(cx + off - 2, player.y + 9, 2, 0, Math.PI * 2);
  ctx.arc(cx + off + 3, player.y + 9, 2, 0, Math.PI * 2);
  ctx.fill();
}

function loop() {
  update();
  if (zone === 'sky') drawSky();
  else drawCity();
  requestAnimationFrame(loop);
}

updateUI();
loop();
