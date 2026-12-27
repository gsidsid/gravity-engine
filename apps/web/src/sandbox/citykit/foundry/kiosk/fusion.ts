// Winter district. Hot platen resolders the cracked waterproof layer
// between the two fabrics. The clamp is open, with the broken strap
// already drawn across its bed and the interlock dropped on the backstop.
import { add, Y, Z, type V } from '../../../vessel/geometry'
import { metal, formedTube, milled } from '../../../port/metalwork'
import {
  alloy, carbon, forge, front, lateral, shade, sides, skin, socketHead,
  steel, strand, tau, vertical, type Die,
} from '../form.ts'
import { cast, basalt } from '../mineral.ts'
import { mould } from '../trim.ts'
import { scuff, weep, weld } from '../wear.ts'
import {
  type Bench, black, boltSet, bronze, cord, dim, dust, frost, gland, glass, gum,
  iron, label, oiled, ox, panel, side, slate, type as paint, up, vernier, wall,
} from './fixtures.ts'
import { loom, reader } from './textile.ts'

const insulation=metal.enamel(0x303e49)
const enamel=metal.ceramic(0x959891)
const wiring=metal.cord(0x694535)
const shoe=metal.elastic(0x1f2123)
const cold=metal.satin(0x61717b)
const c:V=[-.302,0,.114]
function frame(b:Bench){
  const {g,fine}=b,n=fine?36:10
  // Single, heavily undercut C frame. The lack of a second column on
  // the feed side lets operators draw very long belts across the platen.
  const foot:V=[-.226,0,-.032]
  g.loft(shoe,[[0,.722,.762,.155],[.041,.756,.776,.121],[.083,.746,.753,.123]],foot,vertical)
  g.loft(cold,[[.046,.744,.769,.123],[.134,.726,.746,.117],[.18,.652,.685,.122]],foot,vertical)
  g.loft(insulation,[
    [.142,.648,.674,.086],[.235,.617,.626,.087,.004,.049],
    [.432,.506,.503,.079,.018,.177],[.631,.432,.446,.087,.071,.233],
    [.688,.427,.493,.033,.051,.177],[.759,.487,.561,.035,.046,.119],
  ],foot,vertical)
  // The pump return and its isolation bypass are under the work surface,
  // separated from the heated bed by two low-conductivity saddles.
  const path:V[]=[[-.606,.35,.178],[-.606,.379,.517],[.193,.387,.517],[.193,.443,.145]]
  formedTube(g,iron,path,.054,.118,n)
  for(const s of sides){
    const x=-.206+s*.276
    g.band(black,[x,.385,.517],-.051,.049,.076,.043,.004,n,lateral)
    g.band(steel,[x,.385,.517],-.012,.012,.083,.072,.002,n,lateral)
    g.beam(zinc,[x,.385,.483],[x,.357,.263],.069,.062)
    const beam:V=add(c,[.343*s,.687,-.142])
    g.box(black,beam,[.228,.092,1.267],.011)
    g.box(zinc,add(beam,[0,.061,.163]),[.168,.086,1.219],.014)
    if(fine){
      // Dark pitting spreads from the exchanger caps along the spill face.
      socketHead(g,[x,.384,.595],Z,.015)
      const v:V=[x,.117,.654]
      g.band(slate,v,-.037,.077,.072,0,.009,n,up)
      g.band(alloy,v,.064,.101,.054,0,.006,6,up)
      socketHead(g,add(v,[0,.101,0]),Y,.031)
    }
  }
  const pier:V=[-.313,1.254,-.375]
  cast(g,basalt,pier,front,1.086,2.198,.424,fine,{ties:[3,6],batter:[.044,.032],lot:54})
  const top:V=[-.277,.787,.136]
  g.loft(iron,[
    [-.866,.041,.452,.008,-.007,.057],[-.789,.074,.493,.009,.009,.031],
    [-.69,.088,.57,.009,.025,.03],[.489,.088,.581,.009,.026,.032],
    [.836,.074,.573,.011,.039,.046],[.935,.041,.454,.009,.033,.065],
  ],top,lateral)
  g.box(black,[-.224,.884,.101],[1.628,.028,1.122],.009)
  g.box(floorGrey,[-.224,.9,.101],[1.59,.014,1.106],.004)
  g.box(iron,[-.272,.823,.724],[1.54,.143,.054],.009)
  g.box(black,[-.279,.849,.756],[1.496,.055,.03],.004)
  for(let j=0;j<4;j++)g.box(j===1?dim:slate,[.093+j*.081,.847,.772],[.061,.014,.008])
  if(fine){
    label(b,[-.654,.847,.771],'HOT',.036)
    for(let j=0;j<8;j++){
      const x=-.987+j*.196
      socketHead(g,[x,.784,.751],Z,.011)
      weep(g,[x,.78,.751],[.006,-.019,0],Z,.024,15+j)
    }
    scuff(g,[.189,.808,.751],[.393,.816,.751],Z,.004,22)
  }
}

