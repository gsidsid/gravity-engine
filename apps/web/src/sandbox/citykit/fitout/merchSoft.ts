import { Y, Z, X } from '../../vessel/geometry'
import type { Stall } from '../../urban/fronts/plans'
import { programmes } from './programmes'
import { type Stand, card, charcoal, cord, edge, felt, honey, ink, iron, ivory,
  leather, ochre, rack, rubber, sizes, teal, tin, wine, worktop } from './merchStand'

const cloth=[cord,teal,ivory,ink,wine,felt,leather,ochre]

function atlas(q:Stand,x:number,y:number,w:number,n:number) {
  const {box}=q
  box(cloth[n%8],x,y+.231,-.957,w,.477,.126)
  box(ivory,x,y+.248,-.888,w-.059,.391,.024)
  box(ink,x,y+.346,-.873,w-.117,.096,.016)
  for(let i=0;i<3;i++)box(cloth[(i+n+3)%8],x-.042*i,y+.251-.045*i,-.877,w-.167-i*.066,.017,.021)
}

// A rotating assortment of upright books, stepped piles, end-on chart
// tubes and broad face-out hardbacks in front of the rear case.
export function folios(q:Stand) {
  if(q.id===4&&!q.hall)return programmes(q)
  const {box,w,seed,frame,face}=q,h=.367
  worktop(q,h,5,leather)
  rack(q,h,h+1.832,.928*w,-1.249)
  box(iron,0,h+.928,-1.429,.946*w,1.841,.317)
  const step=.879*w/6
  for(let i=0;i<3;i++) {
    const y=h+.079+.566*i
    box(leather,0,y-.043,-1.039,.914*w,.086,.673)
    box(edge,0,y-.021,-.698,.918*w,.052,.039)
    for(let j=0;j<6;j++){
      const x=(j-2.5)*step,n=(i*3+j*5+seed)%11
      if(n===0||n===4){
        const r=.111
        for(let a=0;a<3;a++) {
          const c=x+(a-1)*r,k=y+(a===1?2.697:.97)*r
          face(a===1?wine:cord,c,k,-1.28,[[0,r],[.506,r],[.506,r*.66],[.469,r*.614]],10)
          face(charcoal,c,k,-1.28,[[.477,r*.699],[.477,0]],10)
        }
      }else if(n===3||n===9){
        for(let a=0;a<4;a++){
          const v=y+.031+.072*a,z=-1.026+.031*(a%2)
          box(cloth[(a+n)%8],x+.013*a,v,z,.578,.078,.437)
          box(ivory,x-.011,v,z+.218,.49,.052,.018)
        }
      }else if(n===1||n===6||n===2){
        atlas(q,x,y,step*.471,n)
      }else{
        for(let a=0;a<5;a++){
          const v=.312+.034*((a+i+n)%5),u=x+(a-2)*.121
          const z=-1.01+.029*((a+j)%3)
          box(cloth[(n+a)%8],u,y+.49*v,z,.112,v,.371)
          box(a===2?honey:ivory,u,y+.744*v,z+.182,.078,.043,.021)
          if(a===3)box(ochre,u,y+.107,z+.181,.084,.018,.025)
        }
      }
    }
  }
  for(const s of sizes){
    box(frame,s*.467*w,h+.801,-1.104,.087,1.627,.384)
    card(q,s*.321*w,h-.051,-.338,ivory)
  }
}

