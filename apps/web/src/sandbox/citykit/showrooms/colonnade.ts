import { tile } from '../../port/kit'
import { corporateFace } from '../companies/face.ts'
import { both, copper, dark, iron, lamp, nickel, seal, type Drawing } from './stock.ts'

// Physical samples in the two windows either side of the entrance. The
// street and the sky gallery exhibit different parts of the same instrument.
function sample(d:Drawing,x:number,wall:number){
  const {arc,box,post,light,rim,face,coat,neon,fine}=d
  const z=wall+.71
  box(face,x,.796,z-.086,arc?9.32:7.92,.949,1.39,.097)
  box(nickel,x,1.292,z,arc?9.14:7.75,.158,1.11,.039)
  if(arc){
    // Optical bench with two independently clamped sight heads.
    for(const s of both){
      post(iron,x+s*2.81,z,1.32,2.994,.251,.566,.036)
      box(coat,x+s*2.81,3.12,z,.868,1.149,.926,.164)
      box(dark,x+s*2.81,3.181,z+.49,.617,.64,.183,.088)
      box(neon,x+s*2.81,3.181,z+.591,.378,.058,.063)
      if(!fine)continue
      box(rim,x+s*2.81,1.463,z,.843,.299,.756,.064)
      // The retainers sit over the 45° cheeks, where the head recedes
      // to 0.373 m. Carry each tongue back to 0.352 m inside the casing.
      for(const k of both)box(nickel,x+s*2.81+k*.337,3.12,z+.4345,.047,.829,.166)
    }
    box(rim,x,2.794,z,7.88,.174,.352)
    box(nickel,x,3.23,z,6.87,.078,.192)
    box(iron,x,3.012,z,1.24,.75,.594,.112)
    light(x,3.084,z+.318,.792,.096,1)
  }else{
    // A sample stack of interleaved graphite and copper heat sinks.
    box(iron,x,1.712,z,6.437,.834,.867,.126)
    for(let i=-2;i<=2;i++){
      const px=x+i*1.07
      post(copper,px,z,2.06,3.771,.477,.412,.066)
      box(dark,px,3.612,z+.021,.85,.74,.726,.114)
      box(neon,px,3.693,z+.39,.493,.067,.057)
      if(fine)for(let j=0;j<4;j++)box(j===0?nickel:rim,px,2.276+.251*j,z,.869,.074,.637)
    }
  }
}

// The two logistics doors on each half of the rear elevation span a
// whole truck. Bollards sit outside the shutter guides, clear of the lane.
function freight(d:Drawing,x:number,wall:number){
  const {arc,box,post,plaque,mid,fine,rim,face}=d
  const r=arc?4.16:3.48
  plaque(tile.shutter,x,3.128,-wall-.042,-1,r*2,5.49,0xb4b3ad)
  if(!mid)return
  box(face,x,6.077,-wall-.32,r*2+1.47,.813,.919,.092)
  for(const s of both){
    const a=x+s*(r+.154)
    post(rim,a,-wall-.272,.319,5.973,.414,.657,.056)
    if(!fine)continue
    post(iron,a,-wall-1.718,.342,1.739,.383,.503,.062)
    box(lamp,a,1.638,-wall-1.718,.419,.113,.542,.025)
    box(seal,a,1.876,-wall-.643,.311,.747,.211)
    d.light(a,2.013,-wall-.756,.187,.142,-1,0xdfaa65)
  }
}

function frontage(d:Drawing,x:number,wall:number,pitch:number,s:number,index:number,n:number){
  const {arc,ice,mid,fine,box,post,face,rim,plaque}=d
  const entry=s>0&&!index
  if(s<0&&(index===1||index===n/2-2)){
    freight(d,x,wall)
    return
  }
  const a=s*(wall+.044)
  const center=entry?(ice?2.37:1.92):arc?.72:.53
  const width=pitch*.5-1.081-center
  const low=s<0?1.638:entry?.789:1.242,head=arc?5.768:5.193
  if(entry)plaque(tile.door,x,2.227,a,s,2*center-.384,3.712,0xb0bcbd)
  for(const k of both){
    const u=x+k*(center+width*.5)
    const id=s>0?tile.glazing:index%3===0?tile.equipment:tile.vent
    plaque(id,u,(low+head)*.5,a,s,width,head-low,s>0?0xdedfd8:0x888f8d)
    if(!mid)continue
    post(face,x+k*center,s*(wall+.167),.332,6.59,.241,.412)
    if(fine&&entry){
      box(rim,x+k*(center-.264),2.241,s*(wall+.14),.224,3.693,.318,.032)
      post(nickel,x+k*.274,wall+.106,1.342,2.521,.069,.154)
    }
  }
  if(!mid)return
  if(entry){
    box(face,x,4.521,wall+.378,2*center+.39,.761,1.119,.094)
    d.light(x,4.533,wall+.953,center,.094,s)
  }else if(s>0&&index===1)sample(d,x,wall)
  else{
    box(rim,x,low-.126,s*(wall+.269),pitch-1.716,.383,.727)
    if(fine)post(iron,x,s*(wall+.434),.328,6.519,center*1.39,1.074,.094)
  }
}

