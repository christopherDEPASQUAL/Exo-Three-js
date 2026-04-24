import * as THREE from 'three';

const flyerSettings = {
  fireflyCount: 28,
};

export default class Flyers {
  constructor(scene, terrain) {
    this.scene = scene;
    this.terrain = terrain;
    this.group = new THREE.Group();
    this.fireflyTexture = null;
    this.fireflyMaterials = [];
    this.fireflies = [];

    this.initFireflies();
    this.scene.add(this.group);
  }

  initFireflies() {
    const lakeCenter = this.terrain.getWaterCenter();
    const lakeRadius = this.terrain.getWaterRadii();
    const waterLevel = this.terrain.getRiverSurfaceLevel(lakeCenter.x);

    this.fireflyTexture = this.createFireflyTexture();

    for (let i = 0; i < flyerSettings.fireflyCount; i += 1) {
      const angle = Math.random() * Math.PI * 2.0;
      const ellipseRadiusX = lakeRadius.x * this.randomRange(0.3, 1.25);
      const ellipseRadiusZ = lakeRadius.z * this.randomRange(0.3, 1.2);
      const anchorX = lakeCenter.x + Math.cos(angle) * ellipseRadiusX;
      const anchorZ = lakeCenter.z + Math.sin(angle) * ellipseRadiusZ;
      const groundHeight = this.terrain.getHeightAt(anchorX, anchorZ);
      const anchorY = Math.max(
        waterLevel + 0.28,
        groundHeight + this.randomRange(0.55, 1.8),
      );
      const material = new THREE.SpriteMaterial({
        map: this.fireflyTexture,
        color: new THREE.Color().setHSL(this.randomRange(0.14, 0.18), 0.9, this.randomRange(0.62, 0.75)),
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        opacity: this.randomRange(0.35, 0.7),
        toneMapped: false,
      });
      const sprite = new THREE.Sprite(material);
      const baseScale = this.randomRange(0.18, 0.36);

      sprite.position.set(anchorX, anchorY, anchorZ);
      sprite.scale.setScalar(baseScale);
      this.group.add(sprite);
      this.fireflyMaterials.push(material);

      this.fireflies.push({
        sprite,
        anchor: new THREE.Vector3(anchorX, anchorY, anchorZ),
        driftSpeed: this.randomRange(0.18, 0.46),
        driftPhase: this.randomRange(0.0, Math.PI * 2.0),
        driftPhase2: this.randomRange(0.0, Math.PI * 2.0),
        liftPhase: this.randomRange(0.0, Math.PI * 2.0),
        pulsePhase: this.randomRange(0.0, Math.PI * 2.0),
        wanderX: this.randomRange(0.4, 1.8),
        wanderZ: this.randomRange(0.4, 1.8),
        lift: this.randomRange(0.08, 0.45),
        baseScale,
        baseOpacity: material.opacity,
      });
    }
  }

  createFireflyTexture() {
    const size = 128;
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');

    canvas.width = size;
    canvas.height = size;

    const gradient = context.createRadialGradient(
      size * 0.5,
      size * 0.5,
      0,
      size * 0.5,
      size * 0.5,
      size * 0.5,
    );

    gradient.addColorStop(0.0, 'rgba(255,255,225,1)');
    gradient.addColorStop(0.18, 'rgba(255,245,170,0.95)');
    gradient.addColorStop(0.38, 'rgba(195,255,140,0.45)');
    gradient.addColorStop(0.7, 'rgba(120,255,120,0.08)');
    gradient.addColorStop(1.0, 'rgba(0,0,0,0)');

    context.fillStyle = gradient;
    context.fillRect(0, 0, size, size);

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;

    return texture;
  }

  update(time) {
    const lakeCenter = this.terrain.getWaterCenter();
    const lakeSurface = this.terrain.getRiverSurfaceLevel(lakeCenter.x);

    for (let i = 0; i < this.fireflies.length; i += 1) {
      const firefly = this.fireflies[i];
      const driftX = Math.sin(time * firefly.driftSpeed + firefly.driftPhase) * firefly.wanderX
        + Math.sin(time * (firefly.driftSpeed * 1.9) + firefly.driftPhase2) * firefly.wanderX * 0.24;
      const driftZ = Math.cos(time * (firefly.driftSpeed * 1.13) + firefly.driftPhase2) * firefly.wanderZ
        + Math.sin(time * (firefly.driftSpeed * 1.7) + firefly.driftPhase) * firefly.wanderZ * 0.18;
      const px = firefly.anchor.x + driftX;
      const pz = firefly.anchor.z + driftZ;
      const groundHeight = this.terrain.getHeightAt(px, pz);
      const py = Math.max(
        lakeSurface + 0.14,
        groundHeight + 0.18,
        firefly.anchor.y + Math.sin(time * 0.85 + firefly.liftPhase) * firefly.lift,
      );
      const pulseWave = Math.sin(time * 2.1 + firefly.pulsePhase) * 0.5 + 0.5;
      const pulse = 0.2 + Math.pow(pulseWave, 3.5) * 0.95;
      const flicker = 0.88 + Math.sin(time * 13.0 + firefly.pulsePhase) * 0.06;
      const intensity = pulse * flicker;
      const scale = firefly.baseScale * (0.72 + intensity * 0.85);

      firefly.sprite.position.set(px, py, pz);
      firefly.sprite.scale.setScalar(scale);
      firefly.sprite.material.opacity = firefly.baseOpacity * intensity;
    }
  }

  destroy() {
    this.scene.remove(this.group);

    this.fireflyTexture?.dispose();
    for (const firefly of this.fireflies) {
      firefly.sprite.material?.dispose();
      this.group.remove(firefly.sprite);
    }

    this.fireflies.length = 0;
    this.fireflyMaterials.length = 0;
  }

  randomRange(min, max) {
    return min + Math.random() * (max - min);
  }
}
