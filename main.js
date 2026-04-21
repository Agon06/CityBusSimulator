import * as THREE from 'three';

// ── SCENE ────────────────────────────────────────────────────
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x87ceeb);
scene.fog = new THREE.Fog(0x87ceeb, 500, 1500);

const camera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.1, 2000);
camera.position.set(210, 110, 0);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.appendChild(renderer.domElement);

// ── FPS FREE CAMERA ───────────────────────────────────────────
let freeCameraMode = false;
const freeKeys = {};
let freeYaw = 0, freePitch = 0.25;
const FREE_SPEED = 1.4;

document.addEventListener('keydown', e => {
    freeKeys[e.code] = true;
});
document.addEventListener('keyup',   e => { freeKeys[e.code] = false; });

document.addEventListener('mousemove', e => {
    if (!freeCameraMode || !document.pointerLockElement) return;
    freeYaw   -= e.movementX * 0.0018;
    freePitch -= e.movementY * 0.0018;
    freePitch  = Math.max(-1.4, Math.min(1.4, freePitch));
});

renderer.domElement.addEventListener('click', () => {
    if (freeCameraMode && !document.pointerLockElement)
        renderer.domElement.requestPointerLock();
});

function updateFreeCamera(delta) {
    const boost  = (freeKeys['ShiftLeft'] || freeKeys['ShiftRight']) ? 4 : 1;
    const speed  = FREE_SPEED * boost;
    const cp = Math.cos(freePitch), sp = Math.sin(freePitch);
    const sy = Math.sin(freeYaw),   cy = Math.cos(freeYaw);
    const fwd   = new THREE.Vector3(sy * cp, sp, cy * cp);
    const right = new THREE.Vector3(Math.sin(freeYaw + Math.PI / 2), 0, Math.cos(freeYaw + Math.PI / 2));
    if (freeKeys['KeyW']) camera.position.addScaledVector(fwd,   speed);
    if (freeKeys['KeyS']) camera.position.addScaledVector(fwd,  -speed);
    if (freeKeys['KeyA']) camera.position.addScaledVector(right, -speed);
    if (freeKeys['KeyD']) camera.position.addScaledVector(right,  speed);
    if (freeKeys['KeyE'] || freeKeys['Space']) camera.position.y += speed;
    if (freeKeys['KeyQ'])                      camera.position.y -= speed;
    camera.lookAt(camera.position.clone().add(fwd));
}

// WASD hint overlay
const wasdHint = document.createElement('div');
wasdHint.id = 'wasd-hint';
wasdHint.innerHTML = `<span>WASD</span> Move &nbsp;|&nbsp; <span>Q/E</span> Up/Down &nbsp;|&nbsp; <span>Shift</span> Sprint &nbsp;|&nbsp; <span>Click</span> Lock Mouse`;
wasdHint.style.cssText = `
  display:none; position:fixed; bottom:12px; left:50%; transform:translateX(-50%);
  background:rgba(10,14,28,0.80); color:#a8c4ff;
  font:12px/1 "Segoe UI",sans-serif; padding:8px 18px; border-radius:20px;
  border:1px solid rgba(100,140,255,0.35); z-index:200; pointer-events:none;
  backdrop-filter:blur(8px);
`;
wasdHint.querySelectorAll('span').forEach;
document.body.appendChild(wasdHint);
// Style the <span> tags via a stylesheet injection
const hintStyle = document.createElement('style');
hintStyle.textContent = '#wasd-hint span{color:#ffffff;font-weight:700;}';
document.head.appendChild(hintStyle);

window.toggleCamera = function () {
    freeCameraMode = !freeCameraMode;
    const btn = document.getElementById('cam-toggle');
    if (!btn) return;
    if (freeCameraMode) {
        btn.innerHTML = '<i class="fas fa-bus"></i> Follow Bus';
        btn.classList.add('free-mode');
        // Seed yaw/pitch from current camera orientation
        const dir = new THREE.Vector3();
        camera.getWorldDirection(dir);
        freeYaw   = Math.atan2(dir.x, dir.z);
        freePitch = Math.asin(Math.max(-1, Math.min(1, dir.y)));
        renderer.domElement.requestPointerLock();
        wasdHint.style.display = 'block';
    } else {
        btn.innerHTML = '<i class="fas fa-eye"></i> Free Camera';
        btn.classList.remove('free-mode');
        if (document.pointerLockElement) document.exitPointerLock();
        wasdHint.style.display = 'none';
    }
};

// ── LIGHTING ──────────────────────────────────────────────────
// Sharp midday sun from south-east for long crisp shadows on buildings
const sun = new THREE.DirectionalLight(0xfff5e0, 3.2);
sun.position.set(280, 380, 120);
sun.castShadow = true;
sun.shadow.mapSize.set(4096, 4096);
sun.shadow.camera.near = 1; sun.shadow.camera.far = 2400;
sun.shadow.camera.left = -750; sun.shadow.camera.right = 750;
sun.shadow.camera.top = 750; sun.shadow.camera.bottom = -750;
sun.shadow.bias = -0.00035;
sun.shadow.normalBias = 0.04;
scene.add(sun);
scene.add(new THREE.AmbientLight(0xcce4ff, 1.1));
scene.add(new THREE.HemisphereLight(0x87ceeb, 0x6aaa44, 0.7));
// Subtle fill from north to soften shadow harshness
const fillLight = new THREE.DirectionalLight(0xc0d8ff, 0.55);
fillLight.position.set(-150, 200, -200);
scene.add(fillLight);

// ── GRID CONSTANTS ────────────────────────────────────────────
const GRID    = 10;
const SPACING = 60;
const ROAD_W  = 22;                   // two lanes — one per direction
const HALF    = (GRID - 1) / 2 * SPACING;
const LANE_OFF = ROAD_W * 0.25;       // = 5.5 — right-lane centre
const SWW     = 6.0;                  // slightly wider sidewalk to compensate
const SW_H = 0.28, SW_Y = 0.14;
const RD_H = 0.20, RD_Y = 0.10;
const ROAD_TOP_Y = RD_Y + RD_H * 0.5;
const LINE_TOP_Y = ROAD_TOP_Y + 0.005;
const ZEBRA_TOP_Y = ROAD_TOP_Y + 0.01;
const SIDEWALK_CLEARANCE = ROAD_W * 0.5 + SWW * 0.5;
const SIDEWALK_END_GAP = ROAD_W * 0.5 + 3.4;
const CURVE_SAMPLES = 72;

const busStopData = new Map();
const buildingMeshes = [];

// ── NON-LINEAR LAYOUT ─────────────────────────────────────────
const SKIP_ROADS = new Set(['35-36','17-18','82-83','56-66','21-31','74-84']);
function roadKey(a, b) { return `${Math.min(a,b)}-${Math.max(a,b)}`; }
function shouldSkip(idA, idB) { return SKIP_ROADS.has(roadKey(idA, idB)); }

const H_NAMES = [
    'Bulevardi Skënderbeu','Rruga Dardania','Rruga e Qendrës',
    'Rruga Iliria','Rruga Adem Jashari','Rruga Nënë Tereza',
    'Bulevardi Bill Clinton','Rruga Fehmi Agani','Rruga UCK','Rruga Bajram Curri'
];
const V_NAMES = [
    'Rruga Lidhja Prizrenit','Rruga Luan Haradinaj','Rruga Agim Ramadani',
    'Bulevardi Europës','Rruga Demokracisë','Rruga R. Statovci',
    'Rruga Hivzi Sulejmani','Rruga Vellusha','Rruga Zenel Salihu','Rruga Tirana'
];

// ── NODES + GRAPH ─────────────────────────────────────────────
const nodes = [];
const graph  = {};
for (let r = 0; r < GRID; r++) {
    for (let c = 0; c < GRID; c++) {
        const id = r * GRID + c;
        nodes.push({ id, row: r, col: c, x: c * SPACING - HALF, z: r * SPACING - HALF });
        graph[id] = [];
    }
}

// ── PROCEDURAL ASPHALT TEXTURE (worn, dark, with patches) ─────
function makeAsphaltTexture() {
    const S = 512;
    const cv = document.createElement('canvas'); cv.width = S; cv.height = S;
    const ctx = cv.getContext('2d');
    const id = ctx.createImageData(S, S);
    const d = id.data;
    for (let i = 0; i < d.length; i += 4) {
        const g = 18 + ((Math.random() * 22) | 0);
        d[i] = g; d[i+1] = g; d[i+2] = g + ((Math.random() * 4) | 0); d[i+3] = 255;
    }
    ctx.putImageData(id, 0, 0);
    // Repair patches (slightly lighter, rounded rect)
    ctx.fillStyle = 'rgba(55,52,48,0.55)';
    for (let p = 0; p < 6; p++) {
        const pw = 20 + Math.random()*60, ph = 15 + Math.random()*40;
        const px = Math.random()*(S-pw), py = Math.random()*(S-ph);
        ctx.fillRect(px, py, pw, ph);
    }
    // Faded tire tracks
    ctx.strokeStyle = 'rgba(38,36,32,0.45)'; ctx.lineWidth = 6;
    for (let t = 0; t < 4; t++) {
        const tx0 = 30 + t*120, ty0 = Math.random()*S;
        ctx.beginPath(); ctx.moveTo(tx0, 0); ctx.lineTo(tx0 + (Math.random()*20-10), S); ctx.stroke();
    }
    const tex = new THREE.CanvasTexture(cv);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(5, 5);
    return tex;
}
function makeSidewalkTexture() {
    const S = 128;
    const cv = document.createElement('canvas'); cv.width = S; cv.height = S;
    const ctx = cv.getContext('2d');
    ctx.fillStyle = '#c2b89a'; ctx.fillRect(0, 0, S, S);
    ctx.strokeStyle = 'rgba(160,140,110,0.55)'; ctx.lineWidth = 1;
    for (let y = 0; y < S; y += 22) ctx.strokeRect(0, y, S, 22);
    for (let x = 0; x < S; x += 44) ctx.strokeRect(x, 0, 44, S);
    const tex = new THREE.CanvasTexture(cv);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(3, 3);
    return tex;
}
function makePocketTexture() {
    const S = 128;
    const cv = document.createElement('canvas'); cv.width = S; cv.height = S;
    const ctx = cv.getContext('2d');
    // Lighter stone-paver base (distinctly brighter than asphalt)
    ctx.fillStyle = '#b8aea0'; ctx.fillRect(0, 0, S, S);
    ctx.strokeStyle = 'rgba(128,115,100,0.72)'; ctx.lineWidth = 1.5;
    // Staggered brick-paver pattern
    const PH = 18, PW = 40;
    for (let row = 0; row * PH < S + PH; row++) {
        const xOff = (row % 2) * (PW / 2);
        for (let col = -1; col * PW < S + PW; col++) {
            ctx.strokeRect(col * PW + xOff, row * PH, PW, PH);
        }
    }
    const tex = new THREE.CanvasTexture(cv);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(1.5, 3.5);
    return tex;
}

// ── MATERIALS ─────────────────────────────────────────────────
const roadMat      = new THREE.MeshStandardMaterial({ map: makeAsphaltTexture(), roughness: 0.97, metalness: 0 });
const yellowLineMat= new THREE.MeshStandardMaterial({ color: 0xffcc00, roughness: 0.35 });
const whiteLaneMat = new THREE.MeshStandardMaterial({ color: 0xf0ede0, roughness: 0.92 });
const grassMat     = new THREE.MeshStandardMaterial({ color: 0x4d9626, roughness: 1 });
const sidewalkMat  = new THREE.MeshStandardMaterial({ map: makeSidewalkTexture(), roughness: 0.92, metalness: 0 });
const parkGroundMat= new THREE.MeshStandardMaterial({ color: 0x3d8b37, roughness: 1 });
const pocketMat    = new THREE.MeshStandardMaterial({ map: makePocketTexture(), roughness: 0.88, metalness: 0 });
const treeTrunkMat = new THREE.MeshStandardMaterial({ color: 0x5c3a1e, roughness: 1 });
const treeLeafMat  = new THREE.MeshStandardMaterial({ color: 0x2e7d32, roughness: 0.9 });

const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(GRID * SPACING + 300, GRID * SPACING + 300), grassMat);
ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);

// ── LANE-OFFSET HELPER ────────────────────────────────────────
function getLaneOffset(nodeA, nodeB) {
    const dx = nodeB.x - nodeA.x, dz = nodeB.z - nodeA.z;
    const len = Math.sqrt(dx * dx + dz * dz) || 1;
    return new THREE.Vector3(-(dz / len) * LANE_OFF, 0, (dx / len) * LANE_OFF);
}

function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
}

function rng(min, max) {
    return min + Math.random() * (max - min);
}

function getSegmentFrame(fromNode, toNode) {
    const tangent = new THREE.Vector3(toNode.x - fromNode.x, 0, toNode.z - fromNode.z);
    const len = tangent.length() || 1;
    tangent.divideScalar(len);
    const normal = new THREE.Vector3(-tangent.z, 0, tangent.x);
    const center = new THREE.Vector3(
        (fromNode.x + toNode.x) * 0.5,
        0,
        (fromNode.z + toNode.z) * 0.5
    );
    return { tangent, normal, center, len };
}

function getBlockCenter(row, col) {
    return new THREE.Vector3(
        col * SPACING - HALF + SPACING * 0.5,
        0,
        row * SPACING - HALF + SPACING * 0.5
    );
}

function offsetPolyline(points, offset) {
    return points.map((p, i) => {
        const prev = points[Math.max(0, i - 1)];
        const next = points[Math.min(points.length - 1, i + 1)];
        const tangent = new THREE.Vector3(next.x - prev.x, 0, next.z - prev.z);
        if (tangent.lengthSq() === 0) tangent.set(1, 0, 0);
        tangent.normalize();
        const normal = new THREE.Vector3(-tangent.z, 0, tangent.x);
        return new THREE.Vector3(p.x + normal.x * offset, p.y, p.z + normal.z * offset);
    });
}

function createRibbonGeometry(points, width) {
    const count = points.length;
    const positions = new Float32Array(count * 2 * 3);
    const uvs = new Float32Array(count * 2 * 2);
    const indices = [];

    for (let i = 0; i < count; i++) {
        const prev = points[Math.max(0, i - 1)];
        const next = points[Math.min(count - 1, i + 1)];
        const tangent = new THREE.Vector3(next.x - prev.x, 0, next.z - prev.z);
        if (tangent.lengthSq() === 0) tangent.set(1, 0, 0);
        tangent.normalize();
        const normal = new THREE.Vector3(-tangent.z, 0, tangent.x);
        const left = new THREE.Vector3(
            points[i].x + normal.x * width * 0.5,
            points[i].y,
            points[i].z + normal.z * width * 0.5
        );
        const right = new THREE.Vector3(
            points[i].x - normal.x * width * 0.5,
            points[i].y,
            points[i].z - normal.z * width * 0.5
        );

        positions.set([left.x, left.y, left.z, right.x, right.y, right.z], i * 6);
        const v = i / Math.max(1, count - 1);
        uvs.set([0, v, 1, v], i * 4);

        if (i < count - 1) {
            const base = i * 2;
            indices.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
        }
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    return geometry;
}

function addSmoothRibbon(points, width, y, material) {
    const elevated = points.map(p => new THREE.Vector3(p.x, y, p.z));
    const mesh = new THREE.Mesh(createRibbonGeometry(elevated, width), material);
    mesh.receiveShadow = true;
    scene.add(mesh);
    return mesh;
}

// ── TRAFFIC LIGHTS ────────────────────────────────────────────
const GREEN_TIME = 8;
const YELLOW_TIME = 2;
const RED_TIME = 8;
const FULL_LIGHT_CYCLE = GREEN_TIME + YELLOW_TIME + RED_TIME;
const LIGHT_INTERSECTIONS = new Set(
    nodes
        .filter(n =>
            n.row >= 2 && n.row <= 7 &&
            n.col >= 2 && n.col <= 7 &&
            (n.row === 3 || n.row === 5 || n.col === 3 || n.col === 5))
        .map(n => n.id)
);
let lightPhase = 0, lightTimer = 0;
const allTrafficLights = [];

function makeTrafficLight(x, z, facingAngle, isNS) {
    const g = new THREE.Group();
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x3a3a3a, metalness: 0.7, roughness: 0.35 });

    // Vertical pole (L-shape base)
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 9.5, 8), poleMat);
    pole.position.y = 4.75; pole.castShadow = true; g.add(pole);

    // Horizontal arm extending toward road center (+z = facing direction)
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 4.5, 6), poleMat);
    arm.rotation.x = Math.PI / 2;
    arm.position.set(0, 9.5, 2.25); g.add(arm);

    // Horizontal housing (wider than tall) at arm tip
    const housingMat = new THREE.MeshStandardMaterial({ color: 0x111111, metalness: 0.15, roughness: 0.8 });
    const housing = new THREE.Mesh(new THREE.BoxGeometry(5.6, 1.4, 1.2), housingMat);
    housing.position.set(0, 9.5, 4.5); g.add(housing);

    // Top visor shade
    const visorMat = new THREE.MeshStandardMaterial({ color: 0x080808 });
    const topVisor = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.22, 1.7), visorMat);
    topVisor.position.set(0, 0.81, 0.25); housing.add(topVisor);

    // Per-bulb round hoods
    [-1.7, 0, 1.7].forEach(ox => {
        const hood = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.45, 0.55), visorMat);
        hood.position.set(ox, 0, 0.87); housing.add(hood);
    });

    // Bulbs: red=left(-1.7), yellow=center(0), green=right(+1.7)
    const bulbColors = [0xff2200, 0xff9900, 0x00cc44];
    const bulbs = [-1.7, 0, 1.7].map((ox, i) => {
        const b = new THREE.Mesh(new THREE.SphereGeometry(0.44, 12, 12),
            new THREE.MeshStandardMaterial({ color: bulbColors[i], emissive: new THREE.Color(0), emissiveIntensity: 0 }));
        b.position.set(ox, 0, 0.62); housing.add(b); return b;
    });

    g.position.set(x, 0, z); g.rotation.y = facingAngle;
    scene.add(g); allTrafficLights.push({ bulbs, isNS });
}

