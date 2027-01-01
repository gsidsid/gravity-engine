//! An authored apron surrounded by seeded industries. Parcel boundaries
//! follow actual mesh edges. The survey, renderer and collision solver share
//! the resulting building prisms. All coordinates are in local metres.
mod boroughs;
#[cfg(test)]
mod flight;
mod obstacles;
mod port_contact;
use super::{
    APRON_M, CELL_M, Seat, Theme, WorldKey, home,
    roads::{self, Parcel, Section},
};
use gravity_environment::planet::{Definition, Grade, Memo, Network, Planet};
use gravity_spatial::Vec3;
use serde::{Deserialize, Serialize};

// x, z, half width, half depth, roof relative to district datum
type Block = [f64; 5];
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct District {
    x: f64,
    z: f64,
    half_x: f64,
    half_z: f64,
    base: f64,
    kind: &'static str,
    seed: u32,
    #[serde(skip_serializing_if = "std::ops::Not::not")]
    outpost: bool,
    open_ground: bool,
    hub: [f64; 2],
    #[serde(skip_serializing_if = "Option::is_none")]
    pad: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    stop: Option<[f64; 2]>,
    core: usize,
    uses: Vec<&'static str>,
    bridge: Vec<(usize, usize, f64, f64)>,
    spans: Vec<Block>,
    blocks: Vec<Block>,
}
#[derive(Serialize)]
pub(super) struct Site {
    version: u8,
    theme: Theme,
    base: f64,
    central: Vec<Block>,
    // x, z, half-extents, deck, height, cosine and sine of local yaw.
    // Below-grade decks require a separate datum from the apron.
    #[serde(skip_serializing_if = "Vec::is_empty")]
    services: Vec<[f64; 8]>,
    pads: Vec<[f64; 3]>,
    terraces: Vec<[f64; 7]>,
    #[serde(skip)]
    extent: [f64; 2],
    districts: Vec<District>,
    roads: Vec<Section>,
    #[serde(flatten)]
    town: boroughs::Town,
}

/// What contact reports on a road. Parcels count up from 2.
const ROADS: u32 = 1000;

struct Stream(u32);
impl Stream {
    fn word(&mut self) -> u32 {
        self.0 = self.0.wrapping_add(0x9e37_79b9);
        let mut x = self.0;
        x = (x ^ (x >> 16)).wrapping_mul(0x7feb_352d);
        x = (x ^ (x >> 15)).wrapping_mul(0x846c_a68b);
        x ^ (x >> 16)
    }
    fn range(&mut self, low: f64, high: f64) -> f64 {
        low + (high - low) * f64::from(self.word()) / 4294967296.
    }
}

