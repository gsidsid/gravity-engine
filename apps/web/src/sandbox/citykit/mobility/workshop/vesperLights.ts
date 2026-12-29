import { type Car, sides, seal, alloy, steel } from '../../../urban/fleet/schedule'
import { type V, type Coating } from '../../../vessel/geometry'
import { coat } from '../../../port/kit'
import { type Lip, press as mill } from '../../../port/metalwork'
import { press } from '../motor/pressingDie'
import { wingGuide, tailWindow } from './vesperEnds'
import { diode, brake } from '../../../motorpool/shop'
import { end } from '../heavy/form'
import { sheet } from '../motor/die'
import { orbit, fog, cast, silver, flint } from './marqueShell'
import { garnet, coal } from './shop'

// The lamp is the aperture. Every lens fragment and internal
// reflector terminates inside the drawn waist of the fastback. The
// two fixed turn and stop planes register at the same depth as the
// older running chassis, even on the short drawing.
function tail(b:Car,q:number){
  const course=tailWindow(b,q)
  const rows=course.map(({x,lo,hi,point})=>{
    const corner=Math.min(1,Math.max(0,(x-.768)/.124))
    const shoulder=Math.min(1,Math.max(0,(x-.254)/.076))
    const height=.589+.012*(x-.281)+.01*corner
    const half=.004+.0055*shoulder-.0049*corner
    const a=height-half,c=height+half
    const low=lo+.003,high=hi-.003
    const p=(k:number,d:number)=>point(low+k*(a-low),d)
    const r=(k:number,d:number)=>point(c+k*(high-c),d)
    const tip=(y:number):V=>{
      const v=point(y,-.0015)
      if(x>=.281&&x<=.768)v[2]=-2.445
      return v
    }
    return [
      p(0,.022),p(.032,.011),p(.09,.006),
      p(.179,.007),p(.206,.011),p(.363,.014),
      p(.417,.009),p(.505,.006),p(.56,.006),
      p(.606,.012),p(.802,.014),p(.853,.012),p(.932,.005),
      tip(a),tip(c),r(.107,.004),r(.241,.008),
      r(.367,.01),r(.483,.005),r(.594,.005),
      r(.694,.009),r(.83,.012),r(.933,.006),r(1,.009),r(1,.021),
    ]
  })
  const lay=(m:Coating,i:number,j:number)=>press(b,m,rows,-q,i,j)
  const light=(i:number,j:number,mode:number)=>{
    const p=rows[i],r=rows[i+1]
    if(!mode){press(b,orbit,[p,r],-q,j,j+1);return}
    const normal:V=[q*(r[j][2]-p[j][2]),0,-q*(r[j][0]-p[j][0])]
    b.rig.skin(mode===9?0xffac37:0xff2d22,[p[j],r[j],r[j+1],p[j+1]],normal,mode)
  }
  for(let i=0;i<rows.length-1;i++){
    const x=course[i].x
    light(i,13,x<.281?0:x<.693?brake:x<.712?0:x<.793?9:0)
    light(i,18,x>=.31&&x<.768?brake:0)
  }
  if(!b.fine){
    const lite=rows.map(r=>b.mid?[r[0],r[2],r[4],r[7],r[8],r[10],r[12],r[13],r[14],r[16],r[18],r[19],r[22],r[24]]:
      [r[0],r[3],r[10],r[13],r[14],r[18],r[19],r[24]])
    if(!b.mid){
      press(b,coal,lite,-q,0,1)
      press(b,orbit,lite,-q,1,3)
      press(b,coal,lite,-q,4,5)
      press(b,coal,lite,-q,6,7)
      return
    }
    press(b,coal,lite,-q,0,2)
    press(b,orbit,lite,-q,2,3)
    press(b,garnet,lite,-q,3,4)
    press(b,coal,lite,-q,4,6)
    press(b,garnet,lite,-q,6,7)
    press(b,orbit,lite,-q,8,10)
    press(b,coal,lite,-q,11,13)
    return
  }
  lay(fog,0,1);lay(flint,1,2);lay(orbit,2,4)
  lay(coal,4,6);lay(garnet,6,8);lay(orbit,8,9)
  lay(coal,9,11);lay(fog,11,12);lay(garnet,12,13)
  lay(garnet,14,15);lay(orbit,15,17);lay(garnet,17,18)
  lay(fog,19,21);lay(orbit,21,22);lay(flint,22,23)
  lay(coal,23,24)
}

