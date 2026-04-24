import * as THREE from 'three';

const riverSettings = {
  minX: -36.0,
  maxX: 36.0,
  minZ: -28.0,
  maxZ: 28.0,
  lengthSegments: 180,
  widthSegments: 140,
  surfaceLift: 0,
};

export default class River {
  constructor(scene, terrain) {
    this.scene = scene;
    this.terrain = terrain;
    this.material = this.createMaterial();
    this.mesh = new THREE.Mesh(this.createGeometry(), this.material);

    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 2;
    this.scene.add(this.mesh);
  }

  destroy() {
    if (this.mesh) {
      this.scene.remove(this.mesh);
      this.mesh.geometry?.dispose();
      this.mesh.material?.dispose();
      this.mesh = null;
    }
  }

  createGeometry() {
    const positions = [];
    const uvs = [];
    const riverSides = [];
    const riverMasks = [];
    const riverEdges = [];
    const indices = [];

    for (let i = 0; i <= riverSettings.lengthSegments; i += 1) {
      const t = i / riverSettings.lengthSegments;
      const x = THREE.MathUtils.lerp(riverSettings.minX, riverSettings.maxX, t);

      for (let j = 0; j <= riverSettings.widthSegments; j += 1) {
        const v = j / riverSettings.widthSegments;
        const z = THREE.MathUtils.lerp(riverSettings.minZ, riverSettings.maxZ, v);
        const worldX = x;
        const y = this.terrain.getRiverSurfaceLevel(worldX) + riverSettings.surfaceLift;
        const riverMask = this.terrain.getRiverMask(worldX, z);
        const edge = 1.0 - riverMask;

        positions.push(worldX, y, z);
        uvs.push(t * 9.0, v);
        riverSides.push(0.0);
        riverMasks.push(riverMask);
        riverEdges.push(edge);
      }
    }

    const rowSize = riverSettings.widthSegments + 1;

    for (let i = 0; i < riverSettings.lengthSegments; i += 1) {
      for (let j = 0; j < riverSettings.widthSegments; j += 1) {
        const a = i * rowSize + j;
        const b = a + 1;
        const c = a + rowSize;
        const d = c + 1;

        indices.push(a, c, b, b, c, d);
      }
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geometry.setAttribute('riverSide', new THREE.Float32BufferAttribute(riverSides, 1));
    geometry.setAttribute('riverMask', new THREE.Float32BufferAttribute(riverMasks, 1));
    geometry.setAttribute('riverEdge', new THREE.Float32BufferAttribute(riverEdges, 1));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();

    return geometry;
  }

  createMaterial() {
    return new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      fog: true,
      side: THREE.DoubleSide,
      forceSinglePass: true,
      uniforms: THREE.UniformsUtils.merge([
        THREE.UniformsLib.fog,
        {
          uTime: { value: 0.0 },
          uRainStrength: { value: 0.0 },
          uSunDirection: { value: new THREE.Vector3(-1.0, 0.7, 0.25).normalize() },
          uDeepColor: { value: new THREE.Color(0x123b42) },
          uShallowColor: { value: new THREE.Color(0x3f8c91) },
          uFoamColor: { value: new THREE.Color(0xe3eee5) },
          uSkyColor: { value: new THREE.Color(0xb8d7e9) },
        },
      ]),
      vertexShader: `
        uniform float uTime;
        uniform float uRainStrength;

        attribute float riverSide;
        attribute float riverMask;
        attribute float riverEdge;

        #include <fog_pars_vertex>

        varying vec2 vUv;
        varying float vRiverSide;
        varying float vRiverMask;
        varying float vEdge;
        varying float vRainRipple;
        varying vec3 vWorldPosition;

        float rippleWave(vec2 p, vec2 center, float timeOffset, float frequency, float speed) {
          vec2 delta = p - center;
          float dist = length(delta);
          float ring = sin(dist * frequency - (uTime + timeOffset) * speed);
          float envelope = exp(-dist * 3.4);
          return ring * envelope;
        }

        void main() {
          vUv = uv;
          vRiverSide = riverSide;
          vEdge = riverEdge;
          vRiverMask = riverMask;

          vec3 transformed = position;
          float edgeFalloff = 1.0 - smoothstep(0.62, 1.0, riverEdge);
          float waveA = sin(position.x * 0.22 + position.z * 0.08 + uTime * 1.45);
          float waveB = sin(position.x * -0.11 + position.z * 0.31 + uTime * 0.95);
          float rainRipple = 0.0;
          rainRipple += rippleWave(position.xz * 0.09, vec2(0.18, 0.27), 0.0, 26.0, 3.5);
          rainRipple += rippleWave(position.xz * 0.11, vec2(0.74, 0.41), 0.7, 24.0, 4.9);
          rainRipple += rippleWave(position.xz * 0.1, vec2(0.36, 0.83), 1.3, 28.0, 5.8);
          rainRipple *= uRainStrength * vRiverMask;
          transformed.y += (waveA * 0.02 + waveB * 0.03) * edgeFalloff * vRiverMask;
          transformed.y += rainRipple * 0.01;
          vRainRipple = rainRipple;

          vec4 worldPosition = modelMatrix * vec4(transformed, 1.0);
          vec4 mvPosition = viewMatrix * worldPosition;
          vWorldPosition = worldPosition.xyz;
          gl_Position = projectionMatrix * mvPosition;
          #include <fog_vertex>
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uRainStrength;
        uniform vec3 uSunDirection;
        uniform vec3 uDeepColor;
        uniform vec3 uShallowColor;
        uniform vec3 uFoamColor;
        uniform vec3 uSkyColor;

        #include <fog_pars_fragment>

        varying vec2 vUv;
        varying float vRiverSide;
        varying float vRiverMask;
        varying float vEdge;
        varying float vRainRipple;
        varying vec3 vWorldPosition;

        float hash(float p) {
          vec2 p2 = fract(vec2(p) * vec2(4.438975, 3.972973));
          p2 += dot(p2.yx, p2.xy + 19.19);
          return fract(p2.x * p2.y);
        }

        vec2 hash2(float p) {
          vec3 p3 = fract(vec3(p) * vec3(0.1031, 0.1030, 0.0973));
          p3 += dot(p3, p3.yzx + 19.19);
          return fract((p3.xx + p3.yz) * p3.zy);
        }

        vec3 smoothNoiseDXY(vec2 o) {
          vec2 p = floor(o);
          vec2 f = fract(o);
          float n = p.x + p.y * 57.0;
          float a = hash(n + 0.0);
          float b = hash(n + 1.0);
          float c = hash(n + 57.0);
          float d = hash(n + 58.0);
          vec2 f2 = f * f;
          vec2 f3 = f2 * f;
          vec2 t = 3.0 * f2 - 2.0 * f3;
          vec2 dt = 6.0 * f - 6.0 * f2;
          float u = t.x;
          float v = t.y;
          float du = dt.x;
          float dv = dt.y;
          float value = a + (b - a) * u + (c - a) * v + (a - b + d - c) * u * v;
          float dx = (b - a) * du + (a - b + d - c) * du * v;
          float dy = (c - a) * dv + (a - b + d - c) * u * dv;

          return vec3(dx, dy, value);
        }

        vec3 fbmDXY(vec2 p, vec2 flow, float persistence, float distortion) {
          vec3 result = vec3(0.0);
          float total = 0.0;
          float amplitude = 1.0;

          for (int i = 0; i < 3; i += 1) {
            p += flow;
            flow *= -0.75;
            vec3 sampleValue = smoothNoiseDXY(p);
            result += sampleValue * amplitude;
            p += sampleValue.xy * distortion;
            p *= 2.0;
            total += amplitude;
            amplitude *= persistence;
          }

          return result / max(total, 0.0001);
        }

        vec4 sampleWaterNormal(vec2 uv, vec2 flowOffset, float magnitude, float foamHint) {
          vec2 filterWidth = max(abs(dFdx(uv)), abs(dFdy(uv)));
          float filterSize = max(filterWidth.x, filterWidth.y);
          float scale = 1.0 / (1.0 + filterSize * filterSize * 1800.0);
          float gradientAscent = 0.25 + foamHint * -1.2;
          vec3 dxy = fbmDXY(uv * 18.0, flowOffset * 18.0, 0.72 + foamHint * 0.2, gradientAscent);
          scale *= max(0.28, 1.0 - foamHint * 4.0);
          vec3 blended = mix(vec3(0.0, 1.0, 0.0), normalize(vec3(dxy.x, magnitude, dxy.y)), scale);

          return vec4(normalize(blended), dxy.z * scale);
        }

        float sampleWaterFoam(vec2 uv, vec2 flowOffset, float foamHint) {
          float value = fbmDXY(uv * 24.0, flowOffset * 35.0, 0.78, -0.45).z;
          float amount = mix(0.28, 0.18, foamHint);
          value = max(0.0, (value - amount) / max(amount, 0.0001));

          return pow(0.5, value);
        }

        vec4 sampleFlowingNormal(vec2 uv, vec2 flowRate, float foamHint, float time, out float foamTex) {
          float magnitude = 2.4 / (1.0 + dot(flowRate, flowRate) * 5.0);
          float t0 = fract(time);
          float t1 = fract(time + 0.5);
          float i0 = floor(time);
          float i1 = floor(time + 0.5);
          float o0 = t0 - 0.5;
          float o1 = t1 - 0.5;
          vec2 uv0 = uv + hash2(i0);
          vec2 uv1 = uv + hash2(i1);
          vec4 sample0 = sampleWaterNormal(uv0, flowRate * o0, magnitude, foamHint);
          vec4 sample1 = sampleWaterNormal(uv1, flowRate * o1, magnitude, foamHint);
          float weight = abs(t0 - 0.5) * 2.0;
          float foam0 = sampleWaterFoam(uv0, flowRate * o0 * 0.25, foamHint);
          float foam1 = sampleWaterFoam(uv1, flowRate * o1 * 0.25, foamHint);
          vec4 result = mix(sample0, sample1, weight);
          result.xyz = normalize(result.xyz);
          foamTex = mix(foam0, foam1, weight);

          return result;
        }

        vec3 getLakeFlow(vec2 worldPos, float edge) {
          vec2 wind = vec2(0.22, -0.03);
          vec2 swirl = vec2(
            sin(worldPos.y * 0.12 + uTime * 0.12),
            cos(worldPos.x * 0.1 - uTime * 0.11)
          ) * 0.08;
          float shoreFoam = smoothstep(0.48, 0.98, edge);
          float flowStrength = mix(0.18, 0.42, shoreFoam);

          return vec3((wind + swirl) * flowStrength, shoreFoam);
        }

        float rainSpeckle(vec2 uv, float timeShift) {
          vec2 cell = floor(uv);
          vec2 f = fract(uv) - 0.5;
          float seed = hash(cell.x + cell.y * 57.0 + timeShift);
          vec2 center = vec2(
            fract(seed * 17.13) - 0.5,
            fract(seed * 31.73) - 0.5
          ) * 0.7;
          float dist = length(f - center);
          float ring = smoothstep(0.24, 0.04, abs(dist - 0.12));
          float fade = 1.0 - fract(uTime * 1.8 + seed * 5.0);

          return ring * fade;
        }

        void main() {
          if (vRiverMask <= 0.01) {
            discard;
          }

          vec3 flowRateAndFoam = getLakeFlow(vWorldPosition.xz, vEdge);
          vec2 flowRate = flowRateAndFoam.xy;
          float foamHint = flowRateAndFoam.z;
          float foamTex = 1.0;
          vec4 flowingNormal = sampleFlowingNormal(vWorldPosition.xz * 0.18, flowRate, foamHint, uTime * 0.18, foamTex);
          vec3 viewDir = normalize(cameraPosition - vWorldPosition);
          vec3 waveNormal = normalize(mix(vec3(0.0, 1.0, 0.0), flowingNormal.xyz, 0.92));

          float fresnel = pow(1.0 - max(dot(viewDir, waveNormal), 0.0), 3.0);
          float shoreFoam = smoothstep(0.58, 0.96, vEdge) * smoothstep(0.2, 0.9, foamHint);
          float foam = clamp(shoreFoam * (1.0 - pow(foamTex, 1.2)) * 0.85, 0.0, 1.0);
          float rainRipples = rainSpeckle(vWorldPosition.xz * 0.9, 0.0);
          rainRipples += rainSpeckle(vWorldPosition.xz * 1.15 + 13.4, 7.0);
          rainRipples = clamp(rainRipples * 0.2 + abs(vRainRipple) * 1.6, 0.0, 1.0) * uRainStrength;
          float shallow = smoothstep(0.3, 1.0, vEdge);
          vec3 waterColor = mix(uDeepColor, uShallowColor, shallow);
          waterColor = mix(waterColor, uShallowColor * 1.08 + vec3(0.06, 0.07, 0.07), rainRipples * 0.2);
          vec3 reflectedSky = mix(uSkyColor * 0.28, uSkyColor * 0.92, fresnel);
          float sunSpec = pow(max(dot(reflect(-uSunDirection, waveNormal), viewDir), 0.0), 64.0);
          vec3 color = waterColor + reflectedSky * (0.18 + fresnel * 0.35) + sunSpec * vec3(1.0, 0.86, 0.52) * 1.35;

          color = mix(color, uFoamColor, foam * 0.42 + rainRipples * 0.18);

          float alpha = mix(0.92, 0.78, shallow);
          alpha = mix(alpha, 0.96, foam + rainRipples * 0.14);
          alpha *= vRiverMask;

          gl_FragColor = vec4(color, alpha);
          #include <fog_fragment>
        }
      `,
    });
  }

  update(time) {
    this.material.uniforms.uTime.value = time;
  }

  setRainStrength(value) {
    this.material.uniforms.uRainStrength.value = THREE.MathUtils.clamp(value, 0.0, 1.0);
  }

  smoothstep(edge0, edge1, value) {
    const x = Math.min(Math.max((value - edge0) / (edge1 - edge0), 0.0), 1.0);

    return x * x * (3.0 - 2.0 * x);
  }
}
