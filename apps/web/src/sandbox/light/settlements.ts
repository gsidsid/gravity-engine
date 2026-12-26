import { surfaceOutputs } from './glsl'
import { before, splice, type Source } from './splice'

const outputs = before('uniform sampler2D contact;', surfaceOutputs)
const reflectance = String.raw`
// Paint, concrete and sheet metal, from the display colour they were mixed in.
vec3 pigmentOf(vec3 c){
  vec3 a=pow(max(c,vec3(0.)),vec3(2.2));
  return max(mix(vec3(dot(a,vec3(.2126,.7152,.0722))),a,1.12)*.82,vec3(.02));
}
`

/** Hands district buildings to the light stage. Their own shader keeps
 * deciding panels, windows, paint and lamps. Sun, sky, reflections, haze and
 * whatever the weather lays on them then come from the shared stages. */
export function settlements({ vertexSource, fragmentSource }: Source): Source {
  const glazed = fragmentSource.includes('float glassArea')
  return {
    vertexSource,
    fragmentSource: splice(fragmentSource, [
      outputs,
      before('void main(){', reflectance),
      glazed
        ? before(
            ' vec3 key=sunlight();',
            String.raw` {
   float pane=clamp(glassArea,0.,1.),solid=1.-pane;
   vec3 paint=mix(pigmentOf(base),vec3(.02,.025,.028),pane);
   lumenSurface(N,paint,mix(clamp(rough,.12,.95),.07,pane),.55*gloss*solid*step(.3,gloss),shade,occlusion,pane>.5?2.:1.,0.);
   gl_FragColor=vec4(glow,0.);
   return;
 }
`,
          )
        : before(
            ' vec3 reflection=reflect(-v,n);',
            String.raw` {
   // Windows are the only parts here that are both dark and very smooth.
   float pane=smoothstep(.5,.62,gloss)*(1.-smoothstep(.2,.4,rough));
   vec3 paint=mix(pigmentOf(base),vec3(.02,.025,.028),pane);
   // A far window's own small tilt keeps a wall from flashing as one sheet.
   float far=smoothstep(300.,2500.,d);
   lumenSurface(n,paint,mix(clamp(rough,.25,.95),mix(.08,.3,far),pane),0.,shade,occlusion,pane>.5?2.:1.,0.);
   gl_FragColor=vec4(glow*.92,0.);
   return;
 }
`,
          ),
    ]),
  }
}
