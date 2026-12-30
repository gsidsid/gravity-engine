import type { Works } from '../../port/kit'
import { metal } from '../../port/metalwork'
import type { PortTheme } from '../../berths/reserve'
import { inscription } from '../../urban/estates/front'
import type { Piece } from '../../urban/fittings'
import type { Coating, V } from '../../vessel/geometry'
import { drawCityPlacement } from '../index.ts'

const at=(id:string,x:number,z:number,y=0,yaw=0)=>({id,at:[x,y,z] as V,yaw})
export const gates=[
  {
    id:'return drying',width:8.34,depth:4.84,height:6.5,
    clear:[.83,.91,1.96,1.23],
    deck:4.16,soffit:3.56,
    parts:[
      at('daily-life-storm-wardrobe',-2.366,-.815),
      at('daily-life-boot-scraper',-.99,-.716),
      at('street-furniture-umbrella-dryer',.562,-.724),
      at('rooftop-plant-heat-recovery-core',-1.389,0,4.16),
    ],
  },
  {
    id:'return wash',width:12.78,depth:7.8,height:8.3,
    clear:[1.28,2.09,2.04,1.06],
    deck:5.17,soffit:4.6,
    parts:[
      at('kiosk-foundry-scrubgate',0,0),
      at('street-furniture-boot-scraper',-4.11,.46),
      at('street-furniture-inspection-grille',4.025,-.623),
      at('suspended-utility-wash-reel',4.025,-.623,0,-Math.PI/2),
      at('rooftop-plant-pressure-booster',-1.417,-.81,5.17),
      at('rooftop-plant-expansion-vessel',1.417,-.81,5.17),
    ],
  },
] as const
type Gate=typeof gates[number]
const pair=[-1,1] as const
const iron=metal.carbon(0x343d40),edge=metal.turned(0x898883),cast=metal.grit(0x625f56)
const throat=metal.elastic(0x1d2325),mesh=metal.grate(0x323a3a),stripe=metal.enamel(0xb8843f)

