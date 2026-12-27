// Both flights carry their own inclined channel, tread saddles, kick plate,
// infill and returned grip. Only the mid-landing carries both footprints.
import { type V, type Coating, add, mul, sub } from '../../vessel/geometry'
import { formedTube } from '../../port/metalwork'
import { type Job, signs, forward } from './fabrication.ts'
import { tint } from './joinery.ts'
import { noise, stepWear } from './wear.ts'
import { basalt, bronze, glass, pitch, silver } from './viaductWorks.ts'
import { charcoal, gun, nickel, rivet, side, steel, top } from '../mobility/machining.ts'
import { yard } from '../mobility/coachwork.ts'
import { bleed, fretting } from '../mobility/yardwear.ts'
import { base, high, lane, mid, rise, run, toe, turn, flange, seal, stocks, stripe, tile, trace } from './marketStairStock.ts'

function threshold(job:Job,x:number,y:number,z:number) {
  const {g,fine}=job
  const {trim}=stocks(job)
  for(let j=-2;j<=2;j++) {
    const u=x+j*.365
    g.box(j===-2||j===2?stripe:trim,[u,y,z],[.359,.005,.287])
    if(fine)for(let k=-2;k<=2;k++)
      g.box(charcoal,[u,y+.003,z+k*.051],[.317,.005,.021],.001)
  }
}

export function landings(job:Job) {
  const {g,ice,dry,fine}=job
  const {cover,trim,cut}=stocks(job)
  const bed=dry?tile:ice?silver:basalt
  g.box(bed,[0,base/2,0],[5.32,base,8.4])
  g.box(gun,[0,mid-.176,(turn-4.185)/2],[4.872,.248,4.163+turn],cut)
  g.box(gun,[1.293,high-.18,2.96],[2.484,.24,2.308],cut)
  // Keep the entire expansion lip flat and square, including both ends.
  g.box(trim,[2.6175,high-.15,2.96],[.165,.3,2.32])
  for(const upper of [true,false]) {
    const h=upper?high:mid, z0=upper?toe:-4.181, z1=upper?4.12:turn
    const n=ice?5:dry?6:upper?13:10
    const step=(z1-z0)/n
    const x=upper?1.296:0, w=upper?2.474:4.85
    for(let i=0;i<n;i++) {
      const z=z0+step*(i+.5)
      const m=tint(cover,.83+noise(i+z0)*.239)
      g.box(m,[x,h-.035,z],[w,.07,step])
      if(!fine)continue
      for(const d of signs) {
        rivet(job,[x+d*(w/2-.061),h,z],top,.011)
        if(ice||dry)g.box(dry?flange:seal,[x,h,z+d*.057],[w-.233,.004,.013])
      }
      if(i%2===1)stepWear(job,[x+.38*Math.sin(i*7),h,z-.072],.467,.115,i+.56)
    }
  }
  threshold(job,-lane,base,2.069)
  threshold(job,lane,high,2.096)
  threshold(job,-lane,mid,-2.628)
  // The street-side drain has a real grate with a dark bed below it.
  g.box(charcoal,[-lane,.046,3.71],[2.038,.009,.201])
  for(let j=-18;j<=18;j++)g.box(trim,[-lane+j*.054,.05,3.71],[.024,.007,.181])
  if(fine)for(let i=0;i<5;i++)stepWear(job,[-lane+.36*Math.sin(i*2),base,2.314+i*.302],.371,.218,i+40)
}

