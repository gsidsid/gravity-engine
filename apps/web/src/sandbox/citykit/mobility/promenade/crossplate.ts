import type { Works } from '../../../port/kit'
import { metal } from '../../../port/metalwork'
import type { Section } from '../../../urban/viaducts/sections'
import { X, Y, Z, type Coating, type V } from '../../../vessel/geometry'
import { divider, promenade, rail } from '../passage'
import { amber, bone, dark, rubber, steel, zinc, oxide, old } from './work'

const sides = [-1, 1]
const pad = metal.grit(0x62676a)
const stud = metal.tactile(0xd5b46b)
const notch = metal.elastic(0x313537)
const graphite = metal.carbon(0x4a5155)
const brass = metal.satin(0x917149)
const stainless = metal.satin(0x83888b)
const screen = metal.grate(0x565a57)
const width = .278
const rise = .0043

// The abutment is a metre-space frame, independent of the length and
// skew of the bridge. The plate rises 4.3 mm in 42 mm at *both* ends.
// The only soft surface runs between the two clamping bars. Keep the
// knife edges on the original plane, even at the pitch of an uphill gate.
export function crossplate(g: Works, s: Section, detail: boolean) {
  const t=g.g, ice=s.theme==='ice', dry=s.theme==='badlands'
  const wear = ice ? stainless : dry ? old : s.frame
  const foot = dry ? metal.grit(0x776957) : ice ? pad : metal.grit(0x656860)
  const drain = dry ? metal.grate(0x645c4f) : screen
  for(const d of sides) {
    const p=(x:number,y:number,z:number):V=>[x*d,y,z]
    const strip=(l:number,r:number,z:number,w:number,lo:number,hi:number,m:Coating)=>
      t.face([p(l,lo,z),p(r,lo,z),p(r,hi,w),p(l,hi,w)],m,Y)
    function saddles(l:number,r:number,m:Coating,soft:Coating=notch){
      strip(l,r,0,.042,0,rise,m)
      strip(l,r,.042,.109,rise,rise,m)
      strip(l,r,.109,.122,rise,.0029,m)
      strip(l,r,.122,.156,.0029,.0029,soft)
      strip(l,r,.156,.169,.0029,rise,m)
      strip(l,r,.169,.236,rise,rise,m)
      strip(l,r,.236,width,rise,0,m)
    }
    if(!detail){
      // The two ramp planes, crest and tactile way stay on the same
      // seats when a high-detail end becomes resident.
      saddles(0,divider,wear)
      saddles(promenade,7.183,foot)
      saddles(7.183,7.415,stud,stud)
      saddles(7.415,rail,foot)
      continue
    }
    // Lane paint and the raised guide pattern resume on the opposite
    // leaf. These are tessellated inserts. No painted overlays.
    saddles(0,.065,wear)
    saddles(.065,.2,amber)
    saddles(.2,5.78,wear)
    saddles(5.78,5.922,bone)
    saddles(5.922,5.957,s.frame)
    saddles(5.957,divider,drain)
    saddles(promenade,6.784,s.frame)
    saddles(6.784,6.946,drain)
    saddles(6.946,6.992,zinc)
    saddles(6.992,7.183,foot)
    saddles(7.183,7.415,stud,stud)
    saddles(7.415,7.444,zinc)
    saddles(7.444,8.004,foot)
    saddles(8.004,8.018,notch)
    saddles(8.018,8.578,foot)
    saddles(8.578,8.674,zinc)
    saddles(8.674,8.857,drain)
    saddles(8.857,rail,s.frame)
    // Non-slip strips are replaceable in two halves. The exposed ends
    // are held with low countersunk heads outside the tactile channel.
    for(const z of [.075,.203]) {
      for(const x of [7.067,7.49,7.953,8.069,8.53]) {
        t.pipe(dark,p(x,.0031,z),p(x,.00487,z),.022,8,.02)
        t.pipe(ice ? steel : dry ? brass : zinc,p(x,.00444,z),p(x,.00553,z),.0143,6)
      }
      for(const x of [.424,1.014,2.364,3.754,4.839,5.617])
        t.pipe(graphite,p(x,.00347,z),p(x,.00527,z),.026,8,.023)
    }
  }
}

