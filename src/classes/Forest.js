import * as THREE from 'three';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const forestSettings = {
  // Real GLB trees used in the playable/mid distance area.
  modelTreeCount: 500,
  // Extra impostors used only as a distant background forest belt.
  backgroundImpostorCount: 240,
  modelMinRadiusRatio: 0.36,
  modelMaxRadiusRatio: 0.84,
  backgroundImpostorMinRadiusRatio: 0.88,
  backgroundImpostorMaxRadiusRatio: 0.98,
  backgroundImpostorFadeStartDistance: 48.0,
  backgroundImpostorFadeEndDistance: 76.0,
  backgroundImpostorViewHeightStart: 26.0,
  backgroundImpostorViewHeightEnd: 52.0,
  backgroundImpostorViewRadiusStart: 74.0,
  backgroundImpostorViewRadiusEnd: 104.0,
  modelMinScale: 1.1,
  modelMaxScale: 2.0,
  modelBaseHeight: 7.5,
  impostorMinScale: 1.1,
  impostorMaxScale: 3.0,
  backgroundImpostorMinScale: 0.95,
  backgroundImpostorMaxScale: 2.3,
  impostorGeometryWidth: 3.8,
  impostorGeometryHeight: 6.4,
  impostorPlaneCount: 2,
  impostorHeightOffset: -1.5,
  // Between these distances, GLB trees fade out while their impostors fade in.
  lodFadeStartDistance: 140.0,
  lodFadeEndDistance: 230.0,
  maxModelSlope: 0.52,
  maxBackgroundImpostorSlope: 0.52,
  seed: 9821,
};

export default class Forest {
  constructor(scene, terrain, camera) {
    this.scene = scene;
    this.terrain = terrain;
    this.camera = camera;
    this.textureLoader = new THREE.TextureLoader();
    this.gltfLoader = new GLTFLoader();
    this.dracoLoader = new DRACOLoader();
    this.dracoLoader.setDecoderPath('https://cdn.jsdelivr.net/npm/three@0.184.0/examples/jsm/libs/draco/');
    this.gltfLoader.setDRACOLoader(this.dracoLoader);
    this.randomState = forestSettings.seed;
    this.dummy = new THREE.Object3D();
    this.disposed = false;
    this.animatedMaterials = [];
    this.windStrength = 0.2;
    this.targetWindStrength = 0.2;
    this.modelTreeMeshes = [];
    this.lodImpostorMeshes = [];
    this.backgroundImpostorMeshes = [];
    this.lodPlacements = this.createLODTreePlacements(forestSettings.modelTreeCount);
    this.backgroundImpostorPlacements = this.createBackgroundImpostorPlacements(
      forestSettings.backgroundImpostorCount,
    );

    this.addModelTrees();
    this.addImpostorTrees();
  }

  addModelTrees() {
    this.gltfLoader.load('./src/assets/models/tree.glb', (gltf) => {
      if (this.disposed) {
        return;
      }

      const sourceMeshes = [];

      gltf.scene.updateMatrixWorld(true);
      gltf.scene.traverse((child) => {
        if (child.isMesh) {
          sourceMeshes.push(child);
        }
      });

      for (const sourceMesh of sourceMeshes) {
        const geometry = this.createNormalizedTreeGeometry(sourceMesh);
        this.addInstanceFadeAttribute(geometry, this.lodPlacements.length, 1.0);
        const material = this.createModelTreeMaterial();
        const trees = new THREE.InstancedMesh(geometry, material, this.lodPlacements.length);

        trees.castShadow = true;
        trees.receiveShadow = true;
        trees.frustumCulled = false;

        for (let i = 0; i < this.lodPlacements.length; i += 1) {
          trees.setMatrixAt(i, this.lodPlacements[i].modelMatrix);
        }

        trees.instanceMatrix.needsUpdate = true;
        this.modelTreeMeshes.push(trees);
        this.scene.add(trees);
      }

      this.updateLOD(true);
    });
  }

