import {type Shell,type V,X,Y,Z} from '../vessel/geometry'
import {type Works} from '../port/kit'
import {captive, milled, metal, gland, formedTube, press,lens} from '../port/metalwork'
import {legend,label} from '../port/legends'
import type {Paint} from './markings'

const signs=[-1,1]
const gasket=metal.elastic()
const rail=metal.satin(),frame=metal.carbon(),chrome=metal.turned()
const white=metal.ceramic(),black=metal.carbon(0x1e2529)
const caution=metal.amber(0xe49b43)

// Human-scale crew locks are manufactured separately from the vehicle lift.
// A replaceable polycarbonate lens sits inside a turned metal cup. Both the
// lens and the black half-shield remain visible from below.
function telltale(g:Shell,c:V,r:number,green:boolean){
  g.turn(rail,c,[[-.4*r,1.32*r],[.26*r,1.32*r],[.466*r,1.14*r],[.47*r,.91*r],[.12*r,.88*r]],24,[Z,X,Y])
  g.turn(black,c,[[.16*r,.93*r],[.45*r,.85*r],[.43*r,.704*r]],24,[Z,X,Y])
  g.turn(metal.optic(green?0x5fe5b0:0xff984d),c,[[.1*r,.72*r],[.46*r,.72*r],[.55*r,.62*r],[.62*r,.35*r],[.64*r,0]],24,[Z,X,Y])
  g.turn(frame,c,[[.14*r,1.26*r],[1.49*r,1.19*r],[1.5*r,1.09*r],[.2*r,1.14*r]],16,[Z,X,Y],.23,Math.PI-.23)
}

/** Mechanical override, fabricated from a die casting with a captive
 * retracting handle. The handle pivots about its two socket centres. */
function release(g:Shell,x:number,y:number,z:number){
  const at:V=[x,y,z]
  press(g,rail,at,[
    [-.008,.254,.441,.048],[.032,.254,.441,.048],[.05,.23,.417,.041],
    [.061,.203,.398,.035],[.061,.155,.312,.034],[.043,.131,.29,.027,frame],
    [.011,.131,.29,.027,gasket],
  ])
  milled(g,black,[x,y,z+.009],.151,.305,.012,.033,.004)
  for(const s of signs){
    for(const a of signs)captive(g,[x+s*.081,y+a*.173,z+.061],.024)
    const yc=y+.108*s
    g.turn(chrome,[x-.037,yc,z+.042],[[0,0],[0,.035],[.074,.035],[.074,0]],20)
    g.turn(caution,[x,yc,z+.011],[[.01,.023],[.113,.023],[.125,.019],[.125,0]],16,[Z,X,Y])
  }
  formedTube(g,caution,[[x,y-.108,z+.105],[x,y-.108,z+.137],[x,y+.108,z+.137],[x,y+.108,z+.105]],.017,.025)
  legend(g,label.pull,[x,y+.176,z+.0618],.103,.031,.045)
}

/** A fixed, sealed vision panel. The cut in the inner and outer liners
 * leaves room for the desiccant strip and the lens retaining ring. */
function vision(g:Shell,x:number,y:number,z:number){
  const at:V=[x,y,z]
  press(g,black,at,[
    [-.008,.891,.552,.129],[.022,.891,.552,.129],[.035,.867,.528,.117],
    [.036,.834,.495,.103,chrome],[.027,.801,.462,.094,frame],[.018,.778,.439,.086,gasket],
    [.01,.778,.439,.086,gasket],
  ],7)

  for(const s of signs){
    for(const t of signs)captive(g,[x+s*.366,y+t*.213,z+.035],.019)
    for(const x1 of [-.197,0,.197])captive(g,[x+x1,y+s*.258,z+.035],.019)
  }
}

