import { railRoute } from '../world/railRoute.js';
import { railFrame, out, EL, RISE, SANDS } from '../world/railPlan.js';

/**
 * The first five minutes (2026-12-22): one job a new player meets a few seconds
 * after the start, and nobody has to take. Drive to the shop round the corner,
 * rob it, get up to the elevated station by the scramble, ride out to the beach.
 *
 * Here is only what is true of the job itself: its steps and what each needs.
 * storyMissions.js runs them, keeps the place across a reload and picks the
 * right step after an arrest or a death. Pure: no three, no DOM.
 *
 * A step has a `target` for the marker and the route, `pass(w)` that ends it,
 * `line(w)` for the HUD, and `back(w)` naming the step to return to when the
 * player has walked away from this one. `w` is what main.js can see:
 *   onFoot, x, z, speed, wanted, loot, taken, inside (the store),
 *   at (rail.at), rolling (the train you are in has left), to (its next stop's
 *   name), wait (seconds to the next train at the elevated platform; 0: in)
 */
export const FIRST_ID = 'first_train';
export const STORE = { x: 2289, z: 1583, block: 311 };
const near = (w, t, r) => Math.hypot(w.x - t.x, w.z - t.z) < r;
const stars = (w) => w.wanted > 0;

/** Where the steps are, from the district's own geometry; null without a railway. */
export function firstPlaces(district) {
  const f = railFrame(district); if (!f) return null;
  const S = railRoute(district).sands, p = (fr, u, v, up = 0) => { const [x, z] = out(fr, u, v); return { x, z, up }; };
  return { stairs: p(f, RISE.foot + 1.6, -7.1), platform: p(f, EL.stop, -2.6, EL.y), sands: p(S, SANDS.steps.b - 1, 3, SANDS.floor), beach: p(S, 30, 60),
    /* the front (seafront.js): the pavement by the cafe's tables, the one across from the Meridian's door, and the dry side of the lifeguard hut */
    cafe: p(S, 14, 42), meridian: p(S, 60, 34), hut: p(S, 80, 72) };
}