  destroy() {
    this.disposed = true;

    for (const mesh of [
      ...this.modelTreeMeshes,
      ...this.lodImpostorMeshes,
      ...this.backgroundImpostorMeshes,
    ]) {
      this.scene.remove(mesh);
      mesh.geometry?.dispose();
      if (Array.isArray(mesh.material)) {
        for (const material of mesh.material) {
          material?.dispose();
        }
      } else {
        mesh.material?.dispose();
      }
    }

    this.modelTreeMeshes.length = 0;
    this.lodImpostorMeshes.length = 0;
    this.backgroundImpostorMeshes.length = 0;
  }

  createNormalizedTreeGeometry(sourceMesh) {
    const geometry = sourceMesh.geometry.clone();

    geometry.applyMatrix4(sourceMesh.matrixWorld);
    geometry.computeBoundingBox();

    const box = geometry.boundingBox;
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();

    box.getSize(size);
    box.getCenter(center);
    geometry.translate(-center.x, -box.min.y, -center.z);

    if (size.y > 0.0) {
      const normalizedScale = forestSettings.modelBaseHeight / size.y;
      geometry.scale(normalizedScale, normalizedScale, normalizedScale);
    }

    geometry.computeBoundingBox();
    geometry.computeVertexNormals();

    return geometry;
  }

  addImpostorTrees() {
    const lodGeometry = this.createCrossedImpostorGeometry(
      forestSettings.impostorGeometryWidth,
      forestSettings.impostorGeometryHeight,
      forestSettings.impostorPlaneCount,
    );
    const backgroundGeometry = this.createCrossedImpostorGeometry(
      forestSettings.impostorGeometryWidth,
      forestSettings.impostorGeometryHeight,
      forestSettings.impostorPlaneCount,
    );

    this.addInstanceFadeAttribute(lodGeometry, this.lodPlacements.length, 0.0);
    this.addInstanceFadeAttribute(backgroundGeometry, this.backgroundImpostorPlacements.length, 1.0);

    const material = this.createImpostorMaterial('./src/assets/textures/Arbre_impostor.png', true);
    const lodImpostors = new THREE.InstancedMesh(lodGeometry, material, this.lodPlacements.length);
    const backgroundImpostors = new THREE.InstancedMesh(
      backgroundGeometry,
      this.createImpostorMaterial('./src/assets/textures/Arbre_impostor.png', false),
      this.backgroundImpostorPlacements.length,
    );

    lodImpostors.castShadow = false;
    lodImpostors.receiveShadow = false;
    lodImpostors.frustumCulled = false;
    backgroundImpostors.castShadow = false;
    backgroundImpostors.receiveShadow = false;
    backgroundImpostors.frustumCulled = false;

    for (let i = 0; i < this.lodPlacements.length; i += 1) {
      lodImpostors.setMatrixAt(i, this.lodPlacements[i].impostorMatrix);
    }

    for (let i = 0; i < this.backgroundImpostorPlacements.length; i += 1) {
      backgroundImpostors.setMatrixAt(i, this.backgroundImpostorPlacements[i].impostorMatrix);
    }

    lodImpostors.instanceMatrix.needsUpdate = true;
    backgroundImpostors.instanceMatrix.needsUpdate = true;
    this.lodImpostorMeshes.push(lodImpostors);
    this.backgroundImpostorMeshes.push(backgroundImpostors);
    this.scene.add(lodImpostors, backgroundImpostors);
    this.updateLOD(true);
  }