function wallbox(g:Shell,x:number,y:number,z:number){
  const body=metal.enamel(0x737d7f)
  milled(g,gasket,[x,y,z+.041],.542,.862,.092,.047,.012)
  press(g,body,[x,y,z],[
    [.06,.508,.84,.058],[.179,.508,.84,.058],[.198,.499,.831,.053],
    [.212,.475,.807,.042],[.212,.452,.784,.038,rail],[.186,.443,.775,.031,black],
  ])
  milled(g,frame,[x,y,z+.168],.458,.79,.066,.031,.009)
  milled(g,gasket,[x,y+.192,z+.202],.399,.187,.046,.026,.019)
  legend(g,label.regulator,[x,y+.196,z+.226],.338,.121,.723)
  for(let j=0;j<3;j++)telltale(g,[x+(j-1)*.109,y+.008,z+.203],.024,j===2)
  for(const s of signs)for(const t of signs)captive(g,[x+s*.188,y+t*.351,z+.201],.029)
  legend(g,label.isolation,[x,y-.226,z+.202],.281,.081)
  const lever:V=[x,y-.109,z+.207]
  g.turn(chrome,lever,[[0,.053],[.019,.058],[.023,.054],[.023,.046],[.026,.04]],24,[Z,X,Y])
  g.turn(black,lever,[[.011,.044],[.067,.043],[.073,.039],[.073,0]],20,[Z,X,Y])
  milled(g,white,[x,y-.098,z+.288],.018,.092,.025,.008,.004)
  // Drip shield, slotted pilot bracket and flexible downward cable loop.
  milled(g,body,[x,y+.409,z+.191],.551,.054,.314,.023,.014)
  for(const s of signs){
    const a=x+s*.139
    g.turn(chrome,[a,y-.438,z+.139],[[-.042,.031],[.049,.031]],8,[Y,Z,X])
    formedTube(g,metal.cord(),[[a,y-.436,z+.139],[a,y-.6,z+.139],[a+s*.115,y-.6,z+.139],[a+s*.115,y-.6,z-.04]],.013,.049,12)
  }
}

function lightBox(g:Shell,at:V,w:number,h:number,c:number){
  press(g,frame,at,[
    [-.014,w,h,.041],[.098,w,h,.041],[.113,w-.024,h-.024,.031,rail],
    [.113,w-.067,h-.067,.022,rail],[.081,w-.093,h-.093,.017,black],
  ])
  const [x,y,z]=at
  milled(g,metal.optic(c),[x,y,z+.066],w-.081,h-.081,.049,.026,.012)
}

/** Positive-pressure threshold. The sill is rounded over the track. The
 * leaf and deadbolts sit behind the weather seal, flush with the inner jamb. */
