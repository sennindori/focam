import React, { useState, useRef } from 'react';
import { 
  X, 
  Settings, 
  Grid, 
  Layers, 
  Camera, 
  RotateCw, 
  Upload, 
  FileCheck, 
  ChevronRight, 
  Sliders, 
  Eye, 
  Cpu,
  Info,
  Sparkles,
  HelpCircle,
  CameraOff
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { GridConfig, LayerConfig, CameraDevice, GridType, PresetGuideType } from '../types';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  gridConfig: GridConfig;
  setGridConfig: React.Dispatch<React.SetStateAction<GridConfig>>;
  layerConfig: LayerConfig;
  setLayerConfig: React.Dispatch<React.SetStateAction<LayerConfig>>;
  selectedDeviceId: string;
  setSelectedDeviceId: (id: string) => void;
  cameraDevices: CameraDevice[];
  brightness: number;
  zoomFactor: number;
}

type TabType = 'sensor' | 'grid' | 'overlay' | 'info';

export default function SettingsModal({
  isOpen,
  onClose,
  gridConfig,
  setGridConfig,
  layerConfig,
  setLayerConfig,
  selectedDeviceId,
  setSelectedDeviceId,
  cameraDevices,
  brightness,
  zoomFactor,
}: SettingsModalProps) {
  const [activeTab, setActiveTab] = useState<TabType>('info'); // default to 'info' to highlight the introduction
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Grid config helpers
  const handleGridTypeChange = (type: GridType) => {
    setGridConfig(prev => ({ ...prev, type }));
  };

  const handleGridColorChange = (color: string) => {
    setGridConfig(prev => ({ ...prev, color }));
  };

  const handleGridStyleChange = (style: 'solid' | 'dashed') => {
    setGridConfig(prev => ({ ...prev, style }));
  };

  const handleGridOpacityChange = (opacity: number) => {
    setGridConfig(prev => ({ ...prev, opacity }));
  };

  // Layer guide configurations
  const handlePresetGuideChange = (presetGuide: PresetGuideType) => {
    setLayerConfig(prev => ({ ...prev, presetGuide }));
  };

  const handleLayerOpacityChange = (opacity: number) => {
    setLayerConfig(prev => ({ ...prev, opacity }));
  };

  const handleLayerScaleChange = (scale: number) => {
    setLayerConfig(prev => ({ ...prev, scale }));
  };

  const handleOffsetXChange = (offsetX: number) => {
    setLayerConfig(prev => ({ ...prev, offsetX }));
  };

  const handleOffsetYChange = (offsetY: number) => {
    setLayerConfig(prev => ({ ...prev, offsetY }));
  };

  const handleResetLayerPos = () => {
    setLayerConfig(prev => ({
      ...prev,
      scale: 1,
      offsetX: 0,
      offsetY: 0
    }));
  };

  const handleClearReferenceImage = () => {
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
    setLayerConfig(prev => ({
      ...prev,
      useReferenceImage: false,
      referenceImageSrc: null,
      referenceImageName: null
    }));
  };

  const handleReferenceUploaded = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      setLayerConfig(prev => ({
        ...prev,
        useReferenceImage: true,
        referenceImageSrc: reader.result as string,
        referenceImageName: file.name,
        opacity: Math.max(prev.opacity, 0.4)
      }));
    };
    reader.readAsDataURL(file);
  };

  const gridPresetColors = [
    { name: 'シアン', value: '#22d3ee' },
    { name: 'ホワイト', value: '#ffffff' },
    { name: 'イエロー', value: '#facc15' },
    { name: 'グリーン', value: '#4ade80' },
    { name: 'レッド', value: '#f87171' },
    { name: 'ブルー', value: '#3b82f6' }
  ];

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 bg-black/80 backdrop-blur-md z-50 flex items-center justify-center p-4">
        {/* Backdrop close capture trigger */}
        <div className="absolute inset-0 cursor-default" onClick={onClose} />

        <motion.div 
          initial={{ opacity: 0, scale: 0.95, y: 15 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 15 }}
          transition={{ duration: 0.2, ease: 'easeOut' }}
          className="relative bg-[#0F0F0F] border border-[#222] rounded-3xl w-full max-w-lg shadow-2xl flex flex-col overflow-hidden z-10 max-h-[85vh]"
          id="settings-overlay-dialog"
        >
          {/* Header */}
          <div className="flex items-center justify-between border-b border-[#222] px-6 py-5 bg-[#121212]">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-yellow-400/10 border border-yellow-400/20 flex items-center justify-center">
                <Settings className="w-4 h-4 text-yellow-400" />
              </div>
              <div>
                <h2 className="text-sm font-mono font-bold tracking-wider text-white uppercase">SYSTEM PARAMETERS</h2>
                <p className="text-[10px] text-[#666] uppercase tracking-wide font-mono">Camera Configurations</p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-1.5 hover:bg-[#222] text-white/50 hover:text-white rounded-lg transition-colors cursor-pointer"
              title="設定を閉じる"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Settings Tab Selector */}
          <div className="grid grid-cols-4 border-b border-[#222] bg-[#121212]/50 p-1 gap-1">
            <button
              onClick={() => setActiveTab('info')}
              className={`py-3 text-[9px] font-mono font-bold tracking-wide uppercase rounded-xl transition flex flex-col items-center justify-center gap-1 cursor-pointer ${
                activeTab === 'info'
                  ? 'bg-[#1D1D1D] text-white border-b-2 border-yellow-400'
                  : 'text-[#888] hover:text-white hover:bg-[#151515]'
              }`}
            >
              <Info className="w-3.5 h-3.5" />
              <span>INFO</span>
            </button>
            <button
              onClick={() => setActiveTab('sensor')}
              className={`py-3 text-[9px] font-mono font-bold tracking-wide uppercase rounded-xl transition flex flex-col items-center justify-center gap-1 cursor-pointer ${
                activeTab === 'sensor'
                  ? 'bg-[#1D1D1D] text-white border-b-2 border-yellow-400'
                  : 'text-[#888] hover:text-white hover:bg-[#151515]'
              }`}
            >
              <Camera className="w-3.5 h-3.5" />
              <span>SENSOR</span>
            </button>
            <button
              onClick={() => setActiveTab('grid')}
              className={`py-3 text-[9px] font-mono font-bold tracking-wide uppercase rounded-xl transition flex flex-col items-center justify-center gap-1 cursor-pointer ${
                activeTab === 'grid'
                  ? 'bg-[#1D1D1D] text-white border-b-2 border-yellow-400'
                  : 'text-[#888] hover:text-white hover:bg-[#151515]'
              }`}
            >
              <Grid className="w-3.5 h-3.5" />
              <span>GRIDS</span>
            </button>
            <button
              onClick={() => setActiveTab('overlay')}
              className={`py-3 text-[9px] font-mono font-bold tracking-wide uppercase rounded-xl transition flex flex-col items-center justify-center gap-1 cursor-pointer ${
                activeTab === 'overlay'
                  ? 'bg-[#1D1D1D] text-white border-b-2 border-yellow-400'
                  : 'text-[#888] hover:text-white hover:bg-[#151515]'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>TRACE</span>
            </button>
          </div>

          {/* Modal scrollable Content workspace */}
          <div className="flex-1 overflow-y-auto p-6 flex flex-col gap-5 min-h-0">
            {/* TAB 0: FOCUMSCAM INFO */}
            {activeTab === 'info' && (
              <div className="flex flex-col gap-4">
                <div className="bg-[#151515]/85 border border-yellow-400/20 rounded-2xl p-4 flex flex-col gap-3 relative overflow-hidden">
                  <div className="absolute right-0 top-0 w-24 h-24 bg-yellow-400/5 rounded-full blur-2xl pointer-events-none" />
                  <div className="flex items-center gap-2.5 text-yellow-400 font-mono font-bold text-xs tracking-wider uppercase">
                    <Sparkles className="w-4 h-4 animate-pulse" />
                    <span>FocusCam OVERVIEW</span>
                  </div>
                  <p className="text-xs text-white/90 leading-relaxed font-sans">
                    <strong>1:1 FocusCam</strong> は、時間の経過による物体の経時変化や、正確なアライメント撮影・比較を行えるプロフェッショナルな定点観測ファインダーカメラです。
                  </p>
                  <p className="text-[11px] text-[#999] leading-relaxed uppercase font-mono">
                    Locked crop ratio & opacity tracing engine for rigorous visual comparison over time intervals.
                  </p>
                </div>

                <div className="flex flex-col gap-2">
                  <span className="text-[10px] font-sans font-bold text-[#888] uppercase tracking-wider">主な機能・特徴説明:</span>
                  
                  <div className="grid grid-cols-1 gap-2 text-xs">
                    <div className="bg-[#121212] p-3 rounded-xl border border-[#222]">
                      <span className="font-mono font-bold text-white uppercase tracking-wider block mb-1 text-[11px]">
                        ① 4.4x 倍率クロップ固定 (Magnification)
                      </span>
                      <p className="text-[#888] leading-relaxed">
                        ハードウェアレベルで <strong>4.4倍のズーム比</strong> をシミュレート・ロックします。中央アセンブリによりズレを防ぎ、常に同じ構図での撮影をサポートします。
                      </p>
                    </div>

                    <div className="bg-[#121212] p-3 rounded-xl border border-[#222]">
                      <span className="font-mono font-bold text-white uppercase tracking-wider block mb-1 text-[11px]">
                        ② 露出増減・輝度変更 (Exposure Bias)
                      </span>
                      <p className="text-[#888] leading-relaxed">
                        ファインダー下部の露出微調整スライダーで、<strong>30% 〜 200%</strong> の範囲で明るさを調教します。光線反射を防ぎ、ターゲットの輪郭をクリアに抽出できます。
                      </p>
                    </div>

                    <div className="bg-[#121212] p-3 rounded-xl border border-[#222]">
                      <span className="font-mono font-bold text-white uppercase tracking-wider block mb-1 text-[11px]">
                        ③ マルチレイヤー・アライメント (Superimposed Trace)
                      </span>
                      <p className="text-[#888] leading-relaxed">
                        独自の CAD ガイド枠 (中心円、カード、ドキュメント、歯科アーチ曲線等) または <strong>手動で透過比較用画像を重ね合わせ（位置・不透明度・スケール調律可能）</strong>、重ね写真をミリ単位でアライメントできます。
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 1: SENSOR & INTENSITY */}
            {activeTab === 'sensor' && (
              <div className="flex flex-col gap-4">
                <div className="flex flex-col gap-2">
                  <span className="text-[10px] font-sans font-bold text-[#888] uppercase tracking-wider">アクティブセンサー選択:</span>
                  <div className="flex flex-col bg-[#151515] border border-[#222] rounded-xl p-4 gap-3">
                    <div className="flex items-center gap-3">
                      <div className="p-2 bg-[#222] border border-[#333] rounded-lg text-yellow-400">
                        <Cpu className="w-4 h-4" />
                      </div>
                      <div className="flex-grow flex flex-col">
                        <span className="text-xs text-white font-bold tracking-wide font-mono">HARDWARE SELECTOR</span>
                        <span className="text-[9px] text-[#666] tracking-wider uppercase">Choose active camera lens device</span>
                      </div>
                    </div>
                    <select
                      value={selectedDeviceId}
                      onChange={(e) => setSelectedDeviceId(e.target.value)}
                      className="w-full bg-[#0F0F0F] text-[#E0E0E0] border border-[#333] text-xs font-mono rounded-xl px-3 py-2.5 focus:outline-none focus:border-white truncate"
                    >
                      {cameraDevices.length === 0 ? (
                        <option value="">NO CAMERA DETECTED</option>
                      ) : (
                        cameraDevices.map((device) => (
                          <option key={device.deviceId} value={device.deviceId}>
                            {device.label.toUpperCase()}
                          </option>
                        ))
                      )}
                    </select>
                  </div>
                </div>

                <div className="flex flex-col gap-2">
                  <span className="text-[10px] font-sans font-bold text-[#888] uppercase tracking-wider">ハードウェア・マトリックス仕様:</span>
                  <div className="bg-[#151515] p-4 rounded-xl border border-[#222] flex flex-col gap-3">
                    <div className="grid grid-cols-2 gap-y-2.5 gap-x-4 text-[11px] font-mono">
                      <div className="flex justify-between border-b border-[#222] pb-1.5">
                        <span className="text-[#666] uppercase">ZOOM RATIO:</span>
                        <span className="text-yellow-400 font-bold">{zoomFactor.toFixed(1)}x FIXED</span>
                      </div>
                      <div className="flex justify-between border-b border-[#222] pb-1.5">
                        <span className="text-[#666] uppercase">APERTURE SQ:</span>
                        <span className="text-white font-bold">1:1 ASPECT</span>
                      </div>
                      <div className="flex justify-between col-span-2 pt-0.5">
                        <span className="text-[#666] uppercase">EXPOSURE RATIO:</span>
                        <span className="text-white font-bold">{brightness}% GAIN</span>
                      </div>
                    </div>
                    <div className="text-[9.5px] text-[#666] font-mono leading-relaxed pt-2 border-t border-[#222]/80 uppercase tracking-wide">
                      This camera interface is calibrated to hold focus elements strictly centered on screen to facilitate precise overlay comparisons over time.
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: ALIGNMENT MATRIX GRIDS */}
            {activeTab === 'grid' && (
              <div className="flex flex-col gap-4">
                <div className="flex flex-col gap-2">
                  <span className="text-[10px] font-sans font-bold text-[#888] uppercase tracking-wider">配置グリッドの選択:</span>
                  <div className="grid grid-cols-3 gap-1.5">
                    {[
                      { type: 'none', label: 'OFF / 非表示' },
                      { type: '3x3', label: 'RULE OF 3RD' },
                      { type: '4x4', label: 'RULE OF 4TH' },
                      { type: 'crosshair', label: 'CROSSHAIR' },
                      { type: 'target-circle', label: 'CONCENTRIC' },
                      { type: 'golden-ratio', label: 'GOLDEN RATIO' },
                    ].map((gridItem) => (
                      <button
                        key={gridItem.type}
                        onClick={() => handleGridTypeChange(gridItem.type as GridType)}
                        className={`py-3 px-2 border rounded-xl text-[10px] font-mono tracking-wider transition uppercase text-center flex flex-col items-center justify-center gap-1 cursor-pointer active:scale-95 ${
                          gridConfig.type === gridItem.type
                            ? 'bg-white text-black border-white font-bold'
                            : 'bg-[#151515] border-[#222] text-[#888] hover:border-[#444] hover:text-white'
                        }`}
                      >
                        {gridItem.label}
                      </button>
                    ))}
                  </div>
                </div>

                {gridConfig.type !== 'none' && (
                  <div className="flex flex-col gap-4 bg-[#151515] p-4 rounded-xl border border-[#222]">
                    <div className="flex flex-col gap-2">
                      <span className="text-[9px] text-[#888] font-mono uppercase tracking-wider font-bold">格子線コントラスト設定:</span>
                      <div className="flex flex-wrap gap-1.5">
                        {gridPresetColors.map((color) => (
                          <button
                            key={color.value}
                            onClick={() => handleGridColorChange(color.value)}
                            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[10px] font-medium border cursor-pointer active:scale-95 transition ${
                              gridConfig.color === color.value
                                ? 'border-white bg-[#222] text-white'
                                : 'border-[#222] bg-[#111] text-[#888] hover:border-[#444]'
                            }`}
                          >
                            <span 
                              className="w-2.5 h-2.5 rounded-full border border-black/40 flex-shrink-0" 
                              style={{ backgroundColor: color.value }}
                            />
                            {color.name}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="flex justify-between items-center gap-4 pt-3 border-t border-[#222]">
                      <span className="text-[10px] font-mono text-[#888] uppercase tracking-wider font-bold">格子の線幅・種類:</span>
                      <div className="flex bg-[#222] rounded-lg p-0.5 border border-[#333]">
                        <button
                          onClick={() => handleGridStyleChange('solid')}
                          className={`px-3 py-1 text-[10px] font-mono tracking-wider uppercase transition cursor-pointer rounded ${
                            gridConfig.style === 'solid'
                              ? 'bg-white text-black font-bold'
                              : 'text-[#888] hover:text-white'
                          }`}
                        >
                          SOLID
                        </button>
                        <button
                          onClick={() => handleGridStyleChange('dashed')}
                          className={`px-3 py-1 text-[10px] font-mono tracking-wider uppercase transition cursor-pointer rounded ${
                            gridConfig.style === 'dashed'
                              ? 'bg-white text-black font-bold'
                              : 'text-[#888] hover:text-white'
                          }`}
                        >
                          DASH
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-col gap-1.5 pt-3 border-t border-[#222]">
                      <div className="flex justify-between items-center text-[10px] font-mono text-[#888]">
                        <span>OPACITY (透明度調律)</span>
                        <span className="font-bold text-white">{Math.round(gridConfig.opacity * 100)}%</span>
                      </div>
                      <input
                        type="range"
                        min="0.1"
                        max="1.0"
                        step="0.1"
                        value={gridConfig.opacity}
                        onChange={(e) => handleGridOpacityChange(parseFloat(e.target.value))}
                        className="w-full accent-white cursor-pointer h-1.5 bg-[#222] rounded-lg appearance-none mt-1"
                      />
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* TAB 3: OVERLAY IMAGE TRACE */}
            {activeTab === 'overlay' && (
              <div className="flex flex-col gap-4">
                <div className="flex flex-col gap-2">
                  <span className="text-[10px] font-sans font-bold text-[#888] uppercase tracking-wider">CAD プリセット枠:</span>
                  <div className="grid grid-cols-1 gap-1.5">
                    {[
                      { type: 'none', label: 'NO OVERLAY / ガイド非表示' },
                      { type: 'center-circle', label: 'CENTER CIRCLE / 中心基準円' },
                      { type: 'document-card', label: 'ALIGN BOARD / カード・文書型枠' },
                      { type: 'dental-arch', label: 'DENTAL ARCH / アーチ基準曲線' },
                      { type: 'precision-crosshair', label: 'CROSS TARGET / 精密十字アライメント' },
                    ].map((presetItem) => (
                      <button
                        key={presetItem.type}
                        onClick={() => handlePresetGuideChange(presetItem.type as PresetGuideType)}
                        className={`py-2 px-3 border rounded-xl text-[10px] font-mono tracking-wide transition text-left cursor-pointer active:scale-95 flex items-center justify-between ${
                          layerConfig.presetGuide === presetItem.type
                            ? 'bg-white text-black border-white font-bold'
                            : 'bg-[#151515] border-[#222] text-[#888] hover:border-[#444] hover:text-white'
                        }`}
                      >
                        <span>{presetItem.label}</span>
                        {layerConfig.presetGuide === presetItem.type && <ChevronRight className="w-4 h-4 text-black" />}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex flex-col gap-2 pt-3 border-t border-[#222]/80">
                  <span className="text-[10px] font-sans font-bold text-[#888] uppercase tracking-wider">手元の透過画像を読み込む:</span>
                  
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleReferenceUploaded}
                    className="hidden"
                    id="modal-ref-image-input"
                  />

                  {!layerConfig.referenceImageSrc ? (
                    <button
                      onClick={() => fileInputRef.current?.click()}
                      className="flex flex-col items-center justify-center border-2 border-dashed border-[#333] hover:border-white bg-[#111] hover:bg-[#151515] p-5 rounded-2xl gap-2 transition cursor-pointer group"
                    >
                      <Upload className="w-5 h-5 text-[#666] group-hover:text-white transition-colors" />
                      <div className="text-center">
                        <span className="text-[10px] font-mono tracking-wider uppercase font-bold text-[#AAA] block group-hover:text-white mb-0.5">Reference Image Upload</span>
                        <span className="text-[9px] text-[#666] font-mono uppercase">Superimpose transparent trace on viewfinder</span>
                      </div>
                    </button>
                  ) : (
                    <div className="flex flex-col gap-4 bg-[#151515] border border-[#222] rounded-xl p-4">
                      <div className="flex items-center justify-between gap-2 border-b border-[#222]/60 pb-2">
                        <div className="flex items-center gap-2 text-white min-w-0">
                          <FileCheck className="w-4 h-4 flex-shrink-0 text-yellow-400" />
                          <span className="text-xs font-mono font-bold text-white truncate max-w-[200px]" title={layerConfig.referenceImageName || ''}>
                            {layerConfig.referenceImageName || 'REFERENCE.JPG'}
                          </span>
                        </div>
                        
                        <button
                          onClick={handleClearReferenceImage}
                          className="px-2 py-1 bg-red-650/20 hover:bg-red-500 hover:text-white border border-red-900/40 rounded-lg text-red-400 text-[10px] font-mono transition-all cursor-pointer"
                          title="画像を削除"
                        >
                          DELETE
                        </button>
                      </div>

                      <div className="flex flex-col gap-3">
                        {/* Opacity */}
                        <div className="flex flex-col gap-1">
                          <div className="flex justify-between items-center text-[10px] font-mono text-[#888]">
                            <span>OPACITY (透過度)</span>
                            <span className="font-bold text-white">{Math.round(layerConfig.opacity * 100)}%</span>
                          </div>
                          <input
                            type="range"
                            min="0.1"
                            max="1.0"
                            step="0.05"
                            value={layerConfig.opacity}
                            onChange={(e) => handleLayerOpacityChange(parseFloat(e.target.value))}
                            className="w-full accent-white cursor-pointer h-1 bg-[#222] rounded-lg appearance-none mt-1"
                          />
                        </div>

                        {/* Scale */}
                        <div className="flex flex-col gap-1">
                          <div className="flex justify-between items-center text-[10px] font-mono text-[#888]">
                            <span>SCALE (拡大率)</span>
                            <span className="font-bold text-white">{layerConfig.scale.toFixed(2)}x</span>
                          </div>
                          <input
                            type="range"
                            min="0.2"
                            max="3.0"
                            step="0.05"
                            value={layerConfig.scale}
                            onChange={(e) => handleLayerScaleChange(parseFloat(e.target.value))}
                            className="w-full accent-white cursor-pointer h-1 bg-[#222] rounded-lg appearance-none mt-1"
                          />
                        </div>

                        {/* Offsets */}
                        <div className="grid grid-cols-2 gap-3 pt-2.5 border-t border-[#222]/80">
                          <div className="flex flex-col gap-1">
                            <span className="text-[9px] text-[#888] font-mono uppercase tracking-wider font-bold">OFFSET X:</span>
                            <input
                              type="range"
                              min="-250"
                              max="250"
                              step="5"
                              value={layerConfig.offsetX}
                              onChange={(e) => handleOffsetXChange(parseInt(e.target.value))}
                              className="accent-white cursor-pointer h-1 bg-[#222] rounded-lg appearance-none mt-1"
                            />
                            <span className="text-[10px] font-mono text-white text-right font-bold mt-1">{layerConfig.offsetX}px</span>
                          </div>

                          <div className="flex flex-col gap-1">
                            <span className="text-[9px] text-[#888] font-mono uppercase tracking-wider font-bold">OFFSET Y:</span>
                            <input
                              type="range"
                              min="-250"
                              max="250"
                              step="5"
                              value={layerConfig.offsetY}
                              onChange={(e) => handleOffsetYChange(parseInt(e.target.value))}
                              className="accent-white cursor-pointer h-1 bg-[#222] rounded-lg appearance-none mt-1"
                            />
                            <span className="text-[10px] font-mono text-white text-right font-bold mt-1">{layerConfig.offsetY}px</span>
                          </div>
                        </div>

                        {/* Reset alignment positions */}
                        <button
                          onClick={handleResetLayerPos}
                          className="mt-2 w-full bg-[#222] hover:bg-white hover:text-black border border-[#333] text-[10px] font-mono py-2 rounded-lg text-white font-bold flex items-center justify-center gap-1.5 transition cursor-pointer active:scale-95"
                        >
                          <RotateCw className="w-3.5 h-3.5" />
                          [ RESET LAYER TRANSFORM ]
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Dialog Action bar footer */}
          <div className="border-t border-[#222] px-6 py-4 bg-[#121212] flex justify-end gap-2 text-xs">
            <button
              onClick={onClose}
              className="px-5 py-2.5 bg-yellow-400 hover:bg-yellow-300 text-black rounded-xl font-mono font-bold tracking-widest uppercase cursor-pointer active:scale-95 transition-all w-full"
            >
              [ APPLY & CLOSE ]
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
