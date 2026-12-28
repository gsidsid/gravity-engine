// Scenario identity is part of the result. A replay uses a fixed sample
// clock, even when the actual machine takes longer to submit each pose.
export const standard={
  forest:{world:'alpine',query:'forest&day=7',radius:56,fov:.82},
  dune:{world:'dune',radius:61,fov:.75},
  spaceport:{world:'alpine',port:true,radius:61,fov:.75},
  dustport:{world:'badlands',port:true,radius:68,fov:.816},
  snowport:{world:'ice',port:true,radius:68,fov:.823},
  alpine:{world:'alpine',radius:61,fov:.75},
  ice:{world:'ice',radius:61,fov:.75},
  badlands:{world:'badlands',radius:61,fov:.75},
  meadow:{world:'meadow',radius:61,fov:.75},
  marsh:{world:'marsh',radius:45,fov:.77},
  // The shipping Ocean link places the ship on this home-world island.
  // Its underlying mission is Meadow. Legacy globe=0 loads another world.
  ocean:{actual:'meadow',world:'meadow',place:[-800000,1880000],radius:52,fov:.75},
  raise:{space:true,radius:60,fov:.72},
}
export const core=['forest','dune','spaceport','dustport']
export const speeds=[0,100,535]
export const optics=['cockpit','close','follow','chase','chasezoom','middle','wide','far','overhead','reverse','zoom','drag']

// These are navigation levels, not distances. The flight scene owns its
// radius, zoom curve, FOV, cockpit fit, terrain clamps and orbit animation.
export function framing(name,t,pitch) {
  const blend=(a,b,x)=>a+(b-a)*x
  const turns=key=>{
    const u=t*(key.length-1),k=Math.min(key.length-2,Math.floor(u))
    return blend(key[k],key[k+1],u-k)
  }
  let level,yaw=0,beta=Math.PI/2-pitch
  switch(name){
    case 'native':return {level:2}
    case 'cockpit':level=1;break
    case 'close':level=1.72;break
    case 'chase':
    case 'follow':level=2;break
    case 'middle':level=2.31;break
    case 'wide':level=2.55;break
    case 'far':level=3;break
    case 'overhead':level=3;beta=.26;break
    case 'reverse':level=2.55;yaw=Math.PI;beta=.94;break
    case 'chasezoom':
    case 'zoom':level=turns([2,3,1.72,2.73,2]);break
    case 'drag':level=turns([2.55,2.55,2.24,2.81,2.55]);yaw=turns([0,Math.PI,0,-Math.PI,0]);beta=turns([1.04,.52,.92,1.08,1.04]);break
    case 'switch':level=[2,1,2,3,1,2,1.72,2][Math.min(7,Math.floor(t*8))];break
    case 'seam':level=turns([1.72,1.405,1.225,1.04,1,1.26,1.48,1.73,2]);break
    case 'aloft':level=turns([3,3.18,3.54,3.74,4.64,4,3.54,3.18,3]);break
    case 'brake':level=turns([2.55,2.31,1.9,1.9,1.9]);break
    case 'hold':level=turns([2,2.412,2.412,2.412,2.412,2,2,2,2]);break
    case 'orbit':level=4;beta=.96;yaw=.7*t;break
    case 'return':level=turns([2,3,3.74,4,3.74,3,2]);break
    default:
      if(!/^at[1-4]\d{3}$/.test(name)||+name.slice(2)>4640)throw Error('Unknown lens '+name)
      level=+name.slice(2)/1000
  }
  return {level,yaw,beta}
}

