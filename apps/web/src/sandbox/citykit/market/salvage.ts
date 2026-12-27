// Exterior damage follows water, heat and contact paths. These are small
// physical skins at the drip line, without transparent decals or texture
// state shared with the host wall.
import {type V, type Coating, type Axes, X, Y, Z, cross, add, mul, sub, unit} from '../../vessel/geometry'
import {metal} from '../../port/metalwork'
import {type Bench, sides, coal, steel} from './craft.ts'
import {aged, ash, blueing, bolt, boltSet, cinch, iron, label, latch, nickel, noise, plate, rust, scuffs} from './fabrication.ts'
import {strand} from './tailor.ts'

export const mill=metal.grit(0x3a3c3b), tar=metal.grit(0x26292a), oxide=metal.grit(0x48362d)
export const scale=metal.grit(0x6d513b), pewter=metal.satin(0x6b6c65), webbing=metal.cord(0x423731)
export const linen=metal.grit(0x94886f), haze=metal.enamel(0x586061), carbon=metal.carbon(0x292e31)
export const power=metal.cord(0x242525), black=metal.grit(0x1e2021)
export const west:V=[-1,0,0]

// Corrosion builds a dense lip along a sill, then separates into
// converging and broken streaks below the actual drain or fastening.
export function runoff(
  b:Bench,c:V,normal:V,w:number,h:number,stock:Coating,seed:number,count=14,down:V=[0,-1,0],
){
  if(!b.fine)return
  const horizontal=cross(normal,down),pitch=w/count
  for(let i=0;i<count;i++){
    const key=seed+i*7.819
    const u=(i+.15+.706*noise(key))*pitch-w*.5
    const width=pitch*(.281+.514*noise(key+3.677))
    const run=(.102+.712*noise(key+32.1)**2)*h
    const tint=aged(stock,.817+.279*noise(key+6.27))
    const drift=(noise(key+13.043)-.5)*width*.44
    const x=(a:number,d:number,z:number):V=>add(c,add(mul(horizontal,u+a*width+drift*d),add(mul(down,h*.02+d*run),mul(normal,z))))
    const a=x(-.49,-.021,-.00041),p=x(.436,0,.00083)
    const q=x(.24,.318,.00119),r=x(-.306,.247,.0014)
    const s=x(.031,.75,.00094),t=x(-.135,1,-.00036)
    const k=x(.037,.021,.0016)
    b.g.face([a,p,k],tint,normal)
    b.g.face([p,q,k],tint,normal)
    b.g.face([q,r,k],tint,normal)
    b.g.face([r,a,k],tint,normal)
    b.g.face([q,s,r],tint,normal)
    b.g.face([r,s,t],aged(tint,1.052),normal)
  }
}

// Two opposing sets of diagonals are clipped to the inside faces of
// the guard. The wires sit in separate courses and cross at the welds.
export function mesh(b:Bench,c:V,normal:V,w:number,h:number,pitch:number,stock:Coating=iron){
  const {g,fine}=b
  const across=cross(Y,normal), axes:Axes=[across,Y,normal]
  const at=(x:number,y:number,d=0)=>add(c,add(mul(across,x),add(mul(Y,y),mul(normal,d))))
  const half=w*.5-.022,rise=h*.5-.027
  for(const s of sides){
    g.box(stock,at(half*s,0),[.044,h,.056],.008,axes)
    g.box(aged(stock,.877),at(0,rise*s),[w-.067,.048,.05],.006,axes)
    if(fine)for(const t of sides){
      bolt(b,at(s*half,t*(rise-.052),.028),.024,normal)
      if(h>.456)g.box(aged(stock,.719),at(half*s,t*(rise-.141),-.026),[.061,.097,.032],.008,axes)
    }
  }
  const spacing=fine?pitch:pitch*2
  const extent=half+rise,count=Math.ceil(extent/spacing)
  for(let j=-count+1;j<count;j++){
    const intercept=extent*j/count
    const start=Math.max(-half,-rise-intercept),end=Math.min(half,rise-intercept)
    for(const s of sides){
      const z=s*.0032
      const a=at(s*start,start+intercept,z),v=at(s*end,end+intercept,z)
      g.pipe(s===1?mill:stock,a,v,fine?.004:.0065,5)
    }
  }
}

// Soft cable ties and the individual lines underneath follow one sag
// function. More slack goes into the older, outermost replacement feed.
export function harness(b:Bench,a:V,v:V,drop:number,stock:Coating=power,count=3,r=.013){
  const {g,fine}=b
  const normal=unit(cross(sub(v,a),Y))
  const n=fine?21:9
  for(let j=0;j<count;j++){
    const f=j-(count-1)*.5
    const sag=drop*(1+.235*f),radius=r*(j?.821:1)
    const p=(t:number)=>add(add(a,mul(sub(v,a),t)),add(
      mul(normal,f*r*(2.08+.667*Math.sin(5*t))),mul(Y,-sag*4*t*(1-t)-.019*f)
    ))
    const points=Array.from({length:n+1},(_,i)=>p(i/n))
    strand(b,j===count-1?stock:j?webbing:power,points,radius,7)
    if(fine)for(const t of [.067,.84])g.pipe(aged(steel,.673),p(t),p(t+.017),radius*1.37,7)
  }
}

