const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

// Éléments UI
const ageEl = document.getElementById('age');
const stageNameEl = document.getElementById('stageName');
const moneyEl = document.getElementById('money');
const energyTextEl = document.getElementById('energyText');
const energyBarEl = document.getElementById('energyBar');
const upgradeBtn = document.getElementById('upgradeBtn');
const bannerEl = document.getElementById('banner');

// Paliers de vie (les nuages principaux)
const tiers = [
  {
    name: 'Enfance',
    age: 10,
    cost: 120,
    x: 150, y: 400, w: 220,
    color: '#ffffff',
    shirt: '#38bdf8',
    height: 32,
    payRate: 1.4,
    prop: 'cabane'
  },
  {
    name: 'Étudiant',
    age: 20,
    cost: 300,
    x: 470, y: 310, w: 230,
    color: '#fef9c3',
    shirt: '#fb7185',
    height: 40,
    payRate: 2.6,
    prop: 'appart'
  },
  {
    name: 'Carrière',
    age: 35,
    cost: 650,
    x: 170, y: 220, w: 240,
    color: '#ffedd5',
    shirt: '#34d399',
    height: 44,
    payRate: 4.5,
    prop: 'maison'
  },
  {
    name: 'Famille',
    age: 50,
    cost: 1200,
    x: 500, y: 145, w: 240,
    color: '#fce7f3',
    shirt: '#a78bfa',
    height: 44,
    payRate: 7.5,
    prop: 'villa'
  },
  {
    name: 'Sagesse',
    age: 75,
    cost: 0,
    x: 320, y: 80, w: 260,
    color: '#e9d5ff',
    shirt: '#fde047',
    height: 42,
    payRate: 12,
    prop: 'palais'
  }
];

// Petits nuages de passage pour aider à sauter
const helperClouds = [
  { x: 380, y: 470, w: 110 },
  { x: 640, y: 410, w: 100 },
  { x: 350, y: 260, w: 95 },
  { x: 620, y: 220, w: 95 },
  { x: 250, y: 145, w: 90 }
];

// État du jeu
let money = 0;
let energy = 100;
let tier = 0;
let time = 0;
let bannerTimer = 0;
let workTick = 0;

// Joueur
const player = {
  x: 240,
  y: 350,
  w: 24,
  h: tiers[0].height,
  vx: 0,
  vy: 0,
  speed: 5.2,
  jumpForce: -11.8,
  gravity: 0.48,
  onGround: false,
  facing: 1,
  onCloud: false,
  onGroundWork: false
};

const groundY = 550;
const elevatorX = 52;
const elevatorW = 54;

// Particules & textes flottants
const particles = [];
const floatingTexts = [];
const stars = Array.from({ length: 45 }, () => ({
  x: Math.random() * canvas.width,
  y: Math.random() * 250,
  r: Math.random() * 1.8 + 0.5,
  phase: Math.random() * Math.PI * 2
}));

// Entrées clavier
const keys = {};
window.addEventListener('keydown', (e) => {
  keys[e.code] = true;
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
    e.preventDefault();
  }
});
window.addEventListener('keyup', (e) => keys[e.code] = false);

// Évolution de palier
upgradeBtn.addEventListener('click', () => {
  const current = tiers[tier];
  if (tier < tiers.length - 1 && money >= current.cost) {
    money -= current.cost;
    tier++;
    energy = 100;
    player.h = tiers[tier].height;
    showBanner(`Palier débloqué : ${tiers[tier].name} (${tiers[tier].age} ans) !`);
    spawnBurst(player.x + player.w / 2, player.y + player.h / 2, '#fde047', 24);
    updateUI();
  }
});

function showBanner(text) {
  bannerEl.textContent = text;
  bannerEl.classList.remove('hidden');
  bannerTimer = 190;
}

function spawnBurst(x, y, color, count = 10) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = Math.random() * 3.5 + 1;
    particles.push({
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 1,
      life: 30 + Math.random() * 25,
      maxLife: 55,
      color,
      r: Math.random() * 4 + 2
    });
  }
}

