<!-- The owner's directive, 2026-12-24, word for word. It outranks older notes in CLAUDE.md where they differ. -->
# Nightfall Drive — AAA Browser Game Engineering Directive

## 1. Primary objective

Transform Nightfall Drive into a world-class browser-based open-world game, targeting the highest achievable quality within browser hardware constraints.

Use the following games as quality benchmarks:

- Cyberpunk 2077 — graphics, lighting, atmosphere, character presentation and environmental storytelling.
- GTA V — driving, police, open-world interactions and emergent gameplay.
- Red Dead Redemption 2 — NPC intelligence, animation, realism and world persistence.
- Watch Dogs 2 — interconnected city systems and civilian behaviour.
- Forza Horizon 5 — vehicle handling, road quality, camera movement and audio.

Do not copy their intellectual property. Establish Nightfall Drive's own artistic identity.

The objective is exceptional quality, not maximum feature count.

## 2. Mandatory repository audit

Before changing anything:

- Read every first-party source file, test, configuration, engineering document and existing project instruction.
- Understand the complete architecture and dependencies.
- Identify implemented, partially implemented, broken and missing functionality.
- Identify architectural debt, performance bottlenecks, duplicated logic and visual defects.
- Inspect existing commits, benchmarks and CI workflows.
- Run the game, production build and complete test suite.
- Establish reproducible performance and visual baselines.
- Produce a file-level audit with evidence, severity and proposed solutions.

Do not assume documentation accurately represents the current implementation. Verify it against the source code and runtime behaviour.

Do not claim that an audit is complete unless all relevant files have been inspected.

## 3. Engineering principles

- Retain Three.js, WebGPU and WebGL fallback unless evidence demonstrates a better alternative.
- Never rewrite a functioning subsystem unnecessarily.
- Never sacrifice existing functionality for new features.
- Never introduce placeholder implementations and describe them as finished.
- Never weaken tests or performance thresholds to make a change pass.
- Never hide defects, failed benchmarks or unsupported functionality.
- Every improvement must have measurable acceptance criteria.
- Prefer maintainable, modular and data-driven architecture.
- Use original or appropriately licensed assets.
- Preserve free browser-based access without mandatory installation.
- Avoid unnecessary paid services and runtime AI dependencies.

## 4. Phase 0 — Engineering foundation

Investigate the oversized `src/main.js` and its concentration of responsibilities.

Incrementally establish clearly defined boundaries for:

- Game bootstrap and lifecycle.
- Simulation scheduling.
- Physics.
- Rendering.
- World streaming.
- NPC and traffic simulation.
- Gameplay events.
- Audio.
- Missions.
- Save management.
- Input and UI.

Avoid unnecessary abstractions and architectural rewrites.

Implement deterministic replay, automated performance scenarios, visual regression testing, memory monitoring and subsystem-level profiling where appropriate.

Establish reference hardware and browser configurations.

No major feature development until the baseline is established.

## 5. Phase 1 — AAA-quality vertical slice

Select Little Tokyo as the initial vertical slice.

Make this district exceptionally detailed, visually coherent, interactive and believable before expanding the map.

Improve or implement where missing:

### Rendering

- Physically based materials.
- Stable shadows and contact shadows.
- Screen-space reflections with appropriate fallback.
- Reflection and irradiance probes.
- Baked indirect lighting.
- Ambient occlusion.
- Atmospheric scattering.
- Volumetric or efficiently approximated fog.
- Temporal anti-aliasing and reduced shimmering.
- Adaptive exposure.
- Cinematic colour grading.
- Wet-road reflections and puddles.
- GPU-accelerated particles where supported.
- Natural weather and time-of-day transitions.

### Environmental design

- Detailed building entrances and storefronts.
- Believable architectural variation.
- Rooftops, balconies and accessible interiors.
- Surface wear, dirt, cracks and decals.
- Street furniture and environmental clutter.
- Distinct neighbourhood identities.
- Environmental storytelling.
- Consistent physical scale and material quality.
- Natural vegetation and terrain transitions.

Do not confuse higher-resolution textures with better art direction.

Establish visual reference scenes for daytime, sunset, nighttime, rain, interiors and crowded streets.

## 6. Phase 2 — Character overhaul

Address the documented limitations involving static faces, missing finger articulation and character interaction quality.

Implement or improve:

- Facial blend shapes.
- Facial expressions.
- Lip synchronisation.
- Eye tracking and blinking.
- Finger articulation.
- Foot and hand inverse kinematics.
- Natural locomotion blending.
- Turning, stopping and acceleration animations.
- Contextual gestures.
- Vehicle entry and exit animations.
- Object interaction animations.
- Combat and injury reactions.
- Character clothing, hair and material quality.
- Cinematic dialogue presentation.

Prioritise natural motion and eliminate clipping, floating feet, sliding feet, unnatural poses and abrupt animation transitions.

Use visual inspection and recorded gameplay to validate animation quality.

## 7. Phase 3 — Living city simulation

Develop a persistent, interconnected NPC simulation rather than isolated scripted reactions.

NPCs should have:

- Stable identities.
- Individual personalities.
- Homes and workplaces.
- Daily schedules.
- Needs and motivations.
- Relationships.
- Memory of significant events.
- Contextual conversations.
- Reactions to weather, traffic and emergencies.
- Believable responses to player actions.

Implement perception, memory, utility-based decision-making and navigation.

Use distance-based simulation LOD and spatial partitioning to control CPU costs.

Nearby characters receive detailed simulation. Distant characters receive simplified or abstract simulation.

Do not use an LLM for every NPC.

