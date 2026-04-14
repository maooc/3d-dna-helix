import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

let scene, camera, renderer, controls;
let dnaGroup;
let isAnimating = false;
let animationProgress = 0;
let basePairs = [];
let replicationFork = null;
let newStrands = { strand1: [], strand2: [] };

const BASE_COLORS = {
  'A': 0xff4444,
  'T': 0x44ff44,
  'G': 0x4444ff,
  'C': 0xffff44
};

const BASE_COMPLEMENTS = {
  'A': 'T',
  'T': 'A',
  'G': 'C',
  'C': 'G'
};

function init() {
  const container = document.getElementById('container');
  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0a0a1a);

  camera = new THREE.PerspectiveCamera(60, container.clientWidth / container.clientHeight, 0.1, 1000);
  camera.position.set(0, 20, 40);

  renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(container.clientWidth, container.clientHeight);
  container.appendChild(renderer.domElement);

  controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.05;
  controls.autoRotate = true;
  controls.autoRotateSpeed = 0.5;

  const ambientLight = new THREE.AmbientLight(0xffffff, 0.3);
  scene.add(ambientLight);

  const pointLight1 = new THREE.PointLight(0xffffff, 1, 100);
  pointLight1.position.set(20, 30, 20);
  scene.add(pointLight1);

  const pointLight2 = new THREE.PointLight(0x00ff88, 0.5, 80);
  pointLight2.position.set(-20, -10, -20);
  scene.add(pointLight2);

  createDNA();
  setupEventListeners();
  animate();
}

function createDNA() {
  dnaGroup = new THREE.Group();
  basePairs = [];

  const helixRadius = 3;
  const verticalSpacing = 0.8;
  const basePairCount = 40;
  const bases = ['A', 'T', 'G', 'C'];

  for (let i = 0; i < basePairCount; i++) {
    const y = (i - basePairCount / 2) * verticalSpacing;
    const angle = i * 0.4;

    const base1Type = bases[Math.floor(Math.random() * 4)];
    const base2Type = BASE_COMPLEMENTS[base1Type];

    const base1 = createBase(base1Type, BASE_COLORS[base1Type]);
    const base2 = createBase(base2Type, BASE_COLORS[base2Type]);

    const x1 = Math.cos(angle) * helixRadius;
    const z1 = Math.sin(angle) * helixRadius;
    const x2 = Math.cos(angle + Math.PI) * helixRadius;
    const z2 = Math.sin(angle + Math.PI) * helixRadius;

    base1.position.set(x1, y, z1);
    base2.position.set(x2, y, z2);

    const bond = createBond(base1.position, base2.position);

    const strand1 = createStrand(x1, y, z1);
    const strand2 = createStrand(x2, y, z2);

    const basePair = {
      index: i,
      base1: base1,
      base2: base2,
      bond: bond,
      strand1: strand1,
      strand2: strand2,
      originalY: y,
      isUnzipped: false,
      isReplicated: false,
      newBase1: null,
      newBase2: null,
      newBond1: null,
      newBond2: null
    };

    basePairs.push(basePair);
    dnaGroup.add(base1);
    dnaGroup.add(base2);
    dnaGroup.add(bond);
    dnaGroup.add(strand1);
    dnaGroup.add(strand2);
  }

  scene.add(dnaGroup);
}

function createBase(type, color) {
  const geometry = new THREE.SphereGeometry(0.5, 16, 16);
  const material = new THREE.MeshStandardMaterial({
    color: color,
    emissive: color,
    emissiveIntensity: 0.3,
    roughness: 0.4,
    metalness: 0.6
  });
  const base = new THREE.Mesh(geometry, material);
  base.userData = { type: type, originalColor: color };
  return base;
}

