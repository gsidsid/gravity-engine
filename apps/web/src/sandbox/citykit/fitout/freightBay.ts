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

// The dust cartridge hangs from the web on two independent slide
// rails. Both feeds run to real hydraulic lines. One bay services
// them from the front. The other is a quick-release filter drawer.
function dryBay(a:Bench,x:number,s:number,service:boolean){
  const {t,at,box,fine}=a
  box(shoe,x,5.283,1.003,2.616,.107,1.251)
  box(mesh,x,5.207,.991,2.241,.077,1.062)
  box(slag,x,5.241,1.597,2.564,.114,.281)
  for(const k of hands){
    const rail=x+k*1.117
    box(iron,rail,5.196,1.058,.161,.117,1.322)
    if(!fine)continue
    const line=x+k*.919,z=.866+k*.184
    t.pipe(k===s?brass:seal,at(line,5.313,z),at(line,5.451,z),.055,7)
    box(steel,rail,5.141,1.029,.087,.039,1.119)
    box(slag,rail,5.194,1.692,.187,.148,.182)
    if(service){
      // The port rim and inset seat share one lathed section. Keep
      // the upper edge below the existing longitudinal beam flange.
      const q=x+k*.782
      box(iron,q,5.205,1.703,.372,.151,.142)
      t.turn(k===s?brass:steel,at(q,5.197,1.76),
        [[0,.066],[.083,.066],[.098,.052],[.098,.039],[.057,.039],[.057,0]],10,[Z,X,Y])
    }
  }
  if(!fine)return
  for(let j=0;j<7;j++)louver(a,j===0?slag:steel,x,5.181,.492+j*.141,2.117,.134)
  box(iron,x+s*.258,5.163,.984,.103,.063,1.036)
  const p=station(t,at(x,0,1.7375),Z)
  if(service){
    p.block(shoe,0,.672,5.146,5.253,-.078,.024)
    p.block(zinc,0,.325,5.183,5.212,.017,.049)
  }else{
    // Recessed pull with two over-centre dogs. Each handle stands
    // forward of the front strip and is fed back into both guides.
    for(const k of hands){
      p.block(iron,k*.467,.185,5.154,5.25,-.021,.069)
      p.nut(brass,k*.467,5.206,.069,.032)
      p.block(shoe,k*.877,.149,5.165,5.266,-.03,.047)
    }
    p.block(zinc,0,.834,5.19,5.223,.044,.084)
  }
}

// Hammer Yard has two independent services outside the leased shop
// bays. Span is the spacing between the real cross girders. Everything
// stays within the 2.105 m fascia and above the existing display frames.
export function freightBay(a:Bench,x:number,span:number,hand:number,hot:boolean,service:boolean){
  girderSlip(a,x,hand,hot)
  if(hot)dryBay(a,x+span*hand*.301,hand,service)
  else wetBay(a,x+span*hand*.087,hand,service)
}
