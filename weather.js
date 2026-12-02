(() => {
  const layer = document.getElementById('melliWeather');
  const controls = document.querySelectorAll('[data-weather-mode]');
  if (!layer || !controls.length) return;
  controls.forEach(button => {
    button.addEventListener('click', () => {
      const mode = button.dataset.weatherMode;
      layer.dataset.weather = mode;
      controls.forEach(item => {
        const active = item === button;
        item.classList.toggle('active', active);
        item.setAttribute('aria-pressed', String(active));
      });
    });
  });
})();