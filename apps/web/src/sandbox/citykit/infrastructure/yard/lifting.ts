import { jack } from './transfer.ts'
import { type V,add,Z,Y } from '../../../vessel/geometry.ts'
import { type Stock, signs, socket, front, across, upright, down, line, gasket } from '../stock.ts'
import {
  aft,bearing,bolt,braid,chevrons,clip,cubic,iron,number,pinhead,
  rotated,scuff,side,slip,spot,stamp,table,tag,zinc,
} from '../precision.ts'
import { bitumen,bleed,bluing,patch,rust,salt } from '../aging.ts'
import { tendon } from '../overhead/pressure.ts'
import { works } from './fittings.ts'

/** Idle spreader parked by its two feet. Shackles clear the ground.
 * A common master eye accepts the hook of the lifting crane. */
function spreader(a:Stock){
  const {g,m,frost,dust,fine,cut}=a,n=fine?24:12
  const p:V=[0,1.731,0]
  g.band(iron,p,-.089,.089,.191,.104,.016,n,front)
  g.band(slip,p,-.102,.103,.132,.091,.009,n,front)
  for(const s of signs) {
    const x=1.146*s
    g.box(m.tread,[x,.041,0],[.447,.082,.769],cut*.44)
    g.loft(m.frame,[[.052,.291,.168,.048],[.211,.189,.124,.031],[.461,.153,.109,.029]],[x,0,0],upright)
    g.box(m.trim,[x,.472,0],[.293,.293,.439],cut)
    const q:V=[1.734*s,.269,0]
    const eye:V=[1.734*s,.479,0]
    g.band(iron,eye,-.19,.198,.072,0,.007,n,front)
    g.band(m.inlay,eye,-.145,.145,.147,.051,.013,n,front)
    g.band(bluing,q,-.057,.057,.156,.077,.013,n,front)
    g.band(zinc,q,-.064,.066,.102,.067,.005,n,front)
    for(const j of signs)g.beam(m.trim,[1.733*s,.45,.141*j],[1.733*s,.337,.046*j],.089,.071,cut*.51)
    if(fine) {
      bearing(a,[1.734*s,.479,.191],front,.062,iron)
      for(const j of signs)bolt(a,[x+.109*j,.463,.2195],front,.024)
      bleed(a,[x+.096,.452,.2195],front,.051,.096,m.trim)
    }
  }
  if(frost){
    g.box(m.inlay,[0,.571,0],[2.817,.341,.321],cut)
    g.box(iron,[0,.571,0],[3.491,.173,.245],cut)
    const q:V=[0,.944,0]
    g.loft(m.panel,[[-.313,.228,1.139,.063],[-.107,.234,.937,.057],[.643,.127,.197,.061],[.713,.109,.148,.037]],q,upright)
    for(const s of signs) {
      g.beam(m.inlay,[1.161*s,.644,0],[.102*s,1.613,0],.128,.231,cut)
      g.band(m.trim,[1.432*s,.679,0],-.201,.261,.083,0,.008,n,side(s))
      g.box(m.tread,[1.314*s,.589,0],[.113,.409,.364],cut)
      if(fine) {
        const q:V=[.283*s,.967,.234]
        stamp(a,iron,q,front,clip(.371,.204,.037),.094,.011)
        patch(a,q,front,.306,.13,m.trim)
        bolt(a,[1.317*s,.693,.182],front,.023)
      }
    }
    stamp(a,m.inlay,[0,1.281,.231],front,clip(.399,.163,.029),.123,.013)
    if(fine){
      number(a,'L20',[0,1.281,.231],front,.094)
      g.box(iron,[0,.717,.246],[1.733,.071,.088],.011)
      for(const s of signs){
        g.box(m.trim,[s*.889,.604,.18],[.077,.342,.084],.009)
        for(const y of [.497,.694])bolt(a,[.889*s,y,.222],front,.021)
        bleed(a,[.889*s,.671,.222],front,.035,.126,m.trim,salt)
        g.beam(m.frame,[.167*s,1.441,.142],[.761*s,.868,.211],.061,.079,.012)
      }
    }
  }else if(dust) {
    // Salvaged girders are closed with bolted splice plates. The sling
    // sockets are outside the fillets, where the web is doubled.
    for(const s of signs){
      const z=.117*s
      g.box(m.tread,[0,.564,z],[3.642,.292,.062],cut*.61)
      g.box(iron,[0,.709,z],[3.601,.061,.144],cut*.38)
      g.box(iron,[0,.423,z],[3.621,.063,.157],cut*.38)
      const q:V=[.337*s,.564,z+.039*s],b=s>0?front:aft
      stamp(a,bluing,q,b,clip(.461,.234,.017),.029,.009)
      if(fine)for(const j of signs)for(const t of signs)bolt(a,spot(q,b,.184*j,.067*t),b,.019)
      const x=1.294*s
      g.box(iron,[x,.741,0],[.163,.216,.277],cut)
      g.band(m.trim,[x,.784,0],-.162,.17,.084,0,.009,n,front)
      tendon(a,[x,.788,0],[.071*s,1.637,0],.037,bitumen)
      if(fine) {
        bearing(a,[x,.784,.166],front,.058,zinc)
        patch(a,[-.578*s,.564,.148*s],b,.336,.171)
      }
    }
  }else{
    g.box(m.frame,[0,.49,0],[3.648,.192,.231],cut)
    g.box(m.panel,[0,1.062,0],[1.096,.148,.167],cut)
    g.box(m.inlay,[0,1.362,0],[.264,.517,.197],cut)
    for(const s of signs) {
      const q:V=[.461*s,1.069,0]
      g.beam(m.panel,[1.661*s,.557,0],q,.157,.174,cut)
      g.beam(m.trim,q,[.079*s,1.644,0],.113,.139,cut)
      for(const j of signs) {
        const z=.071*j
        g.beam(iron,[.461*s,.534,z],[.468*s,1.023,z],.079,.066,cut*.4)
        g.beam(m.trim,[.89*s,.516,z],[.452*s,1.034,z],.057,.053,cut*.47)
        g.beam(iron,[.101*s,1.074,z],[.447*s,.553,z],.049,.057,cut*.41)
      }
      g.band(iron,q,-.151,.147,.103,0,.011,n,front)
      if(fine){
        bearing(a,add(q,[0,0,.143]),front,.073,m.trim)
        g.box(m.frame,[s*.424,.507,.113],[.316,.166,.071],.011)
        bolt(a,[s*.417,.506,.1485],front,.033)
        patch(a,[s*1.473,.484,.1155],front,.229,.104)
      }
    }
    if(fine)tag(a,[0,.491,.1195],front,.276,'lift')
  }
}

