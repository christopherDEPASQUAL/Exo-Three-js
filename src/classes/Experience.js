import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import World from './World.js';

let instance = null;


// Les dimensions des fénêtres qui ouvrent la scène
const sizes = {
  width: window.innerWidth,
  height: window.innerHeight,
};

export default class Experience {
  constructor(canvas) {
    if (instance) {
      return instance;
    }

    instance = this;

    this.canvas = canvas;
    this.scene = new THREE.Scene();
    this.camera = null;
    this.renderer = null;
    this.controls = null;
    this.composer = null;
    this.renderPass = null;
    this.bloomPass = null;
    this.clock = new THREE.Clock();
    this.world = null;
    this.fps = 0;
    this.frameCount = 0;
    this.fpsSampleElapsed = 0.0;
    this.postProcessingSettings = {
      enabled: true,
      bloomStrength: 0.06,
      bloomRadius: 0.12,
      bloomThreshold: 0.94,
    };

    this.initCamera();
    this.initRenderer();
    this.initControls();
    this.initPostProcessing();
    this.initWorld();

    window.addEventListener('resize', this.resize);
    this.update();
  }

  // Initialisation de la caméra  
  initCamera() {
    this.camera = new THREE.PerspectiveCamera(60, sizes.width / sizes.height, 0.1, 1000.0);
    this.camera.position.set(35.0, 24.0, 42.0);
    this.camera.lookAt(0.0, 0.0, 0.0);
    this.scene.add(this.camera);
  }

  // Initialisation du renderer qui affichera la scène
  initRenderer() {
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
    });

    this.renderer.setSize(sizes.width, sizes.height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.9;
  }

  initControls() {
    this.controls = new OrbitControls(this.camera, this.canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.05;
    this.controls.target.set(0.0, 0.0, 0.0);
    this.controls.maxPolarAngle = Math.PI * 0.48;
    this.controls.minDistance = 10.0;
    this.controls.maxDistance = 160.0;
    this.controls.update();
  }

  initPostProcessing() {
    this.renderPass = new RenderPass(this.scene, this.camera);
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(sizes.width, sizes.height),
      this.postProcessingSettings.bloomStrength,
      this.postProcessingSettings.bloomRadius,
      this.postProcessingSettings.bloomThreshold,
    );

    this.composer = new EffectComposer(this.renderer);
    this.composer.setSize(sizes.width, sizes.height);
    this.composer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.composer.addPass(this.renderPass);
    this.composer.addPass(this.bloomPass);
  }

  initWorld() {
    this.world = new World(this.scene, this.camera);
  }

  setWeather(weatherKey) {
    this.world?.applyWeather(weatherKey);
  }

  getWeather() {
    return this.world?.getWeather?.() ?? 'rain';
  }

  getPerformanceMetrics() {
    return {
      fps: this.fps,
    };
  }

  resize = () => {
    sizes.width = window.innerWidth;
    sizes.height = window.innerHeight;

    this.camera.aspect = sizes.width / sizes.height;
    this.camera.updateProjectionMatrix();

    this.renderer.setSize(sizes.width, sizes.height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.composer.setSize(sizes.width, sizes.height);
    this.composer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  };

  update = () => {
    const deltaTime = this.clock.getDelta();

    this.frameCount += 1;
    this.fpsSampleElapsed += deltaTime;

    if (this.fpsSampleElapsed >= 0.5) {
      this.fps = Math.round(this.frameCount / this.fpsSampleElapsed);
      this.frameCount = 0;
      this.fpsSampleElapsed = 0.0;
    }

    this.controls.update();
    this.world.update(deltaTime);

    if (this.postProcessingSettings.enabled) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }

    window.requestAnimationFrame(this.update);
  };
}
