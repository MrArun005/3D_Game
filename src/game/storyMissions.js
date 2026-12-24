import { saves } from '../core/saves.js';
import { remapMission } from '../world/playArea.js';
import { opensAfter, resolve } from './campaign.js';
import { Improv } from './improv.js';
import { raceRefused } from './policeAi.js';

/* The crew's story (2026-12-22): four jobs in the stores you can really rob
   (world/stores.js, by block number). `after` keeps a job locked until the one
   before is done. A step with `enter` ends when
   you are inside that store; one with `rob` ends when `take` dollars have been taken
   from that store; `heat` is the least the police send when a step begins. */
/* At the kerb, not at the doors: both stand well inside their blocks (24 and
   40 m from the nearest tarmac), and a getaway ends in the car. The alley's is
   a little up its street, clear of where a new game starts. */
const TOKYO_BASE = { x: 2229, z: 1398 }, HOTEL = { x: 2293, z: 1546 };
/* The fight in Kabukicho: the pavement on the block's north street. It used to
   be the middle of the block (2450, 1405), inside a tower and 32 m from any
   road: 7% of its ring could be stood on. Here you can drive up or walk. */
const KABUKICHO = { x: 2452, z: 1366 };
/** The least a fight step keeps the police at: two cars and what comes out of them. */
export const FIGHT_HEAT = 2.6;
export const STORY_MISSIONS = [
  {
    id: 'crew_1', type: 'heist', title: 'THE CREW I: FIRST TILL', subtitle: 'Mika wants to see if you have the nerve. One corner store, one till.', payout: 1500, heat: 0,
    steps: [
      { text: 'WALK INTO BAY MART', target: { x: 2289, z: 1583 }, radius: 26, enter: 311 },
      { text: 'ROB BAY MART', target: { x: 2289, z: 1583 }, radius: 26, rob: 311, take: 200 },
      { text: 'LOSE THE POLICE · MEET MIKA AT THE RAMEN ALLEY', target: TOKYO_BASE, radius: 24, needZeroHeat: true },
    ],
  },
  {
    id: 'crew_2', type: 'heist', after: 'crew_1', title: 'THE CREW II: LAST ORDERS', subtitle: 'Harbour Liquor pays the wrong people. The clerk may not be polite about it.', payout: 4000, heat: 0,
    steps: [
      { text: 'GET TO HARBOUR LIQUOR', target: { x: 2605, z: 1535 }, radius: 26 },
      { text: 'ROB HARBOUR LIQUOR', target: { x: 2605, z: 1535 }, radius: 26, rob: 307, take: 400 },
      { text: 'LOSE THE POLICE · LIE LOW AT THE CAPSULE HOTEL', target: HOTEL, radius: 24, needZeroHeat: true },
    ],
  },
  {
    id: 'crew_3', type: 'heist', after: 'crew_2', title: 'THE CREW III: NIGHT SHIFT', subtitle: 'Two stores, one run. No going home between them.', payout: 9000, heat: 0,
    steps: [
      { text: 'ROB NIGHT OWL 24', target: { x: 2521, z: 1190 }, radius: 26, rob: 297, take: 200 },
      { text: 'KEEP MOVING · ROB KINGSWAY WINES', target: { x: 2249, z: 1074 }, radius: 26, rob: 292, take: 400, heat: 3 },
      { text: 'LOSE THE POLICE · SPLIT IT AT THE RAMEN ALLEY', target: TOKYO_BASE, radius: 24, needZeroHeat: true },
    ],
  },
  {
    id: 'crew_4', type: 'heist', after: 'crew_3', title: 'THE CREW IV: KOBAYASHI GOLD', subtitle: 'The one it was all for. The till and the cases, before they surround the place.', payout: 30000, heat: 0,
    steps: [
      { text: 'GO TO KOBAYASHI GOLD', target: { x: 2393, z: 1586 }, radius: 26 },
      { text: 'CLEAN OUT THE JEWELLER · TILL AND CASES', target: { x: 2393, z: 1586 }, radius: 26, rob: 312, take: 2500 },
      { text: 'THE WHOLE CITY IS COMING · DISAPPEAR', target: HOTEL, radius: 26, needZeroHeat: true, heat: 4 },
    ],
  },
  {
    id: 'heist_1',
    type: 'heist',
    title: 'HEIST I: THE HARBOUR JEWEL',
    subtitle: 'Steal the rare coupe from the docks',
    payout: 7500,
    heat: 2,
    steps: [
      { text: 'DRIVE TO HARBOUR POINT DEPOT', target: { x: 2156, z: 2436 }, radius: 24 },
      { text: 'CONTAINER BREACHED · LOSE 2-STAR HEAT', target: { x: 1163, z: 1864 }, radius: 28, needZeroHeat: true },
      { text: 'DELIVER THE COUPE TO THE SAFEHOUSE', target: { x: 1387, z: 1092 }, radius: 22 }
    ]
  },
  {
    id: 'heist_2',
    type: 'heist',
    title: 'HEIST II: SCHNEIDER\'S WEAPONS RAID',
    subtitle: 'Ambush military convoy outside gun shop',
    payout: 20000,
    heat: 3,
    steps: [
      { text: 'MEET THE CREW AT OLD QUARTER GUN SHOP', target: { x: 1387, z: 1092 }, radius: 24 },
      { text: 'CARGO SECURED · SHAKE 3-STAR TACTICAL PURSUIT', target: { x: 2167, z: 469 }, radius: 32, needZeroHeat: true },
      { text: 'STASH WEAPONS AT STEELGATE WAREHOUSE', target: { x: 3662, z: 1221 }, radius: 26 }
    ]
  },
  {
    id: 'heist_3',
    type: 'heist',
    title: 'HEIST III: KINGSWAY FEDERAL VAULT',
    subtitle: 'The Grand Score: Crack the downtown vault',
    payout: 60000,
    heat: 4,
    steps: [
      { text: 'BREACH THE KINGSWAY VAULT PLAZA', target: { x: 2196, z: 1300 }, radius: 26 },
      { text: 'VAULT CRACKED · EVADE 4-STAR SWAT & CHOPPER', target: { x: 773, z: 539 }, radius: 34, needZeroHeat: true },
      { text: 'FINAL DROP: JETTY GETAWAY BOAT', target: { x: 2300, z: 2550 }, radius: 26 }
    ]
  },
  {
    id: 'bounty_1',
    type: 'bounty',
    title: 'HITMAN: THE SYNDICATE ENFORCER',
    subtitle: 'Take down the crime boss cruiser',
    payout: 12000,
    heat: 1,
    steps: [
      { text: 'LOCATE TARGET VEHICLE IN THE FLATS', target: { x: 500, z: 1851 }, radius: 28 },
      { text: 'ELIMINATE THE ENFORCER AND HIS TWO GUARDS', target: { x: 1163, z: 1864 }, radius: 32, needDowned: 3 },
      { text: 'DROP TO GROUND ZERO AND LAY LOW', target: { x: 2350, z: 1350 }, radius: 25, needZeroHeat: true }
    ]
  },
  {
    id: 'tokyo_1',
    type: 'bounty',
    title: 'LITTLE TOKYO: THE YOKOCHO DEBT',
    subtitle: 'Collect at the ramen alley; the syndicate will not let it go quietly',
    payout: 9000,
    heat: 2,
    steps: [
      { text: 'MEET THE COOK AT RAMEN YOKOCHO', target: TOKYO_BASE, radius: 22 },
      { text: 'THE SYNDICATE CALLED IT IN · HOLD KABUKICHO · THREE DOWN', target: KABUKICHO, radius: 36, needDowned: 3 },
      { text: 'LOSE THE HEAT · LIE LOW AT THE CAPSULE HOTEL', target: HOTEL, radius: 24, needZeroHeat: true },
    ],
  },
  {
    id: 'standoff_1',
    type: 'bounty',
    title: 'DEPOT STAND-OFF',
    giver: 'Sgt. Vale',
    pay: 6500,
    brief: 'Vale wants a rival crew gone from the Harbour Point depot. They will call it in. Hold the ground until four are down, then get clear.',
    steps: [
      { text: 'GET TO THE HARBOUR POINT DEPOT', target: { x: 2156, z: 2436 }, radius: 26 },
      { text: 'HOLD THE DEPOT · FOUR DOWN', target: { x: 2156, z: 2436 }, radius: 40, needDowned: 4 },
      { text: 'GET CLEAR · LOSE THE HEAT', target: { x: 2350, z: 1350 }, radius: 26, needZeroHeat: true },
    ],
  },
  {
    id: 'race_1',
    type: 'race',
    title: 'MIDNIGHT TOKYO CIRCUIT',
    subtitle: 'High-speed street race through downtown',
    payout: 15000,
    heat: 0,
    steps: [
      { text: 'CHECKPOINT 1: KINGSWAY OVERPASS', target: { x: 2350, z: 1350 }, radius: 28 },
      { text: 'CHECKPOINT 2: HARBOUR POINT DOCKS', target: { x: 2156, z: 2436 }, radius: 28 },
      { text: 'CHECKPOINT 3: VELLERY ROW BOULEVARD', target: { x: 1163, z: 1864 }, radius: 28 },
      { text: 'CHECKPOINT 4: OLD QUARTER COMMERCE', target: { x: 1387, z: 1092 }, radius: 28 },
      { text: 'FINAL SPRINT: KINGSWAY PLAZA FINISH', target: { x: 2196, z: 1300 }, radius: 26 }
    ]
  }
];

