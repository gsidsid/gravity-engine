import { formedTube } from '../../port/metalwork'
import type { Coating } from '../../vessel/geometry'
import { type Bench, pair, seal, soot, zinc } from '../tenants/workbench'
import { ash, brass, chalk, coal, flax, jade, milk, nickel, olive, paper,
  rust, steel, tea, vertical, warm } from './diningRoom'

// Fittings are measured off the same 929 mm steel worktop. The rear
// water line, stainless feet and lifting handles keep their real depth.
function pan(b:Bench,x:number,deck:number,z:number,r:number,h:number,ink:Coating,long:boolean){
  const {t,at,lod,fine}=b
  const n=fine?19:lod?12:8,c=at(x,deck,z)
  t.turn(ink,c,[[-.008,0],[-.008,r*.839],[.024,r],[h-.016,r],
    [h,r-.011],[h,r-.027],[h-.039,r-.038],[.033,r-.041],[.023,0]],n,vertical)
  t.band(nickel,c,h-.031,h-.011,r+.007,r-.021,.003,n,vertical)
  if(long){
    t.pipe(brass,at(x-r*.937,deck+h-.046,z),at(x-r-.116,deck+h-.017,z),.023,n)
    t.pipe(coal,at(x-r-.081,deck+h-.022,z),at(x-r-.361,deck+h+.061,z),.03,n)
  }else for(const s of pair){
    const q=x+r*s,u=q+.092*s
    formedTube(t,steel,[at(q-.019*s,deck+h-.104,z),at(u,deck+h-.104,z),
      at(u,deck+h-.043,z),at(q-.014*s,deck+h-.043,z)],.018,.024,lod?8:6)
  }
  if(lod){
    t.band(long?olive:rust,c,h-.083,h-.061,r-.026,0,0,n,vertical)
    if(!long)for(const s of pair){
      const q=x+s*r*.414
      t.pipe(chalk,at(q,deck+h-.073,z-.046),at(q+.047,deck+h-.026,z+.027),.039,7)
    }
  }
}

export function kettleBar(b:Bench,x:number,a:number){
  const {ice,dry,t,at,box,lod,fine}=b
  const body=ice?jade:dry?brass:tea
  const n=fine?18:lod?12:8
  const q=x-.446*a,z=.419
  // A low cast kettle with a cross-over bail and tapering spout. Set
  // the bail ends in the shoulders. The lid clears the leather grip.
  const base=at(q,.918,z)
  t.band(coal,base,0,.124,.291,0,.013,n,vertical)
  t.band(brass,base,.093,.134,.254,.217,.009,n,vertical)
  t.turn(body,base,[[.117,0],[.117,.172],[.193,.243],[.312,.264],
    [.433,.188],[.46,.138],[.46,0]],n,vertical)
  t.band(nickel,base,.438,.477,.153,.058,.008,n,vertical)
  t.pipe(ash,at(q,1.36,z),at(q,1.466,z),.047,n)
  t.pipe(body,at(q+.147,1.137,z),at(q+.327,1.203,z),.079,n,.053)
  t.pipe(body,at(q+.294,1.191,z),at(q+.428,1.422,z),.065,n,.031)
  t.pipe(brass,at(q+.403,1.379,z),at(q+.441,1.446,z),.039,n,.032)
  formedTube(t,ice?steel:brass,[at(q-.206,1.239,z),at(q-.244,1.736,z),
    at(q+.231,1.736,z),at(q+.19,1.239,z)],.021,.126,lod?9:6)
  t.pipe(ash,at(q-.138,1.736,z),at(q+.134,1.736,z),.036,n)
  // Water tower over a shallow drip tray, counterweighted tap and
  // one pot brewing under the outlet. No gallery of jars behind it.
  const u=x+.625*a
  box(steel,u,1.001,.379,.497,.166,.499)
  box(ice?chalk:dry?rust:olive,u,1.439,.274,.431,.779,.271)
  box(coal,u,1.674,.419,.537,.33,.357)
  box(ice?steel:jade,u,1.761,.559,.498,.171,.164)
  t.pipe(brass,at(u,1.443,.528),at(u,1.578,.528),.062,n)
  box(nickel,u-.077,1.501,.549,.211,.039,.073)
  const cup=at(u,1.08,.51)
  t.turn(chalk,cup,[[0,0],[0,.059],[.116,.089],[.127,.072],[.047,.059],[.029,0]],n,vertical)
  if(!lod)return
  box(milk,u+.141,1.761,.639,.091,.022,.014)
  box(soot,u-.055,1.760,.636,.128,.091,.031)
  if(fine)for(const s of pair)b.bolt(u+s*.201,1.718,.641,.011)
}

export function proofer(b:Bench,x:number,a:number){
  const {t,at,box,lod,fine,pan}=b
  const u=x+a*.606
  const soft=at(u,.914,.354),n=fine?16:lod?10:6
  // Under-axis dough mixer with an exposed stainless bowl.
  pan(tea,u,1.014,.375,.569,.188,.493,.041)
  box(steel,u,1.442,.251,.246,.752,.246)
  pan(rust,u,1.708,.393,.449,.251,.457,.077)
  t.pipe(nickel,at(u,1.33,.473),at(u,1.607,.473),.027,n)
  t.turn(nickel,soft,[[.174,0],[.174,.101],[.246,.201],[.384,.24],
    [.404,.229],[.356,.198],[.247,.151],[.216,0]],n,vertical)
  t.band(flax,soft,.326,.351,.206,0,0,n,vertical)
  if(!lod)return
  formedTube(t,steel,[at(u,1.485,.473),at(u+.085,1.431,.473),
    at(u+.085,1.324,.473),at(u,1.267,.473)],.013,.04,fine?8:6)
  t.pipe(brass,at(u,1.708,.588),at(u,1.708,.653),.067,n)
  if(fine)b.bolt(u-.142,1.706,.6215,.014)
}