function createBond(start, end) {
  const direction = new THREE.Vector3().subVectors(end, start);
  const length = direction.length();
  const geometry = new THREE.CylinderGeometry(0.1, 0.1, length, 8);
  const material = new THREE.MeshStandardMaterial({
    color: 0x888888,
    roughness: 0.5,
    metalness: 0.3
  });
  const bond = new THREE.Mesh(geometry, material);
  const midpoint = new THREE.Vector3().addVectors(start, end).multiplyScalar(0.5);
  bond.position.copy(midpoint);
  bond.quaternion.setFromUnitVectors(
    new THREE.Vector3(0, 1, 0),
    direction.clone().normalize()
  );
  return bond;
}

function createStrand(x, y, z) {
  const geometry = new THREE.SphereGeometry(0.2, 8, 8);
  const material = new THREE.MeshStandardMaterial({
    color: 0x00ff88,
    emissive: 0x00ff88,
    emissiveIntensity: 0.2
  });
  const strand = new THREE.Mesh(geometry, material);
  strand.position.set(x, y, z);
  return strand;
}

function setupEventListeners() {
  document.getElementById('toggle-animation').addEventListener('click', toggleAnimation);
  document.getElementById('reset-dna').addEventListener('click', resetDNA);
  window.addEventListener('resize', onWindowResize);
}

function toggleAnimation() {
  isAnimating = !isAnimating;
  const btn = document.getElementById('toggle-animation');
  const status = document.getElementById('status');

  if (isAnimating) {
    btn.textContent = '停止复制';
    btn.style.background = '#ff4444';
    status.textContent = '状态: 正在复制...';
    startReplication();
  } else {
    btn.textContent = '继续复制';
    btn.style.background = '#00ff88';
    status.textContent = '状态: 已暂停';
  }
}

function resetDNA() {
  isAnimating = false;
  animationProgress = 0;

  basePairs.forEach(pair => {
    pair.isUnzipped = false;
    pair.isReplicated = false;
    pair.base1.visible = true;
    pair.base2.visible = true;
    pair.bond.visible = true;
    pair.strand1.visible = true;
    pair.strand2.visible = true;
    pair.base1.position.y = pair.originalY;
    pair.base2.position.y = pair.originalY;

    const originalAngle = pair.index * 0.4;
    pair.base1.position.x = Math.cos(originalAngle) * 3;
    pair.base2.position.x = Math.cos(originalAngle + Math.PI) * 3;

    if (pair.newBase1) {
      dnaGroup.remove(pair.newBase1);
      pair.newBase1.geometry.dispose();
      pair.newBase1.material.dispose();
      pair.newBase1 = null;
    }
    if (pair.newBase2) {
      dnaGroup.remove(pair.newBase2);
      pair.newBase2.geometry.dispose();
      pair.newBase2.material.dispose();
      pair.newBase2 = null;
    }
    if (pair.newBond1) {
      dnaGroup.remove(pair.newBond1);
      pair.newBond1.geometry.dispose();
      pair.newBond1.material.dispose();
      pair.newBond1 = null;
    }
    if (pair.newBond2) {
      dnaGroup.remove(pair.newBond2);
      pair.newBond2.geometry.dispose();
      pair.newBond2.material.dispose();
      pair.newBond2 = null;
    }
  });

  const btn = document.getElementById('toggle-animation');
  btn.textContent = '开始复制';
  btn.style.background = '#00ff88';
  document.getElementById('status').textContent = '状态: 静止';
}

