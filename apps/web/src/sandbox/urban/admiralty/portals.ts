// Through openings in the flight-control towers, in local gate metres.
// X runs across the deck. Each pair is a clear vertical interval over
// the full depth of the tower, with a longitudinal sightline along Z.
// Keep the Copper carriage and its two sets of clamps between the slots.
export const portals = {
  alpine:   { x: 0,   half: 72, slots: [[315, 565]] },
  ice:      { x: 0,   half: 56, slots: [[252, 434]] },
  badlands: { x: 143, half: 21, slots: [[310, 415], [534, 694]] },
} as const
