/**
 * What the crew says about how YOU do it (2026-12-23; Arun: "story should
 * improvise"). campaign.js is the plot, the same for everybody; this is the rest:
 * a dent, a red light, a wrong turn, a job done on a bicycle, said by whoever is on
 * the job with you, once each and only when nobody is saying anything that matters.
 * And they remember: the next job opens with a word about the last one.
 * Pure: no DOM, no clock of its own. storyMissions.js feeds it. Tone: docs/STORY.md.
 * {street} {km} {n} are filled in; a line still has to fit MAX_LINE (test/improv.test.js).
 */
import { saves } from '../core/saves.js';
export const QUIPS = {
  crash: {
    mika: ['That was a wall. They come in one size.', 'The car has corners. You keep finding them.', 'I heard that from here. I am eating and I heard that.'],
    teddy: ['A little wear. Buyers call that provenance.', 'Lovely. An open-plan bumper.', "I'll put 'recently remodelled'."],
    oda: ['I have dropped pans quieter than that.', 'You drive like my husband. He is not with us.'],
    pip: ["That's {n} now. I'm not counting. I am counting.", 'Was that us? That was us.'],
    vale: ["That's a damage report. In triplicate.", "I'll write 'pothole'. It had better be a big pothole."],
  },
  hit: {
    mika: ['That was a person. We rob shops. We have standards.', 'People go on the pavement. You go on the road. It works.'],
    teddy: ["Oh dear. They'll want to talk to someone who isn't me.", 'That does bring down the tone of the area.'],
    oda: ['That could have been a customer.', 'Look at the road. The road is the grey one.'],
    pip: ['He got up. Did he get up? Tell me he got up.', "I'm going to think about that at three in the morning."],
    vale: ['There is a form for that. I hope never to see it.', "I didn't see it. I'll need that in writing from both of us."],
  },
  fast: {
    mika: ['{km}. Good. Now do it without breathing at me.', "At {km} you'll arrive before the plan does. There is a plan."],
    teddy: ['{km}! Excellent transport links.', "I'm told the view is nice at a normal speed."],
    oda: ['Soup takes nine hours. You can take nine minutes.', '{km}. My knees felt that.'],
    pip: ["{km}! I've gone quiet because I've shut my eyes.", "I've worked out our stopping distance. I wish I hadn't."],
    vale: ['{km}. I am looking out of the other window, on purpose.', 'I signed for a vehicle, not an aircraft.'],
  },
  star: {
    mika: ['Police. Lose them. Small streets, no lights, no waving.', 'You have made friends. Get rid of them.'],
    teddy: ["Sirens! That's just the neighbourhood watch. With guns.", "I don't know you. I'm saying it now so it's natural later."],
    oda: ['Police. In my day we were home before they had their boots on.', 'Do not bring them here. I have one good door.'],
    pip: ["Police! Behind you! Behind is the bad direction, isn't it?", 'There are {n} stars on the scanner and none of them are nice.'],
    vale: ['They have your description. Mercifully they wrote it down wrong.', "Civil police. They're worse at forms than we are. Use that."],
  },
  clean: {
    mika: ['They lost you. Say nothing. Enjoy it for a second.', 'Clean. I never doubted it. I doubted it a lot.'],
    teddy: ['All quiet. A very sought-after silence.', 'And just like that, vacant possession.'],
    oda: ['Good. Now drive like someone going to church.'],
    pip: ["They've gone. I've breathed out. I'd been saving that one.", 'Zero police. My favourite number of police.'],
    vale: ['Contact lost. Theirs, not ours. Filing that under good news.'],
  },
  idle: {
    mika: ['Are you parked, or have you died? One of them I can work with.', "The job is where the marker is. You're where you are."],
    teddy: ['Take your time. Drink in the period features.', "Lovely spot. We're not buying it."],
    oda: ['I am seventy-one. I do not have time for you to look at things.', 'If you are waiting for a sign, this is the sign. Go.'],
    pip: ["Is this part of it? The stopping? It's very convincing.", 'I can see a pigeon. That is my report.'],
    vale: ["Standing still isn't a manoeuvre. I've checked."],
  },
  away: {
    mika: ['Wrong way. It is a big city. Most of it is the wrong way.', '{street}? Nobody goes by {street}. Turn round.'],
    teddy: ['{street}! Up and coming. Also not where we are going.', 'The scenic route. It adds value, it also adds police.'],
    oda: ['You are going the wrong way with great confidence.', 'Turn round. The city is not going to come to you.'],
    pip: ["The arrow's behind us. Is it a different arrow? It's the same arrow.", "I think it's left. I've thought that all along and said nothing."],
    vale: ['You have left the route. The route is not optional.'],
  },
  bike: {
    mika: ["You're on a bicycle. To a robbery. I'm not angry. I'm writing it down.", 'Ring the bell when you get there. Let them know we mean it.'],
    teddy: ['A bicycle! Zero road tax. I respect that enormously.'],
    oda: ['A bicycle. Good. Somebody has been listening.', 'I did the Meridian Bank on a bicycle. Mind the basket.'],
    pip: ["Is that a bicycle? I've got one! Mine was stolen. Is that mine?"],
    vale: ['One bicycle, unregistered. I shall call it cavalry.'],
  },
  walk: {
    mika: ['You are walking. There are cars everywhere. Take one. It is what we do.'],
    teddy: ['On foot! Everything within easy reach, I always say. I always lie.'],
    oda: ['Walking. It is good for the heart and bad for the clock.'],
    pip: ["You're walking there? I've measured it. Do you want to know? You don't."],
    vale: ['On foot. The army did that for years. It found lorries.'],
  },
  rain: {
    mika: ["It's raining. The road is a rumour now. Brake early."],
    teddy: ["Rain. Brings out the roof. Don't look at the roof."],
    oda: ['Rain. Good for business, bad for tyres. Slow hands.'],
    pip: ["It's raining. Fingerprints wash off in rain. Do they? I'll look it up."],
    vale: ['Rain. All outdoor crime is postponed. I wish that were a rule.'],
  },
  shot: {
    mika: ['You are bleeding. Do it behind something.', "That's your blood. Keep it. We're short."],
    teddy: ["They're shooting! I'll wait in the car. Whose car? Any car."],
    oda: ['Get down. Brave is for people with younger knees.'],
    pip: ["You've been shot! Have you noticed? I didn't want to be the one to say."],
    vale: ['Take cover. That is an order, and also a request.'],
  },
};