function getPhaseState(isNS) {
    const activeNS = lightPhase === 0;
    const active = isNS ? activeNS : !activeNS;
    if (!active) return 'red';
    if (lightTimer < GREEN_TIME) return 'green';
    if (lightTimer < GREEN_TIME + YELLOW_TIME) return 'yellow';
    return 'red';
}

function nsIsGreen() { return getPhaseState(true) === 'green'; }
function ewIsGreen() { return getPhaseState(false) === 'green'; }

function updateTrafficLights(delta) {
    lightTimer += delta;
    if (lightTimer >= FULL_LIGHT_CYCLE) { lightTimer -= FULL_LIGHT_CYCLE; lightPhase = 1 - lightPhase; }
    allTrafficLights.forEach(({ bulbs, isNS }) => {
        const state = getPhaseState(isNS);
        const isGreen = state === 'green', isYellow = state === 'yellow', isRed = state === 'red';
        const [red, yellow, green] = bulbs;
        red.material.emissive.set(isRed ? 0xff2200 : 0);    red.material.emissiveIntensity    = isRed    ? 1.9 : 0;
        yellow.material.emissive.set(isYellow ? 0xff9900 : 0); yellow.material.emissiveIntensity = isYellow ? 1.4 : 0;
        green.material.emissive.set(isGreen ? 0x00cc44 : 0);  green.material.emissiveIntensity  = isGreen  ? 1.9 : 0;
    });
}

function vehicleCanProceed(fromId, toId) {
    if (fromId == null || toId == null) return true;
    const from = nodes[fromId], to = nodes[toId];
    if (!from || !to) return true;
    if (!LIGHT_INTERSECTIONS.has(to.id)) return true;
    return (from.row === to.row) ? ewIsGreen() : nsIsGreen();
}

// Traffic lights only at the 2 most central intersections near the University
for (const nid of LIGHT_INTERSECTIONS) {
    const n = nodes[nid];
    if (!n) continue;
    const co = ROAD_W / 2 + SWW * 0.6;
    makeTrafficLight(n.x - co, n.z - co,  Math.PI / 4,       true);
    makeTrafficLight(n.x + co, n.z - co, -Math.PI / 4,       false);
    makeTrafficLight(n.x - co, n.z + co,  3 * Math.PI / 4,   false);
    makeTrafficLight(n.x + co, n.z + co, -3 * Math.PI / 4,   true);
}

// ── STREET LAMPS ──────────────────────────────────────────────
const lampPoleMat = new THREE.MeshStandardMaterial({ color: 0x556677, metalness: 0.7, roughness: 0.4 });
const lampGlobeMat = new THREE.MeshStandardMaterial({
    color: 0xffee88, emissive: new THREE.Color(0xffee88), emissiveIntensity: 1.8
});
const lampCapMat = new THREE.MeshStandardMaterial({ color: 0x445566, metalness: 0.6, roughness: 0.5 });

// armDirX / armDirZ: unit vector pointing toward road center from lamp position
function makeStreetLamp(x, z, armDirX = 0, armDirZ = 0) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.15, 9, 6), lampPoleMat);
    pole.position.set(x, 4.5, z); pole.castShadow = true; scene.add(pole);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.2, 6), lampPoleMat);
    // Rotate arm to point in armDir direction
    arm.rotation.z = armDirZ !== 0 ? 0 : Math.PI / 2;
    arm.rotation.x = armDirX !== 0 ? 0 : (armDirZ !== 0 ? Math.PI / 2 : 0);
    arm.position.set(x + armDirX * 1.1, 9.1, z + armDirZ * 1.1); scene.add(arm);
    const globe = new THREE.Mesh(new THREE.SphereGeometry(0.42, 8, 6), lampGlobeMat);
    globe.position.set(x + armDirX * 2.2, 8.9, z + armDirZ * 2.2); scene.add(globe);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.42, 0.22, 8), lampCapMat);
    cap.position.set(x + armDirX * 2.2, 9.2, z + armDirZ * 2.2); scene.add(cap);
}

// ── BUS STOPS ─────────────────────────────────────────────────
// One stop per neighbourhood (~3-4 blocks apart), anchored to key landmarks.
const STOPS = [
    { id:  0, name: 'Sheshi Nënë Tereza'   },  // r=0 c=0  – NW corner
    { id:  5, name: 'Gërmia Parkway'       },  // r=0 c=5  – North midpoint
    { id:  9, name: 'Sheshi 2 Korriku'     },  // r=0 c=9  – NE corner
    { id: 33, name: 'Tregu i Madh'         },  // r=3 c=3  – NW inner quarter
    { id: 55, name: 'Sheshi Skënderbeu'   },   // r=5 c=5  – City centre
    { id: 60, name: 'Terminali Kryesor'   },   // r=6 c=0  – West-edge terminal
    { id: 68, name: 'Parku i Qytetit'     },   // r=6 c=8  – Near city park
    { id: 90, name: 'Universiteti i Prist.'},  // r=9 c=0  – SW / university
    { id: 91, name: 'Universiteti Publik Kadri Zeka' },
    { id: 93, name: 'Zona Industriale'    },   // r=9 c=3  – South industrial
    { id: 99, name: 'Aeroporti'            },  // r=9 c=9  – SE / airport
];
const stopIds = new Set(STOPS.map(s => s.id));
function stopName(id) { return (STOPS.find(s => s.id === id) || { name: `Nyja ${id}` }).name; }

function getPocketPosLegacy(nodeId) {
    const n = nodes[nodeId];
    // Bus centre sits 3.8 units past the road edge — fully inside the pocket, clear of the traffic lane
    return new THREE.Vector3(n.x + ROAD_W / 2 + 3.8, 0, n.z);
}

function buildBusStop(nodeId) {
    const n = nodes[nodeId];
    const south = n.row < GRID - 1 ? nodes[(n.row + 1) * GRID + n.col] : null;
    const north = n.row > 0 ? nodes[(n.row - 1) * GRID + n.col] : null;
    const stopDir = (south && !shouldSkip(n.id, south.id)) ? 1 : ((north && !shouldSkip(north.id, n.id)) ? -1 : 0);
    const stopZ = stopDir !== 0 ? n.z + stopDir * Math.min(SPACING * 0.3, 16) : n.z;
    // Pocket is 7 units deep (into sidewalk) × 22 long — bus fits entirely off the main lane
    const BAY_W = 7.0, BAY_L = 22;
    const roadEdgeX = n.x + ROAD_W / 2;
    const bayZ = stopZ;

    // Stone-paver pocket floor at road level (visually distinct from asphalt + sidewalk)
    const bay = new THREE.Mesh(new THREE.BoxGeometry(BAY_W, RD_H, BAY_L), pocketMat);
    bay.position.set(roadEdgeX + BAY_W / 2, RD_Y, bayZ);
    bay.receiveShadow = true; scene.add(bay);

    // Yellow kerb stripe on the road side — signals no-stopping in main lane
    const yKerbMat = new THREE.MeshStandardMaterial({ color: 0xffcc00, roughness: 0.5 });
    const frontKerb = new THREE.Mesh(new THREE.BoxGeometry(0.28, SW_H, BAY_L + 1), yKerbMat);
    frontKerb.position.set(roadEdgeX + 0.14, SW_Y, bayZ);
    scene.add(frontKerb);

    // Thin painted dashes at pocket entry/exit (flush with road, no raised planks)
    [-BAY_L / 2 + 1.0, BAY_L / 2 - 1.0].forEach(zoff => {
        const mark = new THREE.Mesh(new THREE.BoxGeometry(BAY_W, 0.02, 0.30), whiteLaneMat);
        mark.position.set(roadEdgeX + BAY_W / 2, 0.205, bayZ + zoff);
        scene.add(mark);
    });

    // Raised concrete back-kerb between pocket floor and shelter sidewalk
    const backKerb = new THREE.Mesh(new THREE.BoxGeometry(0.36, SW_H + 0.08, BAY_L + 1),
        new THREE.MeshStandardMaterial({ color: 0xd0c2b0, roughness: 0.88 }));
    backKerb.position.set(roadEdgeX + BAY_W + 0.18, SW_Y, bayZ);
    scene.add(backKerb);

    // ── Shelter: green-teal steel frame + translucent glass ──────
    const shelterX  = roadEdgeX + BAY_W + 1.15;
    const frameMat  = new THREE.MeshStandardMaterial({ color: 0x166840, metalness: 0.55, roughness: 0.40 });
    const glassMat  = new THREE.MeshStandardMaterial({ color: 0x2aaa70, transparent: true, opacity: 0.50, metalness: 0.25 });
    const roofMat   = new THREE.MeshStandardMaterial({ color: 0x197a4e, transparent: true, opacity: 0.82, metalness: 0.38 });

    // Solid back-wall post
    const backPost = new THREE.Mesh(new THREE.BoxGeometry(0.20, 4.4, 6.2), frameMat);
    backPost.position.set(shelterX, 2.2 + SW_H, bayZ);
    backPost.castShadow = true; scene.add(backPost);

    // Side glass panels (left + right of shelter opening)
    [-2.8, 2.8].forEach(oz => {
        const glass = new THREE.Mesh(new THREE.BoxGeometry(2.6, 3.1, 0.14), glassMat);
        glass.position.set(shelterX + 1.2, 1.9 + SW_H, bayZ + oz);
        scene.add(glass);
    });

    // Front vertical support poles
    [-2.8, 2.8].forEach(oz => {
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 4.4, 7), frameMat);
        pole.position.set(shelterX + 2.4, 2.2 + SW_H, bayZ + oz);
        scene.add(pole);
    });

    // Canopy roof (slightly wider than shelter body, overhangs road-facing side)
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.22, 6.8), roofMat);
    canopy.position.set(shelterX + 1.7, 4.52 + SW_H, bayZ);
    scene.add(canopy);

    // Drip edge on the road-facing side of canopy
    const drip = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.10, 0.32), roofMat);
    drip.position.set(shelterX + 1.7, 4.38 + SW_H, bayZ - 3.55);
    scene.add(drip);

    // Bus-stop sign pole + blue sign panel at pocket entrance
    const signPMat = new THREE.MeshStandardMaterial({ color: 0x445566, metalness: 0.75 });
    const signPole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 5.6, 6), signPMat);
    signPole.position.set(roadEdgeX + 0.55, 2.8 + SW_H, bayZ - BAY_L / 2 + 0.65);
    scene.add(signPole);

    const signHead = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.88, 0.14),
        new THREE.MeshStandardMaterial({ color: 0x0033bb }));
    signHead.position.set(roadEdgeX + 0.55, 5.55 + SW_H, bayZ - BAY_L / 2 + 0.65);
    scene.add(signHead);
}

STOPS.forEach(s => buildBusStop(s.id));

STOPS.forEach(({ id }) => {
    const n = nodes[id];
    const bayWidth = 7.0;
    const bayLength = 22;
    const south = n.row < GRID - 1 ? nodes[(n.row + 1) * GRID + n.col] : null;
    const north = n.row > 0 ? nodes[(n.row - 1) * GRID + n.col] : null;
    const stopDir = (south && !shouldSkip(n.id, south.id)) ? 1 : ((north && !shouldSkip(north.id, n.id)) ? -1 : 0);
    const stopZ = stopDir !== 0 ? n.z + stopDir * Math.min(SPACING * 0.3, 16) : n.z;
    busStopData.set(id, {
        lane: new THREE.Vector3(n.x + LANE_OFF, 0, stopZ),
        pocket: new THREE.Vector3(n.x + ROAD_W / 2 + bayWidth / 2, 0, stopZ),
        merge: new THREE.Vector3(n.x + LANE_OFF, 0, stopZ + stopDir * bayLength * 0.42)
    });
});

function getPocketPos(nodeId) {
    const stop = busStopData.get(nodeId);
    if (stop) return stop.pocket.clone();
    const n = nodes[nodeId];
    return new THREE.Vector3(n.x + ROAD_W / 2 + 3.8, 0, n.z);
}

function getStopLanePos(nodeId) {
    const stop = busStopData.get(nodeId);
    return stop ? stop.lane.clone() : new THREE.Vector3(nodes[nodeId].x + LANE_OFF, 0, nodes[nodeId].z);
}

function getStopMergePos(nodeId) {
    const stop = busStopData.get(nodeId);
    return stop ? stop.merge.clone() : getStopLanePos(nodeId);
}

// ── ZEBRA CROSSING HELPER ─────────────────────────────────────
// dir='EW'  → crossing runs EW (pedestrian walks EW across an NS road)
//            → each stripe is THIN in X, runs NS (Z), stripes spread along X
// dir='NS'  → crossing runs NS (pedestrian walks NS across an EW road)
//            → each stripe is THIN in Z, runs EW (X), stripes spread along Z
function addZebraCrossing(cx, cz, dir) {
    const NUM = 7, SW = 1.5, GAP = 1.5;   // SW = stripe width along crossing, GAP = gap
    const depth = 3.8;                      // stripe depth along road direction
    const total = NUM * (SW + GAP) - GAP;  // ≈ 19.5 — spans road width nicely
    for (let i = 0; i < NUM; i++) {
        const off = -total / 2 + i * (SW + GAP) + SW / 2;
        const stripe = new THREE.Mesh(
            new THREE.BoxGeometry(dir === 'EW' ? SW : depth, 0.01, dir === 'EW' ? depth : SW),
            whiteLaneMat);
        stripe.position.set(cx + (dir === 'EW' ? off : 0), ZEBRA_TOP_Y, cz + (dir === 'NS' ? off : 0));
        stripe.receiveShadow = false; scene.add(stripe);
    }
}

// ── LOW-POLY TREE HELPER ──────────────────────────────────────
function makeTree(x, z, height = 6, radius = 3.5) {
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.55, height * 0.4, 7), treeTrunkMat);
    trunk.position.set(x, height * 0.2, z); trunk.castShadow = true; scene.add(trunk);
    // Two cone layers for a fuller silhouette
    const coneGeo1 = new THREE.ConeGeometry(radius, height * 0.7, 7);
    const cone1 = new THREE.Mesh(coneGeo1, treeLeafMat);
    cone1.position.set(x, height * 0.5 + height * 0.05, z); cone1.castShadow = true; scene.add(cone1);
    const cone2 = new THREE.Mesh(new THREE.ConeGeometry(radius * 0.72, height * 0.55, 7), treeLeafMat);
    cone2.position.set(x, height * 0.72, z); cone2.castShadow = true; scene.add(cone2);
}

// ── ROADS ─────────────────────────────────────────────────────
// (PointLights are added at intersection level, not per-lamp)