function spawnText(x, y, text, color) {
  floatingTexts.push({ x, y, text, color, life: 55 });
}

function updateUI() {
  const current = tiers[tier];
  ageEl.textContent = `${current.age} ans`;
  stageNameEl.textContent = current.name;
  moneyEl.textContent = `${Math.floor(money)} €`;
  energyTextEl.textContent = `${Math.floor(energy)}%`;
  energyBarEl.style.width = `${energy}%`;

  if (energy < 25) {
    energyBarEl.style.background = 'linear-gradient(90deg, #ef4444, #f97316)';
  } else {
    energyBarEl.style.background = 'linear-gradient(90deg, #38bdf8, #4ade80)';
  }

  if (tier < tiers.length - 1) {
    const next = tiers[tier + 1];
    upgradeBtn.textContent = `Vers ${next.name} (${current.cost} €)`;
    upgradeBtn.disabled = money < current.cost;
  } else {
    upgradeBtn.textContent = 'Vie accomplie ✨';
    upgradeBtn.disabled = true;
  }
}

function update() {
  time += 0.025;

  if (bannerTimer > 0) {
    bannerTimer--;
    if (bannerTimer === 0) bannerEl.classList.add('hidden');
  }

  // Déplacement horizontal
  const left = keys['ArrowLeft'] || keys['KeyA'] || keys['KeyQ'];
  const right = keys['ArrowRight'] || keys['KeyD'];
  const up = keys['ArrowUp'] || keys['KeyW'] || keys['KeyZ'];

  if (left) {
    player.vx = -player.speed;
    player.facing = -1;
  } else if (right) {
    player.vx = player.speed;
    player.facing = 1;
  } else {
    player.vx = 0;
  }

  // Ascenseur de vent (colonne à gauche)
  const inElevator = player.x + player.w > elevatorX && player.x < elevatorX + elevatorW;
  if (inElevator && up) {
    player.vy = -5.8;
    if (Math.random() < 0.35) {
      particles.push({
        x: player.x + Math.random() * player.w,
        y: player.y + player.h,
        vx: (Math.random() - 0.5) * 1.2,
        vy: 1.5,
        life: 18,
        maxLife: 18,
        color: 'rgba(255,255,255,0.8)',
        r: 3
      });
    }
  } else {
    // Saut normal
    if ((keys['Space']) && player.onGround) {
      player.vy = player.jumpForce;
      player.onGround = false;
      spawnBurst(player.x + player.w / 2, player.y + player.h, '#e0f2fe', 6);
    }
    player.vy += player.gravity;
  }

  player.x += player.vx;
  player.y += player.vy;

  // Limites écran
  if (player.x < 0) player.x = 0;
  if (player.x + player.w > canvas.width) player.x = canvas.width - player.w;
  if (player.y < 10) {
    player.y = 10;
    if (player.vy < 0) player.vy = 0;
  }

  player.onGround = false;
  player.onCloud = false;
  player.onGroundWork = false;

  // Collision sol (Ville / Travail)
  if (player.y + player.h >= groundY) {
    player.y = groundY - player.h;
    player.vy = 0;
    player.onGround = true;
    player.onGroundWork = true;

    // Travailler en maintenant E
    if (keys['KeyE'] && energy > 0.5) {
      const gain = tiers[tier].payRate;
      money += gain * 0.45;
      energy = Math.max(0, energy - 0.32);
      workTick++;
      if (workTick % 14 === 0) {
        spawnText(player.x + 12, player.y - 10, `+${Math.round(gain * 6)}€`, '#4ade80');
      }
    }
  }

  // Collision nuages principaux débloqués
  for (let i = 0; i <= tier; i++) {
    const c = tiers[i];
    if (
      player.vy >= 0 &&
      player.x + player.w > c.x + 8 &&
      player.x < c.x + c.w - 8 &&
      player.y + player.h >= c.y &&
      player.y + player.h <= c.y + 18
    ) {
      player.y = c.y - player.h;
      player.vy = 0;
      player.onGround = true;
      player.onCloud = true;
      // Repos = recharge d'énergie
      if (energy < 100) energy = Math.min(100, energy + 0.38);
    }
  }

  // Collision nuages d'aide
  for (const hc of helperClouds) {
    if (
      player.vy >= 0 &&
      player.x + player.w > hc.x + 6 &&
      player.x < hc.x + hc.w - 6 &&
      player.y + player.h >= hc.y &&
      player.y + player.h <= hc.y + 16
    ) {
      player.y = hc.y - player.h;
      player.vy = 0;
      player.onGround = true;
      player.onCloud = true;
    }
  }

  // Mise à jour particules
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.x += p.vx;
    p.y += p.vy;
    p.life--;
    if (p.life <= 0) particles.splice(i, 1);
  }

  // Mise à jour textes flottants
  for (let i = floatingTexts.length - 1; i >= 0; i--) {
    const t = floatingTexts[i];
    t.y -= 1.1;
    t.life--;
    if (t.life <= 0) floatingTexts.splice(i, 1);
  }

  updateUI();
}

