import { metal } from '../../port/metalwork'
import { type V,type Coating,X,Y,Z,add } from '../../vessel/geometry'
import { type Yard,nose,pair,up } from '../mobility/coachwork.ts'
import { at,cast,dark,die,gun,mix,nickel,rect,rivet,shade,side,steel,top } from '../mobility/machining.ts'
import { bleed,chip,fretting,rand } from '../mobility/yardwear.ts'
import { sector } from '../mobility/sectors.ts'
import { gauge,stamp } from '../mobility/waybill.ts'
import { slab } from './fabrication.ts'
import { upper,zinc } from './marketHallBed.ts'

// The shell bears directly on a line of transverse shear walls at the
// rear and stub webs at the ends. Hot legs exit at the closed corner,
// avoiding all six overhead lifting points.
const ceramic=metal.ceramic(0x9ca5a6), chalk=metal.ceramic(0xb9bbb4)
const scuff=metal.grit(0x646869), grim=metal.grit(0x343b41)
const lead=metal.enamel(0x48545b), iron=metal.satin(0x3b4e58)
const isolate=metal.elastic(0x1c2933), grey=metal.enamel(0x616d70)
const navy=metal.enamel(0x26455b), orange=metal.enamel(0xb06336)
const trace=metal.ceramic(0x817756), darkIce=metal.glass(0x19313c)
const morning=metal.glass(0x345f6d), cold=metal.optic(0x9cbabd)
const warm=metal.optic(0xebbb76), lumen=metal.optic(0xce804b)
const bottom=6.216, r=3.977
const circle:V=[0,bottom,0]

