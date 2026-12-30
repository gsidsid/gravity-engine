import { X,Y,Z,type V } from '../../vessel/geometry'
import { hands, seal, gun, brass, nickel, iron, steel, green } from './supportsKit'
import { brake, bead, burnished, ticket, rivet } from './returnBank'
import type { Bay } from './courtBay'

// Utensil basket. Cut three banks of drain holes through the front half
// of the drawing. Return the cut edges to the inner wall, including the
// tiny top lands that hold a line of reflected light on the rolled rim.
function strainer(r:Bay,x:number){
  const {at,t}=r
  const p=at(x,1.507,-.261)
  // The lower curl seats in the sink. Use a single swaged upper lip
  // so the old rolled and inner faces cannot intersect near the seam.
  t.turn(bead,p,[[0,.215],[.034,.218],[.034,.212],[.028,0]],32,[Y,Z,X])
  t.turn(burnished,p,[[.187,.235],[.199,.238],[.205,.242],
    [.213,.238],[.216,.229],[.187,.229]],32,[Y,Z,X])
  const ring=(i:number,y:number,d:number):V=>{
    const a=i*Math.PI/16
    const w=.218+.017*(y-.034)/.153+d
    return at(x+Math.sin(a)*w,1.507+y,-.261+Math.cos(a)*w)
  }
  for(let i=-8;i<24;i++){
    const a=(i+.5)*Math.PI/16
    const wall=(low:number,high:number)=>{
      const outer=[ring(i,low,0),ring(i+1,low,0),ring(i+1,high,0),ring(i,high,0)]
      t.face(outer,steel,[Math.sin(a),-.11,Math.cos(a)])
      const inner=[ring(i,low,-.006),ring(i+1,low,-.006),ring(i+1,high,-.006),ring(i,high,-.006)]
      t.face(inner,iron,[-Math.sin(a),.11,-Math.cos(a)])
    }
    if(i>=8||i%2){wall(.034,.187);continue}
    let lo=.034
    for(const start of [.056,.102,.148]){
      const end=start+.024
      wall(lo,start)
      for(const s of hands){
        const j=s>0?i:i+1,h=s>0?start:end
        t.face([ring(j,start,0),ring(j,end,0),ring(j,end,-.006),ring(j,start,-.006)],
          bead,[s*Math.cos(a),0,-s*Math.sin(a)])
        t.face([ring(i,h,0),ring(i+1,h,0),ring(i+1,h,-.006),ring(i,h,-.006)],
          s>0?nickel:seal,[0,s,0])
      }
      lo=end
    }
    wall(lo,.187)
  }
}

export function potWash(r:Bay,x:number){
  const {t,at,box}=r
  box(green,x,1.589,-.928,.811,1.016,.36)
  box(steel,x+.019,1.297,-.336,.721,.412,1.034)
  box(seal,x,1.48,-.331,.629,.069,.861)
  strainer(r,x)

  // Twin rising mains carry a replaceable shower rose. The larger
  // ferrules straddle the wet seal, above the edge of the sink.
  for(const s of hands){
    const u=x+s*.277
    t.pipe(nickel,at(u,1.447,-.477),at(u,1.874,-.477),.026,12)
    box(iron,u,1.851,-.465,.089,.097,.114)
    t.turn(gun,at(u,1.522,-.477),[[-.036,.044],[.031,.044],[.047,.032],[.051,.019]],10,[Y,Z,X])
    t.turn(brass,at(u,1.566,-.477),[[-.008,.037],[.004,.036],[.011,.024]],8,[Y,Z,X])
    rivet(r,u,1.847,-.408,.013)
  }
  t.pipe(nickel,at(x-.304,1.851,-.449),at(x+.306,1.851,-.449),.023,12)
  t.turn(brass,at(x,1.852,-.431),[[-.038,.041],[.081,.041],[.091,.033],
    [.114,.033],[.123,.024]],10,[Z,X,Y])
  t.pipe(bead,at(x,1.85,-.32),at(x,1.85,-.188),.027,10)
  t.turn(steel,at(x,1.851,-.201),[[-.069,.027],[-.065,.081],[-.055,.083],
    [-.046,.076],[-.027,.044],[.014,.034],[.021,0]],12,[Y,Z,X])
  t.turn(nickel,at(x,1.804,-.201),[[-.012,.078],[-.008,.086],[.002,.074]],12,[Y,Z,X])
  // A sprung filter access drawer sits just below the rolled wet edge.
  box(gun,x+.007,1.283,.18,.664,.317,.051)
  box(green,x+.007,1.287,.206,.638,.293,.018)
  ticket(r,x+.062,1.268,.215)
  brake(r,x+.013,.676,[[1.481,.156],[1.467,.238],[1.455,.25],
    [1.429,.249],[1.425,.237],[1.426,.164]],[bead,burnished,nickel,iron,seal])
  box(iron,x-.198,1.269,.217,.118,.126,.02)
  for(let j=0;j<3;j++){
    const h=1.244+.031*j
    brake(r,x-.198,.097,[[h+.012,.219],[h+.007,.239],[h-.011,.238],[h-.014,.222]],
      [nickel,steel,seal])
  }
  for(const s of hands){
    const u=x+s*.239
    box(steel,u,1.395,.227,.08,.059,.05)
    t.turn(brass,at(u,1.388,.252),[[-.007,.019],[.011,.019],[.014,.012],[.014,0]],10,[Z,X,Y])
    box(steel,u+s*.009,1.381,.268,.011,.044,.012)
  }
}
