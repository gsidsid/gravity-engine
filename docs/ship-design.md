# Curved hulls and fairings

[Assembly](../crates/assembly/src/fairing.rs) can generate an indexed skin from editable sections without a renderer. Keep the section recipe alongside the part graph. Rebuild the skin after edits, staging or changes in member poses. Mass, sockets, welds, collision shapes and damage stay with the physical parts.

## Shape a spine

Every spine has its own pose in the common assembly frame. Local +X runs along the hull, +Y is dorsal and positive angles turn toward +Z. `Section::new` takes axial position, dorsal offset, full width, full height in metres and a superellipse exponent. Use 2 for elliptical sections or a higher value for broader shoulders. Set `center_z` for a sideways bend and `roll_rad` for continuous twist.

```rust
use gravity_assembly::{Pose, fairing::*};

fn main() -> Result<(), String> {
    let mut hull = Spine {
        id: 1,
        pose: Pose::identity(),
        sections: vec![
            Section::new(-3., 0., 2.0, 1.8, 2.0),
            Section::new(0., 0.2, 3.1, 2.4, 2.6),
            Section::new(4., 0., 1.2, 1.2, 2.0),
        ],
        panels: vec![
            Panel { owner: 20, material: 5, x: [-3., 0.] },
            Panel { owner: 10, material: 2, x: [0., 4.] },
        ],
        openings: vec![Opening {
            x: [0.4, 1.2], center_rad: 0., half_angle_rad: 0.32,
        }],
    };
    hull.sections[1].width += 0.25;
    let fitting = hull.sample(0.8, 0.)?;
    let mesh = tessellate(&[hull], &[], Resolution::default())?;
    assert_eq!(mesh.groups[1].owner, 10);
    assert!(fitting.normal.y > 0.);
    Ok(())
}
```

- A shape-preserving cubic connects the sections. The analytic tangent and normal also work inside a cut, so fittings follow edits independently of tessellation.
- List panels in increasing X order. Neighboring panels share an edge. Leave an interval unassigned for a full break, or reserve an angular opening for a bay. The compiler inserts the authored edges into the grid before trimming.
- For a welded vehicle use `cluster.fairing(&spines, &[(Port(10, 2), 0.18)], resolution)` with `gravity_assembly::Port`. This protects an 18 cm radius at the live socket across all spines. Any intersecting triangle is removed in full, so a coarse mesh can leave extra room. Use an explicit opening for a precise trim line. A missing owner, missing socket or completely removed panel fails the build.
- After detachment, retain the panels owned by each child and remove empty spines. Reuse the original sections to preserve the shape at the separation. Recompute poses and socket lists in each child’s frame.

## Export and verify

`Mesh::groups` maps each panel’s part, material and spine to a consecutive slice of `Mesh::indices`. Export triples of `u32` indices against the shared vertex buffer. Winding is counterclockwise from outside. UVs follow axial distance in the chart and angle in turns. Duplicate dorsal vertices carry V=0 and V=1 with identical normals and tangents. Use tangent handedness −1 for exporters that reconstruct the bitangent as normal × tangent.

The default grid uses 48 sides and four steps per section interval. The complete grid, including inserted cut edges, must fit 262,144 vertices and 524,288 triangles before trimming. Lower those budgets for previews. Increase sampling for sharp bends or rapid twist. Skin ends and holes stay open. Intersections between independent skins, pressure integrity and aerodynamics require separate checks.

```sh
cargo test --locked -p gravity-assembly --test fairing
```

[The tests](../crates/assembly/tests/fairing.rs) include stock and edited measurements from the [flight hull](../apps/web/src/sandbox/vessel/shape.ts) and four independent drum fairings using the [freighter’s layout](shipyard-catalog.md). The flight sample reserves a rectangular envelope around the curved dorsal bay. The browser still applies its own fitting constraints and artwork. Existing flight and catalog recipes are unchanged.
