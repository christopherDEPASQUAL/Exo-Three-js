import Experience from './classes/Experience.js';

const app = document.querySelector('#app') ?? document.body;
let canvas = document.querySelector('canvas.webgl');

if (!canvas) {
  canvas = document.createElement('canvas');
  canvas.className = 'webgl';
  app.appendChild(canvas);
}

const experience = new Experience(canvas);
const weatherPanel = document.createElement('div');

weatherPanel.className = 'weather-panel';
weatherPanel.innerHTML = `
  <div class="weather-panel__title">Meteo</div>
  <div class="weather-panel__actions">
    <button type="button" data-weather="clear">Clair</button>
    <button type="button" data-weather="rain">Pluie</button>
    <button type="button" data-weather="storm">Orage</button>
  </div>
`;
app.appendChild(weatherPanel);

const weatherButtons = [...weatherPanel.querySelectorAll('button[data-weather]')];
const syncWeatherButtons = () => {
  const activeWeather = experience.getWeather();

  for (const button of weatherButtons) {
    button.classList.toggle('is-active', button.dataset.weather === activeWeather);
  }
};

for (const button of weatherButtons) {
  button.addEventListener('click', () => {
    experience.setWeather(button.dataset.weather);
    syncWeatherButtons();
  });
}

syncWeatherButtons();
