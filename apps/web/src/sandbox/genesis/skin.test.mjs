import test from 'node:test'
import assert from 'node:assert/strict'
import * as s from './skin.ts'
import * as rocks from './rocks.ts'
import { worlds } from './testworlds.ts'

const earth = { pressure_pa: 101325, oxygen: 1, liquid_m_y: 0.9, dust: 0.05, dust_tone: [0.36, 0.28, 0.19], life: 1, bare_ky: 8, flakes: 0.5 }
const desert = { ...earth, liquid_m_y: 0.12, dust: 0.4, dust_tone: [0.46, 0.30, 0.18], life: 0.35, bare_ky: 20, flakes: 0.45 }
const mars = { pressure_pa: 610, oxygen: 0.5, liquid_m_y: 0, dust: 0.9, dust_tone: [0.40, 0.19, 0.075], life: 0, bare_ky: 2e5, flakes: 0.35 }
const moon = { pressure_pa: 0, oxygen: 0, liquid_m_y: 0, dust: 0, dust_tone: [0.11, 0.105, 0.095], life: 0, bare_ky: 4e3, flakes: 0.2 }
const titan = { pressure_pa: 146700, oxygen: 0, liquid_m_y: 0.2, dust: 0.6, dust_tone: [0.27, 0.14, 0.045], life: 0, bare_ky: 100, flakes: 0.15 }
const { plain, known } = s
const mineral = (share, tone, iron, hard, shine) => ({ share, tone, iron, hard, shine })
const lava = { ...plain, minerals: [mineral(0.12, [0.2, 0.2, 0.19], 0.05, 0.6, 0.6), mineral(0.4, [0.085, 0.082, 0.082], 0.35, 0.55, 0.3), mineral(0.38, [0.055, 0.052, 0.053], 0.45, 0.5, 0.3), mineral(0.1, [0.09, 0.1, 0.035], 0.7, 0.2, 0.7)], grain_m: 0.0012, gas: 0.25, gas_m: 0.012, layer_m: 0.03, layers: 0.25, veins: 0.1 }
const list = [
  [known.granite, earth], [known.gneiss, earth], [known.limestone, earth], [known.sandstone, desert], [known.shale, earth],
  [known.basalt, earth], [lava, mars], [known.anorthosite, moon], [known['water ice'], titan], [known.chondrite, moon],
]
const point = (i) => {
  const u = (n) => s.draw(i + 900, n)
  const n = [u(4) - 0.5, u(5) - 0.3, u(6) - 0.5], l = 1 / Math.max(Math.sqrt(n[0] * n[0] + n[1] * n[1] + n[2] * n[2]), 1e-12)
  return { p: [u(1) * 40 - 20, u(2) * 40 - 20, u(3) * 40 - 20], bed: u(7) * 30, n: n.map((x) => x * l), open: u(8), drop: u(9) * 6, edge: u(10), age: u(15), wet: u(11), dust_m: u(12) * 0.01, coarse: 0.08 + u(13), fine: 0.0001 + 0.02 * u(14) * u(14) * u(14) }
}
const at = (key, [make, air], place) => {
  const w = s.weather(air, make), f = s.form(key, make, w, place)
  return { f, ...s.paint(key, make, w, place, f) }
}
// Height, colour and roughness, from: rock_skin check 40
const expected = [
  [-0.012318116184955253, 0.30926957251266374, 0.28979847600617104, 0.26338925635415655, 0.7338957743829161],
  [-0.018620387450956868, 0.2906763117957324, 0.27734082108828156, 0.26023844506166804, 0.8999198171229252],
  [-0.0044053353981481115, 0.20440546759656547, 0.15257906894912285, 0.09907659262574539, 0.030000000000000027],
  [-0.022870578595390975, 0.43555106412697303, 0.2917396295961875, 0.189320154511173, 0.8946009983735049],
  [0.005525296705908804, 0.14896025829474976, 0.14293885680905272, 0.1423261312829618, 0.8884370015284949],
  [0.003983699961402811, 0.06276821521042603, 0.060619979239558155, 0.05692252381733316, 0.7821401416715592],
  [-0.0015737712646342835, 0.09255395402427748, 0.07456537998593077, 0.06187452855662196, 0.3421944525844648],
  [-0.005196407666257765, 0.30093815960932097, 0.2931049256178221, 0.2774861160965575, 0.426572232267164],
  [-0.0024437295979389145, 0.21188705397662025, 0.17814260819606575, 0.14079945063893626, 0.7674427417568832],
  [-0.0037256598785964865, 0.059200415180357555, 0.05611051939258883, 0.053194745660948076, 0.9],
  [-0.008727240060127928, 0.36461824163372025, 0.2850441459436795, 0.1963327983161336, 1],
  [0.005714689143304091, 0.24044375441517438, 0.18691715758573196, 0.12781560311748838, 0.987001099894285],
  [-0.005152942272044385, 0.45856579771119343, 0.4387137669840079, 0.3935716257312744, 0.861007928313162],
  [0.0037817993271179766, 0.34061831300540185, 0.2488462324733601, 0.17398053081820117, 0.7706135367436916],
  [-0.006593497149712359, 0.1366103933775265, 0.13373485006326757, 0.13325764388468297, 0.8993027435759662],
  [-0.0028956883154997257, 0.08129366480548825, 0.05886326280595689, 0.043971554914705696, 0.5360824702758433],
  [-0.017204904545400978, 0.07124511130865212, 0.06868655971337091, 0.06371267687543869, 0.7891173775992905],
  [-0.003172611261889273, 0.23536756379202237, 0.22916987400031186, 0.2164174805127102, 0.848705171172858],
  [-0.0037117491022222236, 0.07693950278689395, 0.06489263688142198, 0.054904984251260745, 0.8163434848650353],
  [-0.003336671543450519, 0.06574675624830675, 0.06232011655251457, 0.05908819514514382, 0.9],
  [0.003439441496720618, 0.039931882319687, 0.03631371443190361, 0.033484623306098506, 0.681411240280905],
  [-0.02564532882490902, 0.3052909006333583, 0.23720762452408076, 0.1620697793336302, 1],
  [0.006977162407689554, 0.2074734439018603, 0.16043638061505042, 0.10982371956498799, 0.15202719548456128],
  [0.003413598749061224, 0.36583615554528387, 0.23398861671287022, 0.1392342386478324, 1],
  [-0.0016613588395391037, 0.08146980490884471, 0.06434977838125737, 0.05699769268098976, 0.7884093638798995],
  [0.006089998863061619, 0.05478828815391143, 0.05354604832021647, 0.05035854510007139, 0.8101778031953003],
  [0.003808456714424157, 0.03930320748820867, 0.03657263978640129, 0.03237424459326827, 0.49092363497523495],
  [-0.009186652102611763, 0.10503516216854689, 0.10052814850153581, 0.09148211105949501, 1],
  [0.009643242628610172, 0.12633925621655373, 0.06221053403372519, 0.021638264038674717, 0.405],
  [0.00652449767622869, 0.09965853428376596, 0.09458291960058912, 0.08972926194726864, 0.9],
  [-0.005040638006589617, 0.11682973527281063, 0.10242896788581164, 0.09000477510114549, 0.39],
  [0.011654355028223842, 0.3438086025889767, 0.3251351179030505, 0.3011720942805318, 0.8704565879434066],
  [-0.006067072903363061, 0.3353454797666031, 0.3162111440750052, 0.2791417744815487, 0.8361655426823424],
  [-0.0005278646671718048, 0.3976660978031797, 0.28159650539329856, 0.1924564244419101, 0.541248620851827],
  [-0.009397543395209686, 0.1752481884838951, 0.13078376841456962, 0.0851002468284598, 0.030000000000000027],
  [0.0015293074532930755, 0.0661559945414818, 0.05570175576980244, 0.04602881517473347, 0.7973329413332197],
  [-0.002837625239817998, 0.05904165731023385, 0.038926864349195366, 0.026983693129840843, 0.4016663863328413],
  [0.00449339777918813, 0.2663941080324212, 0.25913597260228993, 0.24399127017539504, 0.6475763400473074],
  [0.0084240222517881, 0.36994824691195666, 0.33179071860360854, 0.27143760179084386, 0.6265306496484868],
  [-0.010487449679954165, 0.0568998634744486, 0.054052131558952, 0.051204687932063196, 0.8289643241167068],
]
test('gives the same bits as the Rust formulas', () => {
  expected.forEach((row, i) => {
    const { f, tone, rough } = at(i, list[i % 10], point(i))
    assert.deepEqual([f.h, ...tone, rough], row, `point ${i}`)
  })
})
test('does not depend on the order of asking', () => {
  const one = Array.from({ length: 60 }, (_, i) => at(5, list[i % 10], point(i)))
  const two = Array.from({ length: 60 }, (_, i) => at(5, list[(59 - i) % 10], point(59 - i))).reverse()
  assert.deepEqual(one, two)
})
test('stays within what rock can be, in any air', () => {
  for (let i = 0; i < 3000; i++) {
    const { f, tone, rough } = at(i % 7, [list[i % 10][0], list[(i * 7 + (i % 3)) % 10][1]], point(i))
    assert.ok(Math.abs(f.h) < 0.12, `height ${f.h}`)
    for (const v of tone) assert.ok(v >= 0.004 && v < 0.95, `tone ${tone}`)
    assert.ok(rough >= 0 && rough <= 1)
  }
})
test('no life, no lichen; no air, no rust; liquid that never comes leaves no mark', () => {
  for (let i = 0; i < 400; i++) assert.equal(at(3, [known.granite, mars], point(i)).f.lichen.patch, 0)
  const w = s.weather(moon, known.basalt)
  assert.deepEqual([w.rust, w.rind, w.seep, w.coat, w.film], [0, 0, 0, 0, 0])
  assert.ok(w.space > 0.5)
  assert.equal(s.weather(mars, known.basalt).seep, 0)
})
test('detail finer than a pixel fades to the mean and never pops', () => {
  for (let i = 0; i < 60; i++) {
    const p = { ...point(i), coarse: 0.3 }
    let last = at(1, list[i % 10], { ...p, fine: 0.0002 })
    for (let fine = 0.0002; fine < 0.4; fine *= 1.004) {
      const next = at(1, list[i % 10], { ...p, fine })
      assert.ok(Math.abs(next.f.h - last.f.h) < 0.004, `height jumps at ${fine}`)
      for (let c = 0; c < 3; c++) assert.ok(Math.abs(next.tone[c] - last.tone[c]) < 0.05, `colour jumps at ${fine} by ${next.tone[c] - last.tone[c]} for ${i}`)
      last = next
    }
  }
})
test('every rock and world of the generator has a skin', () => {
  for (const rock of Object.values(rocks)) {
    const m = s.make(rock)
    assert.ok(Math.abs(m.minerals.reduce((a, b) => a + b.share, 0) - 1) < 1e-9, rock.name)
    for (const [name, world] of Object.entries(worlds)) {
      const air = s.surroundings(world), w = s.weather(air, m)
      for (const [k, v] of Object.entries(w)) if (typeof v === 'number') assert.ok(v >= 0 && v <= 1, `${name} ${rock.name} ${k} ${v}`)
      const { tone } = at(2, [m, air], point(4))
      assert.ok(tone.every(Number.isFinite))
    }
  }
})
test('a loose stone keeps its place inside the rock', () => {
  assert.deepEqual(s.piece(7), [219, 800, 1018]) // from: rock_skin check
  const n = [0.2, -0.7, 0.4], l = 1 / Math.max(Math.sqrt(n[0] * n[0] + n[1] * n[1] + n[2] * n[2]), 1e-12)
  assert.equal(s.bare(7, n.map((x) => x * l)), 0.8488910805440213)
  const age = (age) => at(1, [known.basalt, earth], { ...point(3), age })
  assert.equal(age(0).f.old, 0)
  assert.ok(age(1).f.old > 0)
  assert.equal(age(0).f.lichen.patch, 0)
})
