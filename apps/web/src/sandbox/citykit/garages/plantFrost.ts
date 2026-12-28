import { formedTube, metal } from '../../port/metalwork'
import { black, both, brass, cold, gun, lamp, nickel, running, seal, steel, type Equipment } from './portEquipment'
import { dial, hatch, rail, strip, wheel } from './plantKit'
import { cabin } from './plantBooth'

const frost=metal.ceramic(0x9ba9a8),trip=metal.enamel(0xc65532)

// Outside the air curtain the two plenums share replaceable insulated
// cassettes. Intake slots face the sheltered shoulder. The mains isolator
// doors instead return down the dry side, under the roof overhang.
function casing(b:Equipment,x:number,w:number,s:number){
  const {t,box,coat,dye,mid,fine}=b,u=x+s*w*.5
  const face=(d:number)=>u+d*s
  box(gun,x+s*.275,3.492,-1.121,w-1.098,6.84,17.024,.117)
  box(steel,x,3.186,-9.953,w+.057,5.146,.624,.071)
  box(gun,face(-.131),3.092,-9.597,.321,4.793,.293,.042)
  for(let i=0;i<4;i++){
    const z=5.104-i*4.219
    box(coat,face(-.153),3.371,z,.327,6.728,4.124,.097)
    if(!mid)continue
    box(dye,face(-.051),1.106,z,.26,1.962,3.996,.053)
    box(steel,face(-.068),4.011,z,.302,.278,4.022,.027)
    if(s===1?i===1:i>1){
      // Filter drawer, split pull rail and a tell-tale above the latch.
      box(gun,face(-.022),2.988,z,.107,1.553,3.448,.038)
      box(frost,face(.017),2.993,z,.082,1.433,3.326,.027)
      for(const k of both){
        box(steel,face(.059),3.224,z+1.053*k,.078,.085,.613,.016)
        if(fine)box(seal,face(.061),2.796,z+1.423*k,.071,.327,.137,.014)
      }
      box(dye,face(.046),2.497,z+.613,.067,.166,1.602)
      box(nickel,face(.071),2.494,z+1.183,.034,.079,.272)
    }else{
      box(gun,face(-.016),3.161,z,.108,1.031,3.6,.031)
      for(let j=0;j<4;j++)box(j===3?frost:steel,face(.04),2.809+.224*j,z,.123,.126,3.469,.019)
      box(dye,face(.033),4.366,z,.095,.489,3.884,.041)
    }
  }
  if(!mid)return
  for(const z of [-9.333,-5.444,-1.249,2.974,6.966]){
    box(gun,face(-.118),3.257,z,.356,4.531,.151,.032)
    for(const y of [1.431,3.958])box(steel,face(.041),y,z,.125,.323,.229,.029)
  }
  // A heat-tracing return recessed into the windward corner.
  const a=face(-.102)
  t.pipe(dye,[a,.861,-9.902],[a,5.424,-9.902],.147,fine?12:8)
  if(fine)for(const y of [1.139,4.951])
    box(nickel,a,y,-9.907,.381,.172,.39,.041)
}

/** The paired side walls contain different services. The passenger side
 * supplies warm air along the floor and the far wall draws at the eaves. */