function makeRoadLabel(text) {
    const cv = document.createElement('canvas');
    cv.width = 512;
    cv.height = 96;
    const ctx = cv.getContext('2d');

    ctx.fillStyle = 'rgba(245, 244, 236, 0.92)';
    ctx.fillRect(0, 0, cv.width, cv.height);
    ctx.strokeStyle = 'rgba(60, 55, 45, 0.35)';
    ctx.lineWidth = 4;
    ctx.strokeRect(6, 6, cv.width - 12, cv.height - 12);
    ctx.fillStyle = 'rgba(35, 35, 35, 0.9)';
    ctx.font = 'bold 34px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, cv.width / 2, cv.height / 2);

    const tex = new THREE.CanvasTexture(cv);
    tex.anisotropy = renderer.capabilities.getMaxAnisotropy();

    return new THREE.Mesh(
        new THREE.PlaneGeometry(26, 4.8),
        new THREE.MeshBasicMaterial({
            map: tex,
            transparent: true,
            opacity: 0.88,
            depthWrite: false
        })
    );
}

function buildRoad(a, b) {
    if (shouldSkip(a.id, b.id)) return;
    const vert = a.col === b.col;
    const midX = (a.x + b.x) / 2, midZ = (a.z + b.z) / 2;

    const road = new THREE.Mesh(
        new THREE.BoxGeometry(vert ? ROAD_W : SPACING, RD_H, vert ? SPACING : ROAD_W), roadMat);
    road.position.set(midX, RD_Y, midZ); road.receiveShadow = true; scene.add(road);

    [-1, 1].forEach(side => {
        const sidewalkSpan = Math.max(12, SPACING - SIDEWALK_END_GAP * 2);
        const sw = new THREE.Mesh(
            new THREE.BoxGeometry(vert ? SWW : sidewalkSpan, SW_H, vert ? sidewalkSpan : SWW), sidewalkMat);
        sw.position.set(
            midX + (vert ? SIDEWALK_CLEARANCE * side : 0), SW_Y,
            midZ + (vert ? 0 : SIDEWALK_CLEARANCE * side));
        sw.receiveShadow = true; scene.add(sw);

        // Street lamps at 1/3 and 2/3 along each segment — arm points toward road center
        const swEdge = (ROAD_W / 2 + SWW * 0.85) * side;
        [-0.28, 0.28].forEach(frac => {
            if (vert) makeStreetLamp(midX + swEdge, midZ + frac * SPACING, -Math.sign(swEdge), 0);
            else      makeStreetLamp(midX + frac * SPACING, midZ + swEdge, 0, -Math.sign(swEdge));
        });
    });

    // Solid double yellow centre line — paint-thin, flush with road surface
    [-0.35, 0.35].forEach(off => {
        const cl = new THREE.Mesh(
            new THREE.BoxGeometry(vert ? 0.22 : SPACING - 4, 0.03, vert ? SPACING - 4 : 0.22), yellowLineMat);
        cl.position.set(midX + (vert ? off : 0), LINE_TOP_Y, midZ + (vert ? 0 : off));
        scene.add(cl);
    });

    // Road-surface street name — only on the middle segment per row/column
    const midCell = Math.floor(GRID / 2);
    const isMidSeg = vert ? (Math.min(a.row, b.row) === midCell - 1) : (Math.min(a.col, b.col) === midCell - 1);
    if (isMidSeg) {
        const segName = vert ? V_NAMES[Math.round((midX + HALF) / SPACING)] : H_NAMES[Math.round((midZ + HALF) / SPACING)];
        if (segName) {
            const lbl = makeRoadLabel(segName);
            lbl.rotation.x = -Math.PI / 2;
            if (vert) { lbl.rotation.z = Math.PI / 2; lbl.position.set(midX + LANE_OFF, 0.23, midZ); }
            else      { lbl.position.set(midX, 0.23, midZ + LANE_OFF); }
            scene.add(lbl);
        }
    }
}

// ── INTERSECTIONS + ZEBRA CROSSINGS ──────────────────────────
for (let r = 0; r < GRID; r++) {
    for (let c = 0; c < GRID; c++) {
        const n = nodes[r * GRID + c];
        const sq = new THREE.Mesh(new THREE.BoxGeometry(ROAD_W, RD_H, ROAD_W), roadMat);
        sq.position.set(n.x, RD_Y, n.z); sq.receiveShadow = true; scene.add(sq);
        [-1, 1].forEach(sx => [-1, 1].forEach(sz => {
            const corner = new THREE.Mesh(new THREE.BoxGeometry(SWW, SW_H, SWW), sidewalkMat);
            corner.position.set(n.x + (ROAD_W / 2 + SWW / 2) * sx, SW_Y, n.z + (ROAD_W / 2 + SWW / 2) * sz);
            scene.add(corner);
        }));
        const nN = r > 0        ? nodes[(r-1)*GRID+c]   : null;
        const nS = r < GRID - 1 ? nodes[(r+1)*GRID+c]   : null;
        const nW = c > 0        ? nodes[r*GRID+(c-1)]   : null;
        const nE = c < GRID - 1 ? nodes[r*GRID+(c+1)]   : null;
        if (nN && !shouldSkip(nN.id, n.id)) addZebraCrossing(n.x, n.z - ROAD_W / 2, 'EW');
        if (nS && !shouldSkip(n.id, nS.id)) addZebraCrossing(n.x, n.z + ROAD_W / 2, 'EW');
        if (nW && !shouldSkip(nW.id, n.id)) addZebraCrossing(n.x - ROAD_W / 2, n.z, 'NS');
        if (nE && !shouldSkip(n.id, nE.id)) addZebraCrossing(n.x + ROAD_W / 2, n.z, 'NS');
    }
}

// Sparse PointLights at every-other row+col intersection (~25 total, well within GPU limits)
for (let r = 0; r < GRID; r += 2) {
    for (let c = 0; c < GRID; c += 2) {
        const n = nodes[r * GRID + c];
        const pl = new THREE.PointLight(0xffdd66, 2.2, 72);
        pl.position.set(n.x, 8.8, n.z);
        scene.add(pl);
    }
}

// Build roads + graph
for (let r = 0; r < GRID; r++) {
    for (let c = 0; c < GRID; c++) {
        const n = nodes[r * GRID + c];
        if (c < GRID - 1) {
            const m = nodes[r * GRID + c + 1];
            buildRoad(n, m);
            if (!shouldSkip(n.id, m.id)) {
                graph[n.id].push({ node: m.id, dist: SPACING });
                graph[m.id].push({ node: n.id, dist: SPACING });
            }
        }
        if (r < GRID - 1) {
            const m = nodes[(r + 1) * GRID + c];
            buildRoad(n, m);
            if (!shouldSkip(n.id, m.id)) {
                graph[n.id].push({ node: m.id, dist: SPACING });
                graph[m.id].push({ node: n.id, dist: SPACING });
            }
        }
    }
}

function addGraphEdge(aId, bId, distance = null) {
    const a = nodes[aId], b = nodes[bId];
    const dist = distance ?? Math.hypot(a.x - b.x, a.z - b.z);
    graph[aId].push({ node: bId, dist });
    graph[bId].push({ node: aId, dist });
}

function buildDiagonalRoad(aId, bId) {
    const a = nodes[aId], b = nodes[bId];
    const pts = [
        new THREE.Vector3(a.x, 0, a.z),
        new THREE.Vector3((a.x + b.x) * 0.5, 0, (a.z + b.z) * 0.5),
        new THREE.Vector3(b.x, 0, b.z)
    ];
    addSmoothRibbon(pts, ROAD_W * 0.92, RD_Y, roadMat);
    addSmoothRibbon(offsetPolyline(pts, ROAD_W * 0.5 + SWW * 0.5), SWW * 0.9, SW_Y, sidewalkMat);
    addSmoothRibbon(offsetPolyline(pts, -(ROAD_W * 0.5 + SWW * 0.5)), SWW * 0.9, SW_Y, sidewalkMat);
    [-0.35, 0.35].forEach(offset => addSmoothRibbon(offsetPolyline(pts, offset), 0.2, LINE_TOP_Y, yellowLineMat));
    addGraphEdge(aId, bId);
}

function buildRoundabout(centerX, centerZ, radius = 26) {
    const ring = new THREE.Mesh(
        new THREE.RingGeometry(radius - ROAD_W * 0.55, radius + ROAD_W * 0.45, 48),
        roadMat
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(centerX, ROAD_TOP_Y + 0.002, centerZ);
    scene.add(ring);

    const island = new THREE.Mesh(
        new THREE.CylinderGeometry(radius - ROAD_W * 0.8, radius - ROAD_W * 0.8, 0.35, 32),
        new THREE.MeshStandardMaterial({ color: 0x5c9b3d, roughness: 1 })
    );
    island.position.set(centerX, 0.18, centerZ);
    scene.add(island);

    const civic = new THREE.Mesh(
        new THREE.CylinderGeometry(4.6, 6.2, 5.5, 18),
        new THREE.MeshStandardMaterial({ color: 0xd6d0c4, roughness: 0.86 })
    );
    civic.position.set(centerX, 2.8, centerZ);
    civic.castShadow = true;
    scene.add(civic);
}

buildDiagonalRoad(22, 33);
buildDiagonalRoad(33, 44);
buildDiagonalRoad(55, 66);
buildDiagonalRoad(35, 46);
buildDiagonalRoad(52, 63);
buildRoundabout(nodes[45].x - SPACING * 0.5, nodes[45].z + SPACING * 0.5, 28);

// ── PARK AREA ─────────────────────────────────────────────────
{
    const parkX = 7.5 * SPACING - HALF, parkZ = 6.5 * SPACING - HALF;
    const parkSize = SPACING - ROAD_W - 8;
    const pg = new THREE.Mesh(new THREE.BoxGeometry(parkSize, 0.22, parkSize), parkGroundMat);
    pg.position.set(parkX, 0.12, parkZ); pg.receiveShadow = true; scene.add(pg);
    const pathMat = new THREE.MeshStandardMaterial({ color: 0xb0a090, roughness: 0.95 });
    ['H','V'].forEach(d => {
        const ph = new THREE.Mesh(new THREE.BoxGeometry(d === 'H' ? parkSize : 4, 0.23, d === 'H' ? 4 : parkSize), pathMat);
        ph.position.set(parkX, 0.13, parkZ); scene.add(ph);
    });
    [[-12,-12],[-12,12],[12,-12],[12,12],[-20,0],[20,0],[0,-20],[0,20]].forEach(([tx,tz]) => {
        makeTree(parkX + tx, parkZ + tz, 7, 4.5);
    });
    const benchMat = new THREE.MeshStandardMaterial({ color: 0x8b5e3c, roughness: 0.8 });
    [[-8,-3],[8,3]].forEach(([bx,bz]) => {
        const seat = new THREE.Mesh(new THREE.BoxGeometry(5, 0.3, 1.2), benchMat);
        seat.position.set(parkX + bx, 1.0, parkZ + bz); scene.add(seat);
        [-1.8, 1.8].forEach(lx => {
            const leg = new THREE.Mesh(new THREE.BoxGeometry(0.3, 1.0, 1.2), benchMat);
            leg.position.set(parkX + bx + lx, 0.5, parkZ + bz); scene.add(leg);
        });
    });
    const fMat = new THREE.MeshStandardMaterial({ color: 0x78909c, roughness: 0.6, metalness: 0.3 });
    const fBase = new THREE.Mesh(new THREE.CylinderGeometry(4, 4.5, 0.6, 16), fMat);
    fBase.position.set(parkX, 0.3, parkZ); scene.add(fBase);
    const fRim = new THREE.Mesh(new THREE.TorusGeometry(4, 0.35, 8, 24), fMat);
    fRim.position.set(parkX, 0.6, parkZ); fRim.rotation.x = Math.PI / 2; scene.add(fRim);
    const fCenter = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.6, 2.5, 8), fMat);
    fCenter.position.set(parkX, 1.25, parkZ); scene.add(fCenter);
    const wMat = new THREE.MeshStandardMaterial({ color: 0x4fc3f7, transparent: true, opacity: 0.7, roughness: 0.1 });
    const water = new THREE.Mesh(new THREE.CylinderGeometry(3.5, 3.5, 0.1, 16), wMat);
    water.position.set(parkX, 0.62, parkZ); scene.add(water);
}

// ── DEAD-END CUL-DE-SACS ──────────────────────────────────────
[18, 83].forEach(nid => {
    const n = nodes[nid];
    const cul = new THREE.Mesh(new THREE.CylinderGeometry(ROAD_W * 0.55, ROAD_W * 0.55, RD_H, 24), roadMat);
    cul.position.set(n.x, RD_Y, n.z); cul.receiveShadow = true; scene.add(cul);
});

// ── CURVED ROAD SECTIONS (organic feel, decorative bypasses) ────
function buildCurvedRoadArc(pts3d, segments = CURVE_SAMPLES) {
    const curve = new THREE.CatmullRomCurve3(pts3d, false, 'centripetal');
    const pts = curve.getPoints(segments).map(p => new THREE.Vector3(p.x, 0, p.z));

    addSmoothRibbon(pts, ROAD_W, RD_Y, roadMat);
    addSmoothRibbon(offsetPolyline(pts, ROAD_W * 0.5 + SWW * 0.5), SWW, SW_Y, sidewalkMat);
    addSmoothRibbon(offsetPolyline(pts, -(ROAD_W * 0.5 + SWW * 0.5)), SWW, SW_Y, sidewalkMat);

    [-0.35, 0.35].forEach(offset => {
        addSmoothRibbon(offsetPolyline(pts, offset), 0.22, LINE_TOP_Y, yellowLineMat);
    });
}

// Curved bypass wrapping around the park (NE quadrant)
{
    const a = getBlockCenter(4, 6);
    const m = getBlockCenter(3, 7);
    const b = getBlockCenter(4, 8);
    buildCurvedRoadArc([
        new THREE.Vector3(a.x, RD_Y, a.z),
        new THREE.Vector3(m.x, RD_Y, m.z - SPACING * 0.4),
        new THREE.Vector3(b.x, RD_Y, b.z)
    ], 26);
}

// Curved bypass near the university (NW inner)
{
    const a = getBlockCenter(2, 0);
    const m = getBlockCenter(1, 1);
    const b = getBlockCenter(1, 2);
    buildCurvedRoadArc([
        new THREE.Vector3(a.x, RD_Y, a.z),
        new THREE.Vector3(m.x - SPACING * 0.25, RD_Y, m.z - SPACING * 0.45),
        new THREE.Vector3(b.x, RD_Y, b.z)
    ], 22);
}

const BUILD_COLORS = ['#d8d0c4', '#c7b8a2', '#c9d4d9', '#d6c7b2', '#b9c3cc'];

function makeWindowTexture(baseColor) {
    const W = 256, H = 512;
    const cv = document.createElement('canvas');
    cv.width = W;
    cv.height = H;
    const ctx = cv.getContext('2d');

    ctx.fillStyle = baseColor;
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = 'rgba(0, 0, 0, 0.08)';
    for (let y = 0; y < H; y += 64) ctx.fillRect(0, y, W, 3);

    const cols = 4;
    const rows = 9;
    for (let row = 0; row < rows; row++) {
        for (let col = 0; col < cols; col++) {
            if (Math.random() > 0.72) {
                continue;
            }

            const wx = W / cols * 0.40;
            const wy = H / rows * 0.42;
            const px = col * W / cols + (W / cols - wx) / 2;
            const py = row * H / rows + (H / rows - wy) / 2;
            ctx.fillStyle = Math.random() > 0.42 ? 'rgba(175,210,255,0.82)' : 'rgba(10,25,52,0.92)';
            ctx.fillRect(px, py, wx, wy);
            ctx.strokeStyle = 'rgba(90,90,90,0.65)';
            ctx.lineWidth = 1;
            ctx.strokeRect(px, py, wx, wy);
        }
    }

    const tex = new THREE.CanvasTexture(cv);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(1, 1);
    return tex;
}

