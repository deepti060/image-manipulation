import { useEffect } from 'react'
import { Textbox, type Canvas as FabricCanvas } from 'fabric'
import {
  deleteCollageCellElement,
  isCollageCellDeleted,
  isCollageCellLocked,
  renderCollageImage,
} from '@/lib/imageProcessing/collage'
import { useEditorStore } from '@/store/editorStore'

export function useEditorShortcuts(
  fabricRef: React.RefObject<FabricCanvas | null>,
  onApplyCrop?: () => void,
) {
  const selectedId = useEditorStore((s) => s.selectedId)
  const texts = useEditorStore((s) => s.texts)
  const textGraphics = useEditorStore((s) => s.textGraphics)
  const overlayImages = useEditorStore((s) => s.overlayImages)
  const collage = useEditorStore((s) => s.collage)
  const selectedCollageCell = useEditorStore((s) => s.selectedCollageCell)
  const collageZoomEditCell = useEditorStore((s) => s.collageZoomEditCell)
  const isCropping = useEditorStore((s) => s.isCropping)
  const isMosaicMode = useEditorStore((s) => s.isMosaicMode)
  const isCutoutMode = useEditorStore((s) => s.isCutoutMode)
  const isBlurMode = useEditorStore((s) => s.isBlurMode)
  const blurIntensity = useEditorStore((s) => s.blurIntensity)
  const mosaicHasStrokes = useEditorStore((s) => s.mosaicHasStrokes)
  const setIsCropping = useEditorStore((s) => s.setIsCropping)
  const setCollage = useEditorStore((s) => s.setCollage)
  const setSelectedCollageCell = useEditorStore((s) => s.setSelectedCollageCell)
  const updateText = useEditorStore((s) => s.updateText)
  const triggerMosaicApply = useEditorStore((s) => s.triggerMosaicApply)
  const triggerMosaicCancel = useEditorStore((s) => s.triggerMosaicCancel)
  const triggerBlurApply = useEditorStore((s) => s.triggerBlurApply)
  const triggerBlurCancel = useEditorStore((s) => s.triggerBlurCancel)
  const deleteSelected = useEditorStore((s) => s.deleteSelected)
  const undo = useEditorStore((s) => s.undo)
  const redo = useEditorStore((s) => s.redo)

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      const isInputFocused =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      if (isInputFocused) return

      const active = fabricRef.current?.getActiveObject()
      const editingText = active instanceof Textbox && active.isEditing
      if (editingText) return

      const mod = event.ctrlKey || event.metaKey
      const key = event.key.toLowerCase()

      if (isCropping) {
        if (event.key === 'Escape') {
          event.preventDefault()
          setIsCropping(false)
          return
        }
        if (event.key === 'Enter' && onApplyCrop) {
          event.preventDefault()
          onApplyCrop()
          return
        }
      }

      if (isMosaicMode) {
        if (event.key === 'Escape') {
          event.preventDefault()
          triggerMosaicCancel()
          return
        }
        if (event.key === 'Enter' && mosaicHasStrokes) {
          event.preventDefault()
          triggerMosaicApply()
          return
        }
      }

      if (isBlurMode) {
        if (event.key === 'Escape') {
          event.preventDefault()
          triggerBlurCancel()
          return
        }
        if (event.key === 'Enter' && blurIntensity > 0) {
          event.preventDefault()
          triggerBlurApply()
          return
        }
      }

      if (
        (event.key === 'Delete' || event.key === 'Backspace') &&
        !isCropping &&
        !isMosaicMode &&
        !isCutoutMode &&
        !isBlurMode &&
        collageZoomEditCell === null
      ) {
        if (selectedId) {
          const isLockedItem =
            texts.some((t) => (t.id === selectedId || t.groupId === selectedId) && t.locked) ||
            textGraphics.some(
              (g) => (g.id === selectedId || g.groupId === selectedId) && g.locked,
            ) ||
            overlayImages.some((ov) => ov.id === selectedId && ov.locked)
          if (isLockedItem) return
          event.preventDefault()
          deleteSelected(selectedId)
        } else if (
          collage &&
          selectedCollageCell !== null &&
          !isCollageCellDeleted(collage, selectedCollageCell) &&
          !isCollageCellLocked(collage, selectedCollageCell)
        ) {
          event.preventDefault()
          const nextCollage = deleteCollageCellElement(collage, selectedCollageCell)
          setSelectedCollageCell(null)
          void renderCollageImage(nextCollage).then((rendered) => {
            setCollage(nextCollage, rendered, true)
          })
        }
      } else if (mod && key === 'k' && selectedId) {
        const targetText = texts.find((t) => t.id === selectedId)
        if (targetText && !targetText.locked) {
          event.preventDefault()
          const isUpper =
            targetText.text === targetText.text.toUpperCase() &&
            targetText.text !== targetText.text.toLowerCase()
          updateText(
            targetText.id,
            { text: isUpper ? targetText.text.toLowerCase() : targetText.text.toUpperCase() },
            true,
          )
        }
      } else if (mod && key === 'z') {
        event.preventDefault()
        if (event.shiftKey) redo()
        else undo()
      } else if (mod && key === 'y') {
        event.preventDefault()
        redo()
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [
    fabricRef,
    selectedId,
    texts,
    textGraphics,
    overlayImages,
    collage,
    selectedCollageCell,
    collageZoomEditCell,
    isCropping,
    isMosaicMode,
    isCutoutMode,
    isBlurMode,
    blurIntensity,
    mosaicHasStrokes,
    setIsCropping,
    setCollage,
    setSelectedCollageCell,
    updateText,
    triggerMosaicApply,
    triggerMosaicCancel,
    triggerBlurApply,
    triggerBlurCancel,
    deleteSelected,
    undo,
    redo,
    onApplyCrop,
  ])
}