// Set out a campus in the coordinates of its service street. A long winter
// concourse, a tall cluster of residences and a refinery have different
// hierarchies. In every case preserve an open court facing the supply road.
// Roofs, the map and the renderer share the same measured distances.
impl District {
    fn campus(&mut self, theme: Theme, sky: f64, intensity: f64) {
        let mut rng = Stream(self.seed);
        let polar = theme == Theme::Ice;
        let civil = self.kind == "habitat";
        let factory = matches!(self.kind, "plant" | "power");
        let dense = theme == Theme::Alpine && intensity > 0.2;
        let along_z = self.half_z > self.half_x;
        let (w, d, aspect) = if along_z {
            (self.half_z - 7., self.half_x - 7., self.x)
        } else {
            (self.half_x - 7., self.half_z - 7., self.z)
        };
        let outward = if aspect < 0. { -1. } else { 1. };
        let pos = |u: f64, v: f64| {
            if along_z {
                [self.x + outward * v, self.z + u]
            } else {
                [self.x + u, self.z + outward * v]
            }
        };
        let hall = (w * rng.range(0.20, 0.46))
            .clamp(
                38.,
                if polar {
                    166.
                } else if civil {
                    93.
                } else {
                    122.
                },
            )
            .min(w * 0.64);
        let length = (d * rng.range(0.32, 0.65))
            .min(if polar { 112. } else { 94. })
            .max(19.)
            .min(d * 0.6);
        let seat = (w - hall) * rng.range(-0.62, 0.62);
        let apron = (-d * 0.21).max(-67.);
        let concourse = (apron + 26. + length).min(d - length);
        let space = if matches!(self.kind, "cargo" | "habitat" | "yards") && d > 130. {
            48.
        } else {
            31.
        };
        let court = (concourse - length - space).max(-d + 26.);
        self.hub = pos(seat * 0.42, court);
        let cap = match self.kind {
            "habitat" if polar => rng.range(52., 92.) + intensity * 95.,
            // Long-range landmarks only grow in a shared business centre.
            // Quantise the occupied storeys before allowing roof equipment.
            "habitat" => 12. + 4.2 * (rng.range(6., 13.) + intensity * rng.range(47., 94.)).round(),
            "power" => rng.range(65., 129.) + intensity * 78.,
            "plant" => rng.range(42., 99.) + intensity * 49.,
            "cargo" => rng.range(38., 86.),
            "array" => rng.range(23., 49.),
            _ => rng.range(36., 95.),
        } * sky;
        let cap = cap.min(if civil {
            40. + 90. * intensity
        } else if factory {
            58.
        } else {
            38.
        });
        let mut site = |u: f64, v: f64, a: f64, b: f64, height: f64, role: &'static str| {
            if a < 11. || b < 10. || u.abs() + a > w + 0.01 || v.abs() + b > d + 0.01 {
                return false;
            }
            let [x, z] = pos(u, v);
            let (hx, hz) = if along_z { (b, a) } else { (a, b) };
            if self
                .blocks
                .iter()
                .any(|q| (q[0] - x).abs() < hx + q[2] + 5. && (q[1] - z).abs() < hz + q[3] + 5.)
            {
                return false;
            }
            self.blocks.push([x, z, hx, hz, height.round().max(6.)]);
            self.uses.push(role);
            true
        };
        site(seat, concourse, hall, length, cap, self.kind);
        // The wings inherit the datum of the main building. Their floors
        // step down to the sidings and stop at different distances.
        let pitch = if polar {
            114.
        } else if civil {
            59.
        } else {
            87.
        };
        for sign in [-1., 1.] {
            let mut edge = seat + sign * hall;
            let mut shoulder = cap;
            let stop = w - rng.range(0., w * 0.16);
            for j in 0..6 {
                let gap = if polar {
                    rng.range(26., 58.)
                } else {
                    rng.range(14., 35.)
                };
                let rem = stop - edge * sign - gap;
                if rem < 32. {
                    break;
                }
                let u = (pitch * rng.range(0.58, 1.25)).min(rem * 0.5);
                let v = (length * rng.range(0.57, 1.11)).max(17.).min(d * 0.56);
                let mid = (concourse + length * rng.range(-0.48, 0.42))
                    .min(d - v)
                    .max(-d + v);
                let h = if j == 0 {
                    (cap * rng.range(0.35, 0.68)).max(15.)
                } else {
                    (shoulder * rng.range(0.5, 0.99)).max(12.)
                };
                let role = if j > 0 && (civil || factory) && rng.word().is_multiple_of(2) {
                    "cargo"
                } else {
                    self.kind
                };
                let centre = edge + sign * (gap + u);
                site(centre, mid, u, v, h, role);
                shoulder = h;
                edge = centre + sign * u;
            }
        }
        // Short service streets start where they can intersect the main
        // gallery. Keeping the entrance open makes the plan an E, a hook
        // or a staggered comb, never a block filling the surveyed rectangle.
        let pitch = if dense {
            37.
        } else if polar {
            86.
        } else {
            61.
        };
        let low = if dense { 11. } else { 17. };
        for side in [-1., 1.] {
            let start = if side > 0. {
                concourse + length
            } else {
                concourse - length
            };
            let mut row = start * side + rng.range(17., if polar { 52. } else { 32. });
            let stop = d - rng.range(0., d * 0.17);
            for k in 0..5 {
                let b = (pitch * rng.range(0.74, 1.29)).min((stop - row) * 0.5);
                if b < low {
                    break;
                }
                let v = (row + b) * side;
                let mut cursor = -w + rng.range(0., w * 0.38);
                let end = w - rng.range(0., w * 0.33);
                let near = if k == 0 { 1. } else { 0.68 };
                for j in 0..10 {
                    let a = (pitch * rng.range(0.58, 1.34)).min((end - cursor) * 0.5);
                    if a < low {
                        break;
                    }
                    let mut u = cursor + a;
                    cursor += 2. * a + rng.range(12., 31.);
                    if side < 0. {
                        let offset = (seat * 0.42 - u).abs() - a;
                        let gap = if k == 0 { 37. } else { 22. };
                        if offset < gap {
                            cursor = cursor.max(seat * 0.42 + gap);
                            continue;
                        }
                    }
                    let half = b * rng.range(0.64, 1.);
                    u += rng.range(-0.15, 0.15) * a;
                    let role = match (self.kind, j % 3, k) {
                        ("habitat", _, 0) if polar || !rng.word().is_multiple_of(4) => "habitat",
                        ("habitat", _, _) if dense => "habitat",
                        ("habitat", 0, _) | ("power", 0, _) => "yards",
                        ("plant", 0, _) | ("power", 2, _) => "plant",
                        ("power", _, _) => "array",
                        ("array", 0, _) => "array",
                        ("plant", _, _) | ("yards", _, _) if j % 2 == 1 => "cargo",
                        (_, _, _) if j == 0 => "yards",
                        _ => "cargo",
                    };
                    let h = match role {
                        "habitat" if dense => (cap * rng.range(0.13, 0.68)).min(267.),
                        "habitat" => cap * rng.range(0.28, 0.71),
                        "plant" => cap * rng.range(0.22, 0.74),
                        "array" => rng.range(14., 32.),
                        "cargo" => rng.range(14., 47.),
                        _ => rng.range(17., 39.),
                    };
                    site(u, v, a * 0.89, half, h * near, role);
                }
                row += 2. * b + rng.range(13., 37.);
            }
        }
        self.passages(polar, civil || factory);
        if civil || matches!(self.kind, "cargo" | "yards") {
            self.taxi_pad();
        }
    }

    fn taxi_pad(&mut self) {
        // Use the empty side of an existing forecourt. Leave a dedicated
        // loading stop clear of the approach and every service building.
        let room = |x: f64, z: f64| {
            self.blocks.iter().chain(&self.spans).fold(
                (self.half_x - (x - self.x).abs()).min(self.half_z - (z - self.z).abs()),
                |limit, b| {
                    limit.min(
                        ((x - b[0]).abs() - b[2])
                            .max(0.)
                            .hypot(((z - b[1]).abs() - b[3]).max(0.)),
                    )
                },
            )
        };
        let [x, z] = self.hub;
        for radius in [32., 24.] {
            if room(x, z) < radius + 6. {
                continue;
            }
            let mut best = 13.;
            for (a, b) in [(1., 0.), (0., 1.), (-1., 0.), (0., -1.)] {
                let dx = (radius + 20.) * a;
                let dz = (radius + 20.) * b;
                let clearance = (1..=4)
                    .map(|k| room(x + dx * f64::from(k) / 4., z + dz * f64::from(k) / 4.))
                    .fold(80., f64::min);
                if clearance > best {
                    self.pad = Some(radius);
                    self.stop = Some([x + dx, z + dz]);
                    best = clearance;
                }
            }
            if self.pad.is_some() {
                break;
            }
        }
    }
    // The foundation of a remote site is cut to the size of its equipment.
    // A single long head house with an off-axis workshop occupies a crest
    // far more naturally than a copy of the central district grid.
    fn station(&mut self, distance: usize) {
        let mut rng = Stream(self.seed);
        let rot = self.half_z > self.half_x;
        let (u, v) = if rot {
            (self.half_z, self.half_x)
        } else {
            (self.half_x, self.half_z)
        };
        let pos = |x: f64, z: f64, a: f64, b: f64, h: f64| {
            if rot {
                [self.x + z, self.z + x, b, a, h]
            } else {
                [self.x + x, self.z + z, a, b, h]
            }
        };
        let span = u * rng.range(0.36, 0.61);
        let width = (v * 0.38).min(48.);
        let height = if self.kind == "power" {
            rng.range(67., 112.)
        } else {
            rng.range(19., 61.)
        };
        self.blocks
            .push(pos(-u * 0.21, v * 0.26, span, width, height));
        self.uses.push(self.kind);
        let court = pos(-u * 0.25, -v * 0.44, 0., 0., 0.);
        self.hub = [court[0], court[1]];
        if distance < 2 && u > 82. {
            self.blocks
                .push(pos(u * 0.69, -v * 0.05, u * 0.21, v * 0.51, height * 0.61));
            self.uses.push("yards");
        }
        if distance == 0 && v > 87. {
            self.blocks
                .push(pos(-u * 0.64, -v * 0.54, u * 0.21, v * 0.19, 19.));
            self.uses.push("cargo");
        }
    }

    // Join facing walls only. Do not put two corridors through each other,
    // a third building or the open delivery court. All heights are relative
    // to the same survey as the manufacturing geometry.
    fn passages(&mut self, polar: bool, linked: bool) {
        for (i, b) in self.blocks.iter().enumerate().skip(1) {
            if self.uses.get(i) == Some(&"array") {
                continue;
            }
            let mut best = None;
            let mut nearest = if polar {
                150.
            } else if linked {
                91.
            } else {
                37.
            };
            for (j, a) in self.blocks[..i].iter().enumerate() {
                if self.uses.get(j) == Some(&"array") {
                    continue;
                }
                let roof = (a[4].min(b[4]) * 0.48)
                    .floor()
                    .min(if polar { 81. } else { 119. });
                if roof < 15. {
                    continue;
                }
                for k in 0..2 {
                    let l = 1 - k;
                    let gap = (b[k] - a[k]).abs() - a[k + 2] - b[k + 2];
                    let lo = (b[l] - b[l + 2]).max(a[l] - a[l + 2]);
                    let hi = (b[l] + b[l + 2]).min(a[l] + a[l + 2]);
                    if gap < 8. || gap >= nearest || hi - lo < 19. {
                        continue;
                    }
                    let width =
                        ((hi - lo) * 0.28)
                            .min(roof * 0.33)
                            .min(if polar { 23. } else { 13. });
                    let mut span = [0., 0., 0., 0., roof];
                    span[k] = a[k] + (b[k] - a[k]).signum() * (a[k + 2] + gap * 0.5);
                    span[l] = (lo + hi) * 0.5;
                    span[k + 2] = gap * 0.5;
                    span[l + 2] = width;
                    let overlap = |c: &Block| {
                        (span[0] - c[0]).abs() + 0.05 < span[2] + c[2]
                            && (span[1] - c[1]).abs() + 0.05 < span[3] + c[3]
                    };
                    if self.blocks.iter().chain(self.spans.iter()).any(overlap)
                        || overlap(&[self.hub[0], self.hub[1], 13., 13., 1.])
                    {
                        continue;
                    }
                    nearest = gap;
                    best = Some((j, width, span));
                }
            }
            if let Some((j, width, span)) = best {
                self.bridge.push((j, i, span[4], width));
                self.spans.push(span);
            }
        }
    }
}

