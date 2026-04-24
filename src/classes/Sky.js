import * as THREE from 'three';

const vertexShader = `
varying vec3 vWorldDirection;

void main() {
  vec4 worldPosition = modelMatrix * vec4(position, 1.0);
  vWorldDirection = normalize(worldPosition.xyz);
  gl_Position = projectionMatrix * viewMatrix * worldPosition;
}
`;

const fragmentShader = `
uniform float uTime;
uniform vec3 uZenithColor;
uniform vec3 uHorizonColor;
uniform vec3 uSunColor;
uniform vec3 uSunDirection;
uniform vec3 uCloudColor;
uniform float uCloudCoverage;
uniform float uCloudSoftness;
uniform float uCloudScale;
uniform float uCloudSpeed;
uniform float uCloudOpacity;

varying vec3 vWorldDirection;

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 345.45));
  p += dot(p, p + 34.345);
  return fract(p.x * p.y);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  float a = hash(i);
  float b = hash(i + vec2(1.0, 0.0));
  float c = hash(i + vec2(0.0, 1.0));
  float d = hash(i + vec2(1.0, 1.0));
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(a, b, u.x) + (c - a) * u.y * (1.0 - u.x) + (d - b) * u.x * u.y;
}

float fbm(vec2 p) {
  float value = 0.0;
  float amplitude = 0.5;

  for (int i = 0; i < 5; i++) {
    value += noise(p) * amplitude;
    p = p * 2.03 + vec2(17.13, 9.21);
    amplitude *= 0.52;
  }

  return value;
}

void main() {
  vec3 direction = normalize(vWorldDirection);
  float horizon = smoothstep(-0.08, 0.72, direction.y);
  vec3 skyColor = mix(uHorizonColor, uZenithColor, horizon);

  vec2 cloudUv = direction.xz / max(direction.y + 0.28, 0.12);
  cloudUv *= uCloudScale;
  cloudUv += vec2(uTime * uCloudSpeed, uTime * uCloudSpeed * 0.35);

  float cloudBase = fbm(cloudUv);
  float cloudDetail = fbm(cloudUv * 2.4 + 11.0);
  float cloudShape = mix(cloudBase, cloudDetail, 0.32);
  float cloudMask = smoothstep(
    uCloudCoverage - uCloudSoftness,
    uCloudCoverage + uCloudSoftness,
    cloudShape
  );
  cloudMask *= smoothstep(0.0, 0.24, direction.y);
  cloudMask *= 1.0 - smoothstep(0.72, 0.96, direction.y);

  float sunAlignment = dot(direction, normalize(uSunDirection));
  float sunDisc = smoothstep(0.9982, 0.9995, sunAlignment);
  float sunGlow = pow(max(sunAlignment, 0.0), 24.0);
  float sunVeil = 1.0 - cloudMask * 0.82;

  vec3 color = skyColor;
  color += uSunColor * sunGlow * 0.14 * sunVeil;
  color = mix(color, uSunColor, sunDisc * 0.82 * sunVeil);
  color = mix(color, uCloudColor, cloudMask * uCloudOpacity);

  gl_FragColor = vec4(color, 1.0);
}
`;

export default class Sky {
  constructor(scene) {
    this.scene = scene;
    this.material = null;
    this.mesh = null;
    this.baseZenithColor = new THREE.Color(0x3f91df);
    this.duskZenithColor = new THREE.Color(0x203764);
    this.baseHorizonColor = new THREE.Color(0xa9d6f2);
    this.duskHorizonColor = new THREE.Color(0xf0aa7d);
    this.baseSunColor = new THREE.Color(0xfff1b8);
    this.duskSunColor = new THREE.Color(0xffa35c);
    this.baseCloudColor = new THREE.Color(0xb7c3cb);
    this.duskCloudColor = new THREE.Color(0x8f7f89);
    this.stormZenithColor = new THREE.Color(0x182439);
    this.stormHorizonColor = new THREE.Color(0x56687e);
    this.stormSunColor = new THREE.Color(0xc8d5df);
    this.stormCloudColor = new THREE.Color(0x66727f);
    this.settings = {
      cloudCoverage: 0.56,
      cloudSoftness: 0.13,
      cloudScale: 2.2,
      cloudSpeed: 0.004,
      cloudOpacity: 0.82,
    };
    this.stormFactor = 0.0;

    this.addSky();
  }

  addSky() {
    const geometry = new THREE.SphereGeometry(450.0, 48, 24);

    this.material = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0.0 },
        uZenithColor: { value: this.baseZenithColor.clone() },
        uHorizonColor: { value: this.baseHorizonColor.clone() },
        uSunColor: { value: this.baseSunColor.clone() },
        uSunDirection: { value: new THREE.Vector3(-0.35, 0.72, 0.24).normalize() },
        uCloudColor: { value: this.baseCloudColor.clone() },
        uCloudCoverage: { value: this.settings.cloudCoverage },
        uCloudSoftness: { value: this.settings.cloudSoftness },
        uCloudScale: { value: this.settings.cloudScale },
        uCloudSpeed: { value: this.settings.cloudSpeed },
        uCloudOpacity: { value: this.settings.cloudOpacity },
      },
      vertexShader,
      fragmentShader,
      side: THREE.BackSide,
      depthWrite: false,
      depthTest: false,
    });

    this.mesh = new THREE.Mesh(geometry, this.material);
    this.mesh.renderOrder = -100;
    this.scene.add(this.mesh);
  }

  setMood(duskFactor) {
    this.material.uniforms.uZenithColor.value.copy(this.baseZenithColor).lerp(this.duskZenithColor, duskFactor)
      .lerp(this.stormZenithColor, this.stormFactor);
    this.material.uniforms.uHorizonColor.value.copy(this.baseHorizonColor).lerp(this.duskHorizonColor, duskFactor)
      .lerp(this.stormHorizonColor, this.stormFactor);
    this.material.uniforms.uSunColor.value.copy(this.baseSunColor).lerp(this.duskSunColor, duskFactor)
      .lerp(this.stormSunColor, this.stormFactor);
    this.material.uniforms.uCloudColor.value.copy(this.baseCloudColor).lerp(this.duskCloudColor, duskFactor)
      .lerp(this.stormCloudColor, this.stormFactor);
    this.material.uniforms.uCloudCoverage.value = THREE.MathUtils.lerp(this.settings.cloudCoverage, 0.82, this.stormFactor);
    this.material.uniforms.uCloudOpacity.value = THREE.MathUtils.lerp(this.settings.cloudOpacity, 0.95, this.stormFactor);
    this.material.uniforms.uCloudSpeed.value = THREE.MathUtils.lerp(this.settings.cloudSpeed, 0.008, this.stormFactor);
  }

  setWeather(stormFactor) {
    this.stormFactor = stormFactor;
  }

  update(time) {
    this.material.uniforms.uTime.value = time;
  }
}
