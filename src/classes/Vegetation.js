import * as THREE from 'three';
import { EXRLoader } from 'three/addons/loaders/EXRLoader.js';

const vegetationSettings = {
  grassCount: 200000,
  grassAreaRatio: 0.88,
  grassMinScale: 0.55,
  grassMaxScale: 1.01,
  grassHeightOffset: -0.04,
  maxGrassSlope: 0.48,
  bushCount: 100, //Buissons
  bushAreaRatio: 0.82,
  bushMinScale: 0.9,
  bushMaxScale: 2.15,
  bushHeightOffset: -0.08,
  maxBushSlope: 0.36,
  fernCount: 1050,
  fernAreaRatio: 0.72,
  fernMinScale: 0.55,
  fernMaxScale: 1.45,
  fernHeightOffset: -0.04,
  maxFernSlope: 0.34,
  botanyCount: 500,
  botanyAreaRatio: 0.62,
  botanyMinScale: 0.65,
  botanyMaxScale: 1.2,
  botanyHeightOffset: -0.03,
  maxBotanySlope: 0.3,
  flowerCount: 420,
  flowerAreaRatio: 0.58,
  flowerMinScale: 0.45,
  flowerMaxScale: 0.9,
  flowerHeightOffset: -0.02,
  maxFlowerSlope: 0.26,
  deadTrunkCount: 36,
  deadTrunkAreaRatio: 0.86,
  deadTrunkMinScale: 0.8,
  deadTrunkMaxScale: 1.45,
  deadTrunkHeightOffset: -0.05,
  maxDeadTrunkSlope: 0.34,
  seed: 1842,
};

const grassAtlas = {
  columns: 4,
  rows: 3,
  enabledTiles: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
};

export default class Vegetation {
  constructor(scene, terrain) {
    this.scene = scene;
    this.terrain = terrain;
    this.textureLoader = new THREE.TextureLoader();
    this.exrLoader = new EXRLoader();
    this.grassMaterial = null;
    this.randomState = vegetationSettings.seed;
    this.meshes = [];

    this.dummy = new THREE.Object3D();
    this.addGrass();
    this.addBushes();
    this.addPlants();
    this.addFlowers();
    this.addDeadTrunks();
  }

  addGrass() {
    const colorMap = this.loadTexture('./src/assets/textures/herbes/grass_bermuda_01_diff_1k.png', true);
    const alphaMap = this.loadTexture('./src/assets/textures/herbes/grass_bermuda_01_alpha_1k.png');

    this.grassMaterial = new THREE.MeshStandardMaterial({
      map: colorMap,
      alphaMap,
      alphaTest: 0.42,
      side: THREE.DoubleSide,
      roughness: 0.95,
      metalness: 0.0,
    });
    this.addGrassWind(this.grassMaterial);

    const variantCount = grassAtlas.enabledTiles.length;
    const baseCount = Math.floor(vegetationSettings.grassCount / variantCount);
    const remainder = vegetationSettings.grassCount % variantCount;

    for (let i = 0; i < variantCount; i += 1) {
      const tileIndex = grassAtlas.enabledTiles[i];
      const instanceCount = baseCount + (i < remainder ? 1 : 0);
      const geometry = this.createCrossedGrassGeometry(0.85, 1.35, this.getAtlasUvRect(tileIndex));
      const grass = new THREE.InstancedMesh(geometry, this.grassMaterial, instanceCount);

      grass.frustumCulled = false;
      this.scatterGrass(grass, instanceCount);
      this.scene.add(grass);
      this.meshes.push(grass);
    }
  }

  addBushes() {
    const geometry = this.createCrossedPlantGeometry(2.6, 1.55, 4);
    const colorMap = this.loadTexture('./src/assets/textures/Buisson_BaseColor.png', true);
    const normalMap = this.loadTexture('./src/assets/textures/Buisson_Normal.png');
    const roughnessMap = this.loadTexture('./src/assets/textures/buisson_OcclusionRoughnessMetallic.png');
    const material = new THREE.MeshStandardMaterial({
      map: colorMap,
      normalMap,
      roughnessMap,
      transparent: true,
      alphaTest: 0.42,
      side: THREE.DoubleSide,
      roughness: 0.9,
      metalness: 0.0,
    });
    const bushes = new THREE.InstancedMesh(geometry, material, vegetationSettings.bushCount);

    bushes.castShadow = true;
    bushes.receiveShadow = true;
    bushes.frustumCulled = false;
    this.scatterBushes(bushes);
    this.scene.add(bushes);
    this.meshes.push(bushes);
  }

