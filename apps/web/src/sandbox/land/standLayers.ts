/** These choices are fixed for the lifetime of a survey. A lawn
 * excludes grasses in nursery(). Stock takes the flowers and reeds,
 * and the gardener growing that stock also supplies its own roots.
 * Keep the floor records for contact shade even without their meshes. */
export function usesPlantLayer(index: number, lawn: boolean, stock: boolean) {
  switch (index) {
    case 3: case 7: case 8: case 9: case 10:
      return !lawn
    case 4: case 5: case 11: case 12: case 14: case 15:
      return !stock
    default:
      return true
  }
}
