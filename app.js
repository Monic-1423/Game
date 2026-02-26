import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const components = [
  { name: 'D Flip-Flop', cost: 3, selected: true },
  { name: '2:1 MUX', cost: 2, selected: true },
  { name: 'AND Gate', cost: 1, selected: true },
  { name: 'OR Gate', cost: 1, selected: false },
  { name: 'NOT Gate', cost: 1, selected: false },
  { name: 'Comparator', cost: 2, selected: true }
];

const state = {
  fsmStates: [
    { id: 'S0', action: 'IDLE' },
    { id: 'S1', action: 'PICK' },
    { id: 'S2', action: 'DROP_A' }
  ],
  transitions: [
    { from: 'S0', condition: 'sensor_detect', to: 'S1' },
    { from: 'S1', condition: 'part_is_red', to: 'S2' },
    { from: 'S1', condition: 'part_is_blue', to: 'S3' },
    { from: 'S2', condition: 'done', to: 'S0' }
  ],
  currentState: 'S0',
  clock: 0,
  running: false,
  compiled: false,
  gateCost: 0,
  sortedRed: 0,
  sortedBlue: 0,
  collisions: 0,
  activePart: null
};

const clockValue = document.querySelector('#clockValue');
const gateCostValue = document.querySelector('#gateCost');
const efficiencyValue = document.querySelector('#efficiency');
const statusText = document.querySelector('#statusText');
const componentList = document.querySelector('#componentList');
const stateList = document.querySelector('#stateList');
const transitionList = document.querySelector('#transitionList');

const outputActions = ['IDLE', 'PICK', 'DROP_A', 'DROP_B', 'AVOID'];
const conditions = ['sensor_detect', 'part_is_red', 'part_is_blue', 'done', 'collision_alert'];

function renderComponents() {
  componentList.innerHTML = '';
  components.forEach((component, idx) => {
    const row = document.createElement('div');
    row.className = 'row single';
    row.innerHTML = `
      <label>
        <span><input type="checkbox" ${component.selected ? 'checked' : ''} data-component="${idx}" /> ${component.name} (cost ${component.cost})</span>
      </label>
    `;
    componentList.appendChild(row);
  });

  componentList.querySelectorAll('input[type="checkbox"]').forEach((checkbox) => {
    checkbox.addEventListener('change', (event) => {
      components[Number(event.target.dataset.component)].selected = event.target.checked;
      updateGateCost();
    });
  });
}

function renderStates() {
  stateList.innerHTML = '';
  state.fsmStates.forEach((fsmState, idx) => {
    const row = document.createElement('div');
    row.className = 'row';
    row.innerHTML = `
      <label>State ID
        <input value="${fsmState.id}" data-state-id="${idx}" maxlength="4" />
      </label>
      <label>Output Action
        <select data-state-action="${idx}">
          ${outputActions.map((action) => `<option value="${action}" ${fsmState.action === action ? 'selected' : ''}>${action}</option>`).join('')}
        </select>
      </label>
    `;
    stateList.appendChild(row);
  });

  stateList.querySelectorAll('[data-state-id]').forEach((input) => {
    input.addEventListener('input', (event) => {
      const i = Number(event.target.dataset.stateId);
      state.fsmStates[i].id = event.target.value.toUpperCase() || `S${i}`;
      if (i === 0) state.currentState = state.fsmStates[0].id;
      renderTransitions();
    });
  });

  stateList.querySelectorAll('[data-state-action]').forEach((select) => {
    select.addEventListener('change', (event) => {
      state.fsmStates[Number(event.target.dataset.stateAction)].action = event.target.value;
    });
  });
}

function renderTransitions() {
  transitionList.innerHTML = '';
  const stateIds = state.fsmStates.map((s) => s.id);

  state.transitions.forEach((rule, idx) => {
    const row = document.createElement('div');
    row.className = 'row';
    row.innerHTML = `
      <label>From
        <select data-transition-from="${idx}">${stateIds.map((id) => `<option value="${id}" ${rule.from === id ? 'selected' : ''}>${id}</option>`).join('')}</select>
      </label>
      <label>To
        <select data-transition-to="${idx}">${stateIds.map((id) => `<option value="${id}" ${rule.to === id ? 'selected' : ''}>${id}</option>`).join('')}</select>
      </label>
      <label>Condition
        <select data-transition-condition="${idx}">${conditions.map((condition) => `<option value="${condition}" ${rule.condition === condition ? 'selected' : ''}>${condition}</option>`).join('')}</select>
      </label>
      <label>
        <button data-delete-transition="${idx}" class="ghost">Delete</button>
      </label>
    `;
    transitionList.appendChild(row);
  });

  transitionList.querySelectorAll('select').forEach((select) => {
    select.addEventListener('change', (event) => {
      const index = Number(Object.values(event.target.dataset)[0]);
      if (event.target.dataset.transitionFrom !== undefined) state.transitions[index].from = event.target.value;
      if (event.target.dataset.transitionTo !== undefined) state.transitions[index].to = event.target.value;
      if (event.target.dataset.transitionCondition !== undefined) state.transitions[index].condition = event.target.value;
    });
  });

  transitionList.querySelectorAll('[data-delete-transition]').forEach((button) => {
    button.addEventListener('click', (event) => {
      state.transitions.splice(Number(event.target.dataset.deleteTransition), 1);
      renderTransitions();
      updateGateCost();
    });
  });
}

