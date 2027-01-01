//! Swept contact checks in metres on the same charts as the flight worker.
use super::*;
use crate::planet::{HALF, LAST, solid};
use gravity_contact::strike::{self, Isometry, Part, Path};
use gravity_spatial::{Point, Rotation};
use serde_json::{Value, json};

fn points([x, y, z]: [f64; 3], half: [f64; 3]) -> [Point; 8] {
    std::array::from_fn(|k| {
        let r = |i: usize| if k >> i & 1 == 0 { -half[i] } else { half[i] };
        Point::new(x + r(0), y + r(1), z + r(2))
    })
}

fn cast(site: &Site, part: &Part, path: Path) -> Option<strike::Touch> {
    let (a, b) = part.swept_bounds(&path);
    let mut obstacles = vec![];
    site.obstacles(a.coords, b.coords, &mut obstacles);
    strike::swept(std::slice::from_ref(part), &path, &obstacles).unwrap()
}

/// A contact at rest reports only if it closes. Six opposing velocities
/// exercise every possible surface normal without moving the test box.
pub(super) fn occupied(
    site: &Site,
    [x, z]: [f64; 2],
    [w, d]: [f64; 2],
    [low, high]: [f64; 2],
) -> bool {
    let part = Part::convex(0, &points([0.; 3], [w, (high - low) * 0.5, d])).unwrap();
    let p = Isometry::translation(x, site.base + (low + high) * 0.5, z);
    [Vec3::x(), Vec3::y(), Vec3::z()].into_iter().any(|axis| {
        [axis, -axis].into_iter().any(|v| {
            cast(
                site,
                &part,
                Path {
                    from: p,
                    to: p,
                    velocity: [v; 2],
                    spin: Vec3::zeros(),
                },
            )
            .is_some()
        })
    })
}

fn key(theme: Theme) -> WorldKey {
    WorldKey {
        theme,
        seed: 7,
        port: true,
        town: false,
        place: None,
        globe: false,
        day: 0,
    }
}

#[test]
fn both_runway_directions_and_departure_clear_the_authored_approach() {
    // Contains every point in simulation/airframe.ts partsOf() including
    // the fins (+4.386), the tail (-9.608) and the wingtips (±9.906).
    let part = Part::convex(0, &points([1., 1., 0.], [11., 3.5, 10.])).unwrap();
    let axis: Vec<_> = (-HALF..=HALF).map(|i| f64::from(i) * CELL_M).collect();
    for (theme, threshold) in [
        (Theme::Alpine, 764.),
        (Theme::Badlands, 1340.),
        (Theme::Ice, 1481.),
    ] {
        let key = key(theme);
        let plan = Plan::of(key).unwrap();
        let (site, _) = Site::field(&plan, &mut key.recipe().unwrap(), &axis).unwrap();
        for x in [-25., 0., 25.] {
            for speed in [-80_f64, 120.] {
                let dir = speed.signum();
                let pose = |z| {
                    Isometry::new(
                        Vec3::new(x, APRON_M + 4.1, z),
                        -dir * Vec3::y() * std::f64::consts::FRAC_PI_2,
                    )
                };
                let mut z = -dir * threshold;
                while z * dir < threshold {
                    let next = dir * (z * dir + speed.abs()).min(threshold);
                    let path = Path {
                        from: pose(z),
                        to: pose(next),
                        velocity: [Vec3::z() * speed; 2],
                        spin: Vec3::zeros(),
                    };
                    let hit = cast(&site, &part, path);
                    assert!(hit.is_none(), "{theme:?}, x={x}, z={z}..{next}, {hit:?}");
                    z = next;
                }
                let p = pose(0.);
                let path = Path {
                    from: p,
                    to: Isometry::translation(0., 500., 0.) * p,
                    velocity: [Vec3::y() * 500.; 2],
                    spin: Vec3::zeros(),
                };
                assert!(
                    cast(&site, &part, path).is_none(),
                    "{theme:?} departure at {x}"
                );
            }
        }
    }
}

#[test]
fn the_district_span_leaves_its_centre_open_and_the_braces_and_endposts_solid() {
    let mut site = Site::empty(Theme::Alpine);
    site.districts.push(super::tests::court(site.base));
    // Fly across the entire bay. A clear ten-metre cockpit should pass,
    // including at 3000 m/s, while a raised tail touches the underside.
    let hull = Part::convex(0, &points([0.; 3], [4., 1., 10.])).unwrap();
    for sign in [-1., 1.] {
        for (x, h, blocked) in [
            (0., 20., false),
            (0., 58., true),
            (40., 18., true),
            (34., 9., false),
        ] {
            let at = |z| Isometry::translation(x, site.base + h, z);
            let path = Path {
                from: at(-80. * sign),
                to: at(80. * sign),
                velocity: [Vec3::z() * 3000. * sign; 2],
                spin: Vec3::zeros(),
            };
            assert_eq!(
                cast(&site, &hull, path).is_some(),
                blocked,
                "{x} {h} {sign}"
            );
        }
    }
    assert!(occupied(&site, [38., 0.], [0.1, 0.1], [29., 31.]));
    assert!(!occupied(&site, [38., 4.], [0.1, 0.1], [29., 31.]));
}

