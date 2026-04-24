import * as THREE from 'three';
import { EXRLoader } from 'three/addons/loaders/EXRLoader.js';

export default class LakeProps {
  constructor(scene, terrain) {
    this.scene = scene;
    this.terrain = terrain;
    this.group = new THREE.Group();
    this.textureLoader = new THREE.TextureLoader();
    this.exrLoader = new EXRLoader();

    this.addProps();
    this.scene.add(this.group);
  }

  addProps() {
    const lakeCenter = this.terrain.getWaterCenter();
    const lakeRadii = this.terrain.getWaterRadii();
    const anchorX = lakeCenter.x + lakeRadii.x * 0.72;
    const anchorZ = lakeCenter.z + lakeRadii.z * 0.16;
    const anchorY = this.terrain.getHeightAt(anchorX, anchorZ);

    this.addRockCluster(anchorX, anchorY, anchorZ);
  }

  addRockCluster(anchorX, anchorY, anchorZ) {
    const diffuse = this.textureLoader.load('./src/assets/textures/textures/rock_moss_set_02_diff_1k.jpg');
    const normal = this.exrLoader.load('./src/assets/textures/textures/rock_moss_set_02_nor_gl_1k.exr');
    const roughness = this.textureLoader.load('./src/assets/textures/textures/rock_moss_set_02_rough_1k.jpg');

    for (const texture of [diffuse, normal, roughness]) {
      texture.wrapS = THREE.RepeatWrapping;
      texture.wrapT = THREE.RepeatWrapping;
      texture.repeat.set(1.2, 1.2);
    }

    const material = new THREE.MeshStandardMaterial({
      map: diffuse,
      normalMap: normal,
      roughnessMap: roughness,
      roughness: 0.96,
      metalness: 0.0,
    });

    const placements = [
      { x: 0.0, y: 0.0, z: 0.0, scale: [1.6, 1.0, 1.25], rot: [0.2, 0.4, -0.1] },
      { x: 1.35, y: -0.1, z: 0.45, scale: [0.95, 0.7, 0.9], rot: [0.1, -0.6, 0.08] },
      { x: -1.1, y: -0.08, z: -0.52, scale: [1.1, 0.82, 0.86], rot: [-0.18, 0.2, 0.16] },
      { x: 0.2, y: -0.14, z: -1.05, scale: [0.72, 0.52, 0.66], rot: [0.24, 0.1, -0.22] },
    ];

    for (const placement of placements) {
      const geometry = new THREE.DodecahedronGeometry(placement.scale[0], 0);
      const mesh = new THREE.Mesh(geometry, material.clone());

      mesh.position.set(anchorX + placement.x, anchorY + placement.y, anchorZ + placement.z);
      mesh.scale.set(placement.scale[0], placement.scale[1], placement.scale[2]);
      mesh.rotation.set(placement.rot[0], placement.rot[1], placement.rot[2]);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.group.add(mesh);
    }
  }

  destroy() {
    this.scene.remove(this.group);
    this.group.traverse((child) => {
      if (child.isMesh) {
        child.geometry?.dispose();
        if (Array.isArray(child.material)) {
          for (const material of child.material) {
            material.dispose();
          }
        } else {
          child.material?.dispose();
        }
      }
    });
  }
}
