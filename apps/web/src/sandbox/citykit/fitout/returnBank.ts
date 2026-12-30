import { metal } from '../../port/metalwork'
import { X,Y,Z,type Coating,type V } from '../../vessel/geometry'
import { hands, seal, gun, nickel, steel, brass, porcelain, iron, oxide } from './supportsKit'
import type { Bay } from './courtBay'

export const burnished=metal.turned(0xc6c6bb)
export const bead=metal.satin(0x777b76)
const paper=metal.ceramic(0xd2ceb7)
const pad=metal.glass(0x17252a)
const transfer=metal.ceramic(0x858478)

// A brake-folded part described from the top back edge over the drip
// lip to the underside. The side edges are trapped in the jambs.
export function brake(r:Bay,x:number,w:number,points:[number,number][],stock:Coating[]){
  const {t,at}=r
  const a=x-w*.5,b=x+w*.5
  for(let j=1;j<points.length;j++){
    const [h,z]=points[j-1],[v,d]=points[j]
    const n:V=[0,d-z,h-v]
    t.face([at(a,h,z),at(b,h,z),at(b,v,d),at(a,v,d)],stock[j-1]??stock[0],n)
  }
}

export function rivet(r:Bay,x:number,h:number,z:number,rad=.009){
  r.t.turn(nickel,r.at(x,h,z),[[-.003,rad],[.002,rad],[.004,rad*.74],[.004,0]],6,[Z,X,Y],.26,Math.PI*2+.26)
}

// A 58 mm thermal receipt, still caught by the knife. Ink and blank
// margins are cut into the same folded sheet to hold up close to glass.
function docket(r:Bay,x:number,h:number,z:number){
  const stops=[
    [.003,-.006],[.002,.004],[-.001,.011],[-.009,.017],
    [-.014,.019],[-.019,.02],[-.022,.02],[-.028,.019],
    [-.031,.0184],[-.038,.017],[-.047,.0163],[-.052,.0173],
  ]
  const row=(k:number,q:number)=>{
    const [v,d]=stops[k]
    return r.at(x+.058*(q-.5),h+v,z+d)
  }
  for(let j=1;j<stops.length;j++){
    const line=(a:number,b:number,m:Coating)=>r.t.face(
      [row(j-1,a),row(j-1,b),row(j,b),row(j,a)],m,Z)
    // The first fold actually leaves the slot horizontally.
    if(j<3){
      const dy=stops[j-1][0]-stops[j][0],dz=stops[j][1]-stops[j-1][1]
      r.t.face([row(j-1,0),row(j-1,1),row(j,1),row(j,0)],paper,[0,dz,dy])
    }else if(j===4||j===6||j===8){
      const end=j===6?.48:j===8?.88:.684
      line(0,.102,paper);line(.102,end,j===4?gun:transfer);line(end,1,paper)
    }else if(j===10){
      const bars=[0,.17,.241,.313,.443,.467,.502,.551,.626,.78,.826,1]
      for(let k=1;k<bars.length;k++)line(bars[k-1],bars[k],k%2?paper:iron)
    }else line(0,1,paper)
  }
}

// Common tray deposit equipment. Keep the pad below the wet lip on
// the approach side. The tear rail and the paper roll have separate
// replaceable parts. All visible indications are caught light.
export function ticket(r:Bay,x:number,h:number,z:number){
  const {b,t,at,box,panel}=r
  const side=b.ice?-1:1
  const a=x+side*.087,c=x-side*.061
  panel(seal,x,h,z,.304,.142,.015,.012)
  panel(b.ice?gun:b.dry?oxide:steel,x,h+.001,z+.008,.296,.132,.016,.009)
  panel(nickel,a,h+.003,z+.017,.104,.105,.014,.016)
  panel(pad,a,h+.003,z+.024,.097,.098,.012,.014)
  // Raised tapped-card mark. A short arc inlaid at the seat of each
  // radius picks up the overhead tube without adding an emitter.
  const mark=at(a-.013,h+.003,z+.03)
  for(const radius of [.015,.025,.036]){
    t.turn(porcelain,mark,[[-.001,radius+.002],[.0016,radius+.002],
      [.0016,radius-.002],[-.001,radius-.002]],6,[Z,X,Y],-.951,.951)
  }
  t.turn(b.ice?brass:nickel,mark,[[-.002,.006],[.0025,.006],[.0025,0]],8,[Z,X,Y])
  box(iron,c,h-.005,z+.017,.142,.097,.014)
  box(seal,c,h+.016,z+.025,.099,.026,.011)
  brake(r,c,.119,[[h+.04,z+.013],[h+.04,z+.034],[h+.033,z+.043],[h+.028,z+.043],
    [h+.028,z+.019]],[bead,burnished,nickel,gun])
  docket(r,c,h+.015,z+.03)
  for(const s of hands)rivet(r,c+s*.061,h-.035,z+.024,.005)
}

// The fascia divisions align with the wash door and the filter. A
// narrow removable grease rail shields the curtain clamping screws.
// Both parts are outside the swept field of the task lamp.
export function collector(r:Bay,x:number,drive:number){
  const {b,box}=r
  const stock=b.ice?steel:b.dry?brass:gun
  const centre=x+(b.ice?-.372:.372)
  const y=2.108
  box(gun,x,y,.169,2.978,.127,.023)
  const cover=(u:number,width:number,hand:number)=>{
    brake(r,u,width,[[y+.059,.174],[y+.059,.187],[y+.052,.197],
      [y-.032,.197],[y-.049,.19],[y-.051,.175]],[iron,nickel,stock,bead,seal])
    for(const s of hands){
      const p=u+s*(width*.5-.057)
      box(iron,p,y+.002,.198,.037,.072,.011)
      if(hand===s)rivet(r,p,y+.019,.203,.0075)
    }
  }
  cover(centre,2.178,b.ice?1:-1)
  cover(centre+(b.ice?1:-1)*1.46,.718,b.ice?-1:1)
  const span=b.ice?1.678:b.dry?1.804:1.587
  box(iron,drive,1.897,-.472,span+.041,.079,.061)
  const n=b.ice?2:b.dry?4:3
  for(let i=0;i<n;i++){
    const u=drive+span*((i+.5)/n-.5)
    brake(r,u,span/n-.013,[[1.931,-.453],[1.929,-.421],[1.924,-.41],
      [1.894,-.408],[1.884,-.451]],[gun,nickel,stock,seal])
  }
  for(const s of hands){
    const u=drive+s*.857
    box(bead,u,1.806,-.394,.064,.072,.039)
    rivet(r,u,1.815,-.3745,.0095)
  }
}
