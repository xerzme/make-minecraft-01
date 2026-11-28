// The look of the two skies: a transparent canvas over the page's dusk gradient, instanced blocks with
// a worn edge texture, warm light from above, cool light from below, drifting dust, and the little
// glimmer-tipped pick the walker carries. One InstancedMesh per block kind, rebuilt only when the world
// changes.

import * as THREE from '../vendor/three.module.min.js';
import { BLOCK, BLOCKS, SKY } from './config.js';
import { blockVariation } from './rng.js';

const CUBE = new THREE.BoxGeometry(1, 1, 1);

function createEdgeTexture() {
  const size = 32;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext('2d');
  context.fillStyle = '#f1f1f1';
  context.fillRect(0, 0, size, size);
  for (let i = 0; i < 110; i += 1) {
    const shade = 224 + Math.floor(Math.random() * 22);
    context.fillStyle = `rgb(${shade},${shade},${shade})`;
    const px = Math.floor(Math.random() * size);
    const py = Math.floor(Math.random() * size);
    context.fillRect(px, py, 1 + Math.floor(Math.random() * 2), 1);
  }
  // A small bevel: light on the top and left, shadow on the bottom and right, so a face reads as a block.
  context.fillStyle = 'rgba(255, 255, 255, 0.55)';
  context.fillRect(0, 0, size, 2);
  context.fillRect(0, 0, 2, size);
  context.fillStyle = 'rgba(70, 70, 70, 0.22)';
  context.fillRect(0, size - 3, size, 3);
  context.fillRect(size - 3, 0, 3, size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.magFilter = THREE.NearestFilter;
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function createPick() {
  const group = new THREE.Group();
  const haft = new THREE.Mesh(
    new THREE.BoxGeometry(0.055, 0.62, 0.055),
    new THREE.MeshLambertMaterial({ color: 0x6d4a33 }),
  );
  const head = new THREE.Mesh(
    new THREE.BoxGeometry(0.34, 0.09, 0.1),
    new THREE.MeshLambertMaterial({ color: 0xd7d2c2 }),
  );
  const tip = new THREE.Mesh(
    new THREE.BoxGeometry(0.1, 0.12, 0.12),
    new THREE.MeshLambertMaterial({ color: 0x62e9dc, emissive: 0x2f9d95 }),
  );
  head.position.y = 0.31;
  tip.position.set(0.2, 0.31, 0);
  group.add(haft, head, tip);
  group.position.set(0.36, -0.36, -0.72);
  group.rotation.set(0.2, -0.3, -0.55);
  group.scale.setScalar(0.64);
  return group;
}

export function createRenderer(canvas) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(SKY.fog, 0.0115);

  const camera = new THREE.PerspectiveCamera(75, 16 / 9, 0.05, 420);
  camera.position.set(24, 32, 60);
  scene.add(camera);

  const hemisphere = new THREE.HemisphereLight(0xb9d6ff, 0x2a2017, 1.35);
  const sun = new THREE.DirectionalLight(0xffe7c2, 1.35);
  sun.position.set(38, 70, 26);
  const underglow = new THREE.DirectionalLight(0x86d9ff, 0.9);
  underglow.position.set(-26, -40, -18);
  scene.add(hemisphere, sun, underglow);

  const edgeTexture = createEdgeTexture();
  const materials = BLOCKS.map((block) => {
    if (!block.solid) return null;
    const color = new THREE.Color(block.color);
    return new THREE.MeshLambertMaterial({
      map: edgeTexture,
      emissive: block.shard ? color : 0x000000,
      emissiveIntensity: block.shard ? 0.45 : 0,
    });
  });

  const worldGroup = new THREE.Group();
  scene.add(worldGroup);
  let meshes = new Map();
  let meshWorld = null;
  let meshVersion = -1;

  const dummy = new THREE.Object3D();
  const tint = new THREE.Color();

  function growMesh(id, capacity) {
    const mesh = new THREE.InstancedMesh(CUBE, materials[id], capacity);
    mesh.frustumCulled = false;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    return mesh;
  }

  function rebuild(world) {
    const counts = new Array(BLOCKS.length).fill(0);
    const { width, height, depth } = world;
    for (let y = 0; y < height; y += 1) {
      for (let z = 0; z < depth; z += 1) {
        for (let x = 0; x < width; x += 1) {
          const id = world.get(x, y, z);
          if (id === BLOCK.AIR) continue;
          const exposed =
            !world.isSolid(x + 1, y, z) ||
            !world.isSolid(x - 1, y, z) ||
            !world.isSolid(x, y + 1, z) ||
            !world.isSolid(x, y - 1, z) ||
            !world.isSolid(x, y, z + 1) ||
            !world.isSolid(x, y, z - 1);
          if (exposed) counts[id] += 1;
        }
      }
    }

    for (const [id, mesh] of meshes) {
      if (mesh.userData.capacity >= counts[id]) continue;
      worldGroup.remove(mesh);
      mesh.dispose();
      meshes.delete(id);
    }

    for (let id = 1; id < BLOCKS.length; id += 1) {
      if (counts[id] === 0) continue;
      if (!meshes.has(id)) {
        const mesh = growMesh(id, Math.ceil(counts[id] * 1.6) + 96);
        mesh.userData.capacity = Math.ceil(counts[id] * 1.6) + 96;
        mesh.userData.cursor = 0;
        worldGroup.add(mesh);
        meshes.set(id, mesh);
      }
      meshes.get(id).userData.cursor = 0;
      meshes.get(id).count = 0;
    }

    const base = new THREE.Color();
    for (let y = 0; y < height; y += 1) {
      for (let z = 0; z < depth; z += 1) {
        for (let x = 0; x < width; x += 1) {
          const id = world.get(x, y, z);
          if (id === BLOCK.AIR) continue;
          const exposed =
            !world.isSolid(x + 1, y, z) ||
            !world.isSolid(x - 1, y, z) ||
            !world.isSolid(x, y + 1, z) ||
            !world.isSolid(x, y - 1, z) ||
            !world.isSolid(x, y, z + 1) ||
            !world.isSolid(x, y, z - 1);
          if (!exposed) continue;
          const mesh = meshes.get(id);
          if (!mesh || mesh.userData.cursor >= mesh.userData.capacity) continue;
          const index = mesh.userData.cursor;
          mesh.userData.cursor += 1;
          dummy.position.set(x + 0.5, y + 0.5, z + 0.5);
          dummy.rotation.set(0, 0, 0);
          dummy.updateMatrix();
          mesh.setMatrixAt(index, dummy.matrix);
          const variation = 0.8 + blockVariation(x, y, z) * 0.38;
          base.setHex(BLOCKS[id].color).multiplyScalar(variation);
          mesh.setColorAt(index, base);
          mesh.count = index + 1;
        }
      }
    }

    for (const mesh of meshes.values()) {
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
    meshWorld = world;
    meshVersion = world.version;
  }

  const highlight = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(1.008, 1.008, 1.008)),
    new THREE.LineBasicMaterial({ color: 0xc9fff4, transparent: true, opacity: 0.9 }),
  );
  highlight.visible = false;
  scene.add(highlight);

  const pick = createPick();
  camera.add(pick);

  const dustCount = 700;
  const dustPositions = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i += 1) {
    dustPositions[i * 3] = -30 + Math.random() * 110;
    dustPositions[i * 3 + 1] = -24 + Math.random() * 120;
    dustPositions[i * 3 + 2] = -30 + Math.random() * 110;
  }
  const dustGeometry = new THREE.BufferGeometry();
  dustGeometry.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
  const dust = new THREE.Points(
    dustGeometry,
    new THREE.PointsMaterial({
      color: SKY.dust,
      size: 0.24,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    }),
  );
  scene.add(dust);

  function resize() {
    const width = window.innerWidth;
    const height = window.innerHeight;
    renderer.setSize(width, height, false);
    camera.aspect = width / Math.max(1, height);
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize);
  resize();

  let elapsed = 0;

  function draw(game, options = {}) {
    if (meshWorld !== game.world || meshVersion !== game.world.version) rebuild(game.world);

    elapsed += options.dt ?? 0.016;

    if (game.run.mode === 'title') {
      const angle = (options.orbit ?? 0.6) + elapsed * 0.035;
      camera.position.set(
        24 + Math.sin(angle) * 45,
        32 + Math.sin(angle * 0.7) * 3,
        24 + Math.cos(angle) * 45,
      );
      camera.up.set(0, 1, 0);
      camera.lookAt(11, 31, 21);
    } else {
      const player = game.player;
      camera.position.set(player.pos.x, player.pos.y + 0.68, player.pos.z);
      const bob = player.onGround ? Math.sin(player.stepPhase) * 0.025 * Math.min(1, Math.hypot(player.vel.x, player.vel.z) / 5) : 0;
      camera.position.y += bob;
      camera.rotation.set(player.pitch, player.yaw, 0, 'YXZ');
    }

    pick.rotation.z = -0.55 + Math.sin(playerSwing(game)) * 0.5;
    pick.rotation.x = 0.2 - Math.sin(playerSwing(game)) * 0.35;
    pick.position.y = -0.36 + (game.run.mode === 'title' ? 0 : Math.sin(elapsed * 1.6) * 0.006);
    pick.visible = game.run.mode === 'play';

    if (game.target && game.run.mode === 'play') {
      highlight.visible = true;
      highlight.position.set(game.target.x + 0.5, game.target.y + 0.5, game.target.z + 0.5);
    } else {
      highlight.visible = false;
    }

    dust.rotation.y = elapsed * 0.012;
    dust.position.y = Math.sin(elapsed * 0.12) * 0.8;

    renderer.render(scene, camera);
  }

  function playerSwing(game) {
    return game.player.swing;
  }

  return { draw, resize };
}
