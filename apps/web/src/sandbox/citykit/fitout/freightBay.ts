import { type Bench, brass, hands, iron, nickel, seal, steel } from './supportsKit'
import { station, zinc, drain, slag, shoe, tar, mesh } from './ballastKit'
import { type Coating, Y, X, Z } from '../../vessel/geometry'

// A single removable expansion cover on the outer freight bay. The
// middle clamp slides behind its neighbours. Do not put fasteners
// through the exposed 54 mm expansion slot between the ceramic skins.
function girderSlip(a:Bench,x:number,hand:number,dry:boolean){
  const {block,fold,nut}=station(a.t,a.at(x,0,dry?1.969:2.031),Z)
  if(dry){
    block(iron,0,1.331,5.447,5.736,-.009,.021)
    for(const s of hands){
      const u=.51*s
      fold(s===hand?slag:shoe,u,.193,[[5.432,.011],[5.457,.093],[5.674,.093],[5.717,.011]],true)
      if(a.fine)nut(zinc,u,5.574,.093,.054)
    }
    fold(tar,0,.858,[[5.514,.013],[5.533,.052],[5.628,.052],[5.656,.013]],true)
    if(a.fine){
      block(brass,hand*.251,.228,5.563,5.602,.042,.079)
      block(slag,-hand*.263,.186,5.526,5.631,.044,.085)
    }
  }else{
    block(tar,hand*.04,1.15,5.392,5.547,-.012,.012)
    fold(drain,-hand*.116,.713,[[5.406,.009],[5.424,.045],[5.512,.045],[5.532,.009]],true)
    block(iron,hand*.364,.391,5.414,5.515,.006,.053)
    if(a.fine){
      block(zinc,hand*.341,.291,5.443,5.49,.039,.059)
      nut(shoe,hand*.409,5.468,.059,.033,.012)
      nut(brass,-hand*.311,5.468,.045,.044)
    }
  }
}

// Open folds on the underside return into the body along both long
// edges. The shorter ends finish inside the slide guides or the hinge.
function louver(a:Bench,m:Coating,x:number,y:number,z:number,w:number,reach:number){
  const {t,at}=a
  const edge=(u:number)=>[at(u,y,z),at(u,y-.035,z+.03),at(u,y-.035,z+.054),at(u,y,z+reach)]
  const l=edge(x-.5*w),r=edge(x+.5*w)
  for(let i=1;i<4;i++)t.face([l[i-1],r[i-1],r[i],l[i]],m,[0,-1,0])
}

// The return-side lid is split for screen access. Opposite it, the
// cast drain sump can drop as a single pan on a full-width hinge. Its
// stub pipe reaches the underside of the original copper collector.
function wetBay(a:Bench,x:number,s:number,service:boolean){
  const {t,at,box,fine}=a
  box(iron,x,5.289,1.029,2.216,.138,1.275)
  // The rear sill is fixed. Keeping the leaf short leaves 110 mm
  // to the top of the window moulding at full swing.
  box(shoe,x,5.211,.724,1.97,.109,.483)
  box(tar,x,5.225,1.279,1.732,.038,.62)
  box(shoe,x,5.234,1.644,2.319,.078,.141)
  box(service?drain:mesh,x,5.162,1.332,1.662,.056,.682)
  for(const k of hands)box(drain,x+k*.65,5.178,1.682,.144,.063,.116)
  if(!fine)return
  t.pipe(brass,at(x+s*.631,5.319,1.416),at(x+s*.631,5.554,1.416),.081,9)
  t.pipe(steel,at(x+s*.631,5.346,1.416),at(x+s*.631,5.412,1.416),.118,10)
  t.pipe(nickel,at(x-1.02,5.207,1.722),at(x+1.02,5.207,1.722),.044,10)
  for(const k of hands){
    const end=x+k*.914
    box(steel,end,5.194,1.068,.148,.141,1.143)
    box(iron,end,5.216,1.676,.154,.183,.216)
    const lock=x+k*.691
    box(shoe,lock,5.154,.919,.164,.063,.233)
    // D-ring latch sits flat against the display side of the lid.
    t.turn(brass,at(lock,5.149,.869),[[0,.048],[.037,.048],[.037,.028],[.021,.028]],
      8,[[0,-1,0],X,Z])
    box(nickel,lock,5.124,.955,.037,.03,.117)
  }
  if(service){
    const p=x-s*.201
    box(tar,p,5.136,1.322,.951,.023,.513)
    box(shoe,p,5.127,1.321,.887,.024,.443)
    box(steel,p,5.119,1.317,.276,.021,.133)
    for(const k of hands)box(drain,x+k*.764,5.14,1.362,.071,.051,.52)
  }else{
    box(shoe,x,5.141,1.307,.054,.068,.601)
    for(const k of hands)box(shoe,x+k*.785,5.15,1.324,.089,.087,.582)
    for(let j=0;j<5;j++)louver(a,j===4?zinc:drain,x,5.149,1.038+j*.116,1.534,.105)
  }
}