export function lock(g:Shell,p:Paint,fine:boolean){
  const paint=metal.ceramic(p.shell),tint=metal.enamel(p.spine)
  const c:V=[0,1.451,0]
  const chamfer=metal.satin(0xa1a9ab)
  const ax=-.144,ay=1.754
  const pierce=(a:number,b:number):[number,number]=>[ax-a,ay-b]
  if(!fine)milled(g,tint,[0,1.544,.109],4.76,3.08,.238,.21,.055)
  else press(g,tint,[0,1.544,.109],[
    [-.119,4.688,3.008,.174],[-.066,4.76,3.08,.21],[.064,4.76,3.08,.21],
    [.116,4.661,2.981,.157],[.119,2.22,2.613,.189],[-.382,2.22,2.613,.189,rail],
  ],7)
  press(g,paint,c,[
    [.177,2.52,2.844,.312],[.294,2.52,2.844,.312],
    [.361,2.459,2.805,.291],[.401,2.38,2.756,.27],
    [.401,2.214,2.674,.224],[.377,2.169,2.631,.211,chamfer],
    [.375,2.142,2.61,.199,gasket],[.44,2.093,2.579,.189,rail],
    [.451,2.062,2.55,.174,chamfer],[.455,2.017,2.495,.153,chamfer],
    [.424,1.961,2.443,.139,black],[.311,1.961,2.443,.139,frame],
    [.291,1.914,2.398,.122,gasket],[.27,1.914,2.398,.122,gasket],
  ],fine?8:3)
  const leaf=metal.enamel(0x89928f)
  if(!fine){
    milled(g,black,[0,1.451,.242],2.069,2.55,.069,.192,.024)
    milled(g,leaf,[0,1.451,.278],1.839,2.369,.031,.122,.008)
  }else{
    press(g,black,c,[
      [.144,2.043,2.539,.17],[.254,2.069,2.55,.192],[.271,2.011,2.492,.148],
      [.274,.827,.504,.104,black,...pierce(c[0],c[1])],
      [.123,.812,.489,.102,rail,...pierce(c[0],c[1])],
      [.114,.854,.531,.124,black,...pierce(c[0],c[1])],
    ],7)
    press(g,leaf,c,[
      [.259,1.839,2.369,.122],[.285,1.839,2.369,.122],[.2935,1.822,2.352,.114],
      [.2935,.817,.494,.102,leaf,...pierce(c[0],c[1])],[.25,.817,.494,.102,gasket,...pierce(c[0],c[1])],
    ],8)
  }
  milled(g,frame,[0,3.109,.191],4.87,.288,.671,.091,.041)
  lightBox(g,[0,3.115,.522],1.833,.185,0xffe7c0)
  if(!fine){
    milled(g,metal.glass(),[-.144,1.754,.31],.863,.53,.053,.123,.015)
    milled(g,frame,[1.664,1.557,.287],.538,.864,.293,.052,.033)
    return
  }
  vision(g,-.144,1.754,.294)
  release(g,.646,1.08,.294)
  wallbox(g,1.667,1.547,.229)
  legend(g,label.warning,[-.134,.732,.294],.573,.142,.031)
  legend(g,label.pressure,[-.143,2.254,.294],.947,.245,.244)
  // Replaceable kick plate with countersunk heads.
  milled(g,rail,[0,.453,.307],1.738,.23,.032,.019,.006)
  for(const s of signs){
    for(let i=-2;i<=2;i++)captive(g,[.397*i,.453+.071*s,.323],.023)
    for(let j=0;j<4;j++){
      const y=.54+j*.612
      captive(g,[s*1.144,y,.401],.052)
      const x=s*1.228
      milled(g,black,[x,y,.302],.203,.214,.191,.027,.014)
      milled(g,rail,[s*1.113,y,.42],.296,.089,.048,.02,.012)
      milled(g,frame,[s*.963,y,.397],.12,.128,.113,.022,.014)
      captive(g,[s*.963,y,.453],.034)
      g.turn(rail,[s*1.238,y,.396],[[-.073,.054],[-.068,.063],[.068,.063],[.073,.054]],16,[Y,Z,X])
      g.turn(caution,[s*1.238,y,.396],[[-.018,.064],[.018,.064]],16,[Y,Z,X])
    }
    milled(g,tint,[s*1.079,1.435,.414],.053,1.6,.032,.019,.009)
    for(let k=-2;k<=2;k++)milled(g,metal.optic(0x80efdf),[s*1.079,1.415+k*.13,.437],.022,.092,.018,.009,.004,2)
  }
  milled(g,frame,[0,.128,.497],2.147,.176,.566,.058,.026)
  milled(g,metal.grit(),[0,.219,.513],2.061,.023,.49,.01,.004)
  for(let i=0;i<6;i++)milled(g,rail,[0,.229,.39+i*.066],1.97,.012,.017,.005,.003,2)
  for(let j=0;j<3;j++){
    const x=-2.14+.193*j
    const r=j===0?.061:j===1?.041:.031
    formedTube(g,j===1?metal.amber(p.stripe):rail,[
      [x,.38,.11],[x,.38,.434],[x,2.65,.434],[x,2.65,.107],
    ],r,.129)
    for(const y of [.675,1.91,2.367]){
      gland(g,[x,y,.434],Y,r)
      milled(g,black,[x,y,.324],.123,.08,.206,.028,.009)
    }
  }
  for(const y of [.313,2.764]){
    milled(g,rail,[-1.91,y,.276],.641,.312,.102,.04,.013)
    for(const s of signs)captive(g,[-1.91+.267*s,y,.327],.033)
  }
  for(const s of signs)telltale(g,[s*.989,3.119,.531],.048,true)
  legend(g,label.interlock,[1.782,2.341,.229],.575,.142,.133)
  // Enamelled backing board for the under-canopy sign.
  milled(g,rail,[1.719,2.684,.299],.807,.223,.167,.035,.019)
  legend(g,label.lift,[1.719,2.685,.383],.757,.184,.761)
}

