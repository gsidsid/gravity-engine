import { X, Y, Z, type Axes, type Coating, type Shell, type V } from '../vessel/geometry'
import { formedTube, milled, press } from '../port/metalwork'
import { sides, up, type Region } from './engineering'

type Part = { name:string, size:V, draw:(g:Shell,region:Region)=>void }
const front:Axes=[Z,X,Y]
const satin:Coating=[0x949992,.276,21], brushed:Coating=[0x5c686e,.391,21]
const tread:Coating=[0x1f262a,.735,22], hose:Coating=[0x242627,.523,22]
const warning:Coating=[0xd3872f,.412,15]
const graphite:Coating=[0x303e46,.48,21], guard:Coating=[0x39424a,.437,21]
const teal:Coating=[0x76dffd,.111,7], warm:Coating=[0xfedaa1,.193,7]
const rubber:Coating=[0x121719,.65,22], hand:Coating=[0x9a3829,.392,21]
const ink:Coating=[0xd7d0bb,.42,26], volts:Coating=[0xe1b039,.482,27], screen:Coating=[0x274344,.183,28]
const left:V=[-1,0,0]
const stock=(r:Region):Coating=>r==='ice'?[0xc0c9ce,.428,21]:r==='badlands'?[0xa85534,.426,21]:[0x637e79,.372,21]

// Socketed pan screw in a captive shoulder. The flange is a turned surface,
// the keyed centre has a dark bottom the same diameter as the hex key.
function pin(g:Shell,p:V,r:number,axes:Axes){
  g.turn(satin,p,[[0,r],[r*.21,r*.95],[r*.36,r*.764],[r*.36,r*.344]],12,axes)
  g.turn(rubber,p,[[r*.36,r*.344],[r*.33,r*.3],[r*.33,0]],6,axes)
}

// The connector cabinet faces into the clear stand. Standard electric and
// pneumatic hoses are wound at the same radius across all equipment yards.
export const powerCart:Part={
  name:'Ground power • converter case',size:[3.96,1.772,1.96],
  draw(g,r){
    const paint=stock(r)
    // Cast plinth with anchor recess, chamfered isolator and a free drainage
    // path under both the transformer case and reel.
    g.loft(brushed,[[0,1.967,.979,.219],[.069,1.967,.979,.219],[.114,1.921,.948,.231]], [0,0,0],up)
    g.loft(tread,[[.113,1.614,.638,.126],[.169,1.609,.631,.126]], [0,0,0],up)
    g.loft(graphite,[[.162,1.613,.64,.128],[.269,1.613,.64,.128],[.287,1.582,.6,.128]], [0,0,0],up)
    for(const side of sides){
      g.beam(guard,[1.451*side,.282,.393],[1.451*side,.472,.393],.118,.109,.018)
      formedTube(g,warning,[[1.736*side,.109,-.48],[1.736*side,.822,-.48],[1.736*side,.822,.471],[1.736*side,.109,.471]],.046,.113,10)
      g.beam(satin,[1.736*side,.56,-.446],[1.736*side,.56,.443],.031)
      g.beam(guard,[1.614*side,.477,.39],[1.396*side,.477,.39],.084,.089,.016)
      for(const z of [-.48,.471])g.turn(guard,[1.736*side,.113,z],[[0,.106],[.035,.106],[.09,.068],[.108,.046]],16,up)
    }
    // Split cover, recessed service doors and ventilation intake.
    milled(g,paint,[-.642,.923,-.045],1.785,1.31,1.04,.151,.046,5)
    milled(g,graphite,[-.642,1.588,-.043],1.772,.121,1.019,.047,.022,4)
    g.loft(paint,[[1.601,.934,.581,.151],[1.68,.934,.582,.151],[1.756,.849,.53,.181]],
      [-.642,0,-.035],up)
    milled(g,guard,[-.641,.934,.472],1.694,1.166,.19,.119,.027,4)
    milled(g,rubber,[-.632,.926,.57],1.62,1.103,.036,.087,.011,4)
    for(const [x,w] of [[-1.083,.658],[-.281,.881]])
      milled(g,paint,[x,.922,.617],w,1.037,.089,.064,.017,4)
    milled(g,graphite,[-1.083,.91,.666],.562,.934,.071,.043,.018,3)
    milled(g,rubber,[-1.083,1.072,.699],.465,.338,.048,.025,.011,4)
    milled(g,screen,[-1.083,1.072,.726],.404,.281,.021,.021,.007)
    milled(g,ink,[-.274,1.222,.661],.733,.232,.021,.017,.006)
    milled(g,rubber,[-.283,.626,.661],.725,.268,.016,.016,.005)
    for(let i=0;i<7;i++)g.box(brushed,[-.283,.526+.034*i,.682],[.668,.013,.045],.005)
    for(const s of sides){
      // Each yoke seats outside its reel flange.
      const z=s*.421
      g.loft(graphite,[[.281,.592,.067,.031],[.371,.599,.074,.033],[1.03,.191,.071,.03],[1.126,.087,.07,.019]], [.919,0,z],up)
      g.turn(satin,[.919,.891,z],[[0,.156],[.087,.156],[.115,.126],[.115,0]],22,[s>0?Z:[0,0,-1],s>0?X:left,Y])
      const a:Axes=[s>0?Z:[0,0,-1],s>0?X:left,Y]
      g.turn(paint,[.919,.891,0],[[.304,0],[.304,.495],[.311,.531],[.344,.531],[.36,.507],[.36,0]],40,a)
      g.turn(satin,[.919,.891,0],[[.313,.532],[.34,.532],[.362,.509],[.362,.489]],40,a)
    }
    g.turn(hose,[.919,.891,0],[[-.313,.439],[.314,.439]],36,front)
    for(let k=-4;k<=4;k++){
      const z=k*.067
      g.turn(hose,[.919,.891,z],[[-.033,.43],[-.022,.461],[0,.471],[.022,.461],[.033,.43]],40,front)
    }
  }
}

