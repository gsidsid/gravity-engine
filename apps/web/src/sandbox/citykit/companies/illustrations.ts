import {house} from './houses.ts'

type Ink=CanvasRenderingContext2D
type Paint=string|CanvasGradient
const tau=Math.PI*2
function seed(index:number) {
  let state=(734712+index*575327)|0
  return ()=>{
    state=(Math.imul(1664525,state)+1013904223)|0
    return (state>>>0)/4294967296
  }
}
function path(g:Ink,d:string,paint:Paint,line=0){
  const p=new Path2D(d)
  if(line){
    g.lineWidth=line
    g.strokeStyle=paint
    g.stroke(p)
  }else{
    g.fillStyle=paint
    g.fill(p)
  }
}
function ring(g:Ink,x:number,y:number,r:number,paint:Paint,width=0){
  g.beginPath()
  g.arc(x,y,r,0,tau)
  if(width){
    g.strokeStyle=paint
    g.lineWidth=width
    g.stroke()
  }else{
    g.fillStyle=paint
    g.fill()
  }
}
function tint(g:Ink,x:number,y:number,r:number,colour:string,opacity:number){
  const wash=g.createRadialGradient(x,y,0,x,y,r)
  wash.addColorStop(0,colour)
  wash.addColorStop(.34,colour+'73')
  wash.addColorStop(1,colour+'00')
  g.save()
  g.globalAlpha*=opacity
  g.fillStyle=wash
  g.fillRect(x-r,y-r,2*r,2*r)
  g.restore()
}

// Three lithographs on the thin/translucent boundary between cells.
// Lines follow the entire membrane. Keep the offset curvature of each
// shell: a regular circle copied at different sizes loses the fold.
function tissue(g:Ink,index:number) {
  const sample=seed(index)
  const layers=index===0?6:index===3?8:5
  const paper=index===3
  const vein=paper?'#643b38':'#fce8ca'
  const ink=paper?'#763732':'#df9984'
  g.globalCompositeOperation=paper?'multiply':'screen'
  tint(g,6,14,140,ink,.48)
  for(let j=0;j<layers;j++){
    g.save()
    const a=tau*(j/layers)+.48*sample()
    const v=index===11?1.86:.69
    g.rotate(index===3?a*.27-.51:a*v)
    const length=71+52*sample()
    const edge=(index===11?38:17)+28*sample()
    const shoulder=(index===3?48:24)+sample()*30
    const off=index===0?9:index===3?32:-7
    g.translate(j%2?off:-off,23)
    const wash=g.createLinearGradient(0,12,0,-length)
    wash.addColorStop(.02,vein+'12')
    wash.addColorStop(.44,ink+'45')
    wash.addColorStop(1,vein+'06')
    g.beginPath()
    g.moveTo(1,46)
    g.bezierCurveTo(-edge*.87,11,-shoulder,-length*.73,6,-length)
    g.bezierCurveTo(edge+23,-length+16,edge,-length*.29,1,46)
    g.closePath()
    g.fillStyle=wash
    g.fill()
    g.lineWidth=.72
    g.strokeStyle=vein+'bc'
    g.stroke()
    for(let k=0;k<25;k++){
      const t=k/24
      g.beginPath()
      g.moveTo(1,46)
      g.bezierCurveTo(-edge*.87+t*(edge*1.87),11-35*t,-shoulder+t*(edge+23+shoulder),-length*(.73+t*.19),6,-length)
      g.lineWidth=k%7?.37:.67
      g.strokeStyle=k%4?ink+'67':vein+'bb'
      g.stroke()
    }
    for(let i=0;i<19;i++){
      const t=sample()
      ring(g,6+Math.sin(t*4.13+.4*j)*t*edge*.73,-length+t*(length+44),.2+.84*sample(),vein+'b4')
    }
    g.restore()
  }
  tint(g,0,44,57,vein,.41)
}
function drive(g:Ink){
  // Sectional drawing of the same cartridge suspended over the refit works.
  const steel=g.createLinearGradient(-89,0,89,0)
  for(const [stop,c] of ['#332a21','#ab9070','#56493a','#272729','#ba9a68','#3b3630'].entries())steel.addColorStop(stop/5,c)
  g.rotate(-.42)
  g.scale(1,.52)
  g.fillStyle=steel
  g.fillRect(-34,-111,68,204)
  for(let i=0;i<9;i++)ring(g,0,79-19*i,34,'#edaa4b',6)
  for(const [y,r,h] of [[144,76,21],[105,89,14],[78,69,14],[-55,63,10],[-95,86,27],[-134,79,13]]){
    g.fillStyle=steel
    g.fillRect(-r,y,r*2,h)
    g.beginPath()
    g.arc(0,y+h,r,0,Math.PI)
    g.lineWidth=1.6
    g.strokeStyle='#eeac4d'
    g.stroke()
    g.fillStyle=steel
    g.fill()
    ring(g,0,y,r,'#272629')
    ring(g,0,y,r-1.3,'#f4d794',2.6)
    ring(g,0,y,r-7,'#987b53',5.4)
    ring(g,0,y,r*.62,'#ffba44',2.1)
    ring(g,0,y,r*.51,'#4d4433',6.1)
    for(let j=0;j<32;j++){
      const a=tau*j/32
      ring(g,Math.cos(a)*(r-13),y+Math.sin(a)*(r-13),j%4?1.1:2.1,j%4?'#ae9466':'#fff0be')
    }
  }
  ring(g,0,-134,33,'#121514')
  ring(g,0,-134,21,'#eab253',1.7)
  ring(g,0,-134,13,'#ffc465',3.4)
  for(const x of [-69,69]){
    g.fillStyle='#cbac73'
    g.fillRect(x-1,-98,2,216)
    g.fillRect(x-4,-82,8,144)
    g.fillStyle='#625442'
    g.fillRect(x-2,-78,4,131)
  }
}

