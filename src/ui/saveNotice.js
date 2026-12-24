/**
 * One line at the top when what you do is not being kept, or when there is a
 * choice to make (core/saves.js). It stays for as long as it is true: OK folds it
 * into a small mark that opens it again. Blocked storage folds by itself 15 s into play.
 * `mouse(true)` while there is something to choose: the game lets go of the pointer (main.js).
 */
export const NOTICES = {
  blocked: { text: 'THIS BROWSER BLOCKS STORAGE · YOUR PROGRESS LASTS UNTIL YOU CLOSE THE GAME', folds: true },
  full: { text: 'NO STORAGE LEFT IN THIS BROWSER · YOUR PROGRESS IS NOT BEING SAVED' },
  elsewhere: { text: 'ANOTHER TAB HAS THE SAVE NOW · THIS ONE NO LONGER SAVES · ONLY ONE OF THE TWO CAN STAY', choices: ({ here, there }) => [[`PLAY HERE WITH THE OTHER TAB'S PROGRESS: ${there}`, 'drop'], [`PLAY HERE WITH THIS TAB'S PROGRESS: ${here}`, 'keep']] },
  newer: { text: 'YOUR SAVE IS FROM A NEWER VERSION OF THE GAME · NOTHING IS SAVED NOW', choices: () => [['LOAD AGAIN', 'reload']] },
  unread: { text: 'YOUR SAVE COULD NOT BE READ WHEN THE GAME STARTED · IT IS SAFE, BUT NOTHING YOU DO NOW IS SAVED', choices: () => [['LOAD AGAIN', 'reload']] },
  older: { text: 'YOU ALSO PLAYED AN OLDER VERSION OF THE GAME SINCE · WHICH PROGRESS SHOULD STAY?', choices: ({ here, there }) => [[`THIS ONE: ${here}`, 'mine'], [`THE OLDER VERSION'S: ${there}`, 'older']], must: true },
  restored: { text: 'YOUR SAVE WAS DAMAGED · THE LAST GOOD COPY IS BACK', once: true },
  mended: { text: 'PART OF YOUR SAVE WAS DAMAGED · THE LAST GOOD COPY OF THAT PART IS BACK, OR ITS START VALUE', once: true },
};
export const MARK = 'NOT SAVING', NO_ROOM = 'THAT WAS NOT DONE: THIS BROWSER HAS NO ROOM TO KEEP BOTH GAMES, AND NONE IS THROWN AWAY · MAKE ROOM, THEN PRESS AGAIN';

export function saveNotice(saves, doc = document, reload = () => location.reload(), mouse = () => {}) {
  let box = null, line = null, timer = 0, tick = 0, said = false, asks = false;
  const free = (on) => { if (on !== asks) mouse(asks = on); };
  const close = () => { clearTimeout(timer); clearInterval(tick); box?.remove(); box = null; };
  const later = (fn) => { timer = setTimeout(function wait() { timer = doc.querySelector('#boot, #hud:not(.gone)') ? setTimeout(wait, 1000) : setTimeout(fn, 15000); }); };      // counted from when you start to play
  const make = (css) => { close(); box = doc.createElement('div'); box.id = 'savenotice'; box.setAttribute('role', 'status'); box.style.cssText = 'position:fixed;z-index:112;box-sizing:border-box;width:max-content;top:max(10px,env(safe-area-inset-top));left:50%;transform:translateX(-50%);max-width:min(92vw,640px);background:rgba(12,14,22,.92);color:#fff;border-left:3px solid #f5a740;font:600 12px/1.35 system-ui,sans-serif;letter-spacing:.03em;' + css; };
  const button = (label, fn, css = 'border:1px solid rgba(255,255,255,.5)') => { const b = doc.createElement('button'); b.type = 'button'; b.textContent = label; b.style.cssText = 'min-height:32px;padding:4px 10px;background:none;color:inherit;font:inherit;text-align:left;cursor:pointer;' + css; b.addEventListener('click', (e) => { e.stopPropagation(); fn(); }); box.append(b); return b; };
  const again = () => { close(); reload(); }, refused = () => { line.textContent = NO_ROOM; };
  const act = { reload, drop: () => (saves.dropHere() ? again() : refused()), keep: () => { if (!saves.takeHere() && saves.state === 'elsewhere') refused(); }, mine: () => { if (saves.chooseOlder(false)) next(); else if (saves.older) refused(); }, older: () => { if (saves.chooseOlder(true)) again(); else if (saves.older) refused(); } };
  const fold = (kind) => { make('padding:0'); button(MARK, () => show(kind), 'border:0'); doc.body.append(box); free(false); };
  const show = (kind) => {
    const n = NOTICES[kind]; make('display:flex;flex-wrap:wrap;gap:8px 12px;align-items:center;padding:9px 12px');
    line = doc.createElement('span'); line.textContent = n.text; box.append(line);
    const choices = () => n.choices?.(saves.sides()) ?? [], made = choices().map(([label, does]) => button(label, act[does]));
    if (made.length > 1) tick = setInterval(() => choices().forEach(([label], i) => { made[i].textContent = label; }), 1000);      // you go on earning
    const done = n.once ? close : () => fold(kind); if (n.once || n.folds) later(done);
    if (!n.must) button('OK', done); doc.body.append(box); free(made.length > 1);
  };
  /* all is well: is there something to choose, or to tell once? */
  const next = () => { if (saves.older) return show('older'); close(); free(false); if (said) return; said = true; if (saves.restored) show('restored'); else if (saves.lost.length) show('mended'); };
  saves.watch((state) => (NOTICES[state] ? show(state) : next()));
}
