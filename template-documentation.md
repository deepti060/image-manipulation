# PIXORA Templates — How They Work

This guide explains in simple terms how **Templates** are built, rendered, and edited in PIXORA.

---

## 1. The Big Idea: Layers Stacked Together

A PIXORA template is **not** a single flat picture. It is a stack of **5 layers** combined together on the canvas so you can change the **background color**, **swap photos**, and **edit text** independently:

```mermaid
flowchart TD
    L1["1. Background Color (collage.borderColor)"] --> L2["2. Optional Background Image / Frame Mats (backgroundImageSrc / cellFrameStyle)"]
    L2 --> L3["3. Replaceable Photo Slots (cells — cropped & zoomed photos)"]
    L3 --> L4["4. Transparent PNG Overlay & Decorations (overlayImageSrc / decorationsAfter)"]
    L4 --> L5["5. Editable Text Layers (texts — Fabric.js Textbox on top)"]
```

- **Background Color (`collage.borderColor`)**: Painted first at the very bottom. If there is no opaque `backgroundImageSrc` covering it, changing the Background Color updates the whole template live.
- **Photo Slots (`cells`)**: Each slot has `[x, y, width, height]` (or 4 corner points for tilted Polaroids) in percentages (`0–100`). Users can click any slot to **replace, zoom, pan, rotate, flip, or swap** its photo.
- **Transparent PNG Overlay (`overlayImageSrc`)**: Optional transparent PNG (frames, tape, stickers, borders) drawn *on top* of the photos while letting the background color show through.
- **Editable Text (`texts`)**: Converted into real **Fabric.js** text objects so users can double-click to type, change font, size, color, bold/italic, alignment, or drag them anywhere.

---

## 2. Two Ways to Build Image-Based Templates

```mermaid
flowchart LR
    A["Choose Template Type"] --> B["Mode 1: Collage / Photo Template"]
    A --> C["Mode 2: Full-Image Poster / Quote"]
    B --> B1["cells: 1 or more photo slots"]
    B --> B2["overlayImageSrc: transparent PNG frame"]
    B --> B3["texts: editable titles & captions"]
    C --> C1["cells: empty array"]
    C --> C2["backgroundImageSrc: full poster PNG/JPG"]
    C --> C3["texts: editable headline & body"]
```

| Feature | Mode 1: Photo Collage Template | Mode 2: Full-Image Poster |
| :--- | :--- | :--- |
| **Photo Slots (`cells`)** | 1 or more replaceable slots | `[]` (no photo slots) |
| **Background Color** | Changeable (`borderColor`) | Covered if `backgroundImageSrc` is opaque |
| **Artwork / Frames** | `overlayImageSrc` (transparent PNG) + `cellFrameStyle` | `backgroundImageSrc` (JPG/PNG) |
| **Editable Text** | Yes (`texts: [...]`) | Yes (`texts: [...]`) |

---

## 3. What Happens When You Click a Template

```mermaid
sequenceDiagram
    participant User
    participant Panel as "TemplatesPanel (Sidebar)"
    participant Engine as "collage.ts (Renderer)"
    participant Canvas as "CanvasStage (Fabric.js)"

    User->>Panel: Clicks a template card (e.g. Happy Birthday)
    Panel->>Engine: extractTemplateDefaultPhotos(tpl)
    Engine-->>Panel: Crops default photos from previewImageSrc
    Panel->>Engine: renderCollageImage(nextCollage)
    Engine-->>Panel: Returns composited canvas image
    Panel->>Panel: materializeTemplateTexts(tpl)
    Panel->>Canvas: commitState(collage, image, texts)
    Canvas-->>User: Displays template with clickable photos & editable text
```

1. **Sidebar Preview (`TemplateMiniPreview`)**: Renders the static thumbnail (`previewImageSrc`, e.g. `/templates/3.png`) using a standard `<img>` tag.
2. **Default Slot Extraction (`extractTemplateDefaultPhotos`)**: Crops the sample photos from `previewImageSrc` into each slot so the template opens ready to use.
3. **Canvas Rendering (`renderCollageImage`)**: Draws `borderColor`, optional `backgroundImageSrc`, `decorationsBefore`, each photo inside its clipped slot (`cells`), `overlayImageSrc`, and `decorationsAfter`.
4. **Text Layers (`materializeTemplateTexts`)**: Places each item from `texts` onto the Fabric.js canvas above the rendered image.

---

## 4. Key Files in the Project

| File | Purpose |
| :--- | :--- |
| [collageTemplates.ts](file:///g:/image-manipulation/src/lib/collageTemplates.ts) | Defines `StaticCollageTemplate` and the 8 built-in templates (`STATIC_COLLAGE_TEMPLATES`) |
| [collage.ts](file:///g:/image-manipulation/src/lib/imageProcessing/collage.ts) | Extracts default slot photos and renders the layered collage canvas (`renderCollageImage`) |
| [TemplatesPanel.tsx](file:///g:/image-manipulation/src/components/editor/panels/TemplatesPanel.tsx) | Sidebar UI: browse, search, category filter, background color, photo slots, and inline text editor |
| [CanvasStage.tsx](file:///g:/image-manipulation/src/components/editor/CanvasStage.tsx) | Handles clicking/dragging photo slots and selecting/editing Fabric.js text objects on the canvas |
| `public/templates/` | Stores template PNG images (`1.png`–`8.png`) |

---

## 5. How to Add a New Template

Add a new entry to `STATIC_COLLAGE_TEMPLATES` in [collageTemplates.ts](file:///g:/image-manipulation/src/lib/collageTemplates.ts):

```ts
{
  id: 'tpl-my-new-card',
  label: 'Summer Vibes',
  subtitle: '2-photo card • editable text',
  category: 'travel',
  aspectLabel: '4:3',
  aspectRatio: 4 / 3,
  width: 1152,
  height: 864,
  backgroundColor: '#fef3c7',
  previewImageSrc: '/templates/my-card-preview.png', // Sidebar thumbnail
  overlayImageSrc: '/templates/my-card-frame.png',   // Optional transparent PNG frame
  spacing: 0,
  margins: 0,
  cornerRadius: 0,
  cells: [
    makeRectCellSpec(10, 15, 38, 60), // Slot 1 (x%, y%, width%, height%)
    makeRectCellSpec(52, 15, 38, 60), // Slot 2
  ],
  defaultPhotoSrcs: [],
  texts: [
    {
      x: 200,
      y: 700,
      width: 752,
      rotation: 0,
      text: 'Summer Vibes',
      fontSize: 64,
      fontFamily: 'Caveat',
      fontWeight: 'bold',
      fontStyle: 'normal',
      underline: false,
      textAlign: 'center',
      fill: '#0f172a',
    },
  ],
}
```
