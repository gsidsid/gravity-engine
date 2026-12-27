import { type Yard, ink, rib, sides, zinc } from '../../urban/admiralty/works'
import { metal } from '../../port/metalwork'
import { jamb, legend, slab, weld } from '../fabric/armour'
import { bronze, copper, frost, shade } from './finishes'

const canvas=metal.cord(0xb69d78)
const valve=metal.enamel(0x963e2f)

// The open fire bay, looped hose, hydrant and sealed cartridge case stand
// off the inside of the ticket lobby wall, clear of both approach aisles.
export function firePoint(d:Yard) {
  const {box,t,fine,ice,dry}=d
  slab(d,[0,1.44,4.138,2.566,.217],-.106,.152,d.service,.071,weld)
  slab(d,[-.612,1.331,2.38,1.842,.123],.097,.221,ink,.048)
  jamb(d,[-.612,1.331,2.384,1.843,.109],.158,.596,.082,d.lip)
  slab(d,[1.248,1.331,1.142,1.849,.088],.129,.682,shade,.069,weld)
  slab(d,[1.248,1.331,.999,1.654,.077],.594,.746,dry?copper:d.hull,.058)
  box(ink,1.541,1.241,.753,.164,.394,.069)
  box(zinc,1.534,1.219,.796,.071,.274,.129)
  box(rib,-.242,2.456,.16,2.976,.316,.126)
  legend(d,'FIRE',-.26,2.457,.243,1.054,.231,frost)
  box(valve,1.517,2.451,.171,.534,.304,.151)
  box(ice?frost:d.fire,1.516,2.451,.253,.354,.101,.073)

  const x=-.992,y=1.322,n=fine?36:14
  t.pipe(valve,[x,y,.188],[x,y,.362],.664,n)
  t.pipe(canvas,[x,y,.341],[x,y,.613],.584,n)
  t.pipe(valve,[x,y,.589],[x,y,.649],.647,n)
  t.pipe(ink,[x,y,.638],[x,y,.668],.488,n)
  t.pipe(bronze,[x,y,.656],[x,y,.729],.158,fine?20:9)
  t.pipe(zinc,[x,y,.714],[x,y,.781],.079,6)
  const h=.236
  t.pipe(weld,[h,.531,.383],[h,2.141,.383],.083,n)
  for (const a of [.733,1.934]) {
    box(rib,h,a,.32,.471,.128,.287)
    t.pipe(bronze,[h,a-.078,.383],[h,a+.078,.383],.119,fine?16:8)
  }
  t.pipe(bronze,[h,1.394,.399],[h,1.394,.644],.098,12)
  t.pipe(valve,[h-.196,1.394,.62],[h+.196,1.394,.62],.042,8)
  if(!fine)return
  for(let i=0;i<6;i++){
    const a=i*Math.PI/3
    t.beam(valve,[x+Math.cos(a)*.115,y+Math.sin(a)*.115,.661],
      [x+Math.cos(a)*.544,y+Math.sin(a)*.544,.661],.071,.057)
  }
  for(const s of sides){
    for (const q of sides) {
      const u=1.248+s*.361, v=1.331+q*.679
      t.pipe(zinc,[u,v,.712],[u,v,.781],.026,6)
    }
    box(weld,.757,1.344+s*.499,.756,.111,.108,.159)
  }
  if (ice) {
    // Heat tape on the exposed return pipe and its junction box.
    t.pipe(d.feature,[h-.078,.626,.411],[h-.078,2.043,.411],.027,8)
    box(d.service,h-.166,1.733,.292,.239,.172,.288)
  } else for(let i=0;i<4;i++)box(shade,1.228,.833+.082*i,.747,.517,.026,.031)
}
