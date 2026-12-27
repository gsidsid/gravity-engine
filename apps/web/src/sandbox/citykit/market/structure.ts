// Common shell of a fitted market bay. The rear service door is a real
// opening, including the space behind the displayed sliding leaf.
import { type Coating, type V, X, Y, Z } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { type Bench, sides, tin, steel, coal, lamp, upright } from './craft.ts'
import { aged, bolt, brass, buff, cinch, iron, label, nickel, scuffs } from './fabrication.ts'
import { strand, cubic } from './tailor.ts'
import { letters } from './signs.ts'

export const floor=.102
const slate=metal.grit(0x5c5e5b),screed=metal.grit(0x737168)

export function deck(b:Bench,width:number,depth:number){
  const {g,m,fine}=b
  const front=depth/2
  g.box(m.frame,[0,.033,0],[width-.267,.066,depth-.257],.018)
  g.box(m.tread,[0,.069,.016],[width-.221,.056,depth-.248],.019)
  if(!fine)g.box(slate,[0,.095,0],[width-.319,.014,depth-.31])
  else{
    const cells=6,bays=4,w=(width-.354)/cells,d=(depth-.471)/bays
    for(let i=0;i<cells;i++)for(let j=0;j<bays;j++){
      const x=(i-(cells-1)/2)*w,z=(j-(bays-1)/2)*d-.062
      g.box(aged(slate,.932+.079*Math.cos(i*4.93+j*.792)),[x,.094,z],[w-.005,.016,d-.005],.002)
    }
    for(const s of sides)g.box(iron,[s*(width*.5-.143),.095,.019],[.059,.019,depth-.337],.006)
  }
  // A drainage trench directly below the counter nosing. Closely spaced
  // transverse bars sit below the raised edge of the adjacent paving.
  const z=front-.192
  g.box(coal,[0,.09,z],[width-.357,.022,.174],.005)
  for(const s of sides)g.box(nickel,[0,.094,z+s*.078],[width-.369,.019,.019],.003)
  if(fine){
    const count=Math.floor((width-.401)/.049)
    for(let i=0;i<count;i++)
      g.box(i%3?iron:nickel,[(i-(count-1)/2)*.049,.101,z],[.022,.007,.141])
    scuffs(b,[-1.02,.1035,z+.074],X,Y,1.774,.006,18,screed,16)
  }else g.box(iron,[0,.098,z],[width-.392,.011,.128])
}

