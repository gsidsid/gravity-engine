// These distant silhouettes are used by the street instance queue.
// They are in metres. The stair, lift and suspension points stay put
// even when a neighboring tenant switches detail a frame earlier.
import type { Works } from '../../port/kit'
import type { PortTheme } from '../../berths/reserve'
import { metal } from '../../port/metalwork'
import { type V,X,Y,Z } from '../../vessel/geometry'
import { type Yard,nose,pair,yard } from '../mobility/coachwork.ts'
import { sector,skin } from '../mobility/sectors.ts'
import { cast,dark,gun,steel } from '../mobility/machining.ts'
import { base,high,lane,mid,toe,turn } from './marketStairStock.ts'
import { soffit,shoes } from './marketHallBed.ts'

const dusted=metal.grit(0x7e5944), brass=metal.satin(0x9e7b4d)
const soot=metal.grit(0x433a36), cold=metal.ceramic(0xa0abaa)
const blue=metal.enamel(0x3a4c58), green=metal.enamel(0x344d4e)
const coal=metal.carbon(0x30373b), warm=metal.optic(0xe5b579)
const glass=metal.glass(0x283c44), fire=metal.enamel(0x813a31)
const iceGlow=metal.optic(0xa2cdd2), bone=metal.ceramic(0xcbbbb3)

function stocks(a:Yard) {
  return {frame:a.dust?soot:a.ice?blue:green,body:a.ice?cold:a.dust?dusted:cast,
    glow:a.ice?iceGlow:warm,trim:a.ice?steel:a.dust?fire:brass}
}

// Recessed continuous band with a changeable destination and lit end
// numerals. At a distance the dark gaps between panels must survive.
function sign(a:Yard,x:number,y:number,z:number,w:number,h:number) {
  const {g}=a,{frame,trim,glow}=stocks(a)
  g.box(frame,[x,y,z-.071],[w,h,.142],.028)
  g.box(trim,[x+.36*w,y,z],[.136*w,.904*h,.043])
  g.box(glow,[x+.36*w,y,z+.022],[.073*w,.238*h,.021])
  for(let j=0;j<6;j++)g.box(j===5?glow:bone,[x+(j-3.54)*w*.113,y,z],[w*.084,h*(j%2?.226:.317),.023])
}

