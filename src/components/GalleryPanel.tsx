import React, { useState } from 'react';
import { 
  Image as ImageIcon, 
  Trash2, 
  Download, 
  Calendar, 
  Maximize2, 
  X,
  Share2,
  Info,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';
import { GalleryItem } from '../types';
import { AnimatePresence, motion } from 'motion/react';

interface GalleryPanelProps {
  gallery: GalleryItem[];
  onRemoveItem: (id: string) => void;
  onClearGallery: () => void;
}

export default function GalleryPanel({
  gallery,
  onRemoveItem,
  onClearGallery,
}: GalleryPanelProps) {
  const [selectedPhoto, setSelectedPhoto] = useState<GalleryItem | null>(null);

  // Download logic
  const downloadPhoto = (item: GalleryItem) => {
    const link = document.createElement('a');
    
    // Create detailed filename
    const dateStr = new Date(item.timestamp).toISOString().slice(0, 10);
    const timeStr = new Date(item.timestamp).toTimeString().slice(0, 8).replace(/:/g, '-');
    link.download = `focuscam-1to1_${dateStr}_${timeStr}_x${item.zoom.toFixed(1)}_b${item.brightness}.jpg`;
    
    link.href = item.dataUrl;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const formatTime = (timestamp: number) => {
    const d = new Date(timestamp);
    return `${d.toLocaleDateString('ja-JP')} ${d.toLocaleTimeString('ja-JP', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}`;
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-3xl p-5 md:p-6 shadow-2xl text-slate-100 flex flex-col gap-4">
      
      {/* Header */}
      <div className="flex justify-between items-center border-b border-slate-800 pb-3">
        <div className="flex items-center gap-2">
          <ImageIcon className="w-5 h-5 text-indigo-400" />
          <h2 className="text-sm font-sans font-bold tracking-wider text-slate-200 uppercase">
            撮影履歴・ギャラリー ({gallery.length})
          </h2>
        </div>
        
        {gallery.length > 0 && (
          <button
            onClick={onClearGallery}
            className="text-[10px] bg-rose-950/40 hover:bg-rose-900/40 border border-rose-900/60 px-2.5 py-1 rounded-lg text-rose-300 font-semibold cursor-pointer active:scale-95 transition"
          >
            すべて消去
          </button>
        )}
      </div>

      {gallery.length === 0 ? (
        <div className="flex flex-col items-center justify-center p-8 bg-slate-950 border border-slate-800/60 rounded-2xl gap-2 text-center text-slate-500">
          <ImageIcon className="w-8 h-8 text-slate-600 animate-pulse" />
          <div>
            <p className="text-xs font-semibold text-slate-400">撮影された写真はありません</p>
            <p className="text-[10px] text-slate-500 mt-0.5">上のシャッターを切るとここに保存されます</p>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-3 lg:grid-cols-4 gap-2.5 max-h-72 overflow-y-auto pr-1">
          {gallery.map((item) => (
            <div 
              key={item.id}
              className="relative aspect-square group bg-slate-950 rounded-xl border border-slate-800 overflow-hidden hover:border-slate-700 transition"
            >
              {/* Image Thumbnail */}
              <img 
                src={item.dataUrl} 
                alt="Captured 1:1 view" 
                className="w-full h-full object-cover select-none"
                referrerPolicy="no-referrer"
              />

              {/* Hover Overlay Action buttons */}
              <div className="absolute inset-0 bg-slate-950/80 opacity-0 group-hover:opacity-100 transition duration-150 flex items-center justify-center gap-1.5 p-1">
                <button
                  onClick={() => setSelectedPhoto(item)}
                  className="p-1.5 bg-slate-800 hover:bg-slate-700 rounded-lg text-slate-200 transition"
                  title="拡大表示"
                >
                  <Maximize2 className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => downloadPhoto(item)}
                  className="p-1.5 bg-indigo-600 hover:bg-indigo-500 rounded-lg text-white transition animate-bounce-short"
                  title="ダウンロード"
                >
                  <Download className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => onRemoveItem(item.id)}
                  className="p-1.5 bg-rose-650 hover:bg-rose-500 rounded-lg text-white transition"
                  title="削除"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Mini tag stats */}
              <div className="absolute bottom-1 right-1 bg-slate-950/80 px-1 py-0.5 rounded text-[8px] font-mono text-slate-350 pointer-events-none scale-90 origin-bottom-right">
                {item.brightness}%亮度
              </div>
            </div>
          ))}
        </div>
      )}

      {/* PHOTO PREVIEW DETAILS MODAL DIALOG */}
      <AnimatePresence>
        {selectedPhoto && (
          <div className="fixed inset-0 bg-black/90 backdrop-blur-sm flex items-center justify-center z-50 p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              transition={{ duration: 0.15 }}
              className="bg-slate-950 border border-slate-800 rounded-3xl overflow-hidden shadow-2xl max-w-lg w-full flex flex-col relative"
            >
              
              {/* Modal header details */}
              <div className="flex justify-between items-center bg-slate-900 border-b border-slate-850 p-4">
                <div className="flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-indigo-400" />
                  <span className="text-xs font-mono font-medium text-slate-305">
                    {formatTime(selectedPhoto.timestamp)}
                  </span>
                </div>
                <button
                  onClick={() => setSelectedPhoto(null)}
                  className="p-1.5 hover:bg-slate-850 text-slate-450 hover:text-white rounded-xl transition"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Original 1:1 Large Image Preview */}
              <div className="relative aspect-square w-full bg-black flex items-center justify-center border-b border-slate-900">
                <img 
                  src={selectedPhoto.dataUrl} 
                  alt="Detailed centered view" 
                  className="w-full h-full object-contain"
                  referrerPolicy="no-referrer"
                />
              </div>

              {/* Photo technical parameters banner */}
              <div className="p-5 flex flex-col gap-4 font-sans">
                
                <div className="grid grid-cols-3 gap-3">
                  <div className="bg-slate-900 border border-slate-850 p-2.5 rounded-xl text-center">
                    <span className="text-[10px] text-slate-500 block uppercase font-mono mb-0.5">ズーム倍率</span>
                    <span className="text-sm font-semibold font-mono text-slate-200">{selectedPhoto.zoom.toFixed(1)}x</span>
                  </div>

                  <div className="bg-slate-900 border border-slate-850 p-2.5 rounded-xl text-center">
                    <span className="text-[10px] text-slate-500 block uppercase font-mono mb-0.5">輝度レベル</span>
                    <span className="text-sm font-semibold font-mono text-amber-400">{selectedPhoto.brightness}%</span>
                  </div>

                  <div className="bg-slate-900 border border-slate-850 p-2.5 rounded-xl text-center">
                    <span className="text-[10px] text-slate-500 block uppercase font-mono mb-0.5">写真比率</span>
                    <span className="text-sm font-semibold font-mono text-indigo-400">1:1 SQ</span>
                  </div>
                </div>

                {/* Interactive Notes textarea for user preservation */}
                <div className="flex flex-col gap-1 bg-slate-900/60 p-3 rounded-xl border border-slate-850">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest font-mono">撮影メモ / 検証結果</span>
                  <p className="text-xs text-slate-300 leading-relaxed pt-0.5">
                    「焦点比率: 1:1 / 中央焦点固定 / ズーム: {selectedPhoto.zoom.toFixed(1)}倍 / 明るさ: {selectedPhoto.brightness}% / 同期済」
                  </p>
                </div>

                {/* Bottom Action buttons */}
                <div className="flex items-center gap-3 mt-1">
                  <button
                    onClick={() => downloadPhoto(selectedPhoto)}
                    className="flex-1 bg-indigo-600 hover:bg-indigo-500 text-white font-medium text-xs py-2.5 rounded-xl flex items-center justify-center gap-2 shadow-lg hover:shadow-indigo-500/10 active:scale-95 transition"
                  >
                    <Download className="w-4 h-4" />
                    高画質JPGダウンロード
                  </button>

                  <button
                    onClick={() => {
                      onRemoveItem(selectedPhoto.id);
                      setSelectedPhoto(null);
                    }}
                    className="bg-rose-950/60 hover:bg-rose-900/60 text-rose-300 border border-rose-900/40 font-medium text-xs px-4 py-2.5 rounded-xl flex items-center justify-center gap-1.5 active:scale-95 transition"
                    title="写真を削除"
                  >
                    <Trash2 className="w-4 h-4" />
                    削除
                  </button>
                </div>

              </div>

            </motion.div>
          </div>
        )}
      </AnimatePresence>

    </div>
  );
}
