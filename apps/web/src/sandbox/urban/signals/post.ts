import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import { armature } from '../../citykit/kerbs/rig'
import { indication } from '../../citykit/kerbs/optics'
import { finishedWorks } from '../../citykit/surface'

// One corner casting, reflected through the junction center for the other
// approach. +X traffic sees the face from -X. The secondary display faces
// the foot crossing. Every part inside 4.9 m stays behind the gutter.
export const mast = [7.5, 6.82] as const
export { line, lenses, colours } from '../../citykit/kerbs/optics'

export function signalPost(g: Works, theme: PortTheme, close: boolean) {
  armature(finishedWorks(g, theme, 'crossing-post'), theme, close)
}

// One thin draw per indication, including both heads. The inactive lenses
// remain on the housing as tinted glass behind the illuminated diffuser.
export function signalLight(g: Works, state: number) {
  indication(g, state)
}
