// Master illustrations for the six supplied products. Keep the critical
// contours inside a 200 px square, including on the narrow lift housings.
import type {PortTheme} from '../../berths/reserve'

export type Ink = { dark: string; cool: string; warm: string; white: string }
type Brush=CanvasRenderingContext2D
type Paint=string|CanvasGradient

function path(g:Brush,paint:Paint,shape:string,stroke=0){
  const p=new Path2D(shape)
  if(stroke) {
    g.strokeStyle=paint
    g.lineWidth=stroke
    g.stroke(p)
  } else {
    g.fillStyle=paint
    g.fill(p)
  }
}
function cut(g:Brush,c:Paint,x:number,y:number,w:number,h:number,k:number){
  g.fillStyle=c
  g.beginPath()
  g.moveTo(x+k,y)
  g.lineTo(x+w-k,y)
  g.lineTo(x+w,y+k)
  g.lineTo(x+w,y+h-k)
  g.lineTo(x+w-k,y+h)
  g.lineTo(x+k,y+h)
  g.lineTo(x,y+h-k)
  g.lineTo(x,y+k)
  g.closePath()
  g.fill()
}
function polished(g:Brush,p:Ink,a:number,b:number){
  const foil=g.createLinearGradient(a,0,b,0)
  for(const [q,c] of [[0,p.dark],[.085,p.cool],[.29,p.white],[.34,p.cool],[.7,p.cool],
    [.77,p.dark],[.95,p.dark],[1,p.cool]] as const)foil.addColorStop(q,c)
  return foil
}
function reagent(g:Brush,p:Ink,x:number,y:number,size:number){
  const {dark,cool,white,warm}=p
  g.save()
  g.translate(x,y)
  g.scale(size,size)
  path(g,dark,'M-19 -72H19V-43L39 -23V77L30 86H-30L-39 77V-23L-19 -43Z')
  path(g,polished(g,p,-39,39),'M-16 -69H16V-41L35 -22V76L29 82H-29L-35 76V-22L-16 -41Z')
  path(g,dark,'M-13 -54H9V-39L29 -19V-1H-28V-23L-13 -38Z')
  cut(g,white,-24,-78,48,22,4)
  cut(g,warm,-24,-60,48,8,2)
  g.fillStyle=dark
  for(let i=0;i<8;i++)g.fillRect(-21+i*5.3,-75,1.8,12)
  cut(g,dark,-36,3,72,55,3)
  cut(g,cool,-36,7,63,46,2)
  cut(g,warm,-36,55,72,5,1)
  path(g,dark,'M-9 13H2V24H14V35H2V46H-9V35H-21V24H-9Z')
  g.fillStyle=white
  for(let i=0;i<6;i++)g.fillRect(17,-28+i*4.6,i%3?7:12,1.4)
  path(g,white,'M-25 -23L-14 -34V-11L-24 -1ZM-29 65H-21V76H-29Z')
  path(g,white,'M-34 -24L-16 -42M35 5V48',1.65)
  g.restore()
}
function card(g:Brush,p:Ink){
  const {dark,cool,white,warm}=p
  path(g,dark,'M-56 -83L-43 -96H52L68 -78V80L50 95H-37L-56 79Z')
  cut(g,white,-54,-93,104,182,9)
  cut(g,cool,-49,-89,94,171,5)
  path(g,dark,'M-27 -29H20L34 -15V29L18 45H-28L-41 32V-15Z')
  path(g,white,'M-12 -18H5V-3H20V14H5V30H-12V14H-28V-3H-12Z')
  cut(g,warm,-54,-72,104,29,2)
  cut(g,dark,-54,52,104,26,2)
  for(let j=0;j<13;j++){
    g.fillStyle=white
    g.fillRect(-43+j*6.37,56,j%3?2.6:4.2,j%4?16:12)
    g.fillStyle=dark
    g.fillRect(-43+j*6.37,-84,3.14,6.9)
  }
  g.fillStyle=dark
  g.fillRect(-13,-61,47,5.1)
  for(let j=0;j<3;j++)g.fillRect(-44+j*9,-65,5.7,13)
  path(g,cool,'M50 -85L60 -75V73L50 83Z')
  path(g,white,'M56 -18V48',2.1)
}
function clinical(g:Brush,p:Ink,theme:PortTheme){
  g.save()
  if(theme==='ice'){
    g.rotate(.166)
    cut(g,p.dark,-71,-72,140,163,13)
    for(const j of [-1,1])cut(g,p.cool,49*j-8,-69,16,154,4)
    reagent(g,p,0,-11,1.09)
    cut(g,p.white,-67,-105,134,21,5)
    cut(g,p.warm,-65,75,130,15,4)
  } else if(theme==='alpine'){
    g.rotate(-.15)
    reagent(g,p,34,-16,.93)
    reagent(g,p,-34,9,1.03)
  } else {
    g.save()
    g.translate(-42,0)
    g.rotate(-.17)
    g.scale(.78,.81)
    card(g,p)
    g.restore()
    reagent(g,p,43,-6,.99)
    for(let j=0;j<3;j++)cut(g,p.warm,5,-44+8*j,79,4,1)
  }
  g.restore()
}
function pharma(g:Brush,p:Ink,theme:PortTheme){
  g.save()
  if(theme==='badlands'){
    g.save()
    g.translate(-45,-9)
    g.rotate(-.26)
    g.scale(.74,.84)
    card(g,p)
    g.restore()
    g.translate(26,7)
    g.rotate(.09)
  } else if(theme==='alpine'){
    reagent(g,p,54,-19,.99)
    g.translate(-30,3)
    g.rotate(-.17)
  } else {
    g.rotate(.176)
    cut(g,p.warm,-74,-86,148,173,12)
    cut(g,p.dark,-72,-72,144,144,9)
  }
  card(g,p)
  g.restore()
}

