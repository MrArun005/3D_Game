/**
 * One line at the top when what you do is not being kept (core/saves.js). The
 * tab that lost the save, and a save from a later version, keep it up with a
 * button that loads the page again; blocked or full storage is said until 15 s into play.
 */
export const NOTICES = {
  blocked: { text: 'THIS BROWSER BLOCKS STORAGE · YOUR PROGRESS LASTS UNTIL YOU CLOSE THE GAME' },
  full: { text: 'NO STORAGE LEFT IN THIS BROWSER · YOUR PROGRESS IS NOT BEING SAVED' },
  elsewhere: { text: 'THE GAME IS OPEN IN A NEWER TAB · THIS ONE NO LONGER SAVES', button: 'PLAY HERE INSTEAD' },
  newer: { text: 'YOUR SAVE IS FROM A NEWER VERSION OF THE GAME · NOTHING IS SAVED NOW', button: 'LOAD AGAIN' },
  restored: { text: 'YOUR SAVE WAS DAMAGED · THE LAST GOOD COPY IS BACK' },
};

export function saveNotice(saves, doc = document) {
  let box = null, timer = 0;
  const close = () => { clearTimeout(timer); box?.remove(); box = null; };
  const show = (kind) => {
    close(); const n = NOTICES[kind]; if (!n) return;
    box = doc.createElement('div'); box.id = 'savenotice'; box.setAttribute('role', 'status');
    box.style.cssText = 'position:fixed;z-index:112;box-sizing:border-box;width:max-content;top:max(10px,env(safe-area-inset-top));left:50%;transform:translateX(-50%);max-width:min(92vw,640px);display:flex;gap:12px;align-items:center;padding:9px 12px;background:rgba(12,14,22,.92);color:#fff;border-left:3px solid #f5a740;font:600 12px/1.35 system-ui,sans-serif;letter-spacing:.03em';
    const button = (label, fn) => { const b = doc.createElement('button'); b.type = 'button'; b.textContent = label; b.style.cssText = 'flex:none;min-height:32px;padding:0 10px;border:1px solid rgba(255,255,255,.5);background:none;color:inherit;font:inherit;cursor:pointer'; b.addEventListener('click', (e) => { e.stopPropagation(); fn(); }); box.append(b); };
    const p = doc.createElement('span'); p.textContent = n.text; box.append(p);
    if (n.button) button(n.button, () => location.reload()); else timer = setTimeout(function wait() { timer = doc.querySelector('#boot, #hud:not(.gone)') ? setTimeout(wait, 1000) : setTimeout(close, 15000); });      // counted from when you start to play
    button('OK', close); doc.body.append(box);
  };
  saves.watch(show);
  if (saves.keeps && saves.restored) show('restored');
}
