const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const scoreEl = document.getElementById("score");
const bestEl = document.getElementById("best");
const statusEl = document.getElementById("status");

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
let stars = [];

let gameRunning = false;
let gameOver = false;
let score = 0;
let best = Number(localStorage.getItem("runnerBest") || 0);
let speed = WORLD.speedStart;
let lastTime = performance.now();
let spawnTimer = 0;
let nextSpawnAt = randomRange(WORLD.obstacleSpawnEveryMs[0], WORLD.obstacleSpawnEveryMs[1]);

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
  stars = makeStars();
  score = 0;
  speed = WORLD.speedStart;
  spawnTimer = 0;
  nextSpawnAt = randomRange(WORLD.obstacleSpawnEveryMs[0], WORLD.obstacleSpawnEveryMs[1]);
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
  if (score > best) {
    best = Math.floor(score);
    localStorage.setItem("runnerBest", String(best));
    bestEl.textContent = `Best: ${best}`;
  }
}

function update(delta) {
  if (!gameRunning) return;

  speed += WORLD.speedIncreasePerSecond * delta;
  score += delta * 10;
  updateScore();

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
    nextSpawnAt = randomRange(WORLD.obstacleSpawnEveryMs[0], WORLD.obstacleSpawnEveryMs[1]);
  }

  obstacles.forEach((ob) => {
    ob.x -= speed * delta;
  });
  obstacles = obstacles.filter((ob) => ob.x + ob.w > -10);

  stars.forEach((star) => {
    star.x -= speed * 0.2 * delta;
    if (star.x < -2) {
      star.x = canvas.width + randomRange(0, 100);
      star.y = randomRange(15, canvas.height * 0.6);
      star.r = randomRange(1, 3);
    }
  });

  for (const ob of obstacles) {
    if (isColliding(player, ob)) {
      onLose();
      break;
    }
  }
}

function draw() {
  const groundY = canvas.height - WORLD.groundHeight;

  ctx.clearRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = "rgba(255, 255, 255, 0.7)";
  stars.forEach((s) => {
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  });

  ctx.fillStyle = "#395d29";
  ctx.fillRect(0, groundY, canvas.width, WORLD.groundHeight);
  ctx.fillStyle = "#4f7d38";
  ctx.fillRect(0, groundY, canvas.width, 10);

  ctx.fillStyle = "#ffd166";
  ctx.fillRect(player.x, player.y, player.w, player.h);

  ctx.fillStyle = "#2c1e5a";
  obstacles.forEach((ob) => {
    ctx.fillRect(ob.x, ob.y, ob.w, ob.h);
  });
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

function spawnObstacle() {
  const groundY = canvas.height - WORLD.groundHeight;
  const height = randomRange(30, 85);
  const width = randomRange(24, 40);
  obstacles.push({
    x: canvas.width + randomRange(0, 50),
    y: groundY - height,
    w: width,
    h: height
  });
}

function makeStars() {
  const list = [];
  for (let i = 0; i < 70; i += 1) {
    list.push({
      x: randomRange(0, canvas.width),
      y: randomRange(15, canvas.height * 0.6),
      r: randomRange(1, 3)
    });
  }
  return list;
}

function randomRange(min, max) {
  return Math.random() * (max - min) + min;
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

canvas.addEventListener("pointerdown", jump);

resetGameState();
requestAnimationFrame(gameLoop);
