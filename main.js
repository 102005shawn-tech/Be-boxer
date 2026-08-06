// 遊戲狀態與參數
let currentRound = 1;
const maxRounds = 3;
let timeRemaining = 30;
let score = 0;
let gameInterval = null;
let isPaused = false;
let isGameRunning = false;

// 標靶與打擊火花
let activeTarget = null;
let hitParticles = [];

// 敵拳飛過來 (Inbound Flying Punch) 狀態
let activeIncomingPunch = null;

// 手部平滑插值緩衝 (Smoothing)
let smoothedHands = [];

// DOM 元素
const startScreen = document.getElementById('start-screen');
const gameScreen = document.getElementById('game-screen');
const startBtn = document.getElementById('start-btn');
const pauseBtn = document.getElementById('pause-btn');
const roundDisplay = document.getElementById('round-display');
const timerDisplay = document.getElementById('timer-display');
const scoreDisplay = document.getElementById('score-display');
const canvasContainer = document.getElementById('canvas-container');

const videoElement = document.getElementById('webcam');
const canvasElement = document.getElementById('game-canvas');
const ctx = canvasElement.getContext('2d');

const cameraManager = new CameraManager(videoElement);
let detectionManager = null;

// 自動重設 Canvas 尺寸
function resizeCanvas() {
  canvasElement.width = canvasElement.clientWidth;
  canvasElement.height = canvasElement.clientHeight;
}
window.addEventListener('resize', resizeCanvas);

// 點擊 START 啟動遊戲
startBtn.addEventListener('click', async () => {
  sfx.init();
  const ready = await cameraManager.startCamera();
  if (ready) {
    startScreen.classList.remove('active');
    gameScreen.classList.add('active');
    resizeCanvas();
    
    detectionManager = new FastDetectionManager(videoElement, handleHandResults);
    detectionManager.init();
    
    startGame();
  }
});

function startGame() {
  score = 0;
  currentRound = 1;
  isGameRunning = true;
  updateHUD();
  startRound();
}

function startRound() {
  timeRemaining = 30;
  spawnTarget();
  
  if (gameInterval) clearInterval(gameInterval);
  gameInterval = setInterval(() => {
    if (!isPaused && isGameRunning) {
      timeRemaining--;
      updateHUD();
      
      // 20% 機率觸發敵拳飛過來攻擊事件
      if (Math.random() < 0.20 && !activeIncomingPunch) {
        triggerIncomingPunch();
      }

      if (timeRemaining <= 0) {
        nextRound();
      }
    }
  }, 1000);
}

function nextRound() {
  if (currentRound < maxRounds) {
    currentRound++;
    alert(`Round ${currentRound - 1} 結束！準備進入 Round ${currentRound}！`);
    startRound();
  } else {
    endGame();
  }
}

function endGame() {
  isGameRunning = false;
  clearInterval(gameInterval);
  alert(`🥊 訓練完成！\n最終總得分：${score}`);
  location.reload();
}

function updateHUD() {
  roundDisplay.innerText = `Round ${currentRound}`;
  timerDisplay.innerText = `${timeRemaining}s`;
  scoreDisplay.innerText = `SCORE: ${score}`;
}

// 隨機生成左/右 AR 霓虹標靶
function spawnTarget() {
  const isLeft = Math.random() < 0.5;
  const padding = 120;
  const width = canvasElement.width;
  const height = canvasElement.height;

  activeTarget = {
    x: isLeft ? padding + Math.random() * (width / 2 - padding * 1.5) : width / 2 + Math.random() * (width / 2 - padding),
    y: padding + Math.random() * (height - padding * 2),
    radius: 50,
    pulse: 0
  };
}

// 觸發敵拳逼近特效 (3D Flying Punch)
function triggerIncomingPunch() {
  sfx.playAlert();
  const isLeft = Math.random() < 0.5;
  const width = canvasElement.width;
  const height = canvasElement.height;

  activeIncomingPunch = {
    startX: isLeft ? width * 0.3 : width * 0.7,
    startY: height * 0.4,
    endX: isLeft ? width * 0.2 : width * 0.8,
    endY: height * 0.5,
    progress: 0, // 0 到 1 逐漸放大逼近
    speed: 0.025 // 逼近速度
  };
}

// 生成 Hit 打擊粒子特效
function createHitEffect(x, y) {
  sfx.playHit();
  for (let i = 0; i < 12; i++) {
    hitParticles.push({
      x, y,
      vx: (Math.random() - 0.5) * 12,
      vy: (Math.random() - 0.5) * 12,
      life: 1.0,
      color: '#00ffcc'
    });
  }
}

