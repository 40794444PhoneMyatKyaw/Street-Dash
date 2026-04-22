const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");

const W = canvas.width;
const H = canvas.height;

document.addEventListener("click", () => {
  startEngineSound();
}, { once: true });

// touch control (swipe)
let touchStartX = 0;
let touchEndX = 0;

canvas.addEventListener("touchstart", (e) => {
  touchStartX = e.touches[0].clientX;
});

canvas.addEventListener("touchend", (e) => {
  if (!gameRunning || crashAnimation) return;

  touchEndX = e.changedTouches[0].clientX;

  let diff = touchStartX - touchEndX;

  if (Math.abs(diff) > 40) {
    if (diff > 0 && playerLane > 0) {
      playerLane--;
    }

    if (diff < 0 && playerLane < 2) {
      playerLane++;
    }
  }
});

// lanes
const lanes = [60, 150, 240];
let playerLane = 1;

let enemies = [];
let coins = [];
let powerUps = [];

let score = 0;
let coinCount = 0;
let shieldActive = false;

let roadOffset = 0;

let gameRunning = false;
let crashAnimation = false;
let crashFrame = 0;

// difficulty
const difficulty = localStorage.getItem("difficulty") || "easy";

let enemySpeed = 4;
let enemySpawnMs = 1200;
let coinSpawnMs = 2200;

if (difficulty === "medium") {
  enemySpeed = 6;
  enemySpawnMs = 900;
  coinSpawnMs = 2000;
}

if (difficulty === "hard") {
  enemySpeed = 8;
  enemySpawnMs = 700;
  coinSpawnMs = 1800;
}

// dynamic difficulty settings
let lastEnemySpawn = 0;
let lastCoinSpawn = 0;
let lastDifficultyIncrease = 0;
let lastPowerUpSpawn = 0;

const minEnemySpawnMs = 400;
const difficultyIncreaseMs = 15000;
const powerUpSpawnMs = 10000;

// sound
const engineSound = new Audio("https://actions.google.com/sounds/v1/transportation/car_drive_pass_by.ogg");
engineSound.loop = true;
engineSound.volume = 0.4;

const coinSound = new Audio("https://actions.google.com/sounds/v1/cartoon/pop.ogg");
coinSound.volume = 0.5;

const shieldSound = new Audio("https://actions.google.com/sounds/v1/cartoon/clang_and_wobble.ogg");
shieldSound.volume = 0.5;

const crashSound = new Audio("https://actions.google.com/sounds/v1/impacts/crash.ogg");
crashSound.volume = 0.6;

function startEngineSound() {
  const s = localStorage.getItem("sound");
  if (s === null || s === "true") {
    engineSound.play().catch(() => {});
  }
}

function playSound(audio) {
  const s = localStorage.getItem("sound");
  if (s === null || s === "true") {
    audio.currentTime = 0;
    audio.play().catch(() => {});
  }
}

// controls
document.addEventListener("keydown", (e) => {
  if (!gameRunning || crashAnimation) return;

  if (e.key === "ArrowLeft" && playerLane > 0) playerLane--;
  if (e.key === "ArrowRight" && playerLane < 2) playerLane++;
});

window.moveLeft = function () {
  if (!gameRunning || crashAnimation) return;
  if (playerLane > 0) playerLane--;
};

window.moveRight = function () {
  if (!gameRunning || crashAnimation) return;
  if (playerLane < 2) playerLane++;
};

// ---------- drawing ----------
function roundRect(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
  ctx.fill();
}

