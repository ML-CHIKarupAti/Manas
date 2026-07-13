export function initTerminal() {
  const input = document.getElementById('term-input');
  const log = document.getElementById('term-log');
  
  if (!input || !log) return;

  function printLine(text, isCmd = false) {
    const line = document.createElement('div');
    line.className = 'console-line';
    if (isCmd) {
      line.innerHTML = `<span class="console-cmd">> ${text}</span>`;
    } else {
      line.textContent = text;
    }
    log.appendChild(line);
    log.scrollTop = log.scrollHeight;
  }

  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      const rawCmd = input.value;
      const cmd = rawCmd.trim().toLowerCase();
      if (!cmd) return;
      
      printLine(rawCmd, true);
      input.value = '';

      switch(cmd) {
        case 'view normal':
          if (document.body.classList.contains('focus-mode')) {
            document.getElementById('btn-focus').click();
            printLine('Workspace state: NORMAL');
          } else {
            printLine('Already in normal view.');
          }
          break;
        case 'view focus':
          if (!document.body.classList.contains('focus-mode')) {
            document.getElementById('btn-focus').click();
            printLine('Workspace state: FOCUS CANVAS');
          } else {
            printLine('Already in focus view.');
          }
          break;
        case 'fullscreen':
          if (!document.fullscreenElement) {
            document.getElementById('btn-fullscreen').click();
            printLine('Fullscreen requires a direct button press in this browser.');
          } else {
            printLine('Already in fullscreen.');
          }
          break;
        case 'exit fullscreen':
          if (document.fullscreenElement) {
            document.exitFullscreen();
            printLine('Exited fullscreen.');
          } else {
            printLine('Not in fullscreen.');
          }
          break;
        default:
          printLine(`Command not found: ${cmd}`);
      }
    }
  });
}