/// A small generic frame with a pressure hull, mirrored foils and a
/// separate flap hung on the starboard foil. Only the shape and mount
/// declarations distinguish them, just as in the browser's partsOf().
fn request(plots: &[Block], speed: f64, step: f64) -> Value {
    let key = key(Theme::Alpine);
    let mut site = Site::empty(key.theme);
    site.central.extend_from_slice(plots);
    site.extent = [3000.; 2];
    let world = key
        .world(key.recipe().unwrap().build().unwrap(), site)
        .unwrap();
    let d = world.planet.definition();
    let p = Vec3::x() * (d.radius_m + APRON_M + 145.);
    let v = Vec3::y() * speed + Vec3::z().cross(&p) * d.spin_rad_s;
    let axes = nalgebra::Matrix3::from_columns(&[Vec3::y(), Vec3::x(), -Vec3::z()]);
    let pose = Rotation::from_matrix(&axes).coords;
    let end = |r: Vec3| json!({"position_m":r,"velocity_m_s":v,"attitude_xyzw":pose});
    LAST.replace(vec![world]);
    let wing = |side: f64| json!({"points_m":points([-1.5,0.,side*3.75],[2.5,0.1,2.25]),"lifting":true,"on":0});
    json!({
        "world":key,"time_s":0.,"step_s":step,"from":end(p),"to":end(p+v*step),
        "omega_rad_s":[0.,0.,0.],"mass_kg":12000.,"inertia_kg_m2":216000.,
        "lost":[],"rocks":[],"trunks":[],"structures":true,"dry_kg":10000.,
        "parts":[
            {"points_m":points([0.;3],[9.,1.5,1.5])},
            wing(-1.),wing(1.),
            {"points_m":points([-4.52,0.,3.75],[0.5,0.08,2.25]),"lifting":true,"on":2}
        ]
    })
}

fn resolve(input: &Value) -> Option<Value> {
    let text = input.to_string();
    let reply = solid::bump(&text).unwrap();
    assert_eq!(reply, solid::bump_nearby(&text, &[]).unwrap());
    reply.map(|r| serde_json::from_str(&r).unwrap())
}

#[test]
fn a_thin_pylon_breaks_the_outboard_wing_and_its_flap_without_stopping_the_hull() {
    use crate::{airframe, harm};
    let pylon = [12., 5., 0.01, 0.3, 400.];
    for (speed, step) in [(160., 0.2), (5000., 0.05)] {
        let mut q = request(&[pylon], speed, step);
        let original = q.clone();
        let design = airframe::design(&q["parts"].to_string()).unwrap();
        let frame = &design.frame;
        let mut wear = harm::Harm::new(frame, &[], &[], [1.; 4]).unwrap();
        let result = resolve(&q).unwrap();
        assert_eq!(result["hits"].as_array().unwrap().len(), 1, "{result}");
        let hit: harm::Hit = serde_json::from_value(result["hits"][0].clone()).unwrap();
        assert_eq!(hit._kind, "structure");
        assert_eq!(hit.part, 2);
        assert!(hit.at_m.z > 4.5 && hit.normal.x < -0.99, "{hit:?}");
        let limit = frame.break_j(2, wear.parts[2], hit.normal, 10000.).unwrap();
        assert!((hit.energy_j - limit).abs() < 1e-5, "{hit:?}");
        wear.hit(frame, &hit, 10000.);
        assert!(wear.parts[..2].iter().all(|p| *p == harm::Level::default()));
        assert!(
            wear.parts[2..].iter().all(|p| p.away > 0),
            "{:?}",
            wear.parts
        );
        let vector = |v: &Value| serde_json::from_value::<Vec3>(v.clone()).unwrap();
        let change = vector(&result["velocity_m_s"]) - vector(&q["to"]["velocity_m_s"]);
        let turn = vector(&result["omega_rad_s"]);
        assert!(change.norm() < 1. && turn.norm() > 0., "{result}");
        let kept = Vec3::y() * speed + change;
        let removed =
            0.5 * (12000. * (speed * speed - kept.norm_squared()) - 216000. * turn.norm_squared());
        assert!((removed - limit).abs() < 0.01, "{removed} != {limit}");
        // A restore can carry wear, an explicit loss list, or both.
        q["wear"] = json!(wear.parts);
        assert!(resolve(&q).is_none());
        q = original.clone();
        q["lost"] = json!([2, 3]);
        assert!(resolve(&q).is_none());
        let mut prior = vec![harm::Level::default(); 4];
        prior[2].damage = 0.92;
        q = original.clone();
        q["wear"] = json!(prior);
        let weakened = resolve(&q).unwrap();
        assert!(weakened["hits"][0]["energy_j"].as_f64().unwrap() < limit * 0.2);
        assert_eq!(resolve(&original).unwrap(), result);
        let mut legacy = original;
        legacy["structures"] = json!(false);
        assert!(resolve(&legacy).is_none());
    }
}