function updateGateCost() {
  const selectedCost = components.filter((component) => component.selected).reduce((sum, component) => sum + component.cost, 0);
  state.gateCost = selectedCost + state.fsmStates.length * 2 + state.transitions.length;
  gateCostValue.textContent = String(state.gateCost);
  const totalSorted = state.sortedRed + state.sortedBlue;
  const efficiency = Math.max(5, 140 - state.gateCost * 3 + totalSorted * 8 - state.collisions * 12);
  efficiencyValue.textContent = String(efficiency);
}

function compileFSM() {
  if (!state.fsmStates.length) {
    statusText.textContent = 'Add at least one FSM state to compile.';
    return;
  }
  state.compiled = true;
  state.currentState = state.fsmStates[0].id;
  updateGateCost();
  statusText.textContent = `Compiled ${state.fsmStates.length} states and ${state.transitions.length} transitions. Ready.`;
}

function evaluateConditions() {
  if (!state.activePart) {
    return { sensor_detect: false, part_is_red: false, part_is_blue: false, done: true, collision_alert: false };
  }
  return {
    sensor_detect: state.activePart.position.x < -0.25,
    part_is_red: state.activePart.userData.type === 'red',
    part_is_blue: state.activePart.userData.type === 'blue',
    done: state.activePart.position.x >= 2.4,
    collision_alert: Math.abs(robotArm.rotation.y) > 1.2 && state.activePart.position.x < 0.2
  };
}

function tickFSM() {
  if (!state.compiled) return;
  state.clock += 1;
  clockValue.textContent = String(state.clock);

  const thisState = state.fsmStates.find((s) => s.id === state.currentState);
  const sensed = evaluateConditions();
  const nextRule = state.transitions.find((rule) => rule.from === state.currentState && sensed[rule.condition]);
  if (nextRule) state.currentState = nextRule.to;

  const action = thisState?.action || 'IDLE';
  applyAction(action, sensed);
  updateGateCost();
  statusText.textContent = `Clock ${state.clock}: ${thisState?.id || '?'} -> ${state.currentState} | Action ${action}`;
}

function applyAction(action, sensed) {
  switch (action) {
    case 'PICK':
      robotArm.rotation.y = Math.min(robotArm.rotation.y + 0.18, 1.3);
      robotGripper.position.y = 0.45;
      break;
    case 'DROP_A':
      robotArm.rotation.y = -0.95;
      if (state.activePart && state.activePart.userData.type === 'red') {
        state.activePart.position.set(1.45, 0.12, -0.6);
        state.sortedRed += 1;
        state.activePart = null;
      }
      break;
    case 'DROP_B':
      robotArm.rotation.y = 0.95;
      if (state.activePart && state.activePart.userData.type === 'blue') {
        state.activePart.position.set(1.45, 0.12, 0.6);
        state.sortedBlue += 1;
        state.activePart = null;
      }
      break;
    case 'AVOID':
      robotArm.rotation.y = 0;
      robotGripper.position.y = 0.62;
      if (sensed.collision_alert) state.collisions += 1;
      break;
    default:
      robotArm.rotation.y *= 0.85;
      robotGripper.position.y = 0.62;
  }
}

function resetSimulation() {
  state.clock = 0;
  state.currentState = state.fsmStates[0]?.id || 'S0';
  state.sortedRed = 0;
  state.sortedBlue = 0;
  state.collisions = 0;
  state.activePart = null;
  clockValue.textContent = '0';
  removeParts();
  spawnPart();
  updateGateCost();
  statusText.textContent = 'Simulation reset. Compile and run your FSM.';
}

let scene;
let camera;
let renderer;
let controls;
let robotArm;
let robotGripper;
const partMeshes = [];