const floorGrey=metal.turned(0x63605b)
const zinc=metal.satin(0x474c50)

function platen(b:Bench){
  const {g,fine}=b,n=fine?34:12
  const die:V=[-.31,1.285,.086]
  const a=(x:number,y:number,z:number):V=>add(die,[x,y,z])
  // Ceramic platen, return heater, thermal break and floating head.
  g.loft(cold,[
    [-.012,.433,.334,.038],[.008,.451,.344,.023],[.051,.451,.344,.023],
    [.078,.427,.329,.018],
  ],die,vertical)
  g.box(black,a(0,-.024,0),[.827,.04,.601],.01)
  g.box(enamel,a(0,-.043,0),[.793,.029,.557],.008)
  g.box(dim,a(0,-.043,.281),[.662,.016,.016],.004)
  g.box(insulation,a(0,.13,.003),[.842,.149,.637],.021)
  g.box(black,a(0,.216,.005),[.798,.063,.54],.012)
  const safety:V=a(0,.095,.329)
  milled(g,gum,safety,.742,.134,.046,.013,.003,fine?4:1)
  milled(g,ox,add(safety,[0,.002,.024]),.691,.103,.018,.009,.002,fine?4:1)
  if(fine){
    label(b,add(safety,[.007,.002,.033]),'PRESS 07',.058)
    boltSet(g,add(safety,[0,0,.033]),.641,.064,.006)
    weep(g,add(safety,[-.319,.023,.033]),[.013,-.056,0],Z,.012)
  }
  // Four captive concentric guide sleeves stop the die twisting when
  // there is material on only one side of the lower bed.
  for(const s of sides)for(const t of sides){
    const x=.31*s,z=.173*t
    g.band(alloy,a(x,0,z),.146,.817,.038,0,.004,n,up)
    g.band(gum,a(x,0,z),.173,.294,.079,.033,.005,n,up)
    g.band(steel,a(x,0,z),.266,.313,.075,.038,.005,n,up)
    g.band(black,a(x,0,z),.57,.745,.077,.032,.009,n,up)
    g.band(cold,a(x,0,z),.562,.623,.085,.064,.005,n,up)
    if(fine){
      for(let j=0;j<4;j++){
        const angle=tau*j/4
        socketHead(g,a(x+.056*Math.sin(angle),.313,z+.056*Math.cos(angle)),Y,.007)
      }
      g.band(bronze,a(x,0,z),.548,.576,.063,.037,.004,n,up)
      for(let k=0;k<5;k++){
        const y=.211+k*.0087
        g.band(k===2?slate:iron,a(x,0,z),y,y+.004,.081,.072,.001,18,up)
      }
    }
  }
  const main:V=a(0,0,0)
  g.band(black,main,.229,.291,.174,0,.012,n,up)
  g.band(steel,main,.279,.709,.126,0,.004,n,up)
  const count=fine?13:6
  for(let k=0;k<count;k++){
    const q=.363/count
    const y=.295+q*k
    g.turn(k===1?oiled:gum,main,[
      [y,.117],[y+.32*q,.164],[y+.49*q,.168],[y+.69*q,.164],[y+q,.119],
    ],n,up)
  }
  g.band(ox,main,.64,.704,.161,0,.011,n,up)
  if(fine){
    const spirals=Array.from({length:171},(_,j):V=>{
      const t=tau*j/18
      return a(.307+.043*Math.sin(t),.318+.218*j/170,.173+.043*Math.cos(t))
    })
    strand(g,wiring,spirals,.0058,7)
    for(const s of sides){
      const pin=a(s*.424,.047,.069)
      g.band(iron,pin,-.024,.082,.045,0,.003,n,side(s))
      g.band(bronze,pin,.079,.11,.029,0,.003,6,side(s))
      socketHead(g,add(pin,[s*.11,0,0]),[s,0,0],.015)
    }
  }
}

