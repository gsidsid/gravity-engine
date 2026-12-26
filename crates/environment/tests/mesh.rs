//! Any solid to triangles: closed, sharp, and the same in any order.
use gravity_environment::planet::bedrock::{P, dot, noise, unit};
use gravity_environment::planet::mesh::{
    Around, Block, EVEN, Grid, Mesh, Sample, Solid, UPRIGHT, mesh,
};
use std::collections::HashMap;

fn plain(distance: f64, p: P) -> Sample {
    Sample {
        distance,
        field: distance,
        kind: 1,
        key: 7,
        unit: 3,
        place: p,
        axes: UPRIGHT,
    }
}
/// A tilted box with rough sides. `claim` is the share of the distance it admits.
fn slab(p: P, fine: f64, claim: f64) -> Sample {
    let axes = [
        unit([0.8, 0.36, 0.48]),
        unit([-0.6, 0.48, 0.64]),
        [0., -0.8, 0.6],
    ];
    let half = [1.3, 0.5, 0.9];
    let q = axes.map(|a| dot(a, p));
    let mut d = (0..3).fold(-9f64, |d, a| d.max(q[a].abs() - half[a]));
    let bump = 0.4;
    if bump > fine * 2. {
        d += 0.05 * (1. - fine * 2. / bump) * noise(3, q.map(|v| v / bump))
    }
    Sample {
        place: q,
        axes: std::array::from_fn(|a| axes[a]),
        field: d,
        ..plain(d * claim, p)
    }
}
/// Edges that no other triangle runs back along, over many blocks.
fn open_edges(all: &[(P, Mesh)]) -> usize {
    let mut sides: HashMap<([i64; 3], [i64; 3]), i32> = HashMap::new();
    for (o, m) in all {
        let at = |i: u32| {
            let p = m.vertices[i as usize].position;
            std::array::from_fn(|a| ((o[a] + p[a]) * 1e6).round() as i64)
        };
        for t in m.indices.chunks(3) {
            for k in 0..3 {
                let (a, b) = (at(t[k]), at(t[(k + 1) % 3]));
                if a < b {
                    *sides.entry((a, b)).or_default() += 1
                } else if a > b {
                    *sides.entry((b, a)).or_default() -= 1
                }
            }
        }
    }
    sides.values().filter(|&&n| n != 0).count()
}
/// 4 x 4 x 4 blocks. Those that `fine` picks are split into eight.
fn tree(claim: f64, cell_m: f64, fine: impl Fn([i64; 3]) -> bool) -> Vec<(P, Mesh)> {
    let n = 8;
    let g = Grid {
        origin: [-2. * f64::from(n) * 2. * cell_m; 3],
        cell_m,
        cells: [n; 3],
    };
    let split = |at: [i64; 3]| at.iter().all(|&a| (0..4).contains(&a)) && fine(at);
    let mut out = vec![];
    let mut put = |b: Block| {
        let around: Around = std::array::from_fn(|k| {
            let k = k as i64;
            let to = [
                b.at[0] + k % 3 - 1,
                b.at[1] + k / 3 % 3 - 1,
                b.at[2] + k / 9 - 1,
            ];
            if b.level == 1 {
                -i8::from(split(to))
            } else {
                i8::from(!split(to.map(|a| a.div_euclid(2))))
            }
        });
        let side = f64::from(n) * cell_m * (1 << b.level) as f64;
        let m = mesh(&mut |p: P, f: f64| slab(p, f, claim), &g, b, &around);
        out.push((
            std::array::from_fn(|a| g.origin[a] + b.at[a] as f64 * side),
            m,
        ))
    };
    for k in 0..64 {
        let at = [k % 4, k / 4 % 4, k / 16];
        if split(at) {
            for c in 0..8 {
                put(Block {
                    level: 0,
                    at: [at[0] * 2 + c % 2, at[1] * 2 + c / 2 % 2, at[2] * 2 + c / 4],
                })
            }
        } else {
            put(Block { level: 1, at })
        }
    }
    out
}

#[test]
fn levels_join_without_a_crack() {
    let picks: [fn([i64; 3]) -> bool; 5] = [
        |_| false,
        |_| true,
        |a| a[0] < 2,
        |a| (a[0] + a[1] + a[2]) % 2 == 0,
        |a| a[0] * 7 % 4 + a[1] * 5 % 3 + a[2] % 3 > 3,
    ];
    for (n, pick) in picks.iter().enumerate() {
        let all = tree(1., 0.06, pick);
        assert!(all.iter().map(|m| m.1.indices.len()).sum::<usize>() > 900);
        assert_eq!(open_edges(&all), 0, "arrangement {n}");
    }
}

