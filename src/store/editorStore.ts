import { create } from 'zustand'

export type TextAlign = 'left' | 'center' | 'right'

export type ShapeType =
  | 'rectangle'
  | 'rounded-rectangle'
  | 'circle'
  | 'ellipse'
  | 'triangle'
  | 'diamond'
  | 'pentagon'
  | 'hexagon'
  | 'octagon'
  | 'star'
  | 'heart'
  | 'cross'
  | 'plus'
  | 'arrow'
  | 'left-arrow'
  | 'right-arrow'
  | 'up-arrow'
  | 'down-arrow'
  | 'chevron'
  | 'cloud'
  | 'lightning'
  | 'shield'
  | 'house'
  | 'tag'
  | 'bookmark'
  | 'trapezoid'
  | 'parallelogram'
  | 'ring'
  | 'burst'
  | 'line'

export type StrokeStyle = 'solid' | 'dashed' | 'dotted'

export type TextObject = {
  id: string
  x: number
  y: number
  width: number
  rotation: number
  text: string
  fontSize: number
  fontFamily: string
  fontWeight: 'normal' | 'bold'
  fontStyle: 'normal' | 'italic'
  underline: boolean
  textAlign: TextAlign
  fill: string
}

export type ShapeObject = {
  id: string
  type: ShapeType
  x: number
  y: number
  width: number
  height: number
  rotation: number
  fill: string
  stroke: string
  strokeWidth: number
  strokeStyle: StrokeStyle
}

export type ImageState = {
  src: string
  width: number
  height: number
}

export type EditorSnapshot = {
  image: ImageState | null
  texts: TextObject[]
  shapes: ShapeObject[]
}

export type EditorTab = 'image' | 'text' | 'shape'

type EditorStore = {
  image: ImageState | null
  texts: TextObject[]
  shapes: ShapeObject[]
  selectedId: string | null
  activeTab: EditorTab
  history: EditorSnapshot[]
  future: EditorSnapshot[]
  setActiveTab: (tab: EditorTab) => void
  setSelectedId: (id: string | null) => void
  loadImage: (image: ImageState, pushHistory?: boolean) => void
  commitState: (next: Partial<EditorSnapshot>) => void
  addText: (text: TextObject) => void
  updateText: (id: string, updates: Partial<TextObject>, recordHistory?: boolean) => void
  addShape: (shape: ShapeObject) => void
  updateShape: (id: string, updates: Partial<ShapeObject>, recordHistory?: boolean) => void
  deleteSelected: (id: string) => void
  undo: () => void
  redo: () => void
}

export const useEditorStore = create<EditorStore>((set, get) => ({
  image: null,
  texts: [],
  shapes: [],
  selectedId: null,
  activeTab: 'image',
  history: [],
  future: [],

  setActiveTab: (activeTab) => set({ activeTab }),

  setSelectedId: (selectedId) => set({ selectedId }),

  loadImage: (image, pushHistory = false) =>
    set((state) => {
      if (pushHistory && state.image) {
        return {
          image,
          texts: [],
          shapes: [],
          selectedId: null,
          history: [
            ...state.history,
            { image: state.image, texts: state.texts, shapes: state.shapes },
          ],
          future: [],
        }
      }
      return {
        image,
        texts: [],
        shapes: [],
        selectedId: null,
        history: [],
        future: [],
      }
    }),

  commitState: (next) =>
    set((state) => ({
      image: next.image !== undefined ? next.image : state.image,
      texts: next.texts !== undefined ? next.texts : state.texts,
      shapes: next.shapes !== undefined ? next.shapes : state.shapes,
      history: [
        ...state.history,
        { image: state.image, texts: state.texts, shapes: state.shapes },
      ],
      future: [],
    })),

  addText: (text) =>
    set((state) => ({
      texts: [...state.texts, text],
      selectedId: text.id,
      history: [
        ...state.history,
        { image: state.image, texts: state.texts, shapes: state.shapes },
      ],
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
        history: [
          ...state.history,
          { image: state.image, texts: state.texts, shapes: state.shapes },
        ],
        future: [],
      }
    }),

  addShape: (shape) =>
    set((state) => ({
      shapes: [...state.shapes, shape],
      selectedId: shape.id,
      history: [
        ...state.history,
        { image: state.image, texts: state.texts, shapes: state.shapes },
      ],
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
        history: [
          ...state.history,
          { image: state.image, texts: state.texts, shapes: state.shapes },
        ],
        future: [],
      }
    }),

  deleteSelected: (id) =>
    set((state) => {
      const nextTexts = state.texts.filter((item) => item.id !== id)
      const nextShapes = state.shapes.filter((item) => item.id !== id)
      if (nextTexts.length === state.texts.length && nextShapes.length === state.shapes.length) {
        return state
      }
      return {
        texts: nextTexts,
        shapes: nextShapes,
        selectedId: state.selectedId === id ? null : state.selectedId,
        history: [
          ...state.history,
          { image: state.image, texts: state.texts, shapes: state.shapes },
        ],
        future: [],
      }
    }),

  undo: () => {
    const state = get()
    const previous = state.history.at(-1)
    if (!previous) return
    set({
      image: previous.image,
      texts: previous.texts,
      shapes: previous.shapes,
      selectedId: null,
      history: state.history.slice(0, -1),
      future: [
        ...state.future,
        { image: state.image, texts: state.texts, shapes: state.shapes },
      ],
    })
  },

  redo: () => {
    const state = get()
    const next = state.future.at(-1)
    if (!next) return
    set({
      image: next.image,
      texts: next.texts,
      shapes: next.shapes,
      selectedId: null,
      future: state.future.slice(0, -1),
      history: [
        ...state.history,
        { image: state.image, texts: state.texts, shapes: state.shapes },
      ],
    })
  },
}))
