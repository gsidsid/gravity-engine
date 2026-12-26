// Not built by any recipe yet. Compile it beside a copy of apps/worker/src/planet.rs and
// planet/, with list.rs appended to planet/stones.rs and its functions exported.
// Does any stone of the sandbox hang in the air? Every corner that is drawn against the ground that is drawn.
#[allow(dead_code)] mod descent;
#[allow(dead_code)] mod planet;
fn main() {
    let a: Vec<String> = std::env::args().skip(1).collect();
    let (theme, seed) = (&a[0], &a[1]);
    let world = format!(r#"{{"theme":"{theme}","seed":{seed},"port":false}}"#);
    let (mut rest, mut hang) = (0, 0);
    let mut worst: Vec<(f64, String)> = vec![];
    // Steepness, stones, floating by more than a fifth of their width, hanging edges.
    let mut table = [[0usize; 5]; 5];
    for level in [6u8, 4, 2] {
        let size = 8. * f64::from(1u32 << level);
        for k in 0..if level == 6 { 8 } else { 24 } {
            let at = |v: i32| ((v as f64) * 100. / size).floor() as i32;
            let (tx, tz) = (at(k * 37 % 41 - 20), at(k * 23 % 39 - 19));
            let b = planet::stones(&world, level, tx, tz).unwrap();
            let u = |i: usize| u32::from_le_bytes(b[i..i + 4].try_into().unwrap()) as usize;
            let f = |i: usize| f32::from_le_bytes(b[i..i + 4].try_into().unwrap()) as f64;
            let s = |i: usize| f64::from(i16::from_le_bytes(b[i..i + 2].try_into().unwrap())) / 32767.;
            let base: [f64; 3] = std::array::from_fn(|a| f64::from_le_bytes(b[24 + 8 * a..32 + 8 * a].try_into().unwrap()));
            let (n, rows) = (u(0), u(8));
            let mut all: Vec<Vec<[f64; 3]>> = vec![vec![]; rows];
            let v0 = 48 + 96 * rows;
            for v in 0..n {
                let i = v0 + 16 * v;
                let r = u16::from_le_bytes(b[i + 6..i + 8].try_into().unwrap()) as usize;
                let q = 48 + 96 * r;
                let p: [f64; 3] = std::array::from_fn(|a| s(i + 2 * a) * f(q + 80 + 4 * a));
                let t: [f64; 4] = std::array::from_fn(|a| f(q + 16 + 4 * a));
                let cross = |a: [f64; 3], b: [f64; 3]| [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
                let e = [t[0], t[1], t[2]];
                let c = cross(e, p); let c = cross(e, std::array::from_fn(|a| c[a] + t[3] * p[a]));
                all[r].push(std::array::from_fn(|a| base[a] + f(q + 4 * a) + p[a] + 2. * c[a]));
            }
            let places: Vec<[f64; 2]> = all.iter().flatten().map(|p| [p[0], p[2]]).collect();
            let soil = planet::soil(&world, &places);
            let mut i = 0;
            for (r, v) in all.iter().enumerate() {
                let q = 48 + 96 * r;
                let (wide, down, y) = (f(q + 44), f(q + 60), base[1] + f(q + 4) - f(q + 56));
                let up = (1. - f(q + 48).powi(2) - f(q + 52).powi(2)).max(0.).sqrt();
                let slot = [0.95, 0.85, 0.72, 0.55].iter().filter(|&&n| up < n).count();
                let g = &soil[i..i + v.len()]; i += v.len();
                if v.is_empty() { continue }
                // Far away the broad ground is drawn and the stone moves with it.
                let least = v.iter().zip(g).map(|(p, g)| p[1] - down - g[0]).fold(1e9, f64::min) * up;
                let close = v.iter().zip(g).map(|(p, g)| p[1] - g[1]).fold(1e9, f64::min) * up;
                // The lowest corner in each of eight directions: how much of the outline hangs free?
                let c: [f64; 2] = [base[0] + f(q), base[2] + f(q + 8)];
                let mut low = [1e9f64; 8];
                for (p, g) in v.iter().zip(g) { let (x, z) = (p[0] - c[0], p[2] - c[1]); if x.hypot(z) < 0.25 * wide { continue }
                    let k = usize::from(x > 0.) * 4 + usize::from(z > 0.) * 2 + usize::from(x.abs() > z.abs()); low[k] = low[k].min((p[1] - down - g[0]) * up); }
                let free = low.iter().filter(|&&l| l < 1e8 && l > 0.12 * wide).count();
                let t = &mut table[slot]; t[0] += 1;
                let fly = least.max(close);
                if fly > 0.02 { t[1] += 1 } if fly > 0.2 * wide { t[2] += 1 }
                if free >= 3 { t[3] += 1 } if free >= 5 { t[4] += 1 }
                // A stone may rest on a larger one: is one right under it?
                let on = all[..r].iter().any(|o| o.iter().any(|p| (p[0] - c[0]).hypot(p[2] - c[1]) < 0.6 * wide && (p[1] - v.iter().map(|p| p[1]).fold(1e9, f64::min)).abs() < 0.35 * wide));
                if fly > 0.02 { if on { rest += 1 } else { hang += 1 } }
                worst.push((fly, format!("on another {on} width {wide:.2} level {level} at {:.1} {y:.1} {:.1} up {up:.2} above drawn {least:.2} above touched {close:.2} step {down:.2} free sides {free}", c[0], c[1])));
            }
        }
    }
    println!("{theme} {seed}: ground up component, stones, off the ground, off by a fifth of the width, 3+ sides of 8 free, 5+ free");
    for (n, t) in ["> .95", "> .85", "> .72", "> .55", "less "].iter().zip(table) { println!("  {n} {t:?}") }
    println!("  off the ground by over 2 cm: {rest} rest on a larger stone, {hang} hang free");
    worst.sort_by(|a, b| b.0.total_cmp(&a.0));
    for w in worst.iter().take(18) { println!("  {:.2} m: {}", w.0, w.1) }
}
