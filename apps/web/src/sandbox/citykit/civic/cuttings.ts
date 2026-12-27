import { formedTube, metal, milled } from '../../port/metalwork'
import { type V, Z, add, mul, tau } from '../../vessel/geometry'
import { type Job, arc, forward, radial, signs, slab, vertical } from './fabrication.ts'
import { blackened, bolt, cable, chalk, cord, fastener, oxide, rubber, stamp, tint, zinc } from './joinery.ts'
import { fern, herb, leaf, scatter, soil, spiral } from './botany.ts'
import { noise, rust, seep, stepWear } from './wear.ts'

const spruce=metal.grit(0x846049)
const pitch=metal.grit(0x523e32)
const beam=metal.satin(0x4e5350)
const brass=metal.turned(0x927757)
const suede=metal.grit(0x65402c)
const fibre=metal.cord(0x907352)
const fresh=metal.grit(0x65734a)
const cambium=metal.grit(0xb19066)
const blue=metal.enamel(0x486273)
const brick=metal.enamel(0x8e462f)
const dark=metal.carbon(0x292d2c)

// A shoot is cut on the bias, leaving pale end grain on the stock. The
// bottom few nodes have already been stripped for grafting.
function scion(job:Job,p:V,length:number,phase:number,lift:number) {
  const {g,fine}=job
  const at=(f:number)=>add(p,[f*length,lift*f*f,.027*Math.sin(3*f+phase)])
  g.pipe(pitch,at(0),at(.451),.011,6,.008)
  g.pipe(pitch,at(.44),at(1),.009,6,.004)
  const b=at(.451)
  if(fine)g.pipe(cambium,add(at(0),[-.002,0,0]),at(.031),.009,6)
  for(let i=0;i<(fine?10:5);i++) {
    const a=phase+spiral*i
    const f=(i+.22)/(fine?10:5)
    const root=add(mul(b,1-f),mul(at(1),f))
    const end=add(root,[.052+.046*noise(a),.036+.059*noise(i+phase),.085*Math.cos(a)])
    leaf(job,root,end,.018,tint(fresh,.69+.36*noise(a*.813)),pitch,a,.023,fine?5:3)
  }
}

// A cast bench vice holds the crotch of a young branch, leaving the fresh
// cut projecting past the end of the table. A sliding tommy bar drives it.
function vice({g,m,fine}:Job) {
  const p:V=[-.706,.946,.137]
  g.band(beam,p,0,.063,.147,0,.011,fine?24:12,vertical)
  g.band(dark,p,.047,.082,.119,0,.006,12,vertical)
  g.box(m.panel,[-.706,1.079,.193],[.174,.127,.336],.027)
  for(const s of signs) {
    const z=.177+s*.057
    g.loft(m.panel,[[1.093,.055,.082,.018],[1.169,.039,.117,.012],[1.206,.038,.118,.009]],[-.706,0,z],vertical)
    g.box(zinc,[-.706,1.191,z-s*.037],[.244,.043,.021],.006)
    if(fine)for(let j=-4;j<=4;j++)g.box(dark,[-.706+.024*j,1.211,z-s*.041],[.01,.006,.015])
  }
  const o:V=[-.706,1.071,.332]
  g.turn(brass,o,[[0,.056],[.041,.049],[.051,.029],[.089,.029],[.103,.041],[.137,.041],[.147,0]],12,forward)
  g.pipe(zinc,[-.851,1.004,.452],[-.549,1.144,.452],.012,8)
  for(const s of signs)g.pipe(dark,[-.7+s*.141,1.074+s*.066,.452],[-.7+s*.162,1.074+s*.075,.452],.021,9)
}

