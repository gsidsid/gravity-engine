# Endless plants, rocks and ground

Work in progress. Trees, plants, grass and loose rock are drawn in the sandbox.

Every plant, leaf, stone and slab of rock is a pure function of a seed and a place. The same seed and place give the same result in any order. There is no list of finished shapes to repeat.

| Part | Where | What it holds |
| --- | --- | --- |
| Exact numbers | `apps/web/src/sandbox/genesis/exact.ts` | keys, draws and noise from + - * / sqrt floor and 32-bit integers |
| Worlds | `world.ts`, `processes.ts`, `matter.ts`, `testworlds.ts` | physics in, landforms and covers out. No list of biomes |
| Plants | `genome.ts`, `founders.ts`, `natives.ts`, `grow.ts`, `leaf.ts` | families as data, inherited by genus, species, valley and individual |
| Bark and dead wood | `bark.ts`, `decay.ts` | skin that cracks as the stem outgrows it, and rot by years, warmth and wet |
| Quick draws | `swift.ts` | the draws of `exact.ts` without arrays, equal to the last bit |
| Plants in the engine | `pack.ts`, `dress.ts`, `feet.ts`, `quads.ts`, `gardener.worker.ts`, `grove.ts`, `spray.ts`, `kinds.ts` | each near plant grown in a worker into a slot of one buffer, see below |
| Who grows where | `settle.ts` | every kind is asked how well it does at a place, and the best takes it |
| Distant trees | `far.ts`, `far.worker.ts`, `farview.ts`, `order.ts`, `woods.ts` | the same trees from 38 m to the horizon, see below |
| Far forest | `forest.ts` | the roof of a wood on the ground from 320 m to the horizon, see below |
| Stones | `rocks.ts`, `stone.ts`, `blocks.ts` | blocks between beds and cracks |
| Solid rock | `crates/environment/src/planet/bedrock.rs` | distance to cliffs with roofs, cracks and debris |
| Loose rock | `crates/environment/src/planet/rubble.rs` | broken blocks from grit to house size, resting on the ground and on each other. The terrain supplies height, normal, `crest`, `face` and `loose`. One query has a fixed cost ceiling |
| Triangles | `crates/environment/src/planet/mesh.rs` | any solid to triangles, with sharp edges and no gaps between levels. The solid gives a safe step, a `field` that is zero on the surface, and if it can a cheap bound |
| Loose rock in the sandbox | `apps/worker/src/planet/stones.rs`, `land/rubble.ts`, `land/boulders.ts` | tiles of 8 to 512 m. Each stone is meshed once in its own frame, stands on the heights that ships touch, and carries its colour in its corners. Stones over 40 pixels get their full surface from `rockcache.ts`, through `land/rockface.ts` |
| Likeness | `variety.ts` | nearest-neighbour likeness, so that "nothing repeats" is a test |

`tools/genesis/draw.sh` without arguments lists the offline pictures and measurements. They run on one processor core and need no browser. `node --test apps/web/src/sandbox/genesis/*.test.mjs` runs the tests.

## Near plants

`natives.ts` is the one table of kinds. Its row is the species number in a plant record, so rows never move and new ones go at the end. A row needs a genome and how the body is built (`form`). Leaves, colours, stiffness and range follow from the genes.

The branches of a tree follow from age, weight and light, by rules in `grow.ts` that `far.ts` shares, so a tree keeps its boughs at any distance. They hold for heavy wood only (`timber()`):

- A branch leaves the trunk at a slant. The old, heavy wood behind sinks and the young end turns up to the light (`burden()`), more the longer and older it is and less in a crown with one leader. A weeping kind keeps hanging.
- Without a leader the trunk wanders and a few limbs outgrow the others (`limbs()`). Wood is as thick as its length needs (`girthOf()`).
- Side shoots are short near the trunk, where it is dark, and spread level. Buds on the underside turn up. Leaves in deep shade fall, so the middle of a crown is open.

To check a change, draw the wood without leaves beside photographs of trees in winter.

