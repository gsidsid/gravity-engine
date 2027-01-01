//! A building is bought from a finite catalogue, in metres. Variation in
//! land value changes which leases are affordable. It never stretches the
//! floor height or the width of someone's front door to fill leftover land.
use super::{SiteFit, Stream, Theme};
use crate::planet::settlement::boroughs::{Rect, Stock, Town};
use serde::Deserialize;

const ORIGINAL: usize = 30;
pub(super) const TOWNS: usize = ORIGINAL + 48;
const NEXT: usize = 124;
const LIMIT: i32 = (NEXT + TOWNS - ORIGINAL) as i32;

#[derive(Deserialize)]
pub(super) struct Lease {
    size: [i32; 3],
    #[serde(rename = "use")]
    pub(super) purpose: usize,
}
pub(super) struct Library {
    pub(super) rows: Vec<Lease>,
    small: Vec<Stock>,
    pub(super) unique: Vec<[i32; 3]>,
    pub(super) stacks: Vec<[i32; 3]>,
    pub(super) citadels: Vec<[i32; 3]>,
    pub(super) valley: [[i32; 3]; 6],
    precincts: [[i32; 3]; 12],
    furnaces: [[i32; 3]; 10],
    pub(super) fronts: [[i32; 3]; 12],
    pub(super) commons: [[i32; 3]; 8],
}

pub(super) fn read() -> Result<Library, String> {
    let root = include_str!("../../../../../../web/src/sandbox/urban/leases.json");
    let stock = include_str!("../../../../../../web/src/sandbox/urban/stock.json");
    let heroes = include_str!("../../../../../../web/src/sandbox/urban/commissions.json");
    let large = include_str!("../../../../../../web/src/sandbox/urban/citadels.json");
    let mut streets: Vec<[i32; 3]> = serde_json::from_str(include_str!(
        "../../../../../../web/src/sandbox/urban/stacks.json"
    ))
    .map_err(|e| e.to_string())?;
    let wide: Vec<[i32; 3]> = serde_json::from_str(include_str!(
        "../../../../../../web/src/sandbox/urban/strata.json"
    ))
    .map_err(|e| e.to_string())?;
    streets.extend(wide);
    let mut rows: Vec<Lease> = serde_json::from_str(root).map_err(|e| e.to_string())?;
    let additions: Vec<Lease> = serde_json::from_str(include_str!(
        "../../../../../../web/src/sandbox/urban/estates/commissions.json"
    ))
    .map_err(|e| e.to_string())?;
    if rows.len() != ORIGINAL || rows.len() + additions.len() != TOWNS {
        return Err("unexpected estate catalogue size".into());
    }
    rows.extend(additions);
    Ok(Library {
        valley: serde_json::from_str(include_str!(
            "../../../../../../web/src/sandbox/urban/valley.json"
        ))
        .map_err(|e| e.to_string())?,
        precincts: serde_json::from_str(include_str!(
            "../../../../../../web/src/sandbox/urban/precincts/sizes.json"
        ))
        .map_err(|e| e.to_string())?,
        furnaces: serde_json::from_str(include_str!(
            "../../../../../../web/src/sandbox/urban/furnaces/sizes.json"
        ))
        .map_err(|e| e.to_string())?,
        fronts: serde_json::from_str(include_str!(
            "../../../../../../web/src/sandbox/urban/fronts/sizes.json"
        ))
        .map_err(|e| e.to_string())?,
        commons: serde_json::from_str(include_str!(
            "../../../../../../web/src/sandbox/urban/commons.json"
        ))
        .map_err(|e| e.to_string())?,
        stacks: streets,
        citadels: serde_json::from_str(large).map_err(|e| e.to_string())?,
        rows,
        small: serde_json::from_str(stock).map_err(|e| e.to_string())?,
        unique: serde_json::from_str(heroes).map_err(|e| e.to_string())?,
    })
}

#[derive(Clone, Copy)]
pub(super) struct StockPlan {
    pub(super) size: [i32; 3],
    pub(super) family: i32,
    pub(super) variant: i32,
}

/// Front doors are selected around a crossing, not independently down
/// each bank. A visible half-street may contain only one of a named
/// business, even when the service returns between them are long enough
/// to push the shop out of the immediate neighbour history. Another
/// workshop can repeat in a back lane when no other plan fits there.
pub(super) struct Fronts {
    sold: [u8; LIMIT as usize],
}

impl Fronts {
    pub(super) fn new() -> Self {
        Self {
            sold: [0; LIMIT as usize],
        }
    }
    /// The two facing sidewalks share one arm. A cross street has a
    /// separate pair of arms. Service lanes use bit zero only.
    pub(super) fn arm(main: bool, cross: bool, hand: i32) -> u8 {
        if main {
            1 << (1 + 2 * u32::from(cross) + u32::from(hand > 0))
        } else {
            0
        }
    }
    pub(super) fn record(&mut self, plan: StockPlan, arm: u8) {
        self.sold[plan.family as usize] |= arm | 1;
    }
    pub(super) fn available(&self, plan: StockPlan, arm: u8) -> bool {
        self.sold[plan.family as usize] & arm == 0
    }
    pub(super) fn already_here(&self, plan: StockPlan) -> bool {
        self.sold[plan.family as usize] != 0
    }
}

#[test]
fn opposing_high_bank_entrances_do_not_share_a_street() {
    let bank = StockPlan {
        size: [82, 30, 382],
        family: 67,
        variant: 0,
    };
    let mut plan = Fronts::new();
    let main = Fronts::arm(true, false, -1);
    let rear = Fronts::arm(false, false, -1);
    assert!(plan.available(bank, main));
    plan.record(bank, main);
    // The 18 leases at the Alpine promenade previously had identical
    // storefronts at both (-93, -43) and (-93, 43), nine decisions apart.
    for family in 16..25 {
        plan.record(StockPlan { family, ..bank }, rear)
    }
    assert!(!plan.available(bank, main));
    assert!(!plan.available(StockPlan { variant: 1, ..bank }, main));
    assert!(plan.available(bank, rear));
    assert!(plan.available(bank, Fronts::arm(true, true, -1)));
    assert!(plan.available(bank, Fronts::arm(true, false, 1)));
    assert!(plan.already_here(bank));
}

