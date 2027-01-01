// Adapted from the original Altis overhead artwork. No vehicle commands or simulated state.
 // Nose up. The front-left door always corresponds to physical front left.
(() => {
  'use strict';

  const keys = ['fl','fr','rl','rr'];
  let serial = 0;
  const bothSides = draw => [-1, 1].map((s, index) =>
    `<g transform="scale(${s} 1)">${draw(index)}</g>`).join('');

  const gradient = (id, stops, direction = '') =>
    `<linearGradient id="va-${id}" ${direction}>${stops.split(' ').map((color, i, list) => {
      const [hex, offset] = color.split(':');
      return `<stop offset="${offset || i / (list.length - 1)}" stop-color="#${hex}"/>`;
    }).join('')}</linearGradient>`;

  const vertical = 'x1="0" y1="0" x2="0" y2="1"';
  const diagonal = 'x1="0" y1="0" x2=".85" y2="1"';
  const paints = `
    <defs>
      ${gradient('pearl','657580 96a3ac:.025 f4fbff:.072 ffffff:.15 d3dce5:.27 fbfdfc:.52 e6eaed:.73 ffffff:.86 dee5ec:.92 8c9da9:.97 455764')}
      ${gradient('bonnet','8b9ba7 e4e9ec:.06 ffffff:.16 e9edf1:.33 f9faf9:.48 e1e7eb:.72 ffffff:.87 c2cdd5:.95 8594a1')}
      ${gradient('roof','a5b3bf d7dfe3:.035 ffffff:.11 e9edf0:.27 f9fafa:.58 e9edf0:.75 ffffff:.89 c5d0d9:.97 8597a3')}
      ${gradient('side','425969 b8c3cc:.13 fefefe:.3 f6f9fb:.5 bac7d1:.73 879aa8:.88 485963')}
      ${gradient('seat','0c1720 637280:.15 394854:.39 2d3943:.61 4f5a66:.82 111c28')}
      ${gradient('steel','334653 a4b3c0 ffffff afc1cf 536673 1e2d3b f4f7fa',vertical)}
      ${gradient('rim','d8e2ec ffffff:.12 d5dee5:.28 899da9:.71 435566:.88 bbc8d4',vertical)}
      ${gradient('glass','283c51 455e77:.18 203344:.41 12202e:.67 080f19:.92 202c39',diagonal)}
      ${gradient('windows','12202a 31495f:.26 617485:.39 273c4c:.46 111c29:.71 364b60:.9 0d141c')}
      ${gradient('windshield','09131d 2e4152:.12 496176:.42 24394a:.59 0e1a27:.82 203340',vertical)}
      ${gradient('headlamp','798f9f d5f9ff ffffff 9cdaff 345269 122f45',diagonal)}
      ${gradient('headlamp-off','485969 97a7b3 657787 394e5e 233443',diagonal)}
      ${gradient('motor','18222d 768697:.25 4a5e6f:.47 283847:.87 151c25',diagonal)}
      ${gradient('felt','060a12 141f2b:.29 313d4c:.62 131b27',vertical)}
      ${gradient('tail','420611 b21328 ff5864 ff2033 960b1e 4e0612',vertical)}
      ${gradient('light','ff9d9c fff6ea ff6f74 ff2439',vertical)}
      <filter id="va-shadow" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="15"/></filter>
      <filter id="va-blur" x="-150%" y="-150%" width="400%" height="400%"><feGaussianBlur stdDeviation="6"/></filter>
      <radialGradient id="va-puddle">
        <stop stop-color="#ff604c" stop-opacity=".47"/><stop offset="1" stop-color="#ff392d" stop-opacity="0"/>
      </radialGradient>
      <linearGradient id="va-cone" x1="0" x2="0" y1="1" y2="0">
        <stop stop-color="#d2f7ff" stop-opacity=".8"/>
        <stop offset=".34" stop-color="#a6e0ff" stop-opacity=".41"/>
        <stop offset=".75" stop-color="#86caff" stop-opacity=".14"/>
        <stop offset="1" stop-color="#80cfff" stop-opacity="0"/>
      </linearGradient>
      <radialGradient id="va-beam">
        <stop stop-color="#d5f5ff" stop-opacity=".58"/><stop offset=".43" stop-color="#a6e4ff" stop-opacity=".25"/>
        <stop offset=".79" stop-color="#8bdafe" stop-opacity=".05"/><stop offset="1" stop-color="#8bdafe" stop-opacity="0"/>
      </radialGradient>
    </defs>`;

  const shell = 'M0 4 Q80 4 108 24 Q124 37 128 65 L134 151 L134 521 Q135 563 131 628 Q129 667 110 682 Q83 698 0 698 Q-83 698 -110 682 Q-129 667 -131 628 Q-135 563 -134 521 L-134 151 L-128 65 Q-124 37 -108 24 Q-80 4 0 4 Z';

  // The sill, seats and courtesy lights stay with the chassis when a door moves.
  function cabin(index) {
    return `
      <path d="M110 183 Q131 188 132 214 V491 L109 528 L80 467 L78 259Z" fill="#080f18" stroke="#7f929f" stroke-width="2"/>
      <path d="M128 194 V351 M128 367 V491" fill="none" stroke="#52616b" stroke-width="3"/>
      <path d="M122 219 V351 M122 368 V496" fill="none" stroke="#293942" stroke-width="3"/>
      ${[0, 1].map(rear => `<g transform="translate(0 ${rear ? 138 : 0})">
        <path d="M80 251 Q111 238 116 257 L117 307 Q110 327 80 317Z" fill="url(#va-seat)" stroke="#0b111a" stroke-width="2"/>
        <path d="M89 257 Q103 252 108 264 L108 294 Q108 302 89 301 M89 268 H107 M89 280 H107 M89 292 H107" fill="none" stroke="#7d8b99" stroke-width="1.3" opacity=".58"/>
        <rect x="68" y="309" width="48" height="25" rx="10" fill="url(#va-seat)" stroke="#0b111a" stroke-width="2"/>
        <rect x="69" y="312" width="37" height="14" rx="6" fill="#414f5c" stroke="#6a7885"/>
        <path d="M113 288 L120 303 L119 333" fill="none" stroke="#86939c" stroke-width="2" opacity=".48"/>
        <g class="va-lit" data-lamp="${index + rear * 2}">
          <path d="M127 260 V337" stroke="#ff453a" stroke-width="11" filter="url(#va-blur)" opacity=".65"/>
          <path d="M127 260 V337" stroke="#ffd2b9" stroke-width="3.5" stroke-linecap="round"/>
        </g>
      </g>`).join('')}
      <path d="M83 353 H132 V366 H83Z" fill="#141f27"/>
      <path d="M88 358 H130" stroke="#85949f" stroke-width="2"/>
    `;
  }

  function front() {
    return `
      <path d="M0 13 Q84 13 104 41 L113 168 Q0 142 -113 168 L-104 41 Q-84 13 0 13Z" fill="url(#va-bonnet)" stroke="#80919c" stroke-width="1.6"/>
      <path d="M-104 43 Q0 6 104 43 Q83 19 0 17 Q-83 19 -104 43" fill="#fff" opacity=".81"/>
      <path d="M-55 18 Q0 8 55 18 L39 26 Q0 21 -39 26Z" fill="#193041" stroke="#637482" stroke-width="1.8"/>
      <path d="M-63 21 Q0 10 63 21" fill="none" stroke="url(#va-steel)" stroke-width="4"/>
      <g fill="none" stroke="#ebf1f3" stroke-width="1.5">
        <ellipse cy="18" rx="10" ry="6" fill="#2f3e4c"/><ellipse cy="18" rx="3.25" ry="5.7"/><path d="M-8 15 Q0 22 8 15"/>
      </g>
      ${bothSides(() => `
        <path d="M44 27 Q84 84 96 162 Q87 81 70 41Z" fill="#b2c0ca" opacity=".52"/>
        <path d="M44 27 Q85 87 96 162" fill="none" stroke="#fff" stroke-width="3" opacity=".9"/>
        <path d="M107 44 Q126 85 122 147 L128 187 L113 181Z" fill="#8395a2" opacity=".42"/>
        <path d="M45 24 Q74 20 106 31 Q119 43 123 72 L107 59 Q84 40 54 35Z" fill="#314555" stroke="#8a9fac" stroke-width="2"/>
        <path d="M53 25 Q82 21 103 32 Q112 41 119 62 Q95 40 61 33Z" fill="url(#va-headlamp-off)"/>
        <ellipse cx="92" cy="36" rx="11" ry="7" transform="rotate(21 92 36)" fill="#6a7c89" stroke="#7599b7" stroke-width="1.6"/>
        <ellipse cx="92" cy="36" rx="7" ry="4" fill="#324451"/>
        <path d="M53 27 Q85 29 103 42 L118 58" stroke="#9aabb7" stroke-width="4" stroke-linecap="round" fill="none"/>
        <g class="va-lit-lamp">
          <path d="M53 25 Q82 21 103 32 Q112 41 119 62 Q95 40 61 33Z" fill="url(#va-headlamp)"/>
          <ellipse cx="92" cy="36" rx="18" ry="12" fill="#c5eaff" filter="url(#va-blur)"/>
          <ellipse cx="92" cy="36" rx="9" ry="6" fill="white"/>
          <path d="M53 27 Q85 29 103 42 L118 58" stroke="#b3eaff" stroke-width="14" filter="url(#va-blur)" fill="none"/>
          <path d="M53 27 Q85 29 103 42 L118 58" stroke="#f4ffff" stroke-width="4" stroke-linecap="round" fill="none"/>
        </g>
        <path d="M116 81 Q121 118 119 156" stroke="#fff" stroke-width="3" fill="none"/>
        <path d="M129 145 L128 187 L115 177 L107 152Z" fill="url(#va-side)"/>
      `)}
      <path d="M-110 164 Q0 135 110 164 L93 277 Q0 248 -93 277Z" stroke="#627584" stroke-width="2" fill="#081320"/>
      <path d="M-104 170 Q0 146 104 170 L86 265 Q0 244 -86 265Z" fill="url(#va-windshield)"/>
      <path d="M-104 170 Q-52 155 -8 159 L-63 259 L-86 265Z" fill="#fff" opacity=".093"/>
      <path d="M60 164 L92 168 L48 257 L18 256Z" fill="#a3bdcf" opacity=".058"/>
      <path d="M-102 171 Q-4 147 103 171 M-87 263 Q0 242 87 263" stroke="#728da2" stroke-width="2" fill="none" opacity=".75"/>
      <path d="M-78 168 L-10 160 M-7 161 L74 168" stroke="#0b1520" stroke-width="3" stroke-linecap="round"/>
      <path d="M-107 176 L-90 261 M106 176 L90 261" stroke="#a2b6c2" stroke-width="1.7"/>
      <rect x="-14" y="243" width="28" height="8" rx="4" fill="#0c1620" opacity=".7"/>
    `;
  }

  function rear() {
    return `
      <path d="M-87 451 Q0 466 87 451 L109 572 Q0 604 -109 572Z" fill="#0b1420" stroke="#778a98" stroke-width="2"/>
      <path d="M-81 458 Q0 471 81 458 L103 565 Q0 591 -103 565Z" fill="url(#va-glass)"/>
      ${Array.from({length:10}, (_, i) => {
        const y = 466 + i*10, span = 81 + i*2;
        return `<path d="M-${span} ${y} Q0 ${y+12+i} ${span} ${y}" stroke="#aac4d5" stroke-width="1.1" opacity=".2" fill="none"/>`;
      }).join('')}
      <path d="M-81 458 L-27 464 L-73 571 L-103 565Z" fill="#d7ecfa" opacity=".065"/>
      <path d="M-25 575 L-19 565 H19 L25 575Z" fill="#101b25"/><path d="M-18 571 H18" stroke="#fd3142" stroke-width="3"/>
      <path d="M-109 577 Q0 606 109 577 L106 644 Q0 690 -106 644Z" stroke="#8696a4" stroke-width="1.5" fill="url(#va-bonnet)"/>
      <path d="M-96 644 Q0 678 96 644 L80 666 Q0 685 -80 666Z" fill="url(#va-rim)"/>
      <path d="M-90 676 Q0 703 90 676" fill="none" stroke="#a3b2bb" stroke-width="3"/>
      ${bothSides(() => `
        <path d="M111 504 Q124 535 120 585 L122 617 Q110 608 106 583 L93 496Z" fill="#99aab8" opacity=".43"/>
        <path d="M116 531 L121 610" stroke="#fff" stroke-width="3"/>
        <path d="M41 659 Q95 649 125 611 L124 651 Q107 671 55 675Z" fill="url(#va-tail)" stroke="#5d2c36" stroke-width="1.7"/>
        <g class="va-tail-lit"><path d="M48 661 Q91 655 121 626 L119 650 Q90 667 54 670Z" fill="url(#va-light)"/>
        <path d="M47 661 Q97 653 121 624" stroke="#ff575c" stroke-width="9" filter="url(#va-blur)" fill="none"/>
        <path d="M50 664 Q94 656 120 631" fill="none" stroke="#ffe2db" stroke-width="3"/>
        </g><path d="M81 651 L87 666" stroke="#79262d" stroke-width="2"/>
        <path d="M75 682 L106 674" stroke="#ce1b2e" stroke-width="3" stroke-linecap="round"/>
      `)}
    `;
  }

  // The engine and luggage compartments stay fixed while the lid rotates.
  // Coordinates are local to the chassis, with the vehicle nose at y=4.
  const lidShapes = {
    hood: 'M-50 29 Q0 23 50 29 Q86 40 104 66 L108 161 Q0 138 -108 161 L-104 66 Q-86 40 -50 29Z',
    trunk:'M-106 578 Q0 606 106 578 L103 631 Q94 650 56 656 Q0 674 -56 656 Q-94 650 -103 631Z'
  };

  function engineBay() {
    return `
      <path d="M-90 70 Q-72 48 -47 44 L47 44 Q72 48 90 70 L95 140 H-95Z" fill="#0b111a" stroke="#516171" stroke-width="3"/>
      <path d="M-68 48 Q0 33 68 48" fill="none" stroke="#909da7" stroke-width="7"/>
      <path d="M-64 47 Q0 35 64 47" fill="none" stroke="#18222c" stroke-width="3"/>
      <rect x="-14" y="30" width="28" height="14" rx="5" fill="#1a222c" stroke="#788795" stroke-width="2"/>
      <path d="M-5 35 V42 H5 V35" fill="none" stroke="#c4ccd4" stroke-width="3"/>
      ${bothSides(() => `
        <circle cx="86" cy="73" r="12" fill="url(#va-steel)" stroke="#070d14" stroke-width="3"/>
        <circle cx="86" cy="73" r="6" fill="#17212b"/><circle cx="86" cy="73" r="2.8" fill="#899aaa"/>
        <path d="M79 66 Q69 49 49 52 L35 63" fill="none" stroke="#445261" stroke-width="6"/>
        <path d="M87 109 V129 M71 128 L57 109" fill="none" stroke="#8896a0" stroke-width="4"/>
      `)}
      <rect x="-44" y="57" width="82" height="67" rx="11" fill="#070b10" stroke="#677989" stroke-width="3"/>
      <path d="M-36 59 H25 L38 73 L33 116 H-39 L-46 89Z" fill="url(#va-motor)" stroke="#b0bfca" stroke-width="1.8"/>
      <path d="M-31 66 H25 L29 74 H-32Z" fill="#a5afba"/>
      ${[-28,-13,2,17].map(x=>`<path d="M${x} 84 v24" stroke="#181f29" stroke-width="8" stroke-linecap="round"/>
        <path d="M${x+3} 84 v24" stroke="#7b8c9a" stroke-width="2" stroke-linecap="round"/>`).join('')}
      <circle cx="22" cy="68" r="7" fill="#15191e" stroke="#f0ac42" stroke-width="3"/>
      <g transform="translate(-85 83)">
        <rect width="33" height="41" rx="5" fill="#171e27" stroke="#7e8d9a" stroke-width="2"/>
        <path d="M6 8 H27 M6 15 H27 M6 22 H27 M6 29 H27" stroke="#465969" stroke-width="3"/>
        <rect x="2" y="-5" width="14" height="12" rx="3" fill="#f4413c"/>
        <path d="M6 1 H12 M9 -2 V4" stroke="#fff" stroke-width="1.8"/>
      </g>
      <path d="M38 80 Q55 83 60 65 M41 109 Q58 115 71 96" stroke="#566674" stroke-width="10" fill="none"/>
      <path d="M38 80 Q55 83 60 65" stroke="#202c36" stroke-width="7" stroke-dasharray="3 3" fill="none"/>
      <rect x="52" y="84" width="34" height="39" rx="6" fill="url(#va-motor)" stroke="#95a3b0" stroke-width="2"/>
      <circle cx="66" cy="96" r="8" fill="#339bdb" stroke="#a2daff" stroke-width="2"/>
      <path d="M-84 139 Q0 126 84 139" stroke="#151c24" stroke-width="8" fill="none"/>
    `;
  }

  function luggageBay() {
    return `
      <path d="M-100 587 Q0 612 100 587 L98 627 Q86 645 53 651 Q0 663 -53 651 Q-86 645 -98 627Z"
            fill="url(#va-felt)" stroke="#52616f" stroke-width="3"/>
      ${bothSides(()=>`
        <path d="M67 600 Q96 598 97 591 L96 627 L68 643 L59 638 L61 617Z" fill="#111821" stroke="#4b5966" stroke-width="2"/>
        <path d="M65 626 Q72 614 88 612" fill="none" stroke="#263443" stroke-width="4"/>
        <path d="M77 636 L85 629" stroke="#b3bec8" stroke-width="2.5" stroke-linecap="round"/>
      `)}
      <path d="M-54 608 L54 608 L60 640 Q0 652 -60 640Z" fill="#1e2835" stroke="#525f6e" stroke-width="2"/>
      ${[-6,-5,-4,-3,-2,-1,0,1,2,3,4,5,6].map(i=>`<path d="M${i*8} 615 v${27-Math.abs(i)}" stroke="#475563" stroke-width="2" stroke-linecap="round"/>`).join('')}
      <path d="M-47 650 Q0 663 47 650" stroke="url(#va-steel)" stroke-width="5" fill="none"/>
      <path d="M-9 650 H9 V659 H-9Z" fill="#121921" stroke="#70808f" stroke-width="2"/>
      <path d="M-4 653 H4" stroke="#d9e2ea" stroke-width="3"/>
    `;
  }

  function lid(which) {
    const hood = which === 'hood', shape = lidShapes[which];
    const edge = hood ? 'M-103 69 Q-85 43 -51 30 Q0 23 51 30 Q85 43 103 69'
                      : 'M-102 630 Q-80 665 0 665 Q80 665 102 630';
    const y = hood ? -11 : 713;
    return `<g class="va-panel" data-panel="${which}">
      <g transform="translate(0 ${y})">
        <path class="va-mark va-q" d="M-33 0 H33" stroke="#97a3af" stroke-dasharray="9 12" stroke-width="5" stroke-linecap="round"/>
        <path class="va-mark va-ok" d="M-31 0 H31" stroke="var(--accent, #71dbff)" stroke-width="6" stroke-linecap="round"/>
        <g class="va-mark va-warn">
          <rect x="-55" y="-5" width="110" height="10" rx="5" fill="#ff3d35" filter="url(#va-blur)"/>
          <path d="M-48 0 H48" stroke="#ff6856" stroke-width="8" stroke-linecap="round"/>
        </g>
      </g>
      <g class="va-assembly" visibility="hidden">
        <path d="${shape}" fill="#0b1119" stroke="#ff4935" stroke-width="12" opacity=".28"/>
        <path d="${shape}" fill="#0d141e" stroke="#ff7362" stroke-width="4"/>
        ${hood ? engineBay() : luggageBay()}
        <path d="${edge}" fill="none" stroke="#ff5943" stroke-width="5" stroke-linecap="round"/>
        ${bothSides(()=>`<g class="va-strut" stroke-linecap="round">
          <path d="M0 0 H1" vector-effect="non-scaling-stroke" stroke="#090f17" stroke-width="3.6"/>
          <path d="M0 0 H1" vector-effect="non-scaling-stroke" stroke="#ccdce7" stroke-width="1.6"/>
          <path d="M0 0 H.52" vector-effect="non-scaling-stroke" stroke="#697c8f" stroke-width="2.5"/>
        </g>`)}
        <g class="va-lid" stroke-linejoin="round">
          <path d="${shape}" fill="url(#va-bonnet)" stroke="#501c1e" stroke-width="8"/>
          <path d="${shape}" fill="none" stroke="#ff6b56" stroke-width="4"/>
          ${hood ? `
            <path d="M-82 66 L-63 46 Q0 32 63 46 L82 66 L51 130 Q0 120 -51 130Z" fill="#213041" fill-opacity=".17"/>
            <path d="M-66 48 Q-79 85 -92 148 M66 48 Q79 85 92 148" stroke="#fff" opacity=".83" stroke-width="4" fill="none"/>
            <path d="M-62 48 Q-69 91 -89 148 M62 48 Q69 91 89 148" stroke="#425569" opacity=".47" stroke-width="4" fill="none"/>
          ` : `
            <path d="M-91 611 Q0 640 91 611 L79 634 Q0 659 -79 634Z" fill="url(#va-rim)"/>
            <path d="M-89 610 Q0 637 89 610" stroke="#fff" fill="none" stroke-width="4"/>
            <path d="M-43 635 Q0 647 43 635" stroke="#384752" fill="none" stroke-width="5"/>
          `}
          <path d="${edge}" stroke="#ff3a2b" stroke-width="16" fill="none" opacity=".31"/>
          <path d="${edge}" stroke="#ff4e3d" stroke-width="8" fill="none"/>
          <path d="${edge}" stroke="#ffe2cc" stroke-width="2.8" fill="none"/>
        </g>
      </g>
    </g>`;
  }

  function roof() {
    return `
      <path d="M-89 265 Q0 244 89 265 Q99 364 88 456 Q0 476 -88 456 Q-99 364 -89 265Z" fill="url(#va-roof)" stroke="#c7d3db" stroke-width="2"/>
      ${bothSides(() => `
        <path d="M109 166 Q80 292 85 368 Q81 449 108 572" fill="none" stroke="#f8fafb" stroke-width="7"/>
        <path d="M113 166 Q84 292 89 368 Q85 449 112 572" fill="none" stroke="#596d7b" stroke-width="2.4"/>
        <path d="M107 169 Q76 296 81 368 Q77 449 106 572" fill="none" stroke="#c0cbd3" stroke-width="1.7"/>
      `)}
      <path d="M-65 281 Q0 272 65 281 Q71 282 71 289 V345 Q71 353 64 353 Q0 350 -64 353 Q-71 353 -71 345 V289 Q-71 282 -65 281" fill="#0e1822" stroke="#fff" stroke-width="2"/>
      <path d="M-64 285 Q0 277 64 285 Q67 285 67 290 V346 Q67 349 63 349 Q0 346 -63 349 Q-67 349 -67 346 V290 Q-67 285 -64 285" fill="url(#va-glass)" stroke="#485a6a" stroke-width="1"/>
      <path d="M-61 285 L-23 282 L-52 348 L-65 347 L-65 289Z" fill="#eaf7ff" opacity=".1"/>
      <path d="M51 284 L60 285 L30 348 L22 348Z" fill="#eaf7ff" opacity=".07"/>
      <path d="M-62 350 Q0 347 62 350" fill="none" stroke="#9dafbd" stroke-width="1.6"/>
      <path d="M-3 409 Q-1 396 3 409 L8 437 Q0 442 -8 437Z" fill="url(#va-side)" stroke="#a6b6c2" stroke-width="1"/>
    `;
  }

  function leaf(index, rear) {
    const hinge = rear ? 363 : 191;
    const y = rear ? 475 : 327;
    const body = rear
      ? 'M89 363 H134 L133 494 Q128 506 112 521 L99 500 L90 453Z'
      : 'M108 188 L133 193 L134 359 H90 L92 266Z';
    const pane = rear
      ? 'M93 368 H120 L119 483 L110 502 L97 455Z'
      : 'M110 201 L120 216 L120 352 H93 L96 265Z';
    return `
      <g transform="translate(126 ${hinge})"><g class="va-leaf" data-part="${index}"><g transform="translate(-126 -${hinge})">
        <path d="${body}" fill="#030a10" transform="translate(-3 4)" class="va-depth"/>
        <path d="${body}" fill="url(#va-side)" stroke="#556977" stroke-width="1.7"/>
        <path d="${pane}" fill="url(#va-windows)" stroke="#0a1220" stroke-width="4" stroke-linejoin="round"/>
        <path d="M123 ${rear ? 366 : 211} V${rear ? 486 : 354}" stroke="#fff" stroke-width="2.4"/>
        <path d="M131 ${rear ? 368 : 198} V${rear ? 491 : 353}" stroke="#576a78" stroke-width="1.7"/>
        ${rear ? `
          <path d="M94 369 H120 V377 H94Z M96 450 L119 463 V469 L97 458Z" fill="#0a121c"/>
          <path d="M95 392 L119 374 V399 L96 418Z" fill="#c9e5f8" opacity=".14"/>
        ` : `
          <path d="M94 345 H120 V353 H94Z M109 200 L121 210 L120 241Z" fill="#080f18"/>
          <path d="M96 273 L120 247 V282 L94 306Z" fill="#c9e5f8" opacity=".15"/>
          <path d="M116 215 Q132 224 148 226 L148 241 Q140 242 117 232Z" fill="#182631"/>
          <path d="M132 226 Q145 217 161 231 Q168 238 166 247 L161 251 Q147 241 132 241Z" fill="url(#va-rim)" stroke="#364955" stroke-width="2"/>
          <path d="M135 241 Q148 239 164 249" fill="none" stroke="#192b35" stroke-width="4"/>
          <path d="M144 226 Q158 228 163 239" stroke="#fff" stroke-width="2.5" fill="none"/>
        `}
        <rect x="125" y="${y-13}" width="10" height="27" rx="5" fill="#4f6370"/>
        <rect x="126" y="${y-13}" width="8" height="24" rx="4" fill="url(#va-rim)" stroke="#97aab8"/>
        <path d="M128 ${y-8} V${y+6}" stroke="#fff" stroke-width="2" stroke-linecap="round"/>
        <path d="${body}" class="va-edge" fill="#ff634b" fill-opacity=".42" stroke="#ff4936" stroke-width="7" stroke-linejoin="round"/>
        <path d="${body}" class="va-seam" fill="none" stroke="#ffd4c0" stroke-width="2"/>
      </g></g></g>`;
  }

  // Each door pivots about its own forward hinge, then its containing group
  // mirrors that movement to the correct side of the vehicle.
  const styles = `
    .va-vehicle{display:block;width:100%;height:100%;pointer-events:none;overflow:hidden}
    .va-vehicle .va-leaf{transform-origin:0 0;transition:transform .44s cubic-bezier(.23,.78,.21,1)}
    .va-vehicle .va-leaf.va-open{transform:rotate(-59deg)}
    .va-vehicle .va-depth,.va-vehicle .va-lit,.va-vehicle .va-seam,.va-vehicle .va-edge,
    .va-vehicle .va-lit-lamp,.va-vehicle .va-no-lights,.va-vehicle .va-mark{opacity:0;transition:opacity .2s ease}
    .va-vehicle .va-tail-lit{opacity:.15;transition:opacity .2s ease}
    .va-vehicle .va-open .va-depth{opacity:.83}
    .va-vehicle .va-open .va-seam,.va-vehicle .va-open .va-edge,.va-vehicle .va-lit.va-open,
    .va-vehicle.va-on .va-lit-lamp,.va-vehicle.va-on .va-tail-lit,.va-vehicle.va-unread .va-no-lights,
    .va-vehicle .va-closed .va-ok,.va-vehicle .va-unknown .va-q,.va-vehicle .va-open .va-warn{opacity:1}
    .reduce .va-vehicle *, .va-vehicle.va-initial *{transition:none!important}
    @media(prefers-reduced-motion:reduce){.va-vehicle *{transition:none!important}}
  `;

  function indicator(i, y) {
    return `<g transform="translate(152 ${y})" data-lamp="${i}">
      <g class="va-mark va-ok">
        <rect x="-3" y="-32" width="6" height="64" rx="3" fill="var(--accent, #71dbff)" opacity=".88"/>
      </g>
      <g class="va-mark va-q">
        <path d="M0 -31V35" stroke="#97a3af" stroke-width="5" stroke-dasharray="9 12" stroke-linecap="round" opacity=".67"/>
      </g>
      <g class="va-mark va-warn">
        <rect x="-9" y="-36" width="18" height="72" rx="8" fill="#ff3526" filter="url(#va-blur)" opacity=".74"/>
        <rect x="-4" y="-36" width="8" height="72" rx="4" fill="#ff6856"/>
      </g>
    </g>`;
  }


  // Short bonnet and a flat, full-length roof. The vertical rear glass and
  // tailgate lift together around the hinge at the top of the hatch.
  const altoShell='M0 4 Q74 4 111 13 Q142 18 145 56 L151 171 V610 Q151 667 136 683 Q127 697 0 697 Q-127 697 -136 683 Q-151 667 -151 610 V171 L-145 56 Q-142 18 -111 13 Q-74 4 0 4Z';
  const altoHood='M-77 35 Q0 40 77 35 L111 63 121 129 Q0 111 -121 129 L-111 63Z';
  const altoHatch='M-114 558 Q0 571 114 558 L128 641 Q127 664 109 670 Q0 682 -109 670 Q-127 664 -128 641Z';
  function altoNose() {
    return `
      <path d="M-138 59 Q-132 11 -80 11 Q0 5 80 11 Q132 11 138 59 L120 133 H-120Z" fill="url(#va-bonnet)"/>
      <path d="M-110 20 Q0 6 110 20" fill="none" stroke="#fff" stroke-width="3" opacity=".82"/>
      <path d="M-76 33 Q0 37 76 33" fill="none" stroke="#455362" stroke-width="2.2"/>
      <path d="M-74 37 Q0 41 74 37" fill="none" stroke="#fff" stroke-width="2.2" opacity=".77"/>
      <path d="M-64 28V17 M-52 28V17 M-40 28V17 M-28 28V17 M28 24H61" stroke="#15212b" stroke-width="7" stroke-linecap="round"/>
      <g transform="translate(0 23) rotate(180) scale(1.13 .82)">
        <path d="M0-10 12-3 7 0 0-4 -2-3 12 4 0 10 -12 3 -7 0 0 4 2 3 -12-4Z" fill="url(#va-steel)" stroke="#192735" stroke-width="1.5"/>
      </g>
      ${bothSides(()=>`
        <path d="M76 25 L113 18 Q134 17 138 35 L140 62 Q139 76 128 78 L88 59 Q77 55 76 46Z" fill="#192530" stroke="#526473" stroke-width="2.5"/>
        <path d="M81 29 115 23 Q129 20 132 35 L135 63 Q134 71 127 71 L86 52 Q80 48 81 29Z" fill="url(#va-headlamp-off)"/>
        <path d="M83 30 L91 29 93 51 84 46Z" fill="#c78141"/>
        <ellipse cx="113" cy="43" rx="18" ry="16" fill="url(#va-steel)" stroke="#273440" stroke-width="2"/>
        <circle cx="113" cy="43" r="11" fill="#44586b" stroke="#b4c7d7" stroke-width="2.8"/>
        <circle cx="113" cy="43" r="6" fill="#182738"/>
        <path d="M93 29 118 24 Q129 22 132 36" fill="none" stroke="#e0edff" stroke-width="2.6"/>
        <g class="va-lit-lamp">
          <path d="M95 28 114 23 Q129 20 132 35 L135 63 130 67 95 53Z" fill="url(#va-headlamp)"/>
          <ellipse cx="113" cy="43" rx="30" ry="23" fill="#b4e6ff" filter="url(#va-blur)"/>
          <ellipse cx="113" cy="43" rx="16" ry="14" fill="#f6ffff"/>
          <path d="M94 29 Q123 19 128 27 L134 53" stroke="#f8feff" stroke-width="4.5" stroke-linecap="round" fill="none"/>
        </g>
        <path d="M81 56 Q118 75 119 128 L130 130 Q124 81 112 69Z" fill="#405e74" opacity=".26"/>
        <path d="M84 58 Q106 74 114 127" fill="none" stroke="#fff" opacity=".86" stroke-width="3.6"/>
        <path d="M139 76 Q145 120 140 153" fill="none" stroke="#8093a1" stroke-width="2.6"/>
        <path d="M137 78 Q140 125 136 151" fill="none" stroke="#f6fbff" opacity=".82" stroke-width="2.3"/>
      `)}
      <path d="M-127 132 Q-127 126 -114 124 Q0 105 114 124 Q127 126 127 132 L105 238 Q0 225 -105 238Z" stroke="#536573" stroke-width="2.5" fill="#071321"/>
      <path d="M-120 137 Q0 113 120 137 L100 227 Q0 216 -100 227Z" fill="url(#va-windshield)"/>
      <path d="M-118 137 Q-76 126 -31 128 L-78 223 L-100 226Z M37 129 L72 131 25 222 -7 221Z" fill="#d9eeff" opacity=".11"/>
      <path d="M-116 137 Q0 114 116 137 M-99 225 Q0 213 99 225" stroke="#728da2" stroke-width="2.3" fill="none"/>
      <path d="M-110 137 -30 127 -18 132 M-27 132 76 126 88 135" fill="none" stroke="#071423" stroke-width="3.5" stroke-linecap="round"/>
      <path d="M-65 132 V140 M57 131 V137" stroke="#8799a8" stroke-width="2"/>
      <rect x="-16" y="207" width="32" height="9" rx="4" fill="#0d1a29"/>
    `;
  }

  function altoRoof() {
    return `
      <path d="M-105 225 Q0 213 105 225 C115 309 115 461 112 562 Q0 578 -112 562 C-115 461 -115 309 -105 225Z" fill="url(#va-roof)" stroke="#a4b4bf" stroke-width="2"/>
      <path d="M-94 232 Q0 221 94 232" stroke="#f5fcff" fill="none" stroke-width="3.5" opacity=".69"/>
      ${bothSides(()=>`
        <path d="M128 132 Q109 222 110 261 L116 562" fill="none" stroke="#f9fcff" stroke-width="6" opacity=".84"/>
        <path d="M131 136 Q113 223 114 259 L119 567" stroke="#374e60" fill="none" stroke-width="3.5"/>
        <path d="M128 141 Q108 225 108 260 L112 554" stroke="#b0c2d1" fill="none" stroke-width="2"/>
        <path d="M88 260 Q85 245 83 259 L86 524 Q88 542 92 528Z" fill="#435769" opacity=".13"/>
        <path d="M86 259 L89 526" fill="none" stroke="#fff" stroke-width="2.6" opacity=".6"/>
        <path d="M57 271 Q54 255 52 273 L54 522 Q57 537 59 521Z" fill="#435769" opacity=".08"/>
        <path d="M56 271 L57 518" fill="none" stroke="#fff" stroke-width="2" opacity=".48"/>
      `)}
      <path d="M-107 552 Q0 563 107 552" fill="none" stroke="#6f808d" stroke-width="2"/>
      <path d="M-107 548 Q0 559 107 548" fill="none" stroke="#fff" opacity=".69" stroke-width="3"/>
    `;
  }

  function altoLeaf(i,rearDoor) {
    const axis=rearDoor?356:165;
    const body=rearDoor?'M113 355 H151 L151 495 Q147 512 122 536 L113 510Z':'M123 161 L151 167 V352 H111 L108 226Z';
    const glazing=rearDoor?'M117 362 H138 V481 Q136 496 122 509 L117 487Z':'M125 176 137 191 V343 H115 L113 230Z';
    return `<g transform="translate(143 ${axis})"><g class="va-leaf" data-part="${i}"><g transform="translate(-143 -${axis})">
      <path class="va-depth" d="${body}" transform="translate(-3 5)" fill="#020813"/>
      <path d="${body}" fill="url(#va-side)" stroke="#526676" stroke-width="1.8"/>
      <path d="${glazing}" fill="url(#va-windows)" stroke="#091624" stroke-width="4"/>
      <path d="M141 ${axis+9} V${rearDoor?479:344}" stroke="#f8fcff" stroke-width="2.6"/>
      <path d="M149 ${axis+11} V${rearDoor?490:345}" stroke="#475f71" stroke-width="1.7"/>
      ${rearDoor?`
        <path d="M116 365 H139 M117 475 137 463" stroke="#0c131c" stroke-width="6"/>
        <path d="M117 413 L137 389 V421 L117 447Z" fill="#ecf8ff" opacity=".14"/>
      `:`
        <path d="M115 339 H138 M123 185 136 213" fill="none" stroke="#07111a" stroke-width="6"/>
        <path d="M114 249 L137 220 V261 L114 284Z" fill="#eefaff" opacity=".15"/>
        <path d="M131 194 L162 208 160 222 130 209Z" fill="#101d2a"/>
        <path d="M151 210 Q158 201 178 206 Q192 210 190 229 L185 234 Q170 223 151 226Z" fill="url(#va-rim)" stroke="#283943" stroke-width="2.2"/>
        <path d="M152 225 Q165 221 187 232" fill="none" stroke="#0d1a23" stroke-width="4"/>
        <path d="M160 208 Q181 205 186 217" fill="none" stroke="#fff" stroke-width="2.5" opacity=".87"/>
      `}
      <g transform="translate(141 ${rearDoor?456:304})">
        <rect width="11" height="29" rx="5.5" fill="#44586c"/>
        <rect x="1" y="1" width="8" height="25" rx="4" fill="url(#va-rim)" stroke="#91a1ae"/>
      </g>
      <path d="${body}" class="va-edge" fill="#ff6448" fill-opacity=".41" stroke="#ff4936" stroke-width="7" stroke-linejoin="round"/>
      <path d="${body}" class="va-seam" stroke="#ffe2c8" fill="none" stroke-width="2"/>
    </g></g></g>`;
  }


  function liftGlass(){
    return `<path d="M-106 571 Q0 582 106 571 L118 627 Q119 640 104 641 Q0 652 -104 641 Q-119 640 -118 627Z" fill="url(#va-glass)" stroke="#0e1b25" stroke-width="6"/>
      <path d="M-103 575  -34 579 -69 642 -107 637 -115 630Z M53 578 83 576 45 643 19 644Z" fill="#ebf5fd" opacity=".094"/>
      ${Array.from({length:5},(_,i)=>`<path d="M-${105+i*2} ${582+i*11} Q0 ${591+i*12} ${105+i*2} ${582+i*11}" fill="none" stroke="#afc4d7" stroke-width="1.6" opacity=".23"/>`).join('')}
      <path d="M-24 579 H24 L18 587 H-18Z" stroke="#06101c" stroke-width="3" fill="#a31925"/>
      <path d="M-19 582 H19" stroke="#fc6e5b" stroke-width="1.7"/>
      <path d="M-118 645 Q0 663 118 645" fill="none" stroke="#f9feff" stroke-width="3" opacity=".78"/>
      <path d="M0 657 9 661 6 663 0 661 -2 662 9 664 0 669 -9 665 -6 663 0 665 2 664 -9 661Z" stroke="#344452" stroke-width="1" fill="url(#va-steel)"/>`;
  }
  function altoTail(){
    return `
      ${bothSides(()=>`
       <path d="M115 490 133 494 Q146 531 142 641 Q132 669 119 658 L114 575Z" fill="url(#va-side)" stroke="#667984" stroke-width="1.7"/>
       <path d="M121 537 133 516 136 579 121 594Z" fill="url(#va-windows)" stroke="#101c26" stroke-width="3"/>
       <path d="M136 588 136 654" stroke="#fdffff" opacity=".74" stroke-width="2"/>
       <path d="M41 681 126 673 123 686 49 692Z" fill="url(#va-tail)" stroke="#591823" stroke-width="2"/>
       <path d="M52 684 82 681 82 686 55 688Z" fill="url(#va-steel)" stroke="#622c27" stroke-width="1.3"/>
       <g class="va-tail-lit">
         <path d="M49 684 121 677 119 682 52 689Z" fill="url(#va-light)"/>
         <path d="M48 685 123 678" fill="none" stroke="#ff6255" stroke-width="13" filter="url(#va-blur)"/>
         <path d="M51 685 121 678" stroke="#fee1d6" stroke-width="2.6" stroke-linecap="round"/>
       </g>`)}
      <path d="M-36 686 H36 L31 694 H-31Z" fill="#142230" stroke="#bacad5" stroke-width="1.5"/>
      <path d="${altoHatch}" fill="url(#va-roof)" stroke="#516371" stroke-width="2.5"/>
      ${liftGlass()}`;
  }

  function altoLid(hood){
    const shape=hood?altoHood:altoHatch;
    const edge=hood?'M-106 61 L-77 35 Q0 40 77 35 L106 61':'M-126 649 Q-122 666 -109 670 Q0 682 109 670 Q122 666 126 649';
    const y=hood?-11:712;
    return `<g class="va-panel" data-panel="${hood?'hood':'trunk'}">
      <g transform="translate(0 ${y})">
        <path class="va-mark va-q" d="M-34 0 H34" stroke="#97a3af" stroke-dasharray="9 12" stroke-width="5" stroke-linecap="round"/>
        <path class="va-mark va-ok" d="M-31 0 H31" stroke="var(--accent,#71dbff)" stroke-width="6" stroke-linecap="round"/>
        <path class="va-mark va-warn" d="M-48 0 H48" stroke="#ff6959" stroke-width="8" stroke-linecap="round"/>
      </g>
      <g class="va-assembly" visibility="hidden">
        <path d="${shape}" fill="#0d151f" stroke="#ff5944" stroke-width="6"/>
        ${hood?`<g transform="translate(0 13) scale(1.06 .725)">${engineBay()}</g>`:`
          <path d="M-106 569 Q0 577 106 569 L117 639 Q119 655 97 660 Q0 669 -97 660 Q-119 655 -117 639Z" stroke="#667985" stroke-width="3" fill="url(#va-felt)"/>
          ${bothSides(()=>`
            <path d="M7 577 H96 L99 596 6 598Z" fill="url(#va-seat)" stroke="#607487" stroke-width="1.8"/>
            <path d="M103 591 Q87 595 84 614 L84 649 108 648 115 641Z" fill="#111b25" stroke="#596c7e" stroke-width="2.1"/>
            <path d="M96 644 V616 Q98 608 107 605" fill="none" stroke="#9baaba" stroke-width="2"/>
          `)}
          <path d="M-75 607 H75 V649 Q0 655 -75 649Z" fill="#162331" stroke="#44596b" stroke-width="2"/>
          ${Array.from({length:15},(_,i)=>`<path d="M${i*9-63} 613 V644" stroke="#3b4b5a" stroke-width="2.8" stroke-linecap="round"/>`).join('')}
          <path d="M-95 658 Q0 668 95 658" fill="none" stroke="url(#va-steel)" stroke-width="6"/>
          <rect x="-9" y="655" width="18" height="9" rx="2" stroke="#b6c0cf" stroke-width="2" fill="#0d141d"/>`}
        <path d="${edge}" fill="none" stroke="#ff7761" stroke-width="4.6" stroke-linecap="round"/>
        ${bothSides(()=>`<g class="va-strut" stroke-linecap="round">
          <path d="M0 0 H1" vector-effect="non-scaling-stroke" stroke="#070c16" stroke-width="3.8"/>
          <path d="M0 0 H1" vector-effect="non-scaling-stroke" stroke="#d5dde6" stroke-width="1.6"/>
          <path d="M0 0 H.55" vector-effect="non-scaling-stroke" stroke="#586d83" stroke-width="2.6"/>
        </g>`)}
        <g class="va-lid" stroke-linejoin="round">
          <path d="${shape}" fill="url(#va-bonnet)" stroke="#ff5841" stroke-width="7"/>
          ${hood?`<path d="M-77 44 Q0 48 77 44 L103 70 112 117 Q0 102 -112 117 L-103 70Z" stroke="#e6eff7" stroke-width="3" fill="#122333" fill-opacity=".14"/>
            <path d="M-81 49 -92 71 -104 118 M81 49 92 71 104 118" fill="none" stroke="#fff" opacity=".86" stroke-width="4"/>`:liftGlass()}
          <path d="${edge}" stroke="#ff4e3d" stroke-width="9" fill="none"/>
          <path d="${edge}" stroke="#ffdfce" stroke-width="3.2" fill="none"/>
        </g>
      </g>
    </g>`;
  }
  function altoVehicle(prefix) {
    const markup=`<svg class="va-vehicle va-initial" data-model="alto" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 644 844" preserveAspectRatio="xMidYMid meet" width="100%" height="100%" aria-hidden="true" focusable="false">
      <style>${styles}</style>
      ${paints}
      <g transform="translate(322 114)">
        <path d="${altoShell}" transform="translate(0 8)" stroke="#000" stroke-width="21" opacity=".7" filter="url(#va-shadow)"/>
        ${bothSides(i=>`
          <g class="va-lit-lamp">
            <path d="M86 34 23 -108 H225 L133 48Z" fill="url(#va-cone)" filter="url(#va-blur)"/>
            <ellipse cx="110" cy="28" rx="81" ry="87" fill="url(#va-beam)"/>
            <ellipse cx="113" cy="9" rx="44" ry="23" fill="url(#va-beam)"/>
          </g>
          <path class="va-no-lights" d="M66 0 Q113 3 133 13" fill="none" stroke="#93a0ac" stroke-dasharray="9 11" stroke-width="5" stroke-linecap="round"/>
          <path class="va-lit-lamp" d="M47 683 123 676" stroke="#ff343a" stroke-width="18" filter="url(#va-shadow)"/>
          <ellipse class="va-lit" data-lamp="${i}" cx="214" cy="270" rx="106" ry="84" fill="url(#va-puddle)"/>
          <ellipse class="va-lit" data-lamp="${i+2}" cx="208" cy="452" rx="107" ry="77" fill="url(#va-puddle)"/>
        `)}
        <path d="${altoShell}" fill="url(#va-pearl)" stroke="#697e8d" stroke-width="2"/>
        <g transform="translate(0 -35) scale(1.127 1.083)">${bothSides(cabin)}</g>
        ${altoNose()}${altoTail()}
        ${bothSides(i=>`<g transform="translate(17 0)">${indicator(i,287)}${indicator(i+2,446)}</g>`)}
        ${bothSides(i=>altoLeaf(i+2,true)+altoLeaf(i,false))}
        ${altoRoof()}${altoLid(true)}${altoLid(false)}
      </g>
    </svg>`;
    return markup.replace(/(id="|url\(#)va-/g,'$1'+prefix);
  }

  function vehicle(prefix) {
    const markup = `<svg class="va-vehicle va-initial" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 644 844" preserveAspectRatio="xMidYMid meet" width="100%" height="100%" aria-hidden="true" focusable="false">
      <style>${styles}</style>
      ${paints}
      <g transform="translate(322 114)">
      <path d="${shell}" transform="translate(0 8)" stroke="#000" stroke-width="23" opacity=".7" filter="url(#va-shadow)"/>
      ${bothSides(i => `
        <g class="va-lit-lamp">
          <path d="M65 31 L18 -108 H207 L109 41Z" fill="url(#va-cone)" filter="url(#va-blur)"/>
          <ellipse cx="88" cy="23" rx="83" ry="81" fill="url(#va-beam)"/>
          <ellipse cx="87" cy="8" rx="46" ry="23" fill="url(#va-beam)"/>
        </g>
        <path class="va-no-lights" d="M56 1Q92 3 112 15" fill="none" stroke="#8995a4" stroke-dasharray="9 11" stroke-width="5" stroke-linecap="round"/>
        <path class="va-lit-lamp" d="M56 671 L112 650" stroke="#ff303a" stroke-width="22" filter="url(#va-shadow)"/>
        <ellipse class="va-lit" data-lamp="${i}" cx="200" cy="287" rx="113" ry="81" fill="url(#va-puddle)"/>
        <ellipse class="va-lit" data-lamp="${i+2}" cx="193" cy="459" rx="107" ry="78" fill="url(#va-puddle)"/>
      `)}
      <path d="${shell}" fill="url(#va-pearl)" stroke="#657986" stroke-width="2"/>
      ${bothSides(cabin)}
      ${front()}${rear()}
      ${bothSides(i => indicator(i, 301) + indicator(i+2, 456))}
      ${bothSides(i => leaf(i+2,true)+leaf(i,false))}
      ${roof()}
      ${lid('hood')}${lid('trunk')}
      </g>
    </svg>`;
    return markup.replace(/(id="|url\(#)va-/g, '$1' + prefix);
  }

  function paintStops(svg, prefix) {
    const stops = [];
    for (const part of ['pearl','bonnet','roof','side','rim']) {
      const gradient = svg.querySelector('#' + prefix + part);
      gradient.querySelectorAll('stop').forEach(stop => {
        const original = stop.getAttribute('stop-color');
        const source = original.slice(1).match(/../g).map(hex => parseInt(hex,16));
        const luminosity = (.24 * source[0] + .65 * source[1] + .11 * source[2]) / 255;
        stops.push({stop, original, luminosity});
      });
    }
    return hex => {
      const color = hex.slice(1).match(/../g).map(part => parseInt(part,16));
      stops.forEach(({stop, original, luminosity:l}) => {
        if (hex === '#f3f5fa') { stop.setAttribute('stop-color', original); return; }
        // Let narrow highlights catch studio light on the darkest paints.
        const channel = color.map(v => Math.round(v * Math.pow(l,2.2) + (255-v) * .38 * Math.pow(l,24)));
        stop.setAttribute('stop-color','rgb(' + channel.join(',') + ')');
      });
    };
  }


  function panelController(svg, name, alto) {
    const root=svg.querySelector('[data-panel="'+name+'"]'), assembly=root.querySelector('.va-assembly');
    const hood=name==='hood', hinge=alto?(hood?125:561):(hood?158:581), limit=hood?-1.31:1.42;
    const rods=root.querySelectorAll('.va-strut');
    const lidGroup=root.querySelector('.va-lid');
    const skins=alto?null:Array.from(lidGroup.querySelectorAll('path'), p=>[p,p.getAttribute('d')]);
    const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
    let frame=0, phase=0, prior;
    function render(){
      assembly.setAttribute('visibility',phase>0?'visible':'hidden');
      if(!phase)return;
      // Rotate each sheet-metal control point around the cross-car hinge, then
      // project from a camera 1,800 drawing units above the middle of the roof.
      const angle=limit*phase, sin=Math.sin(angle), cos=Math.cos(angle);
      function project(x,y){
        const offset=y-hinge, magnify=1800/(1800-offset*sin);
        return [x*magnify,350+(hinge+offset*cos-350)*magnify];
      }
      // The Alto's glass and hatch travel as one. An affine approximation
      // of the centre-plane projection updates a single SVG transform per lid.
      if(alto){
        const end=hood?35:676;
        const y=project(0,end)[1],sy=(y-hinge)/(end-hinge),sx=1800/(1800-(end-hinge)*.5*sin);
        lidGroup.setAttribute('transform','matrix('+sx+' 0 0 '+sy+' 0 '+(hinge*(1-sy))+')');
      }else skins.forEach(([p,d])=>p.setAttribute('d',d.replace(/(-?\d+) (-?\d+)/g,(_,x,y)=>{
        const point=project(+x,+y);
        return point[0].toFixed(2)+' '+point[1].toFixed(2);
      })));
      const mx=alto?(hood?104:108):(hood?98:95), my=alto?(hood?73:641):(hood?77:641);
      const [tipX,tipY]=alto?(hood?project(94,84):project(98,625)):(hood?project(85,101):project(82,624));
      const dx=tipX-mx,dy=tipY-my;
      const rod='translate('+mx+' '+my+') rotate('+(Math.atan2(dy,dx)*180/Math.PI)+') scale('+Math.sqrt(dx*dx+dy*dy)+' 1)';
      rods.forEach(el=>el.setAttribute('transform',rod));
    }
    return raw=>{
      const state=typeof raw==='boolean'?raw:null;
      if(prior===state)return;
      prior=state;
      root.classList.toggle('va-open',state===true);
      root.classList.toggle('va-closed',state===false);
      root.classList.toggle('va-unknown',state===null);
      cancelAnimationFrame(frame);
      const from=phase,to=state===true?1:0;
      if(from===to||state===null||reduced.matches||document.documentElement.dataset.performance==='ultra'||svg.closest('.reduce')||svg.classList.contains('va-initial')){
        phase=to;render();return;
      }
      const start=performance.now(),duration=(to?590:480)*Math.abs(to-from);
      function step(now){
        const t=Math.min(1,Math.max(0,(now-start)/duration));
        phase=from+(to-from)*(t*t*(3-2*t));
        render();
        if(t<1)frame=requestAnimationFrame(step);
      }
      frame=requestAnimationFrame(step);
    };
  }

  window.installVehicleArt = function installVehicleArt(container) {
    const prefix='altis-vehicle-' + (++serial) + '-';
    const alto=!!(window.CarProfile && window.CarProfile.id==='alto');
    container.innerHTML=alto?altoVehicle(prefix):vehicle(prefix);
    const svg=container.firstElementChild, colorize=paintStops(svg,prefix);
    const groups=keys.map((_,i) => svg.querySelectorAll('[data-part="'+i+'"],[data-lamp="'+i+'"]'));
    const hood=panelController(svg,'hood',alto), trunk=panelController(svg,'trunk',alto);
    let previousColor = '', previous = {};
    function update(state, paintHex) {
      state = state || {};
      const hex = /^#[\da-f]{6}$/i.test(paintHex) ? paintHex.toLowerCase() : '#f3f5fa';
      if (previousColor !== hex) { colorize(hex); previousColor=hex; }
      keys.forEach((key,i) => {
        const value = typeof state[key] === 'boolean' ? state[key] : null;
        if (previous[key] === value) return;
        groups[i].forEach(element => {
          element.classList.toggle('va-open',value===true);
          element.classList.toggle('va-closed',value===false);
          element.classList.toggle('va-unknown',value===null);
        });
        previous[key]=value;
      });
      hood(state.hood);trunk(state.trunk);
      svg.classList.toggle('va-on',state.lights===true);
      svg.classList.toggle('va-unread',typeof state.lights!=='boolean');
    }
    update({});
    requestAnimationFrame(() => svg.classList.remove('va-initial'));
    return update;
  };
})();
