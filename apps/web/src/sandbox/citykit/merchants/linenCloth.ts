import { metal } from '../../port/metalwork'
import { type Coating, type V, Y } from '../../vessel/geometry'
import { type Bay, shelf } from '../tenants/returnsJoinery'
import { edge, linen, pair, seal, soot, zinc } from '../tenants/workbench'

const hemp=metal.grit(0xc6bba3),blue=metal.grit(0x395266),gold=metal.grit(0xc0894c)
const rust=metal.grit(0x8e4b35),snow=metal.grit(0xcdccc1),pale=metal.grit(0x97a7a7)
const ink=metal.grit(0x362838),rose=metal.grit(0x885768),moss=metal.grit(0x425b4a)
const brass=metal.satin(0x9a7742),bronze=metal.turned(0xae6c41)
const tether=metal.cord(0x493b32),tab=metal.grit(0xd4c8a9)
const range=[rose,hemp,ink,moss,gold,hemp]
const frost=[blue,pale,snow,blue,snow,pale]
const copper=[rust,hemp,gold,blue,rust,hemp]

function cloth(b:Bay,i:number):Coating{
  return (b.ice?frost:b.dry?copper:range)[i%6]
}

// The ends of a hand-tied stack show the two folds and one paper band.
// Opposite folds have independent thickness and a small lateral drift.
// The return hem and the knot meet the delivered package physically.
function stack(b:Bay,x:number,y:number,w:number,count:number,index:number){
  const {t,at,lod,box,view,fine}=b
  const d=b.depth-.126
  const pitch=.116
  if(!lod){
    b.pan(cloth(b,index),x,y+pitch*count*.5-.003,d*.5,w,pitch*count,d+.039,.035)
    box(tether,x+w*.231,y+pitch*count*.5-.004,d+.019,.039,count*pitch-.062,.016)
    return
  }
  for(let j=0;j<count;j++){
    const h=y+pitch*(j+.5)-.003
    const u=x+Math.sin(2.74*j+index)*.021
    const w1=w*(.484-.015*((j+index)%3))
    const c=cloth(b,index+j),f=d+.014*(j%2)
    t.loft(c,[[.025,w1-.021,.053,.018],[f-.064,w1,.059,.024],
      [f-.017,w1-.009,.052,.022],[f,w1-.026,.037,.014]],at(u,h,0),view)
    box(j%2?hemp:pale,u-.012,h-.004,f-.001,(w1-.057)*2,.015,.009)
    const q=u+w*.228
    box(ink,q,h+.002,f-.012,.048,.092,.039)
    if(fine){
      box(tab,q,h-.012,f+.008,.068,.043,.009)
      for(let k=-1;k<=1;k++)box(soot,q+.009*k,h-.013,f+.013,.004,.023,.004)
    }
  }
}

// Flat sheets are pinned twice to a moving steam rail. A changing return
// at the free edge keeps gravity in the drape. The textile has two skins,
// a weighted bottom, a stitched selvedge and a replaceable clamp ticket.
function apron(b:Bay,x:number,y:number,w:number,h:number,i:number,rail:number){
  const {t,at,box,view:[n,u],fine,lod}=b
  const c=cloth(b,i),trim=i%3===0?hemp:i%2?blue:rust
  const count=fine?12:lod?8:4
  const knots=fine?[0,.039,.098,.199,.454,.706,.944,.984,1]:[0,.085,.34,.914,1]
  const pos=(s:number,a:number,z=0):V=>{
    const r=s-.5
    const tail=a*a
    const ripple=Math.sin(3.17*(2*s+.117*i))*.012+Math.cos(15.4*s+i)*.007
    const hem=.021*Math.sin(5.33*s+i)+.019*r*Math.cos(1.41*i)
    return at(x+r*w*(.903+.084*a)+.023*tail*Math.cos(i),
      y-a*h+tail*hem,rail+.056+.027*Math.sin(a*3.35)+ripple*(.28+.72*a)+z)
  }
  const returnNormal:V=[-n[0],0,-n[2]]
  for(let j=0;j<knots.length-1;j++){
    const a=knots[j],d=knots[j+1]
    for(let k=0;k<count;k++){
      const l=k/count,r=(k+1)/count
      const cap=k===0||j===knots.length-2?trim:c
      t.face([pos(l,a),pos(r,a),pos(r,d),pos(l,d)],cap,n)
      t.face([pos(l,d,-.073),pos(r,d,-.073),pos(r,a,-.073),pos(l,a,-.073)],c,returnNormal)
      if(j===0)t.face([pos(l,a),pos(r,a),pos(r,a,-.073),pos(l,a,-.073)],trim,Y)
      if(j===knots.length-2)t.face([pos(l,d),pos(r,d),pos(r,d,-.073),pos(l,d,-.073)],trim,[0,-1,0])
    }
    for(const s of pair){
      const l=(1+s)*.5
      t.face([pos(l,a),pos(l,d),pos(l,d,-.073),pos(l,a,-.073)],trim,[s*u[0],0,s*u[2]])
    }
  }
  const z=rail+.022
  box(soot,x,y+.079,rail,.051,.222,.057)
  box(zinc,x,y+.017,z,w*.926,.046,.052)
  for(const s of pair){
    const a=x+s*w*.318
    box(s===1?brass:seal,a,y-.017,z+.012,.059,.087,.088)
    if(fine)b.bolt(a,y+.003,z+.056,.009)
  }
  if(lod){
    box(tab,x-.043,y-.088,z+.039,.126,.057,.022)
    box(ink,x-.059,y-.083,z+.052,.062,.018,.009)
  }
}