// The same survey drives the opening machinery and ground markings in the
// client. Never fill an elevator shaft with a solid roof proxy. Each lane has
// four walls and a clear, ground-level landing deck in the middle. The doors
// retract before the ship reaches the rim, including on a vertical approach.
#[derive(Deserialize)]
struct GravingDock {
    x: f64,
    z: f64,
    u: f64,
    v: f64,
    roof: f64,
    depth: f64,
    wing: f64,
    end: f64,
    leaves: u8,
}

#[derive(Deserialize)]
struct Airfield {
    capital: Option<GravingDock>,
    bays: Vec<[f64; 2]>,
    terraces: Vec<[f64; 7]>,
    pads: Vec<[f64; 2]>,
    piers: Vec<[f64; 6]>,
    areas: Vec<[f64; 4]>,
    carrier: Option<[f64; 4]>,
}
#[derive(Deserialize)]
struct Airfields {
    alpine: Airfield,
    ice: Airfield,
    badlands: Airfield,
}

fn airfield(theme: Theme) -> Result<Airfield, String> {
    let fields: Airfields = serde_json::from_str(include_str!(
        "../../../web/src/sandbox/berths/airfields.json"
    ))
    .map_err(|e| e.to_string())?;
    Ok(match theme {
        Theme::Ice => fields.ice,
        Theme::Badlands => fields.badlands,
        _ => fields.alpine,
    })
}

// Mobile service parties only move once the vehicle has made contact,
// when this simulation is already at rest. The traffic chart and flight
// collision both see the equipment at the receiving stop.
fn service_kit(theme: Theme) -> Result<Vec<[f64; 8]>, String> {
    type Row = (
        f64,
        f64,
        f64,
        f64,
        f64,
        f64,
        serde::de::IgnoredAny,
        serde::de::IgnoredAny,
        f64,
    );
    #[derive(Deserialize)]
    struct Survey {
        ice: Vec<Row>,
        badlands: Vec<Row>,
        alpine: Vec<Row>,
    }
    let chart: Survey = serde_json::from_str(include_str!(
        "../../../web/src/sandbox/servicing/footprints.json"
    ))
    .map_err(|e| e.to_string())?;
    let entries = match theme {
        Theme::Ice => chart.ice,
        Theme::Badlands => chart.badlands,
        _ => chart.alpine,
    };
    Ok(entries
        .into_iter()
        .map(|(x, z, u, v, y, h, _, _, turn)| {
            let (s, c) = (turn * std::f64::consts::FRAC_PI_2).sin_cos();
            [x, z, u, v, y, h, c, s]
        })
        .collect())
}

