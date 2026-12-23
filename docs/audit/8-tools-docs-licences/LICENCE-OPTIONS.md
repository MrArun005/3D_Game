# Which licence: the options, for the owner to decide

This sets out facts and choices. It is not legal advice and recommends nothing. Where money or a publisher is involved, ask a lawyer.

## What is there now

| Place | Says | Came in | By, as git records it |
|---|---|---|---|
| `LICENSE` | MIT, "Copyright (c) 2026 Arun Mallikarjuna" | b330d09, 2026-10-28 | Arun Mallikarjuna, no Claude line |
| `package.json` | UNLICENSED | 0fdc089, 2026-09-09 | a Claude session |
| `README.md` | "The code is under the MIT licence"; other people's files keep theirs | 967387f, 2026-12-23 | a Claude session |
| Branch `fix/find-the-features` | changed `package.json` to MIT and put it back | 94ec940, then 864974c, 2026-12-23, not released | a Claude session |

- The full history shows LICENSE in b330d09, not in 784561a, which only carried it; the audit lead has corrected the first note. A git name can be set by anybody, so **only the owner can say whether they chose MIT**.
- The repository is public today, with 0 forks and 0 stars on GitHub (looked up 2026-12-23). When it became public, and who has copied it, cannot be seen from here.

## The options

| | What others may do with the code | What it means after having been public with MIT in it |
|---|---|---|
| **1. MIT as it stands** | Use, change, sell and close it, if they keep the notice | Nothing changes. Say it in `package.json` too |
| **2. Source-available** (anyone may read it, with limits such as no commercial use) | Only what the chosen text allows. Such texts are not called open source | Applies to new versions. The MIT text has no end date and no clause for taking it back, so copies already taken under it are a matter of that text |
| **3. All rights reserved** | Read it on GitHub, little else | As in 2. With a public repository, GitHub's own terms also let others view and fork it (from memory, not opened here). A private repository is the plain way to stop new copies |
| **4. Split** (code under 1, 2 or 3; own models, textures, story and name kept) | Two answers, one a folder | The README already leans this way for other people's files, but does not say what holds for the project's own models and story |

In every option the licence covers only what the project may give. It does not change the terms of other people's parts.

## What limits the choice

| Part | Terms, as the files say | Effect |
|---|---|---|
| Work by a second person: 438 of 831 commits, 2026-08-31 to 2026-09-23; first added 70 of 282 files in `src` | Nothing written down, and it was made before there was a LICENSE | The largest open point. **Any** option needs to know what they agreed to |
| Code written with Claude sessions | Co-author lines in the commits | Who can claim what in such code is a question for a lawyer |
| three.js, trystero, ported ocean-drive and Strada code, ez-tree pictures | MIT | Any option is possible; their notices must stay with copies |
| Basis decoder | Apache-2.0 | The same, with its own text |
| Barlow font | OFL 1.1 | Stays under OFL; may be bundled, not sold by itself |
| Train, cowboy, navy jacket | CC-BY-4.0 inside the files | Cannot become "all rights reserved". Credit in every option, or remove them |
| Avatar models | No licence | No option covers them. They have to go |
| People's clothes and hair | CC0, with AGPL headers left as a question | If the headers did apply, options 2 and 3 would be hit hardest. Settle this first for those |
| Motion clips | Free use with acknowledgment, not resold by themselves | Do not put them under MIT as if they were the project's |
| Terrain | Attribution asked for | Credit in every option |
| Kenney, Quaternius | CC0 | No limit |
| AI-made pictures (17, and the loading picture and icon taken from two of them) | None recorded | Terms of the two services to be looked up by the owner |
| 21 models of unknown origin (four promenade props, 17 buildings) | None recorded | Cannot be offered under any licence until somebody says who made them |

## Four questions only the owner can answer

1. Did you choose MIT on 2026-10-28, and do you still want it?
2. Who is the second contributor to you, and what did you agree about their code?
3. Do you want to sell the game, or keep others from doing so?
4. Should your own models, story and the name have the same licence as the code?
