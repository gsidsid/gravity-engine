import { metal } from '../../port/metalwork'
import { type Bench, pair, seal, soot, zinc } from '../tenants/workbench'
import type { DiningRoom } from './diningPlan'
import { ash, brass, coal, elm, jade, milk, nickel, olive, rust, steel, tea, warm } from './diningRoom'
import { indoors } from './shelter'

const iron=metal.satin(0x333a3d),wax=metal.grit(0x925e37),bronze=metal.turned(0x956945)
const tile=metal.ceramic(0xbfb497),black=metal.enamel(0x202c2d),reed=metal.grit(0x665442)
const salt=metal.enamel(0xbabebd),brick=metal.enamel(0x913525)
type Light=DiningRoom['panes'][number]

function stock(b:Bench,p:DiningRoom){
  switch(p.sash){
    case 'bread':return b.ice?ash:wax
    case 'coffee':return b.ice?nickel:steel
    case 'steam':return b.ice?tea:b.dry?rust:olive
    case 'bistro':return black
    case 'grill':return b.ice?jade:brick
    default:return b.dry?ash:tea
  }
}

// Glazing centres stay fixed. The bistro has dry joints and tiny
// point clamps. A grill needs load-bearing guides for the shutter.
function uprights(b:Bench,p:DiningRoom){
  const {box,lod,fine,ice,bolt}=b
  const {depth:d,sash,side:s,bays,panes}=p
  const m=stock(b,p)
  for(let i=0;i<=bays;i++){
    const x=s*(i===0?p.start:panes[i-1].x+panes[i-1].width*.5+.038)
    const door=i===1||i===2
    const end=i===0||i===bays
    const broad=door||end
    // The 209 mm insulated section overlaps the end pier. Return
    // it 9 mm over each exposed edge of the original 171 mm wall.
    const w=door?(sash==='bistro'?.184:.157):end?(ice?.189:.171):
      sash==='bread'?.142:sash==='grill'?.134:sash==='bistro'?.082:ice?.119:.094
    const channel=sash==='grill'||sash==='coffee'
    box(channel?iron:m,x,1.572,d-.021,w,3.126,ice?.209:.176)
    if(sash==='bistro'){
      if(broad)box(bronze,x,1.59,d+.068,w-.027,3.158,.083)
      if(lod)for(const h of [.241,2.798]){
        box(iron,x,h,d+.091,.177,.111,.071)
        if(fine)for(const a of pair)bolt(x+a*.054,h,d+.1265,.013)
      }
    }else if(channel){
      box(m,x,1.582,d+.074,w*.84,3.07,.086)
      if(lod){
        box(sash==='grill'?seal:coal,x,1.61,d+.111,w*.43,2.911,.034)
        for(const y of [.236,2.172])box(nickel,x,y,d+.129,w*.899,.081,.059)
      }
    }else{
      if(broad||lod)box(sash==='bread'?ash:sash==='tea'?reed:brass,x,1.571,d+.072,
        w*(broad?.669:.544),3.084,.077)
      if(broad||ice)box(sash==='steam'?steel:bronze,x,.222,d+.056,w+.027,.432,.153)
      if(fine&&broad)for(const h of [.113,.353])bolt(x,h,d+.1325,.012)
    }
    if(ice&&broad)box(seal,x,2.951,d+.041,w+.017,.305,.189)
    if(b.dry&&broad&&lod)box(m,x,2.772,d+.159,.073,.479,.182)
    if(sash==='tea'&&i%2===0&&i<bays) {
      // A stack of folded shutters stows on the outside of the
      // screened jamb only. The adjacent doorway remains clear.
      const count=i===0?4:1
      for(let j=0;j<count;j++){
        const u=x+s*(.107+j*.079)
        box(elm,u,1.357,d+.037,.044,2.314,.089)
      }
    }
  }
}

