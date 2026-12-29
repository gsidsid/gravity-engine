import { before, finish, splice, surface, surfaceShader } from './splice.ts'

/** Hands loose rock to the light stage, so that a stone has the same sun, sky
 * and shade as the ground it lies on. */
export const stones = surfaceShader('loose rock', ({ vertexSource, fragmentSource }) => ({
  vertexSource,
  fragmentSource: splice(fragmentSource, [
    before('uniform sampler2D cover,grit;', surface),
    [
      finish,
      // The ground nearby sends some light into the sides of
      // a stone that face away from the sun, and the lift for dark rock is halved,
      // or loose stones look like the sand they lie on.
      'gN=n;gTone=mix(mix(natural(tone),weathered(natural(tone)),.45),natural(tone),hold)*(1.+.2*(1.-max(n.y,0.))*(1.-.6*beam*step(0.,dot(n,sun))));gRough=clamp(rough,.35,.97);gSun=beam;gAo=sat(ao);grow();gl_FragColor=vec4(0.);',
    ],
  ]),
}))
