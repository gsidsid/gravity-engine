import { apron } from './apron'
import { fixings } from './fixings'
import { surfaceOutputs, response } from './glsl'
import './glass'
import { bays, paneIds } from './rooms'
import { restless } from './motion'
import { layers, metresPerTile, slopeRange } from './substance'
import { fleetGLSL } from './vehicles'

// Physical surfaces for the ports. This block runs at the end of the port's
// StandardMaterial with its lights off, and reports what the surface is made
// of. The light stage does the rest.

/** Construction colours select a substance. The number travels in u as -1-k. */
const enamel = 1
export const substanceOf = (rgb: number) => {
  const r = (rgb >> 16) & 255,
    g = (rgb >> 8) & 255,
    b = rgb & 255
  const high = Math.max(r, g, b),
    low = Math.min(r, g, b),
    chroma = high ? (high - low) / high : 0
  switch (rgb) {
    case 0x8b8779: // concrete
    case 0x494a48: // shale
    case 0x686762: // deck
      return 0
    case 0x484e50: // steel
    case 0x89857a: // zinc
    case 0x6d6c62: // armour
      return 2
    case 0x848783: // aluminium
      return 3
    case 0x985333: // oxide
      return 4
    case 0x282e31: // carbon
    case 0x14181a: // night
      return 5
    case 0x426066: // glass
      return 6
  }
  if (high < 52) return 5
  if (chroma < 0.12 && high < 150) return 2
  return enamel
}

const list = (values: readonly number[]) => values.map((v) => v.toFixed(3)).join(',')
export const portDefinitions =
  surfaceOutputs +
  response +
  apron +
  fixings +
  String.raw`
precision highp sampler2DArray;
uniform sampler2DArray grainMap,finishMap;
varying vec3 lumenP,lumenN;
const float tileMetres[8]=float[8](${list(metresPerTile)});
const float slopeRange[8]=float[8](${list(slopeRange)});
struct Skin{vec3 tint;float height;vec3 bump;float rough;float metal;};
float lumenHash(vec2 p){vec3 a=fract(p.xyx*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
// Two reads of the tile at places picked by a slow noise, blended where the
// pick changes, so that no patch ever comes back in rows (after I. Quilez).
float lumenPick(vec2 p){
  vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(lumenHash(i),lumenHash(i+vec2(1,0)),f.x),mix(lumenHash(i+vec2(0,1)),lumenHash(i+vec2(1,1)),f.x),f.y);
}
void lumenTap(int layer,vec2 uv,vec2 dx,vec2 dy,out vec4 a,out vec4 b){
  float k=lumenPick(uv*.17)*6.,i=floor(k),f=k-i;
  vec2 o1=sin(vec2(3.,7.)*i+vec2(1.3,4.1))*3.7,o2=sin(vec2(3.,7.)*(i+1.)+vec2(1.3,4.1))*3.7;
  // Share of the tile under a pixel, along the narrow side of its footprint.
  float x2=dot(dx,dx),y2=dot(dy,dy),far=smoothstep(.015,.03,sqrt(min(x2,y2)));
  if(far<1.){
    vec4 a1=textureGrad(grainMap,vec3(uv+o1,float(layer)),dx,dy),a2=textureGrad(grainMap,vec3(uv+o2,float(layer)),dx,dy);
    float t=smoothstep(.2,.8,f-.25*(a1.a-a2.a))*(1.-far);
    a=mix(a1,a2,t);
    b=mix(textureGrad(finishMap,vec3(uv+o1,float(layer)),dx,dy),textureGrad(finishMap,vec3(uv+o2,float(layer)),dx,dy),t);
  }else{
    // A few dozen pixels per tile: one plain read shows the same.
    float lod=.25*log2(max(1e-12,x2*y2))+log2(float(textureSize(grainMap,0).x));
    a=textureLod(grainMap,vec3(uv+o1,float(layer)),lod);
    b=textureLod(finishMap,vec3(uv+o1,float(layer)),lod);
  }
  // Weathering wider than the tile.
  float wide=lumenPick(uv*.21+7.)*.6+lumenPick(uv*.067+3.)*.4;
  a.rgb*=.86+.28*wide;
}
Skin lumenSkin(int layer,vec3 p,vec3 n,vec3 dpx,vec3 dpy,float scale){
  float k=1./(tileMetres[layer]*scale);
  p*=k;dpx*=k;dpy*=k;
  vec3 w=abs(n);
  int major=w.x>w.y&&w.x>w.z?0:w.y>w.z?1:2;
  vec2 uv=major==0?p.zy:major==1?p.xz:p.xy;
  vec2 dx=major==0?dpx.zy:major==1?dpx.xz:dpx.xy,dy=major==0?dpy.zy:major==1?dpy.xz:dpy.xy;
  vec4 a,b;lumenTap(layer,uv,dx,dy,a,b);
  Skin s;s.tint=a.rgb*2.;s.height=a.a;s.rough=b.b;s.metal=b.a;
  vec2 t=(b.rg*2.-1.)*slopeRange[layer];
  // Slopes back to object axes.
  s.bump=major==0?vec3(0.,t.y,t.x):major==1?vec3(t.x,0.,t.y):vec3(t.xy,0.);
  return s;
}
// Frame of the panel's own texture coordinates, in metres.
void lumenFrame(vec3 dpx,vec3 dpy,vec2 dux,vec2 duy,out vec3 T,out vec3 B){
  float det=dux.x*duy.y-dux.y*duy.x;
  det=abs(det)<1e-14?1e-14:det;
  T=(dpx*duy.y-dpy*dux.y)/det;
  B=(dpy*dux.x-dpx*duy.x)/det;
}
// Plating: courses of sheets, some of them split again. Gives the seam and
// rivets as a cut, a shade for each sheet, and the way it leans.
vec4 lumenPlates(vec2 p,vec2 size,float px,out float rivets){
  vec2 cell=floor(p/size),f=p-cell*size,s=size;
  float h=lumenHash(cell+3.7);
  // Neighbours that share one long sheet have no seam between them.
  if(h<.3){s.x*=8.;cell.x=floor(p.x/s.x)+.25;f.x=mod(p.x,s.x);}
  else if(h>.82){s.x*=.5;cell.x+=.5*step(s.x,f.x);f.x=mod(f.x,s.x);}
  else if(h>.66){s.y*=.5;cell.y+=.5*step(s.y,f.y);f.y=mod(f.y,s.y);}
  vec2 e=min(f,s-f);float edge=min(e.x,e.y);
  float seen=1.-smoothstep(.05,.5,px);
  float seam=(1.-smoothstep(.005,.009+px,edge))*min(1.,.012/(.004+px)+.25)*seen;
  float along=e.x<e.y?f.y:f.x;
  float dot_=length(vec2(fract(along/.11)-.5,(edge-.04)/.11))*.11;
  rivets=(1.-smoothstep(.006,.008+px,dot_))*(1.-smoothstep(.004,.012,px));
  float r=lumenHash(cell*1.7+11.);
  return vec4(seam,(r-.5)*seen,(vec2(lumenHash(cell+31.),lumenHash(cell+57.))-.5)*seen);
}
` +
  fleetGLSL

