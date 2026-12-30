import { type V, X, Y, Z } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { type Mast, edge, mill, oxide, salt, steel } from './mastShop'

const brine=metal.ceramic(0xc5cbc5),marine=metal.enamel(0x426366)
const slate=metal.carbon(0x212b31),reed=metal.turned(0xa69b77)
const casting=metal.satin(0x595547),copper=metal.turned(0x9a6446)
const tie=metal.satin(0x89786a),tar=metal.elastic(0x161a1a)
const both=[-1,1] as const

// The clamp carries both arms of the same existing light. The isolate,
// gland or inspection cover is reachable on its own side of the road.
export function clamp(a:Mast){
  if(a.dry)separator(a)
  else if(a.ice)manifold(a)
  else saddle(a)
}

function side(h:number,s:number){
  return (x:number,drop:number,v:number):V=>[s*x,h-drop,s*v]
}

// Range. Leave an open slot between the two shoes. They hold the arm
// at the broad end and taper back to the actual centres of the posts.
// The line disconnect slides out under the eave, clear of the bearing.
function saddle(a:Mast){
  const {t,h,p,lod,near}=a
  t.box(steel,[0,h-.273,0],[2.192,.487,2.347],lod?.064:0)
  for(const s of both){
    const q=side(h,s),at:V=[s*.687,h,0]
    if(!lod){
      t.loft(p.frame,[[-2.31,.253,.251,0],[-.449,.314,1.107,0]],at,[Y,X,Z])
      continue
    }
    t.loft(p.frame,[
      [-2.336,.254,.319,.036],[-1.927,.263,.563,.044],
      [-1.279,.297,1.071,.061],[-.417,.318,1.067,.069],
    ],at,[Y,X,Z])
    // Separate coaming, compressible weather seal and uplift catch.
    t.box(mill,q(1.037,1.067,-.417),[.252,1.042,.847],.055)
    t.box(marine,q(1.187,1.081,-.413),[.127,.955,.762],.036)
    t.box(steel,q(1.204,.571,-.419),[.508,.103,.994])
    t.box(slate,q(1.417,.632,-.419),[.073,.083,.977])
    t.box(a.band,q(1.252,1.329,-.687),[.047,.238,.136])
    const pin=(x:number)=>q(x,1.047,.537)
    t.pipe(slate,pin(.911),pin(1.202),.283,near?14:8)
    t.pipe(steel,pin(1.173),pin(1.281),.203,near?12:8)
    if(!near)continue
    // Steel spindle and a removable key. The gland sits under the
    // spindle so cable and runoff do not share the isolator entrance.
    t.pipe(tar,pin(1.26),pin(1.308),.117,10)
    t.pipe(reed,pin(1.287),pin(1.345),.077,6)
    t.box(steel,q(1.251,1.054,-.123),[.058,.623,.076])
    t.box(slate,q(1.272,.951,-.554),[.067,.287,.21],.011)
    t.pipe(edge,q(1.293,.894,-.554),q(1.337,.894,-.554),.057,8)
    t.box(mill,q(1.345,1.008,-.554),[.061,.26,.067])
    for(const d of [.756,1.426])
      t.box(edge,q(1.252,d,-.116),[.083,.102,.129],.013)
    t.pipe(tar,q(1.102,1.508,-.287),q(1.102,1.724,-.287),.099,9)
    t.pipe(steel,q(1.102,1.677,-.287),q(1.102,1.777,-.287),.082,6)
    t.beam(mill,q(1.102,1.744,-.287),q(.844,2.07,-.213),.102,.104)
    for(const z of [-.365,.365])
      t.pipe(edge,q(.889,1.971,z),q(.996,1.971,z),.054,6)
  }
}