export function plenum(b:Equipment,x:number,w:number,s:number){
  const {t,box,coat,dye,mid,fine}=b
  const u=x-s*w*.5,p=(d:number)=>u+s*d
  casing(b,x,w,s)
  box(dye,x, .444,-1.126,w+.097,.888,16.887,.071)
  box(steel,p(.44),5.204,-1.122,.844,.716,16.803,.098)
  box(coat,p(.744),2.885,-1.211,.253,4.367,16.527,.068)
  for(const z of [-9.31,-3.979,2.344,6.941]){
    box(dye,p(.339),2.892,z,.818,4.615,.376,.039)
    if(mid){
      box(nickel,p(-.067),2.816,z,.073,3.662,.136,.033)
      box(cold,p(-.099),3.61,z,.025,1.151,.073)
    }
  }
  if(!mid)return
  const y=s===1?1.622:3.828
  for(const [z,l] of [[-6.644,4.607],[-.841,5.617],[4.646,3.97]]){
    box(dye,p(.454),y,z,.57,1.327,l,.091)
    box(seal,p(.222),y,z,.389,1.068,l-.137,.055)
    for(let j=0;j<5;j++)
      box(j===0?nickel:steel,p(.166),y-.403+j*.206,z,.377,.095,l-.253,.015)
    if(fine)for(const k of both)
      box(gun,p(.021),y,z+k*l*.29,.108,1.172,.087,.021)
  }
  // Return pipes sit inside the rebates between the vertical wind posts.
  const h=s===1?3.396:1.813
  for(const [z,l] of [[-6.642,4.916],[-.816,5.924],[4.642,4.36]]){
    for(const k of both){
      const a=h+k*.327
      t.pipe(k===1?brass:steel,[p(.334),a,z-l*.5-.079],[p(.334),a,z+l*.5+.082],k===1?.151:.212,fine?14:8)
      if(fine)for(const end of both){
        const m=z+end*(l*.5-.19)
        t.pipe(nickel,[p(.334),a,m-.061],[p(.334),a,m+.061],k===1?.196:.252,12)
      }
    }
    box(gun,p(.345),h,z,.711,1.486,.143,.036)
    if(fine)for(const k of both)box(steel,p(.113),h+k*.585,z,.321,.112,.209,.029)
  }
}

function breaker(b:Equipment,x:number,w:number,high:boolean){
  const {panel,box,dye,coat,mid,fine}=b
  const h=high?3.237:2.673,y=1.243+h*.5
  panel(steel,x,y,-10.641,w,h,1.271,.072)
  panel(coat,x,y,-10.553,w-.084,h-.103,.173,.048)
  panel(gun,x,2.853,-10.496,w-.232,.766,.138,.029)
  if(!mid)return
  panel(black,x,3.022,-10.466,w-.382,.223,.062,.017)
  for(let j=0;j<3;j++)
    panel(high&&j===2?lamp:j===1?running:steel,x+(j-1)*.162,3.024,-10.448,.11,.079,.049)
  panel(nickel,x-.172,2.664,-10.398,.193,.193,.173,.052)
  panel(high?trip:dye,x-.172,2.608,-10.314,.096,.281,.139,.033)
  panel(seal,x+.167,2.684,-10.437,.195,.094,.095)
  for(const y of [1.717,high?4.041:3.586]){
    panel(steel,x,y,-10.522,w-.349,.288,.091)
    for(let j=0;j<3;j++)panel(gun,x,y+.081*(j-1),-10.501,w-.434,.05,.05)
  }
  if(fine){
    box(steel,x+.321,2.171,-10.521,.084,.321,.156,.024)
    for(const y of [1.567,2.158,3.422])b.nut(x-.402,y,-10.553,.048)
  }
}

function radiator(b:Equipment){
  const {t,box,panel,fine,mid,dye}=b
  panel(gun,9.676,3.08,-11.904,3.901,4.463,3.992)
  for(const y of [1.534,4.347]){
    box(dye,9.63,y,-11.283,3.058,.473,1.701,.057)
    t.pipe(nickel,[8.113,y,-10.58],[11.214,y,-10.58],.236,mid?16:8)
  }
  const count=fine?14:mid?9:5
  for(let k=0;k<count;k++){
    const x=8.459+2.397*(k+.5)/count
    box(k%4===1?steel:frost,x,2.928,-10.966,1.523/count,2.601,1.471,.051)
  }
  for(const x of [8.29,11.003]){
    t.pipe(brass,[x,.846,-10.439],[x,5.537,-10.439],.157,mid?14:7)
    if(mid)for(const y of [1.951,3.724])
      t.pipe(steel,[x,y-.112,-10.439],[x,y+.112,-10.439],.221,12)
  }
  if(!mid)return
  for(const y of [2.146,3.477])
    box(steel,9.657,y,-10.235,2.988,.179,.154,.036)
  t.pipe(steel,[8.29,2.716,-10.439],[8.29,2.716,-10.117],.132,12)
  wheel(b,8.29,2.716,-9.876,.228,trip)
  dial(b,11.003,2.609,-10.141,.178,.69)
  if(fine)for(const x of [8.282,10.993])for(const y of [2.145,3.477])b.nut(x,y,-10.158,.076)
  strip(b,9.741,5.49,-10.924,2.429,false)
}

