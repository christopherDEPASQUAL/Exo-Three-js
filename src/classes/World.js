import * as THREE from 'three';
import { EXRLoader } from 'three/addons/loaders/EXRLoader.js';
import AmbienceAudio from './AmbienceAudio.js';
import Forest from './Forest.js';
import Flyers from './Flyers.js';
import LakeProps from './LakeProps.js';
import Rain from './Rain.js';
import River from './River.js';
import Sky from './Sky.js';
import StormLeaves from './StormLeaves.js';
import Vegetation from './Vegetation.js';

const terrainSettings = {
  size: 200.0,
  segments: 256,
  textureRepeat: 16.0,
  minHeight: -7.4,
  maxHeight: 14.0,
};

const riverSettings = {
  centerX: 0.0,
  centerZ: -2.0,
  radiusX: 24.0,
  radiusZ: 16.0,
  shoreWidth: 7.0,
  basinDepth: 5.2,
  waterHeightOffset: 222,
  waterDepth: 2.8,
  bankInset: 0.22,
};

const weatherPresets = {
  clear: {
    label: 'Clair',
    rain: { enabled: false, count: 0, opacity: 0.0, speed: 18.0, slant: 0.4, length: 0.35 },
    audio: { enabled: true, rainVolume: 0.0, windVolume: 0.08 },
    fogDensity: 0.0011,
    stormFactor: 0.0,
    ambientIntensity: 1.05,
    sunIntensity: 3.35,
    rainRippleBoost: 0.0,
  },
  rain: {
    label: 'Pluie',
    rain: { enabled: true, count: 1500, opacity: 0.22, speed: 24.0, slant: 1.25, length: 0.55 },
    audio: { enabled: true, rainVolume: 0.3, windVolume: 0.22 },
    fogDensity: 0.0016,
    stormFactor: 0.25,
    ambientIntensity: 0.95,
    sunIntensity: 3.0,
    rainRippleBoost: 0.0,
  },
  storm: {
    label: 'Orage',
    rain: { enabled: true, count: 3200, opacity: 0.34, speed: 31.0, slant: 2.1, length: 0.78 },
    audio: { enabled: true, rainVolume: 0.5, windVolume: 0.42 },
    fogDensity: 0.0023,
    stormFactor: 1.0,
    ambientIntensity: 0.72,
    sunIntensity: 1.9,
    rainRippleBoost: 0.32,
  },
};

export default class World {
  constructor(scene, camera) {
    this.scene = scene;
    this.camera = camera;
    this.textureLoader = new THREE.TextureLoader();
    this.exrLoader = new EXRLoader();
    this.terrain = null;
    this.sky = null;
    this.river = null;
    this.forest = null;
    this.vegetation = null;
    this.flyers = null;
    this.rain = null;
    this.lakeProps = null;
    this.stormLeaves = null;
    this.ambienceAudio = null;
    this.elapsedTime = 0.0;
    this.waterCenter = new THREE.Vector3();
    this.baseFogColor = new THREE.Color(0xb8d7e9);
    this.duskFogColor = new THREE.Color(0x6d7f9f);
    this.currentFogColor = new THREE.Color();
    this.baseAmbientColor = new THREE.Color(0xe7f2ff);
    this.duskAmbientColor = new THREE.Color(0xe5bf9f);
    this.stormAmbientColor = new THREE.Color(0xb9c5d4);
    this.baseSunColor = new THREE.Color(0xfff4d0);
    this.duskSunColor = new THREE.Color(0xffac68);
    this.stormSunTint = new THREE.Color(0xb8c7d8);
    this.ambientLight = null;
    this.sunLight = null;
    this.lightningLight = null;
    this.weatherKey = 'rain';
    this.weather = weatherPresets[this.weatherKey];
    this.lightningCooldown = 0.0;
    this.lightningFlashTime = 0.0;
    this.lightningFlashStrength = 0.0;
    this.weatherPhase = 0.0;

    this.addEnvironment();
    this.addSky();
    this.addLights();
    this.addTerrain();
    this.addRiver();
    this.addForest();
    this.addVegetation();
    this.addFlyers();
    this.addRain();
    this.addLakeProps();
    this.addStormLeaves();
    this.addAmbienceAudio();
    this.applyWeather(this.weatherKey);
  }

  addEnvironment() {
    this.currentFogColor.copy(this.baseFogColor);
    this.scene.background = this.currentFogColor.clone();
    this.scene.fog = new THREE.FogExp2(this.currentFogColor.clone(), 0.0016);
  }

  addSky() {
    this.sky = new Sky(this.scene);
  }

