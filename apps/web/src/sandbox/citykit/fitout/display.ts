import { shopPitch } from './openings.ts'
import { rigFilm } from './rigPane.ts'
import { cabinSurface } from './cabin.ts'

// Insert in PortMetal's non-CITY_SHAPES, DIFFUSE path after readStock.
// The normal, derivatives and sun are those of this actual installed sheet.
// Reuse the Glazing plugin's instance-stable seed and measured edge lengths.
export const displaySurface = String.raw`
#if defined(PORT_FACE) && defined(PANES)
if (stock==71 && vDiffuseUV.y>7. && vDiffuseUV.y<13. &&
    abs(vDiffuseUV.x+7.)<.45 && min(paneFace.y,paneFace.z)>.01) {
  vec2 extent=paneFace.yz;
  vec2 unit=clamp(vec2(-vDiffuseUV.x-6.6,fract(vDiffuseUV.y)-.1)/.8,0.,.999999);
  vec2 foot=extent*vec2(length(vec2(duv.x,duw.x)),length(vec2(duv.y,duw.y)))/.8;
  int tag=int(floor(vDiffuseUV.y))-7;
  bool shop=tag<3;
  vec2 count=max(vec2(1.),floor(extent/vec2(shop?${shopPitch}:2.4,3.6)+.5));
  vec2 grid=unit*count,cell=floor(grid),span=extent/count;
  vec3 eye=-viewDirectionW;
  vec3 d=normalize(vec3(dot(eye,paneAcross),dot(eye,paneUp),max(.025,dot(eye,-N))));
  vec4 sunward=vec4(dot(paneSun.xyz,paneAcross),dot(paneSun.xyz,paneUp),dot(paneSun.xyz,N),paneSun.w);
  float sill=shop ? clamp(lumenP.y-unit.y*extent.y,0.,.94) : (span.y<2.6?.82:.15);
  Pane p=displayWindow(fract(grid)*span,span,cell,count,paneFace.x,tag,sill,d,sunward,max(foot,vec2(.0001)),
      paneFall.x,.5*smoothstep(-.12,.3,paneSun.y));
  glow=p.glow;
  albedo=p.albedo;
  rough=p.rough;
  metal=p.metal;
  ao=p.ao;
  sunlit=p.sunlit;
  kindOut=p.kind;
  scale=.32;
  stockRough=-1.;
  bump=vec3(0.);
  N=normalize(paneAcross*p.normal.x+paneUp*p.normal.y+N*p.normal.z);
}
#endif
${cabinSurface}
${rigFilm}
`
