const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const scoreEl = document.getElementById("score");
const bestEl = document.getElementById("best");
const statusEl = document.getElementById("status");
const SCORE_MODE_KEY = "runnerScoreMode";
const SCORE_MODE_VALUE = "obstacles_v1";

const WORLD = {
  gravity: 1900,
  groundHeight: 70,
  speedStart: 360,
  speedIncreasePerSecond: 8,
  obstacleSpawnEveryMs: [700, 1300]
};

const player = {
  x: 100,
  y: 0,
  w: 46,
  h: 54,
  velocityY: 0,
  jumpPower: 700,
  onGround: true
};

let obstacles = [];
let clouds = [];

let gameRunning = false;
let gameOver = false;
let score = 0;
let best = getStoredBest();
let speed = WORLD.speedStart;
let lastTime = performance.now();
let spawnTimer = 0;
let nextSpawnAt = randomRange(WORLD.obstacleSpawnEveryMs[0], WORLD.obstacleSpawnEveryMs[1]);
let lastObstacleType = null;
let survivalTimeSec = 0;

bestEl.textContent = `Best: ${best}`;
statusEl.textContent = "Press Space to start";

function startGame() {
  if (gameRunning) return;
  resetGameState();
  gameRunning = true;
  gameOver = false;
  statusEl.textContent = "";
}

function resetGameState() {
  const groundY = canvas.height - WORLD.groundHeight;
  player.y = groundY - player.h;
  player.velocityY = 0;
  player.onGround = true;
  obstacles = [];
  clouds = makeClouds();
  score = 0;
  speed = WORLD.speedStart;
  spawnTimer = 0;
  nextSpawnAt = getNextSpawnDelayMs();
  lastObstacleType = null;
  survivalTimeSec = 0;
  updateScore();
}

function jump() {
  if (!gameRunning && !gameOver) {
    startGame();
  }
  if (gameOver) {
    startGame();
    return;
  }
  if (player.onGround) {
    player.velocityY = -player.jumpPower;
    player.onGround = false;
  }
}

function onLose() {
  gameOver = true;
  gameRunning = false;
  statusEl.textContent = "Game over - press Space to restart";
}

function update(delta) {
  updateClouds(delta);
  if (!gameRunning) return;

  speed += WORLD.speedIncreasePerSecond * delta;
  survivalTimeSec += delta;

  player.velocityY += WORLD.gravity * delta;
  player.y += player.velocityY * delta;

  const groundY = canvas.height - WORLD.groundHeight;
  const playerGroundY = groundY - player.h;
  if (player.y >= playerGroundY) {
    player.y = playerGroundY;
    player.velocityY = 0;
    player.onGround = true;
  }

  spawnTimer += delta * 1000;
  if (spawnTimer >= nextSpawnAt) {
    spawnObstacle();
    spawnTimer = 0;
    nextSpawnAt = getNextSpawnDelayMs();
  }

  obstacles.forEach((ob) => {
    ob.x -= speed * delta;
    if (!ob.passed && ob.x + ob.w < player.x) {
      ob.passed = true;
      score += 1;
      updateScore();
      updateBestIfNeeded();
    }
  });
  obstacles = obstacles.filter((ob) => ob.x + ob.w > -10);

  for (const ob of obstacles) {
    if (isColliding(player, getObstacleHitbox(ob))) {
      onLose();
      break;
    }
  }
}

function draw() {
  const groundY = canvas.height - WORLD.groundHeight;

  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // Clear sky.
  ctx.fillStyle = "#87ceeb";
  ctx.fillRect(0, 0, canvas.width, groundY);

  drawClouds();

  // Sun.
  ctx.fillStyle = "#ffd54f";
  ctx.beginPath();
  ctx.arc(canvas.width - 90, 80, 42, 0, Math.PI * 2);
  ctx.fill();

  // Ocean horizon.
  const oceanY = groundY - 95;
  ctx.fillStyle = "#1e88e5";
  ctx.fillRect(0, oceanY, canvas.width, 95);
  ctx.fillStyle = "rgba(255, 255, 255, 0.35)";
  for (let i = 0; i < 7; i += 1) {
    const y = oceanY + 10 + i * 12;
    ctx.fillRect(0, y, canvas.width, 2);
  }

  // Sand ground.
  ctx.fillStyle = "#e6c78f";
  ctx.fillRect(0, groundY, canvas.width, WORLD.groundHeight);
  ctx.fillStyle = "#f2d7a6";
  ctx.fillRect(0, groundY, canvas.width, 8);

  drawBeachBall(player.x, player.y, player.w, player.h);

  obstacles.forEach((ob) => {
    drawObstacle(ob);
  });
}

