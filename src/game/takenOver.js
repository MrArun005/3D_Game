/**
 * Another tab of the game was used and closed, and core/saves.js has taken over
 * what only that tab changed. The running game read those values when it
 * started and writes them again as it goes (the weapons every 5 s), so whoever
 * holds one reads it again here. `g` is what main.js has of it; a part that is not there yet
 * reads the save when it is made. Difficulty, handling and the map are read at the next start.
 */
import { saves } from '../core/saves.js';
import { Settings } from './settings.js';
import { Coach } from './coach.js';
import { readStyle, dress, STREET_START } from './streetStyle.js';

const json = (key) => { try { return JSON.parse(saves.getItem(key) ?? 'null'); } catch { return null; } };
const HOLDERS = {
  'hb.arsenal': (g) => g.arsenal?.(json('hb.arsenal')),
  'hb.settings': (g) => { if (g.settings) { Object.assign(g.settings, new Settings()); g.settled?.(); } },
  'hb.muted': (g) => g.mute?.(saves.getItem('hb.muted') === '1'),
  'hb.buzz': (g) => { if (g.buzz) g.buzz.on = saves.getItem('hb.buzz') !== '0'; },
  'hb.coach': (g) => { if (g.coach) { const { used, seen } = new Coach(); Object.assign(g.coach, { used, seen }); } },
  'hb.memo': (g) => { if (g.story) g.story.improv.memo = json('hb.memo'); },
  'hb.first': (g) => { if (g.story) g.story.place = json('hb.first') ?? {}; },
  'hb.look': (g) => g.garage?.redress(),
  'hb.quality': (g) => g.quality?.(saves.getItem('hb.quality')),
  'hb.street.v1': (g) => { const c = g.character; if (!c) return; c.style = readStyle(); c.swap(STREET_START + c.style.body); if (c.human) c.become(c.human); else dress(c.root, c.style); },
};
export function takenOver(keys, g) { for (const k of keys) HOLDERS[k]?.(g); }
