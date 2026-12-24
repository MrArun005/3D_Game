/**
 * The campaign (2026-12-22): who the crew are, what they say, and the jobs that
 * follow THE CREW I-IV. Data and pure functions only: no three, no DOM.
 * storyMissions.js runs it, dialogue.js times the lines, docs/STORY.md has the
 * tone rules and how to add a job.
 *
 * A job is a storyMissions.js mission with, besides:
 *   ring   said once when the job is open and you are doing nothing
 *   call   the phone call as it starts        end    after it is done
 *   lost   after you failed it                after  one id, or a list (any of them)
 *   unless the job that shuts this one out: the two sides of a choice
 *   payouts { id: money } when that job is done
 * and a step with
 *   say    as it begins      hot   the same, only with police on you
 *   drive  spread over the way there       near  once you are inside its ring
 *   onFoot / needCar    how you must arrive       hold: s   stay inside the ring
 *   keepHeat: stars     while you hold            within: s  or the job is lost
 *   bag: true           a holdall lies there, and is yours when the step is done
 *   intact: 0..1        the most new damage the car may take
 *   ride: 'sands'       ends on that platform (the ring is the way up to the train)
 * A step or a line ([who, text, { if | not }]) may ask for a job done, or not.
 */
export const MAX_LINE = 84;          // characters: two subtitle lines on a phone

/* `rate` and `pitch` are for the browser's voice; `want` and `flaw` for whoever writes the next line. */
export const CAST = {
  mika: { name: 'MIKA', colour: '#ffb27a', rate: 1.08, pitch: 1.02, want: 'to own the ramen alley she grew up behind', flaw: 'never admits there is no plan', talk: 'Short orders, dry, usually eating.' },
  teddy: { name: 'TEDDY MARSH', colour: '#8fd3ff', rate: 1.12, pitch: 0.92, want: 'to be liked by whoever is paying', flaw: 'sells to both sides', talk: 'A former estate agent. Everything is a listing.' },
  oda: { name: 'MRS. ODA', colour: '#ffe08a', rate: 0.94, pitch: 0.86, want: 'one more lock before her hands go', flaw: 'too proud to ask for help', talk: 'Seventy-one, cook, retired safecracker. Insults as affection.' },
  pip: { name: 'PIP', colour: '#a8f0a0', rate: 1.2, pitch: 1.3, want: 'to belong to something', flaw: 'cannot not tell the truth', talk: 'Nineteen, the lookout. Counts things. Too much information.' },
  vale: { name: 'SGT. VALE', colour: '#d6c2ff', rate: 1.0, pitch: 0.98, want: 'to leave the army without going to prison', flaw: 'believes a form makes it legal', talk: 'Supply sergeant. Speaks in paperwork.' },
  strake: { name: 'COL. STRAKE', colour: '#ff8d80', rate: 0.98, pitch: 0.7, want: 'to run the base as his own company', flaw: 'vanity', talk: 'Never says theft. Says transition.' },
};

/* What goes with the four store jobs, which storyMissions.js owns. */
export const CREW_LINES = {
  crew_1: {
    call: [
      ['mika', "It's Mika. People say you can drive. People also say the earth is flat.", { not: 'first_train' }], ['mika', 'Bay Mart. One shop, one till. Go and disappoint me in person.', { not: 'first_train' }],
      ['mika', 'Bay Mart again. He filled the till. He thinks it only happens once.', { if: 'first_train' }], ['mika', 'Once is luck. Twice and I put you on the payroll. There is no payroll.', { if: 'first_train' }],
    ],
    steps: { 1: { say: [['mika', 'Point it at the clerk, not the ceiling. The ceiling never pays.']] }, 2: { hot: [['mika', "I can hear sirens. Tell me that's the radio."]] } },
    end: [
      ['mika', "Two hundred dollars. I've lost more than that down a sofa.", { not: 'first_train' }], ['mika', 'Twice, and the clerk has started saying hello to you.', { if: 'first_train' }],
      ['mika', "Fine. You're in. Don't tell anyone, including your mother."],
    ],
  },
  crew_2: {
    call: [['mika', 'Harbour Liquor pays protection to the wrong people.'], ['mika', "The wrong people are anyone who isn't me."]],
    steps: { 1: { say: [['mika', 'The clerk keeps a pistol under the till and a grudge above it.']] } },
    end: [['mika', 'You smell of gin. Take the stairs. The hotel lift judges people.']],
  },
  crew_3: {
    call: [['mika', "Two shops tonight. This is Pip. He's our lookout."], ['pip', "Hi. I counted the police on Kingsway. It isn't a good number."]],
    steps: { 1: { say: [['pip', "One down, one to go. I'm not nervous. My hands are, but I'm not."]] } },
    end: [['pip', 'Both shops, one night. I told my nan it was an evening class.'], ['mika', "He can't lie. It's a condition. We work around it."]],
  },
  crew_4: {
    call: [['mika', "Kobayashi Gold. I've eaten lunch opposite for two years. I hate the lunch."]],
    steps: { 1: { say: [['mika', 'The till and the cases. If it shines and it moves, it comes with you.']] } },
    end: [['mika', "It's real. I bit one. I may need a dentist."], ['mika', 'So now we have the best problem there is. Nobody will buy it.']],
  },
};

