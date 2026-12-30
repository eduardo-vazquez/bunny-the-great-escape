import * as THREE from 'three';
import { GLTFLoader } from 'https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/loaders/GLTFLoader.js';

// --- MODIFICACIÓN: Carga dinámica basada en el nombre del archivo HTML ---
const path = window.location.pathname;
let modelName = 'house-bedroom.glb'; // Default

if (path.includes('bathroom.html')) modelName = 'house-bathroom.glb';
else if (path.includes('kitchen.html')) modelName = 'house-kitchen.glb';
else if (path.includes('corridor.html')) modelName = 'house-corridor.glb';
else if (path.includes('livingroom.html')) modelName = 'house-livingroom.glb';


// Configuración de posiciones de inicio para el Bunny
const startPositions = {
  'house-bedroom.glb': { x: 1.2, z: 0.7 },
  'house-bathroom.glb': { x: 0.6, z: 1 },
  'house-kitchen.glb': { x: 1.8, z: 1.2 },
  'house-corridor.glb': { x: 0, z: 0 },
  'house-livingroom.glb': { x: 0, z: 0 }
};

// Obtenemos la posición según la página actual o usamos una por defecto
const defaultPos = { x: 1.2, z: 0.7 };
const startPos = startPositions[modelName] || defaultPos;

// -------------------------------------------------------------------------


const scene = new THREE.Scene();
let bunny = null;
let girl = null;
const collitionBoxes = [];
const doorTriggers = []; // Guardará objetos { box: ..., url: ... }


// Estados independientes
const bunnyPos = { x: 1.2, z: 0.7 };
const girlPos = { x: -1.2, z: 0.7 };
const speed = 0.1;

// ########### CAMARA
const frustumSize = 4;
const aspect = window.innerWidth / window.innerHeight;
const camera = new THREE.OrthographicCamera(
  (frustumSize * aspect) / -2,
  (frustumSize * aspect) / 2,
  frustumSize / 2,
  frustumSize / -2,
  0.1,
  1000
);
camera.position.set(2, 2, 2);
camera.lookAt(0, 0, 0);


const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setClearColor(0x000000, 0);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.2;
document.body.appendChild(renderer.domElement);



// ############# LUCES
// 1. Definimos intensidades base
let ambientIntensity = 2;
let sunIntensity = 2.5;

// 2. Condicionamos la iluminación SOLO para el bedroom
if (modelName === 'house-bedroom.glb') {
  ambientIntensity = 13; // Más fuerte para iluminar los rincones oscuros
  sunIntensity = 9;     // Un poco más potente
}

// 3. Aplicamos las intensidades dinámicas
const ambientLight = new THREE.AmbientLight(0x404040, ambientIntensity);
scene.add(ambientLight);

const sun = new THREE.DirectionalLight(0x404040, sunIntensity);
sun.position.set(-5, 5, 5);
sun.target.position.set(0, 0, 0);
sun.castShadow = true;
// ... resto de tu configuración de sombras ...
scene.add(sun);



// ########################## ESCENA
const gltfLoader = new GLTFLoader();
const url = `assets/${modelName}`; // Usamos el nombre dinámico

gltfLoader.load(url, (gltf) => {
  const root = gltf.scene;
  scene.add(root);

  root.traverse((child) => {
    if (child.isMesh) {
      // child.material.metalness = 0.3
      if (child.material.name.includes('glass')) {
        child.material.transparent = true;
        child.material.opacity = 0.4;
        child.material.depthWrite = false;
        child.material.side = THREE.DoubleSide;
      }

      child.receiveShadow = true;

      if (child.name.includes('-ns')) {
        child.castShadow = false;
        child.receiveShadow = false;
        child.material.shadowSide = THREE.BackSide;
      } else {
        child.castShadow = true;
      }

      if (child.name.includes('-iv')) {
        child.visible = false; // El objeto se oculta, pero sigue existiendo en la escena
      }

      let isDoor = false;
      if (child.name.includes('-')) {
        const parts = child.name.split('-');
        if (parts[0] === 'door' && parts[1]) {
          const box = new THREE.Box3().setFromObject(child);
          doorTriggers.push({ box: box, url: parts[1] + '.html' });
          // scene.add(new THREE.Box3Helper(box, 0x0000ff));
          isDoor = true; // Marcamos que esto es una puerta
        }
      }

      // 2. Lógica de paredes (SOLO SI NO ES UNA PUERTA)
      if (child.name.includes('-cb') && !isDoor) {
        const box = new THREE.Box3().setFromObject(child);
        collitionBoxes.push(box);
        const helper = new THREE.Box3Helper(box, 0xff0000);
        // scene.add(helper);
      }

    }
  });
});