function makeFacadeTexture(baseColor) {
    const W = 256, H = 512;
    const cv = document.createElement('canvas');
    cv.width = W;
    cv.height = H;
    const ctx = cv.getContext('2d');

    ctx.fillStyle = baseColor;
    ctx.fillRect(0, 0, W, H);

    ctx.strokeStyle = 'rgba(90, 80, 70, 0.28)';
    ctx.lineWidth = 2;
    for (let ry = 0; ry < H; ry += 34) {
        ctx.beginPath();
        ctx.moveTo(0, ry);
        ctx.lineTo(W, ry);
        ctx.stroke();
    }
    for (let cx = 0; cx < W; cx += 42) {
        ctx.beginPath();
        ctx.moveTo(cx, 0);
        ctx.lineTo(cx, H);
        ctx.stroke();
    }

    const tex = new THREE.CanvasTexture(cv);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(1, 1);
    return tex;
}

const winTextures    = BUILD_COLORS.map(c => makeWindowTexture(c));
const facadeTextures = BUILD_COLORS.map(c => makeFacadeTexture(c));

// ── UNIVERSITY TEXTURES ───────────────────────────────────────
function makeUniversityGlassTex() {
    const W = 256, H = 512;
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const ctx = cv.getContext('2d');
    ctx.fillStyle = '#0a1e38'; ctx.fillRect(0, 0, W, H);
    const PH = 24, PW = 32;
    for (let ry = 0; ry < H; ry += PH + 2) {
        for (let cx2 = 0; cx2 < W; cx2 += PW + 2) {
            const sh = 0.55 + Math.random() * 0.45;
            ctx.fillStyle = `rgba(${(18*sh)|0},${(72*sh)|0},${(155*sh)|0},0.95)`;
            ctx.fillRect(cx2, ry, PW, PH);
            ctx.fillStyle = 'rgba(140,210,255,0.12)';
            ctx.fillRect(cx2 + 2, ry + 2, PW * 0.6, 3);
        }
    }
    ctx.strokeStyle = '#3a5575'; ctx.lineWidth = 2;
    for (let ry = 0; ry < H; ry += PH + 2) { ctx.beginPath(); ctx.moveTo(0, ry); ctx.lineTo(W, ry); ctx.stroke(); }
    for (let cx2 = 0; cx2 < W; cx2 += PW + 2) { ctx.beginPath(); ctx.moveTo(cx2, 0); ctx.lineTo(cx2, H); ctx.stroke(); }
    const tex = new THREE.CanvasTexture(cv);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    return tex;
}
function makeUniversitySignTexture() {
    const W = 512, H = 128;
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const ctx = cv.getContext('2d');
    ctx.fillStyle = '#06111f'; ctx.fillRect(0, 0, W, H);
    ctx.shadowColor = '#88ccff'; ctx.shadowBlur = 18;
    ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = 'bold 19px "Segoe UI",Arial';
    ctx.fillText('UNIVERSITETI PUBLIK', W / 2, H * 0.36);
    ctx.font = 'bold 23px "Segoe UI",Arial';
    ctx.shadowBlur = 24;
    ctx.fillText('KADRI ZEKA', W / 2, H * 0.68);
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(100,180,255,0.4)'; ctx.lineWidth = 1.5;
    ctx.strokeRect(4, 4, W - 8, H - 8);
    return new THREE.CanvasTexture(cv);
}
function makeCommunistFacadeTex() {
    const W = 256, H = 512;
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const ctx = cv.getContext('2d');
    for (let y = 0; y < H; y += 14) {
        const sh = (98 + (Math.random() * 28 - 14)) | 0;
        ctx.fillStyle = `rgb(${sh},${sh - 2},${sh - 3})`; ctx.fillRect(0, y, W, 14);
        ctx.strokeStyle = 'rgba(50,50,50,0.25)'; ctx.lineWidth = 1;
        ctx.strokeRect(0, y, W, 14);
    }
    for (let row = 1; row < 9; row++) {
        for (let col = 0; col < 4; col++) {
            const wx = col * 64 + 10, wy = row * 52 + 4, ww = 38, wh = 32;
            const lit = Math.random() > 0.35;
            ctx.fillStyle = lit ? 'rgba(220,210,175,0.7)' : 'rgba(15,18,35,0.9)';
            ctx.fillRect(wx, wy, ww, wh);
            if (lit) { ctx.fillStyle = 'rgba(255,240,200,0.18)'; ctx.fillRect(wx+2, wy+2, ww-4, 5); }
            ctx.strokeStyle = '#666'; ctx.lineWidth = 1.5; ctx.strokeRect(wx, wy, ww, wh);
        }
    }
    ctx.fillStyle = 'rgba(40,110,40,0.6)'; ctx.font = 'bold 13px monospace'; ctx.textAlign = 'left';
    ctx.fillText('BCK', 10, H - 24);
    ctx.fillStyle = 'rgba(180,30,30,0.55)'; ctx.font = '11px Arial'; ctx.fillText('UÇK 98', 60, H - 22);
    return new THREE.CanvasTexture(cv);
}
function makeBusDisplayTex() {
    const W = 256, H = 80;
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const ctx = cv.getContext('2d');
    ctx.fillStyle = '#001100'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#00dd44'; ctx.font = 'bold 15px monospace'; ctx.textAlign = 'left';
    ctx.fillText('Linja 4        3 min', 8, 24);
    ctx.fillStyle = '#00aa33'; ctx.font = '13px monospace';
    ctx.fillText('Linja 7       12 min', 8, 44);
    ctx.fillStyle = '#007722'; ctx.font = '12px monospace';
    ctx.fillText('Linja 1       20 min', 8, 62);
    ctx.strokeStyle = '#003300'; ctx.lineWidth = 1; ctx.strokeRect(0, 0, W, H);
    return new THREE.CanvasTexture(cv);
}
function makeTrafiquUrbanTex() {
    const W = 512, H = 112;
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const ctx = cv.getContext('2d');
    ctx.fillStyle = '#ffd700'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#002299'; ctx.fillRect(0, 0, W, 26); ctx.fillRect(0, H - 26, W, 26);
    ctx.fillStyle = '#002299'; ctx.font = 'bold 26px "Segoe UI",Arial'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('TRAFIKU URBAN', W / 2, H / 2 - 6);
    ctx.font = '15px "Segoe UI",Arial'; ctx.fillText('Prishtine  •  Linja 4', W / 2, H / 2 + 18);
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 12px Arial';
    ctx.fillText('TRANSPORT PUBLIK', W / 2, 13);
    ctx.fillText('ECO  •  URBAN  •  RKS', W / 2, H - 13);
    return new THREE.CanvasTexture(cv);
}

// ── LANDMARK BUILDERS ─────────────────────────────────────────
const uniGlassTex = makeUniversityGlassTex();

function buildUniversity() {
    const uniCenter = getBlockCenter(3, 1);
    const UX = uniCenter.x, UZ = uniCenter.z;
    const panelMat = new THREE.MeshStandardMaterial({ color: 0x3a4a58, roughness: 0.38, metalness: 0.70 });
    const glassMat2 = new THREE.MeshStandardMaterial({ map: uniGlassTex, roughness: 0.10, metalness: 0.55 });

    // Main glass tower
    const tower = new THREE.Mesh(new THREE.BoxGeometry(16, 34, 10), glassMat2);
    tower.position.set(UX, 17, UZ); tower.castShadow = true; tower.receiveShadow = true;
    scene.add(tower); buildingMeshes.push(tower);

    // Structural columns on road-facing facade
    [-6.5, -2.5, 2.5, 6.5].forEach(xOff => {
        const col = new THREE.Mesh(new THREE.BoxGeometry(0.8, 34, 0.8), panelMat);
        col.position.set(UX + xOff, 17, UZ - 5.1); col.castShadow = true; scene.add(col);
    });

    // Grey metallic base plinth
    const base = new THREE.Mesh(new THREE.BoxGeometry(18, 4, 12), panelMat);
    base.position.set(UX, 2.5, UZ); base.castShadow = true; scene.add(base); buildingMeshes.push(base);

    // Lower wing
    const wing = new THREE.Mesh(new THREE.BoxGeometry(10, 13, 8), glassMat2);
    wing.position.set(UX + 12, 6.5, UZ); wing.castShadow = true; scene.add(wing); buildingMeshes.push(wing);

    // Rooftop room
    const roof = new THREE.Mesh(new THREE.BoxGeometry(6, 2.6, 5), panelMat);
    roof.position.set(UX, 35.5, UZ); scene.add(roof);

    // ── Illuminated sign ──
    const sigTex = makeUniversitySignTexture();
    const sigMesh = new THREE.Mesh(new THREE.BoxGeometry(14, 4.2, 0.35),
        new THREE.MeshStandardMaterial({ map: sigTex, emissiveMap: sigTex,
            emissive: new THREE.Color(0xffffff), emissiveIntensity: 0.82, roughness: 0.08 }));
    sigMesh.position.set(UX, 30, UZ - 5.3); scene.add(sigMesh);
    const sigLight = new THREE.PointLight(0xaaccff, 3.0, 28);
    sigLight.position.set(UX, 30, UZ - 7); scene.add(sigLight);

    // Entry canopy + steps
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(8, 0.45, 3), panelMat);
    canopy.position.set(UX, 4.6, UZ - 6.8); scene.add(canopy);
    [0, 1, 2].forEach(s => {
        const step = new THREE.Mesh(new THREE.BoxGeometry(7 - s * 1.3, 0.33, 0.8),
            new THREE.MeshStandardMaterial({ color: 0xccc0a8, roughness: 0.88 }));
        step.position.set(UX, 0.33 + s * 0.33, UZ - 7.4 - s * 0.8); scene.add(step);
    });

    // University flagpole
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 14, 6),
        new THREE.MeshStandardMaterial({ color: 0x888888, metalness: 0.8 }));
    pole.position.set(UX - 10, 7, UZ - 5); scene.add(pole);
    const flag = new THREE.Mesh(new THREE.BoxGeometry(4.5, 2.8, 0.06),
        new THREE.MeshStandardMaterial({ color: 0x003399, roughness: 0.9 }));
    flag.position.set(UX - 8.2, 13.5, UZ - 5); scene.add(flag);
}

function buildCommunistBlock(cx, cz, bw, bd, bh) {
    const facTex = makeCommunistFacadeTex();
    const concMat = new THREE.MeshStandardMaterial({ map: facTex, roughness: 0.93, metalness: 0 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), concMat);
    body.position.set(cx, bh / 2, cz); body.castShadow = true; body.receiveShadow = true;
    scene.add(body); buildingMeshes.push(body);
    // Rooftop parapet
    const par = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.6, 1.2, bd + 0.6),
        new THREE.MeshStandardMaterial({ color: 0x8a8a8a, roughness: 0.95 }));
    par.position.set(cx, bh + 0.6, cz); scene.add(par);
    // Balcony slabs + railings + laundry
    for (let fl = 6; fl < bh - 3; fl += 4.5) {
        const bal = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.9, 0.22, bd + 0.9),
            new THREE.MeshStandardMaterial({ color: 0x9a9a9a, roughness: 0.95 }));
        bal.position.set(cx, fl, cz); scene.add(bal);
        for (let xp = -bw / 2; xp <= bw / 2; xp += 3.5) {
            const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.9, 0.12),
                new THREE.MeshStandardMaterial({ color: 0x777777 }));
            post.position.set(cx + xp, fl + 0.55, cz - bd / 2 - 0.45); scene.add(post);
        }
        if (Math.random() > 0.4) {
            const lau = new THREE.Mesh(new THREE.BoxGeometry(bw * 0.5, 0.07, 0.06),
                new THREE.MeshStandardMaterial({ color: Math.random() > 0.5 ? 0xcc3322 : 0x224499, roughness: 0.9 }));
            lau.position.set(cx + rng(-bw * 0.15, bw * 0.15), fl + 0.82, cz - bd / 2 - 0.38); scene.add(lau);
        }
    }
    // Flower pot at entrance
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.3, 0.65, 8),
        new THREE.MeshStandardMaterial({ color: 0x8b4513, roughness: 0.9 }));
    pot.position.set(cx + bw / 2 - 1.5, 0.32, cz - bd / 2 - 0.5); scene.add(pot);
    const plant = new THREE.Mesh(new THREE.SphereGeometry(0.55, 6, 5),
        new THREE.MeshStandardMaterial({ color: 0x2d7a2d, roughness: 0.9 }));
    plant.position.set(cx + bw / 2 - 1.5, 1.0, cz - bd / 2 - 0.5); scene.add(plant);
}

function addDistrictLabel(text, x, y, z, color = '#1a2030') {
    const cv = document.createElement('canvas');
    cv.width = 384; cv.height = 96;
    const ctx = cv.getContext('2d');
    ctx.fillStyle = 'rgba(255,255,255,0.88)';
    ctx.fillRect(0, 0, cv.width, cv.height);
    ctx.strokeStyle = 'rgba(40,60,80,0.28)';
    ctx.lineWidth = 3;
    ctx.strokeRect(4, 4, cv.width - 8, cv.height - 8);
    ctx.fillStyle = color;
    ctx.font = 'bold 28px Manrope, Arial';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, cv.width / 2, cv.height / 2);
    const mesh = new THREE.Mesh(
        new THREE.PlaneGeometry(16, 4),
        new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, depthWrite: false })
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, y, z);
    scene.add(mesh);
}

function buildCivicLandmark({ x, z, w, d, h, color, label, accent = 0xffffff }) {
    const body = new THREE.Mesh(
        new THREE.BoxGeometry(w, h, d),
        new THREE.MeshStandardMaterial({ color, roughness: 0.72, metalness: 0.1 })
    );
    body.position.set(x, h * 0.5, z);
    body.castShadow = true;
    scene.add(body);
    buildingMeshes.push(body);

    const roof = new THREE.Mesh(
        new THREE.BoxGeometry(w + 1.6, 1.2, d + 1.6),
        new THREE.MeshStandardMaterial({ color: accent, roughness: 0.84 })
    );
    roof.position.set(x, h + 0.6, z);
    scene.add(roof);
    addDistrictLabel(label, x, h + 2.4, z);
}

function buildFootballField(x, z) {
    const field = new THREE.Mesh(
        new THREE.BoxGeometry(26, 0.12, 16),
        new THREE.MeshStandardMaterial({ color: 0x2e9447, roughness: 1 })
    );
    field.position.set(x, 0.08, z);
    scene.add(field);

    const lineMat = new THREE.MeshBasicMaterial({ color: 0xf5f5f5 });
    const markings = [
        { w: 25, d: 0.18, px: x, pz: z - 7.8 },
        { w: 25, d: 0.18, px: x, pz: z + 7.8 },
        { w: 0.18, d: 15.6, px: x - 13, pz: z },
        { w: 0.18, d: 15.6, px: x + 13, pz: z },
        { w: 0.18, d: 15.6, px: x, pz: z },
        { w: 8, d: 0.18, px: x, pz: z - 4.8 },
        { w: 8, d: 0.18, px: x, pz: z + 4.8 }
    ];
    markings.forEach(({ w, d, px, pz }) => {
        const line = new THREE.Mesh(new THREE.BoxGeometry(w, 0.04, d), lineMat);
        line.position.set(px, 0.16, pz);
        scene.add(line);
    });

    const circle = new THREE.Mesh(new THREE.RingGeometry(2.3, 2.55, 24), lineMat);
    circle.rotation.x = -Math.PI / 2;
    circle.position.set(x, 0.17, z);
    scene.add(circle);

    [-10.8, 10.8].forEach(side => {
        const goal = new THREE.Mesh(
            new THREE.BoxGeometry(0.16, 1.8, 4.6),
            new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.55 })
        );
        goal.position.set(x + side, 0.9, z);
        scene.add(goal);
    });

    const fenceMat = new THREE.MeshStandardMaterial({ color: 0x7c8a90, roughness: 0.8 });
    [
        { w: 30, d: 0.22, px: x, pz: z - 9.8 },
        { w: 30, d: 0.22, px: x, pz: z + 9.8 },
        { w: 0.22, d: 19.6, px: x - 15, pz: z },
        { w: 0.22, d: 19.6, px: x + 15, pz: z }
    ].forEach(({ w, d, px, pz }) => {
        const fence = new THREE.Mesh(new THREE.BoxGeometry(w, 2.8, d), fenceMat);
        fence.position.set(px, 1.4, pz);
        scene.add(fence);
    });
}

const PARK_BLOCK    = new Set(['6-7','6-8','7-7','7-8']);
// Blocks reserved for University landmark and communist apartments
const SPECIAL_BLOCKS = new Set(['3-1','2-1','3-0','4-1']);

