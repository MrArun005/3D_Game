import { saves } from '../core/saves.js';
import { REPAIR, PHONE_CARS } from '../game/garage.js';
import { dropFacingIn, holdInside } from '../world/playArea.js';

/* 28 px off the bottom where there is room, centred in what is left on a low
   window (from 636 px down), and never off the top: the height gives way too. */
const OPEN_BOTTOM = 'clamp(8px, calc(50dvh - 290px), 28px)';
const TOUCHED = () => document.body?.classList?.contains('touch') ?? false;

export class Phone {
  constructor(storyManager, garage, hero, traffic, dispatchService = null, car = null, reputation = null, intel = null, navigation = null) {
    this.story = storyManager;
    this.garage = garage;
    this.hero = hero;
    this.traffic = traffic;
    this.dispatch = dispatchService;
    this.car = car;
    this.reputation = reputation;
    this.intel = intel;
    this.navigation = navigation;

    this.open = false;
    this.tab = 'missions'; // 'missions' | 'garage' | 'contacts' | 'intel'
    this.#build();
  }

  #build() {
    const el = document.createElement('div');
    el.id = 'gta-phone';
    el.style.cssText = `
      position: fixed;
      right: 28px;
      bottom: -640px;
      width: 320px;
      height: min(580px, calc(100dvh - 16px));
      background: rgba(15, 18, 26, 0.94);
      backdrop-filter: blur(14px);
      border: 2px solid rgba(130, 160, 210, 0.35);
      border-radius: 36px;
      box-shadow: 0 16px 48px rgba(0, 0, 0, 0.85);
      z-index: 100;
      color: #fff;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      transition: bottom 0.36s cubic-bezier(0.18, 0.89, 0.32, 1.28);
      display: flex;
      flex-direction: column;
      overflow: hidden;
      user-select: none;
    `;

    // Phone Top Speaker / Camera notch
    const notch = document.createElement('div');
    notch.style.cssText = `
      width: 120px; height: 16px; background: #000; border-radius: 0 0 12px 12px;
      margin: 0 auto 6px auto; display: flex; align-items: center; justify-content: center;
    `;
    const speaker = document.createElement('div');
    speaker.style.cssText = 'width: 44px; height: 4px; background: #333; border-radius: 2px;';
    notch.appendChild(speaker);
    el.appendChild(notch);

    // Header bar
    const header = document.createElement('div');
    header.style.cssText = 'display:flex; justify-content:space-between; align-items:center; padding: 4px 18px 10px 18px; border-bottom: 1px solid rgba(255,255,255,0.08);';
    header.innerHTML = `
      <div style="font-weight: 700; font-size: 13px; color: #5bc0be;">TIDELINE OS</div>
      <div id="phone-cash" style="font-weight: 800; font-size: 15px; color: #2ecc71; margin-left:auto;">$${this.garage.cash.toLocaleString()}</div>
      <button id="phone-close" type="button" aria-label="Close phone" style="min-width:${TOUCHED() ? '92px; height:44px' : '34px; height:30px'}; margin-left:12px; border:1px solid rgba(255,255,255,0.3); border-radius:10px; background:rgba(255,255,255,0.1); color:#fff; font-weight:800; font-size:12px; cursor:pointer;">${TOUCHED() ? 'CLOSE ✕' : '✕'}</button>
    `;
    header.querySelector('#phone-close').onclick = () => this.toggle(false);
    el.appendChild(header);

    // App Navigation Tabs
    const nav = document.createElement('div');
    nav.style.cssText = 'display:flex; background:rgba(0,0,0,0.35); border-bottom:1px solid rgba(255,255,255,0.06);';
    nav.innerHTML = `
      <button id="tab-missions" data-pad-default style="flex:1; padding:10px 4px; border:none; background:transparent; color:#fff; font-weight:700; font-size:10px; cursor:pointer; border-bottom: 2px solid #3498db;">HEISTS</button>
      <button id="tab-garage" style="flex:1; padding:10px 4px; border:none; background:transparent; color:#888; font-weight:700; font-size:10px; cursor:pointer;">TUNING</button>
      <button id="tab-contacts" style="flex:1; padding:10px 4px; border:none; background:transparent; color:#888; font-weight:700; font-size:10px; cursor:pointer;">SERVICES</button>
      <button id="tab-intel" style="flex:1; padding:10px 4px; border:none; background:transparent; color:#888; font-weight:700; font-size:10px; cursor:pointer;">INTEL</button>
    `;
    el.appendChild(nav);

    // Body content area
    const content = document.createElement('div');
    content.id = 'phone-content';
    content.style.cssText = 'flex:1; overflow-y:auto; padding: 12px; display: flex; flex-direction: column; gap: 8px;';
    el.appendChild(content);

    // Bottom Close prompt
    const footer = document.createElement('div');
    footer.style.cssText = 'padding: 8px; text-align: center; font-size: 11px; color: #777; background: rgba(0,0,0,0.4);';
    footer.textContent = TOUCHED() ? 'TAP CLOSE ✕ TO GO BACK TO THE GAME' : 'PRESS M TO CLOSE PHONE · PAD: ✕ SELECT · ○ CLOSE';
    el.appendChild(footer);

    document.body.appendChild(el);
    this.el = el;
    this.content = content;