export function rear(b:Bench,u:number,z:number,sign:number,finish:Coating){
  const {g,m,fine,tube,theme}=b
  const center=sign*(u-.644), span=.966
  const left=center-span/2,right=center+span/2,back=-u-.042,end=u+.042
  // Grid ribs, sill, split wall and a separate overhead lintel.
  for(const [lo,hi] of [[back,left],[right,end]]){
    const x=(lo+hi)/2,w=hi-lo
    g.box(m.frame,[x,1.452,z],[w,2.74,.152],.024)
    const sections=fine?Math.max(1,Math.round(w/.561)):1
    const size=(w-.027)/sections
    for(let j=0;j<sections;j++){
      const px=x+size*(j-(sections-1)/2)
      g.box(aged(finish,.982+.034*Math.cos(23.976*j)),[px,1.388,z+.077],[size-.009,2.536,.041],fine?.008:0)
      g.box(aged(m.panel,.875+.073*Math.sin(2.69*j)),[px,1.444,z-.079],[size-.012,2.592,.037],fine?.008:0)
      if(fine)g.box(m.trim,[px,.299,z-.102],[size-.025,.012,.018])
    }
    g.box(nickel,[x,.187,z+.092],[w-.026,.158,.041],.009)
    g.box(iron,[x,2.694,z+.085],[w-.041,.134,.054],.012)
  }
  g.box(m.frame,[center,2.531,z],[span+.025,.559,.149],.024)
  g.box(m.panel,[center,2.51,z-.091],[span-.049,.384,.051],.012)
  g.box(steel,[center,.101,z],[span+.014,.022,.288],.005)
  for(const s of sides){
    const x=center+s*span/2
    g.box(m.trim,[x,1.205,z],[.051,2.242,.239],.013)
    g.box(m.seam,[x-s*.023,1.204,z+.028],[.036,2.199,.144],.007)
    g.box(m.accent,[x-s*.009,.81,z+.122],[.037,.314,.011])
  }
  // A visible 820 mm service opening. The leaf is out of the aisle,
  // on the workshop face of the wall, with two suspended carrier wheels.
  const track=center-.462*sign,sled=center-.861*sign
  g.box(iron,[track,2.298,z+.147],[2.017,.105,.171],.023)
  g.box(coal,[track,2.283,z+.233],[1.966,.052,.026])
  g.box(nickel,[track,2.256,z+.256],[1.984,.016,.039])
  g.box(m.seam,[sled,1.167,z+.164],[1.012,2.106,.097],.033)
  g.box(m.panel,[sled,1.164,z+.205],[.983,2.047,.062],.026)
  g.box(m.frame,[sled,1.694,z+.239],[.718,.56,.037],.016)
  g.box(m.glass,[sled,1.694,z+.258],[.675,.521,.022],.011)
  g.box(nickel,[sled,.284,z+.235],[.934,.248,.019],.004)
  for(const s of sides){
    const x=sled+s*.328
    g.box(steel,[x,2.21,z+.196],[.074,.151,.068],.011)
    g.pipe(tin,[x,2.285,z+.211],[x,2.285,z+.261],.029,12)
    if(fine){
      bolt(b,[x,2.284,z+.262],.019)
      for(const t of sides)bolt(b,[x+s*.094,.28+t*.082,z+.244],.016)
    }
  }
  const handle=sled+sign*.403
  tube(m.trim,[[handle,.928,z+.203],[handle,.928,z+.336],[handle,1.427,z+.336],[handle,1.427,z+.211]],.015,.062)
  g.pipe(cinch,[handle,1.021,z+.336],[handle,1.334,z+.336],.019,10)
  const indicator=theme==='ice'?m.glow:m.signal
  g.box(coal,[center,2.553,z+.075],[.722,.19,.107],.027)
  letters(b,'EXIT',[center,2.55,z+.131],.109,indicator)
  if(fine){
    label(b,[sled-.093*sign,.871,z+.237],.402,.097,'STAFF',buff,coal)
    label(b,[sled+.032*sign,.716,z+.236],.279,.062,'PULL',m.accent,m.seam)
    scuffs(b,[sled-.414,.312,z+.2445],X,Z,.715,.014,18,iron)
  }
}

export function pendant(b:Bench,[x,y,z]:V,r:number,finish:Coating){
  const {g,m,n,fine}=b
  const c:V=[x,y,z]
  const start:V=[x-.139,2.788,z-.049]
  strand(b,cinch,cubic(start,[x-.062,2.637,z+.076],[x+.023,y+r*1.921,z-.047],[x,y+r,z],fine?15:6),.008,7)
  g.band(iron,start,-.048,.031,.047,0,.006,n,upright)
  g.band(brass,c,.683*r,1.159*r,.191*r,0,.008,n,upright)
  g.turn(finish,c,[[0,.87*r],[.021*r,r],[.127*r,r],[.48*r,.582*r],[.751*r,.417*r],[.8*r,.187*r]],n,upright)
  g.turn(nickel,c,[[.688*r,.171*r],[.376*r,.575*r],[0,.87*r]],n,upright)
  g.turn(lamp,c,[[-.239*r,0],[-.185*r,.48*r],[-.032*r,.711*r],[.161*r,.693*r],[.283*r,.521*r],[.487*r,.321*r],[.633*r,.216*r],[.727*r,.168*r]],n,upright)
  if(fine){
    for(let j=0;j<4;j++){
      const angle=j*Math.PI/4,a=Math.cos(angle),d=Math.sin(angle)
      strand(b,iron,Array.from({length:11},(_,i)=>{
        const phase=i*Math.PI*.1,k=r*.932*Math.cos(phase)
        return [x+a*k,y+.034*r-r*(.361+.021*j)*Math.sin(phase),z+d*k]
      }),.0035,6)
    }
    g.band(m.trim,c,.022*r,.071*r,1.03*r,.97*r,0,n,upright)
  }
  b.w.lamp([x,y-r*.287,z],0xffc583,1.088,-.425)
}