// 手部辨識與繪製主邏輯
function handleHandResults(results) {
  ctx.clearRect(0, 0, canvasElement.width, canvasElement.height);

  if (!isGameRunning) return;

  const width = canvasElement.width;
  const height = canvasElement.height;

  // 1. 繪製 AR 霓虹標靶
  if (activeTarget) {
    activeTarget.pulse += 0.08;
    const pulseRadius = activeTarget.radius + Math.sin(activeTarget.pulse) * 5;

    // 光暈層
    ctx.beginPath();
    ctx.arc(activeTarget.x, activeTarget.y, pulseRadius + 10, 0, 2 * Math.PI);
    ctx.fillStyle = 'rgba(0, 255, 204, 0.25)';
    ctx.fill();

    // 外框
    ctx.beginPath();
    ctx.arc(activeTarget.x, activeTarget.y, pulseRadius, 0, 2 * Math.PI);
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#00ffcc';
    ctx.stroke();

    // 標靶核心
    ctx.beginPath();
    ctx.arc(activeTarget.x, activeTarget.y, 18, 0, 2 * Math.PI);
    ctx.fillStyle = '#ff0055';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();
  }

  // 2. 處理與繪製 3D 敵拳逼近特效
  if (activeIncomingPunch) {
    const p = activeIncomingPunch;
    p.progress += p.speed;

    const currentX = p.startX + (p.endX - p.startX) * p.progress;
    const currentY = p.startY + (p.endY - p.startY) * p.progress;
    const currentSize = 20 + p.progress * 130; // 從小變大，產生飛過來的視覺效果

    // 飛拳發光尾跡
    ctx.beginPath();
    ctx.arc(currentX, currentY, currentSize + 15, 0, 2 * Math.PI);
    ctx.fillStyle = `rgba(255, 0, 64, ${p.progress * 0.4})`;
    ctx.fill();

    // 敵拳本體
    ctx.beginPath();
    ctx.arc(currentX, currentY, currentSize, 0, 2 * Math.PI);
    ctx.fillStyle = '#ff0040';
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();

    // 拳頭內部標示
    ctx.fillStyle = '#ffffff';
    ctx.font = `900 ${Math.max(12, currentSize * 0.5)}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('🥊', currentX, currentY);

    // 沒閃過 / 沒擋掉被擊中
    if (p.progress >= 1) {
      canvasContainer.classList.add('hit-shake');
      setTimeout(() => canvasContainer.classList.remove('hit-shake'), 300);
      activeIncomingPunch = null;
    }
  }

  // 3. 繪製玩家拳頭 (平滑插值演算法)
  const currentDetected = [];
  if (results.multiHandLandmarks) {
    for (const landmarks of results.multiHandLandmarks) {
      const knuckle = landmarks[9]; // 中指關節（代表拳頭中心）
      currentDetected.push({
        x: (1 - knuckle.x) * width, // 翻轉 X 軸對齊鏡像
        y: knuckle.y * height
      });
    }
  }

  // 平滑化處理 (EMA Smoothing)
  if (smoothedHands.length !== currentDetected.length) {
    smoothedHands = currentDetected;
  } else {
    for (let i = 0; i < currentDetected.length; i++) {
      smoothedHands[i].x += (currentDetected[i].x - smoothedHands[i].x) * 0.65;
      smoothedHands[i].y += (currentDetected[i].y - smoothedHands[i].y) * 0.65;
    }
  }

  // 繪製玩家拳套與碰撞檢測
  for (const hand of smoothedHands) {
    // 拳套光暈
    ctx.beginPath();
    ctx.arc(hand.x, hand.y, 35, 0, 2 * Math.PI);
    ctx.fillStyle = 'rgba(0, 255, 204, 0.4)';
    ctx.fill();

    // 拳套本體
    ctx.beginPath();
    ctx.arc(hand.x, hand.y, 24, 0, 2 * Math.PI);
    ctx.fillStyle = '#00ffcc';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();

    // 擊中標靶判定
    if (activeTarget) {
      const dist = Math.hypot(hand.x - activeTarget.x, hand.y - activeTarget.y);
      if (dist < activeTarget.radius + 24) {
        score += 10;
        updateHUD();
        createHitEffect(activeTarget.x, activeTarget.y);
        spawnTarget();
      }
    }

    // 格擋敵拳判定
    if (activeIncomingPunch && activeIncomingPunch.progress > 0.4) {
      const punchX = activeIncomingPunch.startX + (activeIncomingPunch.endX - activeIncomingPunch.startX) * activeIncomingPunch.progress;
      const punchY = activeIncomingPunch.startY + (activeIncomingPunch.endY - activeIncomingPunch.startY) * activeIncomingPunch.progress;
      const distToPunch = Math.hypot(hand.x - punchX, hand.y - punchY);

      if (distToPunch < 90) { // 格擋成功
        createHitEffect(punchX, punchY);
        score += 5; // 格擋加分
        updateHUD();
        activeIncomingPunch = null;
      }
    }
  }

  // 4. 繪製 Hit 打擊火花粒子
  for (let i = hitParticles.length - 1; i >= 0; i--) {
    const pt = hitParticles[i];
    pt.x += pt.vx;
    pt.y += pt.vy;
    pt.life -= 0.05;

    if (pt.life <= 0) {
      hitParticles.splice(i, 1);
    } else {
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 5 * pt.life, 0, 2 * Math.PI);
      ctx.fillStyle = pt.color;
      ctx.fill();
    }
  }
}

// 暫停按鈕控制
pauseBtn.addEventListener('click', () => {
  isPaused = !isPaused;
  pauseBtn.innerText = isPaused ? '▶️ 繼續' : '⏸️ 暫停';
});