impl Airfield {
    /// What no road may cross, with room for a truck: piers, terraces, stands
    /// and docks. Kept equal to `berths/reserve.ts`.
    fn reserved(&self) -> Vec<[f64; 4]> {
        let piers = self.piers.iter().map(|&[x, z, u, v, ..]| [x, z, u, v]);
        let terraces = self.terraces.iter().map(|&[x, z, u, v, ..]| [x, z, u, v]);
        let bays = self.bays.iter().map(|&[x, z]| [x, z, 108., 103.]);
        let pads = self.pads.iter().map(|&[x, z]| [x, z, 80., 80.]);
        let dock = self.capital.iter().map(|d| [d.x, d.z, d.wing, d.end]);
        let carrier = self.carrier.iter().map(|&[x, z, r, _]| [x, z, r, r]);
        piers
            .chain(terraces)
            .chain(bays)
            .chain(pads)
            .chain(dock)
            .chain(carrier)
            .map(|[x, z, u, v]| [x, z, u + 14., v + 14.])
            .collect()
    }
    fn grade(&self, plan: &Plan, recipe: &mut Definition, axis: &[f64], solids: &mut Vec<Block>) {
        // Extend to the next sample on either side of each plaza. This
        // keeps the full perimeter level even on the coarsest contact mesh.
        for &[x, z, u, v] in &self.areas {
            let extend = |p: f64, r: f64| {
                let west = axis.partition_point(|&q| q < p - r - 1.) - 1;
                let east = axis.partition_point(|&q| q <= p + r + 1.);
                (p - axis[west]).max(axis[east] - p) + 2.
            };
            recipe.grades.push(Grade {
                id: 1000 + recipe.grades.len() as u32,
                priority: 0,
                direction: plan.direction(recipe.radius_m, x, z).into(),
                yaw_rad: 0.,
                half_extent_m: [extend(x, u), extend(z, v)],
                shoulder_m: 758.,
                elevation_m: APRON_M,
            });
        }
        if let Some(ref dock) = self.capital {
            // Carve into actual terrain. Extend one survey sample beyond
            // either wall so interpolation never raises the receiving floor.
            let cut = |p: f64, clear: f64| {
                let west = axis.partition_point(|&q| q < p - clear - 1.) - 1;
                let east = axis.partition_point(|&q| q <= p + clear + 1.);
                (p - axis[west]).max(axis[east] - p) + 1.
            };
            recipe.grades.push(Grade {
                id: 4100,
                priority: 4,
                direction: plan.direction(recipe.radius_m, dock.x, dock.z).into(),
                yaw_rad: 0.,
                half_extent_m: [cut(dock.x, dock.u), cut(dock.z, dock.v)],
                shoulder_m: 12.,
                elevation_m: APRON_M - dock.depth,
            });
            // Wide buttresses span the cut. The ribs and retracted leaves
            // are outside the full-height vertical flight envelope.
            let side = 0.5 * (dock.wing - dock.u);
            let end = 0.5 * (dock.end - dock.v);
            for s in [-1., 1.] {
                solids.push([
                    dock.x + s * (dock.u + side),
                    dock.z,
                    side,
                    dock.v,
                    dock.roof + 23.,
                ]);
                solids.push([
                    dock.x,
                    dock.z + s * (dock.v + end),
                    dock.wing,
                    end,
                    dock.roof + 17.,
                ]);
                // The third retracting leaf rides above the concrete cap.
                // Only the strip from the sill to the last guide is higher.
                // The two lanes retain their full vertical clearance.
                if dock.leaves == 3 {
                    solids.push([
                        dock.x,
                        dock.z + s * (dock.v + 25.),
                        dock.wing - 68.,
                        25.,
                        dock.roof + 23.,
                    ]);
                }
                // The projector housings above the end bearings have
                // individual footprints and leave the full throat clear.
                for k in [-1., 1.] {
                    solids.push([
                        dock.x + k * (dock.u + 38.),
                        dock.z + s * (dock.v + 56.),
                        2.2,
                        2.2,
                        dock.roof + 26.6,
                    ]);
                }
            }
        }
        for &[x, z, u, v, h, _] in &self.piers {
            solids.push([x, z, u, v, h]);
        }
        for &[x, z] in &self.bays {
            for s in [-1., 1.] {
                solids.push([x + s * 84., z, 24., 103., 142.]);
                solids.push([x, z + s * 81.5, 60., 21.5, 112.]);
            }
        }
    }
}

// Passenger side of each terminal, on a different side from heavy launch
// operations and the flight path. Both the road search and density field
// use this interchange.
pub(super) fn centre(theme: Theme) -> [f64; 2] {
    match theme {
        Theme::Ice => [2990., 330.],
        Theme::Badlands => [2160., -1230.],
        _ => [2320., -235.],
    }
}
fn apron(theme: Theme) -> (f64, f64, f64, f64, &'static str) {
    match theme {
        Theme::Ice => (
            0.,
            0.,
            2190.,
            1860.,
            include_str!("../../../web/src/sandbox/port/layout-ice.json"),
        ),
        Theme::Badlands => (
            0.,
            0.,
            1710.,
            1610.,
            include_str!("../../../web/src/sandbox/copper/layout.json"),
        ),
        _ => (
            180.,
            20.,
            1615.,
            1305.,
            include_str!("../../../web/src/sandbox/port/layout.json"),
        ),
    }
}

/// What a port is made from.
pub(super) struct Plan {
    layout: Theme,
    seed: u32,
    sea_m: Option<f64>,
    /// Its chart. All that it consists of is given in metres on it.
    seat: Option<Seat>,
}

impl Plan {
    pub fn of(key: WorldKey) -> Result<Self, String> {
        let seat = key.place.map(Seat::new).transpose()?;
        let seed = if key.globe {
            let up = seat.map_or(Vec3::x(), |s| s.up);
            let radius_m = gravity_environment::planet::globe::RADIUS_M;
            home::port_near(up, radius_m)?
                .ok_or("no spaceport stands here")?
                .seed
        } else {
            key.seed
        };
        Ok(Self {
            layout: key.theme,
            seed,
            sea_m: key.sea_level_m(),
            seat,
        })
    }
    /// Direction from the middle of the planet to a place of the chart.
    fn direction(&self, radius_m: f64, x: f64, z: f64) -> Vec3 {
        let v = Vec3::new(radius_m, x, -z);
        self.seat.map_or(v, |s| s.planet(v)).normalize()
    }
}

fn hub(plan: &Plan, radius_m: f64) -> Grade {
    let (x, z, w, d, _) = apron(plan.layout);
    Grade {
        id: 1,
        priority: 0,
        direction: plan.direction(radius_m, x, z).into(),
        yaw_rad: 0.,
        half_extent_m: [w, d],
        shoulder_m: 1850.,
        elevation_m: APRON_M,
    }
}

// Lower edge of districts/viaduct.ts in its native 20 m frame. Evaluate
// at the outermost possible point in the sweep, where the arch is lowest.
// The piers and braces stand only along the centre of each end of a span.
fn viaduct_bottom(theme: Theme, along: f64, across: f64) -> f64 {
    if along >= 8.215 && across <= 6.055 {
        return 0.;
    }
    let centre = if theme == Theme::Ice { 15.1 } else { 16.68 } - 0.97 - 1.66;
    let arch = if along <= 4.6 {
        centre
    } else if along < 6.8 {
        centre + (9.77 - centre) * (along - 4.6) / 2.2
    } else {
        9.77 + (6.49 - 9.77) * (along - 6.8) / 3.2
    };
    if across <= 0.66 && along >= 6.45 {
        arch.min(12.26 - (along - 6.45) * 9. / 2.32)
    } else {
        arch
    }
}

