/* Names, sizes and what the cabin is cut to, in metres from the front bumper
   back, for every body bodies.js draws. Only this table is in the boot bundle;
   a player's car is built the first time it is chosen (sedans.js builtKit).

   `classics` are cars of the garage. `street` are the shapes the traffic is
   made of: take one and it is built for you to the same standard. */
export const classics = {
  'riva-6': { name: 'RIVA SIX', color: 0xb4100a, trim: 0x8c5a3a, plate: 'RV  620', length: 4.64, half: 0.955, roof: 1.27,
    front: 0.96, rear: 3.68, tyre: [0.345, 0.35], tread: [0.118, 0.134], track: 1.63, metal: 0.5, rough: 0.3, coat: 1, wheel: 'seven', low: 0.09,
    fit: { cowl: [1.72, 0.945], head: [2.36, 1.215], roof: 1.26, half: 0.7, belt: 0.93, back: 3.3 } },
  'bracken': { name: 'BRACKEN 4X4', color: 0x59633f, trim: 0x6b6247, plate: 'BK  407', length: 4.3, half: 0.9, roof: 1.86,
    front: 0.82, rear: 3.36, tyre: [0.39, 0.39], tread: [0.115, 0.115], track: 1.54, metal: 0.12, rough: 0.46, coat: 0.35, wheel: 'steel',
    fit: { cowl: [1.5, 1.15], head: [1.86, 1.74], roof: 1.8, half: 0.68, belt: 1.16, back: 3.1, floor: 0.66 } },
  'drayman': { name: 'DRAYMAN HD', color: 0x9c3b22, trim: 0x54483c, plate: 'DM  550', length: 5.2, half: 0.94, roof: 1.8,
    front: 1.0, rear: 4.12, tyre: [0.385, 0.385], tread: [0.125, 0.125], track: 1.6, metal: 0.55, rough: 0.24, coat: 1, wheel: 'six',
    fit: { cowl: [1.68, 1.2], head: [2.24, 1.72], roof: 1.78, half: 0.72, belt: 1.17, back: 2.95, floor: 0.66 } },
  'morrow-v8': { name: 'MORROW V8', color: 0x1f5c43, trim: 0x8b6a45, plate: 'MW  390', length: 4.76, half: 0.92, roof: 1.31,
    front: 0.94, rear: 3.72, tyre: [0.345, 0.36], tread: [0.112, 0.128], track: 1.56, metal: 0.6, rough: 0.2, coat: 1, wheel: 'five',
    fit: { cowl: [1.95, 0.965], head: [2.52, 1.255], roof: 1.3, half: 0.7, belt: 0.95, back: 3.45 } },
  /* The five the garage began with, drawn anew (2026-12-24; Arun: "make great cars"). */
  'kestrel-r': { name: 'KESTREL R', color: 0xffaa16, trim: 0x33363d, plate: 'KR  810', length: 4.52, half: 0.985, roof: 1.145,
    front: 0.96, rear: 3.62, tyre: [0.345, 0.36], tread: [0.122, 0.145], track: 1.68, metal: 0.45, rough: 0.2, coat: 1, wheel: 'seven', low: 0.14,
    fit: { cowl: [1.4, 0.85], head: [2.02, 1.09], roof: 1.135, half: 0.68, belt: 0.86, back: 2.95, floor: 0.26 } },
  'lumen-t': { name: 'LUMEN TOURING', color: 0x8fd6cf, trim: 0xe6d7bd, plate: 'LT  420', length: 4.7, half: 0.92, roof: 1.36, open: true,
    front: 0.94, rear: 3.66, tyre: [0.345, 0.345], tread: [0.112, 0.118], track: 1.56, metal: 0.2, rough: 0.18, coat: 1, wheel: 'five', low: 0.06,
    fit: { cowl: [1.8, 0.925], head: [2.3, 1.335], roof: 1.36, half: 0.64, belt: 0.92, back: 3.3, open: true } },
};
export const street = {
  'h-saloon': { name: 'HALE SALOON', color: 0x6d7a86, trim: 0x3c3f45, plate: 'HL  214', length: 4.62, half: 0.88, roof: 1.44,
    front: 0.9, rear: 3.62, tyre: [0.33, 0.33], tread: [0.104, 0.104], track: 1.5, metal: 0.6, rough: 0.26, coat: 1, wheel: 'ten',
    fit: { cowl: [1.45, 1.02], head: [2.05, 1.38], roof: 1.43, half: 0.68, belt: 0.99, back: 3.3 } },
  'h-hatch': { name: 'PIP HATCH', color: 0x3f6f9a, trim: 0x33363c, plate: 'PP  108', length: 3.98, half: 0.85, roof: 1.48,
    front: 0.78, rear: 3.3, tyre: [0.31, 0.31], tread: [0.098, 0.098], track: 1.46, metal: 0.5, rough: 0.27, coat: 1, wheel: 'five',
    fit: { cowl: [1.2, 1.03], head: [1.8, 1.41], roof: 1.46, half: 0.66, belt: 1.0, back: 3.0 } },
  'h-estate': { name: 'HALE ESTATE', color: 0x7c8a7a, trim: 0x4a453c, plate: 'HE  331', length: 4.78, half: 0.88, roof: 1.5,
    front: 0.9, rear: 3.68, tyre: [0.33, 0.33], tread: [0.104, 0.104], track: 1.5, metal: 0.6, rough: 0.26, coat: 1, wheel: 'ten',
    fit: { cowl: [1.45, 1.02], head: [2.05, 1.4], roof: 1.47, half: 0.68, belt: 0.99, back: 3.3 } },
  'h-suv': { name: 'TARN SUV', color: 0x4b5157, trim: 0x54483c, plate: 'TN  620', length: 4.7, half: 0.93, roof: 1.78,
    front: 0.92, rear: 3.72, tyre: [0.375, 0.375], tread: [0.118, 0.118], track: 1.58, metal: 0.6, rough: 0.26, coat: 1, wheel: 'six',
    fit: { cowl: [1.42, 1.22], head: [1.98, 1.68], roof: 1.75, half: 0.72, belt: 1.19, back: 3.3, floor: 0.6 } },
  'h-van': { name: 'PORTER VAN', color: 0xd4d6d4, trim: 0x3c3f45, plate: 'PV  777', length: 4.95, half: 0.95, roof: 2.08,
    front: 0.9, rear: 3.9, tyre: [0.345, 0.345], tread: [0.112, 0.112], track: 1.62, metal: 0.25, rough: 0.32, coat: 0.8, wheel: 'steel',
    fit: { cowl: [1.02, 1.24], head: [1.62, 1.86], roof: 2.02, half: 0.76, belt: 1.2, back: 2.6, floor: 0.66 } },
};
Object.assign(street, {   // a saloon in working clothes: a sign on the roof, or a light bar and a livery
  'h-taxi': { ...street['h-saloon'], name: 'HALE TAXI', color: 0xc08a12, plate: 'TX  118', metal: 0.2, shape: 'h-saloon', dress: 'taxi' },
  'h-police': { ...street['h-saloon'], name: 'HALE CRUISER', color: 0x0d1526, plate: 'PD  020', metal: 0.35, shape: 'h-saloon', dress: 'police' },
});
Object.assign(classics, {
  'alpine-rs': { ...street['h-saloon'], name: 'AERON RS', color: 0x126eda, trim: 0x2b3d58, plate: 'RS  630', half: 0.91, tyre: [0.34, 0.345], tread: [0.118, 0.13], track: 1.58, metal: 0.55, rough: 0.2, wheel: 'seven' },
  'alpine-s': { ...street['h-estate'], name: 'AERON S8', color: 0x49706b, trim: 0x8a6f52, plate: 'S8  850', half: 0.91, tyre: [0.345, 0.345], tread: [0.118, 0.126], track: 1.58, metal: 0.65, rough: 0.2, wheel: 'five' },
  'vela-gt': { ...street['h-hatch'], name: 'VELA GT', color: 0xe42726, trim: 0x5a2022, plate: 'GT  160', half: 0.88, tyre: [0.325, 0.325], tread: [0.114, 0.114], track: 1.54, metal: 0.4, rough: 0.2, wheel: 'seven' },
});
/** Any body bodies.js draws, by id. */
export const drawn = { ...classics, ...street };