Trees with boughs are the work of `pack.ts`. Trunk, limbs and branches are tubes. Every leaf, twig and conifer shoot is an entry of 16 bytes in the list of `leafage.ts`: where it grew, its way, turn, length and age, and how much light the leaves around it let through. `leafview.ts` draws the list without a picture or a flat card:

- A leaf is a bent plate, and its outline is worked out for each pixel. A shoot is rows of needles around a stem, seen from where the eye is.
- The list is in the order of the leaves' own keys, so any first part of it is a fair sample. A tree further off draws fewer of the same leaves, each a little larger, and the last of them grow in. Nothing is swapped for another form up to 47 m. When one plate has to stand for several leaves, `bunch()` draws them inside it, all of real size.
- Crowns lie many layers deep, so a pixel must not work out leaves for each of them. `sprigs.ts` draws a field of leaves and brushes of needles for each kind once, in a worker, and `bunch()` and `shoot()` look them up. A group takes its part of the field at a place and a turn of its own. Each texel knows how far off the middle of its leaf is, so every leaf still has its own colour and way. Only needles right in front of the eye, and single leaves, are worked out exactly.
- The light is a mean and a direction for each leaf, measured once in the tree's own crown, and holds for any sun. Leaves in the shade are darker and bluer.
- A list is in blocks of 8 pieces (4 further off) of 256. Each block is a fair sample and each piece has its own corner of the crown, so `grove.ts` skips what is out of view. When the budget is full, all trees in view give up the same share.

Bark is `rind` in `spray.ts`: cracks that gape along the stem and are fine across it, with a depth that the eye can look down into, and layers on the face of each plate.

`dress.ts` turns every other grown plant into quads within a fixed number of them. Stems are tubes with fewer sides the thinner they are. Every leaf is a card, or a few along a bent one, and `spray.ts` cuts its leaflets, lobes, ribs, spines or petals out of it in the shader from the key of that leaf. When there are more leaves than room, some are left out and the rest grow wider.

| Slots | Quads each | Triangles when full |
| --- | --- | --- |
| 8 trees within 22 m, wood | 6144 | 98,000 |
| 8 trees within 22 m, leaves | 32,768 | 96,000 for all |
| 100 trees to 47 m, wood | 1200 | 240,000 |
| 100 trees to 47 m, leaves | 8192 | 100,000 for all |
| 14 smaller plants within 12 m | 2400 | 67,000 |
| 100 smaller plants to 47 m, or as far as they can be seen | 220 | 44,000 |

That is 645,000 triangles and 42 MB at most, in six draws. A wood of the kinds there are now fills about a third of the room for its trunks.

`feet.ts` draws the last metre of a trunk: ribs over five to eight main roots, which wander, fork and sink into the soil. Its heights are above the ground, and `spray.ts` moves each low corner of a near plant by the drawn ground under it, so roots and creeping stems follow a slope. `scatter.ts` sets small plants between the roots and leaves out ground that `ground.ts` draws as rock (`barren` in `field.ts`), low wood a little later than trees. `lawn.ts` piles up leaves around each trunk and lets less grass grow there.

Flowers, ferns, reeds and low bushes between the grass stand by the hundred. `stock.ts` holds up to 84 grown plants, seven of each kind, in one texture, and every place takes one of them, turns it and gives its leaves a pattern of its own: 90 near ones and 420 up to 34 m, 90,000 triangles at most in two draws. `land/company.ts` asks `settle.ts` which kind grows at a place. Reeds stand only at a shore or where the ground is soaked.

They dry out where the grass does. `drought()` in `land/company.ts` adds up to 0.4 to the kind of each small plant, from `sere()`, and the shaders read that fraction in `kindDry()`. `wilts()` in `leaf.ts` says how far a kind follows: soft herbs that love water turn to straw, woody ones keep part of their green, and flesh does not change.

Reeds, cattails and other waterside plants need marsh around them (`marsh` in `settle.ts`): much rain alone makes no marsh. Wide soft leaves need rain in every season, so they stay out of savanna. Under crowns `dapple()` in `crownLight.ts` turns the share of sun that the crown map lets through into soft spots of full light, about a tenth of the ground in a closed wood.