for (let r = 0; r < GRID - 1; r++) {
    for (let c = 0; c < GRID - 1; c++) {
        if (PARK_BLOCK.has(`${r}-${c}`)) continue;
        if (SPECIAL_BLOCKS.has(`${r}-${c}`)) continue; // custom landmark buildings
        const bx = c * SPACING - HALF + SPACING / 2;
        const bz = r * SPACING - HALF + SPACING / 2;
        // Safe half-extent: block center to nearest sidewalk inner face, minus 1m margin
        const safeHB = SPACING / 2 - ROAD_W / 2 - SWW - 1;  // = 46-11-6-1 = 28
        const count = 2 + Math.floor(Math.random() * 3);
        for (let bb = 0; bb < count; bb++) {
            const bw = rng(5.5, 11.5), bd = rng(5.5, 11.5), bh = rng(8, 30);
            const ci = Math.floor(Math.random() * BUILD_COLORS.length);
            const useFacade = Math.random() > 0.5;
            const texMap = useFacade ? facadeTextures[ci] : winTextures[ci];
            const roughV = useFacade ? rng(0.7, 0.92) : rng(0.28, 0.55);
            const metalV = useFacade ? rng(0.0, 0.12) : rng(0.18, 0.42);
            const body = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd),
                new THREE.MeshStandardMaterial({ map: texMap, roughness: roughV, metalness: metalV }));
            // Clamp positions so buildings never overlap the sidewalk
            const xMin = -safeHB + bw / 2, xMax = safeHB - bw / 2;
            const zMin = -safeHB + bd / 2, zMax = safeHB - bd / 2;
            if (xMax < xMin || zMax < zMin) continue; // too large to fit — skip
            body.position.set(bx + rng(xMin, xMax), bh / 2, bz + rng(zMin, zMax));
            body.castShadow = true; body.receiveShadow = true;
            scene.add(body); buildingMeshes.push(body);
            const roof = new THREE.Mesh(new THREE.BoxGeometry(bw, 0.5, bd),
                new THREE.MeshStandardMaterial({ color: 0x666666, roughness: 1 }));
            roof.position.set(body.position.x, bh + 0.25, body.position.z);
            scene.add(roof); buildingMeshes.push(roof);
        }
        // Scatter 0-2 trees per city block, strictly within safe bounds
        const treeCount = Math.random() < 0.55 ? Math.floor(Math.random() * 3) : 0;
        for (let t = 0; t < treeCount; t++) {
            const tx = bx + rng(-(safeHB - 3), safeHB - 3);
            const tz = bz + rng(-(safeHB - 3), safeHB - 3);
            makeTree(tx, tz, rng(5, 9), rng(2.8, 4.2));
        }
    }
}

// ── PLACE UNIVERSITY + COMMUNIST APARTMENTS ───────────────────
buildUniversity();
{
    const c21 = getBlockCenter(2, 1);
    const c30 = getBlockCenter(3, 0);
    const c41 = getBlockCenter(4, 1);
    const c20 = getBlockCenter(2, 0);
    buildCommunistBlock(c21.x, c21.z, 16, 11, 24);
    buildCommunistBlock(c30.x, c30.z, 15, 11, 26);
    buildCommunistBlock(c41.x, c41.z, 17, 11, 22);
    buildCommunistBlock(c20.x, c20.z, 14, 10, 20);

    const theatre = getBlockCenter(2, 4);
    const komuna = getBlockCenter(3, 5);
    const policia = getBlockCenter(4, 6);
    const gjimnazi = getBlockCenter(6, 2);
    const tregu = getBlockCenter(5, 7);
    const fusha = getBlockCenter(7, 2);
    buildCivicLandmark({ x: theatre.x, z: theatre.z, w: 18, d: 14, h: 13, color: 0xd8ccb6, label: 'Teatri', accent: 0x8f2d23 });
    buildCivicLandmark({ x: komuna.x, z: komuna.z, w: 18, d: 14, h: 15, color: 0xd0d5d8, label: 'Komuna', accent: 0x355c7d });
    buildCivicLandmark({ x: policia.x, z: policia.z, w: 14, d: 10, h: 11, color: 0x90a4b8, label: 'Policia', accent: 0x213f65 });
    buildCivicLandmark({ x: gjimnazi.x, z: gjimnazi.z, w: 19, d: 12, h: 12, color: 0xd6c48f, label: 'Gjimnazi', accent: 0x8b6f29 });
    buildCivicLandmark({ x: tregu.x, z: tregu.z, w: 20, d: 12, h: 10, color: 0xe3d7c7, label: 'Tregu', accent: 0x2f8f5b });
    buildFootballField(fusha.x, fusha.z);
}

// ── UNIVERSITY AREA STUDENTS ──────────────────────────────────
// 22 students milling around the university plaza and paths
const uniStudentColors = [0x2255dd,0xdd4422,0x22aa55,0x884499,0xdd8822,0x55aadd,0xaa3366,0x338855,0x993311,0x116699];
const universityStudents = [];
(function spawnUniStudents() {
    const uniCenter = getBlockCenter(3, 1);
    const UX = uniCenter.x, UZ = uniCenter.z;
    for (let i = 0; i < 22; i++) {
        const angle = (i / 22) * Math.PI * 2 + Math.random() * 0.4;
        const r     = 8 + Math.random() * 12;
        const sx    = UX + Math.cos(angle) * r;
        const sz    = UZ + Math.sin(angle) * r;
        const mesh  = makeStudentPed(uniStudentColors[i % uniStudentColors.length]);
        mesh.position.set(sx, 0, sz);
        mesh.rotation.y = angle + Math.PI;
        scene.add(mesh);
        const speed = 0.028 + Math.random() * 0.022;
        universityStudents.push({
            mesh, speed,
            baseX: sx, baseZ: sz,
            range: 4 + Math.random() * 5,
            dirX:  Math.cos(angle + 1.5) * speed,
            dirZ:  Math.sin(angle + 1.5) * speed,
            legPhase: Math.random() * Math.PI * 2
        });
    }
})();

// ── PATHFINDING ───────────────────────────────────────────────
function dijkstra(startId, endId, penalties = {}) {
    const dist = {}, prev = {}, pq = [{ id: startId, cost: 0 }];
    for (const n of nodes) dist[n.id] = Infinity;
    dist[startId] = 0;
    while (pq.length) {
        pq.sort((a, b) => a.cost - b.cost);
        const { id, cost } = pq.shift();
        if (id === endId) break;
        if (cost > dist[id]) continue;
        for (const nb of graph[id]) {
            const nc = dist[id] + nb.dist + (penalties[`${id}-${nb.node}`] || 0);
            if (nc < dist[nb.node]) { dist[nb.node] = nc; prev[nb.node] = id; pq.push({ id: nb.node, cost: nc }); }
        }
    }
    const path = []; let cur = endId;
    while (cur !== undefined) { path.unshift(cur); cur = prev[cur]; }
    return { path, totalDist: dist[endId] };
}
function edgePenalties(path, mul = 3.5) {
    const pen = {};
    for (let i = 0; i < path.length - 1; i++) pen[`${path[i]}-${path[i+1]}`] = SPACING * mul;
    return pen;
}
function getCongestedEdges() {
    const counts = {};
    [...npcs, busVeh].forEach(v => {
        if (!v.path || v.path.length < 2 || v.idx === 0 || v.idx >= v.path.length) return;
        const key = `${v.path[v.idx - 1]}-${v.path[v.idx]}`;
        counts[key] = (counts[key] || 0) + 1;
    });
    const pen = {};
    Object.entries(counts).forEach(([k, n]) => { if (n >= 3) pen[k] = SPACING * n * 2.2; });
    return pen;
}


// ── ROUTE OVERLAY ─────────────────────────────────────────────
const routeObjects = [];
function clearRoutes() { routeObjects.forEach(o => scene.remove(o)); routeObjects.length = 0; }

let activeMapPin = null;
let activeStartPin = null;
function addMapPin(coords) {
    if (activeMapPin) scene.remove(activeMapPin);
    const pin = new THREE.Group();

    const stem = new THREE.Mesh(
        new THREE.CylinderGeometry(0.12, 0.12, 5.8, 10),
        new THREE.MeshStandardMaterial({ color: 0x34485e, metalness: 0.4, roughness: 0.5 })
    );
    stem.position.y = 2.9;
    pin.add(stem);

    const head = new THREE.Mesh(
        new THREE.SphereGeometry(1.2, 18, 18),
        new THREE.MeshStandardMaterial({ color: 0xe74c3c, metalness: 0.12, roughness: 0.38 })
    );
    head.position.y = 6.3;
    pin.add(head);

    const halo = new THREE.Mesh(
        new THREE.RingGeometry(1.6, 2.5, 28),
        new THREE.MeshBasicMaterial({ color: 0xffd6cf, transparent: true, opacity: 0.42, side: THREE.DoubleSide, depthWrite: false })
    );
    halo.rotation.x = -Math.PI / 2;
    halo.position.y = 0.05;
    pin.add(halo);

    pin.position.set(coords.x, ROAD_TOP_Y, coords.z);
    pin.userData.baseY = ROAD_TOP_Y;
    pin.userData.halo = halo;
    scene.add(pin);
    activeMapPin = pin;
}

function addStartPin(coords) {
    if (activeStartPin) scene.remove(activeStartPin);
    const pin = new THREE.Group();
    const stem = new THREE.Mesh(
        new THREE.CylinderGeometry(0.12, 0.12, 5.2, 10),
        new THREE.MeshStandardMaterial({ color: 0x2f6f4f, metalness: 0.25, roughness: 0.55 })
    );
    stem.position.y = 2.6;
    pin.add(stem);
    const head = new THREE.Mesh(
        new THREE.SphereGeometry(1.05, 16, 16),
        new THREE.MeshStandardMaterial({ color: 0x22aa55, roughness: 0.36 })
    );
    head.position.y = 5.7;
    pin.add(head);
    pin.position.set(coords.x, ROAD_TOP_Y, coords.z);
    scene.add(pin);
    activeStartPin = pin;
}

function drawRoute(path, color, yOff, opacity, laneW, skipFirst = false) {
    if (path.length < 2) return;
    const iStart = skipFirst ? 1 : 0;
    for (let i = iStart; i < path.length - 1; i++) {
        const a = nodes[path[i]], b = nodes[path[i+1]];
        const dx = b.x - a.x, dz = b.z - a.z;
        const len = Math.sqrt(dx*dx + dz*dz) || 1;
        const lox = -(dz/len) * LANE_OFF, loz = (dx/len) * LANE_OFF;
        const vert = a.col === b.col;
        const straight = a.row === b.row || a.col === b.col;
        const m = new THREE.Mesh(
            new THREE.BoxGeometry(straight ? (vert ? laneW : len) : laneW, 0.3, straight ? (vert ? len : laneW) : len),
            new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false }));
        m.position.set((a.x+b.x)/2 + lox, yOff, (a.z+b.z)/2 + loz);
        m.rotation.y = -Math.atan2(dx, dz);
        scene.add(m); routeObjects.push(m);
        if (!(skipFirst && i === iStart)) {
            const ring = new THREE.Mesh(new THREE.RingGeometry(2.0, 3.8, 20),
                new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, opacity: opacity * 0.7, depthWrite: false }));
            ring.rotation.x = -Math.PI / 2;
            ring.position.set(a.x + lox, yOff + 0.05, a.z + loz);
            scene.add(ring); routeObjects.push(ring);
        }
    }
}

// ── VEHICLE FACTORY ───────────────────────────────────────────
function makeBus(color, sc = 1) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(3.4*sc, 2.3*sc, 8.2*sc),
        new THREE.MeshStandardMaterial({ color, roughness: 0.42, metalness: 0.12 }));
    body.position.y = 1.35*sc; body.castShadow = true; g.add(body);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(3.2*sc, 0.42*sc, 8.0*sc),
        new THREE.MeshStandardMaterial({ color: 0x2a2a2a }));
    roof.position.y = 2.6*sc; g.add(roof);
    const front = new THREE.Mesh(new THREE.BoxGeometry(3.4*sc, 1.6*sc, 0.22*sc),
        new THREE.MeshStandardMaterial({ color: 0x1a1a1a }));
    front.position.set(0, 1.1*sc, 4.2*sc); g.add(front);
    const ws = new THREE.Mesh(new THREE.BoxGeometry(2.8*sc, 0.92*sc, 0.12*sc),
        new THREE.MeshStandardMaterial({ color: 0x88ccee, transparent: true, opacity: 0.78, metalness: 0.3 }));
    ws.position.set(0, 1.78*sc, 4.15*sc); g.add(ws);
    const winMat = new THREE.MeshStandardMaterial({ color: 0x88ccee, transparent: true, opacity: 0.72, metalness: 0.3 });
    [-3.0,-1.6,-0.2,1.2,2.6].forEach(zp => [-1,1].forEach(side => {
        const w = new THREE.Mesh(new THREE.BoxGeometry(0.14*sc, 0.82*sc, 1.1*sc), winMat);
        w.position.set(1.72*side*sc, 1.5*sc, zp*sc); g.add(w);
    }));
    const rw = new THREE.Mesh(new THREE.BoxGeometry(2.6*sc, 0.82*sc, 0.12*sc), winMat);
    rw.position.set(0, 1.5*sc, -4.15*sc); g.add(rw);
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.12*sc, 1.6*sc, 1.6*sc),
        new THREE.MeshStandardMaterial({ color: 0x1c1c1c }));
    door.position.set(1.72*sc, 0.9*sc, 3.2*sc); g.add(door);
    const wGeo = new THREE.CylinderGeometry(0.62*sc, 0.62*sc, 0.52*sc, 16);
    const wMat = new THREE.MeshStandardMaterial({ color: 0x111111 });
    const rimMat = new THREE.MeshStandardMaterial({ color: 0x888888, metalness: 0.7, roughness: 0.3 });
    [[-1.45,-3.3],[1.45,-3.3],[-1.45,3.3],[1.45,3.3]].forEach(([wx,wz]) => {
        const wh = new THREE.Mesh(wGeo, wMat);
        wh.rotation.z = Math.PI/2; wh.position.set(wx*sc, 0.42*sc, wz*sc); g.add(wh);
        const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.35*sc, 0.35*sc, 0.54*sc, 8), rimMat);
        rim.rotation.z = Math.PI/2; rim.position.set(wx*sc, 0.42*sc, wz*sc); g.add(rim);
    });
    // Headlights (emissive mesh, real SpotLights added separately for player bus)
    const hlMat = new THREE.MeshStandardMaterial({ color: 0xffffcc, emissive: new THREE.Color(0xffffcc), emissiveIntensity: 0.65 });
    [-1.0,1.0].forEach(xp => {
        const hl = new THREE.Mesh(new THREE.BoxGeometry(0.65*sc, 0.32*sc, 0.1*sc), hlMat);
        hl.position.set(xp*sc, 1.1*sc, 4.28*sc); g.add(hl);
    });
    // Tail lights
    const tlMat = new THREE.MeshStandardMaterial({ color: 0xff2200, emissive: new THREE.Color(0xff2200), emissiveIntensity: 0.55 });
    [-1.0,1.0].forEach(xp => {
        const tl = new THREE.Mesh(new THREE.BoxGeometry(0.65*sc, 0.32*sc, 0.1*sc), tlMat);
        tl.position.set(xp*sc, 1.1*sc, -4.25*sc); g.add(tl);
    });
    return g;
}

// ── LICENSE PLATE HELPER ──────────────────────────────────────
let _plateIdx = 0;
function makePlate(g, fwdZ, yPos) {
    _plateIdx++;
    const W = 128, H = 40;
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const ctx = cv.getContext('2d');
    ctx.fillStyle = '#f0f0f0'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#0033aa'; ctx.fillRect(0, 0, 20, H);
    ctx.fillStyle = '#f5c000'; ctx.font = 'bold 7px Arial'; ctx.textAlign = 'center';
    ctx.fillText('★', 10, 13); ctx.fillText('RKS', 10, 29);
    ctx.fillStyle = '#111'; ctx.font = 'bold 17px "Courier New",monospace'; ctx.textAlign = 'center';
    const letters = String.fromCharCode(65 + (_plateIdx % 26)) + String.fromCharCode(65 + ((_plateIdx * 3) % 26));
    ctx.fillText(`${letters} ${100 + _plateIdx % 900}`, 80, 28);
    const plateMesh = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.65, 0.06),
        new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(cv), roughness: 0.5 }));
    plateMesh.position.set(0, yPos, fwdZ); g.add(plateMesh);
}