  addLights() {
    this.ambientLight = new THREE.AmbientLight(0xe7f2ff, 0.95);
    this.sunLight = new THREE.DirectionalLight(0xfff4d0, 3.0);
    this.lightningLight = new THREE.PointLight(0xddeeff, 0.0, 180.0, 1.3);

    this.sunLight.position.set(-38.0, 72.0, 28.0);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.near = 8.0;
    this.sunLight.shadow.camera.far = 170.0;
    this.sunLight.shadow.camera.left = -110.0;
    this.sunLight.shadow.camera.right = 110.0;
    this.sunLight.shadow.camera.top = 110.0;
    this.sunLight.shadow.camera.bottom = -110.0;
    this.sunLight.shadow.bias = -0.0005;
    this.lightningLight.position.set(14.0, 42.0, -6.0);

    this.scene.add(this.ambientLight, this.sunLight, this.lightningLight);
  }

  addTerrain() {
    const geometry = new THREE.PlaneGeometry(
      terrainSettings.size,
      terrainSettings.size,
      terrainSettings.segments,
      terrainSettings.segments,
    );

    this.applyRelief(geometry);
    geometry.rotateX(-Math.PI * 0.5);
    geometry.computeVertexNormals();

    const colorMap = this.loadRepeatedTexture(
      './src/assets/textures/sol/rocky_terrain_02_diff_1k.jpg',
      true,
    );
    const normalMap = this.loadRepeatedExrTexture('./src/assets/textures/sol/rocky_terrain_02_nor_gl_1k.exr');
    const roughnessMap = this.loadRepeatedExrTexture('./src/assets/textures/sol/rocky_terrain_02_rough_1k.exr');

    const material = new THREE.MeshStandardMaterial({
      map: colorMap,
      normalMap,
      roughnessMap,
      normalScale: new THREE.Vector2(1.0, 1.0),
      roughness: 0.9,
      metalness: 0.0,
    });

    this.terrain = new THREE.Mesh(geometry, material);
    this.terrain.receiveShadow = true;
    this.scene.add(this.terrain);
  }

  removeTerrain() {
    if (!this.terrain) {
      return;
    }

    this.scene.remove(this.terrain);
    this.terrain.geometry?.dispose();
    this.terrain.material?.dispose();
    this.terrain = null;
  }

  applyRelief(geometry) {
    const positions = geometry.attributes.position;

    for (let i = 0; i < positions.count; i += 1) {
      const x = positions.getX(i);
      const y = positions.getY(i);

      positions.setZ(i, this.getPlaneHeight(x, y));
    }

    positions.needsUpdate = true;
  }

  addVegetation() {
    this.vegetation = new Vegetation(this.scene, this);
  }

  addRiver() {
    this.river = new River(this.scene, this);
  }

  addForest() {
    this.forest = new Forest(this.scene, this, this.camera);
  }

  addFlyers() {
    this.flyers = new Flyers(this.scene, this);
  }

  addRain() {
    this.rain = new Rain(this.scene, this, this.camera);
  }

  addLakeProps() {
    this.lakeProps = new LakeProps(this.scene, this);
  }

  addStormLeaves() {
    this.stormLeaves = new StormLeaves(this.scene, this);
  }

  addAmbienceAudio() {
    this.ambienceAudio = new AmbienceAudio(this.camera);
  }

  applyWeather(key) {
    this.weatherKey = weatherPresets[key] ? key : 'rain';
    this.weather = weatherPresets[this.weatherKey];
    this.rain?.applyWeather(this.weather.rain);
    this.ambienceAudio?.applyWeatherMix(this.weather.audio);
    this.sky.setWeather(this.weather.stormFactor);
    this.forest?.setWeather(this.weather.stormFactor);
    this.stormLeaves?.setWeather(this.weatherKey === 'storm' ? 1.0 : 0.0);
    this.lightningCooldown = 0.0;
    this.lightningFlashTime = 0.0;
    this.lightningFlashStrength = 0.0;
  }

  getWeather() {
    return this.weatherKey;
  }

  getSize() {
    return terrainSettings.size;
  }

  getHeightAt(x, z) {
    return this.getPlaneHeight(x, -z);
  }

  getPlaneHeight(x, y) {
    const worldZ = -y;
    const baseHeight = this.getBasePlaneHeight(x, y);
    const riverBedOffset = this.getRiverBedOffset(x, worldZ);

    return this.clamp(baseHeight - riverBedOffset, terrainSettings.minHeight, terrainSettings.maxHeight);
  }

