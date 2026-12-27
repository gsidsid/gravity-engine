import { metal } from '../../port/metalwork'
import { type V, type Coating, Y, Z, X } from '../../vessel/geometry'
import { type Yard, up, nose, pair } from '../mobility/coachwork.ts'
import { brass, cast, dark, die, gun, mix, rect, rivet, steel } from '../mobility/machining.ts'
import { bleed, chip, fretting, rand } from '../mobility/yardwear.ts'
import { sector } from '../mobility/sectors.ts'
import { stamp } from '../mobility/waybill.ts'
import { slab } from './fabrication.ts'
import { joint, railIron, upper, zinc } from './marketHallBed.ts'

const patina=metal.satin(0x556860), soot=metal.grit(0x292c2c)
const brick=metal.grit(0x684d40), ash=metal.grit(0x816244)
const redLead=metal.enamel(0x814233), lamp=metal.optic(0xb99e6c)
const cap=metal.enamel(0x314849), verde=metal.enamel(0x365256)
const sink=metal.satin(0x485353), bottle=metal.glass(0x334443)
const daylight=metal.glass(0x465e5b), bone=metal.ceramic(0xc2b89b)
const traces=metal.satin(0x716450)

// Castings are deeper at the spandrel than the shoe. Split the load
// through a rolled arch web, then corbel the bearing into the column.
function standards(a:Yard) {
  const {g,fine}=a
  for(const s of pair) {
    const x=s*5.058
    for(const z of [-3.828,.241,3.951]) {
      const p:V=[x,0,z]
      slab(g,soot,[x,.116,z],.596,.136,.42,.045)
      g.turn(railIron,p,[[.162,0],[.162,.199],[.207,.196],[.263,.177],[.53,.168],[.667,.131],
        [3.176,.125],[3.268,.143],[4.602,.148],[4.69,.199],[4.81,.199],[4.81,0]],fine?18:9,up)
      if(fine) {
        for(const h of [.207,.57,3.271,4.69]) {
          const r=h>4?.205:h>3?.15:h>.5?.17:.201
          g.band(h===.57?redLead:cast,p,h-.028,h+.028,r+.012,r-.022,.006,18,up)
        }
        for(let j=0;j<8;j++){
          const t=j*Math.PI*.25
          const u=x+Math.sin(t)*.129,v=z+Math.cos(t)*.129
          g.pipe(cap,[u,.568,v],[u,3.278,v],.017,6)
        }
        for(const d of pair)for(const k of pair)
          g.pipe(steel,[x+d*.225,.174,z+k*.133],[x+d*.225,.208,z+k*.133],.031,6)
      }
      g.box(verde,[x,4.747,z],[.588,.178,.376],fine?.016:0)
      if(z<0)continue
      const o:V=[3.682*s,3.371,z],lo=s<0?Math.PI/2:0, hi=lo+Math.PI/2
      sector(a,verde,o,nose,[[-.063,1.304],[-.063,1.464],[.067,1.464],[.067,1.304]],lo,hi,19)
      if(fine) {
        sector(a,cast,o,nose,[[-.106,1.288],[-.106,1.326],[.108,1.326],[.108,1.288]],lo+.007,hi-.007,19)
        for(let i=0;i<11;i++) {
          const t=lo+(i+.5)*(hi-lo)/11
          rivet(a,[o[0]+1.39*Math.cos(t),o[1]+1.39*Math.sin(t),z+.067],nose,.022,joint)
        }
        // Spandrel braces terminate at the diagonal cut, leaving an
        // inspection hole between the web and the column casting.
        for(const h of [.483,.785]) {
          g.beam(cap,[x-s*(1.381-h),4.763,z-.014],[x-s*(1.381-h),3.371+Math.sqrt(1.371**2-h*h),z-.014],.092,.073)
        }
      }
      g.beam(railIron,[x,3.787,z],[s*4.051,4.796,z],.125,.106,.006)
      g.band(joint,[x,4.452,z],-.093,.159,.125,0,.013,fine?20:9,nose)
    }
  }
  for(const z of [-3.792,.237,3.953]){
    // Perforated rolled channel outside the standard bearing.
    g.box(railIron,[0,4.678,z],[10.221,.144,.115])
    g.box(cap,[0,4.611,z+.023],[10.274,.041,.216])
    if(fine)for(let i=-6;i<=6;i++){
      g.box(cast,[i*.779,4.669,z+.071],[.075,.137,.042],.004)
      rivet(a,[i*.779,4.669,z+.092],nose,.021)
    }
  }
  // Sky deck columns pick up the two valleys and the front drip.
  for(const s of pair)for(const [z,h] of [[-3.825,8.779],[.33,9.355],[3.94,8.774]]) {
    const x=5.052*s
    g.box(cap,[x,(h+upper)/2,z],[.182,h-upper,.226],fine?.012:0)
    for(const y of [upper+.082,h-.078]) {
      slab(g,railIron,[x,y,z],.397,.162,.346,.028)
    }
    for(const d of pair) {
      if(z*d>3)continue
      g.beam(verde,[x,h-.996,z],[x,h-.064,z+d*.787],.107,.126+d*.002,.007)
    }
    if(fine) {
      for(const d of pair)g.box(railIron,[x,(h+upper)/2,z+.115*d],[.231,h-upper-.183,.034],.005)
      for(const y of [upper+.228,upper+.443,h-.261]){
        g.box(cast,[x,y,z],[.268,.062,.288],.009)
        rivet(a,[x,y,z+.144],nose,.021)
      }
    }
  }
}