export function drying(b:Bay,order:number,count:number,short=false){
  const {x,w,top,base,t,at,box,fine,lod}=b
  const v=top-.154,z=.201
  const gap=(w-.101)/count
  box(seal,x,v+.022,.056,w-.022,.133,.138)
  t.pipe(bronze,at(x-w*.48,v,z),at(x+w*.48,v,z),.032,fine?12:7)
  for(const s of pair){
    const a=x+s*w*.434
    box(b.coat,a,v,.131,.103,.156,.29)
    if(lod)box(zinc,a,v+.051,.272,.074,.021,.027)
  }
  for(let j=0;j<count;j++){
    const i=j+order
    const a=x+(j-(count-1)*.5)*gap
    const h=v-.186-base-(short?.669:.129)-.073*((order+j*7)%4)
    apron(b,a,v-.162,gap-.061,h,i,z)
  }
  if(short){
    const rest=base+.103
    shelf(b,rest)
    stack(b,x-.121,rest,w*.683,3,order+1)
  }
}

// A rolled bolt runs on a real linen mandrel. Follow its last turn out
// from the core instead of decorating the cloth with concentric circles.
function bolt(b:Bay,x:number,y:number,r:number,index:number){
  const {t,view,at,fine,lod}=b
  const stock=cloth(b,index),c=at(x,y,0)
  // Include the nadir on every circle. Otherwise a ten-sided roll
  // can miss the shelf by 4–5 mm when the display steps down.
  const n=fine?28:lod?20:12
  const f=b.depth-.097
  t.turn(stock,c,[[.022,.036],[.022,r-.012],[.041,r],[f-.018,r],
    [f,r-.014],[f,.029],[.022,.029],[.022,.036]],n,view)
  t.band(tether,c,.016,f+.006,.034,.017,0,n,view)
  if(!lod)return
  const point=(j:number,z:number,offset:number)=>{
    const angle=index*.635+Math.PI*3*j/n
    const rad=.038+(r-.067)*j/n+offset
    return at(x+rad*Math.cos(angle),y+rad*Math.sin(angle),z)
  }
  for(let j=0;j<n;j++)t.face([point(j,f-.001,0),point(j+1,f-.001,0),
    point(j+1,f+.006,.009),point(j,f+.006,.009)],index%3===1?moss:hemp,view[0])
}

export function shelfStock(b:Bay,scheme:'bolts'|'folds'|'robes'|'coffer'){
  const {x,w,base,top,box,lod,fine}=b
  const rest=base+.091,height=top-rest
  const num=scheme==='robes'||scheme==='coffer'?2:3
  const rise=height/num
  for(let j=0;j<num;j++){
    const y=rest+j*rise
    shelf(b,y)
    if(scheme==='bolts'||(scheme==='robes'&&j===1)){
      const count=scheme==='robes'?2:3+j%2
      const r=Math.min(.174,(w-.117)/(2*count))
      for(let k=0;k<count;k++){
        const a=x+(k-(count-1)*.5)*2*r
        bolt(b,a,y+r-.004,r,j*7+k)
      }
      box(b.coat,x,y+.032,b.depth-.068,w-.094,.069,.027)
    }else if(scheme==='coffer'||scheme==='robes'){
      const a=x+(j===0?.037:-.031)
      stack(b,a,y,w*.786,j===0?5:4,j+4)
      if(scheme==='coffer'){
        const end=y+.361
        box(b.accent,x,y+.034,b.depth-.055,w-.036,.143,.06)
        box(zinc,x,end,b.depth-.048,w-.067,.037,.029)
        for(const s of pair){
          const u=x+w*.423*s
          box(seal,u,y+.195,b.depth-.059,.058,.437,.058)
          if(fine)b.bolt(u,end,b.depth-.033,.013)
        }
      }
    }else if(w<1.3)stack(b,x,y,w*.849,j%2?3:4,j+7)
    else{
      const off=j%2?.271:.243
      stack(b,x-w*off,y,w*.412,j===2?2:4,j+2)
      stack(b,x+w*(.479-off),y,w*.411,j===2?4:3,j+3)
    }
    if(lod){
      const a=x-w*.332
      box(soot,a,y-.013,b.depth-.053,.169,.056,.034)
      box(linen,a-.017,y-.009,b.depth-.034,.097,.034,.008)
      if(fine)box(edge,a+.056,y-.009,b.depth-.033,.019,.032,.011)
    }
  }
}
