import type { Works } from '../../port/kit'
import { metal } from '../../port/metalwork'
import { Y, type Axes, type Coating, type V } from '../../vessel/geometry'
import { edgeWear } from './paint'
import type { Merchant } from './shops'
import { bronze, iron, nickel, pair, rubber, type Cheek } from './hangerKit'

// A channel folded back over a removable enamel plate. The rain hood
// projects at the top, the two lower folds stop short of the drain ends.
export function tray(b:Cheek){
  const {t,at,n,m,box,arm,pin,s,field,bead,wall}=b
  arm(-.071,.017,-.046,.069)
  box(iron,0,0,-.044,.651,.333,.038)
  box(wall,0,.023,-.029,.706,.397,.023)
  box(field,0,0,-.012,.668,.295,.024)
  box(bead,s*.019,.212,-.025,.672,.025,.102)
  box(iron,0,.18,-.013,.598,.046,.049)
  box(bead,0,-.184,-.019,.639,.036,.059)
  for(const a of pair){
    box(wall,a*.341,-.019,-.014,.021,.278,.049)
    pin(nickel,.311*a,.108,-.003,.011,.012)
    pin(nickel,.311*a,-.108,-.003,.011,.012)
    // Tab welded to the back of the channel, bent under the lower fold.
    box(bead,a*.251,-.182,-.051,.058,.122,.045)
    pin(rubber,a*.251,-.219,-.035,.012,.014)
  }
  edgeWear(t,m,at,n,.494,-.184,.0105)
  if(m.finish==='cement')box(iron,s*.352,.091,-.027,.039,.068,.043)
}

// A thin rolled rim spaced away from the roundel on four short lugs.
// Leave air in the annulus. The arms end behind the central boss.
export function bezel(b:Cheek){
  const {t,at,n,u,m,arm,pin,field,bead,wall}=b
  arm(-.048,.012,-.044,.088)
  const axis:Axes=[n,u,Y],c=at(0,0,0)
  const clock=m.business==='keys',mill=m.business==='mill'
  const width=clock?.345:mill?.317:.33
  const step=clock?32:mill?16:24
  const edge=mill?metal.grit(m.edge):bead
  t.band(iron,c,-.069,-.012,.214,0,0,step,axis)
  t.band(field,c,-.027,0,.221,0,0,step,axis)
  t.band(edge,c,-.046,.006,.242,.217,0,step,axis)
  t.band(edge,c,-.058,-.009,width,width-(clock?.021:.032),.006,step,axis)
  for(let i=0;i<4;i++){
    const a=Math.PI*(i*.5+(mill?.25:0)),x=Math.cos(a),y=Math.sin(a)
    t.beam(wall,at(.228*x,.228*y,-.031),at((width-.014)*x,(width-.014)*y,-.031),.029,.024)
    pin(clock?bronze:nickel,.23*x,.23*y,.003,.008,.009)
  }
  if(clock){
    // A second dark return on the inner rim of the dial.
    t.band(iron,c,-.037,-.022,width-.018,width-.035,0,step,axis)
  }
}

// Lens stock is reverse-painted on the back. A brake-formed cap sheds
// water away from the narrow side gaskets. The lantern's central fluted
// diffuser lights the street edge between the two etched trade faces.
export function housing(g:Works,m:Merchant,x:number,y:number,bead:Coating,wall:Coating){
  const t=g.g
  const outline=[[-.111,-.25],[.111,-.25],[.323,-.738],[.221,-.809],[-.221,-.809],[-.323,-.738]]
  const ring=(h:number,r:number):V[]=>outline.map(([a,d])=>[x+a*r,y+h,-.512+(d+.512)*r])
  const cover=(coat:Coating,h:number,r:number,k:number,v:number)=>{
    const lo=ring(h,r),hi=ring(k,v)
    t.face(lo,coat,[0,-1,0])
    t.face(hi,coat,Y)
    for(let i=0;i<lo.length;i++){
      const j=(i+1)%lo.length
      t.face([lo[i],lo[j],hi[j],hi[i]],coat,[lo[i][2]-lo[j][2],0,lo[j][0]-lo[i][0]])
    }
  }
  cover(iron,-.286,.978,.274,.978)
  cover(bead,.267,1.083,.305,1.083)
  cover(wall,.299,1.046,.371,.787)
  cover(wall,-.349,.771,-.303,1.034)
  cover(bead,-.309,1.069,-.269,1.069)
  t.box(iron,[x,y-.354,-.5],[.139,.046,.149])
  t.box(metal.optic(m.ink),[x,y-.376,-.5],[.098,.008,.109])
  t.box(wall,[x,y,-.259],[.197,.562,.058])
  t.box(metal.optic(m.ink),[x,y,-.228],[.137,.528,.014])
  for(const s of pair){
    t.pipe(iron,[x+s*.106,y-.289,-.248],[x+s*.106,y+.279,-.248],.019,8)
    t.box(metal.glass(m.edge),[x+s*.071,y,-.222],[.027,.539,.024])
  }
  t.box(bead,[x,y-.174,-.219],[.192,.023,.021])
}

export function lens(b:Cheek){
  const {box,field,bead,m,pin}=b
  box(rubber,0,.003,-.016,.506,.523,.022)
  box(field,0,0,-.007,.479,.49,.014)
  for(const a of pair){
    box(bead,a*.244,0,-.003,.016,.551,.027)
    box(metal.glass(m.edge),0,a*.229,.001,.449,.014,.01)
    pin(nickel,a*.216,.247,-.011,.008,.015)
  }
}