impl Site {
    /// Loose rock clearance reads only road sections and district parcels.
    /// Keep the normal site header so the client can use its site decoder.
    pub(super) fn rubble_plan(&self) -> Result<String, String> {
        #[derive(Serialize)]
        struct Clearance<'a> {
            version: u8,
            base: f64,
            central: &'a [Block],
            districts: &'a [District],
            roads: &'a [Section],
        }
        serde_json::to_string(&Clearance {
            version: self.version,
            base: self.base,
            central: &self.central,
            districts: &self.districts,
            roads: &self.roads,
        })
        .map_err(|e| e.to_string())
    }

    pub(super) fn empty(theme: Theme) -> Self {
        Self {
            version: 2,
            theme,
            base: APRON_M,
            central: vec![],
            services: vec![],
            pads: vec![],
            terraces: vec![],
            extent: [0.; 2],
            districts: vec![],
            roads: vec![],
            town: Default::default(),
        }
    }

    fn field(
        plan: &Plan,
        recipe: &mut Definition,
        axis: &[f64],
    ) -> Result<(Self, Airfield), String> {
        let mut site = Self::empty(plan.layout);
        recipe.grades.push(hub(plan, recipe.radius_m));
        let (_, _, _, _, json) = apron(plan.layout);
        site.central = serde_json::from_str(json).map_err(|e| e.to_string())?;
        let field = airfield(plan.layout)?;
        field.grade(plan, recipe, axis, &mut site.central);
        // Flat deck targets are circles within the clear openings. The
        // surrounding structures remain solid even below an advertised roof.
        site.pads.push([0., 0., 40.]);
        if let Some(ref dock) = field.capital {
            site.pads.push([dock.x, dock.z, dock.u - 58.]);
        }
        site.terraces.clone_from(&field.terraces);
        site.pads.extend(
            field
                .terraces
                .iter()
                .map(|&[x, z, _, _, _, _, r]| [x, z, r]),
        );
        site.pads
            .extend(field.pads.iter().map(|&[x, z]| [x, z, 40.]));
        site.pads
            .extend(field.bays.iter().map(|&[x, z]| [x, z, 50.]));
        if matches!(plan.layout, Theme::Ice | Theme::Badlands) {
            #[derive(Deserialize)]
            struct Mounts {
                ice: Vec<Block>,
                badlands: Vec<Block>,
            }
            let mounts: Mounts = serde_json::from_str(include_str!(
                "../../../web/src/sandbox/launchworks/clearance.json"
            ))
            .map_err(|e| e.to_string())?;
            site.central.extend(if plan.layout == Theme::Ice {
                mounts.ice
            } else {
                mounts.badlands
            });
        }
        site.services = service_kit(plan.layout)?;
        site.extent = site.central.iter().fold([0_f64; 2], |[u, v], b| {
            [u.max(b[0].abs() + b[2]), v.max(b[1].abs() + b[3])]
        });
        Ok((site, field))
    }

    /// `laid` are the roads of this very site, if another thread planned them.
    pub fn design(
        plan: &Plan,
        recipe: &mut Definition,
        axis: &[f64],
        laid: Option<Vec<Section>>,
    ) -> Result<Self, String> {
        let (mut site, field) = Self::field(plan, recipe, axis)?;
        let (cx, cz, cw, cd, _) = apron(plan.layout);
        let source = recipe.clone().build()?;
        // Lots lie close together. What one probe works out saves time for the
        // next and never changes a height.
        let mut memo = Memo::default();
        let (salt, count, sky, kinds) = match plan.layout {
            Theme::Ice => (
                0xdb1e_09e3,
                44,
                0.84,
                [
                    "array", "power", "plant", "cargo", "habitat", "array", "yards", "power",
                ],
            ),
            Theme::Badlands => (
                0x20fa_7715,
                51,
                1.12,
                [
                    "plant", "plant", "power", "yards", "cargo", "habitat", "array", "power",
                ],
            ),
            _ => (
                0xf09c_0e43,
                49,
                1.,
                [
                    "habitat", "cargo", "habitat", "yards", "power", "plant", "array", "cargo",
                ],
            ),
        };
        // A taxi court may share an address with a warehouse but its
        // entire approach must be open. Keep these primary pads out of
        // the air rights of the terminal before committing terrain grades.
        let approaches = boroughs::footprint(plan.layout, false)?;
        let mut stream = Stream(plan.seed ^ salt);
        // Concentrate the urban fabric on the radial transport corridors
        // of each port. Keep the longitudinal approach and the starting
        // survey cameras free, including under alternative planet seeds.
        for i in 0..1150 {
            let arm = (i % 9) as f64;
            let r = stream.range(2140., 8250.);
            let phi = match plan.layout {
                Theme::Ice => arm * 1.4 + 0.31 - r * 0.00011,
                Theme::Badlands => arm * 0.76 + 0.13 + r * 0.000034,
                _ => arm * 0.704 + 0.18 + (r * 0.00038).sin() * 0.18,
            } + stream.range(-0.09, 0.09);
            let (s, c) = phi.sin_cos();
            let (x, half_x) = parcel(axis, c * r, stream.range(122., 433.));
            let (z, half_z) = parcel(axis, s * r, stream.range(120., 395.));
            // Adjacent parcels cannot share a support vertex or feather a
            // retaining wall into a neighbor's flat.
            if approaches.iter().any(|&[a, b, u, v]| {
                (x - a).abs() < half_x + u + 32. && (z - b).abs() < half_z + v + 32.
            }) || x.abs() < half_x + 330.
                || ((x - cx).abs() < cw + half_x + 302. && (z - cz).abs() < cd + half_z + 302.)
                || field.areas.iter().any(|&[u, v, w, h]| {
                    (x - u).abs() < half_x + w + 287. && (z - v).abs() < half_z + h + 287.
                })
                || (plan.layout == Theme::Ice
                    && (x + 2800.).abs() < half_x + 330.
                    && (z + 2750.).abs() < half_z + 330.)
                || site.districts.iter().any(|d| {
                    (d.x - x).abs() < d.half_x + half_x + 275.
                        && (d.z - z).abs() < d.half_z + half_z + 275.
                })
            {
                continue;
            }
            let Some(mut base) = datum(plan, &source, &mut memo, [x, z, half_x, half_z])? else {
                continue;
            };
            // The level ground lies 3 m below the slab. Keep it out of the
            // water, and dry when waves run up the bank.
            if let Some(sea) = plan.sea_m {
                base = base.max(sea + 8.);
            }
            let d = District {
                x,
                z,
                half_x,
                half_z,
                base,
                kind: kinds[(stream.word() % 8) as usize],
                seed: stream.word(),
                outpost: false,
                open_ground: true,
                hub: [x, z],
                core: 0,
                pad: None,
                stop: None,
                uses: vec![],
                bridge: vec![],
                spans: vec![],
                blocks: vec![],
            };

            recipe.grades.push(Grade {
                id: 2 + site.districts.len() as u32,
                priority: 1,
                direction: plan.direction(recipe.radius_m, x, z).into(),
                yaw_rad: 0.,
                half_extent_m: [half_x + 10., half_z + 10.],
                shoulder_m: 253.,
                elevation_m: base - 3.,
            });
            site.districts.push(d);
            if site.districts.len() == count {
                break;
            }
        }
        // These are jobs, goods yards and neighbourhood services. The
        // skyline is allocated later, after streets and neighbours exist.
        let [px, pz] = centre(plan.layout);
        for d in &mut site.districts {
            let r = (d.x - px).hypot(d.z - pz);
            let strength = (1. - r / 2150.).max(0.) * 0.32;
            if r < 1650. {
                d.kind = "habitat";
            } else if d.kind == "habitat" && d.x.hypot(d.z) > 5470. {
                d.kind = if d.seed & 1 == 1 { "yards" } else { "cargo" };
            }
            d.campus(plan.layout, sky, strength);
            if let Some(r) = d.pad {
                site.pads.push([d.hub[0], d.hub[1], r]);
            }
        }
        // Outside the trunk road network, a chain of pump, radio and
        // survey sites follows low-relief saddles. Use a separate stream so
        // extending the range never reshuffles buildings closer to town.
        let mut outer = Stream(plan.seed ^ salt ^ 0x658b_f82d);
        let mut occupied: Vec<[f64; 4]> = vec![];
        for i in 0..900 {
            if site.districts.len() >= (count + 14).min(64) {
                break;
            }
            let remote = occupied.len() % 3;
            let radius = outer.range(9300., 12150.) + 2700. * remote as f64;
            let bearing = (i % 11) as f64 * 2.4 + outer.range(-0.32, 0.32);
            let (sin, cos) = bearing.sin_cos();
            // The physical grade still covers a whole mesh cell. The
            // outpost itself occupies a smaller ledge within that cell.
            let (x, u) = parcel(axis, radius * cos, 94.);
            let (z, v) = parcel(axis, radius * sin, 94.);
            let separation = |a: f64, b: f64, w: f64, h: f64| {
                (x - a).abs() < u + w + 484. && (z - b).abs() < v + h + 484.
            };
            if x.abs() < u + 390.
                || u < 61.
                || v < 61.
                || occupied.iter().any(|&[a, b, w, h]| separation(a, b, w, h))
                || site
                    .districts
                    .iter()
                    .any(|d| separation(d.x, d.z, d.half_x, d.half_z))
            {
                continue;
            }
            let Some(mut base) = datum(plan, &source, &mut memo, [x, z, u, v])? else {
                continue;
            };
            if let Some(sea) = plan.sea_m {
                base = base.max(sea + 8.);
            }
            let half_x = u.min(outer.range(73., 186. - 37. * remote as f64));
            let half_z = v.min(outer.range(71., 154. - 35. * remote as f64));
            let kind = match (plan.layout, outer.word() % 6) {
                (_, 0) | (Theme::Ice, 1 | 2) | (Theme::Badlands, 2) => "array",
                (_, 3) | (Theme::Ice, 4) => "power",
                (Theme::Badlands, 1 | 4) => "plant",
                (_, 1) => "habitat",
                (_, 5) => "yards",
                _ => "cargo",
            };
            let mut d = District {
                x,
                z,
                half_x,
                half_z,
                base,
                kind,
                seed: outer.word(),
                outpost: true,
                open_ground: true,
                hub: [x, z],
                core: 0,
                pad: None,
                stop: None,
                uses: vec![],
                bridge: vec![],
                spans: vec![],
                blocks: vec![],
            };
            d.station(remote);
            occupied.push([x, z, u, v]);
            recipe.grades.push(Grade {
                id: 2 + site.districts.len() as u32,
                priority: 1,
                direction: plan.direction(recipe.radius_m, x, z).into(),
                yaw_rad: 0.,
                half_extent_m: [u + 10., v + 10.],
                shoulder_m: 367.,
                elevation_m: base - 3.,
            });
            site.districts.push(d);
        }
        site.roads = match laid {
            Some(roads) => roads,
            None => site.connect(plan, recipe, &field, [cx, cz, cw, cd])?,
        };
        recipe.roads = Some(Network {
            id: ROADS,
            direction: plan.direction(recipe.radius_m, 0., 0.).into(),
            roads: site.roads.iter().map(Section::built).collect(),
        });
        Ok(site)
    }

    /// Plan the roads on the land with all parcels level.
    fn connect(
        &self,
        plan: &Plan,
        recipe: &Definition,
        field: &Airfield,
        [cx, cz, cw, cd]: [f64; 4],
    ) -> Result<Vec<Section>, String> {
        let graded = recipe.clone().build()?;
        let mut memo = Memo::default();
        // Level ground: the plazas of the port, then the parcels.
        let plaza = |&[x, z, u, v]: &[f64; 4]| Parcel {
            x,
            z,
            half: [u, v],
            stop: None,
        };
        let mut parcels: Vec<_> = field.areas.iter().map(plaza).collect();
        let mut blocked = field.reserved();
        for [x, z, u, v] in boroughs::footprint(plan.layout, true)? {
            blocked.push([x, z, u + 14., v + 14.]);
        }
        for [x, z, r] in boroughs::railway(plan, recipe.globe.is_some())? {
            blocked.push([x, z, r, r]);
        }
        for d in &self.districts {
            parcels.push(Parcel {
                x: d.x,
                z: d.z,
                half: [d.half_x + 10., d.half_z + 10.],
                stop: (!d.outpost).then(|| d.stop.unwrap_or(d.hub)),
            });
            let halls = d.blocks.iter().map(|&[x, z, u, v, _]| [x, z, u, v]);
            let pad = d.pad.map(|r| [d.hub[0], d.hub[1], r, r]);
            blocked.extend(
                halls
                    .chain(pad)
                    .map(|[x, z, u, v]| [x, z, u + 10., v + 10.]),
            );
        }
        let hub = Some(Parcel {
            x: cx,
            z: cz,
            half: [cw, cd],
            stop: None,
        });
        Ok(roads::plan(
            plan.layout,
            &parcels,
            &blocked,
            hub,
            plan.sea_m,
            |x, z, detail_m| {
                let n = plan.direction(recipe.radius_m, x, z);
                graded
                    .planning_height(n, detail_m.max(super::CELL_M), &mut memo)
                    .unwrap_or(f64::NAN)
            },
        ))
    }
    pub fn roads(&self) -> &[Section] {
        &self.roads
    }

    // The outer guard band catches lateral strikes. Only the broad
    // load-bearing surface inside the bevel is a horizontal landing floor.
    pub(super) fn deck_surface(&self, x: f64, z: f64, roof: f64) -> bool {
        self.deck_within([x, z], [0.; 2], [roof; 2])
    }
    /// Bounds the same usable landing surfaces as `deck_surface`. When
    /// the body has its own swept volume, unrelated walls cannot force
    /// repeated subdivision of the terrain and leg clearance test.
    pub(super) fn deck_within(
        &self,
        [x, z]: [f64; 2],
        [dx, dz]: [f64; 2],
        [low, high]: [f64; 2],
    ) -> bool {
        self.town.deck_within([x, z], [dx, dz], [low, high])
            || self.terraces.iter().any(|&[a, b, w, d, cut, h, _]| {
                let u = ((x - a).abs() - dx).max(0.) + 4.;
                let v = ((z - b).abs() - dz).max(0.) + 4.;
                (low..=high).contains(&(self.base + h)) && u <= w && v <= d && u + v <= w + d - cut
            })
    }
    pub fn peak(&self) -> f64 {
        if self.central.is_empty() {
            return 0.;
        }
        let high = |blocks: &[Block]| blocks.iter().map(|b| b[4]).fold(0., f64::max);
        self.districts
            .iter()
            .map(|d| d.base + high(&d.blocks))
            .fold(
                self.town.peak().max(self.base + high(&self.central)),
                f64::max,
            )
    }
    /// Highest obstruction overlapping a rectangular sweep. Footprints use
    /// the vehicle-centre safety margins already present in the chart.
    pub fn roof(&self, x: f64, z: f64, dx: f64, dz: f64) -> f64 {
        self.roof_below(x, z, dx, dz, f64::INFINITY)
    }
    pub fn roof_below(&self, x: f64, z: f64, dx: f64, dz: f64, top_m: f64) -> f64 {
        let overlaps =
            |p: f64, q: f64, w: f64, d: f64| (x - p).abs() <= w + dx && (z - q).abs() <= d + dz;
        let maximum = |blocks: &[Block], base: f64, mut top: f64| {
            for &[p, q, w, d, h] in blocks {
                if base + h > top && overlaps(p, q, w, d) {
                    top = base + h;
                }
            }
            top
        };
        let mut top = self.town.roof_below(x, z, dx, dz, top_m);
        if overlaps(0., 0., self.extent[0], self.extent[1]) {
            top = top.max(
                self.base
                    + port_contact::roof_below(
                        self.theme,
                        &self.central,
                        [x, z],
                        [dx, dz],
                        top_m - self.base,
                    ),
            )
        }
        // Test the two axes of the swept chart box followed by the
        // two axes of the part. An axis-aligned approximation alone
        // would make invisible corners on the diagonal service roads.
        for &[a, b, w, d, y, h, c, s] in &self.services {
            if self.base + y + h <= top || (a - x).abs() > w + d + dx || (b - z).abs() > w + d + dz
            {
                continue;
            }
            let (m, n) = (c.abs(), s.abs());
            let (p, q) = (x - a, z - b);
            if overlaps(a, b, m * w + n * d, n * w + m * d)
                && (c * p - s * q).abs() <= w + m * dx + n * dz
                && (s * p + c * q).abs() <= d + n * dx + m * dz
            {
                top = self.base + y + h;
            }
        }
        // A support rectangle clipped by four 45 degree edge planes. The
        // same half-spaces define visible bevels and swept contact. Side
        // impacts stay solid, even when approaching a clipped corner.
        for &[a, b, w, d, cut, h, _] in &self.terraces {
            let u = (x - a).abs() - dx;
            let v = (z - b).abs() - dz;
            if u <= w && v <= d && u + v <= w + d - cut {
                top = top.max(self.base + h);
            }
        }
        for d in &self.districts {
            if overlaps(d.x, d.z, d.half_x, d.half_z) {
                top = maximum(&d.blocks, d.base, top);
                for (&[a, b, w, v, h], &(i, j, _, _)) in d.spans.iter().zip(&d.bridge) {
                    if top >= d.base + h || !overlaps(a, b, w, v) {
                        continue;
                    }
                    let (u, p) = (d.blocks[i], d.blocks[j]);
                    let east = (x - a).abs();
                    let south = (z - b).abs();
                    let (along, across) = if (u[1] - p[1]).abs() >= u[3] + p[3] {
                        ((south + dz) / v, (east - dx) / w)
                    } else {
                        ((east + dx) / w, (south - dz) / v)
                    };
                    let floor = viaduct_bottom(self.theme, 10. * along.min(1.), 10. * across);
                    // District geometry sits on an embedded bearing course.
                    if top_m >= d.base - 3.42 + (h + 3.42) * floor / 20. {
                        top = d.base + h;
                    }
                }
                if let Some([a, b, u, v, h]) = d.tender()
                    && overlaps(a, b, u, v)
                {
                    top = top.max(h);
                }
            }
        }
        top
    }
}