export function firstTrain(places) {
  const { stairs, platform, sands, beach } = places;
  return {
    id: FIRST_ID, type: 'heist', guided: true, title: 'FIRST TRAIN OUT', next: 'crew_1', payout: 2500, heat: 0,
    subtitle: 'A shop round the corner, a train out of town. Rob the till and be on the beach before anyone asks.',
    /* Who, what and why (2026-12-24; Arun: "theres no story to play"): Mika is there when you arrive, says it to your
       face, is on the phone all the way, and waits on the sand. `again` is for whoever comes back half way through. */
    call: [
      ['mika', "You're the driver? You're late. I'm Mika. I run the crew. You're the crew."],
      ['mika', "I grew up behind the ramen alley. It's for sale. I'm buying it."],
      ['mika', "I'm short of the price by all of it. That's where you come in."],
      ['mika', 'Bay Mart, round the corner. One till. Then the train to the beach. Go.'],
    ],
    again: [['mika', 'There you are. I told people you were thorough, not slow. Carry on.']],
    end: [
      ['mika', 'You came. The last driver took the money and moved to a farm.'],
      ['mika', "That's the first brick of my alley. A small brick. More of a pebble."],
      ['mika', "There's a jeweller I've had my eye on for two years. We build up to it."],
      ['mika', 'Look for the gold ring in the street. I will be standing next to it.'],
    ],
    steps: [
      { key: 'drive', target: STORE, radius: 26, ring: 9, text: 'DRIVE TO BAY MART',
        drive: [['mika', 'The police here are quick, but they get bored. Remember that.'], ['mika', "Don't scratch the car. It isn't mine. It isn't yours either."]],
        pass: (w) => w.inside || (near(w, STORE, 26) && w.speed < 7),
        line: (w) => (near(w, STORE, 26) ? 'PULL UP OUTSIDE BAY MART' : w.onFoot ? 'F BY A CAR · GET IN AND DRIVE TO BAY MART' : 'DRIVE TO BAY MART · FOLLOW THE ROUTE ON THE MAP') },
      { key: 'rob', target: STORE, radius: 26, ring: 9, rob: STORE.block, take: 200, text: 'ROB BAY MART',
        say: [['mika', 'In you go. Open the till, or show the clerk something persuasive.']],
        pass: (w) => w.taken >= 200,
        line: (w) => (near(w, STORE, 60) ? (w.onFoot ? 'WALK INTO BAY MART · OPEN THE TILL OR AIM AT THE CLERK' : 'F · GET OUT, THEN WALK INTO BAY MART') : 'GO BACK TO BAY MART') },
      { key: 'station', target: stairs, radius: 6, ring: 5, text: 'GET TO THE TRAIN · UP THE STAIRS BY THE SCRAMBLE', done: 'GOT IT',
        say: [['mika', 'I heard a till. Lovely sound. Now leave the car and get to the station.']],
        drive: [['mika', 'They look for a car. Nobody looks for a person with a train ticket.']],
        pass: (w) => w.at !== null,
        line: (w) => (near(w, stairs, 22) ? (w.onFoot ? 'UP THE STAIRS TO THE PLATFORM' : 'F · LEAVE THE CAR, THEN UP THE STAIRS') : `${stars(w) ? 'POLICE ON YOU · ' : ''}GET TO LITTLE TOKYO STATION`) },
      { key: 'board', target: platform, radius: 5, ring: 0, text: 'TAKE THE TRAIN TO HALSTEAD SANDS',
        say: [['mika', 'Stand on the platform and look like somebody with a job.']],
        pass: (w) => w.at === 'car' && w.rolling, back: (w) => (w.at === null ? 'station' : w.at === 'sands' ? 'beach' : null),
        line: (w) => (w.at === 'car' ? 'STAY ON · THE DOORS ARE CLOSING' : w.at !== 'el' ? 'TAKE THE TRAIN TO HALSTEAD SANDS' : w.wait > 0 ? `TRAIN TO HALSTEAD SANDS IN ${Math.ceil(w.wait)} s` : 'TRAIN IS IN · WALK THROUGH AN OPEN DOOR') },
      { key: 'ride', target: sands, radius: 5, ring: 0, text: 'RIDE TO HALSTEAD SANDS',
        say: [['mika', "Somewhere down there is my alley. Nine stools and a leak. I want all of it."]],
        drive: [['mika', 'Mrs. Oda cooks there. She fed me for ten years and never sent a bill.'], ['mika', 'So nobody turns it into a car park. That is the whole plan. So far.']],
        pass: (w) => w.at === 'sands', back: (w) => (w.at === null ? 'station' : w.at !== 'car' && w.at !== 'sands' ? 'board' : null),
        line: (w) => (w.rolling ? (w.to === 'HALSTEAD SANDS' ? 'STAY ON TO HALSTEAD SANDS' : 'WRONG WAY · CHANGE AT THE NEXT STOP') : 'F · GET OFF AT HALSTEAD SANDS') },
      { key: 'beach', target: beach, radius: 14, ring: 9, text: 'WALK OUT TO THE SAND',
        say: [['mika', "I'm on the sand. I'm the one not enjoying it."]],
        pass: (w) => w.onFoot && near(w, beach, 14) && !stars(w), back: (w) => (w.at === 'el' || w.at === 'hall0' || w.at === 'hall1' ? 'board' : w.at === null && !near(w, beach, 320) ? 'station' : null),
        line: (w) => (stars(w) ? 'LOSE THE POLICE, THEN WALK OUT TO THE SAND' : 'WALK OUT TO THE SAND') },
    ],
    /** Arrested or killed: `lost` is whether the takings went with you. Without them the shop comes first again. */
    retry: (key, lost) => (key === 'drive' || key === 'rob' || lost ? 'drive' : 'station'),
    /** After a reload you stand at the start again, whatever you were doing. */
    resume: (key) => (key === 'drive' || key === 'rob' ? 'drive' : 'station'),
  };
}
