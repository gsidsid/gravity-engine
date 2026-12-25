# Flight around bodies that are not round

Design for T196: asteroids, comets, contact binaries and anything else whose surface and pull a sphere can't describe. It covers gravity, orbits, local up and ground contact. It does not cover making the shapes, which is terrain work.

## What stands in the way today

| Place | Assumes |
| --- | --- |
| `flight::Vehicle` | Coasts on a two-body arc and burns under `PointMass` |
| `forecast`, `guidance` | Two-body arcs for targets, seeds and clearance |
| `coupling::Physical` | A two-body origin, a point mass field, a spherical surface |
| `encounters::Path` | A line or a conic, with a bound taken from periapsis |
| `aero` | A sphere with one raised patch. Altitude and up are taken from the center |

`dynamics::integrate` already accepts any field. What is missing is a field for a real shape, and a way for the rest of the engine to use it.

## The shape is the source of truth

A body is a closed triangle mesh, a mass and a spin. Everything else follows from those three.

- **Mass center, volume, inertia** come from the mesh. The mesh is shifted so that the frame origin is the mass center.
- **Gravity** is that of the mesh filled at constant density. Close in, the exact polyhedron formula of Werner and Scheeres. Farther out, a spherical harmonic series computed from the same mesh, cut off where the rest is below 1e-10 of the pull. No tuning by the author, and no sampled table that could disagree with the ground.
- **Altitude** is the distance to the nearest surface, not the distance along a radius. A radius can cross the surface of a bent body several times.
- **Up** is opposite to the pull felt by something standing there, which includes the spin. It is not the surface normal and not the direction from the center. On a fast rotator it can point into the ground. Then things fall off, and the engine says so rather than guess.
- **Spin** is steady, or a steady spin plus precession. The second covers tumbling bodies with two equal moments of inertia.

## One interface for what a craft orbits

`dynamics::Attractor` answers what the engine asks of a primary: the pull at an instant, a coast, a burn, an upper bound on the pull, and the height above ground. There are two implementations. `Round` keeps the closed form and the arithmetic of today. `Irregular` integrates.

`Vehicle` keeps its saved layout. An owner with an attractor calls `arrive_in` in place of `arrive`. It moves the anchor to the present each time, so `state()` stays correct for every existing reader and never needs to know the field.

## Order of work

1. Mesh, gravity, spin and `Attractor` in `dynamics`, checked against closed forms and against independent software.
2. `Vehicle`, `forecast` and `guidance`.
3. `coupling`: the contact origin falls in the same field, and impact uses the real surface.
4. Encounter sweeps with the shape's own bound on the pull.
5. `aero`: landing on the mesh, with altitude and up from the shape.

## Rules

- A round body gives the same bits as before and costs the same.
- The gravity mesh can be coarser than the ground mesh. Gravity smooths out detail quickly with height. A few hundred to two thousand triangles are enough.
- The terrain generator owns the shape. The interface is `vertices_m` and `triangles`, wound outward, closed, in body axes. Finer ground can be added later as tiles in the same axes.
- Out of scope for now: density that varies inside, tumbling with three unequal moments, and pairs of bodies that disturb each other.
