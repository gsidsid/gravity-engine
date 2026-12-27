//! City-scale right of way. Control points specify the centre and the two
//! catchments of each trunk in kilometres. A sheltered industrial shelf, the
//! upriver passenger terminus and a narrow pass have different land demands.
//! The actual survey can move a route laterally to avoid spurs and water.
use super::{Plan, Point, Reach, Rect, Stream, Survey, Theme, frame, ramp};

type Stop = [i16; 4];
type Line = &'static [Stop];

// The valley capital has a long occupied shoreline. The second passenger
// route joins it at the freight narrows, doubles back along the mountain
// bench, then crosses to the south bank. The outer villages lie along two
// passes, with open high country between them.
#[rustfmt::skip]
const ALPINE: &[Line] = &[
    &[[-107,20,1,1],[-88,13,3,1],[-71,14,5,3],[-64,20,5,7],[-52,17,7,8],[-40,7,8,5],
      [-29,3,11,13],[-11,4,20,15],[7,9,19,14],[21,3,10,17],[39,-1,16,11],[48,-8,10,6],
      [66,-7,7,3],[78,2,3,4],[90,2,2,2]],
    &[[-64,20,3,3],[-59,7,3,4],[-41,-7,9,7],[-35,-14,8,6],[-21,-16,9,12],[-9,-22,16,11],
      [3,-16,10,13],[22,-14,16,9],[39,-1,9,9],[35,17,8,7],[19,16,13,12],[8,28,10,13],
      [-5,32,11,9],[-19,24,4,6],[-29,3,6,6]],
    &[[-35,-14,4,7],[-38,-27,7,5],[-26,-43,3,4],[-8,-46,4,6],[-2,-41,5,4],[-9,-22,10,8]],
    &[[-38,-27,4,3],[-54,-33,4,2],[-63,-29,3,3],[-77,-37,1,2]],
    &[[90,2,2,2],[84,-9,3,4],[73,-18,4,3],[59,-21,8,4],[47,-35,6,9],
      [31,-39,6,6],[22,-34,7,7],[22,-14,9,10]],
    &[[31,-39,4,3],[33,-52,5,4],[25,-66,5,3],[29,-79,5,2],[42,-90,2,2]],
    &[[25,-66,3,3],[13,-65,3,3],[-2,-54,4,4],[-8,-46,4,5]],
    &[[21,3,9,10],[19,16,9,10],[24,31,8,7],[38,38,5,6],[46,33,6,5],[35,17,8,6]],
    &[[-5,32,8,7],[-1,45,6,9],[-8,57,4,4],[-23,58,2,4],[-29,48,3,3],[-19,24,6,6]],
    &[[-40,7,4,4],[-46,25,5,6],[-39,37,5,7],[-29,48,4,3]],
    &[[-39,37,4,5],[-62,40,2,5],[-70,34,2,3],[-64,20,4,4]],
];

// Ice is built along an ice-free shelf. Two deep inland bays feed almost
// parallel freight lines and a single passenger neck. Leave the high
// eastern escarpment clear beyond the last transfer yard.
#[rustfmt::skip]
const ICE: &[Line] = &[
    &[[-15,-106,1,1],[-23,-91,4,2],[-18,-75,8,4],[-19,-68,6,5],[-31,-56,4,9],[-23,-37,9,13],
      [-18,-25,12,16],[-14,-4,13,20],[-13,12,17,20],[-5,24,11,16],[-5,37,17,11],[-13,46,8,13],
      [-7,60,9,6],[7,66,7,8],[17,82,3,5],[12,101,1,2]],
    &[[-18,-75,4,5],[-3,-70,6,7],[5,-53,5,6],[-1,-34,12,8],[7,-23,14,12],[11,-6,12,14],
      [5,5,19,15],[13,21,13,13],[17,36,8,11],[6,44,9,9],[-5,37,8,8]],
    &[[5,-53,4,5],[22,-41,4,7],[31,-43,7,6],[40,-35,6,3],[40,-21,4,5],
      [32,-13,8,6],[17,-16,9,9],[7,-23,7,8]],
    &[[11,-6,11,8],[32,-13,7,9],[39,-1,4,7],[35,10,6,9],[13,21,9,13]],
    &[[-23,-37,6,7],[-37,-32,8,8],[-47,-15,5,5],[-37,-3,7,8],[-39,11,9,8],[-30,28,6,8],
      [-35,43,7,9],[-21,59,6,5],[-7,60,8,7]],
    &[[-35,43,6,5],[-51,55,5,4],[-61,56,4,3],[-69,47,2,5],[-64,30,5,3],[-50,21,5,6],[-39,11,6,7]],
    &[[-61,56,2,3],[-73,65,2,2],[-77,77,1,2]],
    &[[-37,-32,6,4],[-51,-45,4,7],[-59,-42,4,3],[-65,-26,3,5],[-47,-15,7,4]],
    &[[17,36,5,5],[31,45,7,5],[29,60,3,4],[16,58,4,4],[7,66,4,6]],
];