function edge(a:Yard) {
  const {g,fine}=a
  const z=3.967
  for(const y of [5.383,6.244])g.box(railIron,[0,y,z],[10.651,.068,.082])
  g.box(verde,[0,5.314,z+.029],[10.671,.134,.12],.011)
  g.pipe(traces,[-5.399,6.345,z],[5.399,6.345,z],.05,fine?14:7)
  for(let i=-4;i<=4;i++){
    const x=i*1.265
    g.box(cap,[x,5.813,z],[.079,1.125,.115],.007)
    if(i===4)continue
    for(const j of pair) {
      g.beam(verde,[x+.044,5.814-.447*j,z+j*.016],[x+1.218,5.814+.447*j,z+j*.016],.042,.026)
    }
    if(fine) {
      g.box(railIron,[x,5.368,z+.069],[.149,.192,.049],.009)
      rivet(a,[x,5.358,z+.0935],nose,.025)
      for(let k=1;k<10;k++){
        const q=x+.1265*k
        g.box(sink,[q,5.812,z-.035],[.014,.865,.019])
      }
      g.band(joint,[x+.632,5.814,z],-.036,.065,.065,0,.008,12,nose)
      rivet(a,[x+.632,5.814,z+.065],nose,.017)
    }
  }
  for(const s of pair){
    const x=s*5.12
    g.pipe(traces,[x,6.345,-3.84],[x,6.345,1.879],.043,fine?13:6)
    for(const h of [5.351,6.118])g.box(cast,[x,h,-.977],[.091,.083,5.69])
    for(let j=0;j<=4;j++) {
      g.box(railIron,[x,5.807,-3.789+1.403*j],[.103,1.09,.074])
    }
    for(let k=0;k<(fine?41:14);k++){
      const v=-3.814+5.664*(k+.5)/(fine?41:14)
      g.box(verde,[x,5.741,v],[.025,.77,fine?.052:.118])
    }
  }
  // Enamel concourse lettering sits in a returned silencer board. Offered
  // to the front rim by two cleats, leaving the guard behind it intact.
  const center:V=[-.489,5.082,4.19]
  for(const x of [-2.488,-.519,1.507])
    g.box(sink,[x,5.111,4.087],[.138,.76,.153],.009)
  if(fine) {
    die(a,joint,center,nose,rect(4.77,.695),.13,.063,3)
    die(a,cap,[-.489,5.082,4.196],nose,rect(4.724,.641),.01,.049,3,brass)
    stamp(a,[-.618,5.14,4.196],nose,'MERCANTILE',.333,bone)
    stamp(a,[-.618,4.886,4.196],nose,'UPPER YARD  04',.089,lamp)
    for(const x of [-2.607,1.634]){
      for(const h of [4.864,5.29])rivet(a,[x,h,4.19],nose,.021,steel)
      bleed(a,[x,5.263,4.196],nose,.336,.063,Math.round(96*x))
    }
    fretting(a,[.735,5.361,4.196],nose,1.41,.057,23,529)
  }else{
    g.box(cap,[-.489,5.082,4.121],[4.77,.695,.138],.024)
    stamp(a,[-.618,5.14,4.19],nose,'MERCANTILE',.333,bone)
  }
}
export function rainHall(a:Yard){
  standards(a)
  edge(a)
  roof(a)
  stacks(a)
  partition(a)
  extraction(a)
}
// North lights face out towards the crossing. The high face is framed
// glass. Standing seams on both slopes discharge to opposite sides.
function roof(a:Yard) {
  const {g,fine}=a
  const roll=rand(19645)
  type Knot=[number,number]
  const nodes:Knot[]=[[-4.098,8.912],[-.509,11.013],[.308,9.486],[3.925,8.903]]
  function row(stock:Coating,x:number,y:number,z:number,w:number,h:number) {
    g.box(stock,[x,y,z],[w,h,.103],fine?.006:0)
  }
  for(const [i,[z,h]] of nodes.entries()){
    row(i===1?joint:cap,0,h-.102,z,10.664,.194)
    if(fine)row(sink,0,h-.193,z+.012,10.68,.036)
  }
  // Purlins sit along the fall of the roof. Keep the splices at the
  // portal frames. The two zinc courses have staggered repair plates.
  for(let k=0;k<3;k++) {
    const [z0,h0]=nodes[k], [z1,h1]=nodes[k+1]
    const glass=k===1
    const bays=glass?16:11
    const w=10.612/bays
    for(let j=0;j<bays;j++) {
      const x=w*(j-(bays-1)*.5)
      const grey=glass?mix(daylight,bottle,.18+.69*roll()):mix(sink,patina,.16+.27*roll())
      if(glass&&j===3){
        for(let i=0;i<7;i++){
          const t=i/7, t1=t+.167
          g.beam(i%2?verde:cap,[x,h0+t*(h1-h0),z0+t*(z1-z0)],[x,h0+t1*(h1-h0)+.113,z0+t1*(z1-z0)+.113],.037,w-.026-i*.002)
        }
      }else{
        g.beam(!glass&&j===7&&k===0?zinc:grey,[x,h0,z0],[x,h1,z1],glass?.046:.063,w-.011-k*.003)
      }
      if(fine||glass||j%2===0){
        const u=x-w*.5
        g.beam(glass?cap:steel,[u,h0+.006,z0+.007],[u,h1+.006,z1-.007],glass?.129:.124,glass?.042:.029+k*.002,fine?.006:0)
      }else g.beam(railIron,[x-w*.5,h0+.008,z0+.011],[x-w*.5,h1+.008,z1-.009],.058,.032+k*.003)
    }
    g.beam(steel,[w*bays*.5,h0,z0-.013],[w*bays*.5,h1,z1+.009],.117,.038+k*.002,.004)
    for(let i=-2;i<=2;i++){
      const x=2.525*i
      g.beam(i===0?verde:cap,[x,h0-.166,z0],[x,h1-.166,z1],.282,.152+k*.002)
      if(fine)for(const d of pair)g.beam(railIron,[x+d*.081,h0-.273,z0],[x+d*.081,h1-.273,z1],.065,.052-k*.003)
    }
    if(fine) {
      for(const t of glass?[.443]:[.27,.54,.806]){
        const h=h0+t*(h1-h0)
        const z=z0+t*(z1-z0)
        g.box(glass?verde:cast,[0,h-.083,z],[10.621,.121,.081],.004)
        if(!glass)for(let j=-4;j<=4;j++) {
          const x=j*w
          g.beam(ash,[x-.211,h-.123,z],[x+.281,h-.123,z],.065,.148)
        }
      }
    }
  }
  // A pair of returned tension chords carry the roof-light frame to
  // the purlins. The lower chord also anchors the caged work lights.
  for(const [k,z] of [-3.829,.333,3.947].entries()){
    const h=[8.698,9.107,8.621][k]
    g.box(cap,[0,h,z],[10.197,.121,.151],.009)
    g.box(railIron,[0,h-.22,z-.017],[10.033,.059,.169])
    const end=k===2
    for(let j=-8;j<8;j++){
      const x=j*.623
      g.beam(j%3?verde:railIron,[x,h-(j%2?.233:0),z-.015],[x+.625,h-(j%2?0:.233),z-.015],.048,j%2?.047:.049)
      if(!fine)continue
      g.box(sink,[x+.018,h-.105,z+.019],[.048,.251,.065])
      rivet(a,[x+.018,h-.216,z+.0675],nose,.022)
    }
    for(const x of [-3.69,.84,3.34]) {
      if(end&&x<0)continue
      const y=h-.425
      for(const d of pair) {
        g.box(railIron,[x+.568*d,y+.087,z],[.042,.259,.086])
      }
      g.box(gun,[x,y,z],[1.356,.113,.257],.018)
      g.box(lamp,[x,y-.069,z+.027],[1.206,.056,.177],.014)
      if(fine)for(let j=-5;j<=5;j++){
        const u=x+.117*j
        g.box(steel,[u,y-.068,z+.133],[.014,.081,.022],.003)
        g.box(cast,[u,y-.104,z+.026],[.012,.019,.223])
      }
    }
  }
  // Roof crest is folded on a second batten over the glazing. A narrow
  // vent below the coping is protected by the return on the lee face.
  g.box(joint,[0,11.024,-.505],[10.739,.113,.196],.028)
  g.box(traces,[0,11.078,-.499],[10.701,.034,.133],.009)
  for(const s of pair){
    const x=5.146*s
    g.beam(cap,[x,8.676,-3.867],[x,9.089,.311],.157,.132)
    g.beam(railIron,[x,9.165,.375],[x,8.673,3.91],.092,.154)
    g.beam(cap,[x,8.77,-3.488],[x,10.915,-.548],.111,.163)
    for(let i=1;i<5;i++){
      const z=-3.9+i*.658
      const high=8.814+(z+4.095)*.585
      const low=8.685+i*.064
      g.beam(i===3?joint:verde,[x,low,z],[x,high,z],.109,.071,.009)
    }
    g.pipe(railIron,[x,8.746,-3.637],[x,10.41,-1.002],.031,fine?11:6)
  }
}
// Open half-round eaves. Two shoes, rainheads and cast stack clamps
// descend past the full depth of the walkway into the ground collectors.
function stacks(a:Yard) {
  const {g,fine,tube}=a
  for(const [z,y] of [[4.012,8.788],[-4.007,8.794]]) {
    const p:V=[0,y,z]
    sector(a,sink,p,[X,Y,Z],[[-5.271,.159],[-5.271,.137],[5.271,.137],[5.271,.159]],Math.PI*.513,Math.PI*1.487,14)
    for(const s of pair){
      g.pipe(patina,[-5.294,y,z+.145*s],[5.294,y,z+.145*s],.019,fine?12:6)
    }
    for(let j=-6;j<=6;j++){
      const x=j*.853
      if(!fine&&j%3)continue
      g.box(railIron,[x,y-.086,z-.051],[.041,.074,.258],.005)
      if(fine) {
        sector(a,railIron,p,[X,Y,Z],[[x-.028,.176],[x-.028,.155],[x+.028,.155],[x+.028,.176]],1.618,4.667,10)
        rivet(a,[x,y-.065,z+.153],nose,.016,cast)
      }
    }
  }
  for(const s of pair) {
    const x=s*4.787,z=3.948
    const p:V=[x,0,z]
    const pipe=s>0?traces:patina
    g.pipe(pipe,[x,.253,z],[x,8.489,z],.082,fine?18:8)
    g.turn(railIron,p,[[.045,0],[.045,.153],[.118,.154],[.156,.125],[.356,.113],[.433,.098],[.45,.071]],fine?20:9,up)
    g.turn(cap,p,[[8.364,0],[8.364,.115],[8.447,.117],[8.574,.192],[8.733,.192],[8.75,.169],[8.588,.142],[8.461,.051]],fine?20:9,up)
    for(const h of [.417,1.566,3.618,4.427,5.514,6.583,8.351]) {
      g.band(h===1.566?redLead:cast,p,h-.048,h+.048,.107,.071,.009,fine?16:7,up)
      g.box(cap,[s*4.939,h,z-.031],[.285,.067,.052])
      if(fine) {
        g.box(joint,[x+s*.109,h,z+.033],[.089,.078,.078],.006)
        rivet(a,[x+s*.117,h,z+.072],nose,.024)
      }
    }
    // Diverter for the market's wash-down hose. Tee, union and lever
    // sit behind the line of the approach. No spur protrudes into it.
    g.pipe(railIron,[x,.776,z],[x-.213*s,.776,z],.055,10)
    g.pipe(steel,[x-.192*s,.776,z],[x-.255*s,.776,z],.081,8)
    tube(traces,[[x-.21*s,.776,z],[x-.355*s,.776,z],[x-.355*s,.462,z]],.041,.073)
    g.band(joint,[x-.355*s,.454,z],0,.069,.059,.034,.004,9,up)
    if(fine) {
      const u=x-.355*s
      g.pipe(steel,[u,.708,z],[u,.734,z+.096],.023,10)
      g.band(redLead,[u,.734,z],.084,.115,.101,.086,.004,22,nose)
      for(let j=0;j<3;j++) {
        const t=j*Math.PI*2/3
        g.pipe(redLead,[u,.734,z+.093],[u+.095*Math.cos(t),.734+.095*Math.sin(t),z+.099],.009,7)
      }
      g.band(cast,[u,.734,z],.072,.126,.027,0,.003,6,nose)
    }
    // Copper leader at the back. A squared sleeve hides the expansion
    // joint where the waste pipe passes through the upper storey.
    const r=-3.829
    tube(patina,[[s*4.971,8.768,-4.061],[s*4.577,8.536,-4.061],[s*4.577,.106,-4.061]],.065,.151)
    for(const h of [.296,2.05,3.823,5.692,8.104]) {
      g.box(sink,[s*4.711,h,r-.159],[.473,.117,.161],.014)
      g.band(joint,[s*4.577,h,-4.061],-.087,.087,.089,.061,.011,fine?14:8,up)
    }
  }
}