function compressor(b:Bench){
  const {g,fine}=b,n=fine?44:12
  // A faceted press crown wraps two bays. The excavated passage at the
  // top is for a travelling crane hook; the bridle comes off in service.
  const top:V=[-.267,2.078,-.059]
  g.loft(black,[
    [-.766,.158,.488,.021,-.03,.013],[-.719,.208,.524,.034,-.023,-.004],
    [-.613,.238,.682,.028,.002,-.038],[.488,.242,.696,.04,.014,-.031],
    [.702,.189,.57,.026,.025,.01],[.752,.143,.491,.023,.041,.031],
  ],top,lateral)
  g.loft(enamel,[
    [-.806,.691,.126,.024,-.01,.071],[-.712,.797,.179,.033,-.041,.042],
    [-.099,.836,.226,.046,-.053,.027],[.347,.823,.211,.041,-.053,.028],
    [.601,.673,.153,.021,.003,.016],[.671,.572,.117,.018,.034,.014],
  ],top,front)
  const crown:V=add(top,[0,0,-.193])
  g.band(iron,crown,.184,.31,.391,0,.029,n,up)
  g.band(black,crown,.295,.368,.342,0,.017,n,up)
  g.turn(cold,crown,[
    [.334,.323],[.357,.359],[.414,.359],[.471,.3],[.497,.211],[.498,0],
  ],n,up)
  g.band(steel,crown,.473,.546,.134,0,.009,n,up)
  // Two real lifting eyes. These remain open through the X dimension.
  for(const s of sides){
    const base:V=add(crown,[s*.516,.349,.101])
    g.band(iron,base,-.039,.039,.132,.073,.009,n,lateral)
    g.box(cold,add(base,[0,-.119,0]),[.129,.086,.298],.009)
    if(fine)for(const h of sides){
      g.band(steel,base,h*.035-.008,h*.035+.008,.107,.072,.003,n,lateral)
      socketHead(g,add(base,[.053*s,-.076,.111*h]),Y,.011)
    }
  }
  const cheek:V=add(top,[0,0,.651])
  g.box(panel,cheek,[1.248,.312,.156],.014)
  g.box(zinc,add(cheek,[0,.012,.076]),[1.167,.267,.048],.009)
  g.box(black,add(cheek,[.079,.013,.102]),[.746,.188,.038],.009)
  g.box(glass,add(cheek,[.079,.013,.121]),[.694,.139,.016],.004)
  for(const s of sides){
    const eye=add(cheek,[s*.514,.012,.103])
    g.band(black,eye,-.028,.047,.064,0,.005,n,front)
    g.band(s>0?dim:ox,eye,.038,.053,.043,0,.007,n,front)
  }
  // Parallel switched status bars, with an actual blacked-out section.
  const count=fine?25:9
  for(let i=0;i<count;i++){
    const p=add(cheek,[-.179+i*.306/count,.016,.13])
    g.box(i<count*.7&&i!==5?frost:slate,p,[.171/count,.068,.006])
  }
  if(!fine)return
  label(b,add(cheek,[.279,.022,.129]),'87C',.071,dim)
  label(b,add(cheek,[-.389,.022,.1]),'RF',.071)
  for(let j=0;j<24;j++){
    const t=tau*(j+.31)/24
    const pos=add(crown,[.365*Math.sin(t),.31,.365*Math.cos(t)])
    socketHead(g,pos,Y,.011)
  }
  for(let j=0;j<5;j++){
    const y=2.512+j*.011
    g.band(iron,crown,y-top[1],y-top[1]+.004,.34-j*.012,.276-j*.017,.0014,n,up)
  }
  for(const s of sides){
    const start:V=add(top,[s>0?.69:-.58,.063,-.216])
    const stop:V=add(top,[s>0?.687:-.601,-.091,.364])
    g.box(iron,start,[.376,.221,.262],.025)
    const a:V=add(start,[s*.154,0,0])
    g.band(black,a,-.027,.092,.114,0,.018,n,side(s))
    g.band(steel,a,.058,.137,.074,0,.008,6,side(s))
    formedTube(g,cord,[a,add(a,[s*.186,0,0]),add(stop,[s*.236,.052,-.036]),stop],.035,.108,14)
    gland(b,add(stop,[s*.061,.014,-.01]),[s,.17,-.033],.038)
  }
  weld(g,add(cheek,[-.514,-.102,.1]),add(cheek,[-.304,-.103,.1]),Z,.005)
}

