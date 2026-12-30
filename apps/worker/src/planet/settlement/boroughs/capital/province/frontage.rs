//! Lease whole buildings at their signed sizes. Each quadrant has two
//! street fronts and a service return. A school, market hall or machine
//! works can take a whole frontage, leaving shorter rows for neighbours.
use super::super::{
    Plan, Rect, Stream, Theme, Town,
    inner::{Street, View},
    leases::{Fronts, Library, StockPlan, let_frontage},
    ramp,
};
use super::Block;

#[derive(Clone, Copy)]
pub(super) struct Design {
    asset: StockPlan,
    use_code: usize,
}

pub(super) fn library(lib: &Library) -> Vec<Design> {
    let mut entries = vec![];
    for (i, q) in lib.rows.iter().enumerate() {
        entries.push(Design {
            asset: lib.model(i),
            use_code: q.purpose,
        });
    }
    for (start, sizes, purpose) in [
        (52, &lib.stacks[..], 2),
        (76, &lib.valley[..], 3),
        (82, &lib.commons[..], 0),
    ] {
        for (k, &size) in sizes.iter().enumerate() {
            entries.push(Design {
                asset: StockPlan {
                    size,
                    family: start + k as i32,
                    variant: 0,
                },
                use_code: purpose,
            });
        }
    }
    for (k, &size) in lib.fronts.iter().enumerate() {
        entries.push(Design {
            asset: StockPlan {
                size,
                family: 90 + k as i32,
                variant: 0,
            },
            use_code: k / 3,
        });
    }
    entries
}

struct Letting<'a> {
    town: &'a mut Town,
    book: &'a [Design],
    reserved: &'a [Rect],
    die: Stream,
    block: Block,
    history: [i32; 9],
    fronts: Fronts,
    street: Street,
    industry: i32,
    purpose: usize,
    use_code: usize,
    pressure: f64,
    height: f64,
}

