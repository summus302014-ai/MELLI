(() => {
  const layer=document.getElementById('melliWeather');
  const controls=document.querySelectorAll('[data-weather-mode]');
  if(!layer||!controls.length)return;
  const setWeather=mode=>{
    layer.dataset.weather=mode;
    controls.forEach(button=>{
      const active=button.dataset.weatherMode===mode;
      button.classList.toggle('active',active);
      button.setAttribute('aria-pressed',String(active));
    });
  };
  controls.forEach(button=>button.addEventListener('click',()=>setWeather(button.dataset.weatherMode)));
  setWeather('sun');
})();