function rotor(g:Brush,p:Ink) {
  const {dark,cool,warm,white}=p
  const ring=(r:number,c:string)=>{
    g.fillStyle=c; g.beginPath();g.arc(0,0,r,0,Math.PI*2);g.fill()
  }
  ring(77,white)
  ring(73,dark)
  ring(70,cool)
  ring(66,dark)
  for(let i=0;i<17;i++){
    path(g,i%5?cool:white,'M13 -6L58 -29L66 -11L18 3Z')
    g.rotate(2*Math.PI/17)
  }
  ring(22,warm)
  ring(18,dark)
  ring(8,white)
}
function section(g:Brush,p:Ink,theme:PortTheme,part:boolean){
  const {dark,cool,white,warm}=p
  g.save()
  g.rotate(part?.229:-.417)
  const paint=polished(g,p,-72,79)
  if(!part){
    path(g,dark,'M-69 -57L14 -57L59 -27L98 -49V52L59 29L13 60H-69Z')
    path(g,paint,'M0 -57H22L58 -29L93 -48V49L58 29L22 56H0Z')
    path(g,dark,'M17 -49L49 -22V21L17 45Z')
    for(let i=0;i<5;i++)cut(g,i===2?warm:white,-41+i*13,-51,6,99,2)
    cut(g,warm,89,-49,9,99,3)
  } else {
    cut(g,dark,-53,-72,122,143,14)
    for(let i=0;i<6;i++)cut(g,i%3?cool:warm,-41+i*19,-71,11,142,3)
    for(const y of [-63,21])cut(g,white,-41,y,116,12,4)
  }
  if(theme==='ice'){
    cut(g,white,-65,-73,99,18,6)
    cut(g,cool,-65,54,99,18,6)
  } else if(theme==='badlands'){
    for(let j=0;j<6;j++)cut(g,warm,-63+j*16,-73,11,23,3)
  } else path(g,warm,'M-57 -47V-63L-45 -75H15L30 -60V-44',4.2)
  g.translate(part?-15:-57,0)
  g.scale(part?.94:.52,part?1.03:.82)
  rotor(g,p)
  g.restore()
}
function drive(g:Brush,p:Ink,theme:PortTheme){section(g,p,theme,false)}
function parts(g:Brush,p:Ink,theme:PortTheme){section(g,p,theme,true)}

function closed(g:Brush,p:Ink,theme:PortTheme,vault:boolean){
  const {dark,cool,warm,white}=p
  const w=vault?57:86,h=vault?87:55
  g.save()
  g.transform(.904,-.19,.026,.952,-6,3)
  const lip=theme==='badlands'?warm:theme==='ice'?white:cool
  cut(g,dark,-w,-h,w*2+18,h*2,11)
  cut(g,lip,-w,-h,2*w,2*h,11)
  cut(g,dark,-w+6,-h+6,2*w-12,2*h-12,7)
  cut(g,polished(g,p,-w,w),-w+3,-h+4,w*2-6,21,5)
  cut(g,warm,-w+3,-h+25,w*2-6,5,1)
  for(const d of [-1,1]){
    const x=d*(w-19)
    cut(g,lip,x-6,-h+1,12,h*2-2,3)
    cut(g,white,x-11,-h+19,22,28,3)
    cut(g,dark,x-8,-h+24,16,19,2)
    cut(g,warm,x-6,-h+27,12,5,1)
    if(vault)cut(g,white,x-5,-15,10,38,3)
  }
  cut(g,cool,-28,2,56,41,6)
  cut(g,dark,-25,5,50,35,2)
  path(g,white,'M-16 21V12L-12 9H-4L0 12V21',3.2)
  cut(g,warm,-20,19,24,17,3)
  for(let j=0;j<4;j++)cut(g,white,6+j*4.1,9,2,j===1?18:25,.5)
  for(let j=0;j<4;j++)cut(g,lip,w+3,-h+19+j*(h*.38),13,5.2,1.17)
  if(vault)for(let j=0;j<3;j++)cut(g,cool,-24,49+j*7.11,48,3,1)
  g.restore()
}
function bonded(g:Brush,p:Ink,theme:PortTheme){closed(g,p,theme,false)}
function vault(g:Brush,p:Ink,theme:PortTheme){closed(g,p,theme,true)}

export const commissions=[clinical,drive,bonded,pharma,parts,vault]