function frame(g:Works,theme:PortTheme,gate:Gate,detail:boolean){
  const {deck,soffit}=gate,t=g.g,wet=gate.id==='return wash'
  const cold=theme==='ice',dry=theme==='badlands'
  const coat=metal.enamel(cold?0x475e68:dry?0x77513f:0x3f5853)
  const hood=metal.grit(cold?0x939998:dry?0x9a7958:0x838477)
  const pilot=metal.optic(cold?0xffb963:dry?0x9dd1d0:0xe9c68f)
  const pipe=metal.turned(cold?0x789294:dry?0xae7b57:0x996647)
  const u=wet?6.13:4.03,v=wet?3.62:2.19
  const px=wet?5.76:3.55,pz=wet?2.872:1.462
  const box=(m:Coating,x:number,y:number,z:number,w:number,h:number,d:number,b=0)=>
    t.box(m,[x,y,z],[w,h,d],detail?b:0)
  const bar=(m:Coating,a:V,b:V,r:number)=>t.pipe(m,a,b,r,detail?12:8)
  const height=deck-soffit
  // A chamfered load deck on four flanged stanchions. Its underside
  // and its upper plate are the real mounting faces of the appliances.
  t.loft(iron,[[soffit,v-.116,u-.114,.246],[soffit+.114,v,u,.316],
    [deck-.09,v,u,.316],[deck,v-.09,u-.09,.256]],
    [0,0,0],[[0,1,0],[0,0,1],[1,0,0]])
  for(const s of pair){
    const x=px*s
    for(const e of pair){
      const z=pz*e
      box(cast,x,.162,z,.601,.324,.579,.042)
      box(coat,x,soffit*.5+.142,z,.334,soffit-.216,.361,.031)
      box(hood,x,soffit-.138,z,.56,.322,.538,.024)
      if(!detail)continue
      box(iron,x,.364,z,.485,.135,.491,.023)
      box(edge,x,.454,z,.411,.066,.418,.011)
      box(throat,x,soffit*.5+.138,z+.184*e,.212,soffit-1.121,.026)
      for(const d of pair)box(hood,x+.132*d,soffit*.5+.061,z+.186*e,.023,soffit-1.092,.033,.005)
      for(const h of [.68,.834])box(stripe,x,h,z+.204*e,.21,.068,.022,.004)
      t.beam(iron,[x,soffit-1.034,z],[x-.952*s,soffit-.082,z],.157,.166,.014)
      t.beam(edge,[x,soffit-.891,z],[x,soffit-.066,z-.825*e],.118,.161,.012)
      for(const d of pair)for(const h of pair){
        const q=x+d*.241,r=z+h*.217
        bar(edge,[q,.308,r],[q,.354,r],.029)
      }
    }
    // Taper-free side returns leave the through bay clear even with
    // the pipe and gutter running up the external face.
    box(coat,x,soffit-.176,0,.418,.379,2*pz-.48,.039)
    box(hood,x,1.22,0,.148,1.792,2*pz-.183,.041)
    if(detail){
      box(iron,x,1.176,0,.22,1.574,2*pz-.374,.026)
      for(const h of [.514,1.988])box(edge,x,h,0,.244,.066,2*pz-.386,.013)
      const n=wet?8:4
      for(let i=0;i<n;i++){
        const w=(2*pz-.5)/n,z=(i-(n-1)*.5)*w
        box((i+s)%3===0?hood:coat,x,1.225,z,.257,1.269,w-.024,.019)
      }
    }
    // Continuous guard top, independent intermediate rails and kick plate.
    const hz=v-.194,hx=u-.473
    box(hood,0,deck+1.076,s*hz,hx*2+.098,.082,.089,.016)
    box(hood,s*hx,deck+1.075,0,.078,.077,hz*2-.031,.014)
    for(const e of pair)box(iron,s*hx,deck+.541,e*hz,.092,1.114,.102,.012)
    if(!detail)for(let k=1;k<(wet?3:2);k++){
      const a=hx*(2*k/(wet?3:2)-1)
      box(iron,a,deck+.54,s*hz,.078,1.089,.081)
    }
    if(detail){
      box(coat,0,deck+.061,s*hz,hx*2-.032,.173,.082,.017)
      box(coat,s*hx,deck+.062,0,.071,.17,hz*2-.075,.015)
      box(iron,0,deck+.557,s*hz,hx*2,.059,.051,.009)
      box(iron,s*hx,deck+.549,0,.052,.048,hz*2,.011)
      for(let i=1;i<(wet?6:4);i++){
        const x1=hx*(2*i/(wet?6:4)-1)
        box(iron,x1,deck+.577,s*hz,.063,1.005,.065,.008)
        box(edge,x1,deck+.201,s*hz,.101,.14,.093,.011)
      }
      for(let i=1;i<(wet?4:2);i++)
        box(iron,hx*s,deck+.559,hz*(2*i/(wet?4:2)-1),.068,1.042,.065,.01)
    }
  }
  // Baffled light channel. The front plate covers the driver, not
  // the contact plane on the underside of the slab.
  const centre=soffit+height*.533
  box(coat,0,centre,v-.006,2*u-.862,.389,.207,.038)
  const x0=wet?-.22:-.43,w=wet?4.316:3.123
  box(throat,x0,centre,v+.117,w,.342,.073,.026)
  inscription(g,wet?(dry?'DUST LOCK':cold?'BRINE WASH':'RINSE BAY'):
    (dry?'SHADE RETURN':cold?'THAW ROOM':'DRY ROOM'),[x0,centre-.026,v+.172],w-.21,.284,pilot,true,true)
  if(detail){
    for(const e of pair){
      const x=x0+e*(w*.5+.28)
      box(iron,x,centre,v+.102,.327,.286,.043,.014)
      for(let k=-1;k<=1;k++)
        box(k===0?pilot:stripe,x+k*.091,centre,v+.132,.054,.177,.026,.005)
    }
  }
  for(const s of pair){
    const x=wet?3.829*s:1.773*s
    box(throat,x,soffit-.044,v-.481,wet?3.443:2.137,.119,.352,.018)
    box(pilot,x,soffit-.111,v-.483,wet?3.169:1.923,.034,.168,.007)
  }
  return {box,t,bar,wet,cold,dry,px,pz,coat,hood,pilot,pipe,deck,soffit,u,v}
}
type Site=ReturnType<typeof frame>
// A fixed ladder with tied stiles, steel-capped landing hatch, hinge
// cheeks and lifting handle. Its roof opening has its own clear aisle.
function access(d: Site){
  const {wet,soffit,deck,box,bar,coat}=d
  const x=wet?4.19:2.339,z=wet?2.052:-.721
  box(throat,x,deck+.032,z,.966,.106,.981,.026)
  box(coat,x,deck+.114,z,.867,.088,.872,.023)
  box(mesh,x,deck+.158,z,.573,.023,.579)
  box(iron,x,soffit-.047,z,.93,.126,.963,.014)
  for(const s of pair){
    const a=x+s*.292
    box(cast,a,.079,z-.218,.219,.158,.273,.016)
    box(edge,a,soffit*.5+.038,z-.218,.067,soffit-.107,.111,.011)
    box(stripe,a,soffit-.319,z-.162,.065,.372,.027)
    bar(edge,[a-.069,deck+.173,z-.421],[a+.069,deck+.173,z-.421],.055)
    box(iron,x+s*.117,deck+.186,z+.339,.039,.083,.053,.006)
  }
  for(let h=.304;h<soffit-.12;h+=.288)
    bar(iron,[x-.303,h,z-.18],[x+.303,h,z-.18],.027)
  box(edge,x,deck+.229,z+.339,.261,.036,.042,.005)
}

