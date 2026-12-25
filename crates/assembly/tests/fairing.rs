use gravity_assembly::{Cluster, Part, Port, Pose, Socket, fairing::*};
use gravity_spatial::{Point, Vec3};
use std::{
    collections::BTreeSet,
    f64::consts::{FRAC_PI_2, PI, TAU},
    slice,
};

fn panel(owner: u64, start: f64, end: f64) -> Panel {
    Panel {
        owner,
        material: 3,
        x: [start, end],
    }
}

fn barrel() -> Spine {
    Spine {
        id: 205,
        pose: Pose::identity(),
        sections: vec![
            Section::new(-2., 0., 2., 2., 2.),
            Section::new(2., 0., 2., 2., 2.),
        ],
        panels: vec![panel(10, -2., 2.)],
        openings: vec![],
    }
}

fn build(s: &Spine) -> Mesh {
    tessellate(slice::from_ref(s), &[], Resolution::default()).unwrap()
}

fn verify(mesh: &Mesh) {
    let mut end = 0;
    for group in &mesh.groups {
        assert_eq!(group.indices.start, end);
        assert!(!group.indices.is_empty());
        end = group.indices.end;
        assert_eq!(end % 3, 0);
    }
    assert_eq!(end, mesh.indices.len());
    assert_eq!(
        mesh.indices.iter().collect::<BTreeSet<_>>().len(),
        mesh.vertices.len()
    );
    for v in &mesh.vertices {
        assert!(v.position_m.coords.iter().all(|x| x.is_finite()));
        assert!(v.uv.iter().all(|v| (0.0..=1.0).contains(v)));
        assert!((v.normal.norm() - 1.).abs() < 1e-12);
        assert!((v.tangent.norm() - 1.).abs() < 1e-12);
        assert!(v.tangent.dot(&v.normal).abs() < 1e-12);
    }
    for indices in mesh.indices.chunks_exact(3) {
        let [a, b, c] = [0, 1, 2].map(|j| mesh.vertices[indices[j] as usize]);
        let n = (b.position_m - a.position_m).cross(&(c.position_m - a.position_m));
        assert!(n.dot(&(a.normal + b.normal + c.normal)) > 0.);
    }
}

#[test]
fn closed_rings_have_one_uv_seam_and_shared_owner_edges() {
    let mut s = barrel();
    s.panels = vec![panel(10, -2., 0.), panel(11, 0., 2.)];
    let mesh = build(&s);
    verify(&mesh);
    assert_eq!(mesh.vertices.len(), 49 * 5);
    assert_eq!(mesh.indices.len(), 48 * 4 * 6);
    for i in 0..5 {
        let at = |v: f64| {
            *mesh
                .vertices
                .iter()
                .find(|p| p.uv == [i as f64 / 4., v])
                .unwrap()
        };
        let (a, b) = (at(0.), at(1.));
        assert_eq!(a.position_m, b.position_m);
        assert_eq!(a.normal, b.normal);
        assert_eq!(a.tangent, b.tangent);
        assert_eq!(a.normal, Vec3::y());
        assert_eq!(a.tangent, Vec3::x());
    }
    let edges = |j: usize| {
        mesh.indices[mesh.groups[j].indices.clone()]
            .iter()
            .copied()
            .collect::<BTreeSet<_>>()
    };
    assert_eq!(edges(0).intersection(&edges(1)).count(), 49);
}

#[test]
fn analytic_frames_follow_curvature_offset_taper_and_roll() {
    let mut s = barrel();
    s.pose = Pose::new(Vec3::new(4., -19., 3.), Vec3::new(1., -0.7, 1.1));
    s.sections = vec![
        Section::new(-2., -0.3, 1.2, 1., 1.63),
        Section {
            roll_rad: 0.14,
            center_z: -0.22,
            ..Section::new(-0.41, 0.16, 2.7, 1.75, 1.98)
        },
        Section {
            roll_rad: 0.67,
            center_z: 0.45,
            ..Section::new(2., 0.29, 4.3, 1.33, 3.24)
        },
    ];
    verify(&build(&s));
    let sample = |x, a| s.sample(x, a).unwrap();
    let h = 1e-6;
    for x in [-1.91, -1., -0.41, 0.74, 1.81] {
        for a in [-1.234, 0., 0.712, FRAC_PI_2, 2.84, PI, 4.91] {
            let v = sample(x, a);
            let tx = sample(x + h, a).position_m - sample(x - h, a).position_m;
            let ta = sample(x, a + h).position_m - sample(x, a - h).position_m;
            assert!((tx.normalize() - v.tangent).norm() < 2e-6);
            assert!((ta.cross(&tx).normalize() - v.normal).norm() < 2e-6);
        }
    }
    assert_eq!(sample(0., 0.), sample(0., TAU));
    let a = sample(-0.41 - h, 0.76);
    let b = sample(-0.41 + h, 0.76);
    assert!((a.normal - b.normal).norm() < 1e-5);
    assert!((a.tangent - b.tangent).norm() < 1e-5);
}