#[test]
fn the_surviving_body_still_meets_a_later_wall_in_the_same_step() {
    let q = request(
        &[[12., 5., 0.01, 0.3, 400.], [32., 0., 0.02, 2., 400.]],
        160.,
        0.2,
    );
    let out = resolve(&q).unwrap();
    let hits = out["hits"].as_array().unwrap();
    assert_eq!(hits[0]["part"], 2, "{out}");
    assert_eq!(hits[1]["part"], 0, "{out}");
    assert!(hits[1]["energy_j"].as_f64().unwrap() > 10. * hits[0]["energy_j"].as_f64().unwrap());
    assert!(!hits.iter().any(|h| h["part"] == 3), "{out}");
}

#[test]
fn an_initial_contact_blocks_closing_motion_only() {
    let wall = [1., 5., 0.05, 0.3, 400.];
    let q = request(&[wall], 3., 0.);
    let out = resolve(&q).unwrap();
    assert_eq!(out["hits"][0]["part"], 2);
    assert!(out["hits"][0]["energy_j"].as_f64().unwrap() > 0.);
    assert!(resolve(&request(&[wall], -3., 0.)).is_none());
}
#[test]
fn released_wing_meets_the_pylon_during_the_remainder_of_the_step() {
    use crate::{airframe, harm};
    let mut q = request(&[[12., 5., 0.01, 0.3, 400.]], 160., 0.2);
    let result = resolve(&q).unwrap();
    let parts = q["parts"].to_string();
    let design = airframe::design(&parts).unwrap();
    let hit: harm::Hit = serde_json::from_value(result["hits"][0].clone()).unwrap();
    assert!((0.33..0.36).contains(&hit.fraction.unwrap()), "{hit:?}");
    let mut damage = harm::Harm::new(&design.frame, &[], &[], [1.; 4]).unwrap();
    damage.hit(&design.frame, &hit, 10000.);
    for name in ["lost", "rocks", "trunks", "structures"] {
        q.as_object_mut().unwrap().remove(name);
    }
    for name in ["position_m", "velocity_m_s", "attitude_xyzw"] {
        q["to"][name] = result[name].clone();
    }
    q["omega_rad_s"] = result["omega_rad_s"].clone();
    q["wear"] = json!(damage.parts);
    q["hits"] = result["hits"].clone();
    q["release"] = json!(true);
    let run = |q: &Value| -> Value {
        let r = crate::debris::debris(&q.to_string()).unwrap();
        serde_json::from_str(&r).unwrap()
    };
    let released = run(&q);
    assert_eq!(released["debris"].as_array().unwrap().len(), 1);
    let d = &released["debris"][0];
    let vector = |v: &Value| serde_json::from_value::<Vec3>(v.clone()).unwrap();
    let speed = vector(&d["velocity_m_s"]);
    let ship = vector(&released["velocity_m_s"]);
    assert!(ship.y - speed.y > 8., "wing passed through the pylon: {d}");
    assert!(vector(&d["spin_rad_s"]).norm() > 0.5, "{d}");
    assert_eq!(released["hits"], json!([]));
    // The same collision does not happen again on restore.
    q["debris"] = released["debris"].clone();
    assert_eq!(run(&q)["debris"], released["debris"]);
}

#[test]
fn moving_debris_changes_air_loads_without_querying_another_stations_landing_mesh() {
    use crate::harm;
    let mut q = request(&[], 160., 0.2);
    for name in ["lost", "rocks", "trunks", "structures"] {
        q.as_object_mut().unwrap().remove(name);
    }
    let mut levels = [harm::Level::default(); 4];
    levels[2].away = 1;
    levels[3].away = 1;
    q["wear"] = json!(levels);
    q["release"] = json!(true);
    let run = |q: &Value| -> Value {
        let r = crate::debris::debris(&q.to_string()).unwrap();
        serde_json::from_str(&r).unwrap()
    };
    q["debris"] = run(&q)["debris"].clone();
    q["release"] = json!(false);
    let p = Vec3::x() * -(6_371_000. + 4000.);
    let speed = -Vec3::x() * 160. + crate::pull::Pull::OLDER.turn().cross(&p);
    q["debris"][0]["at_m"] = json!(p);
    q["debris"][0]["velocity_m_s"] = json!(speed);
    let with_air = run(&q);
    q.as_object_mut().unwrap().remove("world");
    let vacuum = run(&q);
    let radial = |r: &Value| r["debris"][0]["velocity_m_s"][0].as_f64().unwrap();
    assert!(radial(&with_air) > radial(&vacuum) + 0.5, "{with_air}");
}