  addPlants() {
    const fernMaterial = this.createAlphaPlantMaterial({
      colorPath: './src/assets/textures/fern/fern_02_diff_1k.png',
      alphaPath: './src/assets/textures/fern/fern_02_alpha_1k.png',
      normalPath: './src/assets/textures/fern/fern_02_nor_dx_1k.png',
      alphaTest: 0.45,
    });
    const fernGeometry = this.createCrossedPlantGeometry(1.4, 1.25, 3);
    const ferns = new THREE.InstancedMesh(fernGeometry, fernMaterial, vegetationSettings.fernCount);

    ferns.castShadow = true;
    ferns.receiveShadow = true;
    ferns.frustumCulled = false;
    this.scatterPlants(ferns, {
      count: vegetationSettings.fernCount,
      areaRatio: vegetationSettings.fernAreaRatio,
      minScale: vegetationSettings.fernMinScale,
      maxScale: vegetationSettings.fernMaxScale,
      heightOffset: vegetationSettings.fernHeightOffset,
      maxSlope: vegetationSettings.maxFernSlope,
      clusterCount: 16,
      clusterSpread: 4.5,
      valleyTop: 5.5,
      valleyBottom: -5.2,
    });
    this.scene.add(ferns);
    this.meshes.push(ferns);

    const botanyMaterial = this.createAlphaPlantMaterial({
      colorPath: './src/assets/textures/bottany/anthurium_botany_01_diff_1k.png',
      alphaPath: './src/assets/textures/bottany/anthurium_botany_01_alpha_1k.png',
      normalPath: './src/assets/textures/bottany/anthurium_botany_01_nor_dx_1k.png',
      alphaTest: 0.48,
    });
    const botanyGeometry = this.createCrossedPlantGeometry(1.0, 1.45, 3);
    const botany = new THREE.InstancedMesh(botanyGeometry, botanyMaterial, vegetationSettings.botanyCount);

    botany.castShadow = true;
    botany.receiveShadow = true;
    botany.frustumCulled = false;
    this.scatterPlants(botany, {
      count: vegetationSettings.botanyCount,
      areaRatio: vegetationSettings.botanyAreaRatio,
      minScale: vegetationSettings.botanyMinScale,
      maxScale: vegetationSettings.botanyMaxScale,
      heightOffset: vegetationSettings.botanyHeightOffset,
      maxSlope: vegetationSettings.maxBotanySlope,
      clusterCount: 9,
      clusterSpread: 3.0,
      valleyTop: 3.5,
      valleyBottom: -5.5,
    });
    this.scene.add(botany);
    this.meshes.push(botany);
  }

  addFlowers() {
    const colorMap = this.loadTexture('./src/assets/textures/flower/periwinkle_plant_diff_1k.png', true);
    const normalMap = this.loadTexture('./src/assets/textures/flower/periwinkle_plant_nor_dx_1k.png');
    const roughnessMap = this.loadTexture('./src/assets/textures/flower/periwinkle_plant_rough_1k.png');
    const material = new THREE.MeshStandardMaterial({
      map: colorMap,
      normalMap,
      roughnessMap,
      transparent: true,
      alphaTest: 0.5,
      side: THREE.DoubleSide,
      roughness: 0.94,
      metalness: 0.0,
    });
    const geometry = this.createCrossedPlantGeometry(0.9, 0.55, 3);
    const flowers = new THREE.InstancedMesh(geometry, material, vegetationSettings.flowerCount);

    flowers.castShadow = true;
    flowers.receiveShadow = true;
    flowers.frustumCulled = false;
    this.scatterPlants(flowers, {
      count: vegetationSettings.flowerCount,
      areaRatio: vegetationSettings.flowerAreaRatio,
      minScale: vegetationSettings.flowerMinScale,
      maxScale: vegetationSettings.flowerMaxScale,
      heightOffset: vegetationSettings.flowerHeightOffset,
      maxSlope: vegetationSettings.maxFlowerSlope,
      clusterCount: 14,
      clusterSpread: 2.4,
      valleyTop: 3.0,
      valleyBottom: -4.0,
    });
    this.scene.add(flowers);
    this.meshes.push(flowers);
  }

