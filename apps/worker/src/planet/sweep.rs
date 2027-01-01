//! Earliest contact of the descent integrator's cubic with a chart. A row
//! of fixed-distance probes can fit either side of a wall or a ridge tip.
use super::{RELIEF_M, SPACING_M, World};
use gravity_spatial::Vec3;

#[derive(Clone, Copy)]
struct Probe {
    at: f64,
    x: f64,
    z: f64,
    altitude: f64,
    centre: f64,
    top: f64,
    clearance: f64,
}

struct Trace<'a> {
    world: &'a World,
    floor_only: bool,
    height_error: f64,
    curve_error: f64,
    water_error: f64,
    slope: f64,
    tolerance: f64,
    remaining: usize,
}

fn shared_triangle(a: Probe, b: Probe) -> bool {
    let strip = |s: f64, t: f64| (s.min(t) / SPACING_M).floor() + 1. >= s.max(t) / SPACING_M;
    strip(a.x, b.x) && strip(a.z, b.z) && strip(a.x + a.z, b.x + b.z)
}

impl Trace<'_> {
    fn clear(&self, a: Probe, b: Probe) -> bool {
        let dt2 = (b.at - a.at).powi(2);
        let e = self.curve_error * dt2;
        let (dx, dz) = ((a.x - b.x).abs() / 2., (a.z - b.z).abs() / 2.);
        // Even if neither endpoint sampled a roof, the swept footprint
        // can cut across one. Test the expanded chart box before slopes.
        if self.world.key.port {
            // Bound the swept crown as well as the keel. A high bridge
            // that cannot be touched must not force unlimited subdivision
            // of an otherwise clear path. A climb can still clip its belly.
            let (x, z) = ((a.x + b.x) / 2., (a.z + b.z) / 2.);
            let low = a.altitude.min(b.altitude) - self.height_error * dt2;
            let meets = if self.floor_only {
                self.world.facilities.deck_within(
                    [x, z],
                    [dx + e, dz + e],
                    [
                        low - self.tolerance,
                        a.centre.max(b.centre) + self.height_error * dt2,
                    ],
                )
            } else {
                let roof = self.world.facilities.roof_below(
                    x,
                    z,
                    dx + e,
                    dz + e,
                    a.top.max(b.top) + self.height_error * dt2,
                );
                low <= roof + self.tolerance
            };
            if meets {
                return false;
            }
        }
        // On a single facet the elevation along the chord is linear. If
        // it spans a seam, the maximum deviation from the interpolated
        // endpoint heights is bounded by half the chord times the slope.
        let gap = if self.world.land.is_none() || shared_triangle(a, b) {
            0.
        } else {
            dx.hypot(dz)
        };
        let slope = match &self.world.land {
            None => self.slope,
            // The steepest facet around this piece of the path. A piece too
            // long to look up is split.
            Some(land) => {
                let edge = |f: fn(f64, f64) -> f64, k: f64| [f(a.x, b.x) + k, f(a.z, b.z) + k];
                let near = land
                    .relief(SPACING_M, RELIEF_M)
                    .ok()
                    .and_then(|r| r.slope_near(edge(f64::min, -e), edge(f64::max, e)));
                match near {
                    Some(steep) => steep.max(self.slope),
                    None => return false,
                }
            }
        };
        let land_error = slope * (e + gap);
        let error = self.height_error * dt2 + land_error.max(self.water_error * dt2);
        a.clearance.min(b.clearance) > error + self.tolerance
    }
    fn first(
        &mut self,
        a: Probe,
        b: Probe,
        depth: u32,
        sample: &impl Fn(f64) -> Result<Probe, String>,
    ) -> Result<Option<(f64, f64)>, String> {
        if self.clear(a, b) {
            return Ok(None);
        }
        // Resolve to substantially less than the step's nanosecond
        // contact tolerance. Only return a bracket with a measured hit.
        if depth == 0 {
            return Ok((b.clearance <= self.tolerance).then_some((a.at, b.at)));
        }
        self.remaining = self
            .remaining
            .checked_sub(1)
            .ok_or("contact segment outside solver budget")?;
        let m = sample((a.at + b.at) * 0.5)?;
        if let Some(hit) = self.first(a, m, depth - 1, sample)? {
            return Ok(Some(hit));
        }
        self.first(m, b, depth - 1, sample)
    }
}

