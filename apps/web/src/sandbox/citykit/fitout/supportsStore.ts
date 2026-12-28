import type { Site } from '../../urban/fronts/site'
import type { Coating } from '../../vessel/geometry'
import { bench, brass, felt, gun, hands, iron, nickel, seal, shell, steel } from './supportsKit.ts'

// The back is a full-height masonry return. Set the service riser off
// centre so its clips remain accessible beside the glazing stop. A
// lighter rib and metering hatch distinguish sheltered arcade tenants.
export function shopJamb(b:Site,q:number,w:number,s:number,trim:Coating,inside:boolean) {
  const h=b.ceiling
  const key=(inside?b.plan.hall:b.plan.street)[s<0?0:1][0]
  const {box,shoe,panel,t,at,stud}=bench(b.t,b.ice?'ice':b.dry?'badlands':'alpine',key,q,0,true)
  const x=s*w, duct=x*.218, post=-x*(inside?.102:.136)
  const cap=h-(inside?.353:b.ice?.745:.479)
  const water=b.ice?.713:inside?.417:.552
  // Separate plinth, compressible isolation strip and straight lintel
  // return. A sill immediately above the boot shields the meter seal.
  shoe(b.dry?b.shade:b.p.rib,0,.088,w-.148,.443,0,water,.093)
  box(seal,0,water+.014,.102,w-.252,.314,.327)
  box(steel,0,water+.123,.141,w-.211,.125,.352)
  box(b.p.flank,0,(h+cap)*.5,.088,w-.077,h-cap+.027,.406)
  box(trim,post,(cap+water)*.5,.072,w*(inside?.364:.434),cap-water+.121,.276)
  box(b.p.frame,post+x*.092,(cap+water)*.5,.176,.086,cap-water+.014,.169)
  // The continuous luminous blade has a recessed socket, a steel toe
  // and its own weather hood. Its axis matches the original marker.
  box(gun,0,3.384,.202,.193,1.467,.129)
  box(b.light,0,3.488,.267,.097,1.059,.069)
  box(nickel,0,4.041,.253,.224,.072,.192)
  box(nickel,0,2.896,.267,.151,.065,.092)
  if(inside){
    // Interior riser cover. Lift the inspection plate off the duct and
    // terminate the pilot tube in a round quarter-turn winding socket.
    box(b.woodwork,duct,(water+cap)*.5,.071,.243,cap-water+.072,.233)
    panel(iron,duct,1.632,.194,.384,.779,.132,.053)
    box(trim,duct,1.766,.262,.317,.314,.024)
    stud(nickel,duct,1.442,.264,.061)
  }else if(b.ice){
    // Sealed thermal return with a removable plate exchanger. Keep
    // the intake above the height of the packed snow curb.
    box(shell,duct,(water+cap)*.5,.086,.406,cap-water+.09,.305)
    box(steel,duct,cap+.017,.216,.446,.297,.169)
    panel(b.p.rib,duct,1.684,.218,.543,1.443,.218,.072)
    box(felt,duct,1.739,.318,.396,1.024,.065)
    for(let j=0;j<5;j++)box(j===3?brass:nickel,duct,1.357+.187*j,.351,.353,.074,.063)
  }else if(b.dry){
    // Two shielded service pipes behind one captive meter housing.
    for(const d of hands)
      t.pipe(d===s?brass:gun,at(duct+d*.117,water+.109,.143),at(duct+d*.117,cap+.079,.143),d===s?.093:.061,7)
    for(const y of [water+.292,2.367,cap-.217])box(iron,duct,y,.121,.499,.127,.338)
    panel(b.p.frame,duct,1.619,.154,.534,.818,.351,.071)
    box(felt,duct,1.738,.332,.416,.286,.047)
    for(const d of hands)stud(nickel,duct+d*.097,1.427,.329,.051)
  }else{
    // Exposed downpipe drops into a removable cleanout above the
    // splash zone. The clamps return into the wall, not the glass.
    t.pipe(brass,at(duct,water+.139,.14),at(duct,cap+.037,.14),.112,9)
    for(const y of [1.367,3.245,cap-.123]){
      box(iron,duct,y,.088,.365,.123,.234)
      t.pipe(nickel,at(duct,y-.039,.14),at(duct,y+.041,.14),.143,8)
    }
    box(gun,duct,water+.294,.148,.342,.341,.346)
    stud(steel,duct,water+.341,.318,.092)
  }
}

// An open grate, wearing strip and gaskets bridge the return. The
// outside edge finishes within the depth allowed for the push pad.
export function threshold(b:Site,x:number,stock:boolean) {
  const {box,p}=b
  box(iron,x,.029,-.411,3.363,.058,.693)
  box(steel,x,.042,-.492,3.461,.059,.222)
  box(felt,x,.052,-.201,3.319,.034,.357)
  for(let k=0;k<3;k++)box(nickel,x,.066,-.325+.111*k,3.342,.018,.034)
  box(b.ice?brass:nickel,x,.041,.009,3.454,.064,.191)
  for(const s of hands){
    const u=x+s*1.703
    box(p.flank,u,.242,-.313,.119,.469,.538)
    box(steel,u,.447,-.251,.136,.058,.442)
    box(seal,u,1.638,-.473,.081,2.476,.174)
    for(const y of [.723,2.619])box(stock?brass:nickel,u,y,-.393,.104,.172,.093)
  }
  // A drop seal returns up to the closer, under the existing lamp.
  box(p.frame,x,3.097,-.336,3.536,.151,.501)
  box(steel,x,3.037,-.071,3.423,.063,.127)
}

// The beam already carries the nameboard. Anchor both ends of each
// tension rod into actual cleats. The exposed lower folded edge catches
// water, with a replaceable scupper at the lowest end.
export function rainTray(b:Site,x:number,y:number,w:number,d:number,hand:number) {
  const {box,p}=b
  for(const sign of hands){
    const q=x+sign*w*.369
    box(iron,q,b.ceiling-.158,.087,.381,.336,.314)
    box(nickel,q,b.ceiling-.194,.232,.186,.197,.128)
    box(iron,q,y+.143,d-.437,.362,.412,.287)
    box(b.dry?brass:steel,q,y-.137,d*.474,.197,.121,d*.949)
  }
  const span=w+.724
  box(p.frame,x,y-.513,d-.161,span+.092,.089,.562)
  box(b.ice?brass:steel,x,y-.561,d+.082,span+.056,.053,.08)
  box(gun,x-hand*(span*.5-.183),y-.539,d-.196,.352,.198,.425)
}
