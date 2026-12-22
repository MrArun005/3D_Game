import * as THREE from 'three';

let _livery = null;
/** The cruiser's flank: POLICE on a white band, drawn once. */
export function liveryTexture() {
  if (_livery) return _livery;
  const W = 512, H = 128;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');
  g.clearRect(0, 0, W, H);

  // the white flank band the lettering sits on
  g.fillStyle = 'rgba(238,241,246,0.97)';
  g.fillRect(0, 26, W, 76);
  g.fillStyle = 'rgba(47,109,255,0.92)';
  g.fillRect(0, 26, W, 7);
  g.fillStyle = 'rgba(255,42,28,0.9)';
  g.fillRect(0, 95, W, 7);

  g.fillStyle = '#12203c';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = '700 40px ui-sans-serif,system-ui,sans-serif';
  g.fillText('KARNATAKA', W / 2, 55);
  g.font = '700 30px ui-sans-serif,system-ui,sans-serif';
  g.letterSpacing = '6px';
  g.fillText('POLICE', W / 2, 86);

  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  _livery = t;
  return t;
}
