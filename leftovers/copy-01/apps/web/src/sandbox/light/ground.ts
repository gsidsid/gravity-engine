import { before, finish, splice, surface, type Source } from './splice'

/** The ground itself, until its new tiles write a surface of their own. */
export function ground({ vertexSource, fragmentSource }: Source): Source {
  return {
    vertexSource,
    fragmentSource: splice(fragmentSource, [
      before('varying vec3 landPoint,side,eye;', surface),
      ['vec3 color=ground*lit;', 'vec3 color=ground;'],
      before(
        'color+=beamTint()*beam*(.024*rock',
        `gN=n;gRough=mix(mix(.94,.82,rock),.12,sat(slick*1.2));
  gRough=mix(gRough,.7,snow);
  gSun=illumination.r*(1.-.91*coverLight)*(1.-.92*roots.x)*soilLight.x;
  gAo=sat(illumination.g*(1.-.51*diffuseCover)*(.84+.25*fractured)*(1.-.58*roots.g)*soilLight.y);
  vec3 open=color;
  `,
      ),
      [
        'wet,illumination.g,\n          beam*sat(dot(sun,normalize(side))),prevailing.z);',
        'wet,1.,.46,prevailing.z);\n  open=mix(open,color,paved);gN=normalize(mix(gN,side,.85*paved));gRough=mix(gRough,.78,paved);',
      ],
      [finish, 'gTone=natural(open);grow();gl_FragColor=vec4(0.);'],
    ]),
  }
}
