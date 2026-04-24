import * as THREE from 'three';

const rainSettings = {
  enabled: true,
  count: 1500,
  area: 34.0,
  height: 20.0,
  speed: 24.0,
  slant: 1.25,
  length: 0.55,
  opacity: 0.22,
};

export default class Rain {
  constructor(scene, terrain, camera) {
    this.scene = scene;
    this.terrain = terrain;
    this.camera = camera;
    this.settings = rainSettings;
    this.group = new THREE.Group();
    this.geometry = null;
    this.material = null;
    this.mesh = null;
    this.drops = [];

    this.init();
  }

  init() {
    this.geometry = new THREE.BufferGeometry();
    this.material = new THREE.LineBasicMaterial({
      color: 0xcfe2f5,
      transparent: true,
      opacity: this.settings.opacity,
      depthWrite: false,
      fog: true,
      toneMapped: false,
    });

    this.mesh = new THREE.LineSegments(this.geometry, this.material);
    this.mesh.frustumCulled = false;
    this.mesh.visible = this.settings.enabled;

    this.resetDrops();
    this.group.add(this.mesh);
    this.scene.add(this.group);
  }

  resetDrops() {
    const positions = new Float32Array(this.settings.count * 2 * 3);

    this.drops.length = 0;

    for (let i = 0; i < this.settings.count; i += 1) {
      this.drops.push(this.createDrop(true));
      const baseIndex = i * 6;

      positions[baseIndex + 0] = 0.0;
      positions[baseIndex + 1] = 0.0;
      positions[baseIndex + 2] = 0.0;
      positions[baseIndex + 3] = 0.0;
      positions[baseIndex + 4] = -this.settings.length;
      positions[baseIndex + 5] = 0.0;
    }

    this.geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  }

  createDrop(randomY = false) {
    const point = this.randomPointInDisc(this.settings.area * 0.5);

    return {
      x: point.x,
      z: point.z,
      y: randomY ? this.randomRange(0.0, this.settings.height) : this.settings.height,
      speed: this.randomRange(this.settings.speed * 0.78, this.settings.speed * 1.18),
      sway: this.randomRange(0.75, 1.3),
    };
  }

  respawnDrop(drop) {
    const point = this.randomPointInDisc(this.settings.area * 0.5);

    drop.x = point.x;
    drop.z = point.z;
    drop.y = this.settings.height;
    drop.speed = this.randomRange(this.settings.speed * 0.78, this.settings.speed * 1.18);
    drop.sway = this.randomRange(0.75, 1.3);
  }

  update(deltaTime, elapsedTime) {
    if (!this.settings.enabled || !this.mesh) {
      return;
    }

    const positions = this.geometry.attributes.position.array;
    const halfLength = this.settings.length * 0.5;
    const cameraX = this.camera.position.x;
    const cameraZ = this.camera.position.z;
    const windX = this.settings.slant * 0.22;
    const windZ = this.settings.slant * 0.08;

    for (let i = 0; i < this.drops.length; i += 1) {
      const drop = this.drops[i];
      const drift = Math.sin(elapsedTime * drop.sway + i * 0.13) * 0.08;

      drop.y -= drop.speed * deltaTime;
      drop.x += windX * deltaTime;
      drop.z += windZ * deltaTime;

      const worldX = cameraX + drop.x + drift;
      const worldZ = cameraZ + drop.z;
      const groundHeight = this.terrain.getHeightAt(worldX, worldZ);

      if (drop.y <= groundHeight + 0.15) {
        this.respawnDrop(drop);
      }

      const px = cameraX + drop.x;
      const py = drop.y;
      const pz = cameraZ + drop.z;
      const tipX = px + this.settings.slant * 0.09;
      const tipY = py - halfLength;
      const tipZ = pz + this.settings.slant * 0.03;
      const tailX = px - this.settings.slant * 0.09;
      const tailY = py + halfLength;
      const tailZ = pz - this.settings.slant * 0.03;
      const baseIndex = i * 6;

      positions[baseIndex + 0] = tailX;
      positions[baseIndex + 1] = tailY;
      positions[baseIndex + 2] = tailZ;
      positions[baseIndex + 3] = tipX;
      positions[baseIndex + 4] = tipY;
      positions[baseIndex + 5] = tipZ;
    }

    this.geometry.attributes.position.needsUpdate = true;
  }

  getIntensity() {
    if (!this.settings.enabled) {
      return 0.0;
    }

    return THREE.MathUtils.clamp((this.settings.opacity / 0.22) * (this.settings.count / 4400), 0.0, 1.0);
  }

  applyWeather(config) {
    this.settings.enabled = config.enabled;
    this.settings.count = config.count;
    this.settings.opacity = config.opacity;
    this.settings.speed = config.speed;
    this.settings.slant = config.slant;
    this.settings.length = config.length;
    this.mesh.visible = this.settings.enabled;
    this.material.opacity = this.settings.opacity;
    this.resetDrops();
  }

  destroy() {
    this.scene.remove(this.group);
    this.geometry?.dispose();
    this.material?.dispose();
    this.drops.length = 0;
  }

  randomRange(min, max) {
    return min + Math.random() * (max - min);
  }

  randomPointInDisc(radius) {
    const angle = Math.random() * Math.PI * 2.0;
    const distance = Math.sqrt(Math.random()) * radius;

    return {
      x: Math.cos(angle) * distance,
      z: Math.sin(angle) * distance,
    };
  }
}
