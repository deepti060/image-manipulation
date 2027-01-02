import { create } from 'zustand'
import { isAspectLockedCropShape } from '@/lib/cropShapes'
import {
  DEFAULT_ADJUSTMENTS,
  DEFAULT_FILTER,
  DEFAULT_FRAME,
  DEFAULT_TEXT_DRAFT,
  type BlurMode,
  type BlurRegion,
  type CollageCellPhoto,
  type CollageState,
  type CropRegion,
  type CropShapeType,
  type CropTargetSize,
  type CutoutArea,
  type CutoutBrushMode,
  DEFAULT_BLUR_REGION,
  type EditorPage,
  type EditorSnapshot,
  type EditorTab,
  type FilterSettings,
  type FrameSettings,
  type ImageAdjustments,
  type ImageState,
  type MosaicBrushMode,
  type MosaicPattern,
  type OverlayImageObject,
  type ShapeObject,
  type ShapeType,
  type StrokeStyle,
  type TextAlign,
  type TextDraftSettings,
  type TextGraphicObject,
  type TextObject,
} from '@/types/editor'

export type {
  CollageCellPhoto,
  CollageState,
  CropRegion,
  CropShapeType,
  CropTargetSize,
  EditorSnapshot,
  EditorTab,
  FilterSettings,
  FrameSettings,
  ImageAdjustments,
  ImageState,
  MosaicBrushMode,
  MosaicPattern,
  OverlayImageObject,
  ShapeObject,
  ShapeType,
  StrokeStyle,
  TextAlign,
  TextDraftSettings,
  TextGraphicObject,
  TextObject,
}

type EditorStore = {
  image: ImageState | null
  imageLoadVersion: number
  collage: CollageState | null
  selectedCollageCell: number | null
  selectedBackground: boolean
  collageZoomEditCell: number | null
  collageLivePreview: { cellIndex: number; photo: CollageCellPhoto } | null
  texts: TextObject[]
  textGraphics: TextGraphicObject[]
  shapes: ShapeObject[]
  overlayImages: OverlayImageObject[]
  ungroupedGroupIds: string[]
  templatePhotoEditMode: boolean
  textDraft: TextDraftSettings
  adjustments: ImageAdjustments
  filter: FilterSettings
  frame: FrameSettings
  selectedId: string | null
  activeTab: EditorTab
  zoom: number | 'fit'
  isComparing: boolean
  isTemplateLoading: boolean

  // Crop state
  isCropping: boolean
  cropShape: CropShapeType
  cropAspect: number | null
  cropCornerRadius: number
  cropRegion: CropRegion | null
  cropTargetSize: CropTargetSize | null
  cropResetTick: number

  // Mosaic brush state
  isMosaicMode: boolean
  mosaicPattern: MosaicPattern
  mosaicIntensity: number
  mosaicBrushMode: MosaicBrushMode
  mosaicBrushSize: number
  mosaicHasStrokes: boolean
  mosaicApplyTick: number
  mosaicResetTick: number

  // Image Cutout brush state
  isCutoutMode: boolean
  cutoutArea: CutoutArea
  cutoutBrushMode: CutoutBrushMode
  cutoutBrushSize: number
  cutoutSmoothEdges: number
  cutoutCropMinimal: boolean
  cutoutPreviewing: boolean
  cutoutHasStrokes: boolean
  cutoutApplyTick: number
  cutoutResetTick: number

  // Selective Focus Blur state
  isBlurMode: boolean
  blurMode: BlurMode
  blurIntensity: number
  blurRegion: BlurRegion
  blurApplyTick: number
  blurResetTick: number

  // History
  history: EditorSnapshot[]
  future: EditorSnapshot[]

  // Multi-page & right panel state
  pages: EditorPage[]
  activePageId: string
  rightPanelOpen: boolean
  rightPanelTab: 'pages' | 'layers'
  shadowsPanelOpen: boolean
  textEffectsPanelOpen: boolean
  cellAdjustPanelOpen: boolean

  // Actions
  setActiveTab: (tab: EditorTab) => void
  setSelectedId: (id: string | null) => void
  setZoom: (zoom: number | 'fit') => void
  setIsComparing: (comparing: boolean) => void
  setTemplateLoading: (loading: boolean) => void
  loadImage: (image: ImageState, pushHistory?: boolean) => void
  setCollage: (
    collage: CollageState | null,
    nextImage: ImageState | null,
    recordHistory?: boolean,
  ) => void
  setSelectedCollageCell: (cellIndex: number | null) => void
  setSelectedBackground: (selected: boolean) => void
  setCollageZoomEditCell: (cellIndex: number | null) => void
  setCollageLivePreview: (preview: { cellIndex: number; photo: CollageCellPhoto } | null) => void
  setTemplatePhotoEditMode: (active: boolean) => void
  commitState: (next: Partial<EditorSnapshot>) => void
  pushHistorySnapshot: (snapshot: EditorSnapshot) => void

  setAdjustments: (
    updater: Partial<ImageAdjustments> | ((prev: ImageAdjustments) => ImageAdjustments),
  ) => void
  resetAdjustments: () => void
  setFilter: (updater: Partial<FilterSettings> | ((prev: FilterSettings) => FilterSettings)) => void
  resetFilter: () => void
  setFrame: (updater: Partial<FrameSettings> | ((prev: FrameSettings) => FrameSettings)) => void
  resetFrame: () => void

  setIsCropping: (cropping: boolean) => void
  setCropShape: (shape: CropShapeType) => void
  setCropAspect: (aspect: number | null) => void
  setCropCornerRadius: (radius: number) => void
  setCropRegion: (region: CropRegion | null) => void
  setCropTargetSize: (target: CropTargetSize | null) => void

  setIsMosaicMode: (active: boolean) => void
  setMosaicPattern: (pattern: MosaicPattern) => void
  setMosaicIntensity: (intensity: number) => void
  setMosaicBrushMode: (mode: MosaicBrushMode) => void
  setMosaicBrushSize: (size: number) => void
  setMosaicHasStrokes: (hasStrokes: boolean) => void
  triggerMosaicApply: () => void
  triggerMosaicCancel: () => void

  setIsCutoutMode: (active: boolean) => void
  setCutoutArea: (area: CutoutArea) => void
  setCutoutBrushMode: (mode: CutoutBrushMode) => void
  setCutoutBrushSize: (size: number) => void
  setCutoutSmoothEdges: (edges: number) => void
  setCutoutCropMinimal: (crop: boolean) => void
  setCutoutPreviewing: (previewing: boolean) => void
  setCutoutHasStrokes: (hasStrokes: boolean) => void
  triggerCutoutApply: () => void
  triggerCutoutCancel: () => void

  setIsBlurMode: (active: boolean) => void
  setBlurMode: (mode: BlurMode) => void
  setBlurIntensity: (intensity: number) => void
  setBlurRegion: (region: Partial<BlurRegion>) => void
  triggerBlurApply: () => void
  triggerBlurCancel: () => void

  addText: (text: TextObject) => void
  updateText: (id: string, updates: Partial<TextObject>, recordHistory?: boolean) => void
  addTextGraphic: (graphic: TextGraphicObject) => void
  addTextTemplate: (payload: { texts: TextObject[]; graphic: TextGraphicObject | null }) => void
  updateTextGraphic: (
    id: string,
    updates: Partial<TextGraphicObject>,
    recordHistory?: boolean,
  ) => void
  updateTextGroup: (
    textUpdates: Array<{ id: string; updates: Partial<TextObject> }>,
    graphicUpdates: Array<{ id: string; updates: Partial<TextGraphicObject> }>,
    recordHistory?: boolean,
  ) => void
  ungroupTemplate: (groupId: string) => void
  regroupTemplate: (groupId: string) => void
  setTextDraft: (updates: Partial<TextDraftSettings>) => void
  addShape: (shape: ShapeObject) => void
  updateShape: (id: string, updates: Partial<ShapeObject>, recordHistory?: boolean) => void
  addOverlayImage: (item: OverlayImageObject) => void
  updateOverlayImage: (
    id: string,
    updates: Partial<OverlayImageObject>,
    recordHistory?: boolean,
  ) => void
  moveOverlayImageLayer: (id: string, direction: 'up' | 'down') => void
  deleteSelected: (id: string) => void
  undo: () => void
  redo: () => void

  // Multi-page & right panel actions
  setRightPanelOpen: (open: boolean) => void
  setRightPanelTab: (tab: 'pages' | 'layers') => void
  setShadowsPanelOpen: (open: boolean) => void
  setTextEffectsPanelOpen: (open: boolean) => void
  setCellAdjustPanelOpen: (open: boolean) => void
  addPage: (blankImage: ImageState) => void
  switchPage: (pageId: string) => void
  duplicatePage: (pageId: string) => void
  deletePage: (pageId: string) => void
}

