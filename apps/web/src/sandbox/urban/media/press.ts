import { contactPrint, counterRoll } from '../../citykit/letterpress/counterRoll'
import { clients } from '../../citykit/companies/spectrum'
import { expose } from '../../citykit/companies/cycles'
import type { PortTheme } from '../../berths/reserve'
import { posterHeight, posterWidth } from '../../citykit/companies/aperture'
import { house } from '../../citykit/companies/houses'
import { figure } from '../../citykit/companies/illustrations'
import { hex, lockup, type Stamp, word } from '../../citykit/companies/layout'

// The six airborne products alternate between the same three licensees.
// Other walls sell the survey launches, freight links and local services.
export const art = clients
const editions = [
  ['Long after.', 'Continuing care'],
  ['M90', 'ORBITAL REFIT'],
  ['AX7', 'NIGHT OPTICS'],
  ['One more morning.', 'Life sciences'],
  ['Back in orbit.', 'PARTS EXCHANGE'],
  ['First light.', 'OPTICAL SYSTEMS'],
  ['Below the ice.', 'DEEP SOUNDING'],
  ['Next transfer', 'ORBITAL FREIGHT'],
  ['A ninth horizon.', 'DEEP SKY SURVEY'],
  ['Watch the sun.', 'SOLAR OBSERVATORY'],
  ['Night clinic', 'OPEN ALL HOURS'],
  ['In your own time.', 'Regenerative care'],
] as const

// The projector and its concessions share the same pair of spot inks.
// Keep some local colour in the reflective stock on different worlds.
export function ink(theme:PortTheme,row:number) {
  const b=house(art[row])
  const stock=theme==='badlands'?'#fcb572':theme==='ice'?'#accfe5':'#83cfbb'
  const mix=(x:number,y:number)=>{
    const channel=(i:number)=>Math.round(.75*((x>>>i)&255)+.25*((y>>>i)&255))
    return '#'+((channel(16)<<16)|(channel(8)<<8)|channel(0)).toString(16).padStart(6,'0')
  }
  return {dark:b.near,white:b.light,cool:mix(hex(b.light),hex(stock)),warm:b.accent}
}

type Brush=CanvasRenderingContext2D
const book='"Times New Roman", Times, "Liberation Serif", serif'
const lead='italic 96px '+book
const roman='96px '+book
const mono='600 80px "Courier New", monospace'
const sans='700 96px Arial, sans-serif'

function text(g:Brush,words:string,x:number,base:number,w:number,h:number,color:string,face:string,trap=0) {
  g.save()
  g.font=face
  g.textBaseline='alphabetic'
  const m=g.measureText(words)
  const top=m.actualBoundingBoxAscent||68
  const width=m.actualBoundingBoxRight+m.actualBoundingBoxLeft||m.width
  // Preserve the face's proportions on both WebKit and Chromium.
  const k=Math.min(w/Math.max(1,width),h/top)
  g.translate(x,base)
  g.scale(k,k)
  g.fillStyle=color
  if(trap){
    // Ink spread on translucent stock. Preserve the hairlines when a
    // 240-texel tall imprint passes through a magnifying cabinet face.
    g.lineWidth=trap/k
    g.lineJoin='round'
    g.strokeStyle=color
    g.strokeText(words,m.actualBoundingBoxLeft||0,0)
  }
  g.fillText(words,m.actualBoundingBoxLeft||0,0)
  g.restore()
}

function marks(g:Brush,dst:Stamp[],cx:number,cy:number,mono?:string) {
  for(const {path,x,y,w,h,rgb,shear} of dst){
    g.save()
    g.translate(cx+x+.5*h*shear,cy+y)
    g.transform(w*.01,0,-shear*h*.01,h*.01,0,0)
    g.fillStyle=mono??'#'+rgb.toString(16).padStart(6,'0')
    const glyph=new Path2D(path)
    g.fill(glyph,'evenodd')
    if(mono){
      g.strokeStyle=mono
      g.lineWidth=2.46
      g.lineJoin='round'
      g.stroke(glyph)
    }
    g.restore()
  }
}
function signature(g:Brush,id:number,x:number,y:number,w:number,h:number,mono?:string){
  marks(g,lockup(id,w,h).dst,x+.5*w,y+.5*h,mono)
}

