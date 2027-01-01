//! A1 shares the station axis with the P1 express. The road itself
//! meets the two rings after their final vertical curves are solved in
//! the flight chart. Keep a narrow, measured section through the land,
//! not a cleared strip through the settlements.
use super::{Grid, Land, Rect, Town};
use serde::Deserialize;
use std::collections::BTreeMap;

#[derive(Deserialize)]
struct Platform {
    x: f64,
    z: f64,
    sections: u32,
}

fn terminus(role: usize) -> Result<Platform, String> {
    let mut ends: BTreeMap<String, Platform> = serde_json::from_str(include_str!(
        "../../../../../../web/src/sandbox/citykit/mobility/trunkEnds.json"
    ))
    .map_err(|e| e.to_string())?;
    let name = ["alpine", "badlands", "ice"]
        .get(role)
        .ok_or("invalid port role")?;
    ends.remove(*name)
        .ok_or_else(|| "missing mainline terminus".to_owned())
}

// Buy small abutments, not whole districts. Between bearings the streets
// can still cross the corridor or support their own occupied terraces.
// The longer clear approaches leave room for both orbital turntables.
pub(super) fn reserve(grid: &mut Grid, axis: [f64; 5], role: usize) -> Result<(), String> {
    let p = terminus(role)?;
    let [x, z, _, c, s] = axis;
    let stop = [10_970., 14_600., 16_010.][role];
    let origin = p.x + f64::from(p.sections) * 64.;
    let frame = Rect {
        x,
        z,
        u: 54.,
        v: 19.,
        c,
        s,
    };
    for i in 1..=64 {
        let t = f64::from(i) * 256.;
        if t > stop {
            break;
        }
        let seat = frame.shift(origin + t, p.z);
        grid.add(seat, 1.);
    }
    Ok(())
}

pub(super) fn survey(town: &mut Town, land: &mut Land<'_>) -> Result<(), String> {
    let Some([x, z, _, _, c, s, role]) = town.capital.gate else {
        return Ok(());
    };
    let p = terminus(role as usize)?;
    // Start just beyond the outer wall of the station. Closely spaced
    // overlapping samples include roads, quays, galleries and outlying
    // services. Individual leased buildings and orbitals are added in
    // the chart, after their footprints and heights are known.
    let frame = Rect {
        x,
        z,
        u: 18.,
        v: 24.,
        c,
        s,
    };
    let start = p.x + f64::from(p.sections) * 64.;
    let rows = &mut town.capital.arterial;
    rows.clear();
    for i in 1..=640 {
        let axis = frame.shift(start + f64::from(i) * 32., p.z);
        let soil = land.at([axis.x, axis.z])?;
        let level = town.bins.top(axis);
        let free = !town.bins.blocked(Rect {
            u: 13.,
            v: 16.,
            ..axis
        });
        rows.push([
            level.max(soil + 24.).ceil() as i32,
            soil.floor() as i32,
            i32::from(free),
        ]);
    }
    Ok(())
}
