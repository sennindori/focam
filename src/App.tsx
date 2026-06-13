import React, { useState, useEffect } from 'react';
import { 
  Camera, 
  HelpCircle, 
  Info, 
  Sparkles, 
  Settings, 
  Layers, 
  Focus,
  Maximize,
  Sliders,
  ChevronRight,
  BookOpen,
  RotateCw
} from 'lucide-react';
import { GalleryItem, GridConfig, LayerConfig, CameraDevice } from './types';
import CameraViewfinder from './components/CameraViewfinder';
import SettingsModal from './components/SettingsModal';
import GalleryPanel from './components/GalleryPanel';

export default function App() {
  // Gallery list persistent storage
  const [gallery, setGallery] = useState<GalleryItem[]>(() => {
    const saved = localStorage.getItem('focuscam_1to1_gallery');
    return saved ? JSON.parse(saved) : [];
  });

  // Save gallery when changed
  useEffect(() => {
    localStorage.setItem('focuscam_1to1_gallery', JSON.stringify(gallery));
  }, [gallery]);

  // Brightness Control state (% starting from 100%)
  const [brightness, setBrightness] = useState<number>(100);

  // Zoom preset starting factor constraint (must default strictly to 4.4x per request!)
  const [zoomFactor, setZoomFactor] = useState<number>(4.4);

  // Selected device ID for system switching
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>('');
  const [cameraDevices, setCameraDevices] = useState<CameraDevice[]>([]);

  // Show system config parameters modal
  const [showSettings, setShowSettings] = useState<boolean>(false);

  // Default Grid configuration
  const [gridConfig, setGridConfig] = useState<GridConfig>({
    type: '3x3', // default Rule of Thirds on startup!
    color: '#ffffff', // default high-contrast white ticks
    style: 'dashed',
    opacity: 0.6,
  });

  // Default Layer configuration
  const [layerConfig, setLayerConfig] = useState<LayerConfig>({
    useReferenceImage: false,
    referenceImageSrc: null,
    referenceImageName: null,
    opacity: 0.5,
    scale: 1.0,
    offsetX: 0,
    offsetY: 0,
    presetGuide: 'none',
    guideColor: '#22d3ee', // high contrast cyber cyan guide by default
    guideOpacity: 0.7,
  });

  // Add captured picture to history
  const handleAddNewCapture = (dataUrl: string) => {
    const newItem: GalleryItem = {
      id: crypto.randomUUID(),
      dataUrl,
      timestamp: Date.now(),
      zoom: zoomFactor,
      brightness,
    };
    setGallery(prev => [newItem, ...prev]);
  };

  // Remove single capture
  const handleRemoveCaptureItem = (id: string) => {
    setGallery(prev => prev.filter(item => item.id !== id));
  };

  // Wipe gallery captures
  const handleClearGalleryAll = () => {
    if (window.confirm('すべての撮影履歴を完全に消去しますか？この操作は取り消せません。')) {
      setGallery([]);
    }
  };

  return (
    <div id="application-root" className="min-h-screen bg-[#0A0A0A] font-sans text-[#E0E0E0] selection:bg-white selection:text-black pb-12">
      
      {/* Decorative top raw thin light line */}
      <div className="h-[2px] bg-white/20 w-full" />

      {/* Main Container Wrapper */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-6 flex flex-col gap-6">
        
        {/* Compact Systems Control Header */}
        <header id="systems-control-header" className="flex flex-row justify-between items-center bg-[#0F0F0F] border border-[#222] rounded-2xl py-2 px-5 shadow-xl w-full">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 bg-yellow-400/10 rounded-lg flex items-center justify-center border border-yellow-400/20">
              <Camera className="w-4.5 h-4.5 text-yellow-400" />
            </div>
            <div>
              <h1 className="text-sm font-mono font-bold tracking-wider text-white uppercase">1:1 FocusCam</h1>
              <p className="text-[9px] text-[#666] uppercase font-mono tracking-widest">Calibration Engine</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 text-[9px] sm:text-[10px] font-mono text-[#555] uppercase tracking-wider select-none">
              <span className="block xs:hidden">READY ST...</span>
              <span className="hidden xs:block">READY STATE</span>
              <span className="w-1.5 h-1.5 bg-yellow-400 rounded-full animate-pulse"></span>
            </div>

            {/* INTEGRATED SYSTEM CONFIG / SETTINGS BUTTON */}
            <button
              onClick={() => setShowSettings(true)}
              className="w-10 h-10 rounded-full bg-yellow-400 hover:bg-yellow-350 text-black flex items-center justify-center transition-all cursor-pointer active:scale-95 shadow-[0_2px_15px_rgba(250,204,21,0.3)] border border-yellow-450 group hover:rotate-90 duration-300 animate-pulse hover:animate-none"
              title="システム設定を開く"
              id="header-settings-trigger"
            >
              <Settings className="w-4.5 h-4.5 group-hover:scale-110 transition-transform" />
            </button>
          </div>
        </header>

        {/* PRIMARY CAMERA WORKSPACE BLOCK */}
        <main className="flex flex-col items-center justify-center max-w-2xl mx-auto w-full gap-6">
          
          <CameraViewfinder
            gridConfig={gridConfig}
            layerConfig={layerConfig}
            brightness={brightness}
            setBrightness={setBrightness}
            zoomFactor={zoomFactor}
            setZoomFactor={setZoomFactor}
            onCapture={handleAddNewCapture}
            selectedDeviceId={selectedDeviceId}
            setSelectedDeviceId={setSelectedDeviceId}
            cameraDevices={cameraDevices}
            setCameraDevices={setCameraDevices}
          />

        </main>

        {/* GALLERY SECTION (Full Wide Bottom) */}
        <section id="gallery-workspace" className="mt-2">
          <GalleryPanel
            gallery={gallery}
            onRemoveItem={handleRemoveCaptureItem}
            onClearGallery={handleClearGalleryAll}
          />
        </section>

        {/* SETTINGS OVERLAY DIALOG MODAL */}
        <SettingsModal
          isOpen={showSettings}
          onClose={() => setShowSettings(false)}
          gridConfig={gridConfig}
          setGridConfig={setGridConfig}
          layerConfig={layerConfig}
          setLayerConfig={setLayerConfig}
          selectedDeviceId={selectedDeviceId}
          setSelectedDeviceId={setSelectedDeviceId}
          cameraDevices={cameraDevices}
          brightness={brightness}
          zoomFactor={zoomFactor}
        />

      </div>
    </div>
  );
}