impl World {
    /// Use only when the flight step separately sweeps all attached
    /// parts against structures. The landing gear still meets the terrain,
    /// water and the usable portions of surveyed elevated decks.
    pub fn sweep_floor(
        &self,
        ends: [Vec3; 2],
        tangents: [Vec3; 2],
        epoch: f64,
        dt: f64,
        slope: f64,
        contact: (f64, f64, impl Fn(Vec3) -> f64),
    ) -> Result<Option<(f64, f64)>, String> {
        self.trace(ends, tangents, [epoch, dt], slope, contact, true)
    }

    pub fn sweep(
        &self,
        ends: [Vec3; 2],
        tangents: [Vec3; 2],
        epoch: f64,
        dt: f64,
        slope: f64,
        contact: (f64, f64, impl Fn(Vec3) -> f64),
    ) -> Result<Option<(f64, f64)>, String> {
        self.trace(ends, tangents, [epoch, dt], slope, contact, false)
    }

    fn trace(
        &self,
        ends: [Vec3; 2],
        tangents: [Vec3; 2],
        [epoch, dt]: [f64; 2],
        slope: f64,
        (tolerance, envelope, support): (f64, f64, impl Fn(Vec3) -> f64),
        floor_only: bool,
    ) -> Result<Option<(f64, f64)>, String> {
        let [p, q] = ends;
        let [v, w] = tangents;
        let edge = q - p;
        let reach = edge.norm().max(v.norm() / 3.).max((edge - w / 3.).norm()) + tolerance;
        if self.clear_segment(p, epoch, dt, reach + envelope) {
            return Ok(None);
        }
        let def = self.planet.definition();
        let sample = |at: f64| -> Result<Probe, String> {
            let (f2, f3) = (at * at, at * at * at);
            let r = p + edge * (3. * f2 - 2. * f3) + v * (f3 - 2. * f2 + at) + w * (f3 - f2);
            let crown = if self.key.port { support(-r) } else { 0. };
            let g = if floor_only {
                self.support_floor(r, epoch + dt * at, crown)?
            } else {
                self.support_for(r, epoch + dt * at, crown)?
            };
            let centre = r.norm() - def.radius_m;
            let altitude = centre - support(r);
            Ok(Probe {
                at,
                x: g.offset[0],
                z: g.offset[1],
                altitude,
                centre,
                top: centre + crown,
                clearance: altitude - g.height,
            })
        };
        // Bound derivatives with the quadratic and linear Bézier control
        // hulls. Rotating to body coordinates adds a Coriolis and a
        // centripetal term. Inside the 20.55 km chart R/X is below 1.01.
        let mid = 3. * edge - v - w;
        let speed = mid.norm().max(v.norm()).max(w.norm());
        let accel = 2. * (mid - v).norm().max((w - mid).norm());
        let omega = dt * def.spin_rad_s.abs();
        let rate = speed + omega * (p.norm() + reach);
        let bend = accel + omega * (speed + rate);
        // A twice differentiable scalar deviates from a chord by at most
        // max|f''| * step^2 / 8. Include the curvature of R*(Y,-Z)/X.
        // The sandbox globe is much smaller than the older Earth missions.
        let radius = (def.radius_m - reach).max(1.);
        let height_error = (accel + speed * speed / radius) / 8.;
        let curve_error = (1.2 * bend + 4. * rate * rate / radius) / 8.;
        let mut water_error = 0.;
        if let Some(sea) = &self.sea {
            for wave in &sea.waves {
                let k = std::f64::consts::TAU / wave.wavelength_m;
                let freq = 1.04 * k * rate + (sea.gravity_m_s2 * k).sqrt() * dt;
                water_error += wave.amplitude_m * (freq * freq / 8. + k * curve_error);
            }
        }
        let mut scan = Trace {
            world: self,
            floor_only,
            height_error,
            curve_error,
            water_error,
            slope,
            tolerance,
            remaining: 32768,
        };
        scan.first(sample(0.)?, sample(1.)?, 28, &sample)
    }
}