/** The first word of the next call, about the last job. The first that fits is said. */
export const RECALL = [
  ['hits', (m) => m.hits >= 2, {
    mika: ['{n} people last time. People! We need them, they have the tills.'], teddy: ["Last time you met {n} locals. With the bonnet. Let's not."], oda: ['{n} people you knocked down. I sent soup. They want names.'],
    pip: ["The {n} people from last time are all right. I rang. I said I was a cousin."], vale: ['Last time: {n} pedestrians. I have run out of polite words for it.'] }],
  ['crashes', (m) => m.crashes >= 4, {
    mika: ['You hit {n} things last time. I counted. Then I stopped counting.'], teddy: ['{n} bumps last time. We say characterful now.'], oda: ['{n} times you hit something. The street sent a list.'],
    pip: ['You crashed {n} times last time. I made a chart. It only goes up.'], vale: ['{n} collisions on file. I have opened a second folder.'] }],
  ['bike', (m) => m.bike > 40, {
    mika: ['People still talk about the bicycle. I ask them to stop.'], teddy: ['The cyclist! My favourite kind of getaway. Silent. Sweaty.'], oda: ['You came on a bicycle last time. I told the whole counter.'],
    pip: ['Are you bringing the bicycle? I brought clips. For trousers. In case.'], vale: ['I have put the bicycle down as a vehicle. Nobody has queried it.'] }],
  ['stars', (m) => m.stars >= 3, {
    mika: ['{n} stars last time. Try one. One is a compliment.'], teddy: ['{n} stars! In my old trade that was a good review.'], oda: ['Half the police in the city, last time. You have an appetite.'],
    pip: ['{n} stars last time. I could hear them from the kitchen.'], vale: ['Last time took {n} stars. The overtime alone is a scandal.'] }],
  ['clean', (m) => m.crashes === 0 && m.hits === 0 && m.stars === 0, {
    mika: ['Last one was clean. Not a scratch. It unsettled everybody.'], teddy: ['Immaculate last time. One careful owner.'], oda: ['Last time was tidy. I say that once a year. That was it.'],
    pip: ['Nothing went wrong last time. I checked twice. I still think it did.'], vale: ['No incidents last time. I had to ask how to spell it.'] }],
  ['quick', (m) => m.secs > 0 && m.secs < 150, {
    mika: ['Quick, last time. I had not finished my noodles.'], teddy: ['Sold in minutes, last time. You are wasted on crime.'], oda: ['You were quick last time. Quick is what people say before sorry.'],
    pip: ["You were so fast last time I'd only just started worrying."], vale: ['Last time was prompt. The army has a medal for that. I sell them.'] }],
];

/** You ran one of them over, or hit them. They get up; they say so. */
export const HURT = {
  mika: ['You hit ME. Next time I pick a driver, he takes the bus.'], teddy: ['My suit! That was a two-button!'], oda: ['I am seventy-one. I have been hit by better cars.'],
  pip: ["Ow. That's fine. I'm fine. I'm lying down for a reason."], vale: ['Assaulting a sergeant. I do have a form for that one.'],
};

const GAP = 15, QUIET = 2.5;                       // seconds between two remarks; seconds of silence first
const fill = (text, v) => text.replace(/\{(\w+)\}/g, (_, k) => v[k] ?? '');
const fresh = () => ({ crashes: 0, hits: 0, stars: 0, top: 0, secs: 0, bike: 0 });

