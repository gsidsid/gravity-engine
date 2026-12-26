// Not built by any recipe yet. Compile it beside a copy of apps/worker/src/planet.rs and
// planet/, with list.rs appended to planet/stones.rs and its functions exported.
// How stones of the sandbox are spread: sizes, spacing and cover, in windows of 32 m.
#[allow(dead_code)] mod descent;
#[allow(dead_code)] mod planet;
fn main() {
    for (theme, seed) in [("badlands", 39), ("dune", 77), ("alpine", 7), ("meadow", 26), ("ice", 50)] {
        let world = format!(r#"{{"theme":"{theme}","seed":{seed},"port":false}}"#);
        let mut spots = vec![];
        for (cx, cz) in (0..9).map(|k| ((k * 37 % 61 - 30) * 6, (k * 23 % 59 - 29) * 6)) {
            let all = planet::list(&world, [f64::from(cx) * 8., f64::from(cz) * 8.], 32., 0.06);
            spots.push((all.iter().map(|s| 0.6 * s[2] * s[2]).sum::<f64>() / 1024., cx, cz, all));
        }
        spots.retain(|s| s.3.iter().filter(|s| s[2] > 0.12).count() > 40);
        println!("{theme}: {} of 9 windows are stony", spots.len());
        spots.sort_by(|a, b| a.0.total_cmp(&b.0));
        if spots.is_empty() { println!("{theme}: no stony spot"); continue }
        for (name, k) in [("sparse", spots.len() / 6), ("medium", spots.len() / 2), ("dense", spots.len() - 1)] {
            let (cover, cx, cz, all) = &spots[k];
            let over = |d: f64| all.iter().filter(|s| s[2] >= d).count();
            let steep = |a: f64, b: f64| (over(a) as f64 / over(b).max(1) as f64).ln() / (b / a).ln();
            // Clark and Evans: 1 is random, above it even, below it in clusters.
            let near = |lo: f64, hi: f64| { let v: Vec<_> = all.iter().filter(|s| s[2] >= lo && s[2] < hi).collect(); if v.len() < 20 { return f64::NAN }
                let sum: f64 = v.iter().map(|a| v.iter().filter(|b| (a[0], a[1]) != (b[0], b[1])).map(|b| (a[0]-b[0]).hypot(a[1]-b[1])).fold(1e9, f64::min)).sum();
                sum / v.len() as f64 / (0.5 / (v.len() as f64 / 1024.).sqrt()) };
            // Spread of the number in squares of 4 m: variance over mean, 1 is random.
            let clump = { let mut n = [0f64; 64]; for s in all.iter().filter(|s| s[2] >= 0.12) { let i = ((s[0] - f64::from(*cx) * 8.) / 4.).clamp(0., 7.) as usize; let j = ((s[1] - f64::from(*cz) * 8.) / 4.).clamp(0., 7.) as usize; n[j * 8 + i] += 1. }
                let m = n.iter().sum::<f64>() / 64.; n.iter().map(|v| (v - m).powi(2)).sum::<f64>() / 64. / m };
            let (x0, z0) = (f64::from(*cx) * 8., f64::from(*cz) * 8.);
            let by = |x: f64, z: f64| all.iter().min_by(|a, b| (a[0] - x).hypot(a[1] - z).total_cmp(&(b[0] - x).hypot(b[1] - z))).unwrap();
            let (a, b) = (by(x0 + 16., z0 + 3.), by(x0 + 16., z0 + 15.));
            println!("LENS {theme} {name} [{:.1},{:.1},{:.1}] [{:.1},{:.1},{:.1}]", a[0], a[3] + 1.7 + a[2], a[1], b[0], b[3], b[1]);
            println!("{theme:9}{name:7} at {:5} {:5} height {:.0}: cover {:4.1} %, wider than 6/12/20/35/60 cm, 1/2/4 m: {:?}, steepness .06-.12 {:.2} .12-.35 {:.2} .35-1 {:.2} 1-3 {:.2}, spacing small {:.2} middle {:.2} large {:.2}, clumping {clump:.1}", cx * 8, cz * 8, all[0][3], cover * 100., [0.06, 0.12, 0.2, 0.35, 0.6, 1., 2., 4.].map(over), steep(0.06, 0.12), steep(0.12, 0.35), steep(0.35, 1.), steep(1., 3.), near(0.12, 0.2), near(0.2, 0.6), near(0.6, 9.));
        }
    }
}