export class StoryManager {
  constructor(mission, traffic, hud, garage, audio = null, navigation = null) {
    this.mission = mission;
    this.traffic = traffic;
    this.hud = hud;
    this.garage = garage;
    this.audio = audio;
    this.navigation = navigation;

    this.active = null;
    this.stepIdx = 0;
    if (traffic) traffic.onOfficerDown = (x, z) => this.onOfficerDown(x, z);   // every way an officer goes down counts, not only a bullet
    this.robbery = null; // game/robbery.js, set by main when the city has its stores
    try { this.done = new Set(JSON.parse(saves.getItem('hb.story') || '[]')); } catch { this.done = new Set(); }
    this.area = null;    // the compact city (world/playArea.js), set by useArea
    this.nodes = null;
    /* The guided first job (game/firstTrain.js), and where a player is in it:
       { step, off } in 'hb.first'. `off` is a player who said no; it stays on
       the phone. `guide` is main's: this session is the plain game. */
    this.first = null; this.guide = false; this.guideT = 0;
    /* The campaign (game/campaign.js) and its voice (game/dialogue.js), both set by main. */
    this.improv = new Improv(); this.cast = null;                            // what they say about how you do it (game/improv.js), and them in person (game/storyCast.js, set by main)
    this.chapters = []; this.talk = null; this.idle = 0; this.rung = new Set();
    try { this.place = JSON.parse(saves.getItem('hb.first') || 'null') ?? {}; } catch { this.place = {}; }
  }