Where it is warm and wet a gap in the wood closes fast. There about one tree in six is of the tallest kinds and stands anywhere, so their crowns make a roof over nine tenths of the wood. The others are chosen for the shade below it (`roof` in `land/scatter.ts`).

A broad leaf is drawn by `blade()` in `genesis/spray.ts`: side veins with the leaf bulging between them, cross veins, holes, bites and tears along the veins, all from the address of the leaf and its genes `split` and `gloss`. The cards count their true width across, so veins run straight through the seams.

The shape of a leaf is four numbers of its genome (`outline` in `leaf.ts`). `bladeHalf` in `kinds.ts` turns them into an edge, for the leaves of near trees and for those on the ground. A fallen leaf is a curled plate of a few triangles, which the shader of `lawn.ts` cuts out, and it comes from the trees that stand within a tree's height of it.

`settle.ts` picks the kind for each place that `scatter.ts` plants. `thrives` in `genome.ts` weighs warmth, water, soil, slope and light. What saves water grows slowly and loses where water is plenty. Every kind has its own wide patches, so neighbours tend to be alike. Drifting sand buries succulents, which need ground that lies still. There is no list per biome. Winters count too: where the coldest month freezes, palms, tree ferns, bamboo and other kinds of warm places are out (`bears`), and a hot summer after a cold winter counts as a cooler one (`mild`), so oaks and pines stand there.

How much grows is a separate question, answered in `land/field.ts`. `wooded()` is the share of the land under trees, and `woodland()` turns it into groves with edges and open ground between them, so a share of a third is a third of the land under real wood and not thin wood everywhere. A share under a third shrinks further, because fire and grazing win there. Open grass has almost no trees (`open` in `land/scatter.ts`): a rare one alone, loose groups in hollows and by water, and more of them only in hot land with a dry season. They are of the kinds with wide crowns and at most 11 m high. No kind of tree grows there among the shrubs. Rain and soil set the height of all trees (`thrive`). `sown()` keeps a desert bare except for beds where its rain gathers (`wash()`).

The kinds that this gives, from the climate alone (warmth at landing, moisture from 0 to 1):

| Warmth | Dry (0.15) | Middling (0.4) | Wet (0.7) |
|---|---|---|---|
| 264 K | lichen, cushions | lichen, cushions, moss | moss, cottongrass, dwarf willow |
| 278 K | wormwood, lichen | larch, spruce, birch over heath | spruce, birch, bog myrtle |
| 290 K | wormwood, poppies, a few pines | aspen, oak, pine, maple, wild rose, flowers | willow, maple, ferns, horsetail |
| 302 K | needlegrass, saltbush, cacti, thorn trees | thorn trees, fan palms, bottle trees | kapok, palms, bamboo, ginger, taro |

Shrubs stand in loose groups. Along a wood they and young trees thin out into the open. Where water is short (`thirst`), what grows keeps to hollows (`hollow`). Cold, dry and bare ground between the grass gets low plants from the same table: mats of moss, cushions and lichen (`mat` in the genome: stems that root as they creep), or tussocks. Nothing grows where the ground stays under ice (`alive`), and a site without any life builds no plants at all.

## Distant trees

No picture of a species stands in for a tree. Each form is made from the same keys as the grown one, so a tree keeps its branches, colour and lean as it changes form.

| Distance | Form | Cost of a tree |
| --- | --- | --- |
| to 47 m | grown in full | `grove.ts` |
| 38 to 118 m | every branch from a table, with bunches of leaves or shoots among its side twigs, drawn as in the grown tree. Fewer and wider ones further off | 3 KB, 250 to 1000 triangles |
| 38 to 330 m, form `fronds` or `stems` | the same table holds long leaves, bunches of small ones and stems, measured on the grown plant | 3 KB, 140 to 700 triangles |
| from 92 m | one quad. The shader looks up the crown where the line of sight lies deepest in it, in a small body: reach and cover for 16 sides and 24 heights | 900 bytes, 2 triangles |
| beyond the 4536 nearest | the same quad. The body is the habit of the species with noise from the seed | 4 bytes, 2 triangles |

