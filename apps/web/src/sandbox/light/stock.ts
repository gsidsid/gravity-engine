const enamel = 1
/** Construction colours select a substance. The number travels in u as -1-k. */
export const substanceOf = (rgb: number) => {
  const r = (rgb >> 16) & 255,
    g = (rgb >> 8) & 255,
    b = rgb & 255
  const high = Math.max(r, g, b),
    low = Math.min(r, g, b),
    chroma = high ? (high - low) / high : 0
  switch (rgb) {
    case 0x8b8779: // concrete
    case 0x494a48: // shale
    case 0x686762: // deck
      return 0
    case 0x484e50: // steel
    case 0x89857a: // zinc
    case 0x6d6c62: // armour
      return 2
    case 0x848783: // aluminium
      return 3
    case 0x985333: // oxide
      return 4
    case 0x282e31: // carbon
    case 0x14181a: // night
      return 5
    case 0x426066: // glass
      return 6
  }
  if (high < 52) return 5
  if (chroma < 0.12 && high < 150) return 2
  return enamel
}
