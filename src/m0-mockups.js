const MOCKUP_HTML = `
  <div class="m0-top-left m0-panel">
    <span class="wordmark">MANAS</span>
    <span class="module-name">ECLIPSING BINARY OBSERVATORY</span>
  </div>

  <div class="m0-top-right m0-panel">
    <button class="m0-control-btn">PAUSE</button>
    <button class="m0-control-btn active">RUN</button>
    <span style="color: var(--text-dim); margin: 0 8px;">|</span>
    <span>1.0x</span>
    <button class="m0-control-btn">+</button>
    <button class="m0-control-btn">-</button>
    <span style="color: var(--text-dim); margin: 0 8px;">|</span>
    <span>EV 0.0</span>
  </div>

  <div class="m0-module-library m0-panel">
    <div class="m0-panel-title">MODULE LIBRARY</div>
    <div class="m0-lib-item">BLACK HOLE LAB</div>
    <div class="m0-lib-item">PULSAR SIGNAL LAB</div>
    <div class="m0-lib-item active">&#9656; ECLIPSING BINARY OBSERVATORY</div>
    <div class="m0-lib-item disabled">EXOPLANET TRANSIT LAB &mdash; OPTIONAL / NOT INSTALLED</div>
  </div>

  <div class="m0-instrument-panel m0-panel">
    <div class="m0-panel-title">MODULE</div>
    <div class="m0-telemetry-row" style="margin-bottom: 16px;">
      <span class="m0-telemetry-label">STATUS</span>
      <span class="m0-telemetry-alert">&#9679; RUNNING</span>
    </div>
    
    <div style="display: flex; gap: 8px; flex-wrap: wrap; margin-bottom: 24px;">
      <button class="m0-control-btn active">ALGOL</button>
      <button class="m0-control-btn">TWINS</button>
      <button class="m0-control-btn">GRAZING</button>
      <button class="m0-control-btn">FACE-ON</button>
    </div>

    <div class="m0-panel-title">PARAMETERS</div>
    <div class="m0-param-row"><span class="m0-param-label">Mass 1</span><div class="m0-slider"><div class="m0-slider-thumb" style="left: 37%"></div></div><span class="m0-param-val">3.70</span><span class="m0-param-unit">M&#9737;</span></div>
    <div class="m0-param-row"><span class="m0-param-label">Mass 2</span><div class="m0-slider"><div class="m0-slider-thumb" style="left: 8%"></div></div><span class="m0-param-val">0.80</span><span class="m0-param-unit">M&#9737;</span></div>
    <div class="m0-param-row"><span class="m0-param-label">Radius 1</span><div class="m0-slider"><div class="m0-slider-thumb" style="left: 58%"></div></div><span class="m0-param-val">2.90</span><span class="m0-param-unit">R&#9737;</span></div>
    <div class="m0-param-row"><span class="m0-param-label">Radius 2</span><div class="m0-slider"><div class="m0-slider-thumb" style="left: 70%"></div></div><span class="m0-param-val">3.50</span><span class="m0-param-unit">R&#9737;</span></div>
    <div class="m0-param-row"><span class="m0-param-label">Temp 1</span><div class="m0-slider"><div class="m0-slider-thumb" style="left: 100%"></div></div><span class="m0-param-val">12000</span><span class="m0-param-unit">K</span></div>
    <div class="m0-param-row"><span class="m0-param-label">Temp 2</span><div class="m0-slider"><div class="m0-slider-thumb" style="left: 16%"></div></div><span class="m0-param-val">4500</span><span class="m0-param-unit">K</span></div>
    <div class="m0-param-row"><span class="m0-param-label">Separation</span><div class="m0-slider"><div class="m0-slider-thumb" style="left: 27%"></div></div><span class="m0-param-val">14.0</span><span class="m0-param-unit">R&#9737;</span></div>
    <div class="m0-param-row" style="margin-bottom: 24px;"><span class="m0-param-label">Inclination</span><div class="m0-slider"><div class="m0-slider-thumb" style="left: 91%"></div></div><span class="m0-param-val">82.0</span><span class="m0-param-unit">&deg;</span></div>

    <div class="m0-panel-title">TELEMETRY</div>
    <div class="m0-telemetry-row"><span class="m0-telemetry-label">PERIOD</span><span class="m0-telemetry-val">2.87 d</span></div>
    <div class="m0-telemetry-row"><span class="m0-telemetry-label">ORBITAL V1</span><span class="m0-telemetry-val">44 km/s</span></div>
    <div class="m0-telemetry-row"><span class="m0-telemetry-label">ORBITAL V2</span><span class="m0-telemetry-val">205 km/s</span></div>
    <div class="m0-telemetry-row"><span class="m0-telemetry-label">MIN SEP (&Delta;min)</span><span class="m0-telemetry-val">1.94 R&#9737;</span></div>
    <div class="m0-telemetry-row"><span class="m0-telemetry-label">CONTACT (R1+R2)</span><span class="m0-telemetry-val">6.40 R&#9737;</span></div>
    <div class="m0-telemetry-row"><span class="m0-telemetry-label">ECLIPSE STATUS</span><span class="m0-telemetry-alert">&#9679; PRIMARY</span></div>
    <div class="m0-telemetry-row"><span class="m0-telemetry-label">NORM FLUX (F)</span><span class="m0-telemetry-val">0.681</span></div>
    <div class="m0-telemetry-row" style="margin-bottom: 24px;"><span class="m0-telemetry-label">L1 / L2 RATIO</span><span class="m0-telemetry-val">34.2</span></div>

    <div class="m0-provenance">
      <span class="m0-prov-tag">COMPUTED:</span> Kepler orbit &middot; projected overlap &middot; normalized flux<br/>
      <span class="m0-prov-tag">ILLUSTRATIVE:</span> stellar granulation &middot; corona &middot; display scale<br/>
      <span class="m0-prov-tag">NOT MODELED:</span> tidal distortion &middot; mass transfer &middot; eccentric orbit
    </div>
  </div>

  <div class="m0-terminal m0-panel">
    <div class="m0-panel-title">CONSOLE</div>
    <div class="m0-term-log">
      <div class="m0-term-line"><span class="m0-term-cmd">&gt; load binary</span></div>
      <div class="m0-term-line">ECLIPSING BINARY OBSERVATORY loaded.</div>
      <div class="m0-term-line"><span class="m0-term-cmd">&gt; preset algol</span></div>
      <div class="m0-term-line">ALGOL applied &mdash; eclipse geometry active.</div>
      <div class="m0-term-line"><span class="m0-term-cmd">&gt; set inc 82</span></div>
      <div class="m0-term-line">Inclination = 82.0&deg; &mdash; eclipses occur.</div>
    </div>
    <div class="m0-term-input-row">
      <span class="m0-term-prompt">&#9656;</span>
      <span class="m0-term-input">type a command...</span>
    </div>
  </div>

  <div class="m0-chart m0-panel">
    <div class="m0-chart-title">NORMALIZED FLUX F(t)</div>
    <div class="m0-chart-canvas">
      <div class="m0-fake-trace">
        <svg preserveAspectRatio="none" viewBox="0 0 100 100">
          <path d="M 0,20 L 15,20 Q 20,20 22,50 Q 25,80 30,80 Q 35,80 38,50 Q 40,20 45,20 L 65,20 Q 70,20 72,25 Q 75,30 80,30 Q 85,30 88,25 Q 90,20 95,20 L 100,20" 
                fill="none" stroke="var(--accent)" stroke-width="2" vector-effect="non-scaling-stroke" />
          <path d="M 0,20 L 15,20 Q 20,20 22,50 Q 25,80 30,80 Q 35,80 38,50 Q 40,20 45,20 L 65,20 Q 70,20 72,25 Q 75,30 80,30 Q 85,30 88,25 Q 90,20 95,20 L 100,20 L 100,100 L 0,100 Z" 
                fill="var(--accent)" opacity="0.1" />
          <!-- grid lines -->
          <line x1="0" y1="20" x2="100" y2="20" stroke="var(--line)" stroke-width="1" vector-effect="non-scaling-stroke" />
          <line x1="0" y1="50" x2="100" y2="50" stroke="var(--line)" stroke-width="1" vector-effect="non-scaling-stroke" />
          <line x1="0" y1="80" x2="100" y2="80" stroke="var(--line)" stroke-width="1" vector-effect="non-scaling-stroke" />
          <!-- time marker -->
          <line x1="30" y1="0" x2="30" y2="100" stroke="#FF6B6B" stroke-width="1.5" vector-effect="non-scaling-stroke" />
        </svg>
      </div>
    </div>
  </div>
`;