impl Letting<'_> {
    fn choose(
        &mut self,
        width: i32,
        depth: i32,
        target: i32,
        first: bool,
        arm: u8,
        kind: usize,
        view: &View,
    ) -> Option<StockPlan> {
        let main = arm != 0;
        let mut mark = f64::NEG_INFINITY;
        let mut pick = None;
        // A factory line never becomes a row of random silos. Use whole
        // production complexes, at most one of a type on the block.
        for p in self.book {
            let model = p.asset;
            let [u, v, h] = model.size;
            let family = model.family;
            if 2 * u > width || 2 * v > depth || h as f64 > self.height || self.history[0] == family
            {
                continue;
            }
            let plant = (76..82).contains(&family);
            let common = (82..90).contains(&family);
            if (90..102).contains(&family) && !main {
                continue;
            }
            let high = (52..68).contains(&family);
            if plant && (kind != 3 || !first || !main || self.history.contains(&family)) {
                continue;
            }
            if common && (kind == 3 || !first || !main || self.history.contains(&family)) {
                continue;
            }
            if high
                && (!main
                    || self.pressure < 0.44
                    || self.history[..3].iter().any(|i| (52..68).contains(i)))
            {
                continue;
            }
            let mut score = self.die.range(0., 2.18);
            score += if p.use_code == kind {
                1.39
            } else if p.use_code == 3 || kind == 3 {
                -1.19
            } else {
                0.
            };
            // Give a destination recognisable employers, alongside ordinary
            // homes, shops and services. Never fund repeated identical rows.
            score += match (self.purpose, family) {
                (1, 45 | 136 | 137 | 141 | 144 | 147 | 159) => 2.14, // aeronautics
                (2, 27 | 33 | 148 | 149 | 152 | 157) => 2.23, // medical research
                (2, 130 | 131 | 145) => 1.37,
                (3, 16 | 18 | 19 | 22 | 124 | 125 | 127 | 128 | 131..=135) => 1.58,
                (5, 40 | 42 | 43 | 76 | 78 | 160 | 162 | 166 | 167 | 168) => 1.53,
                (6, 18 | 22 | 127 | 135 | 142 | 143 | 164 | 169 | 170) => 1.42,
                (7, 40 | 44 | 76 | 79 | 153 | 156 | 163..=165 | 168 | 171) => 1.61,
                _ => 0.,
            };
            // Match the depth of the installed neighbours. Deep ensemble
            // courts replace a back row only when they can use its land.
            score -= f64::from((target - v * 2).abs()) * 0.035;
            let spare = width - 2 * u;
            if spare < 56 {
                score += 0.91 - spare as f64 * 0.048
            }
            if plant {
                score += 1.21 + if family == self.industry { 1.06 } else { 0. }
            }
            if common {
                score += 1.39
            }
            if main {
                score += (h as f64 / 115.).min(2.) * (self.pressure - 0.18)
            }
            if !self.fronts.available(model, arm) {
                continue;
            }
            if self.history.contains(&family) {
                score -= 3.28
            } else if self.fronts.already_here(model) {
                score -= 2.63
            }
            let score = view.bid(model, score, mark);
            if score > mark {
                mark = score;
                pick = Some(model)
            }
        }
        pick
    }
    fn quadrant(&mut self, a: i32, b: i32, corner: bool, kind: usize, anchor: Option<StockPlan>) {
        let q = self.block.fit.lot;
        // Swap the two fronts at an avenue corner. In both cases +Z on
        // the purchased model points out of the door onto the pavement.
        let (s, t, front, back) = if corner {
            (b, a, q.v as i32 - 9, q.u as i32 - 9)
        } else {
            (a, b, q.u as i32 - 9, q.v as i32 - 9)
        };
        let (start, mut line) = if corner { (15, 13) } else { (13, 15) };
        let turn = match (corner, t > 0) {
            (false, false) => 0,
            (true, false) => 1,
            (false, true) => 2,
            (true, true) => 3,
        };
        let mut course = 0;
        while back - line >= 36 {
            let arm = Fronts::arm(course == 0, corner, s);
            let mut left = start;
            let mut deepest = 0;
            let mut target = if course == 0 && back - line >= 88 && !self.die.word().is_multiple_of(3) {
                back - line
            } else {
                (back - line).min(59)
            };
            let mut floor = course;
            while front - left >= 52 {
                let reserved = anchor.filter(|_| course == 0 && left == start);
                let Some(model) = reserved.or_else(|| {
                    let view = self.street.view(left, line, s, t, turn);
                    self.choose(
                        front - left,
                        back - line,
                        target,
                        left == start,
                        arm,
                        kind,
                        &view,
                    )
                }) else {
                    break;
                };
                let [u, v, _] = model.size;
                let col = left + u;
                let dep = line + v;
                let (x, z) = if corner {
                    (dep * t, col * s)
                } else {
                    (col * s, dep * t)
                };
                if !self.reserved.is_empty() {
                    let mut footprint=q.shift(x as f64,z as f64);
                    footprint.u=f64::from(if corner {v} else {u});
                    footprint.v=f64::from(if corner {u} else {v});
                    if self.reserved.iter().any(|&site|footprint.intersects(site)){
                        // Slide the start of this lease along the same
                        // frontage, keeping its real doors towards the street.
                        left+=8;
                        continue;
                    }
                }
                let_frontage(self.town, self.block.fit, model, x, z, turn);
                self.street.record(model, x, z, turn);
                self.fronts.record(model, arm);
                self.history.rotate_right(1);
                self.history[0] = model.family;
                deepest = deepest.max(v * 2);
                if left == start {
                    target = v * 2
                }
                let gap = match self.purpose {
                    3 => 14, // a drive and private garden
                    5 | 6 => 10, // work apron
                    _ if self.pressure > 0.49 => 5,
                    _ => 7,
                };
                left += u * 2 + gap;
                floor += 1;
            }
            if floor == course {
                break;
            }
            line += deepest + if self.pressure > 0.49 { 7 } else { 11 };
            course += 1;
        }
    }
}