function weather(d:Drawing,x:number,wall:number,line:number,pitch:number,s:number,index:number){
  const {ice,sand,mid,fine,box,post,rim,shell,coat}=d
  const span=pitch-.094
  const reach=line-wall-(s<0&&index%3===0?1.932:0)
  const edge=s*(wall+reach)
  box(shell,x,6.812,s*(wall+reach*.5-.081),span,ice?.802:.449,reach)
  if(!mid)return
  if(ice){
    // Return-air slot in the deep insulated lintel and ceramic leading edge.
    box(coat,x,6.937,edge,span-.054,.657,.438,.078)
    d.plaque(tile.vent,x,6.81,edge+s*.241,s,span*.546,.359,0x747f84)
  }else if(sand){
    // Spaced blades keep a narrow sightline out to the street.
    for(let j=0;j<3;j++)
      box(j?rim:coat,x,6.937-j*.334,edge+s*.137,span-.16,.163,.671)
    for(const k of both)post(iron,x+k*span*.323,edge,6.019,6.996,.094,.292)
  }else{
    // Folded collector with a protected downpipe at the left bearing.
    box(rim,x,6.907,edge,span-.16,.372,.393)
    const u=x-span*.394
    post(iron,u,edge,.301,6.851,.205,.247,.043)
    if(fine)for(const y of [1.202,4.573])box(nickel,u,y,edge,.288,.113,.318)
  }
  if(!index&&s>0)return
  const front=ice?.256:sand?.499:.213
  d.light(x,ice?7.14:6.943,edge+s*front,index%3===1?3.186:1.194,.091,s,s>0?d.hue:0xdfbd8d)
}

/** Two street fronts share the structural grid. Outboard plant fits
 * between the lift banks and the public walk stays open below the hoods. */
export function colonnade(d:Drawing,side:number,wall:number,line:number,height:number){
  const {arc,g,mid,h,lod,box,post,coat,shell,face,rim}=d
  const n=arc?12:16,pitch=2*(side-4)/n
  for(const s of both){
    for(let j=0;j<=n;j++){
      const x=(j-n*.5)*pitch
      post(j%4?coat:shell,x,s*line,.24,height-2.02,arc?2.43:1.73,2.46,.19)
      if(mid){
        post(rim,x,s*(line+1.21),.32,height-2.22,.61,.28,.06)
        box(face,x,.77,s*line,arc?2.79:2.11,.98,2.85,.12)
        if(s<0||Math.abs(j-n*.5)>1)d.light(x,height-3.32,s*(line+1.368),.33,1.19,s)
      }
      if(j===n)continue
      const u=x+pitch*.5,index=Math.abs(j+.5-n*.5)-.5
      frontage(d,u,wall,pitch,s,index,n)
      weather(d,u,wall,line,pitch,s,index)
      if(mid&&arc)d.plaque(tile.rib,u,9.382,s*(wall+.038),s,pitch-1.64,3.213,0x777a7c)
    }
    const ducts=arc?4:3,run=arc?12.7:11.48
    for(let i=0;i<ducts;i++){
      const z=run*(i+.5-ducts*.5)
      g.face(tile.vent,s*(side+.18),3.724,z,run-.389,4.957,s,0x808886)
      for(const k of both)post(rim,s*(side+.114),z+k*(run*.5-.187),.366,6.48,.493,.241)
      if(mid)box(shell,s*(side+.556),6.481,z,1.323,.541,run-.061,.068)
    }
  }
  // Only the entrance carries a wordmark. The sharp edge of its steel
  // housing bridges three piers and doubles as the threshold light bar.
  const y=height-3.76
  box(face,0,y,line+1.38,2*pitch+.918,2.417,.68,.117)
  box(lamp,0,y-1.178,line+1.454,2*pitch-2.643,.136,.294)
  if(mid)corporateFace(g,h.id,[0,y,line+1.722],[1,0,0],[0,0,1],pitch*1.23,1.856,lod)
}
