//! City-scale right of way. Control points specify the centre and the two
//! catchments of each trunk in kilometres. A sheltered industrial shelf, the
//! upriver passenger terminus and a narrow pass have different land demands.
//! The actual survey can move a route laterally to avoid spurs and water.
use super::{Plan, Point, Reach, Rect, Stream, Survey, Theme, frame, ramp};

type Stop = [i16; 4];
type Line = &'static [Stop];

// Alpine occupies two banks of a single valley. Every service branch
// shares a named stop with its parent. The northern approach follows
// the foot of the escarpment. Leave the ridges beyond the passes open.
#[rustfmt::skip]
const ALPINE: &[Line] = &[
    &[[-40,6,1,1],[-32,3,2,2],[-25,-1,4,5],[-17,1,8,7],[-10,3,9,8],[3,5,10,8],
      [13,2,8,8],[22,-3,5,5],[30,-4,3,2],[36,-9,1,1]],
    &[[-25,-1,3,4],[-20,-8,4,4],[-12,-13,5,6],[-3,-15,5,7],[7,-13,6,6],
      [14,-10,5,6],[22,-3,4,4]],
    &[[-17,1,5,6],[-16,9,5,5],[-8,14,7,5],[1,15,7,4],[9,13,6,5],[16,10,5,4],[22,-3,4,4]],
    &[[-20,-8,3,3],[-27,-13,3,2],[-32,-21,1,2],[-27,-25,1,1]],
    &[[7,-13,4,3],[11,-21,3,3],[16,-24,2,3],[24,-21,1,2]],
    &[[-8,14,4,3],[-4,22,3,2],[-11,25,1,2]],
    &[[16,10,4,4],[23,13,4,3],[29,9,2,3],[30,-4,2,2]],
];

// The ice-free shelf is long and narrow. Two inhabited harbour banks
// share a supply neck. South of the ice tongue one street doubles back
// along the coast, with fishing settlements on sheltered side channels.
#[rustfmt::skip]
const ICE: &[Line] = &[
    &[[-8,-51,1,1],[-12,-43,2,3],[-10,-35,3,5],[-15,-27,4,6],[-12,-17,6,8],
      [-9,-6,8,10],[-8,6,9,10],[-4,16,7,9],[-5,25,6,6],[-9,32,4,4],[1,40,3,3],[5,49,1,2]],
    &[[-10,-35,3,4],[-2,-31,4,3],[3,-21,6,5],[9,-12,8,7],[10,-2,7,8],
      [7,9,8,9],[10,18,7,5],[9,26,4,6],[1,32,4,5],[-5,25,4,5]],
    &[[3,-21,4,4],[12,-24,5,3],[21,-21,4,4],[22,-12,4,5],[16,-7,5,4],[10,-2,5,5]],
    &[[10,-2,6,6],[19,4,5,4],[22,13,4,4],[16,20,3,4],[10,18,4,5]],
    &[[-15,-27,3,4],[-22,-20,4,4],[-25,-11,3,5],[-19,-1,5,4],[-22,8,4,4],
      [-18,18,4,5],[-21,25,3,4],[-15,34,3,2],[-9,32,3,4]],
    &[[-21,25,3,3],[-29,30,2,2],[-33,36,1,1]],
    &[[-22,8,4,2],[-30,13,3,2],[-34,21,1,1]],
    &[[9,26,4,3],[16,31,3,2],[11,39,2,3],[1,40,2,3]],
    &[[-12,-17,6,4],[-6,-19,5,5],[3,-21,4,4]],
];

// In Badlands the ore line follows the fault. Ore and acid deliveries
// split at the two freight yards around the port. Mining concessions
// extend along the aqueduct. The dry basin between them stays undeveloped.
#[rustfmt::skip]
const COPPER: &[Line] = &[
    &[[-52,-3,1,1],[-43,-7,2,3],[-34,-5,4,5],[-24,-9,5,7],[-13,-6,8,9],[-3,-4,9,10],
      [7,-7,7,11],[16,-2,9,8],[24,-6,7,6],[34,-3,5,6],[44,-8,4,3],[51,-6,1,2]],
    &[[-34,-5,4,3],[-30,3,4,5],[-21,5,6,5],[-13,10,8,7],[-4,9,10,8],
      [6,10,9,9],[15,13,6,7],[23,9,6,6],[30,8,4,4],[34,-3,5,4]],
    &[[-30,3,3,3],[-36,10,2,4],[-31,17,3,4],[-22,19,5,4],[-13,10,5,5]],
    &[[-22,19,5,3],[-20,28,4,3],[-14,34,1,2],[-8,27,3,4],[-4,20,5,4],[6,21,5,3],[15,13,5,4]],
    &[[-24,-9,5,4],[-20,-17,4,4],[-9,-21,5,5],[0,-17,6,6],[11,-17,6,5],[16,-2,7,5]],
    &[[0,-17,4,5],[1,-26,4,3],[10,-33,2,4],[19,-29,3,3],[25,-20,3,4],[24,-6,4,5]],
    &[[34,-3,3,4],[32,-13,4,3],[38,-20,2,3],[44,-8,3,3]],
    &[[30,8,4,4],[36,15,3,3],[44,18,2,2],[49,23,1,1]],
];

#[derive(Clone, Copy)]
struct Section {
    point: Point,
    // lateral reaches on the two banks in metres
    left: f64,
    right: f64,
}