// Timber panelling, ventilated toe kick, warming pipe or metal cill.
// Keep the cap shallow on the inside, above the backs of the benches.
function sill(b:Bench,p:DiningRoom,leaf:Light,i:number){
  const {box,t,at,lod,fine,dry,ice,wear}=b
  const {sash,depth:d}=p
  const {bottom:h,width:w}=leaf,x=p.side*leaf.x
  const k=stock(b,p)
  box(sash==='bread'?ash:iron,x,h*.5+.008,d-.054,w+.051,h-.005,.158)
  box(sash==='bistro'?bronze:sash==='bread'?wax:sash==='tea'?elm:nickel,
    x,h-.028,d+.004,w+.028,.081,.229)
  if(sash==='bistro'){
    box(soot,x,.062,d+.026,w-.012,.074,.117)
    if(lod)box(brass,x,.081,d+.088,w-.098,.013,.025)
    return
  }
  if(sash==='bread'){
    const n=Math.max(1,Math.round(w/.982))
    for(let j=0;j<n;j++){
      const u=x+w*((j+.5)/n-.5)
      box(k,u,h*.503,d+.029,w/n-.038,h-.162,.068)
      if(fine)box(elm,u,h*.51,d+.069,w/n-.134,h-.208,.023)
    }
    box(bronze,x,.077,d+.047,w-.031,.053,.097)
    wear(x,h-.018,d+.1185,w-.249,.021,5,i+2.47)
  }else if(sash==='coffee'){
    box(steel,x,h*.492,d+.018,w-.023,h-.104,.072)
    const span=w-.138,y=h*.382
    box(seal,x,y,d+.058,span,.183,.047)
    const n=lod?4:2
    for(let j=0;j<n;j++)box(ice?zinc:iron,x,y+.041*(j-(n-1)*.5),d+.085,span-.056,.017,.041)
    box(nickel,x,h-.147,d+.046,w-.051,.032,.095)
  }else if(sash==='grill'){
    box(k,x,h*.513,d+.016,w-.026,h-.124,.132)
    box(salt,x,h-.161,d+.084,w-.057,.098,.037)
    if(lod)box(nickel,x,.123,d+.081,w-.103,.047,.046)
    wear(x,h-.126,d+.1025,w-.215,.036,5,i+.43)
  }else if(sash==='steam'){
    box(ice?jade:tile,x,h*.522,d+.023,w-.031,h-.129,.078)
    const y=.192
    for(const a of pair)box(k,x+a*(w*.5-.142),y,d+.077,.093,.177,.118)
    t.pipe(dry?brass:steel,at(x-w*.5+.061,y,d+.118),at(x+w*.5-.061,y,d+.118),.043,fine?10:6)
    if(fine)box(iron,x,h-.132,d+.064,w-.178,.033,.026)
  }else{
    box(olive,x,h*.507,d+.017,w-.043,h-.087,.085)
    if(lod)box(brass,x,h-.099,d+.047,w-.129,.016,.076)
  }
}

// The bakery's factory sash uses short 45-degree corner braces and
// matching tenons above the glazed doors. No curved arch or applied print.
function breadLight(b:Bench,x:number,y:number,d:number,w:number){
  const {box,t,at,ice,lod,fine}=b
  const k=ice?elm:wax
  const leg=Math.min(.406,w*.293)
  box(k,x,y-leg,d+.011,w+.023,.064,.156)
  const n=Math.max(1,Math.round(w/.718))
  for(let j=1;j<n;j++)
    box(ash,x+w*(j/n-.5),y-leg*.499,d+.021,.038,leg+.011,.092)
  if(lod)for(const a of pair){
    const u=x+a*(w*.5-.017)
    t.beam(k,at(u,y-leg,d+.024),at(u-a*leg,y,d+.024),.039,.061)
    if(fine)box(bronze,u-a*.033,y-leg,d+.087,.086,.082,.025)
  }
}