function hall(a:Yard) {
  const {g,dust,ice}=a
  const {frame,trim,glow,body}=stocks(a)
  g.box(soot,[0,.024,0],[10.8,base,8.4])
  g.box(frame,[0,high-.253,0],[10.8,.506,8.193])
  g.box(gun,[0,4.774,2.26],[10.761,.161,.251])
  g.box(gun,[0,4.781,1.761],[10.732,.193,.197])
  for(const [,x,z] of shoes)
    g.box(cast,[x,soffit+.053,z],[z===2.27?.472:.74,.106,.511])
  g.box(a.dust?dusted:coal,[0,2.423,-3.88],[10.288,4.75,.427])
  g.box(frame,[0,5.684,-3.805],[10.23,.892,.281])
  g.box(ice?glass:dust?soot:green,[0,7.219,-3.807],[10.103,2.444,.156])
  for(const d of pair){
    const x=d*5.079
    for(const z of [3.932,-3.798,.217]) {
      g.box(frame,[x,2.449,z],[dust?.374:.287,4.808,.293])
      g.box(trim,[x,.459,z],[.457,.825,.367],.023)
      g.beam(body,[x,3.428,z],[x-1.185*d,4.863,z],.196,.217)
    }
    g.box(frame,[x,5.622,-1.045],[.154,.791,5.603])
    g.box(trim,[x,6.291,-1.06],[.079,.091,5.511])
    for(const z of [3.915,-3.798]) {
      const y=!dust?(ice?7.935:8.826):z>0?d>0?10.871:9.417:d>0?9.746:10.978
      g.box(frame,[x,(y+high)/2,z],[.156,y-high,.211])
    }
    if(ice) {
      g.box(blue,[x,2.327,-1.579],[.225,4.457,4.658])
      g.box(glass,[x,7.68,-.89],[.14,4.576,4.941])
    }
  }
  g.box(frame,[0,5.377,3.998],[10.472,.278,.177])
  g.box(trim,[0,6.258,3.957],[10.58,.083,.125])
  for(let j=-3;j<=3;j++){
    const x=1.449*j
    if(ice||dust)g.box(j%2?frame:body,[x,5.737,3.98],[1.424,.83,.216],.032)
    else {
      g.box(steel,[x,5.812,3.938],[.058,.967,.075])
      for(const d of pair)g.beam(frame,[x+.007,5.41,3.964+.036*d],[x+d*.671,6.287,3.964+.036*d],.067,.047)
    }
  }
  sign(a,dust?.894:ice?-1.48:-.46,5.045,4.149,dust?6.44:5.056,.657)
  if(ice){
    const p:V=[0,6.216,0]
    sector(a,body,p,[X,Y,Z],[[-5.257,3.922],[5.257,3.922],[5.257,4.063],[-5.257,4.063]],-1.558,1.127,48)
    for(let i=-4;i<=3;i++){
      const x=(i+.5)*1.49
      sector(a,blue,p,[X,Y,Z],[[x-.071,3.907],[x+.071,3.907],[x+.071,4.147],[x-.071,4.147]],-1.552,1.119,48)
    }
    g.box(blue,[0,7.918,3.791],[10.512,.373,.6],.057)
    g.box(glow,[0,7.951,4.089],[10.119,.061,.04])
    g.box(lead,[ -2.104,10.429,.966],[2.771,.831,1.488],.087)
    for(const x of [-2.891,-1.53])g.pipe(dark,[x,10.731,.604],[x,11.278,.604],.21,8)
  }else if(dust){
    const at=(u:number,v:number):V=>[(u-.5)*10.046,
      (9.417+1.454*u)*(1-v)+(10.978-1.232*u)*v-u*(1-u)*(1.792+1.157*v)-.874*v*(1-v),
      3.931-v*7.724]
    for(let i=0;i<4;i++)skin(a,i===1?soot:dusted,soot,(u,v)=>at((u+i)*.25,v*(i===1?.7:1)),6,11,.032)
    g.box(frame,[-1.041,8.624,-3.301],[.734,.53,1.154])
    g.pipe(cast,[-1.041,8.819,-2.828],[-1.041,11.107,-2.828],.337,11,.243)
    g.pipe(dark,[-1.041,11.035,-2.828],[-1.041,11.242,-2.828],.425,11,.121)
  }else{
    const corners:V[]=[[0,8.848,-4.067],[0,11.004,-.519],[0,9.429,.31],[0,8.843,4.017]]
    for(let j=1;j<corners.length;j++) {
      g.beam(j===2?glass:body,corners[j-1],corners[j],.163,10.568+.007*j)
    }
    for(const z of [-3.82,3.928]) {
      g.box(frame,[0,8.68,z],[10.482,.273,.304])
      g.box(glow,[1.622,8.496,z],[4.578,.109,.157])
    }
    g.box(frame,[-2.876,8.02,3.927],[3.123,.824,.306])
    for(const x of [-4.21,-1.54])g.box(steel,[x,8.411,3.862],[.089,.568,.102])
    for(const x of [-3.907,-3.035,-2.18])g.band(steel,[x,8.008,4.065],-.144,.111,.389,.259,0,11,nose)
  }
}
const lead=metal.enamel(0x53646e)

function stairs(a:Yard) {
  const {g,dust,ice}=a
  const {frame,body,trim}=stocks(a)
  g.box(coal,[0,.024,0],[5.303,base,8.4])
  g.box(frame,[1.363,high-.15,2.957],[2.674,.3,2.312])
  g.box(frame,[0,mid-.142,-3.263],[4.841,.284,1.857])
  g.box(body,[0,mid+.446,-4.031],[4.718,1.057,.146])
  for(const d of pair){
    const x=d*lane,y=d>0?high:base
    const z=d>0?toe:turn,u=d>0?turn:toe
    g.beam(lead,[x,d>0?high-.132:mid-.143,z],[x,d>0?mid-.127:base+.153,u],.269,2.107)
    for(const s of pair){
      const X=x+s*1.067
      g.beam(frame,[X,mid+.435,turn],[X,y+.434,toe],.976,.074)
      g.beam(trim,[X,mid+.929,turn],[X,y+.92,toe],.088,.095)
      g.box(frame,[X,1.297,-3.796],[.179,2.503,.137])
      if(d>0)g.box(frame,[X,4.164,3.898],[.142,8.231,.152])
    }
    if(ice){
      g.beam(body,[x,mid+2.345,turn],[x,y+2.348,toe],.242,2.264)
      for(const s of pair)g.box(trim,[x+s*.977,mid+1.091,turn-.042],[.106,2.537,.154])
    }
    if(d===1||dust) {
      const h=mid+2.633
      g.beam(dust?dusted:dark,[x,h,-3.92],[x,y+2.518,toe],.163,1.918)
      for(const s of pair)g.box(frame,[x+s*.819,(mid+h)/2,-3.82],[.121,h-mid+.038,.116])
    }
  }
  g.box(body,[1.185,8.179,2.94],[2.472,.209,2.365])
  for(const z of [1.863,3.966])g.box(frame,[1.159,2.507,z],[1.886,4.941,.119])
  g.box(body,[1.138,5.704,3.919],[2.197,1.054,.14])
  g.box(steel,[-1.171,2.568,3.121],[2.449,.223,1.764])
  for(const x of [-2.224,-.122])g.box(frame,[x,1.314,3.734],[.124,2.553,.103])
  sign(a,-1.171,2.611,4.041,2.296,.497)
}