function piles(a:Yard) {
  const {g,fine}=a
  for(const s of pair) {
    const x=5.041*s
    for(const [i,z] of [-3.81,.146,3.96].entries()){
      const p:V=[x,0,z],d=i===2?.202:.311
      // Stepped piles with an isolation bearing, clamped boot and a
      // flood mark above street grade. Flare only into the lintel.
      slab(g,scuff,[x,.18,z],.622,.264,2*d,.073)
      g.loft(lead,[[.264,d-.048,.244,.05],[.55,d-.067,.237,.05],[.699,d-.073,.182,.057],
        [1.04,d-.104,.163,.049],[3.737,d-.076,.144,.055],[4.201,d-.051,.213,.051],
        [4.492,d-.036,.268,.055],[4.764,d,.302,.072]],p,up)
      g.box(isolate,[x,.341,z],[.536,.078,1.87*d],.023)
      g.box(orange,[x,.762,z],[.381,.072,1.61*d],.013)
      const f=d-.081
      g.loft(ceramic,[[.839,.034,.144,.013,f],[1.162,.046,.186,.021,f],
        [3.218,.056,.175,.025,f],[3.661,.052,.084,.031,f]],p,up)
      g.box(iron,[x,4.602,z],[.656,.236,d*2.11],.037)
      if(fine) {
        for(const j of pair) {
          const u=x+.21*j
          g.box(iron,[u,.47,z],[.098,.392,d*1.82],.021)
          rivet(a,[u,.489,z+d*.91],nose,.035,nickel)
          g.box(steel,[x+j*.147,3.936,z+.014],[.08,.389,d*1.09],.017)
        }
        for(const h of [1.09,1.204,1.318]) {
          g.box(lead,[x,h,z+f+.045],[.259,.024,.014],.003)
        }
        stamp(a,[x,1.755,z+f+.053],nose,i===0?'S8':i===1?'S9':'S0',.117,navy)
        g.box(steel,[x,1.755,z+f+.044],[.289,.167,.018],.006)
        for(const j of pair) {
          g.box(iron,[x+j*.114,.376,z+d-.009],[.073,.164,.047],.008)
          rivet(a,[x+j*.114,.379,z+d+.0145],nose,.022)
        }
        chip(a,[x,3.214,z+f+.056],nose,.166,.127,Math.round(z*71))
      }
      // Inclined brace and the split shear tooth below its load foot.
      g.beam(iron,[x,3.173,z],[s*3.803,4.773,z],.224,.183,.018)
      g.beam(grey,[x,3.682,z+.031],[s*4.218,4.777,z+.031],.137,.142,.019)
      g.band(lead,[x,3.519,z],-.108,.165,.174,0,.017,fine?16:9,nose)
      if(fine) {
        g.band(zinc,[x,3.519,z],.144,.193,.119,.066,.006,20,nose)
        g.band(steel,[x,3.519,z],.152,.212,.067,0,.008,8,nose)
        for(let j=0;j<6;j++){
          const t=2*Math.PI*j/6
          rivet(a,[x+.091*Math.cos(t),3.519+.091*Math.sin(t),z+.193],nose,.011)
        }
      }
    }
    for(let j=0;j<3;j++){
      const z=-3.7+(j+.5)*1.511
      const h=j===2?2.21:3.469
      const atX=5.181*s
      g.box(navy,[atX,2.189,z],[.167,h+.52,1.502],.077)
      g.box(darkIce,[atX+s*.095,2.397,z],[.076,h-.244,1.434],.019)
      g.box(iron,[atX-s*.106,2.368,z],[.066,h-.211,1.422],.023)
      if(fine) {
        const b=side(s)
        const q:V=[atX+s*.13,2.588,z]
        for(const k of pair) {
          g.box(steel,at(q,b,k*.64,0,.006),[.079,.032,h-.882],.005,b)
          bleed(a,at(q,b,k*.624,.599,.003),b,.477,.155,49+j+k)
        }
        stamp(a,at(q,b,.166,-.478,.003),b,'HTR',.207,ceramic)
      }
    }
    // Tension rods behind the safety glass take the wind load.
    for(const j of pair) {
      g.beam(steel,[s*5.302,.316,-1.455+j*2.162],[s*5.302,4.59,-1.455-j*2.162],.061,.069+j*.008)
    }
  }
  // Frost shield at the rear. A continuous, sealed low bench supports
  // the horizontal return pipes and a chain of insulated junctions.
  g.box(grim,[0,.257,-3.91],[9.975,.422,.499],.027)
  g.box(iron,[0,4.48,-3.85],[10.321,.494,.398],.027)
  for(let i=-3;i<=3;i++){
    const x=1.392*i
    g.box(isolate,[x,2.316,-3.937],[1.39,4.023,.306],.033)
    g.box(i%2?grey:lead,[x,2.742,-3.793],[1.329,2.997,.11],.033)
    if(fine) {
      for(const j of pair)g.box(iron,[x+j*.596,2.454,-3.737],[.061,2.38,.063],.009)
      for(let j=0;j<4;j++) {
        g.box(scuff,[x,1.859+j*.461,-4.096],[1.277,.447,.122],.018)
        g.box(steel,[x+.436,1.843+j*.461,-4.164],[.249,.042,.037],.004)
      }
    }
  }
}

function districtHeat(a:Yard) {
  const {g,tube,fine}=a
  // Parallel supply / return with an expansion leg near the meter. The
  // steel collars sit outside the bend tangencies, on straight stock.
  for(let j=0;j<3;j++) {
    const h=.621+j*.313,z=-3.576-.014*j
    const m=j===2?trace:j===0?grey:steel
    const left=-4.597+j*.324,right=4.601-j*.324
    tube(m,[[left,2.316,z],[left,h,z],[right,h,z],[right,4.384,z]],.115,.252)
    if(!fine)continue
    for(const x of [-3.388,-2.538,-.817,1.418,2.789,3.421]){
      const q:V=[x,h,z]
      g.band(lead,q,-.057,.057,.147,.111,.013,16)
      g.band(j===1?orange:scuff,q,-.024,.024,.151,.146,0,16)
      g.box(iron,[x,h,z-.152],[.035,.059,.149])
    }
  }
  // A separate turn into the floor box avoids sweeping the same bends
  // with the three pipes. Supply rise at the high side.
  g.box(lead,[-4.276,2.421,-3.706],[1.109,.55,.485],.058)
  g.box(iron,[4.281,4.18,-3.746],[1.092,.732,.44],.06)
  g.box(navy,[-.283,2.611,-3.63],[1.737,1.88,.288],.061)
  g.box(zinc,[-.283,2.569,-3.484],[1.519,1.704,.053],.024)
  for(const s of pair) {
    const x=-.283+s*.377
    gauge(a,[x,2.865,-3.451],nose,.257)
    const p:V=[x,0,-3.539]
    g.pipe(iron,[x,1.194,p[2]],[x,2.166,p[2]],.093,fine?18:7)
    g.band(steel,p,1.519,1.59,.166,0,.009,fine?22:9,up)
    if(fine) {
      for(let i=0;i<8;i++) {
        const t=i*.25*Math.PI
        rivet(a,[x+.136*Math.cos(t),1.59,p[2]-.136*Math.sin(t)],top,.019)
      }
      g.box(iron,[x,2.271,-3.46],[.576,.159,.051],.012)
      stamp(a,[x,2.271,-3.4345],nose,s===1?'SUPPLY':'RETURN',.092,ceramic)
    }
  }
}