#[test]
fn a_solid_may_claim_less_room_than_it_has() {
    let (whole, half) = (tree(1., 0.06, |a| a[0] < 2), tree(0.4, 0.06, |a| a[0] < 2));
    let count = |t: &[(P, Mesh)]| t.iter().map(|m| m.1.indices.len()).sum::<usize>();
    assert_eq!(count(&whole), count(&half));
    assert_eq!(open_edges(&half), 0);
    // Empty space costs little: far fewer questions than lattice points.
    let asked: u64 = whole.iter().map(|m| m.1.samples).sum();
    let points = whole.len() as u64 * 9 * 9 * 9;
    assert!(asked < points * 2, "{asked} of {points}");
}

/// A solid that knows a cheap bound besides its slow, cautious distance.
struct Bounded(bool);
impl Solid for Bounded {
    fn solid(&mut self, p: P, fine: f64) -> Sample {
        slab(p, fine, 0.1)
    }
    fn rough(&mut self, p: P, fine: f64) -> f64 {
        if self.0 {
            slab(p, fine, 0.8).distance
        } else {
            0.
        }
    }
}
#[test]
fn a_rough_bound_saves_questions_and_changes_nothing() {
    let g = Grid {
        origin: [-2.; 3],
        cell_m: 0.125,
        cells: [32; 3],
    };
    let one = Block {
        level: 0,
        at: [0; 3],
    };
    let slow = mesh(&mut Bounded(false), &g, one, &EVEN);
    let fast = mesh(&mut Bounded(true), &g, one, &EVEN);
    let bits = |m: &Mesh| -> Vec<_> {
        m.vertices
            .iter()
            .map(|v| (v.position.map(f64::to_bits), v.normal.map(f64::to_bits)))
            .collect()
    };
    assert!(bits(&slow) == bits(&fast) && slow.indices == fast.indices);
    assert!(
        fast.samples * 2 < slow.samples,
        "{} of {}",
        fast.samples,
        slow.samples
    );
}
#[test]
fn edges_stay_sharp_and_faces_stay_flat() {
    let axes = [
        unit([0.8, 0.36, 0.48]),
        unit([-0.6, 0.48, 0.64]),
        [0., -0.8, 0.6],
    ];
    let mut cube = |p: P, _: f64| {
        plain(
            axes.iter()
                .fold(-9f64, |d, a| d.max(dot(*a, p).abs() - 0.7)),
            p,
        )
    };
    let g = Grid {
        origin: [-1.6; 3],
        cell_m: 0.2,
        cells: [16; 3],
    };
    let at = Block {
        level: 0,
        at: [0; 3],
    };
    let m = mesh(&mut cube, &g, at, &EVEN);
    let (mut corner, mut worst, mut flat) = (0f64, 0f64, 0);
    for v in &m.vertices {
        let q = axes.map(|a| dot(a, v.position.map(|x| x - 1.6)));
        worst = worst.max((0..3).fold(-9f64, |d, a| d.max(q[a].abs())) - 0.7);
        corner = corner.max(dot(q, q).sqrt());
        if axes.iter().any(|a| dot(*a, v.normal).abs() > 0.999) {
            flat += 1
        }
    }
    // The slope is measured over a small step, which may straddle an edge.
    assert!(flat * 100 > m.vertices.len() * 97);
    assert!(worst.abs() < 0.02, "a vertex is {worst} m off");
    // Marching cubes would cut a tenth of a metre off here.
    assert!(corner > 0.7 * 3f64.sqrt() - 0.03, "corner at {corner}");
}

#[test]
fn triangles_face_out_and_carry_the_rock() {
    let all = tree(1., 0.06, |a| a[1] < 2);
    for (o, m) in &all {
        for v in &m.vertices {
            let p = std::array::from_fn(|a| o[a] + v.position[a]);
            let here = slab(p, 0.06, 1.).place;
            assert!((0..3).all(|a| (here[a] - v.place[a]).abs() < 1e-9));
            assert_eq!((v.key, v.unit, v.kind), (7, 3, 1));
        }
    }
    let volume: f64 = all
        .iter()
        .flat_map(|(o, m)| {
            m.indices.chunks(3).map(move |t| {
                let [a, b, c]: [P; 3] = std::array::from_fn(|k| {
                    std::array::from_fn(|a| o[a] + m.vertices[t[k] as usize].position[a])
                });
                (a[0] * (b[1] * c[2] - b[2] * c[1])
                    + a[1] * (b[2] * c[0] - b[0] * c[2])
                    + a[2] * (b[0] * c[1] - b[1] * c[0]))
                    / 6.
            })
        })
        .sum();
    let true_volume = 8. * 1.3 * 0.5 * 0.9;
    assert!((volume / true_volume - 1.).abs() < 0.08, "{volume}");
}