  /** The jobs the phone lists: of the campaign those done, those open, and the first one there is. What is done goes last. */
  get missions() {
    const list = this.all; if (!this.chapters.length) return list;
    const seen = list.filter((m) => !m.campaign || m === this.chapters[0] || this.done.has(m.id) || !this.lockedBy(m));
    return seen.sort((a, b) => this.done.has(a.id) - this.done.has(b.id));
  }
  get all() {
    const crew = STORY_MISSIONS.filter((m) => m.id.startsWith('crew_')), rest = STORY_MISSIONS.filter((m) => !m.id.startsWith('crew_'));
    return [...(this.first ? [this.first] : []), ...crew, ...this.chapters, ...rest];
  }
  useCampaign(list) { this.chapters = list; }
  /** The guided job goes at the head of the list. A player who has done other jobs already is not new. */
  useFirst(def) { this.first = def; }
  get #offered() { return !!this.first && this.playable(this.first) && !this.place.off && !this.done.has(this.first.id) && (this.place.step !== undefined || this.done.size === 0); }
  /** The first job is about to walk up to this player by itself (update). */
  get firstDue() { return this.guide && this.#offered; }
  #keep(o) { this.place = { ...this.place, ...o }; try { saves.setItem('hb.first', JSON.stringify(this.place)); } catch { /* private mode */ } }
  #at(key) { return this.active.steps.findIndex((s) => s.key === key); }
  /** Go to a step of the guided job without the 'done' fanfare. */
  #goto(key, car) { this.stepIdx = this.#at(key); this.#advanceStep(car); }

  /**
   * The compact city: 15 of the 22 step targets above stand outside its wall
   * (the Harbour Point depot alone is 393 m out). Each mission then runs on a
   * copy whose outside targets are moved to the nearest junction >= 60 m
   * inside, 150 m clear of the step before (world/playArea.js remapMission);
   * this table is never edited, so ?fullmap plays the originals. `nodes` is
   * the compact gameplay graph's.
   */
  useArea(area, nodes) { this.area = area; this.nodes = nodes; }

  /** The title of the job to do first, or null when this one is open. */
  lockedBy(def) { const a = opensAfter(def); return !a.length || a.some((id) => this.done.has(id)) ? null : this.all.find((m) => m.id === a[0]).title; }
  /** A job in a store needs the stores (?nostores, the race run and online rooms have none). */
  playable(def) { return !(def.unless && this.done.has(def.unless)) && (!!this.robbery || !def.steps.some((s) => s.rob)); }   // `unless`: the road not taken
  /** main.js: money has gone into the bag at this store. */
  onTake(block, n) { const s = this.active?.steps[this.stepIdx]; if (s?.rob === block) this.taken = (this.taken || 0) + n; }

  startMission(missionId, car) {
    let def = this.all.find((m) => m.id === missionId);
    if (!def || this.lockedBy(def) || !this.playable(def)) return false;
    if (def.type === 'race' && raceRefused(this.traffic, this.hud)) return false;      // before anything is touched: the job you are on goes on
    def = resolve(def, this.done);
    this.talk?.stop();
    const lines = def.guided && this.place.step && this.place.step !== def.steps[0].key ? def.again : def.call; this.heard = new Set();
    if (lines) {
      const who = lines[0][0], face = !!this.cast?.met(who), word = this.improv.recall(who);          // to your face, or down the phone; first a word about the last job
      this.talk?.say(word ? [word, ...lines] : lines, { tag: 'call', first: face ? 0.2 : 1, phone: !face });
    }
    this.improv.start();
    this.active = this.area && this.nodes && !def.guided && !def.campaign ? remapMission(def, this.area, this.nodes) : def;   // the guided job's and the campaign's places are inside already, or are islands of their own
    if (!def.guided) this.audio?.missionAccept?.();
    this.stepIdx = 0;
    if (def.guided) { this.guide = true; this.#keep({ off: false }); if (this.place.step && !this.done.has(def.id)) this.stepIdx = Math.max(0, this.#at(def.resume(this.place.step))); }
    this.#advanceStep(car);
    if (this.hud?.showChapter) this.hud.showChapter(def.title, def.subtitle ?? def.brief); else this.hud?.flash?.(`${def.title} STARTED`);
    return true;
  }

  #advanceStep(car) {
    this.downed = 0; this.taken = 0;
    /* A firefight step brings the fight to you: the crew 'calls it in', so the
       wanted level jumps and cruisers arrive to deploy where you stand. Without
       this a stand-off at zero stars was an empty yard. */
    const next = this.active?.steps?.[this.stepIdx];
    if (next?.needDowned && this.traffic) {
      this.traffic.wanted = Math.max(this.traffic.wanted, FIGHT_HEAT);
      this.hud?.flash?.('THEY ARE CALLING IT IN · HOLD THE GROUND');
    }
    if (!this.active) return;
    if (next?.rob) this.robbery?.restock(next.rob);            // you may have been here an hour ago
    if (next?.heat && this.traffic) this.traffic.wanted = Math.max(this.traffic.wanted, next.heat);
    if (this.stepIdx >= this.active.steps.length) {
      // Completed!
      const reward = this.active.payout ?? this.active.pay ?? 0;   // one mission entry says `pay`, not `payout`
      if (typeof window !== 'undefined' && window._reputation) {
        if (this.active.type === 'heist') {
          window._reputation.adjust(-85, 'HEIST MASTERMIND');
        } else {
          window._reputation.adjust(70, 'VIGILANTE BOUNTY SECURED');
        }
      }
      this.done.add(this.active.id); if (!this.active.guided) this.improv.finish(this.active.id);
      try { saves.setItem('hb.story', JSON.stringify([...this.done])); } catch { /* private mode */ }
      this.garage.addCash(reward, 'MISSION PASSED');
      if (this.active.guided) this.#keep({ step: undefined });
      const next = this.all.filter((m) => (opensAfter(m).includes(this.active.id) || m.id === this.active.next) && this.playable(m)); if (next.length) this.unlocked = next.map((m) => m.title).join(' OR ');
      this.talk?.drop('call', 'step', 'drive'); this.talk?.say(this.active.end, { tag: 'end', first: 1.2 }); this.idle = 0;
      if (this.hud?.showVictoryBanner) {
        this.hud.showVictoryBanner(this.active.title, this.active.subtitle, reward);
      } else if (this.hud?.flash) {
        this.hud.flash(`MISSION COMPLETE! +$${reward.toLocaleString()}`);
      }
      if (this.audio?.victoryFanfare) {
        this.audio.victoryFanfare();
      }
      if (this.mission) this.mission.stop(`PASSED · +$${reward}`);
      if (this.navigation) this.navigation.clearWaypoint();
      this.active = null;
      this.stepIdx = 0;
      if (this.unlocked) { this.hud?.flash?.(`NEXT STORY · ${this.unlocked}`); this.unlocked = null; }
      return;
    }

    const step = this.active.steps[this.stepIdx];
    this.#open(step);
    if (this.active.guided) this.#keep({ step: step.key });
    // Escalate heat if step specifies
    if (this.stepIdx === 1 && this.active.heat > 0 && this.traffic) {
      this.traffic.wanted = Math.max(this.traffic.wanted, this.active.heat);
    }
    // Route mission marker to target with isStory = true so mission does not auto-terminate
    if (this.active.guided) this.#mark(step);
    else if (this.mission && step.target) {
      this.mission.route([step.target], step.text, true);
      if (this.mission.setRadius) this.mission.setRadius(step.ring || step.radius || 24);
    }
    // Auto-map navigation GPS route directly to challenge target
    if (this.navigation && step.target && !this.active.guided) {
      this.navigation.setWaypoint(step.target.x, step.target.z);
      this.navigation.lastTarget = null;
    }
  }

  /* A step begins: its clocks, and what is said about it. */
  #open(step) {
    this.clock = step.within ?? null; this.held = 0; this.worn = undefined; this.wasNear = false; this.stepLabel = null;
    const t = this.talk; if (!t) return;
    t.drop('step', 'drive');
    if (step.key) { if (this.heard?.has(step.key)) return; this.heard?.add(step.key); }      // the first job can go back a step: what was said is not said again
    t.say(step.say);
    if (step.hot && this.traffic?.wanted > 0) t.say(step.hot);
    t.say(step.drive, { tag: 'drive', first: 5, gap: 2.5 });
  }
  /** The marker's line, with what is left of a clock. */
  #label(n, text) {
    const m = this.mission; if (!m || this.stepLabel === n) return;     // `text` is made only when its number has changed
    this.stepLabel = n; text = text();
    if (m.message === m.label) m.message = text;
    m.label = text;
  }
  /** Somebody keeps calling it in, saying where you are. */
  #callIn(car, floor) {
    const t = this.traffic; if (!t) return;
    if (t.wanted < 1) this.hud?.flash?.('THEY ARE CALLING IT IN · HOLD THE GROUND');
    t.wanted = Math.max(t.wanted, floor);
    if (!((t.coldFor ?? 0) <= 8)) { t.coldFor = 0; t.seenX = car.x; t.seenZ = car.z; }
  }
  /** Clocks and damage. True when that was the end of the job. */
  #watch(step, near, dt, w) {
    if (near && !this.wasNear) { this.wasNear = true; if (step.near) { this.talk?.drop('drive'); this.talk?.say(step.near); } }
    if (this.clock !== null) {
      this.clock -= dt; const s = Math.max(0, Math.ceil(this.clock));
      this.#label(s, () => `${step.text} · ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`);
      if (this.clock <= 0) return this.#lose('TOO LATE');
    }
    if (step.intact && w?.damage !== undefined) {
      this.worn = Math.min(this.worn ?? w.damage, w.damage);              // a repair starts the count again
      const left = 1 - (w.damage - this.worn) / step.intact, pc = Math.max(0, Math.round(left * 100));
      this.#label(pc, () => `${step.text} · CAR ${pc}%`);
      if (left <= 0) return this.#lose('THE CAR IS A WRECK');
    }
    return false;
  }
  #lose(why) {
    const lost = this.active.lost; this.abandon(); this.hud?.flash?.(`MISSION FAILED · ${why}`);
    this.talk?.say(lost, { tag: 'end', first: 1.5 }); return true;
  }
  #nag(dt, text) { this._nag = (this._nag ?? 9) + dt; if (this._nag > 3) { this._nag = 0; this.hud?.flash?.(text); } }
  /** The next job is open and nobody has rung about it: they ring, once a session. */
  #ring(w, dt) {
    if (!w?.free || w.wanted > 0 || this.talk?.busy) { this.idle = 0; return; }
    if ((this.idle += dt) < 20) return; this.idle = 0;
    const m = this.chapters.find((c) => c.ring && !this.done.has(c.id) && !this.lockedBy(c) && this.playable(c));
    if (!m || this.rung.has(m.id)) return;
    this.rung.add(m.id); this.talk?.say(m.ring, { tag: 'ring', phone: true }); this.hud?.flash?.(`JOB ON YOUR PHONE · ${m.title}`);
  }

  /** traffic.js calls this when an officer goes down; only firefight steps care. */
  onOfficerDown(x, z) {
    if (!this.active) return;
    // only officers dropped in or around the zone count; a fight three blocks away is not holding the depot
    const step = this.active.steps?.[this.stepIdx];
    if (x !== undefined && step?.target && Math.hypot(x - step.target.x, z - step.target.z) > (step.radius || 24) + 60) return;
    this.downed = (this.downed || 0) + 1;
  }

  /**
   * What the HUD says when nobody has anything more urgent to say; null without
   * a guided job. For the first half minute it also says how to be rid of it.
   */
  objective() { return this.active?.guided ? this.said : null; }

  /** Arrested or killed. True when the job goes on from an earlier step; false: it is over (main says so). */
  fail(lost = false) {
    if (!this.active?.guided) { const had = !!this.active, line = this.active?.lost; this.abandon(); if (had) this.talk?.say(line, { tag: 'end', first: 5 }); return !had; }
    const key = this.active.steps[this.stepIdx].key, to = this.active.retry(key, lost); this.#goto(to);
    this.audio?.missionFail?.(); this.hud?.flash?.(to === 'drive' && key !== 'drive' ? 'THE MONEY IS GONE · TRY BAY MART AGAIN' : 'NOT OVER YET · FOLLOW THE MARKER'); return true;
  }

  /** `w`: see firstTrain.js, plus `free` (no other job, race or room has the player). */
  #guided(w, dt) {
    if (!w.free) { this.laid = false; return; }                          // somebody else's marker: ours comes back after
    const S = this.active.steps, step = S[this.stepIdx], m = this.mission; w.taken = this.taken || 0;
    if (m && (!m.active || !m.isStory || m.points?.[0] !== step.target)) this.#mark(step);
    m?.setMarkerColor?.(w.wanted > 0 ? 0xff3b30 : 0xffc23c);
    if (step.key === 'board') { if (w.at === 'el' && w.wait > (this.waited ?? Infinity) + 5) this.hud?.flash?.(`MISSED IT · THE NEXT ONE IS ${Math.ceil(w.wait)} s AWAY`); this.waited = w.at === 'el' ? w.wait : undefined; } else this.waited = undefined;
    this.shown = (this.shown ?? 0) + dt; const back = step.back?.(w);
    if (back) this.#goto(back, w); else if (step.pass(w)) this.#pass(step, w);
    const now = this.active?.steps[this.stepIdx]; w.taken = this.taken || 0;
    this.said = now ? now.line(w) + (this.shown < 25 && !this.stepIdx ? '\nBACKSPACE · LATER' : '') : null;
  }
  #pass(step, w) {
    const S = this.active.steps;
    const got = step.rob ? `GOT IT · $${w.taken.toLocaleString('en-US')} · ` : ''; this.stepIdx++; if (step.rob || this.stepIdx < S.length) this.audio?.checkpoint?.();
    const next = S[this.stepIdx]; if (next) this.hud?.flash?.(got + next.text); this.#advanceStep(w);
  }
  #mark(step) {
    if (!this.mission) return; this.mission.route([step.target], '', true, { quiet: true }); this.mission.setRadius?.(step.ring || 5);
    if (this.mission.marker) { this.mission.marker.position.y = step.target.up ?? 0; this.mission.marker.visible = !!step.ring; }
    if (this.navigation) { this.navigation.setWaypoint(step.target.x, step.target.z); this.navigation.lastTarget = null; }
  }

  update(car, dt, w = null) {
    this.talk?.update(dt);
    if (this.active?.guided) { if (w) this.#guided(w, dt); return; }
    if (!this.active) {
      if (this.chapters.length) this.#ring(w, dt);                        // the first one finds you, four seconds in
      if (!w || !this.guide || !w.free || !this.#offered) { this.guideT = 0; return; }
      /* Whoever gives it comes over first; they are not waited for longer than this. */
      if ((this.guideT += dt) > (this.cast && !this.cast.met('mika') ? 14 : 4)) { this.guideT = 0; this.startMission(this.first.id, car); }
      return;
    }
    const step = this.active.steps[this.stepIdx];
    if (!step) return;

    // Check distance to target and speed across all vehicle types
    const dist = Math.hypot(car.x - step.target.x, car.z - step.target.z);
    const speed = Math.hypot(car.vx || 0, car.vz || 0) || Math.abs(car.fwdSpeed ?? car.speed ?? 0);
    const radius = step.radius || 24;
    const inRange = dist < radius;
    if (this.cast?.on) return;                                              // they are talking to your face: no clock runs, nothing counts
    if (w && this.talk) { w.dist = dist; const q = this.improv.update(dt, w, this.active, this.talk.matters); if (q) this.talk.aside(q); }
    if (this.#watch(step, inRange, dt, w)) return;

    // Visual marker & guidance for zero-heat requirements
    if (step.needZeroHeat) {
      const wanted = this.traffic?.wanted || 0;
      if (wanted > 0) {
        if (this.mission?.setMarkerColor) this.mission.setMarkerColor(0xff3b30); // RED
        this._heatWarn = (this._heatWarn || 0) + dt;
        if (this._heatWarn > 2.0 && (inRange || dist < 65)) {
          this._heatWarn = 0;
          this.hud?.flash(`🚨 DROP LOCKED (${Math.ceil(wanted)}★ HEAT)! EVADE COPS OR CALL THE SPRAY SHOP [PHONE M]`);
        }
        return;
      } else {
        if (this.mission?.setMarkerColor) this.mission.setMarkerColor(0x2ecc71); // GREEN
      }
    } else {
      if (this.mission?.setMarkerColor) this.mission.setMarkerColor(0xffc23c); // GOLD
    }

    /* A firefight step: `needDowned` officers must go down (main reports them
       through onOfficerDown) before the zone will close. The marker turns red
       and the HUD counts you in while it is outstanding. */
    if (step.needDowned && (this.downed || 0) < step.needDowned) {
      if (this.mission?.setMarkerColor) this.mission.setMarkerColor(0xff3b30);
      /* The fight cannot run out of opponents: while you stand in or near the
         zone somebody keeps calling it in, saying where you are. Before, a
         meter that drained early (Easy: seconds) left "0/4 DOWN" and an empty
         yard for ever. Walk away and you can lose them; come back and it starts again. */
      if (dist < radius + 60) this.#callIn(car, FIGHT_HEAT);
      this._downWarn = (this._downWarn || 0) + dt;
      if (this._downWarn > 3.0 && dist < 80) { this._downWarn = 0; this.hud?.flash(`🎯 ${this.downed || 0}/${step.needDowned} DOWN · HOLD THE ZONE`); }
      return;
    }

    /* `enter`: through the door of that store, on foot (robbery.inside is both). */
    if (step.enter && !(this.robbery?.inside && this.robbery.store?.block === step.enter)) return;

    /* A robbery step ends with the money, wherever you stand when it lands in the bag. */
    if (step.rob) {
      if ((this.taken || 0) < step.take) return;
      this.stepIdx++;
      this.hud?.flash(`GOT IT · $${this.taken.toLocaleString('en-US')} · STEP ${this.stepIdx}/${this.active.steps.length}`);
      this.#advanceStep(car);
      return;
    }

    /* `ride`: off the train at that stop. Until you are on the railway the ring is the way up to it. */
    if (step.ride) { if (w?.at === step.ride) this.#done(car); else this.#label(!!w?.at, () => (w?.at ? 'RIDE TO HALSTEAD SANDS' : step.text)); return; }

    if (step.keepHeat && dist < radius + 60) this.#callIn(car, step.keepHeat);
    if (inRange && w && step.onFoot && !w.onFoot) return this.#nag(dt, 'GET OUT · WALK THE LAST BIT');
    if (inRange && w && step.needCar && w.onFoot) return this.#nag(dt, 'YOU NEED A CAR FOR THIS');
    if (step.hold) {
      if (inRange) this.held += dt;
      const s = Math.max(0, Math.ceil(step.hold - this.held));
      this.#label(s, () => `${step.text} · ${s} s`);
      if (this.held >= step.hold) this.#done(car);
      return;
    }

    if (inRange) {
      const isRace = this.active.type === 'race';
      // In races, checkpoints trigger at full cruising speed without requiring stopping!
      if (!isRace && speed > 7.0) {
        this._stopWarn = (this._stopWarn || 0) + dt;
        if (this._stopWarn > 1.0) {
          this._stopWarn = 0;
          this.hud?.flash('🛑 COME TO A STOP IN ZONE TO SECURE OBJECTIVE');
        }
        return;
      }
      this.#done(car);
    }
  }
  #done(car) {
    this.stepIdx++;
    this.downed = 0;   // the next step's count starts clean
    if (this.audio?.cash) this.audio.cash();
    this.hud?.flash(`OBJECTIVE SECURED · STEP ${this.stepIdx}/${this.active.steps.length}`);
    this.#advanceStep(car);
  }

  abandon() {
    if (this.active) {
      this.talk?.stop(); this.idle = 0;
      if (this.active.guided) { this.#keep({ off: true }); this.said = null; }
      if (!this.active.guided) this.audio?.missionFail?.();
      if (this.mission) this.mission.stop(this.active.guided ? 'NO HURRY · IT IS ON YOUR PHONE (M)' : 'MISSION ABANDONED');
      if (this.navigation) this.navigation.clearWaypoint();
      this.active = null;
      this.stepIdx = 0;
    }
  }
}
