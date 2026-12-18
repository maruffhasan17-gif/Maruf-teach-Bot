import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  Send,
  X,
  Upload,
  UserPlus,
  BookOpen,
  Copy,
  Check,
  ChevronUp,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Sparkles
} from 'lucide-react';

const CAM_STORAGE_KEY = 'tp_boardroom_3d_cam_permanent_v1';
const DEFAULT_CAM = { yaw: 0.42, pitch: 0.56, dist: 8.1 };

function loadSavedCamera() {
  try {
    const raw = localStorage.getItem(CAM_STORAGE_KEY);
    if (raw) {
      const p = JSON.parse(raw);
      if (Number.isFinite(p.yaw) && Number.isFinite(p.pitch)) {
        return {
          yaw: Number(p.yaw),
          pitch: Math.max(0.22, Math.min(1.18, Number(p.pitch))),
          dist: Number.isFinite(p.dist) ? Number(p.dist) : DEFAULT_CAM.dist
        };
      }
    }
  } catch (_) {}
  return { ...DEFAULT_CAM };
}

function savePermanentCamera(cam) {
  try {
    localStorage.setItem(CAM_STORAGE_KEY, JSON.stringify({
      yaw: Number(cam.yaw.toFixed(4)),
      pitch: Number(cam.pitch.toFixed(4)),
      dist: Number(cam.dist.toFixed(4)),
      savedAt: Date.now()
    }));
  } catch (_) {}
}

function createChairMesh(isBoss = false) {
  const chair = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color: isBoss ? 0x3b0764 : 0x1e293b,
    roughness: 0.42,
    metalness: 0.28
  });
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.1, 0.64), mat);
  seat.position.set(0, 0.52, -0.05);
  chair.add(seat);

  const back = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.88, 0.1), mat);
  back.position.set(0, 0.96, -0.35);
  chair.add(back);

  const ped = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.08, 0.5, 12),
    new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.72, roughness: 0.22 })
  );
  ped.position.set(0, 0.26, -0.05);
  chair.add(ped);
  return chair;
}

function createHumanoidBody({ colorHex, accentHex, isBoss = false, isTom = false, faceDataUrl = null }) {
  const body = new THREE.Group();
  const suitMat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.4, metalness: 0.22 });
  const skinMat = new THREE.MeshStandardMaterial({ color: isBoss ? 0xf1c27d : 0xe2e8f0, roughness: 0.45 });
  const accentMat = new THREE.MeshStandardMaterial({ color: accentHex, emissive: accentHex, emissiveIntensity: 0.6, roughness: 0.2 });

  // Torso
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.27, 0.62, 16), suitMat);
  torso.position.set(0, 0.88, 0);
  body.add(torso);

  // Chest tie/emblem
  const tie = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.26, 0.05), accentMat);
  tie.position.set(0, 0.92, 0.24);
  body.add(tie);

  // Legs (for realistic walk-in animation!)
  const legGeo = new THREE.CylinderGeometry(0.085, 0.075, 0.56, 12);
  const leftLegPivot = new THREE.Group();
  leftLegPivot.position.set(-0.12, 0.56, 0);
  const lLeg = new THREE.Mesh(legGeo, suitMat);
  lLeg.position.set(0, -0.28, 0);
  leftLegPivot.add(lLeg);
  body.add(leftLegPivot);

  const rightLegPivot = new THREE.Group();
  rightLegPivot.position.set(0.12, 0.56, 0);
  const rLeg = new THREE.Mesh(legGeo, suitMat);
  rLeg.position.set(0, -0.28, 0);
  rightLegPivot.add(rLeg);
  body.add(rightLegPivot);

  // Articulated Arms
  const armGeo = new THREE.CylinderGeometry(0.072, 0.062, 0.46, 12);
  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(-0.31, 1.12, 0);
  const lUpper = new THREE.Mesh(armGeo, suitMat);
  lUpper.position.set(0, -0.2, 0.1);
  lUpper.rotation.x = -0.55;
  leftArmPivot.add(lUpper);
  const lHand = new THREE.Mesh(new THREE.SphereGeometry(0.068, 12, 12), skinMat);
  lHand.position.set(0, -0.38, 0.24);
  leftArmPivot.add(lHand);
  body.add(leftArmPivot);

  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(0.31, 1.12, 0);
  const rUpper = new THREE.Mesh(armGeo, suitMat);
  rUpper.position.set(0, -0.2, 0.1);
  rUpper.rotation.x = -0.55;
  rightArmPivot.add(rUpper);
  const rHand = new THREE.Mesh(new THREE.SphereGeometry(0.068, 12, 12), skinMat);
  rHand.position.set(0, -0.38, 0.24);
  rightArmPivot.add(rHand);
  body.add(rightArmPivot);

  // Head Pivot (Rotates independently to ALWAYS look directly at Boss Maruf!)
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 1.38, 0);
  const head = new THREE.Mesh(
    new THREE.SphereGeometry(0.22, 24, 24),
    new THREE.MeshStandardMaterial({
      color: isBoss ? 0xf1c27d : (isTom ? 0xf8fafc : 0xe2e8f0),
      roughness: 0.34,
      metalness: isBoss ? 0.05 : 0.24
    })
  );
  headPivot.add(head);

  if (isBoss && faceDataUrl) {
    const texLoader = new THREE.TextureLoader();
    texLoader.load(faceDataUrl, (tex) => {
      tex.colorSpace = THREE.SRGBColorSpace;
      const facePlane = new THREE.Mesh(
        new THREE.CircleGeometry(0.18, 28),
        new THREE.MeshBasicMaterial({ map: tex })
      );
      facePlane.position.set(0, 0.01, 0.216);
      headPivot.add(facePlane);
    });
  } else {
    const visor = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.068, 0.06),
      new THREE.MeshStandardMaterial({ color: accentHex, emissive: accentHex, emissiveIntensity: 0.9, roughness: 0.1 })
    );
    visor.position.set(0, 0.03, 0.19);
    headPivot.add(visor);
  }

  if (isBoss || isTom) {
    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(0.17, 0.022, 10, 28),
      new THREE.MeshStandardMaterial({
        color: isBoss ? 0xf59e0b : 0xa855f7,
        emissive: isBoss ? 0xf59e0b : 0x7c3aed,
        emissiveIntensity: 0.75
      })
    );
    halo.rotation.x = Math.PI / 2;
    halo.position.set(0, 0.26, 0);
    headPivot.add(halo);
  }
  body.add(headPivot);

  return { body, leftLegPivot, rightLegPivot, leftArmPivot, rightArmPivot, headPivot };
}