// Clerestories share the main pressure bar. The fluted film lives on
// the real upper sheet. Nothing opaque is painted onto the clear pane.
function head(b:Bench,p:DiningRoom,leaf:Light,i:number){
  const {box,t,at,ice,dry,lod,fine}=b
  const {sash,depth:d}=p
  const {width:w,top,head:y}=leaf,x=p.side*leaf.x
  const k=stock(b,p)
  box(iron,x,(y+3.302)*.5,d-.093,w+.051,3.253-y,.167)
  box(k,x,y+.047,d-.008,w+.041,.126,.191)
  if(i===1){
    if(sash==='bread')breadLight(b,x,y,d,w)
    else if(sash==='grill')box(k,x,2.935,d+.043,w+.024,.397,.216)
    else if(lod&&sash!=='bistro')for(const a of pair)
      box(sash==='steam'?brass:steel,x+a*.411,(y+leaf.bottom)*.5,d+.006,.036,y-leaf.bottom+.016,.092)
    return
  }
  if(sash==='bread')breadLight(b,x,y,d,w)
  else if(sash==='grill'){
    // Exposed winding spindle and spring housing between the guides.
    const y0=y+.334
    box(k,x,y0,d+.013,w-.022,.473,.182)
    t.pipe(steel,at(x-w*.5+.027,y0,d+.071),at(x+w*.5-.027,y0,d+.071),.094,fine?12:7)
    if(lod){
      box(iron,x,y0-.12,d+.116,w-.061,.096,.067)
      for(const a of pair)box(nickel,x+a*(w*.5-.129),y0,d+.131,.101,.244,.079)
    }
  }else if(sash==='bistro'){
    box(bronze,x,y+.022,d+.087,w-.054,.034,.052)
  }else{
    const seam=top+.012,h=y-seam
    box(sash==='tea'?elm:k,x,seam,d+.021,w+.034,sash==='coffee'?.106:.069,.127)
    if(sash==='coffee'){
      const n=Math.max(2,Math.round(w/.716))
      for(let j=1;j<n;j++)box(iron,x+w*(j/n-.5),seam+h*.497,d-.001,.034,h+.012,.082)
      box(nickel,x,seam-.018,d+.097,w-.086,.028,.044)
    }else if(sash==='tea'){
      const n=Math.max(3,Math.round(w/(fine?.213:.321)))
      for(let j=0;j<n;j++)
        box(j%3===1?reed:elm,x+(w-.129)*((j+.5)/n-.5),y-h*.5,d+.053,.027,h+.017,.119)
    }else{
      // Discrete vent leaves above an acid-etched splash panel.
      const n=ice?2:3
      for(let j=0;j<n;j++)box(j===0?brass:steel,x,seam+h*(j+.5)/n,d-.019,w+.017,.031,.081)
      if(lod)for(const a of pair)
        box(k,x+a*(w*.5-.179),y-h*.499,d+.016,.044,h+.007,.091)
    }
  }
  // Climate-specific edge. Folded solar visor, heat-traced snow dam
  // or flashed gutter, fastened into the same head, not the sign.
  if(dry){
    box(sash==='bistro'?black:k,x,y+.073,d+.153,w-.036,.059,.226)
    if(lod)for(const a of pair)box(bronze,x+a*(w*.5-.16),y+.127,d+.137,.054,.087,.172)
  }else if(ice){
    box(seal,x,y+.142,d+.046,w-.062,.132,.156)
    if(lod)box(nickel,x,y+.143,d+.128,w-.119,.044,.036)
  }else if(lod)box(sash==='bread'?bronze:steel,x,y+.122,d+.078,w-.039,.067,.125)
}

// One glazed leaf parks against the outboard light. Its toe shoe, pivot
// pins and carrier protect the real transparent pane. The grip is on the
// exposed stile; the opposing jamb receives only a recessed keeper.
function pocket(b:Bench,p:DiningRoom,x:number,y:number,powered:boolean){
  const {box,t,at,lod,fine,ice}=b
  const {side:s,depth:d,sash}=p
  const material=stock(b,p),rail=ice?nickel:bronze
  const outside=x-s*.7365,stile=outside-s*.118
  const bottom=p.panes[0].bottom
  if(powered){
    // Paired infrared receivers and the manual release under the
    // protected upper track. Leave the light curtain itself invisible.
    const spindle=x-s*.772
    box(iron,spindle,1.044,d+.149,.131,.297,.039)
    box(rail,spindle,1.031,d+.167,.101,.144,.037)
    box(coal,x,y-.142,d+.104,.27,.056,.082)
    box(ice?milk:warm,x+.065,y-.149,d+.148,.047,.024,.018)
    if(lod){
      box(material,stile,1.326,d+.027,.064,1.833,.099)
      box(seal,stile,1.322,d+.073,.029,1.769,.037)
      for(const h of [.778,1.396])box(rail,stile,h,d+.081,.067,.062,.043)
    }
    return
  }
  const opening=y-.209-bottom
  const mid=bottom+opening*.5
  box(sash==='bistro'?bronze:material,stile,mid,d+.047,.097,opening+.061,.133)
  box(seal,stile-s*.048,mid,d+.053,.017,opening+.021,.084)
  const pull=stile-s*.037,lo=sash==='bistro'?.664:.839
  const hi=sash==='steam'?1.589:sash==='bistro'?1.577:1.408
  t.pipe(rail,at(pull,lo,d+.174),at(pull,hi,d+.174),.022,fine?11:7)
  for(const h of [lo+.042,hi-.042]){
    t.pipe(iron,at(pull,h,d+.089),at(pull,h,d+.177),.018,7)
    if(fine)t.pipe(rail,at(pull,h,d+.103),at(pull,h,d+.129),.034,10)
  }
  if(!lod)return
  const hinge=stile-s*.557
  box(rail,hinge,mid,d+.021,.041,opening+.028,.091)
  for(const h of [bottom+.052,y-.24]){
    box(iron,(stile+hinge)*.5,h,d+.038,.658,.049,.085)
    t.pipe(rail,at(hinge,h-.079,d+.077),at(hinge,h+.077,d+.077),.027,fine?10:7)
    if(fine)t.pipe(steel,at(hinge,h-.014,d+.077),at(hinge,h+.012,d+.077),.03,9)
  }
  box(rail,x+s*.767,1.092,d+.098,.087,.163,.062)
  box(seal,x+s*.779,1.107,d+.127,.033,.087,.019)
  if(fine){
    box(iron,stile,1.084,d+.118,.081,.112,.028)
    t.pipe(nickel,at(stile,1.086,d+.122),at(stile,1.086,d+.151),.024,10)
  }
}

