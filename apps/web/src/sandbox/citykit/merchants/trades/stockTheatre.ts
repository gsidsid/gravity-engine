import { metal } from '../../../port/metalwork'
import type { Coating } from '../../../vessel/geometry'
import { type Rig, bronze, ebony, gun, milk, nickel, oak, oil, pair, pearl,
  seal, steel, warm, zinc } from './kit'

const fog=metal.grit(0xb99475),blue=metal.grit(0x617985)
const rust=metal.grit(0x823d29),slate=metal.grit(0x32424d),silk=metal.grit(0x1c2027)
const shale=metal.grit(0x776963),limestone=metal.grit(0x94aaa0)

// A still on the backprojection screen. The cotton field is lit from
// behind. A layered etched view of an intercity crossing replaces the
// vastly brighter bare diffuser. The gantry lights are the only lamps
// on the image. Angles of the stays vary with their true anchor points.
export function matinee(b:Rig,x:number,width:number){
  const {box,plate,ice,dry,fine,t,at,p}=b
  const m=dry?rust:slate,w=width-.226
  plate(oil,x,1.864,.207,width,1.719,.057,.024)
  const begin=t.pos.length/3
  box(ice?blue:fog,x,1.984,.234,w,1.242,.029)
  const {pos,tint}=t.content()
  for(let j=begin;j<pos.length/3;j++){
    const h=Math.max(0,(pos[j*3+1]-1.362)/1.243)
    const v=1-h*h
    for(let k=0;k<3;k++)tint[4*j+k]+=(1-tint[4*j+k])*v*(ice?.68:k===2?.34:.588)
  }
  // The upper edge of each cut dies back into the screen. No free
  // standing triangles, coplanar silhouettes or always-on luminous sky.
  function skyline(c:Coating,z:number,y:number[],u:number){
    const point=(j:number,h:number,d:number)=>at(x+w*u*(j/(y.length-1)-.5),h,d)
    for(let i=1;i<y.length;i++){
      const l=i-1,foot=1.362+u*.017
      t.face([point(l,foot,z),point(i,foot,z),point(i,y[i],z),point(l,y[l],z)],c,[0,0,1])
      t.face([point(l,y[l],z),point(i,y[i],z),point(i,y[i],.242),point(l,y[l],.242)],c,[0,1,0])
    }
  }
  const range=ice?[2.177,2.219,2.12,1.812,1.914,1.779,2.017,2.343,2.089]:
    dry?[2.258,2.352,2.241,1.956,1.899,1.867,1.872,2.176,2.269]:
    [1.843,2.024,2.221,2.106,1.846,1.959,2.124,2.089,2.243]
  skyline(ice?limestone:shale,.251,range,.997)
  skyline(ice?blue:slate,.256,[2.083,2.094,1.813,1.74,1.622,1.656,1.744,1.941],.989)
  const gap=w*.22
  box(silk,x,1.901,.25,w*.971,.071,.023)
  box(m,x,1.947,.254,w*.945,.026,.03)
  for(const s of pair){
    const v=x+s*gap
    const top=s<0?2.414:2.292
    box(silk,v,(top+1.412)*.5,.256,w*.038,top-1.412,.039)
    box(m,v,top-.03,.264,w*.06,.068,.037)
    box(ice?pearl:warm,v,top+.014,.264,.035,.033,.035)
    for(let j=0;j<(fine?3:2);j++){
      const pitch=gap*(.928-j*.299)
      for(const k of pair){
        t.beam(silk,at(v,top-.061-j*.032,.267),at(v+k*pitch,1.944,.262),.012,.012)
      }
    }
    if(fine){
      const d=x+gap*s*.39
      box(silk,d,1.986,.256,.272,.061,.032)
      box(milk,d,1.991,.267,.163,.012,.019)
    }
  }
  skyline(silk,.284,[1.754,1.681,1.534,1.527,1.43,1.619,1.759,1.714],.984)
  // A top masking strip is screwed into the two guide stiles.
  for(const s of pair)box(gun,x+s*(w*.5+.013),1.977,.246,.044,1.39,.079)
  box(ebony,x,2.635,.251,w+.087,.079,.058)
  if(fine)for(let j=0;j<3;j++){
    const a=x+(.11+j*.104)*w*p.hand
    box(ice?milk:warm,a,1.918,.259,.024,.013,.021)
  }
}

// Access drawers for the lamp and shutter mechanism. Leave one carrier
// partly withdrawn, with the spare gate located in its recess.
export function cabinet(b:Rig,x:number,w:number){
  const {box,ice,fine}=b
  const pitch=(w+.15)/3
  const u=x-pitch,v=x+pitch
  box(ebony,x,.9,.733,w+.269,.557,.033)
  box(oak,u,.907,.756,pitch-.018,.48,.043)
  box(nickel,u,.984,.785,pitch*.291,.035,.051)
  box(steel,v,.904,.751,pitch-.016,.493,.038)
  box(seal,v,.853,.765,pitch*.852,.199,.047)
  for(const s of pair)box(zinc,v,.846+.059*s,.793,pitch*.768,.024,.028)
  box(gun,x,.902,.756,pitch-.027,.509,.038)
  box(ice?zinc:bronze,x,.786,.778,pitch-.084,.126,.087)
  box(ebony,x,.797,.82,pitch*.251,.044,.027)
  if(fine){
    box(steel,x,1.039,.779,pitch-.273,.049,.041)
    box(nickel,x,1.006,.792,.223,.093,.039)
    for(const s of pair){
      b.bolt(v+s*pitch*.416,1.026,.77,.021)
      b.bolt(u+s*pitch*.432,.748,.7775,.017)
    }
  }
}