pub(super) fn develop(town: &mut Town, plan: &Plan, b: Block, book: &[Design], lib: &Library, reserved:&[Rect]) {
    let q = b.fit.lot;
    let mut district = Stream(b.district);
    let mut die = Stream(b.seed);
    let i = town.capital.wards.len();
    let purpose = town.capital.districts.iter()
        .find(|&&[_,first,n,..]| (first..first+n).contains(&i))
        .map_or(0, |d| d[4]);
    let terminal = town.capital.trunks.iter().any(|&(a,b,..)| i==a || i==b);
    let value = match purpose {
        1 => 0.41,
        2 => 0.51,
        3 => 0.05,
        4 => 0.46,
        5 | 6 => 0.09,
        7 => 0.32,
        _ => 1. - match plan.theme {
            Theme::Alpine => ramp(8350., 17900., b.reach),
            Theme::Ice => 0.83 * ramp(10100., 24000., b.reach),
            _ => ramp(8100., 17900., b.reach),
        },
    };
    let pressure =
        (value + if b.front { 0.14 } else { 0. } + district.range(-0.18, 0.14)).clamp(0., 1.);
    let express = b.front && pressure > 0.57;
    // The preferred employers of an arterial are local to the landscape.
    // Their service courts are fronted by smaller homes and shops.
    let employers = match plan.theme {
        Theme::Alpine => [76, 77, 79, 81],
        Theme::Ice => [80, 80, 77, 81],
        _ => [76, 78, 78, 79],
    };
    let industry = employers[district.word() as usize % employers.len()];
    let focus = district.range(0., 1.);
    let use_code = if focus < 0.23 || pressure < 0.32 && focus < 0.52 {
        3
    } else if express && focus < 0.75 || focus > 0.79 && pressure > 0.73 {
        2
    } else if focus < 0.45 || b.front && focus > 0.77 {
        1
    } else {
        0
    };
    let use_code = match purpose {
        1 if focus < 0.45 => 1,
        1 if focus < 0.82 => 0,
        2 if focus < 0.52 => 2,
        2 if focus < 0.85 => 0,
        3 if focus < 0.83 => 0,
        3 => 1,
        5 if focus < 0.62 => 3,
        6 if focus < 0.54 => 0,
        6 if focus < 0.88 => 3,
        7 if focus < 0.63 => 3,
        _ => use_code,
    };
    let height = if express && use_code == 2 {
        305.
    } else if use_code == 3 {
        125.
    } else {
        66. + 147. * pressure + die.range(0., 35.)
    };
    let height = match purpose {
        3 => 56.,
        5 | 6 => 62.,
        _ => height,
    };
    let initial = town.capital.frontage.len();
    let street = Street::new(town, b.fit, lib, b.district);
    let mut agent = Letting {
        town,
        book,
        reserved,
        die,
        block: b,
        history: [-1; 9],
        fronts: Fronts::new(),
        street,
        industry,
        purpose,
        use_code,
        pressure,
        height,
    };
    let face = agent.die.word() % 4;
    // Hire a large establishment only at an accessible two-street
    // intersection. Less frequented outskirts keep the smaller works.
    let mut budget = Stream(b.seed ^ 0x245ca639);
    let corner = (budget.word() % 2) as usize;
    let demand = if use_code == 3 {
        0.32
    } else if express {
        0.59
    } else {
        0.22
    };
    let funded = !matches!(purpose, 3 | 5 | 6) && budget.range(0., 1.) < demand * (0.19 + 0.81 * pressure);
    let campus = funded
        .then(|| {
            lib.campus(
                plan.theme,
                use_code,
                b.seed,
                [
                    q.u as i32 - 22,
                    q.v as i32 - 24,
                    if express {
                        256
                    } else if use_code == 3 && pressure > 0.58 && q.v >= 146. {
                        // A heavy yard with rail frontage can take the deep
                        // rolling mills, slipways and tall cooling stacks.
                        194
                    } else {
                        (height * 1.14) as i32
                    },
                ],
            )
        })
        .flatten();
    for (i, (a, d)) in [(-1, -1), (1, 1), (-1, 1), (1, -1)].into_iter().enumerate() {
        // Keep the entire north frontage of the block for a passenger
        // concourse, transfer lanes, freight court and vehicle elevator.
        if terminal && d < 0 {
            continue;
        }
        let kind = if i < 2 || agent.die.word().is_multiple_of(3) {
            agent.use_code
        } else if i == 2 {
            1
        } else {
            0
        };
        let turn = i as u32 == face && q.v > 94. && !agent.die.word().is_multiple_of(4);
        let reserved = campus.filter(|_| i == corner);
        agent.quadrant(a, d, turn && reserved.is_none(), kind, reserved);
    }
    let start = town.capital.houses.len() + initial;
    let count = town.capital.frontage.len() - initial;
    let seed = u64::from(b.seed) * 4 + u64::from(b.front) * 2;
    if terminal {
        let mut station = q.shift(-59., -40.);
        station.u = 42.;
        station.v = 23.;
        town.add(station, b.fit.level + 42.);
        // Service court, canopy and parked maintenance vehicles.
        town.add(Rect { u: 41., v: 14.5, ..q.shift(-59., -77.5) }, b.fit.level + 7.);
    }
    town.add(q, b.fit.level);
    town.capital.wards.push([
        q.x,
        q.z,
        q.u,
        q.v,
        b.fit.level,
        b.fit.depth,
        q.c,
        q.s,
        start as f64,
        count as f64,
        (4 + use_code) as f64,
        seed as f64,
    ]);
}