// The pockets of the open doors remain behind the outer mullions.
// Pulls, readers and recessed lights stay outside the 1.27 m passage.
function entrance(b:Bench,p:DiningRoom){
  const {box,lod,ice}=b
  const {sash,depth:d}=p
  const x=p.side*p.door,y=p.panes[1].bottom
  const k=stock(b,p),deep=sash==='bistro',powered=sash==='coffee'||sash==='grill'
  const reveal=deep?.604:sash==='bread'?.318:powered?.289:.366
  const u=d-reveal*.5
  box(deep?iron:ice?steel:nickel,x,.024,u+.024,1.477,.029,reveal+.128)
  box(deep?bronze:seal,x,.037,d-.032,1.345,.014,.096)
  if(lod){
    const n=deep?5:2
    for(let j=0;j<n;j++)box(deep?black:zinc,x,.039,d-.143-.071*j,1.317,.011,.027)
  }
  box(deep?black:k,x,y-.084,u+.009,1.594,.19,reveal+.142)
  if(powered){
    box(iron,x,y-.093,d+.085,1.431,.113,.091)
    box(sash==='grill'?warm:milk,x,y-.081,d+.134,.716,.034,.023)
    if(lod)for(const a of pair)box(nickel,x+a*.592,y-.091,d+.124,.082,.087,.037)
  }else{
    box(deep?bronze:k,x,y-.055,d+.087,1.52,.128,.054)
    box(iron,x,y-.17,d-.139,1.262,.057,.158)
    box(warm,x,y-.201,d-.146,deep?1.124:.673,.032,.079)
  }
  for(const a of pair){
    const q=x+.754*a
    box(deep?black:steel,q,1.176,u,.164,2.346,reveal+.037)
    if(deep){
      box(bronze,q,1.223,d-.514,.214,2.437,.19)
      box(iron,q,1.216,d-.423,.148,2.389,.103)
      box(warm,q-.069*a,1.428,d-.365,.021,1.658,.024)
    }else if(powered){
      box(k,q,.977,d-.117,.187,.883,.228)
      box(iron,q,1.124,d+.117,.142,.39,.091)
      box(ice?milk:warm,q-.033*a,1.219,d+.164,.023,.107,.019)
    }else{
      box(sash==='bread'?elm:k,q,1.128,d-.192,.194,1.556,.228)
    }
  }
  pocket(b,p,x,y,powered)
}

export function streetWindows(b:Bench,p:DiningRoom){
  uprights(b,p)
  for(let i=0;i<p.bays;i++){
    const leaf=p.panes[i]
    if(i!==1)sill(b,p,leaf,i)
    head(b,p,leaf,i)
    if(b.fine){
      const x=leaf.x*p.side
      b.box(seal,x,leaf.head-.017,p.depth-.001,leaf.width+.013,.029,.061)
      if(i!==1)b.box(seal,x,leaf.bottom+.019,p.depth-.006,leaf.width+.016,.033,.067)
    }
  }
  indoors(b.g,()=>entrance(b,p))
}