function shade(g:Brush,row:number,w:number,h:number,x:number,y:number) {
  const b=house(art[row])
  const fill=g.createRadialGradient(x,y,0,x,y,.91*Math.max(w,h))
  const narrow=row===3&&w<h
  // The marquee is backlit. Reserve headroom for the paper so that
  // glare doesn't erase the pale ink. The narrow cabinet also has
  // two downlights, and uses the darker unbleached sheet.
  fill.addColorStop(0,narrow?'#c4a799':row===3?'#d0b3a3':b.far)
  fill.addColorStop(.8,narrow?'#a78479':row===3?'#bc9484':b.near)
  fill.addColorStop(1,narrow?'#9e7a70':row===3?'#ac7972':b.near)
  g.fillStyle=fill
  g.fillRect(0,0,w,h)
}

// The folded membrane uses six overlapping screens. Limit the transfer
// of each pass and finish the dark stock before setting the type. This
// preserves the fine filaments beneath bloom on a wet or snowy street.
function engraving(g:Brush,row:number,x:number,y:number,zoom:number,w:number,h:number){
  g.save()
  if(row!==3)g.globalAlpha=.54
  figure(g,row,0,x,y,zoom)
  if(row!==3){
    g.globalAlpha=1
    g.globalCompositeOperation='multiply'
    g.fillStyle='#d4c0bb'
    g.fillRect(0,0,w,h)
  }
  g.restore()
}

function serial(g:Brush,row:number,x:number,y:number,w:number,h:number){
  const id=art[row],b=house(id)
  const dst:Stamp[]=[]
  word(dst,{...b,type:'engineering',stem:id===1?21:15,width:id===1?1.01:1.22},
    editions[row][0],x+w*.5,y+h*.5,w,h,hex(id===1?b.accent:b.light),id===2?.15:0,5)
  marks(g,dst,0,0)
}

function panorama(g:Brush,row:number) {
  const id=art[row],b=house(id),[title,line]=editions[row]
  const colour=row===3?'#301419':b.light
  shade(g,row,560,240,row===11?118:415,98)
  if(id===0){
    // Full bleed tissue engravings with an intentionally quiet imprint.
    const left=row===11
    const x=left?267:29
    engraving(g,row,left?104:row===3?440:449,row===3?138:116,row===3?1.12:1.15,560,240)
    if(!row){
      const dst:Stamp[]=[]
      word(dst,b,title,0,0,290,63,hex(colour),.15,4)
      marks(g,dst,170,104)
    }else if(row===3){
      text(g,'One more',x,88,229,45,colour,roman,1.18)
      text(g,'morning.',x+33,142,238,44,colour,lead,1.23)
    }else{
      text(g,title,x,116,271,46,colour,lead)
    }
    signature(g,id,x,181,143,34,row===3?colour:undefined)
    return
  }

  if(row===1||row===2){
    figure(g,row,id,417,123,row===1?1.14:1.05)
    signature(g,id,29,24,row===1?129:173,30)
    serial(g,row,22,72,265,87)
    text(g,line,30,198,228,17,row===1?b.light:b.accent,mono)
    g.fillStyle=b.accent
    if(row===1)for(let i=0;i<8;i++)g.fillRect(246+5*i,181,3,i<4?17:10)
    else {
      g.fillRect(29,214,243,1.3)
      g.fillRect(207,210,1.3,9)
    }
    return
  }
  if(row===4){
    figure(g,row,id,125,116,1.15)
    signature(g,id,292,34,128,29)
    text(g,'Back in',289,117,236,39,b.light,sans)
    text(g,'orbit.',289,164,235,39,b.light,sans)
    text(g,line,293,204,216,14,b.accent,mono)
    return
  }
  if(row===5){
    figure(g,row,id,433,122,1.19)
    text(g,title,26,102,256,51,b.light,lead)
    text(g,line,28,135,245,13,b.accent,mono)
    signature(g,id,30,182,180,32)
    return
  }
  if(id===4){
    figure(g,row,id,126,129,.98)
    signature(g,id,246,27,251,34)
    text(g,'NEXT',248,121,221,42,b.accent,sans)
    text(g,'TRANSFER',248,165,283,42,b.light,sans)
    text(g,line,249,207,239,13,b.light,mono)
    return
  }
  if(id===7){
    figure(g,row,id,423,126,1.1)
    signature(g,id,29,30,157,29)
    text(g,title,28,136,260,43,b.light,sans)
    g.fillStyle=b.accent
    g.fillRect(30,164,21,21)
    text(g,line,66,182,203,16,b.accent,sans)
    return
  }
  // Bathymetric survey, deep field and eclipse campaigns.
  const east=id===5,x=east?267:29
  figure(g,row,id,east?103:428,id===6?129:115,id===6?1.38:1.13)
  signature(g,id,x,25,202,32)
  text(g,title,x,137,263,45,b.light,id===3?sans:id===5?roman:lead)
  text(g,line,x,204,252,13,b.accent,mono)
}