function makeSnapshot(state: EditorStore): EditorSnapshot {
  return {
    image: state.image,
    collage: state.collage,
    texts: state.texts,
    textGraphics: state.textGraphics,
    shapes: state.shapes,
    overlayImages: state.overlayImages ?? [],
    ungroupedGroupIds: state.ungroupedGroupIds,
    adjustments: { ...state.adjustments },
    filter: { ...state.filter },
    frame: { ...state.frame },
  }
}

export const useEditorStore = create<EditorStore>((set, get) => ({
  image: null,
  imageLoadVersion: 0,
  collage: null,
  selectedCollageCell: null,
  selectedBackground: false,
  collageZoomEditCell: null,
  collageLivePreview: null,
  texts: [],
  textGraphics: [],
  shapes: [],
  overlayImages: [],
  ungroupedGroupIds: [],
  templatePhotoEditMode: false,
  textDraft: { ...DEFAULT_TEXT_DRAFT, shadow: { ...DEFAULT_TEXT_DRAFT.shadow } },
  adjustments: { ...DEFAULT_ADJUSTMENTS },
  filter: { ...DEFAULT_FILTER },
  frame: { ...DEFAULT_FRAME },
  selectedId: null,
  activeTab: 'crop',
  zoom: 'fit',
  isComparing: false,
  isTemplateLoading: false,

  isCropping: false,
  cropShape: 'freeform',
  cropAspect: null,
  cropCornerRadius: 16,
  cropRegion: null,
  cropTargetSize: null,
  cropResetTick: 0,

  isMosaicMode: false,
  mosaicPattern: 'square',
  mosaicIntensity: 50,
  mosaicBrushMode: 'add',
  mosaicBrushSize: 24,
  mosaicHasStrokes: false,
  mosaicApplyTick: 0,
  mosaicResetTick: 0,

  isCutoutMode: false,
  cutoutArea: 'keep',
  cutoutBrushMode: 'add',
  cutoutBrushSize: 28,
  cutoutSmoothEdges: 0,
  cutoutCropMinimal: false,
  cutoutPreviewing: false,
  cutoutHasStrokes: false,
  cutoutApplyTick: 0,
  cutoutResetTick: 0,

  isBlurMode: false,
  blurMode: 'circular',
  blurIntensity: 50,
  blurRegion: { ...DEFAULT_BLUR_REGION },
  blurApplyTick: 0,
  blurResetTick: 0,

  history: [],
  future: [],

  pages: [
    {
      id: 'page-1',
      label: 'Page 1',
      snapshot: {
        image: null,
        collage: null,
        texts: [],
        textGraphics: [],
        shapes: [],
        overlayImages: [],
        ungroupedGroupIds: [],
        adjustments: { ...DEFAULT_ADJUSTMENTS },
        filter: { ...DEFAULT_FILTER },
        frame: { ...DEFAULT_FRAME },
      },
    },
  ],
  activePageId: 'page-1',
  rightPanelOpen: false,
  rightPanelTab: 'pages',
  shadowsPanelOpen: false,
  textEffectsPanelOpen: false,
  cellAdjustPanelOpen: false,

  setActiveTab: (activeTab) =>
    set((state) => ({
      activeTab,
      shadowsPanelOpen: false,
      textEffectsPanelOpen: false,
      cellAdjustPanelOpen: false,
      isCropping: activeTab === 'crop' ? state.isCropping : false,
      isMosaicMode: activeTab === 'adjust' ? state.isMosaicMode : false,
      mosaicHasStrokes: activeTab === 'adjust' ? state.mosaicHasStrokes : false,
      isCutoutMode: activeTab === 'adjust' ? state.isCutoutMode : false,
      cutoutPreviewing: activeTab === 'adjust' ? state.cutoutPreviewing : false,
      cutoutHasStrokes: activeTab === 'adjust' ? state.cutoutHasStrokes : false,
      isBlurMode: activeTab === 'adjust' ? state.isBlurMode : false,
      templatePhotoEditMode: activeTab === 'templates' ? state.templatePhotoEditMode : false,
      collageZoomEditCell:
        activeTab === 'collage' || activeTab === 'templates' ? state.collageZoomEditCell : null,
    })),

  setSelectedId: (selectedId) =>
    set((state) => ({
      selectedId,
      selectedBackground: selectedId !== null ? false : state.selectedBackground,
      textEffectsPanelOpen: selectedId === null ? false : state.textEffectsPanelOpen,
    })),

  setZoom: (zoom) =>
    set({
      zoom: zoom === 'fit' ? 'fit' : Math.min(3, Math.max(0.15, Number(zoom.toFixed(2)))),
    }),

  setIsComparing: (isComparing) => set({ isComparing }),
  setTemplateLoading: (isTemplateLoading) => set({ isTemplateLoading }),

  loadImage: (image, pushHistory = false) =>
    set((state) => {
      const base = {
        image,
        imageLoadVersion: state.imageLoadVersion + 1,
        collage: null,
        selectedCollageCell: null,
        selectedBackground: false,
        shadowsPanelOpen: false,
        cellAdjustPanelOpen: false,
        collageZoomEditCell: null,
        collageLivePreview: null,
        texts: [],
        textGraphics: [],
        shapes: [],
        overlayImages: [],
        ungroupedGroupIds: [],
        templatePhotoEditMode: false,
        adjustments: { ...DEFAULT_ADJUSTMENTS },
        filter: { ...DEFAULT_FILTER },
        frame: { ...DEFAULT_FRAME },
        selectedId: null,
        isCropping: false,
        cropRegion: null,
        cropTargetSize: null,
        isMosaicMode: false,
        mosaicHasStrokes: false,
        isCutoutMode: false,
        cutoutPreviewing: false,
        cutoutHasStrokes: false,
        isBlurMode: false,
        blurRegion: { ...DEFAULT_BLUR_REGION },
        zoom: 'fit' as const,
        isComparing: false,
      }
      if (pushHistory && state.image) {
        return {
          ...base,
          history: [...state.history.slice(-29), makeSnapshot(state)],
          future: [],
        }
      }
      return {
        ...base,
        history: [],
        future: [],
      }
    }),

  setCollage: (collage, nextImage, recordHistory = true) =>
    set((state) => {
      const base = {
        collage,
        image: nextImage !== undefined ? nextImage : state.image,
        isCropping: false,
        isMosaicMode: false,
        selectedId: null,
        selectedBackground: collage === null ? false : state.selectedBackground,
      }
      if (!recordHistory) return base
      return {
        ...base,
        history: [...state.history.slice(-29), makeSnapshot(state)],
        future: [],
      }
    }),

  setSelectedCollageCell: (selectedCollageCell) =>
    set((state) => ({
      selectedCollageCell,
      selectedBackground: selectedCollageCell !== null ? false : state.selectedBackground,
      shadowsPanelOpen: selectedCollageCell === null ? false : state.shadowsPanelOpen,
      cellAdjustPanelOpen: selectedCollageCell === null ? false : state.cellAdjustPanelOpen,
    })),

  setSelectedBackground: (selectedBackground) =>
    set(
      selectedBackground
        ? { selectedBackground: true, selectedId: null, selectedCollageCell: null }
        : { selectedBackground: false },
    ),

  setCollageZoomEditCell: (collageZoomEditCell) =>
    set((state) => ({
      collageZoomEditCell,
      selectedCollageCell:
        collageZoomEditCell !== null ? collageZoomEditCell : state.selectedCollageCell,
      selectedId: collageZoomEditCell !== null ? null : state.selectedId,
      selectedBackground: collageZoomEditCell !== null ? false : state.selectedBackground,
    })),

  setCollageLivePreview: (collageLivePreview) => set({ collageLivePreview }),

  setTemplatePhotoEditMode: (templatePhotoEditMode) => set({ templatePhotoEditMode }),

  commitState: (next) =>
    set((state) => ({
      image: next.image !== undefined ? next.image : state.image,
      collage: next.collage !== undefined ? next.collage : state.collage,
      collageLivePreview: null,
      texts: next.texts !== undefined ? next.texts : state.texts,
      textGraphics: next.textGraphics !== undefined ? next.textGraphics : state.textGraphics,
      shapes: next.shapes !== undefined ? next.shapes : state.shapes,
      overlayImages: next.overlayImages !== undefined ? next.overlayImages : state.overlayImages,
      ungroupedGroupIds:
        next.ungroupedGroupIds !== undefined ? next.ungroupedGroupIds : state.ungroupedGroupIds,
      adjustments: next.adjustments !== undefined ? next.adjustments : state.adjustments,
      filter: next.filter !== undefined ? next.filter : state.filter,
      frame: next.frame !== undefined ? next.frame : state.frame,
      history: [...state.history.slice(-29), makeSnapshot(state)],
      future: [],
    })),

  pushHistorySnapshot: (snapshot) =>
    set((state) => ({
      history: [...state.history.slice(-29), snapshot],
      future: [],
    })),

  setAdjustments: (updater) =>
    set((state) => ({
      adjustments:
        typeof updater === 'function'
          ? updater(state.adjustments)
          : { ...state.adjustments, ...updater },
    })),

  resetAdjustments: () => set({ adjustments: { ...DEFAULT_ADJUSTMENTS } }),

  setFilter: (updater) =>
    set((state) => ({
      filter:
        typeof updater === 'function' ? updater(state.filter) : { ...state.filter, ...updater },
    })),

  resetFilter: () => set({ filter: { ...DEFAULT_FILTER } }),

  setFrame: (updater) =>
    set((state) => ({
      frame: typeof updater === 'function' ? updater(state.frame) : { ...state.frame, ...updater },
    })),

  resetFrame: () => set({ frame: { ...DEFAULT_FRAME } }),

  setIsCropping: (isCropping) =>
    set((state) => ({
      isCropping,
      isMosaicMode: isCropping ? false : state.isMosaicMode,
      isBlurMode: isCropping ? false : state.isBlurMode,
      selectedBackground: isCropping ? false : state.selectedBackground,
      cropRegion: isCropping ? state.cropRegion : null,
      cropTargetSize: isCropping ? state.cropTargetSize : null,
    })),

  setCropShape: (cropShape) =>
    set((state) => ({
      cropShape,
      cropTargetSize: null,
      cropRegion: null,
      cropResetTick: state.cropResetTick + 1,
      cropAspect: isAspectLockedCropShape(cropShape)
        ? 1
        : cropShape === 'freeform'
          ? null
          : (cropShape === 'rectangle' || cropShape === 'ellipse') &&
              (state.cropAspect === null || state.cropAspect === 1)
            ? 3 / 2
            : state.cropAspect,
    })),

  setCropAspect: (cropAspect) =>
    set((state) => ({
      cropAspect,
      cropTargetSize: null,
      cropRegion: null,
      cropResetTick: state.cropResetTick + 1,
      cropShape: isAspectLockedCropShape(state.cropShape)
        ? state.cropShape === 'circle' && cropAspect === 1
          ? 'circle'
          : cropAspect === null
            ? 'freeform'
            : cropAspect === 1
              ? 'square'
              : 'rectangle'
        : state.cropShape,
    })),
  setCropCornerRadius: (cropCornerRadius) => set({ cropCornerRadius }),
  setCropRegion: (cropRegion) => set({ cropRegion }),
  setCropTargetSize: (cropTargetSize) =>
    set((state) => ({
      cropTargetSize,
      cropShape: 'rectangle',
      cropAspect: cropTargetSize ? cropTargetSize.width / cropTargetSize.height : null,
      cropRegion: null,
      cropResetTick: state.cropResetTick + 1,
      isCropping: true,
    })),

  setIsMosaicMode: (isMosaicMode) =>
    set((state) => ({
      isMosaicMode,
      isCropping: isMosaicMode ? false : state.isCropping,
      isCutoutMode: isMosaicMode ? false : state.isCutoutMode,
      isBlurMode: isMosaicMode ? false : state.isBlurMode,
      cutoutPreviewing: isMosaicMode ? false : state.cutoutPreviewing,
      selectedId: isMosaicMode ? null : state.selectedId,
      selectedBackground: isMosaicMode ? false : state.selectedBackground,
      mosaicHasStrokes: isMosaicMode ? state.mosaicHasStrokes : false,
      mosaicResetTick: isMosaicMode ? state.mosaicResetTick : state.mosaicResetTick + 1,
    })),
  setMosaicPattern: (mosaicPattern) => set({ mosaicPattern }),
  setMosaicIntensity: (mosaicIntensity) => set({ mosaicIntensity }),
  setMosaicBrushMode: (mosaicBrushMode) => set({ mosaicBrushMode }),
  setMosaicBrushSize: (mosaicBrushSize) => set({ mosaicBrushSize }),
  setMosaicHasStrokes: (mosaicHasStrokes) => set({ mosaicHasStrokes }),
  triggerMosaicApply: () => set((state) => ({ mosaicApplyTick: state.mosaicApplyTick + 1 })),
  triggerMosaicCancel: () =>
    set((state) => ({
      isMosaicMode: false,
      mosaicHasStrokes: false,
      mosaicResetTick: state.mosaicResetTick + 1,
    })),

  setIsCutoutMode: (active) =>
    set((state) => ({
      isCutoutMode: active,
      isCropping: active ? false : state.isCropping,
      isMosaicMode: active ? false : state.isMosaicMode,
      isBlurMode: active ? false : state.isBlurMode,
      cutoutPreviewing: false,
      cutoutHasStrokes: active ? state.cutoutHasStrokes : false,
      cutoutResetTick: active ? state.cutoutResetTick : state.cutoutResetTick + 1,
      selectedId: active ? null : state.selectedId,
      selectedBackground: active ? false : state.selectedBackground,
    })),
  setCutoutArea: (cutoutArea) => set({ cutoutArea, cutoutBrushMode: 'add' }),
  setCutoutBrushMode: (cutoutBrushMode) => set({ cutoutBrushMode }),
  setCutoutBrushSize: (cutoutBrushSize) =>
    set({ cutoutBrushSize: Math.min(150, Math.max(4, Math.round(cutoutBrushSize))) }),
  setCutoutSmoothEdges: (cutoutSmoothEdges) =>
    set({ cutoutSmoothEdges: Math.min(40, Math.max(0, Math.round(cutoutSmoothEdges))) }),
  setCutoutCropMinimal: (cutoutCropMinimal) => set({ cutoutCropMinimal }),
  setCutoutPreviewing: (cutoutPreviewing) => set({ cutoutPreviewing }),
  setCutoutHasStrokes: (cutoutHasStrokes) => set({ cutoutHasStrokes }),
  triggerCutoutApply: () =>
    set((state) => ({ cutoutApplyTick: state.cutoutApplyTick + 1 })),
  triggerCutoutCancel: () =>
    set((state) => ({
      isCutoutMode: false,
      cutoutPreviewing: false,
      cutoutHasStrokes: false,
      cutoutResetTick: state.cutoutResetTick + 1,
    })),

  setIsBlurMode: (active) =>
    set((state) => ({
      isBlurMode: active,
      isCropping: active ? false : state.isCropping,
      isMosaicMode: active ? false : state.isMosaicMode,
      isCutoutMode: active ? false : state.isCutoutMode,
      cutoutPreviewing: active ? false : state.cutoutPreviewing,
      blurRegion: active ? { ...DEFAULT_BLUR_REGION } : state.blurRegion,
      blurResetTick: active ? state.blurResetTick : state.blurResetTick + 1,
      selectedId: active ? null : state.selectedId,
      selectedBackground: active ? false : state.selectedBackground,
    })),
  setBlurMode: (blurMode) => set({ blurMode }),
  setBlurIntensity: (blurIntensity) =>
    set({ blurIntensity: Math.min(100, Math.max(0, Math.round(blurIntensity))) }),
  setBlurRegion: (region) =>
    set((state) => ({
      blurRegion: { ...state.blurRegion, ...region },
    })),
  triggerBlurApply: () => set((state) => ({ blurApplyTick: state.blurApplyTick + 1 })),
  triggerBlurCancel: () =>
    set((state) => ({
      isBlurMode: false,
      blurRegion: { ...DEFAULT_BLUR_REGION },
      blurIntensity: 50,
      blurResetTick: state.blurResetTick + 1,
    })),

  addText: (text) =>
    set((state) => ({
      texts: [...state.texts, text],
      selectedId: text.id,
      isCropping: false,
      history: [...state.history.slice(-29), makeSnapshot(state)],
      future: [],
    })),

  updateText: (id, updates, recordHistory = true) =>
    set((state) => {
      if (!state.texts.some((item) => item.id === id)) return state
      const nextTexts = state.texts.map((item) =>
        item.id === id ? { ...item, ...updates } : item,
      )
      if (!recordHistory) return { texts: nextTexts }
      return {
        texts: nextTexts,
        history: [...state.history.slice(-29), makeSnapshot(state)],
        future: [],
      }
    }),

  addTextGraphic: (graphic) =>
    set((state) => ({
      textGraphics: [...state.textGraphics, graphic],
      selectedId: graphic.id,
      isCropping: false,
      history: [...state.history.slice(-29), makeSnapshot(state)],
      future: [],
    })),

  addTextTemplate: ({ texts, graphic }) =>
    set((state) => {
      const totalItems = texts.length + (graphic ? 1 : 0)
      const groupId = texts[0]?.groupId ?? graphic?.groupId
      const nextSelected =
        totalItems > 1 && groupId ? groupId : (texts[0]?.id ?? graphic?.id ?? state.selectedId)
      return {
        texts: [...state.texts, ...texts],
        textGraphics: graphic ? [...state.textGraphics, graphic] : state.textGraphics,
        selectedId: nextSelected,
        isCropping: false,
        history: [...state.history.slice(-29), makeSnapshot(state)],
        future: [],
      }
    }),

  updateTextGraphic: (id, updates, recordHistory = true) =>
    set((state) => {
      if (!state.textGraphics.some((item) => item.id === id)) return state
      const nextGraphics = state.textGraphics.map((item) =>
        item.id === id ? { ...item, ...updates } : item,
      )
      if (!recordHistory) return { textGraphics: nextGraphics }
      return {
        textGraphics: nextGraphics,
        history: [...state.history.slice(-29), makeSnapshot(state)],
        future: [],
      }
    }),

  updateTextGroup: (textUpdates, graphicUpdates, recordHistory = true) =>
    set((state) => {
      const textMap = new Map(textUpdates.map((u) => [u.id, u.updates]))
      const graphicMap = new Map(graphicUpdates.map((u) => [u.id, u.updates]))
      if (textMap.size === 0 && graphicMap.size === 0) return state
      const nextTexts =
        textMap.size > 0
          ? state.texts.map((item) => {
              const upd = textMap.get(item.id)
              return upd ? { ...item, ...upd } : item
            })
          : state.texts
      const nextGraphics =
        graphicMap.size > 0
          ? state.textGraphics.map((item) => {
              const upd = graphicMap.get(item.id)
              return upd ? { ...item, ...upd } : item
            })
          : state.textGraphics
      if (!recordHistory) return { texts: nextTexts, textGraphics: nextGraphics }
      return {
        texts: nextTexts,
        textGraphics: nextGraphics,
        history: [...state.history.slice(-29), makeSnapshot(state)],
        future: [],
      }
    }),

  ungroupTemplate: (groupId) =>
    set((state) => {
      const firstMember =
        state.texts.find((t) => t.groupId === groupId) ??
        state.textGraphics.find((g) => g.groupId === groupId)
      if (!firstMember) return state
      const nextUngrouped = state.ungroupedGroupIds.includes(groupId)
        ? state.ungroupedGroupIds
        : [...state.ungroupedGroupIds, groupId]
      return {
        ungroupedGroupIds: nextUngrouped,
        selectedId: state.selectedId === groupId ? firstMember.id : state.selectedId,
        history: [...state.history.slice(-29), makeSnapshot(state)],
        future: [],
      }
    }),

  regroupTemplate: (groupId) =>
    set((state) => {
      const count =
        state.texts.filter((t) => t.groupId === groupId).length +
        state.textGraphics.filter((g) => g.groupId === groupId).length
      if (count < 2) return state
      return {
        ungroupedGroupIds: state.ungroupedGroupIds.filter((id) => id !== groupId),
        selectedId: groupId,
        history: [...state.history.slice(-29), makeSnapshot(state)],
        future: [],
      }
    }),

  setTextDraft: (updates) =>
    set((state) => ({
      textDraft: {
        ...state.textDraft,
        ...updates,
        shadow: updates.shadow ? { ...updates.shadow } : state.textDraft.shadow,
      },
    })),

  addShape: (shape) =>
    set((state) => ({
      shapes: [...state.shapes, shape],
      selectedId: shape.id,
      isCropping: false,
      history: [...state.history.slice(-29), makeSnapshot(state)],
      future: [],
    })),

  updateShape: (id, updates, recordHistory = true) =>
    set((state) => {
      if (!state.shapes.some((item) => item.id === id)) return state
      const nextShapes = state.shapes.map((item) =>
        item.id === id ? { ...item, ...updates } : item,
      )
      if (!recordHistory) return { shapes: nextShapes }
      return {
        shapes: nextShapes,
        history: [...state.history.slice(-29), makeSnapshot(state)],
        future: [],
      }
    }),

  addOverlayImage: (item) =>
    set((state) => ({
      overlayImages: [...(state.overlayImages ?? []), item],
      selectedId: item.id,
      isCropping: false,
      templatePhotoEditMode: false,
      history: [...state.history.slice(-29), makeSnapshot(state)],
      future: [],
    })),

  updateOverlayImage: (id, updates, recordHistory = true) =>
    set((state) => {
      const currentOverlays = state.overlayImages ?? []
      if (!currentOverlays.some((item) => item.id === id)) return state
      const nextOverlays = currentOverlays.map((item) =>
        item.id === id ? { ...item, ...updates } : item,
      )
      if (!recordHistory) return { overlayImages: nextOverlays }
      return {
        overlayImages: nextOverlays,
        history: [...state.history.slice(-29), makeSnapshot(state)],
        future: [],
      }
    }),

  moveOverlayImageLayer: (id, direction) =>
    set((state) => {
      const currentOverlays = state.overlayImages ?? []
      const idx = currentOverlays.findIndex((item) => item.id === id)
      if (idx === -1) return state
      const targetIdx = direction === 'up' ? idx + 1 : idx - 1
      if (targetIdx < 0 || targetIdx >= currentOverlays.length) return state
      const nextOverlays = [...currentOverlays]
      const [moved] = nextOverlays.splice(idx, 1)
      nextOverlays.splice(targetIdx, 0, moved)
      return {
        overlayImages: nextOverlays,
        history: [...state.history.slice(-29), makeSnapshot(state)],
        future: [],
      }
    }),

  deleteSelected: (id) =>
    set((state) => {
      const currentOverlays = state.overlayImages ?? []
      const isGroup =
        state.texts.some((t) => t.groupId === id) ||
        state.textGraphics.some((g) => g.groupId === id)
      const nextTexts = isGroup
        ? state.texts.filter((item) => item.groupId !== id)
        : state.texts.filter((item) => item.id !== id)
      const nextGraphics = isGroup
        ? state.textGraphics.filter((item) => item.groupId !== id)
        : state.textGraphics.filter((item) => item.id !== id)
      const nextShapes = state.shapes.filter((item) => item.id !== id)
      const nextOverlays = currentOverlays.filter((item) => item.id !== id)
      if (
        nextTexts.length === state.texts.length &&
        nextGraphics.length === state.textGraphics.length &&
        nextShapes.length === state.shapes.length &&
        nextOverlays.length === currentOverlays.length
      ) {
        return state
      }
      return {
        texts: nextTexts,
        textGraphics: nextGraphics,
        shapes: nextShapes,
        overlayImages: nextOverlays,
        ungroupedGroupIds: isGroup
          ? state.ungroupedGroupIds.filter((g) => g !== id)
          : state.ungroupedGroupIds,
        selectedId: state.selectedId === id ? null : state.selectedId,
        history: [...state.history.slice(-29), makeSnapshot(state)],
        future: [],
      }
    }),

  undo: () => {
    const state = get()
    const previous = state.history.at(-1)
    if (!previous) return
    set({
      image: previous.image,
      collage: previous.collage ?? null,
      selectedCollageCell: null,
      selectedBackground: false,
      texts: previous.texts,
      textGraphics: previous.textGraphics,
      shapes: previous.shapes,
      overlayImages: previous.overlayImages ?? [],
      ungroupedGroupIds: previous.ungroupedGroupIds ?? [],
      adjustments: previous.adjustments,
      filter: previous.filter,
      frame: previous.frame,
      selectedId: null,
      isCropping: false,
      isMosaicMode: false,
      isBlurMode: false,
      mosaicHasStrokes: false,
      cropRegion: null,
      cropTargetSize: null,
      history: state.history.slice(0, -1),
      future: [...state.future, makeSnapshot(state)],
    })
  },

  redo: () => {
    const state = get()
    const next = state.future.at(-1)
    if (!next) return
    set({
      image: next.image,
      collage: next.collage ?? null,
      selectedCollageCell: null,
      selectedBackground: false,
      texts: next.texts,
      textGraphics: next.textGraphics,
      shapes: next.shapes,
      overlayImages: next.overlayImages ?? [],
      ungroupedGroupIds: next.ungroupedGroupIds ?? [],
      adjustments: next.adjustments,
      filter: next.filter,
      frame: next.frame,
      selectedId: null,
      isCropping: false,
      isMosaicMode: false,
      isBlurMode: false,
      mosaicHasStrokes: false,
      cropRegion: null,
      cropTargetSize: null,
      future: state.future.slice(0, -1),
      history: [...state.history.slice(-29), makeSnapshot(state)],
    })
  },

  setRightPanelOpen: (rightPanelOpen) => set({ rightPanelOpen }),
  setRightPanelTab: (rightPanelTab) => set({ rightPanelTab }),
  setShadowsPanelOpen: (shadowsPanelOpen) =>
    set(
      shadowsPanelOpen
        ? { shadowsPanelOpen: true, textEffectsPanelOpen: false, cellAdjustPanelOpen: false }
        : { shadowsPanelOpen: false },
    ),
  setTextEffectsPanelOpen: (textEffectsPanelOpen) =>
    set(
      textEffectsPanelOpen
        ? { textEffectsPanelOpen: true, shadowsPanelOpen: false, cellAdjustPanelOpen: false }
        : { textEffectsPanelOpen: false },
    ),
  setCellAdjustPanelOpen: (cellAdjustPanelOpen) =>
    set(
      cellAdjustPanelOpen
        ? { cellAdjustPanelOpen: true, shadowsPanelOpen: false, textEffectsPanelOpen: false }
        : { cellAdjustPanelOpen: false },
    ),

  addPage: (blankImage) =>
    set((state) => {
      const currentSnapshot = makeSnapshot(state)
      const savedPages = state.pages.map((p) =>
        p.id === state.activePageId ? { ...p, snapshot: currentSnapshot } : p,
      )
      const nextNum = savedPages.length + 1
      const newId = `page-${Date.now()}-${nextNum}`
      const newPage: EditorPage = {
        id: newId,
        label: `Page ${nextNum}`,
        snapshot: {
          image: blankImage,
          collage: null,
          texts: [],
          textGraphics: [],
          shapes: [],
          overlayImages: [],
          ungroupedGroupIds: [],
          adjustments: { ...DEFAULT_ADJUSTMENTS },
          filter: { ...DEFAULT_FILTER },
          frame: { ...DEFAULT_FRAME },
        },
      }
      return {
        pages: [...savedPages, newPage],
        activePageId: newId,
        image: blankImage,
        collage: null,
        selectedCollageCell: null,
        selectedBackground: false,
        shadowsPanelOpen: false,
        cellAdjustPanelOpen: false,
        collageZoomEditCell: null,
        collageLivePreview: null,
        texts: [],
        textGraphics: [],
        shapes: [],
        overlayImages: [],
        ungroupedGroupIds: [],
        adjustments: { ...DEFAULT_ADJUSTMENTS },
        filter: { ...DEFAULT_FILTER },
        frame: { ...DEFAULT_FRAME },
        selectedId: null,
        isCropping: false,
        isMosaicMode: false,
        isCutoutMode: false,
        isBlurMode: false,
        history: [],
        future: [],
      }
    }),

  switchPage: (pageId) =>
    set((state) => {
      if (pageId === state.activePageId) return state
      const target = state.pages.find((p) => p.id === pageId)
      if (!target) return state
      const currentSnapshot = makeSnapshot(state)
      const savedPages = state.pages.map((p) =>
        p.id === state.activePageId ? { ...p, snapshot: currentSnapshot } : p,
      )
      const snap = target.snapshot
      return {
        pages: savedPages,
        activePageId: pageId,
        image: snap.image,
        collage: snap.collage ?? null,
        selectedCollageCell: snap.collage ? 0 : null,
        selectedBackground: false,
        collageZoomEditCell: null,
        collageLivePreview: null,
        texts: snap.texts,
        textGraphics: snap.textGraphics,
        shapes: snap.shapes,
        overlayImages: snap.overlayImages ?? [],
        ungroupedGroupIds: snap.ungroupedGroupIds ?? [],
        adjustments: { ...snap.adjustments },
        filter: { ...snap.filter },
        frame: { ...snap.frame },
        selectedId: null,
        isCropping: false,
        isMosaicMode: false,
        isCutoutMode: false,
        isBlurMode: false,
        history: [],
        future: [],
      }
    }),

  duplicatePage: (pageId) =>
    set((state) => {
      const currentSnapshot = makeSnapshot(state)
      const savedPages = state.pages.map((p) =>
        p.id === state.activePageId ? { ...p, snapshot: currentSnapshot } : p,
      )
      const idx = savedPages.findIndex((p) => p.id === pageId)
      if (idx === -1) return state
      const source = savedPages[idx]
      const newId = `page-${Date.now()}-${savedPages.length + 1}`
      const copy: EditorPage = {
        id: newId,
        label: `Page ${savedPages.length + 1}`,
        snapshot: {
          ...source.snapshot,
          texts: source.snapshot.texts.map((t) => ({ ...t })),
          textGraphics: source.snapshot.textGraphics.map((g) => ({ ...g })),
          shapes: source.snapshot.shapes.map((sh) => ({ ...sh })),
          overlayImages: (source.snapshot.overlayImages ?? []).map((ov) => ({ ...ov })),
          adjustments: { ...source.snapshot.adjustments },
          filter: { ...source.snapshot.filter },
          frame: { ...source.snapshot.frame },
        },
      }
      const nextPages = [...savedPages.slice(0, idx + 1), copy, ...savedPages.slice(idx + 1)]
      return {
        pages: nextPages,
        activePageId: newId,
        image: copy.snapshot.image,
        collage: copy.snapshot.collage ?? null,
        selectedCollageCell: copy.snapshot.collage ? 0 : null,
        selectedBackground: false,
        collageZoomEditCell: null,
        collageLivePreview: null,
        texts: copy.snapshot.texts,
        textGraphics: copy.snapshot.textGraphics,
        shapes: copy.snapshot.shapes,
        overlayImages: copy.snapshot.overlayImages ?? [],
        ungroupedGroupIds: copy.snapshot.ungroupedGroupIds ?? [],
        adjustments: { ...copy.snapshot.adjustments },
        filter: { ...copy.snapshot.filter },
        frame: { ...copy.snapshot.frame },
        selectedId: null,
        isCropping: false,
        isMosaicMode: false,
        isCutoutMode: false,
        isBlurMode: false,
        history: [],
        future: [],
      }
    }),

  deletePage: (pageId) =>
    set((state) => {
      if (state.pages.length <= 1) return state
      const currentSnapshot = makeSnapshot(state)
      const savedPages = state.pages.map((p) =>
        p.id === state.activePageId ? { ...p, snapshot: currentSnapshot } : p,
      )
      const nextPages = savedPages.filter((p) => p.id !== pageId)
      if (pageId !== state.activePageId) {
        return { pages: nextPages }
      }
      const fallback = nextPages[Math.max(0, nextPages.length - 1)]
      const snap = fallback.snapshot
      return {
        pages: nextPages,
        activePageId: fallback.id,
        image: snap.image,
        collage: snap.collage ?? null,
        selectedCollageCell: snap.collage ? 0 : null,
        selectedBackground: false,
        collageZoomEditCell: null,
        collageLivePreview: null,
        texts: snap.texts,
        textGraphics: snap.textGraphics,
        shapes: snap.shapes,
        overlayImages: snap.overlayImages ?? [],
        ungroupedGroupIds: snap.ungroupedGroupIds ?? [],
        adjustments: { ...snap.adjustments },
        filter: { ...snap.filter },
        frame: { ...snap.frame },
        selectedId: null,
        isCropping: false,
        isMosaicMode: false,
        isCutoutMode: false,
        isBlurMode: false,
        history: [],
        future: [],
      }
    }),
}))
