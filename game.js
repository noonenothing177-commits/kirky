const canvas = document.getElementById('c');
const ctx = canvas.getContext('2d');
const W = canvas.width, H = canvas.height;

const LOG_R = 70;
const LOG_X = W / 2;
const LOG_Y = 200;
const KNIFE_SPAWN_X = W / 2;
const KNIFE_SPAWN_Y = H - 60;
const KNIFE_LEN = 44;
const KNIFE_BLADE = 28;

let state = {};
let best = 0;
let animId;

const bgMusic = new Audio('reddeadsong.mp3');
bgMusic.loop = true;
bgMusic.volume = 0.5;
bgMusic.play();
const throwSound = new Audio('gunshot.mp3');


function colors() {
  return {
    logFill:     '#6B4C2A',
    logStroke:   '#8B6040',
    ring:        '#8B6040',
    knifeBlade:  '#E0E0E0',
    knifeEdge:   '#FFFFFF',
    knifeHandle: '#7B4A2A',
    stuck:       '#C8C8D4',
    stuckHandle: '#5A3018',
    danger:      '#E24B4A',
    good:        '#1D9E75',
  };
}

function initState(level) {
  const knivesPerLevel = Math.min(4 + level, 10);
  const baseSpeed = (0.012 + level * 0.003) * (Math.random() < 0.5 ? 1 : -1);
  return {
    angle:      0,
    speed:      baseSpeed,
    knivesLeft: knivesPerLevel,
    total:      knivesPerLevel,
    stuck:      [],
    flying:     null,
    level:      level,
    score:      state.score || 0,
    phase:      'idle',
    flash:      0,
    flashColor: '',
    wobble:     0,
    wobbleDir:  1,
  };
}

function startGame(level) {
  if (animId) cancelAnimationFrame(animId);
  level = level || 1;
  state = initState(level);
  document.getElementById('btn').style.display = 'none';
  document.getElementById('msg').textContent = 'Tap or press space to throw!';
  renderTray();
  loop();
}

function renderTray() {
  const tray = document.getElementById('knife-tray');
  tray.innerHTML = '';
  for (let i = 0; i < state.total; i++) {
    const d = document.createElement('div');
    d.className = 'k-pip' + (i >= state.knivesLeft ? ' used' : '');
    tray.appendChild(d);
  }
}

function throwKnife() {
  if (state.phase !== 'idle' || state.flying || state.knivesLeft <= 0) return;
  throwSound.currentTime = 0;
  throwSound.play();
  state.flying = { x: KNIFE_SPAWN_X, y: KNIFE_SPAWN_Y, vy: -9 };
  state.knivesLeft--;
  renderTray();
}

function checkCollision(stickAngle) {
  for (const s of state.stuck) {
    let diff = Math.abs(s.angle - stickAngle);
    if (diff > Math.PI) diff = 2 * Math.PI - diff;
    if (diff < 0.05) return true;
  }
  return false;
}

function levelClear() {
  state.phase = 'clear';
  state.flash = 30;
  state.flashColor = colors().good;
  document.getElementById('msg').textContent = '🎉 Level clear!';
  setTimeout(() => {
    state = initState(state.level + 1);
    document.getElementById('level-el').textContent = state.level;
    document.getElementById('msg').textContent = 'Tap or press space to throw!';
    renderTray();
    if (animId) cancelAnimationFrame(animId);
    loop();
  }, 900);
}

function gameOver() {
  state.phase = 'dead';
  state.flash = 40;
  state.flashColor = colors().danger;
  document.getElementById('msg').textContent = '💥 Hit a knife!';
  document.getElementById('btn').style.display = 'inline-block';
  state.score = 0;
}

function update() {
  if (state.phase === 'dead' || state.phase === 'clear') return;

  state.angle += state.speed;

  if (state.level > 3) {
    state.wobble += 0.04 * state.wobbleDir;
    if (Math.abs(state.wobble) > 0.8) state.wobbleDir *= -1;
    state.speed = (Math.abs(state.speed) + state.wobble * 0.0005) * Math.sign(state.speed);
  }

  if (state.flash > 0) state.flash--;

  const f = state.flying;
  if (f) {
    f.y += f.vy;
    const dx = f.x - LOG_X;
    const dy = f.y - LOG_Y;
    const dist = Math.sqrt(dx * dx + dy * dy);

    if (dist <= LOG_R - 6) {
      const stickAngle = -state.angle + Math.atan2(f.y - LOG_Y, f.x - LOG_X);
      if (checkCollision(stickAngle)) {
        state.flying = null;
        gameOver();
        return;
      }
      state.stuck.push({ angle: stickAngle });
      state.flying = null;
      state.score += 10;
      document.getElementById('score-el').textContent = state.score;
      if (state.score > best) {
        best = state.score;
        document.getElementById('best-el').textContent = best;
      }
      if (state.knivesLeft === 0) {
        levelClear();
      }
    }

    if (f && f.y < -KNIFE_LEN) {
      state.flying = null;
    }
  }
}

const logImg = new Image();
logImg.src = 'log.png'; // your image file name here

function drawLog() {
  ctx.save();
  ctx.translate(LOG_X, LOG_Y);
ctx.rotate(state.angle);  ctx.drawImage(logImg, -LOG_R * 1.4, -LOG_R * 1.4, LOG_R * 2.8, LOG_R * 2.8);
  ctx.restore();
}

function drawStuckKnives() {
  const c = colors();
  for (const s of state.stuck) {
    const a = s.angle + state.angle;
    const kx = LOG_X + Math.cos(a) * (LOG_R * 1.2);
    const ky = LOG_Y + Math.sin(a) * (LOG_R * 1.2);
    drawKnifeAt(kx, ky, a - Math.PI / 2, c.stuck, c.stuckHandle);
  }
}

const knifeImg = new Image();
knifeImg.src = 'knife6.png'; // your image file name here

function drawKnifeAt(x, y, angle, bladeColor, handleColor) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.drawImage(knifeImg, -40, 0, 60, KNIFE_LEN);
  ctx.restore();
}

function drawFlyingKnife() {
  if (!state.flying) return;
  const c = colors();
  drawKnifeAt(state.flying.x, state.flying.y, 0, c.knifeBlade, c.knifeHandle);
}

function drawReadyKnife() {
  if (state.flying || state.knivesLeft <= 0 || state.phase !== 'idle') return;
  const c = colors();
  drawKnifeAt(KNIFE_SPAWN_X, KNIFE_SPAWN_Y, 0, c.knifeBlade, c.knifeHandle);
}

function drawFlash() {
  if (state.flash <= 0) return;
  ctx.save();
  ctx.globalAlpha = (state.flash / 40) * 0.18;
  ctx.fillStyle = state.flashColor;
  ctx.fillRect(0, 0, W, H);
  ctx.restore();
}

function draw() {
  ctx.clearRect(0, 0, W, H);
  drawFlash();
  drawStuckKnives();
  drawLog();
  drawFlyingKnife();
  drawReadyKnife();
}

function loop() {
  update();
  draw();
  if (state.phase !== 'dead') {
    animId = requestAnimationFrame(loop);
  } else {
    draw();
  }
}

canvas.addEventListener('click', throwKnife);
document.addEventListener('keydown', (e) => {
  if (e.code === 'Space') { e.preventDefault(); throwKnife(); }
});

startGame(1);