function tread(job:Job,s:number,i:number,z:number,y:number) {
  const {g,ice,dry,fine}=job
  const x=lane*s, {cover,trim,cut}=stocks(job)
  const stock=tint(cover,.783+.281*noise(i+s*.417))
  const shoe=i===0||i===14?stripe:trim
  // z is the leading edge. The pan has a folded back, below the nose
  // of the following tread. Nothing projects uphill through the riser.
  g.box(flange,[x,y-.089,z+s*.139],[2.174,.063,.263],cut)
  g.box(ice?seal:dry?tile:pitch,[x,y-.103,z+s*.035],[2.054,.119,.034],cut)
  g.box(shoe,[x,y-.035,z+s*.016],[2.096,.07,.032],cut*.42)
  if(ice) {
    g.box(stock,[x,y-.038,z+s*.153],[2.078,.076,.241],cut*.52)
    if(i%3===0)g.box(trace,[x,y-.106,z+s*.016],[1.197,.021,.011])
    if(fine) {
      // Two opposed ranks of sheared cleats flank the heater inspection seam.
      for(let k=-12;k<=12;k++)for(const t of signs) {
        const u=x+k*.075, v=z+s*(.149+.053*t)
        g.beam(steel,[u-.022,y,v-.022*t],[u+.022,y,v+.022*t],.007,.014)
      }
      g.box(seal,[x,y,z+s*.152],[1.938,.005,.015])
    }
  }else if(dry) {
    for(let k=-1;k<=1;k++) {
      const u=x+k*.691
      g.box(k===1&&i===6?tile:stock,[u,y-.036,z+s*.154],[.687,.072,.241],cut*.72)
      if(fine)for(const t of signs)g.box(flange,[u,y,z+s*(.153+t*.049)],[.578,.005,.017])
    }
  }else {
    g.box(stock,[x,y-.036,z+s*.092],[2.081,.072,.118],cut*.51)
    g.box(i===3||i===11?tile:tint(stock,.907),[x,y-.035,z+s*.214],[2.077,.07,.12],cut*.43)
    if(fine)for(const t of signs)for(const z1 of [.097,.22])
      rivet(job,[x+t*.856,y,z+s*z1],top,.012,nickel)
  }
  g.box(ice?nickel:seal,[x,y,z+s*.052],[1.965,.006,.017])
  if(fine) {
    const a=yard(job.w,job.theme,true)
    fretting(a,[x+.317*s,y,z+s*.016],top,.637,.015,9,i+231)
    if(i%3!==1)stepWear(job,[x+.291*(i%2?1:-1),y,z+s*.079-.029],.423,.074,74+i)
  }
}

// Upright end cuts meet each stanchion, even on the raking wind screens.
// Short, horizontal sections run across X at the return and the balcony.
function rail(job:Job,a:V,b:V,count:number,wind=false,skipStart=false,skipEnd=false) {
  const {g,fine,ice,dry}=job
  const {trim,frame,grip,cover,cut}=stocks(job)
  const across=a[0]!==b[0],rake=a[1]!==b[1]
  const pos=(i:number,h=0):V=>add(add(a,mul(sub(b,a),i/count)),[0,h+(across?.009:0),0])
  const span=(p:V,q:V,stock:Coating,h:number,w:number)=>{
    if(across)g.beam(stock,p,q,h,w,cut*.43)
    else {
      const [l,r]=p[2]<q[2]?[p,q]:[q,p]
      g.loft(stock,[[l[2],w/2,h/2,cut*.37,l[0],l[1]],[r[2],w/2,h/2,cut*.37,r[0],r[1]]],[0,0,0],forward)
    }
  }
  // Terminate the rolled rails in the posts. Avoid sharing cap surfaces
  // with the perpendicular runs at the two outside corners.
  for(const [h,h2,w,m] of [[.089,.174,.059,frame],[1.109,.081,.097,grip]] as const)
    span(pos(.017,h),pos(count-.017,h),m,h2,w)
  for(let j=0;j<=count;j++) {
    if(!(j===0&&skipStart||j===count&&skipEnd)){
      g.box(trim,pos(j,.487),[.087,1.298,.081],cut)
      g.box(frame,pos(j,.003),[.126,.265,.109],cut)
      if(fine) {
        const p=pos(j,.039),d=a[0]>0?1:-1
        rivet(job,[p[0]+d*.063,p[1],p[2]],side(d),.021)
      }
    }
    if(j===count)continue
    const panel=(h:number,stock:Coating,height:number,width:number)=>{
      const end=.026+width*.156
      span(pos(j+end,h),pos(j+1-end,h),stock,height,width)
    }
    if(ice) {
      const tall=wind&&(j%3!==1||!rake)
      panel(.449,seal,.611,.063)
      panel(.448,cover,.478,.077)
      panel(tall?1.342:.895,glass,tall?1.264:.344,.051)
      if(tall) {
        panel(1.958,trim,.063,.102)
        panel(1.713,silver,.026,.063)
        for(const off of [.053,.947])g.box(frame,pos(j+off,1.367),[.078,1.199,.072],cut)
      }
      if(fine)panel(.327,trim,.031,.086)
    }else if(dry) {
      // Baffled cheeks. A second lip kicks sand down off each blade.
      for(let k=0;k<4;k++) {
        const h=.283+.225*k
        panel(h,k===1?trim:frame,.163,.051)
        panel(h+.057,k===3?flange:gun,.032,.099)
      }
    }else {
      for(let k=0;k<5;k++)panel(.267+.171*k,tint(cover,.794+.283*noise(k+j*5)),.111,.041)
      if(fine)span(pos(j+.041,.179),pos(j+.96,1.055),bronze,.036,.057)
    }
  }
}

