export interface GalleryItem {
  id: string;
  dataUrl: string;
  timestamp: number;
  zoom: number;
  brightness: number;
  notes?: string;
}

export type GridType = 'none' | '3x3' | '4x4' | 'crosshair' | 'target-circle' | 'golden-ratio';

export interface GridConfig {
  type: GridType;
  color: string;
  style: 'solid' | 'dashed';
  opacity: number;
}

export type PresetGuideType = 'none' | 'center-circle' | 'document-card' | 'dental-arch' | 'precision-crosshair';

export interface LayerConfig {
  useReferenceImage: boolean;
  referenceImageSrc: string | null;
  referenceImageName: string | null;
  opacity: number; // 0 to 1
  scale: number; // 0.1 to 3
  offsetX: number; // offset in px
  offsetY: number; // offset in px
  presetGuide: PresetGuideType;
  guideColor: string;
  guideOpacity: number;
}

export interface CameraDevice {
  deviceId: string;
  label: string;
}
