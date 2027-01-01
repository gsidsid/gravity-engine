// Optical centres in metres from the passenger datum. Each side has a
// cross-light in the approach mast, one in the rear mast and a return
// over the service road from the outer cheek of the boarding canopy.
// The asymmetric canopy has a shorter east wing.
export const banks = {
  rear: [316.19, 16.81, 220.592],
  lead: [316.19, 23.81, 493.434],
  west: [43.659, 14.38, 278.24],
  east: [37.769, 14.38, 278.24],
} as const