fn parcel(axis: &[f64], center: f64, half: f64) -> (f64, f64) {
    let nearest = |x| {
        let i = axis.partition_point(|&v| v < x);
        if axis[i] - x < x - axis[i - 1] {
            i
        } else {
            i - 1
        }
    };
    let i = nearest(center - half);
    let j = nearest(center + half).max(i + 1);
    let (a, b) = (axis[i], axis[j]);
    ((a + b) / 2., (b - a) / 2. - 6.)
}
fn datum(
    plan: &Plan,
    planet: &Planet,
    memo: &mut Memo,
    [x, z, w, d]: [f64; 4],
) -> Result<Option<f64>, String> {
    let r = planet.definition().radius_m;
    let mut lo = f64::INFINITY;
    let mut hi = 0_f64;
    let mut mean = 0.;
    for (u, v) in [
        (x, z),
        (x - w, z - d),
        (x + w, z - d),
        (x + w, z + d),
        (x - w, z + d),
    ] {
        let h = planet.view_height(plan.direction(r, u, v), CELL_M, memo)?;
        lo = lo.min(h);
        hi = hi.max(h);
        mean += h * 0.2;
    }
    if hi - lo > 387. {
        return Ok(None);
    }
    Ok(Some((mean.round() + 8.).min(planet.definition().relief_m)))
}