// Coppice yard. Only the left half needs a heavy worktop. The right
// half has a clear fall through the bars into a removable split-cane trug.
function grafting(job:Job) {
  const {g,m,fine}=job
  for(const x of [-.723,.714]) {
    slab(g,blackened,[x,.033,0],.192,.066,.909,.046)
    for(const s of signs) {
      const a:V=[x,.037,.343*s],b:V=[x,.862,.192*s]
      g.beam(pitch,a,b,.099,.121,.009)
      g.beam(m.panel,a,[x,.251,s*.306],.122,.143,.013)
      g.beam(beam,[x,.509,.257*s],[x*.647,.842,.287*s],.063,.072)
      if(fine)fastener(g,[x+s*.061,.066,.411],.015,true)
    }
    g.box(beam,[x,.827,.006],[.151,.144,.879],.017)
    g.box(spruce,[x,.273,-.002],[.139,.126,.716],.009)
    g.pipe(oxide,[x,.283,.329],[x,.283,.373],.041,7)
  }
  g.box(spruce,[0,.307,-.232],[1.714,.164,.103],.011)
  for(const z of [-.326,.374])g.box(blackened,[0,.837,z],[1.828,.121,.105],.011)
  for(let i=0;i<6;i++) {
    const z=(i-2.5)*.153
    g.box(tint(spruce,.84+.221*noise(i)),[-.389,.923,z],[1.093,.061,.147],.005)
    if(fine) {
      stepWear(job,[-.393,.9535,z-.053],.469,.078,i+1)
      fastener(g,[-.736,.9535,z],.012,true)
    }
  }
  for(let j=0;j<8;j++) {
    const x=.194+j*.098
    g.box(j===6?oxide:beam,[x,.912,0],[.054,.053,.884],.009)
    if(fine)fastener(g,[x,.9385,.371],.011,true)
  }
  // Nested tapered laths span a real open mouth, with two cane bindings.
  const c:V=[.382,0,.097]
  const n=fine?26:14
  g.band(suede,c,.197,.253,.198,0,.006,n,vertical)
  g.turn(pitch,c,[[.217,.171],[.288,.218],[.632,.274],[.684,.28],[.699,.254],[.502,.215],[.497,0]],n,vertical)
  for(let j=0;j<n;j++) {
    const a=j*tau/n
    g.beam(tint(spruce,.808+.209*noise(j)),add(c,radial(a,.193,.219)),add(c,radial(a,.286,.712)),.023,1.327/n,.003)
  }
  for(const y of [.291,.523,.683]) {
    const r=.235+(y-.29)*.157
    g.band(y>.6?beam:fibre,c,y-.021,y+.019,r,r-.036,.005,n,vertical)
  }
  for(const s of signs) {
    const x=c[0]+s*.189
    formedTube(g,beam,[[x,.646,.284],[x,.794,.284],[x,.794,.351]],.016,.036,6)
    g.pipe(brass,[x,.618,.241],[x,.618,.329],.027,8)
  }
  g.band(soil,c,.453,.588,.248,0,.009,n,vertical)
  for(let i=0;i<4;i++)fern(job,add(c,radial(i*spiral,.082,.58)),.27,.166,1.921*i-.48)
  vice(job)
  scion(job,[-.881,1.181,.177],.781,0,.067)
  scion(job,[-.561,.959,-.069],.633,2.25,.184)
  // Storage rail and hanging grafting knives.
  for(const x of [-.798,.663])g.beam(m.panel,[x,.779,-.395],[x,1.282,-.446],.074,.065,.005)
  formedTube(g,oxide,[[-.801,1.139,-.431],[-.801,1.301,-.441],[-.56,1.301,-.441],[-.56,1.258,-.441]],.014,.028,7)
  g.box(m.panel,[-.081,1.24,-.442],[1.607,.114,.091],.012)
  for(let j=0;j<5;j++) {
    const x=.013+j*.123
    g.pipe(oxide,[x,1.236,-.427],[x,1.236,-.347],.016,7)
    g.box(j===2?m.accent:pitch,[x,1.209,-.364],[.041,.136,.036],.013)
    g.loft(zinc,[[1.023+.015*(j%3),.006,.004,.002,0,.023],[1.077,.006,.023,.002],[1.155,.005,.021,.002]],[x,0,-.366],vertical)
  }
  g.band(fibre,[-.268,.951,-.278],0,.121,.112,.053,.006,n,vertical)
  g.box(beam,[-.421,.819,.418],[.404,.092,.024],.007)
  stamp(g,'A13',[-.422,.821,.429],.059,chalk)
  if(!fine)return
  // The loose end of the tying cord loops over the rail.
  cord(g,fibre,[-.302,1.041,-.366],[-.798,1.083,-.316],[-.29,1.403,-.399],[-.692,1.307,-.451],.006,17)
  for(let i=0;i<8;i++)g.pipe(i===4?m.accent:oxide,[-.73+i*.031,1.243,-.415],[-.73+i*.031,1.243,-.376],.009,7)
  for(const x of [-.723,.714])for(const s of signs) {
    const z=s*.304
    g.box(beam,[x,.332,z],[.156,.033,.139],.009)
    g.box(oxide,[x,.782,.373*s],[.178,.057,.131],.006)
    if(s>0)fastener(g,[x,.783,.4385],.022)
    for(let i=0;i<4;i++)g.pipe(zinc,[x-.066,.064,z+i*.019*s],[x-.066,.084,z+i*.019*s],.008,6)
  }
  for(const x of [-.592,-.262])fastener(g,[x,.822,.43],.011)
  for(let i=0;i<9;i++)g.band(cambium,[-.268,.953,-.278],.007+i*.012,.012+i*.012,.116,.109,.001,n,vertical)
  scatter(job,[-.201,.9535,.231],.149,2.17,25,.394)
  seep(job,[-.721,.856,.4265],.112,.066,1.127,rust)
}