  getBasePlaneHeight(x, y) {
    const halfSize = terrainSettings.size * 0.5;
    const maxDistance = Math.sqrt(halfSize * halfSize * 2.0);
    const borderFadeWidth = terrainSettings.size * 0.16;
    const distance = Math.sqrt(x * x + y * y);
    const normalizedDistance = distance / maxDistance;
    const distanceToBorder = halfSize - Math.max(Math.abs(x), Math.abs(y));
    const borderFade = this.smoothstep(0.0, borderFadeWidth, distanceToBorder);
    const edgeFactor = this.smoothstep(0.38, 0.82, normalizedDistance);
    const valley = -5.5 * (1.0 - this.smoothstep(0.0, 0.34, normalizedDistance));
    const mountains = edgeFactor * edgeFactor * 13.0;
    const largeWaves = Math.sin(x * 0.055) * Math.cos(y * 0.045) * 2.6;
    const smallWaves = Math.sin((x + y) * 0.14) * Math.cos((x - y) * 0.11) * 0.9;
    const rawHeight = valley + mountains + largeWaves + smallWaves;

    return this.clamp(rawHeight * borderFade, terrainSettings.minHeight, terrainSettings.maxHeight);
  }

  getRiverMask(x, z, extraWidth = 0.0) {
    const dx = x - riverSettings.centerX;
    const dz = z - riverSettings.centerZ;
    const radiusX = riverSettings.radiusX + extraWidth;
    const radiusZ = riverSettings.radiusZ + extraWidth;
    const normalizedDistance = Math.sqrt(
      (dx * dx) / Math.max(radiusX * radiusX, 0.0001)
      + (dz * dz) / Math.max(radiusZ * radiusZ, 0.0001),
    );
    const shoreNorm = riverSettings.shoreWidth / Math.max(Math.min(radiusX, radiusZ), 0.001);

    return 1.0 - this.smoothstep(1.0, 1.0 + shoreNorm, normalizedDistance);
  }

  getRiverBedOffset(x, z) {
    const dx = x - riverSettings.centerX;
    const dz = z - riverSettings.centerZ;
    const normalizedDistance = Math.sqrt(
      (dx * dx) / Math.max(riverSettings.radiusX * riverSettings.radiusX, 0.0001)
      + (dz * dz) / Math.max(riverSettings.radiusZ * riverSettings.radiusZ, 0.0001),
    );
    const shoreNorm = riverSettings.shoreWidth / Math.max(Math.min(riverSettings.radiusX, riverSettings.radiusZ), 0.001);
    const basinMask = 1.0 - this.smoothstep(1.0, 1.0 + shoreNorm, normalizedDistance);
    const deepCore = 1.0 - this.smoothstep(0.0, 0.72, normalizedDistance);
    const bankCut = 1.0 - this.smoothstep(0.58, 1.0 + shoreNorm, normalizedDistance);
    const depthVariation = 0.9 + Math.sin(x * 0.05 + z * 0.035 + 1.4) * 0.1;

    return basinMask * (bankCut * 1.05 + deepCore * 1.95) * riverSettings.basinDepth * depthVariation;
  }

  getRiverSurfaceLevel(x) {
    const centerX = riverSettings.centerX;
    const centerZ = riverSettings.centerZ;
    const bedHeight = this.getBasePlaneHeight(centerX, -centerZ) - this.getRiverBedOffset(centerX, centerZ);
    const bankSamples = [
      [riverSettings.centerX - riverSettings.radiusX - riverSettings.shoreWidth * 0.3, riverSettings.centerZ],
      [riverSettings.centerX + riverSettings.radiusX + riverSettings.shoreWidth * 0.3, riverSettings.centerZ],
      [riverSettings.centerX, riverSettings.centerZ - riverSettings.radiusZ - riverSettings.shoreWidth * 0.3],
      [riverSettings.centerX, riverSettings.centerZ + riverSettings.radiusZ + riverSettings.shoreWidth * 0.3],
      [riverSettings.centerX - riverSettings.radiusX * 0.65, riverSettings.centerZ - riverSettings.radiusZ * 0.55],
      [riverSettings.centerX + riverSettings.radiusX * 0.65, riverSettings.centerZ + riverSettings.radiusZ * 0.55],
    ];
    let bankCap = Infinity;

    for (const sample of bankSamples) {
      bankCap = Math.min(bankCap, this.getBasePlaneHeight(sample[0], -sample[1]));
    }

    bankCap -= riverSettings.bankInset;
    const desiredLevel = bedHeight + riverSettings.waterDepth + riverSettings.waterHeightOffset;
    const minLevel = bedHeight + 0.12;

    return Math.max(minLevel, Math.min(desiredLevel, bankCap));
  }

