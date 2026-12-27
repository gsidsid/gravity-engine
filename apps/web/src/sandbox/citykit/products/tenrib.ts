import { type Axes, type Coating, type Shell, type V, X, Y, Z, tau } from '../../vessel/geometry'
import { type Exhibition, polar, exposure, route } from './exhibition'
import { type Rig, rig } from './rig'

const vertical:Axes=[Y,Z,X]
const centre:V=[0,0,0]
const ivory=0xffecba, candle=0xffc05f, amber=0xe58b32, alloy=0xaca697, soot=0x535864
const ceramic=exposure(candle,.357),dark=exposure(soot,.204),burnt=exposure(amber,.118)
const gold=exposure(amber,.246),titanium=exposure(alloy,.174),flash=exposure(ivory,.319)

function arc(r:Rig,track:number,rgb:number,weight:number,y:number,d:number,l=0,h=tau){
  const n=Math.ceil((h-l)*7.23)
  r.line(track,rgb,weight,Array.from({length:n+1},(_,i)=>polar(d,y,l+(h-l)*i/n)))
}

// A pressure casing is sliced cleanly through both walls. The machining
// on the return is visible from within the bore, even off the main axis.
function sector(t:Shell,m:Coating,y:number,u:number,bore:number,d:number,l:number,h:number){
  const n=Math.ceil((h-l)*5.74)
  for(let i=0;i<n;i++){
    const a=l+(h-l)*i/n,b=l+(h-l)*(i+1)/n
    for(const k of [-1,1]){
      const z=k>0?u:y,s=k>0?d:bore
      t.face([polar(d,z,a),polar(d,z,b),polar(bore,z,b),polar(bore,z,a)],m,[0,k,0])
      t.face([polar(s,y,a),polar(s,y,b),polar(s,u,b),polar(s,u,a)],m,polar(k,0,(a+b)*.5))
    }
  }
  for(const k of [-1,1]){
    const a=k>0?h:l
    t.face([polar(d,y,a),polar(d,u,a),polar(bore,u,a),polar(bore,y,a)],flash,polar(k,0,a+Math.PI*.5))
  }
}

// Front bearing crown. The diagonally swept vanes leave clear sightlines
// through the boss, with a bright indexing notch at one vane in six.
function inlet(r:Rig,track:number) {
  const {skin,line,theme}=r
  skin(track,t=>{
    t.turn(dark,centre,[[219,238],[219,287],[291,331],[342,331],[383,292],
      [383,252],[356,239],[286,216],[219,238]],36,vertical)
    t.band(titanium,centre,329,358,332,310,4,36,vertical)
    t.band(gold,centre,235,255,308,273,0,36,vertical)
    t.turn(ceramic,centre,[[252,61],[252,88],[309,119],[391,89],[403,66],[397,43],
      [349,56],[252,61]],28,vertical)
    const count=theme==='ice'?12:theme==='badlands'?16:14
    for(let j=0;j<count;j++){
      const a=tau*j/count
      const p=polar(91,333,a),q=polar(261,352,a+.196)
      const s=polar(101,286,a+.126),v=polar(238,277,a+.362)
      t.face([p,q,v,s],j%4?titanium:ceramic,polar(1,1,a))
      t.beam(j%4?burnt:flash,p,q,11,16)
      line(track,j%3?alloy:ivory,2.89,[p,q])
    }
    for(let j=0;j<9;j++){
      const a=tau*j/9
      sector(t,j%3?dark:ceramic,281,324,318,346,a+.091,a+.322)
      arc(r,track,j%3?amber:ivory,5.6,306,347,a+.109,a+.314)
    }
  })
  arc(r,track,ivory,4.93,383,288)
  arc(r,track,candle,6.74,357,328)
  arc(r,track,amber,4.22,352,231)
  arc(r,track,ivory,4.38,393,72)
  for(let j=0;j<13;j++){
    const a=tau*j/13
    arc(r,track,j%3?alloy:ivory,3.1,238,306,a+.031,a+.416)
  }
}