export function crewEntrance(w:Works,p:Paint,fine:boolean){
  const g=w.g
  if(fine)w.relief={width:5.326,height:3.63,top:.91,bottom:-.236}
  lock(g,p,fine)
  // Hood is bolted to the belt rail and supported at the root.
  milled(g,metal.ceramic(p.shell),[0,3.379,.311],5.238,.29,.956,.117,.049)
  milled(g,metal.enamel(p.inset),[0,3.353,.784],4.611,.197,.081,.044,.013)
  legend(g,label.identity,[0,3.355,.825],.722,.174,.301)
  for(const s of signs){
    g.beam(rail,[s*2.081,2.807,.207],[s*2.081,3.256,.688],.115,.128,.017)
    if(fine){
      for(let i=0;i<3;i++)captive(g,[s*(1.271+i*.364),3.36,.825],.048)
      formedTube(g,metal.cord(),[[s*2.161,2.808,.186],[s*2.161,2.808,.381],[s*2.161,3.097,.55],[s*1.968,3.097,.55],[s*1.968,3.097,.401]],.014,.052,10)
    }
    w.lamp([s*.661,3.048,.816],0xffe1b3,2.31,-1.18)
  }
}

// An observer looking through the pressure glass sees a separate inner
// leaf, washdown rails, ceiling luminaire and a manual equalisation station.
// The entrance plane and both seals are sized from the same drawing.
export function inspectionGlass(w:Works){
  lens(w.g,[-.144,1.754,.303],.8,.466,.098)
}

export function vestibule(w:Works,p:Paint,detail:boolean){
  const g=w.g
  const seat=metal.satin(0x9a9a8d), liner=metal.enamel(0xb8b8a6)
  const bulkhead=metal.ceramic(p.shell)
  press(g,liner,[0,1.48,0],[
    [-.109,2.886,2.99,.187],[-.121,2.865,2.94,.171],
    [-2.919,2.865,2.94,.171],[-2.953,2.805,2.881,.152],
  ])
  milled(g,liner,[0,1.473,-2.939],2.92,2.962,.096,.143,.032)
  milled(g,frame,[0,1.387,-2.836],2.14,2.739,.153,.214,.041)
  press(g,seat,[0,1.387,-2.765],[
    [-.014,2.087,2.712,.2],[.085,2.087,2.712,.2],
    [.123,2.025,2.65,.183],[.123,1.891,2.547,.153],
    [.109,1.864,2.52,.14,gasket],[.027,1.864,2.52,.14,gasket],
  ],6)
  for(const s of signs){
    const x=.448*s
    milled(g,bulkhead,[x,1.385,-2.739],.859,2.555,.083,.113,.029)
    milled(g,frame,[x,1.788,-2.694],.569,.731,.073,.08,.018)
    milled(g,metal.glass(),[x,1.788,-2.663],.49,.652,.031,.068,.014)
    milled(g,metal.optic(0xb7cecc),[x,2.184,-2.692],.514,.031,.033,.014,.005)
    milled(g,caution,[x,.705,-2.693],.844,.08,.069,.015,.006)
    if(!detail)continue
    formedTube(g,chrome,[[1.46*s,1.15,-.414],[1.293*s,1.15,-.414],[1.293*s,1.15,-2.564],[1.46*s,1.15,-2.564]],.029,.081)
    for(let i=0;i<2;i++){
      const z=-.44-i*1.657
      for(const y of [.44,2.38])g.beam(frame,[1.436*s,y,z],[1.432*s,y,z-.58],.214,.063,.021)
      g.pipe(rail,[s*1.393,.411,z],[s*1.393,2.361,z],.048,12)
      for(const y of [.84,2.01])g.pipe(caution,[s*1.393,y-.084,z],[s*1.393,y+.084,z],.057,12)
    }
    milled(g,metal.optic(0xffcea3),[1.31*s,2.799,-1.581],.199,.181,2.372,.062,.019)
    if(s===1){
      milled(g,black,[1.186,1.74,-2.814],.342,.777,.221,.039,.011)
      milled(g,metal.optic(0x5ec1af),[1.187,1.884,-2.692],.234,.175,.06,.02,.01)
      for(const dx of [-.064,.064])telltale(g,[1.188+dx,1.61,-2.698],.038,false)
    }else{
      formedTube(g,caution,[[-1.16,2.464,-2.837],[-1.16,2.464,-2.61],[-1.16,.515,-2.61],[-1.16,.515,-2.82]],.043,.115)
    }
  }
  legend(g,label.wayOut,[0,2.423,-2.657],1.272,.264,1.38)
  milled(g,frame,[0,2.741,-2.789],1.701,.226,.501,.051,.018)
  milled(g,metal.optic(0xffe3a8),[0,2.705,-2.51],1.563,.107,.081,.049,.027)
  w.lamp([0,2.463,-1.674],0xffce99,2.24,-1.27)
}
