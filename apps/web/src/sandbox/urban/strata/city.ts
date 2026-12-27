import type { District } from './station'
import { course } from './frame'
import { plant } from './roof'
import { arena } from './arena'
import { crossing, derrick, outlets, orchard, haulage, stairs, screens } from './rigging'

// A roof bearer runs along each bank. The central works face the two
// lanes, and the pedestrian bridge bears on the short western pylons.
function market(b: District) {
  course(b, 'shop', 12, 39, -114, -76, -20, 20)
  course(b, 'mill', 12, 39, -33, 16, -21, 21)
  course(b, 'home', 12, 39, 52, 113, -20.1, 20.1)
  course(b, 'glass', 22, 32, -80, -30, -8, 3)
  b.t.face([[-80,22,-8], [-30,22,-8], [-30,22,3], [-80,22,3]], b.iron, [0,-1,0])
  course(b, 'home', 39, 67, -112, -78, -18, 18)
  course(b, 'home', 39, 76, -30, 13, -18.5, 18.5)
  course(b, 'shop', 67, 96, -109, -81, -14.5, 14.5, true)
  course(b, 'shop', 76, 91, -26, 9, -15, 15, true)
  course(b, 'works', 39, 82, 55, 110, -16, 16)
  plant(b, 82.5, 82, -1, 43, 13, 5.721)
  crossing(b)
}

// Stepped rear headhouse and two straight shop towers surround a real
// open hoisting well. The derrick's travel rail meets both side jambs.
function shipyard(b: District) {
  course(b, 'lock', 15, 64, -37, 25, -27, 3)
  course(b, 'lock', 64, 177, -35, 23, -26, 2)
  course(b, 'works', 177, 211, -33, 21, -25, 1)
  course(b, 'glass', 211, 237, -31, 19, -24, 0)
  course(b, 'mill', 237, 262, -28, 16, -22, -2, true)
  course(b, 'mill', 15, 143, -81, -38, -26.5, 26.5)
  course(b, 'mill', 143, 235, -79, -40, -24.5, 24.5, true)
  course(b, 'home', 15, 102, 26, 79, -25, 25)
  course(b, 'home', 102, 213, 29, 76, -21, 21)
  plant(b, 57, 213, -7, 14, 9.46, 7.47)
  derrick(b)
}

// The raceways run in front of a continuous bearing wall. Three access
// cores serve the same level gallery without leaning over the forecourt.
function interchange(b: District) {
  course(b, 'bank', 18, 65, -106, 106, -22.8, 20.8)
  course(b, 'bank', 65, 112, -104, 104, -21, 19)
  course(b, 'lobby', 112, 128, -102, 102, -19, 17)
  course(b, 'home', 128, 159, -98, -48, -15, 13, true)
  course(b, 'works', 128, 147, -35, 35, -14.8, 12.8, true)
  course(b, 'glass', 128, 159, 48, 98, -15, 13, true)
  outlets(b)
}

// Three Wells. The podium is common. Each garden has a level walk
// across the full breadth of its own masonry support.
function gardens(b: District) {
  course(b, 'shop', 14, 56, -98, 98, -28, 28)
  course(b, 'home', 56, 138, -93, -42, -25, 25)
  course(b, 'home', 138, 186, -90, -45, -22, 22)
  course(b, 'glass', 56, 122, -38, 16, -24.5, 9.5)
  course(b, 'glass', 122, 174, -36, 14, -23, 8)
  course(b, 'shop', 174, 204, -34, 12, -21.7, 6.7)
  course(b, 'shop', 204, 219, -31, 9, -20, 5, true)
  course(b, 'lobby', 56, 124, 20, 56, -21, 21)
  course(b, 'mill', 56, 146, 60, 94, -23, 23)
  course(b, 'mill', 146, 177, 63, 91, -21.2, 21.2, true)
  plant(b, 37, 124, -7.5, 26, 9, 6.147)
  orchard(b)
}

// The loaded vertical carriage and its independent guide columns live
// in the western slot. The paired residential bars retain a centre gap.
function slip(b: District) {
  course(b, 'mill', 16, 52, -86, 86, -22.3, 22.3)
  course(b, 'works', 52, 158, -84, -29, -20, 18)
  course(b, 'works', 158, 265, -81, -32, -19, 17, true)
  course(b, 'lock', 52, 134, -26, 26, -20.4, 20.4)
  course(b, 'lock', 134, 218, -24, 24, -19, 19)
  course(b, 'glass', 218, 263, -21, 21, -17, 17)
  course(b, 'glass', 263, 291, -18, 18, -15, 15, true)
  course(b, 'home', 52, 147, 29, 84, -20, 20)
  course(b, 'home', 147, 238, 32, 81, -17, 17, true)
  haulage(b)
}

// A level reading-room cornice covers the foot of the public stair. Its
// skylights stay in the roof, between the taller book and archive stacks.
function forum(b: District) {
  course(b, 'lobby', 11, 46, -70, 70, -19, 18.5)
  course(b, 'shop', 46, 76, -68, 68, -18.4, 17.9)
  course(b, 'home', 76, 106, -65, -26, -16, 15.5, true)
  course(b, 'shop', 76, 91, -20, 20, -14, 13.5, true)
  course(b, 'glass', 76, 114, 26, 65, -16, 15.5, true)
  stairs(b)
}

// The tide gallery fronts a pair of screened wings with a low central
// machinery court. Keep the filter bank and its service lane uncovered.
function breakwater(b: District) {
  course(b, 'lobby', 19, 51, -112, 112, -24.9, 24.9)
  course(b, 'home', 51, 122, -110, -60, -22, 22)
  course(b, 'home', 122, 177, -108, -62, -20, 20)
  course(b, 'home', 177, 193, -105, -65, -17, 17, true)
  course(b, 'shop', 51, 112, -57, 27, -22.6, 12.6)
  course(b, 'glass', 112, 156, -54, 24, -20.5, 10.5, true)
  course(b, 'mill', 51, 128, 31, 108, -20.8, 20.8)
  course(b, 'works', 128, 154, 35, 104, -18, 18, true)
  plant(b, 7, 51, 18, 19, 6.56, 6.37)
  screens(b)
}

export const districts = [market, shipyard, interchange, gardens, arena, slip, forum, breakwater]