#[test]
fn non_grid_cuts_cross_the_seam_without_bridging_the_gap() {
    let mut s = barrel();
    s.panels = vec![panel(10, -2., -0.287), panel(11, -0.13, 2.)];
    s.openings.push(Opening {
        x: [0.182, 1.271],
        center_rad: 0.03,
        half_angle_rad: 0.42,
    });
    let mesh = build(&s);
    verify(&mesh);
    assert_eq!(mesh.groups.len(), 2);
    for g in &mesh.groups {
        for t in mesh.indices[g.indices.clone()].chunks_exact(3) {
            let points = [0, 1, 2].map(|i| mesh.vertices[t[i] as usize]);
            if g.owner == 10 {
                assert!(points.iter().all(|v| v.position_m.x <= -0.287));
            } else {
                assert!(points.iter().all(|v| v.position_m.x >= -0.13));
                assert!(points.iter().all(|v|v.position_m.x<=0.182)
                    ||points.iter().all(|v|v.position_m.x>=1.271)
                    ||points.iter().all(|v|(0.45-1e-12..=TAU-0.39+1e-12).contains(&(v.uv[1]*TAU))));
            }
        }
    }
    for x in [-0.287, -0.13, 0.182, 1.271] {
        assert!(mesh.vertices.iter().any(|v| v.position_m.x == x));
    }
    assert_eq!(s.sample(1., 0.).unwrap().position_m, Point::new(1., 1., 0.));
}

#[test]
fn clearance_checks_interiors_and_every_spine() {
    let first = barrel();
    let mut second = barrel();
    second.id += 1;
    second.pose = Pose::translation(0., 1e-4, 0.);
    let mesh = build(&first);
    let original = [0, 1, 2].map(|j| mesh.vertices[mesh.indices[j] as usize].position_m);
    let center_m = Point::from(original.iter().map(|p| p.coords).sum::<Vec3>() / 3.);
    let guard = Clearance {
        center_m,
        radius_m: 0.001,
    };
    assert!(
        original
            .iter()
            .all(|p| (*p - center_m).norm() > guard.radius_m)
    );
    let cut = tessellate(&[first, second], &[guard], Resolution::default()).unwrap();
    verify(&cut);
    assert_eq!(cut.indices.len(), 2 * (mesh.indices.len() - 3));
    for g in cut.groups {
        assert_eq!(g.indices.len(), mesh.indices.len() - 3);
    }
}

// The yard's editable +X flight profile. Keep the browser recipe authoritative.
// Expected values come from pressureBody() and pressure(), independent of Rust.
fn flight_profile() -> Spine {
    let mut s = barrel();
    s.sections = [
        [-9.32, 0., 3.96, 2.42, 2.15],
        [-8.5, 0.008, 5.91, 2.91, 2.36],
        [-6.11, 0.023, 6.81, 3.37, 2.48],
        [-3.49, 0.068, 6.93, 3.94, 2.34],
        [0.37, 0.112, 6.72, 4.41, 2.23],
        [3.72, 0.239, 5.95, 4.84, 2.24],
        [6.38, 0.352, 5.41, 5.06, 2.18],
        [7.78, 0.316, 5.146, 4.86, 2.31],
        [9.045, 0.243, 4.85, 4.25, 2.5],
        [9.42, 0.218, 4.68, 4.11, 2.5],
        [10.53, 0.061, 3.83, 3.16, 2.416],
        [11.394, -0.031, 2.98, 2.559, 2.21],
        [11.883, 0., 2.13, 2.04, 2.],
    ]
    .into_iter()
    .map(|[x, y, w, h, n]| Section::new(x, y, w, h, n))
    .collect();
    s.panels = vec![panel(20, -9.32, -6.11), panel(10, -6.11, 11.883)];
    // A conservative rectangular reservation for the curved pod bay.
    s.openings.push(Opening {
        x: [-4.874, 4.387],
        center_rad: 0.,
        half_angle_rad: 0.827,
    });
    s
}