function portrait(g:Brush,row:number) {
  const id=art[row],b=house(id),[title,line]=editions[row]
  const fg=row===3?'#281317':b.light
  const marker=row===3?'#843a30':b.accent
  const face=id===0?lead:id===5||id===6?roman:sans
  shade(g,row,240,944,120,132)
  // The first 336 texels must tell the full story on the short transit
  // cases. The long return is visible only on a tower.
  if(id===0)engraving(g,row,120,row===3?142:158,row===3?.82:.87,240,944)
  else figure(g,row,id,120,158,.84)
  signature(g,id,28,21,184,32,row===3?fg:undefined)
  if(row===1||row===2)serial(g,row,29,261,182,54)
  else if(row===3){
    text(g,'One more',30,260,165,29,fg,roman,1.19)
    text(g,'morning.',57,298,158,29,fg,lead,1.26)
  }else text(g,title,17,302,206,34,fg,face)
  g.save()
  g.translate(120,627)
  g.rotate(-Math.PI/2)
  if(id===0){
    text(g,title,-252,25,504,90,fg,lead,row===3?1.44:0)
    signature(g,id,-250,55,191,43,row===3?fg:undefined)
  }else{
    signature(g,id,-254,-66,508,131)
    g.fillStyle=marker
    g.fillRect(-250,86,499,2.3)
    g.fillRect(-250,79,113,7.1)
  }
  g.restore()
  text(g,line,19,919,202,15,marker,id===0?roman:mono)
}

function clip(g:Brush,w:number,h:number) {
  g.beginPath()
  g.rect(0,0,w,h)
  g.clip()
}

// Canvas is one row tall. Read back after each row to avoid an end-of-
// loading burst of deferred canvas draws. Leave quiet edges around the
// glass, its rotated return, both concession plates and the light probes.
export function* printPosters(theme:PortTheme){
  const canvas=document.createElement('canvas')
  const width=canvas.width=posterWidth,height=posterHeight
  canvas.height=256
  const g=canvas.getContext('2d',{alpha:false,willReadFrequently:true})!
  const data=new Uint8Array(width*height*4)
  for(const [row,id] of art.entries()){
    const {dark,cool,warm,white}=ink(theme,row)
    g.fillStyle=dark
    g.fillRect(0,0,width,256)
    g.save()
    g.translate(8,8)
    clip(g,560,240)
    panorama(g,row)
    g.restore()
    g.save()
    g.translate(584,248)
    g.rotate(-Math.PI/2)
    clip(g,240,944)
    portrait(g,row)
    g.restore()
    signature(g,id,1553,13,477,77)
    const line=editions[row][1]
    text(g,line,1557,175,469,52,id===0?white:cool,id===0?roman:sans)
    g.fillStyle=cool
    g.fillRect(1544,210,244,40)
    g.fillStyle=warm
    g.fillRect(1796,210,244,40)
    counterRoll(g,theme,row,false,white,cool)
    const primary=g.getImageData(0,0,width,256).data
    yield
    expose(g,row,primary,theme)
    data.set(primary,row*width*256*4)
    yield
  }
  yield* contactPrint(g,theme,data,width)
  return {width,height,data}
}
