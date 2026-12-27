//! The passenger terminal straddles the old maintenance decks. All
//! dimensions in the drawing are in the gate frame, facing the runway.
//! Leave the two launch stacks clear at the Alpine end of the line.
use super::{Capital, Rect, Theme, Town};
use serde::Deserialize;
use std::collections::BTreeMap;

#[derive(Deserialize)]
struct Gate {
    axis: [f64; 5],
    wings: Vec<[f64; 6]>,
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
