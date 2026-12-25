// honest [n]: does `solid` ever claim more room than there is? Steps along random
// lines and compares the claimed distance with where the surface is really met.
#[path = "../src/planet/bedrock.rs"]
#[allow(dead_code)]
mod bedrock;
#[path = "../src/planet/rubble.rs"]
#[allow(dead_code)]
mod rubble;
use bedrock::*;
fn main() {
    let n: i64 = std::env::args()
        .nth(1)
        .map_or(20000, |s| s.parse().unwrap());
    let rocks = [
        Rock {
            bed_m: 7.5,
            crack_m: 8.,
            hard: 1.,
            grain_m: 0.035,
            dissolves: 0.15,
        },
        Rock {
            bed_m: 1.3,
            crack_m: 1.9,
            hard: 0.85,
            grain_m: 0.03,
            dissolves: 0.6,
        },
        Rock {
            bed_m: 0.35,
            crack_m: 0.6,
            hard: 0.15,
            grain_m: 0.02,
            dissolves: 0.,
        },
    ];
    let k = child(0x67656e, 7);
    let c = Cliff::new(
        k,
        Column {
            seed: child(k, 1),
            rocks: &rocks,
        },
        900.,
        320.,
        0.68,
        70.,
    );
    let mut large = 0;
    let (mut over, mut worst, mut near, mut kinds) = (0, 0f64, 0, [0; 3]);
    let t = std::time::Instant::now();
    let mut calls = 0u64;
    for i in 0..n {
        let r = |j: i64| draw(child(k, 7000 + i), j);
        // Find a place close to the surface, then look around it.
        let mut p = [400. * (r(0) - 0.5), 300. * r(1), 260.];
        let d = unit([0.6 * (r(2) - 0.5), 0.6 * (r(3) - 0.7), -1.]);
        let stop = 0.02 * (1. + 200. * r(4) * r(4));
        let mut hit = false;
        for _ in 0..600 {
            let f = c.solid(p, 0.05);
            calls += 1;
            if f.distance < stop {
                hit = true;
                break;
            }
            for a in 0..3 {
                p[a] += d[a] * f.distance * 0.7
            }
        }
        if !hit {
            continue;
        }
        let f = c.solid(p, 0.05);
        calls += 1;
        if f.distance <= 0.01 {
            continue;
        }
        near += 1;
        // A point inside the claimed ball must not be inside rock.
        let mut bad = 0f64;
        for j in 0..12 {
            let q = unit([
                r(20 + j * 3) - 0.5,
                r(21 + j * 3) - 0.5,
                r(22 + j * 3) - 0.5,
            ]);
            let s = f.distance * 0.98;
            let g = c.solid([p[0] + q[0] * s, p[1] + q[1] * s, p[2] + q[2] * s], 0.05);
            calls += 1;
            if g.distance < -0.002 {
                // How far off is the claim? Walk back to where rock begins.
                let (mut lo, mut hi) = (0., s);
                for _ in 0..12 {
                    let m = 0.5 * (lo + hi);
                    let at = [p[0] + q[0] * m, p[1] + q[1] * m, p[2] + q[2] * m];
                    if c.solid(at, 0.05).distance < 0. {
                        hi = m
                    } else {
                        lo = m
                    }
                }
                bad = bad.max(f.distance - hi);
            }
        }
        if bad > 0. {
            over += 1;
            if bad > 0.05 {
                large += 1
            }
            kinds[f.kind as usize] += 1;
            if bad > worst {
                worst = bad;
                if std::env::args().nth(2).is_some() {
                    println!("{bad:.3} {p:?} {f:?}")
                }
            }
        }
    }
    println!(
        "{near} places near rock, {over} claim too much ({:.2} %), {large} by more than 5 cm, worst by {worst:.3} m, by kind {kinds:?}, {:.1} us a query",
        100. * over as f64 / near.max(1) as f64,
        t.elapsed().as_secs_f64() * 1e6 / calls as f64
    );
}