function ribs(g:Ink){
  // Offset box girders read as both a shipyard rib and saddle brackets.
  g.rotate(-.24)
  g.translate(-8,-5)
  for(let i=4;i>=0;i--){
    g.save()
    g.translate(-i*13,i*16.5)
    const skin=i%2?'#dac8a7':'#9f8869'
    path(g,'M-53 -67L-9 -104H76L99 -77V-4L62 28H-34L-56 4Z','#3c3832')
    path(g,'M-53 -67L-9 -104H76L99 -77V-4L62 28H-34L-56 4Z',skin,5.6)
    path(g,'M-39 -60L-4 -89H68L83 -69V-9L57 13H-26L-39 -2Z','#c88c35',3)
    path(g,'M-39 -47L-4 -75H64L74 -59V-12L50 3H-21L-39 -13Z','#161919')
    for(let j=0;j<14;j++)ring(g,-6+j*6,-97,1.15,'#f5d999')
    path(g,'M86 -71L94 -72L93 -9L87 -7Z','#fcad33')
    g.restore()
  }
}
function optic(g:Ink,dark:boolean){
  const r=dark?94:85
  const red=dark?'#e8725d':'#ee5039'
  g.rotate(-.33)
  if(!dark){
    path(g,'M-80 -71L-51 -101L62 -101L85 -73L85 80L61 105L-55 105L-81 80Z','#171919')
    path(g,'M-80 -71L-51 -101L62 -101L85 -73L85 80L61 105L-55 105L-81 80Z','#8f8580',2)
    path(g,'M-59 -91H46L64 -72H-45Z',red)
  }
  ring(g,0,1,r,'#0d1013')
  for(const [i,w]of [1.4,3.7,1.2,5.93,1.7,1.47,2.65,4.84,1.37].entries())ring(g,0,1,r-i*4.49,i===5||i===1?red:i%3===1?'#7b8588':'#24262c',w)
  const lens=g.createRadialGradient(17,-23,1,0,0,56)
  lens.addColorStop(0,'#151620')
  lens.addColorStop(.45,'#3b222b')
  lens.addColorStop(.8,'#772128')
  lens.addColorStop(1,'#231e22')
  ring(g,0,1,r-39,lens)
  for(let i=0;i<72;i++){
    g.rotate(tau/72)
    g.fillStyle=i%6===0?'#ffeadc':'#a17f78'
    g.fillRect(-.65,-r+8,1.3,i%6===0?6.72:2.5)
  }
  g.rotate(.33)
  g.globalCompositeOperation='screen'
  for(let j=0;j<4;j++){
    const x=-20+17*j,y=-22+19*j
    tint(g,x,y,27-j*3,'#ed4038',.53)
    ring(g,x,y,13-j*2.3,red+'95',.97)
  }
  if(dark){
    for(const s of [-1,1]) {
      g.fillStyle='#f9ebd3'
      g.fillRect(s*21,s*.2,100*s,.72)
      g.fillRect(0,18*s,.72,97*s)
    }
    ring(g,0,0,11,'#fcecca',1)
    ring(g,0,0,2.21,'#fa5b37')
  }
}

