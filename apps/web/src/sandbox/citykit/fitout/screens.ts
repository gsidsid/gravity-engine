// Coordinates are local to this particular monitor. The outer material
// and the insert share the same physical aperture at every viewing angle.
export const screenGLSL = String.raw`
vec3 deskDisplay(vec2 at, vec4 panel, float px, inout vec3 surface){
  vec2 local=at-panel.xy;
  float halfWidth=abs(panel.z);
  vec2 extent=vec2(halfWidth,.1725);
  vec2 mask=extent-abs(local);
  float seam=min(mask.x,mask.y);
  float lens=smoothstep(.018-.5*px,.018+.5*px,seam);
  surface=vec3(.011,.014,.016)+.072*roomLine(seam-.008,.004,px);
  if(panel.z<0.){
    // Back towards the window. No glow through the metal cover.
    float ribs=baySpan(local.x/.026,.093,.51,px/.026);
    float grill=bayStrip(local.y,.074,.117,px);
    surface+=vec3(.051,.056,.063)*lens*(1.-.82*grill*ribs);
    float mount=bayStrip(local.x,-.068,.068,px)*bayStrip(local.y,-.17,.086,px);
    surface=mix(surface,vec3(.149,.163,.173),mount);
    return vec3(0.);
  }
  vec2 p=local/extent;
  vec2 foot=px/extent;
  float led=roomLine(local.x-.71*halfWidth,.009,px)*roomLine(local.y+.165,.005,px);
  vec3 power=vec3(.37,.504,.311)*led;
  if(panel.w<.16)return power;
  vec3 screen=vec3(.033,.057,.073);
  float head=bayStrip(p.y,.65,.84,foot.y);
  float nav=bayStrip(p.x,-.94,-.63,foot.x);
  float row=floor((p.y+.9)/.14);
  float bar=baySpan((p.y+.9)/.14,.21,.61,foot.y/.14);
  float stop=paneHash(vec2(row,panel.w*71.));
  if(panel.w<.64){
    // Split desk terminal. Keep the interface legible as two panes
    // when fine strokes disappear; never scatter white blocks over it.
    float column=bayStrip(p.x,-.564,-.132+.956*stop,foot.x);
    vec3 paper=mix(vec3(.162,.203,.218),vec3(.414,.413,.361),panel.w);
    screen=mix(paper,paper*.44,bar*column);
    screen=mix(screen,vec3(.049,.099,.133)+.089*bar,nav);
  }else{
    float grid=baySpan(p.x/.3,.04,.11,foot.x/.3)+baySpan(p.y/.38,.04,.13,foot.y/.38);
    float graph=.74*(paneNoise(vec2(p.x*4.1,panel.w*71.))-.55);
    float line=roomLine(p.y-graph,.027,foot.y);
    vec3 ink=mix(vec3(.184,.461,.45),vec3(.55,.317,.119),step(.82,panel.w));
    screen+=.032*grid+ink*line;
    screen+=vec3(.122,.139,.137)*step(p.y,graph)*(1.-nav);
  }
  screen=mix(screen,vec3(.057,.129,.16),head);
  return power+screen*lens;
}
`
