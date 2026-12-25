import { before, finish, splice, surface, type Source } from './splice'

/** Hands the ground of land/ground.ts to the light stage as a surface. */
export function ground({ vertexSource, fragmentSource }: Source): Source {
  return {
    vertexSource,
    fragmentSource: splice(fragmentSource, [
      before('varying vec3 landPoint,eye;', surface),
      ['vec3 color=ground*(ambient+beamTint()*beam*(1.36*direct+.05)*mix(1.,cavity,.5));', 'vec3 color=ground;'],
      before(
        'float glint=',
        `gN=n;gRough=mix(mix(mix(.95,.8,rock),.7,snow),.12,sat(slick*1.2));
  gSun=beam;
  gAo=sat(ao);
  vec3 open=color;
  `,
      ),
      [
        'wet,illumination.g,\n          beam*sat(dot(sun,normalize(side.xyz))),prevailing.z);',
        'wet,1.,.46,prevailing.z);\n  open=mix(open,color,paved);gN=normalize(mix(gN,normalize(side.xyz),.85*paved));gRough=mix(gRough,.78,paved);',
      ],
      // The darkest turf is meant for a sky that also lit it by itself.
      [finish, 'gTone=natural(open);gTone+=.032*vec3(.8,1.,.42)*living*(1.-rock)*(1.-snow)*(1.-sat(dot(gTone,vec3(6.))));grow();gl_FragColor=vec4(0.);'],
    ]),
  }
}
