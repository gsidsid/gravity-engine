import type { Letter } from './caps.ts'

type Face = Readonly<Record<string, Letter>>
const glyph = (w: number, d: string): Letter => ({ w, d })

// Pelagos. The housing is wide in the installed lettering. A narrow
// upright compensates for that expansion. The angled cuts across the
// return of the P and the spur of the A echo the crossed sounding beams.
const pelagos: Face = {
  P: glyph(81, 'M0 0 L50 0 C70 0 81 12 81 34 C81 56 70 68 50 68 L18 68 L26 54 L50 54 C62 54 69 47 69 34 C69 21 62 14 50 14 L11 14 L11 100 L0 100 Z'),
  E: glyph(68, 'M0 0 L68 0 L60 14 L11 14 L11 45 L57 45 L49 59 L11 59 L11 86 L68 86 L60 100 L0 100 Z'),
  L: glyph(60, 'M0 0 L11 0 L11 86 L60 86 L52 100 L0 100 Z'),
  A: glyph(89, 'M0 100 L38 0 L51 0 L89 100 L76 100 L67 77 L27 77 L35 63 L62 63 L44.5 16 L13 100 Z'),
  G: glyph(84, 'M78 24 C71 17 62 14 49 14 L36 14 C20 14 12 25 12 45 L12 55 C12 75 20 86 36 86 L53 86 C61 86 68 84 72 81 L72 63 L45 63 L53 49 L84 49 L84 90 C77 96 67 100 53 100 L36 100 C12 100 0 84 0 55 L0 45 C0 16 12 0 36 0 L49 0 C65 0 76 5 84 14 Z'),
  O: glyph(84, 'M36 0 L48 0 C72 0 84 16 84 45 L84 55 C84 84 72 100 48 100 L36 100 C12 100 0 84 0 55 L0 45 C0 16 12 0 36 0 Z M36 14 C20 14 12 25 12 45 L12 55 C12 75 20 86 36 86 L48 86 C64 86 72 75 72 55 L72 45 C72 25 64 14 48 14 Z'),
  S: glyph(75, 'M74 0 L66 14 L24 14 C16 14 12 19 12 27 C12 35 16 39 26 41 L51 45 C66 47 75 55 75 72 C75 89 66 100 50 100 L0 100 L8 86 L50 86 C59 86 63 81 63 72 C63 64 58 60 49 59 L24 55 C8 52 0 44 0 28 C0 10 10 0 25 0 Z'),
}

// Long Arc. A cartographer's inscribed capitals. The subtly inclined
// counter of the O is heavier on opposing limbs. Fine strokes are at
// least six units through the open curves of the principal letters.
const longArc: Face = {
  L: glyph(64, 'M0 0 L29 0 L29 4 L20 6 L20 92 L46 92 C54 92 57 87 60 74 L64 74 L62 100 L0 100 L0 96 L8 94 L8 6 L0 4 Z'),
  O: glyph(96, 'M48 0 C76 0 96 20 96 49 C96 79 76 100 48 100 C20 100 0 80 0 51 C0 21 20 0 48 0 Z M46 6 C26 6 14 23 14 47 C14 74 28 94 50 94 C70 94 82 77 82 53 C82 26 68 6 46 6 Z'),
  N: glyph(91, 'M0 0 L19 0 L74 77 L74 6 L64 4 L64 0 L91 0 L91 4 L82 6 L82 100 L76 100 L17 18 L17 94 L27 96 L27 100 L0 100 L0 96 L9 94 L9 6 L0 4 Z'),
  G: glyph(98, 'M87 6 L87 28 L83 28 C78 12 67 6 51 6 C28 6 14 23 14 49 C14 76 29 94 52 94 C62 94 70 92 75 88 L75 59 L64 57 L64 53 L98 53 L98 57 L88 59 L88 92 C78 97 67 100 51 100 C21 100 0 80 0 50 C0 21 21 0 51 0 C65 0 74 4 87 6 Z'),
  ' ': glyph(18, ''),
  A: glyph(94, 'M0 100 L0 96 L7 94 L44 0 L50 0 L86 94 L94 96 L94 100 L62 100 L62 96 L72 94 L62 68 L25 68 L15 94 L25 96 L25 100 Z M28 61 L59 61 L44 19 Z'),
  R: glyph(86, 'M0 0 L38 0 C61 0 72 10 72 27 C72 41 63 50 48 54 C57 58 64 77 73 87 C77 92 81 95 86 96 L86 100 L77 100 C63 100 58 89 50 76 L38 56 L22 56 L22 94 L32 96 L32 100 L0 100 L0 96 L9 94 L9 6 L0 4 Z M22 6 L22 50 L35 50 C51 50 59 42 59 28 C59 13 51 6 36 6 Z'),
  C: glyph(90, 'M87 6 L87 28 L83 28 C79 13 68 6 51 6 C28 6 14 23 14 49 C14 76 29 94 52 94 C69 94 80 87 86 71 L90 71 L87 93 C77 97 66 100 51 100 C21 100 0 80 0 50 C0 21 21 0 51 0 C65 0 74 4 87 6 Z'),
}
// Strait Union. These short, heavy lines read on the end of a freight
// container. The counters have the same radiused returns as the lashing
// slots. Flat crowns and the long foot of the R keep the line grounded.
const straitUnion: Face = {
  S: glyph(80, 'M79 0 L79 20 L28 20 L28 39 L61 39 C74 39 80 45 80 57 L80 82 C80 94 74 100 61 100 L0 100 L0 80 L52 80 L52 60 L19 60 C6 60 0 54 0 42 L0 18 C0 6 6 0 19 0 Z'),
  T: glyph(78, 'M0 0 L78 0 L78 21 L53 21 L53 100 L25 100 L25 21 L0 21 Z'),
  R: glyph(84, 'M0 0 L58 0 C73 0 80 7 80 20 L80 45 C80 54 76 61 66 64 L84 100 L54 100 L38 66 L27 66 L27 100 L0 100 Z M27 20 L27 46 L47 46 C52 46 53 44 53 40 L53 26 C53 22 52 20 47 20 Z'),
  A: glyph(87, 'M0 100 L21 0 L66 0 L87 100 L59 100 L56 80 L31 80 L28 100 Z M32 60 L55 60 L48 20 L39 20 Z'),
  I: glyph(28, 'M0 0 L28 0 L28 100 L0 100 Z'),
  ' ': glyph(30, ''),
  U: glyph(82, 'M0 0 L27 0 L27 73 C27 78 29 80 33 80 L49 80 C53 80 55 78 55 73 L55 0 L82 0 L82 78 C82 92 74 100 59 100 L23 100 C8 100 0 92 0 78 Z'),
  N: glyph(82, 'M0 0 L30 0 L58 54 L58 0 L82 0 L82 100 L54 100 L24 46 L24 100 L0 100 Z'),
  O: glyph(82, 'M23 0 L59 0 C74 0 82 8 82 22 L82 78 C82 92 74 100 59 100 L23 100 C8 100 0 92 0 78 L0 22 C0 8 8 0 23 0 Z M33 20 C29 20 27 22 27 27 L27 73 C27 78 29 80 33 80 L49 80 C53 80 55 78 55 73 L55 27 C55 22 53 20 49 20 Z'),
}

