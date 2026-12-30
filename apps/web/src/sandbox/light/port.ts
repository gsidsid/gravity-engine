import { projectorGlass } from '../citykit/mobility/motor/projectorGlass'
import { floorDefinitions, roomFloor } from '../citykit/fitout/kitchenPaving'
import { lineReflection } from '../citykit/merchants/lineSource'
import { fixtureSurface } from '../citykit/merchants/fixtureLight'
import { passageLight } from '../citykit/fabric/passage'
import { stockDefinitions, readStock, finishStock, portResidue } from '../port/stockShader'
import { buildingFinish } from '../citykit/fabric/finish'
import { millFinish } from '../citykit/fitout/rigWorksGlass'
import { displaySurface } from '../citykit/fitout/display'
import { trafficPaint } from '../citykit/mobility/trafficPaint'
import { flowSnow, writeRoadLoad } from '../citykit/mobility/motor/flowSnow'
import { apron } from './apron'
import { fixings } from './fixings'
import { heatedFloorKind, surfaceOutputs, response } from './glsl'
import './glass'
import { bays, paneIds } from './rooms'
import { restless } from './motion'
import { layers, metresPerTile, slopeRange } from './substance'
import { fleetGLSL } from './vehicles'

// Physical surfaces for the ports. This block runs at the end of the port's
// StandardMaterial with its lights off, and reports what the surface is made
// of. The light stage does the rest. ./stock.ts says which substance a colour is.

const list = (values: readonly number[]) => values.map((v) => v.toFixed(3)).join(',')

// The bodywork position is already available in vehicle metres in
// lumenP. On these undecaled road panels only, use its otherwise unused
// second copy for a world-oriented offset without the city translation.
// Display stages need their yaw here. Glazing carries the cabin ray.
const pressDatum = String.raw`
#if defined(LUMEN) && defined(MOTOR_TRACTION) && defined(THIN_INSTANCES) && defined(UV1) && defined(PORT_FACE) && defined(DIFFUSE) && defined(VERTEXCOLOR) && !defined(PROFILE_PANES) && !defined(CITY_SHAPES)
  #define MOBILE_PRESS_DATUM
  bool pressDatumAt(vec2 demand,vec3 card,float band){
    if(demand.y>=0.||demand.x>3.5||abs(band+1.)>.25)return false;
    float id=card.x;
    bool privateCoat=abs(card.z-69.)<.5&&((id>9.5&&id<14.5)||abs(id-17.)<.5);
    bool fleetCoat=abs(card.z-72.)<.5&&(abs(id-220.)<.5||abs(id-224.)<.5);
    return privateCoat||fleetCoat;
  }
#endif
`

export const portDefinitions =
  pressDatum + surfaceOutputs +
  response +
  apron +
  fixings +
  stockDefinitions +
  String.raw`
precision highp sampler2DArray;
uniform sampler2DArray grainMap,finishMap;
varying vec3 lumenP,lumenN;
const float tileMetres[8]=float[8](${list(metresPerTile)});
const float slopeRange[8]=float[8](${list(slopeRange)});
struct Skin{vec3 tint;float height;vec3 bump;float rough;float metal;};
bool portPane(vec2 uv){
  vec2 sheet=uv*vec2(4.,8.);
  int id=int(floor(sheet.x))+4*int(floor(sheet.y));
  return uv.y>=0.&&(${paneIds.map((id) => 'id==' + id).join('||')});
}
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
` +
  floorDefinitions + fleetGLSL + trafficPaint + flowSnow

// The forward port shader has no lumen varyings. Share only the
// homogeneous camera depth and only for opted-in transit draws.
export const portDepth = String.raw`
    // A gantry can be 15 km from the port and 15 m from the eye.
    // Rounding the distant translation separately in clip Z and W then
    // loses centimetres of depth between its lettering and backplate.
    // For a perspective camera derive both from the same eye depth.
    // Preserve the projection, including TAA jitter, and leave custom
    // oblique, orthographic and logarithmic projections untouched.
    #if defined(WEBGL2) && !defined(SM_NORMALBIAS) && !defined(LOGARITHMICDEPTH) && !defined(MULTIVIEW) && (defined(CITY_COVER) || defined(MOTOR_TRACTION) || defined(INTERCITY_TRACK))
      #if !defined(CITY_COVER) && !defined(INTERCITY_TRACK)
        if(motorDemand.w<0.)
      #endif
      if(abs(projection[2].w)==1.&&projection[3].w==0.&&
         projection[0].z==0.&&projection[1].z==0.&&
         projection[0].w==0.&&projection[1].w==0.){
        gl_Position.z=(gl_Position.w*projection[2].w)*projection[2].z+projection[3].z;
      }
    #endif
`