export function fusion(b:Bench){
  frame(b)
  reader(b)
  platen(b)
  compressor(b)
  workbed(b)
  column(b)
  chiller(b)
}

function workbed(b:Bench){
  const {g,fine}=b,n=fine?44:12
  const bed:V=[-.308,.934,.076], roll:V=[-.986,1.137,.076]
  g.box(iron,bed,[.991,.063,.783],.011)
  g.box(black,add(bed,[0,.029,0]),[.946,.038,.695],.009)
  g.box(slate,add(bed,[0,.048,0]),[.892,.018,.575],.006)
  g.band(black,roll,-.273,.279,.062,0,.006,n,front)
  g.band(cold,roll,-.206,.21,.083,.057,.009,n,front)
  const tape=metal.grit(0x676049)
  g.band(tape,roll,-.149,.149,.151,.079,.005,n,front)
  for(const s of sides){
    const end=add(roll,[0,0,s*.237])
    g.box(panel,add(end,[.037,-.142,0]),[.18,.231,.055],.011)
    g.beam(cold,add(end,[.145,-.185,0]),end,.081,.054)
    g.band(iron,roll,.177*s-.014,.177*s+.014,.196,.072,.005,n,front)
    g.band(zinc,roll,.241*s-.029,.241*s+.029,.077,0,.007,n,front)
    g.band(steel,roll,.27*s-.019,.27*s+.019,.056,0,.006,6,front)
    g.box(cold,add(bed,[.567,-.004,s*.202]),[.23,.067,.082],.008)
    g.box(black,add(bed,[.532,.059,s*.169]),[.074,.082,.073],.009)
    if(fine){
      socketHead(g,add(roll,[0,0,.289*s]),[0,0,s],.025)
      for(let k=0;k<12;k++){
        const t=tau*k/12
        const p=add(roll,[.167*Math.sin(t),.167*Math.cos(t),.191*s])
        socketHead(g,p,[0,0,s],.0094)
      }
      for(let k=0;k<6;k++)g.band(black,roll,.149*s-.001,.149*s+.001,.146-k*.011,.144-k*.011,0,42,front)
      socketHead(g,add(bed,[.531,.1,.17*s]),Y,.013)
    }
  }
  const output:V=[.221,1.073,.076]
  g.band(alloy,output,-.207,.211,.029,0,.004,n,front)
  g.band(shoe,output,-.143,.143,.073,0,.007,n,front)
  // Embossed membrane pulled taut over the anvil. Flaked exposed backing
  // on one edge and a cut repair patch intersect the guide marks.
  const nx=fine?62:11,nz=fine?16:4
  const sheet=(v:number)=>Array.from({length:nx+1},(_,j):V[]=>{
    const t=j/nx
    const x=-.983+t*1.382
    const droop=Math.max(0,(x-.232)/.167)
    const left=Math.max(0,(-x-.712)/.271)
    return Array.from({length:nz+1},(_,k):V=>{
      const z=(2*k/nz-1)
      return [x-.035*droop**2,.995+v-.009*left-.063*droop**2+
        (.001+.009*droop)*Math.sin(k/nz*7.3+t*3.11)*z*z,.076+.147*z]
    })
  })
  const a=sheet(.002),d=sheet(-.0045)
  skin(g,a,(j,k)=>shade(tape,.875+.11*Math.cos(.371*j+k*1.512)+.09*Math.cos(k*.39)))
  skin(g,d,iron,false,true)
  for(const s of sides){
    const k=s>0?nz:0
    skin(g,[a.map(r=>r[k]),d.map(r=>r[k])],gum,false,s>0)
  }
  skin(g,[a[nx],d[nx]],oiled)
  for(const s of sides){
    const h=add(bed,[.014,.065,.133*s])
    g.box(dust,h,[.791,.005,.009])
  }
  const patch:V=[-.258,.9985,.068]
  g.box(insulation,patch,[.163,.008,.221],.003)
  if(!fine)return
  for(const s of sides){
    const seal:V=add(patch,[.077*s,.004,0])
    g.pipe(steel,add(seal,[0,0,-.101]),add(seal,[0,0,.101]),.0015,8)
    for(let j=0;j<11;j++){
      const z=-.091+j*.018
      g.box(j%2?ox:iron,add(seal,[-s*.007,0,z]),[.007,.002,.006])
    }
  }
  for(let j=0;j<13;j++){
    const u=.013*j
    const lo=add(bed,[-.43+u,.064,.078])
    g.beam(slate,lo,add(lo,[.007,0,.028]),.003,.002)
  }
  for(let k=0;k<23;k++){
    const t=tau*k/23
    const u=add(output,[.073*Math.sin(t),.073*Math.cos(t),0])
    g.pipe(black,add(u,[0,0,-.134]),add(u,[0,0,.134]),.0026,6)
  }
}