function createNotepadAndPen(memberId, accentHex) {
  const deskKit = new THREE.Group();

  // Sculpted White Executive Notepad (Clickable via Raycaster!)
  const padMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.3,
    metalness: 0.05,
    emissive: 0x000000,
    emissiveIntensity: 0
  });
  const pad = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.03, 0.34), padMat);
  pad.userData = { notepadMemberId: memberId };
  deskKit.add(pad);

  // Violet header binding strip on top of notepad
  const headerBar = new THREE.Mesh(
    new THREE.BoxGeometry(0.46, 0.034, 0.055),
    new THREE.MeshStandardMaterial({ color: accentHex, emissive: accentHex, emissiveIntensity: 0.45 })
  );
  headerBar.position.set(0, 0.002, -0.145);
  headerBar.userData = { notepadMemberId: memberId };
  deskKit.add(headerBar);

  // Faint ruled writing lines on notepad
  const lineMat = new THREE.MeshBasicMaterial({ color: 0xcbd5e1 });
  for (let i = 0; i < 4; i++) {
    const ln = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.005, 0.012), lineMat);
    ln.position.set(0, 0.016, -0.06 + i * 0.06);
    ln.userData = { notepadMemberId: memberId };
    deskKit.add(ln);
  }

  // Sculpted 3D Pen (Animates smoothly writing across the notepad when Boss gives a task!)
  const penPivot = new THREE.Group();
  penPivot.position.set(0.14, 0.032, 0.02);
  const penBody = new THREE.Mesh(
    new THREE.CylinderGeometry(0.014, 0.014, 0.28, 10),
    new THREE.MeshStandardMaterial({ color: accentHex, metalness: 0.65, roughness: 0.25 })
  );
  penBody.rotation.z = Math.PI / 2;
  penBody.rotation.y = 0.4;
  penBody.userData = { notepadMemberId: memberId };
  penPivot.add(penBody);

  const penTip = new THREE.Mesh(
    new THREE.ConeGeometry(0.014, 0.045, 10),
    new THREE.MeshStandardMaterial({ color: 0x0f172a })
  );
  penTip.position.set(-0.145, 0, -0.06);
  penTip.rotation.z = Math.PI / 2;
  penTip.userData = { notepadMemberId: memberId };
  penPivot.add(penTip);

  deskKit.add(penPivot);

  return { deskKit, padMat, penPivot };
}

