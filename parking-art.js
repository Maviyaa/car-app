// Rear sensor display. Orientation matches the physical car and never mirrors.
(() => {
  'use strict';
  const labels = ['Left', 'Mid-left', 'Mid-right', 'Right'];
  const keys = ['p1','p2','p3','p4'];
  let serial = 0;

  const pair = item => `<g transform="scale(-1 1)">${item}</g>${item}`;
  const ramp = (name, values, vertical=false, paint=false) =>
    `<linearGradient id="pa-${name}" ${vertical?'x1="0" y1="0" x2="0" y2="1"':''}>
      ${values.map(([offset, color])=>paint
        ? `<stop offset="${offset}%" data-metal="${color}"/>`
        : `<stop offset="${offset}%" stop-color="${color}"/>`).join('')}
    </linearGradient>`;
  // Paint values describe shade or added specular reflection, in percent.
  const paints = `<defs>
    ${ramp('body',[[0,28],[2,62],[6,111],[12,87],[26,101],[48,94],[72,100],[89,87],[94,109],[98,57],[100,26]],false,true)}
    ${ramp('roof',[[0,45],[5,117],[25,89],[54,97],[82,88],[99,132]],true,true)}
    ${ramp('deck',[[0,64],[12,111],[27,96],[59,86],[70,133],[74,71],[84,96],[100,75]],true,true)}
    ${ramp('bumper',[[0,65],[9,105],[26,114],[44,85],[59,77],[83,61],[94,99],[100,37]],true,true)}
    ${ramp('steel',[[0,'#435965'],[18,'#94aab9'],[36,'#f3faff'],[48,'#bdcfdb'],[61,'#516671'],[87,'#d7e3e9'],[100,'#33424b']],true)}
    ${ramp('glass',[[0,'#111826'],[19,'#263747'],[50,'#132333'],[84,'#080f19'],[100,'#314151']],true)}
    ${ramp('mirror',[[0,'#101924'],[27,'#233443'],[52,'#617786'],[73,'#1c2d3e'],[100,'#040d19']])}
    ${ramp('tire',[[0,'#03060b'],[22,'#0c1117'],[60,'#151b24'],[85,'#0a0f15'],[100,'#232b34']])}
    ${ramp('lens',[[0,'#600e1a'],[15,'#e33840'],[34,'#85121e'],[53,'#3c0e1c'],[82,'#b20717'],[100,'#520811']],true)}
    ${ramp('chrome',[[0,'#5f717d'],[9,'#e7f3f9'],[26,'#89939b'],[46,'#d5e1e9'],[54,'#fbfdff'],[73,'#8799aa'],[90,'#dee5ea'],[100,'#516573']])}
    <radialGradient id="pa-shadow"><stop stop-color="#000" stop-opacity=".93"/><stop offset=".57" stop-color="#000" stop-opacity=".5"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
    <radialGradient id="pa-reverse"><stop stop-color="#fff"/><stop offset=".24" stop-color="#d4f2ff" stop-opacity=".8"/><stop offset=".58" stop-color="#addefd" stop-opacity=".19"/><stop offset="1" stop-color="#91d4ff" stop-opacity="0"/></radialGradient>
    <linearGradient id="pa-cast" x1="0" x2="0" y1="0" y2="1"><stop stop-color="#d6ecff" stop-opacity=".16"/><stop offset="1" stop-color="#6bbee9" stop-opacity="0"/></linearGradient>
  </defs>`;
  const car = `<g transform="translate(310 0)" aria-hidden="true">
    <ellipse cy="234" rx="202" ry="23" fill="url(#pa-shadow)"/>
    ${pair(`
      <rect x="107" y="155" width="40" height="88" rx="10" fill="url(#pa-tire)" stroke="#04060a" stroke-width="2"/>
      <path d="M116 225V239 M125 225V241 M136 225V239" stroke="#000" stroke-width="2.5" opacity=".53"/>
      <path d="M116 93 L147 80 L166 81 L163 92 L126 100Z" fill="#121d27" stroke="#46505a" stroke-width="1.6"/>
      <path d="M138 87 L141 76 Q150 69 174 72 Q183 74 181 82 L177 89 Q158 95 138 87Z" fill="url(#pa-roof)" stroke="#233343" stroke-width="1.7"/>
      <path d="M144 79 Q155 74 175 77 Q180 79 175 86 Q161 90 143 86Z" fill="url(#pa-mirror)" stroke="#1c2632" stroke-width="2"/>
    `)}
    <path d="M0 9 Q89 8 100 24 Q117 44 133 94 Q146 104 151 122 Q157 142 154 170 Q160 185 151 215 L128 226 Q0 239 -128 226 L-151 215 Q-160 185 -154 170 Q-157 142 -151 122 Q-146 104 -133 94 Q-117 44 -100 24 Q-89 8 0 9Z" fill="url(#pa-body)" stroke="#71808c" stroke-width="1.4"/>
    <path d="M-98 25 Q-85 10 0 10 Q85 10 98 25 L103 44 Q0 32 -103 44Z" fill="url(#pa-roof)"/>
    <path d="M-89 21 Q0 8 89 21" fill="none" stroke="#edf8ff" opacity=".79" stroke-width="1.5"/>
    <path d="M-8 28 Q-7 16 -2 13 Q0 12 2 13 Q7 16 8 28Z" fill="url(#pa-body)" stroke="#526471" stroke-width="1.1"/>
    ${pair(`<path d="M93 20 Q113 43 126 94 L144 118 L130 107 Q104 45 93 20Z" fill="#223245" opacity=".39"/>
       <path d="M98 31 Q112 52 125 95" fill="none" stroke="#eff6ff" opacity=".8" stroke-width="2"/>`)}
    <path d="M-98 43 Q0 28 98 43 Q116 72 125 103 Q0 92 -125 103 Q-116 72 -98 43Z" stroke="#12202d" stroke-width="4.5" fill="url(#pa-glass)"/>
    <path d="M-94 45 Q-65 40 -22 39 L-85 98 L-120 101Z M50 40 L74 42 L17 94 H-6Z" fill="#a7d0ed" opacity=".09"/>
    ${pair(`<path d="M49 95 V81 Q49 75 55 75 H81 Q88 75 88 82 V97" fill="#050a10" opacity=".74"/>`)}
    ${Array.from({length:7},(_,i)=>`<path d="M-${98+3*i} ${50+i*7} Q0 ${36+i*7.9} ${98+3*i} ${50+i*7}" fill="none" stroke="#92abc0" stroke-width=".85" opacity=".22"/>`).join('')}
    <path d="M-27 97 L-23 90 H23 L27 97" fill="#080f18"/><path d="M-20 94H20" stroke="#9a2c30" stroke-width="2.8"/>
    <path d="M-126 104 Q0 88 126 104 L137 120 L111 146 L97 192 Q0 200 -97 192 L-111 146 L-137 120Z" fill="url(#pa-deck)" stroke="#546472" stroke-width="1.3"/>
    <path d="M-129 117 Q0 106 129 117 L117 122 Q0 117 -117 122Z" fill="url(#pa-body)"/>
    <path d="M-128 117 Q0 107 128 117" stroke="#fff" stroke-width="1.7" opacity=".72" fill="none"/>
    <path d="M-112 151 Q0 143 112 151 L94 190 Q0 196 -94 190Z" fill="url(#pa-body)"/>
    <path d="M-61 184 L-57 156 L-44 151 H44 L57 156 L61 184Z" fill="#26333e" opacity=".39"/>
    <path d="M-59 183 L-54 159 L-43 153 H43 L54 159 L59 183Z" fill="url(#pa-body)"/>
    <rect x="-46" y="154" width="92" height="30" rx="4" fill="#0b1018" stroke="#636f7b" stroke-width="2"/>
    <rect x="-42" y="157.5" width="84" height="23" rx="2" fill="none" stroke="#283340"/>
    <text x="0" y="175.7" font-family="Arial,sans-serif" font-style="italic" font-size="18" font-weight="800" text-anchor="middle" letter-spacing="1.4" fill="#f4f7fb">ALTIS</text>
    <path d="M-114 137 Q0 132 114 137 L104 149 Q0 147 -104 149Z" fill="url(#pa-steel)" stroke="#293743" stroke-width="1.3"/>
    <path d="M-93 139 Q0 135 93 139" fill="none" stroke="#f3f8fb" stroke-width="2"/>
    <g transform="translate(0 135)" stroke="url(#pa-chrome)" fill="none" stroke-width="2">
      <ellipse rx="16" ry="10.5" fill="#24303c" stroke-width="2.6"/>
      <ellipse rx="5" ry="9.8"/><path d="M-13 -5 C-12 2 12 2 13 -5"/>
    </g>
    ${pair(`
      <path d="M126 103 L136 107 L151 128 L134 129 L114 120Z" fill="url(#pa-body)"/>
      <path d="M57 132 L140 121 Q149 122 152 131 L153 153 L141 162 L77 158 L69 145Z" fill="url(#pa-lens)" stroke="#480b16" stroke-width="2"/>
      <path d="M66 135 L142 125 L148 131 L75 141Z" fill="#ff8171" opacity=".8"/>
      <path d="M75 140 L147 131 L147 151 L138 155 L82 153Z" fill="#500516"/>
      <path d="M76 139 L145 131 L145 151 L138 155 L84 154" fill="none" stroke="#ed303e" stroke-width="4.4" stroke-linejoin="round"/>
      <path d="M74 138 L145 130 L144 150 L138 153 L86 153" fill="none" stroke="#ff8e78" stroke-width="1.45"/>
      <path d="M80 143 L109 140 L106 151 L84 150Z" fill="url(#pa-steel)" stroke="#15202a" stroke-width="1.3"/>
      <path d="M116 139 L140 136 L139 147 L116 148Z" fill="#a4101d" stroke="#f24033" stroke-width="1.2"/>
      <path d="M124 123 L118 162" stroke="#320917" stroke-width="2.3"/>
      <path d="M143 164 L131 174 L125 189 L152 178 L152 155Z" fill="#293f55" opacity=".20"/>
      <path d="M132 169 L122 181" stroke="#f6fbfc" stroke-width="2.3" opacity=".7"/>
    `)}
    <path d="M-153 172 L-136 181 Q-132 187 -103 189 Q0 197 103 189 Q132 187 136 181 L153 172 Q159 188 151 215 L125 228 Q0 238 -125 228 L-151 215 Q-159 188 -153 172Z" fill="url(#pa-bumper)" stroke="#3d4d59" stroke-width="1.5"/>
    <path d="M-152 186 L-125 196 Q0 207 125 196 L152 186" fill="none" stroke="#f2f7fa" stroke-width="2" opacity=".67"/>
    <path d="M-122 224 L-108 215 Q0 224 108 215 L122 224 L101 232 Q0 239 -101 232Z" fill="#19212c" stroke="#111720" stroke-width="2"/>
    <path d="M-98 224 Q0 231 98 224" stroke="#5d6c78" fill="none" stroke-width="1.7"/>
    ${pair(`<path d="M108 208 L147 199 L142 211 L113 216Z" fill="#440614" stroke="#530c17" stroke-width="1.8"/>
      <path d="M111 209 L144 202 L140 208 L114 213Z" fill="#e62c37"/>
      <path d="M114 209 L141 203" stroke="#ff8178" stroke-width="1.7"/>
      <g class="pa-white">
        <path d="M80 143 L109 140 L106 151 L84 150Z" fill="#f4fcff"/>
        <ellipse cx="94" cy="145" rx="44" ry="29" fill="url(#pa-reverse)"/>
        <ellipse cx="94" cy="145" rx="49" ry="2" fill="url(#pa-reverse)"/>
        <path d="M78 238 L110 236 L166 285 L62 296Z" fill="url(#pa-cast)"/>
      </g>`)}
  </g>`;

  // Each sector spans a quarter of one elliptical sweep behind the bumper.
  function arc(index,radius) {
    const angle = -48+index*24, ry=radius*.70;
    const at = degrees => {
      const a=degrees*Math.PI/180;
      return (310+Math.sin(a)*radius).toFixed(1)+' '+(130+Math.cos(a)*ry).toFixed(1);
    };
    return 'M'+at(angle+1.7)+' A'+radius+' '+ry+' 0 0 0 '+at(angle+22.3);
  }

  function sector(label,index) {
    const center=77.5 + index*155;
    const pinX=310+[-123,-51,51,123][index], pinY=(index===0||index===3)?201:209;
    return `<g class="pa-sector" data-sensor="${keys[index]}" role="img">
      <circle cx="${pinX}" cy="${pinY}" r="4.1" fill="#142431" stroke="#35404f" stroke-width=".8"/>
      <circle cx="${pinX}" cy="${pinY}" r="2.6" fill="currentColor"/>
      ${[251,285,319,353].map((r,i)=>`<g class="pa-level" data-level="${i}">
        <path d="${arc(index,r)}" fill="none" class="pa-back"/>
        <path d="${arc(index,r)}" fill="none" class="pa-band"/>
      </g>`).join('')}
      <g transform="translate(${center} 0)" text-anchor="middle">
        <text y="411" class="pa-label">${label}</text>
        <text y="452" class="pa-distance"><tspan class="pa-number"></tspan><tspan class="pa-unit"> cm</tspan></text>
        <text y="451" class="pa-missing">No data</text>
      </g>
    </g>`;
  }
  function tint(svg) {
    const stops=Array.from(svg.querySelectorAll('[data-metal]'),s=>[s,Number(s.dataset.metal)/100]);
    let lastColor='';
    return color=>{
      if(!/^#[a-f\d]{6}$/i.test(color))color='#f3f5fa';
      if(lastColor===color)return;
      lastColor=color;
      const base=color.slice(1).match(/../g).map(s=>parseInt(s,16));
      for(const [stop,f] of stops){
        const channels=base.map((v,i)=>Math.min(255,Math.round(f<=1 ? v*f+(1-f)*[6,17,28][i] : v+(255-v)*Math.min(1,(f-1)*1.9))));
        stop.setAttribute('stop-color','rgb('+channels.join(',')+')');
      }
    };
  }
  window.installParkingArt=function installParkingArt(container){
    const id='altis-park-'+(++serial)+'-';
    const template=`<svg class="pa-render" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 620 480" width="100%" height="100%" preserveAspectRatio="xMidYMid meet" role="group" aria-label="Rear parking sensors">
      ${paints}${car}
      <path class="pa-dividers" d="M155 400 V456 M310 400 V456 M465 400 V456" stroke="#9eb7cc" stroke-opacity=".16" fill="none" stroke-width="1.5"/>
      ${labels.map(sector).join('')}
    </svg>`;
    container.innerHTML=template.replace(/(id="|url\(#)pa-/g,'$1'+id);
    const svg=container.firstElementChild;
    const paint=tint(svg);
    const channels=Array.from(svg.querySelectorAll('.pa-sector'),(group,index)=>{
      const number=group.querySelector('.pa-number');
      const levels=Array.from(group.querySelectorAll('.pa-level'));
      let previous;
      return raw=>{
        const cm=typeof raw==='number' && Number.isFinite(raw) && raw>=0 && raw<=2000 ? Math.round(raw) : null;
        if(previous===cm)return;
        previous=cm;
        const unavailable=cm===null;
        const strength=unavailable?0:cm<=35?4:cm<=60?3:cm<=80?2:1;
        group.setAttribute('data-range',unavailable?'missing':cm<=35?'near':cm<=80?'middle':'far');
        group.setAttribute('aria-label',labels[index]+(unavailable?', no data':', '+cm+' centimetres'));
        number.textContent=unavailable?'':String(cm);
        levels.forEach((level,i)=>level.classList.toggle('pa-active',i>=4-strength));
      };
    });
    function update(telemetry,paintHex){
      const t=telemetry||{};
      paint(paintHex);
      svg.setAttribute('data-reverse',t.reverse===true?'on':t.reverse===false?'off':'missing');
      svg.setAttribute('aria-label','Rear parking sensors, '+(t.reverse===true?'reverse selected':t.reverse===false?'reverse not selected':'reverse unknown'));
      channels.forEach((render,i)=>render(t[keys[i]]));
    }
    update({});
    return update;
  };
})();
