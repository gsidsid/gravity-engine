import { formedTube } from '../../port/metalwork'
import { X,Y,Z } from '../../vessel/geometry'
import {
  type Shop,pair,steel,shoe,clamp,alloy,amber,catchRed,wrap,sand,paper,roller,tote,
} from './goodsParts'

// The pivot is behind the contact patch. A short kick brake sits on
// the operator's pair only, with its stamped tongue reaching over the
// tyre. On the other end a fixed gudgeon lets the cage track straight.
function bogie(a:Shop,x:number,z:number,brake:boolean){
  const {box,rod,t,fine,plate}=a
  roller(a,x,z,.079,.027)
  const spindle=z+(brake?.049:0)
  rod(steel,[x-.064,.079,z],[x+.064,.079,z],.017)
  for(const s of pair){
    const u=x+s*.046
    t.beam(plate,[u,.069,z],[u,.17,spindle],.019,.041)
    if(fine)t.band(clamp,[x+s*.06,.079,z],-.006,.006,.024,0,.003,8)
  }
  box(alloy,x,.177,spindle,.127,.036,.112,.007)
  if(!brake){
    box(clamp,x,.196,z,.109,.031,.137)
    return
  }
  t.band(clamp,[x,.18,spindle],0,.041,.054,0,.004,fine?12:8,[Y,Z,X])
  t.beam(steel,[x,.18,spindle],[x,.106,z+.137],.021,.027)
  box(catchRed,x,.112,z+.144,.09,.021,.069,.005)
  if(fine)for(let i=0;i<3;i++)box(shoe,x,.123,z+.123+i*.018,.073,.009,.007)
}

// Return parcels are held down by paper bands and a staple mark on
// the top fold. Every box lands on a shelf rather than another label.
function cartons(a:Shop,y:number){
  const {box,fine}=a
  for(const s of pair){
    const x=s*.178,h=s<0?.235:.306
    box(s<0?sand:wrap,x,y+h*.5,.117,.327,h,.487)
    box(paper,x,y+h-.005,.119,.084,.016,.479)
    box(paper,x,y+h*.694,.36,.206,.087,.019)
    if(!fine)continue
    for(let j=0;j<5;j++)box(clamp,x-.061+.021*j,y+h*.681,.369,j%3?.007:.016,.04,.008)
    box(wrap,x,y+h+.004,.119,.009,.008,.469)
  }
}

export function cage(a:Shop){
  const {box,t,plate,rim,body,rod,fine,ice,dry}=a
  for(const side of pair){
    const x=side*.33
    for(const s of pair)bogie(a,x,.482*s,s>0)
  }
  box(clamp,0,.235,0,.846,.068,1.18,.021)
  box(plate,0,.281,0,.876,.049,1.197,.012)
  box(rim,0,.823,.019,.794,.039,1.088,.009)
  box(rim,0,1.299,-.091,.797,.041,.899,.008)
  for(const side of pair){
    const x=side*.41
    const height=dry?1.639:1.782
    formedTube(t,plate,[[x,.224,-.55],[x,height,-.55],[x,height,.463],[x,.218,.463]],
      .024,.057,fine?10:6)
    for(const y of [.423,.804,1.311]){
      rod(alloy,[x,y,-.55],[x,y,.473],.015)
      if(fine)for(const z of [-.551,.463])
        t.band(steel,[x,y,z],-.028,.028,.032,0,.004,10,[Y,Z,X])
    }
    // Smooth-insulated skins in Frost. Other depots use wire return
    // cages, with a replaceable low dust skirt in the freight city.
    if(ice){
      box(plate,x,.962,-.049,.042,1.238,.986)
      box(body,x+side*.019,1.143,-.062,.032,.192,.787)
      if(fine)for(const z of [-.364,-.258,.144,.25])
        box(rim,x+side*.025,.968,z,.034,1.144,.047)
    }else{
      if(dry)box(body,x,.52,-.043,.042,.414,.956)
      const count=fine?9:3
      for(let j=0;j<count;j++){
        const z=-.55+(j+1)*1.013/(count+1)
        rod(steel,[x,.298,z],[x,height,z],fine?.006:.011)
      }
      if(fine)for(let j=0;j<6;j++)
        rod(clamp,[x,.548+j*.169,-.56],[x,.548+j*.169,.48],.007)
    }
    formedTube(t,clamp,[[x,.883,.46],[x,.963,.572],[x,1.184,.572],[x,1.238,.461]],.021,.035,fine?10:6)
    if(fine)rod(shoe,[x,.987,.572],[x,1.159,.572],.029)
    box(amber,x,.279,.601,.049,.038,.015)
  }
  for(const y of [.52,.871,1.407])rod(alloy,[-.418,y,-.552],[.417,y,-.552],.019)
  rod(plate,[-.411,1.392,.464],[.411,1.392,.464],.022)
  box(body,.011,1.449,.462,.582,.187,.041,.018)
  box(paper,-.082,1.447,.485,.283,.117,.023)
  box(amber,.183,1.437,.487,.117,.092,.03)
  tote(a,0,.305,-.064,.686,.372,.771)
  cartons(a,.842)
  if(dry){
    box(sand,0,1.429,-.124,.629,.22,.612)
    box(paper,0,1.531,-.125,.081,.019,.606)
  }else tote(a,0,1.319,-.132,.63,.304,.65,true)
  if(fine)for(let j=0;j<9;j++)
    box(clamp,-.179+j*.019,1.456,.497,.005+j%3*.003,.058,.014)
}