export default function Boardroom3DStage({
  members = [],
  tablePrompt = '',
  onSendPrompt,
  onClose,
  sending = false
}) {
  const mountRef = useRef(null);

  // Permanent Camera State (Controlled ONLY via the 4-Button Drone Joystick — NEVER auto-rotates!)
  const camRef = useRef(loadSavedCamera());
  const joyInputRef = useRef({ up: false, down: false, left: false, right: false });

  // Clean Room Start: Only Boss is seated initially! Boss clicks "Invite AI" -> they walk in one by one!
  const [invitedIds, setInvitedIds] = useState([]);
  const invitedMetaRef = useRef({}); // id -> { invitedAt, introUntil }
  const [inviteOpen, setInviteOpen] = useState(false);

  const [promptInput, setPromptInput] = useState('');
  const [bossSpeakingUntil, setBossSpeakingUntil] = useState(0);
  const bossSpeakRef = useRef(0);
  const writingUntilRef = useRef(0);
  const [isWritingPhase, setIsWritingPhase] = useState(false);

  const [bossFaceUrl, setBossFaceUrl] = useState(() => localStorage.getItem('tp_boss_3d_face') || '');
  const [overlayItems, setOverlayItems] = useState([]);
  const [selectedNotepadId, setSelectedNotepadId] = useState(null);
  const [copiedNote, setCopiedNote] = useState(false);

  useEffect(() => { bossSpeakRef.current = bossSpeakingUntil; }, [bossSpeakingUntil]);

  // Full AI Roster available to Invite
  const allRoster = members.length > 0 ? members : [
    { id: 'ai_tom', name: 'Tom', badge: 'ASSISTANT', shortRoleBn: 'বস মারুফের পার্সোনাল অ্যাসিস্ট্যান্ট' },
    { id: 'ai_rex', name: 'Rex VSG', badge: 'VAULT', shortRoleBn: 'মাস্টার ভল্ট ও ৫-লেয়ার সিকিউরিটি গার্ডিয়ান' },
    { id: 'ai_vex', name: 'Vex NCA', badge: '50-RULE', shortRoleBn: '৫০-রুল অডিট ও ডিকোড জাজ' },
    { id: 'ai_kael', name: 'Kael UBG', badge: 'SHIELD', shortRoleBn: 'ইউজার শিল্ড ও স্মুথনেস ইঞ্জিনিয়ার' },
    { id: 'ai_nyx', name: 'Nyx BGA', badge: 'BUY', shortRoleBn: 'ক্রিপ্টো বাই ও সেটেলমেন্ট ইঞ্জিন' },
    { id: 'ai_orin', name: 'Orin SBA', badge: 'DEPOSIT', shortRoleBn: 'ডিপোজিট ও অটো-সুইপ মনিটর' }
  ];

  const rosterRef = useRef(allRoster);
  useEffect(() => { rosterRef.current = allRoster; }, [allRoster]);

  const inviteMember = (memberId) => {
    if (invitedIds.includes(memberId)) return;
    const now = Date.now();
    invitedMetaRef.current[memberId] = {
      invitedAt: now,
      introUntil: now + 8500 // Walks in (~2.2s), sits, introduces cleanly (~6.3s), then bubble disappears cleanly!
    };
    setInvitedIds((prev) => [...prev, memberId]);
  };

  const inviteAllMembers = () => {
    allRoster.slice(0, 7).forEach((m, idx) => {
      if (!invitedIds.includes(m.id)) {
        setTimeout(() => inviteMember(m.id), idx * 550);
      }
    });
    setInviteOpen(false);
  };

  const handleFaceUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      if (dataUrl.startsWith('data:image/')) {
        try { localStorage.setItem('tp_boss_3d_face', dataUrl); } catch (_) {}
        setBossFaceUrl(dataUrl);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSendTask = async () => {
    const txt = promptInput.trim();
    if (!txt || sending) return;
    setPromptInput('');
    const now = Date.now();
    setBossSpeakingUntil(now + 4500);
    // Trigger smooth 3D Pen Writing Animation on every seated AI's notepad!
    writingUntilRef.current = now + 9000;
    setIsWritingPhase(true);
    setTimeout(() => setIsWritingPhase(false), 9200);
    if (typeof onSendPrompt === 'function') {
      await onSendPrompt(txt);
    }
  };

  const setJoy = (dir, active) => {
    joyInputRef.current[dir] = active;
    if (!active) {
      savePermanentCamera(camRef.current);
    }
  };

  // Build & Animate Interactive 3D Boardroom (NO Auto-Rotate, NO Mouse-Drag Spin, Strictly 4-Button Joystick!)
  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    const width = el.clientWidth || window.innerWidth;
    const height = el.clientHeight || window.innerHeight;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x090b1a);
    scene.fog = new THREE.FogExp2(0x090b1a, 0.036);

    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 80);

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;
    el.innerHTML = '';
    el.appendChild(renderer.domElement);

    // Architectural Luxury Lighting
    scene.add(new THREE.AmbientLight(0xe9d5ff, 0.72));
    const keyLight = new THREE.DirectionalLight(0xffffff, 1.38);
    keyLight.position.set(5, 11, 6);
    scene.add(keyLight);

    const purpleRim = new THREE.PointLight(0x8b5cf6, 2.2, 22);
    purpleRim.position.set(-5, 5.5, -4);
    scene.add(purpleRim);

    const tealRim = new THREE.PointLight(0x14b8a6, 1.25, 20);
    tealRim.position.set(5, 4.5, 4);
    scene.add(tealRim);

    // Polished Executive Floor + Violet Ring
    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(16, 64),
      new THREE.MeshStandardMaterial({ color: 0x0d1229, roughness: 0.34, metalness: 0.42 })
    );
    floor.rotation.x = -Math.PI / 2;
    scene.add(floor);

    const floorRing = new THREE.Mesh(
      new THREE.RingGeometry(4.75, 4.86, 64),
      new THREE.MeshBasicMaterial({ color: 0x7c3aed, transparent: true, opacity: 0.4, side: THREE.DoubleSide })
    );
    floorRing.rotation.x = -Math.PI / 2;
    floorRing.position.y = 0.01;
    scene.add(floorRing);

    // Subtle Glowing Entrance Door Archway at Back (where invited AIs walk in from!)
    const doorArch = new THREE.Mesh(
      new THREE.BoxGeometry(1.7, 2.6, 0.12),
      new THREE.MeshStandardMaterial({ color: 0x1e1b4b, emissive: 0x6d28d9, emissiveIntensity: 0.35 })
    );
    doorArch.position.set(0, 1.3, -7.8);
    scene.add(doorArch);

    // Glossy Oval Executive Conference Table
    const tableTop = new THREE.Mesh(
      new THREE.CylinderGeometry(2.6, 2.6, 0.14, 52),
      new THREE.MeshStandardMaterial({ color: 0x151c3a, roughness: 0.18, metalness: 0.55 })
    );
    tableTop.scale.set(1.24, 1, 0.86);
    tableTop.position.set(0, 0.92, 0);
    scene.add(tableTop);

    const tableTrim = new THREE.Mesh(
      new THREE.TorusGeometry(2.61, 0.032, 12, 64),
      new THREE.MeshStandardMaterial({ color: 0x8b5cf6, emissive: 0x7c3aed, emissiveIntensity: 0.72 })
    );
    tableTrim.rotation.x = Math.PI / 2;
    tableTrim.scale.set(1.24, 0.86, 1);
    tableTrim.position.set(0, 0.94, 0);
    scene.add(tableTrim);

    const tableBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.95, 1.25, 0.88, 32),
      new THREE.MeshStandardMaterial({ color: 0x0b1024, roughness: 0.5, metalness: 0.4 })
    );
    tableBase.position.set(0, 0.44, 0);
    scene.add(tableBase);

    const holoDisc = new THREE.Mesh(
      new THREE.CylinderGeometry(0.58, 0.58, 0.03, 36),
      new THREE.MeshStandardMaterial({ color: 0x7c3aed, emissive: 0x8b5cf6, emissiveIntensity: 0.85, transparent: true, opacity: 0.85 })
    );
    holoDisc.position.set(0, 1.01, 0);
    scene.add(holoDisc);

    // 1. Boss Maruf Permanently Seated at Head of Table (z = +2.92)
    const BOSS_POS = new THREE.Vector3(0, 0, 2.92);
    const BOSS_HEAD_POS = new THREE.Vector3(0, 1.4, 2.92);

    const bossChair = createChairMesh(true);
    bossChair.position.copy(BOSS_POS);
    bossChair.lookAt(0, 0, 0);
    scene.add(bossChair);

    const bossBody = createHumanoidBody({
      colorHex: 0x1e1b4b,
      accentHex: 0xf59e0b,
      isBoss: true,
      faceDataUrl: bossFaceUrl || null
    });
    bossBody.body.position.copy(BOSS_POS);
    bossBody.body.lookAt(0, 0, 0);
    scene.add(bossBody.body);

    // Pre-place 7 Empty Executive Chairs around the conference table (waiting for Boss to invite!)
    const totalSlots = 7;
    const seatCoords = [];
    for (let idx = 0; idx < totalSlots; idx++) {
      const angle = Math.PI + ((idx - (totalSlots - 1) / 2) * (Math.PI * 1.28 / (totalSlots - 1)));
      const sx = Math.sin(angle) * 3.65;
      const sz = Math.cos(angle) * 2.75;
      // Corresponding table edge coordinate directly in front of this chair for the 3D Notepad & Pen!
      const nx = Math.sin(angle) * 2.45;
      const nz = Math.cos(angle) * 1.78;
      seatCoords.push({ seatPos: new THREE.Vector3(sx, 0, sz), notePos: new THREE.Vector3(nx, 1.005, nz) });

      const ch = createChairMesh(false);
      ch.position.set(sx, 0, sz);
      ch.lookAt(0, 0, 0);
      scene.add(ch);
    }

    // Spawn Invited AI Characters (Walk-in from Entrance Door -> Sit Down -> Look at Boss + 3D Notepad & Pen!)
    const palette = [0x8b5cf6, 0x06b6d4, 0x10b981, 0xf43f5e, 0x6366f1, 0xec4899, 0xf59e0b];
    const clickableMeshes = [];
    const activeActors = [];

    invitedIds.slice(0, totalSlots).forEach((mid, idx) => {
      const m = rosterRef.current.find((x) => x.id === mid) || { id: mid, name: mid, badge: 'AI', shortRoleBn: 'TrustPay AI' };
      const slot = seatCoords[idx];
      const isTom = m.id === 'ai_tom';
      const accentHex = isTom ? 0xa855f7 : palette[idx % palette.length];

      const actor = createHumanoidBody({
        colorHex: isTom ? 0x312e81 : 0x1e293b,
        accentHex,
        isTom
      });
      const doorStart = new THREE.Vector3(0, 0, -7.2);
      actor.body.position.copy(doorStart);
      scene.add(actor.body);

      // 3D Notepad + 3D Pen placed directly on table in front of this AI's chair!
      const kit = createNotepadAndPen(m.id, accentHex);
      kit.deskKit.position.copy(slot.notePos);
      kit.deskKit.lookAt(slot.seatPos.x, slot.notePos.y, slot.seatPos.z);
      kit.deskKit.visible = false; // Appears neatly as soon as the AI sits down!
      scene.add(kit.deskKit);
      kit.deskKit.traverse((obj) => {
        if (obj.isMesh && obj.userData?.notepadMemberId) clickableMeshes.push(obj);
      });

      activeActors.push({
        id: m.id,
        name: m.name,
        badge: isTom ? 'ASSISTANT' : (m.badge || 'AI'),
        introText: `আসসালামু আলাইকুম বস! আমি ${m.name} — ${m.shortRoleBn || m.title || 'TrustPay Specialist'}। আমি রেডি!`,
        doorStart,
        seatPos: slot.seatPos,
        notePos: slot.notePos,
        accentHex,
        ...actor,
        ...kit
      });
    });

    // Raycaster ONLY for clicking directly on a 3D Notepad on the table! (NO camera drag!)
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    const onCanvasClick = (e) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(clickableMeshes, false);
      if (hits.length > 0) {
        const mid = hits[0].object?.userData?.notepadMemberId;
        if (mid) setSelectedNotepadId(mid);
      }
    };
    renderer.domElement.addEventListener('click', onCanvasClick);

    const onResize = () => {
      if (!el) return;
      const w = el.clientWidth || window.innerWidth;
      const h = el.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    // Smooth FPS-Locked Loop (30 FPS PC / 60 FPS Phone)
    const isMobile = window.innerWidth < 900;
    const FRAME_MS = isMobile ? (1000 / 60) : (1000 / 30);
    let lastDraw = 0;
    let frameTick = 0;
    let rafId = 0;

    const animate = (now) => {
      rafId = requestAnimationFrame(animate);
      if (now - lastDraw < FRAME_MS) return;
      const dt = Math.min(0.05, (now - lastDraw) / 1000 || 0.033);
      lastDraw = now;
      const t = now * 0.001;
      const wallNow = Date.now();

      holoDisc.rotation.y = t * 0.5;

      // STRICT 4-BUTTON DRONE JOYSTICK CAMERA CONTROL (ZERO AUTO-ROTATE!)
      const j = joyInputRef.current;
      let moved = false;
      if (j.left)  { camRef.current.yaw -= 1.15 * dt; moved = true; }
      if (j.right) { camRef.current.yaw += 1.15 * dt; moved = true; }
      if (j.up)    { camRef.current.pitch = Math.min(1.18, camRef.current.pitch + 0.85 * dt); moved = true; }
      if (j.down)  { camRef.current.pitch = Math.max(0.22, camRef.current.pitch - 0.85 * dt); moved = true; }
      if (moved) {
        savePermanentCamera(camRef.current);
      }

      const { yaw, pitch, dist } = camRef.current;
      const horiz = Math.cos(pitch) * dist;
      const camX = Math.sin(yaw) * horiz;
      const camY = 1.2 + Math.sin(pitch) * dist;
      const camZ = Math.cos(yaw) * horiz;
      camera.position.set(camX, camY, camZ);
      camera.lookAt(0, 1.0, 0.25);

      // Boss Maruf Gesture Animation when giving a task
      const bossTalking = wallNow < bossSpeakRef.current;
      if (bossTalking) {
        bossBody.leftArmPivot.rotation.x = -0.35 + Math.sin(t * 7) * 0.4;
        bossBody.rightArmPivot.rotation.x = -0.35 + Math.cos(t * 7) * 0.4;
        bossBody.headPivot.rotation.y = Math.sin(t * 3) * 0.14;
      } else {
        bossBody.leftArmPivot.rotation.x = Math.sin(t * 1.2) * 0.04;
        bossBody.rightArmPivot.rotation.x = Math.cos(t * 1.2) * 0.04;
        bossBody.headPivot.rotation.y = Math.sin(t * 0.6) * 0.06;
      }

      // Animate Each Invited AI: Smooth Walk-In -> Sit Down -> Look At Boss -> Write With 3D Pen on Notepad!
      const isWritingNow = wallNow < writingUntilRef.current;
      activeActors.forEach((a, idx) => {
        const meta = invitedMetaRef.current[a.id] || { invitedAt: wallNow - 5000, introUntil: 0 };
        const elapsedSec = Math.max(0, (wallNow - meta.invitedAt) / 1000);
        const walkDuration = 2.2;

        if (elapsedSec < walkDuration) {
          // WALKING IN FROM ENTRANCE DOOR TO CHAIR!
          const p = elapsedSec / walkDuration;
          const ease = 1 - Math.pow(1 - p, 3);
          a.body.position.lerpVectors(a.doorStart, a.seatPos, ease);
          a.body.position.y = Math.abs(Math.sin(t * 9 + idx)) * 0.08;
          a.body.lookAt(a.seatPos.x, 0, a.seatPos.z);
          a.leftLegPivot.rotation.x = Math.sin(t * 9 + idx) * 0.55;
          a.rightLegPivot.rotation.x = -Math.sin(t * 9 + idx) * 0.55;
          a.leftArmPivot.rotation.x = -Math.sin(t * 9 + idx) * 0.4;
          a.rightArmPivot.rotation.x = Math.sin(t * 9 + idx) * 0.4;
          a.deskKit.visible = false;
        } else {
          // SEATED IN CHAIR — LOOKING DIRECTLY AT BOSS MARUF!
          a.body.position.copy(a.seatPos);
          a.body.position.y = 0;
          a.body.lookAt(0, 0, 0);
          a.leftLegPivot.rotation.x = -1.25; // Seated knee bend!
          a.rightLegPivot.rotation.x = -1.25;
          a.deskKit.visible = true;

          // Turn head directly toward Boss Maruf!
          a.headPivot.lookAt(BOSS_HEAD_POS);

          if (isWritingNow) {
            // WRITING ON 3D NOTEPAD WITH 3D PEN!
            a.headPivot.rotation.x += 0.28; // Glance down attentively at notepad while writing
            a.rightArmPivot.rotation.x = -0.85 + Math.sin(t * 11 + idx) * 0.14;
            a.rightArmPivot.rotation.z = -0.15 + Math.cos(t * 8 + idx) * 0.12;
            a.leftArmPivot.rotation.x = -0.45;
            // Pen glides fluidly back-and-forth across the 3D notepad!
            a.penPivot.position.x = Math.sin(t * 7.5 + idx) * 0.13;
            a.penPivot.position.z = -0.05 + ((Math.sin(t * 2.1 + idx) + 1) * 0.07);
            a.penPivot.position.y = 0.085 + Math.abs(Math.sin(t * 14 + idx)) * 0.02;
            a.penPivot.rotation.z = -0.45 + Math.sin(t * 9 + idx) * 0.18;
            a.padMat.emissive.setHex(a.accentHex);
            a.padMat.emissiveIntensity = 0.22 + Math.sin(t * 6) * 0.1;
          } else {
            // Calm attentive seated posture watching Boss Maruf
            a.rightArmPivot.rotation.x = -0.15 + Math.sin(t * 1.4 + idx) * 0.04;
            a.rightArmPivot.rotation.z = 0;
            a.leftArmPivot.rotation.x = -0.15 + Math.cos(t * 1.4 + idx) * 0.04;
            a.penPivot.position.set(0.14, 0.032, 0.02);
            a.penPivot.rotation.set(0, 0, 0);
            a.padMat.emissive.setHex(0x000000);
            a.padMat.emissiveIntensity = 0;
          }
        }
      });

      renderer.render(scene, camera);

      // Update projected minimal tags + clickable notepad badges + temporary intro bubbles ONLY!
      frameTick++;
      if (frameTick % 3 === 0) {
        const w = el.clientWidth || window.innerWidth;
        const h = el.clientHeight || window.innerHeight;
        const items = [];

        // Boss Nameplate
        const bp = new THREE.Vector3(0, 2.02, 2.92).project(camera);
        if (bp.z < 1) {
          items.push({
            id: 'boss_maruf',
            type: 'boss',
            name: 'Boss Maruf',
            badge: 'OWNER',
            x: Math.round((bp.x * 0.5 + 0.5) * w),
            y: Math.round((-bp.y * 0.5 + 0.5) * h)
          });
        }

        for (const a of activeActors) {
          const meta = invitedMetaRef.current[a.id] || { invitedAt: 0, introUntil: 0 };
          const seated = (wallNow - meta.invitedAt) >= 2200;
          const showIntro = seated && wallNow < meta.introUntil;

          const hp = new THREE.Vector3(a.body.position.x, a.body.position.y + 1.98, a.body.position.z).project(camera);
          if (hp.z < 1) {
            items.push({
              id: a.id,
              type: 'ai',
              name: a.name,
              badge: a.badge,
              introText: showIntro ? a.introText : '',
              x: Math.round((hp.x * 0.5 + 0.5) * w),
              y: Math.round((-hp.y * 0.5 + 0.5) * h)
            });
          }

          if (seated) {
            const np = new THREE.Vector3(a.notePos.x, a.notePos.y + 0.16, a.notePos.z).project(camera);
            if (np.z < 1) {
              items.push({
                id: 'pad_' + a.id,
                memberId: a.id,
                name: a.name,
                type: 'notepad',
                writing: isWritingNow,
                x: Math.round((np.x * 0.5 + 0.5) * w),
                y: Math.round((-np.y * 0.5 + 0.5) * h)
              });
            }
          }
        }
        setOverlayItems(items);
      }
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      renderer.domElement.removeEventListener('click', onCanvasClick);
      window.removeEventListener('resize', onResize);
      savePermanentCamera(camRef.current);
      renderer.dispose();
    };
  }, [invitedIds, bossFaceUrl]);

  const activeNotepadMember = allRoster.find((m) => m.id === selectedNotepadId) || null;
  const notepadItems = Array.isArray(activeNotepadMember?.workspace?.items) ? activeNotepadMember.workspace.items : [];
  const latestReplyText = activeNotepadMember?.latestReply?.text || '';

  return (
    <div className="fixed inset-0 z-[90] bg-[#090b1a] text-white flex flex-col overflow-hidden select-none">
      {/* 3D WebGL Canvas */}
      <div ref={mountRef} className="absolute inset-0 w-full h-full" />

      {/* Clean Projected Nameplates, Temporary Intro Bubbles & Clickable 3D Notepad Pins */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        {overlayItems.map((it) => {
          if (it.type === 'notepad') {
            return (
              <button
                key={it.id}
                type="button"
                onClick={() => setSelectedNotepadId(it.memberId)}
                style={{ left: `${it.x}px`, top: `${it.y}px`, transform: 'translate(-50%, -50%)' }}
                className={`pointer-events-auto absolute px-2 py-0.5 rounded-full text-[9.5px] font-black border shadow-lg cursor-pointer transition-transform hover:scale-110 inline-flex items-center gap-1 ${
                  it.writing
                    ? 'bg-violet-600 text-white border-violet-300 animate-pulse'
                    : 'bg-white/90 text-slate-900 border-violet-300 hover:bg-violet-50'
                }`}
                title={`Click to open ${it.name}'s Live Notepad`}
              >
                <BookOpen size={10} /> {it.writing ? 'Writing...' : 'Notepad'}
              </button>
            );
          }

          return (
            <div
              key={it.id}
              style={{ left: `${it.x}px`, top: `${it.y}px`, transform: 'translate(-50%, -100%)' }}
              className="absolute flex flex-col items-center max-w-[210px]"
            >
              {it.introText ? (
                <div className="mb-1.5 px-3 py-1.5 rounded-2xl bg-slate-950/88 backdrop-blur-md border border-violet-400/55 text-[11px] leading-snug text-slate-100 shadow-2xl">
                  {it.introText}
                </div>
              ) : null}
              <div className={`px-2.5 py-0.5 rounded-full text-[10px] font-black shadow-lg border whitespace-nowrap ${
                it.type === 'boss'
                  ? 'bg-amber-400 text-slate-950 border-amber-300'
                  : 'bg-slate-950/85 text-white border-violet-500/45'
              }`}>
                {it.name} · <span className="opacity-75">{it.badge}</span>
              </div>
            </div>
          );
        })}
      </div>

      {/* TOP HUD (ABOVE ALL APP HEADERS WITH z-[90]) */}
      <div className="relative z-10 p-4 sm:p-5 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
        <div className="pointer-events-auto flex items-center gap-2.5 px-4 py-2 rounded-full bg-slate-950/80 backdrop-blur-xl border border-violet-500/35">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
          <span className="text-xs font-black tracking-wide">LIVE 3D BOARDROOM</span>
          <span className="text-[11px] font-bold text-violet-300">· {invitedIds.length} Seated</span>
        </div>

        <div className="pointer-events-auto flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setInviteOpen(true)}
            className="px-4 py-2 rounded-full text-xs font-black bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white shadow-lg shadow-violet-600/35 inline-flex items-center gap-1.5 cursor-pointer active:scale-95"
          >
            <UserPlus size={14} /> Invite AI
          </button>

          <label className="px-3.5 py-2 rounded-full text-xs font-extrabold border border-amber-400/40 bg-amber-500/15 text-amber-300 cursor-pointer inline-flex items-center gap-1.5">
            <Upload size={13} /> My Face
            <input type="file" accept="image/*" className="hidden" onChange={handleFaceUpload} />
          </label>

          <button
            type="button"
            onClick={() => { savePermanentCamera(camRef.current); onClose(); }}
            className="w-9 h-9 rounded-full bg-rose-600 hover:bg-rose-500 text-white flex items-center justify-center cursor-pointer"
            title="Exit Live 3D (Camera Angle Auto-Saved)"
          >
            <X size={16} />
          </button>
        </div>
      </div>

      {/* 4-BUTTON DRONE CAMERA JOYSTICK (EXCLUSIVE CAMERA CONTROL — PERMANENTLY SAVED!) */}
      <div className="fixed right-5 bottom-24 z-20 flex flex-col items-center gap-1.5 pointer-events-auto">
        <div className="px-2.5 py-0.5 rounded-full bg-slate-950/80 border border-violet-500/35 text-[9.5px] font-black text-violet-300 tracking-wider">
          DRONE CAM (SAVED)
        </div>
        <div className="p-2.5 rounded-3xl bg-slate-950/82 backdrop-blur-xl border border-violet-500/35 shadow-2xl grid grid-cols-3 grid-rows-3 gap-1.5 w-[132px] h-[132px]">
          <div />
          <button
            type="button"
            onMouseDown={() => setJoy('up', true)}
            onMouseUp={() => setJoy('up', false)}
            onMouseLeave={() => setJoy('up', false)}
            onTouchStart={() => setJoy('up', true)}
            onTouchEnd={() => setJoy('up', false)}
            className="rounded-xl bg-white/10 hover:bg-violet-600 active:bg-violet-500 text-white flex items-center justify-center cursor-pointer"
            title="Camera Up"
          >
            <ChevronUp size={18} />
          </button>
          <div />

          <button
            type="button"
            onMouseDown={() => setJoy('left', true)}
            onMouseUp={() => setJoy('left', false)}
            onMouseLeave={() => setJoy('left', false)}
            onTouchStart={() => setJoy('left', true)}
            onTouchEnd={() => setJoy('left', false)}
            className="rounded-xl bg-white/10 hover:bg-violet-600 active:bg-violet-500 text-white flex items-center justify-center cursor-pointer"
            title="Orbit Left"
          >
            <ChevronLeft size={18} />
          </button>
          <div className="rounded-full bg-violet-600/30 border border-violet-400/50 flex items-center justify-center">
            <span className="w-2.5 h-2.5 rounded-full bg-violet-400" />
          </div>
          <button
            type="button"
            onMouseDown={() => setJoy('right', true)}
            onMouseUp={() => setJoy('right', false)}
            onMouseLeave={() => setJoy('right', false)}
            onTouchStart={() => setJoy('right', true)}
            onTouchEnd={() => setJoy('right', false)}
            className="rounded-xl bg-white/10 hover:bg-violet-600 active:bg-violet-500 text-white flex items-center justify-center cursor-pointer"
            title="Orbit Right"
          >
            <ChevronRight size={18} />
          </button>

          <div />
          <button
            type="button"
            onMouseDown={() => setJoy('down', true)}
            onMouseUp={() => setJoy('down', false)}
            onMouseLeave={() => setJoy('down', false)}
            onTouchStart={() => setJoy('down', true)}
            onTouchEnd={() => setJoy('down', false)}
            className="rounded-xl bg-white/10 hover:bg-violet-600 active:bg-violet-500 text-white flex items-center justify-center cursor-pointer"
            title="Camera Down"
          >
            <ChevronDown size={18} />
          </button>
          <div />
        </div>
      </div>

      {/* BOTTOM FLOATING BOSS COMMAND BAR */}
      <div className="relative z-10 mt-auto p-4 sm:p-5 flex justify-center pointer-events-none">
        <div className="pointer-events-auto w-full max-w-2xl p-2 rounded-full bg-slate-950/88 backdrop-blur-xl border border-violet-500/40 flex items-center gap-2 shadow-2xl">
          <input
            type="text"
            value={promptInput}
            onChange={(e) => setPromptInput(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') handleSendTask(); }}
            placeholder={invitedIds.length === 0 ? 'আগে উপরে "Invite AI" দিয়ে AI-দের ডাকুন...' : 'কাজ দিন — সবাই কলম দিয়ে নোটপ্যাডে লিখবে, নোটপ্যাডে ক্লিক করলেই দেখতে পাবেন...'}
            className="flex-1 bg-transparent px-4 py-2 text-sm text-white placeholder:text-slate-400 outline-none"
          />
          <button
            type="button"
            onClick={handleSendTask}
            disabled={sending || !promptInput.trim()}
            className="px-5 py-2.5 rounded-full bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white text-xs font-black inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Send size={14} /> {isWritingPhase ? 'Writing...' : 'Assign'}
          </button>
        </div>
      </div>

      {/* INVITE AI MODAL (WALK-IN ONE BY ONE OR ALL) */}
      {inviteOpen && (
        <div className="fixed inset-0 z-30 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4" onClick={() => setInviteOpen(false)}>
          <div className="w-full max-w-md rounded-[28px] bg-[#111022] border border-violet-500/35 p-5 space-y-4 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-black text-white flex items-center gap-2">
                  <Sparkles size={16} className="text-violet-400" /> Invite AI to Boardroom
                </h3>
                <p className="text-[11px] text-slate-400 mt-0.5">ইনভাইট করলেই হেঁটে এসে চেয়ারে বসে নিজের পরিচয় দেবে!</p>
              </div>
              <button onClick={() => setInviteOpen(false)} className="p-1.5 rounded-full bg-white/10 text-white cursor-pointer"><X size={15} /></button>
            </div>

            <button
              type="button"
              onClick={inviteAllMembers}
              className="w-full py-2.5 rounded-full bg-gradient-to-r from-emerald-500 to-teal-500 text-white text-xs font-black cursor-pointer"
            >
              Invite All AIs One by One
            </button>

            <div className="space-y-2 max-h-72 overflow-y-auto custom-scrollbar pr-1">
              {allRoster.slice(0, 7).map((m) => {
                const alreadyIn = invitedIds.includes(m.id);
                return (
                  <div key={m.id} className="p-3 rounded-2xl bg-white/[0.04] border border-white/10 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs font-black text-white truncate">{m.name} <span className="text-violet-400 text-[10px]">· {m.badge || 'AI'}</span></div>
                      <div className="text-[11px] text-slate-400 truncate">{m.shortRoleBn || m.title || 'TrustPay Specialist'}</div>
                    </div>
                    <button
                      type="button"
                      disabled={alreadyIn}
                      onClick={() => inviteMember(m.id)}
                      className={`px-3.5 py-1.5 rounded-full text-[11px] font-black shrink-0 cursor-pointer ${
                        alreadyIn ? 'bg-emerald-500/20 text-emerald-300 cursor-default' : 'bg-violet-600 hover:bg-violet-500 text-white'
                      }`}
                    >
                      {alreadyIn ? 'Seated ✓' : 'Invite'}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* LIVE 3D NOTEPAD PREVIEW DRAWER (OPENS ONLY WHEN BOSS CLICKS AN AI'S NOTEPAD!) */}
      {activeNotepadMember && (
        <div className="fixed inset-0 z-30 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4" onClick={() => setSelectedNotepadId(null)}>
          <div className="w-full max-w-lg rounded-[28px] bg-white text-slate-900 border border-violet-200 p-6 space-y-4 shadow-2xl max-h-[82vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b border-violet-100 pb-3">
              <div>
                <span className="text-[10px] font-black uppercase tracking-wider text-violet-600">Live 3D Notepad Preview</span>
                <h3 className="text-lg font-black text-[#1E1B4B]">{activeNotepadMember.name} · Notepad</h3>
              </div>
              <button onClick={() => setSelectedNotepadId(null)} className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center cursor-pointer"><X size={16} /></button>
            </div>

            {latestReplyText ? (
              <div className="p-4 rounded-2xl bg-[#F6F4FF] border border-violet-200/80 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-black text-violet-700">Latest Written Note</span>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(latestReplyText).catch(() => {});
                      setCopiedNote(true);
                      setTimeout(() => setCopiedNote(false), 1500);
                    }}
                    className="px-2.5 py-1 rounded-full bg-violet-600 text-white text-[10px] font-black inline-flex items-center gap-1 cursor-pointer"
                  >
                    {copiedNote ? <Check size={11} /> : <Copy size={11} />} {copiedNote ? 'Copied' : 'Copy'}
                  </button>
                </div>
                <p className="text-xs leading-relaxed text-slate-800 whitespace-pre-wrap">{latestReplyText}</p>
              </div>
            ) : (
              <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200 text-center text-xs text-slate-500">
                নিচের বক্সে কোনো কাজ বা প্রশ্ন দিন — {activeNotepadMember.name} সাথে সাথে কলম দিয়ে এই নোটপ্যাডে লিখবে!
              </div>
            )}

            {notepadItems.length > 0 && (
              <div className="space-y-2">
                <div className="text-[11px] font-black uppercase text-slate-500">Saved Decodes ({notepadItems.length})</div>
                {notepadItems.slice(0, 6).map((item, idx) => (
                  <div key={idx} className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs font-mono break-all">
                    {item.code || item.deadcode || item.nc || JSON.stringify(item)}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