// Solstice. The sun is two halves on a common horizon. The gap carries
// through the C, and the middle arm of the E breaks at the same width.
const solstice: Face = {
  S: glyph(76, 'M73 15 L61 30 C54 23 45 18 34 18 C26 18 22 22 22 27 C22 34 29 36 43 40 C65 46 76 52 76 70 C76 89 61 100 39 100 C22 100 8 94 0 84 L12 69 C20 77 30 82 41 82 C50 82 55 78 55 72 C55 66 49 63 33 59 C13 54 1 47 1 29 C1 11 15 0 35 0 C51 0 64 6 73 15 Z'),
  O: glyph(98, 'M0 47 C2 18 20 0 49 0 C78 0 96 18 98 47 L76 47 C74 29 64 19 49 19 C34 19 24 29 22 47 Z M0 53 L22 53 C24 71 34 81 49 81 C64 81 74 71 76 53 L98 53 C96 82 78 100 49 100 C20 100 2 82 0 53 Z'),
  L: glyph(62, 'M0 0 L22 0 L22 81 L62 81 L62 100 L0 100 Z'),
  T: glyph(78, 'M0 0 L78 0 L78 19 L50 19 L50 100 L28 100 L28 19 L0 19 Z'),
  I: glyph(22, 'M0 0 L22 0 L22 100 L0 100 Z'),
  C: glyph(90, 'M0 47 C2 18 20 0 49 0 C67 0 81 7 90 20 L73 33 C67 24 60 19 49 19 C34 19 24 29 22 47 Z M0 53 L22 53 C24 71 34 81 49 81 C60 81 67 76 73 67 L90 80 C81 93 67 100 49 100 C20 100 2 82 0 53 Z'),
  E: glyph(68, 'M0 0 L68 0 L68 19 L22 19 L22 81 L68 81 L68 100 L0 100 Z M28 41 L61 41 L61 59 L28 59 Z'),
}

// Linden. Quiet, upright clinic lettering with a single eased corner
// on each terminal, and a continuous stroke through the waist of the N.
const linden: Face = {
  L: glyph(65, 'M0 0 L7 0 C13 0 17 4 17 10 L17 72 C17 82 21 86 31 86 L65 86 L65 91 C65 97 62 100 56 100 L29 100 C9 100 0 91 0 72 Z'),
  I: glyph(17, 'M0 0 L7 0 C13 0 17 4 17 10 L17 100 L10 100 C4 100 0 96 0 90 Z'),
  N: glyph(79, 'M0 100 L0 0 L7 0 C15 0 18 2 23 9 L63 72 L63 0 L69 0 C75 0 79 4 79 10 L79 100 L72 100 C64 100 61 98 56 91 L16 28 L16 90 C16 96 12 100 6 100 Z'),
  D: glyph(84, 'M0 0 L33 0 C65 0 84 18 84 49 C84 81 65 100 33 100 L10 100 C4 100 0 96 0 90 Z M17 14 L17 86 L32 86 C55 86 66 73 66 50 C66 26 54 14 32 14 Z'),
  E: glyph(67, 'M10 0 L66 0 L66 5 C66 11 62 14 56 14 L17 14 L17 41 L60 41 L60 46 C60 52 56 55 50 55 L17 55 L17 86 L67 86 L67 91 C67 97 63 100 57 100 L10 100 C4 100 0 96 0 90 L0 10 C0 4 4 0 10 0 Z'),
}

const faces: Partial<Record<string, Face>> = {
  survey: pelagos,
  precision: longArc,
  cargo: straitUnion,
  solar: solstice,
  care: linden,
}

export function wordmark(style: string, letter: string): Letter | undefined {
  return faces[style]?.[letter]
}