export const powerDetail:Part={
  name:'Ground power • lock and feeder',size:powerCart.size,
  draw(g){
    // Armoured flexible cable. One end comes over the reel, the other
    // enters a bayonet socket. Deliberately leave the rail free to grab.
    formedTube(g,hose,[[1.29,1.135,.202],[1.436,1.016,.214],[1.467,.699,.306],[1.41,.418,.632],
      [1.194,.352,.797],[.715,.349,.823],[.312,.396,.818],[.197,.619,.799],[.109,.884,.795],
      [-.107,.893,.794],[-.107,.893,.661]],.037,.093,18)
    for(const x of [-.499,-.107]){
      const a:V=[x,.893,.659]
      g.turn(brushed,a,[[0,.136],[.044,.136],[.054,.119],[.061,.084],[.061,0]],24,front)
      g.turn(tread,a,[[.046,.098],[.075,.101],[.095,.09],[.095,0]],28,front)
      g.turn(x<-.3?warning:satin,a,[[.061,.105],[.079,.105],[.086,.099],[.086,.051]],24,front)
      for(let i=0;i<6;i++){
        const phi=i*Math.PI/3
        pin(g,[x+.116*Math.cos(phi),.893+.116*Math.sin(phi),.703],.011,front)
      }
    }
    milled(g,volts,[-1.079,.601,.704],.346,.163,.018,.014,.004)
    for(let i=0;i<4;i++){
      const x=-1.242+.103*i
      const p:V=[x,.802,.702]
      g.turn(satin,p,[[0,.039],[.018,.039],[.021,.032],[.021,0]],16,front)
      g.turn([teal,guard,warm,hand][i],p,[[.019,.028],[.031,.028],[.037,.021],[.037,0]],16,front)
    }
    for(const x of [-1.293,-.873])for(const y of [.494,1.327])pin(g,[x,y,.702],.016,front)
    for(const x of [-1.409,.117]){
      for(const y of [.652,1.21]){
        g.turn(satin,[x,y,.614],[[-.091,.032],[.091,.032],[.091,0]],14,up)
        g.turn(graphite,[x,y,.614],[[-.04,.037],[.04,.037]],16,up)
      }
    }
    for(let i=0;i<7;i++){
      const t=i*Math.PI/3.5
      pin(g,[.919+.105*Math.cos(t),.891+.105*Math.sin(t),.536],.017,front)
    }
    for(const x of [-1.736,1.736]){
      for(const z of [-.48,.471])for(const sign of sides)pin(g,[x+.082*sign,.148,z],.017,up)
    }
    // Folded work light recessed into the weather overhang.
    milled(g,guard,[-.641,1.51,.566],.897,.078,.113,.023,.008)
    milled(g,warm,[-.641,1.497,.625],.815,.038,.024,.011,.004)
  }
}

// Each lens comes with its own tie-down trough, cast holder, drain and seal.
// 89 mm high, outside the touchdown markings. Repeat cassettes along the
// approach sides with room for the wheeled access line between the pair.
export const guideLight:Part={
  name:'Ship stand • edge guide',size:[2.68,.112,.62],
  draw(g,r){
    const insert=r==='ice'?warm:teal
    g.loft(tread,[[0,1.337,.303,.077],[.018,1.337,.303,.077],[.029,1.297,.281,.064]], [0,0,0],up)
    g.loft(satin,[[.028,1.284,.268,.058],[.06,1.241,.237,.064],[.063,1.205,.232,.073]], [0,0,0],up)
    g.loft(graphite,[[.062,1.111,.189,.048],[.076,1.088,.177,.046]], [0,0,0],up)
    for(const s of sides){
      g.box(guard,[.557*s,.081,0],[.941,.017,.286],.008)
      g.box(insert,[.557*s,.089,0],[.921,.015,.144],.007)
    }
  }
}
export const guideDetail:Part={
  name:'Ship stand • grilles and flutes',size:guideLight.size,
  draw(g){
    for(const s of sides){
      for(const x of [-1.162,1.162])pin(g,[x,.064,s*.114],.031,up)
      for(let i=0;i<13;i++){
        g.box(brushed,[(.125+i*.0714)*s,.094,0],[.011,.028,.243],.003)
      }
      for(const z of [-.122,.122])g.box(satin,[.555*s,.092,z],[.978,.029,.034],.006)
    }
    press(g,brushed,[0,.078,.163],[[0,.122,.046,.009],[.016,.118,.045,.009],[.02,.104,.037,.009]],3,true)
  }
}