// The old ore railway follows a deep broken fault across Badlands. Its
// broad interchange sits west of the spaceport. Mines further east share
// an aqueduct, channelling growth along one side of an open mineral basin.
#[rustfmt::skip]
const COPPER: &[Line] = &[
    &[[-108,-7,1,2],[-89,-13,4,3],[-69,-10,8,4],[-59,-18,6,9],[-42,-16,7,13],[-26,-9,14,15],
      [-7,-6,15,18],[12,-10,14,21],[27,-2,17,9],[34,-8,8,16],[47,-4,8,12],[64,-14,7,10],
      [75,-11,4,8],[88,-21,5,5],[102,-20,1,3]],
    &[[-69,-10,5,4],[-60,4,4,7],[-47,4,8,11],[-27,15,13,9],[-11,16,11,17],
      [0,10,19,15],[15,17,14,11],[31,21,10,10],[42,13,8,12],[57,14,5,8],[75,-11,6,5]],
    &[[-60,4,4,4],[-71,12,3,3],[-73,21,5,4],[-61,34,6,6],[-45,37,5,8],[-32,30,8,12],[-27,15,10,9]],
    &[[-45,37,4,5],[-45,56,8,4],[-39,67,2,4],[-27,68,4,5],[-14,47,5,8],[-21,40,8,7],[-32,30,7,8]],
    &[[-21,40,8,6],[-4,36,7,10],[12,38,7,5],[31,21,9,6]],
    &[[-42,-16,7,6],[-38,-33,4,9],[-17,-42,6,7],[1,-34,11,12],[13,-30,12,14],[12,-10,11,12]],
    &[[1,-34,5,7],[0,-50,7,8],[10,-66,6,5],[27,-65,3,6],[36,-52,5,8],[27,-37,7,7],
      [38,-25,5,6],[34,-8,9,9]],
    &[[10,-66,4,2],[12,-79,3,5],[31,-92,3,2]],
    &[[47,-4,5,5],[49,-22,5,6],[63,-33,7,6],[74,-30,3,4],[88,-21,5,4]],
    &[[57,14,5,4],[66,25,3,6],[86,31,4,3],[95,43,1,1]],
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
            ((f64::from(to[0] - from[0]).hypot(f64::from(to[1] - from[1])) / 4.6).round() as i32)
                .max(2);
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
            let exposure = ramp(16700., 57100., dist);
            let room = end * (80. + exposure * 2640.);
            let mut best = (f64::INFINITY, 0.);
            for shift in [0., 0.34, -0.34, 0.67, -0.67, 1., -1.] {
                let amount = room * shift;
                let mut high = 0_f64;
                let mut low = f64::INFINITY;
                for x in [-820., 0., 820.] {
                    let v = survey.contour(normal.point(x, amount))?;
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
            drift = 0.68 * best.1 + 0.32 * drift * end;
            let half = |side: usize| {
                let width = f64::from(from[side]) * (1. - t) + f64::from(to[side]) * t;
                let wave = phase + side as f64 * 2.851 + p[0] / 6500. + p[1] / 7300.;
                width * 1000. * (1. + 0.127 * wave.sin() + 0.071 * (wave * 2.71).cos())
            };
            sections.push(Section {
                point: normal.point(0., drift),
                left: half(2),
                right: half(3),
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