export class Improv {
  constructor(rand = Math.random, store = saves) {
    this.rand = rand; this.store = store; this.said = new Set(); this.rest = 6; this.quiet = 0; this.now = {}; this.job = fresh(); this.was = null;
    try { this.memo = JSON.parse(store.getItem('hb.memo')); } catch { this.memo = null; }
  }
  /** Who is on this job with you: everybody who speaks in it, bar the one it is against. */
  static crew(def) {
    const who = new Set(); for (const list of [def.call, ...def.steps.flatMap((s) => [s.say, s.drive])]) for (const [w] of list ?? []) if (QUIPS.crash[w]) who.add(w);
    return [...who];
  }
  start() { this.job = fresh(); this.was = null; this.best = Infinity; this.idle = this.walk = this.quickT = 0; this.rest = 8; this.seen = {}; }
  /** The job is done: this is what they will bring up. */
  finish(id) { this.memo = { id, ...this.job, secs: Math.round(this.job.secs), bike: Math.round(this.job.bike) }; try { this.store.setItem('hb.memo', JSON.stringify(this.memo)); } catch { /* private mode */ } }
  /** One line for `who` to open the next call with, or null. Said once. */
  recall(who) {
    const m = this.memo; if (!m) return null; this.memo = null; try { this.store.removeItem('hb.memo'); } catch { /* private mode */ }
    const [key, , lines] = RECALL.find(([, test, l]) => test(m) && l[who]) ?? []; if (!key) return null;
    const l = this.#one(lines[who]); return l && [who, fill(l, { n: m[key] })];
  }
  #one(list) { const left = list.filter((l) => !this.said.has(l)); if (!left.length) return null; const l = left[Math.floor(this.rand() * left.length)]; this.said.add(l); return l; }

  /**
   * Once a frame on a job. `w`: { damage, speed, onFoot, bike, wanted, health, hits, rain, street, dist }.
   * `busy`: somebody is talking. Returns [who, text] to say now, or null.
   */
  update(dt, w, def, busy) {
    const j = this.job, p = this.was ?? w, news = []; this.was = { damage: w.damage, wanted: w.wanted, health: w.health, hits: w.hits };
    const km = Math.round((w.speed || 0) * 3.6), once = (k) => (this.seen[k] ? false : (this.seen[k] = true));
    j.secs += dt; j.top = Math.max(j.top, km); j.stars = Math.max(j.stars, Math.floor(w.wanted || 0)); if (w.bike) j.bike += dt;
    if ((w.hits || 0) > (p.hits || 0)) { j.hits += w.hits - p.hits; news.push('hit'); }
    if ((w.health ?? 1) < (p.health ?? 1) - 0.08) news.push('shot');
    if ((w.damage || 0) > (p.damage || 0) + 0.02) { j.crashes++; news.push('crash'); }
    if (w.wanted >= 1 && !(p.wanted >= 1)) news.push('star');
    if (!(w.wanted > 0) && p.wanted > 0) news.push('clean');
    this.quickT = !w.onFoot && km > 150 ? this.quickT + dt : 0; if (this.quickT > 1.5 && once('fast')) news.push('fast');
    this.idle = w.speed < 0.5 && !(w.wanted > 0) && w.dist > 40 ? this.idle + dt : 0; if (this.idle > 25) { this.idle = -60; news.push('idle'); }
    if (w.dist < this.best) this.best = w.dist; if (w.dist > this.best + 260 && !(w.wanted > 0)) { this.best = w.dist; news.push('away'); }
    if (w.bike && j.bike > 6 && once('bike')) news.push('bike');
    this.walk = w.onFoot && !w.bike && w.speed > 1 && w.dist > 220 ? this.walk + dt : this.walk; if (this.walk > 12 && once('walk')) news.push('walk');
    if (w.rain > 0.4 && !w.onFoot && w.speed > 8 && once('rain')) news.push('rain');
    this.rest -= dt; this.quiet = busy ? 0 : this.quiet + dt;
    if (news.length) { this.hot = news[0]; this.hotT = 4; } else if ((this.hotT -= dt) <= 0) this.hot = null;      // a remark four seconds late is about nothing
    if (!this.hot || this.rest > 0 || this.quiet < Math.min(QUIET, this.hot === 'hit' || this.hot === 'crash' ? 0.6 : QUIET)) return null;
    const who = Improv.crew(def).filter((k) => QUIPS[this.hot][k]), first = Math.floor(this.rand() * who.length), key = this.hot; this.hot = null;
    for (let i = 0; i < who.length; i++) {
      const k = who[(first + i) % who.length], pool = w.street ? QUIPS[key][k] : QUIPS[key][k].filter((l) => !l.includes('{street}')), l = this.#one(pool);
      if (l) { this.rest = GAP; return [k, fill(l, { km: `${km} km/h`, street: w.street, n: key === 'star' ? Math.max(1, Math.floor(w.wanted)) : j.crashes })]; }
    }
    return null;
  }
}
