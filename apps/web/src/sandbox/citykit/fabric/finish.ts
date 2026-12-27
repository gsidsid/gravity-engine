// PortMetal uses one shared program for structures, marked pavement,
// vehicles and equipment. Only the broad, tagged faces in buildingWorks
// have this UV contract. Reuse the sampled grain maps for ageing.
// The profile is filtered separately along each axis, including in a
// foreshortened view down a facade.
export const buildingFinish = String.raw`
#if defined(PORT_FACE) && defined(DIFFUSE)
if (vDiffuseUV.y>4. && vDiffuseUV.y<7. && vDiffuseUV.x<-.5 && stockRough>=0.) {
  vec3 ca,cb;
  lumenFrame(dpx,dpy,duv*vec2(-1.25,1.25),duw*vec2(-1.25,1.25),ca,cb);
  vec2 extent=clamp(vec2(length(ca),length(cb)),.05,800.);
  vec2 mm=vec2((fract(-vDiffuseUV.x+.5)-.1)*1.25,(fract(vDiffuseUV.y)-.1)*1.25)*extent;
  vec2 sampleM=max(vec2(.00001),(abs(duv)+abs(duw))*1.25*extent);
  float px=min(sampleM.x,sampleM.y);
  if (px<2.4) {
    float family=floor(vDiffuseUV.y)-4.;
    bool frozen=family==1., arid=family==2.;
    bool roof=n.y>.69, poured=stock==74;
    bool press=!poured && (stock==65 || stock==72 || stock==69);
    bool folded=roof && !poured && stock!=68;
    // Roof membranes have physical drains and movement joints. A second
    // screen of "tiles" even a few metres apart obliterates those features.
    // Runoff follows the long fall of the roof. Sediment collects in laps,
    // recedes from hotter exposed patches, and breaks up at aggregate scale.
    if (roof && (poured || stock==68)) {
      vec2 r=extent.x>extent.y?mm:mm.yx;
      vec2 fall=vec2(max(extent.x,extent.y),min(extent.x,extent.y));
      vec2 edge=min(r,fall-r);
      float fillet=min(edge.x,edge.y);
      float wide=1.-smoothstep(.21,1.17,max(sampleM.x,sampleM.y));
      vec2 planeP=lumenP.xz+vec2(.82,.35)*lumenP.y;
      float cloud=lumenPick(planeP*vec2(.089,.13));
      float fine=lumenPick(planeP*vec2(.33,.26)+.61*cloud);
      float streak=lumenPick(vec2(.155,.91)*r+cloud*.32);
      float trace=clamp(.39*cloud+.24*fine+.17*streak+.2*skin.height,0.,1.);
      float toe=1.-smoothstep(.0,.31+.66*fine+px,fillet);
      float tide=smoothstep(.43,.86,trace+.19*toe);
      vec3 silt=arid?vec3(.25,.12,.054):frozen?vec3(.239,.294,.344):vec3(.059,.068,.046);
      float wet=(frozen?.28:arid?.19:.81)*smoothstep(.49,.72,trace+.08*toe);
      albedo=mix(albedo,silt,(arid?.32:.19)*tide);
      albedo*=1.+.153*(cloud-.5)+wide*(.093*(fine-.5)+.067*(streak-.5)-.104*toe)-.145*wet;
      rough=clamp(rough+.183*(trace-.5)-.31*wet,.19,.95);
      ao*=1.-.072*toe*wide;
    }else{
      // Folded sheets have longitudinal ribs. Poured walls only show sparse
      // formwork lifts. Filter small joints out before the eye can read a grid.
      vec2 target=roof ? vec2(.83,12.4) :
         poured ? vec2(7.21,3.48) : press ? vec2(2.36,5.1):vec2(3.16,2.89);
      vec2 count=max(vec2(1.),floor(extent/target+.5));
      vec2 pitch=extent/count, cell=mm/pitch;
      float row=floor(cell.y);
      if ((poured || stock==64) && count.x>1.5)cell.x+=mod(row,2.)*(roof?.5:.25);
      vec2 id=floor(cell), f=fract(cell), rim=max(vec2(0.),min(mm,extent-mm));
      vec2 edge=min(min(f,1.-f)*pitch,rim);
      vec2 halfWidth=folded?vec2(.012,.005):poured?vec2(.004,.006):vec2(.007,.011);
      vec2 retain=1.-smoothstep(vec2(.034),vec2(.28),sampleM);
      if (folded) retain.y*=.21;
      if (poured) retain.x*=.15;
      vec2 coverage=clamp((halfWidth-edge)/sampleM+.5,0.,1.)*
        min(vec2(1.),2.*halfWidth/sampleM)*retain;
      vec2 falloff=1.-smoothstep(vec2(.008),vec2(.034)+sampleM*.5,edge);
      vec2 direction=sign(.5-f);
      float joint=max(coverage.x,coverage.y);
      float reveal=max(falloff.x*retain.x,falloff.y*retain.y);
      float keep=1.-smoothstep(.4,2.4,px);
      float grain=lumenHash(id+floor(extent*.87)+family*41.);
      // Replaced sheets retain their own mill shade and specular response.
      // A narrow raised seam on the pan roof. A recess in stone or tile.
      float draw=retain.x*retain.y;
      float millShade=(grain-.5)*(poured?.069:.108)*draw;
      vec2 slope=(falloff-coverage)*direction*retain;
      slope*=folded?vec2(.78,-.37):vec2(-.47);
      float close=1.-smoothstep(.026,.245,max(sampleM.x,sampleM.y));
      if(close>0.) {
        vec2 r=abs(edge-(poured?vec2(.32,.23):vec2(.091,.124)));
        float d=length(r);
        float pin=1.-smoothstep(.016,.034+px*.6,d);
        float washer=1.-smoothstep(.026,.051+px*.6,d);
        float pull=(poured?-.46:.31)*pin-.38*washer;
        millShade+=pull*close;
        slope+=direction*close*(pin-washer)*.42;
      }
      // Wash follows gravity down the joints. Felt laps hold water and
      // dust on the lee side. Keep the broad patch visible at flight scale.
      vec2 soil=roof ? lumenP.xz : vec2(dot(lumenP,ca/extent.x),lumenP.y);
      float wash=lumenPick(soil*(roof?vec2(.47,.22):vec2(1.39,.127))+n.z*.93);
      float weather=clamp(.67*wash+.33*skin.height,0.,1.);
      float dam=1.-smoothstep(.03,.82+sampleM.y,rim.y);
      float trace=smoothstep(.38,.84,weather+.21*reveal+.16*dam);
      float filth=trace*(arid?.45:frozen?.29:.40)*keep;
      vec3 dirt=arid?vec3(.28,.154,.082):frozen?vec3(.23,.27,.29):vec3(.065,.068,.049);
      albedo*=max(.21,1.+millShade-.38*joint-.091*reveal-.125*dam*keep);
      albedo=mix(albedo,dirt,filth*(.34+.29*dam));
      albedo*=1.-filth*(frozen?.24:.56);
      ao*=1.-.26*joint-.082*reveal;
      rough=clamp(rough+.13*trace*keep+.163*joint+.36*millShade,.1,.98);
      metal*=1.-.54*filth;
      bump+=ca*(slope.x/extent.x)+cb*(slope.y/extent.y);
    }
  }
}
#endif
`