// Frost. The heater and return run through the sealed neck. Overlapping
// skirts shelter the ceramic inlet from ice shedding off the crosshead.
// A depressed black throat sits immediately above a removable drip tray.
function manifold(a:Mast){
  const {t,h,p,lod,near}=a
  const centre:V=[0,h,0]
  if(!lod){
    t.loft(salt,[[-2.541,.858,.384,0],[-1.266,1.267,1.105,0],[-.082,1.369,1.271,0]],centre,[Y,X,Z])
    t.box(p.frame,[0,h-1.181,0],[2.863,.214,2.216])
    return
  }
  t.loft(mill,[
    [-2.622,.874,.426,.094],[-2.156,.984,.484,.104],
    [-1.361,1.213,1.098,.127],[-.32,1.238,1.116,.138],
  ],centre,[Y,X,Z])
  t.loft(salt,[
    [-1.157,1.328,1.159,.127],[-.618,1.405,1.248,.137],
    [-.143,1.366,1.232,.142],[-.029,1.232,1.181,.113],
  ],centre,[Y,X,Z])
  t.loft(p.frame,[[-2.499,.968,.466,.099],[-2.31,1.017,.505,.096]],centre,[Y,X,Z])
  for(const s of both){
    const q=side(h,s)
    t.box(slate,q(1.313,1.161,0),[.193,.294,1.965],.052)
    t.box(brine,q(1.422,.703,0),[.134,.642,1.634],.061)
    t.box(oxide,q(1.424,1.013,0),[.185,.107,1.692])
    t.loft(brine,[[-1.914,.088,.569,.044,1.131],[-1.33,.108,.871,.051,1.231]],centre,[Y,[s,0,0],Z])
    t.box(steel,q(1.403,1.298,0),[.218,.064,1.873])
    if(!near)continue
    t.box(tar,q(1.406,1.169,0),[.043,.147,1.617])
    for(const d of [-.584,-.227,.227,.584]){
      t.box(steel,q(1.419,1.179,d),[.058,.159,.04])
    }
    for(const d of [-.611,.611]){
      t.box(mill,q(1.499,.768,d),[.077,.611,.083],.012)
      t.pipe(edge,q(1.513,.754,d),q(1.562,.754,d),.054,6)
      t.box(p.trim,q(1.525,.944,d),[.067,.103,.108])
    }
    // Two captive defrost probes enter the return on the underside.
    for(const d of [-.239,.239]){
      t.pipe(tar,q(1.053,1.922,d),q(1.053,2.096,d),.114,10)
      t.pipe(copper,q(1.053,2.048,d),q(1.053,2.161,d),.081,8)
      t.pipe(slate,q(1.053,2.128,d),q(.869,2.344,d),.041,8)
    }
    t.box(tar,q(.962,2.419,0),[.083,.076,.717])
  }
}

// Copper. The upper chord closes onto a short welded box girder.
// The two under-slung filter pots hang clear of the web, each clamped
// to its own mounting strap. Keep the space between the gussets open.
function separator(a:Mast){
  const {t,h,p,lod,near}=a
  const centre:V=[0,h,0]
  if(!lod){
    // Retain the distinctive pair of hanging pots in the distant view.
    t.loft(casting,[[-1.714,1.064,.881,0],[-.078,.823,1.143,0]],centre,[Y,X,Z])
    for(const s of both)t.box(copper,side(h,s)(1.132,1.713,-.327),[.482,1.397,.469])
    return
  }
  t.box(casting,[0,h-1.268,0],[2.217,.589,2.045],.084)
  t.box(oxide,[0,h-.279,0],[1.645,.466,2.297],.097)
  for(const s of both){
    const q=side(h,s),post=(v:number):V=>q(1.197,v,-.327)
    t.loft(p.frame,[
      [-1.911,.152,.342,.048,.817],[-1.143,.202,.908,.063,.793],
      [-.318,.179,.667,.056,.584],
    ],centre,[Y,[s,0,0],Z])
    t.box(oxide,q(1.091,1.463,-.313),[.181,1.184,.656])
    t.box(mill,q(1.236,1.044,-.329),[.413,.263,.641])
    t.pipe(copper,post(1.107),post(2.24),.243,near?12:8)
    t.box(tie,q(1.288,1.753,-.327),[.365,.101,.552])
    // Keep the cylindrical crimp outside the bowl's full radius through
    // the axial overlap. Only reduce to the drain after clearing the end.
    t.turn(slate,post(2.203),[[0,0],[0,.273],[.063,.273],[.238,.118],[.238,0]],
      near?10:8,[[0,-1,0],X,Z])
    if(!near)continue
    t.pipe(reed,post(2.398),post(2.523),.087,6)
    t.box(tie,q(1.268,.878,-.315),[.278,.167,.526])
    // A short offset rigid supply from the chord to the flange,
    // without crossing the vertical travel of the filter bowl.
    t.pipe(slate,q(1.202,.968,-.33),q(1.202,.656,-.33),.103,8)
    t.pipe(copper,q(1.208,.756,-.33),q(.637,.362,-.33),.069,8)
    t.box(mill,q(1.125,1.272,.686),[.118,.411,.281])
    for(const d of [1.149,1.385])
      t.pipe(reed,q(1.155,d,.686),q(1.232,d,.686),.061,6)
    t.pipe(steel,q(1.435,1.748,-.301),q(1.519,1.748,-.301),.054,6)
  }
}