function projector(b:Car,s:number,x:number,y:number,width:number,height:number){
  const {fine,t}=b
  const center:V=[s*x,y,2.411]
  const r=height*.417
  const outer:Lip[]=[
    [-.052,width+.012,height+.01,r+.001],
    [.008,width+.01,height+.007,r+.002],
    [.016,width+.004,height+.004,r,cast],
    [.016,width,height,r-.002,fine?alloy:steel],
    [.011,width-.006,height-.006,r-.003,seal],
    [.009,width-.008,height-.008,r-.004,orbit],
  ]
  mill(t,coal,center,outer,fine?4:1,true)
  if(!fine)return
  // Pressure-formed blue lens, with an exposed crescent of the inner
  // reflector below it. Neither trim nor lens is used as an emitter.
  const radius=.31*height
  t.turn(fog,center,[[.008,radius],[.014,radius],[.018,radius*.71],[.019,0]],18,end(1))
  t.turn(steel,center,[[.007,radius+.0025],[.013,radius+.0025],[.014,radius]],18,end(1))
  for(const q of sides){
    const u=x+s*q*(width*.5-.011)
    t.beam(flint,[s*u,y-.006,2.416],[s*u,y+.005,2.424],.003,.004)
  }
}

// The illuminated surface has its own chart. Its folded glass backing
// reaches the pocket, with separate end caps and nickel cut-off edges.
// Keep every scheduled throw sample on the original 2.445 m plane.
function strip(b:Car,s:number,knots:number[][],amber=false){
  const duty=amber?9:diode
  const rows=knots.map(([x,y,h])=>{
    const p=(v:number,z:number):V=>[s*x,y+v,z]
    return [p(-.002,2.364),p(0,2.441),p(0,2.445),p(h,2.445),p(h,2.441),p(h+.003,2.364)]
  })
  // A continuous sector chart. Starting a fresh UV band on every
  // bent segment would darken every join and multiply the LED count.
  const first=knots[0][0],span=knots[knots.length-1][0]-first
  const optic=coat(amber?0xff982d:0xd8ecff),v=-4-2*duty
  for(let j=0;j<rows.length;j++){
    const u=.018+.192*(knots[j][0]-first)/span
    const i=b.t.vertex(rows[j][2],[0,0,1],optic,u,v)
    b.t.vertex(rows[j][3],[0,0,1],optic,u,v-1)
    if(j&&s>0)b.t.idx.push(i-2,i-1,i,i,i-1,i+1)
    if(j&&s<0)b.t.idx.push(i-2,i,i-1,i,i+1,i-1)
  }
  press(b,amber?garnet:cast,rows,s,0,1)
  press(b,amber?garnet:fog,rows,s,1,2)
  press(b,silver,rows,s,3,4)
  press(b,coal,rows,s,4,5)
  for(const j of [0,rows.length-1]){
    const r=rows[j]
    const normal:V=[j?s:-s,0,0]
    b.t.face([r[0],r[1],r[4],r[5]],seal,normal)
    b.t.face([r[1],r[2],r[3],r[4]],seal,normal)
  }
}

function dipped(b:Car,s:number){
  const {t,fine,mid}=b
  strip(b,s,mid?[
    [.254,.584,.009],[.301,.58,.016],[.404,.58,.018],[.607,.585,.018],
    [.676,.588,.017],[.702,.595,.01],
  ]:[[.261,.581,.014],[.689,.588,.018]])
  strip(b,s,[[.714,.584,.019],[.747,.585,.02],[.766,.588,.015]],true)
  if(!mid)return
  wingGuide(b,s)
  projector(b,s,.479,.544,.096,.052)
  projector(b,s,.595,.547,.111,.054)
  const p=(x:number,y:number,z:number):V=>[s*x,y,z]
  // Inboard ribs are shallow, with a deeper set in the outer collector.
  // Their pressure faces catch light individually below the signaller.
  for(const [start,n,dx,lift] of [[.314,fine?6:3,.106,-.009],[.672,fine?5:3,.081,.018]]){
    for(let j=0;j<n;j++){
      const u=j/n,x=start+u*dx,y=.529+u*lift
      const toe=p(x,y,2.397),heel=p(x-.012,y-.003,2.358)
      const top=p(x+.015,.576,2.421),back=p(x+.006,.574,2.357)
      sheet(b,cast,heel,toe,top,back,[s,0,0])
      const a=p(x+.004,y+.001,2.398),c=p(x+.019,.576,2.422)
      sheet(b,steel,toe,top,c,a,[0,0,1])
      if(fine)sheet(b,seal,a,c,back,heel,[-s,0,0])
    }
  }
  if(!fine)return
  // Eyebrow reflector enters both ends of the visor. Both the warm
  // metal undercut and its stepped hood follow the rising return.
  const rows=[[.265,.617,2.38],[.331,.625,2.418],[.5,.633,2.419],
    [.68,.64,2.412],[.77,.642,2.396],[.806,.641,2.338]]
    .map(([x,y,z])=>[p(x,y-.006,z-.077),p(x,y-.003,z),p(x,y+.001,z+.001),p(x,y+.008,z-.071)])
  press(b,seal,rows,s,0,1)
  press(b,alloy,rows,s,1,2)
  press(b,cast,rows,s,2,3)
  if(b.theme==='ice')t.beam(alloy,p(.411,.51,2.36),p(.692,.519,2.419),.005,.009)
}

export function vesperLights(b:Car){
  for(const s of sides){
    dipped(b,s)
    tail(b,s)
  }
}
