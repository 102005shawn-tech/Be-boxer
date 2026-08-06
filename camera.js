class CameraManager {
  constructor(videoElement) {
    this.video = videoElement;
  }

  async startCamera() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: 1280, height: 720, frameRate: { ideal: 60, max: 60 } },
        audio: false
      });
      this.video.srcObject = stream;
      return new Promise((resolve) => {
        this.video.onloadedmetadata = () => resolve(true);
      });
    } catch (err) {
      alert("請允許開啟攝影機權限以進行拳擊訓練！");
      console.error("Camera access error:", err);
      return false;
    }
  }
}

class FastDetectionManager {
  constructor(videoElement, onHandsDetected) {
    this.video = videoElement;
    this.onHandsDetected = onHandsDetected;
    this.hands = null;
    this.isProcessing = false;
  }

  init() {
    this.hands = new Hands({
      locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`
    });

    // 極速低延遲配置
    this.hands.setOptions({
      maxNumHands: 2,
      modelComplexity: 0, // 0 = Lite (最快偵測速度)
      minDetectionConfidence: 0.5,
      minTrackingConfidence: 0.5
    });

    this.hands.onResults((results) => {
      this.onHandsDetected(results);
      this.isProcessing = false;
    });

    // 啟動動態幀跳過 (Dynamic Frame Processing)
    const processFrame = async () => {
      if (this.video.readyState >= 2 && !this.isProcessing) {
        this.isProcessing = true;
        await this.hands.send({ image: this.video });
      }
      requestAnimationFrame(processFrame);
    };
    requestAnimationFrame(processFrame);
  }
}