export function programme(site,{suite='core',steps=64,warm=16,select,rate=30,width=1280,film=0,screen=false,work=false,passes=1,levels=[]}={}){
  if(!Object.hasOwn(standard,site)||!['smoke','core','full'].includes(suite))throw Error('Unknown mission or suite')
  if(![steps,warm,width,rate,passes,film].every(Number.isSafeInteger)||steps<8||steps%8||steps>160||warm<4||warm>160||
     width<320||width>3072||rate!==30||steps*535/rate>3000||film<0||film>steps||passes<1||passes>8)throw Error('Invalid matrix dimensions')
  const mission=standard[site],cells=[]
  // Integer zoom names make selections, filenames and shard keys stable.
  // Deliberately allow in-between values during a camera transition.
  if(!Array.isArray(levels)||levels.length>32||levels.some(v=>!Number.isFinite(v)||v<1||v>4.64||
      Math.abs(v*1000-Math.round(v*1000))>1e-7)||new Set(levels).size!==levels.length)
    throw Error('Expected distinct levels from 1 to 4.64 with at most three decimals')
  const custom=levels.map(l=>'at'+Math.round(1000*l))
  const add=(view,speed=0,route='low')=>{
    const id=route+'-'+view+'-'+speed
    if(!cells.some(c=>c.id===id))cells.push({id,view,speed,route})
  }
  if(mission.space){
    for(const key of ['native','cockpit','zoom','orbit','return',...(suite==='full'?['seam','aloft']:[]),...custom])add(key,0,'space')
  }else{
    add('native',0,'launch')
    const quick=['follow','wide','zoom']
    const basic=[...quick,'close','far','overhead','drag']
    for(const s of speeds){
      for(const v of suite==='full'?optics:suite==='smoke'?quick:basic)add(v,s)
      for(const v of custom)add(v,s)
      if(suite==='full'){
        add('hold',s)
        if(s){add('brake',s);add('zoom',s,'high')}
      }
      if(suite!=='smoke'){
        add('cockpit',s)
        add('reverse',s)
        if(s!==0)add('follow',s,'high')
      }
    }
    if(suite!=='smoke'){
      add('switch',100);add('orbit');add('return')
      if(site==='spaceport'){add('follow',100,'street');add('close',100,'street')}
      if(suite==='full'){
        add('seam',100);add('aloft',100)
        if(site==='spaceport'){add('zoom',100,'street');add('drag',100,'street')}
      }
    }
  }
  if(select&&(!select.length||new Set(select).size!==select.length||select.some(key=>!cells.some(c=>c.id===key))))throw Error('Unsupported case for '+site)
  const tests=select?cells.filter(c=>select.includes(c.id)):cells
  const schedule=Array.from({length:passes},(_,i)=>(i%2?tests.toReversed():tests).map(c=>({...c,pass:i}))).flat()
  return {schema:2,site,suite,query:mission.query??site,mission,steps,warm,rate,width,height:Math.round(width*9/16),aligned:!!film,
    film,screen,work:!!(work||screen),schedule}
}

// Pick a corridor once for the fastest traverse. Slower runs sample its
// central part. Stationary tests sit at the same midpoint. Replanning per
// speed would silently change the stand, buildings and weather under test.
export function worldPath(o,ctx,source,plants,planRoute,planStreet,obstacleScan) {
  if(o.mission.space)return {}
  // The search score depends on the length of the flight. An abbreviated
  // probe must select the same woodland or district as a long benchmark.
  // Crop one 2,853 m survey around a common origin.
  const {site,rate}=o,steps=160
  const need=o.schedule.some(c=>c.route==='low'||c.route==='high')
  const paths={}
  if(need){
    const params={site:o.mission.port?'city':site,speed:535,steps,rate}
    if(o.mission.port||site==='dune'||site==='forest'){
      paths.low=planRoute(params,ctx,plants,obstacleScan)
    }else{
      const {sounding,soundingAt}=ctx
      const launch=source.air?.environment?.offset_m??[0,0], length=535*steps/rate
      const ground={base:sounding?.base,site:sounding?.site}
      if(!ground.base)throw Error('No terrain survey')
      const points=Array.from({length:steps+1},(_,i)=>{
        const east=launch[0]+(i/steps-.5)*length,south=launch[1]
        const h=soundingAt(ground,east,south)
        if(!Number.isFinite(h))throw Error('Outside survey')
        return {east,south,ground:h,altitude:Math.max(h,sounding.sea??-Infinity)+45}
      })
      for(let i=1;i<=steps;i++)points[i].altitude=Math.max(points[i].altitude,points[i-1].altitude-3)
      for(let i=steps-1;i>=0;i--)points[i].altitude=Math.max(points[i].altitude,points[i+1].altitude-3)
      paths.low={points,yaw:0,pitch:.38,length,evidence:{launch}}
    }
  }
  if(o.schedule.some(c=>c.route==='street')){
    // A very short run can contain fewer than the eight flanking buildings
    // required by the street survey. Always certify the same 640 m street
    // first. Use only its central section at 100 m/s, never relax clearance.
    paths.street=planStreet({site:'city',speed:160,steps:120,rate:30},ctx,plants,obstacleScan)
    if(!paths.street?.evidence.street)throw Error('No surveyed street')
  }
  return paths
}

export function matrixPoint(o,c,paths,i){
  const path=c.route==='street'?paths.street:paths.low
  if(!path||c.route==='launch'||c.route==='space')return
  const divisions=path.points.length-1,spacing=path.length/divisions
  const stopped=c.view==='brake'&&i>=o.steps/2
  const speed=stopped?0:c.speed
  const t=divisions/2+(i-o.steps/2)*speed/(o.rate*spacing)
  if(!(t>=-1e-6&&t<=divisions+1e-6))throw Error('Outside surveyed path')
  const j=Math.max(0,Math.min(divisions-1,Math.floor(t))),a=path.points[j],b=path.points[j+1]
  const at=k=>a[k]+(b[k]-a[k])*(t-j)
  return {east:at('east'),south:at('south'),ground:at('ground'),altitude:at('altitude')+(c.route==='high'?1800:0),
    yaw:path.yaw,pitch:path.pitch,speed,climb:(b.altitude-a.altitude)*speed/spacing}
}