function drawBackground() {
  // Dégradé ciel -> ville
  const grad = ctx.createLinearGradient(0, 0, 0, canvas.height);
  grad.addColorStop(0, '#0f172a');
  grad.addColorStop(0.28, '#1d4ed8');
  grad.addColorStop(0.62, '#7dd3fc');
  grad.addColorStop(0.87, '#bae6fd');
  grad.addColorStop(0.88, '#334155');
  grad.addColorStop(1, '#0f172a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Étoiles tout en haut
  for (const s of stars) {
    const alpha = 0.4 + Math.sin(time * 2 + s.phase) * 0.4;
    ctx.fillStyle = `rgba(255, 255, 255, ${alpha})`;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Soleil doux
  ctx.fillStyle = 'rgba(254, 240, 138, 0.25)';
  ctx.beginPath();
  ctx.arc(800, 110, 56, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fef08a';
  ctx.beginPath();
  ctx.arc(800, 110, 32, 0, Math.PI * 2);
  ctx.fill();

  // Silhouette de ville en bas
  const buildings = [
    [130, 80, 55], [190, 120, 48], [245, 70, 62], [315, 135, 52],
    [375, 95, 70], [455, 150, 55], [520, 85, 68], [595, 125, 58],
    [665, 90, 64], [735, 140, 55], [800, 100, 75]
  ];
  for (const [bx, bh, bw] of buildings) {
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(bx, groundY - bh, bw, bh);
    // Petites fenêtres allumées
    ctx.fillStyle = 'rgba(253, 224, 71, 0.55)';
    for (let wy = groundY - bh + 12; wy < groundY - 12; wy += 18) {
      for (let wx = bx + 8; wx < bx + bw - 10; wx += 14) {
        if ((wx + wy) % 3 !== 0) {
          ctx.fillRect(wx, wy, 6, 8);
        }
      }
    }
  }

  // Sol de la ville
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, groundY, canvas.width, canvas.height - groundY);
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(0, groundY, canvas.width, 3);

  ctx.fillStyle = '#cbd5e1';
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.fillText('ZONE DE TRAVAIL — Maintiens [E] ici pour gagner de l’argent', 135, groundY + 40);
}

function drawElevator() {
  const grad = ctx.createLinearGradient(0, 60, 0, groundY);
  grad.addColorStop(0, 'rgba(255,255,255,0.05)');
  grad.addColorStop(0.5, 'rgba(186,230,253,0.22)');
  grad.addColorStop(1, 'rgba(255,255,255,0.08)');
  ctx.fillStyle = grad;
  ctx.fillRect(elevatorX, 60, elevatorW, groundY - 60);

  // Lignes de vent qui montent
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 6; i++) {
    const lineY = groundY - ((time * 90 + i * 80) % (groundY - 60));
    ctx.beginPath();
    ctx.moveTo(elevatorX + 12 + (i % 3) * 14, lineY);
    ctx.lineTo(elevatorX + 12 + (i % 3) * 14, lineY - 24);
    ctx.stroke();
  }

  ctx.fillStyle = '#e0f2fe';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.fillText('VENT ↑', elevatorX + 6, groundY - 12);
}

function drawCloudShape(x, y, w, h, color) {
  ctx.fillStyle = 'rgba(0,0,0,0.12)';
  ctx.beginPath();
  ctx.roundRect(x + 4, y + 6, w, h, 16);
  ctx.fill();

  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 16);
  ctx.fill();

  // Bosses moelleuses
  ctx.beginPath();
  ctx.arc(x + w * 0.22, y + 2, 18, 0, Math.PI * 2);
  ctx.arc(x + w * 0.5, y - 4, 22, 0, Math.PI * 2);
  ctx.arc(x + w * 0.78, y + 2, 17, 0, Math.PI * 2);
  ctx.fill();
}