function partition(a:Yard) {
  const {g,fine}=a
  const roll=rand(46482)
  // At pavement level a double header, bonded brick piers and lintels
  // make four infill bays. Continuous wet main at kick height behind.
  g.box(soot,[0,.309,-3.817],[10.103,.526,.45],.038)
  g.box(gun,[0,4.343,-3.833],[10.233,.54,.223],.038)
  for(let i=0;i<4;i++){
    const x=(i-1.5)*2.43
    g.box(brick,[x,1.989,-3.812],[2.396,2.921,.164])
    g.box(dark,[x,3.822,-3.827],[2.392,.776,.157])
    if(fine) {
      for(let j=0;j<13;j++){
        const off=(i+j)%2
        for(let k=0;k<4+off;k++){
          const L=Math.max(0,(k-off*.5))*.59,R=Math.min(4,(k+1-off*.5))*.59
          const u=x-1.18+(L+R)/2
          const tint=mix(brick,soot,.11+roll()*.43)
          g.box(tint,[u,.664+.222*j,-3.81],[R-L-.008,.214,.173+.037*roll()])
        }
      }
      for(const d of pair){
        bleed(a,[x+.672*d,3.933,-3.7485],nose,.389,.108,76*i+d)
      }
    }
    for(let j=0;j<6;j++){
      const y=3.474+j*.113
      g.beam(sink,[x,y,-3.714],[x,y+.087,-3.794],.026,2.293)
    }
  }
  for(const s of pair) {
    g.pipe(patina,[s*.218,.69,-3.962],[s*4.815,.69,-3.962],.093,fine?15:7)
    g.box(cast,[s*2.378,.684,-3.912],[.092,.361,.267],.019)
    g.box(gun,[s*.283,.714,-3.879],[.319,.281,.259])
  }
  g.box(verde,[0,upper+.409,-3.813],[10.396,.824,.236],.031)
  // Upper glazing steps back to protect the sill. Warped replacement
  // boards and louvers patch a former high-level loading door on the west.
  for(let j=-4;j<=4;j++){
    const x=j*1.082
    if(j===-3||j===-2){
      for(let k=0;k<14;k++){
        const u=x-.542, v=x+.542
        const y=6.157+k*.157
        g.beam(mix(ash,soot,roll()*.48),[u,y,-3.826],[v,y+Math.sin(k)*.013,-3.839],.146,.075,.004)
      }
      g.beam(soot,[x-.413,6.083,-3.895],[x+.422,8.273,-3.895],.146,.09)
    }else{
      g.box(j%3===0?bottle:daylight,[x,7.176,-3.799],[1.076,2.31,.097])
      for(const d of pair)g.box(railIron,[x,7.207+d*.671,-3.807],[1.078,.046,.142])
      if(fine) {
        g.box(sink,[x,7.154,-3.807],[.042,2.161,.165])
        for(const d of pair)
          bleed(a,[x+d*.456,6.513,-3.7505],nose,.419,.077,j*3+d)
      }
    }
  }
  for(let i=-2;i<=2;i++){
    const x=i*2.43
    g.box(railIron,[x,2.332,-3.786],[.141,4.525,.272],.012)
    if(fine) {
      for(const h of [.376,2.982,3.638,4.437]) {
        g.box(sink,[x,h,-3.766],[.206,.151,.299],.012)
        rivet(a,[x,h,-3.6165],nose,.022)
      }
      chip(a,[x,1.299,-3.65],nose,.087,.256,i+89)
    }
  }
  for(let j=-5;j<5;j++){
    const x=(j+.5)*1.082
    g.box(cap,[x,7.061,-3.794],[.103,2.986,.182])
    if(fine)g.box(steel,[x,6.116,-3.651],[.133,.066,.193])
  }
  for(const h of [6.052,8.361])g.box(sink,[0,h,-3.798],[10.122,.108,.315],.019)
  // A dark wet line and brass markers mark the run of the feeder main.
  if(fine) {
    for(let j=-7;j<=7;j++){
      const x=j*.644
      bleed(a,[x,6.002,-3.695],nose,.53,.156,44+j)
      if(j%2===0)rivet(a,[x,5.819,-3.695],nose,.022,traces)
    }
  }
}
// A replacement fan bank is hung from the third portal. Each throat is
// open. The blades are pitched along their actual radial shafts and have
// clearance to the shroud, front mesh and the belt casing.
function extraction(a:Yard) {
  const {g,fine,tube}=a
  const h=7.984,z=3.911
  const motor=metal.satin(0x50534c)
  for(const u of [-4.296,-3.458,-2.601,-1.776]){
    g.box(sink,[u,8.058,z-.024],[.048,1.039,.127],.007)
    if(fine)for(const y of [8.39,8.519]){
      g.box(railIron,[u,y,z+.046],[.194,.106,.066],.006)
      for(const d of pair)rivet(a,[u+.057*d,y,z+.079],nose,.017)
    }
  }
  for(const d of pair){
    g.box(cap,[-3.029,h+.397*d,z],[2.593,.064,.294],.009)
    if(fine) {
      g.box(steel,[-3.028,h+.399*d,z+.145],[2.614,.084,.023],.006)
      fretting(a,[-2.786,h+.399*d,z+.1565],nose,1.619,.053,17,56+d)
    }
  }
  for(const [i,x] of [-3.881,-3.024,-2.186].entries()){
    const center:V=[x,h,z]
    const c=i===2?redLead:railIron
    const sides=fine?36:14
    g.band(c,center,-.202,.124,.407,.369,.008,sides,nose)
    g.band(motor,center,-.128,.027,.372,.356,.005,sides,nose)
    g.band(steel,center,.093,.151,.402,.365,.008,sides,nose)
    g.band(sink,center,-.277,.036,.099,0,.018,fine?18:8,nose)
    g.band(joint,center,-.053,.086,.111,0,.009,fine?16:7,nose)
    for(let j=0;j<5;j++){
      const t=i*1.082+j*Math.PI*.4
      const c=Math.cos(t),s=Math.sin(t)
      // Airfoil axes. Half chords at tip and root follow the same
      // direction so that only the leading edge projects forward.
      const v:V=[c,s,0],u:V=[-s,c,0]
      const sine=Math.sqrt(1-.934*.934)
      const b:V=[u[0]*.934,u[1]*.934,sine]
      const r:V=[-u[0]*sine,-u[1]*sine,.934]
      g.loft(i===0?traces:sink,[[.072,.039,.017,.006],[.241,.086,.012,.007,.017],[.328,.066,.008,.005,.023]],
        [x,h,z-.029],[v,b,r])
      if(fine||j%2===0)g.pipe(gun,[x,h,z-.171],[x+c*.382,h+s*.382,z-.152],.014,7)
    }
    if(!fine)continue
    for(let j=0;j<5;j++){
      const r=.102+j*.052
      g.band(c,center,.116,.128,r+.007,r-.004,0,32,nose)
    }
    for(let j=0;j<10;j++){
      const t=Math.PI*j/5
      const dx=Math.cos(t),dy=Math.sin(t)
      const p:V=[x+dx*.382,h+dy*.382,z+.151]
      g.beam(c,[x+dx*.073,h+dy*.073,z+.119],[x+dx*.381,h+dy*.381,z+.121],.012,.013)
      rivet(a,p,nose,.011)
    }
    g.band(gun,center,.094,.144,.088,0,.008,12,nose)
    g.band(brass,center,.114,.162,.036,0,.004,6,nose)
    tube(dark,[[x,h,z-.238],[x-.139,h+.059,z-.262],[x-.331,h+.212,z-.226],[x-.361,h+.393,z-.116]],.016,.067)
  }
  // Distribution trunk and hanging loom on the rear face, 150 mm
  // above the passage height. A broken mounting clamp is bridged by
  // the longer of the last two spans.
  g.box(railIron,[-3.107,8.457,3.727],[3.76,.154,.162],.016)
  g.box(cap,[-1.447,8.174,3.865],[.466,.687,.286],.037)
  if(fine) {
    die(a,redLead,[-1.447,8.174,4.018],nose,rect(.419,.625),.022,.029)
    for(let i=0;i<6;i++) {
      g.box(cast,[-1.453,8.131-.032*i,4.026],[.281,.02,.038],.004)
    }
    stamp(a,[-1.457,8.273,4.018],nose,'EX 3',.079,bone)
    bleed(a,[-1.56,8.39,4.018],nose,.201,.072,279)
    chip(a,[-1.337,8.438,4.018],nose,.123,.029,556)
  }
  for(let j=0;j<(fine?5:2);j++) {
    const y=8.397+j*.022,v=3.659+j*.028
    tube(j===1?joint:dark,[[-1.414,8.128,3.781],[-1.34,y-.148,v],[-.713,y,v],[.136,y-.215,v-.017],
      [1.09,y-.219-j*.019,v-.042],[2.414,y,v],[3.324,y-.218-j*.026,v],[4.972,y-.018,v],[5.042,8.47,3.864]],.014,.126)
  }
}