function drawBeachBall(x, y, w, h) {
  const radius = Math.min(w, h) / 2;
  const cx = x + w / 2;
  const cy = y + h / 2;

  ctx.save();
  ctx.translate(cx, cy);

  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.clip();

  const stripeColors = ["#ff595e", "#ffca3a", "#8ac926", "#1982c4"];
  const stripeWidth = (radius * 2) / stripeColors.length;
  for (let i = 0; i < stripeColors.length; i += 1) {
    ctx.fillStyle = stripeColors[i];
    ctx.fillRect(-radius + i * stripeWidth, -radius, stripeWidth, radius * 2);
  }

  ctx.restore();

  ctx.lineWidth = 3;
  ctx.strokeStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = "rgba(255, 255, 255, 0.65)";
  ctx.beginPath();
  ctx.arc(cx - radius * 0.35, cy - radius * 0.35, radius * 0.2, 0, Math.PI * 2);
  ctx.fill();
}

function gameLoop(now) {
  const delta = Math.min((now - lastTime) / 1000, 0.05);
  lastTime = now;

  update(delta);
  draw();
  requestAnimationFrame(gameLoop);
}

function updateScore() {
  scoreEl.textContent = `Score: ${Math.floor(score)}`;
}

function updateBestIfNeeded() {
  if (score > best) {
    best = score;
    localStorage.setItem("runnerBest", String(best));
    bestEl.textContent = `Best: ${best}`;
  }
}

function spawnObstacle() {
  const groundY = canvas.height - WORLD.groundHeight;
  const type = pickNextObstacleType();
  const obstacle = createObstacleByType(type, groundY);
  obstacles.push(obstacle);
}

function getNextSpawnDelayMs() {
  if (survivalTimeSec < 10) {
    return randomRange(WORLD.obstacleSpawnEveryMs[0], WORLD.obstacleSpawnEveryMs[1]);
  }

  const tier = Math.floor(survivalTimeSec / 10);
  const tierMin = 500 - (tier - 1) * 50;
  const tierMax = 1100 - (tier - 1) * 100;

  const minDelay = Math.max(150, tierMin);
  const maxDelay = Math.max(minDelay + 120, tierMax);

  return randomRange(minDelay, maxDelay);
}

function makeClouds() {
  const list = [];
  for (let i = 0; i < 6; i += 1) {
    list.push({
      x: randomRange(0, canvas.width),
      y: randomRange(25, 140),
      w: randomRange(70, 130),
      h: randomRange(28, 44),
      speedMultiplier: randomRange(0.14, 0.24)
    });
  }
  return list;
}

function updateClouds(delta) {
  clouds.forEach((cloud) => {
    cloud.x -= speed * cloud.speedMultiplier * delta;
    if (cloud.x + cloud.w < -20) {
      cloud.x = canvas.width + randomRange(10, 100);
      cloud.y = randomRange(25, 140);
      cloud.w = randomRange(70, 130);
      cloud.h = randomRange(28, 44);
      cloud.speedMultiplier = randomRange(0.14, 0.24);
    }
  });
}

function drawClouds() {
  clouds.forEach((cloud) => {
    drawCloud(cloud.x, cloud.y, cloud.w, cloud.h);
  });
}