// ##################### BUNNY

let bunnyBox = new THREE.Box3();
let bunnyHelper;

gltfLoader.load('assets/bunny.glb', (gltf) => {
  bunny = gltf.scene;
  bunny.position.set(startPos.x, 0, startPos.z);

  scene.add(bunny);

  bunny.traverse((child) => {
    if (child.isMesh) child.castShadow = true;
  });

  bunnyBox.setFromObject(bunny);
  bunnyHelper = new THREE.Box3Helper(bunnyBox, 0xffff00); // 0xffff00 es amarillo
  // scene.add(bunnyHelper);
});

function animate() {
  requestAnimationFrame(animate);
  renderer.render(scene, camera);
}
animate();

window.addEventListener('resize', () => {
  const width = window.innerWidth;
  const height = window.innerHeight;
  renderer.setSize(width, height);

  const aspect = width / height;
  const frustumSize = 4;

  camera.left = (frustumSize * aspect) / -2;
  camera.right = (frustumSize * aspect) / 2;
  camera.top = frustumSize / 2;
  camera.bottom = frustumSize / -2;

  camera.updateProjectionMatrix();
});
window.addEventListener('keydown', onKeyDown);

function onKeyDown(event) {
  if (!bunny) return;

  const speed = 0.2;
  const nextPos = bunny.position.clone();

  switch (event.key) {
    case "ArrowUp": nextPos.z -= speed; bunny.rotation.y = Math.PI; break;
    case "ArrowDown": nextPos.z += speed; bunny.rotation.y = 0; break;
    case "ArrowLeft": nextPos.x -= speed; bunny.rotation.y = -Math.PI / 2; break;
    case "ArrowRight": nextPos.x += speed; bunny.rotation.y = Math.PI / 2; break;
    default: return;
  }

  // Creamos la caja de la posición futura
  const futureBox = new THREE.Box3().setFromObject(bunny);
  const delta = nextPos.clone().sub(bunny.position);
  futureBox.min.add(delta);
  futureBox.max.add(delta);

  // 1. DETECCIÓN DINÁMICA DE PUERTAS
  // Buscamos en el array de objetos { box, url } si alguno coincide
  const trigger = doorTriggers.find(t => futureBox.intersectsBox(t.box));
  if (trigger) {
    console.log("¡Puerta encontrada! Redirigiendo a:", trigger.url);
    window.location.href = trigger.url;
    return;
  }
  let collision = collitionBoxes.some(box => futureBox.intersectsBox(box));

  if (!collision) {
    bunny.position.copy(nextPos);
    playJumpAnimation(bunny);
  } else {
    console.log("¡Pared bloqueando el camino!");
  }
}

function playJumpAnimation(mesh) {
  let progress = 0;
  const initialY = 0;

  function animate() {
    progress += 0.1;

    // 1. Movimiento y deformación (tu código actual)
    mesh.position.y = Math.sin(progress * Math.PI) * 0.3;
    const stretch = 1 + Math.sin(progress * Math.PI) * 0.2;
    const squash = 1 - Math.sin(progress * Math.PI) * 0.1;
    mesh.scale.set(squash, stretch, squash);

    // 2. ACTUALIZACIÓN DINÁMICA DE LA CAJA (Aquí está el truco)
    if (bunnyBox && bunnyHelper) {
      bunnyBox.setFromObject(mesh); // Actualiza la caja al tamaño/posición actual del mesh
      // Si usas el expandByScalar para ajustarla, ponlo aquí también:
      // bunnyBox.expandByScalar(-0.1); 
    }

    if (progress < 1) {
      requestAnimationFrame(animate);
    } else {
      // 3. Reset al terminar
      mesh.position.y = initialY;
      mesh.scale.set(1, 1, 1);

      // Actualizamos la caja una última vez al volver a la normalidad
      if (bunnyBox) bunnyBox.setFromObject(mesh);
    }
  }
  animate();
}

