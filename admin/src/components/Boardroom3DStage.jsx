import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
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
  Sparkles,
  Maximize2,
  Minimize2,
  Hand,
  VolumeX,
  Volume2,
  ThumbsUp,
  UserMinus,
  Armchair,
  MessageSquare,
  Users,
  Layers,
  ShieldCheck,
  PanelLeftClose,
  PanelRightClose
} from 'lucide-react';
import { TRUSTPAY_BLUEPRINT_NODES, TRUSTPAY_BLUEPRINT_FLOWS } from '../data/trustpayBlueprintData';

const CAM_STORAGE_KEY = 'tp_boardroom_3d_cam_permanent_v1';
const DEFAULT_CAM = { yaw: 0.34, pitch: 0.56, dist: 7.4 };

function loadSavedCamera() {
  try {
    const raw = localStorage.getItem(CAM_STORAGE_KEY);
    if (raw) {
      const p = JSON.parse(raw);
      if (Number.isFinite(p.yaw) && Number.isFinite(p.pitch)) {
        return {
          yaw: Number(p.yaw),
          pitch: Math.max(0.24, Math.min(1.22, Number(p.pitch))),
          dist: Number.isFinite(p.dist) ? Math.max(3.6, Math.min(11.5, Number(p.dist))) : DEFAULT_CAM.dist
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
  const leatherMat = new THREE.MeshStandardMaterial({
    color: isBoss ? 0x3b0764 : 0x1a2238,
    roughness: 0.45,
    metalness: 0.18
  });
  const metalMat = new THREE.MeshStandardMaterial({
    color: isBoss ? 0xd97706 : 0x64748b,
    metalness: 0.72,
    roughness: 0.24
  });

  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.1, 0.58), leatherMat);
  seat.position.set(0, 0.5, -0.04);
  chair.add(seat);

  const back = new THREE.Mesh(new THREE.BoxGeometry(0.6, isBoss ? 0.96 : 0.82, 0.09), leatherMat);
  back.position.set(0, isBoss ? 0.98 : 0.91, -0.32);
  chair.add(back);

  // Subtle executive armrests
  const armGeo = new THREE.BoxGeometry(0.06, 0.05, 0.42);
  const lArm = new THREE.Mesh(armGeo, metalMat);
  lArm.position.set(-0.31, 0.68, -0.05);
  chair.add(lArm);
  const rArm = new THREE.Mesh(armGeo, metalMat);
  rArm.position.set(0.31, 0.68, -0.05);
  chair.add(rArm);

  const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.48, 10), metalMat);
  ped.position.set(0, 0.24, -0.04);
  chair.add(ped);

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.3, 0.04, 12), metalMat);
  base.position.set(0, 0.02, -0.04);
  chair.add(base);
  return chair;
}

function createHumanoidBody({ colorHex, accentHex, isBoss = false, isTom = false, faceDataUrl = null }) {
  const body = new THREE.Group();
  const suitMat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.42, metalness: 0.22 });
  const skinMat = new THREE.MeshStandardMaterial({ color: isBoss ? 0xf1c27d : 0xe2e8f0, roughness: 0.46 });
  const accentMat = new THREE.MeshStandardMaterial({ color: accentHex, emissive: accentHex, emissiveIntensity: 0.55, roughness: 0.22 });

  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.25, 0.58, 12), suitMat);
  torso.position.set(0, 0.86, 0);
  body.add(torso);

  const tie = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.24, 0.04), accentMat);
  tie.position.set(0, 0.89, 0.22);
  body.add(tie);

  const legGeo = new THREE.CylinderGeometry(0.08, 0.07, 0.52, 8);
  const leftLegPivot = new THREE.Group();
  leftLegPivot.position.set(-0.11, 0.54, 0);
  const lLeg = new THREE.Mesh(legGeo, suitMat);
  lLeg.position.set(0, -0.26, 0);
  leftLegPivot.add(lLeg);
  body.add(leftLegPivot);

  const rightLegPivot = new THREE.Group();
  rightLegPivot.position.set(0.11, 0.54, 0);
  const rLeg = new THREE.Mesh(legGeo, suitMat);
  rLeg.position.set(0, -0.26, 0);
  rightLegPivot.add(rLeg);
  body.add(rightLegPivot);

  const armGeo = new THREE.CylinderGeometry(0.068, 0.058, 0.44, 8);
  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(-0.29, 1.09, 0);
  const lUpper = new THREE.Mesh(armGeo, suitMat);
  lUpper.position.set(0, -0.19, 0.09);
  lUpper.rotation.x = -0.52;
  leftArmPivot.add(lUpper);
  const lHand = new THREE.Mesh(new THREE.SphereGeometry(0.062, 8, 8), skinMat);
  lHand.position.set(0, -0.37, 0.21);
  leftArmPivot.add(lHand);
  body.add(leftArmPivot);

  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(0.29, 1.09, 0);
  const rUpper = new THREE.Mesh(armGeo, suitMat);
  rUpper.position.set(0, -0.19, 0.09);
  rUpper.rotation.x = -0.52;
  rightArmPivot.add(rUpper);
  const rHand = new THREE.Mesh(new THREE.SphereGeometry(0.062, 8, 8), skinMat);
  rHand.position.set(0, -0.37, 0.21);
  rightArmPivot.add(rHand);
  body.add(rightArmPivot);

  const headPivot = new THREE.Group();
  headPivot.position.set(0, 1.33, 0);

  const headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.21, 14, 14), skinMat);
  headPivot.add(headMesh);

  if (isBoss && faceDataUrl) {
    const tex = new THREE.TextureLoader().load(faceDataUrl);
    tex.colorSpace = THREE.SRGBColorSpace;
    const facePlate = new THREE.Mesh(
      new THREE.CircleGeometry(0.18, 16),
      new THREE.MeshBasicMaterial({ map: tex })
    );
    facePlate.position.set(0, 0.01, 0.205);
    headPivot.add(facePlate);
  } else {
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.075, 0.08), accentMat);
    visor.position.set(0, 0.02, 0.175);
    headPivot.add(visor);
  }

  if (isBoss || isTom) {
    const crown = new THREE.Mesh(
      new THREE.TorusGeometry(0.18, 0.022, 8, 20),
      new THREE.MeshStandardMaterial({
        color: isBoss ? 0xfbbf24 : 0xa855f7,
        emissive: isBoss ? 0xf59e0b : 0x7c3aed,
        emissiveIntensity: 0.78
      })
    );
    crown.rotation.x = Math.PI / 2;
    crown.position.set(0, 0.26, 0);
    headPivot.add(crown);
  }

  body.add(headPivot);
  return { body, headPivot, leftArmPivot, rightArmPivot, leftLegPivot, rightLegPivot };
}

function createNotepadAndPen(memberId, accentHex) {
  const deskKit = new THREE.Group();
  const padMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35, metalness: 0.05 });
  const pad = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.022, 0.24), padMat);
  pad.position.set(0, 0.012, 0);
  pad.userData = { notepadMemberId: memberId };
  deskKit.add(pad);

  const headerBar = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.024, 0.04),
    new THREE.MeshStandardMaterial({ color: accentHex, emissive: accentHex, emissiveIntensity: 0.45 })
  );
  headerBar.position.set(0, 0.013, -0.098);
  headerBar.userData = { notepadMemberId: memberId };
  deskKit.add(headerBar);

  const penPivot = new THREE.Group();
  penPivot.position.set(0.12, 0.032, 0.02);
  const penBody = new THREE.Mesh(
    new THREE.CylinderGeometry(0.012, 0.012, 0.2, 8),
    new THREE.MeshStandardMaterial({ color: accentHex, emissive: accentHex, emissiveIntensity: 0.42 })
  );
  penBody.rotation.z = Math.PI / 2;
  penPivot.add(penBody);
  deskKit.add(penPivot);

  return { deskKit, padMat, penPivot };
}

// BUILD MINI 3D ARCHITECTURAL HOUSE / SERVER BUILDING ON TOP OF THE BOARDROOM TABLE!
function createTabletopBuilding(node) {
  const grp = new THREE.Group();
  const [bx, bz] = node.pos;
  grp.position.set(bx, 1.005, bz);

  const mainMat = new THREE.MeshStandardMaterial({
    color: node.colorHex,
    emissive: node.colorHex,
    emissiveIntensity: 0.35,
    roughness: 0.25,
    metalness: 0.45
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    emissive: node.colorHex,
    emissiveIntensity: 0.6,
    transparent: true,
    opacity: 0.85
  });
  const baseMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.4,
    metalness: 0.6
  });

  // Glowing pedestal pad
  const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.27, 0.03, 14), baseMat);
  pad.position.y = 0.015;
  pad.userData = { blueprintNodeId: node.id };
  grp.add(pad);

  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.25, 0.012, 6, 18),
    new THREE.MeshBasicMaterial({ color: node.colorHex })
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.032;
  grp.add(ring);

  let spinner = null;

  if (node.buildingType === 'house') {
    // TrustPay User House (walls + pitched emerald glass roof!)
    const walls = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.22, 0.24), mainMat);
    walls.position.y = 0.14;
    walls.userData = { blueprintNodeId: node.id };
    grp.add(walls);

    const roof = new THREE.Mesh(new THREE.ConeGeometry(0.23, 0.16, 4), glassMat);
    roof.rotation.y = Math.PI / 4;
    roof.position.y = 0.33;
    roof.userData = { blueprintNodeId: node.id };
    grp.add(roof);
  } else if (node.buildingType === 'prism') {
    // Server 2 Filter-1 & Filter-2 Gatehouse (floating rotating security crystal!)
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), glassMat);
    core.position.y = 0.24;
    core.userData = { blueprintNodeId: node.id };
    grp.add(core);
    spinner = core;

    const scanRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.22, 0.014, 6, 18),
      new THREE.MeshBasicMaterial({ color: 0x22d3ee })
    );
    scanRing.rotation.x = Math.PI / 2;
    scanRing.position.y = 0.22;
    grp.add(scanRing);
  } else if (node.buildingType === 'tower') {
    // Server 1 Core Engine (3-tier server skyscraper)
    const t1 = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.24), mainMat);
    t1.position.y = 0.1;
    t1.userData = { blueprintNodeId: node.id };
    grp.add(t1);
    const t2 = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.16, 0.19), glassMat);
    t2.position.y = 0.25;
    t2.userData = { blueprintNodeId: node.id };
    grp.add(t2);
    const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.06, 0.14, 8), mainMat);
    spire.position.y = 0.39;
    grp.add(spire);
  } else if (node.buildingType === 'dome') {
    // Master Blockchain Vault (Golden Treasury Dome + Orbiting USD ring!)
    const baseCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.21, 0.14, 12), mainMat);
    baseCyl.position.y = 0.1;
    baseCyl.userData = { blueprintNodeId: node.id };
    grp.add(baseCyl);

    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 10, 0, Math.PI * 2, 0, Math.PI / 2), glassMat);
    dome.position.y = 0.17;
    dome.userData = { blueprintNodeId: node.id };
    grp.add(dome);

    const orbit = new THREE.Mesh(
      new THREE.TorusGeometry(0.24, 0.013, 6, 18),
      new THREE.MeshBasicMaterial({ color: 0xfbbf24 })
    );
    orbit.rotation.x = Math.PI / 2.6;
    orbit.position.y = 0.24;
    grp.add(orbit);
    spinner = orbit;
  } else if (node.buildingType === 'fortress') {
    // Server 3 Headless Vault (Armored Fortress + Concentric 5-Layer Barrier Ring!)
    const fort = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.19, 0.26, 6), mainMat);
    fort.position.y = 0.16;
    fort.userData = { blueprintNodeId: node.id };
    grp.add(fort);

    const shieldRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.24, 0.016, 6, 20),
      new THREE.MeshBasicMaterial({ color: 0xf43f5e })
    );
    shieldRing.rotation.x = Math.PI / 2;
    shieldRing.position.y = 0.2;
    grp.add(shieldRing);
    spinner = shieldRing;
  } else {
    // Boss Desktop & Mobile Apps Monolith
    const screen = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.2, 0.05), glassMat);
    screen.position.y = 0.18;
    screen.userData = { blueprintNodeId: node.id };
    grp.add(screen);
    const phone = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.14, 0.03), mainMat);
    phone.position.set(0.17, 0.12, 0.04);
    phone.userData = { blueprintNodeId: node.id };
    grp.add(phone);
  }

  return { group: grp, spinner };
}

