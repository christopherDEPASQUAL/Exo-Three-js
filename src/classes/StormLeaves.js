import * as THREE from 'three';

const leafSettings = {
  count: 90,
  areaRadius: 58.0,
  minHeight: 5.0,
  maxHeight: 16.0,
};

export default class StormLeaves {
  constructor(scene, terrain) {
    this.scene = scene;
    this.terrain = terrain;
    this.mesh = null;
    this.material = null;
    this.geometry = null;
    this.dummy = new THREE.Object3D();
    this.leaves = [];
    this.currentIntensity = 0.0;
    this.targetIntensity = 0.0;
    this.baseWind = new THREE.Vector3(0.0, 0.0, 0.0);
    this.activeWind = new THREE.Vector3();
    this.init();
  }

  init() {
    this.geometry = new THREE.PlaneGeometry(0.22, 0.1, 1, 1);
    this.material = new THREE.MeshStandardMaterial({
      color: 0xc89146,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
      roughness: 0.92,
      metalness: 0.0,
      vertexColors: true,
    });
    this.mesh = new THREE.InstancedMesh(this.geometry, this.material, leafSettings.count);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;

    const palette = [
      new THREE.Color(0x7f8e43),
      new THREE.Color(0x9f7a31),
      new THREE.Color(0x8f5d28),
      new THREE.Color(0x6d7e36),
    ];

    for (let i = 0; i < leafSettings.count; i += 1) {
      const leaf = this.createLeaf();

      this.leaves.push(leaf);
      this.mesh.setColorAt(i, palette[i % palette.length]);
      this.updateLeafMatrix(leaf, i);
    }

    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) {
      this.mesh.instanceColor.needsUpdate = true;
    }
    this.mesh.visible = false;
    this.scene.add(this.mesh);
  }

  createLeaf() {
    const angle = Math.random() * Math.PI * 2.0;
    const radius = Math.random() * leafSettings.areaRadius;
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    const height = this.terrain.getHeightAt(x, z) + this.randomRange(leafSettings.minHeight, leafSettings.maxHeight);

    return {
      position: new THREE.Vector3(x, height, z),
      rotation: new THREE.Euler(
        this.randomRange(-0.6, 0.6),
        this.randomRange(0.0, Math.PI * 2.0),
        this.randomRange(-0.8, 0.8),
      ),
      scale: this.randomRange(0.75, 1.45),
      spin: new THREE.Vector3(
        this.randomRange(-1.2, 1.2),
        this.randomRange(-2.6, 2.6),
        this.randomRange(-1.6, 1.6),
      ),
      drift: new THREE.Vector3(
        this.randomRange(-0.6, 0.6),
        this.randomRange(-0.15, 0.08),
        this.randomRange(-0.5, 0.5),
      ),
      flutterPhase: this.randomRange(0.0, Math.PI * 2.0),
    };
  }

  setWeather(stormFactor) {
    this.targetIntensity = stormFactor;
    this.baseWind.set(
      THREE.MathUtils.lerp(0.0, 4.8, stormFactor),
      THREE.MathUtils.lerp(0.0, 0.2, stormFactor),
      THREE.MathUtils.lerp(0.0, 1.9, stormFactor),
    );
  }

  update(deltaTime, elapsedTime) {
    this.currentIntensity = THREE.MathUtils.lerp(this.currentIntensity, this.targetIntensity, Math.min(1.0, deltaTime * 2.6));
    this.material.opacity = this.currentIntensity * 0.88;
    this.mesh.visible = this.currentIntensity > 0.02;

    if (!this.mesh.visible) {
      return;
    }

    this.activeWind.copy(this.baseWind);

    for (let i = 0; i < this.leaves.length; i += 1) {
      const leaf = this.leaves[i];
      const flutter = Math.sin(elapsedTime * 6.5 + leaf.flutterPhase) * 0.55;

      leaf.position.x += (this.activeWind.x + leaf.drift.x + flutter * 0.18) * deltaTime;
      leaf.position.y += (this.activeWind.y + leaf.drift.y + Math.cos(elapsedTime * 4.1 + leaf.flutterPhase) * 0.06) * deltaTime;
      leaf.position.z += (this.activeWind.z + leaf.drift.z + flutter * 0.08) * deltaTime;
      leaf.rotation.x += leaf.spin.x * deltaTime;
      leaf.rotation.y += leaf.spin.y * deltaTime;
      leaf.rotation.z += leaf.spin.z * deltaTime;

      if (this.shouldRespawnLeaf(leaf)) {
        this.respawnLeaf(leaf);
      }

      this.updateLeafMatrix(leaf, i);
    }

    this.mesh.instanceMatrix.needsUpdate = true;
  }

  shouldRespawnLeaf(leaf) {
    const groundHeight = this.terrain.getHeightAt(leaf.position.x, leaf.position.z);
    const outside = Math.abs(leaf.position.x) > leafSettings.areaRadius * 1.25
      || Math.abs(leaf.position.z) > leafSettings.areaRadius * 1.25;

    return outside || leaf.position.y <= groundHeight + 0.3;
  }

  respawnLeaf(leaf) {
    leaf.position.set(
      -leafSettings.areaRadius + this.randomRange(-8.0, 8.0),
      this.terrain.getHeightAt(0.0, 0.0) + this.randomRange(leafSettings.maxHeight - 2.0, leafSettings.maxHeight + 3.0),
      this.randomRange(-leafSettings.areaRadius, leafSettings.areaRadius),
    );
    leaf.rotation.set(
      this.randomRange(-0.6, 0.6),
      this.randomRange(0.0, Math.PI * 2.0),
      this.randomRange(-0.8, 0.8),
    );
    leaf.flutterPhase = this.randomRange(0.0, Math.PI * 2.0);
  }

  updateLeafMatrix(leaf, index) {
    this.dummy.position.copy(leaf.position);
    this.dummy.rotation.copy(leaf.rotation);
    this.dummy.scale.setScalar(leaf.scale);
    this.dummy.updateMatrix();
    this.mesh.setMatrixAt(index, this.dummy.matrix);
  }

  destroy() {
    this.scene.remove(this.mesh);
    this.geometry?.dispose();
    this.material?.dispose();
    this.leaves.length = 0;
  }

  randomRange(min, max) {
    return min + Math.random() * (max - min);
  }
}
