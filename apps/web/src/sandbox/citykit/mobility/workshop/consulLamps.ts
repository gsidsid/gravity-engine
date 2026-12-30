import { type Car,seal,steel,iron } from '../../../urban/fleet/schedule'
import type { Coating,V } from '../../../vessel/geometry'
import { brake,diode } from '../../../motorpool/shop'
import { metal } from '../../../port/metalwork'
import { end,insert } from '../heavy/form'
import { press } from '../motor/pressingDie'
import { sheet } from '../motor/die'
import { cast,flint,fog,orbit,silver } from './marqueShell'
import { coal,garnet } from './shop'

type Survey=(x:number,y:number,z:number)=>V
const iris=metal.glass(0x65818f),prism=metal.glass(0xa1adb0)
const claret=metal.glass(0x451416),orange=metal.glass(0xa05d26)

// An anamorphic lens behind a chamfered nickel reveal. Four chords
// across the active glass give it a cylindrical, line-focusing crown.
// The broad central panel is a mask for an adjustable cutoff blade.
function projector(b:Car,at:Survey,q:number,x:number,w:number){
  const h=.698
  const f=end(1)
  insert(b,seal,at(x,h,2.847),f,w,.074,.011,.034,.003)
  const rows=[[-1,.009],[-.961,.004],[-.855,.001],[0,0],[.855,.001],[.961,.004],[1,.009]].map(([u,d])=>{
    const p=(v:number,z:number)=>at(x+u*(w*.5-.007),h+v*(1-.232*Math.pow(u,8)),z-d)
    return [p(-.034,2.835),p(-.032,2.861),p(-.029,2.867),p(-.024,2.866),
      p(-.021,2.85),p(-.018,2.865),p(-.011,2.873),p(0,2.877),
      p(.014,2.872),p(.021,2.864),p(.023,2.852),p(.027,2.873),
      p(.031,2.873),p(.033,2.866),p(.035,2.834)]
  })
  const rail=b.fine?rows:[rows[0],rows[2],rows[4],rows[6]]
  press(b,flint,rail,q,0,2)
  press(b,silver,rail,q,2,3)
  press(b,cast,rail,q,3,4)
  press(b,iris,rail,q,4,7)
  press(b,fog,rail,q,7,10)
  press(b,iron,rail,q,10,11)
  press(b,b.accent,rail,q,11,12)
  press(b,cast,rail,q,12,14)
  for(const i of [0,rail.length-1]){
    const r=rail[i],n:V=[i?q:-q,0,0]
    for(let j=1;j<r.length;j++){
      const a=r[j-1],c=r[j]
      const root=(p:V):V=>[p[0],p[1],2.822]
      sheet(b,iron,a,c,root(c),root(a),n)
    }
  }
  if(!b.fine)return
  const side=w*.5
  b.t.beam(prism,at(x-side*.706,h+.003,2.877),at(x+side*.706,h+.003,2.877),.004,.006)
  for(let i=-1;i<=1;i+=2){
    const u=x+i*(side-.011)
    b.t.beam(flint,at(u,h-.022,2.854),at(u,h+.022,2.854),.022,.004)
  }
}

// Every Consul has two straight light bars. The broad one passes
// through the same x,y point as the banked lamp stream. The narrow
// one closes the projector or brake cell at its opposite edge.
export function consulLamps(b:Car,s:number,q:number){
  const {mid,fine}=b
  const f=end(s),head=s>0
  const at:Survey=(x,y,z)=>[q*x,y,s*z]
  const bed=(m:Coating,x:number,v:number,z:number,w:number,h:number,d:number,k:number)=>
    insert(b,m,at(x,v,z),f,w,h,k,d,fine?.002:0)
  const y=head?.646:.698
  bed(mid?coal:head?orbit:claret,.661,y,2.819,.637,.216,.197,.018)
  if(mid){
    bed(steel,.66,y,2.826,.619,.199,.136,.015)
    bed(head?orbit:claret,.66,y,2.836,.607,.193,.059,.012)
  }
  const bar=(x:number,h:number,w:number,height:number,turn=false)=>{
    const ring=(z:number,e:number):V[]=>[
      at(x-e,h-e,z),at(x+w+e,h-e,z),at(x+w+e,h+height+e,z),at(x-e,h+height+e,z)]
    const face=ring(2.895,0)
    const m=turn?orange:head?fog:garnet
    b.rig.skin(turn?0xffaa34:head?0xd6efff:0xff3422,face,f[0],turn?9:head?diode:brake)
    const hint:V[]=[[0,-1,0],[q,0,0],[0,1,0],[-q,0,0]]
    const edge=mid?ring(2.883,0):ring(2.811,.003)
    const lip=ring(2.876,.0045),base=ring(2.829,.0045)
    for(let i=0;i<4;i++){
      const k=(i+1)%4
      sheet(b,m,face[i],face[k],edge[k],edge[i],hint[i])
      if(!mid)continue
      sheet(b,turn?cast:i===2?steel:flint,edge[i],edge[k],lip[k],lip[i],hint[i])
      sheet(b,turn?coal:m,lip[i],lip[k],base[k],base[i],hint[i])
    }
  }
  if(head){
    bar(.393,.631,.493,.022)
    bar(.393,.578,.493,.009)
    if(mid){
      projector(b,at,q,.493,.207)
      projector(b,at,q,.752,.279)
      bed(cast,.638,.61,2.86,.481,.019,.038,.004)
      if(fine)bed(b.accent,.638,.615,2.865,.463,.004,.013,.001)
    }else bed(fog,.64,.695,2.862,.49,.069,.056,.008)
  }else{
    bar(.393,.626,.493,.032)
    bar(.393,.755,.493,.018)
    if(mid){
      bed(garnet,.639,.709,2.857,.509,.066,.038,.009)
      bed(flint,.476,.71,2.864,.177,.053,.034,.007)
      bed(prism,.475,.71,2.871,.158,.038,.024,.005)
      for(let i=0;i<3;i++){
        const u=.621+.104*i
        bed(claret,u,.709,2.864,.088,.052,.031,.008)
        bed(garnet,u,.709,2.877,.072,.041,.032,.007)
        if(fine)bed(claret,u,.709,2.879,.052,.021,.023,.003)
      }
      if(fine)for(let i=0;i<7;i++)bed(fog,.415+.02*i,.71,2.873,.004,.029,.012,.0015)
    }else bed(garnet,.635,.707,2.86,.492,.054,.062,.008)
  }
  bar(.918,y-.063,.026,.126,true)
  if(mid){
    bed(flint,.902,y,2.862,.006,.157,.05,.002)
    bed(b.accent,.639,y+.092,2.854,.529,.008,.044,.003)
  }
}
