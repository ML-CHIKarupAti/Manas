// Telemetry panel. Rows are [label, value] pairs; value may carry a css class.

const body = () => document.getElementById('telemetry-body');
const prov = () => document.getElementById('provenance');

export function setTelemetry(rows) {
  let html = '<table>';
  for (const r of rows) {
    if (r.length === 1) {
      html += `<tr><td class="sect" colspan="2">${esc(r[0])}</td></tr>`;
    } else {
      const cls = r[2] ? ` ${r[2]}` : '';
      html += `<tr><td class="k">${esc(r[0])}</td><td class="v${cls}">${esc(r[1])}</td></tr>`;
    }
  }
  html += '</table>';
  body().innerHTML = html;
}

export function setTelemetryIdle(text) {
  body().innerHTML = `<div class="dim">${text}</div>`;
}

export function setProvenance(text) {
  const p = prov();
  if (p) p.textContent = text;
}

export function setChartTitle(text) {
  const el = document.getElementById('chart-title');
  if (el) el.textContent = text;
}

function esc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
