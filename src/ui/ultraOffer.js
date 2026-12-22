/* ULTRA 4K cannot hold a playable rate here: say so, and offer High. The
   picture is never made smaller behind the player's back. Two real buttons,
   and the way through the menu in words, because the pointer is usually
   locked to the game when this comes up. */
export function ultraOffer({ fps, onHigh, onKeep = () => {} }) {
  const box = document.createElement('div');
  box.id = 'ultra-offer';
  box.setAttribute('role', 'alert');
  box.style.cssText = 'position:fixed;left:50%;top:72px;transform:translateX(-50%);z-index:60;max-width:min(420px,92vw);padding:14px 16px;border-radius:10px;background:rgba(12,14,20,.92);color:#fff;font:500 14px/1.45 system-ui,sans-serif;pointer-events:auto;box-shadow:0 8px 30px rgba(0,0,0,.45)';
  const line = document.createElement('div');
  line.textContent = `ULTRA 4K runs at about ${Math.round(fps)} frames a second on this computer. High looks close and runs smoother.`;
  const how = document.createElement('div');
  how.style.cssText = 'opacity:.7;font-size:12px;margin:4px 0 10px';
  how.textContent = 'Press Esc to use the mouse, or change it later: Esc, Quality.';
  box.append(line, how);
  const close = () => { clearTimeout(gone); box.remove(); };
  const button = (text, strong, fn) => {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = text;
    b.style.cssText = `margin-right:8px;padding:8px 14px;border:0;border-radius:7px;font:600 13px system-ui,sans-serif;cursor:pointer;${strong ? 'background:#ffd166;color:#111' : 'background:rgba(255,255,255,.14);color:#fff'}`;
    for (const ev of ['pointerdown', 'click']) b.addEventListener(ev, (e) => e.stopPropagation());
    b.addEventListener('click', () => { close(); fn(); });
    box.append(b);
  };
  button('Switch to High', true, onHigh);
  button('Keep Ultra', false, onKeep);
  const gone = setTimeout(close, 25000);
  document.body.append(box);
  return { close };
}