function startReplication() {
  if (!isAnimating) return;

  animationProgress += 0.02;
  const forkPosition = Math.floor(animationProgress * basePairs.length);

  for (let i = 0; i < basePairs.length; i++) {
    const pair = basePairs[i];

    if (i < forkPosition) {
      if (!pair.isUnzipped) {
        pair.isUnzipped = true;
      }

      if (pair.isUnzipped && !pair.isReplicated) {
        const separation = Math.min((forkPosition - i) * 0.3, 3);
        const originalAngle = pair.index * 0.4;
        pair.base1.position.x = Math.cos(originalAngle) * 3 + separation;
        pair.base2.position.x = Math.cos(originalAngle + Math.PI) * 3 - separation;

        if (!pair.newBase1) {
          const newBase1Type = BASE_COMPLEMENTS[pair.base1.userData.type];
          const newBase2Type = BASE_COMPLEMENTS[pair.base2.userData.type];

          pair.newBase1 = createBase(newBase1Type, BASE_COLORS[newBase1Type]);
          pair.newBase2 = createBase(newBase2Type, BASE_COLORS[newBase2Type]);

          pair.newBase1.position.copy(pair.base1.position);
          pair.newBase2.position.copy(pair.base2.position);

          pair.newBase1.material.opacity = 0;
          pair.newBase1.material.transparent = true;
          pair.newBase2.material.opacity = 0;
          pair.newBase2.material.transparent = true;

          dnaGroup.add(pair.newBase1);
          dnaGroup.add(pair.newBase2);

          pair.newBond1 = createBond(pair.base1.position, pair.newBase1.position);
          pair.newBond2 = createBond(pair.base2.position, pair.newBase2.position);
          pair.newBond1.material.opacity = 0;
          pair.newBond1.material.transparent = true;
          pair.newBond2.material.opacity = 0;
          pair.newBond2.material.transparent = true;
          dnaGroup.add(pair.newBond1);
          dnaGroup.add(pair.newBond2);
        }

        const fadeIn = Math.min((forkPosition - i) * 0.2, 1);
        pair.newBase1.material.opacity = fadeIn;
        pair.newBase2.material.opacity = fadeIn;
        pair.newBond1.material.opacity = fadeIn;
        pair.newBond2.material.opacity = fadeIn;

        pair.newBase1.position.x = pair.base1.position.x - separation * 0.5;
        pair.newBase2.position.x = pair.base2.position.x + separation * 0.5;

        const bondDir1 = new THREE.Vector3().subVectors(pair.newBase1.position, pair.base1.position);
        const bondDir2 = new THREE.Vector3().subVectors(pair.newBase2.position, pair.base2.position);
        
        if (bondDir1.length() > 0.1) {
          pair.newBond1.position.copy(new THREE.Vector3().addVectors(pair.base1.position, pair.newBase1.position).multiplyScalar(0.5));
          pair.newBond1.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), bondDir1.normalize());
          pair.newBond1.scale.y = bondDir1.length() / 6;
        }
        
        if (bondDir2.length() > 0.1) {
          pair.newBond2.position.copy(new THREE.Vector3().addVectors(pair.base2.position, pair.newBase2.position).multiplyScalar(0.5));
          pair.newBond2.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), bondDir2.normalize());
          pair.newBond2.scale.y = bondDir2.length() / 6;
        }

        if (fadeIn >= 1) {
          pair.isReplicated = true;
        }
      }
    } else if (i === forkPosition && pair.isUnzipped === false) {
      pair.bond.visible = false;
    }
  }

  if (animationProgress < 1.5) {
    setTimeout(startReplication, 50);
  } else {
    document.getElementById('status').textContent = '状态: 复制完成';
    isAnimating = false;
  }
}

function onWindowResize() {
  const container = document.getElementById('container');
  camera.aspect = container.clientWidth / container.clientHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(container.clientWidth, container.clientHeight);
}

function animate() {
  requestAnimationFrame(animate);

  if (dnaGroup && !isAnimating) {
    dnaGroup.rotation.y += 0.005;
  }

  basePairs.forEach((pair, index) => {
    if (!isAnimating) {
      const wave = Math.sin(Date.now() * 0.002 + index * 0.1) * 0.1;
      pair.base1.position.y = pair.originalY + wave;
      pair.base2.position.y = pair.originalY + wave;
      if (pair.newBase1) {
        pair.newBase1.position.y = pair.originalY + wave;
      }
      if (pair.newBase2) {
        pair.newBase2.position.y = pair.originalY + wave;
      }
    }
  });

  controls.update();
  renderer.render(scene, camera);
}

init();