export function initM0Switcher() {
  const switcher = document.createElement('div');
  switcher.id = 'm0-switcher';
  switcher.style.cssText = `
    position: fixed;
    top: 8px;
    left: 50%;
    transform: translateX(-50%);
    z-index: 9999;
    display: flex;
    gap: 8px;
    background: #000;
    padding: 8px;
    border: 1px solid #333;
    border-radius: 8px;
    font-family: sans-serif;
    font-size: 12px;
    pointer-events: auto;
  `;
  
  switcher.innerHTML = `
    <style>
      #m0-switcher button {
        background: #222;
        color: #fff;
        border: 1px solid #555;
        padding: 4px 8px;
        border-radius: 4px;
        cursor: pointer;
      }
      #m0-switcher button.active {
        background: #007aff;
        border-color: #007aff;
      }
    </style>
    <button id="m0-btn-live" class="active">Live App</button>
    <button id="m0-btn-a">Mockup A (Instrument)</button>
    <button id="m0-btn-b">Mockup B (Observatory)</button>
  `;
  document.body.appendChild(switcher);

  const container = document.createElement('div');
  container.id = 'm0-container';
  container.style.display = 'none';
  container.innerHTML = MOCKUP_HTML;
  document.body.appendChild(container);

  const liveUi = document.getElementById('ui');
  const cssLink = document.getElementById('m0-css');

  document.getElementById('m0-btn-live').addEventListener('click', () => {
    document.querySelectorAll('#m0-switcher button').forEach(b => b.classList.remove('active'));
    document.getElementById('m0-btn-live').classList.add('active');
    
    liveUi.style.display = '';
    container.style.display = 'none';
    if (cssLink) cssLink.disabled = true;
  });

  document.getElementById('m0-btn-a').addEventListener('click', () => {
    document.querySelectorAll('#m0-switcher button').forEach(b => b.classList.remove('active'));
    document.getElementById('m0-btn-a').classList.add('active');
    
    liveUi.style.display = 'none';
    container.className = 'mockup-a';
    container.style.display = '';
    if (cssLink) cssLink.disabled = false;
  });

  document.getElementById('m0-btn-b').addEventListener('click', () => {
    document.querySelectorAll('#m0-switcher button').forEach(b => b.classList.remove('active'));
    document.getElementById('m0-btn-b').classList.add('active');
    
    liveUi.style.display = 'none';
    container.className = 'mockup-b';
    container.style.display = '';
    if (cssLink) cssLink.disabled = false;
  });
}