function sky(g:Ink,id:number){
  const h=house(id),random=seed(id)
  for(let j=0;j<204;j++){
    const x=random()*300-150,y=random()*290-145
    const r=random()**7
    ring(g,x,y,.13+r*.93,j%2?h.light+'87':h.accent+'ad')
    if(r>.84)tint(g,x,y,7,h.accent,.48)
  }
  if(id===6) {
    // The disc occults both the coronal lines and the high-gain sensor.
    tint(g,12,-6,145,h.accent,.86)
    for(let j=0;j<92;j++){
      const a=random()*tau,r=72+random()**2*57
      const spread=.016+.12*random()
      g.beginPath()
      g.moveTo(68*Math.cos(a),68*Math.sin(a))
      g.quadraticCurveTo(r*Math.cos(a+spread),r*Math.sin(a+spread),66*Math.cos(a+spread*2),66*Math.sin(a+spread*2))
      g.lineWidth=.28+random()*.9
      g.strokeStyle=j%4?h.accent+'ad':h.light+'ab'
      g.stroke()
    }
    ring(g,0,0,71.5,h.light,2.7)
    ring(g,0,0,71,'#171615')
    tint(g,46,-52,25,'#fffae4',1)
  } else if(id===5) {
    // The Survey 04 ephemeris, including both occulted bodies.
    g.rotate(-.419)
    for(let i=-4;i<5;i++){
      g.beginPath()
      g.ellipse(0,0,106,Math.max(1,Math.abs(24*i)),i*.266,0,tau)
      g.strokeStyle=i===0?h.light:h.accent+'a9'
      g.lineWidth=i===0?1.42:.47
      g.stroke()
    }
    for(const [x,y,r]of [[-62,14,33],[60,-13,13],[-29,51,5],[67,-63,2]]){
      const l=g.createRadialGradient(x+r*.55,y-r*.92,1,x,y,r)
      l.addColorStop(0,h.light)
      l.addColorStop(.5,h.accent)
      l.addColorStop(.563,'#343148')
      l.addColorStop(1,'#12111f')
      ring(g,x,y,r,l)
    }
  }else{
    // Pelagos. Perspective bathymetric survey lines with instrument marks.
    g.rotate(-.13)
    for(let i=0;i<31;i++){
      g.beginPath()
      for(let j=0;j<41;j++){
        const x=j*6.5-130,y=i*5.6-59
        const at=y-54*Math.exp(-((x-y*.35-21)**2+y*y)*.00041)+6*Math.sin(j*.44+i*.11)
        if(!j)g.moveTo(x,at)
        else g.lineTo(x,at)
      }
      g.strokeStyle=i===9?h.light:h.accent
      g.lineWidth=i===9?1.46:.537
      g.stroke()
    }
    for(const p of [-67,13,64]){
      g.fillStyle=h.light
      g.fillRect(p,-87,.6,134)
      ring(g,p,-49+p*.35,2.64,h.light)
    }
  }
}

function transit(g:Ink) {
  const l=house(4)
  for(let i=6;i>=0;i--){
    const x=i%2?11:-18
    g.save()
    g.translate(x,i*31-101)
    path(g,'M-90 3L-16 -22L93 0L24 23Z','#858091')
    path(g,'M-90 3L24 23V53L-90 33Z','#181a25')
    path(g,'M24 23L93 0V31L24 53Z',i%3===0?l.light:l.accent)
    for(let j=0;j<17;j++){
      g.fillStyle=j<3?l.light:l.accent
      g.fillRect(-84+j*6.14,9+j*1.06,1.13,19)
    }
    g.restore()
  }
}

export function figure(g:Ink,row:number,id:number,x:number,y:number,zoom:number){
  g.save()
  g.translate(x,y)
  g.scale(zoom,zoom)
  if(id===0)tissue(g,row)
  if(id===1)(row===1?drive:ribs)(g)
  if(id===2)optic(g,row===5)
  if(id===3||id===5||id===6)sky(g,id)
  if(id===4)transit(g)
  if(id===7) {
    for(let j=0;j<18;j++){
      g.rotate(.118)
      g.beginPath()
      g.ellipse(0,0,36+j*3.11,88-j*1.89,.46,0,tau)
      g.strokeStyle=j%5?'#7cdae0':'#e2f8f1'
      g.lineWidth=j%5?.751:2.56
      g.stroke()
    }
    tint(g,-30,-25,86,'#79e5df',.38)
  }
  g.restore()
}
