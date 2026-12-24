import { saves } from '../core/saves.js';
import { dress, STREET_START, STYLE_KEY, DEFAULT_STYLE } from '../game/streetStyle.js';

export function wardrobe(foot) {
  const dialog = document.createElement('dialog');
  dialog.id = 'wardrobe';
  const looks = ['Track jacket', 'City jacket', 'Classic tee', 'Street casual', 'Tailored suit', 'Smart casual'];
  const labels = { jacket: 'Top', trim: 'Accent', pants: 'Trousers', shoes: 'Shoes', hair: 'Hair', skin: 'Skin' };
  dialog.innerHTML = `<small>HALSTEAD BAY &nbsp; / &nbsp; DRIVER</small><h2>Your look</h2>
    <label>Outfit<select>${looks.map((name,i)=>`<option value="${i}">${name}</option>`).join('')}</select></label>
    <section>${Object.entries(labels).map(([key,name])=>`<label>${name}<input type="color" name="${key}"></label>`).join('')}</section>
    <label>Sunglasses<input type="checkbox" name="shades"></label>
    <label>Turn<input aria-label="Turn" type="range" min="-180" max="180" value="0"></label>
    <footer><button data-reset>Reset</button><button data-save>Save look</button></footer>
    <p>Esc to cancel &nbsp; · &nbsp; K to edit on foot</p>`;
  document.body.append(dialog);
  const actor = foot.character;
  const select = dialog.querySelector('select'), turn = dialog.querySelector('[type=range]');
  const colors = [...dialog.querySelectorAll('[type=color]')];
  const shades = dialog.querySelector('[name=shades]');
  shades.onchange = () => {
    actor.style.shades = shades.checked;
    dress(actor.root, actor.style);
  };
  let original, oldIndex;
  const apply = style => {
    actor.style = { ...style };
    select.value = String(style.body);
    shades.checked = style.shades;
    for (const input of colors) {
      input.value = style[input.name];
      const absent = input.name === 'shoes' && [2,4,5].includes(style.body)
        || input.name === 'trim' && [2,3].includes(style.body);
      input.parentElement.style.display = absent ? 'none' : '';
    }
    actor.swap(STREET_START + style.body);
    dress(actor.root, style);
  };
  const cancel = () => {
    actor.style = original;
    actor.swap(oldIndex);
    dress(actor.root, original);
    dialog.close();
  };
  dialog.oncancel = e => { e.preventDefault(); cancel(); };
  dialog.addEventListener('keydown', e => {
    e.stopPropagation();
    if (e.code === 'KeyK') cancel();
  });
  dialog.addEventListener('close', () => { foot.camSnap = true; });
  select.onchange = () => apply({ ...actor.style, body: Number(select.value) });
  for (const input of colors) input.oninput = () => {
    actor.style[input.name] = input.value;
    dress(actor.root, actor.style);
  };
  dialog.querySelector('[data-reset]').onclick = () => apply(DEFAULT_STYLE);
  dialog.querySelector('[data-save]').onclick = () => {
    if (!actor.ready || actor.index < STREET_START) return;
    try { saves.setItem(STYLE_KEY, JSON.stringify(actor.style)); } catch { /* session only */ }
    dialog.close();
  };
  return {
    get open() { return dialog.open; },
    show() {
      if (dialog.open || !foot.active) return;
      if (document.pointerLockElement) document.exitPointerLock();
      original = { ...actor.style };
      oldIndex = actor.index;
      turn.value = '0';
      dialog.showModal();
      apply(original);
    },
    preview(camera) {
      if (!dialog.open) return;
      if (!foot.active) { cancel(); return; }
      const angle = foot.yaw + Number(turn.value) * Math.PI / 180;
      const r = camera.aspect < 1 ? 3.3 : 2.35;
      camera.position.set(foot.x + r * Math.cos(angle), foot.y + 1.22, foot.z - r * Math.sin(angle));
      camera.lookAt(foot.x, foot.y + 0.97, foot.z);
      const save = dialog.querySelector('[data-save]');
      save.disabled = !actor.ready;
      const label = actor.ready ? 'Save look' : 'Loading…';
      if (save.textContent !== label) save.textContent = label;
    },
  };
}
