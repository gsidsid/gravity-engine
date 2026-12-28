import { UniqueIdGenerator } from '@babylonjs/core/Misc/uniqueIdGenerator.js'
import type { Source } from '../light/splice.ts'

// Babylon looks up the effect on every tile's first draw in each render
// pass. Give each exact pair of ground sources a short session key. Babylon
// still appends the material and engine defines and compiles the same GLSL.
const paths: Readonly<Source>[] = []

export function groundPath({ vertexSource, fragmentSource }: Source) {
  const previous = paths.find(
    (p) => p.vertexSource === vertexSource && p.fragmentSource === fragmentSource,
  )
  if (previous) return previous

  // Use Babylon's counter across module reloads. Keep tokens off copies:
  // shadeGround spreads a path before replacing the forward lighting code.
  const token = 'gravity.ground.' + UniqueIdGenerator.UniqueId
  const path = Object.freeze(
    Object.defineProperties(
      { vertexSource, fragmentSource },
      {
        vertexToken: { value: token },
        fragmentToken: { value: token },
      },
    ),
  )
  paths.push(path)
  return path
}