// These are end fittings on the real abutment, not the long stretchable
// rail. Their pads seat in the closed returns of crashWall and parapet.
// No cover extends the concrete divider toward the travelling public.
export function guardEnds(g: Works, s: Section, detail: boolean) {
  const t=g.g, ice=s.theme==='ice', dry=s.theme==='badlands'
  const guard=(promenade+divider)*.5
  const end = ice ? stainless : dry ? oxide : s.trim
  for (const d of sides) {
    const p=(x:number,y:number,z:number):V=>[d*x,y,z]
    const bar=(m:Coating,x:number,y:number,z:number,a:number,b:number,c:number)=>
      t.box(m,p(x,y,z),[a,b,c])
    // The buffer transfers the load into both upper and lower rails.
    // Each end can be replaced without lifting a road or deck panel.
    bar(dark,guard,.529,-.019,.26,.828,.074)
    bar(s.frame,guard,.13,-.037,.432,.154,.098)
    bar(end,guard,.937,-.023,.335,.13,.084)
    if(!detail){
      bar(ice ? amber : bone,guard,.674,-.058,.162,.1,.022)
      continue
    }
    const x=guard
    // A short crumple cartridge between a cast toe and a riveted keeper.
    // The folded shoulder leaves a black gasket visible on both edges.
    t.loft(ice ? s.skin : dry ? old : zinc,[
      [-.091,.088,.264,0],[-.071,.11,.286,0],[-.049,.11,.286,0],
    ],p(x,.532,0),[Z,X,Y])
    const pin=(u:number,y:number,z:number,r:number)=>{
      t.pipe(graphite,p(u,y,z+.004),p(u,y,z-.0045),r,8)
      t.pipe(steel,p(u,y,z-.002),p(u,y,z-.0115),r*.698,6)
    }
    for(const hand of sides) {
      const u=x+.146*hand
      pin(u,.119,-.086,.028)
      pin(x+.121*hand,.934,-.065,.024)
      bar(dry ? brass : stainless,x+.118*hand,.518,-.052,.027,.433,.048)
    }
    // Flush return on the toe and a keyed fuse channel behind the head.
    bar(stainless,x,.093,-.088,.203,.039,.024)
    bar(rubber,x,.149,-.084,.144,.032,.027)
    bar(rubber,x,.935,-.061,.164,.074,.049)
    bar(dry ? amber : bone,x,.936,-.082,.139,.046,.021)
    for(const h of [.292,.773])pin(x,h,-.091,.016)
    bar(graphite,x,.531,-.09,.15,.375,.029)
    if (ice) {
      // Sealed stepped cheeks shed packed snow below the reflector.
      bar(oxide,x,.501,-.103,.126,.274,.021)
      for(const h of [.457,.587]) {
        bar(bone,x,h,-.113,.118,.044,.017)
        bar(zinc,x,h+.034,-.114,.141,.018,.023)
      }
    } else if(dry) {
      // Replaceable grit comb below a single inset warning panel.
      bar(amber,x,.637,-.104,.128,.083,.019)
      for(const h of [.398,.445,.492,.539])bar(old,x,h,-.106,.135,.023,.026)
    } else {
      for(const h of [.464,.6]) {
        bar(s.trim,x,h,-.105,.127,.109,.019)
        bar(bone,x,h,-.112,.085,.068,.021)
      }
    }

    // Outer post: keep the illuminated lens and telltale untouched.
    // A low removable heel covers the drain cleanout directly below it.
    const u=s.w-.387
    bar(s.frame,u,.131,-.016,.51,.158,.064)
    bar(ice ? zinc : s.skin,u,.514,-.015,.395,.399,.06)
    bar(rubber,u,.508,-.046,.324,.319,.023)
    bar(ice ? stainless : dry ? old : s.frame,u,.518,-.061,.299,.275,.026)
    for(const h of [.47,.541])bar(ice ? dark : zinc,u,h,-.076,.161,.03,.026)
    for(const side of sides) {
      pin(u+.173*side,.13,-.048,.026)
      for(const h of [.415,.621])pin(u+.12*side,h,-.074,.018)
    }
  }
}