function drawCar(x, y, color, glass) {
  ctx.fillStyle = color;
  roundRect(x, y, 40, 60, 8);

  ctx.fillStyle = glass;
  roundRect(x + 7, y + 8, 26, 14, 5);
  roundRect(x + 7, y + 28, 26, 14, 5);

  ctx.fillStyle = "#111";
  roundRect(x - 4, y + 10, 8, 14, 3);
  roundRect(x - 4, y + 36, 8, 14, 3);
  roundRect(x + 36, y + 10, 8, 14, 3);
  roundRect(x + 36, y + 36, 8, 14, 3);

  ctx.fillStyle = "#ffe66d";
  ctx.fillRect(x + 6, y + 2, 6, 4);
  ctx.fillRect(x + 28, y + 2, 6, 4);
}

function drawCoin(x, y) {
  ctx.beginPath();
  ctx.fillStyle = "#ffd54a";
  ctx.arc(x, y, 10, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = "#b8860b";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(x, y, 7, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = "#b8860b";
  ctx.font = "bold 12px Arial";
  ctx.fillText("C", x - 4, y + 4);
}

function drawShieldPowerUp(x, y) {
  ctx.beginPath();
  ctx.fillStyle = "#66ccff";
  ctx.arc(x, y, 12, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y, 8, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 10px Arial";
  ctx.fillText("S", x - 3, y + 4);
}

// crash animation
let particles = [];

function startCrash(x, y) {
  crashAnimation = true;
  crashFrame = 0;
  gameRunning = false;
  engineSound.pause();

  playSound(crashSound);

  particles = [];

  for (let i = 0; i < 25; i++) {
    particles.push({
      x: x + 20,
      y: y + 30,
      vx: (Math.random() - 0.5) * 6,
      vy: (Math.random() - 0.5) * 6,
      life: 30,
      size: 4 + Math.random() * 6
    });
  }
}

function drawCrash(x, y) {
  const r = 10 + crashFrame * 2;

  ctx.beginPath();
  ctx.fillStyle = "rgba(255,160,0,0.7)";
  ctx.arc(x + 20, y + 30, r, 0, Math.PI * 2);
  ctx.fill();

  particles.forEach(p => {
    p.x += p.vx;
    p.y += p.vy;
    p.vy += 0.1;
    p.life--;

    ctx.beginPath();
    ctx.fillStyle = p.life > 15 ? "rgba(255,70,0,0.9)" : "rgba(60,60,60,0.6)";
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  });

  particles = particles.filter(p => p.life > 0);
}

// road
function drawRoad() {
  ctx.fillStyle = "#3a3a3a";
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = "#1f6b3a";
  ctx.fillRect(0, 0, 30, H);
  ctx.fillRect(W - 30, 0, 30, H);

  ctx.strokeStyle = "white";
  ctx.lineWidth = 4;

  for (let i = -40; i < H + 40; i += 40) {
    ctx.beginPath();
    ctx.moveTo(W / 2, i + roadOffset);
    ctx.lineTo(W / 2, i + 18 + roadOffset);
    ctx.stroke();
  }

  roadOffset += enemySpeed * 0.8;
  if (roadOffset > 40) roadOffset = 0;
}

// objects
function spawnEnemy() {
  const lane = Math.floor(Math.random() * 3);
  enemies.push({ lane: lane, y: -80 });
}

function spawnCoin() {
  const lane = Math.floor(Math.random() * 3);
  coins.push({ lane: lane, y: -40 });
}

function spawnPowerUp() {
  const lane = Math.floor(Math.random() * 3);
  powerUps.push({
    lane: lane,
    y: -40,
    type: "shield"
  });
}

// save score without JSON
function saveScore() {
  const name = localStorage.getItem("playerName") || "Player";

  let scores = localStorage.getItem("scores");

  if (!scores) {
    scores = name + ":" + score;
  } else {
    scores = scores + "|" + name + ":" + score;
  }

  localStorage.setItem("scores", scores);
}

// main loop
function update() {
  drawRoad();

  const playerX = lanes[playerLane];
  const playerY = 440;

  if (crashAnimation) {
    drawCrash(playerX, playerY);
    crashFrame++;

    if (crashFrame > 26) {
      saveScore();
      localStorage.setItem("lastScore", score);
      location.href = "gameover.html";
    }

    requestAnimationFrame(update);
    return;
  }

  drawCar(playerX, playerY, "#00e5ff", "#0b3d4a");

  // enemies
  for (let i = enemies.length - 1; i >= 0; i--) {
    let e = enemies[i];
    e.y += enemySpeed;

    let ex = lanes[e.lane];
    let ey = e.y;

    drawCar(ex, ey, "#ff3b30", "#4a0b0b");

    if (e.y > H + 100) {
      enemies.splice(i, 1);
      continue;
    }

    // collision
    if (e.lane === playerLane && ey > 380 && ey < 500) {

      if (shieldActive) {
        shieldActive = false;
        enemies.splice(i, 1);
        continue;
      }

      if (coinCount >= 10) {
        coinCount -= 10;
        enemies.splice(i, 1);
        playerLane = 1;
        continue;
      } else {
        startCrash(playerX, playerY);
      }
    }
  }

  // coins
  for (let i = coins.length - 1; i >= 0; i--) {
    let c = coins[i];
    c.y += enemySpeed * 0.75;

    let cx = lanes[c.lane] + 20;
    let cy = c.y;

    drawCoin(cx, cy);

    if (c.y > H + 50) {
      coins.splice(i, 1);
      continue;
    }

    // pickup
    if (c.lane === playerLane && cy > 410 && cy < 500) {
      coinCount++;
      playSound(coinSound);
      coins.splice(i, 1);
    }
  }

  // power-ups
  for (let i = powerUps.length - 1; i >= 0; i--) {
    let p = powerUps[i];
    p.y += enemySpeed * 0.75;

    let px = lanes[p.lane] + 20;
    let py = p.y;

    if (p.type === "shield") {
      drawShieldPowerUp(px, py);
    }

    if (p.y > H + 50) {
      powerUps.splice(i, 1);
      continue;
    }

    // pickup
    if (p.lane === playerLane && py > 410 && py < 500) {
      if (p.type === "shield") {
        shieldActive = true;
        playSound(shieldSound);
      }

      powerUps.splice(i, 1);
    }
  }

  // dynamic spawning + dynamic difficulty
  if (gameRunning) {
    const now = Date.now();

    if (now - lastEnemySpawn >= enemySpawnMs) {
      spawnEnemy();
      lastEnemySpawn = now;
    }

    if (now - lastCoinSpawn >= coinSpawnMs) {
      spawnCoin();
      lastCoinSpawn = now;
    }

    if (now - lastPowerUpSpawn >= powerUpSpawnMs) {
      spawnPowerUp();
      lastPowerUpSpawn = now;
    }

    if (now - lastDifficultyIncrease >= difficultyIncreaseMs) {
      enemySpeed += 0.5;

      if (enemySpawnMs > minEnemySpawnMs) {
        enemySpawnMs -= 80;
        if (enemySpawnMs < minEnemySpawnMs) {
          enemySpawnMs = minEnemySpawnMs;
        }
      }

      lastDifficultyIncrease = now;
    }

    score++;
  }

  document.getElementById("score").innerText = score;
  document.getElementById("coins").innerText = coinCount;
  document.getElementById("shield").innerText = shieldActive ? "Yes" : "No";

  requestAnimationFrame(update);
}

// countdown
function startCountdown() {
  const countdown = document.getElementById("countdown");
  let count = 3;

  countdown.style.display = "block";

  const timer = setInterval(() => {
    countdown.innerText = count;
    count--;

    if (count < 0) {
      clearInterval(timer);
      countdown.style.display = "none";
      gameRunning = true;

      const now = Date.now();
      lastEnemySpawn = now;
      lastCoinSpawn = now;
      lastDifficultyIncrease = now;
      lastPowerUpSpawn = now;

      startEngineSound();
      update();
    }
  }, 800);
}

// start
startCountdown();