// Folded cloth on a loom beam. The front curtain is a continuous run of
// one bent surface from selvage to selvage. The selvage is woven into it.
export function textiles(q:Stand) {
  const {t,w,box,at,seed,pipe,frame,round}=q,h=.437
  worktop(q,h,4,felt)
  rack(q,h,h+1.808,w*.898,-1.363)
  pipe(honey,[-w*.459,h+1.618,-1.332],[w*.459,h+1.618,-1.332],.042,12)
  for(let i=-2;i<=2;i++){
    const x=i*w*.166,mid=h+1.599
    const m=cloth[(seed+i+4)%8],width=w*.071
    const drop=.946+.087*((i+4+seed)%5)
    const pt=(j:number,k:number)=>{
      const sag=.054*Math.cos(j*.861)
      const u=x+(j/6-1)*width
      if(k===0)return at(u,mid+.037,-1.344)
      if(k===1)return at(u,mid+.011,-1.269+sag*.37)
      if(k===2)return at(u,mid-drop+.093,-1.095+sag)
      return at(u,mid-drop,-1.06+sag)
    }
    for(let j=0;j<12;j++)for(let k=0;k<3;k++){
      const colour=k===2?leather:j===1||j===10?ivory:m
      t.face([pt(j,k),pt(j+1,k),pt(j+1,k+1),pt(j,k+1)],colour,[0,1,1])
    }
    for(const s of sizes)box(frame,x+s*.63*width,mid+.021,-1.293,.058,.13,.121)
    if((i+seed)%2===0){
      for(let j=0;j<3;j++){
        const z=-.731+.024*j
        box(cloth[(seed+j+i+3)%8],x,h+.058+.116*j,z,.843-.061*j,.127,.475)
        box(ivory,x+.161,h+.058+.116*j,z+.232,.084,.064,.021)
      }
    }else{
      for(let k=-1;k<=1;k++){
        const a=x+k*.275,r=.127,b=h+.12*(k===1?2:1)
        round(leather,a,h,-.73,[[-.008,r],[.024,r],[.031,.077]])
        round(cloth[(seed+k+8)%8],a,h,-.73,[[.019,.099],[b-h+.089,.103]])
        round(leather,a,b,-.73,[[.072,.078],[.086,r],[.109,r],[.112,.041],[.052,.039]],12)
        round(charcoal,a,b,-.73,[[.061,.041],[.061,0]],12)
      }
    }
  }
  box(iron,0,h-.082,-.312,.384,.039,.062)
}

export function serviceDesk(q:Stand,trade:Stall,y:number){
  const {t,w,box,at,face,paint,frame}=q
  const h=trade==='ticket'?.279:.451,centre=2.258-y
  worktop(q,h,4,tin)
  const clinic=trade==='clinic'
  const panel=clinic?1.182:1.315
  box(clinic?q.b.ink:q.b.p.dark,0,centre,-1.363,w*.491,.944,.452)
  for(const s of sizes){
    box(charcoal,s*panel,centre,-1.137,.031,.738,.049)
    const x=s*.201*w
    box(frame,x,.5*(h+centre),-1.451,.124,centre-h+.106,.113)
    box(iron,x,h+.052,-1.408,.283,.124,.151)
    const a=s*w*.312
    box(paint,a,h+.173,-.889,.747,.369,.691)
    box(rubber,a,h+.216,-.549,.586,.197,.048)
    box(q.b.p.glass,a,h+.211,-.524,.537,.158,.023)
    box(q.b.light,a-.067,h+.245,-.512,.233,.028,.009)
    for(let i=0;i<4;i++)box(tin,a+(i-1.5)*.121,h+.068,-.521,.087,.056,.065)
    if(clinic) {
      box(ivory,a,h+.493,-.882,.63,.292,.464)
      face(iron,a,h+.53,-.706,[[0,.114],[.117,.122],[.122,.077],[.088,.078]],16)
      face(tin,a,h+.53,-.706,[[.102,.092],[.113,0]],16)
    }else{
      // Ribbon-paper slot and one partially dispensed chit.
      box(charcoal,a,h+.393,-.875,.461,.118,.366)
      box(edge,a,h+.426,-.696,.388,.051,.052)
      box(ivory,a,h+.364,-.667,.221,.143,.028)
    }
  }
  for(let j=-1;j<=1;j++){
    const x=j*.862
    if(trade==='ticket'){
      box(felt,x,h+.068,-.896,.652,.153,.525)
      box(edge,x,h+.117,-.632,.292,.037,.047)
    }else{
      const top=clinic?.199:.275
      t.turn(j?ivory:teal,at(x,h,-.992),[[-.009,.147],[top,.142],[top+.021,.113]],12,[Y,Z,X])
      q.round(tin,x,h+top,-.992,[[.009,.103],[.009,.137],[.043,.129],[.044,0]])
    }
  }
}