function exhaust(d:Site,detail:boolean){
  const {wet,cold,dry,box,bar,t,hood,coat,pipe,pilot,soffit,px,pz}=d
  if(!wet){
    box(iron,0,1.836,-1.764,6.981,3.509,.296,.087)
    box(hood,0,.197,-1.578,6.882,.291,.134,.021)
    box(coat,0,3.122,-1.392,6.614,.486,.56,.069)
    if(detail){
      for(let i=0;i<9;i++){
        const x=(i-4)*.717
        box((i%3===1)?hood:coat,x,1.548,-1.601,.691,2.501,.081,.018)
        box(mesh,x,2.569,-1.552,.523,.342,.07,.013)
        for(let k=0;k<5;k++)
          box(iron,x,2.442+k*.063,-1.509,.481,.032,.045,.005)
      }
      // Wardrobe return port is at local [.398,1.83,-.358].
      const x=-1.968
      bar(pipe,[x,1.83,-1.143],[x,1.83,-1.674],.069)
      bar(edge,[x,1.83,-1.281],[x,1.83,-1.313],.105)
      for(const s of pair){
        const q=-.683+s*1.24
        box(throat,q,3.118,-1.105,2.15,.318,.096,.018)
        box(pilot,q,3.091,-1.051,1.813,.077,.027,.005)
      }
    }
  }else{
    // A hose-side stainless catch wall and separate grit chute at
    // the boot bay. No crossing slab through the drive-through lane.
    for(const s of pair){
      const x=s*4.533,z=-2.974
      box(iron,x,2.074,z,2.474,3.873,.267,.056)
      box(coat,x,2.144,z+.143,2.19,3.272,.098,.023)
      box(hood,x,3.933,z,2.362,.342,.383,.023)
      if(!detail)continue
      for(let k=-2;k<=2;k++)box(s>0?edge:hood,x+k*.398,1.718,z+.199,.369,2.12,.066,.012)
      box(throat,x,3.319,z+.203,1.92,.699,.077,.018)
      for(let n=0;n<7;n++)box(iron,x,3.063+n*.083,z+.264,1.829,.047,.069,.009)
      const a=x-.761*s
      bar(pipe,[a,2.08,z+.289],[a,soffit+.031,z+.289],.082)
      for(const y of [2.195,2.891,4.169])
        bar(edge,[a,y-.052,z+.289],[a,y+.052,z+.289],.121)
    }
  }
  // Drain runs and air handling are specific to the climate. The
  // reinforced bulkheads stay outside the working widths of both rooms.
  if(cold){
    // Insulated recirculation saddle, thermal breaks and trace lines.
    for(const s of pair){
      const x=s*(px+.194)
      box(hood,x,2.492,0,.276,1.303,pz*1.351,.089)
      box(coat,x+.141*s,2.513,0,.068,1.116,pz*1.253,.026)
      if(detail){
        for(let k=-2;k<=2;k++){
          const z=k*pz*.215
          box(edge,x+.184*s,2.523,z,.037,1.018,.119,.009)
          box(throat,x+.199*s,2.531,z,.027,.869,.079,.011)
        }
        for(const y of [1.946,3.061])
          bar(pipe,[x+.166*s,y,-pz*.554],[x+.166*s,y,pz*.554],.049)
      }
    }
  }else if(dry){
    // Switchback dust separator, sheltered on its low pressure side.
    for(const s of pair){
      const x=s*(px+.151)
      box(iron,x,2.172,0,.278,2.332,pz*1.361,.057)
      box(mesh,x+.157*s,2.209,0,.082,2.037,pz*1.186,.02)
      if(!detail)continue
      for(let k=0;k<10;k++){
        const y=1.277+k*.194
        t.beam(k%4===1?pipe:hood,[x+.179*s,y+.136,0],[x+.315*s,y,0],.057,pz*1.08,.017)
      }
      box(pipe,x+.198*s,1.046,0,.273,.234,pz*1.136,.031)
    }
  }else{
    // Alpine rainwater leader. A formed sill and open drip chain
    // feed the strainer inside the head of each downpipe.
    for(const s of pair){
      const x=s*(px+.26)
      box(coat,x,soffit-.052,0,.247,.211,2*pz-.387,.022)
      const z=pz-.521
      bar(pipe,[x,.144,z],[x,soffit-.784,z],.111)
      bar(iron,[x,soffit-.842,z],[x,soffit-.693,z],.183)
      bar(edge,[x,soffit-.699,z],[x,soffit-.097,z],.021)
      box(cast,x,.111,z,.323,.222,.317,.034)
      if(!detail)continue
      for(const y of [.679,1.764]){
        box(iron,x-.129*s,y,z,.34,.073,.095)
        bar(edge,[x,y-.051,z],[x,y+.05,z],.136)
      }
      for(let i=0;i<5;i++){
        const y=soffit-.636+i*.111
        bar(pipe,[x,y,z],[x,y+.028,z],.06+i*.004)
      }
    }
  }
}