#[test]
fn editable_flight_profile_matches_stock_and_refit() {
    let mut s = flight_profile();
    let stock = build(&s);
    verify(&stock);
    let sample = |s: &Spine| s.sample(1.758, 0.713).unwrap().position_m;
    let collar = s.sample(-7.91, -1.7).unwrap().position_m;
    assert!((sample(&s) - Point::new(1.758, 1.9556586084318657, 2.190439481822077)).norm() < 1e-12);
    let original = s.sections[4];
    s.sections[4].center_y = 0.25;
    s.sections[4].width = 7.42;
    assert!((sample(&s) - Point::new(1.758, 2.047291142122529, 2.360355195787369)).norm() < 1e-12);
    assert_eq!(s.sample(-7.91, -1.7).unwrap().position_m, collar);
    let refit = build(&s);
    verify(&refit);
    assert_eq!(stock.groups, refit.groups);
    assert_ne!(stock.vertices, refit.vertices);
    s.sections[4] = original;
    assert_eq!(stock, build(&s));
}

// Catalog 301's four independently mounted 4 m × 8 m drums along +Y.
// Only the illustrative fairings are authored here. No edit to the catalog.
#[test]
fn freighter_side_spines_are_independent_and_order_stable() {
    let mut spines: Vec<_> = [(11, 3.5, 0.), (12, -3.5, 0.), (13, 0., 3.5), (14, 0., -3.5)]
        .into_iter()
        .map(|(id, x, z)| Spine {
            id,
            pose: Pose::new(Vec3::new(x, 3., z), FRAC_PI_2 * Vec3::z()),
            sections: vec![
                Section::new(-4., 0., 4., 4., 2.),
                Section::new(0., 0., 4.2, 4.2, 2.),
                Section::new(4., 0., 4., 4., 2.),
            ],
            panels: vec![panel(id, -4., 4.)],
            openings: vec![],
        })
        .collect();
    let assemble = |s: &[Spine]| tessellate(s, &[], Resolution::default()).unwrap();
    let stock = assemble(&spines);
    verify(&stock);
    let p = spines[0].sample(4., 0.).unwrap().position_m;
    assert!((p - Point::new(1.5, 7., 0.)).norm() < 1e-12);
    spines.reverse();
    assert_eq!(stock, assemble(&spines));
    spines[0].sections[1].height = 4.68;
    let edited = assemble(&spines);
    for g in &stock.groups {
        let changed = stock.indices[g.indices.clone()]
            .iter()
            .any(|&i| stock.vertices[i as usize] != edited.vertices[i as usize]);
        assert_eq!(changed, g.owner == 14);
    }
}

fn welded_pair() -> Cluster {
    let socket = |offset_m, outward| Socket {
        kind: "flange".into(),
        offset_m,
        outward,
    };
    let part = |id, side: f64| Part {
        id,
        pose: Pose::translation(side, 0., 0.),
        half_extents_m: Vec3::repeat(1.),
        mass_kg: 12.,
        damage_j: 0.,
        last_contact: None,
        sockets: [
            (1, socket(Point::new(-side, 0., 0.), -side * Vec3::x())),
            (2, socket(Point::new(0., 1., 0.), Vec3::y())),
        ]
        .into(),
    };
    Cluster::compile(
        vec![part(10, -1.), part(11, 1.)],
        vec![[Port(10, 1), Port(11, 1)]],
        Vec3::x(),
        Vec3::z(),
    )
    .unwrap()
}

#[test]
fn welded_ports_guard_actual_poses_and_detached_owners_cannot_leak() {
    let cluster = welded_pair();
    let mut s = barrel();
    s.panels = vec![panel(10, -2., 0.), panel(11, 0., 2.)];
    let r = Resolution::default();
    let before = cluster.budget().unwrap();
    let pair = slice::from_ref(&s);
    let cut = cluster.fairing(pair, &[(Port(11, 2), 0.21)], r).unwrap();
    verify(&cut);
    let full = build(&s);
    assert!(cut.indices.len() < full.indices.len());
    assert_eq!(cut.groups[0], full.groups[0]);
    assert!(
        cut.vertices
            .iter()
            .all(|v| (v.position_m - Point::new(1., 1., 0.)).norm() > 0.21)
    );
    assert!(cluster.fairing(pair, &[(Port(11, 9), 0.21)], r).is_err());
    let after = cluster.budget().unwrap();
    assert_eq!(before.kinetic_j, after.kinetic_j);
    assert_eq!(before.angular_kg_m2_s, after.angular_kg_m2_s);
    let children = cluster.detach(Port(11, 1), 0., None).unwrap();
    assert_eq!(children.len(), 2);
    for child in children {
        assert!(child.fairing(pair, &[], r).is_err());
        let mut retained = s.clone();
        retained
            .panels
            .retain(|p| child.parts().contains_key(&p.owner));
        let child_mesh = child.fairing(&[retained], &[], r).unwrap();
        assert_eq!(child_mesh.groups.len(), 1);
        assert_eq!(child_mesh.indices.len(), full.indices.len() / 2);
    }
}

