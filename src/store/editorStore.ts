import { create } from 'zustand'
import { isAspectLockedCropShape } from '@/lib/cropShapes'
import {
  DEFAULT_ADJUSTMENTS,
  DEFAULT_FILTER,
  DEFAULT_FRAME,
  DEFAULT_TEXT_DRAFT,
  type CollageCellPhoto,
  type CollageState,
  type CropRegion,
  type CropShapeType,
  type CropTargetSize,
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
  collage: CollageState | null
  selectedCollageCell: number | null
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

  // History
  history: EditorSnapshot[]
  future: EditorSnapshot[]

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
  collage: null,
  selectedCollageCell: null,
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

  history: [],
  future: [],

  setActiveTab: (activeTab) =>
    set((state) => ({
      activeTab,
      isCropping: activeTab === 'crop' ? state.isCropping : false,
      isMosaicMode: activeTab === 'adjust' ? state.isMosaicMode : false,
      mosaicHasStrokes: activeTab === 'adjust' ? state.mosaicHasStrokes : false,
      templatePhotoEditMode: activeTab === 'templates' ? state.templatePhotoEditMode : false,
    })),

  setSelectedId: (selectedId) => set({ selectedId }),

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
        collage: null,
        selectedCollageCell: null,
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
      }
      if (!recordHistory) return base
      return {
        ...base,
        history: [...state.history.slice(-29), makeSnapshot(state)],
        future: [],
      }
    }),

  setSelectedCollageCell: (selectedCollageCell) => set({ selectedCollageCell }),

  setTemplatePhotoEditMode: (templatePhotoEditMode) => set({ templatePhotoEditMode }),

  commitState: (next) =>
    set((state) => ({
      image: next.image !== undefined ? next.image : state.image,
      collage: next.collage !== undefined ? next.collage : state.collage,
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
      selectedId: isMosaicMode ? null : state.selectedId,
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
      mosaicHasStrokes: false,
      cropRegion: null,
      cropTargetSize: null,
      future: state.future.slice(0, -1),
      history: [...state.history.slice(-29), makeSnapshot(state)],
    })
  },
}))
