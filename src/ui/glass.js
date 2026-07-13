export function initGlassTracking() {
  // We attach a single global listener to the document to minimize overhead.
  document.addEventListener('mousemove', (e) => {
    // Only query panels if the mouse moves, though caching them is better
    // if the DOM doesn't change often. For now, live querying allows panels
    // to mount/unmount cleanly.
    const panels = document.querySelectorAll('.liquid-glass');
    for (const panel of panels) {
      const rect = panel.getBoundingClientRect();
      
      // Calculate mouse position relative to the panel's top-left corner
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      
      // Update the CSS variables used by the radial-gradient pseudo-element
      panel.style.setProperty('--mouse-x', `${x}px`);
      panel.style.setProperty('--mouse-y', `${y}px`);
    }
  });
}
