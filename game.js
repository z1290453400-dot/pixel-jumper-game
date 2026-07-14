const canvas = document.querySelector("#game");
const ctx = canvas.getContext("2d");
const coinText = document.querySelector("#coinText");
const lifeText = document.querySelector("#lifeText");
const timeText = document.querySelector("#timeText");
const message = document.querySelector("#message");
const restartBtn = document.querySelector("#restartBtn");

const keys = new Set();
let jumpPressed = false;
const world = { width: 2200, height: 540, gravity: 0.72 };
const start = { x: 72, y: 394 };

const platforms = [
  { x: 0, y: 500, w: 520, h: 40 },
  { x: 620, y: 452, w: 260, h: 34 },
  { x: 980, y: 392, w: 250, h: 34 },
  { x: 1340, y: 452, w: 290, h: 34 },
  { x: 1740, y: 398, w: 340, h: 34 },
  { x: 2080, y: 500, w: 180, h: 40 },
  { x: 390, y: 360, w: 170, h: 28 },
  { x: 740, y: 300, w: 150, h: 28 },
  { x: 1250, y: 275, w: 180, h: 28 },
];

const spikes = [
  { x: 540, y: 480, w: 70, h: 20 },
  { x: 900, y: 432, w: 64, h: 20 },
  { x: 1650, y: 480, w: 84, h: 20 },
];

const coins = [
  { x: 438, y: 322, r: 12, got: false },
  { x: 780, y: 262, r: 12, got: false },
  { x: 1080, y: 350, r: 12, got: false },
  { x: 1320, y: 238, r: 12, got: false },
  { x: 1860, y: 358, r: 12, got: false },
];

const goal = { x: 2140, y: 428, w: 48, h: 72 };

let player;
let cameraX;
let lives;
let gameState;
let startTime;
let lastTime;

function resetGame() {
  player = { x: start.x, y: start.y, w: 34, h: 42, vx: 0, vy: 0, grounded: false, jumpsLeft: 2, face: 1 };
  coins.forEach((coin) => { coin.got = false; });
  cameraX = 0;
  lives = 3;
  gameState = "playing";
  startTime = performance.now();
  lastTime = startTime;
  showMessage("准备出发", "收集金币，避开尖刺，抵达右侧传送门。", 1800);
  updateHud();
}

function showMessage(title, body, timeout = 0) {
  message.querySelector("strong").textContent = title;
  message.querySelector("span").textContent = body;
  message.classList.remove("hidden");
  if (timeout) {
    window.clearTimeout(showMessage.timer);
    showMessage.timer = window.setTimeout(() => message.classList.add("hidden"), timeout);
  }
}

function updateHud() {
  const collected = coins.filter((coin) => coin.got).length;
  coinText.textContent = `${collected}/${coins.length}`;
  lifeText.textContent = String(lives);
  timeText.textContent = ((performance.now() - startTime) / 1000).toFixed(1);
}

function rectsOverlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function movePlayer() {
  const left = keys.has("ArrowLeft") || keys.has("KeyA");
  const right = keys.has("ArrowRight") || keys.has("KeyD");

  if (left) player.vx -= 0.48;
  if (right) player.vx += 0.48;
  if (!left && !right) player.vx *= 0.7;
  player.vx = Math.max(-4.2, Math.min(4.2, player.vx));

  player.vy += world.gravity;
  player.x += player.vx;
  resolveHorizontalCollisions();
  player.y += player.vy;
  resolveVerticalCollisions();

  if (Math.abs(player.vx) > 0.2) player.face = player.vx > 0 ? 1 : -1;
  if (player.y > world.height + 120) loseLife();
}

function resolveHorizontalCollisions() {
  for (const block of platforms) {
    if (!rectsOverlap(player, block)) continue;
    if (player.vx > 0) player.x = block.x - player.w;
    if (player.vx < 0) player.x = block.x + block.w;
    player.vx = 0;
  }
  player.x = Math.max(0, Math.min(world.width - player.w, player.x));
}

function resolveVerticalCollisions() {
  player.grounded = false;
  for (const block of platforms) {
    if (!rectsOverlap(player, block)) continue;
    if (player.vy > 0) {
      player.y = block.y - player.h;
      player.grounded = true;
      player.jumpsLeft = 2;
    } else if (player.vy < 0) {
      player.y = block.y + block.h;
    }
    player.vy = 0;
  }
}

function loseLife() {
  lives -= 1;
  if (lives <= 0) {
    gameState = "lost";
    showMessage("挑战失败", "点击重开再试一次。", 0);
    return;
  }
  Object.assign(player, { x: start.x, y: start.y, vx: 0, vy: 0, grounded: false, jumpsLeft: 2 });
  showMessage("小心尖刺", `还剩 ${lives} 条生命。`, 1200);
}

function tryJump() {
  if (gameState !== "playing" || player.jumpsLeft <= 0) return;
  player.vy = player.grounded ? -15.2 : -13.2;
  player.grounded = false;
  player.jumpsLeft -= 1;
}