/* In the city: kerbs with a road beside them, measured off the district file (test/campaign.test.js). */
export const PLACES = {
  alley: { x: 2229, z: 1398 }, hotel: { x: 2293, z: 1546 }, kabukicho: { x: 2452, z: 1366 },
  teddys: { x: 1779, z: 1365 }, bins: { x: 1756, z: 1102 }, yard: { x: 2660, z: 1882 },
  hospital: { x: 2241, z: 1178 }, precinct: { x: 2858, z: 1346 }, plaza: { x: 2178, z: 1318 }, quay: { x: 2348, z: 1790 },
  wines: { x: 2249, z: 1074 }, liquor: { x: 2605, z: 1535 },
};
/** Where the base jobs go in a city without the base: streets of Harbour Point. */
export const NO_BASE = {
  gate: { x: 2648, z: 2048 }, yard: { x: 2710, z: 2110 }, hangar: { x: 2790, z: 2110 }, armoury: { x: 2744, z: 1948 },
  motorpool: { x: 2898, z: 1948 }, helipad: { x: 2848, z: 2268 }, tower: { x: 2548, z: 2002 },
};

/**
 * The jobs, for a city's places.
 * @param {{ base?: object|null, rail?: { stairs, beach }|null }} places
 *   base: world/militaryBase.js basePlan(district).spots; rail: firstTrain.js firstPlaces(district), which also has the front: cafe, meridian, hut
 */