function column(b:Bench){
  const {g,fine}=b,n=fine?32:8
  // Gloved operation: freestanding rotary encoder pod to the clear side
  // of the press. A guard lip keeps stray webbing off the switches.
  const box:V=[.823,1.195,.155]
  const pillar:V=[.792,0,-.112]
  const shape:Die[]=[
    [.168,.095,.117],[.359,.101,.116],[.72,.119,.152,0,0,4.2],
    [.922,.164,.167,.017,-.068,5],[1.214,.156,.173,.027,-.11,5],
    [1.465,.171,.189,.017,-.108,4],[1.629,.159,.139,-.012,-.035,4],
  ]
  g.loft(gum,[[0,.203,.242,.042],[.051,.212,.244,.044],[.088,.192,.237,.039]],pillar,vertical)
  g.loft(panel,[[.069,.191,.231,.029],[.137,.191,.222,.022],[.272,.118,.138,.019]],pillar,vertical)
  forge(g,whiteMetal,pillar,vertical,shape,n)
  const seal=mould(pillar,vertical,shape,n)
  seal.edging(g,zinc,[[.68,-.015],[.693,.009],[.716,.013],[.73,-.011]])
  g.box(black,box,[.454,.532,.24],.017)
  milled(g,cold,add(box,[0,0,.121]),.415,.49,.084,.018,.004,fine?5:1)
  const face=add(box,[0,0,.163])
  g.box(black,add(face,[0,.113,.002]),[.348,.144,.031],.006)
  g.box(glass,add(face,[0,.115,.018]),[.329,.119,.011],.003)
  vernier(b,add(face,[-.07,-.085,0]),.098,-.48)
  g.band(black,add(face,[.105,-.079,0]),-.003,.022,.059,0,.005,n,front)
  g.band(ox,add(face,[.105,-.079,0]),.012,.062,.04,0,.007,n,front)
  const armZ=-.096
  formedTube(g,iron,[[.189,.318,armZ],[.712,.347,armZ],[.779,.548,armZ]],.052,.057,n)
  // End of the upper safety circuit runs up the column and across the
  // rear tower. Two different surface temperatures share the same gland.
  loom(b,[[.849,1.567,.023],[1.049,1.725,.006],[.935,2.157,-.163],[.453,2.098,-.314]],.044)
  const key:V=add(box,[0,.321,-.062])
  g.box(black,key,[.244,.181,.091],.007)
  g.box(frost,add(key,[0,.029,.046]),[.186,.054,.013])
  if(!fine)return
  label(b,add(face,[.007,.122,.0235]),'SEAL',.074,frost)
  label(b,add(face,[.106,-.159,0]),'STOP',.027)
  boltSet(g,face,.36,.439,.008)
  gland(b,[.988,1.901,-.074],[-.19,.988,-.26],.044)
  for(let j=0;j<11;j++)g.box(j===5?dim:steel,add(key,[.016*j-.08,-.031,.045]),[.009,.025,.005])
  for(let i=0;i<9;i++){
    const t=.223+i*.031
    g.box(iron,[1.048,1.091+t-.223,.171],[.021,.018,.119],.005)
  }
  weep(g,add(face,[.18,.215,0]),[-.005,-.122,0],Z,.027,56)
}
const whiteMetal=metal.enamel(0x696f70)

