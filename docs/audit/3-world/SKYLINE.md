# Proposal 3-P14: the rest of the skyline in the public game

Only the lift bridge is on in public (T10). This is about everything else `world/landmarks.js` can put up. No game code was changed. Pictures: `skyline.jpg`.

## Recommendation
1. **Switch on seven as they are:** gas holder, flare stack, water tower, bandstand, harbour cranes, grain silo, clock tower. They are drawn by our own code, fetch no file and cost next to nothing.
2. **Repair six first:** Little Tokyo gate, market hall, arcade sign, palm house, church, cinema. The gate goes first, because it stands in the reference district.
3. **Leave out for good:** the three Kenney models, the Poly Haven tenement and the two statues.

**Measured against Little Tokyo, none of them is finished.** They have plain vertex colours, with no texture, no wear and hardly any small detail. "As they are" means good enough from the street, 25 to 260 m away, not good to stand beside. Arun decided on 24 December that no new world is built until Little Tokyo meets the standard. Step 1 only shows what exists; whether that counts as new world is Arun's decision.

## The pieces
Cost is `counted` on the graphics API, WebGL, Balanced, public build of the whole bay: the same view with the piece and without it. Shadows are included. "Triangles" is the model itself.

| Piece, district | Triangles | Extra draws | Good enough to show? |
|---|---|---|---|
| Gas holder, Steelgate | 2,204 | 2 | **Yes.** The lattice reads well near and far |
| Flare stack, Steelgate | 1,524 | 1 | **Yes.** Best at night; the flame does not move |
| Water tower, Marrow Hill | 1,134 | 2 | **Yes** |
| Bandstand, Greenfell Park | 1,696 | 2 | **Yes.** The best of them, day and night |
| Container cranes, Harbour Point | 2,808 | 2 | **Yes** |
| Grain silo, Harbour Point | 1,814 | 2 | **Yes, from a distance.** Large bare walls close to |
| Clock tower, Old Quarter | 700 | 2 | **Yes, from a distance.** Plain close to |
| Little Tokyo gate | 676 | **19** | **Not yet.** The lettering is cut off at both ends; 18 meshes that could be about 4; you can drive through its posts |
| Market hall, The Flats | 1,433 | 2 | **Not yet.** The entrance is a blank wall: the doors sit inside the porch (`skyline.js`, `marketHall`). The name band is empty |
| Arcade sign, Vellery Row | 1,868 | 2 | **Not yet.** Two empty coloured boards, glaring at night |
| Palm house, Greenfell Park | 2,091 | 2 | **Not yet.** Solid instead of glass, and flat white at night |
| Church, Old Quarter | 418 | 2 | **Not yet.** Good outline and front; the back is a blank wall facing a street |
| Cinema "The Rialto", The Flats | 832 | 2 | **Not yet.** Three of its four sides are bare walls; no name on it |
| Kingsway Apex Tower (Kenney) | 1,892 | 2 | **No.** Toy style, 120 m high, and it lands in the Old Quarter: Kingsway has no free lot |
| Steelgate Waterworks (Kenney) | 968 | 2 | **No.** Toy style; the district has the gas holder |
| Harbour Point turbine (Kenney) | 456 | 2 | **No.** Toy style, 77 m high beside the army base |
| Old Quarter tenement (Poly Haven) | about 39,000 by the code's note | not counted | **Not seen.** The file is not in the repository |
| Two statues (`?statues`) | about 40,000 each by the code's note | not counted | **No.** In the map's corner, 2.7 km from the start |

All twelve set pieces together are 18,522 triangles, 0.5% of the 4.0M budget. The seven of step 1 are 11,880. The heaviest view here was 653 draws and 2.55M triangles, against limits of 1,400 and 4.0M. High, WebGPU and memory were not counted for this proposal.

**Placing**, checked in node on the whole bay: none of the twelve stands in a road, in water or in another solid. All twelve have solids of their own. The gate and the outside models have none.

## Files and rights
| Piece | File | Rights |
|---|---|---|
| Twelve set pieces, gate | none; drawn in code | nothing to clear. The gate's sign names two real places in Tokyo, 新宿通り and 歌舞伎町; an invented name is safer |
| Kenney models | `kenney/commercial/building-skyscraper-d.glb`, `kenney/industrial/water-tower.glb`, `windmill.glb`: 0.31 MB, plus two small colour maps | clear: CC0, licence file beside them |
| Tenement | `polyhaven/modular_urban_apartments_facade.glb`, 10.6 MB by the code's note | clear by `THIRD_PARTY.md`: CC0. Not in the repository, so a clean checkout never shows it |
| Statues | `characters/cowboy.glb`, `navy_jacket.glb`, 9.4 MB | **not clear.** On the quarantine list, group A: CC-BY by their own record, CC0 by ours |

Nothing recommended here uses a file from the quarantine list.

## The work
- **Step 1, small.** Replace `bridgeOnly` with a list of what each edition gets. Extend the T10 test: exactly these pieces, no file asked for. Count again on High and WebGPU, and run the memory check.
- **Step 2, medium.** Six repairs, each with pictures before and after:
  - **Gate:** merge the meshes, fit the lettering, add solids for the posts.
  - **Market hall:** bring the doors forward, put a name on the band.
  - **Arcade sign:** lettering, and less glow.
  - **Palm house:** glazing bars and a dim inside at night in place of the white.
  - **Church and cinema:** windows, doors and a name on the bare sides.
- **Step 3, small.** Take the Kenney entries out of the list. The statues go with T11.

**Accepted when:** the public build has exactly the listed pieces, none fetches a file, none overlaps a road, water or a solid, the heaviest view is inside the budget on High, memory is level after five visits, and Arun has approved the pictures.

## Limits of this check
- Software renderer, no real GPU, no phone, no frame rate. Whether a piece is good enough is my judgement from the pictures; Arun decides.
- Every piece was seen near, far and at night. Only the church, cinema and market hall were seen from all sides.
- Some far views were blocked by trees or buildings, so the "seen from 1 km" claims in the code were not checked.

## For Arun
1. May step 1 go ahead now, or does it wait until Little Tokyo meets the standard?
2. May the three Kenney models leave the landmark list in every edition?

**Repeat:** `node docs/audit/3-world/repro/skyline-clash.mjs --hosted`; `repro/skyline-pictures.mjs` (its first line says how to make the build).