function distance(d:Site) {
  const {wet,deck,box,coat,hood,pilot,bar,t,cold,dry,pipe}=d
  const folded=(m:Coating,x:number,y:number,z:number,w:number,h:number,r:number,b:number)=>
    t.loft(m,[[-w*.5,h*.5,r*.5,b],[w*.5,h*.5,r*.5,b]],[x,y,z])
  if(wet){
    for(const s of pair){
      folded(coat,s*1.482,1.815,0,.744,3.63,2.967,.148)
      box(throat,s*1.477,1.859,1.462,.452,2.551,.119)
    }
    folded(hood,0,3.497,0,3.842,.588,3.074,.177)
    box(pilot,0,3.491,1.546,2.132,.087,.034)
    box(iron,-4.11,.494,.46,1.382,.988,.92)
    box(mesh,4.025,.062,-.623,1.701,.124,1.022)
    box(coat,4.025,4.13,-.623,.826,1.005,.987)
    bar(iron,[4.025,2.133,-.623],[4.025,3.72,-.623],.066)
    box(iron,0,deck+.206,-.81,5.42,.412,1.191)
    folded(hood,-1.417,deck+.959,-.81,2.393,1.271,1.159,.233)
    box(throat,-1.417,deck+.961,-.255,1.738,.644,.132)
    if(cold){
      // Horizontal insulated accumulator, resting on two saddles.
      for(const x of [.75,2.099])box(edge,x,deck+.569,-.966,.159,.445,.818)
      bar(coat,[.241,deck+1.033,-.973],[2.565,deck+1.033,-.973],.613)
    }else if(dry){
      for(const k of [-1,0,1]){
        const x=1.417+.642*k
        bar(coat,[x,deck+.317,-.982],[x,deck+(k?1.797:2.218),-.982],.241)
      }
      box(pipe,1.417,deck+1.497,-1.203,1.86,.098,.126)
    }else{
      for(const s of pair)box(edge,1.417+.346*s,deck+.819,-.926,.182,.967,.346)
      bar(coat,[1.417,deck+.878,-.926],[1.417,deck+2.392,-.926],.58)
      bar(edge,[1.417,deck+2.341,-.926],[1.417,deck+2.562,-.926],.224)
    }
  }else{
    folded(hood,-2.366,1.067,-.815,1.202,2.134,.791,.086)
    box(iron,-2.366,1.151,-.413,.995,1.612,.098)
    box(throat,-.99,.199,-.716,.572,.398,.492)
    box(coat,.562,.505,-.724,1.214,1.01,.68)
    box(iron,-1.389,deck+.214,0,2.25,.428,1.312)
    if(cold){
      const x=-1.389
      t.loft(hood,[[-.648,.885,.873,.821],[.648,.885,.873,.821]],
        [x,deck+1.251,0],[[0,0,1],[1,0,0],[0,1,0]])
      for(const s of pair)box(coat,x+.874*s,deck+.971,0,.509,1.229,1.174)
      box(mesh,x,deck+1.23,.63,.772,.764,.115)
    }else if(dry){
      folded(coat,-1.389,deck+.849,0,2.158,.899,1.256,.146)
      bar(pipe,[-2.45,deck+1.419,0],[-.316,deck+1.419,0],.192)
      for(let i=-2;i<=2;i++)box(iron,-1.389+i*.358,deck+.89,.617,.115,.444,.132)
    }else{
      const h=deck+1.182
      bar(hood,[-1.389,h,-.548],[-1.389,h,.548],.802)
      bar(mesh,[-1.389,h,.493],[-1.389,h,.61],.623)
      for(const s of pair)box(coat,-1.389+s*.987,deck+.825,0,.418,.914,.894)
    }
  }
}

function draw(g: Works,theme: PortTheme,gate:Gate,detail:boolean){
  const d=frame(g,theme,gate,detail)
  exhaust(d,detail)
  if(!detail)return distance(d)
  access(d)
  for(const part of gate.parts)drawCityPlacement(g,part,theme,false)
}

export function returns(theme: PortTheme,entries: Map<string,Piece>){
  for(const gate of gates){
    if(gate.parts.some(p=>!entries.has(p.id)))continue
    const {id,width,depth,height,clear}=gate
    entries.set(id,{
      id,width,depth,height,clear,stock:gate.parts.map(p=>p.id),floor:true,
      radius:gate.id==='return wash'?312:264,inspect:false,
      far:g=>draw(g,theme,gate,false),build:g=>draw(g,theme,gate,true),
    })
  }
}
