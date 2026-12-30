import { formedTube, metal } from '../../port/metalwork'
import type { Dispenser } from './dispenser'

const steel=metal.satin(0x8e918b),zinc=metal.turned(0xb4b7af)
const boot=metal.elastic(0x21272b),steelBlue=metal.carbon(0x334145)

// A common hub height keeps the charged cable clear of mirrors. The
// front fairlead carries the free length, separate from the rewind spool.
export function distributor({g,fine,mid,make,at,box,face,body,trim}:Dispenser){
  const t=g.g
  const quill=metal.ceramic(make.ink)
  const web=make.name==='HARROW',sleeve=make.name==='SEN'
  t.pipe(steelBlue,at(.406,2.728,-.349),at(.406,3.298,-.349),.138,mid?14:7)
  if(mid)t.pipe(steel,at(.406,2.946,-.349),at(.406,3.141,-.349),.163,14)
  const p=at(.41,3.043,-.349),q=at(-.574,3.043,-.583)
  if(web){
    for(const v of [2.934,3.143]){
      t.beam(trim,at(.406,v,-.349),at(-.574,v,-.583),.068,.132,.009)
      box(body,-.574,v,-1.371,.118,.066,1.891,.01)
    }
    const n=fine?6:4
    for(let i=0;i<n;i++){
      const f=i/n,a=i%2?3.149:2.944,b=6.093-a
      t.beam(quill,at(.41-.984*f,a,-.349-.234*f),
        at(.41-.984*(f+1/n),b,-.349-.234*(f+1/n)),.049,i%2?.077:.091,.006)
      t.beam(steel,at(-.574,a,-.582-f*1.624),at(-.574,b,-.582-(f+1/n)*1.624),.047,i%2?.047:.063)
    }
  }else if(sleeve){
    // Insulated twin fluid feed in an offset return casting.
    formedTube(t,quill,[p,at(-.574,3.043,-.349),at(-.574,3.043,-2.231)],.112,.295,mid?12:7)
    if(mid){
      formedTube(t,trim,[at(.419,3.205,-.349),at(-.574,3.205,-.349),
        at(-.574,3.205,-2.234)],.057,.266,9)
      for(let i=0;i<3;i++)box(steelBlue,-.574,3.106,-.878-i*.403,.159,.26,.065,.016)
    }
  }else{
    t.beam(body,p,q,.179,.137,.017)
    box(steel,-.574,3.012,-1.353,.165,.164,1.666,.027)
    if(fine){
      t.beam(trim,at(.405,3.13,-.347),at(-.569,3.13,-.581),.029,.111,.006)
      box(steelBlue,-.573,3.11,-1.342,.106,.051,.923,.014)
      for(let j=0;j<3;j++)box(trim,-.576,3.125,-.987-j*.327,.143,.048,.039)
    }
  }
  t.pipe(zinc,at(-.574,2.881,-.583),at(-.574,3.219,-.583),.128,mid?12:7)
  const drum=at(-.573,2.997,-2.227)
  t.turn(boot,drum,[[-.174,0],[-.174,.223],[.173,.223],[.173,0]],fine?20:9)
  t.beam(steel,at(-.574,2.948,-.577),at(-.67,2.792,.48),.087,.095,.009)
  box(body,-.668,2.691,.455,.152,.221,.166,.019)
  if(!mid)return
  t.pipe(trim,at(-.798,2.687,.441),at(-.561,2.687,.441),.107,13)
  for(const s of [-1,1]){
    t.pipe(sleeve?quill:trim,at(-.573+s*.128,2.997,-2.227),at(-.573+s*.192,2.997,-2.227),
      web?.254:.263,fine?22:11)
    t.pipe(steel,at(-.573+s*.186,2.997,-2.227),at(-.573+s*.228,2.997,-2.227),.082,12)
    if(fine){
      t.pipe(boot,at(-.675+s*.077,2.688,.441),at(-.675+s*.115,2.688,.441),.119,16)
      for(let j=0;j<5;j++){
        const y=2.997+.152*Math.sin(j*Math.PI*.4),z=-2.227+.152*Math.cos(j*Math.PI*.4)
        t.pipe(steelBlue,at(-.573+s*.178,y,z),at(-.573+s*.202,y,z),.034,9)
      }
    }
  }
  if(fine)face(steelBlue,.406,2.616,-.203,.192,.177,.113,.031)
}
