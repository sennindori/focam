import React, { useRef, useEffect, useState } from 'react';
import { 
  Camera, 
  RotateCw, 
  Check, 
  Sun, 
  Plus, 
  Minus, 
  RefreshCw, 
  Grid3X3, 
  Eye, 
  AlertTriangle, 
  Focus, 
  Sparkles,
  Download,
  Info
} from 'lucide-react';
import { GridConfig, LayerConfig, CameraDevice, GalleryItem } from '../types';

interface CameraViewfinderProps {
  gridConfig: GridConfig;
  layerConfig: LayerConfig;
  brightness: number;
  setBrightness: React.Dispatch<React.SetStateAction<number>>;
  zoomFactor: number;
  setZoomFactor: React.Dispatch<React.SetStateAction<number>>;
  onCapture: (dataUrl: string) => void;
  selectedDeviceId: string;
  setSelectedDeviceId: (id: string) => void;
  cameraDevices: CameraDevice[];
  setCameraDevices: (devices: CameraDevice[]) => void;
}

export default function CameraViewfinder({
  gridConfig,
  layerConfig,
  brightness,
  setBrightness,
  zoomFactor,
  setZoomFactor,
  onCapture,
  selectedDeviceId,
  setSelectedDeviceId,
  cameraDevices,
  setCameraDevices,
}: CameraViewfinderProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const displayCanvasRef = useRef<HTMLCanvasElement>(null);
  const animationFrameRef = useRef<number | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isVirtualMode, setIsVirtualMode] = useState(false);
  const [activeResolution, setActiveResolution] = useState<{ w: number; h: number } | null>(null);
  const [isCapturingFlash, setIsCapturingFlash] = useState(false);
  const [exportWithOverlays, setExportWithOverlays] = useState(false);

  // Forced Center Focus States
  const [isFocusing, setIsFocusing] = useState(false);
  const [focusProgress, setFocusProgress] = useState(1.0); // 1.0 = normal, larger numbers represent focus sweep range
  const [focusLockFlash, setFocusLockFlash] = useState(false);

  // Camera output target resolution
  const [resolutionPreset, setResolutionPreset] = useState<'1k' | '2k' | '4k' | '8k' | 'max'>('1k');

  const getExportSize = (preset: '1k' | '2k' | '4k' | '8k' | 'max') => {
    switch (preset) {
      case '1k': return 1080;
      case '2k': return 2048;
      case '4k': return 3840;
      case '8k': return 7680;
      case 'max': {
        if (activeResolution) {
          return Math.min(activeResolution.w, activeResolution.h);
        }
        return 2048; // Default fallback
      }
    }
  };

  // Load custom reference image for layer feature
  const refImageElementRef = useRef<HTMLImageElement | null>(null);

  // Initialize reference image element when src changes
  useEffect(() => {
    if (layerConfig.referenceImageSrc) {
      const img = new Image();
      img.src = layerConfig.referenceImageSrc;
      img.onload = () => {
        refImageElementRef.current = img;
      };
      img.onerror = () => {
        console.error('Failed to load reference overlay image.');
        refImageElementRef.current = null;
      };
    } else {
      refImageElementRef.current = null;
    }
  }, [layerConfig.referenceImageSrc]);

  // Enumerate camera devices
  useEffect(() => {
    async function getDevices() {
      try {
        // Request initial permission to get system labels
        await navigator.mediaDevices.getUserMedia({ video: true }).catch(() => {});
        
        const devices = await navigator.mediaDevices.enumerateDevices();
        const videoInputs = devices
          .filter(d => d.kind === 'videoinput')
          .map(d => ({
            deviceId: d.deviceId,
            label: d.label || `Camera ${d.deviceId.slice(0, 5)}`
          }));
        
        setCameraDevices(videoInputs);
        if (videoInputs.length > 0 && !selectedDeviceId) {
          // Default to back camera if available, or first device
          const backCam = videoInputs.find(d => d.label.toLowerCase().includes('back') || d.label.toLowerCase().includes('environment'));
          setSelectedDeviceId(backCam ? backCam.deviceId : videoInputs[0].deviceId);
        }
      } catch (err) {
        console.error('Error fetching input devices:', err);
      }
    }
    getDevices();
  }, [setCameraDevices, selectedDeviceId, setSelectedDeviceId]);

  // Start Camera Stream
  useEffect(() => {
    let active = true;

    if (isVirtualMode) {
      setIsLoading(false);
      setErrorMsg(null);
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
        streamRef.current = null;
      }
      return;
    }

    setIsLoading(true);
    setErrorMsg(null);

    async function startCamera() {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
      }

      const getPresetWidthHeight = (p: '1k' | '2k' | '4k' | '8k' | 'max') => {
        switch (p) {
          case '1k':
            return { width: { ideal: 1920 }, height: { ideal: 1080 } };
          case '2k':
            return { width: { ideal: 2560 }, height: { ideal: 1440 } };
          case '4k':
            return { width: { ideal: 3840 }, height: { ideal: 2160 } };
          case '8k':
            return { width: { ideal: 7680 }, height: { ideal: 4320 } };
          case 'max':
            return { width: { ideal: 9999 }, height: { ideal: 9999 } };
          default:
            return { width: { ideal: 1920 }, height: { ideal: 1080 } };
        }
      };

      const resConstraints = getPresetWidthHeight(resolutionPreset);
      const constraints: MediaStreamConstraints = {
        video: selectedDeviceId 
          ? { deviceId: { exact: selectedDeviceId }, ...resConstraints }
          : { facingMode: 'environment', ...resConstraints }
      };

      try {
        const stream = await navigator.mediaDevices.getUserMedia(constraints);
        if (!active) {
          stream.getTracks().forEach(t => t.stop());
          return;
        }

        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(e => console.log('video play error', e));
        }

        // Apply focus lock constraints if supported by the browser on the physical track
        const track = stream.getVideoTracks()[0];
        if (track) {
          const cap = (track.getCapabilities?.() || {}) as any;
          // Attempt to lock focus mode to continuous/manual auto focusing
          const constr: any = {};
          if (cap.focusMode?.includes('continuous')) {
            constr.focusMode = 'continuous';
          }
          if (Object.keys(constr).length > 0) {
            track.applyConstraints({ advanced: [constr] }).catch(err => {
              console.log('Unable to apply focus lock constraints:', err);
            });
          }

          const settings = track.getSettings();
          if (settings.width && settings.height) {
            setActiveResolution({ w: settings.width, h: settings.height });
          }
        }

        setIsLoading(false);
      } catch (err: any) {
        console.error('Camera capture error', err);
        setErrorMsg(
          err.name === 'NotAllowedError' 
            ? 'カメラへのアクセスが拒否されました。ブラウザの設定でカメラ権限を許可してください。'
            : `カメラの起動に失敗しました: ${err.message || '未定義のエラー'}`
        );
        setIsLoading(false);
      }
    }

    startCamera();

    return () => {
      active = false;
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
      }
    };
  }, [selectedDeviceId, isVirtualMode, resolutionPreset]);

  // Draw virtual high-fidelity simulation calibration pattern on canvas
  const drawVirtualCalibrationFeed = (ctx: CanvasRenderingContext2D, w: number, h: number, time: number) => {
    // Fill deep dark tech background
    ctx.fillStyle = '#060608';
    ctx.fillRect(0, 0, w, h);

    // Dynamic rotation angle
    const angle = time * 0.0004;

    ctx.save();
    // Center point
    const cx = w / 2;
    const cy = h / 2;
    ctx.translate(cx, cy);
    
    // Apply zoom scaling directly to virtual target for incredibly satisfying tactile feedback!
    // At zoomFactor = 1.0, scale is base. At higher zoomFactor, we scale up!
    const virtualScale = zoomFactor * 0.85;
    ctx.scale(virtualScale, virtualScale);
    
    // Rotate very slowly 
    ctx.rotate(angle);

    // 1. Draw concentric target rings representing focus & lens circles
    ctx.strokeStyle = '#222226';
    ctx.lineWidth = 1.5;
    for (let r = 50; r <= 350; r += 50) {
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 2. Siemens Star (Siemens Resolution Target sectors for lens calibration check)
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.04)'; // Extremely subtle yellow neon
    ctx.fillStyle = 'rgba(250, 204, 21, 0.02)';
    const sectors = 36;
    for (let i = 0; i < sectors; i++) {
      if (i % 2 === 0) {
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, 300, (i * Math.PI * 2) / sectors, ((i + 1) * Math.PI * 2) / sectors);
        ctx.lineTo(0, 0);
        ctx.fill();
        ctx.stroke();
      }
    }

    // 3. Central Resolution grid blocks
    ctx.strokeStyle = '#facc1530'; // slate yellow accents
    ctx.lineWidth = 1;
    ctx.strokeRect(-120, -120, 240, 240);
    ctx.strokeRect(-60, -60, 120, 120);
    
    // 4. Fine focal hatch lines
    ctx.strokeStyle = '#33333f';
    ctx.beginPath();
    ctx.moveTo(-250, 0); ctx.lineTo(250, 0);
    ctx.moveTo(0, -250); ctx.lineTo(0, 250);
    ctx.stroke();

    // Minor ticks on axes
    ctx.fillStyle = '#666';
    for (let x = -200; x <= 200; x += 20) {
      if (x === 0) continue;
      ctx.fillRect(x - 0.5, -4, 1, 8);
      ctx.fillRect(-4, x - 0.5, 8, 1);
    }

    // 5. Draw a beautiful stylized "Calibrated Lens Object" Mockup in center
    ctx.rotate(-angle * 1.5); // spin contrastingly
    ctx.strokeStyle = '#55555c';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 32, 0, Math.PI * 2);
    ctx.stroke();
    
    ctx.fillStyle = '#121216';
    ctx.beginPath();
    ctx.arc(0, 0, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Central core
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(0, 0, 4, 0, Math.PI * 2);
    ctx.fill();

    // Radial microcircuit paths going outwards
    ctx.strokeStyle = '#33333c';
    ctx.lineWidth = 1;
    for (let r = 0; r < 8; r++) {
      const pathAngle = (r * Math.PI) / 4;
      const cos = Math.cos(pathAngle);
      const sin = Math.sin(pathAngle);
      ctx.beginPath();
      ctx.moveTo(32 * cos, 32 * sin);
      ctx.lineTo(80 * cos, 80 * sin);
      ctx.stroke();
      
      // Node endpoints
      ctx.fillStyle = '#444';
      ctx.beginPath();
      ctx.arc(80 * cos, 80 * sin, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();

    // 6. Static non-rotating HUD metadata inside simulated view
    ctx.font = '7px "JetBrains Mono", monospace';
    ctx.fillStyle = 'rgba(250, 204, 21, 0.45)';
    ctx.textAlign = 'right';
    ctx.fillText('EMULATED MATRIX FEED_v2.6', w - 15, h - 25);
    ctx.fillText('LOCK STATE: ' + (focusLockFlash ? 'SUCCESS_SECURED_ALIGN' : isFocusing ? 'CALIBRATING_FOCUS...' : 'INTELLIGENT_WAIT_ON'), w - 15, h - 15);
    
    ctx.textAlign = 'left';
    ctx.fillText('SYS_TIME: ' + new Date().toISOString().slice(11, 19), 15, h - 15);
  };

  // Render loop on Canvas
  useEffect(() => {
    const video = videoRef.current;
    const canvas = displayCanvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let localAnimFrame: number;

    const render = (time: number) => {
      const cw = canvas.width;
      const ch = canvas.height;

      // Clear canvas
      ctx.clearRect(0, 0, cw, ch);

      if (isVirtualMode) {
        // Render beautiful simulated calibration matrix
        ctx.save();
        ctx.filter = `brightness(${brightness}%)`;
        drawVirtualCalibrationFeed(ctx, cw, ch, time);
        ctx.restore();
      } else if (video && video.readyState === video.HAVE_ENOUGH_DATA) {
        // Source Video Dimensions
        const vw = video.videoWidth;
        const vh = video.videoHeight;

        // 1:1 Aspect Crop
        const baseSize = Math.min(vw, vh);
        
        // Apply zoom factor (e.g. 4.4x)
        const cropSize = baseSize / zoomFactor;

        // Calculate center Coordinates
        const sx = (vw - cropSize) / 2;
        const sy = (vh - cropSize) / 2;

        // Set Brightness Filter onto Canvas operations
        ctx.save();
        ctx.filter = `brightness(${brightness}%)`;

        // Draw cropped zoom frame onto square canvas
        ctx.drawImage(video, sx, sy, cropSize, cropSize, 0, 0, cw, ch);
        ctx.restore();
      } else {
        // Flat background while waiting for hardware link
        ctx.fillStyle = '#060608';
        ctx.fillRect(0, 0, cw, ch);
        
        ctx.font = '10px "JetBrains Mono", monospace';
        ctx.fillStyle = '#444';
        ctx.textAlign = 'center';
        ctx.fillText('CONNECTING HARDWARE LINK...', cw / 2, ch / 2 - 10);
        ctx.fillText('(OR ENABLE VIRTUAL MODEL)', cw / 2, cw / 2 + 10);
      }

      // Separate drawing for layout grids & reference overlay layers, which can optionally be captured or rendered directly
      // Draw Reference Image layer onto viewfinder
      if (layerConfig.useReferenceImage && refImageElementRef.current) {
        ctx.save();
        ctx.globalAlpha = layerConfig.opacity;
        
        // Apply custom offset & scale to reference image layer
        const rw = cw * layerConfig.scale;
        const rh = ch * layerConfig.scale;
        const rx = (cw - rw) / 2 + layerConfig.offsetX;
        const ry = (ch - rh) / 2 + layerConfig.offsetY;

        ctx.drawImage(refImageElementRef.current, rx, ry, rw, rh);
        ctx.restore();
      }

      // Draw Built-in Shape Guides/Contours
      drawPresetGuide(ctx, cw, ch, layerConfig);

      // Draw Grid Overlay
      drawGridView(ctx, cw, ch, gridConfig);

      // Draw central focus rectangle indicating focus locked precisely in center
      drawCenterFocusTarget(ctx, cw, ch);

      localAnimFrame = requestAnimationFrame(render);
    };

    localAnimFrame = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(localAnimFrame);
    };
  }, [gridConfig, layerConfig, brightness, zoomFactor, focusProgress, isFocusing, focusLockFlash, isVirtualMode]);

  // Sound effect generator for shutter click (Synthesized Web Audio API)
  const playShutterSound = () => {
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      const audioCtx = new AudioCtx();
      
      // White noise for shutter snap
      const bufferSize = audioCtx.sampleRate * 0.12; // 0.12 second snap
      const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      
      const noiseNode = audioCtx.createBufferSource();
      noiseNode.buffer = buffer;
      
      // Filter for standard camera click frequencies
      const filterNode = audioCtx.createBiquadFilter();
      filterNode.type = 'bandpass';
      filterNode.frequency.value = 1200;
      filterNode.Q.value = 1.8;
      
      // Gain envelope
      const gainNode = audioCtx.createGain();
      gainNode.gain.setValueAtTime(0.6, audioCtx.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.12);
      
      noiseNode.connect(filterNode);
      filterNode.connect(gainNode);
      gainNode.connect(audioCtx.destination);
      
      noiseNode.start();
    } catch (e) {
      console.log('Audio Context failed', e);
    }
  };

  // Capture Snapshot Action
  const handleCaptureSnapshot = () => {
    const mainCanvas = displayCanvasRef.current;
    const video = videoRef.current;
    if (!mainCanvas || (!video && !isVirtualMode)) return;

    playShutterSound();
    setIsCapturingFlash(true);
    setTimeout(() => setIsCapturingFlash(false), 200);

    // Create export canvas to generate pristine 1:1 shot
    const exportCanvas = document.createElement('canvas');
    const targetSize = getExportSize(resolutionPreset);
    exportCanvas.width = targetSize;
    exportCanvas.height = targetSize;
    const exportCtx = exportCanvas.getContext('2d');
    
    if (exportCtx) {
      if (exportWithOverlays || isVirtualMode) {
        // Capture exact canvas with grids & guides overlaid
        exportCtx.drawImage(mainCanvas, 0, 0, targetSize, targetSize);
      } else if (video) {
        // Capture reference pure photo with center 4.4x zoom and brightness filter applied
        const vw = video.videoWidth;
        const vh = video.videoHeight;
        const baseSize = Math.min(vw, vh);
        const cropSize = baseSize / zoomFactor;
        const sx = (vw - cropSize) / 2;
        const sy = (vh - cropSize) / 2;

        exportCtx.save();
        exportCtx.filter = `brightness(${brightness}%)`;
        exportCtx.drawImage(video, sx, sy, cropSize, cropSize, 0, 0, targetSize, targetSize);
        exportCtx.restore();
      }

      const capturedDataUrl = exportCanvas.toDataURL('image/jpeg', 0.95);
      onCapture(capturedDataUrl);
    }
  };

  // Preset guide draws helper
  const drawPresetGuide = (ctx: CanvasRenderingContext2D, w: number, h: number, config: LayerConfig) => {
    if (config.presetGuide === 'none') return;

    ctx.save();
    ctx.strokeStyle = config.guideColor;
    ctx.globalAlpha = config.guideOpacity;
    ctx.lineWidth = 2.5;

    if (config.presetGuide === 'center-circle') {
      ctx.beginPath();
      // Draw outer circle
      ctx.arc(w / 2, h / 2, w * 0.35, 0, Math.PI * 2);
      ctx.stroke();
      
      // Draw inner target dot
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, 6, 0, Math.PI * 2);
      ctx.fillStyle = config.guideColor;
      ctx.fill();
    } 
    else if (config.presetGuide === 'document-card') {
      const cardW = w * 0.8;
      const cardH = h * 0.52;
      const cx = (w - cardW) / 2;
      const cy = (h - cardH) / 2;

      // Draw rounded card alignment template
      ctx.beginPath();
      ctx.roundRect?.(cx, cy, cardW, cardH, 16);
      ctx.stroke();

      // Info line
      ctx.font = '12px "JetBrains Mono", monospace';
      ctx.fillStyle = config.guideColor;
      ctx.textAlign = 'center';
      ctx.fillText('DOCUMENT ALIGNMENT FRAME / ID CARD', w / 2, cy - 12);
    } 
    else if (config.presetGuide === 'dental-arch') {
      // Draw perfect arc representing dental profile / specialized trace curve
      ctx.beginPath();
      ctx.moveTo(w * 0.15, h * 0.75);
      ctx.bezierCurveTo(w * 0.15, h * 0.2, w * 0.85, h * 0.2, w * 0.85, h * 0.75);
      ctx.stroke();

      // Horizontal reference matching line
      ctx.beginPath();
      ctx.setLineDash([4, 6]);
      ctx.moveTo(w * 0.1, h * 0.5);
      ctx.lineTo(w * 0.9, h * 0.5);
      ctx.stroke();
    } 
    else if (config.presetGuide === 'precision-crosshair') {
      const size = w * 0.15;
      ctx.lineWidth = 1.5;

      // Visual crosshairs
      ctx.beginPath();
      ctx.moveTo(w / 2 - size, h / 2);
      ctx.lineTo(w / 2 + size, h / 2);
      ctx.moveTo(w / 2, h / 2 - size);
      ctx.lineTo(w / 2, h / 2 + size);
      ctx.stroke();

      // Bordered target rings
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, size * 0.5, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();
  };

  // Custom grid draws helper
  const drawGridView = (ctx: CanvasRenderingContext2D, w: number, h: number, config: GridConfig) => {
    if (config.type === 'none') return;

    ctx.save();
    ctx.strokeStyle = config.color;
    ctx.globalAlpha = config.opacity;
    ctx.lineWidth = 1.2;

    if (config.style === 'dashed') {
      ctx.setLineDash([6, 8]);
    } else {
      ctx.setLineDash([]);
    }

    if (config.type === '3x3') {
      // Rule of thirds
      const step = w / 3;
      for (let i = 1; i < 3; i++) {
        // Vertical lines
        ctx.beginPath();
        ctx.moveTo(step * i, 0);
        ctx.lineTo(step * i, h);
        ctx.stroke();

        // Horizontal lines
        ctx.beginPath();
        ctx.moveTo(0, step * i);
        ctx.lineTo(w, step * i);
        ctx.stroke();
      }
    } 
    else if (config.type === '4x4') {
      // Quad grid
      const step = w / 4;
      for (let i = 1; i < 4; i++) {
        ctx.beginPath();
        ctx.moveTo(step * i, 0);
        ctx.lineTo(step * i, h);
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(0, step * i);
        ctx.lineTo(w, step * i);
        ctx.stroke();
      }
    } 
    else if (config.type === 'crosshair') {
      // Simple full axis crosshair
      ctx.beginPath();
      ctx.moveTo(w / 2, 0);
      ctx.lineTo(w / 2, h);
      ctx.moveTo(0, h / 2);
      ctx.lineTo(w, h / 2);
      ctx.stroke();
    } 
    else if (config.type === 'target-circle') {
      // Concentric circles with center ticks
      const radii = [w * 0.15, w * 0.3, w * 0.45];
      radii.forEach(radius => {
        ctx.beginPath();
        ctx.arc(w / 2, h / 2, radius, 0, Math.PI * 2);
        ctx.stroke();
      });

      // Subtle axis lines
      ctx.beginPath();
      ctx.moveTo(w / 2, h * 0.05);
      ctx.lineTo(w / 2, h * 0.95);
      ctx.moveTo(w * 0.05, h / 2);
      ctx.lineTo(w * 0.95, h / 2);
      ctx.stroke();
    } 
    else if (config.type === 'golden-ratio') {
      // Golden spiral or phi grid alignment
      const phi = 0.618;
      const x1 = w * (1 - phi);
      const x2 = w * phi;
      const y1 = h * (1 - phi);
      const y2 = h * phi;

      [x1, x2].forEach(x => {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      });

      [y1, y2].forEach(y => {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      });
    }

    ctx.restore();
  };

  // Synth Beep for initial autofocus command
  const playFocusBeep = () => {
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      const audioCtx = new AudioCtx();
      
      const osc = audioCtx.createOscillator();
      const gainNode = audioCtx.createGain();
      
      osc.type = 'sine';
      osc.frequency.setValueAtTime(2200, audioCtx.currentTime); // High pitch crisp beep
      
      gainNode.gain.setValueAtTime(0.08, audioCtx.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.12);
      
      osc.connect(gainNode);
      gainNode.connect(audioCtx.destination);
      
      osc.start();
      osc.stop(audioCtx.currentTime + 0.12);
    } catch (e) {
      console.log('Focus audio beep failed', e);
    }
  };

  // Synth Chime for successful autofocus lock
  const playFocusLockChime = () => {
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      const audioCtx = new AudioCtx();
      const now = audioCtx.currentTime;
      
      // Classic double-beep electronic focus confirmations
      [0.0, 0.07].forEach((delay, idx) => {
        const osc = audioCtx.createOscillator();
        const gainNode = audioCtx.createGain();
        
        osc.type = 'sine';
        osc.frequency.setValueAtTime(2936.65, now + delay); // D7 note high synth
        
        gainNode.gain.setValueAtTime(idx === 0 ? 0.08 : 0.12, now + delay);
        gainNode.gain.exponentialRampToValueAtTime(0.001, now + delay + 0.08);
        
        osc.connect(gainNode);
        gainNode.connect(audioCtx.destination);
        
        osc.start(now + delay);
        osc.stop(now + delay + 0.08);
      });
    } catch (e) {
      console.log('Focus lock chime failed', e);
    }
  };

  // Trigger Center forced focus process
  const handleForceCenterFocus = async () => {
    if (isFocusing) return;
    setIsFocusing(true);
    setFocusProgress(2.6); // Start wide and focus down

    playFocusBeep();

    // Try applying camera hardware focus locks/resets if browser and device supports them
    try {
      if (streamRef.current) {
        const track = streamRef.current.getVideoTracks()[0];
        if (track) {
          const cap = (track.getCapabilities?.() || {}) as any;
          if (cap.focusMode?.includes('single-shot')) {
            await track.applyConstraints({ advanced: [{ focusMode: 'single-shot' }] as any });
          } else if (cap.focusMode?.includes('continuous')) {
            // Trigger temporary manual shift to force active recalculation of autofocus
            await track.applyConstraints({ advanced: [{ focusMode: 'manual' }] as any });
            await track.applyConstraints({ advanced: [{ focusMode: 'continuous' }] as any });
          }
        }
      }
    } catch (e) {
      console.log('Camera hardware focus api not available / unsupported on this client', e);
    }

    // Shrinking visual feedback loop
    let currentScale = 2.6;
    const interval = setInterval(() => {
      currentScale -= 0.15;
      if (currentScale <= 1.0) {
        clearInterval(interval);
        setFocusProgress(1.0);
        setIsFocusing(false);
        setFocusLockFlash(true);
        setTimeout(() => setFocusLockFlash(false), 900);
        playFocusLockChime();
      } else {
        setFocusProgress(currentScale);
      }
    }, 35);
  };

  // Find current camera status & toggle
  const isFrontCameraByLabel = (label: string) => {
    const lbl = (label || '').toLowerCase();
    return lbl.includes('front') || lbl.includes('user') || lbl.includes('in') || lbl.includes('フロント') || lbl.includes('イン') || lbl.includes('facetime');
  };

  const currentDevice = cameraDevices.find(d => d.deviceId === selectedDeviceId);
  const isCurrentlyFront = currentDevice ? isFrontCameraByLabel(currentDevice.label) : false;

  const setCameraByType = (front: boolean) => {
    // Attempt to locate a matching device based on labeling
    const targets = cameraDevices.filter(d => isFrontCameraByLabel(d.label) === front);
    if (targets.length > 0) {
      const different = targets.find(d => d.deviceId !== selectedDeviceId);
      setSelectedDeviceId(different ? different.deviceId : targets[0].deviceId);
    } else {
      // Fallback: If no direct label match for orientation, cycle devices if multiple are detected
      if (cameraDevices.length > 1) {
        const different = cameraDevices.find(d => d.deviceId !== selectedDeviceId);
        if (different) {
          setSelectedDeviceId(different.deviceId);
        }
      }
    }
  };

  const handleToggleCamera = () => {
    if (cameraDevices.length <= 1) return;
    
    // Find index of current device
    const currentIndex = cameraDevices.findIndex(d => d.deviceId === selectedDeviceId);
    if (currentIndex === -1) {
      setSelectedDeviceId(cameraDevices[0].deviceId);
      return;
    }

    // Try to find a camera with the opposite orientation
    const opposingDevice = cameraDevices.find((d, idx) => {
      if (idx === currentIndex) return false;
      return isFrontCameraByLabel(d.label) !== isCurrentlyFront;
    });

    if (opposingDevice) {
      setSelectedDeviceId(opposingDevice.deviceId);
    } else {
      // Just cycle to next device
      const nextIndex = (currentIndex + 1) % cameraDevices.length;
      setSelectedDeviceId(cameraDevices[nextIndex].deviceId);
    }
  };

  // Center Lock focus visual target
  const drawCenterFocusTarget = (ctx: CanvasRenderingContext2D, w: number, h: number) => {
    ctx.save();
    
    // Choose neon color depending on the active stage
    let focusColor = '#facc15'; // neon yellow
    if (focusLockFlash) {
      focusColor = '#22c55e'; // secure lock green-500
    } else if (isFocusing) {
      focusColor = '#f59e0b'; // amber focusing status
    }
    
    ctx.strokeStyle = focusColor;
    ctx.lineWidth = focusLockFlash ? 3.0 : 2.0;
    ctx.shadowBlur = focusLockFlash ? 14 : 6;
    ctx.shadowColor = focusColor + 'aa';

    const baseBoxSize = 48;
    const boxSize = baseBoxSize * focusProgress;
    const bracketSize = Math.max(6, 12 * (focusProgress * 0.7));
    const cx = w / 2;
    const cy = h / 2;

    const left = cx - boxSize / 2;
    const right = cx + boxSize / 2;
    const top = cy - boxSize / 2;
    const bottom = cy + boxSize / 2;

    // Top-Left corner bracket
    ctx.beginPath();
    ctx.moveTo(left, top + bracketSize);
    ctx.lineTo(left, top);
    ctx.lineTo(left + bracketSize, top);
    ctx.stroke();

    // Top-Right corner bracket
    ctx.beginPath();
    ctx.moveTo(right, top + bracketSize);
    ctx.lineTo(right, top);
    ctx.lineTo(right - bracketSize, top);
    ctx.stroke();

    // Bottom-Left corner bracket
    ctx.beginPath();
    ctx.moveTo(left, bottom - bracketSize);
    ctx.lineTo(left, bottom);
    ctx.lineTo(left + bracketSize, bottom);
    ctx.stroke();

    // Bottom-Right corner
    ctx.beginPath();
    ctx.moveTo(right, bottom - bracketSize);
    ctx.lineTo(right, bottom);
    ctx.lineTo(right - bracketSize, bottom);
    ctx.stroke();

    // Small active focus target dot inside brackets
    ctx.beginPath();
    ctx.arc(cx, cy, 3 * focusProgress, 0, Math.PI * 2);
    ctx.fillStyle = focusColor;
    ctx.shadowBlur = 4;
    ctx.fill();

    ctx.restore();
  };

  return (
    <div id="camera-viewport-card" className="flex flex-col items-center bg-[#0F0F0F] border border-[#222] rounded-2xl p-5 md:p-6 shadow-2xl relative w-full max-w-lg mx-auto">
      
      {/* Hidden original camera stream video holder */}
      <video
        ref={videoRef}
        playsInline
        muted
        style={{ display: 'none' }}
      />

      {/* TACTILE HARDWARE CAMERA SWITCH (APERTURE PATH CONTROLS AT TOP) */}
      <div className="w-full mb-4 bg-[#141414] border border-[#222] rounded-xl p-2.5 flex items-center justify-between shadow-inner">
        <div className="flex items-center gap-2 pl-1">
          <div className={`w-1.5 h-1.5 rounded-full transition-colors duration-300 ${isLoading ? 'bg-amber-400 animate-pulse' : isVirtualMode ? 'bg-blue-400' : 'bg-green-400 font-bold'}`} />
          <span className="font-mono text-[8px] tracking-widest text-[#666] uppercase">
            {isVirtualMode ? 'APERTURE (VIRTUAL)' : 'APERTURE PATH'}
          </span>
        </div>
        
        <div className="flex bg-[#0A0A0A] border border-[#222] rounded-lg p-0.5 relative gap-1">
          {isVirtualMode && (
            <button
              onClick={() => {
                setIsVirtualMode(false);
                setIsLoading(true);
                setErrorMsg(null);
                // force camera init
                setSelectedDeviceId(selectedDeviceId || (cameraDevices[0]?.deviceId ?? ''));
              }}
              className="px-2.5 py-1 bg-blue-500/10 hover:bg-blue-500/20 border border-blue-500/20 text-blue-400 rounded text-[7.5px] font-mono tracking-wider uppercase transition cursor-pointer"
              title="実機カメラの接続を再試行"
            >
              USE HARDWARE
            </button>
          )}

          <div className="flex bg-[#0A0A0A] rounded relative w-[170px]">
            <button
              onClick={() => setCameraByType(false)}
              disabled={isLoading || isVirtualMode}
              className={`flex-1 font-mono text-[8px] tracking-wider py-1.5 rounded-md uppercase transition-all duration-200 select-none cursor-pointer text-center ${
                !isCurrentlyFront && !isLoading && !isVirtualMode
                  ? 'bg-yellow-400 text-black font-bold shadow-md shadow-yellow-400/20' 
                  : 'text-[#555] hover:text-white disabled:opacity-30'
              }`}
              title={isVirtualMode ? "仮想モードのため無効です" : "アウトカメラ（外側）を選択"}
            >
              REAR (OUT)
            </button>
            <button
              onClick={() => setCameraByType(true)}
              disabled={isLoading || isVirtualMode}
              className={`flex-1 font-mono text-[8px] tracking-wider py-1.5 rounded-md uppercase transition-all duration-200 select-none cursor-pointer text-center ${
                isCurrentlyFront && !isLoading && !isVirtualMode
                  ? 'bg-yellow-400 text-black font-bold shadow-md shadow-yellow-400/20' 
                  : 'text-[#555] hover:text-white disabled:opacity-30'
              }`}
              title={isVirtualMode ? "仮想モードのため無効です" : "インカメラ（内側）を選択"}
            >
              FRONT (IN)
            </button>
          </div>
        </div>
      </div>


      {/* Primary 1:1 Viewfinder Window Frame */}
      <div className="relative w-full aspect-square bg-[#1A1A1A] rounded-xl border border-[#333] shadow-inner overflow-hidden select-none hover:border-[#444] transition-colors">
        
        {/* Real-time Render Canvas */}
        <canvas
          ref={displayCanvasRef}
          width={1024}
          height={1024}
          className="w-full h-full object-cover rounded-xl block bg-black"
        />

        {/* HIGH-END SIMULATED HARDWARE METADATA HUD OVERLAYS */}
        <div className="absolute top-3.5 left-3.5 font-mono text-[7.5px] sm:text-[8px] tracking-[0.16em] text-white/70 uppercase pointer-events-none drop-shadow-[0_1px_2px_rgba(0,0,0,0.8)] flex flex-col gap-1 select-none">
          <div>RATIO • 1:1 SQUARE</div>
          <div>ZOOM • {zoomFactor.toFixed(1)}x</div>
          <div>EXPOSURE • {brightness}%</div>
          <div>CAMERA • {isVirtualMode ? 'VIRTUAL (SYS_SIM)' : isCurrentlyFront ? 'FRONT (IN)' : 'REAR (OUT)'}</div>
          <div>TARGET • {resolutionPreset.toUpperCase()} ({getExportSize(resolutionPreset)} SQ)</div>
        </div>

        {/* Floating Quick Camera Switch Slide Switch */}
        {cameraDevices.length > 1 && !isVirtualMode && (
          <div className="absolute top-3.5 right-3.5 flex items-center gap-1 bg-black/70 border border-[#333] hover:border-yellow-400 rounded-full p-1 shadow-md z-30 backdrop-blur-md select-none pointer-events-auto transition">
            <span className={`font-mono text-[7px] tracking-wider pl-1.5 transition-colors duration-150 ${isCurrentlyFront ? 'text-yellow-400 font-bold' : 'text-white/40'}`}>IN</span>
            <button
              onClick={() => setCameraByType(!isCurrentlyFront)}
              className="relative w-8 h-4.5 bg-[#1A1A1A] hover:bg-black rounded-full border border-[#333] p-0.5 transition-colors cursor-pointer flex items-center"
              title={`カメラ切り替え: 現在 ${isCurrentlyFront ? 'インカメラ' : 'アウトカメラ'}`}
            >
              <div 
                className={`w-3.2 h-3.2 rounded-full shadow-md transition-transform duration-200 transform border border-white/10 ${
                  isCurrentlyFront ? 'translate-x-[0.5px] bg-yellow-400' : 'translate-x-[12px] bg-white'
                }`} 
              />
            </button>
            <span className={`font-mono text-[7px] tracking-wider pr-1.5 transition-colors duration-150 ${!isCurrentlyFront ? 'text-yellow-400 font-bold' : 'text-white/40'}`}>OUT</span>
          </div>
        )}

        {/* Shutter capture flash animation overlay */}
        {isCapturingFlash && (
          <div className="absolute inset-0 bg-white z-40 transition-opacity duration-100 ease-out pointer-events-none" />
        )}

        {/* Loading Overlay */}
        {isLoading && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/90 z-20 gap-3">
            <RefreshCw className="w-8 h-8 text-white animate-spin" />
            <p className="text-xs font-mono tracking-widest text-[#AAA] uppercase">CONNECTING APERTURE MATRIX...</p>
          </div>
        )}

        {/* System Error Message Indicator */}
        {errorMsg && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#0A0A0A]/95 p-6 z-30 text-center gap-4">
            <AlertTriangle className="w-12 h-12 text-[#FF4444]" />
            <p className="text-xs font-mono text-[#E0E0E0] tracking-wide leading-relaxed uppercase">
              {errorMsg}
            </p>
            <div className="flex flex-col sm:flex-row gap-2.5 mt-2 w-full max-w-[280px]">
              <button 
                onClick={() => setSelectedDeviceId(selectedDeviceId)}
                className="flex-1 bg-[#1A1A1A] hover:bg-[#2A2A2A] border border-[#333] text-[9px] px-3 py-2 rounded text-white font-mono tracking-widest uppercase transition cursor-pointer"
              >
                [ RETRY HARDWARE ]
              </button>
              <button 
                onClick={() => {
                  setIsVirtualMode(true);
                  setErrorMsg(null);
                  setIsLoading(false);
                }}
                className="flex-1 bg-yellow-400 hover:bg-yellow-350 text-black border border-yellow-500 text-[9px] px-3 py-2 rounded font-mono tracking-widest uppercase transition font-bold cursor-pointer"
              >
                [ VIRTUAL MATRIX ]
              </button>
            </div>
          </div>
        )}

        {/* Calibration HUD Crosshair Marks on Outer Corners */}
        <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 flex justify-between pointer-events-none px-1">
          <span className="w-2.5 h-[1px] bg-white/20"></span>
          <span className="w-2.5 h-[1px] bg-white/20"></span>
        </div>
        <div className="absolute inset-y-0 left-1/2 -translate-x-1/2 flex flex-col justify-between pointer-events-none py-1">
          <span className="w-[1px] h-2.5 bg-white/20"></span>
          <span className="w-[1px] h-2.5 bg-white/20"></span>
        </div>
      </div>

      {/* TACTILE RESOLUTION LIMIT SELECTOR BUTTONS */}
      <div className="w-full mt-4 bg-[#141414] border border-[#222] rounded-xl p-2.5 flex flex-col gap-2 items-center justify-between shadow-inner">
        <div className="flex items-center justify-between w-full px-1">
          <div className="flex items-center gap-1.5 text-white/50">
            <Sparkles className="w-3.5 h-3.5 text-yellow-400" />
            <span className="font-mono text-[8px] tracking-widest text-[#888] uppercase select-none">RESOLVER SENSOR PRESET</span>
          </div>
          <span className="font-mono text-[7px] text-yellow-400 select-none">
            {activeResolution ? `HARDWARE LINK: ${activeResolution.w}x${activeResolution.h} PX` : 'SYS_SIM: EMULATED'}
          </span>
        </div>
        
        <div className="flex bg-[#0A0A0A] border border-[#222] rounded-lg p-0.5 relative gap-0.5 w-full">
          {(['1k', '2k', '4k', '8k', 'max'] as const).map((preset) => {
            const isSelected = resolutionPreset === preset;
            const sizeLabel = preset === '1k' ? '1K (1080p)' : preset === '2k' ? '2K (1440p)' : preset === '4k' ? '4K (2160p)' : preset === '8k' ? '8K (4320p)' : 'MAX LIMIT';
            return (
              <button
                key={preset}
                onClick={() => setResolutionPreset(preset)}
                className={`flex-1 font-mono text-[8px] tracking-widest py-2 rounded uppercase transition-all duration-150 select-none cursor-pointer text-center font-bold ${
                  isSelected
                    ? 'bg-yellow-400 text-black shadow-md shadow-yellow-400/10' 
                    : 'text-[#444] hover:text-white hover:bg-white/5'
                }`}
                title={`変倍率・センサー解像度上限を「${sizeLabel}」に切替`}
                id={`btn-res-preset-${preset}`}
              >
                {preset.toUpperCase()}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Big Shutter Capture Controls Panel */}
      <div className="flex items-center justify-between w-full mt-6 gap-4 border-t border-[#1F1F1F] pt-5 px-3">
        
        {/* LEFT CHANNEL: EXPOSURE MIXER STRIP */}
        <div className="flex flex-col items-center bg-[#151515] border border-[#222] rounded-xl p-2 w-20 shadow-inner">
          <div className="flex items-center gap-1 text-white/50 mb-1.5">
            <Sun className="w-3.5 h-3.5 text-yellow-400" />
            <span className="font-mono text-[9px] tracking-wider uppercase">EXP</span>
          </div>
          
          <button
            onClick={() => setBrightness(prev => Math.min(prev + 5, 200))}
            className="w-8 h-8 flex items-center justify-center bg-[#222] hover:bg-white hover:text-black border border-[#333] rounded-lg text-white transition active:scale-90 cursor-pointer text-sm font-bold font-mono select-none"
            title="露出を5%上げる"
          >
            ＋
          </button>
          
          <div className="flex flex-col items-center justify-center py-2 select-none leading-none">
            <span className="text-[11px] font-mono font-bold text-white">{brightness}%</span>
            <span className="text-[6px] font-mono text-[#555] tracking-wider mt-1 uppercase">STEP 5%</span>
          </div>

          <button
            onClick={() => setBrightness(prev => Math.max(prev - 5, 30))}
            className="w-8 h-8 flex items-center justify-center bg-[#222] hover:bg-white hover:text-black border border-[#333] rounded-lg text-white transition active:scale-90 cursor-pointer text-sm font-bold font-mono select-none"
            title="露出を5%下げる"
          >
            －
          </button>

          <button
            onClick={() => setBrightness(100)}
            className={`mt-2 h-8 w-full rounded-lg border transition-all cursor-pointer active:scale-90 flex items-center justify-center ${
              brightness === 100 
                ? 'bg-[#151515] border-[#222] text-[#444] cursor-not-allowed' 
                : 'bg-[#222] border-[#333] text-yellow-400 hover:text-yellow-300 hover:border-[#444] hover:bg-[#2A2A2A]'
            }`}
            title="露出を100%（標準値）にリセット"
            disabled={brightness === 100}
          >
            <RotateCw className="w-3" />
          </button>

          <button
            onClick={() => setBrightness(130)}
            className={`mt-2 h-8 w-full rounded-lg border transition-all cursor-pointer active:scale-90 flex flex-col items-center justify-center ${
              brightness === 130 
                ? 'bg-[#151515] border-[#222] text-[#444] cursor-not-allowed' 
                : 'bg-[#222] border-[#333] text-yellow-400 hover:text-yellow-300 hover:border-[#444] hover:bg-[#2A2A2A]'
            }`}
            title="露出を130%（MAX基準値）に設定"
            disabled={brightness === 130}
          >
            <span className="font-mono text-[7.5px] font-bold tracking-wider leading-none">MAX</span>
            <span className="font-mono text-[5.5px] text-gray-400 leading-none mt-0.5">130%</span>
          </button>
        </div>

        {/* Center: Tactile crisp round Professional capture block */}
        <div className="flex flex-col items-center justify-center gap-3.5">
          <div className="w-20 h-20 rounded-full border-4 border-white p-1 flex items-center justify-center transition hover:scale-105 active:scale-95 duration-100 shadow-[0_0_20px_rgba(255,255,255,0.15)] bg-black/40">
            <button
              onClick={handleCaptureSnapshot}
              disabled={(isLoading || !!errorMsg) && !isVirtualMode}
              className={`w-full h-full rounded-full bg-white active:bg-gray-300 transition-colors cursor-pointer ${
                (isLoading || !!errorMsg) && !isVirtualMode ? 'bg-white/20 cursor-not-allowed' : ''
              }`}
              title="CAPTURE (1:1)"
              id="shutter-button-trigger"
            />
          </div>

          <button
            onClick={handleForceCenterFocus}
            disabled={(isLoading || !!errorMsg) && !isVirtualMode}
            className={`flex items-center gap-1.5 px-2.5 py-1 bg-black/50 border rounded-full font-mono text-[8px] tracking-wider uppercase transition cursor-pointer select-none active:scale-95 ${
              isFocusing
                ? 'border-amber-400/80 text-amber-300 bg-amber-400/10 animate-pulse'
                : focusLockFlash
                  ? 'border-green-500/80 text-green-300 bg-green-500/10'
                  : 'border-[#333] text-[#888] hover:text-white hover:border-[#444] hover:bg-white/5'
            }`}
            title="中央での強制フォーカスを実行"
          >
            <Focus className={`w-2.5 h-2.5 ${isFocusing ? 'animate-spin text-amber-400' : focusLockFlash ? 'text-green-400' : 'text-yellow-400'}`} />
            <span>{isFocusing ? 'FOCUSING' : focusLockFlash ? 'AF LOCK' : 'AF-ON'}</span>
          </button>
        </div>

        {/* RIGHT CHANNEL: ZOOM FACTOR MIXER STRIP */}
        <div className="flex flex-col items-center bg-[#151515] border border-[#222] rounded-xl p-2 w-20 shadow-inner">
          <div className="flex items-center gap-1 text-white/50 mb-1.5">
            <Focus className="w-3.5 h-3.5 text-yellow-400" />
            <span className="font-mono text-[9px] tracking-wider uppercase">ZOOM</span>
          </div>

          <button
            onClick={() => setZoomFactor(prev => Math.min(parseFloat((prev + 0.1).toFixed(1)), 10.0))}
            className="w-8 h-8 flex items-center justify-center bg-[#222] hover:bg-white hover:text-black border border-[#333] rounded-lg text-white transition active:scale-90 cursor-pointer text-sm font-bold font-mono select-none"
            title="倍率を0.1x上げる"
          >
            ＋
          </button>

          <div className="flex flex-col items-center justify-center py-2 select-none leading-none">
            <span className="text-[11px] font-mono font-bold text-yellow-400">{zoomFactor.toFixed(1)}x</span>
            <span className="text-[6px] font-mono text-[#555] tracking-wider mt-1 uppercase">STEP 0.1x</span>
          </div>

          <button
            onClick={() => setZoomFactor(prev => Math.max(parseFloat((prev - 0.1).toFixed(1)), 1.0))}
            className="w-8 h-8 flex items-center justify-center bg-[#222] hover:bg-white hover:text-black border border-[#333] rounded-lg text-white transition active:scale-90 cursor-pointer text-sm font-bold font-mono select-none"
            title="倍率を0.1x下げる"
          >
            －
          </button>

          <button
            onClick={() => setZoomFactor(1.0)}
            className={`mt-2 h-8 w-full rounded-lg border transition-all cursor-pointer active:scale-90 flex items-center justify-center ${
              zoomFactor === 1.0 
                ? 'bg-[#151515] border-[#222] text-[#444] cursor-not-allowed' 
                : 'bg-[#222] border-[#333] text-yellow-400 hover:text-yellow-300 hover:border-[#444] hover:bg-[#2A2A2A]'
            }`}
            title="倍率を1.0倍にリセット"
            disabled={zoomFactor === 1.0}
          >
            <RotateCw className="w-3" />
          </button>

          <button
            onClick={() => setZoomFactor(4.4)}
            className={`mt-2 h-8 w-full rounded-lg border transition-all cursor-pointer active:scale-90 flex flex-col items-center justify-center ${
              zoomFactor === 4.4 
                ? 'bg-[#151515] border-[#222] text-[#444] cursor-not-allowed' 
                : 'bg-[#222] border-[#333] text-yellow-400 hover:text-yellow-300 hover:border-[#444] hover:bg-[#2A2A2A]'
            }`}
            title="倍率を4.4倍（MAX基準値）に設定"
            disabled={zoomFactor === 4.4}
          >
            <span className="font-mono text-[7.5px] font-bold tracking-wider leading-none">MAX</span>
            <span className="font-mono text-[5.5px] text-gray-400 leading-none mt-0.5">4.4x</span>
          </button>
        </div>

      </div>

    </div>
  );
}