function skate(a:Stock){
  const {g,m,frost,dust,fine,cut}=a,n=fine?20:8,c:V=[0,0,.134]
  if(frost){
    // A long skid tray with a floating insulating pad spreads the point
    // load along both runners. End slots leave the noses clear to flex.
    for(const j of signs){
      g.box(iron,[j*.237,.184,.139],[.178,.087,.693],cut*.47)
      g.box(m.trim,[0,.228,.134+.237*j],[.753,.062,.147],cut*.42)
      if(fine){
        for(const s of signs)bolt(a,[s*.31,.259,.134+.237*j],table,.011)
        g.box(iron,[.304*j,.13,.449],[.132,.083,.211],.009)
      }
    }
    g.band(iron,c,.19,.316,.272,0,.012,n,upright)
    stamp(a,m.panel,[0,.328,.134],table,clip(.643,.571,[.123,.067,.103,.051]),.062,.012)
    stamp(a,m.inlay,[0,.343,.134],table,clip(.448,.453,.101),.034,.006)
    // Broken ribs let meltwater escape under the lifted machine.
    for(let j=-3;j<=3;j++){
      const w=.419-Math.max(0,Math.abs(j)-1)*.054
      stamp(a,j===2?m.tread:bitumen,[0,.36,.134+j*.058],table,clip(w,.047,.009),.026,.005)
    }
    if(fine)for(const s of signs) {
      g.box(m.inlay,[s*.24,.338,.134],[.041,.036,.317],.006)
      for(const j of signs)pinhead(a,[s*.274,.328,.134+.184*j],table,.021)
      g.box(m.trim,[.241*s,.351,.134],[.019,.017,.229],.003)
      g.beam(iron,[s*.268,.231,.332],[s*.391,.156,.509],.065,.061,.008)
      const p:V=[s*.237,.149,.567]
      stamp(a,zinc,p,table,clip(.257,.145,.033),.054,.011)
      chevrons(a,[s*.237,.154,.563],table,.173,.051,4)
      for(const j of signs)pinhead(a,[s*.237+j*.101,.149,.59],table,.014)
      bleed(a,[s*.326,.211,.196],side(s),.051,.059,iron,salt)
    }
  }else if(dust){
    // A low split crawler with the brake caliper outboard. The saddle
    // rotates above both tracks and presents two sacrificial skid blocks.
    g.box(iron,[0,.177,.114],[.551,.099,.591],cut)
    for(const s of signs)g.box(bluing,[.245*s,.18,.124],[.271,.087,.743],cut*.38)
    g.band(iron,c,.213,.271,.217,0,.009,n,upright)
    g.band(zinc,c,.242,.286,.203,.092,.009,n,upright)
    stamp(a,m.inlay,[0,.326,.134],table,clip(.47,.494,[.095,.112,.103,.092]),.062,.011)
    for(const s of signs) {
      g.box(m.tread,[.141*s,.339,.137],[.107,fine?.037:.042,.334],cut*.27)
      if(fine){
        for(let k=-2;k<=2;k++)g.box(iron,[s*.139,.353,.133+.061*k],[.116,.014,.023],.002)
        bolt(a,[s*.288,.2235,-.092],table,.021)
        g.box(iron,[s*.281,.191,.473],[.228,.093,.147],.012)
        g.box(m.trim,[s*.309,.209,.541],[.143,.049,.046],.006)
        for(const j of signs)pinhead(a,[s*.309+.051*j,.209,.564],front,.014)
        chevrons(a,[s*.304,.229,.079],rotated(table,Math.PI/2),.236,.063,5,m.accent)
      }
    }
    g.band(scuff,c,.311,.36,.083,0,.005,n,upright)
  }else{
    stamp(a,iron,[0,.261,.121],table,clip(.751,.714,[.068,.064,.062,.073]),.052,.009)
    g.band(zinc,c,.248,.283,.304,0,.011,n,upright)
    g.band(m.frame,c,.264,.331,.321,0,.011,n,upright)
    g.band(m.tread,c,.307,.346,.261,0,.009,n,upright)
    g.band(bitumen,c,.33,.352,.227,0,.009,n,upright)
    g.band(zinc,c,.344,.36,.081,0,.003,n,upright)
    for(let j=0;j<12;j++){
      const t=j*Math.PI/6
      const b=rotated(table,t)
      stamp(a,j===7?m.tread:gasket,spot([0,.36,.134],b,.157,0),b,
        [[-.06,-.019],[.044,-.044],[.053,.041],[-.06,.018]],.016,.003)
      if(fine) {
        bolt(a,spot([0,.331,.134],b,.281,0),b,.014)
        g.box(j===3?m.accent:slip,spot([0,.348,.134],b,.24,0),[.009,.013,.031],0,b)
      }
    }
    g.box(m.panel,[0,.176,.489],[.664,.105,.067],cut*.61)
    if(fine){
      tag(a,[0,.179,.527],front,.222,'lift')
      for(const s of signs){
        chevrons(a,[s*.222,.182,.527],front,.157,.052,4,m.accent)
        bolt(a,[.31*s,.167,.5225],front,.014)
      }
    }
  }
  for(const s of signs) {
    const x=.237*s
    if(frost) {
      g.loft(m.inlay,[[-.394,.019,.09,.013,.158],[-.312,.063,.162,.029,.063],[.52,.061,.157,.031,.061],[.691,.037,.126,.014,.137]],[x,0,0],[Z,Y,[-1,0,0]])
      for(const z of [-.127,.362]){
        g.box(zinc,[x,.133,z],[.21,.088,.124],cut*.4)
        if(fine)g.box(m.panel,[x,.136,z],[.306,.047,.162],.009)
      }
      // Spring steel tip strapped to the runner. The raised skid turns
      // under the front bridge, allowing it to climb over a floor seam.
      for(const j of signs){
        const u=x+.116*j
        line(a,m.trim,[[u,.097,-.277],[u,.095,.481],[u,.171,.671],[u,.239,.64],[u,.145,.413]],.017,.029)
      }
      g.pipe(iron,[x-.119,.202,.639],[x+.12,.202,.639],.024,n)
      g.box(m.tread,[.388*s,.116,.139],[.044,.093,.631],cut*.54)
      if(fine){
        const q:V=[.426*s,.112,.127]
        stamp(a,m.trim,q,side(s),clip(.51,.074,.018),.039,.007)
        tag(a,add(q,[.004*s,0,0]),side(s),.163,'lift')
        for(const j of signs){
          bolt(a,add(q,[0,0,.211*j]),side(s),.018)
          g.box(m.inlay,[.394*s,.151,.121+j*.291],[.057,.117,.052],.007)
        }
      }
    }else if(dust){
      const p:V=[x,.087,.122]
      g.box(m.inlay,p,[.239,.124,.663],cut)
      for(const j of signs) {
        const z=.122+.318*j
        g.band(iron,[x,.097,z],-.139,.139,.097,0,.013,n,across)
        if(fine)bearing(a,[x+.136*s,.097,z],side(s),.074,bluing)
      }
      for(let i=0;i<9;i++) {
        const z=-.147+.067*i
        g.box(i===3?rust:m.tread,[x,.027,z],[.292,.054,.064],cut*.39)
        if(fine){
          g.box(zinc,[x,.131,z],[.272,.063,.047],.008)
          for(const h of [.042,.139])pinhead(a,[x+.134*s,h,z],side(s),.014)
          if(i%2)g.box(iron,[x,.055,z],[.306,.041,.037],.006)
        }
      }
      g.box(iron,[x,.124,.129],[.261,.076,.531],cut*.58)
      // Replaceable shoes follow both sprockets around the ends of the
      // chain. The lowest link stays exactly on the track datum.
      for(const j of signs){
        const p:V=[x,.097,.122+j*.318]
        for(let k=-2;k<=2;k++){
          const b=rotated(side(s),k*Math.PI/6)
          const q=spot(p,b,-s*j*(Math.abs(k)===2?.085:.094),0)
          g.box(k===1?bluing:bitumen,q,[.247,.026,.043],cut*.22,b)
        }
      }
      if(fine){
        g.box(m.frame,[.379*s,.174,.119],[.043,.108,.552],.009)
        const p:V=[.403*s,.171,.121]
        stamp(a,m.panel,p,side(s),clip(.487,.078,.016),.026,.006)
        for(const k of [-.207,-.137,.141,.206])bolt(a,add(p,[0,0,k]),side(s),.015)
        tag(a,add(p,[.004*s,0,0]),side(s),.178,'lift')
      }
    }else{
      for(const j of [-1,0,1]){
        const z=.119+.227*j
        if(fine){
          for(const h of signs)g.band(gasket,[x,.101,z],.031,.117,.101,0,.009,n,side(h))
          g.band(iron,[x,.101,z],-.034,.037,.094,.069,.003,n,across)
        }else g.band(gasket,[x,.101,z],-.117,.117,.101,0,.013,n,across)
        g.band(m.trim,[x,.101,z],-.133,.137,.073,0,.012,n,across)
        if(fine)bearing(a,[x+.132*s,.101,z],side(s),.046,m.frame)
      }
      g.box(m.inlay,[.095*s,.159,.119],[.048,.169,.69],cut*.49)
      if(!fine){
        g.box(m.inlay,[.373*s,.22,.121],[.042,.063,.569])
        g.box(zinc,[.167*s,.151,-.254],[.139,.128,.084])
        g.box(m.trim,[.376*s,.241,.121],[.042,.041,.632])
      }else{
        const p:V=[.394*s,.22,.121]
        stamp(a,m.inlay,p,side(s),clip(.569,.063,.011),.044,.007)
        for(const h of [-.227,0,.227]){
          bolt(a,add(p,[0,0,h]),side(s),.018)
        }
        g.box(zinc,[.167*s,.151,-.254],[.139,.128,.084],.011)
        for(const j of signs)g.box(m.trim,[.305*s,.235,.121+.291*j],[.184,.056,.051],.009)
        g.box(m.accent,[.361*s,.245,-.095],[.041,.037,.223],.006)
      }
    }
    g.beam(iron,[(dust||frost?.216:.106)*s,.184,-.156],[0,.206,-.381],.067,.082,cut*.31)
  }
  g.band(iron,[0,.201,-.317],-.133,.13,.088,0,.013,n,across)
  if(!dust)g.pipe(m.trim,[0,.198,-.319],[0,.571,-.813],.039,n)
  if(frost){
    const ring:V=[0,.366,-.522]
    g.pipe(m.inlay,[0,.267,-.396],[0,.439,-.638],.061,n)
    for(const s of signs){
      const eye:V=[.352*s,.148,-.273]
      g.box(zinc,eye,[.082,.121,.126],cut)
      g.pipe(iron,eye,ring,.033,n)
      if(fine){
        bolt(a,add(eye,[.041*s,0,0]),side(s),.027)
        g.pipe(m.trim,add(eye,[-.031*s,.019,-.022]),[.17*s,.269,-.387],.044,n)
      }
    }
    line(a,m.inlay,[[-.012,.49,-.716],[-.196,.687,-.859],[.194,.691,-.857],[.017,.494,-.719]],.029,.051)
    g.pipe(m.tread,[-.118,.688,-.858],[.116,.69,-.857],.035,n)
    if(fine){
      g.pipe(iron,[0,.446,-.647],[0,.517,-.742],.047,n)
      for(const s of signs){
        g.band(m.trim,[s*.099,.689,-.858],-.013,.014,.036,.026,.003,n,across)
        g.pipe(m.accent,[s*.154,.281,-.4],[s*.198,.256,-.37],.036,n)
      }
    }
  }else{
    if(!dust){
      g.pipe(gasket,[-.237,.566,-.803],[.229,.566,-.803],.051,n)
      g.pipe(iron,[0,.491,-.707],[0,.582,-.829],.056,n)
      if(fine)for(const s of signs)g.band(iron,[.192*s,.566,-.803],-.037,.036,.059,.041,.006,n,across)
      else{
        g.pipe(iron,[0,.267,-.411],[0,.453,-.657],.053,8)
        for(const s of signs){
          g.beam(m.panel,[s*.082,.248,-.341],[s*.026,.344,-.519],.038,.039)
          g.band(iron,[.192*s,.566,-.803],-.037,.036,.059,0,0,8,across)
        }
        braid(a,cubic([.119,.562,-.811],[.051,.391,-.635],[.222,.239,-.519],[.112,.187,-.352],6),.009,gasket,5)
      }
    }
    if(dust) {
      // Bolt-on drag brake, squeezed at a raised bent stirrup.
      for(const j of signs){
        const x=.174*j
        g.pipe(bitumen,[x,.325,-.594],[x,.433,-.667],.041,n)
        g.band(m.trim,[x,.292,-.587],-.044,.046,.052,0,.006,n,across)
        if(fine)bolt(a,[x+.045*j,.292,-.587],side(j),.024)
        g.beam(bluing,[.071*j,.199,-.332],[x,.294,-.593],.047,.058,cut*.46)
        g.pipe(iron,[x,.293,-.576],[x,.586,-.764],.031,n)
        g.band(iron,[x,.584,-.764],-.047,.053,.05,0,.009,n,across)
      }
      g.pipe(gasket,[-.214,.599,-.77],[.214,.599,-.77],.039,n)
      g.box(bluing,[.339,.229,.434],[.134,.173,.193],cut)
      g.band(iron,[.378,.213,.441],-.074,.045,.093,0,.011,n,across)
      g.pipe(iron,[.113,.596,-.79],[.197,.529,-.744],.019,n)
      line(a,gasket,[[.192,.531,-.749],[.366,.341,-.451],[.428,.256,-.218],[.429,.245,.264],[.366,.295,.424]],.014,.129)
      for(const j of signs){
        g.box(iron,[.395,.225,.079+j*.142],[.107,.065,.037],cut*.35)
        g.pipe(m.trim,[.431,.252,.063+j*.142],[.431,.248,.108+j*.142],.024,8)
      }
      if(fine){
        bearing(a,[.42,.213,.441],side(1),.061,iron)
        patch(a,[.338,.3155,.438],table,.09,.126,rust)
        g.pipe(m.accent,[-.079,.607,-.784],[.124,.607,-.784],.031,n)
        g.pipe(iron,[-.107,.584,-.736],[.115,.583,-.737],.017,8)
      }
    }
  }
  if(fine) {
    bearing(a,[.127,.201,-.317],side(1),.072,m.trim)
    bolt(a,[-.133,.202,-.318],side(-1),.033)
    if(!dust&&!frost){
      for(const s of signs)bolt(a,[s*.299,.261,.363],table,.021)
      g.pipe(iron,[0,.267,-.411],[0,.434,-.632],.052,12)
      g.pipe(m.accent,[0,.392,-.578],[0,.453,-.657],.057,12)
      for(const s of signs){
        const q:V=[s*.082,.248,-.341]
        g.beam(m.panel,q,[s*.026,.344,-.519],.038,.039,.006)
        bolt(a,[.079*s,.251,-.34],table,.016)
      }
      braid(a,cubic([.119,.562,-.811],[.051,.391,-.635],[.222,.239,-.519],[.112,.187,-.352]),.009,gasket)
    }
  }
}

export const lifting=[
  works('spreader-beam',[3.79,.78,1.93],'Park on both stands with the master eye centered under a crane. Attach slings to the paired lower shackles.',[.68,.618,.79,2.19],spreader,
    [socket('master-eye',[0,1.822,0],Y),...signs.map(s=>socket(s<0?'left-shackle':'right-shackle',[1.734*s,.202,0],down))]),
  works('toe-jack',[.88,1.4,.92],'Push the low toe under a load from the rear. Reserve room behind the guides to operate the jack.',[.417,.64,.473,.562],jack,
    [socket('toe',[.017,.1795,.28],Y)]),
  works('steering-skate',[.96,1.79,.73],'Pair below a machine base on a clear route. Set the steering tiller behind the load.',[.648,1.286,.842,.46],skate,
    [socket('turntable',[0,.36,.134],Y)]),
]
