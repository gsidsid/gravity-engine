import { house } from './houses'
import { lockup } from './layout'
import { clients } from './spectrum'

// A second, single-ink plate in the unused alpha of the RGB cabinet.
// Each image is composed twice, for an eye-level landscape and the
// shorter transit print at the top of the rotated tower display.
type Pen=CanvasRenderingContext2D
type Copy=readonly [title:string,line:string,credit:string]
export const second:readonly Copy[]=[
  ['In the meantime.', 'Continuity of care', 'Marlowe Research'],
  ['48 H', 'M90 CORE EXCHANGE', 'KERN / ROTABLES'],
  ['0.8 lx', 'AX7   LOW LIGHT', 'ORSINI   FIELD SERIES'],
  ['What remains.', 'A study of repair', 'Marlowe Life Sciences'],
  ['K–14', 'SEALED BEARING SET', 'CERTIFIED REBUILD'],
  ['Glass No. 5', 'ALPINE COATING', 'ORSINI   OPTICAL WORKS'],
  ['−3 480 m', 'BELOW THE SHELF', 'PELAGOS   TRANSECT 06'],
  ['Overnight', 'TO HIGH ORBIT', 'BONDED CARGO'],
  ['L4 / L5', 'PARALLAX SURVEY', 'LONG ARC   OBSERVATORY'],
  ['H−18', 'CORONA FORECAST', 'SOLSTICE   EARLY ACCESS'],
  ['By dawn.', 'NIGHT LAB RESULTS', 'LINDEN   WALK IN'],
  ['A longer view.', 'Your family archive', 'Marlowe   Biobank'],
]
const tau=2*Math.PI, ivory='#fff', half='#a6a6a6'
const book='"Times New Roman",Times,"Liberation Serif",serif'
const roman='94px '+book, italic='italic 96px '+book
const code='600 72px "Courier New", monospace'
const lead='800 96px Arial, sans-serif'

function mark(g:Pen,id:number,x:number,y:number,w:number,h:number,tube=false) {
  g.save()
  g.translate(x+w/2,y+h/2)
  for(const st of lockup(id,w,h).dst){
    const p=new Path2D(st.path)
    g.save()
    g.translate(st.x+.5*st.h*st.shear,st.y)
    g.transform(st.w*.01,0,-st.h*.01*st.shear,st.h*.01,0,0)
    g.fillStyle=tube?'#313131':ivory
    g.fill(p,'evenodd')
    if(tube){
      // An engraved gas channel. Keep a dark return between the inner
      // and outer strokes of every letter, including the counters.
      g.lineJoin='round'
      for(const [width,ink] of [[9,'#565656'],[4.3,'#bababa'],[2.3,ivory]] as const){
        g.strokeStyle=ink;g.lineWidth=width;g.stroke(p)
      }
    }
    g.restore()
  }
  g.restore()
}
function type(g:Pen,copy:string,x:number,y:number,w:number,h:number,face:string,ink=ivory,stroke=false) {
  g.save()
  g.font=face;g.textBaseline='alphabetic'
  const m=g.measureText(copy),height=(m.actualBoundingBoxAscent||70)+(m.actualBoundingBoxDescent||0)
  const scale=Math.min(w/(m.actualBoundingBoxRight+m.actualBoundingBoxLeft||m.width),h/height)
  g.translate(x,y+h*.5)
  g.scale(scale,scale)
  const left=m.actualBoundingBoxLeft||0,base=((m.actualBoundingBoxAscent||70)-(m.actualBoundingBoxDescent||0))*.5
  g.fillStyle=stroke?'#a6a6a6':ink
  g.fillText(copy,left,base)
  if(stroke){
    g.strokeStyle=ink;g.lineWidth=2.36;g.lineJoin='round'
    g.strokeText(copy,left,base)
  }
  g.restore()
}

