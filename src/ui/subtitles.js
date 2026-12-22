import { CAST } from '../game/campaign.js';

/* The subtitle: who is speaking and what they say, over the bottom middle of
   the screen. DOM only, written when the line changes. Where it may stand is in
   style.css (#subtitle): between the map and the dials, above the prompt bar;
   on a phone between the stick and the pedals. */
const HANDSET = '<svg viewBox="0 0 24 24" width="12" height="12" aria-hidden="true"><path fill="currentColor" d="M5 3h4l2 5-2.500 1.500a12 12 0 0 0 6 6L16 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 5a2 2 0 0 1 2-2z"/></svg>';

export function createSubtitles(root = document.body) {
  const el = document.createElement('div');
  el.id = 'subtitle';
  el.innerHTML = `<b><i>${HANDSET}</i><span></span></b><p></p>`;
  root.appendChild(el);
  const name = el.querySelector('span'), text = el.querySelector('p');
  /** @param {{who:string,text:string,phone?:boolean}|null} line */
  return (line) => {
    el.classList.toggle('show', !!line);
    if (!line) return;                                   // the words stay while it fades
    const c = CAST[line.who];
    name.textContent = c.name; el.style.setProperty('--who', c.colour); text.textContent = line.text;
    el.classList.toggle('call', !!line.phone);
  };
}