function stringer(job:Job,s:number,d:number) {
  const {g,fine,ice,dry}=job
  const {frame,trim,grip,cut}=stocks(job)
  const x=s*lane+d*1.059, h=s<0?base:mid, z=s<0?toe:turn
  const p=(j:number,y=0,dx=0):V=>[x+dx,h+(j+1)*rise+y,z+j*run*s]
  const outside=d===s
  const post=(i:number)=>.22+i*2.912
  rail(job,p(post(0)),p(post(5)),5,outside)
  g.beam(frame,p(.217,-.076),p(14.776,-.076),.217,.117,cut)
  g.beam(trim,p(.068,.007),p(14.941,.007),.048,.159,cut*.62)
  // Grip returns go back into the web on both ends. Keep the inner turn
  // free of projecting rail tails. The guards have separate higher caps.
  const gripAt=(j:number,y:number)=>p(j,y,-d*.114)
  if(fine)formedTube(g,grip,[p(post(0),.774),gripAt(post(0),.774),gripAt(post(0),.936),
    gripAt(post(5),.936),gripAt(post(5),.774),p(post(5),.774)],.028,.053,11)
  else g.pipe(grip,gripAt(post(0),.936),gripAt(post(5),.936),.028,6)
  for(let j=0;j<=5;j++){
    const k=post(j)
    g.beam(flange,p(k,.842),gripAt(k,.923),.035,.033)
    if(fine){
      const q=p(k,-.059,.0585*d)
      rivet(job,q,side(d),.026)
      if(j===2||j===4)bleed(yard(job.w,job.theme,true),q,side(d),.066,.043,j+37)
    }
  }
  // A second chord below the iron web picks up the long unsupported
  // section. Deep cast stringers and insulated trays carry it directly.
  if(ice||dry) {
    g.beam(dry?tile:seal,p(1.913,-.263),p(15,-.263),.307,.129,cut)
    g.beam(trim,p(2.421,-.389),p(14.973,-.389),.052,.178,cut)
    if(ice)for(const t of signs){
      const q=(i:number)=>p(i,-.249+t*.06,.107*d)
      g.pipe(t===1?gun:bronze,q(1.96),q(14.942),.044,fine?11:6)
      for(let i=2;i<=14;i+=3)g.box(trim,q(i),[.119,.113,.059],cut)
    }
  }else {
    g.beam(frame,p(2.134,-.446),p(15,-.446),.103,.126,cut)
    for(let j=0;j<8;j++) {
      const node=(i:number)=>p(2.161+1.597*i,i%2?-.107:-.436)
      g.beam(j===5?bronze:trim,node(j),node(j+1),.083,j%2?.079:.088,cut)
      if(fine) {
        const q=node(j)
        g.box(frame,q,[.151,.157,.141],.021)
        rivet(job,add(q,[.0755*d,0,0]),side(d),.023,nickel)
      }
    }
  }
}

export function flights(job:Job) {
  for(const s of signs) {
    for(let j=0;j<15;j++)tread(job,s,j,(s<0?toe:turn)+j*run*s,(s<0?base:mid)+(1+j)*rise)
    for(const d of signs)stringer(job,s,d)
    const x=2.239*s
    rail(job,[x,mid,-4.129],[x,mid,turn+.031],2,true,false,true)
  }
  rail(job,[-2.239,mid,-4.129],[2.239,mid,-4.129],5,true,true,true)
  rail(job,[.121,high,toe-.031],[.121,high,4.033],3,true,true)
  rail(job,[.121,high,4.033],[2.487,high,4.033],3,false,true)
}