function diagram(g:Pen,row:number,x:number,y:number,r:number){
  const id=clients[row]
  g.save()
  g.translate(x,y);g.scale(r*.01,r*.01)
  g.lineCap='butt'
  const trace=(d:string,k=1,paint=half)=>{
    g.lineWidth=k;g.strokeStyle=paint;g.stroke(new Path2D(d))
  }
  const ring=(a:number,b:number,r:number,pen:number,paint=ivory,start=0,end=tau)=>{
    g.beginPath();g.arc(a,b,r,start,end)
    g.lineWidth=pen;g.strokeStyle=paint;g.stroke()
  }
  const line=(a:number,b:number,c:number,d:number,k=1,paint=half)=>{
    g.beginPath();g.moveTo(a,b);g.lineTo(c,d);g.lineWidth=k;g.strokeStyle=paint;g.stroke()
  }
  const point=(a:number,b:number,k=2)=>{
    g.beginPath();g.arc(a,b,k,0,tau);g.fillStyle=ivory;g.fill()
  }
  if(id===0){
    // Transmitted light of tissue suspended in a microtome. Each
    // commission has its own fold direction and focal depth.
    g.rotate(row===0?-.48:row===3?.68:-1.3)
    for(let i=0;i<34;i++){
      const t=i/33,s=Math.sin(t*3.05)
      g.beginPath()
      g.moveTo(-107+42*t,12-40*s)
      g.bezierCurveTo(-33-50*s,-74+82*t,70-64*t,-116-33*s,91-37*s,-32+80*t)
      g.bezierCurveTo(118-56*s,78+31*t,-3+17*s,81-104*t,-45-16*t,57+5*s)
      g.quadraticCurveTo(-101,75,-107+42*t,12-40*s)
      g.lineWidth=i%9===0?1.62:.71
      g.strokeStyle=i%9===0?ivory:i%3?'#838383':half;g.stroke()
    }
    point(36,8);ring(36,8,9,.89);ring(36,8,17,.61)
  }else if(id===1){
    // Machined seats drawn on the load axis, with exploded locking
    // keys and different inner races for the two stocked components.
    const bore=row===1?27:43
    for(const radius of [bore,bore+5,64,70,86])ring(0,0,radius,radius===64?3:1)
    for(let i=0;i<24;i++){
      g.rotate(tau/24)
      if(!(i%3)){ring(0,78,4,1.6);line(-2,78,2,78,1)}
      if(row===4)ring(0,55,5,2,i%3?half:ivory)
      else trace('M-1 33L6 50L6 61L2 61L1 50L-4 35Z',1.7,i%4?half:ivory)
    }
    trace('M-30 -92H41L89 -44V29 M-89 -38V39L-36 92H27',3)
    trace('M-108 0H-69M69 0H108 M0 -106V-58M0 58V106')
  }else if(id===2){
    g.rotate(row===2?.07:-.51)
    for(const r of [25,37,60,84])ring(0,0,r,r===37?3.2:1.14,r===60?half:ivory)
    for(let i=0;i<12;i++){
      g.rotate(tau/12)
      line(65,0,79,0,i%3?1.1:3,ivory)
      trace('M33 16L43 16L57 -12',1.28)
    }
    trace('M-107 -20H-93V-93H-40M107 20H93V93H40',2,ivory)
    line(-110,2,110,2,.74);line(-86,-4,50,-4,1.18,ivory)
    point(0,0,4.2)
  }else if(id===3){
    // Echo time recorded on a physical sounding plot.
    for(let i=0;i<31;i++){
      const a=i/30
      g.beginPath()
      for(let j=0;j<=57;j++){
        const u=j/57,x=-101+202*u,z=u-.35-a*.28
        const y=-63+128*a+Math.sin(u*19+a*8)*5-48*Math.exp(-z*z*58)*Math.cos(a*4)
        if(j===0)g.moveTo(x,y);else g.lineTo(x,y)
      }
      g.strokeStyle=i%7?'#999':ivory;g.lineWidth=i%7?.88:2.24;g.stroke()
    }
    line(-36,-95,-36,67);line(-36,67,97,67)
    for(let i=0;i<9;i++)line(-46,-86+16*i,-36,-86+16*i)
    point(-36,-38,3.7)
  }else if(id===4){
    trace('M-104 66H-37L29 0H102M-104 0H-33L30 -63H102',6,ivory)
    trace('M-101 31H-40L22 -31H101',3)
    for(const a of [-81,81])for(const b of [-30,0,30])point(a,b)
    trace('M43 34H87V78H43ZM-88 -77H-44V-33H-88Z',2)
    for(let i=0;i<7;i++){
      const q=i*4.8
      line(50+q,45,50+q,69,i%2?1:3)
      line(-79+q,-70,-79+q,-44,i%3?1:3)
    }
  }else if(id===5){
    for(let j=0;j<68;j++){
      const x=Math.sin(31*j+3)*98,y=Math.sin(44.4*j-12)*93
      point(x,y,.5+(j%4)*.23)
    }
    g.rotate(-.45)
    ring(-34,0,49,1.4);ring(42,0,35,2);ring(42,0,66,.91,half,.9,4.1)
    for(const x of [-34,42]){
      point(x,0,4)
      line(x,-66,x,66);line(x-14,0,x+14,0,1.82,ivory)
    }
    trace('M-34 45V74H42V45M-28 69L-34 74L-28 79M36 69L42 74L36 79',1.31,ivory)
  }else if(id===6){
    for(let j=0;j<120;j++){
      g.rotate(tau/120)
      const r=72+28*Math.sin(5*j)**4
      line(55,0,r,0,j%6?.8:2.4,j%3?half:ivory)
    }
    ring(0,0,49,5,ivory,.6,5.4);ring(0,0,52,1.7)
    ring(9,-11,35,1.35,half,3.4,6.1)
  }else{
    for(let i=0;i<37;i++){
      const a=i*5-90
      const dy=7+Math.sin(i*.47)**2*35+Math.sin(i*.159)**8*42
      line(a,-dy,a,dy,i%2?1.4:2.5,i%5?half:ivory)
    }
    trace('M-105 0H-38L-21 -18L7 10L27 -10L39 0H105',2,ivory)
  }
  g.restore()
}

