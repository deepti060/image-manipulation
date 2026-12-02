import type { Metadata } from 'next'
import { ImageEditor } from '@/components/ImageEditor'

export const metadata: Metadata = {
  title: 'Image Editor',
}

export default function EditorPage() {
  return <ImageEditor />
}