// The deep desert visor extends 2.265 m out from the glass line.
// Keep the manifold under cover, but route both runners out around
// the end of the beam. The filter is pulled 390 mm towards the street
// without hitting the visor or extending past the building line.
function dryBay(a:Bench,x:number,s:number,service:boolean){
  const {t,at,box,fine}=a
  const lip=2.187
  const {block,fold,nut,nosing}=station(t,at(x,0,lip),Z)
  if(fine){
    for(const k of hands){
      const line=x+k*.919,z=.866+k*.184
      box(shoe,line,5.268,1.318,.168,.133,1.443)
      t.pipe(k===s?brass:seal,at(line,5.307,z),at(line,5.451,z),.055,7)
      box(steel,line,5.21,1.356,.091,.074,1.422)
    }
    box(iron,x,5.324,1.996,2.534,.184,.357)
    box(shoe,x,5.633,2.096,2.341,.123,.274)
  }
  block(mesh,0,2.314,5.196,5.667,fine?-.116:-.317,.081)
  if(fine)block(iron,.422*s,.137,5.211,5.622,.061,.194)
  for(const k of hands)block(iron,k*1.128,.206,5.18,5.703,-.082,.213)
  fold(slag,0,2.491,[[5.585,.055],[5.594,.241],[5.66,.241],[5.726,-.041]],true)
  fold(shoe,0,2.447,[[5.124,-.132],[5.124,.142],[5.185,.226],[5.26,.226],[5.26,-.132]],true)
  const u=s*.758
  block(service?shoe:slag,u,fine?.601:.824,5.237,5.593,.059,.121)
  const n=fine?5:3
  for(let i=0;i<n;i++){
    const y=5.254+i*.34/n
    // Open dust eaves. The vertical cleats overlap both short ends.
    fold(i===0?slag:i===n-1?zinc:steel,-s*.337,1.414,
      [[y,.069],[y+.004,.171],[y+.019,.186],[y+.341/n,.072]])
  }
  if(!fine)return
  const j=s*.317
  nosing(slag,-j,5.208,1.37,.204,.244,s>0?1:0)
  for(const k of hands){
    block(tar,k*1.129,.118,5.327,5.516,.191,.228)
    nut(zinc,k*1.129,5.428,.228,.043)
    if(service){
      // Recessed dry-break ports with a pierced outer collet.
      const q=x+u+k*.134
      t.turn(k===s?brass:steel,at(q,5.407,lip+.088),
        [[0,.107],[.119,.107],[.134,.092],[.134,.073],[.069,.073]],10,[Z,X,Y])
      t.turn(iron,at(q,5.407,lip+.097),[[0,.077],[.067,.077],[.067,0]],9,[Z,X,Y])
    }else{
      block(iron,u+k*.184,.137,5.298,5.539,.106,.187)
      nut(brass,u+k*.184,5.363,.187,.041)
      block(shoe,u+k*.186,.07,5.432,5.529,.174,.24)
    }
  }
  if(service)block(zinc,u,.371,5.544,5.568,.104,.158)
  else block(nickel,u,.41,5.466,5.519,.213,.268)
}

// Hammer Yard has two independent services outside the leased shop
// bays. Span is the spacing between the real cross girders. Everything
// stays inside the 2.85 m plot return and above the existing displays.
export function freightBay(a:Bench,x:number,span:number,hand:number,hot:boolean,service:boolean){
  girderSlip(a,x,hand,hot)
  if(hot)dryBay(a,x+span*hand*.3335,hand,service)
  else wetBay(a,x+span*hand*.087,hand,service)
}