export function campaign({ base = null, rail = null } = {}) {
  const P = PLACES, B = { ...NO_BASE, ...base };
  const job = (id, title, subtitle, payout, after, rest) => ({ id, type: 'heist', campaign: true, heat: 0, title, subtitle, payout, after, ...rest });
  return [
    /* ------------------------------------------------ ACT I: rise */
    job('camp_1', 'ACT I: GOOD BONES', 'Teddy Marsh will sell the Kobayashi gold. He used to sell houses. It shows.', 12000, 'crew_4', {
      ring: [['teddy', "Teddy Marsh. I hear you're sitting on some lovely gold. South-facing?"], ['teddy', "I'm in the Old Quarter. Viewings by appointment. This is one."]],
      call: [['mika', "Teddy fences for everybody, so he's loyal to everybody. Watch him."], ['teddy', "I heard that. I'm choosing to take it as a reference."]],
      steps: [
        { text: 'MEET TEDDY IN THE OLD QUARTER', target: P.teddys, radius: 24,
          drive: [['mika', 'He was an estate agent. He left the trade when the trade asked him to.'], ['mika', 'He once sold a man his own garage. Twice.']] },
        { text: 'DRIVE THE GOLD TO THE HARBOUR CHOP SHOP · NO DENTS', target: P.yard, radius: 24, needCar: true, intact: 0.35,
          say: [['teddy', "It's in the door panels. Heavy doors. Think of it as a period feature."], ['teddy', 'No dents, please. The buyer is a military man. He irons his jeans.']],
          drive: [['mika', 'What does a soldier want with two kilos of necklaces?'], ['teddy', "I don't ask, Mika. That's why I get invited to things."], ['mika', "When did you last get invited to a thing?"], ['teddy', "I'm between things."]] },
      ],
      lost: [['teddy', "I did say no dents. I'll have to list it as a project."]],
      end: [['mika', 'These notes are brand new. They still have army wrappers on.'], ['teddy', "Government-backed! You can't put a price on that. Well. I did."]],
    }),
    job('camp_2', 'ACT I: RENT REVIEW', "Mrs. Oda's landlord doubled the rent. He keeps it in the till at Kingsway Wines.", 8000, 'camp_1', {
      ring: [['oda', "You're Mika's driver. You ate my soup and left some. We'll discuss it."]],
      call: [['oda', 'My landlord doubled the rent. It sits in the till at Kingsway Wines.'], ['oda', "Bring it back. The broth is on. It won't wait, and neither will I."]],
      steps: [
        { text: 'GO TO KINGSWAY WINES', target: P.wines, radius: 26,
          drive: [['mika', 'Before she cooked, she opened safes. Thirty years. Not one scratch.'], ['oda', 'Thirty-four. One scratch. I still think about it.']] },
        { text: "TAKE THE LANDLORD'S RENT", target: P.wines, radius: 26, rob: 292, take: 400, say: [['oda', "Mind the Burgundy. It's the only honest thing in there."]] },
        { text: 'BACK TO THE RAMEN ALLEY BEFORE THE BROTH TURNS', target: P.alley, radius: 24, within: 150,
          say: [['oda', 'Two and a half minutes. After that it is glue, and you are eating it.']], drive: [['oda', 'I can hear you braking. Why can I hear you braking?']] },
        { text: 'LOSE THE POLICE · COME BACK TO THE ALLEY', target: P.alley, radius: 24, needZeroHeat: true, hot: [['oda', 'You brought the police to a place with nine stools. Go and lose them.']] },
      ],
      lost: [['oda', "It's glue. I've put a lid on it, out of respect."]],
      end: [['oda', 'Good. Now I pay him with his own money. I enjoy banking.'], ['mika', "Nine stools and a safecracker. One day I'm buying this place."], ['oda', 'One day you will finish your noodles.']],
    }),
    job('camp_3', 'ACT I: LOST PROPERTY', rail ? "Pip picked up a soldier's briefcase by mistake. He is on the beach with it." : "Pip picked up a soldier's briefcase by mistake. He is on the quay with it.", 6000, 'camp_2', {
      ring: [['pip', "Hi. It's Pip. I'm fine. I have a soldier's briefcase, so I'm not fine."]],
      call: [['pip', "I thought it was mine. I don't own a briefcase. I was tired."], ['pip', rail ? "I'm at Halstead Sands. Take the train. I look guilty in traffic." : "I'm on the road down to Harbour Point. I look guilty near a road."]],
      steps: [
        ...(rail ? [{ text: 'TAKE THE TRAIN TO HALSTEAD SANDS', target: rail.stairs, radius: 6, ride: 'sands',
          say: [['mika', "Take the train. Nobody suspects a person who's waiting for a train."]],
          drive: [['pip', "There's a gull here. It knows."], ['mika', 'Pip, stop phoning people from the crime.'], ['pip', "It's got a friend now."]] }] : []),
        { text: rail ? 'WALK OUT TO PIP ON THE SAND' : 'FIND PIP · ON FOOT', target: rail ? rail.beach : P.quay, radius: 14, onFoot: true, say: [['pip', "I can see you. I'm the one hugging a briefcase."]] },
      ],
      end: [['pip', "It's papers. What goes into the army base, and what doesn't come out."], ['mika', 'Ninety crates in. Sixty counted. Somebody up there is shopping.'], ['pip', "They're all signed by a Sergeant Vale. Nice handwriting. Worried, but nice."]],
    }),
    ...(rail ? [job('sea_1', 'ACT I: HIGH SEASON', "The Colonel's laundry is done at the seafront, in the best hotel on it. Go and look.", 9000, 'camp_3', {
      ring: [['mika', "One page in Pip's briefcase is a hotel bill. Forty thousand dollars. For towels."]],
      call: [['mika', 'The Meridian, on the front at the Sands. Army money goes in, clean money comes out.'], ['teddy', 'I know the hotel. I sold it. Twice, as it happens. Dress for the beach.']],
      steps: [
        { text: 'TAKE THE TRAIN TO HALSTEAD SANDS', target: rail.stairs, radius: 6, ride: 'sands', say: [['teddy', "Take the train. The front has no parking. I left that out of the brochure."]],
          drive: [['mika', 'Is anybody on that beach not a criminal?'], ['teddy', "There's a man who sells ice cream. I'd want to see his books."]] },
        { text: 'FIND TEDDY AT CAFE SOL · ON FOOT', target: rail.cafe, radius: 10, onFoot: true, near: [['teddy', "Over here! No, don't wave. Fine, wave. You look worse not waving."]] },
        { text: 'WATCH THE DOOR OF THE MERIDIAN', target: rail.meridian, radius: 13, onFoot: true, hold: 14,
          say: [['teddy', 'Sea view, neon by the metre, and a laundry that has never washed a sheet.'], ['teddy', "Stroll over to the Meridian. Look rich. No, richer. Oh dear. Look lost."]],
          near: [['pip', "Army boots, flowery shirt, big holdall. He's going down to the sand."]] },
        { text: "HE LEFT IT BY THE LIFEGUARD HUT · GET THERE FIRST", target: rail.hut, radius: 4, bag: true, onFoot: true, within: 45,
          say: [['pip', "He's put it down by the lifeguard's hut. Somebody else is coming to fetch it."], ['mika', "Then somebody else had better be slow. Run."]] },
      ],
      lost: [['mika', "It's gone. So is the tide, and so is my good mood. Again."]],
      end: [['pip', 'You did it! I clapped. People looked. I said it was for a gull.'], ['mika', "It's locked, and it's heavy. Bring it to the city. I know a woman with good hands."], ['teddy', 'Lovely spot, though. If we ever get rich, first floor, corner balcony.']],
    }),
    job('sea_2', 'ACT I: HAND LUGGAGE', "A locked holdall, a safecracker in the passenger seat, and somebody who wants it back.", 11000, 'sea_1', {
      ring: [['oda', 'Mika says you have a lock for me. I have put the broth on low. Come.']],
      call: [['oda', 'I will open it in the car. A moving car is private. A kitchen has ears.'], ['mika', 'She once opened a bank vault on a ferry. In a swell.']],
      steps: [
        { text: 'COLLECT MRS. ODA AT THE RAMEN ALLEY', target: P.alley, radius: 24, needCar: true, drive: [['mika', "Don't offer to help her. The last man who offered to help her walks with a stick."]] },
        { text: 'DRIVE HER TO THE QUAY · SMOOTHLY', target: P.quay, radius: 24, needCar: true, intact: 0.3,
          say: [['oda', 'Four wheels, four numbers. You keep the first four quiet.']],
          drive: [['oda', 'Seven. Good. Mind the kerb.'], ['oda', 'Two. In my day a lock had manners.'], ['oda', 'Nine. If you brake like that again I start charging you.']] },
        { text: "THERE IS A TRACKER IN IT · LOSE THEM · TEDDY'S STREET", target: P.teddys, radius: 24, needZeroHeat: true, heat: 3,
          say: [['oda', 'Open. Money, a ledger, and a small box with a red light. That is not mine.'], ['mika', "It's a tracker. Throw it at something that's moving. Then you move."]],
          drive: [['oda', 'I am seventy-one. I have not been chased since the spring. Faster.'], ['pip', 'I can see you from here. I can see them, too. There are more of them.']] },
      ],
      lost: [['oda', 'It has locked itself again. I like this lock. I do not like your driving.']],
      end: [['oda', 'You drive like a drawer falling downstairs. But we are here.'], ['pip', 'The ledger says towels, towels, towels. Then crates, thirty. They left it in!'], ['mika', 'So the Colonel robs the army and a hotel irons the money. Now I want the crates.']],
    })] : []),
    job('camp_4', 'ACT I: ON PAPER', 'Sergeant Vale signs for everything at the base. She would like to stop.', 14000, rail ? 'sea_2' : 'camp_3', {
      ring: [['vale', 'Sergeant Vale, Supply. You have my papers. I want them in the order I filed them.']],
      call: [['vale', 'Colonel Strake sells army stock. I sign for it. Guess which of us goes to prison.'], ['vale', "Meet me by the hospital. Come as you are. I'll write down something better."]],
      steps: [
        { text: 'MEET SGT. VALE BY KINGSWAY GENERAL', target: P.hospital, radius: 24, drive: [['mika', "A sergeant who wants to be robbed. It's a trap, or a bad divorce."]] },
        { text: 'VALE WAS FOLLOWED · HOLD KABUKICHO · THREE DOWN', target: P.kabukicho, radius: 36, needDowned: 3,
          say: [['vale', 'I was followed. Strake rents police by the hour. I file the receipts.'], ['vale', 'Hold them in Kabukicho. I shall walk away slowly, like an innocent person.']] },
        { text: 'LOSE THE POLICE · GO TO THE CAPSULE HOTEL', target: P.hotel, radius: 24, needZeroHeat: true,
          say: [['vale', "That was excessive. I'm putting it down as weather."]], drive: [['vale', "Thirty crates of cash and gold. They're not on any list. I write the lists."]] },
      ],
      lost: [['vale', "I've filed that attempt under 'training'."]],
      end: [['vale', "Nobody can report the theft of a thing that was never there. There's no form."], ['mika', "So we rob an army base and they can't say so. I could cry."]],
    }),
    /* ------------------------------------------------ ACT II: the base, and the betrayal */
    job('camp_5', 'ACT II: OPEN HOUSE', 'A look round the army base with a man who cannot stop selling it.', 7000, 'camp_4', {
      ring: [['teddy', 'Army base. Secure parking, one careful owner. Shall we view it?']],
      call: [['teddy', 'Drive up nicely. We are a young couple who want a perimeter.'], ['mika', "Nobody gets shot. It's a viewing."]],
      steps: [
        { text: 'WATCH THE BASE GATE', target: B.gate, radius: 30, hold: 9, drive: [['teddy', "I've sold worse. I sold a flat once that was mostly stairs."]],
          near: [['pip', "Two guards. One's asleep. No, both. No. That one's a bin."]] },
        { text: 'SEE WHAT THE TOWER SEES', target: B.tower, radius: 26, hold: 8, near: [['pip', "The man in the tower has a sandwich. I think that's a weakness."]] },
        { text: 'FIND THE WAY OUT · THE MOTOR POOL', target: B.motorpool, radius: 24, say: [['teddy', 'And round the back, ample parking. Trucks, tanks, room to grow.']] },
        { text: 'BACK TO THE ALLEY · BRING NOBODY', target: P.alley, radius: 24, needZeroHeat: true, hot: [['mika', "They've noticed the young couple. Come home."]],
          drive: [['mika', 'Gate, armoury, helipad. In and out while the kettle boils.'], ['teddy', "I'll bring the helicopter. I know a man. He owes me a helicopter."], ['mika', 'Who owes somebody a helicopter?'], ['teddy', 'Mika, I sold him an island. It was a tide.']] },
      ],
      lost: [['teddy', "We didn't get the house. There'll be others."]],
      end: [['mika', 'Sit down. Eat. Tell me about the doors.'], ['oda', 'What lock is on the armoury?'], ['pip', 'A big one.'], ['oda', 'The boy has a gift.'], ['vale', 'The Colonel asked who was at the fence. I logged you as birds.']],
    }),
    job('camp_6', 'ACT II: NOISE COMPLAINT', 'The base lends its patrols to the police when town gets loud. Be loud.', 10000, 'camp_5', {
      ring: [['vale', "There's a form that sends our patrols into town. Box one says 'disturbance'."], ['vale', 'You are box one.']],
      call: [['vale', 'If Kingsway is loud enough, Strake lends out his patrols. Then he has none.'], ['mika', "So you're bait. Professional bait. I'd put it on a card."]],
      steps: [
        { text: 'GO TO KINGSWAY PLAZA', target: P.plaza, radius: 26, drive: [['pip', "I've got a flask and a good view. I've also got hiccups. Sorry."]] },
        { text: 'KEEP THEM BUSY · STAY IN KINGSWAY', target: P.plaza, radius: 260, ring: 24, hold: 60, heat: 3, keepHeat: 3,
          say: [['mika', 'Now be a nuisance. Like Pip, but on purpose.']],
          drive: [['strake', "Colonel Strake here. I don't see a crime wave. I see unpaid overtime."], ['vale', "That's every patrol he has. I signed them out myself. Keep going."], ['pip', "Nine cars. Ten. Hic. That wasn't a car."]] },
        { text: 'THAT IS ENOUGH NOISE · LOSE THEM · CAPSULE HOTEL', target: P.hotel, radius: 24, needZeroHeat: true, say: [['mika', 'Enough. Go quiet. You were very annoying. Well done.']] },
      ],
      lost: [['vale', "Box two says 'disturbance resolved'. That was quick."]],
      end: [['teddy', "I'll have the helicopter on the pad at nine. You have my word."], ['mika', 'Who were you on the phone to, Teddy?'], ['teddy', "My mother. She's in the market."]],
    }),
    job('camp_7', 'ACT II: INVENTORY', 'The base. In at the gate, through the armoury, out by helicopter. Teddy is flying.', 18000, 'camp_6', {
      ring: [['mika', "It's tonight. Eat something first. Not at Teddy's, he only has olives."]],
      call: [['mika', 'Gate, armoury, helipad. Mrs. Oda does the lock over the phone.'], ['oda', "I'm seventy-one. I don't climb fences. I consult."]],
      steps: [
        { text: 'GET TO THE BASE GATE', target: B.gate, radius: 24,
          drive: [['pip', "I'm inside already. I climbed over. Was that not the plan?"], ['mika', 'Pip. Get behind something and stop talking.'], ['pip', "I'm behind a crate. It says FRAGILE. Same."]] },
        { text: 'INTO THE ARMOURY ON FOOT · HOLD WHILE MRS. ODA WORKS', target: B.armoury, radius: 14, onFoot: true, hold: 20, keepHeat: 2, say: [['vale', "The gate log says you're the laundry. Walk like laundry."]],
          near: [['oda', 'Put the phone against the door. Closer. Now left, and be ashamed of yourself.'], ['oda', "There. I did one of these at my sister's wedding. During."]] },
        { text: 'THE CRATES ARE MOVING · GET TO THE HELIPAD', target: B.helipad, radius: 24, heat: 3,
          say: [['mika', "That's the gold. Go. Teddy's on the pad."]], drive: [['pip', "Is it an invisible helicopter? Only, I'm looking at the pad."]] },
        { text: 'TEDDY SOLD YOU OUT · DISAPPEAR', target: P.hotel, radius: 26, needZeroHeat: true, heat: 4,
          say: [['teddy', 'Hello, all. Slight change. The Colonel made an offer above asking.'], ['mika', 'Teddy.'], ['teddy', "It isn't personal. He's a very motivated buyer."],
            ['pip', "There's a man here with a torch. He says hands. Whose hands? Oh."], ['mika', "They've got Pip. Drive. Just drive."]] },
      ],
      lost: [['mika', "You're alive. Good. We go again. I hate that place."]],
      end: [['strake', "Great effort, team. Lots to learn from. I'll keep the gold and the boy."], ['mika', "I told him he'd be fine. I said it like I knew."], ['oda', 'I made five bowls. I always make five bowls.']],
    }),
    /* ------------------------------------------------ ACT III: the reckoning */
    job('camp_8', 'ACT III: VISITING HOURS', 'Pip is at Kingsway Precinct until the army comes for him. Come first.', 15000, 'camp_7', {
      ring: [['vale', "The army wants a boy moved from Kingsway Precinct. I've misfiled the van."], ['vale', 'That buys you minutes. I counted them. There are not many.']],
      call: [['mika', "I don't have a plan. I'm telling you because I usually lie about that."], ['vale', 'Find me at the hospital. I have a release form. The signature is hopeful.']],
      steps: [
        { text: 'GET THE FORM FROM VALE · KINGSWAY GENERAL', target: P.hospital, radius: 24, drive: [['mika', "He'll be telling them everything. He'll be telling them about his feet."]] },
        { text: 'REACH THE PRECINCT BEFORE THE ARMY VAN', target: P.precinct, radius: 24, within: 120, say: [['vale', 'I told the van the bridge was up. It will notice in two minutes. Go.']] },
        { text: 'HOLD THE STREET · THREE DOWN · PIP IS COMING OUT', target: P.precinct, radius: 36, needDowned: 3,
          say: [['pip', "They've left a door open. Is that you, or is that a test?"]], near: [['mika', "It's us, Pip. Wait till it's quiet, then walk. Do not wave."]] },
        { text: 'DRIVE PIP HOME · LOSE THE POLICE', target: P.alley, radius: 24, needCar: true, needZeroHeat: true,
          say: [['pip', 'I waved. Sorry.']],
          drive: [['pip', 'I told them everything. After an hour they asked me to stop.'], ['mika', 'What did you give them?'], ['pip', "My nan's hip. The soup. They gave me Teddy's address, by accident."]] },
      ],
      lost: [['pip', "It's all right. They have biscuits. Come back when you can."]],
      end: [['oda', 'Five bowls, four of you. I can count too. Eat.'], ['teddy', "It's Teddy. Don't hang up. The Colonel never paid me. I feel mis-sold."],
        ['mika', "Your call, driver. Fetch him, or finish him. They're both on your phone."]],
    }),
    job('camp_9a', 'ACT III: SECOND VIEWING', 'YOUR CHOICE: bring Teddy in. He has a key to the back of the base. Closes CLOSING COSTS.', 5000, 'camp_8', {
      unless: 'camp_9b',
      ring: [['mika', 'Teddy. Fetch him, or finish him. Pick one off your phone.']],
      call: [['teddy', "I'm in the Old Quarter, behind a bin. It has lovely proportions."], ['mika', "I'm not talking to him. Tell him I'm not talking to him."]],
      steps: [
        { text: "FETCH TEDDY BEFORE STRAKE'S MEN DO", target: P.bins, radius: 24, needCar: true, drive: [['pip', "I'm glad it's this one. I'd have felt sick with the other one."]] },
        { text: 'GET TEDDY TO THE CAPSULE HOTEL · HE BRUISES', target: P.hotel, radius: 24, needCar: true, intact: 0.45, heat: 1,
          say: [['teddy', "Thank you. I'd shake your hand, but I've been in that bin."], ['teddy', 'I sold you for a flat with a balcony. There was no balcony.']],
          drive: [['teddy', 'The Colonel pays on completion. It turns out I was the completion.'], ['mika', 'Does he sound sorry?'], ['teddy', "So sorry I've stopped rounding up."]] },
      ],
      lost: [['teddy', "I'm back in the bin. No rush. It's growing on me."]],
      end: [['teddy', "I kept a key to the motor pool. I was going to sell it to you. It's free."], ['mika', 'Say that last word again. I want to watch it hurt.']],
    }),
    job('camp_9b', 'ACT III: CLOSING COSTS', 'YOUR CHOICE: empty his lockbox and hand him in. More money, no key. Closes SECOND VIEWING.', 22000, 'camp_8', {
      unless: 'camp_9a',
      call: [['mika', 'Good. He keeps a lockbox at Harbour Liquor. Everything he ever skimmed.'], ['oda', "I'd have given him ten years of dishes. But it's your car."]],
      steps: [
        { text: 'GO TO HARBOUR LIQUOR', target: P.liquor, radius: 26, drive: [['pip', "He taught me to tie a tie. I'm only saying. It isn't a vote."]] },
        { text: "EMPTY TEDDY'S LOCKBOX", target: P.liquor, radius: 26, rob: 307, take: 400 },
        { text: 'LOSE THE POLICE, THEN LEAVE HIS BOOKS AT THE PRECINCT', target: P.precinct, radius: 24, needZeroHeat: true,
          say: [['teddy', "That's my pension. That's eleven people's pensions."]],
          drive: [['mika', 'His books are in here. Every deal, priced and dated. With photographs.'], ['teddy', 'Driver. We had something. I gave you a pen.']] },
      ],
      lost: [['teddy', 'Shall we call that a sign? I would call it a sign.']],
      end: [['vale', 'Edward Marsh, arrested at 9:40. He tried to sell the officer the cell.'], ['mika', "That's that. No Teddy, no key. So we use the front door."]],
    }),
    job('camp_10', 'ACT III: RETURNS POLICY', "The gold is in the hangar, and so is Strake's ledger. Go back for both.", 40000, ['camp_9a', 'camp_9b'], {
      payouts: { camp_9b: 50000 },
      ring: [['mika', "We're going back to the base. I said it out loud and I still think so."]],
      call: [['mika', "Gold's in the hangar. So is Strake's ledger. Vale gets one, I get the other."],
        ['teddy', "Motor pool gate, my key, no queue. You'll adore the flow.", { if: 'camp_9a' }], ['vale', "The front gate, then. I've logged you as a surprise inspection.", { if: 'camp_9b' }]],
      steps: [
        { if: 'camp_9a', text: "IN THROUGH THE MOTOR POOL · TEDDY'S KEY", target: B.motorpool, radius: 24,
          drive: [['teddy', "I haven't told anyone we're coming. It feels strange. Is this integrity?"], ['mika', "It's silence. Try some."]] },
        { if: 'camp_9b', text: 'UP TO THE FRONT GATE', target: B.gate, radius: 24, drive: [['pip', "Teddy would've had a key. I'm not saying anything. That's just a fact."]] },
        { if: 'camp_9b', text: 'HOLD THE YARD WHILE VALE OPENS THE HANGAR', target: B.yard, radius: 30, hold: 25, heat: 3, keepHeat: 3,
          near: [['vale', 'The hangar needs two signatures. I am forging the second. Hold them off.'], ['strake', "An inspection? I love feedback. Shoot them."]] },
        { text: 'FIND THE LEDGER IN THE HANGAR · ON FOOT', target: B.hangar, radius: 16, onFoot: true, hold: 12, near: [['oda', "Is it a wall safe? Describe it. No. Describe it with respect."]] },
        { if: 'camp_9a', text: 'GET THE GOLD TO THE CHOP SHOP · LOSE THEM', target: P.yard, radius: 24, needZeroHeat: true, heat: 2,
          say: [['strake', "You're in my hangar. I'm not angry. I'm circling back."]], drive: [['pip', "I counted the crates twice. It wasn't nerves. I just liked it."]] },
        { if: 'camp_9b', text: 'GET THE GOLD TO THE CHOP SHOP · LOSE THE WHOLE ARMY', target: P.yard, radius: 24, needZeroHeat: true, heat: 4,
          say: [['strake', "You're in my hangar. I'm not angry. I'm circling back."]], drive: [['pip', "I counted the crates twice. It wasn't nerves. I just liked it."]] },
      ],
      lost: [['mika', 'All right. Third time. We must know somebody who works there by now.']],
      end: [['vale', 'The ledger is genuine. He billed the army for his own portrait. Twice.'], ['strake', "Let's take this offline. I know where you people eat."]],
    }),
    job('camp_11', 'ACT III: NINE STOOLS', 'Colonel Strake is coming to the ramen alley. He should have booked.', 75000, 'camp_10', {
      payouts: { camp_9b: 100000 },
      ring: [['oda', "There are soldiers reading my menu. They're not ordering. Tell Mika."]],
      call: [['mika', "Strake's coming here with everyone he can still pay. I have a plan."], ['mika', "A real one. I'm as surprised as you are."], ['oda', 'Nine stools, and he brings forty men. I hate a booking like that.']],
      steps: [
        { text: 'MEET THE CREW AT THE HOTEL', target: P.hotel, radius: 24,
          drive: [['teddy', "I told him the alley's a dead end. First lie I ever told for free.", { if: 'camp_9a' }], ['pip', 'Teddy rang from prison. He wants a cut. I said of what. He said, generally.', { if: 'camp_9b' }]] },
        { if: 'camp_9a', text: "STRAKE'S MEN ARE IN KABUKICHO · FOUR DOWN", target: P.kabukicho, radius: 36, needDowned: 4,
          near: [['strake', "Team, these people are a cost. Let's bring down costs."], ['mika', "That's my wall he's shooting. Well. It will be my wall."]] },
        { if: 'camp_9b', text: "STRAKE'S MEN ARE IN KABUKICHO · SIX DOWN", target: P.kabukicho, radius: 36, needDowned: 6,
          near: [['strake', "Team, these people are a cost. Let's bring down costs."], ['mika', 'Six of them. Teddy would have talked two of them into a mortgage.']] },
        { text: 'STRAKE IS RUNNING · CUT HIM OFF AT THE PLAZA', target: P.plaza, radius: 26, within: 100,
          say: [['strake', "I'm not retreating. I'm pivoting."], ['pip', "He's pivoting towards Kingsway Plaza! In a very small car!"]] },
        { text: 'IT IS OVER · LOSE THE LAST OF THEM', target: P.alley, radius: 24, needZeroHeat: true,
          say: [['vale', "Colonel, you're under arrest. It's all signed for. By you, for once."], ['strake', 'I would like to speak to whoever is above me.'], ['vale', 'That would be the portrait.']] },
        { text: 'TAKE A SEAT · ON FOOT', target: P.alley, radius: 14, onFoot: true, say: [['oda', 'Leave the car. Nobody eats my soup in a car.']] },
      ],
      lost: [['oda', "They're still here. One of them asked for ketchup. Hurry."]],
      end: [
        ['oda', 'Six bowls. Sit, Teddy. Not there. That one is for people I like.', { if: 'camp_9a' }], ['teddy', "Nine stools, wonderful light. I'd never sell it.", { if: 'camp_9a' }],
        ['oda', 'Five of you. I made six. Habit.', { if: 'camp_9b' }], ['pip', 'Teddy wrote. He says the cell has character. He asked how we all are.', { if: 'camp_9b' }],
        ['mika', "The deed's in my name. I thought I'd feel taller."],
        ['pip', "I'm happy. I know you don't say it. I'm only reporting it.", { if: 'camp_9a' }], ['mika', "One stool's empty. I'm not renting it out.", { if: 'camp_9b' }],
        ['mika', "You don't talk much, driver. It's the best thing about you. Eat."],
      ],
    }),
  ];
}

/** The jobs that open this one: none, or any of these. */
export const opensAfter = (def) => (def.after ? [].concat(def.after) : []);
const LINES = ['say', 'hot', 'drive', 'near'];

/** One job as this player gets it: `done` (a Set of ids) picks the steps, the lines and the money. */
export function resolve(def, done) {
  const extra = CREW_LINES[def.id];
  if (!def.campaign && !extra) return def;
  const ok = (o) => !o || ((!o.if || done.has(o.if)) && (!o.not || !done.has(o.not)));
  const pick = (lines) => lines?.filter((l) => ok(l[2]));
  const steps = def.steps.map((s, i) => ({ ...s, ...extra?.steps?.[i] })).filter(ok).map((s) => { for (const k of LINES) if (s[k]) s[k] = pick(s[k]); return s; });
  const paid = Object.entries(def.payouts ?? {}).find(([id]) => done.has(id));
  const src = { ...def, ...(extra && { call: extra.call, end: extra.end }) };
  return { ...src, steps, payout: paid ? paid[1] : def.payout, call: pick(src.call), end: pick(src.end), lost: pick(src.lost) };
}
