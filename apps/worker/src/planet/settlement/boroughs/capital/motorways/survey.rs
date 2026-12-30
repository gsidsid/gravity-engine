//! Select complete avenues in the ground survey. Neighbouring ward rows
//! share exact bearings and several kilometres of signed plot boundaries.
use super::super::Capital;
use super::{Land, Rect, Ward, offset, plot};
use std::collections::HashMap;

pub(super) struct Offer {
    pub a: usize,
    pub b: usize,
    pub n: usize,
    pub envelope: Rect,
    score: f64,
}

fn eligible(w: Ward, first: usize) -> bool {
    let [x, z, u, v, _, _, _, _, lease, _, kind, _] = w;
    (4. ..=7.).contains(&kind)
        && lease >= first as f64
        && u >= 109.
        && v >= 80.
        && (5600. ..=31000.).contains(&x.hypot(z))
        && (x.abs() > 770. || z.abs() > 10500.)
}

fn follows(w: Ward, b: Ward) -> bool {
    if w[6..8] != b[6..8] || (w[4] - b[4]).abs() > 80. {
        return false;
    }
    let q = plot(w);
    let (along, across) = offset(q, b[0], b[1]);
    let gap = along - q.u - b[2];
    (7. ..=46.).contains(&gap) && across.abs() < 0.003
}

fn opposite(w: Ward, b: Ward) -> bool {
    if w[6..8] != b[6..8] || w[2] != b[2] || (w[4] - b[4]).abs() > 130. {
        return false;
    }
    let q = plot(w);
    let (along, across) = offset(q, b[0], b[1]);
    along.abs() < 0.003 && (4. ..=39.).contains(&(across.abs() - q.v - b[3]))
}

pub(super) fn offers(city: &Capital) -> Vec<Offer> {
    let w = &city.wards;
    let climate = city.gate.map_or(1, |g| g[6] as usize);
    let inner = [12_200., 12_600., 12_800.][climate];
    let outer = [16_400., 17_400., 17_700.][climate];
    let mut count = vec![0_usize; w.len()];
    let mut origins = HashMap::<_, Vec<usize>>::new();
    let mut bids = Vec::new();
    for i in (0..w.len()).rev() {
        let a = w[i];
        if !eligible(a, city.houses.len()) {
            continue;
        }
        count[i] = 1;
        if i + 1 < w.len() && count[i + 1] > 0 && follows(a, w[i + 1]) {
            count[i] = 1 + count[i + 1];
        }
        if count[i] < 4 {
            continue;
        }
        let r = plot(a);
        let mut submit = |b: usize, n: usize| {
            let end = w[i + n - 1];
            let (length, _) = offset(r, end[0], end[1]);
            let (_, lateral) = offset(r, w[b][0], w[b][1]);
            let u = (length + r.u + end[2]) * 0.5;
            if u < 727. {
                return;
            }
            let e = Rect {
                u,
                v: lateral.abs() * 0.5 + r.v,
                ..r.shift(u - r.u, lateral * 0.5)
            };
            // Explicit exclusion in the settled frame, including the full
            // approach beyond the airfield and not just ward centre points.
            let (x, z) = offset(e, 0., 0.);
            let nearest = (x.abs() - e.u).max(0.).hypot((z.abs() - e.v).max(0.));
            if nearest < 5000. || e.intersects(Rect::flat(0., 0., 224., 10000.)) {
                return;
            }
            let chainage = e.x.hypot(e.z);
            let seed = ((a[11] as u64 >> 2) as u32).wrapping_mul(0x72ba61f9);
            let bias =
                if b != i { 2800. } else { 0. } + if a[11] as u64 & 2 != 0 { 950. } else { 0. };
            // A usable transfer requires a flat, tangent approach on
            // the first or last block, outside both launch reservations.
            // Prefer through streets that can reach both belts. The
            // browser still tests the exact curves against every lease.
            let first = r.x.hypot(r.z);
            let last = end[0].hypot(end[1]);
            let lo = first.min(last);
            let hi = first.max(last);
            let transfer = ((lo - inner).abs() + (hi - outer).abs()).min(8200.);
            let tangent = (r.x * r.c - r.z * r.s).abs() / first;
            let landing = r.u.min(end[2]) >= 158.;
            let through = landing && tangent < 0.84 && lo > 9100. && hi < 20700.;
            let score = 0.68 * chainage + 0.47 * transfer
                - seed as f64 * 0.00000052
                - u * 1.17
                - bias
                - if through { 1850. } else { 0. };
            bids.push(Offer {
                a: i,
                b,
                n,
                envelope: e,
                score,
            });
        };
        submit(i, count[i].min(13));
        if count[i] < 5 {
            continue;
        }
        let key = (
            r.c.to_bits(),
            r.s.to_bits(),
            ((r.x * r.c - r.z * r.s) * 10.).round() as i64,
            a[2] as u32,
        );
        let near = origins.entry(key).or_default();
        for &b in near.iter() {
            let cap = count[i].min(count[b]).min(9);
            let mut n = 0;
            while n < cap && opposite(w[i + n], w[b + n]) {
                n += 1;
            }
            // An odd number of intervening spans gives the central weave
            // a free crossing instead of a column through both roads.
            if n >= 5 {
                // Bid a shorter fit too. A ridge on the ninth parcel
                // need not cost the interchange between the first five.
                for span in (5..=n).step_by(2) {
                    submit(b, span);
                }
            }
        }
        near.push(i);
    }
    bids.sort_unstable_by(|a, b| {
        a.score
            .total_cmp(&b.score)
            .then(a.a.cmp(&b.a))
            .then(a.b.cmp(&b.b))
    });
    bids
}

pub(super) fn clear(
    land: &mut Land<'_>,
    w: &[Ward],
    start: usize,
    count: usize,
    y: f64,
) -> Result<bool, String> {
    for pair in w[start..start + count].windows(2) {
        let q = plot(pair[0]);
        let b = pair[1];
        let (along, _) = offset(q, b[0], b[1]);
        let gap = along - b[2] - q.u;
        if gap > 24. && land.at(q.point(q.u + gap * 0.5, 0.))? > y - 23. {
            return Ok(false);
        }
    }
    Ok(true)
}