export function iceHall(a:Yard) {
  piles(a)
  districtHeat(a)
  canopy(a)
  deicer(a)
  baffle(a)
  trap(a)
}
// X is the hinge line of the fore flap. All sections are derived from
// the same pressure radius, including the lower edges of the heaters.
function arcPoint(x:number,t:number,R:number):V {
  return [x,bottom+R*Math.cos(t),R*Math.sin(t)]
}

function canopy(a:Yard) {
  const {g,fine}=a
  const roll=rand(55096)
  function panel(stock:Coating,x:number,w:number,lo:number,hi:number,min:number,max:number,steps:number){
    const u=x-w/2,v=x+w/2
    sector(a,stock,circle,[X,Y,Z],[[u,min],[v,min],[v,max],[u,max]],lo,hi,steps)
  }
  // Aluminium cassettes lock to the port and starboard hoops. Recess
  // the laminated clerestory below two gasket steps and a sacrificial
  // plate on the windward side, so a crowbar can get behind it.
  for(let i=-3;i<=3;i++) {
    const x=i*1.492
    const t=mix(ceramic,scuff,.237*roll())
    panel(i===1?grey:t,x,1.405,-1.552,-.478,r-.04,r+.073,22)
    panel(i===-2?navy:morning,x,1.439,-.476,.109,r-.023,r+.032,14)
    panel(i===0?lead:t,x,1.406,.114,1.133,r-.044,r+.087,22)
    if(fine) {
      for(const s of pair) {
        // Attached rain channels. One bay was replaced by a blind
        // insulated cap where a prism broke above the planting deck.
        const u=x+s*.619
        panel(i===0?grey:lead,u,.031,.138,1.108,r+.08,r+.112,20)
        panel(steel,u,.029,-1.504,-.507,r+.064,r+.097,23)
        if(i===-2)panel(steel,x+s*.227,.034,-.496,.148,r+.024,r+.077,11)
      }
      for(const t of [-1.229,-.789,.32,.805]){
        const u=arcPoint(x,t,r+.015),n:V=[0,Math.cos(t),Math.sin(t)],v:V=[0,Math.sin(t),-Math.cos(t)]
        const b:[V,V,V]=[n,X,v]
        g.box(i%3?zinc:lead,add(u,[0,n[1]*.081,n[2]*.081]),[.051,1.184,.049],.003,b)
        for(const k of pair)rivet(a,at(u,b,k*.537,0,.1065),b,.023)
      }
      // Trapped condensation runs away from the glazing past two
      // service rafters into a removable absorption cartridge.
      const p=arcPoint(x,-.138,r-.12)
      g.box(navy,p,[.073,.216,.119],.019)
      panel(iron,x,.072,-.489,.177,r-.161,r-.019,15)
    }
  }
  for(let i=-4;i<=3;i++) {
    const x=(i+.5)*1.492
    panel(i===-3||i===2?navy:iron,x,.142,-1.568,1.14,r-.121,r+.112,48)
    panel(i%3?zinc:grey,x,.081,-1.557,1.129,r+.099,r+.168,48)
    if(!fine)continue
    for(const t of [-1.446,-1.121,-.491,.121,.477,.813,1.072]) {
      const p=arcPoint(x,t,r+.112)
      const b:[V,V,V]=[[0,Math.cos(t),Math.sin(t)],X,[0,Math.sin(t),-Math.cos(t)]]
      g.box(steel,p,[.163,.184,.061],.005,b)
      rivet(a,at(p,b,0,0,.0815),b,.023)
    }
  }
  for(const t of [-.467,.106]){
    const q=arcPoint(0,t,r+.042)
    const b:[V,V,V]=[[0,Math.cos(t),Math.sin(t)],X,[0,Math.sin(t),-Math.cos(t)]]
    g.box(iron,q,[.267,10.654,.148],.014,b)
    if(fine)g.box(ceramic,at(q,b,0,0,.132),[.043,10.661,.072],.014,b)
  }
  // Reinforced train of low sill bearings on a closed rear haunch.
  g.box(isolate,[0,5.746,-3.979],[10.482,1.002,.297],.04)
  g.box(grey,[0,6.248,-3.984],[10.657,.255,.381],.028)
  for(let i=-4;i<=4;i++) {
    const x=i*1.194
    g.box(lead,[x,5.712,-3.868],[1.182,.794,.159],.018)
    if(fine){
      g.box(iron,[x,5.76,-3.784],[.794,.531,.061],.022)
      for(let j=0;j<6;j++){
        const u=x+.123*(j-2.5)
        g.box(steel,[u,5.76,-3.739],[.061,.398,.047],.011)
      }
    }
  }
  // Mantle ends use the same sweep as the roof. Gaskets and clear
  // cassettes are flat across the thickness rather than skewed to X.
  const cap=(z:number)=>bottom+Math.sqrt((r-.048)**2-z*z)
  for(const s of pair){
    const x=5.088*s
    for(let i=0;i<4;i++){
      const start=-3.781+1.384*i,stop=start+1.362
      const base=i===0?upper+.568:upper+.922
      const n=fine?10:3
      const rings:Array<[number,number,number,number,number,number]>=[]
      for(let j=0;j<=n;j++){
        const z=start+(stop-start)*j/n,h=cap(z)
        rings.push([z,.083,(h-base)/2,0,x,(h+base)/2])
      }
      g.loft(i===1?iron:darkIce,rings,[0,0,0],nose)
      g.box(i===1?navy:lead,[x,(base+upper)/2,start+.674],[.25,base-upper+.016,1.364],.027)
      if(fine) {
        const z=start+.712
        const b=side(s)
        for(const d of pair){
          const u=z+.455*d
          g.box(nickel,[x+s*.082,(base+cap(u))/2,u],[.043,cap(u)-base-.239,.046],.004)
        }
        const p:V=[x+s*.083,6.733,z]
        stamp(a,p,b,'B'+(i+2),.236,ceramic)
        bleed(a,at(p,b,.433,1.169),b,.886,.137,i+1224)
      }
    }
    for(let i=0;i<=4;i++) {
      const z=-3.797+1.384*i
      g.box(iron,[x,(cap(z)+upper)/2,z],[.261,cap(z)-upper+.046,.092],.014)
    }
    // Front wind jambs take the free end load. The hinges open above
    // the crossing, leaving the full depth of the path between them.
    g.loft(iron,[[5.248,.168,.216,.053],[5.541,.184,.251,.039],[5.979,.091,.144,.037],
      [7.733,.113,.157,.029,-.083],[8.067,.176,.255,.035,-.126]],[x,0,3.943],up)
    g.beam(zinc,[x,7.591,3.872],[x,8.735,2.98],.174,.161,.024)
    g.band(orange,[x,7.762,3.915],-.096,.211,.16,0,.024,fine?22:9,nose)
    g.band(steel,[x,7.762,3.915],.162,.267,.096,0,.009,fine?17:8,nose)
    g.beam(navy,[x,7.778,3.813],[x,9.139,1.609],.132,.169,.011)
  }
}