function checkItems() {
  for (const coin of coins) {
    if (coin.got) continue;
    const dx = player.x + player.w / 2 - coin.x;
    const dy = player.y + player.h / 2 - coin.y;
    if (Math.hypot(dx, dy) < coin.r + 22) coin.got = true;
  }

  for (const spike of spikes) {
    if (rectsOverlap(player, spike)) loseLife();
  }

  if (rectsOverlap(player, goal)) {
    gameState = "won";
    showMessage("通关成功", "金币越多，结算越漂亮。点击重开可再跑一次。", 0);
  }
}

function updateCamera() {
  const target = player.x + player.w / 2 - canvas.width * 0.42;
  cameraX += (target - cameraX) * 0.12;
  cameraX = Math.max(0, Math.min(world.width - canvas.width, cameraX));
}

function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  drawSky();
  ctx.save();
  ctx.translate(-Math.round(cameraX), 0);
  drawBackground();
  drawPlatforms();
  drawSpikes();
  drawCoins();
  drawGoal();
  drawPlayer();
  ctx.restore();
}

function drawSky() {
  ctx.fillStyle = "#6fc8ff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "#bfefff";
  for (let i = 0; i < 6; i += 1) {
    const x = (i * 210 - cameraX * 0.25) % 1100;
    pixelCloud(x, 64 + (i % 3) * 38);
  }
}

function drawBackground() {
  ctx.fillStyle = "#426b69";
  for (let x = -120; x < world.width + 180; x += 240) {
    ctx.fillRect(x, 418, 180, 82);
    ctx.fillRect(x + 40, 370, 100, 48);
  }
}

function drawPlatforms() {
  for (const block of platforms) {
    ctx.fillStyle = "#7b4a2a";
    ctx.fillRect(block.x, block.y, block.w, block.h);
    ctx.fillStyle = "#4a2b20";
    ctx.fillRect(block.x, block.y + block.h - 10, block.w, 10);
    ctx.fillStyle = "#62c554";
    ctx.fillRect(block.x, block.y, block.w, 10);
    for (let x = block.x; x < block.x + block.w; x += 32) {
      ctx.fillStyle = "rgba(255,255,255,0.12)";
      ctx.fillRect(x, block.y + 14, 18, 5);
    }
  }
}

function drawSpikes() {
  for (const spike of spikes) {
    ctx.fillStyle = "#ff5c6f";
    for (let x = spike.x; x < spike.x + spike.w; x += 18) {
      ctx.beginPath();
      ctx.moveTo(x, spike.y + spike.h);
      ctx.lineTo(x + 9, spike.y);
      ctx.lineTo(x + 18, spike.y + spike.h);
      ctx.closePath();
      ctx.fill();
    }
  }
}

function drawCoins() {
  for (const coin of coins) {
    if (coin.got) continue;
    ctx.fillStyle = "#ffd35a";
    ctx.fillRect(coin.x - 9, coin.y - 12, 18, 24);
    ctx.fillStyle = "#fff1a6";
    ctx.fillRect(coin.x - 3, coin.y - 8, 6, 16);
  }
}

function drawGoal() {
  ctx.fillStyle = "#322d4f";
  ctx.fillRect(goal.x, goal.y, goal.w, goal.h);
  ctx.fillStyle = "#5ee28a";
  ctx.fillRect(goal.x + 8, goal.y + 8, goal.w - 16, goal.h - 16);
  ctx.fillStyle = "#10131d";
  ctx.fillRect(goal.x + 17, goal.y + 18, 14, 36);
}

function drawPlayer() {
  ctx.fillStyle = "#24324f";
  ctx.fillRect(player.x + 4, player.y + 8, 26, 30);
  ctx.fillStyle = "#f5b46a";
  ctx.fillRect(player.x + 8, player.y, 20, 18);
  ctx.fillStyle = "#10131d";
  ctx.fillRect(player.x + (player.face > 0 ? 21 : 10), player.y + 7, 4, 4);
  ctx.fillStyle = "#d73f5b";
  ctx.fillRect(player.x + 7, player.y + 36, 8, 6);
  ctx.fillRect(player.x + 22, player.y + 36, 8, 6);
}

function pixelCloud(x, y) {
  ctx.fillRect(x, y + 14, 82, 18);
  ctx.fillRect(x + 14, y, 34, 18);
  ctx.fillRect(x + 42, y + 6, 34, 20);
}

function loop(now) {
  const delta = Math.min(32, now - lastTime);
  lastTime = now;
  if (gameState === "playing" && delta >= 0) {
    movePlayer();
    checkItems();
    updateCamera();
    updateHud();
  }
  draw();
  requestAnimationFrame(loop);
}

window.addEventListener("keydown", (event) => {
  if (["ArrowLeft", "ArrowRight", "ArrowUp", "Space"].includes(event.code)) event.preventDefault();
  if (["Space", "ArrowUp", "KeyW"].includes(event.code) && !jumpPressed) {
    jumpPressed = true;
    tryJump();
  }
  keys.add(event.code);
});

window.addEventListener("keyup", (event) => {
  if (["Space", "ArrowUp", "KeyW"].includes(event.code)) jumpPressed = false;
  keys.delete(event.code);
});

restartBtn.addEventListener("click", resetGame);

resetGame();
requestAnimationFrame(loop);
