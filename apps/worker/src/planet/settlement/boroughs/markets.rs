//! Pedestrian streets grow from surveyed curbs. A continuous run can carry
//! a market, station or hotel above its ground-level delivery road. The
//! protected verandas and elevated passages are part of the actual lease.
use super::{Grid, Land, Rect, Site, Theme, WorldKey, centre, course};
const ROOF: [f64; 4] = [42., 67., 89., 51.];

fn station(h: &[f64; 11]) -> Rect {
    let [x, z, _, _, c, s, ..] = *h;
    Rect {
        x,
        z,
        u: 52.,
        v: 32.,
        c,
        s,
    }
}

pub(super) fn build(
    site: &mut Site,
    key: WorldKey,
    grid: &mut Grid,
    land: &mut Land<'_>,
) -> Result<(), String> {
    let [cx, cz] = centre(key.theme);
    let town = &mut site.town;
    let mut sites = vec![];
    // The upper storey can face an adjoining street at the corner.
    // Pick the larger assembly before dividing up any surplus land.
    for road in &site.roads {
        let (tx, nz, len) = course(road);
        let mut step = (8. - road.offset).rem_euclid(26.);
        while step < len {
            let f = step / len;
            step += 26.;
            let x = road.a[0] + f * (road.b[0] - road.a[0]);
            let z = road.a[1] + f * (road.b[1] - road.a[1]);
            let distance = (x - cx).hypot((z - cz) * 0.84);
            if distance > 3600. || x.abs() < 380. {
                continue;
            }
            let w = road.half + (road.end_half - road.half) * f;
            let street = road.deck[0] + (road.deck[1] - road.deck[0]) * f;
            let grade = (road.deck[1] - road.deck[0]) / len;
            if grade.abs() > 0.074 {
                continue;
            }
            for sign in [-1., 1.] {
                let curb = Rect {
                    x,
                    z,
                    u: 0.,
                    v: 0.,
                    c: sign * tx,
                    s: sign * nz,
                }
                .shift(0., -w);
                let rank = distance + (1. - tx.abs()) * 90. + 760. * grade.abs() - 8. * w;
                sites.push((rank, curb, street, grade * sign, distance));
            }
        }
    }
    sites.sort_by(|a, b| a.0.total_cmp(&b.0));
    let mut groups = std::collections::HashMap::new();
    for (_, curb, street, grade, distance) in sites {
        let cell = (
            (curb.x / 460.).floor() as i32,
            (curb.z / 420.).floor() as i32,
        );
        let number = groups.entry(cell).or_insert(0);
        if *number
            >= if distance < 1350. {
                5
            } else if distance < 2240. {
                3
            } else {
                1
            }
        {
            continue;
        }
        let phase = match key.theme {
            Theme::Ice => 1,
            Theme::Badlands => 2,
            _ => 0,
        };
        let set = (*number + phase + (cell.0 * 3 + cell.1 * 7).rem_euclid(5)) as usize;
        // Longer forecourts for protected winter entrances. Shorter
        // industrial landings on the canyon road, hugging its bends.
        let b = match key.theme {
            Theme::Ice => [72., 64., 83.],
            Theme::Badlands => [56., 69., 61.],
            _ => [68., 86., 59.],
        }[set % 3];
        let plate = Rect {
            u: 58.,
            v: 37.,
            ..curb.shift(0., -b)
        };
        let parcel = Rect {
            u: 61.,
            v: (b + 34. - 5.) * 0.5,
            ..curb.shift(0., -(b + 34. + 7.) * 0.5)
        };
        if grid.blocked(parcel) || grid.blocked(plate.expanded(2.)) {
            continue;
        }
        let Some([mut y, lo]) = land.seat(plate, street, 9., 39.)? else {
            continue;
        };
        for (u, v) in [(0., -37.), (0., 37.), (58., 0.), (-58., 0.)] {
            y = y.max(land.at(plate.point(u, v))? + 0.65);
        }
        if y - street > 9.6 {
            continue;
        }
        // The keys for each end are coordinates on an actual public street.
        // Equal designs cannot touch one another across the same junction.
        let mut role = match phase {
            1 => [0, 2, 1, 3, 0, 1, 2],
            2 => [3, 1, 0, 2, 3, 2, 1],
            _ => [0, 1, 3, 2, 0, 3, 1],
        }[set % 7];
        for _ in 0..4 {
            if !town
                .halls
                .iter()
                .any(|h| h[6] as usize == role && (plate.x - h[0]).hypot(plate.z - h[1]) < 208.)
            {
                break;
            }
            role = (role + 1) % 4;
        }
        let unit = [
            plate.x,
            plate.z,
            y,
            y - lo + 7.,
            plate.c,
            plate.s,
            role as f64,
            street,
            grade,
            b,
            -1.,
        ];
        town.add(plate, y);
        town.add(station(&unit), y + ROOF[role]);
        // The passenger loops open into a narrow driveway at the curb.
        // Match the stepped survey used for the flight instruments.
        let crown = y.max(street + grade.abs() * 10. + 0.8) + 1.15;
        let stop = b - 3.8;
        for (dx, near, far, u, top) in [
            (0., 37., stop, 56.5, crown),
            (0., stop, b + 2.3, 10.6, crown),
            (-25., 42., 45.4, 12., y + 3.8),
            (25., 42., 45.4, 12., y + 3.8),
        ] {
            town.add(
                Rect {
                    u,
                    v: (far - near) * 0.5,
                    ..plate.shift(dx, (near + far) * 0.5)
                },
                top,
            );
        }
        grid.add(parcel, 1.);
        grid.add(plate.expanded(2.), 1.);
        town.halls.push(unit);
        *number += 1;
    }
    // Each side has a single landing. Connect the closest opposing doorway,
    // with a view running along the sheltered street under the crossing.
    let mut taken = vec![false; town.halls.len()];
    for i in 0..town.halls.len() {
        let hall = town.halls[i];
        let a = station(&hall);
        let [x, z] = a.point(52., 0.);
        let mut shortest = 119.;
        let mut selected = None;
        for (j, h) in town.halls.iter().enumerate() {
            if j == i || taken[j] {
                continue;
            }
            let b = station(h);
            if a.c * b.c + a.s * b.s < 0.89 {
                continue;
            }
            let [bx, bz] = b.point(-52., 0.);
            let (dx, dz) = (bx - x, bz - z);
            let d = dx.hypot(dz);
            if d > shortest
                || d < 11.
                || (hall[2] - h[2]).abs() > d * 0.17
                || dx * a.c - dz * a.s < d * 0.67
                || dx * b.c - dz * b.s < d * 0.67
            {
                continue;
            }
            let link = Rect {
                x: (x + bx) * 0.5,
                z: (z + bz) * 0.5,
                u: 4.5,
                v: d * 0.5,
                c: dz / d,
                s: dx / d,
            };
            let clear = Rect {
                v: (d / 2. - 12.).max(0.),
                ..link
            };
            if d > 24. && grid.blocked(clear) {
                continue;
            }
            shortest = d;
            selected = Some((j, link));
        }
        if let Some((j, link)) = selected {
            town.halls[i][10] = j as f64;
            taken[j] = true;
            grid.add(link.expanded(1.), 1.);
            let neighbor = town.halls[j][2];
            town.span(
                link,
                hall[2].min(neighbor) + 12.,
                hall[2].max(neighbor) + 18.,
            );
        }
    }
    Ok(())
}