function drawProp(c) {
  const px = c.x + c.w / 2 - 20;
  const py = c.y - 30;
  ctx.fillStyle = 'rgba(15, 23, 42, 0.65)';
  if (c.prop === 'cabane') {
    ctx.fillRect(px, py + 8, 36, 22);
    ctx.beginPath();
    ctx.moveTo(px - 4, py + 8);
    ctx.lineTo(px + 18, py - 8);
    ctx.lineTo(px + 40, py + 8);
    ctx.fill();
  } else if (c.prop === 'appart') {
    ctx.fillRect(px, py - 10, 42, 40);
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(px + 8, py, 8, 8);
    ctx.fillRect(px + 24, py, 8, 8);
  } else {
    ctx.fillRect(px - 6, py - 4, 52, 34);
    ctx.fillStyle = '#fde047';
    ctx.fillRect(px + 4, py + 4, 10, 10);
    ctx.fillRect(px + 26, py + 4, 10, 10);
  }
}

function drawClouds() {
  // Nuages d'aide
  for (const hc of helperClouds) {
    drawCloudShape(hc.x, hc.y, hc.w, 18, 'rgba(255,255,255,0.65)');
  }

  // Nuages de paliers d'âge
  for (let i = 0; i <= tier; i++) {
    const c = tiers[i];
    drawProp(c);
    drawCloudShape(c.x, c.y, c.w, 24, c.color);
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillText(`${c.name} (${c.age} ans)`, c.x + 20, c.y + 16);
  }
}

function drawPlayer() {
  const shirt = tiers[tier].shirt;
  const cx = player.x + player.w / 2;

  // Ombre au sol si proche
  if (player.onGround) {
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(cx, player.y + player.h, 13, 4, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Corps
  ctx.fillStyle = shirt;
  ctx.beginPath();
  ctx.roundRect(player.x + 2, player.y + 14, player.w - 4, player.h - 14, 7);
  ctx.fill();

  // Tête
  ctx.fillStyle = '#fde68a';
  ctx.beginPath();
  ctx.arc(cx, player.y + 9, 10, 0, Math.PI * 2);
  ctx.fill();

  // Yeux
  ctx.fillStyle = '#0f172a';
  const eyeOffset = player.facing * 3;
  ctx.beginPath();
  ctx.arc(cx + eyeOffset - 2, player.y + 8, 1.8, 0, Math.PI * 2);
  ctx.arc(cx + eyeOffset + 3, player.y + 8, 1.8, 0, Math.PI * 2);
  ctx.fill();

  // Petit indicateur si en train de travailler
  if (player.onGroundWork && keys['KeyE'] && energy > 0.5) {
    ctx.fillStyle = '#4ade80';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillText('Travaille...', player.x - 16, player.y - 12);
  }
}

function drawParticles() {
  for (const p of particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  for (const t of floatingTexts) {
    ctx.globalAlpha = Math.max(0, t.life / 55);
    ctx.fillStyle = t.color;
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText(t.text, t.x, t.y);
  }
  ctx.globalAlpha = 1;
}

function loop() {
  update();
  drawBackground();
  drawElevator();
  drawClouds();
  drawPlayer();
  drawParticles();
  requestAnimationFrame(loop);
}

updateUI();
loop();
