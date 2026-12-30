import { pavementBounds } from './layout'
const { west, east, north, south } = pavementBounds

/** Whether a rectangle of deck stays clear of the broken outline below. Rays
 * can't see where the shader drops a pixel, so the outer deck must stay out of
 * their way, or it hides the sky from the lower ground beside it. */
export const wholeDeck = (x: number, z: number, halfX: number, halfZ: number) =>
  Math.min(x - halfX - west, east - x - halfX, z - halfZ - north, south - z - halfZ) > 110