fn alignment(
    plan: &Plan,
    stops: Line,
    n: usize,
    survey: &mut Survey,
) -> Result<Vec<Section>, String> {
    let mut sections = Vec::new();
    let basis = frame(0., 0., 0., 0., plan.angle);
    let phase = plan.phase + n as f64 * 2.174;
    let mut drift = 0.;
    // Interpolate a continuous tangent through the transfer hubs. Control
    // stations are shared across lines: taper displacement back to zero at
    // every named interchange instead of leaving two unrelated endpoints.
    for i in 1..stops.len() {
        let from = stops[i - 1];
        let to = stops[i];
        let segments =
            ((f64::from(to[0] - from[0]).hypot(f64::from(to[1] - from[1])) / 4.8).round() as i32)
                .max(1);
        let a = stops[i.saturating_sub(2)];
        let d = stops[(i + 1).min(stops.len() - 1)];
        let at = |t: f64| {
            let eval = |j: usize| {
                let (p, q) = (f64::from(from[j]), f64::from(to[j]));
                let vp = (q - f64::from(a[j])) * 0.5;
                let vq = (f64::from(d[j]) - p) * 0.5;
                1000.
                    * (p + (q - p) * t * t * (3. - 2. * t)
                        + t * (1. - t) * ((1. - t) * vp - t * vq))
            };
            basis.point(eval(0), eval(1))
        };
        for k in i32::from(i != 1)..=segments {
            let t = f64::from(k) / f64::from(segments);
            let p = at(t);
            let dist = p[0].hypot(p[1]);
            let [ax, az] = at(t - 0.02);
            let [bx, bz] = at(t + 0.02);
            let dir = (az - bz).atan2(bx - ax);
            let normal = frame(p[0], p[1], 0., 0., dir);
            let end = (std::f64::consts::PI * t).sin().max(0.);
            let exposure = ramp(10500., survey.fringe, dist);
            let room = end * (215. + exposure * 1580.);
            let mut best = (f64::INFINITY, 0.);
            for shift in [0., 0.34, -0.34, 0.67, -0.67, 1., -1.] {
                let amount = room * shift;
                let mut high = 0_f64;
                let mut low = f64::INFINITY;
                for (x, z) in [(0., 0.), (-860., 0.), (860., 0.), (0., -265.), (0., 265.)] {
                    let v = survey.contour(normal.point(x, amount + z))?;
                    let price = if v < survey.land.dry + 15. { 4300. } else { v };
                    high = high.max(price);
                    low = low.min(price);
                }
                let cost =
                    high + (high - low) * 0.7 + 0.22 * (amount - drift).abs() + 0.14 * amount.abs();
                if cost < best.0 {
                    best = (cost, amount)
                }
            }
            drift = 0.73 * best.1 + 0.27 * drift * end;
            let mut half = |side: usize| -> Result<f64, String> {
                let width = f64::from(from[side]) * (1. - t) + f64::from(to[side]) * t;
                let wave = phase + side as f64 * 2.851 + p[0] / 3500. + p[1] / 4100.;
                // Outlying neighbourhoods spread along the surveyed benches. Let
                // the contour walk below stop both banks at real cliffs and water.
                let bank = match plan.theme {
                    Theme::Alpine => 1180. + 470. * ramp(7600., 17200., dist),
                    Theme::Ice => 1000.,
                    _ => 1000. + 120. * ramp(9600., 20400., dist),
                };
                let extent = width * bank * (1. + 0.139 * wave.sin() + 0.087 * (wave * 2.71).cos());
                // Stop the outer grid at a continuous ridge or inlet.
                // Short depressions can still take a pair of bridgeheads.
                let sign = if side == 2 { -1. } else { 1. };
                let base = survey.contour(normal.point(0., drift))?;
                let mut run = 1250.;
                let mut blocked = false;
                while run < extent {
                    let h = survey.contour(normal.point(0., drift + run * sign))?;
                    let ridge = h > base + 515. - 311. * exposure;
                    let inlet = h < survey.land.dry - 9.;
                    if blocked && (ridge || inlet) {
                        return Ok(run - 740.);
                    }
                    blocked = ridge || inlet;
                    run += 570.;
                }
                Ok(extent)
            };
            sections.push(Section {
                point: normal.point(0., drift),
                left: half(2)?,
                right: half(3)?,
            });
        }
    }
    Ok(sections)
}

pub(super) fn reaches(plan: &Plan, survey: &mut Survey) -> Result<Vec<Reach>, String> {
    let lines = match plan.theme {
        Theme::Alpine => ALPINE,
        Theme::Ice => ICE,
        _ => COPPER,
    };
    let mut reaches = Vec::new();
    for (route, &line) in lines.iter().enumerate() {
        let points = alignment(plan, line, route, survey)?;
        let mut random = Stream(plan.seed ^ ((route + 1) as u32).wrapping_mul(0xe77b24d5));
        for pair in points.windows(2) {
            let [a, b] = [pair[0], pair[1]];
            let [x, z] = a.point;
            let [dx, dz] = [b.point[0] - x, b.point[1] - z];
            let h = dx.hypot(dz) * 0.5;
            if h < 475. {
                continue;
            }
            let q = Rect {
                x: x + dx * 0.5,
                z: z + dz * 0.5,
                u: h,
                v: 0.,
                c: dx / (2. * h),
                s: -dz / (2. * h),
            };
            let distance = q.x.hypot(q.z);
            reaches.push(Reach {
                road: q,
                distance,
                route,
                seed: random.word(),
                limits: [[a.left, b.left], [a.right, b.right]],
            });
        }
    }
    Ok(reaches)
}