impl Library {
    /// A funded campus takes a whole corner on an arterial. It competes
    /// with another commission for that land, never with shop units in
    /// the next alley. Neighbouring streets can still share a contractor.
    pub(super) fn campus(
        &self,
        theme: Theme,
        purpose: usize,
        seed: u32,
        site: [i32; 3],
    ) -> Option<StockPlan> {
        let [width, depth, limit] = site;
        // The alpine gardens, winter courts and inland exchanges have
        // different programmes. Firms can work outside their home region
        // where the land makes it a better fit.
        let local: &[i32] = match (purpose, theme) {
            (3, Theme::Ice) => &[117, 118, 119, 123],
            (3, Theme::Alpine) => &[114, 116, 118, 120, 122],
            (3, _) => &[114, 115, 117, 119, 121, 123],
            (0, Theme::Alpine) => &[102, 106, 107, 110],
            (0, Theme::Ice) => &[103, 107, 113],
            (0, _) => &[103, 106, 110],
            (1, Theme::Ice) => &[103, 104, 108, 113],
            (1, Theme::Alpine) => &[102, 104, 108, 112],
            (1, _) => &[104, 105, 109, 111],
            (2, Theme::Ice) => &[103, 108, 111, 113],
            (2, Theme::Alpine) => &[105, 107, 111, 112],
            _ => &[104, 105, 109, 111],
        };
        let (base, candidates) = if purpose == 3 {
            (114, &self.furnaces[..])
        } else {
            (102, &self.precincts[..])
        };
        let mut best = None;
        let mut score = f64::NEG_INFINITY;
        let mut budget = Stream(seed ^ 0xf8496df7);
        for (i, &size) in candidates.iter().enumerate() {
            let [u, v, h] = size;
            let family = base + i as i32;
            if u * 2 > width || v * 2 > depth || h > limit {
                continue;
            }
            let occupied = f64::from(4 * u * v) / f64::from(width * depth);
            if occupied < 0.48 {
                continue;
            }
            let location = if local.contains(&family) { 0.65 } else { 0. };
            let bid = occupied + location + budget.range(0., 1.);
            if bid > score {
                score = bid;
                best = Some(StockPlan {
                    family,
                    size,
                    variant: 0,
                });
            }
        }
        best
    }

    pub(super) fn model(&self, entry: usize) -> StockPlan {
        StockPlan {
            size: self.rows[entry].size,
            family: if entry < ORIGINAL {
                16 + entry
            } else {
                NEXT + entry - ORIGINAL
            } as i32,
            variant: 0,
        }
    }
    pub(super) fn home(&self, family: usize, variant: usize) -> StockPlan {
        let q = &self.small[family];
        let [u, v] = q.half;
        StockPlan {
            size: [u as i32, v as i32, q.heights[variant].ceil() as i32],
            family: family as i32,
            variant: variant as i32,
        }
    }
}

/// All buildings use the entrance orientation of the street. An address
/// may instead face a cross street. Its contact then rotates with it.
pub(super) fn add(t: &mut Town, fit: SiteFit, model: StockPlan, x: i32, z: i32, face: i32) {
    seat(t, fit, model, x, z, face);
    let [u, v, h] = model.size;
    t.capital
        .houses
        .push([x, z, u, v, h, model.family, model.variant, face]);
}

// The nine compact home editions have no direct frontage codes. Keep
// the physical model throughout the survey and only translate at the
// packed boundary. This range is mirrored in urban/chart.ts.
const FIRST_HOME: i32 = 172;
const _: () = assert!(LIMIT <= FIRST_HOME);

pub(super) fn frontage_home(lib: &Library, code: usize) -> Option<StockPlan> {
    let index = code.checked_sub(FIRST_HOME as usize)?;
    (index < 9).then(|| lib.home(index / 3, index % 3))
}

pub(super) fn let_frontage(
    t: &mut Town,
    fit: SiteFit,
    model: StockPlan,
    x: i32,
    z: i32,
    face: i32,
) {
    let id = if model.family < 3 {
        debug_assert!((0..3).contains(&model.family) && (0..3).contains(&model.variant));
        FIRST_HOME + 3 * model.family + model.variant
    } else {
        debug_assert!((16..LIMIT).contains(&model.family) && model.variant == 0);
        model.family
    };
    debug_assert!((0..4).contains(&face) && (-512..512).contains(&x) && (-256..256).contains(&z));
    seat(t, fit, model, x, z, face);
    t.capital
        .frontage
        .push(((id << 21) | (face << 19) | ((x + 512) << 9) | (z + 256)) as u32);
}

fn seat(t: &mut Town, fit: SiteFit, model: StockPlan, x: i32, z: i32, face: i32) {
    let [u, v, h] = model.size;
    let [wx, wz] = fit.lot.point(x as f64, z as f64);
    let raised = (9..16).contains(&model.family);
    let mut lot = Rect {
        x: wx,
        z: wz,
        u: u as f64,
        v: v as f64,
        ..fit.lot
    };
    if face % 2 == 1 {
        (lot.u, lot.v) = (lot.v, lot.u)
    }
    let roof = fit.level + h as f64 + if raised { 22. } else { 0. };
    if fit.suspended {
        t.span(lot, fit.level, roof);
    } else {
        t.add(lot, roof);
    }
}