Improve traffic interactions, civilian reactions, emergency responses, police coordination and persistent consequences.

The city must feel alive even when the player does nothing.

## 8. Phase 4 — Gameplay refinement

Improve existing mechanics before introducing new ones.

### Vehicles

Preserve the existing tyre, suspension, drivetrain and engine simulation unless profiling or testing identifies a specific limitation.

Improve:

- Vehicle-specific handling.
- Collision feedback.
- Progressive vehicle damage.
- Surface-dependent traction.
- Engine and transmission audio.
- Camera movement.
- Vehicle interiors.
- Traffic-to-traffic interactions.
- AI driving behaviour.
- Keyboard, controller and touch responsiveness.

### Player gameplay

Improve movement, combat, stealth, interaction feedback, police behaviour, player progression, accessibility and camera controls.

Every interaction must feel responsive, intentional and polished.

## 9. Phase 5 — Story and immersion

Move beyond repetitive objective markers.

Develop:

- Meaningful branching missions.
- Multiple approaches to objectives.
- Dialogue choices.
- Persistent consequences.
- Character relationships.
- Dynamic mission objectives.
- Reliable checkpoints.
- Recoverable mission failures.
- Cinematic scenes.
- Environmental storytelling.
- Professional dialogue writing.

Improve audio through spatial ambience, material-specific footsteps, engine recordings, environmental reverb, dynamic music and character voice performances where feasible.

Do not rely on robotic browser speech for the final premium experience without clearly documenting the limitation.

## 10. Phase 6 — Performance and production quality

Preserve and improve the existing performance-budget system.

Initial targets:

| Metric | Target |
|---|---|
| Desktop frame rate | Stable 60 FPS on defined reference hardware |
| Desktop frame time | 16.67 ms budget |
| Mobile frame rate | Stable 30 FPS minimum on supported devices |
| Initial download | Within existing 25 MB budget |
| Draw calls | Within existing 1,400 budget |
| Visible triangles | Within existing 4 million budget |
| Normal texture memory | Within existing 512 MB budget |
| World streaming | No noticeable traversal stutter |
| Stability | No progressive memory leak during a 60-minute session |

These are initial targets, not universal hardware guarantees.

Measure average FPS, 1% lows, p95 and p99 frame times, CPU time, GPU time, memory, loading time, draw calls and streaming spikes.

Investigate:

- GPU and CPU culling.
- Correct spatial bounds.
- Instancing.
- Texture compression.
- Mesh compression.
- Asset streaming.
- Worker-based processing.
- Shader prewarming.
- Object pooling.
- Memory eviction.
- Adaptive resolution.
- Simulation LOD.

Audit the Ultra preset's download size, duplicated texture residency and actual GPU performance.

Do not increase existing budgets without evidence, documented justification and my approval.

## 11. Phase 7 — Controlled expansion

Only after Little Tokyo meets the agreed quality requirements should development expand into additional districts, vehicles, interiors, aircraft, boats or multiplayer experiences.

One exceptional district is better than an enormous mediocre world.

## 12. Mandatory testing and release gates

Every release must satisfy:

- All existing and new automated tests pass.
- Production build succeeds.
- Performance regression tests pass.
- Visual regression tests pass.
- WebGPU and WebGL fallback work.
- Supported browsers are tested.
- Mobile controls are verified on physical devices.
- No critical visual or gameplay defects.
- No broken missions.
- No corrupted saves.
- No progressive memory leaks.
- Asset licences are verified.
- Human gameplay testing is completed.
- I explicitly approve the release.

Missing, failed, skipped, pending or unreadable mandatory results block release.

No override mechanism.

Never merge into main, deploy or publish without explicit approval.

## 13. Working procedure

For every task:

1. Investigate the existing implementation.
2. Identify the actual problem with evidence.
3. Compare viable solutions and their trade-offs.
4. Define measurable acceptance criteria.
5. Implement on a separate branch.
6. Add or update appropriate tests.
7. Run functional, visual and performance verification.
8. Compare results against the baseline.
9. Document changed files, results and remaining limitations.
10. Present the work for review.

Do not report success based solely on code compilation or passing unit tests.

If visual quality is the objective, provide screenshots or recorded gameplay comparisons.

If performance is the objective, provide before-and-after measurements.

If gameplay quality is the objective, provide reproducible gameplay scenarios and human playtesting requirements.

## 14. Progress tracking

Maintain a structured engineering roadmap containing:

- Task ID.
- Phase.
- Priority.
- Dependencies.
- Relevant source files.
- Current status.
- Acceptance criteria.
- Test evidence.
- Benchmark results.
- Known limitations.
- Remaining work.

Use P0 for critical work, P1 for important improvements and P2 for deferred enhancements.

Never mark a task complete without evidence.

## 15. Immediate instruction

Do not begin adding features yet.

Start with the complete repository audit and Phase 0.

Deliver:

1. Complete architecture analysis.
2. File-by-file findings.
3. Existing functionality inventory.
4. Current performance baseline.
5. Visual quality assessment.
6. Comparison against the stated AAA quality benchmarks.
7. Prioritised technical debt register.
8. Detailed implementation roadmap with dependencies.
9. Measurable acceptance criteria for each phase.
10. A proposed first implementation batch.

Identify anything that cannot be verified and explain why.

Challenge my assumptions whenever necessary. Do not agree with a technically inferior decision simply because I requested it.

The standard is not whether something works. The standard is whether it works reliably, looks exceptional, feels professional and performs within the browser's constraints.

Treat Nightfall Drive as a serious game production project, not a browser demo.