// ── THREE VEHICLE TYPES ───────────────────────────────────────
// type 0 = VW Golf, type 1 = Dacia Duster, type 2 = Old Mercedes
function _m(geo, mat) { return new THREE.Mesh(geo, mat); }
function _add(g, mesh, x, y, z, rz) {
    mesh.position.set(x, y, z);
    if (rz !== undefined) mesh.rotation.z = rz;
    g.add(mesh); return mesh;
}
function _addRX(g, mesh, x, y, z, rx) {
    mesh.position.set(x, y, z); mesh.rotation.x = rx; g.add(mesh);
}
function makeCar(color, type = 0) {
    const g = new THREE.Group();
    const winM = new THREE.MeshStandardMaterial({ color: 0x88bbdd, transparent: true, opacity: 0.72, metalness: 0.3 });
    const wM   = new THREE.MeshStandardMaterial({ color: 0x111111 });
    const rimM = new THREE.MeshStandardMaterial({ color: 0x808080, metalness: 0.75, roughness: 0.25 });
    const hlM  = new THREE.MeshStandardMaterial({ color: 0xffffee, emissive: new THREE.Color(0xffffee), emissiveIntensity: 0.45 });
    const tlM  = new THREE.MeshStandardMaterial({ color: 0xff2200, emissive: new THREE.Color(0xff2200), emissiveIntensity: 0.40 });
    const bM   = new THREE.MeshStandardMaterial({ color, roughness: 0.35, metalness: 0.25 });
    const gM   = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, metalness: 0.6 });

    if (type === 0) {
        // VW Golf — compact hatchback
        const body = _m(new THREE.BoxGeometry(2.1, 1.05, 4.4), bM);
        body.position.y = 0.72; body.castShadow = true; g.add(body);
        _add(g, _m(new THREE.BoxGeometry(1.88,0.78,2.1),bM),  0, 1.66,-0.28);
        _add(g, _m(new THREE.BoxGeometry(1.72,0.68,0.1),winM), 0, 1.72, 0.90);
        _add(g, _m(new THREE.BoxGeometry(1.72,0.60,0.1),winM), 0, 1.70,-1.35);
        [-0.94,0.94].forEach(sx => _add(g,_m(new THREE.BoxGeometry(0.07,0.54,1.75),winM), sx, 1.70,-0.22));
        [[-0.94,-1.42],[0.94,-1.42],[-0.94,1.42],[0.94,1.42]].forEach(([wx,wz]) => {
            _add(g,_m(new THREE.CylinderGeometry(0.42,0.42,0.36,12),wM), wx,0.42,wz, Math.PI/2);
            _add(g,_m(new THREE.CylinderGeometry(0.24,0.24,0.38, 8),rimM),wx,0.42,wz, Math.PI/2);
        });
        [-0.62,0.62].forEach(x => { _add(g,_m(new THREE.BoxGeometry(0.48,0.20,0.08),hlM),x,0.80,2.26); _add(g,_m(new THREE.BoxGeometry(0.48,0.20,0.08),tlM),x,0.80,-2.26); });
        _add(g,_m(new THREE.BoxGeometry(1.3,0.38,0.08),gM), 0,0.60,2.25);
        makePlate(g, 2.22,0.5); makePlate(g,-2.22,0.5);

    } else if (type === 1) {
        // Dacia Duster — SUV, higher clearance
        const body = _m(new THREE.BoxGeometry(2.3,1.3,4.8),bM);
        body.position.y = 0.95; body.castShadow = true; g.add(body);
        _add(g,_m(new THREE.BoxGeometry(2.10,0.85,2.6),bM),  0,2.04,-0.15);
        _add(g,_m(new THREE.BoxGeometry(1.95,0.72,0.1),winM), 0,2.06, 1.20);
        _add(g,_m(new THREE.BoxGeometry(1.95,0.68,0.1),winM), 0,2.04,-1.50);
        [-1.05,1.05].forEach(sx => _add(g,_m(new THREE.BoxGeometry(0.08,0.64,2.28),winM),sx,2.04,-0.15));
        const rrM = new THREE.MeshStandardMaterial({color:0x444444,metalness:0.7});
        [-0.6,0.6].forEach(x => _add(g,_m(new THREE.BoxGeometry(0.12,0.12,2.2),rrM),x,2.92,0));
        [[-1.06,-1.58],[1.06,-1.58],[-1.06,1.58],[1.06,1.58]].forEach(([wx,wz]) => {
            _add(g,_m(new THREE.CylinderGeometry(0.48,0.48,0.40,12),wM),  wx,0.50,wz, Math.PI/2);
            _add(g,_m(new THREE.CylinderGeometry(0.26,0.26,0.42, 8),rimM),wx,0.50,wz, Math.PI/2);
        });
        [-0.70,0.70].forEach(x => { _add(g,_m(new THREE.BoxGeometry(0.52,0.22,0.08),hlM),x,0.92,2.46); _add(g,_m(new THREE.BoxGeometry(0.52,0.22,0.08),tlM),x,0.92,-2.46); });
        const skidM = new THREE.MeshStandardMaterial({color:0x1a1a1a,metalness:0.55});
        _add(g,_m(new THREE.BoxGeometry(1.5,0.44,0.10),skidM),0,0.70,2.45);
        makePlate(g, 2.46,0.65); makePlate(g,-2.46,0.65);

    } else {
        // Old Mercedes — long boxy sedan with chrome trim
        const body = _m(new THREE.BoxGeometry(2.15,1.08,5.2),bM);
        body.position.y = 0.74; body.castShadow = true; g.add(body);
        _add(g,_m(new THREE.BoxGeometry(1.96,0.82,2.5),bM), 0,1.70,-0.22);
        const chrM = new THREE.MeshStandardMaterial({color:0xaaaaaa,metalness:0.85,roughness:0.15});
        _add(g,_m(new THREE.BoxGeometry(2.18,0.08,5.22),chrM),0,1.22,0);
        _add(g,_m(new THREE.BoxGeometry(1.80,0.68,0.1),winM), 0,1.72, 1.15);
        _add(g,_m(new THREE.BoxGeometry(1.80,0.62,0.1),winM), 0,1.70,-1.56);
        [-0.96,0.96].forEach(sx => _add(g,_m(new THREE.BoxGeometry(0.08,0.58,2.18),winM),sx,1.70,-0.22));
        [[-0.96,-1.72],[0.96,-1.72],[-0.96,1.72],[0.96,1.72]].forEach(([wx,wz]) => {
            _add(g,_m(new THREE.CylinderGeometry(0.43,0.43,0.37,12),wM),  wx,0.43,wz, Math.PI/2);
            _add(g,_m(new THREE.CylinderGeometry(0.24,0.24,0.39, 8),rimM),wx,0.43,wz, Math.PI/2);
        });
        // Round headlights
        [-0.68,0.68].forEach(x => _addRX(g,_m(new THREE.CylinderGeometry(0.18,0.18,0.08,12),hlM),x,0.82,2.62,Math.PI/2));
        [-0.68,0.68].forEach(x => { _add(g,_m(new THREE.BoxGeometry(0.48,0.18,0.08),tlM),x,0.80,-2.62); });
        _add(g,_m(new THREE.BoxGeometry(1.4,0.38,0.08),gM),0,0.64,2.62);
        // Hood star ornament
        const starM = new THREE.MeshStandardMaterial({color:0xcccccc,metalness:0.9});
        _add(g,_m(new THREE.SphereGeometry(0.10,6,6),starM),0,1.18,2.62);
        makePlate(g, 2.64,0.52); makePlate(g,-2.64,0.52);
    }
    return g;
}

function makeDeliveryVan(color = 0xf2f2f2) {
    const g = new THREE.Group();
    const bodyMat = new THREE.MeshStandardMaterial({ color, roughness: 0.48, metalness: 0.18 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0x1b1b1b, roughness: 0.72 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(2.45, 1.9, 5.8), bodyMat);
    body.position.y = 1.18; body.castShadow = true; g.add(body);
    const cab = new THREE.Mesh(new THREE.BoxGeometry(2.35, 1.2, 2.1), bodyMat);
    cab.position.set(0, 2.0, 1.1); g.add(cab);
    const cargo = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.2, 3.2), bodyMat);
    cargo.position.set(0, 1.65, -1.25); g.add(cargo);
    const wind = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.7, 0.1),
        new THREE.MeshStandardMaterial({ color: 0x88bbdd, transparent: true, opacity: 0.72 }));
    wind.position.set(0, 2.05, 2.0); g.add(wind);
    [[-1.02,-1.8],[1.02,-1.8],[-1.02,1.7],[1.02,1.7]].forEach(([wx,wz]) => {
        const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.44, 0.4, 12),
            new THREE.MeshStandardMaterial({ color: 0x101010 }));
        wheel.rotation.z = Math.PI / 2; wheel.position.set(wx, 0.44, wz); g.add(wheel);
    });
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.46, 0.26, 5.82),
        new THREE.MeshStandardMaterial({ color: 0x2f8f5b, roughness: 0.5 }));
    stripe.position.set(0, 1.2, 0); g.add(stripe);
    return g;
}

// ── STUDENT PEDESTRIAN (with backpack) ────────────────────────
function makeStudentPed(shirtColor) {
    const g = new THREE.Group();
    const bMat = new THREE.MeshStandardMaterial({ color: shirtColor });
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xffcc99 });
    const legMat  = new THREE.MeshStandardMaterial({ color: 0x1a2233 });
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.34, 1.4, 8), bMat);
    body.position.y = SW_H + 0.7; body.castShadow = true; g.add(body);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.34, 10, 10), skinMat);
    head.position.y = SW_H + 1.77; g.add(head);
    [-0.36, 0.36].forEach(xOff => {
        const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.88, 6), bMat);
        arm.rotation.z = xOff > 0 ? 0.38 : -0.38;
        arm.position.set(xOff, SW_H + 0.95, 0); g.add(arm);
    });
    [-0.17, 0.17].forEach(lx => {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.10, 0.82, 6), legMat);
        leg.position.set(lx, SW_H + 0.10, 0); g.add(leg);
    });
    // Backpack
    const packMat = new THREE.MeshStandardMaterial({ color: 0x223355, roughness: 0.9 });
    const pack = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.72, 0.26), packMat);
    pack.position.set(0, SW_H + 0.86, 0.22); g.add(pack);
    const topPocket = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.26, 0.22), packMat);
    topPocket.position.set(0, SW_H + 1.35, 0.22); g.add(topPocket);
    return g;
}

// ── PEDESTRIANS ───────────────────────────────────────────────
function makePerson(color) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.35, 1.4, 8),
        new THREE.MeshStandardMaterial({ color }));
    body.position.y = SW_H + 0.7; body.castShadow = true; g.add(body);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.34, 10, 10),
        new THREE.MeshStandardMaterial({ color: 0xffcc99 }));
    head.position.y = SW_H + 1.77; g.add(head);
    [-0.38, 0.38].forEach(xOff => {
        const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.9, 6),
            new THREE.MeshStandardMaterial({ color }));
        arm.rotation.z = xOff > 0 ? 0.4 : -0.4; arm.position.set(xOff, SW_H + 0.95, 0); g.add(arm);
    });
    [-0.18, 0.18].forEach(lx => {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.1, 0.8, 6),
            new THREE.MeshStandardMaterial({ color: 0x222222 }));
        leg.position.set(lx, SW_H + 0.1, 0); g.add(leg);
    });
    return g;
}

const P_COLORS = [0x2255dd,0xdd4422,0x22aa55,0x884499,0xdd8822,0x55aadd,0xaa3366];
const boardingPeds = [], ambientPeds = [];
const BOARD_COUNT = 4;
let boardedCount = 0;

// ── MISSION STATE ─────────────────────────────────────────────
let missionPhase = 'idle', journeyDone = false, busFinished = false;
let busAtPocket = false, pocketTarget = null, stopWaitTimer = 0;
let currentStopId = null;
let pendingStopIds = [];
const BUS_SPEED = 0.58;
// Cinematic intro
let cinematicTimer = 0, cinematicPed = null;

// ── UI ────────────────────────────────────────────────────────
const startSel = document.getElementById('start-node');
const endSel   = document.getElementById('end-node');
const routeSearch = document.getElementById('route-search');
const startRouteBtn = document.getElementById('start-route-btn');
const placeholderStart = document.createElement('option');
placeholderStart.value = '';
placeholderStart.textContent = 'Zgjidhni nisjen';
placeholderStart.disabled = true;
placeholderStart.selected = true;
startSel.appendChild(placeholderStart);
const placeholderEnd = document.createElement('option');
placeholderEnd.value = '';
placeholderEnd.textContent = 'Zgjidhni destinacionin';
placeholderEnd.disabled = true;
placeholderEnd.selected = true;
endSel.appendChild(placeholderEnd);
STOPS.forEach(s => [startSel, endSel].forEach(sel => {
    const o = document.createElement('option'); o.value = s.id; o.textContent = s.name; sel.appendChild(o);
}));
const toKm  = d => (d * 0.012).toFixed(1);
const toMin = d => Math.max(1, Math.round(d * 0.012 / 35 * 60));
function updateEtaPanel(fastest, sId, eId) {
    const path = fastest.path;
    const named = STOPS.filter(s => path.includes(s.id)).map(s => s.name);
    if (named.length < 2) { named.length = 0; named.push(stopName(sId), stopName(eId)); }
    document.getElementById('route-path').textContent = named.slice(0, 3).join(' → ');
    document.getElementById('eta-dist').textContent   = toKm(fastest.totalDist);
    document.getElementById('eta-time').textContent   = toMin(fastest.totalDist);
}
function setMissionText(txt, cinematic = false) {
    const el = document.getElementById('mission-text'); if (el) el.textContent = txt;
    document.body.classList.toggle('cinematic', cinematic);
}

function syncSearchField() {
    if (!routeSearch) return;
    routeSearch.value = endSel.value ? stopName(parseInt(endSel.value, 10)) : '';
}

function filterStops(query) {
    const q = query.trim().toLowerCase();
    [startSel, endSel].forEach(sel => {
        [...sel.options].forEach(opt => {
            opt.hidden = q.length > 0 && !opt.textContent.toLowerCase().includes(q);
        });
    });
}

function routeSelectionValid() {
    return Boolean(startSel.value && endSel.value && startSel.value !== endSel.value);
}

function updateRouteControls() {
    const valid = routeSelectionValid();
    startRouteBtn.disabled = !valid;
    if (startSel.value) addStartPin(nodes[parseInt(startSel.value, 10)]);
    if (endSel.value) addMapPin(nodes[parseInt(endSel.value, 10)]);
    if (!valid) {
        clearRoutes();
        document.getElementById('route-path').textContent = 'Zgjidhni nisjen dhe destinacionin';
        document.getElementById('eta-dist').textContent = '—';
        document.getElementById('eta-time').textContent = '—';
        setMissionText('Zgjidhni nisjen dhe destinacionin për të nisur simulimin...');
    }
}

// ── SPECIAL (YELLOW) BUS – TRAFIKU URBAN ─────────────────────
const specialBus = makeBus(0xffd700, 1);
scene.add(specialBus);
specialBus.position.set(nodes[0].x, 0, nodes[0].z);

// Trafiku Urban side decal (right side of bus, facing road)
{
    const tuTex = makeTrafiquUrbanTex();
    const decal = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.0, 6.0),
        new THREE.MeshStandardMaterial({ map: tuTex, emissiveMap: tuTex,
            emissive: new THREE.Color(0x888800), emissiveIntensity: 0.18, roughness: 0.6 }));
    decal.position.set(-1.73, 1.5, 0); specialBus.add(decal);
    // Route number board on front
    const routeBd = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.5, 0.08),
        new THREE.MeshStandardMaterial({ color: 0x002299, roughness: 0.5 }));
    routeBd.position.set(0, 2.72, 4.25); specialBus.add(routeBd);
}

// Real SpotLight headlights on the player bus
[-1.0, 1.0].forEach(xSide => {
    const spot = new THREE.SpotLight(0xfff8e0, 5, 85, Math.PI / 12, 0.28, 1.5);
    spot.position.set(xSide, 1.15, 4.3);
    spot.castShadow = false;
    const tgt = new THREE.Object3D();
    tgt.position.set(xSide * 0.6, -1.4, 26);
    specialBus.add(spot); specialBus.add(tgt);
    spot.target = tgt;
});