    // Hook tab clicks
    nav.querySelector('#tab-missions').onclick = () => this.#switchTab('missions');
    nav.querySelector('#tab-garage').onclick = () => this.#switchTab('garage');
    nav.querySelector('#tab-contacts').onclick = () => this.#switchTab('contacts');
    nav.querySelector('#tab-intel').onclick = () => this.#switchTab('intel');

    // On-screen toggle trigger button
    const trigger = document.createElement('button');
    trigger.id = 'phone-btn';
    trigger.style.cssText = `
      position: fixed; right: 28px; bottom: 24px; z-index: 90;
      padding: 10px 18px; background: linear-gradient(135deg, #2980b9, #2c3e50);
      color: #fff; border: 1px solid rgba(255,255,255,0.3); border-radius: 20px;
      font-weight: 800; font-size: 13px; letter-spacing: 1px; cursor: pointer;
      box-shadow: 0 4px 18px rgba(0,0,0,0.5);
    `;
    trigger.textContent = 'PHONE';
    trigger.onclick = () => this.toggle();
    trigger.style.display = 'none';
    document.body.appendChild(trigger);
  }

  #switchTab(tab) {
    this.tab = tab;
    const nav = this.el.querySelector('#tab-missions').parentElement;
    nav.querySelectorAll('button').forEach((b) => {
      b.style.color = '#888';
      b.style.borderBottom = 'none';
    });
    const btn = nav.querySelector(`#tab-${tab}`);
    if (btn) {
      btn.style.color = '#fff';
      btn.style.borderBottom = '2px solid #3498db';
    }
    this.#render();
  }

  #render() {
    this.el.querySelector('#phone-cash').textContent = `$${this.garage.cash.toLocaleString()}`;
    this.content.innerHTML = '';

    if (this.tab === 'missions') {
      // Halstead International Raceway Featured Circuit Card
      const raceCard = document.createElement('div');
      raceCard.style.cssText = 'background: linear-gradient(135deg, rgba(230,126,34,0.2), rgba(231,76,60,0.25)); border: 1px solid rgba(243,156,18,0.5); border-radius: 12px; padding: 10px; display: flex; flex-direction: column; gap: 4px; margin-bottom: 6px; box-shadow: 0 4px 16px rgba(243,156,18,0.2);';
      raceCard.innerHTML = `
        <div style="font-weight: 800; font-size: 13px; color: #f39c12;">🏎️ HALSTEAD RACEWAY</div>
        <div style="font-size: 11px; color: #eee;">2.34 km Circuit · 3 Laps · 5 AI Rivals</div>
        <div style="display:flex; justify-content:space-between; align-items:center; margin-top: 6px;">
          <div style="font-weight:800; color:#2ecc71; font-size:12px;">+$12,000 PURSE</div>
          <button id="phone-raceway-btn" style="padding: 5px 12px; border-radius: 6px; border:none; background:#e67e22; color:#fff; font-weight:700; font-size:11px; cursor:pointer;">
            RACE NOW
          </button>
        </div>
      `;
      raceCard.querySelector('#phone-raceway-btn').onclick = () => {
        if (typeof window !== 'undefined' && window._startCircuitRace) {
          window._startCircuitRace();
          this.toggle(false);
        }
      };
      this.content.appendChild(raceCard);
      if (window._startBikeRush) {
        const rush = document.createElement('div'); rush.style.cssText = 'background: linear-gradient(135deg, rgba(255,47,109,0.28), rgba(60,20,90,0.35)); border: 1px solid rgba(255,47,109,0.6); border-radius: 12px; padding: 10px; display: flex; flex-direction: column; gap: 4px; margin-bottom: 6px;';
        rush.innerHTML = '<div style="font-weight: 800; font-size: 13px; color: #ff6c98;">BIKE RUSH</div><div style="font-size: 11px; color: #eee;">Motorbikes · one lap of Kingsway · 3 rivals · live traffic</div><div style="display:flex; justify-content:space-between; align-items:center; margin-top: 6px;"><div style="font-weight:800; color:#2ecc71; font-size:12px;">+$6,000 AND POINTS</div><button id="phone-rush-btn" style="padding: 5px 12px; border-radius: 6px; border:none; background:#ff2f6d; color:#fff; font-weight:700; font-size:11px; cursor:pointer;">RACE NOW</button></div>';
        rush.querySelector('#phone-rush-btn').onclick = () => { this.toggle(false); window._startBikeRush(); }; this.content.appendChild(rush);
      }

      this.story.missions.forEach((m) => {
        if (this.story.playable && !this.story.playable(m)) return;
        const locked = this.story.lockedBy?.(m), passed = this.story.done?.has(m.id);
        const card = document.createElement('div');
        card.style.cssText = 'background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.1); border-radius: 12px; padding: 10px; display: flex; flex-direction: column; gap: 4px;';
        const isCurrent = this.story.active?.id === m.id;
        card.innerHTML = `
          <div style="font-weight: 800; font-size: 12px; color: ${m.type === 'heist' ? '#f39c12' : '#3498db'};">${m.title}${passed ? ' · DONE' : ''}</div>
          <div style="font-size: 11px; color: #bbb;">${locked ? `Locked. First: ${locked}` : m.subtitle ?? m.brief}</div>
          <div style="display:flex; justify-content:space-between; align-items:center; margin-top: 6px;">
            <div style="font-weight:800; color:#2ecc71; font-size:12px;">+$${(m.payout ?? m.pay ?? 0).toLocaleString()}</div>
            <button class="start-mission-btn" style="padding: 5px 12px; border-radius: 6px; border:none; background:${isCurrent ? '#e74c3c' : '#27ae60'}; color:#fff; font-weight:700; font-size:11px; cursor:pointer;">
              ${isCurrent ? (m.guided ? 'SKIP' : 'ABANDON') : locked ? 'LOCKED' : passed ? 'PLAY AGAIN' : m.type === 'heist' ? 'START HEIST' : 'START'}
            </button>
          </div>
        `;
        if (locked) { card.style.opacity = '0.5'; card.querySelector('.start-mission-btn').disabled = true; }
        card.querySelector('.start-mission-btn').onclick = () => {
          if (isCurrent) {
            this.story.abandon();
          } else {
            const activeV = (typeof window !== 'undefined') ? window._activeVehicle : null;
            this.story.startMission(m.id, activeV || this.car || this.hero);
            this.toggle(false);
          }
          this.#render();
        };
        this.content.appendChild(card);
      });
    } else if (this.tab === 'garage') {
      // Nitrous
      const nosCard = document.createElement('div');
      nosCard.style.cssText = 'background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.1); border-radius: 12px; padding: 10px; display:flex; justify-content:space-between; align-items:center;';
      nosCard.innerHTML = `
        <div>
          <div style="font-weight:800; font-size:12px; color:#3498db;">NITROUS OXIDE (NOS)</div>
          <div style="font-size:11px; color:#888;">${this.garage.hasNos ? `INSTALLED · HOLD ${TOUCHED() ? 'NITRO' : 'SHIFT'} TO BOOST` : '$3,000 · Supercharged speed boost'}</div>
        </div>
        <button id="buy-nos-btn" style="padding:6px 12px; border-radius:6px; border:none; background:${this.garage.hasNos ? '#555' : '#2980b9'}; color:#fff; font-weight:700; font-size:11px; cursor:pointer;">
          ${this.garage.hasNos ? 'OWNED' : 'BUY $3K'}
        </button>
      `;
      nosCard.querySelector('#buy-nos-btn').onclick = () => {
        if (!this.garage.hasNos) this.garage.installNos();
        this.#render();
      };
      this.content.appendChild(nosCard);

      // Engine Tuning
      const tuneCard = document.createElement('div');
      tuneCard.style.cssText = 'background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.1); border-radius: 12px; padding: 10px; display:flex; justify-content:space-between; align-items:center;';
      const maxTune = this.garage.stage >= 3;
      tuneCard.innerHTML = `
        <div>
          <div style="font-weight:800; font-size:12px; color:#e67e22;">TURBO TUNE (STAGE ${this.garage.stage})</div>
          <div style="font-size:11px; color:#888;">${maxTune ? 'MAXED OUT (+40 KM/H)' : 'Upgrade ECU & Turbo'}</div>
        </div>
        <button id="tune-btn" style="padding:6px 12px; border-radius:6px; border:none; background:${maxTune ? '#555' : '#d35400'}; color:#fff; font-weight:700; font-size:11px; cursor:pointer;">
          ${maxTune ? 'MAX' : 'TUNE $' + (this.garage.stage === 1 ? '4K' : '8K')}
        </button>
      `;
      tuneCard.querySelector('#tune-btn').onclick = () => {
        if (!maxTune) this.garage.tuneEngine();
        this.#render();
      };
      this.content.appendChild(tuneCard);

      // Chassis Underglow Neon
      const neonCard = document.createElement('div');
      neonCard.style.cssText = 'background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.1); border-radius: 12px; padding: 10px; display:flex; flex-direction:column; gap:6px;';
      neonCard.innerHTML = `
        <div style="font-weight:800; font-size:12px; color:#00d4ff;">CHASSIS UNDERGLOW NEON</div>
        <div style="display:flex; gap:6px; margin-top:2px;">
          <button class="neon-col-btn" data-col="0x00d4ff" style="flex:1; padding:6px 0; border:none; border-radius:6px; background:#00d4ff; color:#000; font-weight:800; font-size:10px; cursor:pointer;">CYAN</button>
          <button class="neon-col-btn" data-col="0xff0077" style="flex:1; padding:6px 0; border:none; border-radius:6px; background:#ff0077; color:#fff; font-weight:800; font-size:10px; cursor:pointer;">PINK</button>
          <button class="neon-col-btn" data-col="0x9900ff" style="flex:1; padding:6px 0; border:none; border-radius:6px; background:#9900ff; color:#fff; font-weight:800; font-size:10px; cursor:pointer;">PURPLE</button>
          <button class="neon-col-btn" data-col="0x00ff66" style="flex:1; padding:6px 0; border:none; border-radius:6px; background:#00ff66; color:#000; font-weight:800; font-size:10px; cursor:pointer;">GREEN</button>
        </div>
      `;
      neonCard.querySelectorAll('.neon-col-btn').forEach((btn) => {
        btn.onclick = (e) => {
          const col = Number(e.target.getAttribute('data-col'));
          if (window.vehicleVFX) window.vehicleVFX.setNeonColor(col);
        };
      });
      this.content.appendChild(neonCard);

      // Car deliveries: only what this edition has (garage.js)
      PHONE_CARS.forEach((c) => {
        const cCard = document.createElement('div');
        const owned = this.garage.ownedCars ? this.garage.ownedCars.includes(c.id) : (this.garage.owned ? this.garage.owned.has(c.id) : false);
        cCard.style.cssText = 'background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.1); border-radius: 12px; padding: 10px; display:flex; justify-content:space-between; align-items:center;';
        cCard.innerHTML = `
          <div>
            <div style="font-weight:800; font-size:12px; color:#ecf0f1;">${c.name}</div>
            <div style="font-size:11px; color:#888;">${owned ? 'YOURS · BROUGHT TO YOU' : '$' + c.cost.toLocaleString()}</div>
          </div>
          <button class="buy-car-btn" style="padding:6px 12px; border-radius:6px; border:none; background:${owned ? '#27ae60' : '#8e44ad'}; color:#fff; font-weight:700; font-size:11px; cursor:pointer;">
            ${owned ? 'DELIVER' : 'BUY'}
          </button>
        `;
        cCard.querySelector('.buy-car-btn').onclick = async () => {
          const done = this.garage.buyCar(c.id, this.hero, c.cost);
          this.#render();                                                // the money is gone at once, the car follows
          await done;
          if (this.open && this.tab === 'garage') this.#render();
        };
        this.content.appendChild(cCard);
      });
    } else if (this.tab === 'contacts') {
      const DEBUG = typeof location !== 'undefined' && location.search.includes('debug');
      // Tester grant (One-touch test funds) -- dev card, ?debug only
      if (DEBUG) {
      const fundCard = document.createElement('div');
      fundCard.style.cssText = 'background: rgba(46, 204, 113, 0.12); border: 1px solid rgba(46, 204, 113, 0.35); border-radius: 12px; padding: 12px; display:flex; justify-content:space-between; align-items:center;';
      fundCard.innerHTML = `
        <div>
          <div style="font-weight:800; font-size:13px; color:#2ecc71;">TEST GRANT</div>
          <div style="font-size:11px; color:#bbb;">+$50,000 · Test Heli ($2.5k), Tank ($12k), Tuning</div>
        </div>
        <button id="claim-funds-btn" style="padding:8px 14px; border-radius:8px; border:none; background:#27ae60; color:#fff; font-weight:800; font-size:11px; cursor:pointer;">
          +$50K CASH
        </button>
      `;
      fundCard.querySelector('#claim-funds-btn').onclick = (e) => {
        e.stopPropagation();
        this.garage.addCash(50000, 'TESTER GRANT');
        this.#render();
      };
      this.content.appendChild(fundCard);
      }

      // Feature Tour & Demo Video Recorder -- dev card, ?debug only
      if (DEBUG) {
      const tourCard = document.createElement('div');
      tourCard.style.cssText = 'background: rgba(255, 0, 85, 0.14); border: 1px solid rgba(255, 0, 85, 0.5); border-radius: 12px; padding: 12px; display:flex; justify-content:space-between; align-items:center;';
      tourCard.innerHTML = `
        <div>
          <div style="font-weight:800; font-size:13px; color:#ff0055;">🎬 RECORD FULL FEATURE DEMO</div>
          <div style="font-size:11px; color:#ddd;">Tokyo · Torii Arch · High Beams · Bridge · On-Foot · Arsenal · Tank</div>
        </div>
        <button id="start-tour-btn" style="padding:8px 14px; border-radius:8px; border:none; background:linear-gradient(135deg, #ff0055, #9b00e8); color:#fff; font-weight:800; font-size:11px; cursor:pointer; box-shadow:0 0 12px rgba(255,0,85,0.4);">
          🔴 RECORD
        </button>
      `;
      tourCard.querySelector('#start-tour-btn').onclick = (e) => {
        e.stopPropagation();
        this.toggle(false);
        if (typeof window !== 'undefined' && window.startFeatureTour) {
          window.startFeatureTour();
        }
      };
      this.content.appendChild(tourCard);
      }

      // Tokyo Street / Little Tokyo GPS Destination
      const tokyoCard = document.createElement('div');
      tokyoCard.style.cssText = 'background: rgba(255, 0, 127, 0.12); border: 1px solid rgba(255, 0, 127, 0.45); border-radius: 12px; padding: 12px; display:flex; justify-content:space-between; align-items:center;';
      tokyoCard.innerHTML = `
        <div>
          <div style="font-weight:800; font-size:13px; color:#ff007f;">🏮 LITTLE TOKYO · 新宿通り</div>
          <div style="font-size:11px; color:#ddd;">Tokyo Street Life · Ramen · Izakaya · Neon Torii</div>
        </div>
        <div style="display:flex; gap:6px;">
          <button id="warp-tokyo-btn" style="padding:8px 10px; border-radius:8px; border:none; background:#c2185b; color:#fff; font-weight:800; font-size:11px; cursor:pointer;">
            WARP
          </button>
          <button id="visit-tokyo-btn" style="padding:8px 10px; border-radius:8px; border:none; background:linear-gradient(135deg, #ff007f, #bd00ff); color:#fff; font-weight:800; font-size:11px; cursor:pointer;">
            GPS
          </button>
        </div>
      `;
      tokyoCard.querySelector('#warp-tokyo-btn').onclick = (e) => {
        e.stopPropagation();
        if (typeof window !== 'undefined') {
          if (window.__warp) window.__warp(2351.5, 1356.0, -Math.PI / 2 - 0.03);
          if (window.hud?.flash) window.hud.flash('WARPED TO LITTLE TOKYO 🏮');
        }
        this.toggle(false);
      };
      tokyoCard.querySelector('#visit-tokyo-btn').onclick = (e) => {
        e.stopPropagation();
        if (typeof window !== 'undefined') {
          if (window.__setWaypoint) {
            window.__setWaypoint(2356, 1400, 'LITTLE TOKYO · 新宿通り');
          }
          if (window.hud?.flash) window.hud.flash('GPS DESTINATION · LITTLE TOKYO 🏮');
        }
        this.toggle(false);
      };
      this.content.appendChild(tokyoCard);

      // Checkpoint run: the seeded timed course, solo (main.js window.__startRun)
      const runCard = document.createElement('div');
      runCard.style.cssText = 'background: rgba(255, 194, 60, 0.12); border: 1px solid rgba(255, 194, 60, 0.45); border-radius: 12px; padding: 12px; display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;';
      let best = 0; try { best = +(saves.getItem('hb.best') || 0); } catch { /* private mode */ }
      const running = !!(typeof window !== 'undefined' && window._mission?.active && !window._mission.isJob && !window._mission.isStory);
      runCard.innerHTML = `
        <div>
          <div style="font-weight:800; font-size:13px; color:#ffc23c;">🏁 CHECKPOINT RUN</div>
          <div style="font-size:11px; color:#ddd;">Eight rings across the city against the clock${best ? ` · BEST ${best.toFixed(1)}s` : ''}</div>
        </div>
        <button id="start-run-btn" style="padding:8px 14px; border-radius:8px; border:none; background:${running ? '#7f8c8d' : 'linear-gradient(135deg, #ffc23c, #ff7a00)'}; color:#111; font-weight:800; font-size:11px; cursor:pointer;">
          ${running ? 'ABANDON' : 'START'}
        </button>
      `;
      runCard.querySelector('#start-run-btn').onclick = (e) => {
        e.stopPropagation();
        if (typeof window !== 'undefined' && window.__startRun) window.__startRun();
        this.toggle(false);
      };
      this.content.appendChild(runCard);

      // Halstead Lift Bridge GPS & Test Run
      const bridgeCard = document.createElement('div');
      bridgeCard.style.cssText = 'background: rgba(52, 152, 219, 0.12); border: 1px solid rgba(52, 152, 219, 0.45); border-radius: 12px; padding: 12px; display:flex; justify-content:space-between; align-items:center;';
      bridgeCard.innerHTML = `
        <div>
          <div style="font-weight:800; font-size:13px; color:#3498db;">🌉 HALSTEAD LIFT BRIDGE</div>
          <div style="font-size:11px; color:#ddd;">Smooth 7.6m River Span · Solid Parapet Walls · Ramped Approaches</div>
        </div>
        <div style="display:flex; gap:6px;">
          <button id="warp-bridge-btn" style="padding:8px 10px; border-radius:8px; border:none; background:#2980b9; color:#fff; font-weight:800; font-size:11px; cursor:pointer;">
            WARP
          </button>
          <button id="visit-bridge-btn" style="padding:8px 10px; border-radius:8px; border:none; background:linear-gradient(135deg, #3498db, #2980b9); color:#fff; font-weight:800; font-size:11px; cursor:pointer;">
            GPS
          </button>
        </div>
      `;
      bridgeCard.querySelector('#warp-bridge-btn').onclick = (e) => {
        e.stopPropagation();
        if (typeof window !== 'undefined') {
          if (window.__warp) window.__warp(1938, 2275, 0.06);
          if (window.hud?.flash) window.hud.flash('WARPED TO HALSTEAD LIFT BRIDGE 🌉');
        }
        this.toggle(false);
      };
      bridgeCard.querySelector('#visit-bridge-btn').onclick = (e) => {
        e.stopPropagation();
        if (typeof window !== 'undefined') {
          if (window.__setWaypoint) window.__setWaypoint(1938, 2275, 'HALSTEAD LIFT BRIDGE');
          if (window.hud?.flash) window.hud.flash('GPS DESTINATION · HALSTEAD LIFT BRIDGE 🌉');
        }
        this.toggle(false);
      };
      /* Not in the compact city (world/playArea.js): the lift bridge is 335 m
         past its wall, so WARP would be pushed back and GPS has no road there.
         ?fullmap brings the card back. */
      if (!(typeof window !== 'undefined' && window.district?.play)) this.content.appendChild(bridgeCard);

      // Shooting range and hold-out (game/modes.js). window.__modes is set by main
      // once the scene exists; the cards read the player's position from onFoot/car.
      const modeCard = (title, sub, colour, onclick) => {
        const card = document.createElement('div');
        card.style.cssText = 'background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.1); border-radius: 12px; padding: 12px; display:flex; justify-content:space-between; align-items:center;';
        card.innerHTML = `<div><div style="font-weight:800; font-size:13px; color:${colour};">${title}</div><div style="font-size:11px; color:#aaa;">${sub}</div></div>
          <button style="padding:8px 14px; border-radius:8px; border:none; background:${colour}; color:#fff; font-weight:800; cursor:pointer;">GO</button>`;
        card.querySelector('button').onclick = (e) => { e.stopPropagation(); onclick(); this.toggle(); };
        this.content.appendChild(card);
      };
      modeCard('SHOOTING RANGE', '60 s · six boards at 15 / 30 / 60 m · get out of the car first', '#e67e22', () => {
        const of = window.onFoot; const m = window.__modes; if (!m) return;
        if (of?.active) m.startRange(of.x, of.z, of.camYaw ?? 0); else m.hud.flash?.('RANGE · step out of the car first (F)');
      });
      modeCard('BAYSIDE ARMS · PISTOL ROUNDS', '$100 · two magazines, 24 rounds', '#8e44ad', () => window.__buyWeapon?.('pistol', 100));
      modeCard('BAYSIDE ARMS · SMG', '$1,200 · 30 rounds, sprays, close work', '#8e44ad', () => window.__buyWeapon?.('smg', 1200));
      modeCard('BAYSIDE ARMS · RIFLE', '$3,000 · 30 rounds, tight, 120 m', '#8e44ad', () => window.__buyWeapon?.('rifle', 3000));
      modeCard('BAYSIDE ARMS · GRENADES x3', '$600 · slot 5, E throws, 2.2 s fuse, 6 m blast', '#8e44ad', () => window.__buyGrenades?.(600));
      modeCard('BAYSIDE ARMS · BODY ARMOUR', '$800 · soaks 60% of every hit until it is gone', '#8e44ad', () => window.__buyArmour?.(800));
      modeCard('BAYSIDE ARMS · SHOTGUN', '$1,800 · 6 shells, eight pellets each', '#8e44ad', () => window.__buyWeapon?.('shotgun', 1800));
      modeCard('BAYSIDE ARMS · SNIPER RIFLE', '$4,500 · key 6, 5 rounds, 240 m, a scope on right-click', '#8e44ad', () => window.__buyWeapon?.('sniper', 4500));
      modeCard('HOLD OUT', '3 minutes · wanted climbs every 40 s · officers down x50', '#c0392b', () => { window.__modes?.startHoldout(); });

      // Helicopter dispatch
      const heliCard = document.createElement('div');
      heliCard.style.cssText = 'background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.1); border-radius: 12px; padding: 12px; display:flex; justify-content:space-between; align-items:center;';
      heliCard.innerHTML = `
        <div>
          <div style="font-weight:800; font-size:13px; color:#3498db;">HELICOPTER DISPATCH</div>
          <div style="font-size:11px; color:#aaa;">$2,500 · Direct delivery to nearest rooftop/clearing</div>
        </div>
        <button id="dispatch-heli-btn" style="padding:8px 14px; border-radius:8px; border:none; background:#2980b9; color:#fff; font-weight:800; font-size:11px; cursor:pointer;">
          CALL HELI
        </button>
      `;
      heliCard.querySelector('#dispatch-heli-btn').onclick = (e) => {
        e.stopPropagation();
        if (this.dispatch) {
          this.#keepInside(this.dispatch.dispatchHelicopter(this.#dropPos()), 6);
          this.toggle(false);
        }
      };
      this.content.appendChild(heliCard);

      // The bus comes to you (game/busRide.js)
      if (this.bus) {
        const card = document.createElement('div');
        card.style.cssText = 'background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.1); border-radius: 12px; padding: 12px; display:flex; justify-content:space-between; align-items:center;';
        card.innerHTML = '<div><div style="font-weight:800; font-size:13px; color:#e0483e;">BUS</div><div style="font-size:11px; color:#aaa;">$5 · on foot · it goes towards your next job</div></div><button style="padding:8px 14px; border-radius:8px; border:none; background:#a8121a; color:#fff; font-weight:800; font-size:11px; cursor:pointer;">CALL A BUS</button>';
        card.querySelector('button').onclick = (e) => { e.stopPropagation(); window.hud?.flash?.(this.bus.call() ? 'A BUS IS ON ITS WAY · WAIT AT THE KERB' : 'NO BUS COMES HERE'); this.toggle(false); };
        this.content.appendChild(card);
      }

      // A bicycle, for nothing (game/bikes.js)
      if (this.bikes) {
        const card = document.createElement('div');
        card.style.cssText = 'background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.1); border-radius: 12px; padding: 12px; display:flex; justify-content:space-between; align-items:center;';
        card.innerHTML = `<div><div style="font-weight:800; font-size:13px; color:#3ba7a0;">BIKES</div><div style="font-size:11px; color:#aaa;">free · on foot · F to ride</div></div>
          <span style="display:flex; gap:6px">${[['city', 'CITY'], ['road', 'ROAD'], ['trail', 'TRAIL'], ['moto', 'MOTOR']].map(([k, n]) => `<button data-bike="${k}" style="padding:8px 10px; border-radius:8px; border:none; background:#2a7f79; color:#fff; font-weight:800; font-size:11px; cursor:pointer;">${n}</button>`).join('')}</span>`;
        for (const b of card.querySelectorAll('[data-bike]')) b.onclick = (e) => { e.stopPropagation(); window.hud?.flash?.(this.bikes.bring(b.dataset.bike) ? 'YOUR BIKE IS HERE · F TO RIDE' : 'GET OUT OF THE CAR FIRST'); this.toggle(false); };
        this.content.appendChild(card);
      }

      // Tank drop
      const tankCard = document.createElement('div');
      tankCard.style.cssText = 'background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.1); border-radius: 12px; padding: 12px; display:flex; justify-content:space-between; align-items:center;';
      tankCard.innerHTML = `
        <div>
          <div style="font-weight:800; font-size:13px; color:#27ae60;">BATTLE TANK DROP</div>
          <div style="font-size:11px; color:#aaa;">$12,000 / 3★ · 55T armor & 120mm smoothbore cannon</div>
        </div>
        <button id="dispatch-tank-btn" style="padding:8px 14px; border-radius:8px; border:none; background:#27ae60; color:#fff; font-weight:800; font-size:11px; cursor:pointer;">
          DROP TANK
        </button>
      `;
      tankCard.querySelector('#dispatch-tank-btn').onclick = (e) => {
        e.stopPropagation();
        if (this.dispatch) {
          this.#keepInside(this.dispatch.dispatchTank(this.#dropPos(), this.traffic?.wanted || 0), 6);
          this.toggle(false);
        }
      };
      this.content.appendChild(tankCard);

      // Spray shop: lose the heat
      const sprayCard = document.createElement('div');
      sprayCard.style.cssText = 'background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.1); border-radius: 12px; padding: 12px; display:flex; justify-content:space-between; align-items:center;';
      sprayCard.innerHTML = `
        <div>
          <div style="font-weight:800; font-size:13px; color:#e74c3c;">SPRAY SHOP HOTLINE</div>
          <div style="font-size:11px; color:#aaa;">from $${REPAIR} · priced by damage · lose the heat (below 3★)</div>
        </div>
        <button id="spray-btn" style="padding:8px 14px; border-radius:8px; border:none; background:#c0392b; color:#fff; font-weight:800; font-size:11px; cursor:pointer;">
          WIPE HEAT
        </button>
      `;
      sprayCard.querySelector('#spray-btn').onclick = (e) => {
        e.stopPropagation();
        this.garage.payAndSpray();   // (it used to be handed `this.hero` as the traffic object and called .standDown() on a Group)
        this.#render();
      };
      this.content.appendChild(sprayCard);
    } else if (this.tab === 'intel') {
      // 1. Astra Tactical AI Scanner Card
      const scannerCard = document.createElement('div');
      scannerCard.style.cssText = 'background: rgba(0, 229, 255, 0.06); border: 1px solid rgba(0, 229, 255, 0.3); border-radius: 12px; padding: 12px; display:flex; flex-direction:column; gap:8px;';
      const isScannerActive = !!this.intel?.active;
      scannerCard.innerHTML = `
        <div style="display:flex; justify-content:space-between; align-items:center;">
          <div>
            <div style="font-weight:800; font-size:12px; color:#00e5ff; letter-spacing:1px;">🛰️ ASTRA 5.1 // TACTICAL RECON</div>
            <div style="font-size:11px; color:#aaa;">Multimodal AR scanner · Chop values, police threat & safehouses</div>
          </div>
          <button id="scanner-toggle-btn" style="padding:8px 14px; border-radius:8px; border:none; background:${isScannerActive ? '#e74c3c' : '#00a8ff'}; color:#fff; font-weight:800; font-size:11px; cursor:pointer;">
            ${isScannerActive ? 'DEACTIVATE' : TOUCHED() ? 'ACTIVATE' : 'ACTIVATE (Z)'}
          </button>
        </div>
      `;
      scannerCard.querySelector('#scanner-toggle-btn').onclick = (e) => {
        e.stopPropagation();
        this.intel?.toggle();
        this.#render();
      };
      this.content.appendChild(scannerCard);

      // 2. Hero Morality & Alignment Card (Fable System)
      if (this.reputation) {
        const repCard = document.createElement('div');
        repCard.style.cssText = 'background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.1); border-radius: 12px; padding: 12px; display:flex; flex-direction:column; gap:6px;';
        const score = this.reputation.score;
        const normPct = Math.round(((score + 1000) / 2000) * 100);
        const title = this.reputation.title;
        const align = this.reputation.alignmentName;
        const color = align === 'OUTLAW' ? '#e74c3c' : align === 'VIGILANTE' ? '#3498db' : '#f1c40f';

        repCard.innerHTML = `
          <div style="display:flex; justify-content:space-between; align-items:center;">
            <div style="font-size:11px; color:#888; font-weight:700;">HERO NOTORIETY</div>
            <div style="font-size:12px; font-weight:800; color:${color};">${title}</div>
          </div>
          <div style="background:rgba(0,0,0,0.5); border-radius:6px; height:8px; position:relative; overflow:hidden; margin:4px 0;">
            <div style="position:absolute; left:0; top:0; bottom:0; width:100%; background:linear-gradient(90deg, #e74c3c 0%, #7f8c8d 50%, #3498db 100%); opacity:0.35;"></div>
            <div style="position:absolute; top:0; bottom:0; left:${normPct}%; width:4px; transform:translateX(-50%); background:#fff; box-shadow:0 0 8px #fff;"></div>
          </div>
          <div style="display:flex; justify-content:space-between; font-size:10px; color:#aaa;">
            <span>OUTLAW (-1000)</span>
            <span style="font-weight:700; color:#fff;">SCORE: ${score > 0 ? '+' : ''}${score}</span>
            <span>VIGILANTE (+1000)</span>
          </div>
          <div style="margin-top:6px; border-top:1px solid rgba(255,255,255,0.06); padding-top:6px;">
            <div style="font-size:10px; font-weight:700; color:#888; margin-bottom:4px;">ACTIVE PERKS:</div>
            ${this.reputation.perks.map(p => `<div style="font-size:11px; color:#ddd; margin-bottom:2px;">• <span style="font-weight:700; color:${color};">${p.name}</span>: ${p.desc}</div>`).join('')}
          </div>
        `;
        this.content.appendChild(repCard);

        // 3. Safehouse Network (Fable Asset Ownership)
        const shTitle = document.createElement('div');
        shTitle.style.cssText = 'font-weight:800; font-size:12px; color:#9b59b6; margin-top:4px; letter-spacing:0.5px;';
        shTitle.textContent = 'HALSTEAD REFUGE SAFENETWORK';
        this.content.appendChild(shTitle);

        for (const house of this.reputation.safehouses) {
          const owned = this.reputation.isOwned(house.id);
          const hCard = document.createElement('div');
          hCard.style.cssText = `background: rgba(255,255,255,0.05); border: 1px solid ${owned ? 'rgba(46, 204, 113, 0.4)' : 'rgba(255,255,255,0.1)'}; border-radius: 12px; padding: 10px; display:flex; justify-content:space-between; align-items:center;`;
          hCard.innerHTML = `
            <div style="flex:1; padding-right:8px;">
              <div style="font-weight:800; font-size:12px; color:${owned ? '#2ecc71' : '#fff'};">${house.icon} ${house.name}</div>
              <div style="font-size:10px; color:#aaa; margin-top:2px;">${house.district} · ${house.description}</div>
              <div style="font-size:11px; font-weight:700; color:${owned ? '#2ecc71' : '#f1c40f'}; margin-top:4px;">${owned ? '✓ OWNED' : `$${house.cost.toLocaleString()}`}</div>
            </div>
            <button class="safehouse-action-btn" style="padding:6px 12px; border-radius:6px; border:none; background:${owned ? '#2980b9' : '#27ae60'}; color:#fff; font-weight:700; font-size:11px; cursor:pointer; white-space:nowrap;">
              ${owned ? 'GPS ROUTE' : 'BUY'}
            </button>
          `;
          hCard.querySelector('.safehouse-action-btn').onclick = (e) => {
            e.stopPropagation();
            if (owned) {
              if (this.navigation) {
                this.navigation.setWaypoint(house.x, house.z);
                this.toggle(false);
              }
            } else {
              this.reputation.buySafehouse(house.id);
              this.#render();
            }
          };
          this.content.appendChild(hCard);
        }
      }
    }
  }

  /* Dispatch drops in the compact city (world/playArea.js). game/dispatch.js
     lands a tank or helicopter 24-80 m AHEAD of the caller with no idea of the
     wall, so facing out near it the drop went past the wall, where a walker
     held 0.5 m inside could never reach it. Ask facing into the city
     (dropFacingIn); if it still lands outside -- a rooftop pad, dispatch.js's
     30 m +x fallback -- bring it `inset` m inside (past the tank's 4 m and the
     grounded helicopter's 3.5 m, so boarding does not move it again) and
     re-point the GPS at it. Idle vehicles re-pose from x/z every frame. */
  #dropPos() {
    const pos = this.#getPlayerPos();
    const wall = typeof window !== 'undefined' ? window.district?.wall : null;
    return wall ? dropFacingIn(wall, pos) : pos;
  }

  #keepInside(v, inset) {
    const wall = typeof window !== 'undefined' ? window.district?.wall : null;
    if (!v || !wall || !holdInside(v, wall, inset)) return;
    if (this.navigation) { this.navigation.setWaypoint(v.x, v.z); this.navigation.lastTarget = null; }
  }

  #getPlayerPos() {
    const src = (window._activeVehicle && Number.isFinite(window._activeVehicle.x))
      ? window._activeVehicle
      : (this.car && Number.isFinite(this.car.x))
        ? this.car
        : (this.hero?.position ? { x: this.hero.position.x, y: this.hero.position.y, z: this.hero.position.z, yaw: this.hero.rotation?.y || 0 } : null);
    return {
      x: src?.x ?? 0,
      y: src?.y ?? 0,
      z: src?.z ?? 0,
      yaw: src?.yaw ?? 0,
    };
  }

  toggle(force) {
    const was = this.open;
    this.open = force !== undefined ? force : !this.open;
    if (this.open !== was) this.onToggle?.(this.open);                    // main.js: the pointer is let go, and taken back afterwards
    this.el.style.bottom = this.open ? OPEN_BOTTOM : '-640px';
    this.el.classList.toggle('open', this.open);
    if (this.open) {
      if (typeof document !== 'undefined' && document.pointerLockElement) {
        document.exitPointerLock();
      }
      this.#render();
    }
  }
}