// Tissue culture bench. The air curtain, refrigerated rotary holder and
// narrow tool wing share one swept return duct on the service side.
function sterile(job:Job) {
  const {g,m,fine}=job
  const n=fine?32:16
  const o:V=[.412,0,.008]
  g.loft(blue,[[0,.334,.513,.146],[.063,.345,.527,.117],[.139,.266,.398,.117,-.06],
    [.693,.164,.216,.062,-.201,.183],[.829,.321,.448,.133,-.058,.21]],[ -.354,0,0],vertical)
  slab(g,m.seam,[-.265,.132,-.08],.751,.069,.528,.096)
  g.loft(m.panel,[[.113,.206,.363,.066],[.213,.166,.32,.071,-.033],
    [.646,.122,.181,.038,-.147,.158],[.776,.173,.238,.067,-.11,.172]],[-.361,0,.061],vertical)
  milled(g,m.frame,[-.406,.217,.209],.465,.14,.123,.039,.008,2)
  for(let j=-4;j<=4;j++)g.box(rubber,[-.404+j*.045,.224,.269],[.024,.079,.016])
  // Cable loom follows the back of the riser, then sweeps up under the pan.
  for(const s of signs) {
    const x=-.142+.11*s
    cord(g,s>0?m.inlay:cable,[x,.078,-.234],[x+.78,.173,-.387],[.519,.589,-.274],[.42+.083*s,.813,-.129],.029,11,8)
    g.pipe(zinc,[.42+.083*s,.694,-.129],[.42+.083*s,.821,-.129],.047,9)
  }
  g.loft(m.frame,[[-.912,.045,.223,.034],[-.761,.091,.319,.051],[-.256,.098,.424,.062],
    [.271,.094,.413,.042],[.509,.049,.301,.037]],[0,.822,0])
  g.loft(m.panel,[[-.933,.021,.187,.016,0,.033],[-.79,.039,.317,.029],
    [-.149,.039,.432,.021],[.242,.039,.408,.017],[.469,.029,.273,.021]],[0,.9145,0])
  g.turn(m.inlay,o,[[.743,0],[.759,.282],[.834,.479],[.892,.498],[.939,.494],[.94,.343],[.922,0]],n,vertical)
  g.band(m.seam,o,.934,.964,.458,.303,.007,n,vertical)
  g.band(m.panel,o,.949,.986,.426,0,.008,n,vertical)
  g.band(m.frame,o,.966,.997,.213,0,.008,n,vertical)
  g.band(m.glass,o,.991,1.003,.181,0,.003,n,vertical)
  g.band(zinc,o,.996,1.019,.067,.032,.004,n,vertical)
  for(let i=0;i<8;i++) {
    const a=i*tau/8
    const p=add(o,radial(a,.323,.977))
    g.band(m.frame,p,-.004,.037,.096,.052,.006,fine?16:8,vertical)
    g.band(blue,p,.029,.09,.079,0,.007,10,vertical)
    g.band(m.trim,p,.073,.097,.082,.061,.003,10,vertical)
    g.band(soil,p,.089,.103,.066,0,0,9,vertical)
    if(i!==6)herb(job,add(p,[0,.1,0]),.085+.028*noise(a),a,9,1.052)
    if(fine) {
      arc(g,i===1?m.accent:blue,add(o,[0,.985,0]),.407,.014,.008,a-.183,a+.184,4)
      fastener(g,add(o,radial(a+.382,.26,.986)),.012,true)
    }
  }
  // Removable carbon bed and flexible supply lines on the exposed side.
  g.box(m.frame,[-.594,.506,-.131],[.243,.447,.295],.042)
  g.box(m.inlay,[-.709,.521,-.129],[.078,.398,.259],.025)
  for(const s of signs) {
    const z=-.119+s*.09
    formedTube(g,s>0?blue:zinc,[[-.651,.162,z],[-.793,.203,z],[-.793,.684,z],[-.545,.779,z]],.018,.058,8)
    for(const y of [.341,.592])g.pipe(m.trim,[-.793,y,z],[-.793,y+.054,z],.026,9)
  }
  for(let k=0;k<8;k++)g.box(m.seam,[-.746,.376+.038*k,-.126],[.026,.019,.147])
  g.box(blue,[-.362,.426,.112],[.279,.211,.106],.017)
  milled(g,m.frame,[-.361,.426,.169],.213,.137,.037,.019,.006,2)
  g.band(m.trim,[-.397,.428,.174],.007,.038,.048,0,.005,12,forward)
  g.band(rubber,[-.397,.428,.174],.03,.05,.039,0,.004,12,forward)
  g.box(m.accent,[-.315,.421,.187],[.019,.081,.013])
  // A cantilevered filter hood leaves the rotating cups within reach.
  g.loft(blue,[[.796,.133,.349,.055],[1.143,.089,.257,.041,-.051,.048],
    [1.286,.157,.283,.073,.018,.044]],[-.303,0,-.307],vertical)
  g.loft(m.panel,[[-.739,.021,.097,.016],[-.57,.057,.164,.034],[-.022,.057,.19,.039],
    [.357,.043,.162,.034],[.611,.023,.101,.017,-.028]],[0,1.297,-.279])
  g.box(m.frame,[-.052,1.249,-.142],[1.093,.077,.112],.023)
  g.box(m.signal,[-.044,1.231,-.09],[.988,.02,.027])
  milled(g,m.frame,[-.371,1.109,-.239],.425,.17,.112,.023,.011,2)
  milled(g,m.glass,[-.371,1.109,-.181],.387,.132,.022,.016,.004,2)
  stamp(g,'B02',[-.428,1.109,-.171],.054,m.signal)
  for(let j=0;j<4;j++)g.box(j===3?m.accent:m.glow,[-.32+j*.036,1.095,-.168],[.022,.023+.016*j,.009])
  slab(g,m.seam,[-.507,.959,.131],.59,.014,.316,.062)
  slab(g,m.tread,[-.507,.964,.131],.553,.012,.284,.052)
  for(let j=-1;j<=1;j++) {
    const p:V=[-.617,.981,.133+j*.069]
    g.pipe(j===1?m.accent:blue,p,add(p,[.194,0,-.02]),.015,8)
    g.pipe(bolt,add(p,[.174,0,-.017]),add(p,[.281,0,-.034]),.009,7,.003)
  }
  if(!fine)return
  for(let i=0;i<16;i++)g.box(blue,[-.521+i*.047,1.352,-.32],[.028,.014,.179])
  for(let j=0;j<7;j++){
    const x=-.708+j*.039
    g.box(blackened,[x,.901,.343+.008*j],[.024,.019,.049])
  }
  arc(g,m.glow,add(o,[0,.902,0]),.493,.017,.012,-.14,1.633,11)
  stepWear(job,[-.112,.9535,.292],.217,.083,.721)
  seep(job,[-.503,.226,.2705],.069,.038,.884)
}