impl super::World {
    pub(crate) fn on_landing_pad(&self, [east, south]: [f64; 2]) -> bool {
        self.facilities
            .pads
            .iter()
            .any(|&[x, z, r]| (east - x).powi(2) + (south - z).powi(2) <= r * r)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::{Value, json};

    // A 100 m span above a real terrain lattice. The middle of the
    // court is clear under it, and the piers overlap the back of the arch.
    pub(super) fn court(base: f64) -> District {
        District {
            x: 0.,
            z: 0.,
            half_x: 120.,
            half_z: 120.,
            base,
            kind: "plant",
            seed: 2,
            outpost: false,
            open_ground: true,
            hub: [80., 80.],
            pad: None,
            stop: None,
            core: 0,
            uses: vec!["cargo", "cargo"],
            bridge: vec![(0, 1, 80., 10.)],
            spans: vec![[0., 0., 50., 10., 80.]],
            blocks: vec![[-72., 0., 22., 34., 172.], [72., 0., 22., 34., 172.]],
        }
    }

    #[test]
    fn district_arch_clearance_tracks_span_orientation_bearing_course_and_swept_width() {
        let mut s = Site::empty(Theme::Alpine);
        s.districts.push(court(100.));
        let underside = 100. - 3.42 + (80. + 3.42) * (16.68 - 0.97 - 1.66) / 20.;
        for swap in [false, true] {
            let roof = |x: f64, z: f64, w: f64, h: f64| {
                if swap {
                    s.roof_below(z, x, 0., w, h)
                } else {
                    s.roof_below(x, z, w, 0., h)
                }
            };
            assert_eq!(roof(0., 0., 0., underside - 0.01), f64::NEG_INFINITY);
            assert_eq!(roof(0., 0., 0., underside + 0.01), 180.);
            assert_eq!(roof(0., 0., 42., 111.), 180.);
            assert_eq!(roof(42., 0., 0., 111.), 180.);
            assert_eq!(roof(42., 8., 0., 111.), f64::NEG_INFINITY);
            // The diagonal brace crosses 38 m at 129 m ASL, with the
            // surrounding underside still at about 134 m ASL.
            assert_eq!(roof(38., 0., 0., 131.), 180.);
            assert_eq!(roof(38., 4., 0., 131.), f64::NEG_INFINITY);
            assert_eq!(roof(55., 0., 0., 110.), 272.);
            assert_eq!(s.roof(0., 0., 0., 0.), 180.);
            let d = &mut s.districts[0];
            for lot in d.blocks.iter_mut().chain(&mut d.spans) {
                lot.swap(0, 1);
                lot.swap(2, 3);
            }
        }
    }

    #[test]
    fn sweep_passes_under_a_viaduct_but_stops_on_piers_and_the_underside_in_both_directions() {
        let key = WorldKey {
            theme: Theme::Dune,
            seed: 7,
            globe: false,
            town: false,
            place: None,
            port: false,
            day: 0,
        };
        let mut w = key
            .world(
                key.recipe().unwrap().build().unwrap(),
                Site::empty(key.theme),
            )
            .unwrap();
        let w = std::rc::Rc::get_mut(&mut w).unwrap();
        w.key.port = true;
        let base = w.land.as_ref().unwrap().height_bounds_m()[1] + 135.;
        let r = w.planet.definition().radius_m;
        w.facilities.central.push([600., 600., 1., 1., 1.]);
        w.facilities.districts.push(court(base));
        let point = |x: f64, z: f64, h: f64| Vec3::new(r, x, -z).normalize() * (r + base + h);
        let hit = |a: Vec3, b: Vec3| {
            w.sweep(
                [a, b],
                [b - a, b - a],
                0.,
                0.,
                0.,
                (1e-6, 5., |v| if v.x > 0. { 2. } else { 4. }),
            )
            .unwrap()
            .map(|(low, high)| {
                assert!((high - low) < 1e-7);
                a + (b - a) * high
            })
        };
        for side in [-1., 1.] {
            assert!(hit(point(0., side * 100., 20.), point(0., -side * 100., 20.)).is_none());
            let clip = hit(point(43., side * 100., 15.), point(43., -side * 100., 15.)).unwrap();
            assert!((clip.z.abs() - 6.055).abs() < 0.01);
            let through = hit(point(0., side * 100., 66.), point(0., -side * 100., 66.)).unwrap();
            assert!((through.z.abs() - 10.).abs() < 0.01);
        }
        let (low, high) = (point(0., 0., 10.), point(0., 0., 100.));
        let below = hit(low, high).unwrap();
        let above = hit(high, low).unwrap();
        let underside = base - 3.42 + (80. + 3.42) * (16.68 - 0.97 - 1.66) / 20.;
        assert!((below.norm() + 4. - r - underside).abs() < 0.001);
        assert!((above.norm() - 2. - r - base - 80.).abs() < 0.001);
        assert!(w.support_for(below, 0., 4.).unwrap().obstruction);
        assert!(!w.support_for(low, 0., 4.).unwrap().obstruction);
        // The vertical landing search must never target the opening.
        assert!(w.support(low, 0.).unwrap().obstruction);
        assert_eq!(w.spot([0., 0.]).unwrap().height, base + 80.);

        // A flight with convex contact handles the same pier separately.
        // The gear must still stop on an available raised landing surface.
        w.facilities
            .terraces
            .push([0., 60., 30., 26., 4., base + 20. - APRON_M, 20.]);
        let floor = |a: Vec3, b: Vec3| {
            w.sweep_floor(
                [a, b],
                [b - a; 2],
                0.,
                0.,
                0.,
                (1e-6, 5., |v| if v.x > 0. { 2. } else { 4. }),
            )
            .unwrap()
            .map(|(_, f)| a + (b - a) * f)
        };
        assert!(floor(point(43., 100., 15.), point(43., -100., 15.)).is_none());
        assert!(floor(high, low).is_none());
        let on_deck = floor(point(0., 60., 80.), point(0., 60., 10.)).unwrap();
        assert!((on_deck.norm() - 2. - r - base - 20.).abs() < 0.001);
        assert!(floor(point(0., 60., 12.), point(0., 60., 19.)).is_none());
    }

    #[test]
    fn rubble_plan_keeps_exact_sections_and_parcels_without_the_capital() {
        let mut site = Site::empty(Theme::Alpine);
        site.central.push([0., 1., 3., 4., 5.]);
        site.roads.push(Section::unpack(&[
            15.23, -0., 29., -31., 5.7, 6., 0., 183., 184.,
        ]));
        site.districts.push(District {
            x: 31.,
            z: -72.,
            half_x: 58.,
            half_z: 42.,
            base: 183.,
            kind: "plant",
            seed: 7,
            outpost: false,
            open_ground: true,
            hub: [30., -71.],
            core: 0,
            pad: Some(12.),
            stop: Some([53., -43.]),
            uses: vec!["cargo"],
            bridge: vec![],
            spans: vec![],
            blocks: vec![[14., -70., 6., 9., 18.]],
        });
        site.town = serde_json::from_value(json!({
            "capital": { "wards": [[1., 0., 30., 70., 183., 60., 1., 0., 0., 0., 0., 4.]] }
        }))
        .unwrap();
        let before = serde_json::to_string(&site).unwrap();
        let full: Value = serde_json::from_str(&before).unwrap();
        let survey: Value = serde_json::from_str(&site.rubble_plan().unwrap()).unwrap();
        assert!(full.get("capital").is_some());
        assert_eq!(survey.as_object().unwrap().len(), 5);
        for key in ["version", "base", "central", "districts", "roads"] {
            assert_eq!(survey[key], full[key]);
        }
        assert_eq!(serde_json::to_string(&site).unwrap(), before);
    }
}