export const portVertex = {
  definitions: `varying vec3 lumenP,lumenN;`,
  end: String.raw`
  {
    #ifdef THIN_INSTANCES
      vec3 lumenScale=vec3(length(world0.xyz),length(world1.xyz),length(world2.xyz));
    #else
      vec3 lumenScale=vec3(1.);
    #endif
    lumenP=positionUpdated*lumenScale;
    lumenN=normalUpdated/lumenScale;
  }`,
}

const L = layers
/** Size of one bay of windows by sheet. */
const units = Object.entries(bays).reduceRight(
  (rest, [id, [w, h]]) => `id==${id}?vec2(${w.toFixed(2)},${h.toFixed(2)}):${rest}`,
  'vec2(2.4,3.6)',
)
/** Ends the fragment. `kind` is the finish the port's plugin was made for. */
// The same gravel as the ground beyond the pavement (land/palette.ts).
const gravelled = String.raw`
      #if PORT_STYLE==0
      if(siteMargin>0.){
        vec3 grit=pow(vec3(.27,.258,.238)*1.36*(.72+.34*siteNoise(at*.09)+.24*siteBand(at*1.7,1.7*px)),vec3(2.2));
        albedo=mix(albedo,mix(vec3(dot(grit,vec3(.25,.6,.15)))*vec3(1.06,1.,.82),grit,.76),siteMargin);
        rough=mix(rough,.95,siteMargin);ao=mix(ao,1.,siteMargin);
      }
      #endif`