  addDeadTrunks() {
    const colorMap = this.loadTexture(
      './src/assets/textures/tronc_arbre/textures/dead_tree_trunk_02_diff_1k.jpg',
      true,
    );
    const normalMap = this.loadExrTexture(
      './src/assets/textures/tronc_arbre/textures/dead_tree_trunk_02_nor_gl_1k.exr',
    );
    const roughnessMap = this.loadExrTexture(
      './src/assets/textures/tronc_arbre/textures/dead_tree_trunk_02_rough_1k.exr',
    );
    const geometry = new THREE.CylinderGeometry(0.16, 0.28, 4.6, 10, 1, false);
    const material = new THREE.MeshStandardMaterial({
      map: colorMap,
      normalMap,
      roughnessMap,
      roughness: 1.0,
      metalness: 0.0,
    });
    const trunks = new THREE.InstancedMesh(geometry, material, vegetationSettings.deadTrunkCount);

    trunks.castShadow = true;
    trunks.receiveShadow = true;
    trunks.frustumCulled = false;
    this.scatterDeadTrunks(trunks);
    this.scene.add(trunks);
    this.meshes.push(trunks);
  }

  destroy() {
    for (const mesh of this.meshes) {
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

    this.meshes.length = 0;
    this.grassMaterial = null;
  }

  createAlphaPlantMaterial(options) {
    const colorMap = this.loadTexture(options.colorPath, true);
    const alphaMap = this.loadTexture(options.alphaPath);
    const normalMap = this.loadTexture(options.normalPath);

    return new THREE.MeshStandardMaterial({
      map: colorMap,
      alphaMap,
      normalMap,
      transparent: true,
      alphaTest: options.alphaTest,
      side: THREE.DoubleSide,
      roughness: 0.92,
      metalness: 0.0,
    });
  }

  scatterDeadTrunks(instancedMesh) {
    const halfSize = this.terrain.getSize() * 0.5;
    const maxRadius = halfSize * vegetationSettings.deadTrunkAreaRatio;

    for (let i = 0; i < vegetationSettings.deadTrunkCount; i += 1) {
      const point = this.getDeadTrunkPoint(maxRadius);
      const height = this.terrain.getHeightAt(point.x, point.z);
      const scale = this.randomInRange(
        vegetationSettings.deadTrunkMinScale,
        vegetationSettings.deadTrunkMaxScale,
      );

      this.dummy.position.set(point.x, height + vegetationSettings.deadTrunkHeightOffset, point.z);
      this.dummy.rotation.set(
        this.randomInRange(-0.15, 0.15),
        this.random() * Math.PI * 2.0,
        this.randomInRange(-0.2, 0.2),
      );
      this.dummy.scale.setScalar(scale);
      this.dummy.updateMatrix();
      instancedMesh.setMatrixAt(i, this.dummy.matrix);
    }

    instancedMesh.instanceMatrix.needsUpdate = true;
  }

  createCrossedPlantGeometry(width, height, planeCount) {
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

  createCrossedGrassGeometry(width, height, uvRect) {
    const positions = [];
    const uvs = [];
    const indices = [];
    const planeCount = 3;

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

      uvs.push(
        uvRect.u0,
        uvRect.v0,
        uvRect.u1,
        uvRect.v0,
        uvRect.u0,
        uvRect.v1,
        uvRect.u1,
        uvRect.v1,
      );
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

  getAtlasUvRect(tileIndex) {
    const column = tileIndex % grassAtlas.columns;
    const rowFromTop = Math.floor(tileIndex / grassAtlas.columns);
    const tileWidth = 1.0 / grassAtlas.columns;
    const tileHeight = 1.0 / grassAtlas.rows;
    const padding = 0.012;
    const u0 = column * tileWidth + padding;
    const u1 = (column + 1.0) * tileWidth - padding;
    const v0 = 1.0 - (rowFromTop + 1.0) * tileHeight + padding;
    const v1 = 1.0 - rowFromTop * tileHeight - padding;

    return { u0, u1, v0, v1 };
  }

  addGrassWind(material) {
    material.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = { value: 0.0 };
      material.userData.shader = shader;

      shader.vertexShader = shader.vertexShader.replace(
        '#include <common>',
        `
        #include <common>
        uniform float uTime;
        `,
      );

      shader.vertexShader = shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
        #include <begin_vertex>
        float bladeStrength = smoothstep(0.0, 1.25, position.y);
        float windPhase = uTime * 1.4 + instanceMatrix[3].x * 0.22 + instanceMatrix[3].z * 0.18;
        transformed.x += sin(windPhase) * 0.16 * bladeStrength;
        transformed.z += cos(windPhase * 0.73) * 0.08 * bladeStrength;
        `,
      );
    };
  }

  scatterGrass(grass, count) {
    const halfSize = this.terrain.getSize() * 0.5;
    const maxRadius = halfSize * vegetationSettings.grassAreaRatio;

    for (let i = 0; i < count; i += 1) {
      const point = this.getGrassPoint(maxRadius);
      const height = this.terrain.getHeightAt(point.x, point.z);
      const scale = this.randomInRange(vegetationSettings.grassMinScale, vegetationSettings.grassMaxScale);

      this.dummy.position.set(point.x, height + vegetationSettings.grassHeightOffset, point.z);
      this.dummy.rotation.set(0.0, this.random() * Math.PI * 2.0, 0.0);
      this.dummy.scale.set(scale * this.randomInRange(0.75, 1.15), scale, scale * this.randomInRange(0.75, 1.15));
      this.dummy.updateMatrix();
      grass.setMatrixAt(i, this.dummy.matrix);
    }

    grass.instanceMatrix.needsUpdate = true;
  }

  scatterBushes(bushes) {
    const halfSize = this.terrain.getSize() * 0.5;
    const maxRadius = halfSize * vegetationSettings.bushAreaRatio;

    for (let i = 0; i < vegetationSettings.bushCount; i += 1) {
      const point = this.getBushPoint(maxRadius);
      const height = this.terrain.getHeightAt(point.x, point.z);
      const scale = this.randomInRange(vegetationSettings.bushMinScale, vegetationSettings.bushMaxScale);

      this.dummy.position.set(point.x, height + vegetationSettings.bushHeightOffset, point.z);
      this.dummy.rotation.set(0.0, this.random() * Math.PI * 2.0, 0.0);
      this.dummy.scale.set(scale * this.randomInRange(0.85, 1.25), scale, scale * this.randomInRange(0.85, 1.25));
      this.dummy.updateMatrix();
      bushes.setMatrixAt(i, this.dummy.matrix);
    }

    bushes.instanceMatrix.needsUpdate = true;
  }

  scatterPlants(instancedMesh, options) {
    const halfSize = this.terrain.getSize() * 0.5;
    const maxRadius = halfSize * options.areaRatio;

    for (let i = 0; i < options.count; i += 1) {
      const point = this.getClusteredPlantPoint(maxRadius, options);
      const height = this.terrain.getHeightAt(point.x, point.z);
      const scale = this.randomInRange(options.minScale, options.maxScale);

      this.dummy.position.set(point.x, height + options.heightOffset, point.z);
      this.dummy.rotation.set(0.0, this.random() * Math.PI * 2.0, 0.0);
      this.dummy.scale.set(scale * this.randomInRange(0.85, 1.18), scale, scale * this.randomInRange(0.85, 1.18));
      this.dummy.updateMatrix();
      instancedMesh.setMatrixAt(i, this.dummy.matrix);
    }

    instancedMesh.instanceMatrix.needsUpdate = true;
  }

  getGrassPoint(maxRadius) {
    for (let attempt = 0; attempt < 24; attempt += 1) {
      const angle = this.random() * Math.PI * 2.0;
      const radius = Math.sqrt(this.random()) * maxRadius;
      const x = Math.cos(angle) * radius;
      const z = Math.sin(angle) * radius;

      if (this.terrain.isRiverAt?.(x, z, 0.8)) {
        continue;
      }

      const height = this.terrain.getHeightAt(x, z);
      const slope = this.getSlopeAt(x, z);
      const valleyBias = this.smoothstep(8.0, -5.5, height);

      if (slope < vegetationSettings.maxGrassSlope && this.random() < 0.35 + valleyBias * 0.65) {
        return { x, z };
      }
    }

    const fallbackAngle = this.random() * Math.PI * 2.0;
    const fallbackRadius = Math.sqrt(this.random()) * maxRadius * 0.45;

    const x = Math.cos(fallbackAngle) * fallbackRadius;
    const z = Math.sin(fallbackAngle) * fallbackRadius;

    if (this.terrain.isRiverAt?.(x, z, 0.8)) {
      return { x: 0.0, z: maxRadius * 0.35 };
    }

    return { x, z };
  }

  getBushPoint(maxRadius) {
    for (let attempt = 0; attempt < 24; attempt += 1) {
      const clusterAngle = Math.floor(this.random() * 12.0) / 12.0 * Math.PI * 2.0;
      const angle = clusterAngle + this.randomInRange(-0.28, 0.28);
      const radius = Math.pow(this.random(), 0.72) * maxRadius;
      const x = Math.cos(angle) * radius + this.randomInRange(-3.5, 3.5);
      const z = Math.sin(angle) * radius + this.randomInRange(-3.5, 3.5);

      if (this.terrain.isRiverAt?.(x, z, 2.5)) {
        continue;
      }

      const height = this.terrain.getHeightAt(x, z);
      const slope = this.getSlopeAt(x, z);
      const valleyBias = this.smoothstep(7.0, -4.5, height);

      if (slope < vegetationSettings.maxBushSlope && this.random() < 0.28 + valleyBias * 0.55) {
        return { x, z };
      }
    }

    const fallbackAngle = this.random() * Math.PI * 2.0;
    const fallbackRadius = Math.sqrt(this.random()) * maxRadius * 0.65;

    const x = Math.cos(fallbackAngle) * fallbackRadius;
    const z = Math.sin(fallbackAngle) * fallbackRadius;

    if (this.terrain.isRiverAt?.(x, z, 2.5)) {
      return { x: -maxRadius * 0.35, z: maxRadius * 0.28 };
    }

    return { x, z };
  }

  getClusteredPlantPoint(maxRadius, options) {
    for (let attempt = 0; attempt < 28; attempt += 1) {
      const clusterAngle = Math.floor(this.random() * options.clusterCount) / options.clusterCount * Math.PI * 2.0;
      const angle = clusterAngle + this.randomInRange(-0.22, 0.22);
      const radius = Math.pow(this.random(), 0.82) * maxRadius;
      const x = Math.cos(angle) * radius + this.randomInRange(-options.clusterSpread, options.clusterSpread);
      const z = Math.sin(angle) * radius + this.randomInRange(-options.clusterSpread, options.clusterSpread);

      if (this.terrain.isRiverAt?.(x, z, 1.3)) {
        continue;
      }

      const height = this.terrain.getHeightAt(x, z);
      const slope = this.getSlopeAt(x, z);
      const valleyBias = this.smoothstep(options.valleyTop, options.valleyBottom, height);

      if (slope < options.maxSlope && this.random() < 0.25 + valleyBias * 0.62) {
        return { x, z };
      }
    }

    const fallbackAngle = this.random() * Math.PI * 2.0;
    const fallbackRadius = Math.sqrt(this.random()) * maxRadius * 0.5;

    const x = Math.cos(fallbackAngle) * fallbackRadius;
    const z = Math.sin(fallbackAngle) * fallbackRadius;

    if (this.terrain.isRiverAt?.(x, z, 1.3)) {
      return { x: maxRadius * 0.28, z: -maxRadius * 0.32 };
    }

    return { x, z };
  }

  getDeadTrunkPoint(maxRadius) {
    for (let attempt = 0; attempt < 30; attempt += 1) {
      const angle = this.random() * Math.PI * 2.0;
      const radius = Math.pow(this.random(), 0.78) * maxRadius;
      const x = Math.cos(angle) * radius + this.randomInRange(-2.0, 2.0);
      const z = Math.sin(angle) * radius + this.randomInRange(-2.0, 2.0);

      if (this.terrain.isRiverAt?.(x, z, 2.8)) {
        continue;
      }

      const height = this.terrain.getHeightAt(x, z);
      const slope = this.getSlopeAt(x, z);
      const ridgeBias = this.smoothstep(-2.0, 7.0, height);

      if (slope < vegetationSettings.maxDeadTrunkSlope && this.random() < 0.22 + ridgeBias * 0.42) {
        return { x, z };
      }
    }

    return { x: maxRadius * 0.3, z: -maxRadius * 0.18 };
  }

  getSlopeAt(x, z) {
    const sampleOffset = 0.8;
    const left = this.terrain.getHeightAt(x - sampleOffset, z);
    const right = this.terrain.getHeightAt(x + sampleOffset, z);
    const back = this.terrain.getHeightAt(x, z - sampleOffset);
    const front = this.terrain.getHeightAt(x, z + sampleOffset);

    return Math.max(Math.abs(right - left), Math.abs(front - back)) / (sampleOffset * 2.0);
  }

  loadTexture(path, isColorMap = false) {
    const texture = this.textureLoader.load(path);

    if (isColorMap) {
      texture.colorSpace = THREE.SRGBColorSpace;
    }

    return texture;
  }

  loadExrTexture(path) {
    return this.exrLoader.load(path);
  }

  randomInRange(min, max) {
    return min + this.random() * (max - min);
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

  update(time) {
    const shader = this.grassMaterial?.userData.shader;

    if (shader) {
      shader.uniforms.uTime.value = time;
    }
  }
}