// Salvaged electrical isolator with an overhanging drip edge. Hinge and
// over-centre latch are at opposite edges of an independently pressed door.
export function cutout(b:Bench,c:V,w:number,h:number,id:string,stock:Coating=haze){
  const {g,m,fine}=b
  const p=(x:number,y:number,z:number):V=>add(c,[x*w,y*h,z])
  g.box(blueing,p(0,0,.038),[w,.99*h,.147],.019)
  g.box(coal,p(.013,0,.108),[w*.987,h*.946,.043],.016)
  plate(b,p(.013,.004,.134),w*.968,h*.937,.061,stock,.021)
  g.box(mill,p(0,.48,.083),[w+.038,.043,.244],.008)
  g.box(pewter,p(0,.468,.204),[w+.036,.036,.012],.004)
  for(const s of sides){
    const t=s*.327
    g.box(ash,p(-.469,t,.14),[.071,.068,.078],.009)
    g.pipe(nickel,p(-.477,t-.063,.172),p(-.477,t+.063,.172),.019,9)
  }
  g.box(aged(tar,.858),p(-.012,.129,.168),[w*.734,h*.281,.043],.011)
  g.box(m.glass,p(-.124,.126,.19),[w*.396,h*.194,.012])
  for(let i=0;i<3;i++)g.box(i===1?m.signal:mill,p(.166+i*.044,.145,.19),[w*.026,h*.13,.012])
  label(b,p(-.094,-.178,.1645),w*.643,h*.144,id,linen,tar,true)
  if(fine){
    boltSet(b,p(0,-.004,.1645),w*.816,h*.831,.023)
    latch(b,p(.387,-.236,.163))
    runoff(b,p(.02,.399,.1645),Z,w*.782,h*.349,aged(stock,.532),54,12)
    scuffs(b,p(-.411,-.382,.1645),X,Z,w*.829,.016,31,nickel,9)
  }
}

// A bolted sheet over a failed opening. One end fastens to a vertical
// strap and the other end laps the original edge of the panel.
export function patch(b:Bench,c:V,normal:V,w:number,h:number,stock:Coating=mill){
  const {g}=b
  const across=cross(Y,normal),axes:Axes=[across,Y,normal]
  const p=(a:number,y:number,d:number)=>add(c,add(mul(normal,d),add(mul(across,w*a),mul(Y,y*h))))
  g.box(oxide,p(0,0,.001),[w,h,.012],.003,axes)
  g.box(stock,p(0,.002,.008),[w-.018,h-.014,.019],.005,axes)
  for(const s of sides){
    g.box(pewter,p(s*.404,.017,.021),[.034,h-.031,.013],.004,axes)
    for(const t of sides)bolt(b,p(.404*s,t*.317,.0275),.021,normal)
  }
  runoff(b,p(-.009,.419,.0175),normal,w*.627,h*.774,aged(stock,.773),17,11)
}

export function downpipe(b:Bench,x:number,z:number,low:number,high:number,r:number){
  const {g,n,fine}=b
  g.pipe(mill,[x,low,z],[x,high,z],r,n)
  const count=Math.max(2,Math.floor((high-low)/.721))
  for(let j=0;j<=count;j++){
    const y=low+.082+j*(high-low-.165)/count
    g.pipe(j%2?cinch:pewter,[x,y-.031,z],[x,y+.031,z],r*1.201,n)
    if(fine){
      g.box(iron,[x,y,z+r*1.153],[r*1.219,.047,.027],.005)
      bolt(b,[x,y,z+r*1.153+.0135],.023)
      if(j===1)g.pipe(rust,[x,y+.046,z],[x,y+.097,z],r*1.047,n)
    }
  }
}

// Retrofitted oven extractor. The bent blade roots meet a cast hub.
// A separate welded guard protects the moving edge from dropped objects.
export function extract(b:Bench,c:V,r:number){
  const {g,n,fine}=b
  const p=(x:number,y:number,z:number)=>add(c,[x*r,y*r,z*r])
  const frame:Axes=[Z,X,Y]
  g.band(tar,c,r*-.283,r*.197,r*1.046,0,r*.054,n*2,frame)
  g.band(mill,c,r*.119,r*.384,r*1.071,r*.906,r*.021,n*2,frame)
  g.band(oxide,c,r*.347,r*.426,r*1.031,r*.971,r*.017,n*2,frame)
  g.pipe(iron,p(0,0,.113),p(0,0,.377),r*.291,n)
  g.pipe(aged(blueing,.738),p(0,0,.31),p(0,0,.408),r*.217,n)
  for(let j=0;j<7;j++){
    const a=j*Math.PI*2/7
    const pt=(d:number,t:number,z:number)=>p(Math.cos(a+t)*d,Math.sin(a+t)*d,z)
    g.beam(aged(pewter,.753+.078*noise(j)),pt(.196,0,.319),pt(.826,.21,.201),r*.217,r*.091,r*.018)
    if(fine)bolt(b,pt(.999,0,.426),.012,Z,pewter)
  }
  for(const i of [.368,.578,.817])g.band(pewter,c,r*.427,r*.471,r*i,r*(i-.033),0,n*2,frame)
  for(const a of [0,Math.PI/3,2*Math.PI/3]){
    const d=.991,t=Math.cos(a)*d,y=Math.sin(a)*d
    const depth=.41+.012*a
    g.pipe(iron,p(t,y,depth),p(-t,-y,depth),r*.027,7)
  }
}