// Two back-accessible cold traps. The hoses now plug into the outside of
// the crown through bolted collars. Nothing clips through a service door.
function chiller(b:Bench){
  const {g,fine}=b,n=fine?21:8
  for(const s of sides){
    const edge:V=[s>0?.512:-1.061,2.127,-.031]
    const axis=side(s)
    g.loft(zinc,[
      [-.178,.098,.348,.014],[-.073,.167,.401,.028],
      [.031,.164,.334,.017],[.071,.126,.294,.014],
    ],edge,axis)
    const patch=add(edge,[s*.071,0,0])
    g.loft(black,[[-.024,.123,.287,.012],[.011,.103,.274,.007]],patch,axis)
    for(let j=0;j<7;j++){
      const y=2.048+j*.026
      const x=patch[0]+s*.014
      g.beam(iron,[x,y,-.249],[x,y+.006,.212],.009,.018)
    }
    const p:V=[-.315+.295*s,1.154,-.806]
    g.band(carbon,p,-.41,.516,.136,0,.013,n,up)
    g.band(steel,p,-.388,.497,.141,.131,.004,n,up)
    for(const h of [.904,1.244,1.488]){
      g.band(zinc,[p[0],h,p[2]],-.041,.043,.163,.132,.008,n,up)
      g.box(cold,[p[0],h,-.721],[.363,.056,.181],.008)
    }
    const coupler:V=[p[0],1.617,p[2]]
    g.band(iron,coupler,.017,.081,.151,0,.018,n,up)
    g.band(ox,coupler,.063,.123,.096,0,.015,n,up)
    formedTube(g,cold,[add(coupler,[0,.108,0]),add(coupler,[0,.214,0]),[p[0],2.038,-.631]],.049,.074,n)
    // The collector leaves inboard and turns through the deck return.
    g.band(black,p,-.519,-.373,.118,0,.008,n,up)
    formedTube(g,panel,[[p[0],.699,-.806],[p[0],.271,-.806],[p[0],.223,-.474]],.029,.062,n)
    if(fine){
      const back=add(p,[0,.221,-.134])
      g.box(panel,back,[.133,.139,.022],.008)
      boltSet(g,add(back,[0,0,-.011]),.098,.1,.006,wall)
      for(let j=-3;j<4;j++){
        const at=add(back,[j*.013,0,-.011])
        g.box(j===-1?ox:steel,at,[.007,.041,.003])
      }
      for(const a of sides)for(const t of sides)
        socketHead(g,add(patch,[s*.011,.081*a,.249*t]),axis[0],.008)
      weep(g,add(patch,[s*.011,.077,-.249]),[0,-.129,.009],axis[0],.021,34+s)
      for(let j=0;j<13;j++){
        const h=.938+j*.018
        g.band(j%4?black:bronze,[p[0],h,-.806],-.0023,.0023,.143,.137,.0009,25,up)
      }
      socketHead(g,[p[0],1.244,-.969],[0,0,-1],.01)
    }
  }
  // Service stand junction boot at each end of the flexible conduit.
  for(const x of [.346,.606]){
    const v:V=[x,.319,-.094]
    g.band(black,v,-.031,.036,.068,0,.004,n,lateral)
    g.band(steel,v,.029,.047,.063,.042,.004,n,lateral)
    if(fine)socketHead(g,add(v,[0,0,.068]),Z,.009)
  }
  const p:V=[-.885,.513,-.227]
  g.loft(black,[[-.134,.21,.272,.026],[.087,.168,.228,.014]],p,side(-1))
  const plateFace=add(p,[-.086,0,0])
  g.box(iron,plateFace,[.054,.297,.406],.01)
  if(!fine)return
  boltSet(g,add(plateFace,[-.027,0,0]),.236,.355,.012,side(-1))
  for(const s of sides)g.box(paint,add(plateFace,[-.027,.071*s,0]),[.005,.02,.23],.002)
  weep(g,add(plateFace,[-.027,.114,.178]),[0,-.187,-.017],[-1,0,0],.043,13)
  const rod:V=[.094,1.599,-.373]
  g.pipe(iron,rod,add(rod,[0,-.521,0]),.036,14)
  for(let j=0;j<8;j++){
    const a=add(rod,[0,-j*.059,0])
    g.band(zinc,a,-.015,.018,.046,.028,.004,18,up)
  }
  formedTube(g,wiring,[[.278,.902,.128],[.33,1.009,.039],[.098,1.089,-.336]],.012,.046,8)
  for(let j=0;j<7;j++){
    const y=.773+j*.0055
    scuff(g,[.44,y,.751],[.482,y+.008,.751],Z,.0028,j)
  }
}