export function stockpot(b:Bench,x:number,a:number){
  const {box,t,at,lod,fine,ice,dry}=b
  const q=x-.316*a,n=fine?16:lod?11:7
  box(ice?jade:dry?rust:steel,q,1.037,.451,.824,.237,.481)
  box(soot,q,1.047,.685,.748,.128,.053)
  t.band(coal,at(q,0,.444),1.123,1.193,.28,.092,.013,n,vertical)
  pan(b,q,1.181,.444,.236,.419,ice?chalk:dry?brass:jade,false)
  // Long angled ladle, handle extending beyond the rim. The tip is
  // submerged and one nest of spoons rests clear of the serving line.
  t.pipe(nickel,at(q-.137,1.509,.437),at(q-.398,1.865,.417),.019,n)
  t.pipe(ash,at(q-.343,1.792,.42),at(q-.439,1.92,.41),.029,n)
  const u=x+.587*a
  box(ash,u,.955,.384,.627,.067,.494)
  const bowl=at(u,.981,.418)
  t.turn(chalk,bowl,[[0,0],[0,.111],[.121,.173],[.155,.177],
    [.161,.159],[.066,.118],[.024,0]],n,vertical)
  box(tea,u,1.221,.211,.219,.584,.128)
  for(const s of pair){
    t.pipe(brass,at(q+s*.217,1.041,.693),at(q+s*.217,1.041,.738),.041,n)
    if(lod)t.pipe(nickel,at(u+.056*s,1.382,.217),at(u+.147*s,1.589,.319),.018,8)
  }
}

function controls(b:Bench,x:number,a:number,y:number,ink:Coating,n:number){
  const {at,t,lod,fine,box}=b
  box(steel,x,y,.654,a*1.794,.117,.082)
  const count=fine?16:lod?9:6
  for(let i=0;i<n;i++){
    const u=x+a*(1.376*(i+.5)/n-.688)
    t.pipe(seal,at(u,y,.678),at(u,y,.713),.051,count)
    t.pipe(i===0?ink:nickel,at(u,y,.702),at(u,y,.732),.037,count)
    if(lod)box(soot,u+.008,y+.016,.731,.009,.026,.008)
  }
}

export function griddle(b:Bench,x:number,a:number){
  const {t,at,box,lod,fine,ice}=b
  const skin=ice?steel:rust
  const q=x-.273*a
  // A folding platen sits open on two knuckles. The cast grates run
  // beneath the hinge, with a separate channel for the grease drawer.
  box(coal,x,1.033,.424,1.871*a,.221,.462)
  controls(b,x,a,1.038,skin,4)
  box(steel,q,1.15,.442,a*1.162,.073,.487)
  const n=fine?16:lod?9:6
  const pitch=a*.91/(fine?11:5)
  const size=fine?11:5
  for(let i=0;i<size;i++){
    const u=q+(i-(size-1)*.5)*pitch
    box(soot,u,1.192,.438,.043,.039,.424)
  }
  box(steel,q,1.504,.264,a*1.057,.679,.139)
  box(coal,q,1.559,.336,a*.979,.473,.047)
  if(lod)for(let j=0;j<7;j++){
    const u=q+(j-3)*a*.118
    box(zinc,u,1.555,.358,.031,.416,.029)
  }
  for(const s of pair){
    const u=q+a*.418*s
    t.pipe(skin,at(u-.089,1.22,.263),at(u+.089,1.22,.263),.067,n)
    box(steel,u,1.784,.376,.071,.083,.175)
  }
  t.pipe(skin,at(q-a*.452,1.784,.428),at(q+a*.452,1.784,.428),.037,n)
  const u=x+a*.608
  pan(b,u,1.136,.458,.167,.153,ice?tea:brass,true)
  if(lod){
    box(chalk,x,1.038,.696,.194,.053,.013)
    box(warm,x-.047,1.037,.702,.033,.029,.009)
  }
}

export function saute(b:Bench,x:number,a:number){
  const {box,t,at,lod,fine,dry}=b
  const n=fine?16:lod?10:6
  box(steel,x,1.021,.421,a*1.828,.19,.467)
  controls(b,x,a,1.049,tea,3)
  // Two independent burners. A long-handled pan on one and a lidded
  // saucepan on the other, with a clear landing between their rims.
  const u=x-.129*a,v=x+.541*a
  for(const q of [u,v])t.band(coal,at(q,1.097,.442),0,.079,.219,.113,.011,n,vertical)
  pan(b,u,1.168,.442,.206,.148,dry?brass:coal,true)
  pan(b,v,1.17,.442,.191,.258,b.ice?chalk:tea,false)
  const lid=at(v,1.417,.442)
  t.turn(nickel,lid,[[0,0],[0,.205],[.041,.144],[.057,.051],[.057,0]],n,vertical)
  t.pipe(ash,at(v,1.446,.442),at(v,1.524,.442),.045,n)
  const high=1.829,p=x-.611*a
  box(brass,p,high,.203,.544,.047,.113)
  for(const s of pair){
    const q=p+.16*s
    t.pipe(steel,at(q,1.476,.231),at(q,high+.037,.231),.02,n)
    if(s===1)box(ash,q,1.456,.229,.117,.173,.056)
    else t.pipe(nickel,at(q,1.456,.211),at(q,1.456,.271),.074,n)
    if(lod)t.pipe(coal,at(q,1.737,.231),at(q,1.823,.231),.028,n)
  }
  if(fine)box(paper,p+.172,1.455,.258,.064,.121,.013)
}