function drawCloud(x, y, w, h) {
  ctx.fillStyle = "rgba(255, 255, 255, 0.85)";
  ctx.beginPath();
  ctx.arc(x + w * 0.2, y + h * 0.6, h * 0.35, Math.PI, 0);
  ctx.arc(x + w * 0.45, y + h * 0.45, h * 0.45, Math.PI, 0);
  ctx.arc(x + w * 0.72, y + h * 0.58, h * 0.33, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
}

function randomRange(min, max) {
  return Math.random() * (max - min) + min;
}

function pickNextObstacleType() {
  const types = ["chair", "seagull", "umbrella"];
  const eligibleTypes = lastObstacleType ? types.filter((t) => t !== lastObstacleType) : types;
  const next = eligibleTypes[Math.floor(randomRange(0, eligibleTypes.length))];
  lastObstacleType = next;
  return next;
}

function createObstacleByType(type, groundY) {
  const x = canvas.width + randomRange(0, 50);
  if (type === "chair") {
    const w = randomRange(45, 62);
    const h = randomRange(46, 58);
    return { type, x, y: groundY - h, w, h, passed: false };
  }

  if (type === "seagull") {
    const w = randomRange(54, 70);
    const h = randomRange(26, 34);
    const minY = groundY - player.h - 90;
    const maxY = groundY - player.h - 25;
    return { type, x, y: randomRange(minY, maxY), w, h, passed: false };
  }

  const w = randomRange(34, 48);
  const h = randomRange(72, 94);
  return { type: "umbrella", x, y: groundY - h, w, h, passed: false };
}

function getObstacleHitbox(ob) {
  if (ob.type === "seagull") {
    const hitboxW = ob.w * 0.68;
    const hitboxH = ob.h * 0.42;
    return {
      x: ob.x + (ob.w - hitboxW) / 2,
      y: ob.y + ob.h * 0.34,
      w: hitboxW,
      h: hitboxH
    };
  }

  if (ob.type === "umbrella") {
    const hitboxW = ob.w * 0.62;
    const hitboxH = ob.h * 0.84;
    return {
      x: ob.x + (ob.w - hitboxW) / 2,
      y: ob.y + ob.h * 0.12,
      w: hitboxW,
      h: hitboxH
    };
  }

  return ob;
}

function drawObstacle(ob) {
  if (ob.type === "chair") {
    drawBeachChair(ob.x, ob.y, ob.w, ob.h);
    return;
  }
  if (ob.type === "seagull") {
    drawSeagull(ob.x, ob.y, ob.w, ob.h);
    return;
  }
  drawUmbrella(ob.x, ob.y, ob.w, ob.h);
}

function drawBeachChair(x, y, w, h) {
  ctx.fillStyle = "#d7b899";
  ctx.fillRect(x, y + h * 0.2, w * 0.12, h * 0.8);
  ctx.fillRect(x + w * 0.78, y + h * 0.2, w * 0.12, h * 0.8);

  ctx.fillStyle = "#ff8fab";
  ctx.fillRect(x + w * 0.14, y + h * 0.22, w * 0.64, h * 0.22);
  ctx.fillStyle = "#ffc2d1";
  ctx.fillRect(x + w * 0.14, y + h * 0.5, w * 0.64, h * 0.22);
}

function drawSeagull(x, y, w, h) {
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x, y + h * 0.7);
  ctx.quadraticCurveTo(x + w * 0.24, y + h * 0.2, x + w * 0.5, y + h * 0.7);
  ctx.quadraticCurveTo(x + w * 0.76, y + h * 0.2, x + w, y + h * 0.7);
  ctx.stroke();
}

function drawUmbrella(x, y, w, h) {
  const canopyH = h * 0.45;
  ctx.fillStyle = "#ff595e";
  ctx.beginPath();
  ctx.moveTo(x, y + canopyH);
  ctx.quadraticCurveTo(x + w * 0.5, y - canopyH * 0.5, x + w, y + canopyH);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = "#ffe066";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x + w * 0.25, y + canopyH * 0.15);
  ctx.lineTo(x + w * 0.25, y + canopyH * 0.88);
  ctx.moveTo(x + w * 0.5, y + canopyH * 0.1);
  ctx.lineTo(x + w * 0.5, y + canopyH * 0.9);
  ctx.moveTo(x + w * 0.75, y + canopyH * 0.15);
  ctx.lineTo(x + w * 0.75, y + canopyH * 0.88);
  ctx.stroke();

  ctx.strokeStyle = "#8d6e63";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x + w * 0.5, y + canopyH);
  ctx.lineTo(x + w * 0.5, y + h);
  ctx.stroke();
}

function getStoredBest() {
  const scoreMode = localStorage.getItem(SCORE_MODE_KEY);
  if (scoreMode !== SCORE_MODE_VALUE) {
    localStorage.setItem(SCORE_MODE_KEY, SCORE_MODE_VALUE);
    localStorage.setItem("runnerBest", "0");
    return 0;
  }

  const value = Number(localStorage.getItem("runnerBest") || 0);
  return Number.isFinite(value) && value >= 0 ? Math.floor(value) : 0;
}

function isColliding(a, b) {
  return (
    a.x < b.x + b.w &&
    a.x + a.w > b.x &&
    a.y < b.y + b.h &&
    a.y + a.h > b.y
  );
}

window.addEventListener("keydown", (e) => {
  if (e.code === "Space" || e.code === "ArrowUp") {
    e.preventDefault();
    jump();
  }
});

resetGameState();
requestAnimationFrame(gameLoop);
