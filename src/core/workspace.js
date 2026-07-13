export function initWorkspace() {
  const btnFocus = document.getElementById('btn-focus');
  const btnFullscreen = document.getElementById('btn-fullscreen');
  const edgeTabs = document.querySelectorAll('.edge-tab');
  
  let focusMode = false;
  
  // Toggle Focus Mode
  btnFocus.addEventListener('click', () => {
    focusMode = !focusMode;
    if (focusMode) {
      document.body.classList.add('focus-mode');
      btnFocus.classList.add('active');
      btnFocus.textContent = 'Exit Focus';
    } else {
      document.body.classList.remove('focus-mode');
      btnFocus.classList.remove('active');
      btnFocus.textContent = 'Focus Canvas';
      // Close any temporarily opened panels
      document.querySelectorAll('.panel.temp-open').forEach(p => p.classList.remove('temp-open'));
      document.querySelectorAll('.edge-tab.hidden').forEach(t => t.classList.remove('hidden'));
    }
  });

  // Edge Tab Interactions
  edgeTabs.forEach(tab => {
    tab.addEventListener('click', () => {
      const targetId = tab.getAttribute('data-target');
      const targetPanel = document.getElementById(targetId);
      
      if (targetPanel) {
        // Close any other open panels
        document.querySelectorAll('.panel.temp-open').forEach(p => {
          if (p.id !== targetId) p.classList.remove('temp-open');
        });
        document.querySelectorAll('.edge-tab.hidden').forEach(t => {
          if (t.id !== tab.id) t.classList.remove('hidden');
        });

        // Toggle this panel
        const isCurrentlyOpen = targetPanel.classList.contains('temp-open');
        if (isCurrentlyOpen) {
          targetPanel.classList.remove('temp-open');
          tab.classList.remove('hidden');
        } else {
          targetPanel.classList.add('temp-open');
          tab.classList.add('hidden');
        }
      }
    });
  });

  // Fullscreen Mode
  btnFullscreen.addEventListener('click', () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(err => {
        console.warn('Fullscreen failed:', err);
      });
    } else {
      document.exitFullscreen();
    }
  });

  // Sync Fullscreen Button State
  document.addEventListener('fullscreenchange', () => {
    if (document.fullscreenElement) {
      btnFullscreen.classList.add('active');
      btnFullscreen.textContent = 'Exit Fullscreen';
    } else {
      btnFullscreen.classList.remove('active');
      btnFullscreen.textContent = 'Fullscreen';
    }
  });

  // Keyboard Shortcuts
  document.addEventListener('keydown', (e) => {
    // Ignore if an input is focused
    if (document.activeElement.tagName === 'INPUT' || document.activeElement.tagName === 'TEXTAREA' || document.activeElement.isContentEditable) {
      // Exception: Escape should unfocus inputs
      if (e.key === 'Escape') {
        document.activeElement.blur();
      }
      return;
    }

    if (e.key === 'f' || e.key === 'F') {
      if (e.shiftKey) {
        btnFullscreen.click();
      } else {
        btnFocus.click();
      }
      e.preventDefault();
    } else if (e.key === 'Escape') {
      if (document.fullscreenElement) {
        document.exitFullscreen();
      } else if (focusMode) {
        btnFocus.click(); // Exit focus mode
      } else {
        // Close any temp open panels
        document.querySelectorAll('.panel.temp-open').forEach(p => p.classList.remove('temp-open'));
        document.querySelectorAll('.edge-tab.hidden').forEach(t => t.classList.remove('hidden'));
      }
    } else if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
      e.preventDefault();
      document.getElementById('term-input')?.focus();
    }
  });
}