export function secondPlate(g:Pen,row:number) {
  const id=clients[row], b=house(id),[title,line,credit]=second[row]
  // The same house type from the cast letters anchors both plates.
  const face=id===0?(row===11?roman:italic):id===5?roman:id===4?lead:code
  const sub=id===0?roman:code
  function clip(x:number,y:number,w:number,h:number) {
    g.save()
    g.translate(x,y)
    g.beginPath();g.rect(0,0,w,h);g.clip()
  }
  g.fillStyle='#000'
  g.fillRect(0,0,g.canvas.width,256)
  // Full landscape. The illustration changes sides with the message.
  clip(8,8,560,240)
  const left=[0,1,2,5,6,9,10].includes(row)
  const x=left?259:26
  diagram(g,row,left?126:435,117,id===0?111:98)
  mark(g,id,x,24,Math.min(245,116+b.display.length*7),32)
  type(g,title,x-1,75,276,77,face)
  type(g,line,x+1,167,262,20,sub)
  type(g,credit,x+1,204,243,11,sub,half)
  g.restore()

  // The portrait's first 336 pixels are a complete short print.
  g.save();g.translate(584,248);g.rotate(-Math.PI/2)
  clip(0,0,240,944)
  mark(g,id,28,17,184,32)
  diagram(g,row,120,151,84)
  type(g,title,15,253,210,43,face)
  type(g,line,17,306,207,13,sub,half)
  g.save();g.translate(0,878);g.rotate(-Math.PI/2)
  mark(g,id,0,10,515,104,true)
  type(g,line,4,142,488,51,sub)
  type(g,credit,5,207,453,18,sub,half)
  g.restore()
  g.fillStyle=half;g.fillRect(17,900,206,1.8)
  type(g,b.code+'   /   '+String(100+row)+'   /   '+credit,17,911,206,17,code)
  g.restore();g.restore()

  // The two neighbouring slats are a steady gas sign. The front holds
  // the house's proper outlines, its return a narrow service inscription.
  clip(1544,8,496,88)
  mark(g,id,9,5,477,77,true)
  g.restore()
  clip(1544,112,496,88)
  type(g,line,16,10,466,66,id===0?roman:lead,ivory,true)
  g.restore()
}

// The RGB atlas has already been read for illumination. Reuse the row
// canvas. Only this byte plane is added, with no upload or sampler change.
export function expose(g:Pen,row:number,rgb:Uint8ClampedArray) {
  secondPlate(g,row)
  const mask=g.getImageData(0,0,g.canvas.width,256).data
  for(let i=0;i<rgb.length;i+=4)rgb[i+3]=mask[i]
}