const camLookCur = new THREE.Vector3();
const raycaster  = new THREE.Raycaster();
const CAM_LOCAL_OFFSET = new THREE.Vector3(-24, 16, -34);

function updateFollowCamera() {
    const desiredPos = CAM_LOCAL_OFFSET.clone()
        .applyQuaternion(specialBus.quaternion)
        .add(specialBus.position);
    camera.position.lerp(desiredPos, 0.085);

    const lookTarget = specialBus.position.clone().add(new THREE.Vector3(0, 4.5, 18));
    camLookCur.lerp(lookTarget, 0.12);
    camera.lookAt(camLookCur);
}

// ── SPEEDOMETER ───────────────────────────────────────────────
const speedoCv  = document.createElement('canvas');
speedoCv.width  = 160; speedoCv.height = 160;
speedoCv.style.cssText = `
  position:fixed; bottom:20px; left:20px; z-index:150;
  pointer-events:none; border-radius:50%;
  box-shadow:0 0 18px rgba(0,0,0,0.55);
`;
document.body.appendChild(speedoCv);
const speedoCtx = speedoCv.getContext('2d');

let currentKmh = 0;
let prevBusPos = new THREE.Vector3();

const SPEED_TO_KMH = 0.3 * 3.6 * 60; // units/frame × m/unit × s/m×3600 × 60fps ≈ 64.8

