import * as THREE from 'three';

const ambienceSettings = {
  enabled: true,
  rainVolume: 0.3,
  windVolume: 0.22,
};

export default class AmbienceAudio {
  constructor(camera) {
    this.camera = camera;
    this.listener = new THREE.AudioListener();
    this.loader = new THREE.AudioLoader();
    this.settings = ambienceSettings;
    this.sounds = [];
    this.hasUserGesture = false;
    this.isReady = false;
    this.boundStart = this.start.bind(this);

    this.camera.add(this.listener);
    this.initSounds();
    this.bindUserGesture();
  }

  initSounds() {
    const rain = new THREE.Audio(this.listener);
    const wind = new THREE.Audio(this.listener);

    this.sounds.push(
      {
        audio: rain,
        path: './src/assets/audio/liecio-light-rain-109591.mp3',
        volume: () => this.settings.rainVolume,
      },
      {
        audio: wind,
        path: './src/assets/audio/dragon-studio-winter-wind-402331.mp3',
        volume: () => this.settings.windVolume,
      },
    );

    let loadedCount = 0;
    const onLoaded = () => {
      loadedCount += 1;
      if (loadedCount === this.sounds.length) {
        this.isReady = true;
        if (this.hasUserGesture) {
          this.start();
        }
      }
    };

    for (const sound of this.sounds) {
      this.loader.load(sound.path, (buffer) => {
        sound.audio.setBuffer(buffer);
        sound.audio.setLoop(true);
        sound.audio.setVolume(sound.volume());
        onLoaded();
      });
    }
  }

  bindUserGesture() {
    window.addEventListener('pointerdown', this.boundStart, { once: true });
    window.addEventListener('keydown', this.boundStart, { once: true });
  }

  start() {
    this.hasUserGesture = true;

    if (!this.isReady || !this.settings.enabled) {
      return;
    }

    this.listener.context.resume();

    for (const sound of this.sounds) {
      if (sound.audio.buffer && !sound.audio.isPlaying) {
        sound.audio.setVolume(sound.volume());
        sound.audio.play();
      }
    }
  }

  stop() {
    for (const sound of this.sounds) {
      if (sound.audio.isPlaying) {
        sound.audio.stop();
      }
    }
  }

  applyWeatherMix(config) {
    this.settings.enabled = config.enabled;
    this.settings.rainVolume = config.rainVolume;
    this.settings.windVolume = config.windVolume;

    if (!this.settings.enabled) {
      this.stop();
      return;
    }

    for (const sound of this.sounds) {
      if (sound.audio.buffer) {
        sound.audio.setVolume(sound.volume());
      }
    }

    if (this.hasUserGesture) {
      this.start();
    }
  }

  destroy() {
    this.stop();
    window.removeEventListener('pointerdown', this.boundStart);
    window.removeEventListener('keydown', this.boundStart);
    this.camera.remove(this.listener);
  }
}