export const portVertex = {
  definitions: pressDatum + `varying vec3 lumenP,lumenN;`,
  end: String.raw`
  {
    #if defined(THIN_INSTANCES) && !defined(PROFILE_PANES)
      vec3 lumenScale=vec3(length(world0.xyz),length(world1.xyz),length(world2.xyz));
    #else
      vec3 lumenScale=vec3(1.);
    #endif
    ${portDepth}
    #ifdef MOBILE_PRESS_DATUM
      if(pressDatumAt(motorDemand.zw,portFace.xyz,uv.y))
        componentP=mat3(finalWorld)*positionUpdated;
    #endif
    lumenP=positionUpdated*lumenScale;
    lumenN=normalUpdated/lumenScale;
    #if defined(THIN_INSTANCES) && defined(UV1) && defined(NORMAL) && defined(MOTOR_TRACTION)
      // Keep the wheel's grain in the unarticulated mesh frame. Normals
      // used by the light stage still spin and steer with the vertex.
      if(motorDemand.w<0.&&uv.y< -23.5&&uv.y> -43.){
        lumenP=position*lumenScale;
        lumenN=normal/lumenScale;
      }
    #endif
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
  bool deiced=false,enclosed=false;
  #if defined(PORT_FACE) && defined(DIFFUSE)
    deiced=fitted.x<-.5;
    enclosed=fitted.x< -1.5;
  #endif
  float stockRough=-1.,finishMix=1.;
  vec3 albedo=pow(max(baseColor.rgb,vec3(0.)),vec3(2.2)),bump=vec3(0.);
  int layer=${L.enamel};float scale=1.,worn=0.;
  #ifdef DIFFUSE
    vec2 duv=dFdx(vDiffuseUV),duw=dFdy(vDiffuseUV);
  ${
    kind === 'metal'
      ? String.raw`
    #ifdef CITY_SHAPES
    // The surveyed elevations use enamel (72) and their roofs use grit
    // (74). Match readStock without the terminals, signs or vehicle trim.
    int stock=int(floor(fitted.z+.5));
    albedo=pow(paint,vec3(2.2));
    stockRough=fitted.w;
    if(stock==74){layer=${L.concrete};scale=.86;finishMix=.96;}
    else {scale=.44;finishMix=.41;}
    #else
    float code=vDiffuseUV.x<-.5?floor(-vDiffuseUV.x-.5):-1.;
    ${readStock}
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
      if((s==0||s==1||s==2||s>6)&&abs(normalize(siteN).y)<.4&&abs(n.y)<.6){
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
        // Only the road-window slots carry a projection from vehicleFinish.
        // Their U sign names the flank. Applying the generic seam to that
        // signed code would classify the entire pane as an opaque gasket.
        float seal=1.-smoothstep(.012,.02+px,seam);
        if(roadWindow.a>=0.){
          seal=1.-roadWindow.a;
          glow=roadWindow.rgb;
          rough=.069;
          #if defined(MOTOR_TRACTION) && defined(THIN_INSTANCES)
          // The dashboard is already seen through a clear laminate.
          // Only road film scatters diffuse light back from that surface.
          // In particular, a showroom ceiling must not light a second
          // opaque layer on top of the interior.
          if(motorLights.y<0.)albedo*=motorLights.x>3.5?.046:.118;
          // Optical surface only. Keep ray/interior and heater classification
          // on their original chords. U changes sign on the side lights.
          if(motorLights.y<0.&&abs(vDiffuseUV.x)>.25&&abs(vDiffuseUV.x)<.5&&coatId==3.){
            float key=(abs(vDiffuseUV.x)-.25)*32.;
            bool workPane=q.y>1.03125;
            vec2 pane=vec2((fract(key)-.0625)/.875,workPane?(q.y-1.0625)/.875:q.y);
            vec2 meter=vec2(sign(vDiffuseUV.x)*32./.875,workPane?-1./.875:-1.);
            vec3 T,B;
            lumenFrame(dpx,dpy,duv*meter,duw*meter,T,B);
            float spanX=length(T),spanY=length(B);
            T/=max(.14,spanX);
            B/=max(.14,spanY);
            float near=1.-smoothstep(.019,.106,length(duv*meter)+length(duw*meter));
            bool flank=vDiffuseUV.x<0.;
            vec2 bend=clamp(pane-.5,vec2(-.5),vec2(.5))*min(vec2(1.),vec2(spanX,spanY));
            bump+=(T*bend.x*(flank?.018:.061)+B*bend.y*.034)*near*roadWindow.a;
            // .069 is also the heated-screen channel in the weather pass.
            // Side glazing has heavier tint and keeps an unswept border.
            if(flank&&abs(n.y)<.068){
              float rim=min(min(pane.x,1.-pane.x),min(pane.y,1.-pane.y));
              float dust=1.-smoothstep(.012,.082,rim);
              rough=.109+.054*dust*near;
              albedo*=vec3(.65,.81,.84);
            }
          }
          #endif
          // The intercity train uses safety laminate below the shade strip.
          if(vDiffuseUV.x>.96875&&vDiffuseUV.x<.984375&&coatId==3.)rough=.083+.059*(1.-roadWindow.a);
        }
        if(seal>.5){kindOut=1.;rough=.7;albedo=vec3(.015);}
      }else {
        glow=unpack(adopt(color.rgb))*2.5;
        ${projectorGlass}
      }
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
      if(portPane(vDiffuseUV)){
        #ifdef PANES
        // Rebuilt in metres: storeys, bays, frames and rooms behind them.
        // Pane widths come from the two measured edges. Keep the two
        // screen footprints separate at grazing incidence. v runs from
        // .025 to .975 in a full Works sheet (u runs from .02 to .98).
        vec2 size=max(paneFace.yz,vec2(.16));
        vec2 unitPixel=vec2(length(vec2(duv.x,duw.x))*4./.96,
                           length(vec2(duv.y,duw.y))*8./.95);
        vec2 footprint=unitPixel*size;
        vec2 unit=${units};
        vec2 many=max(vec2(1.),floor(size/unit+.5)),span=size/many;
        // v runs down the face in the sheet; count up from the sill.
        vec2 g=clamp(vec2(c.x,(.975-fract(sheet.y))/.95),0.,.99999)*many;
        vec2 cell=floor(g),f=(g-cell)*span;
        vec3 view=-viewDirectionW;
        vec3 WT=paneAcross,WB=paneUp;
        vec3 dir=normalize(vec3(dot(view,WT),dot(view,WB),max(.03,dot(view,-N))));
        vec4 sunny=vec4(dot(paneSun.xyz,WT),dot(paneSun.xyz,WB),dot(paneSun.xyz,N),paneSun.w);
        float day=.5*smoothstep(-.12,.3,paneSun.y);
        Pane o=paneAt(f,span,cell,many.x,paneFace.x,dir,sunny,pow(paint,vec3(2.2))*.42,footprint,paneFall,day);
        ${millFinish}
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
        vec3 T,B;lumenFrame(dpx,dpy,duv*vec2(4.,8.)/.96,duw*vec2(4.,8.)/.96,T,B);
        vec2 size=clamp(vec2(length(T),length(B)),.05,900.);
        vec3 tn=T/size.x,bn=B/size.y;
        float line=length(abs(dpx)+abs(dpy));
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
    }
    ${displaySurface}
    #endif`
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
      vec2 slab=xz/vec2(12.,8.);slab.x+=.5*mod(floor(slab.y),2.);vec2 g=fract(slab),e=min(g,1.-g)*vec2(12.,8.);
      float px=length(fwidth(xz));
      // Across a joint only the pixel's reach in that direction counts, or a
      // low view would smear two centimetres into thirty.
      vec2 wide=max(vec2(1e-4),abs(dFdx(xz))+abs(dFdy(xz)));
      vec2 cut=clamp((.013-e)/wide+.5,0.,1.)*min(vec2(1.),.026/wide);
      float joint=max(cut.x,cut.y);
      float shade=lumenHash(floor(slab));
      float keep=1.-smoothstep(.3,1.6,px);
      albedo*=1.+(shade-.5)*.055*keep;
      albedo*=1.-.48*joint*keep;ao=1.-.32*joint*keep;`
          : ''
      }
    }`
  }
  #endif
  if(kindOut<1.5){
    Skin skin=lumenSkin(layer,${kind === 'metal' ? 'lumenP' : 'siteP'},${kind === 'metal' ? 'n' : 'vec3(0.,1.,0.)'},${
    kind === 'metal' ? 'dpx,dpy' : 'dFdx(siteP),dFdy(siteP)'
  },scale);
    albedo*=mix(vec3(1.),skin.tint,finishMix);
    float substrate=metal;
    metal=clamp(metal*mix(1.,skin.metal,.6)+(1.-metal)*skin.metal*.6*step(float(layer),1.5),0.,1.);
    if(layer==${L.steel}||layer==${L.tread})metal*=.35+.65*skin.metal;
    rough=layer==${L.enamel}||layer==${L.steel}?clamp(skin.rough,.12,1.):skin.rough;
    // Weathered building paint is satin. Small kit keeps its gloss.
    if(layer==${L.enamel}&&scale>.99)rough=.36+.62*rough;
    rough=clamp(rough+worn,.08,1.);
    if(stockRough>=0.)metal=mix(substrate,metal,finishMix*.45);
    ${kind === 'metal' ? finishStock + '\n#ifndef CITY_SHAPES\n' + buildingFinish + '\n#endif\n' : ''}
    bump+=finishMix*skin.bump*(1.-smoothstep(.02,.4,length(dpx)+length(dpy)));
    ao*=mix(1.,.72+.28*smoothstep(.1,.6,skin.height),finishMix);
    // Rain washes dust down walls and leaves it on ledges.
    vec3 up=normalize(siteN);
    float ground=1.-smoothstep(.1,2.6,siteP.y);
    ${kind === 'metal' ? `if(deiced)heated=1.;
    #ifdef MOTOR_TRACTION
      if(motorLights.y>=0.)
    #endif
    {${portResidue}}
    ${roomFloor}` : ''}
    ${
      kind === 'metal'
        ? String.raw`
    #ifdef MOTOR_TRACTION
      // Negative lots are the public-road fleet. Keep the port's original
      // dispatch lots and treatment on every dedicated apron vehicle.
      float lot=floor(motorLights.y*.5+.25);
      float pitch=.5*(length(dpx)+length(dpy));
      bool painted=layer==${layers.enamel}&&metal<.5;
      bool roadBody=painted&&kindOut<1.5&&dot(glow,glow)<.001;
      #ifdef DIFFUSE
        roadBody=roadBody&&vDiffuseUV.y<0.;
      #endif
      if(lot<0.){
        #ifdef DIFFUSE
          if(vDiffuseUV.y< -23.5&&vDiffuseUV.y> -43.)
            roadHub(lot,vDiffuseUV,lumenP,pitch,layer==${layers.rubber},albedo,rough,metal,ao);
          else
        #endif
        if(dot(glow,glow)<.001){
          #if defined(PORT_FACE) && defined(DIFFUSE)
            // A graphite grille and a painted door both use the enamel
            // texture atlas. The stock number specifies which takes dye.
            // Fixed ceramic covers on the three showroom chassis also
            // retain their finish in public use. Keep the road grime.
            bool fixedCap=stock==64&&fitted.x>109.5&&fitted.x<112.5;
            roadBody=roadBody&&(stock<=64||stock==72)&&!fixedCap;
          #endif
          vec3 paintBeforeFilm=albedo;
          float deposits=cityCoat(lot,lumenP,n,pitch,roadBody,albedo,rough,metal,ao);
          if(motorLights.x>3.5){
            // Preserve the launch lacquer. Keep the
            // fine manufactured grain and gloss in roadPress below.
            #if defined(PORT_FACE) && defined(DIFFUSE)
            if(fitted.x>109.5&&fitted.x<112.5||!roadBody)
              albedo=mix(paintBeforeFilm,albedo,.075);
            #endif
            deposits*=.075;
          }
          #if defined(PORT_FACE) && defined(DIFFUSE)
            if(stock>=64&&stock<=73&&stock!=70&&stock!=71&&vDiffuseUV.y<0.)
              roadPress(lot,lumenP,n,pitch,stock,deposits,fitted.xw,albedo,bump,rough,metal,ao);
          #endif
        }
      }
      else fleetWear(lot,lumenP,n,pitch,painted,albedo,rough,metal,ao);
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
    // At 4.6 km, adjacent world positions can differ in 0.49 mm
    // steps. A press crown measured from those steps becomes a comb
    // across the reflection. Subtract the translation before rasterising.
    vec3 datum=vPositionW;
    #ifdef MOBILE_PRESS_DATUM
      if(pressDatumAt(motorLights,fitted.xyz,vDiffuseUV.y))datum=componentP;
    #endif
    vec3 a1=dFdx(datum),a2=dFdy(datum);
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
  ${kind === 'metal' ? passageLight : ''}
  #if defined(MOTOR_TRACTION) && defined(PORT_FACE) && defined(DIFFUSE)
    // A registered car can be parked. The running lights, dash and
    // saloon are switched off, the same lenses still reflect street light.
    if(motorLights.x>2.5 && motorLights.y<0. &&
      (stock==70 || (vDiffuseUV.y< -11.99 && vDiffuseUV.y> -23.5) ||
       (vDiffuseUV.y< -3.32 && vDiffuseUV.y> -3.45)))glow=vec3(0.);
  #endif
  ${kind === 'metal' ? fixtureSurface : ''}
  ${kind === 'metal' ? lineReflection : ''}
  glow+=albedo*lumenLamps;
  gl_FragColor=vec4(pack(glow),${kind === 'metal' ? 'fixtureRay' : '0.'});
  // Even worn black paint returns a few percent. Keep its hue.
  float minimumPaint=.025;
  ${kind === 'metal' ? `#if defined(PORT_FACE) && defined(DIFFUSE) && !defined(CITY_SHAPES) && !defined(MOTOR_TRACTION)
    // The garage chart includes black isolation strips and cast bearings.
    // A paint floor on these would fill the shadow just below each joint.
    if(fitted.y< -403.5&&fitted.y> -474.5)
      minimumPaint=stock==67||stock==68?.006:.012;
  #endif` : ''}
  #if defined(MOTOR_TRACTION) && defined(PORT_FACE) && defined(DIFFUSE)
    // Use the decoded material id. Even equal per-vertex ids become
    // fractional after perspective interpolation, making a black sill
    // alternate between the paint and rubber limits in a single draw.
    // Only deep, non-rotating seals and castings. Keep the fleet's tyre
    // and service optics, including lights in the same drawing, unchanged.
    if(motorLights.y<0.&&vDiffuseUV.y> -23.5&&vDiffuseUV.y<0.&&
      (stock==67||stock==68||stock==73))minimumPaint=.0055;
    // Preserve the absorption of a registered base coat in shadow.
    // A 2.5% minimum under a dark varnish flattens the swage, even
    // with a good reflection. The wheel and optical charts are separate.
    if(motorLights.y<0.&&vDiffuseUV.y> -23.5&&vDiffuseUV.y<0.&&stock==69&&
      fitted.x>9.5&&fitted.x<17.5&&abs(fitted.x-16.)>.5)minimumPaint=.0062;
    // Black carbon restores the distinction between the rubbed shoulder
    // and mould land. The unmarked sidewall is darker than painted stock.
    if(motorLights.y<0.&&vDiffuseUV.y< -23.5&&vDiffuseUV.y> -43.&&
       layer==${layers.rubber})minimumPaint=.0082;
  #endif
  if(kindOut<1.5)albedo+=(1.-metal)*max(0.,minimumPaint-dot(albedo,vec3(.3,.6,.1)))*mix(vec3(1.),albedo/max(.002,dot(albedo,vec3(.3,.6,.1))),.5);
  // Keep the ordinary opaque finish through shading. Only weather needs
  // the distinction between an exposed apron and an actively heated lift.
  if(deiced&&(kindOut==1.||enclosed)){
    kindOut=${heatedFloorKind}.;
    // Only for this surface class, spend one bit of metalness on
    // exposure. An outside heated ramp can get wet. A booth cannot.
    // Both stay in the static temporal frame without another texture.
    metal=(2.*floor(127.*clamp(metal,0.,1.)+.5)+(enclosed?1.:0.))/255.;
  }
  // Vehicles are many copies of one mesh that report no motion of their own.
  #ifdef MOTOR_TRACTION
    // A presentation car occupies a climate-controlled display stage.
    // This combination is unused on the road. Preserve the glass's final
    // roughness and Fresnel response without another material or draw.
    if(motorLights.x>3.5&&motorLights.y<0.)kindOut=${heatedFloorKind}.;
    ${kind === 'metal' ? writeRoadLoad : ''}
    lumenSurface(N,albedo,rough,metal,sunlit,ao,kindOut,${restless}.);
  #else
    // A moving train has no motorPhase. Its windshield still needs the
    // same heated-glass treatment and temporal rejection as the road fleet.
    float motionBody=0.;
    #if defined(DIFFUSE) && defined(THIN_INSTANCES) && !defined(CITY_SHAPES)
      if(vDiffuseUV.x>.96875&&vDiffuseUV.x<.98828125&&vDiffuseUV.y< -10.&&vDiffuseUV.y> -11.)
        motionBody=${restless}.;
    #endif
    lumenSurface(N,albedo,rough,metal,sunlit,ao,kindOut,motionBody);
  #endif
}`