function setupScene() {
  const mount = document.querySelector('#simCanvas');
  scene = new THREE.Scene();
  scene.background = new THREE.Color('#04070f');

  camera = new THREE.PerspectiveCamera(52, mount.clientWidth / mount.clientHeight, 0.1, 100);
  camera.position.set(3.6, 2.6, 4.2);

  renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(mount.clientWidth, mount.clientHeight);
  mount.appendChild(renderer.domElement);

  controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;

  scene.add(new THREE.HemisphereLight(0xaec7ff, 0x29364f, 0.9));
  const keyLight = new THREE.DirectionalLight(0xffffff, 1.2);
  keyLight.position.set(4, 6, 3);
  scene.add(keyLight);

  const grid = new THREE.GridHelper(10, 20, 0x5270b5, 0x2d3f69);
  grid.position.y = -0.01;
  scene.add(grid);

  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(10, 10),
    new THREE.MeshStandardMaterial({ color: '#0a1226', metalness: 0.2, roughness: 0.9 })
  );
  floor.rotation.x = -Math.PI / 2;
  scene.add(floor);

  buildFactoryProps();
  spawnPart();

  window.addEventListener('resize', () => {
    camera.aspect = mount.clientWidth / mount.clientHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(mount.clientWidth, mount.clientHeight);
  });

  animate();
}

function buildFactoryProps() {
  const conveyor = new THREE.Mesh(
    new THREE.BoxGeometry(4.5, 0.22, 1.1),
    new THREE.MeshStandardMaterial({ color: '#27334f', metalness: 0.4, roughness: 0.6 })
  );
  conveyor.position.set(0.2, 0.11, 0);
  scene.add(conveyor);

  const sensor = new THREE.Mesh(
    new THREE.BoxGeometry(0.08, 0.55, 0.8),
    new THREE.MeshStandardMaterial({ color: '#53f4a5', emissive: '#1b8f58', emissiveIntensity: 0.8 })
  );
  sensor.position.set(-0.2, 0.35, 0);
  scene.add(sensor);

  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(0.35, 0.45, 0.2, 32),
    new THREE.MeshStandardMaterial({ color: '#4f5e7f' })
  );
  base.position.set(0.7, 0.1, 0);
  scene.add(base);

  robotArm = new THREE.Group();
  robotArm.position.set(0.7, 0.2, 0);
  const upper = new THREE.Mesh(
    new THREE.BoxGeometry(1.2, 0.12, 0.12),
    new THREE.MeshStandardMaterial({ color: '#8ca2cc', metalness: 0.5, roughness: 0.4 })
  );
  upper.position.x = 0.5;
  robotArm.add(upper);

  robotGripper = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, 0.25, 0.24),
    new THREE.MeshStandardMaterial({ color: '#bad2ff' })
  );
  robotGripper.position.set(1.05, 0.62, 0);
  robotArm.add(robotGripper);

  scene.add(robotArm);

  const binA = new THREE.Mesh(
    new THREE.BoxGeometry(0.8, 0.28, 0.8),
    new THREE.MeshStandardMaterial({ color: '#53232f' })
  );
  binA.position.set(1.45, 0.14, -0.6);
  scene.add(binA);

  const binB = new THREE.Mesh(
    new THREE.BoxGeometry(0.8, 0.28, 0.8),
    new THREE.MeshStandardMaterial({ color: '#173a66' })
  );
  binB.position.set(1.45, 0.14, 0.6);
  scene.add(binB);
}

function spawnPart() {
  const type = Math.random() > 0.5 ? 'red' : 'blue';
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.17, 0.17, 0.17),
    new THREE.MeshStandardMaterial({ color: type === 'red' ? '#ff5e75' : '#3e95ff' })
  );
  mesh.position.set(-1.85, 0.2, 0);
  mesh.userData.type = type;
  partMeshes.push(mesh);
  scene.add(mesh);
  state.activePart = mesh;
}

function removeParts() {
  partMeshes.splice(0).forEach((part) => scene.remove(part));
}

function updateConveyor() {
  if (!state.activePart) {
    spawnPart();
    return;
  }
  if (state.activePart.position.x < 2.45) state.activePart.position.x += 0.008;
  if (state.activePart.position.x >= 2.43) {
    state.activePart = null;
  }
}

function animate() {
  requestAnimationFrame(animate);
  updateConveyor();
  controls.update();
  renderer.render(scene, camera);
}

document.querySelector('#addStateBtn').addEventListener('click', () => {
  const nextIndex = state.fsmStates.length;
  state.fsmStates.push({ id: `S${nextIndex}`, action: 'IDLE' });
  renderStates();
  renderTransitions();
  updateGateCost();
});

document.querySelector('#addTransitionBtn').addEventListener('click', () => {
  const ids = state.fsmStates.map((s) => s.id);
  state.transitions.push({ from: ids[0] || 'S0', condition: 'sensor_detect', to: ids[1] || ids[0] || 'S0' });
  renderTransitions();
  updateGateCost();
});

document.querySelector('#compileBtn').addEventListener('click', compileFSM);
document.querySelector('#toggleRunBtn').addEventListener('click', () => {
  state.running = !state.running;
  document.querySelector('#toggleRunBtn').textContent = state.running ? 'Pause Simulation' : 'Run Simulation';
});
document.querySelector('#resetBtn').addEventListener('click', resetSimulation);

setInterval(() => {
  if (state.running) tickFSM();
}, 500);

renderComponents();
renderStates();
renderTransitions();
updateGateCost();
setupScene();
