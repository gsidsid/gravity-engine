//! The passenger terminal straddles the old maintenance decks. All
//! dimensions in the drawing are in the gate frame, facing the runway.
//! Leave the two launch stacks clear at the Alpine end of the line.
use super::{Capital, Grid, Rect, Theme, Town};
use serde::Deserialize;
use std::collections::BTreeMap;

#[derive(Deserialize)]
struct Gate {
    axis: [f64; 5],
    wings: Vec<[f64; 6]>,
}

// The gate and the inner street survey read these in the same indexed
// order. Keep separate columns at openings so no synthetic ceiling cuts
// through a hangar door or through the open shaft of a drydock.
type Anchorages = BTreeMap<String, Vec<[f64; 6]>>;

fn anchorage(role: usize) -> Result<&'static [[f64; 6]], String> {
    static VOLUMES: std::sync::OnceLock<Result<Anchorages, String>> = std::sync::OnceLock::new();
    let data = VOLUMES
        .get_or_init(|| {
            serde_json::from_str(include_str!(
                "../../../../../../web/src/sandbox/urban/admiralty/anchorages.json"
            ))
            .map_err(|e| e.to_string())
        })
        .as_ref()
        .map_err(Clone::clone)?;
    let key = ["alpine", "badlands", "ice"]
        .get(role)
        .ok_or("invalid passenger gate")?;
    data.get(*key)
        .map(Vec::as_slice)
        .ok_or_else(|| format!("missing {key} dock survey"))
}

// Existing streets remain in the shadow of the port. Reserve its footprint
// before the upper city takes leases, including the approaches between
// pillars: these decks carry ships, never an extra layer of housing.
pub(super) fn reserve(city: &Capital, sky: &mut Grid) -> Result<(), String> {
    if let Some([x, z, _, _, c, s, role]) = city.gate {
        super::gateway::reserve(sky, [x, z, 0., c, s], role as usize)?;
        for &[a, b, u, v, ..] in anchorage(role as usize)? {
            sky.add(Rect { x, z, u, v, c, s }.shift(a, b).expanded(2.), 1.);
        }
    }
    Ok(())
}

// Resolve the exact same frame before buying ground parcels. Keep the
// distinction between clear air under a carrier berth and occupied ground.
// Capacities are fixed in the survey, independent of weather or land seed.
pub(in crate::planet::settlement) fn footprint(
    theme: Theme,
    ground: bool,
) -> Result<Vec<[f64; 4]>, String> {
    let (plan, role, _) = drawing(theme)?;
    let [x, z, rise, c, s] = plan.axis;
    let mut rows = Vec::new();
    for &[a, b, u, v, low, _] in anchorage(role)? {
        if ground && low + rise >= 260. {
            continue;
        }
        let [east, south] = Rect { x, z, u, v, c, s }.point(a, b);
        rows.push([
            east,
            south,
            u * c.abs() + v * s.abs(),
            v * c.abs() + u * s.abs(),
        ]);
    }
    Ok(rows)
}

pub(in crate::planet::settlement::boroughs) fn low_ground(
    theme: Theme,
    streets: &mut Grid,
) -> Result<(), String> {
    let (gate, role, _) = drawing(theme)?;
    super::gateway::reserve(streets, gate.axis, role)?;
    for [x, z, u, v] in footprint(theme, true)? {
        streets.add(Rect::flat(x, z, u + 4., v + 4.), 1.);
    }
    Ok(())
}

pub(in crate::planet::settlement::boroughs) fn approaches(theme: Theme) -> Result<Grid, String> {
    let mut clear = Grid::default();
    for [x, z, u, v] in footprint(theme, false)? {
        clear.add(Rect::flat(x, z, u + 16., v + 16.), 1.);
    }
    Ok(clear)
}

fn drawing(theme: Theme) -> Result<(Gate, usize, Vec<[f64; 5]>), String> {
    let (key, role) = match theme {
        Theme::Ice => ("ice", 2),
        Theme::Badlands => ("badlands", 1),
        _ => ("alpine", 0),
    };
    let mut decks: BTreeMap<String, Gate> = serde_json::from_str(include_str!(
        "../../../../../../web/src/sandbox/urban/admiralty/foundations.json"
    ))
    .map_err(|e| e.to_string())?;
    let mut heads: BTreeMap<String, Vec<[f64; 5]>> = serde_json::from_str(include_str!(
        "../../../../../../web/src/sandbox/urban/admiralty/headroom.json"
    ))
    .map_err(|e| e.to_string())?;
    let mut boxes = heads.remove(key).ok_or("missing command terminal")?;
    let apron: Vec<[f64; 5]> = serde_json::from_str(include_str!(
        "../../../../../../web/src/sandbox/urban/admiralty/apron/clearance.json"
    ))
    .map_err(|e| e.to_string())?;
    boxes.extend(apron);
    Ok((
        decks.remove(key).ok_or("missing terminal foundation")?,
        role,
        boxes,
    ))
}

impl Capital {
    pub(super) fn upper_berths(&self) -> impl Iterator<Item = [f64; 4]> + '_ {
        self.gate.iter().flat_map(|&[x, z, y, _, c, s, _]| {
            [-196., 196.].map(|u| [x + u * c + 356. * s, z - u * s + 356. * c, y, 112.])
        })
    }
}

pub(super) fn raise(t: &mut Town, theme: Theme, base: f64) -> Result<(), String> {
    let (plan, role, surfaces) = drawing(theme)?;
    let [x, z, h, c, s] = plan.axis;
    let y = base + h;
    let frame = Rect {
        x,
        z,
        u: 336.,
        v: 378.,
        c,
        s,
    };
    // The two abutting surfaces also cover the inlaid touchdown panels.
    // Only the obstructions above them may raise the contact altitude.
    t.add(frame.shift(0., 160.), y);
    for [a, b, u, v, top] in surfaces {
        t.add(
            Rect {
                u,
                v,
                ..frame.shift(a, b)
            },
            y + top,
        );
    }
    // Headroom now includes the separate profiles of both passenger
    // halls. Only the slab is continuous across the full wing.
    for [a, b, u, v, level, _] in plan.wings {
        t.add(
            Rect {
                u,
                v,
                ..frame.shift(a, b)
            },
            y + level,
        );
    }
    for &[a, b, u, v, bottom, top] in anchorage(role)? {
        t.span(
            Rect {
                u,
                v,
                ..frame.shift(a, b)
            },
            y + bottom,
            y + top,
        );
    }
    t.capital.gate = Some([x, z, y, h, c, s, role as f64]);
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn upper_landing_planes_are_open() {
        for theme in [Theme::Alpine, Theme::Badlands, Theme::Ice] {
            let mut t = Town::default();
            raise(&mut t, theme, 180.).unwrap();
            let [_, _, deck, ..] = t.capital.gate.unwrap();
            assert_eq!(t.peak(), deck + 930.);
            assert!(!t.bins.blocked(Rect::flat(0., 0., 224., 10100.)));
            assert_eq!(t.capital.upper_berths().count(), 2);
            for [x, z, y, r] in t.capital.upper_berths() {
                assert!(t.is_deck(x, z, y));
                assert_eq!(t.roof(x, z, r, r), y);
            }
            if theme == Theme::Alpine {
                assert!(!t.bins.blocked(Rect::flat(991., -542., 246., 386.)));
                assert!(!t.bins.blocked(Rect::flat(-819., 399., 184., 240.)));
            }
        }
    }
}