#[test]
fn budgets_count_cut_rows_and_columns_before_trimming() {
    let mut s = barrel();
    let exact = Resolution {
        sides: 8,
        steps_per_interval: 1,
        max_vertices: 18,
        max_triangles: 16,
    };
    let check = |s: &Spine, r| tessellate(slice::from_ref(s), &[], r);
    assert_eq!(check(&s, exact).unwrap().indices.len(), 48);
    assert!(
        check(
            &s,
            Resolution {
                max_vertices: 17,
                ..exact
            }
        )
        .is_err()
    );
    assert!(
        check(
            &s,
            Resolution {
                max_triangles: 15,
                ..exact
            }
        )
        .is_err()
    );
    assert!(
        check(
            &s,
            Resolution {
                max_vertices: usize::MAX,
                ..exact
            }
        )
        .is_err()
    );
    assert!(
        check(
            &s,
            Resolution {
                sides: usize::MAX,
                ..exact
            }
        )
        .is_err()
    );
    assert!(
        check(
            &s,
            Resolution {
                steps_per_interval: usize::MAX,
                ..exact
            }
        )
        .is_err()
    );
    s.openings.push(Opening {
        x: [-0.2, 0.9],
        center_rad: 0.,
        half_angle_rad: 0.42,
    });
    assert!(check(&s, exact).is_err());
    let cut = check(
        &s,
        Resolution {
            max_vertices: 44,
            max_triangles: 60,
            ..exact
        },
    )
    .unwrap();
    verify(&cut);
    assert_eq!(cut.indices.len() / 3, 56);
    let mut another = s.clone();
    another.id += 1;
    assert!(
        tessellate(
            &[s, another],
            &[],
            Resolution {
                max_vertices: 87,
                max_triangles: 120,
                ..exact
            }
        )
        .is_err()
    );
}

#[test]
fn rejects_bad_shapes_and_impossible_clearance() {
    let s = barrel();
    let invalid = |edit: fn(&mut Spine)| {
        let mut draft = barrel();
        edit(&mut draft);
        assert!(tessellate(&[draft], &[], Resolution::default()).is_err());
    };
    invalid(|p| p.sections.clear());
    invalid(|p| p.sections.reverse());
    invalid(|p| p.sections[1].x = -2. + 1e-8);
    invalid(|p| p.sections[0].center_y = f64::NAN);
    invalid(|p| p.sections[0].center_z = f64::INFINITY);
    invalid(|p| p.sections[0].height = 0.);
    invalid(|p| p.sections[0].width = -1.);
    invalid(|p| p.sections[0].curvature = 1.);
    invalid(|p| p.sections[0].roll_rad = TAU * 4.);
    invalid(|p| p.pose.translation.x = f64::NAN);
    invalid(|p| p.panels[0].x[1] = 3.);
    invalid(|p| p.panels.push(panel(10, -1., 0.)));
    invalid(|p| {
        p.openings.push(Opening {
            x: [-1., 1.],
            center_rad: f64::NAN,
            half_angle_rad: 0.4,
        })
    });
    invalid(|p| {
        p.openings.push(Opening {
            x: [-1., 1.],
            center_rad: 0.,
            half_angle_rad: PI,
        })
    });
    assert!(s.sample(0., f64::NAN).is_err());
    assert!(s.sample(2.1, 0.).is_err());
    assert!(s.sample(f64::NAN, 0.).is_err());
    for radius_m in [0., -1., f64::NAN, 3.] {
        let g = Clearance {
            center_m: Point::origin(),
            radius_m,
        };
        assert!(tessellate(slice::from_ref(&s), &[g], Resolution::default()).is_err());
    }
    assert!(tessellate(&[s.clone(), s], &[], Resolution::default()).is_err());
}