function drawSpeedometer(kmh) {
    const ctx = speedoCtx, W = 160, H = 160, cx = 80, cy = 84, R = 60;
    ctx.clearRect(0, 0, W, H);

    // Outer ring
    ctx.beginPath(); ctx.arc(cx, cy, R + 7, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(8,12,24,0.88)'; ctx.fill();

    const startA = (135 * Math.PI) / 180;
    const sweep  = (270 * Math.PI) / 180;
    const endA   = startA + sweep;
    const MAX_KMH = 120;

    // Track background
    ctx.beginPath(); ctx.arc(cx, cy, R, startA, endA);
    ctx.strokeStyle = 'rgba(255,255,255,0.09)'; ctx.lineWidth = 9; ctx.lineCap = 'round'; ctx.stroke();

    // Coloured progress arc
    if (kmh > 0.5) {
        const arcEnd = startA + (Math.min(kmh, MAX_KMH) / MAX_KMH) * sweep;
        const col    = kmh < 50 ? '#22dd66' : kmh < 85 ? '#ffaa00' : '#ff3333';
        ctx.beginPath(); ctx.arc(cx, cy, R, startA, arcEnd);
        ctx.strokeStyle = col; ctx.lineWidth = 9; ctx.lineCap = 'round'; ctx.stroke();
    }

    // Tick marks (every 10 km/h)
    for (let v = 0; v <= MAX_KMH; v += 10) {
        const a = startA + (v / MAX_KMH) * sweep;
        const isMaj = v % 20 === 0;
        const r1 = R - (isMaj ? 15 : 9);
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * (R - 1), cy + Math.sin(a) * (R - 1));
        ctx.lineTo(cx + Math.cos(a) * r1,      cy + Math.sin(a) * r1);
        ctx.strokeStyle = isMaj ? 'rgba(255,255,255,0.8)' : 'rgba(255,255,255,0.35)';
        ctx.lineWidth = isMaj ? 2 : 1; ctx.stroke();
    }

    // Needle
    const needleA = startA + (Math.min(kmh, MAX_KMH) / MAX_KMH) * sweep;
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(needleA);
    ctx.beginPath();
    ctx.moveTo(-3, 6); ctx.lineTo(R - 18, 0); ctx.lineTo(-3, -4);
    ctx.fillStyle = '#ff4433'; ctx.fill();
    ctx.restore();

    // Centre hub
    ctx.beginPath(); ctx.arc(cx, cy, 5.5, 0, Math.PI * 2);
    ctx.fillStyle = '#cc2211'; ctx.fill();
    ctx.beginPath(); ctx.arc(cx, cy, 3, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff'; ctx.fill();

    // Speed number
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 24px "Segoe UI",Arial';
    ctx.textAlign = 'center'; ctx.fillText(Math.round(kmh), cx, cy + 30);
    ctx.font = '9px "Segoe UI",Arial';
    ctx.fillStyle = 'rgba(160,190,255,0.75)'; ctx.fillText('km/h', cx, cy + 44);
}

// (Audio removed — simulation runs silently)

// ── NPC VEHICLES ──────────────────────────────────────────────
const NPC_COLORS = [
    0x3498db,0xe74c3c,0x9b59b6,0x1abc9c,0xe67e22,
    0x16a085,0xf39c12,0x2980b9,0xc0392b,0x27ae60,
    0x8e44ad,0x2c3e50,0xd35400,0x1a5276,0x117a65,
    0xff6b6b,0x4ecdc4,0x45b7d1,0xf7dc6f,0xa8e6cf,
    0xec407a,0x26c6da,0x66bb6a,0xffa726,0x8d6e63
];
// Realistic car colours per type
const GOLF_COLORS    = [0x8a9aaa, 0xdddddd, 0x1a3a6a, 0xbb2222, 0x111111, 0x5a6a7a];
const DUSTER_COLORS  = [0xf0ede0, 0xc8b898, 0x888878, 0x2a3a2a, 0xddddcc];
const MERC_COLORS    = [0x111111, 0x3a3a3a, 0xaaaaaa, 0x1a2848, 0x223322];
const TAXI_COLORS    = [0xffd54a, 0xf7c600];
const VAN_COLORS     = [0xf2f2f2, 0xe0e4ea, 0xfff1d0];
const npcs = [];
for (let i = 0; i < 60; i++) {
    const isBus  = (i % 7 === 0);
    let mesh;
    if (isBus) {
        mesh = makeBus(NPC_COLORS[i % NPC_COLORS.length], 0.72);
    } else {
        const fleetPick = i % 10;
        if (fleetPick === 3 || fleetPick === 8) {
            mesh = makeDeliveryVan(VAN_COLORS[i % VAN_COLORS.length]);
        } else {
            const type = fleetPick % 3;
            const palettes = [GOLF_COLORS, DUSTER_COLORS, MERC_COLORS];
            const basePalette = (fleetPick === 1) ? TAXI_COLORS : palettes[type];
            const col = basePalette[Math.floor(Math.random() * basePalette.length)];
            mesh = makeCar(col, type);
            const s = (fleetPick === 1 ? 0.95 : 0.90) + Math.random() * 0.12;
            mesh.scale.set(s, s + Math.random() * 0.04, s);
        }
    }
    const startN = nodes[Math.floor(Math.random() * nodes.length)];
    mesh.position.set(startN.x, 0, startN.z); scene.add(mesh);
    npcs.push({
        mesh, path: [], idx: 0,
        speed: 0.14 + Math.random() * 0.20,
        curNode: startN.id,
        laneOffset: new THREE.Vector3(),
        stuckTimer: 0,
        lastPos: mesh.position.clone()
    });
}
function assignNpcPath(npc) {
    let endId;
    do { endId = Math.floor(Math.random() * nodes.length); } while (endId === npc.curNode);
    const res = dijkstra(npc.curNode, endId);
    if (res.path.length > 1) { npc.path = res.path; npc.idx = 0; }
    npc.stuckTimer = 0;
}
npcs.forEach(assignNpcPath);

// ── FOLLOW / NO-CLIP LOGIC ────────────────────────────────────
const FOLLOW_DIST = 20;   // look this far ahead
const STOP_DIST   = 5.5;  // hard stop gap (≈ car length)
const SLOW_LAT_SQ = (LANE_OFF * 1.0) ** 2;  // lateral window for same-lane detection

function isIntersectionNode(nodeId) {
    return graph[nodeId] && graph[nodeId].length >= 3;
}

function vehicleNearNode(nodeId, vehicles, ignoreVeh = null, radius = ROAD_W * 0.85) {
    const node = nodes[nodeId];
    return vehicles.some(other =>
        other !== ignoreVeh &&
        other.mesh.position.distanceToSquared(new THREE.Vector3(node.x, 0, node.z)) < radius * radius
    );
}



// ── BUS POCKET PULL-IN ────────────────────────────────────────
function updateBusPocketPullIn() {
    if (!pocketTarget) return;
    const dx = pocketTarget.x - specialBus.position.x;
    const dz = pocketTarget.z - specialBus.position.z;
    const d  = Math.sqrt(dx*dx + dz*dz);
    if (d < 0.6) {
        busAtPocket = true;
        stopWaitTimer = 0;
        missionPhase = 'waiting_at_stop'; setMissionText('Duke pritur te stacioni...'); pocketTarget = null; return;
    }
    // Slow down as bus approaches pocket centre
    const spd = Math.min(BUS_SPEED * 0.65, d * 0.10);
    specialBus.position.x += (dx / d) * spd;
    specialBus.position.z += (dz / d) * spd;
    // Smooth arc rotation toward pocket (not snap)
    const targetAngle = Math.atan2(dx, dz);
    let da = targetAngle - specialBus.rotation.y;
    if (da >  Math.PI) da -= Math.PI * 2;
    if (da < -Math.PI) da += Math.PI * 2;
    specialBus.rotation.y += da * 0.12;
}

function updateBusMergeBack() {
    if (currentStopId == null) return;
    const mergeTarget = getStopMergePos(currentStopId);
    const dx = mergeTarget.x - specialBus.position.x;
    const dz = mergeTarget.z - specialBus.position.z;
    const d = Math.sqrt(dx * dx + dz * dz);
    if (d < 0.7) {
        missionPhase = 'riding';
        setMissionText('Bus po lëviz drejt destinacionit...');
        return;
    }
    const spd = Math.min(BUS_SPEED * 0.72, d * 0.12);
    specialBus.position.x += (dx / d) * spd;
    specialBus.position.z += (dz / d) * spd;
    const targetAngle = Math.atan2(dx, dz);
    let da = targetAngle - specialBus.rotation.y;
    if (da >  Math.PI) da -= Math.PI * 2;
    if (da < -Math.PI) da += Math.PI * 2;
    specialBus.rotation.y += da * 0.14;
}

// FOLLOW / NO-CLIP LOGIC
function getFollowSpeed(veh, allVehicles, baseSpeed) {
    const fwd = new THREE.Vector3(Math.sin(veh.mesh.rotation.y), 0, Math.cos(veh.mesh.rotation.y));
    let closest = Infinity;
    let frontVehicleSpeed = baseSpeed;
    for (const other of allVehicles) {
        if (other === veh) continue;
        if (other === busVeh && missionPhase !== 'riding') continue;
        const diff = new THREE.Vector3().subVectors(other.mesh.position, veh.mesh.position);
        const dist = diff.length();
        if (dist < STOP_DIST * 0.7) return 0;
        const dotF = diff.dot(fwd);
        if (dotF < 0.5 || dotF > FOLLOW_DIST) continue;
        const latSq = diff.lengthSq() - dotF * dotF;
        if (latSq < SLOW_LAT_SQ && dotF < closest) {
            closest = dotF;
            frontVehicleSpeed = other.speed ?? baseSpeed * 0.7;
        }
    }
    if (closest <= STOP_DIST)  return 0;
    if (closest < FOLLOW_DIST) {
        const safeDistance = STOP_DIST + 4.5;
        if (closest < safeDistance) return Math.max(0, frontVehicleSpeed - 0.03);
        return Math.min(baseSpeed, Math.max(frontVehicleSpeed, baseSpeed * ((closest - STOP_DIST) / (FOLLOW_DIST - STOP_DIST))));
    }
    return baseSpeed;
}

function constrainVehicleToLane(mesh, fromNode, toNode, laneOffset) {
    const frame = getSegmentFrame(fromNode, toNode);
    const local = new THREE.Vector3().subVectors(mesh.position, frame.center);
    const along = clamp(local.dot(frame.tangent), -frame.len * 0.5 + 1.2, frame.len * 0.5 - 1.2);
    const laneCenter = laneOffset.x * frame.normal.x + laneOffset.z * frame.normal.z;
    const lateral = clamp(local.dot(frame.normal), laneCenter - 1.1, laneCenter + 1.1);

    mesh.position.copy(frame.center)
        .addScaledVector(frame.tangent, along)
        .addScaledVector(frame.normal, lateral);
}

// VEHICLE MOVEMENT
function moveVehicleInLane(veh, speed, useLights, allVehicles) {
    const { mesh, path, laneOffset } = veh;
    if (!path.length || veh.idx >= path.length) return false;
    const prevIdx  = Math.max(0, veh.idx - 1);
    const fromNode = nodes[path[prevIdx]];
    const toNode   = nodes[path[veh.idx]];
    const curOff   = getLaneOffset(fromNode, toNode);
    laneOffset.lerp(curOff, 0.18);

    let effOff = laneOffset.clone();
    const nextIdx = veh.idx + 1;
    if (nextIdx < path.length) {
        const nextOff  = getLaneOffset(toNode, nodes[path[nextIdx]]);
        const rawDist  = Math.sqrt(
            (toNode.x + curOff.x - mesh.position.x) ** 2 +
            (toNode.z + curOff.z - mesh.position.z) ** 2);
        if (rawDist < ROAD_W * 0.85) {
            const t = 1 - rawDist / (ROAD_W * 0.85);
            effOff.lerp(nextOff, t * t * 0.9);
        }
    }

    const effTX = toNode.x + effOff.x, effTZ = toNode.z + effOff.z;
    const dx = effTX - mesh.position.x, dz = effTZ - mesh.position.z;
    const d  = Math.sqrt(dx*dx + dz*dz);
    if (d < 1.2) { veh.idx++; return true; }
    if (useLights && d < ROAD_W * 1.4) {
        if (!vehicleCanProceed(path[prevIdx], path[veh.idx])) return true;
    }
    if (isIntersectionNode(path[veh.idx]) && d < ROAD_W * 1.8) {
        const nextNodeId = path[Math.min(path.length - 1, veh.idx + 1)];
        if (vehicleNearNode(path[veh.idx], allVehicles, veh) || (nextNodeId != null && vehicleNearNode(nextNodeId, allVehicles, veh, ROAD_W * 0.7))) {
            return true;
        }
    }
    const effSpeed = allVehicles ? getFollowSpeed(veh, allVehicles, speed) : speed;
    if (effSpeed > 0) {
        mesh.position.x += (dx / d) * effSpeed;
        mesh.position.z += (dz / d) * effSpeed;
        constrainVehicleToLane(mesh, fromNode, toNode, effOff);
        const targetAngle = Math.atan2(dx, dz);
        let da = targetAngle - mesh.rotation.y;
        if (da >  Math.PI) da -= Math.PI * 2;
        if (da < -Math.PI) da += Math.PI * 2;
        mesh.rotation.y += da * 0.13;
        mesh.traverse(child => {
            if (child.isMesh && child.geometry?.type === 'CylinderGeometry') {
                const rad = child.geometry.parameters?.radiusTop;
                if (rad && rad > 0.3 && rad < 0.8) child.rotation.x += effSpeed / (rad * Math.PI * 2);
            }
        });
    }
    return true;
}

const busVeh = { mesh: specialBus, path: [], idx: 0, speed: BUS_SPEED, laneOffset: new THREE.Vector3() };
const allVehicleList = [...npcs, busVeh];

// AMBIENT PEDESTRIANS
function spawnAmbientPedestrians() {
    ambientPeds.forEach(p => scene.remove(p.mesh)); ambientPeds.length = 0;
    const sidewalkEdge = ROAD_W / 2 + SWW * 0.5;
    for (let i = 0; i < 68; i++) {
        const r = Math.floor(Math.random() * GRID), c = Math.floor(Math.random() * GRID);
        const n = nodes[r * GRID + c];
        const isH = Math.random() < 0.5, side = Math.random() < 0.5 ? 1 : -1;
        const mesh = makePerson(P_COLORS[Math.floor(Math.random() * P_COLORS.length)]);
        let px, pz, dirX = 0, dirZ = 0;
        if (isH) { px = n.x + (Math.random()-0.5)*SPACING; pz = n.z + sidewalkEdge*side; dirX = (Math.random()<0.5?1:-1)*(0.04+Math.random()*0.03); }
        else      { px = n.x + sidewalkEdge*side; pz = n.z + (Math.random()-0.5)*SPACING; dirZ = (Math.random()<0.5?1:-1)*(0.04+Math.random()*0.03); }
        mesh.position.set(px, 0, pz); mesh.rotation.y = Math.atan2(dirX, dirZ); scene.add(mesh);
        ambientPeds.push({ mesh, dirX, dirZ, originX:n.x, originZ:n.z, isH, bounceRange:SPACING*0.45, legSwing:0, legSpeed:3.5+Math.random()*2 });
    }

    [[-40, -184], [48, -92], [140, -12], [-132, 184], [214, 96]].forEach(([px, pz], idx) => {
        const mesh = makePerson(P_COLORS[idx % P_COLORS.length]);
        mesh.position.set(px + (Math.random() - 0.5) * 12, 0, pz + 18 + Math.random() * 10);
        scene.add(mesh);
        ambientPeds.push({
            mesh,
            dirX: 0.05 * (Math.random() > 0.5 ? 1 : -1),
            dirZ: 0,
            originX: px,
            originZ: pz + 22,
            isH: true,
            bounceRange: 16,
            legSwing: Math.random() * Math.PI,
            legSpeed: 4.2
        });
    });
}

function updateAmbientPedestrians(delta) {
    const nsGreen = nsIsGreen();
    ambientPeds.forEach(p => {
        const nearIntersectionX = Math.abs(p.mesh.position.x - p.originX) < ROAD_W * 0.6;
        const nearIntersectionZ = Math.abs(p.mesh.position.z - p.originZ) < ROAD_W * 0.6;
        const pedBlocked = p.isH ? (!nsGreen && nearIntersectionX) : (nsGreen && nearIntersectionZ);
        if (!pedBlocked) {
            p.mesh.position.x += p.dirX; p.mesh.position.z += p.dirZ;
        }
        if (p.isH) {
            if (Math.abs(p.mesh.position.x - p.originX) > p.bounceRange) { p.dirX *= -1; p.mesh.rotation.y = Math.atan2(p.dirX, p.dirZ); }
        } else {
            if (Math.abs(p.mesh.position.z - p.originZ) > p.bounceRange) { p.dirZ *= -1; p.mesh.rotation.y = Math.atan2(p.dirX, p.dirZ); }
        }
        p.legSwing += pedBlocked ? 0 : p.legSpeed * delta;
        p.mesh.position.y = Math.abs(Math.sin(p.legSwing)) * 0.10;
    });
}

// ── BOARDING PEDESTRIANS ──────────────────────────────────────
function spawnBoardingPeople(destNodeId) {
    boardingPeds.forEach(p => scene.remove(p.mesh)); boardingPeds.length = 0; boardedCount = 0;
    const dn = nodes[destNodeId];
    const sidewalkX = dn.x + ROAD_W / 2 + 1.5;
    for (let i = 0; i < BOARD_COUNT; i++) {
        const mesh = makePerson(P_COLORS[i % P_COLORS.length]);
        mesh.position.set(sidewalkX + Math.random()*3+1, 0, dn.z + (i - BOARD_COUNT/2)*3.5);
        scene.add(mesh);
        boardingPeds.push({ mesh, state:'waiting', speed:0.09+Math.random()*0.04, legSwing:0 });
    }
}

function updateBoardingPedestrians(delta) {
    if (missionPhase !== 'boarding') return;
    let allBoarded = true;
    boardingPeds.forEach(p => {
        if (p.state !== 'walking_to_bus') return;
        allBoarded = false;
        const dx = specialBus.position.x - p.mesh.position.x;
        const dz = specialBus.position.z - p.mesh.position.z;
        const d  = Math.sqrt(dx*dx + dz*dz);
        if (d < 3.2) { scene.remove(p.mesh); p.state = 'boarded'; boardedCount++; }
        else {
            p.mesh.position.x += (dx/d) * p.speed;
            p.mesh.position.z += (dz/d) * p.speed;
            p.mesh.rotation.y  = Math.atan2(dx, dz);
            p.legSwing += 6 * delta;
            p.mesh.position.y  = Math.abs(Math.sin(p.legSwing)) * 0.12;
        }
    });
    if (allBoarded && boardedCount >= BOARD_COUNT) {
        missionPhase = 'done';
        setMissionText('Udhëtimi u krye me sukses!');
        setTimeout(showSuccess, 800);
    }
}

function showSuccess() {
    if (journeyDone) return; journeyDone = true;
    document.getElementById('success-km').textContent   = document.getElementById('eta-dist').textContent;
    document.getElementById('success-time').textContent = document.getElementById('eta-time').textContent;
    document.getElementById('success-overlay').style.display = 'flex';
    setMissionText('Udhëtimi u krye!');
}

// ── ROUTE SELECTION ───────────────────────────────────────────
function findRoutes() {
    const sId = parseInt(startSel.value), eId = parseInt(endSel.value);
    if (!routeSelectionValid() || isNaN(sId) || isNaN(eId)) {
        updateRouteControls();
        return;
    }
    journeyDone = false; busFinished = false; busAtPocket = false;
    missionPhase = 'idle'; pocketTarget = null;
    currentStopId = null;
    pendingStopIds = [];
    document.getElementById('success-overlay').style.display = 'none';
    clearRoutes();
    const congestion = getCongestedEdges();
    const fastest = dijkstra(sId, eId, congestion);
    const pen1    = { ...congestion, ...edgePenalties(fastest.path, 3.5) };
    const alt1    = dijkstra(sId, eId, pen1);
    const pen2    = { ...pen1, ...edgePenalties(alt1.path, 3.5) };
    const alt2    = dijkstra(sId, eId, pen2);
    drawRoute(alt2.path,    0x777777, 0.295, 0.10, 1.4, false);
    drawRoute(alt1.path,    0xaaaaaa, 0.297, 0.12, 1.6, false);
    drawRoute(fastest.path, 0x22ff88, 0.299, 0.18, 3.6, true);
    pendingStopIds = fastest.path.filter((id, index) => index > 0 && stopIds.has(id));
    busVeh.path = fastest.path; busVeh.idx = 1; busVeh.laneOffset.set(0,0,0);
    const sNode = nodes[sId];
    if (fastest.path.length >= 2) {
        const initOffset = getLaneOffset(nodes[fastest.path[0]], nodes[fastest.path[1]]);
        specialBus.position.set(sNode.x + initOffset.x, 0, sNode.z + initOffset.z);
        busVeh.laneOffset.copy(initOffset);
        const dn = nodes[fastest.path[1]];
        specialBus.rotation.y = Math.atan2(dn.x - sNode.x, dn.z - sNode.z);
    } else {
        specialBus.position.set(sNode.x, 0, sNode.z);
    }
    if (!freeCameraMode) {
        const initOff = CAM_LOCAL_OFFSET.clone().applyQuaternion(specialBus.quaternion);
        camera.position.copy(specialBus.position.clone().add(initOff));
        camLookCur.copy(specialBus.position.clone().add(new THREE.Vector3(0, 3, 20)));
    }
    updateEtaPanel(fastest, sId, eId);
    addStartPin(nodes[sId]);
    addMapPin(nodes[eId]);
    spawnBoardingPeople(eId);
    pocketTarget = getPocketPos(eId);
    prevBusPos.copy(specialBus.position);

    // ── Cinematic intro: student boards at start, camera follows ──
    if (cinematicPed) { scene.remove(cinematicPed.mesh); cinematicPed = null; }
    const sn = nodes[sId];
    const cpMesh = makeStudentPed(P_COLORS[0]);
    cpMesh.position.set(sn.x + ROAD_W / 2 + 2.8, 0, sn.z - 5.5);
    scene.add(cpMesh);
    const busEntry = new THREE.Vector3(
        specialBus.position.x + 1.7,
        0,
        specialBus.position.z + 4.2
    );
    cinematicPed = { mesh: cpMesh, target: busEntry };
    cinematicTimer = 0;
    missionPhase = 'cinematic';
    setMissionText('Studenti po hipë në autobus...', true);
}

startSel.onchange = () => {
    filterStops(routeSearch?.value || '');
    updateRouteControls();
};
endSel.onchange = () => {
    syncSearchField();
    filterStops(routeSearch?.value || '');
    updateRouteControls();
};
if (routeSearch) {
    routeSearch.addEventListener('input', () => {
        filterStops(routeSearch.value);
        const match = STOPS.find(stop => stop.name.toLowerCase().includes(routeSearch.value.trim().toLowerCase()));
        if (match) {
            endSel.value = `${match.id}`;
            updateRouteControls();
        }
    });
    routeSearch.addEventListener('change', syncSearchField);
}
startRouteBtn.addEventListener('click', findRoutes);
syncSearchField();
updateRouteControls();


spawnAmbientPedestrians();
// Don't auto-start a route — wait for explicit trip launch
setMissionText('Zgjidhni nisjen dhe destinacionin për të filluar udhëtimin...');
// Place bus at NW node, oriented east for idle
specialBus.position.set(nodes[0].x, 0, nodes[0].z);
specialBus.rotation.y = 0;

// ── IDLE CINEMATIC ORBIT CAMERA ───────────────────────────────
let orbitAngle = 0;
const ORBIT_R  = 190, ORBIT_H = 100;

function updateIdleCinematicCamera(delta) {
    orbitAngle += 0.006 * delta;
    const tx = Math.sin(orbitAngle) * ORBIT_R;
    const tz = Math.cos(orbitAngle) * ORBIT_R;
    const ty = ORBIT_H + Math.sin(orbitAngle * 0.35) * 38;
    camera.position.lerp(new THREE.Vector3(tx, ty, tz), 0.028);
    // Pan look-at slowly around city landmarks
    const lookX = Math.sin(orbitAngle * 0.42) * 90;
    const lookZ = Math.cos(orbitAngle * 0.42) * 90;
    camLookCur.lerp(new THREE.Vector3(lookX, 4, lookZ), 0.032);
    camera.lookAt(camLookCur);
}

// ── ANIMATION LOOP ────────────────────────────────────────────
const clock = new THREE.Clock();

function animate() {
    requestAnimationFrame(animate);
    const delta = clock.getDelta();

    updateTrafficLights(delta);

    // ── Cinematic intro ───────────────────────────────────────────
    if (missionPhase === 'cinematic') {
        cinematicTimer += delta;
        if (cinematicPed) {
            const pedPos = cinematicPed.mesh.position;
            const dx = cinematicPed.target.x - pedPos.x;
            const dz = cinematicPed.target.z - pedPos.z;
            const dist = Math.sqrt(dx * dx + dz * dz);
            if (cinematicTimer > 0.9 && dist > 1.2) {
                const spd = 0.075;
                pedPos.x += (dx / dist) * spd;
                pedPos.z += (dz / dist) * spd;
                cinematicPed.mesh.rotation.y = Math.atan2(dx, dz);
                cinematicPed.mesh.position.y = Math.abs(Math.sin(cinematicTimer * 5)) * 0.08;
            }
            if (!freeCameraMode) {
                // Camera: start wide above ped, lerp toward follow position as ped walks
                const t = Math.min(1, Math.max(0, (cinematicTimer - 0.3) / 2.2));
                const wide = pedPos.clone().add(new THREE.Vector3(-10, 14, -18));
                const follow = CAM_LOCAL_OFFSET.clone().applyQuaternion(specialBus.quaternion).add(specialBus.position);
                const target = new THREE.Vector3().lerpVectors(wide, follow, t * t);
                camera.position.lerp(target, 0.055);
                const lookAt = pedPos.clone().add(new THREE.Vector3(0, 1.5, 0));
                camLookCur.lerp(lookAt, 0.08);
                camera.lookAt(camLookCur);
            }
            if (dist < 1.2) {
                scene.remove(cinematicPed.mesh); cinematicPed = null;
                missionPhase = 'riding';
                setMissionText('Bus po lëviz drejt destinacionit...', false);
            }
        } else if (cinematicTimer > 4.5) {
            missionPhase = 'riding';
            setMissionText('Bus po lëviz drejt destinacionit...', false);
        }
    }

    if (missionPhase === 'riding' && pendingStopIds.length > 0) {
        const nextStopId = pendingStopIds[0];
        if (specialBus.position.distanceTo(getStopLanePos(nextStopId)) < 9) {
            currentStopId = pendingStopIds.shift();
            busFinished = currentStopId === parseInt(endSel.value, 10);
            pocketTarget = getPocketPos(currentStopId);
            missionPhase = 'pulling_in';
            setMissionText('Bus po tërhiqet te stacioni...');
        }
    }

    if (!busFinished && missionPhase === 'riding') {
        const moving = moveVehicleInLane(busVeh, BUS_SPEED, false, allVehicleList);
        if (!moving && busVeh.path.length > 0) {
            busFinished = true;
            setMissionText('Bus po tërhiqet te stacioni...');
            missionPhase = 'pulling_in';
        }
    }

    if (missionPhase === 'pulling_in') updateBusPocketPullIn();
    if (missionPhase === 'waiting_at_stop' && !busFinished && stopWaitTimer >= 2.95) {
        missionPhase = 'merging_back';
        setMissionText('Bus po kthehet ne korsi...');
    }
    if (missionPhase === 'waiting_at_stop') {
        stopWaitTimer += delta;
        if (stopWaitTimer >= 3) {
            boardingPeds.forEach(p => { if (p.state === 'waiting') p.state = 'walking_to_bus'; });
            missionPhase = 'boarding'; setMissionText('Duke marrë udhëtarët...');
        }
    }
    if (missionPhase === 'boarding' && !busFinished) {
        missionPhase = 'merging_back';
        setMissionText('Bus po kthehet ne korsi...');
    }
    if (missionPhase === 'boarding')    updateBoardingPedestrians(delta);
    if (missionPhase === 'merging_back') updateBusMergeBack();

    npcs.forEach(npc => {
        const moved = moveVehicleInLane(npc, npc.speed, true, allVehicleList);
        if (!moved || npc.idx >= npc.path.length) {
            if (npc.path.length > 0) npc.curNode = npc.path[npc.path.length - 1];
            assignNpcPath(npc);
        } else {
            // Deadlock breaker — don't count timer when stopped at a valid red light
            const distMoved = npc.mesh.position.distanceTo(npc.lastPos);
            const prevId = npc.path[Math.max(0, npc.idx - 1)];
            const nextId = npc.path[npc.idx];
            const atRed  = !vehicleCanProceed(prevId, nextId);
            if (distMoved < 1.0 && !atRed) {
                npc.stuckTimer += delta;
                if (npc.stuckTimer > 3) {
                    const nearestNode = npc.path[Math.max(0, npc.idx - 1)] ?? npc.curNode;
                    npc.curNode = nearestNode;
                    assignNpcPath(npc);
                    npc.stuckTimer = 0;
                }
            } else {
                if (distMoved >= 1.0) {
                    npc.stuckTimer = 0;
                    npc.lastPos.copy(npc.mesh.position);
                }
            }
        }
    });

    updateAmbientPedestrians(delta);

    // Update university area students
    universityStudents.forEach(s => {
        s.mesh.position.x += s.dirX;
        s.mesh.position.z += s.dirZ;
        if (Math.abs(s.mesh.position.x - s.baseX) > s.range) { s.dirX *= -1; }
        if (Math.abs(s.mesh.position.z - s.baseZ) > s.range) { s.dirZ *= -1; }
        s.mesh.rotation.y = Math.atan2(s.dirX, s.dirZ);
        s.legPhase += 5 * delta;
        s.mesh.position.y = Math.abs(Math.sin(s.legPhase)) * 0.09;
    });

    // Speed tracking for speedometer
    const moved = specialBus.position.distanceTo(prevBusPos);
    currentKmh  = THREE.MathUtils.lerp(currentKmh, moved * SPEED_TO_KMH, 0.18);
    prevBusPos.copy(specialBus.position);
    drawSpeedometer(currentKmh);

    if (freeCameraMode) {
        updateFreeCamera(delta);
    } else if (missionPhase === 'idle') {
        updateIdleCinematicCamera(delta);
    } else if (missionPhase !== 'cinematic') {
        updateFollowCamera();
    }

    if (activeMapPin) {
        const t = clock.elapsedTime;
        activeMapPin.position.y = activeMapPin.userData.baseY + Math.sin(t * 2.8) * 0.5;
        if (activeMapPin.userData.halo) {
            const s = 1 + Math.sin(t * 3.2) * 0.08;
            activeMapPin.userData.halo.scale.setScalar(s);
        }
    }

    renderer.render(scene, camera);
}
animate();

window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
});