function deicer(a:Yard) {
  const {g,fine}=a
  const y=7.852
  g.box(grim,[0,y,3.748],[10.513,.286,.297],.064)
  g.box(lead,[0,y-.13,3.697],[10.561,.129,.388],.042)
  for(let i=-3;i<=3;i++) {
    const x=i*1.459,p:V=[x,y,3.952]
    g.loft(i%3===0?navy:ceramic,[[-.17,.684,.107,.048,0,.009],[-.079,.717,.176,.033,0,.026],
      [.061,.711,.172,.048,0,.08],[.139,.659,.136,.021,0,.081]],p,nose)
    g.box(lead,[x,y+.066,4.091],[1.228,.184,.059],.015)
    g.box(i===3?warm:cold,[x,y+.069,4.123],[1.104,.046,.016],.003)
    g.box(iron,[x,y-.209,3.71],[1.278,.044,.126],.008)
    if(!fine)continue
    for(let j=-7;j<=7;j++) {
      const u=x+j*.077
      g.beam(i===2?grey:steel,[u,y-.216,3.768],[u,y-.25,3.656],.014,.036)
      if(j%3===0)g.box(iron,[u,y+.063,4.14],[.016,.147,.031],.004)
    }
    for(const d of pair) {
      rivet(a,[x+d*.553,y+.134,4.1205],nose,.012)
      bleed(a,[x+d*.533,y+.023,4.1205],nose,.047,.073,i+12*d)
    }
  }
}
// A thick wind baffle with sloped impact plates. Face modules are
// replaceable without lifting the continuous heated handrail.
function baffle(a:Yard) {
  const {g,fine}=a
  const body=metal.satin(0x475560)
  g.box(isolate,[0,5.414,3.953],[10.622,.374,.319],.051)
  g.pipe(steel,[-5.364,6.345,3.838],[5.364,6.345,3.838],.056,fine?16:7)
  g.box(navy,[0,6.245,3.917],[10.481,.167,.134],.029)
  for(let j=-3;j<=3;j++){
    const x=j*1.493
    const p:V=[x,0,3.94]
    const paint=j===2?lead:j===-1?ceramic:body
    g.loft(paint,[[5.312,.113,.66,.072],[5.507,.174,.727,.102],[5.804,.133,.691,.057,.053],
      [6.181,.068,.631,.041,.043],[6.262,.071,.562,.037,.019]],p,up)
    g.box(iron,[x,5.644,4.109],[1.262,.244,.085],.033)
    g.box(j===-2?orange:grey,[x,5.645,4.15],[1.162,.157,.017],.006)
    if(fine){
      for(const s of pair) {
        rivet(a,[x+.541*s,5.644,4.1585],nose,.025)
        g.box(nickel,[x+.593*s,5.293,4.084],[.043,.38,.063],.006)
        g.box(iron,[x+.61*s,6.217,3.873],[.093,.279,.151],.014)
        g.box(lead,[x+.643*s,5.763,3.847],[.061,.764,.052],.009)
      }
      fretting(a,[x,5.647,4.1585],nose,.823,.13,12,108+j)
      for(let i=0;i<5;i++){
        const u=x-.442+i*.071
        g.beam(steel,[u,5.861,4.102],[u,6.088,4.067],.032,.024)
      }
    }
  }
  // Fractured windward lites were replaced with two steel shutters at
  // the pipe end. Keep a clear opening across the rest of the balcony.
  for(let j=0;j<3;j++){
    const x=2.448+.976*j
    g.box(iron,[x-.464,6.927,3.884],[.074,1.633,.113],.008)
    if(j===0)g.box(darkIce,[x,6.917,3.892],[.927,1.36,.063])
    else for(let i=0;i<8;i++){
      const y=6.283+.171*i
      g.beam(i===5?grey:lead,[x,y,3.994],[x,y+.142,3.878],.068,.966,.009)
      if(fine)g.box(zinc,[x,y,4.013],[.912,.028,.042],.004)
    }
  }
  g.box(gun,[4.912,6.86,3.932],[.122,1.737,.131])
  // Glass destination band behind a perimeter seal. It occupies the
  // full depth of the rim, keeping the actual 300 mm landing unobstructed.
  const x=-1.632
  if(fine) {
    die(a,isolate,[x,5.07,4.184],nose,rect(5.35,.671),.178,.126,4)
    die(a,navy,[x,5.075,4.195],nose,rect(5.244,.583),.026,.097,4)
    stamp(a,[x-.463,5.085,4.195],nose,'RETURN HALL',.266,chalk)
    for(let i=0;i<4;i++) {
      g.box(i===3?lumen:cold,[x+1.188+i*.077,5.085,4.196],[.027,.266,.004])
    }
    stamp(a,[x+1.942,5.078,4.195],nose,'02',.339,ceramic)
    bleed(a,[x+1.61,5.315,4.195],nose,.367,.119,902)
  }else{
    g.box(navy,[x,5.07,4.096],[5.35,.671,.189],.071)
    stamp(a,[x-.463,5.085,4.1905],nose,'RETURN HALL',.266,chalk)
    stamp(a,[x+1.942,5.078,4.1905],nose,'02',.339,ceramic)
  }
  // Independent thermostat and one backlit maintenance label.
  g.box(lead,[2.673,5.09,4.091],[1.976,.455,.193],.042)
  if(fine) {
    for(let i=-7;i<=7;i++){
      const u=2.671+i*.112
      g.box(i===6?lumen:steel,[u,5.064,4.184],[.061,.26,.024],.005)
    }
  }
}