// Mobile thornwood cutter. The long blade is raised against the stop.
// Weight goes into the offset axle and a drop leg under the tool end.
function field(job:Job) {
  const {g,m,fine}=job
  const n=fine?28:14
  const hub:V=[.482,.322,0]
  g.pipe(beam,add(hub,[0,0,-.484]),add(hub,[0,0,.484]),.054,10)
  for(const s of signs) {
    const p=add(hub,[0,0,s*.382])
    g.band(rubber,p,-.074,.074,.322,.256,.023,n,forward)
    g.turn(oxide,p,[[-.062,.271],[-.064,.239],[-.021,.201],[.025,.201],[.064,.239],[.062,.271]],n,forward)
    g.band(m.inlay,p,-.098,.098,.093,.042,.008,12,forward)
    g.band(zinc,p,-.112,.112,.068,0,.007,8,forward)
    for(let j=0;j<9;j++) {
      const a=tau*j/9
      const point=(t:number,r:number,z:number):V=>add(p,[Math.sin(t)*r,Math.cos(t)*r,z])
      g.beam(brick,point(a,.072,-s*.023),point(a+.277,.242,s*.019),.032,.041,.004)
      if(fine)g.pipe(beam,point(a,.076,s*.056),point(a-.193,.225,0),.009,6)
    }
    if(fine)for(let i=0;i<n;i++) {
      const a=(i+.5)*tau/n
      const u:V=[Math.cos(a),-Math.sin(a),0],v:V=[Math.sin(a),Math.cos(a),0]
      g.box(m.tread,add(p,mul(v,.315)),[.042,.012,.093],0,[u,v,Z])
    }
    const z=s*.238
    g.beam(beam,[.482,.305,z],[.681,.913,z],.071,.068,.011)
    g.beam(brick,[.482,.337,z],[-.707,.845,z],.083,.069,.009)
    g.beam(oxide,[-.716,.088,z],[-.36,.806,z],.061,.072,.007)
    g.beam(m.inlay,[-.701,.115,z],[.221,.845,z],.057,.053,.008)
    g.box(beam,[-.723,.058,z],[.149,.107,.144],.021)
    g.box(beam,[.479,.313,z],[.177,.145,.114],.016)
    g.pipe(brass,[-.545,.446,z-.051],[-.545,.446,z+.051],.043,8)
  }
  slab(g,dark,[-.723,.033,0],.186,.066,.698,.045)
  g.pipe(brass,[-.544,.451,-.318],[-.544,.451,.317],.028,8)
  for(const s of signs)g.box(m.inlay,[-.036,.854,s*.241],[1.651,.111,.114],.017)
  g.box(beam,[-.746,.862,.002],[.077,.099,.751],.012)
  for(let j=0;j<5;j++) {
    const z=(j-2)*.157
    g.box(j===2?m.tread:tint(spruce,.73+.181*noise(j)),[-.253,.925,z],[1.119,.057,.148],.006)
    if(fine)fastener(g,[-.749,.9535,z],.016,true)
  }
  // Fall table on two sloping steel stringers, with a worn catch lip.
  for(const s of signs)g.beam(oxide,[.223,.891,s*.213],[.902,.687,s*.211],.064,.083)
  for(let j=0;j<7;j++)g.box(j%3?beam:m.panel,[.326+j*.093,.915-j*.028,0],[.085,.049,.651],.007)
  g.box(brick,[.894,.77,.003],[.059,.148,.709],.012)
  for(const s of signs) {
    const p:V=[.144,1.087,-.081+s*.059]
    g.loft(m.panel,[[.928,.042,.171,.031],[.994,.033,.148,.017],[1.121,.032,.069,.016]], [p[0],0,p[2]],vertical)
    g.band(beam,p,-.044,.044,.078,0,.012,10,forward)
  }
  g.pipe(brass,[.144,1.087,-.216],[.144,1.087,.067],.036,8)
  g.loft(zinc,[[-.312,.024,.015,.008,.086],[-.161,.067,.013,.005,.033],[.162,.043,.014,.008,-.003]],[0,1.085,-.08])
  g.beam(brick,[.153,1.129,-.084],[-.829,1.327,-.08],.058,.049,.008)
  g.pipe(rubber,[-.891,1.333,-.08],[-.561,1.269,-.081],.036,9)
  g.box(beam,[-.119,.962,-.084],[.539,.057,.093],.009)
  // Baling twine holds the uncut bundle. A toothed fence sets cut length.
  for(let i=-2;i<=2;i++)scion(job,[-.713,.959+.007*(i%2),.211+.043*i],.421+.106*noise(i+.73),i*1.311,.052)
  g.box(fibre,[-.619,.981,.216],[.064,.067,.273],.014)
  for(const s of signs)g.box(oxide,[-.397,.811,s*.298],[.49,.134,.041],.008)
  stamp(g,'C12',[-.404,.817,.317],.074,chalk)
  if(!fine)return
  // Two adjustable collars on the wheel hubs and a spring catch on the blade.
  for(const s of signs) {
    const z=s*.471
    for(let i=0;i<5;i++) {
      const a=tau*i/5
      const x=.482+.081*Math.cos(a),y=.322+.081*Math.sin(a)
      g.pipe(brass,[x,y,z],[x,y,z+.023*s],.009,6)
    }
  }
  g.pipe(zinc,[.025,.961,-.193],[.025,1.125,-.159],.017,7)
  g.pipe(rubber,[.025,1.108,-.163],[.025,1.151,-.147],.027,8)
  for(let i=0;i<8;i++) {
    const x=-.864+i*.038
    g.pipe(dark,[x,1.33-i*.00735,-.08],[x+.023,1.325-i*.00735,-.08],.037,10)
  }
  cord(g,fibre,[-.607,.956,.286],[-.664,1.091,.417],[-.856,.72,.494],[-.441,.876,.359],.008,12)
  for(let j=0;j<15;j++)g.box(zinc,[-.743+j*.065,.961,-.336],[.017,.024,.036+.026*(j%3===0?1:0)])
  for(let j=0;j<7;j++)g.band(beam,[-.168,.946,-.266],j*.037,j*.037+.016,.033,0,.002,9)
  seep(job,[-.474,.864,.3185],.143,.099,.724,rust)
  stepWear(job,[-.089,.9535,.274],.361,.086,2.52)
  for(const x of [-.566,-.216])fastener(g,[x,.848,.3185],.013)
}

export function cuttingBench(job:Job) {
  if(job.ice)sterile(job)
  else if(job.dry)field(job)
  else grafting(job)
}