function lift(a:Yard) {
  const {g,ice,dust}=a
  const {frame,body,trim,glow}=stocks(a)
  g.box(coal,[0,.024,0],[5.264,base,8.4])
  g.box(frame,[0,high-.15,2.754],[5.4,.3,2.742])
  g.box(frame,[0,5.235,-1.177],[4.825,10.391,5.28],.139)
  g.box(body,[0,5.243,-1.466],[5.135,10.173,4.557],.176)
  for(const d of pair){
    const x=d*2.246
    g.box(trim,[x,4.263,3.948],[.202,8.441,.184])
    g.beam(frame,[x,3.606,3.948],[x-1.34*d,4.984,3.946],.169,.147)
    g.box(body,[x,5.38,1.491],[.517,10.335,.513],.063)
    g.band(iron,[d*1.412,11.595,-1.234],-.347,.343,.944,.526,0,14)
    g.pipe(steel,[d*1.412,10.143,-1.198],[d*1.412,11.679,-1.198],.292,9)
  }
  for(const y of [base,high]) {
    g.box(dark,[0,y+1.578,1.537],[3.674,3.157,.319])
    for(const d of pair)g.box(y===base?body:glass,[d*.808,y+1.391,1.72],[1.547,2.772,.13])
    g.box(glow,[0,y+2.987,1.716],[1.269,.083,.053])
  }
  g.box(frame,[0,high+.506,3.961],[5.113,1.018,.176])
  sign(a,-.141,4.865,4.143,3.638,.654)
  g.beam(body,[0,9.873,1.481],[0,8.573,4.131],.222,5.014)
  g.box(frame,[0,10.512,-1.197],[5.142,.521,5.323])
  if(ice)sector(a,cold,[0,10.331,-1.239],[X,Y,Z],[[-2.515,2.41],[2.515,2.41],[2.515,2.569],[-2.515,2.569]],-1.609,1.594,43)
  else if(!dust)for(const d of pair){
    g.beam(frame,[0,12.823,-1.194],[0,11.361,-1.194+d*2.691],.226,5.045+.004*d)
    for(const s of pair)g.box(frame,[s*2.297,11.041,-1.194+d*2.454],[.149,1.198,.167])
  }
  else for(const d of pair)g.pipe(soot,[d*2.049,10.253,-3.104],[d*2.049,12.85,-3.104],.19,8)
}
const iron=metal.satin(0x654f41)

function parcel(a:Yard){
  const {g,ice,dust}=a,{frame,body}=stocks(a)
  for(const d of pair){
    g.box(cast,[1.036*d,4.438,0],[.424,.324,.394])
    g.beam(steel,[d*.324,4.064,0],[d*.481,3.346,.084],.049)
  }
  g.box(frame,[0,4.194,0],[2.6,.267,.22])
  g.box(steel,[0,4.084,0],[.771,.199,.342])
  g.box(body,[0,3.004,0],[1.281,.721,.736],.067)
  g.box(ice?blue:dust?iron:dark,[0,3.037,.363],[.992,.416,.062])
}

function inspection(a:Yard) {
  const {g,ice,dust}=a,{frame,glow}=stocks(a)
  g.box(frame,[0,4.534,0],[.691,.132,.441])
  g.pipe(steel,[0,4.021,0],[0,4.521,0],.063,8)
  if(ice||dust){
    g.box(frame,[0,3.873,0],[1.25,.38,.532],.056)
    g.box(glow,[0,3.671,0],[1.128,.051,.337])
  }else{
    g.pipe(frame,[0,3.636,0],[0,4.059,0],.386,11,.134)
    g.pipe(glow,[0,3.604,0],[0,3.656,0],.321,11)
  }
}

const drawings: Record<string,(a:Yard)=>void>={
  'public-space-market-viaduct':hall,
  'public-space-market-stair':stairs,
  'public-space-market-lift':lift,
  'suspended-utility-parcel-traveller':parcel,
  'suspended-utility-inspection-pendant':inspection,
}
export function marketDrawing(theme:PortTheme,id:string) {
  const draw=drawings[id]
  return draw?(w:Works)=>draw(yard(w,theme,false)):undefined
}