function stator(r:Rig,track:number){
  const {skin,theme,line}=r
  skin(track,t=>{
    t.turn(gold,centre,[[-213,41],[-213,73],[-166,102],[-79,102],[22,87],[135,89],
      [191,63],[191,31],[-213,41]],26,vertical)
    t.band(ceramic,centre,-24,16,135,98,0,32,vertical)
    for(const [y,d] of [[-178,128],[-143,144],[-93,152],[55,157],[103,147],[143,131]]){
      t.band(y<0?ceramic:gold,centre,y,y+15,d,d-31,0,24,vertical)
      arc(r,track,y===55||y===-93?ivory:candle,y===55?6.8:4.09,y+7,d+.9)
    }
    const n=theme==='badlands'?7:theme==='ice'?11:9
    for(let i=0;i<n;i++){
      const a=i*tau/n
      t.beam(i%3?burnt:flash,polar(92,-196,a),polar(125,141,a+.193),15,17)
      line(track,i%2?amber:ivory,3.61,[polar(107,-163,a),polar(126,120,a+.193)])
    }
  })
  arc(r,track,ivory,9.07,11,139)
  arc(r,track,candle,5.2,-178,129)
}

function barrel(r:Rig){
  const {skin,theme,line}=r
  const track=route.casing
  const start=theme==='ice'?.953:theme==='badlands'?1.143:1.034
  skin(track,t=>{
    for(const s of [-1,1]){
      const a=s>0?start:Math.PI+.576,b=s>0?Math.PI-.576:tau-start
      sector(t,dark,-164,177,206,261,a,b)
      sector(t,titanium,-128,133,261.1,282,a+.087,b-.074)
      sector(t,burnt,122,153,239,298,a+.21,b-.212)
      sector(t,gold,-190,-169,212,289,a,b)
      sector(t,ceramic,164,186,219,292,a,b)
      for(const z of [a,b]){
        t.beam(ceramic,polar(242,-174,z),polar(242,182,z),22,24)
        line(track,ivory,6.17,[polar(288,-173,z),polar(242,-173,z),
          polar(242,178,z),polar(291,178,z)])
      }
      for(const y of [-188,-136,135,184])arc(r,track,y>0?alloy:amber,3.72,y,287,a,b)
      const n=theme==='ice'?5:4
      for(let i=0;i<n;i++){
        const p=a+(b-a)*(i+.5)/n
        t.beam(i?dark:gold,polar(282,-129,p),polar(282,121,p),16,31)
        line(track,i?amber:candle,3.146,[polar(286,-128,p),polar(286,52,p),polar(300,103,p)])
      }
    }
  })
  // A few survey traces remain when the ceramic faces lift apart.
  for(const k of [-1,1]){
    arc(r,route.trace,amber,2.817,k*191,271,-start+.11,start-.11)
    arc(r,route.trace,alloy,1.964,k*141,252,-start+.11,start-.11)
  }
}

function throat(r:Rig,track:number){
  const {skin,line}=r
  skin(track,t=>{
    t.turn(dark,centre,[[-399,291],[-399,327],[-377,339],[-331,314],[-259,242],
      [-217,219],[-217,161],[-267,171],[-354,258],[-399,291]],36,vertical)
    t.band(burnt,centre,-374,-353,342,291,0,36,vertical)
    t.band(ceramic,centre,-257,-234,247,211,0,32,vertical)
    t.band(gold,centre,-286,-246,157,133,0,30,vertical)
    const n=r.theme==='ice'?10:12
    for(let j=0;j<n;j++){
      const a=j*tau/n
      t.beam(j%4?titanium:flash,polar(246,-259,a),polar(337,-357,a),24,15)
      line(track,j%3?alloy:candle,3.817,[polar(248,-247,a),polar(341,-358,a),polar(341,-384,a)])
    }
  })
  arc(r,track,ivory,4.23,-243,248)
  arc(r,track,candle,5.335,-356,339)
  arc(r,track,amber,4.17,-397,325)
  arc(r,track,alloy,2.91,-397,296)
}

// KERN M 90. The two rings part along the drive axis, revealing an
// independently turning ceramic rotor. The cut never closes in plan.
export function* tenrib(e:Exhibition){
  e.feed(candle,amber,104,257)
  const a=.306,c=Math.cos(a),s=Math.sin(a)
  const r=rig(e,[0,566,0],[X,[0,c,s],[0,-s,c]])
  const phase=.004+.992*(.5+Math.atan2(e.site.s,e.site.c)/tau)
  inlet(r,route.crown+phase)
  yield
  stator(r,route.rotor+phase)
  yield
  barrel(r)
  yield
  throat(r,route.throat+phase)
}
