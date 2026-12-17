export async function ensureFontLoaded(
  fontFamily: string,
  fontWeight: 'normal' | 'bold' = 'normal',
  fontStyle: 'normal' | 'italic' = 'normal',
): Promise<boolean> {
  if (typeof document === 'undefined' || !('fonts' in document)) return false
  const primary = fontFamily
    .split(',')[0]
    ?.trim()
    .replace(/^['"]|['"]$/g, '')
  if (!primary) return false

  const weight = fontWeight === 'bold' ? '700' : '400'
  const spec = `${fontStyle} ${weight} 24px "${primary}"`
  try {
    if (document.fonts.check(spec)) return false
    await Promise.race([
      document.fonts.load(spec),
      new Promise<void>((resolve) => setTimeout(resolve, 2500)),
    ])
    return true
  } catch {
    return false
  }
}
