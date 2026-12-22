/** One line of what somebody near you just said, low on the screen (2026-12-22). Text only: no layout is read, and nothing exists until the first line. */
let box = null, timer = 0;
export function caption(who, line, seconds = 2.6) {
  if (typeof document === 'undefined') return;
  if (!box) { box = document.createElement('div'); box.id = 'caption'; box.setAttribute('role', 'status'); box.append(document.createElement('b'), document.createElement('span')); document.body.append(box); }
  box.firstChild.textContent = who; box.lastChild.textContent = line; box.classList.add('on');
  clearTimeout(timer); timer = setTimeout(() => box.classList.remove('on'), seconds * 1000);
}
