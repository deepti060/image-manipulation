import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import './globals.css'

export const metadata: Metadata = {
  title: 'PIXORA — Crop, Edit & AI Photo Studio',
  applicationName: 'PIXORA',
  description:
    'Browser-based photo cropping and editing studio with custom shapes, resize, rotate, filters, text, and AI tools.',
  icons: {
    icon: '/favicon.svg',
  },
}

export default function RootLayout({
  children,
}: Readonly<{
  children: ReactNode
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}