  isRiverAt(x, z, extraWidth = 0.0) {
    return this.getRiverMask(x, z, extraWidth) > 0.2;
  }

  getWaterCenter() {
    this.waterCenter.set(
      riverSettings.centerX,
      this.getRiverSurfaceLevel(riverSettings.centerX),
      riverSettings.centerZ,
    );

    return this.waterCenter;
  }

  getWaterRadii() {
    return {
      x: riverSettings.radiusX,
      z: riverSettings.radiusZ,
    };
  }

  loadRepeatedTexture(path, isColorMap = false) {
    const texture = this.textureLoader.load(path);

    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(terrainSettings.textureRepeat, terrainSettings.textureRepeat);
    texture.anisotropy = 8;

    if (isColorMap) {
      texture.colorSpace = THREE.SRGBColorSpace;
    }

    return texture;
  }

  loadRepeatedExrTexture(path) {
    const texture = this.exrLoader.load(path);

    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(terrainSettings.textureRepeat, terrainSettings.textureRepeat);
    texture.anisotropy = 8;

    return texture;
  }

  smoothstep(edge0, edge1, value) {
    const x = Math.min(Math.max((value - edge0) / (edge1 - edge0), 0.0), 1.0);

    return x * x * (3.0 - 2.0 * x);
  }

  clamp(value, min, max) {
    return Math.min(Math.max(value, min), max);
  }

  update(deltaTime) {
    this.elapsedTime += deltaTime;
    this.weatherPhase += deltaTime;
    this.updateAtmosphere();
    this.updateLightning(deltaTime);
    this.sky.update(this.elapsedTime);
    this.river.setRainStrength((this.rain?.getIntensity() ?? 0.0) + this.weather.rainRippleBoost);
    this.river.update(this.elapsedTime);
    this.forest.update(this.elapsedTime);
    this.vegetation.update(this.elapsedTime);
    this.flyers?.update(this.elapsedTime);
    this.rain?.update(deltaTime, this.elapsedTime);
    this.stormLeaves?.update(deltaTime, this.elapsedTime);
  }

  updateAtmosphere() {
    const cycle = Math.sin(this.elapsedTime * 0.018) * 0.5 + 0.5;
    const duskFactor = this.smoothstep(0.48, 1.0, cycle);

    this.currentFogColor.copy(this.baseFogColor).lerp(this.duskFogColor, duskFactor);
    this.scene.background.copy(this.currentFogColor);
    this.scene.fog.color.copy(this.currentFogColor);
    this.scene.fog.density = THREE.MathUtils.lerp(this.weather.fogDensity, this.weather.fogDensity * 1.15, duskFactor);
    this.ambientLight.color.copy(this.baseAmbientColor).lerp(this.duskAmbientColor, duskFactor)
      .lerp(this.stormAmbientColor, this.weather.stormFactor * 0.7);
    this.ambientLight.intensity = THREE.MathUtils.lerp(this.weather.ambientIntensity, this.weather.ambientIntensity * 0.82, duskFactor);
    this.sunLight.color.copy(this.baseSunColor).lerp(this.duskSunColor, duskFactor)
      .lerp(this.stormSunTint, this.weather.stormFactor * 0.85);
    this.sunLight.intensity = THREE.MathUtils.lerp(this.weather.sunIntensity, this.weather.sunIntensity * 0.78, duskFactor);
    this.sky.setMood(duskFactor);
  }

  updateLightning(deltaTime) {
    if (this.weatherKey !== 'storm') {
      this.lightningLight.intensity = 0.0;
      return;
    }

    this.lightningCooldown -= deltaTime;

    if (this.lightningFlashTime <= 0.0 && this.lightningCooldown <= 0.0 && Math.random() < 0.03) {
      this.lightningFlashTime = 0.08 + Math.random() * 0.08;
      this.lightningFlashStrength = 4.0 + Math.random() * 5.0;
      this.lightningCooldown = 1.2 + Math.random() * 2.2;
    }

    if (this.lightningFlashTime > 0.0) {
      this.lightningFlashTime -= deltaTime;
      const pulse = this.lightningFlashTime > 0.04 ? 1.0 : 0.55;
      this.lightningLight.intensity = this.lightningFlashStrength * pulse;
      this.sunLight.intensity += this.lightningFlashStrength * 0.16;
      this.ambientLight.intensity += this.lightningFlashStrength * 0.05;
    } else {
      this.lightningLight.intensity = 0.0;
    }
  }
}
