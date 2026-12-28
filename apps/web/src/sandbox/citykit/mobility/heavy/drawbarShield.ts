import type { V } from '../../../vessel/geometry'
import { type Car, iron, steel, sides } from '../../../urban/fleet/schedule'
import { press } from '../motor/pressingDie'
import { formed } from './drawbarForm'
import { grit, hydraulic } from './form'

// A continuous abrasion shoe folds under the lifting eyes. The washer
// has a low rounded scoop, the tractor a deeper box girder with a bright
// replaceable skid. Both return behind the outer lamp fixing screws.
export function foot(b:Car,s:number) {
  const {sill,nose,model,beam}=b
  const wash=model===1,w=wash?.936:1.033
  const lo=sill+(wash?.081:.083),d=wash?.024:.012
  const h=beam-.112
  const section=(x:number,u:number)=>{
    const p=(depth:number,y:number):V=>[s*x,y,s*(nose-depth)]
    const lip=d+u,heel=lo-.058+u*.51,edge=h-.61*u
    // Frontal radius dies out just before the outer end plate. The top
    // flange continues far enough back to land under the crossmember.
    const a=[
      p(.176,heel+.019),p(.149,heel),p(d+.078+.48*u,heel+.002),
      p(lip+(wash?.027:.016),heel+(wash?.016:.006)),
      p(lip+.006,lo+.003),p(lip,lo+.024),
      p(lip,edge-.049),p(lip+.004,edge-.027),
      p(lip+.018,edge-.01),p(.069+.64*u,edge),p(.154,edge-.003),
      p(.184,edge-.019),
    ]
    a.push(a[0])
    return a
  }
  const side=(q:number)=>[
    section(q*(w+.016),.069),section(q*(w+.009),.05),
    section(q*(w-.028),.027),section(q*(w-.084),.012),
    section(q*(w-.211),0),
  ]
  const rows=side(-1).concat(side(1).reverse())
  const face=wash?iron:steel
  press(b,grit,rows,1,0,2)
  press(b,wash?steel:hydraulic,rows,1,2,4)
  press(b,face,rows,1,4,9)
  press(b,iron,rows,1,9)
  for(const i of [0,rows.length-1])
    b.t.face(rows[i].slice(0,-1),face,[i?s:-s,0,0])
}

export function splash(b:Car,s:number){
  formed(b,b.accent,[
    [1.536,.077,.919,1.069,.019,.044,s*.827],
    [1.627,.117,.899,1.086,.033,.05,s*.826],
    [1.709,.139,.888,1.101,.039,.054,s*.81],
    [1.813,.157,.879,1.116,.046,.082,s*.774],
    [1.886,.159,.872,1.118,.046,.084,s*.721],
    [1.948,.154,.869,1.099,.043,.072,s*.671],
    [1.989,.142,.873,1.048,.038,.048,s*.627],
    [2.007,.119,.882,.987,.029,.032,s*.616],
    [2.012,.099,.891,.947,.019,.012,s*.611],
  ])
}

export function bolster(b:Car,s:number){
  // The shorter left beam leaves the offset cab and ladder clear.
  const x=s>0?.803:.711,y=s>0?1.291:1.141
  formed(b,iron,[
    [2.664,.159,.886,y-.061,.053,.049,x*s],
    [2.761,.176,.86,y-.018,.046,.062,x*s],
    [2.923,.189,.841,y,.043,.075,x*s],
    [2.991,.193,.84,y-.019,.044,.068,x*s],
    [3.061,.193,.836,y-.068,.044,.047,x*s],
    [3.117,.16,.827,1.036+(s>0?.077:0),.041,.044,(x-.029)*s],
    [3.144,.122,.823,1.009,.039,.036,(x-.052)*s],
  ],[0,0,0],1,grit,hydraulic)
}

export function head(b:Car){
  const wash=b.model===1
  if(wash)formed(b,b.ink,[
    [1.213,.814,2.054,2.168,.026,.041,.023],
    [1.339,.887,2.042,2.189,.041,.057,.023],
    [1.47,.916,2.033,2.194,.032,.061,.023],
    [1.637,.948,2.018,2.183,.048,.068,.023],
    [1.751,.948,2.011,2.158,.048,.057,.023],
    [1.814,.921,1.997,2.132,.041,.055,.023],
    [1.861,.834,1.985,2.096,.031,.043,.023],
    [1.9,.704,1.991,2.055,.019,.017,.023],
  ])
  else formed(b,iron,[
    [2.056,.511,1.983,2.064,.021,.036,-.397],
    [2.221,.613,1.977,2.099,.032,.041,-.397],
    [2.402,.656,1.968,2.107,.051,.047,-.397],
    [2.587,.682,1.967,2.111,.039,.042,-.397],
    [2.708,.634,1.945,2.092,.032,.043,-.397],
    [2.827,.606,1.924,2.056,.029,.044,-.397],
    [2.893,.563,1.918,2.016,.016,.036,-.397],
    [2.935,.458,1.911,1.97,.019,.021,-.397],
  ])
  if(!b.fine||!wash)return
  for(const s of sides){
    // Turned rain channels receive the two scanner fittings at the edge.
    const at=(u:number,v:number,z:number):V=>[.023+s*u,v,z]
    b.t.beam(hydraulic,at(.879,2.174,1.42),at(.898,2.139,1.751),.017,.018)
    b.t.beam(hydraulic,at(.898,2.139,1.751),at(.802,2.077,1.86),.018,.018)
  }
}