export function warmHouse(b:Equipment){
  const {box,panel,mid,fine,coat,dye,t}=b
  // Overlap the two side returns behind the plenum. The single door
  // gives access for withdrawing an entire switchgear cassette.
  box(dye,-9.973,3.244,-12.973,8.522,4.742,5.784,.079)
  box(coat,12.844,3.257,-12.982,2.749,4.784,5.903,.089)
  b.bay(-7.709,.957,-9.984,3.602,3.853,1)
  box(gun,-2.5,3.133,-13.888,6.879,4.457,4.084,.063)
  box(dye,-2.403,1.091,-11.644,6.595,.378,2.978,.047)
  box(steel,-2.412,4.952,-11.984,6.762,1.14,4.373,.068)
  breaker(b,-4.944,1.143,true)
  breaker(b,-3.711,1.179,true)
  breaker(b,-.061,1.248,false)
  panel(dye,-1.876,2.688,-10.946,2.209,2.977,1.259,.129)
  panel(gun,-1.846,3.196,-10.748,1.911,1.473,.305,.061)
  cabin(b)
  radiator(b)
  if(!mid)return
  dial(b,-2.285,3.219,-10.554,.349,1.112)
  for(const i of [0,1,2]){
    const y=2.921+.285*i
    panel(steel,-1.376,y,-10.721,.632,.197,.062)
    panel(i===0?lamp:running,-1.517,y,-10.707,.11,.105,.038)
    panel(black,-1.236,y,-10.701,.211,.054,.046)
    const x=-2.457+.543*i
    formedTube(t,i===1?brass:nickel,[[x,2.102,-11.083],[x,2.102,-10.412],[x,1.192,-10.412]],.072,.153,fine?10:6)
  }
  for(const x of [-5.678,.76]){
    box(dye,x,2.846,-10.327,.252,4.019,.553,.041)
    panel(nickel,x,2.961,-10.023,.145,3.941,.163)
  }
  strip(b,-3.028,4.42,-10.221,3.641,false)
  strip(b,-7.662,5.535,-10.286,2.656)
  panel(gun,-3.436,4.943,-9.757,4.163,.549,.126,.041)
  for(let j=0;j<3;j++){
    panel(nickel,-4.721+1.241*j,4.953,-9.714,1.106,.252,.083,.025)
    panel(steel,-4.676+1.241*j,4.944,-9.694,.674,.115,.034)
    if(fine)panel(j===2?lamp:running,-5.137+1.241*j,4.942,-9.687,.067,.164,.053)
  }
  hatch(b,.636,8.818,-12.745)
  for(const s of both){
    rail(b,7.62*s,12.063,-16.491,4.521,1.022)
    rail(b,7.62*s,12.068,-11.107,3.627,.907,dye)
    // Heat tracing above the service hatch. These insulated take-offs
    // turn under the lower collar of each of the two air exchangers.
    const a=7.832*s
    for(const z of [-9.526,-10.372]){
      box(steel,a,8.872,z,.497,.191,.261,.049)
      box(dye,a,9.031,z,.399,.351,.134,.046)
    }
    box(gun,s*10.476,10.643,-13.693,.234,1.714,4.215,.047)
    for(let j=0;j<4;j++)
      box(j===1?steel:frost,s*10.556,10.103+j*.362,-13.709,.242,.166,3.912,.032)
    if(fine)for(let j=0;j<5;j++){
      const x=s*7.619+(j-2)*1.069
      box(steel,x,10.64,-10.819,.152,2.309,.381,.037)
    }
  }
}