  createModelTreeMaterial() {
    const colorMap = this.loadTexture('./src/assets/textures/Arbre_texture_color.png', {
      isColorMap: true,
      flipY: false,
    });
    const normalMap = this.loadTexture('./src/assets/textures/Arbre_texture_normal.jpg', {
      flipY: false,
    });

    const material = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: colorMap,
      normalMap,
      normalScale: new THREE.Vector2(0.55, 0.55),
      transparent: false,
      depthWrite: true,
      alphaTest: 0.5,
      side: THREE.DoubleSide,
      roughness: 0.78,
      metalness: 0.0,
    });

    this.enableInstanceFade(material, {
      swayAmplitude: 0.11,
      swaySpeed: 1.15,
      swayHeightStart: 0.2,
    });

    return material;
  }

  createImpostorMaterial(path, useInstanceFade = false) {
    const map = this.loadTexture(path, {
      isColorMap: true,
      flipY: true,
    });

    const material = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0x9fb49a),
      map,
      transparent: false,
      depthWrite: true,
      alphaTest: 0.56,
      side: THREE.DoubleSide,
      fog: true,
    });

    this.enableInstanceFade(material, {
      swayAmplitude: useInstanceFade ? 0.16 : 0.18,
      swaySpeed: 1.55,
      swayHeightStart: 0.0,
    });

    return material;
  }

  createCrossedImpostorGeometry(width, height, planeCount) {
    const positions = [];
    const uvs = [];
    const indices = [];

    for (let planeIndex = 0; planeIndex < planeCount; planeIndex += 1) {
      const angle = (Math.PI / planeCount) * planeIndex;
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      const vertexOffset = planeIndex * 4;
      const corners = [
        [-width * 0.5, 0.0, 0.0],
        [width * 0.5, 0.0, 0.0],
        [-width * 0.5, height, 0.0],
        [width * 0.5, height, 0.0],
      ];

      for (const corner of corners) {
        const x = corner[0] * cos - corner[2] * sin;
        const z = corner[0] * sin + corner[2] * cos;
        positions.push(x, corner[1], z);
      }

      uvs.push(0.0, 0.0, 1.0, 0.0, 0.0, 1.0, 1.0, 1.0);
      indices.push(
        vertexOffset,
        vertexOffset + 1,
        vertexOffset + 2,
        vertexOffset + 2,
        vertexOffset + 1,
        vertexOffset + 3,
      );
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();

    return geometry;
  }

  createLODTreePlacements(count) {
    const placements = [];
    const halfSize = this.terrain.getSize() * 0.5;
    const minRadius = halfSize * forestSettings.modelMinRadiusRatio;
    const maxRadius = halfSize * forestSettings.modelMaxRadiusRatio;

    for (let i = 0; i < count; i += 1) {
      const point = this.getForestPoint(minRadius, maxRadius, {
        maxSlope: forestSettings.maxModelSlope,
        preferOuterRing: true,
      });
      const rotationY = this.random() * Math.PI * 2.0;
      const modelScale = this.randomInRange(forestSettings.modelMinScale, forestSettings.modelMaxScale);
      const impostorScale = this.randomInRange(forestSettings.impostorMinScale, forestSettings.impostorMaxScale);
      const modelMatrix = this.createModelMatrix(point, rotationY, modelScale);
      const impostorMatrix = this.createImpostorMatrix(point, rotationY, impostorScale);
      const y = this.terrain.getHeightAt(point.x, point.z);

      placements.push({
        x: point.x,
        y,
        z: point.z,
        modelMatrix,
        impostorMatrix,
        modelFade: -1.0,
        impostorFade: -1.0,
      });
    }

    return placements;
  }

  createBackgroundImpostorPlacements(count) {
    const placements = [];
    const halfSize = this.terrain.getSize() * 0.5;
    const minRadius = halfSize * forestSettings.backgroundImpostorMinRadiusRatio;
    const maxRadius = halfSize * forestSettings.backgroundImpostorMaxRadiusRatio;

    for (let i = 0; i < count; i += 1) {
      const point = this.getForestPoint(minRadius, maxRadius, {
        maxSlope: forestSettings.maxBackgroundImpostorSlope,
        preferOuterRing: true,
      });
      const rotationY = this.random() * Math.PI * 2.0;
      const scale = this.randomInRange(
        forestSettings.backgroundImpostorMinScale,
        forestSettings.backgroundImpostorMaxScale,
      );
      const y = this.terrain.getHeightAt(point.x, point.z);

      placements.push({
        x: point.x,
        y,
        z: point.z,
        impostorMatrix: this.createImpostorMatrix(point, rotationY, scale),
        impostorFade: -1.0,
      });
    }

    return placements;
  }

  createModelMatrix(point, rotationY, scale) {
    const height = this.terrain.getHeightAt(point.x, point.z);

    this.dummy.position.set(point.x, height, point.z);
    this.dummy.rotation.set(0.0, rotationY, 0.0);
    this.dummy.scale.set(
      scale * this.randomInRange(0.85, 1.18),
      scale,
      scale * this.randomInRange(0.85, 1.18),
    );
    this.dummy.updateMatrix();

    return this.dummy.matrix.clone();
  }

  createImpostorMatrix(point, rotationY, scale) {
    const scaleX = scale * this.randomInRange(0.9, 1.16);
    const scaleZ = scale * this.randomInRange(0.9, 1.16);
    const footprint = forestSettings.impostorGeometryWidth * scaleX * 0.5;
    const height = this.getImpostorGroundHeight(point.x, point.z, footprint)
      + forestSettings.impostorHeightOffset;

    this.dummy.position.set(point.x, height, point.z);
    this.dummy.rotation.set(0.0, rotationY, 0.0);
    this.dummy.scale.set(scaleX, scale, scaleZ);
    this.dummy.updateMatrix();

    return this.dummy.matrix.clone();
  }

  getImpostorGroundHeight(x, z, footprintRadius) {
    const radius = Math.min(Math.max(footprintRadius, 1.5), 8.0);
    const samples = [
      [0.0, 0.0],
      [-radius, 0.0],
      [radius, 0.0],
      [0.0, -radius],
      [0.0, radius],
      [-radius * 0.7, -radius * 0.7],
      [radius * 0.7, -radius * 0.7],
      [-radius * 0.7, radius * 0.7],
      [radius * 0.7, radius * 0.7],
    ];
    let minHeight = Infinity;

    for (const sample of samples) {
      minHeight = Math.min(minHeight, this.terrain.getHeightAt(x + sample[0], z + sample[1]));
    }

    return minHeight;
  }

  getForestPoint(minRadius, maxRadius, options) {
    for (let attempt = 0; attempt < 32; attempt += 1) {
      const angle = this.random() * Math.PI * 2.0;
      const radiusRandom = options.preferOuterRing ? Math.pow(this.random(), 0.42) : Math.sqrt(this.random());
      const radius = minRadius + (maxRadius - minRadius) * radiusRandom;
      const x = Math.cos(angle) * radius + this.randomInRange(-2.5, 2.5);
      const z = Math.sin(angle) * radius + this.randomInRange(-2.5, 2.5);

      if (this.terrain.isRiverAt?.(x, z, 6.0)) {
        continue;
      }

      const height = this.terrain.getHeightAt(x, z);
      const slope = this.getSlopeAt(x, z);
      const centerClearance = this.smoothstep(12.0, 38.0, Math.sqrt(x * x + z * z));
      const ridgeBias = this.smoothstep(-2.0, 10.0, height);

      if (slope < options.maxSlope && this.random() < 0.25 + centerClearance * 0.35 + ridgeBias * 0.35) {
        return { x, z };
      }
    }

    for (let attempt = 0; attempt < 16; attempt += 1) {
      const fallbackAngle = this.random() * Math.PI * 2.0;
      const fallbackRadius = minRadius + (maxRadius - minRadius) * Math.pow(this.random(), 0.5);
      const x = Math.cos(fallbackAngle) * fallbackRadius;
      const z = Math.sin(fallbackAngle) * fallbackRadius;

      if (!this.terrain.isRiverAt?.(x, z, 6.0)) {
        return { x, z };
      }
    }

    return { x: minRadius, z: 0.0 };
  }

  getSlopeAt(x, z) {
    const sampleOffset = 1.0;
    const left = this.terrain.getHeightAt(x - sampleOffset, z);
    const right = this.terrain.getHeightAt(x + sampleOffset, z);
    const back = this.terrain.getHeightAt(x, z - sampleOffset);
    const front = this.terrain.getHeightAt(x, z + sampleOffset);

    return Math.max(Math.abs(right - left), Math.abs(front - back)) / (sampleOffset * 2.0);
  }

  addInstanceFadeAttribute(geometry, count, initialValue) {
    const fades = new Float32Array(count);
    fades.fill(initialValue);
    geometry.setAttribute('instanceFade', new THREE.InstancedBufferAttribute(fades, 1));
  }

  enableInstanceFade(material, swayOptions) {
    material.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = { value: 0.0 };
      shader.uniforms.uWindStrength = { value: this.windStrength };
      material.userData.shader = shader;
      shader.vertexShader = shader.vertexShader
        .replace(
          'void main() {',
          [
            'uniform float uTime;',
            'uniform float uWindStrength;',
            'attribute float instanceFade;',
            'varying float vInstanceFade;',
            '',
            'void main() {',
          ].join('\n'),
        )
        .replace(
          '#include <begin_vertex>',
          [
            '#include <begin_vertex>',
            '  vInstanceFade = instanceFade;',
            `  float swayMask = smoothstep(${swayOptions.swayHeightStart.toFixed(2)}, 1.0, position.y);`,
            '  float swayPhase = uTime * ' + swayOptions.swaySpeed.toFixed(2) + ' + instanceMatrix[3].x * 0.09 + instanceMatrix[3].z * 0.07;',
            '  float swayWave = sin(swayPhase + position.y * 0.35) + cos(swayPhase * 0.72 + position.y * 0.18) * 0.55;',
            '  transformed.x += swayWave * ' + swayOptions.swayAmplitude.toFixed(2) + ' * uWindStrength * swayMask;',
            '  transformed.z += swayWave * ' + (swayOptions.swayAmplitude * 0.42).toFixed(2) + ' * uWindStrength * swayMask;',
          ].join('\n'),
        );

      shader.fragmentShader = shader.fragmentShader
        .replace(
          'void main() {',
          'varying float vInstanceFade;\n\nvoid main() {',
        )
        .replace(
          '#include <alphatest_fragment>',
          [
            '#include <alphatest_fragment>',
            '  if (vInstanceFade <= 0.001) discard;',
          ].join('\n'),
        );
    };

    material.customProgramCacheKey = () => [
      'instance-fade',
      swayOptions.swayAmplitude.toFixed(3),
      swayOptions.swaySpeed.toFixed(3),
      swayOptions.swayHeightStart.toFixed(3),
    ].join(':');
    this.animatedMaterials.push(material);
  }

  setInstanceFade(mesh, index, value) {
    const attribute = mesh.geometry.getAttribute('instanceFade');

    if (!attribute) {
      return;
    }

    attribute.setX(index, value);
  }

  randomInRange(min, max) {
    return min + this.random() * (max - min);
  }

  loadTexture(path, options = {}) {
    const textureOptions = typeof options === 'boolean' ? { isColorMap: options } : options;
    const isColorMap = textureOptions.isColorMap === true;
    const flipY = textureOptions.flipY === true;
    const texture = this.textureLoader.load(path);

    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.magFilter = THREE.LinearFilter;
    texture.flipY = flipY;

    if (isColorMap) {
      texture.colorSpace = THREE.SRGBColorSpace;
    }

    return texture;
  }

  random() {
    this.randomState += 0x6d2b79f5;

    let value = this.randomState;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);

    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  }

  smoothstep(edge0, edge1, value) {
    const x = Math.min(Math.max((value - edge0) / (edge1 - edge0), 0.0), 1.0);

    return x * x * (3.0 - 2.0 * x);
  }

  setWeather(stormFactor) {
    this.targetWindStrength = THREE.MathUtils.lerp(0.16, 0.95, stormFactor);
  }

  getBackgroundVisibility() {
    const cameraHeightAboveGround = this.camera.position.y
      - this.terrain.getHeightAt(this.camera.position.x, this.camera.position.z);
    const cameraRadius = Math.sqrt(
      this.camera.position.x * this.camera.position.x
      + this.camera.position.z * this.camera.position.z,
    );
    const heightFactor = this.smoothstep(
      forestSettings.backgroundImpostorViewHeightStart,
      forestSettings.backgroundImpostorViewHeightEnd,
      cameraHeightAboveGround,
    );
    const radiusFactor = this.smoothstep(
      forestSettings.backgroundImpostorViewRadiusStart,
      forestSettings.backgroundImpostorViewRadiusEnd,
      cameraRadius,
    );

    return Math.max(heightFactor, radiusFactor);
  }

  update(time) {
    this.windStrength = THREE.MathUtils.lerp(this.windStrength, this.targetWindStrength, 0.045);

    for (const material of this.animatedMaterials) {
      const shader = material.userData.shader;

      if (shader) {
        shader.uniforms.uTime.value = time;
        shader.uniforms.uWindStrength.value = this.windStrength;
      }
    }

    this.updateLOD(false);
  }

  updateLOD(forceUpdate) {
    if (!this.camera || this.lodPlacements.length === 0) {
      return;
    }

    let modelNeedsUpdate = forceUpdate;
    let impostorNeedsUpdate = forceUpdate;
    let backgroundNeedsUpdate = forceUpdate;
    const backgroundVisibility = this.getBackgroundVisibility();
    const lodSwitchDistance = (
      forestSettings.lodFadeStartDistance + forestSettings.lodFadeEndDistance
    ) * 0.5;

    for (let i = 0; i < this.lodPlacements.length; i += 1) {
      const placement = this.lodPlacements[i];
      const dx = this.camera.position.x - placement.x;
      const dy = this.camera.position.y - placement.y;
      const dz = this.camera.position.z - placement.z;
      const distance = Math.sqrt(dx * dx + dy * dy + dz * dz);
      const modelFactor = distance < lodSwitchDistance ? 1.0 : 0.0;
      const impostorFactor = 1.0 - modelFactor;

      if (
        !forceUpdate
        && Math.abs(placement.modelFade - modelFactor) < 0.02
        && Math.abs(placement.impostorFade - impostorFactor) < 0.02
      ) {
        continue;
      }

      placement.modelFade = modelFactor;
      placement.impostorFade = impostorFactor;

      for (const mesh of this.modelTreeMeshes) {
        this.setInstanceFade(mesh, i, modelFactor);
      }

      for (const mesh of this.lodImpostorMeshes) {
        this.setInstanceFade(mesh, i, impostorFactor);
      }

      modelNeedsUpdate = true;
      impostorNeedsUpdate = true;
    }

    for (let i = 0; i < this.backgroundImpostorPlacements.length; i += 1) {
      const placement = this.backgroundImpostorPlacements[i];
      const dx = this.camera.position.x - placement.x;
      const dy = this.camera.position.y - placement.y;
      const dz = this.camera.position.z - placement.z;
      const distance = Math.sqrt(dx * dx + dy * dy + dz * dz);
      const backgroundFactor = this.smoothstep(
        forestSettings.backgroundImpostorFadeStartDistance,
        forestSettings.backgroundImpostorFadeEndDistance,
        distance,
      ) * backgroundVisibility;

      if (!forceUpdate && Math.abs(placement.impostorFade - backgroundFactor) < 0.02) {
        continue;
      }

      placement.impostorFade = backgroundFactor;

      for (const mesh of this.backgroundImpostorMeshes) {
        this.setInstanceFade(mesh, i, backgroundFactor);
      }

      backgroundNeedsUpdate = true;
    }

    if (modelNeedsUpdate) {
      for (const mesh of this.modelTreeMeshes) {
        const attribute = mesh.geometry.getAttribute('instanceFade');

        if (attribute) {
          attribute.needsUpdate = true;
        }
      }
    }

    if (impostorNeedsUpdate) {
      for (const mesh of this.lodImpostorMeshes) {
        const attribute = mesh.geometry.getAttribute('instanceFade');

        if (attribute) {
          attribute.needsUpdate = true;
        }
      }
    }

    if (backgroundNeedsUpdate) {
      for (const mesh of this.backgroundImpostorMeshes) {
        const attribute = mesh.geometry.getAttribute('instanceFade');

        if (attribute) {
          attribute.needsUpdate = true;
        }
      }
    }
  }
}
