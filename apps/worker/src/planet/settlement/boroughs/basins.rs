//! Find a broad shelf in real rock for each dock. These six public works
//! are commissioned once, never repeated over the mountain as infill.
use super::{Grid, Land, Rect, Site, Theme, WorldKey};
use gravity_environment::planet::{Definition, Grade, Planet};
use serde::Deserialize;
use std::f64::consts::TAU;

#[derive(Deserialize)]
struct Dock {
    site: [f64; 5],
    wings: Vec<[f64; 6]>,
}

pub(super) fn excavate(
    site: &mut Site,
    key: WorldKey,
    land: &mut Land<'_>,
    reserved: &Grid,
    upper: &mut Grid,
) -> Result<(), String> {
    let drawings: Vec<Dock> = serde_json::from_str(include_str!(
        "../../../../../web/src/sandbox/urban/basins.json"
    ))
    .map_err(|e| e.to_string())?;
    let town = &mut site.town;
    let phase = match key.theme {
        Theme::Ice => 0.28,
        Theme::Badlands => -0.39,
        _ => 0.11,
    };
    // Survey the centre, opposite extremities and the inside of the
    // retaining wall first, then fill in the rest of the same 9x5 lattice.
    let mut probes = vec![
        (0, 0),
        (-4, -2),
        (4, 2),
        (-4, 2),
        (4, -2),
        (-2, -1),
        (2, 1),
        (-2, 1),
        (2, -1),
    ];
    for i in -4..=4i32 {
        for j in -2..=2i32 {
            if !probes.contains(&(i, j)) {
                probes.push((i, j));
            }
        }
    }
    for (id, drawing) in drawings.iter().enumerate() {
        let [u, v, a, b, depth] = drawing.site;
        let mut choice = None;
        let mut best = f64::INFINITY;
        // The floor must clear dry + 8. Even with the rim rounded up,
        // ceil(hi + 11) - depth can never reach it below this rock height.
        let min_hi = land.dry.max((land.dry + 8. + depth).ceil() - 12.);
        // Search out from the travel districts, with the long wall
        // generally parallel to the contours. Prefer a low skyline on
        // the valley floor over any arbitrary high-elevation flat patch.
        let front = phase + id as f64 * TAU * 0.381966;
        for step in 0..59 {
            let r = 2350. + 187. * step as f64;
            if r > best {
                break;
            }
            'candidate: for k in 0..16 {
                // No feasible shelf below the waterline, nor one with
                // negative relief. Reject a losing site before probing its
                // entire 9 by 5 lattice.
                if r + min_hi * 0.48 + k as f64 * 102. >= best {
                    break;
                }
                let alpha = front
                    + ((k + 1) / 2) as f64 * 0.324 * if k % 2 == 0 { 1. } else { -1. }
                    + step as f64 * 0.061;
                let (e, n) = alpha.sin_cos();
                let x = n * r;
                let z = e * r;
                if x.abs() < v + 358. {
                    continue;
                }
                let (s, c) = (-alpha + if (step + k) % 3 == 1 { 0.24 } else { -1.51 }).sin_cos();
                let q = Rect { x, z, u, v, c, s };
                let safe = q.expanded(37.);
                if upper.blocked(safe) || reserved.blocked(safe) || town.bins.blocked(safe) {
                    continue;
                }
                let mut lo = f64::INFINITY;
                let mut hi = f64::NEG_INFINITY;
                let mut inner = f64::INFINITY;
                for &(i, j) in &probes {
                    let p = q.point(i as f64 * u / 4., j as f64 * v / 2.);
                    let h = land.at(p)?;
                    lo = lo.min(h);
                    hi = hi.max(h);
                    if i.abs() < 3 && j.abs() <= 1 {
                        inner = inner.min(h)
                    }
                    // All bounds tighten as the survey proceeds. Discard a
                    // failed probe immediately, even on the submerged rim:
                    // a partially surveyed site must never enter the ranking.
                    let high = hi.max(min_hi);
                    if high - lo > depth * 1.5
                        || lo < land.dry
                        || hi > 1820.
                        || inner < (high + 11.).ceil() - depth + 27.
                        || r + (high - lo) * 5.2 + high * 0.48 + k as f64 * 102. >= best
                    {
                        continue 'candidate;
                    }
                }
                let rim = (hi + 11.).ceil();
                let floor = rim - depth;
                if floor < land.dry + 8. {
                    continue;
                }
                let cost = r + (hi - lo) * 5.2 + hi * 0.48 + k as f64 * 102.;
                if cost < best {
                    best = cost;
                    choice = Some((q, rim, (rim - lo).max(depth) + 36.))
                }
            }
        }
        let Some((q, top, embed)) = choice else {
            continue;
        };
        let floor = top - depth;
        upper.add(q.expanded(8.), 1.);
        // Leave a physically open flight corridor. The active floor lies
        // below the terrain survey, not on top of an opaque surface.
        let mut slab = |dx: f64, dz: f64, w: f64, d: f64, y: f64| {
            town.add(
                Rect {
                    u: w,
                    v: d,
                    ..q.shift(dx, dz)
                },
                y,
            );
        };
        slab(0., 0., a, b, floor);
        for side in [-1., 1.] {
            let rx = a - 32.;
            let rz = b - 32.;
            slab(side * (u + rx) / 2., 0., (u - rx) / 2., v, top);
            slab(0., side * (v + rz) / 2., rx, (v - rz) / 2., top);
        }
        for &[dx, dz, w, d, h, _] in &drawing.wings {
            slab(dx, dz, w, d, top + h)
        }
        town.capital
            .basins
            .push([q.x, q.z, top, embed, q.c, q.s, id as f64, a, b, depth]);
    }
    Ok(())
}

// A second build only adds the selected cuts. The geological surface,
// worker contact triangles, radar, snow and fine tiles now agree without
// a camera-dependent hole in the terrain shader.
impl Site {
    pub(in crate::planet) fn with_basins(
        &self,
        planet: Planet,
        port: WorldKey,
    ) -> Result<Planet, String> {
        let cuts = &self.town.capital.basins;
        if cuts.is_empty() {
            return Ok(planet);
        }
        let plan = super::super::Plan::of(port)?;
        let mut d: Definition = planet.definition().clone();
        for &[x, z, top, _, c, s, id, a, b, depth] in cuts {
            d.grades.push(Grade {
                id: 5100 + id as u32,
                priority: 5,
                direction: plan.direction(d.radius_m, x, z).into(),
                yaw_rad: -s.atan2(c),
                half_extent_m: [a + 17., b + 17.],
                shoulder_m: 23.,
                elevation_m: top - depth - 3.,
            })
        }
        d.build()
    }
}
