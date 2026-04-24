# Foret Pluvieuse Three.js

![Capture FPS](./public/orage_capture.png)

Scene Three.js realisee pour le projet de rendu 3D temps reel : un bois humide avec vegetation instanciee, arbres optimises, eau shader, pluie en boucle et variations meteo.

## Apercu

- Herbe, buissons, plantes et fleurs places aleatoirement avec `InstancedMesh`
- Ciel shader et ambiance lumineuse evolutive
- Plan d'eau avec shader et rides renforcees par la pluie
- Post-processing avec `EffectComposer` et bloom
- Foret optimisee avec arbres `.glb`, LOD et imposteurs lointains
- Brouillard, ombres et plusieurs sources lumineuses
- Particules en boucle : pluie, lucioles et feuilles emportées en cas d'orage

## Bonus mis en avant

- Sélecteur de météo dans l'interface : `Clair`, `Pluie`, `Orage`
- Eclairs dynamiques en mode orage
- Eau réactive a la pluie
- Balancement des arbres avec le vent
- Feuilles qui s'envolent pendant les gros orages
- Cycle d'ambiance progressif vers une lumière de fin de journée
- Compteur FPS integre directement dans la scene pour documenter les performances

## Technologies

- `Three.js`
- `GLTFLoader` + `DRACOLoader`
- `EffectComposer` + `UnrealBloomPass`
- `ShaderMaterial` / shaders personnalisés
- `InstancedMesh`

## Lancement

Le projet peut etre servi comme une scene HTML statique avec un serveur web simple, sans dependance CDN supplementaire a installer cote utilisateur.

Exemple en local :


```bash
npm install
npm run dev
```

Build de production :

```bash
npm run build
```

## Performance

![Capture FPS](./public/image.png)

Le compteur FPS est visible en haut à droite de l'écran pendant l'execution.

Sur ma machine de test, la scene peut monter jusqu'a environ `165 FPS` selon la météo, le point de vue et la distance de la camera.

J'ai une RTX 407 et un Core i9 comme config.

Les performances peuvent naturellement varier selon la configuration materielle, le navigateur, la résolution de l'écran et les conditions de rendu au moment du teste



## Structure

- [src/classes/Experience.js](./src/classes/Experience.js) : camera, renderer, post-processing, boucle de rendu
- [src/classes/World.js](./src/classes/World.js) : assemblage global de la scene et gestion de la meteo
- [src/classes/Forest.js](./src/classes/Forest.js) : arbres GLB, imposteurs, LOD, vent
- [src/classes/Vegetation.js](./src/classes/Vegetation.js) : herbe, buissons, plantes et fleurs instancies
- [src/classes/River.js](./src/classes/River.js) : eau shader et reaction a la pluie
- [src/classes/Rain.js](./src/classes/Rain.js) : pluie en boucle
- [src/classes/StormLeaves.js](./src/classes/StormLeaves.js) : feuilles emportees par le vent
- [src/classes/Sky.js](./src/classes/Sky.js) : ciel shader et variation d'ambiance

## Notes