export const portSurface = (kind: 'deck' | 'metal' | 'street') => String.raw`
{
  vec3 N=normalize(vNormalW);
  if(dot(N,viewDirectionW)<0.)N=-N;
  vec3 n=normalize(lumenN),dpx=dFdx(lumenP),dpy=dFdy(lumenP);
  // Object axes to world: enough of the instance's rotation for a bump.
  vec3 paint=vec3(1.);
  float occlusion=1.;
  #ifdef VERTEXCOLOR
    paint=vColor.rgb;
  #endif
  vec3 glow=vec3(0.);
  float rough=.6,metal=0.,sunlit=1.,ao=1.,kindOut=1.;
  bool plated=false;
  vec3 albedo=pow(max(baseColor.rgb,vec3(0.)),vec3(2.2)),bump=vec3(0.);
  int layer=${L.enamel};float scale=1.,worn=0.;
  #ifdef DIFFUSE
    vec2 duv=dFdx(vDiffuseUV),duw=dFdy(vDiffuseUV);
  ${
    kind === 'metal'
      ? String.raw`
    float code=vDiffuseUV.x<-.5?floor(-vDiffuseUV.x-.5):-1.;
    if(code>=0.){
      int s=int(code);
      albedo=pow(paint,vec3(2.2));
      if(s==0){layer=${L.concrete};rough=.85;}
      else if(s==2){layer=${L.steel};metal=.75;albedo=mix(albedo,vec3(.3,.31,.32),.35);}
      else if(s==3){layer=${L.steel};metal=.95;albedo=mix(albedo,vec3(.68,.69,.7),.6);}
      else if(s==4){layer=${L.rust};}
      else if(s==5){layer=${L.rubber};}
      else if(s==6){layer=${L.enamel};albedo=vec3(.02,.03,.035);rough=.06;kindOut=2.;}
      else{layer=${L.enamel};}
      plated=s==1||s==2||s>6;
      if((s==0||plated)&&abs(normalize(siteN).y)<.4&&abs(n.y)<.6){
        Face face=Face(albedo,rough,metal,1.,vec2(0.),0.);
        fixBare(face,vec2(abs(n.x)>abs(n.z)?lumenP.z:lumenP.x,lumenP.y),s==0,wearNoise(siteP.xz*.031+siteP.y*.05),max(1e-4,.5*(length(dpx)+length(dpy))));
        albedo=face.albedo;metal=face.metal;ao*=face.ao;worn=face.rough-rough;
      }
    }else if(vDiffuseUV.y< -3.5&&vDiffuseUV.y> -23.08){
      float band=-vDiffuseUV.y-4.,coatId=floor(.5*band+.025);
      vec2 q=vec2((vDiffuseUV.x-.018)/.192,band-2.*coatId),e=min(q,1.-q);
      float seam=min(e.x,e.y),px=max(1e-5,length(fwidth(q)));
      albedo=pow(paint,vec3(2.2));
      scale=.6;
      if(coatId<.5){layer=${L.enamel};}
      else if(coatId<1.5){layer=${L.steel};metal=.9;}
      else if(coatId<2.5){layer=${L.rubber};}
      else if(coatId<3.5||coatId>7.5&&coatId<8.5){
        kindOut=2.;rough=.035;albedo=vec3(.012,.016,.018);
        glow=vec3(.02,.024,.026)*smoothstep(.1,.6,q.y);
        float seal=1.-smoothstep(.012,.02+px,seam);
        if(seal>.5){kindOut=1.;rough=.7;albedo=vec3(.015);}
      }else glow=unpack(adopt(color.rgb))*2.5;
      if(coatId<2.5)albedo*=1.-.6*(1.-smoothstep(.004,.008+px,seam))*(1.-smoothstep(.02,.09,px));
    }else if(vDiffuseUV.y<0.){
      albedo=pow(paint,vec3(2.2));scale=.5;
      layer=vDiffuseUV.y< -2.2?${L.rubber}:${L.enamel};
      if(vDiffuseUV.y< -3.32&&vDiffuseUV.y> -3.45)glow=vec3(3.,.7,.1);
      else if(vDiffuseUV.y< -2.72&&vDiffuseUV.y> -3.14){kindOut=2.;rough=.05;albedo=vec3(.02,.016,.01);metal=.4;}
    }else{
      vec2 sheet=vDiffuseUV*vec2(4.,8.);
      int id=int(floor(sheet.x))+4*int(floor(sheet.y));
      vec2 c=clamp((fract(sheet)-.02)/.96,0.,1.);
      vec3 T,B;lumenFrame(dpx,dpy,duv*vec2(4.,8.)/.96,duw*vec2(4.,8.)/.96,T,B);
      vec2 size=clamp(vec2(length(T),length(B)),.05,900.);
      vec3 tn=T/size.x,bn=B/size.y;
      bool pane=${paneIds.map((id) => 'id==' + id).join('||')};
      float line=length(fwidth(lumenP));
      #ifdef PORT_FACE
      // Safety and wayfinding plates, printed on satin sheet and lit from within.
      float stock=floor(fitted.z+.5);
      vec2 card=stock<80.?vec2(-4.):vec2(mod(stock,2.),floor((stock-80.)*.5))+
        (sheet-.12)/.76*vec2(.987,.958)+vec2(.0065,.021);
      vec4 legend=legendPaint(card*vec2(512.,128.),card/vec2(2.,8.));
      if(stock>=80.){
        albedo=legend.rgb/max(legend.a,.01);
        glow=albedo*fitted.w*1.5;
        worn=-.12;
      }else
      #endif
      if(pane){
        #ifdef PANES
        // Rebuilt in metres: storeys, bays, frames and rooms behind them.
        size=paneFace.yz;
        vec2 unit=${units};
        vec2 many=max(vec2(1.),floor(size/unit+.5)),span=size/many;
        // v runs down the face in the sheet; count up from the sill.
        vec2 g=clamp(vec2(c.x,1.-c.y),0.,.99999)*many,cell=floor(g),f=(g-cell)*span;
        vec3 view=-viewDirectionW;
        vec3 WT=paneAcross,WB=paneUp;
        vec3 dir=normalize(vec3(dot(view,WT),dot(view,WB),max(.03,dot(view,-N))));
        vec4 sunny=vec4(dot(paneSun.xyz,WT),dot(paneSun.xyz,WB),dot(paneSun.xyz,N),paneSun.w);
        float day=.5*smoothstep(-.12,.3,paneSun.y);
        Pane o=paneAt(f,span,cell,many.x,paneFace.x,dir,sunny,pow(paint,vec3(2.2))*.42,line,paneFall,day);
        N=normalize(WT*o.normal.x+WB*o.normal.y+N*o.normal.z);
        glow=o.glow;albedo=o.albedo;rough=o.rough;metal=o.metal;ao=o.ao;sunlit=o.sunlit;kindOut=o.kind;
        layer=metal>.5?${L.steel}:${L.enamel};
        #else
        albedo=vec3(.02,.025,.027);rough=.09;kindOut=2.;
        #endif
      }else if(id==12||id>=30){
        glow=unpack(adopt(baseColor.rgb))*5.;albedo=vec3(.3);
      }else{
        // Painted sheets keep their drawing and gain a profile.
        vec2 m=c*size;
        float wave=0.,pitchM=0.;
        if(id==1||id==4||id==14){pitchM=.28;}
        else if(id==5||id==2){pitchM=.45;}
        else if(id==8){pitchM=.11;m=m.yx;}
        if(pitchM>0.){
          float x=fract(m.x/pitchM),sharp=1.-smoothstep(.12,.5,line/pitchM);
          float up=smoothstep(.08,.2,x)-smoothstep(.5,.62,x);
          float slope=(smoothstep(.06,.1,x)*(1.-smoothstep(.18,.22,x))-smoothstep(.48,.52,x)*(1.-smoothstep(.6,.64,x)));
          vec3 axis=id==8?bn:tn;
          bump-=axis*slope*1.3*sharp;
          ao*=1.-.35*(1.-up)*sharp;
        }
        if(id==5||id==16||id==17||id==1||id==4){layer=${L.enamel};}
        else if(id==28||id==29||id==9){layer=${L.steel};metal=.7;}
        else if(id==23||id==24||id==10){layer=${L.tread};scale=1.4;}
        // Lettered boards are printed on matt sheet. As bright as their
        // drawing says, low sun would turn the pale ones into blank panels.
        if(id==13||id==6||id==7){
          float ink=dot(albedo,vec3(.3,.6,.1));
          albedo*=ink>.2?mix(1.,.44,smoothstep(.2,.65,ink)):.6;
          worn=.22;
        }
        // Walls carry their screws, laps, boxes and rain marks.
        bool clad=id==1||id==4||id==16,shell=clad||id==0||id==2||id==8||id==14||id==17||id==20;
        if(shell&&abs(normalize(siteN).y)<.4&&min(size.x,size.y)>.9&&line<.6){
          Face face=Face(albedo,.5,metal,1.,vec2(0.),0.);
          float age=wearNoise(siteP.xz*.031+siteP.y*.05);
          fixFace(face,c*size,size,id==1||id==4?pitchM:0.,clad&&size.y>3.3?.62:id==0||id==17?.3:0.,age,max(1e-4,.6*line));
          albedo=face.albedo;metal=face.metal;ao*=face.ao;worn=face.rough-.5;
          bump=bump*(1.-face.cover)+tn*face.slope.x+bn*face.slope.y;
        }
        if(id==26||id==25||id==21||id==22)glow=albedo*step(.66,max(baseColor.r,baseColor.g))*.35;
      }
    }`
      : String.raw`
    {
      // The authored paint, markings and stains are the albedo.
      albedo=pow(clamp(color.rgb,0.,1.),vec3(2.2));
      vec2 xz=siteP.xz;
      layer=${kind === 'deck' ? L.concrete : L.asphalt};
      scale=1.;
      n=vec3(0.,1.,0.);
      ${
        kind === 'deck'
          ? String.raw`
      // Cast slabs with sealed joints, each poured in its own shade.
      vec2 slab=xz/vec2(7.,6.);vec2 g=fract(slab),e=min(g,1.-g)*vec2(7.,6.);
      float px=length(fwidth(xz));
      // Across a joint only the pixel's reach in that direction counts, or a
      // low view would smear two centimetres into thirty.
      vec2 wide=max(vec2(1e-4),abs(dFdx(xz))+abs(dFdy(xz)));
      vec2 cut=clamp((.013-e)/wide+.5,0.,1.)*min(vec2(1.),.026/wide);
      float joint=max(cut.x,cut.y);
      float shade=lumenHash(floor(slab));
      float keep=1.-smoothstep(.3,1.6,px);
      albedo*=1.+(shade-.5)*.16*keep;
      albedo*=1.-.78*joint*keep;ao=1.-.5*joint*keep;`
          : ''
      }
    }`
  }
  #endif
  Skin skin=lumenSkin(layer,${kind === 'metal' ? 'lumenP' : 'siteP'},${kind === 'metal' ? 'n' : 'vec3(0.,1.,0.)'},${
    kind === 'metal' ? 'dpx,dpy' : 'dFdx(siteP),dFdy(siteP)'
  },scale);
  float seamCut=0.,sheet=0.;
  if(plated){
    vec3 w=abs(n);int major=w.x>w.y&&w.x>w.z?0:w.y>w.z?1:2;
    vec2 at=major==0?lumenP.zy:major==1?lumenP.zx:lumenP.xy;
    float px=.5*(length(dpx)+length(dpy)),rivets;
    vec4 plate=lumenPlates(at,vec2(5.6,2.35),px,rivets);
    seamCut=plate.x;sheet=plate.y;
    vec2 lean=plate.zw*.022;
    bump+=major==0?vec3(0.,lean.y,lean.x):major==1?vec3(lean.y,0.,lean.x):vec3(lean,0.);
    ao*=1.-.35*seamCut;albedo*=(1.+.13*sheet)*(1.-.5*seamCut)*(1.-.2*rivets);
  }
  if(kindOut<1.5){
    albedo*=skin.tint;
    metal=clamp(metal*mix(1.,skin.metal,.6)+(1.-metal)*skin.metal*.6*step(float(layer),1.5),0.,1.);
    if(layer==${L.steel}||layer==${L.tread})metal*=.35+.65*skin.metal;
    rough=layer==${L.enamel}||layer==${L.steel}?clamp(skin.rough,.12,1.):skin.rough;
    // Weathered building paint is satin. Small kit keeps its gloss.
    if(layer==${L.enamel}&&scale>.99)rough=.36+.62*rough;
    rough=clamp(rough+worn,.08,1.);
    if(plated)rough=clamp(rough+(layer==${L.steel}?.07:.16)*sheet+.2*seamCut,.08,1.);
    bump+=skin.bump*(1.-smoothstep(.02,.4,length(dpx)+length(dpy)));
    ao*=.72+.28*smoothstep(.1,.6,skin.height);
    // Rain washes dust down walls and leaves it on ledges.
    vec3 up=normalize(siteN);
    float ground=1.-smoothstep(.1,2.6,siteP.y);
    float dust=clamp(.18*max(0.,up.y)+.38*ground*(1.-abs(up.y)),0.,1.)*(.6+.8*skin.height);
    ${kind === 'metal' ? 'albedo=mix(albedo,vec3(.19,.165,.13),dust*.5);rough=mix(rough,.9,dust*.6);metal*=1.-dust*.8;' : ''}
    ${
      kind === 'metal'
        ? String.raw`
    #ifdef MOTOR_TRACTION
      // The brake light carries the vehicle's number in steps of two.
      fleetWear(floor(motorLights.y*.5+.25),lumenP,n,.5*(length(dpx)+length(dpy)),layer==${layers.enamel}&&metal<.5,albedo,rough,metal,ao);
    #endif`
        : String.raw`
    if(siteN.y>.7){
      vec2 at=siteP.xz,far=abs(at);
      float px=max(1e-4,.5*(length(dFdx(at))+length(dFdy(at))));
      Worn aged=Worn(albedo,rough,ao,vec2(0.));
      // Stands and yards are busy, the strip in the middle is only crossed.
      float busy=mix(.35,1.,smoothstep(40.,56.,far.x));
      ${kind === 'deck' ? 'apronWeather(aged,at,busy,.5,px);' : 'apronWeather(aged,at,busy,1.,px);'}
      #if PORT_STYLE==0
      ${kind === 'deck' ? 'if(far.x<39.&&far.y>60.)apronRubber(aged,at,px);' : ''}
      #endif
      apronAge(aged,at,busy,px);
      #if PORT_STYLE==0
      ${kind === 'deck' ? 'if(far.x<60.&&far.y<60.&&siteP.y<3.)apronScorch(aged,at,px);' : ''}
      #endif
      albedo=aged.albedo;rough=clamp(aged.rough,.2,.96);ao=aged.ao;
      bump+=vec3(aged.slope.x,0.,aged.slope.y);
      ${gravelled}
    }`
    }
  }
  // Tilt the world normal with the object's own frame.
  vec3 wn=N,ln=${kind === 'metal' ? 'n' : 'vec3(0.,1.,0.)'};
  #ifdef DIFFUSE
  if(dot(bump,bump)>1e-7){
    vec3 a1=dFdx(vPositionW),a2=dFdy(vPositionW);
    // World gradient whose derivatives match the object-space ones.
    vec3 r1=cross(a2,wn),r2=cross(wn,a1);
    float det=dot(a1,r1);
    vec3 dp1=${kind === 'metal' ? 'dpx' : 'dFdx(siteP)'},dp2=${kind === 'metal' ? 'dpy' : 'dFdy(siteP)'};
    vec3 grad=(r1*dot(bump,dp1)+r2*dot(bump,dp2))/(abs(det)<1e-12?1e-12:det);
    float reach=length(grad);
    grad*=min(1.,1.2/max(1e-5,reach));
    N=normalize(wn+grad);
  }
  #endif
  // Widen the gloss by the bend of the normal across a pixel.
  vec3 nx=dFdx(N),ny=dFdy(N);
  float spread=min(.18,.25*(dot(nx,nx)+dot(ny,ny)));
  rough=sqrt(sqrt(clamp(pow(rough,4.)+(kindOut<1.5?spread:0.),0.,1.)));
  glow+=albedo*lumenLamps;
  gl_FragColor=vec4(pack(glow),0.);
  // Even worn black paint returns a few percent. Keep its hue.
  if(kindOut<1.5)albedo+=(1.-metal)*max(0.,.025-dot(albedo,vec3(.3,.6,.1)))*mix(vec3(1.),albedo/max(.002,dot(albedo,vec3(.3,.6,.1))),.5);
  // Vehicles are many copies of one mesh that report no motion of their own.
  #ifdef MOTOR_TRACTION
    lumenSurface(N,albedo,rough,metal,sunlit,ao,kindOut,${restless}.);
  #else
    lumenSurface(N,albedo,rough,metal,sunlit,ao,kindOut,0.);
  #endif
}`
