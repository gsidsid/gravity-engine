import type { Scene } from '@babylonjs/core/scene'
import { add, mul, cross, unit, type V, type Shell, X,Y } from '../vessel/geometry'
import { inkGLSL } from '../light/ink'
import { inkTextures, Marking } from '../light/marks'

// Units for the line shop are 512 x 128. One cell has a four-texel quiet
// margin in the sampling transform. The same graphics go on cast plates,
// under glass and on illuminated overhead directional signs.
export const label={
  interlock:0, release:1, isolation:2, lift:3, regulator:4,
  warning:5, identity:6, pressure:7, stairs:8, baggage:9, transit:10,
  wayOut:11, door:12, pull:13, return:14, cargo:15,
} as const

/** The reader of the plates. Fittings also carry signs of their own, whose
 * names it must not share. */
export const legendGLSL=
  'uniform highp sampler2D legendMap;uniform sampler2D legendFar;'+
  inkGLSL.replace(/\bink(?=[A-Z])/g,'legend')

/** Every plate is kept as outlines, its backing included. */
export function plates(scene:Scene,station:string){
  const c=document.createElement('canvas')
  c.width=2048;c.height=2048
  const warm='#f8ac3e', ink='#10191c',stripe='#f1592e',paper='#eeeadd',ice='#96edf4'
  const bare=c.getContext('2d',{willReadFrequently:true})!
  bare.scale(2,2)
  const marking=new Marking(bare,[0,0,1024,1024],[
    warm,ink,stripe,paper,ice,
    '#343c3e','#1c2020','#c4c5b9','#b2bbbc','#415050','#293438','#c6d6cd','#182227','#759293','#13463f','#182827',
  ],4,true)
  marking.zone([0,0,1024,1024])
  bare.setTransform(1,0,0,1,0,0)
  const g=marking.ctx
  g.scale(2,2)
  const fill=(col:string,x:number,y:number,w:number,h:number)=>{
    g.fillStyle=col;g.fillRect(x,y,w,h)
  }
  function type(text:string,x:number,y:number,w:number,h:number,tone=paper,weight=700){
    g.save()
    g.font=weight+' 72px Arial, sans-serif'
    g.fillStyle=tone;g.textBaseline='alphabetic'
    const px=g.measureText(text)
    g.translate(x,y)
    g.scale(w/px.width,h/Math.max(1,px.actualBoundingBoxAscent))
    g.fillText(text,0,0)
    g.restore()
  }
  function path(tone:string,points:number[]){
    g.fillStyle=tone;g.beginPath()
    for(let i=0;i<points.length;i+=2)g[i?'lineTo':'moveTo'](points[i],points[i+1])
    g.closePath();g.fill()
  }
  function arrow(x:number,y:number,color:string,reverse=false){
    g.save();g.translate(x,y);if(reverse)g.scale(-1,1)
    fill(color,0,-8,58,16)
    path(color,[26,-26,51,0,72,0,47,-26]);path(color,[26,26,51,0,72,0,47,26])
    g.restore()
  }
  function draw(n:number,bg:string,paint:()=>void){
    g.save();g.translate(512*(n%2),128*Math.floor(n/2))
    fill(bg,0,0,512,128)
    g.beginPath();g.rect(6,6,500,116);g.clip()
    paint()
    g.restore()
  }
  draw(label.interlock,ink,()=>{
    fill(warm,13,11,486,39);type('INTERLOCK',27,42,133,23,ink,900)
    type('HYDRAULIC   /   28 MPa',274,39,208,16,ink)
    type('ISOLATE BEFORE REMOVING COVER',18,87,467,24)
    type('BLEED STORED PRESSURE AT MANIFOLD B',18,111,377,13,paper,500)
  })
  draw(label.release,'#343c3e',()=>{
    arrow(401,48,warm)
    type('MANUAL RELEASE',20,70,339,39)
    fill('#1c2020',16,84,475,30)
    type('PULL TO UNLOCK',24,106,173,14,ice)
    for(let i=0;i<8;i++)path(warm,[255+29*i,90,270+29*i,90,257+29*i,110,242+29*i,110])
  })
  draw(label.isolation,'#c4c5b9',()=>{
    type('FLIGHT SYSTEMS',17,35,171,16,ink)
    type('MECHANICAL ISOLATOR',17,73,331,26,ink,900)
    fill(ink,16,83,478,2)
    type('NOM. 24.0 V',18,109,103,12,ink)
    type('ASSEMBLY   81B-05',161,109,166,12,ink)
    for(let i=0;i<27;i++){
      fill(ink,368+4.6*i,17,(i*7)%5<3?1.7:3.3,52)
    }
    type('AG 000835',372,108,117,15,ink)
  })
  draw(label.lift,ink,()=>{
    type('CREW LIFT',23,91,330,62,ice,900);arrow(408,63,ice)
    fill(ice,378,19,2,84)
  })
  draw(label.regulator,ink,()=>{
    type('REGULATED',19,39,132,16,'#b2bbbc')
    type('12.6',17,103,133,48,ice)
    type('bar',162,102,59,21,paper,500)
    for(let i=0;i<29;i++)fill(i<20?ice:i<25?'#415050':stripe,249+i*8.5,53,5,i%5?41:51)
    type('SUPPLY',248,39,86,16);type('A',465,41,21,20)
  })
  draw(label.warning,warm,()=>{
    path(ink,[18,108,65,15,81,15,34,108]);path(ink,[111,108,65,15,81,15,127,108])
    fill(ink,24,99,98,9)
    fill(ink,69,55,9,26);fill(ink,69,86,9,8)
    type('KEEP CLEAR',145,77,332,50,ink,900)
    type('DOOR UNDER AUTOMATIC CONTROL',146,104,330,13,ink,500)
  })
  draw(label.identity,'#293438',()=>{
    // Three joining trajectories are the insignia of the arrival concourse.
    for(let i=0;i<3;i++)path(i===0?warm:paper,[24+i*28,106,68+i*28,23,88+i*28,23,44+i*28,106])
    type(station,168,80,309,52)
    type('TERMINAL    /    AIRSIDE',169,104,245,13,'#c6d6cd')
  })
  draw(label.pressure,'#182227',()=>{
    fill(stripe,10,13,116,102)
    type('P',41,94,53,60)
    type('PRESSURE DOOR',149,66,332,35)
    type('WAIT FOR GREEN',150,100,231,18,warm)
    for(let j=0;j<3;j++)fill('#759293',413+j*25,83,13,17)
  })
  const directions=[
    ['STAIR  02','OPERATIONS',true],['LUGGAGE','COLLECTION',false],
    ['TRANSIT','LOWER LEVEL',false],['EXIT','PUBLIC HALL',true],
    ['AIR LOCK','AUTHORISED CREW',true],['PULL','MANUAL OVERRIDE',false],
    ['RETURN','COOLANT  B',true],['FREIGHT','RAIL TRANSFER',false],
  ] as const
  directions.forEach(([to,via,reverse],i)=>draw(8+i,i===3?'#13463f':'#182827',()=>{
    const x=reverse?136:26
    type(to,x,74,337,46)
    type(via,x,106,237,15,i===3?paper:ice)
    arrow(reverse?104:410,62,i===3?paper:ice,reverse)
  }))
  const plate=inkTextures(scene,marking)
  plate.small.name='Airside • engraved safety and wayfinding plates'
  return plate
}

/** Markings are printed on a surveyed front face. No z-offset material or
 * stencil that floats clear of its host when viewed along the wall. */
export function legend(g:Shell,id:number,c:V,w:number,h:number,glow=0,x:V=X,y:V=Y) {
  const out=unit(cross(x,y))
  const at=g.pos.length/3
  for(const [u,v] of [[0,0],[1,0],[1,1],[0,1]]){
    const p=add(c,add(mul(x,(u-.5)*w),mul(y,(.5-v)*h)))
    g.vertex(p,out,[0xffffff,glow,80+id],(.12+.76*u)*.25,(.12+.76*v)*.125)
  }
  g.idx.push(at,at+1,at+2,at,at+2,at+3)
}
