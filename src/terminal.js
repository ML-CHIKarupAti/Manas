// Restricted command console. Exact-match commands plus a small set of
// registered parameterized patterns (e.g. "set period 0.5"). Anything else
// returns exactly: Unknown command. Type help.

export class Terminal {
  constructor(logEl, inputEl) {
    this.logEl = logEl;
    this.inputEl = inputEl;
    this.commands = new Map(); // normalized string -> { fn, help, scope }
    this.patterns = []; // { re, fn, help, scope }
    this.history = [];
    this.historyIdx = -1;

    inputEl.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        const line = inputEl.value;
        inputEl.value = '';
        if (line.trim()) {
          this.history.push(line);
          this.historyIdx = this.history.length;
          this.exec(line);
        }
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        if (this.historyIdx > 0) inputEl.value = this.history[--this.historyIdx];
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        if (this.historyIdx < this.history.length - 1) inputEl.value = this.history[++this.historyIdx];
        else { this.historyIdx = this.history.length; inputEl.value = ''; }
      }
    });

    // Click anywhere on the log focuses the input.
    logEl.addEventListener('mousedown', () => setTimeout(() => inputEl.focus(), 0));
  }

  register(cmd, fn, help, scope = 'global') {
    this.commands.set(cmd, { fn, help, scope });
  }

  registerPattern(re, fn, help, scope = 'global') {
    this.patterns.push({ re, fn, help, scope });
  }

  clearScope(scope) {
    for (const [k, v] of this.commands) if (v.scope === scope) this.commands.delete(k);
    this.patterns = this.patterns.filter((p) => p.scope !== scope);
  }

  exec(rawLine) {
    this.print(rawLine.trim(), 't-in');
    const line = rawLine.trim().toLowerCase().replace(/\s+/g, ' ');
    const cmd = this.commands.get(line);
    if (cmd) { cmd.fn(); return; }
    for (const p of this.patterns) {
      const m = line.match(p.re);
      if (m) { p.fn(m); return; }
    }
    this.print('Unknown command. Type help.', 't-err');
  }

  print(text, cls = 't-out') {
    const div = document.createElement('div');
    div.className = cls;
    div.textContent = text;
    this.logEl.appendChild(div);
    // Keep the log bounded.
    while (this.logEl.childNodes.length > 300) this.logEl.removeChild(this.logEl.firstChild);
    this.logEl.scrollTop = this.logEl.scrollHeight;
  }

  helpText() {
    const lines = [];
    const groups = new Map();
    for (const [k, v] of this.commands) {
      if (!groups.has(v.scope)) groups.set(v.scope, []);
      groups.get(v.scope).push([k, v.help]);
    }
    for (const p of this.patterns) {
      if (!groups.has(p.scope)) groups.set(p.scope, []);
      groups.get(p.scope).push(p.help); // help is [usage, desc]
    }
    for (const [scope, cmds] of groups) {
      lines.push(scope === 'global' ? 'GLOBAL' : scope.toUpperCase());
      for (const [usage, desc] of cmds) {
        lines.push('  ' + usage.padEnd(24) + (desc || ''));
      }
    }
    return lines.join('\n');
  }
}