export default function Boardroom3DStage({
  members = [],
  onSendPrompt,
  onClose,
  sending = false
}) {
  const rootRef = useRef(null);
  const mountRef = useRef(null);

  const camRef = useRef(loadSavedCamera());
  const savedBeforeBlueprintRef = useRef(null);
  const [blueprintZoom, setBlueprintZoom] = useState(false);
  const blueprintZoomRef = useRef(false);

  const joyInputRef = useRef({ up: false, down: false, left: false, right: false });
  const [isBrowserFs, setIsBrowserFs] = useState(false);

  // Seat Map: Array of { id, seatIdx }
  const [seatedList, setSeatedList] = useState([]);
  const seatedRef = useRef([]);
  useEffect(() => { seatedRef.current = seatedList; }, [seatedList]);

  // Intro Speech Map (triggers React update ONLY when intro starts/ends — never per frame!)
  const [introMap, setIntroMap] = useState({});
  const animMetaRef = useRef({});
  const [kickingIds, setKickingIds] = useState([]);

  // Raise Hand Queue, Accepted Head Speaker (#1 Auto-Pops Up!), Live Comments, Muted, Whisper, Clapping!
  const [raisedQueue, setRaisedQueue] = useState([]);
  const raisedIdsRef = useRef(new Set());
  useEffect(() => { raisedIdsRef.current = new Set(raisedQueue.map(x => x.id)); }, [raisedQueue]);

  const [acceptedSpeaker, setAcceptedSpeaker] = useState(null); // { id, name, text, autoFirst }
  const [liveComments, setLiveComments] = useState([]);
  const [mutedIds, setMutedIds] = useState([]);
  const mutedRef = useRef(new Set());
  useEffect(() => { mutedRef.current = new Set(mutedIds); }, [mutedIds]);

  const [whisperIds, setWhisperIds] = useState([]);
  const whisperRef = useRef(new Set());
  useEffect(() => { whisperRef.current = new Set(whisperIds); }, [whisperIds]);

  const clappingStateRef = useRef({ praisedId: null, until: 0 });
  const [clappingPraisedId, setClappingPraisedId] = useState(null);
  const [praiseBanner, setPraiseBanner] = useState('');

  // Slide-in Minimize Drawers (Left & Right panels tuck cleanly into screen edges!)
  const [leftMinimized, setLeftMinimized] = useState(false);
  const [rightMinimized, setRightMinimized] = useState(false);
  const [showBlueprintPins, setShowBlueprintPins] = useState(true);
  const [selectedBlueprintId, setSelectedBlueprintId] = useState(null);

  const [inviteOpen, setInviteOpen] = useState(false);
  const [promptInput, setPromptInput] = useState('');
  const bossSpeakRef = useRef(0);
  const writingUntilRef = useRef(0);
  const [isWritingPhase, setIsWritingPhase] = useState(false);

  const [bossFaceUrl, setBossFaceUrl] = useState(() => localStorage.getItem('tp_boss_3d_face') || '');
  const [selectedNotepadId, setSelectedNotepadId] = useState(null);
  const [copiedNote, setCopiedNote] = useState(false);

  // DIRECT DOM REFS FOR ZERO-LAG 3D PROJECTION (ZERO setState PER FRAME!)
  const bossTagRef = useRef(null);
  const aiTagRefs = useRef({});
  const padTagRefs = useRef({});
  const bpTagRefs = useRef({});

  const allRoster = members.length > 0 ? members : [
    { id: 'ai_tom', name: 'Tom', badge: 'ASSISTANT', shortRoleBn: 'বস মারুফের পার্সোনাল অ্যাসিস্ট্যান্ট' },
    { id: 'ai_rex', name: 'Rex VSG', badge: 'VAULT', shortRoleBn: 'মাস্টার ভল্ট ও ৫-লেয়ার সিকিউরিটি গার্ডিয়ান' },
    { id: 'ai_vex', name: 'Vex NCA', badge: '50-RULE', shortRoleBn: '৫০-রুল অডিট ও ডিকোড জাজ' },
    { id: 'ai_kael', name: 'Kael UBG', badge: 'SHIELD', shortRoleBn: 'ইউজার শিল্ড ও স্মুথনেস ইঞ্জিনিয়ার' },
    { id: 'ai_nyx', name: 'Nyx BGA', badge: 'BUY', shortRoleBn: 'ক্রিপ্টো বাই ও সেটেলমেন্ট ইঞ্জিন' },
    { id: 'ai_zane', name: 'Zane BSG', badge: 'FILTER', shortRoleBn: 'ফিল্টার-১ ও ২ স্পিড গার্ডিয়ান' },
    { id: 'ai_orin', name: 'Orin SBA', badge: 'DEPOSIT', shortRoleBn: 'ডিপোজিট, সার্ভার-৩ ও অটো-সুইপ মনিটর' }
  ];
  const rosterRef = useRef(allRoster);
  useEffect(() => { rosterRef.current = allRoster; }, [allRoster]);

  // Toggle Real OS Fullscreen
  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await (rootRef.current || document.documentElement).requestFullscreen();
        setIsBrowserFs(true);
      } else {
        await document.exitFullscreen();
        setIsBrowserFs(false);
      }
    } catch (_) {}
  };

  useEffect(() => {
    const onFs = () => setIsBrowserFs(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  // Toggle Tabletop 3D Blueprint Close-Up View (preserves Boss's permanent Drone Cam!)
  const toggleBlueprintZoom = () => {
    setBlueprintZoom((prev) => {
      const next = !prev;
      blueprintZoomRef.current = next;
      if (next) {
        savedBeforeBlueprintRef.current = { ...camRef.current };
        camRef.current = { yaw: 0.16, pitch: 0.92, dist: 4.15 };
      } else if (savedBeforeBlueprintRef.current) {
        camRef.current = { ...savedBeforeBlueprintRef.current };
      }
      return next;
    });
  };

  // Invite an AI -> walks in -> sits side-by-side -> brief intro card!
  const inviteMember = (memberId) => {
    if (seatedRef.current.some(s => s.id === memberId)) return;
    const usedSeats = new Set(seatedRef.current.map(s => s.seatIdx));
    let freeSeat = -1;
    for (let i = 0; i < 7; i++) {
      if (!usedSeats.has(i)) { freeSeat = i; break; }
    }
    if (freeSeat === -1) return;
    const now = Date.now();
    const m = rosterRef.current.find(x => x.id === memberId);
    animMetaRef.current[memberId] = {
      mode: 'walk_in',
      startedAt: now,
      fromPos: new THREE.Vector3(0, 0, -6.2)
    };
    setSeatedList(prev => [...prev, { id: memberId, seatIdx: freeSeat }]);

    // Show brief intro card once seated (auto-clears after 5.5s)
    const introMsg = `আসসালামু আলাইকুম বস! আমি ${m?.name || memberId} — ${m?.shortRoleBn || m?.title || 'TrustPay Specialist'}।`;
    setTimeout(() => {
      setIntroMap(prev => ({ ...prev, [memberId]: introMsg }));
      setTimeout(() => {
        setIntroMap(prev => {
          const copy = { ...prev };
          delete copy[memberId];
          return copy;
        });
      }, 5200);
    }, 1700);
  };

  const inviteAllMembers = () => {
    allRoster.slice(0, 7).forEach((m, i) => {
      if (!seatedRef.current.some(s => s.id === m.id)) {
        setTimeout(() => inviteMember(m.id), i * 380);
      }
    });
    setInviteOpen(false);
  };

  // Move AI to any empty chair (1–7) smoothly in 3D!
  const moveAiToChair = (memberId, targetSeatIdx) => {
    if (seatedRef.current.some(s => s.seatIdx === targetSeatIdx)) return;
    const cur = animMetaRef.current[memberId];
    const curPos = cur?.currentPos ? cur.currentPos.clone() : new THREE.Vector3(0, 0, -2.8);
    animMetaRef.current[memberId] = {
      ...(cur || {}),
      mode: 'move_seat',
      startedAt: Date.now(),
      fromPos: curPos
    };
    setSeatedList(prev => prev.map(s => (s.id === memberId ? { ...s, seatIdx: targetSeatIdx } : s)));
  };

  // Kick AI -> stands up & walks out exit door!
  const kickAi = (memberId) => {
    const cur = animMetaRef.current[memberId];
    animMetaRef.current[memberId] = {
      ...(cur || {}),
      mode: 'walk_out',
      startedAt: Date.now(),
      fromPos: cur?.currentPos ? cur.currentPos.clone() : new THREE.Vector3(0, 0, -2)
    };
    setKickingIds(prev => [...prev, memberId]);
    setRaisedQueue(prev => prev.filter(r => r.id !== memberId));
    setWhisperIds(prev => prev.filter(w => w !== memberId));
    if (acceptedSpeaker?.id === memberId) setAcceptedSpeaker(null);
    setTimeout(() => {
      setSeatedList(prev => prev.filter(s => s.id !== memberId));
      setKickingIds(prev => prev.filter(k => k !== memberId));
    }, 1750);
  };

  // Mute / Unmute
  const toggleMuteAi = (memberId) => {
    setMutedIds(prev => {
      const next = prev.includes(memberId) ? prev.filter(x => x !== memberId) : [...prev, memberId];
      if (next.includes(memberId)) {
        setRaisedQueue(q => q.filter(r => r.id !== memberId));
        if (acceptedSpeaker?.id === memberId) setAcceptedSpeaker(null);
      }
      return next;
    });
  };

  // Praise ("সাব্বাস / Like") -> ALL OTHER SEATED AIs CLAP IN 3D!
  const praiseAi = (memberId) => {
    const m = allRoster.find(x => x.id === memberId);
    clappingStateRef.current = { praisedId: memberId, until: Date.now() + 5200 };
    setClappingPraisedId(memberId);
    setPraiseBanner(`👏 সাব্বাস ${m?.name || memberId}! সবাই হাততালি দিচ্ছে!`);
    setTimeout(() => {
      setClappingPraisedId(null);
      setPraiseBanner('');
    }, 5200);
  };

  // Whisper Huddle (2–3 AIs lean heads together & whisper!)
  const triggerWhisperHuddle = () => {
    if (whisperIds.length > 0) { setWhisperIds([]); return; }
    const active = seatedRef.current.filter(s => !mutedRef.current.has(s.id));
    if (active.length < 2) return;
    const sorted = [...active].sort((a, b) => a.seatIdx - b.seatIdx);
    const group = sorted.slice(0, Math.min(3, sorted.length)).map(x => x.id);
    setWhisperIds(group);
    setLiveComments(prev => [
      { id: 'wh_' + Date.now(), name: 'Boardroom', text: `🤫 ${group.map(id => allRoster.find(x => x.id === id)?.name || id).join(', ')} কানে কানে ডিসিশন নিচ্ছে...`, isSystem: true },
      ...prev
    ].slice(0, 40));
    setTimeout(() => setWhisperIds([]), 7000);
  };

  // Accept Raise Hand -> switches head card to this AI
  const acceptRaiseHand = (entry) => {
    setAcceptedSpeaker({ id: entry.id, name: entry.name, text: entry.text, autoFirst: false });
    setRaisedQueue(prev => prev.filter(r => r.id !== entry.id));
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

  // Boss Speaks -> FIRST RESPONDER AUTO-POPS UP ABOVE HEAD! (#2..#7 queue in Raise Hand!)
  const handleSendTask = async () => {
    const txt = promptInput.trim();
    if (!txt || sending) return;
    setPromptInput('');
    const now = Date.now();
    bossSpeakRef.current = now + 3500;
    writingUntilRef.current = now + 5200;
    setIsWritingPhase(true);
    setAcceptedSpeaker(null);
    setRaisedQueue([]);
    setWhisperIds([]);

    setLiveComments(prev => [
      { id: 'b_' + now, name: 'Boss Maruf', text: txt, isBoss: true },
      ...prev
    ].slice(0, 40));

    if (typeof onSendPrompt === 'function') {
      onSendPrompt(txt).catch(() => {});
    }

    const active = seatedRef.current.filter(s => !mutedRef.current.has(s.id));
    setTimeout(() => setIsWritingPhase(false), 5300);

    active.forEach((s, idx) => {
      setTimeout(() => {
        const m = rosterRef.current.find(x => x.id === s.id);
        const replyTxt = m?.latestReply?.text || `বস, "${txt.slice(0, 52)}" নিয়ে আমার ব্লুপ্রিন্ট ও নোটপ্যাড রেডি — নির্দেশ দিন!`;
        setLiveComments(prev => [
          { id: `c_${Date.now()}_${idx}`, name: m?.name || s.id, badge: m?.badge || 'AI', text: replyTxt, isFirst: idx === 0 },
          ...prev
        ].slice(0, 40));

        if (idx === 0) {
          // #1 FASTEST RESPONDER AUTOMATICALLY POPS UP ABOVE HEAD (ZERO MANUAL CLICK NEEDED!)
          setAcceptedSpeaker({
            id: s.id,
            name: m?.name || s.id,
            text: replyTxt,
            autoFirst: true
          });
        } else {
          // #2..#7 Raise Hands in 3D & Queue in Left Panel until Boss clicks Accept!
          setRaisedQueue(prev => {
            if (prev.some(r => r.id === s.id)) return prev;
            return [...prev, { id: s.id, name: m?.name || s.id, badge: m?.badge || 'AI', text: replyTxt, ts: Date.now() }];
          });
        }
      }, 1250 + idx * 720);
    });
  };

  const setJoy = (dir, active) => {
    if (active && blueprintZoomRef.current) {
      blueprintZoomRef.current = false;
      setBlueprintZoom(false);
    }
    joyInputRef.current[dir] = active;
    if (!active) savePermanentCamera(camRef.current);
  };

  // ULTRA-SMOOTH ZERO-LAG 3D WEBGL ENGINE (30 FPS PC / 60 FPS MOBILE, DIRECT DOM TRANSFORM PROJECTION!)
  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    const width = el.clientWidth || window.innerWidth;
    const height = el.clientHeight || window.innerHeight;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0b0f22);
    scene.fog = new THREE.FogExp2(0x0b0f22, 0.026);

    const camera = new THREE.PerspectiveCamera(44, width / height, 0.1, 60);
    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setSize(width, height);
    // Cap pixel ratio at 1.15 -> eliminates 70% GPU lag while staying razor-sharp!
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.15));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.24;
    el.innerHTML = '';
    el.appendChild(renderer.domElement);

    // Lightweight Realistic Executive Lighting (3 lights total — super fast on integrated GPU!)
    scene.add(new THREE.HemisphereLight(0xd8b4fe, 0x0f172a, 0.92));
    const keyLight = new THREE.DirectionalLight(0xfff7ed, 1.35);
    keyLight.position.set(4, 10, 5);
    scene.add(keyLight);

    const holoGlow = new THREE.PointLight(0x8b5cf6, 1.7, 14);
    holoGlow.position.set(0, 2.3, 0);
    scene.add(holoGlow);

    // REALISTIC EXECUTIVE BOARDROOM ARCHITECTURE
    // 1. Polished Slate Marble Floor + Subtle Carpet Ring
    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(14, 36),
      new THREE.MeshStandardMaterial({ color: 0x0f152c, roughness: 0.32, metalness: 0.35 })
    );
    floor.rotation.x = -Math.PI / 2;
    scene.add(floor);

    const carpet = new THREE.Mesh(
      new THREE.CircleGeometry(4.45, 36),
      new THREE.MeshStandardMaterial({ color: 0x161d3a, roughness: 0.72, metalness: 0.08 })
    );
    carpet.rotation.x = -Math.PI / 2;
    carpet.position.y = 0.008;
    scene.add(carpet);

    const floorAccentRing = new THREE.Mesh(
      new THREE.RingGeometry(4.42, 4.5, 40),
      new THREE.MeshBasicMaterial({ color: 0x7c3aed, transparent: true, opacity: 0.45, side: THREE.DoubleSide })
    );
    floorAccentRing.rotation.x = -Math.PI / 2;
    floorAccentRing.position.y = 0.012;
    scene.add(floorAccentRing);

    // 2. Curved Architectural Boardroom Wall + Illuminated Vertical Pillars
    const roomWall = new THREE.Mesh(
      new THREE.CylinderGeometry(8.6, 8.6, 4.8, 32, 1, true),
      new THREE.MeshStandardMaterial({ color: 0x11172e, roughness: 0.65, metalness: 0.18, side: THREE.BackSide })
    );
    roomWall.position.y = 2.4;
    scene.add(roomWall);

    const pillarMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.35 });
    const stripMat = new THREE.MeshBasicMaterial({ color: 0x7c3aed });
    for (let p = 0; p < 8; p++) {
      const a = (p / 8) * Math.PI * 2;
      const px = Math.sin(a) * 8.3;
      const pz = Math.cos(a) * 8.3;
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.28, 4.6, 0.28), pillarMat);
      pillar.position.set(px, 2.3, pz);
      pillar.lookAt(0, 2.3, 0);
      scene.add(pillar);

      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.04, 3.8, 0.04), stripMat);
      strip.position.set(Math.sin(a) * 8.12, 2.3, Math.cos(a) * 8.12);
      scene.add(strip);
    }

    // Recessed Executive Ceiling Ring Light
    const ceilingRing = new THREE.Mesh(
      new THREE.TorusGeometry(3.3, 0.055, 8, 36),
      new THREE.MeshBasicMaterial({ color: 0xc4b5fd })
    );
    ceilingRing.rotation.x = Math.PI / 2;
    ceilingRing.position.y = 4.35;
    scene.add(ceilingRing);

    // Architectural Entrance Doorway (Back)
    const doorFrame = new THREE.Mesh(
      new THREE.BoxGeometry(1.65, 2.55, 0.14),
      new THREE.MeshStandardMaterial({ color: 0x1e1b4b, emissive: 0x6d28d9, emissiveIntensity: 0.38 })
    );
    doorFrame.position.set(0, 1.28, -6.9);
    scene.add(doorFrame);

    // 3. SLEEK EXECUTIVE CONFERENCE TABLE (TIGHTER PROPORTIONS FOR SIDE-BY-SIDE CHAIRS!)
    const tableTop = new THREE.Mesh(
      new THREE.CylinderGeometry(2.38, 2.38, 0.12, 36),
      new THREE.MeshStandardMaterial({ color: 0x171d36, roughness: 0.22, metalness: 0.48 })
    );
    tableTop.scale.set(1.16, 1, 0.92);
    tableTop.position.set(0, 0.92, 0);
    scene.add(tableTop);

    const tableTrim = new THREE.Mesh(
      new THREE.TorusGeometry(2.39, 0.028, 8, 42),
      new THREE.MeshStandardMaterial({ color: 0x8b5cf6, emissive: 0x7c3aed, emissiveIntensity: 0.72 })
    );
    tableTrim.rotation.x = Math.PI / 2;
    tableTrim.scale.set(1.16, 0.92, 1);
    tableTrim.position.set(0, 0.94, 0);
    scene.add(tableTrim);

    const tableBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.88, 1.12, 0.88, 20),
      new THREE.MeshStandardMaterial({ color: 0x0d1226, roughness: 0.48, metalness: 0.42 })
    );
    tableBase.position.set(0, 0.44, 0);
    scene.add(tableBase);

    // 4. LIVE 3D TRUSTPAY SYSTEM BLUEPRINT HOLOGRAM RIGHT ON TOP OF THE TABLE!!
    const holoGridPad = new THREE.Mesh(
      new THREE.CylinderGeometry(1.48, 1.52, 0.02, 28),
      new THREE.MeshStandardMaterial({
        color: 0x0b1228,
        emissive: 0x312e81,
        emissiveIntensity: 0.45,
        roughness: 0.25,
        metalness: 0.55
      })
    );
    holoGridPad.scale.set(1.1, 1, 0.84);
    holoGridPad.position.set(0, 0.992, 0.06);
    scene.add(holoGridPad);

    const holoBorder = new THREE.Mesh(
      new THREE.TorusGeometry(1.5, 0.014, 6, 36),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.72 })
    );
    holoBorder.rotation.x = Math.PI / 2;
    holoBorder.scale.set(1.1, 0.84, 1);
    holoBorder.position.set(0, 1.005, 0.06);
    scene.add(holoBorder);

    // 4B. BOSS MARUF'S 3+1 SPHERICAL FOOTBALL BARRIER FORTRESS + DISTANT WIDE LAYER-0 OBSERVATION HALO!
    // 3 Closed Concentric Geodesic Football Spheres (Strongest Shell #1 ALWAYS on the outside!)
    const footballCenter = new THREE.Vector3(0.46, 1.24, -0.02);
    const footballShell1 = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.96, 1),
      new THREE.MeshBasicMaterial({ color: 0xf59e0b, wireframe: true, transparent: true, opacity: 0.34 })
    );
    footballShell1.position.copy(footballCenter);
    scene.add(footballShell1);

    const footballShell2 = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.76, 1),
      new THREE.MeshBasicMaterial({ color: 0x22d3ee, wireframe: true, transparent: true, opacity: 0.30 })
    );
    footballShell2.position.copy(footballCenter);
    scene.add(footballShell2);

    const footballShell3 = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.56, 1),
      new THREE.MeshBasicMaterial({ color: 0x10b981, wireframe: true, transparent: true, opacity: 0.36 })
    );
    footballShell3.position.copy(footballCenter);
    scene.add(footballShell3);

    // LAYER 0 — DISTANT WIDE-PERIMETER LIGHT OBSERVATION HALO (Detached FAR OUTSIDE the 3 Football Shells!)
    const distantHaloRing = new THREE.Mesh(
      new THREE.TorusGeometry(2.06, 0.014, 6, 48),
      new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.42 })
    );
    distantHaloRing.rotation.x = Math.PI / 2;
    distantHaloRing.scale.set(1.14, 0.88, 1);
    distantHaloRing.position.set(0, 1.32, 0.04);
    scene.add(distantHaloRing);

    const distantHaloDome = new THREE.Mesh(
      new THREE.IcosahedronGeometry(2.06, 1),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, wireframe: true, transparent: true, opacity: 0.08 })
    );
    distantHaloDome.scale.set(1.14, 0.52, 0.88);
    distantHaloDome.position.set(0, 1.32, 0.04);
    scene.add(distantHaloDome);

    // 2 Lightweight AI Observer Drones orbiting the Distant Wide Layer-0 Halo classifying Legit vs Hacker traffic!
    const observerDroneGeo = new THREE.OctahedronGeometry(0.055, 0);
    const observerDrone1 = new THREE.Mesh(observerDroneGeo, new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
    const observerDrone2 = new THREE.Mesh(observerDroneGeo, new THREE.MeshBasicMaterial({ color: 0xfbbf24 }));
    scene.add(observerDrone1);
    scene.add(observerDrone2);

    const clickableMeshes = [];
    const nodePosMap = {};
    const buildingSpinners = [];

    TRUSTPAY_BLUEPRINT_NODES.forEach((node) => {
      nodePosMap[node.id] = new THREE.Vector3(node.pos[0], 1.18, node.pos[1]);
      const built = createTabletopBuilding(node);
      scene.add(built.group);
      if (built.spinner) buildingSpinners.push(built.spinner);
      built.group.traverse((obj) => {
        if (obj.isMesh && obj.userData?.blueprintNodeId) clickableMeshes.push(obj);
      });
    });

    // Build Pre-Computed 3D Curved Flight Arcs + Live Animated Data Packets!
    const packetActors = [];
    const packetGeo = new THREE.SphereGeometry(0.038, 8, 8);
    TRUSTPAY_BLUEPRINT_FLOWS.forEach((flow, fIdx) => {
      const p0 = nodePosMap[flow.from];
      const p2 = nodePosMap[flow.to];
      if (!p0 || !p2) return;
      const mid = p0.clone().add(p2).multiplyScalar(0.5);
      mid.y += flow.arcH;
      const curve = new THREE.QuadraticBezierCurve3(p0, mid, p2);
      const pts = curve.getPoints(18);
      const lineGeo = new THREE.BufferGeometry().setFromPoints(pts);
      const lineMat = new THREE.LineBasicMaterial({ color: flow.colorHex, transparent: true, opacity: 0.48 });
      scene.add(new THREE.Line(lineGeo, lineMat));

      // 2 live glowing flying packets per route (API / Accepted / USD / Admin)
      for (let k = 0; k < 2; k++) {
        const orb = new THREE.Mesh(
          packetGeo,
          new THREE.MeshBasicMaterial({ color: flow.colorHex })
        );
        scene.add(orb);
        packetActors.push({
          mesh: orb,
          curve,
          speed: flow.speed,
          offset: (fIdx * 0.17 + k * 0.5) % 1
        });
      }
    });

    // 5. BOSS MARUF THRONE (SNUGGER TO TABLE!)
    const BOSS_POS = new THREE.Vector3(0, 0, 2.52);
    const BOSS_HEAD_POS = new THREE.Vector3(0, 1.38, 2.52);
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

    // 6. 7 EXECUTIVE CHAIRS — CLOSER SIDE-BY-SIDE ("pasha-pashi") WITH ZERO AWKWARD GAP!
    const totalSlots = 7;
    const seatCoords = [];
    for (let idx = 0; idx < totalSlots; idx++) {
      // Spread evenly across a tight executive arc wrapping snugly next to Boss!
      const angle = Math.PI + ((idx - (totalSlots - 1) / 2) * (Math.PI * 1.48 / (totalSlots - 1)));
      const sx = Math.sin(angle) * 3.04;
      const sz = Math.cos(angle) * 2.42;
      const nx = Math.sin(angle) * 2.18;
      const nz = Math.cos(angle) * 1.72;
      seatCoords.push({ seatPos: new THREE.Vector3(sx, 0, sz), notePos: new THREE.Vector3(nx, 0.995, nz) });

      const ch = createChairMesh(false);
      ch.position.set(sx, 0, sz);
      ch.lookAt(0, 0, 0);
      scene.add(ch);
    }

    const palette = [0x8b5cf6, 0x06b6d4, 0x10b981, 0xf43f5e, 0x6366f1, 0xec4899, 0xf59e0b];
    const activeActors = [];

    seatedList.forEach(({ id: mid, seatIdx }) => {
      const m = rosterRef.current.find(x => x.id === mid) || { id: mid, name: mid, badge: 'AI' };
      const slot = seatCoords[seatIdx] || seatCoords[0];
      const isTom = m.id === 'ai_tom';
      const accentHex = isTom ? 0xa855f7 : palette[seatIdx % palette.length];

      const actor = createHumanoidBody({
        colorHex: isTom ? 0x312e81 : 0x1e293b,
        accentHex,
        isTom
      });
      const meta = animMetaRef.current[m.id];
      actor.body.position.copy(meta?.currentPos || meta?.fromPos || new THREE.Vector3(0, 0, -6.2));
      scene.add(actor.body);

      const kit = createNotepadAndPen(m.id, accentHex);
      kit.deskKit.position.copy(slot.notePos);
      kit.deskKit.lookAt(slot.seatPos.x, slot.notePos.y, slot.seatPos.z);
      kit.deskKit.visible = false;
      scene.add(kit.deskKit);
      kit.deskKit.traverse((obj) => {
        if (obj.isMesh && obj.userData?.notepadMemberId) clickableMeshes.push(obj);
      });

      activeActors.push({
        id: m.id,
        seatIdx,
        seatPos: slot.seatPos,
        notePos: slot.notePos,
        accentHex,
        ...actor,
        ...kit
      });
    });

    // Click handler for BOTH 3D Notepads AND 3D Tabletop Blueprint Buildings!
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    const onCanvasClick = (e) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(clickableMeshes, false);
      if (hits.length > 0) {
        const ud = hits[0].object?.userData || {};
        if (ud.notepadMemberId) {
          setSelectedNotepadId(ud.notepadMemberId);
        } else if (ud.blueprintNodeId) {
          setSelectedBlueprintId(ud.blueprintNodeId);
        }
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

    // Pre-allocated scratch vectors (ZERO garbage collection allocations inside render loop!)
    const projVec = new THREE.Vector3();
    const whisperCenter = new THREE.Vector3();
    const whisperTarget = new THREE.Vector3();
    const exitDoor = new THREE.Vector3(0, 0, -6.5);
    const walkStartDefault = new THREE.Vector3(0, 0, -6.2);

    const isMobile = window.innerWidth < 900;
    const FRAME_MS = isMobile ? (1000 / 60) : (1000 / 30);
    let lastDraw = 0;
    let rafId = 0;

    const animate = (now) => {
      rafId = requestAnimationFrame(animate);
      if (now - lastDraw < FRAME_MS) return;
      const dt = Math.min(0.05, (now - lastDraw) / 1000 || 0.033);
      lastDraw = now;
      const t = now * 0.001;
      const wallNow = Date.now();

      // Rotate Hologram Crystals, 3 Football Barrier Shells & Distant Layer-0 Observer Drones smoothly
      for (let i = 0; i < buildingSpinners.length; i++) {
        buildingSpinners[i].rotation.y = t * 1.15;
      }
      footballShell1.rotation.y = t * 0.16;
      footballShell1.rotation.x = t * 0.07;
      footballShell2.rotation.y = -t * 0.22;
      footballShell3.rotation.y = t * 0.30;
      distantHaloDome.rotation.y = -t * 0.05;
      observerDrone1.position.set(Math.cos(t * 0.65) * 2.34, 1.36 + Math.sin(t * 2.1) * 0.04, 0.04 + Math.sin(t * 0.65) * 1.81);
      observerDrone2.position.set(Math.cos(t * 0.65 + Math.PI) * 2.34, 1.36 + Math.cos(t * 2.1) * 0.04, 0.04 + Math.sin(t * 0.65 + Math.PI) * 1.81);

      // Animate Live Flying 3D API / Accepted / USD / Admin Packets!
      for (let i = 0; i < packetActors.length; i++) {
        const pk = packetActors[i];
        const u = (t * pk.speed + pk.offset) % 1;
        pk.curve.getPoint(u, pk.mesh.position);
      }

      // 4-Button Drone Joystick Camera (ZERO Auto-Rotate!)
      const j = joyInputRef.current;
      let moved = false;
      if (j.left)  { camRef.current.yaw -= 1.2 * dt; moved = true; }
      if (j.right) { camRef.current.yaw += 1.2 * dt; moved = true; }
      if (j.up)    { camRef.current.pitch = Math.min(1.22, camRef.current.pitch + 0.9 * dt); moved = true; }
      if (j.down)  { camRef.current.pitch = Math.max(0.24, camRef.current.pitch - 0.9 * dt); moved = true; }
      if (moved) savePermanentCamera(camRef.current);

      const { yaw, pitch, dist } = camRef.current;
      const horiz = Math.cos(pitch) * dist;
      camera.position.set(Math.sin(yaw) * horiz, 1.15 + Math.sin(pitch) * dist, Math.cos(yaw) * horiz);
      camera.lookAt(0, blueprintZoomRef.current ? 1.08 : 0.98, 0.12);

      // Boss Animation
      if (wallNow < bossSpeakRef.current) {
        bossBody.leftArmPivot.rotation.x = -0.35 + Math.sin(t * 7) * 0.36;
        bossBody.rightArmPivot.rotation.x = -0.35 + Math.cos(t * 7) * 0.36;
      } else {
        bossBody.leftArmPivot.rotation.x = Math.sin(t * 1.2) * 0.04;
        bossBody.rightArmPivot.rotation.x = Math.cos(t * 1.2) * 0.04;
      }

      const isWritingNow = wallNow < writingUntilRef.current;
      const isClapActive = wallNow < clappingStateRef.current.until;
      const praisedId = clappingStateRef.current.praisedId;

      // Whisper Huddle Center
      let whisperCount = 0;
      whisperCenter.set(0, 0, 0);
      for (let i = 0; i < activeActors.length; i++) {
        if (whisperRef.current.has(activeActors[i].id)) {
          whisperCenter.add(activeActors[i].seatPos);
          whisperCount++;
        }
      }
      if (whisperCount >= 2) {
        whisperCenter.divideScalar(whisperCount);
        whisperCenter.y = 1.35;
      }

      for (let idx = 0; idx < activeActors.length; idx++) {
        const a = activeActors[idx];
        const meta = animMetaRef.current[a.id] || { mode: 'seated', startedAt: 0 };
        const elapsed = Math.max(0, (wallNow - (meta.startedAt || 0)) / 1000);
        const isMuted = mutedRef.current.has(a.id);
        const isRaised = raisedIdsRef.current.has(a.id) && !isMuted;
        const isWhispering = whisperRef.current.has(a.id) && whisperCount >= 2 && !isMuted;

        if (meta.mode === 'walk_out') {
          const p = Math.min(1, elapsed / 1.65);
          a.body.position.lerpVectors(meta.fromPos || a.seatPos, exitDoor, p);
          a.body.position.y = Math.abs(Math.sin(t * 10 + idx)) * 0.07;
          a.body.lookAt(exitDoor.x, 0, exitDoor.z);
          a.leftLegPivot.rotation.x = Math.sin(t * 10 + idx) * 0.5;
          a.rightLegPivot.rotation.x = -Math.sin(t * 10 + idx) * 0.5;
          a.deskKit.visible = false;
        } else if ((meta.mode === 'walk_in' && elapsed < 1.7) || (meta.mode === 'move_seat' && elapsed < 1.45)) {
          const dur = meta.mode === 'walk_in' ? 1.7 : 1.45;
          const p = Math.min(1, elapsed / dur);
          const ease = 1 - Math.pow(1 - p, 3);
          a.body.position.lerpVectors(meta.fromPos || walkStartDefault, a.seatPos, ease);
          a.body.position.y = Math.abs(Math.sin(t * 9 + idx)) * 0.07;
          a.body.lookAt(a.seatPos.x, 0, a.seatPos.z);
          a.leftLegPivot.rotation.x = Math.sin(t * 9 + idx) * 0.5;
          a.rightLegPivot.rotation.x = -Math.sin(t * 9 + idx) * 0.5;
          a.leftArmPivot.rotation.x = -Math.sin(t * 9 + idx) * 0.36;
          a.rightArmPivot.rotation.x = Math.sin(t * 9 + idx) * 0.36;
          a.deskKit.visible = false;
        } else {
          meta.mode = 'seated';
          a.body.position.copy(a.seatPos);
          a.body.position.y = 0;
          a.body.lookAt(0, 0, 0);
          a.leftLegPivot.rotation.x = -1.22;
          a.rightLegPivot.rotation.x = -1.22;
          a.deskKit.visible = true;
          a.leftArmPivot.rotation.z = 0;
          a.rightArmPivot.rotation.z = 0;

          if (isClapActive && a.id !== praisedId) {
            const clapOsc = Math.abs(Math.sin(t * 13 + idx));
            a.headPivot.lookAt(BOSS_HEAD_POS);
            a.leftArmPivot.rotation.x = -0.95;
            a.rightArmPivot.rotation.x = -0.95;
            a.leftArmPivot.rotation.z = 0.28 + clapOsc * 0.28;
            a.rightArmPivot.rotation.z = -0.28 - clapOsc * 0.28;
          } else if (isWhispering) {
            a.headPivot.lookAt(whisperCenter);
            whisperTarget.set(whisperCenter.x, 0, whisperCenter.z);
            a.body.position.lerp(whisperTarget, 0.14);
            a.rightArmPivot.rotation.x = -0.52;
            a.leftArmPivot.rotation.x = -0.32;
          } else if (isRaised) {
            a.headPivot.lookAt(BOSS_HEAD_POS);
            a.rightArmPivot.rotation.x = -2.85 + Math.sin(t * 4 + idx) * 0.08;
            a.leftArmPivot.rotation.x = -0.15;
          } else if (isWritingNow && !isMuted) {
            a.headPivot.lookAt(BOSS_HEAD_POS);
            a.headPivot.rotation.x += 0.26;
            a.rightArmPivot.rotation.x = -0.82 + Math.sin(t * 11 + idx) * 0.14;
            a.rightArmPivot.rotation.z = -0.14 + Math.cos(t * 8 + idx) * 0.12;
            a.leftArmPivot.rotation.x = -0.42;
            a.penPivot.position.x = Math.sin(t * 7.5 + idx) * 0.11;
            a.penPivot.position.z = -0.04 + ((Math.sin(t * 2.1 + idx) + 1) * 0.06);
            a.penPivot.position.y = 0.075 + Math.abs(Math.sin(t * 14 + idx)) * 0.018;
            a.penPivot.rotation.z = -0.45 + Math.sin(t * 9 + idx) * 0.16;
            a.padMat.emissive.setHex(a.accentHex);
            a.padMat.emissiveIntensity = 0.22;
          } else {
            a.headPivot.lookAt(BOSS_HEAD_POS);
            if (isMuted) a.headPivot.rotation.x += 0.22;
            a.rightArmPivot.rotation.x = isMuted ? -0.35 : (-0.15 + Math.sin(t * 1.4 + idx) * 0.04);
            a.leftArmPivot.rotation.x = isMuted ? -0.35 : (-0.15 + Math.cos(t * 1.4 + idx) * 0.04);
            a.penPivot.position.set(0.12, 0.032, 0.02);
            a.penPivot.rotation.set(0, 0, 0);
            a.padMat.emissive.setHex(0x000000);
            a.padMat.emissiveIntensity = 0;
          }
        }
        if (!meta.currentPos) meta.currentPos = new THREE.Vector3();
        meta.currentPos.copy(a.body.position);
        animMetaRef.current[a.id] = meta;
      }

      renderer.render(scene, camera);

      // DIRECT GPU-ACCELERATED DOM TRANSFORM UPDATES (ZERO REACT RE-RENDERS = ZERO LAG!)
      const w = el.clientWidth || window.innerWidth;
      const h = el.clientHeight || window.innerHeight;

      if (bossTagRef.current) {
        projVec.set(0, 1.96, 2.52).project(camera);
        if (projVec.z < 1) {
          const x = ((projVec.x * 0.5 + 0.5) * w) | 0;
          const y = ((-projVec.y * 0.5 + 0.5) * h) | 0;
          bossTagRef.current.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -100%)`;
          bossTagRef.current.style.opacity = '1';
        } else {
          bossTagRef.current.style.opacity = '0';
        }
      }

      for (let i = 0; i < activeActors.length; i++) {
        const a = activeActors[i];
        const tagEl = aiTagRefs.current[a.id];
        if (tagEl) {
          projVec.set(a.body.position.x, a.body.position.y + 1.94, a.body.position.z).project(camera);
          if (projVec.z < 1) {
            const x = ((projVec.x * 0.5 + 0.5) * w) | 0;
            const y = ((-projVec.y * 0.5 + 0.5) * h) | 0;
            tagEl.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -100%)`;
            tagEl.style.opacity = '1';
          } else {
            tagEl.style.opacity = '0';
          }
        }

        const padEl = padTagRefs.current[a.id];
        if (padEl) {
          const meta = animMetaRef.current[a.id];
          if (meta && meta.mode === 'seated') {
            projVec.set(a.notePos.x, a.notePos.y + 0.14, a.notePos.z).project(camera);
            if (projVec.z < 1) {
              const x = ((projVec.x * 0.5 + 0.5) * w) | 0;
              const y = ((-projVec.y * 0.5 + 0.5) * h) | 0;
              padEl.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -50%)`;
              padEl.style.opacity = '1';
              padEl.style.pointerEvents = 'auto';
            } else {
              padEl.style.opacity = '0';
              padEl.style.pointerEvents = 'none';
            }
          } else {
            padEl.style.opacity = '0';
            padEl.style.pointerEvents = 'none';
          }
        }
      }

      // Project Tabletop 3D System Blueprint Building Pins
      for (let i = 0; i < TRUSTPAY_BLUEPRINT_NODES.length; i++) {
        const node = TRUSTPAY_BLUEPRINT_NODES[i];
        const bpEl = bpTagRefs.current[node.id];
        if (bpEl) {
          projVec.set(node.pos[0], 1.44, node.pos[1]).project(camera);
          if (projVec.z < 1) {
            const x = ((projVec.x * 0.5 + 0.5) * w) | 0;
            const y = ((-projVec.y * 0.5 + 0.5) * h) | 0;
            bpEl.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -100%)`;
            bpEl.style.opacity = '1';
          } else {
            bpEl.style.opacity = '0';
          }
        }
      }
    };

    rafId = requestAnimationFrame(animate);
    return () => {
      cancelAnimationFrame(rafId);
      renderer.domElement.removeEventListener('click', onCanvasClick);
      window.removeEventListener('resize', onResize);
      if (!blueprintZoomRef.current) savePermanentCamera(camRef.current);
      renderer.dispose();
    };
  }, [seatedList, bossFaceUrl]);

  const activeNotepadMember = allRoster.find(m => m.id === selectedNotepadId) || null;
  const notepadItems = Array.isArray(activeNotepadMember?.workspace?.items) ? activeNotepadMember.workspace.items : [];
  const latestReplyText = activeNotepadMember?.latestReply?.text || liveComments.find(c => c.name === activeNotepadMember?.name)?.text || '';
  const selectedBlueprintNode = TRUSTPAY_BLUEPRINT_NODES.find(n => n.id === selectedBlueprintId) || null;

  return createPortal(
    <div ref={rootRef} className="fixed inset-0 z-[9999] bg-[#0b0f22] text-white flex flex-col overflow-hidden select-none">
      {/* 3D WebGL Canvas */}
      <div ref={mountRef} className="absolute inset-0 w-full h-full" />

      {/* ZERO-LAG DIRECT-DOM 3D OVERLAYS (NO backdrop-blur ON MOVING TAGS!) */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        {/* Boss Nameplate */}
        <div ref={bossTagRef} style={{ opacity: 0, willChange: 'transform' }} className="absolute top-0 left-0">
          <div className="px-2.5 py-0.5 rounded-full text-[10px] font-black shadow-lg border whitespace-nowrap bg-amber-400 text-slate-950 border-amber-200">
            Boss Maruf · OWNER
          </div>
        </div>

        {/* Tabletop 3D Blueprint Building Pins (Clickable!) */}
        {showBlueprintPins && TRUSTPAY_BLUEPRINT_NODES.map((node) => (
          <button
            key={node.id}
            type="button"
            ref={(el) => { bpTagRefs.current[node.id] = el; }}
            onClick={() => setSelectedBlueprintId(node.id)}
            style={{ opacity: 0, willChange: 'transform', borderColor: `${node.accentCss}99` }}
            className="pointer-events-auto absolute top-0 left-0 px-2 py-0.5 rounded-full bg-[#0a0e1f]/90 border text-[9px] font-black text-white shadow-md whitespace-nowrap cursor-pointer hover:scale-110 transition-transform inline-flex items-center gap-1"
          >
            <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: node.accentCss }} />
            {node.shortLabel}
          </button>
        ))}

        {/* Seated AI Nameplates, Head Card (#1 Auto-Pop or Accepted), Status Chips & Notepad Pins */}
        {seatedList.map(({ id, seatIdx }) => {
          const m = allRoster.find(x => x.id === id) || { id, name: id, badge: 'AI' };
          const isTom = id === 'ai_tom';
          const isAcceptedHead = acceptedSpeaker && acceptedSpeaker.id === id;
          const headCardText = isAcceptedHead ? acceptedSpeaker.text : (introMap[id] || '');
          const isRaised = raisedQueue.some(r => r.id === id);
          const isMuted = mutedIds.includes(id);
          const isWhispering = whisperIds.includes(id);
          const isClapping = Boolean(clappingPraisedId) && clappingPraisedId !== id;
          const statusChip = isClapping
            ? '👏 Clapping!'
            : isWhispering
              ? '🤫 Whispering'
              : isRaised
                ? '✋ Hand Raised'
                : isMuted
                  ? '🔇 Muted'
                  : '';

          return (
            <React.Fragment key={id}>
              <div
                ref={(el) => { aiTagRefs.current[id] = el; }}
                style={{ opacity: 0, willChange: 'transform' }}
                className="absolute top-0 left-0 flex flex-col items-center max-w-[235px]"
              >
                {headCardText ? (
                  <div className="mb-1.5 px-3 py-2 rounded-2xl bg-[#0b1024]/95 border border-violet-400/75 text-[11px] leading-snug text-white shadow-xl">
                    {isAcceptedHead && acceptedSpeaker.autoFirst && (
                      <span className="inline-block mb-1 px-1.5 py-0.5 rounded-full bg-emerald-500/25 text-emerald-300 text-[9px] font-black">
                        ⚡ #1 Fastest Auto-Reply
                      </span>
                    )}
                    <div>{headCardText}</div>
                  </div>
                ) : null}

                {statusChip ? (
                  <div className="mb-1 px-2 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[9.5px] font-black shadow">
                    {statusChip}
                  </div>
                ) : null}

                <div className="px-2.5 py-0.5 rounded-full text-[10px] font-black shadow border whitespace-nowrap bg-[#0b1024]/92 text-white border-violet-500/50">
                  {m.name} · <span className="opacity-75">C{seatIdx + 1} · {isTom ? 'ASSISTANT' : (m.badge || 'AI')}</span>
                </div>
              </div>

              <button
                type="button"
                ref={(el) => { padTagRefs.current[id] = el; }}
                onClick={() => setSelectedNotepadId(id)}
                style={{ opacity: 0, willChange: 'transform' }}
                className={`absolute top-0 left-0 px-2 py-0.5 rounded-full text-[9px] font-black border shadow cursor-pointer inline-flex items-center gap-1 ${
                  isWritingPhase && !isMuted
                    ? 'bg-violet-600 text-white border-violet-300'
                    : 'bg-white/95 text-slate-900 border-violet-300'
                }`}
              >
                <BookOpen size={9.5} /> {isWritingPhase && !isMuted ? 'Writing...' : 'Notepad'}
              </button>
            </React.Fragment>
          );
        })}
      </div>

      {/* TOP EXECUTIVE BAR */}
      <div className="relative z-20 px-4 pt-3 flex items-center justify-between gap-2 pointer-events-none">
        <div className="pointer-events-auto flex items-center gap-2 flex-wrap">
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#0b1024]/90 border border-violet-500/40">
            <span className="w-2 h-2 rounded-full bg-emerald-400" />
            <span className="text-xs font-black">LIVE 3D</span>
            <span className="text-[11px] font-bold text-violet-300">· {seatedList.length}/7 Seated</span>
          </div>

          <button
            type="button"
            onClick={toggleBlueprintZoom}
            className={`px-3 py-1.5 rounded-full border text-[11px] font-black cursor-pointer inline-flex items-center gap-1.5 transition-colors ${
              blueprintZoom
                ? 'bg-cyan-500 text-slate-950 border-cyan-300'
                : 'bg-[#0b1024]/90 border-cyan-400/40 text-cyan-300 hover:bg-cyan-500/20'
            }`}
            title="টেবিলের ওপর লাইভ 3D সিস্টেম ব্লুপ্রিন্ট কাছে থেকে দেখুন"
          >
            <Layers size={12} /> {blueprintZoom ? 'Back to Room' : '3D Blueprint Zoom'}
          </button>

          <button
            type="button"
            onClick={() => setShowBlueprintPins(v => !v)}
            className="px-2.5 py-1.5 rounded-full bg-[#0b1024]/90 border border-white/15 text-[10.5px] font-bold text-slate-300 cursor-pointer"
          >
            {showBlueprintPins ? 'Labels: ON' : 'Labels: OFF'}
          </button>
        </div>

        {praiseBanner && (
          <div className="pointer-events-auto px-4 py-1.5 rounded-full bg-gradient-to-r from-amber-400 to-yellow-300 text-slate-950 text-xs font-black shadow-xl">
            {praiseBanner}
          </div>
        )}

        <div className="pointer-events-auto flex items-center gap-2">
          <label className="px-3 py-1.5 rounded-full text-[11px] font-extrabold border border-amber-400/40 bg-amber-500/15 text-amber-300 cursor-pointer inline-flex items-center gap-1">
            <Upload size={12} /> My Face
            <input type="file" accept="image/*" className="hidden" onChange={handleFaceUpload} />
          </label>

          <button
            type="button"
            onClick={toggleFullscreen}
            className="w-9 h-9 rounded-full bg-[#0b1024]/90 border border-violet-400/40 hover:bg-violet-600 text-white flex items-center justify-center cursor-pointer"
            title="Toggle OS Fullscreen"
          >
            {isBrowserFs ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
          </button>

          <button
            type="button"
            onClick={() => {
              if (!blueprintZoomRef.current) savePermanentCamera(camRef.current);
              if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
              onClose();
            }}
            className="w-9 h-9 rounded-full bg-rose-600 hover:bg-rose-500 text-white flex items-center justify-center cursor-pointer"
            title="Exit Live 3D"
          >
            <X size={16} />
          </button>
        </div>
      </div>

      {/* LEFT SLIDE-IN MINIMIZE HANDLE (VISIBLE WHEN TUCKED INSIDE!) */}
      {leftMinimized && (
        <button
          type="button"
          onClick={() => setLeftMinimized(false)}
          className="fixed left-0 top-1/2 -translate-y-1/2 z-30 pl-1.5 pr-2.5 py-4 rounded-r-2xl bg-[#0e142d]/95 border border-l-0 border-amber-400/45 text-amber-300 shadow-xl flex flex-col items-center gap-1.5 cursor-pointer hover:bg-violet-900/80"
          title="Raise Hand & Feed প্যানেল খুলুন"
        >
          <ChevronRight size={16} />
          <span className="text-[10px] font-black [writing-mode:vertical-rl]">Raise ({raisedQueue.length})</span>
        </button>
      )}

      {/* LEFT PANEL: RAISE HAND QUEUE + LIVE COMMENTS (SLIDES CLEANLY INTO LEFT EDGE!) */}
      <div
        className={`fixed left-3.5 top-16 bottom-20 z-20 w-[268px] flex flex-col gap-2.5 pointer-events-none transition-transform duration-300 ease-out ${
          leftMinimized ? '-translate-x-[118%]' : 'translate-x-0'
        }`}
      >
        {/* RAISE HAND SECTION */}
        <div className="pointer-events-auto rounded-3xl bg-[#0d1228]/92 border border-amber-400/35 p-3 space-y-2 max-h-[44%] overflow-y-auto custom-scrollbar shadow-xl">
          <div className="flex items-center justify-between gap-1">
            <span className="text-[11px] font-black text-amber-300 inline-flex items-center gap-1.5">
              <Hand size={13} /> Raise Hand ({raisedQueue.length})
            </span>
            <div className="flex items-center gap-1.5">
              {acceptedSpeaker && (
                <button
                  type="button"
                  onClick={() => setAcceptedSpeaker(null)}
                  className="text-[9.5px] font-bold text-slate-400 hover:text-white cursor-pointer"
                >
                  Clear
                </button>
              )}
              <button
                type="button"
                onClick={() => setLeftMinimized(true)}
                className="px-2 py-0.5 rounded-full bg-white/10 hover:bg-white/20 text-slate-200 text-[9.5px] font-black inline-flex items-center gap-1 cursor-pointer"
                title="ভিতরে লুকিয়ে রাখুন (Minimize)"
              >
                <PanelLeftClose size={11} /> Hide
              </button>
            </div>
          </div>

          {raisedQueue.length === 0 ? (
            <div className="text-[10.5px] text-slate-400 py-1">
              ১ম উত্তরদাতা অটো উপরে দেখাবে — বাকিরা এখানে হাত তুলে অপেক্ষা করবে।
            </div>
          ) : raisedQueue.map((r, i) => (
            <div key={r.id} className="p-2 rounded-2xl bg-white/[0.05] border border-white/10 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[11px] font-black text-white truncate">#{i + 2} {r.name}</div>
                <div className="text-[10px] text-slate-400 truncate">{r.text}</div>
              </div>
              <button
                type="button"
                onClick={() => acceptRaiseHand(r)}
                className="px-2.5 py-1 rounded-full bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-[10px] font-black shrink-0 cursor-pointer"
              >
                Accept
              </button>
            </div>
          ))}
        </div>

        {/* LIVE COMMENTS STREAM */}
        <div className="pointer-events-auto flex-1 rounded-3xl bg-[#0d1228]/92 border border-violet-500/35 p-3 flex flex-col min-h-0 shadow-xl">
          <div className="text-[11px] font-black text-violet-300 inline-flex items-center gap-1.5 mb-2 shrink-0">
            <MessageSquare size={13} /> Live Replies Stream
          </div>
          <div className="flex-1 overflow-y-auto space-y-2 custom-scrollbar pr-1">
            {liveComments.length === 0 ? (
              <div className="text-[10.5px] text-slate-400">সব AI-এর লাইভ কমেন্ট এখানে আসবে।</div>
            ) : liveComments.map((c) => (
              <div key={c.id} className={`p-2 rounded-2xl text-[11px] leading-snug ${
                c.isBoss
                  ? 'bg-violet-600/35 border border-violet-400/40 text-white'
                  : c.isSystem
                    ? 'bg-amber-500/15 border border-amber-400/30 text-amber-200'
                    : 'bg-white/[0.05] border border-white/10 text-slate-200'
              }`}>
                <span className="font-black text-[10px] text-violet-300 flex items-center justify-between">
                  <span>{c.name}</span>
                  {c.isFirst && <span className="text-[8.5px] text-emerald-300">⚡ #1 Auto</span>}
                </span>
                {c.text}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* RIGHT SLIDE-IN MINIMIZE HANDLE (VISIBLE WHEN TUCKED INSIDE!) */}
      {rightMinimized && (
        <button
          type="button"
          onClick={() => setRightMinimized(false)}
          className="fixed right-0 top-1/2 -translate-y-1/2 z-30 pr-1.5 pl-2.5 py-4 rounded-l-2xl bg-[#0e142d]/95 border border-r-0 border-violet-400/45 text-violet-300 shadow-xl flex flex-col items-center gap-1.5 cursor-pointer hover:bg-violet-900/80"
          title="AI Seat Control প্যানেল খুলুন"
        >
          <ChevronLeft size={16} />
          <span className="text-[10px] font-black [writing-mode:vertical-rl]">AI Control</span>
        </button>
      )}

      {/* RIGHT PANEL: AI CHAIR MOVE + WHISPER + SABBAS + MUTE + KICK (SLIDES INTO RIGHT EDGE!) */}
      <div
        className={`fixed right-3.5 top-16 bottom-52 z-20 w-[262px] rounded-3xl bg-[#0d1228]/92 border border-violet-500/35 p-3 flex flex-col gap-2 pointer-events-auto shadow-xl transition-transform duration-300 ease-out ${
          rightMinimized ? 'translate-x-[118%]' : 'translate-x-0'
        }`}
      >
        <div className="flex items-center justify-between gap-1 shrink-0">
          <span className="text-[11px] font-black text-violet-300 inline-flex items-center gap-1.5">
            <Users size={13} /> AI Control
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={triggerWhisperHuddle}
              disabled={seatedList.length < 2}
              className={`px-2 py-0.5 rounded-full text-[9.5px] font-black cursor-pointer disabled:opacity-40 ${
                whisperIds.length > 0 ? 'bg-amber-400 text-slate-950' : 'bg-violet-600/40 text-violet-200 border border-violet-400/40'
              }`}
              title="2-3 AI কানে কানে কথা বলবে"
            >
              🤫 {whisperIds.length > 0 ? 'Stop' : 'Whisper'}
            </button>
            <button
              type="button"
              onClick={() => setRightMinimized(true)}
              className="px-2 py-0.5 rounded-full bg-white/10 hover:bg-white/20 text-slate-200 text-[9.5px] font-black inline-flex items-center gap-1 cursor-pointer"
              title="ভিতরে লুকিয়ে রাখুন (Minimize)"
            >
              Hide <PanelRightClose size={11} />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto space-y-2 custom-scrollbar pr-1">
          {seatedList.length === 0 ? (
            <div className="text-[11px] text-slate-400 py-4 text-center">নিচে বামের <b>+ Invite AI</b> বাটন দিয়ে AI-দের ডাকুন।</div>
          ) : seatedList.map(({ id, seatIdx }) => {
            const m = allRoster.find(x => x.id === id);
            const isMuted = mutedIds.includes(id);
            const isKicking = kickingIds.includes(id);
            const occupied = new Set(seatedList.map(s => s.seatIdx));
            return (
              <div key={id} className="p-2.5 rounded-2xl bg-white/[0.05] border border-white/10 space-y-2">
                <div className="text-xs font-black text-white truncate">
                  {m?.name || id} <span className="text-[10px] text-violet-300">· Chair {seatIdx + 1}</span>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => praiseAi(id)}
                    className="flex-1 py-1 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/35 border border-emerald-400/40 text-emerald-300 text-[10px] font-black inline-flex items-center justify-center gap-1 cursor-pointer"
                    title="সাব্বাস দিলে বাকিরা হাততালি দেবে!"
                  >
                    <ThumbsUp size={10} /> সাব্বাস
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleMuteAi(id)}
                    className={`px-2.5 py-1 rounded-xl border text-[10px] font-black inline-flex items-center gap-1 cursor-pointer ${
                      isMuted ? 'bg-amber-400 text-slate-950 border-amber-300' : 'bg-white/5 text-slate-300 border-white/15'
                    }`}
                  >
                    {isMuted ? <VolumeX size={10} /> : <Volume2 size={10} />}
                  </button>
                  <button
                    type="button"
                    disabled={isKicking}
                    onClick={() => kickAi(id)}
                    className="px-2.5 py-1 rounded-xl bg-rose-500/20 hover:bg-rose-500/40 border border-rose-400/40 text-rose-300 text-[10px] font-black cursor-pointer"
                    title="রুম থেকে বের করে দিন (Kick)"
                  >
                    <UserMinus size={10} />
                  </button>
                </div>

                <div className="flex items-center gap-1">
                  <Armchair size={11} className="text-slate-400 shrink-0 mr-0.5" />
                  {[0, 1, 2, 3, 4, 5, 6].map((idx) => {
                    const isHere = seatIdx === idx;
                    const taken = occupied.has(idx) && !isHere;
                    return (
                      <button
                        key={idx}
                        type="button"
                        disabled={isHere || taken}
                        onClick={() => moveAiToChair(id, idx)}
                        className={`w-6 h-5 rounded-md text-[9.5px] font-black ${
                          isHere
                            ? 'bg-violet-600 text-white'
                            : taken
                              ? 'bg-white/5 text-slate-600 cursor-not-allowed'
                              : 'bg-white/10 hover:bg-violet-500 text-slate-200 cursor-pointer'
                        }`}
                      >
                        {idx + 1}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* FLOATING INVITE AI BUTTON AT BOTTOM-LEFT */}
      <button
        type="button"
        onClick={() => setInviteOpen(true)}
        className="fixed left-5 bottom-5 z-30 px-4 py-2.5 rounded-full bg-gradient-to-r from-violet-600 via-purple-600 to-fuchsia-600 text-white text-xs font-black shadow-2xl shadow-violet-600/50 inline-flex items-center gap-2 cursor-pointer hover:scale-105 active:scale-95 transition-transform"
      >
        <UserPlus size={15} /> Invite AI
      </button>

      {/* 4-BUTTON PERMANENT DRONE CAMERA JOYSTICK (LIFTED CLEANLY ABOVE DESKTOP LINK BAR!) */}
      <div className="fixed right-5 bottom-16 z-30 flex flex-col items-center gap-1 pointer-events-auto">
        <div className="px-2 py-0.5 rounded-full bg-[#0b1024]/92 border border-violet-500/40 text-[9px] font-black text-violet-300">
          DRONE CAM
        </div>
        <div className="p-2 rounded-3xl bg-[#0b1024]/92 border border-violet-500/40 shadow-2xl grid grid-cols-3 grid-rows-3 gap-1 w-[112px] h-[112px]">
          <div />
          <button type="button" onMouseDown={() => setJoy('up', true)} onMouseUp={() => setJoy('up', false)} onMouseLeave={() => setJoy('up', false)} onTouchStart={() => setJoy('up', true)} onTouchEnd={() => setJoy('up', false)} className="rounded-xl bg-white/10 hover:bg-violet-600 text-white flex items-center justify-center cursor-pointer"><ChevronUp size={15} /></button>
          <div />
          <button type="button" onMouseDown={() => setJoy('left', true)} onMouseUp={() => setJoy('left', false)} onMouseLeave={() => setJoy('left', false)} onTouchStart={() => setJoy('left', true)} onTouchEnd={() => setJoy('left', false)} className="rounded-xl bg-white/10 hover:bg-violet-600 text-white flex items-center justify-center cursor-pointer"><ChevronLeft size={15} /></button>
          <div className="rounded-full bg-violet-600/30 border border-violet-400/50 flex items-center justify-center"><span className="w-2 h-2 rounded-full bg-violet-400" /></div>
          <button type="button" onMouseDown={() => setJoy('right', true)} onMouseUp={() => setJoy('right', false)} onMouseLeave={() => setJoy('right', false)} onTouchStart={() => setJoy('right', true)} onTouchEnd={() => setJoy('right', false)} className="rounded-xl bg-white/10 hover:bg-violet-600 text-white flex items-center justify-center cursor-pointer"><ChevronRight size={15} /></button>
          <div />
          <button type="button" onMouseDown={() => setJoy('down', true)} onMouseUp={() => setJoy('down', false)} onMouseLeave={() => setJoy('down', false)} onTouchStart={() => setJoy('down', true)} onTouchEnd={() => setJoy('down', false)} className="rounded-xl bg-white/10 hover:bg-violet-600 text-white flex items-center justify-center cursor-pointer"><ChevronDown size={15} /></button>
          <div />
        </div>
      </div>

      {/* CENTER BOTTOM COMMAND BAR */}
      <div className="relative z-20 mt-auto pb-4 px-4 flex flex-col items-center gap-1.5 pointer-events-none">
        {/* Compact Legend for Tabletop Live 3D Blueprint Packets */}
        <div className="pointer-events-auto flex items-center gap-3 px-3.5 py-1 rounded-full bg-[#0b1024]/88 border border-white/10 text-[9.5px] font-bold text-slate-300">
          <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-sky-400" /> API O4</span>
          <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-emerald-400" /> Accepted</span>
          <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-amber-400" /> ⚽ 3 Football Shells</span>
          <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-sky-300" /> 🛸 Far Layer-0 Veil</span>
          <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-fuchsia-400" /> Admin 2FA</span>
        </div>

        <div className="pointer-events-auto w-full max-w-xl p-1.5 rounded-full bg-[#0b1024]/95 border border-violet-500/45 flex items-center gap-2 shadow-2xl">
          <input
            type="text"
            value={promptInput}
            onChange={(e) => setPromptInput(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') handleSendTask(); }}
            placeholder={seatedList.length === 0 ? 'নিচে বামের "Invite AI" দিয়ে AI-দের ডাকুন...' : 'প্রশ্ন বা কাজ দিন — ১ম উত্তর অটো উঠবে, বাকিরা হাত তুলবে...'}
            className="flex-1 bg-transparent px-4 py-2 text-xs sm:text-sm text-white placeholder:text-slate-400 outline-none"
          />
          <button
            type="button"
            onClick={handleSendTask}
            disabled={sending || !promptInput.trim()}
            className="px-4 py-2 rounded-full bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white text-xs font-black inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Send size={13} /> {isWritingPhase ? 'Writing...' : 'Speak'}
          </button>
        </div>
      </div>

      {/* SECTOR 3D BLUEPRINT INSPECTOR MODAL (CLICK ANY BUILDING ON TABLE!) */}
      {selectedBlueprintNode && (
        <div className="fixed inset-0 z-40 bg-slate-950/65 flex items-center justify-center p-4" onClick={() => setSelectedBlueprintId(null)}>
          <div className="w-full max-w-lg rounded-[28px] bg-[#0e142b] border border-cyan-400/40 p-6 space-y-4 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-black mb-1.5" style={{ backgroundColor: `${selectedBlueprintNode.accentCss}25`, color: selectedBlueprintNode.accentCss }}>
                  <Layers size={11} /> Live 3D System Blueprint Sector
                </div>
                <h3 className="text-lg font-black text-white">{selectedBlueprintNode.title}</h3>
                <p className="text-[11px] font-mono text-slate-400 mt-0.5">{selectedBlueprintNode.host}</p>
              </div>
              <button onClick={() => setSelectedBlueprintId(null)} className="p-1.5 rounded-full bg-white/10 text-white cursor-pointer"><X size={15} /></button>
            </div>

            <p className="text-xs leading-relaxed text-slate-200 bg-white/[0.04] border border-white/10 rounded-2xl p-3.5">
              {selectedBlueprintNode.summaryBn}
            </p>

            <div className="space-y-2">
              <div className="text-[10.5px] font-black uppercase tracking-wider text-cyan-300">Live Request &amp; USD Flow</div>
              {selectedBlueprintNode.flowSteps.map((step, i) => (
                <div key={i} className="flex items-start gap-2.5 text-xs text-slate-200 bg-white/[0.03] rounded-xl px-3 py-2 border border-white/5">
                  <span className="w-5 h-5 rounded-full text-[10px] font-black flex items-center justify-center shrink-0 mt-0.5" style={{ backgroundColor: `${selectedBlueprintNode.accentCss}30`, color: selectedBlueprintNode.accentCss }}>
                    {i + 1}
                  </span>
                  <span>{step}</span>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10">
              <div className="flex flex-wrap gap-1.5">
                {selectedBlueprintNode.securityBadges.map((b, i) => (
                  <span key={i} className="px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-400/35 text-emerald-300 text-[10px] font-black inline-flex items-center gap-1">
                    <ShieldCheck size={11} /> {b}
                  </span>
                ))}
              </div>
              <div className="text-[10.5px] font-bold text-violet-300">
                Sector AIs: <span className="text-white">{selectedBlueprintNode.sectorAIs.join(' · ')}</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* INVITE MODAL */}
      {inviteOpen && (
        <div className="fixed inset-0 z-40 bg-slate-950/65 flex items-center justify-center p-4" onClick={() => setInviteOpen(false)}>
          <div className="w-full max-w-md rounded-[28px] bg-[#11152c] border border-violet-500/40 p-5 space-y-4 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-black text-white flex items-center gap-2"><Sparkles size={16} className="text-violet-400" /> Invite AI</h3>
                <p className="text-[11px] text-slate-400 mt-0.5">ইনভাইট করলেই হেঁটে এসে পাশাপাশি চেয়ারে বসে নিজের পরিচয় দেবে!</p>
              </div>
              <button onClick={() => setInviteOpen(false)} className="p-1.5 rounded-full bg-white/10 text-white cursor-pointer"><X size={15} /></button>
            </div>
            <button type="button" onClick={inviteAllMembers} className="w-full py-2.5 rounded-full bg-gradient-to-r from-emerald-500 to-teal-500 text-white text-xs font-black cursor-pointer">
              Invite All AIs One by One
            </button>
            <div className="space-y-2 max-h-72 overflow-y-auto custom-scrollbar pr-1">
              {allRoster.slice(0, 7).map((m) => {
                const alreadyIn = seatedList.some(s => s.id === m.id);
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
                        alreadyIn ? 'bg-emerald-500/20 text-emerald-300' : 'bg-violet-600 hover:bg-violet-500 text-white'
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

      {/* LIVE NOTEPAD PREVIEW MODAL */}
      {activeNotepadMember && (
        <div className="fixed inset-0 z-40 bg-slate-950/65 flex items-center justify-center p-4" onClick={() => setSelectedNotepadId(null)}>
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
                    onClick={() => { navigator.clipboard?.writeText(latestReplyText).catch(() => {}); setCopiedNote(true); setTimeout(() => setCopiedNote(false), 1500); }}
                    className="px-2.5 py-1 rounded-full bg-violet-600 text-white text-[10px] font-black inline-flex items-center gap-1 cursor-pointer"
                  >
                    {copiedNote ? <Check size={11} /> : <Copy size={11} />} {copiedNote ? 'Copied' : 'Copy'}
                  </button>
                </div>
                <p className="text-xs leading-relaxed text-slate-800 whitespace-pre-wrap">{latestReplyText}</p>
              </div>
            ) : (
              <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200 text-center text-xs text-slate-500">
                নিচের বক্সে কোনো কাজ বা প্রশ্ন দিন — {activeNotepadMember.name} কলম দিয়ে এই নোটপ্যাডে লিখবে!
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
    </div>,
    document.body
  );
}
