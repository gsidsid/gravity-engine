import { add, X, Y, Z, type V } from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'
import { alloy, carbon, front, lateral, sides, socketHead } from '../form.ts'
import { scuff } from '../wear.ts'
import { type Bench, black, bronze, dust, gum, iron, label, ox, slate } from './fixtures.ts'
import { proof } from './proof.ts'

const rubber=metal.elastic(0x302e2c)
// Standard 210 mm card. The two drives have a gap of 0.6 mm, giving
// 0.25 mm of squeeze at each side of the loosely rolled backing paper.
export function transport(b:Bench){
  const {g,fine,theme}=b,n=fine?27:8
  const paper=theme==='alpine'?'viaduct':theme==='ice'?'intake':'salt'
  const dye=theme==='alpine'?iron:theme==='ice'?carbon:slate
  const c:V=[.375,.978,.627]
  const p=(x:number,y:number,z:number)=>add(c,[x,y,z])
  g.box(black,p(0,-.047,-.122),[.357,.227,.13],.013)
  g.box(dye,p(0,-.155,.052),[.337,.032,.284],.006)
  for(const s of sides){
    const roller=p(0,0,.035*s)
    g.band(alloy,roller,-.171,.177,.013,0,.002,n,lateral)
    g.band(rubber,roller,-.113,.113,.0347,0,.002,n,lateral)
    g.box(dye,p(.138*s,.003,-.026),[.033,.129,.228],.008)
    const anchor=p(.151*s,0,.035*s)
    g.band(black,anchor,-.041,.025,.026,0,.004,n,lateral)
    g.box(iron,p(.157*s,-.141,.062),[.027,.061,.262],.006)
    g.beam(black,p(.137*s,-.139,.018),p(.128*s,-.037,-.067),.034,.026)
    if(!fine)continue
    socketHead(g,p(.138*s,.014,.088),Z,.008)
    for(const t of sides){
      const p2=add(roller,[t*.123,0,0])
      g.band(s>0?bronze:iron,p2,-.008,.009,.032,0,.003,16,lateral)
    }
    socketHead(g,p(.157*s,-.11,.148),Y,.007)
  }
  g.box(gum,p(0,.044,.038),[.292,.039,.093],.005)
  if(theme==='alpine')g.box(ox,p(0,.044,.084),[.197,.028,.006],.002)
  label(b,p(0,.044,theme==='alpine'?.087:.0845),'PRINT',.021,dust)
  // Outermost emulsion is 0.1 mm proud of the front roller tangent.
  proof(b,paper,p(0,.001,.0004),front,.21,.132,.035,98)
  if(fine){
    scuff(g,p(-.13,-.139,.149),p(-.116,-.139,.086),Y,.004,45)
    for(let k=-4;k<=4;k++){
      const x=.024*k
      g.band(black,p(x,0,.035),-.002,.002,.0358,.031,.0004,16,lateral)
    }
    for(let i=0;i<7;i++)g.box(i===1?bronze:carbon,p(.145,-.071,.056-.011*i),[.016,.051,.003])
    socketHead(g,p(.177,0,.035),X,.009)
  }
}