Trees made from the table are drawn in seven rings of distance, and in each ring in six shapes with room for more or fewer branches (`woods.ts`). A corner with nothing to show still costs its time, so a tree goes to the smallest shape that holds all it has.

On broad crowns the leaves of each bough form a rounded heap that leans, shades itself and leaves a dark gap before the next (`heaps()`). A crown with few boughs that reach far is open to look through (`thin()`, `sprays()`). Both fade out as a pixel nears their size.

The colours, stiffness and crown of a kind come from `kinds.ts`, and `form` in `natives.ts` picks the way it is measured, so a new kind of tree needs no code here.

Two forms share one grain while they change over, so each pixel shows exactly one of them. `burden` in `farview.ts` adds exhaust, wakes, snow and dust to every form from `airflow.ts` and `canopy.ts`.

`node tools/genesis/far.mjs NAME QUERY 'JSON shots' 960x540` draws them in a browser with a plain sun and sky, for example `far.mjs row "scene=row&n=8" '[{"name":"L","eye":[0,7,90],"at":[0,7,0],"fov":0.23,"only":1,"bare":true}]'`. `only` picks one form: 0 grown, 1 branches, 2 bodies. The tool also prints the covered area, mean tone and triangles. In the sandbox `?shared=1` shows the old shared pictures.

## Far forest

From 320 m on `land/ground.ts` draws the roof of the wood on the ground itself, in full from 1150 m. It costs no triangles. From 1300 m on single trees leave one by one in front of it, each at a distance of its own that grows with its height (`leaves` in `order.ts`). None leaves where the roof is still thin. Far off about as many stand in each part of the picture at any distance. Trees on open land have no roof below them and stay (`lone`). So do all trees in snow, which buries the roof. None is left beyond 3.9 km.

- Where: the tree cover from `woodland()` in `land/field.ts`, which ground tiles and the single trees of `scatter.ts` both ask. Land that the climate calls forest is mostly wooded, and woods open into glades as the climate gets less sure.
- Shape: `roof()` makes one relief of about 14,000 crowns in 768 m. The shader steps along the line of sight until it meets a crown, so crowns hide what is behind them, edges stand up, and gaps are dark. Two more lookups towards the sun give the shade on crowns and on the ground beyond an edge.
- Edges: every crown has a share of tree cover from which it stands. Woods lose their crowns one by one up a slope, and the same order brings them in at 320 to 1150 m.
- Colour and height: `climates()` asks `settle.ts` who grows at each warmth and moisture. A new kind of tree appears in far woods without code.
- A pixel wider than a crown gets the mean of what stands in it, with the shade that crowns give each other, so a wood keeps its brightness at any distance.

## Rules

- Numbers that reach a height or a contact use only + - * / sqrt and floor.
- Shapes come from causes (gravity, cracks, water, age), never from a list per biome or planet.
- A detail smaller than the caller's `fine` fades out. It never pops.
- A new family or world is data. If it needs code, the core is missing a cause.
- Judge pictures beside photographs, from close up and far away. Stretched, tiled, smooth or evenly spaced surfaces are faults.

## Add a plant family

Add one entry to `founders.ts`. Name only the genes that differ from the plain plant. `genome.ts` lists every gene with its range and meaning. `node --test apps/web/src/sandbox/genesis/flora.test.mjs` checks the entry, its descendants and its seedlings. `node tools/genesis/garden.mjs look plants FAMILY` writes a scene of six seedlings, and `target/genesis/trace target/genesis/look.bin target/genesis/look.png 40` draws it. The same tool shows leaves, bark and a tree as it decays.

- Forms come from combinations. A pad cactus is a swollen stem (`swell`) that narrows with each flush (`pinch`) and is flat (`flatten`). A palm is a stem that keeps only its top leaves (`holds`). A pitcher is a leaf whose margins meet (`roll`).
- `warm_k` and `wet` decide where a family lives. `methanereed` lives at 94 K, and nothing else does.
- Gravity limits height through `tallest`. Real trees stand at about half the height at which they would buckle, so the margin is 2.
- The number of leaves on a twig grows with the square of its length, up to about 160,000 leaves a plant. Past that each leaf is larger.
- New genes go at the end of the list, so that earlier draws stay the same.