// The active side of the roof carries a cold trap on tapered saddles,
// intake grille, barometric stacks, glycol hoses and a small weather lip.
function trap(a:Yard){
  const {g,fine,tube}=a
  const center:V=[-2.139,10.131,.969]
  for(const x of [-3.149,-2.112,-1.149]){
    g.loft(iron,[[9.914,.773,.104,.037],[10.157,.592,.137,.053],[10.39,.382,.143,.046]],[x,0,.629],up)
    g.beam(sinkSteel,[x,9.661,1.627],[x,10.346,1.235],.148,.167,.023)
  }
  g.loft(lead,[[-.668,1.237,.346,.105,0,.418],[-.477,1.32,.416,.137,0,.381],
    [.514,1.333,.381,.119,0,.294],[.682,1.216,.317,.089,0,.321]],center,nose)
  g.box(grim,[-2.139,10.474,1.682],[2.361,.534,.124],.037)
  for(let j=0;j<7;j++){
    const h=10.201+j*.077
    g.beam(j===1?grey:iron,[-2.142,h,1.804],[-2.142,h+.051,1.724],.027,2.288)
  }
  for(const s of pair)g.box(zinc,[-2.14+.429*s,10.442,1.808],[.073,.581,.058],.009)
  for(const s of pair){
    const x=-2.105+s*.722
    g.box(steel,[x,10.881,.923],[1.428,.077,1.211],.024)
    if(fine)for(let j=-5;j<=5;j++) {
      g.box(iron,[x+j*.104,10.917,.895],[.059,.046,1.017],.014)
    }
  }
  for(const x of [-3.022,-1.594]) {
    const p:V=[x,10.864,.519]
    g.band(lead,p,-.054,.27,.184,0,.023,fine?16:8,up)
    g.band(shade,p,.207,.389,.159,0,.017,fine?18:9,up)
    for(let j=0;j<3;j++){
      const u=.254+j*.067
      g.band(j===2?ceramic:steel,p,u,u+.037,.214,0,.008,fine?16:8,up)
    }
  }
  // Return lines split at different elevations and run down along the
  // closed end of the shell. Separate straight runs for crimp sleeves.
  for(const s of pair){
    const x=-2.139+s*1.394
    const points:V[]=[[x-s*.178,10.601,1.023],[x+s*.281,10.601,1.023],[x+s*.491,10.358,1.224]]
    for(let i=0;i<=6;i++)points.push(arcPoint(x+s*.586,.368+i*.113,r+.224))
    points.push([x+s*.586,8.096,3.79],[x+s*.369,7.98,3.839])
    tube(s>0?dark:orange,points,.066,.137)
    if(fine){
      for(let j=4;j<=8;j++){
        const q=points[j]
        g.beam(iron,[q[0],q[1]-.147,q[2]-.179],q,.096,.18)
      }
      g.pipe(cast,[x-s*.128,10.601,1.023],[x+s*.034,10.601,1.023],.113,10)
    }
  }
}
const sinkSteel=metal.satin(0x4a585a)
