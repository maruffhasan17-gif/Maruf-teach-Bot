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
  Users
} from 'lucide-react';

const CAM_STORAGE_KEY = 'tp_boardroom_3d_cam_permanent_v1';
const DEFAULT_CAM = { yaw: 0.42, pitch: 0.54, dist: 8.2 };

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

  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.27, 0.62, 16), suitMat);
  torso.position.set(0, 0.88, 0);
  body.add(torso);

  const tie = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.26, 0.05), accentMat);
  tie.position.set(0, 0.92, 0.24);
  body.add(tie);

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
  const padMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.3, metalness: 0.05 });
  const pad = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.03, 0.34), padMat);
  pad.userData = { notepadMemberId: memberId };
  deskKit.add(pad);

  const headerBar = new THREE.Mesh(
    new THREE.BoxGeometry(0.46, 0.034, 0.055),
    new THREE.MeshStandardMaterial({ color: accentHex, emissive: accentHex, emissiveIntensity: 0.45 })
  );
  headerBar.position.set(0, 0.002, -0.145);
  headerBar.userData = { notepadMemberId: memberId };
  deskKit.add(headerBar);

  const lineMat = new THREE.MeshBasicMaterial({ color: 0xcbd5e1 });
  for (let i = 0; i < 4; i++) {
    const ln = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.005, 0.012), lineMat);
    ln.position.set(0, 0.016, -0.06 + i * 0.06);
    ln.userData = { notepadMemberId: memberId };
    deskKit.add(ln);
  }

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
  onSendPrompt,
  onClose,
  sending = false
}) {
  const rootRef = useRef(null);
  const mountRef = useRef(null);

  const camRef = useRef(loadSavedCamera());
  const joyInputRef = useRef({ up: false, down: false, left: false, right: false });
  const [isBrowserFs, setIsBrowserFs] = useState(false);

  // Seat Map: Array of { id, seatIdx } so Boss can MOVE AIs to any chair (1–7) or KICK them!
  const [seatedList, setSeatedList] = useState([]);
  const seatedRef = useRef([]);
  useEffect(() => { seatedRef.current = seatedList; }, [seatedList]);

  // Per-AI Motion State Ref (walk-in, walk-between-chairs, walk-out kick, intro timer)
  const animMetaRef = useRef({});
  const [kickingIds, setKickingIds] = useState([]);

  // Raise Hand Queue, Accepted Head Speaker, Live Left-Panel Comments, Muted AIs, Whispering Group, Clapping State!
  const [raisedQueue, setRaisedQueue] = useState([]); // [{ id, name, text, ts }]
  const raisedIdsRef = useRef(new Set());
  useEffect(() => { raisedIdsRef.current = new Set(raisedQueue.map(x => x.id)); }, [raisedQueue]);

  const [acceptedSpeaker, setAcceptedSpeaker] = useState(null); // { id, name, text } -> ONLY this AI shows card above head!
  const acceptedSpeakerRef = useRef(null);
  useEffect(() => { acceptedSpeakerRef.current = acceptedSpeaker; }, [acceptedSpeaker]);

  const [liveComments, setLiveComments] = useState([]); // Stream on Left Panel!
  const [mutedIds, setMutedIds] = useState([]);
  const mutedRef = useRef(new Set());
  useEffect(() => { mutedRef.current = new Set(mutedIds); }, [mutedIds]);

  const [whisperIds, setWhisperIds] = useState([]); // 2 or 3 AIs whispering head-to-head!
  const whisperRef = useRef(new Set());
  useEffect(() => { whisperRef.current = new Set(whisperIds); }, [whisperIds]);

  const clappingStateRef = useRef({ praisedId: null, until: 0 });
  const [praiseBanner, setPraiseBanner] = useState('');

  const [inviteOpen, setInviteOpen] = useState(false);
  const [leftPanelOpen, setLeftPanelOpen] = useState(true);
  const [rightPanelOpen, setRightPanelOpen] = useState(true);
  const [promptInput, setPromptInput] = useState('');
  const bossSpeakRef = useRef(0);
  const writingUntilRef = useRef(0);
  const [isWritingPhase, setIsWritingPhase] = useState(false);

  const [bossFaceUrl, setBossFaceUrl] = useState(() => localStorage.getItem('tp_boss_3d_face') || '');
  const [overlayItems, setOverlayItems] = useState([]);
  const [selectedNotepadId, setSelectedNotepadId] = useState(null);
  const [copiedNote, setCopiedNote] = useState(false);

  const allRoster = members.length > 0 ? members : [
    { id: 'ai_tom', name: 'Tom', badge: 'ASSISTANT', shortRoleBn: 'বস মারুফের পার্সোনাল অ্যাসিস্ট্যান্ট' },
    { id: 'ai_rex', name: 'Rex VSG', badge: 'VAULT', shortRoleBn: 'মাস্টার ভল্ট ও ৫-লেয়ার সিকিউরিটি গার্ডিয়ান' },
    { id: 'ai_vex', name: 'Vex NCA', badge: '50-RULE', shortRoleBn: '৫০-রুল অডিট ও ডিকোড জাজ' },
    { id: 'ai_kael', name: 'Kael UBG', badge: 'SHIELD', shortRoleBn: 'ইউজার শিল্ড ও স্মুথনেস ইঞ্জিনিয়ার' },
    { id: 'ai_nyx', name: 'Nyx BGA', badge: 'BUY', shortRoleBn: 'ক্রিপ্টো বাই ও সেটেলমেন্ট ইঞ্জিন' },
    { id: 'ai_orin', name: 'Orin SBA', badge: 'DEPOSIT', shortRoleBn: 'ডিপোজিট ও অটো-সুইপ মনিটর' },
    { id: 'ai_aegis', name: 'Aegis BAR', badge: 'BARRIER', shortRoleBn: '৫-লেয়ার ব্যারিয়ার আর্কিটেক্ট' }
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

  // Invite an AI -> finds first free chair (0..6) -> walks in from entrance door -> sits & introduces!
  const inviteMember = (memberId) => {
    if (seatedRef.current.some(s => s.id === memberId)) return;
    const usedSeats = new Set(seatedRef.current.map(s => s.seatIdx));
    let freeSeat = -1;
    for (let i = 0; i < 7; i++) {
      if (!usedSeats.has(i)) { freeSeat = i; break; }
    }
    if (freeSeat === -1) return;
    const now = Date.now();
    animMetaRef.current[memberId] = {
      mode: 'walk_in',
      startedAt: now,
      introUntil: now + 8000,
      fromPos: new THREE.Vector3(0, 0, -7.2)
    };
    setSeatedList(prev => [...prev, { id: memberId, seatIdx: freeSeat }]);
  };

  const inviteAllMembers = () => {
    allRoster.slice(0, 7).forEach((m, i) => {
      if (!seatedRef.current.some(s => s.id === m.id)) {
        setTimeout(() => inviteMember(m.id), i * 500);
      }
    });
    setInviteOpen(false);
  };

  // Move AI to a different Chair (1–7) smoothly in 3D!
  const moveAiToChair = (memberId, targetSeatIdx) => {
    if (seatedRef.current.some(s => s.seatIdx === targetSeatIdx)) return;
    const cur = animMetaRef.current[memberId];
    const curPos = cur?.currentPos ? cur.currentPos.clone() : new THREE.Vector3(0, 0, -3);
    animMetaRef.current[memberId] = {
      ...(cur || {}),
      mode: 'move_seat',
      startedAt: Date.now(),
      fromPos: curPos
    };
    setSeatedList(prev => prev.map(s => (s.id === memberId ? { ...s, seatIdx: targetSeatIdx } : s)));
  };

  // Kick AI -> stands up, walks back out exit door, then leaves the room!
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
    }, 1900);
  };

  // Mute / Unmute ("চুপ করিয়ে দেওয়া")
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

  // Praise ("সাব্বাস / Like") -> ALL OTHER SEATED AIs CLAP HANDS TOGETHER IN 3D!
  const praiseAi = (memberId) => {
    const m = allRoster.find(x => x.id === memberId);
    clappingStateRef.current = { praisedId: memberId, until: Date.now() + 5500 };
    setPraiseBanner(`👏 সাব্বাস ${m?.name || memberId}! সবাই হাততালি দিচ্ছে!`);
    setTimeout(() => setPraiseBanner(''), 5500);
  };

  // Trigger Whisper Huddle (2 or 3 adjacent seated AIs lean in & whisper together!)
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
    setTimeout(() => setWhisperIds([]), 7500);
  };

  // Accept Raise Hand -> ONLY this AI's reply appears in the floating card above their 3D head!
  const acceptRaiseHand = (entry) => {
    setAcceptedSpeaker({ id: entry.id, name: entry.name, text: entry.text });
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

  // Boss Speaks -> Clears previous head card -> Unmuted AIs write with 3D Pen -> Raise Hands in Left Queue + Stream Comments!
  const handleSendTask = async () => {
    const txt = promptInput.trim();
    if (!txt || sending) return;
    setPromptInput('');
    const now = Date.now();
    bossSpeakRef.current = now + 4000;
    writingUntilRef.current = now + 6500;
    setIsWritingPhase(true);
    setAcceptedSpeaker(null); // Reset previous head card for the new question/decision!
    setWhisperIds([]);

    setLiveComments(prev => [
      { id: 'b_' + now, name: 'Boss Maruf', text: txt, isBoss: true },
      ...prev
    ].slice(0, 40));

    if (typeof onSendPrompt === 'function') {
      onSendPrompt(txt).catch(() => {});
    }

    // Active unmuted seated AIs deliberate, write on notepad, and raise hands sequentially!
    const active = seatedRef.current.filter(s => !mutedRef.current.has(s.id));
    setTimeout(() => setIsWritingPhase(false), 6600);

    active.forEach((s, idx) => {
      setTimeout(() => {
        const m = rosterRef.current.find(x => x.id === s.id);
        const replyTxt = m?.latestReply?.text || `বস, "${txt.slice(0, 55)}" নিয়ে আমার প্ল্যান ও নোটপ্যাড রেডি আছে — অনুমতি দিলে বলছি!`;
        setLiveComments(prev => [
          { id: `c_${Date.now()}_${idx}`, name: m?.name || s.id, badge: m?.badge || 'AI', text: replyTxt },
          ...prev
        ].slice(0, 40));
        setRaisedQueue(prev => {
          if (prev.some(r => r.id === s.id)) return prev;
          return [...prev, { id: s.id, name: m?.name || s.id, badge: m?.badge || 'AI', text: replyTxt, ts: Date.now() }];
        });
      }, 1500 + idx * 850);
    });
  };

  const setJoy = (dir, active) => {
    joyInputRef.current[dir] = active;
    if (!active) savePermanentCamera(camRef.current);
  };

  // 3D WebGL Engine
  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    const width = el.clientWidth || window.innerWidth;
    const height = el.clientHeight || window.innerHeight;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x090b1a);
    scene.fog = new THREE.FogExp2(0x090b1a, 0.034);

    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 80);
    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.2;
    el.innerHTML = '';
    el.appendChild(renderer.domElement);

    scene.add(new THREE.AmbientLight(0xe9d5ff, 0.75));
    const keyLight = new THREE.DirectionalLight(0xffffff, 1.38);
    keyLight.position.set(5, 11, 6);
    scene.add(keyLight);

    const purpleRim = new THREE.PointLight(0x8b5cf6, 2.2, 22);
    purpleRim.position.set(-5, 5.5, -4);
    scene.add(purpleRim);

    const tealRim = new THREE.PointLight(0x14b8a6, 1.25, 20);
    tealRim.position.set(5, 4.5, 4);
    scene.add(tealRim);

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

    const doorArch = new THREE.Mesh(
      new THREE.BoxGeometry(1.7, 2.6, 0.12),
      new THREE.MeshStandardMaterial({ color: 0x1e1b4b, emissive: 0x6d28d9, emissiveIntensity: 0.35 })
    );
    doorArch.position.set(0, 1.3, -7.8);
    scene.add(doorArch);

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

    // Boss Maruf Head Chair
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

    // 7 Executive Chairs
    const totalSlots = 7;
    const seatCoords = [];
    for (let idx = 0; idx < totalSlots; idx++) {
      const angle = Math.PI + ((idx - (totalSlots - 1) / 2) * (Math.PI * 1.28 / (totalSlots - 1)));
      const sx = Math.sin(angle) * 3.65;
      const sz = Math.cos(angle) * 2.75;
      const nx = Math.sin(angle) * 2.45;
      const nz = Math.cos(angle) * 1.78;
      seatCoords.push({ seatPos: new THREE.Vector3(sx, 0, sz), notePos: new THREE.Vector3(nx, 1.005, nz) });

      const ch = createChairMesh(false);
      ch.position.set(sx, 0, sz);
      ch.lookAt(0, 0, 0);
      scene.add(ch);
    }

    const palette = [0x8b5cf6, 0x06b6d4, 0x10b981, 0xf43f5e, 0x6366f1, 0xec4899, 0xf59e0b];
    const clickableMeshes = [];
    const activeActors = [];

    seatedList.forEach(({ id: mid, seatIdx }) => {
      const m = rosterRef.current.find(x => x.id === mid) || { id: mid, name: mid, badge: 'AI', shortRoleBn: 'TrustPay AI' };
      const slot = seatCoords[seatIdx] || seatCoords[0];
      const isTom = m.id === 'ai_tom';
      const accentHex = isTom ? 0xa855f7 : palette[seatIdx % palette.length];

      const actor = createHumanoidBody({
        colorHex: isTom ? 0x312e81 : 0x1e293b,
        accentHex,
        isTom
      });
      const meta = animMetaRef.current[m.id];
      actor.body.position.copy(meta?.currentPos || meta?.fromPos || new THREE.Vector3(0, 0, -7.2));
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
        name: m.name,
        badge: isTom ? 'ASSISTANT' : (m.badge || 'AI'),
        introText: `আসসালামু আলাইকুম বস! আমি ${m.name} — ${m.shortRoleBn || m.title || 'TrustPay Specialist'}।`,
        seatPos: slot.seatPos,
        notePos: slot.notePos,
        accentHex,
        ...actor,
        ...kit
      });
    });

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

    const isMobile = window.innerWidth < 900;
    const FRAME_MS = isMobile ? (1000 / 60) : (1000 / 30);
    let lastDraw = 0;
    let frameTick = 0;
    let rafId = 0;
    const exitDoor = new THREE.Vector3(0, 0, -7.5);

    const animate = (now) => {
      rafId = requestAnimationFrame(animate);
      if (now - lastDraw < FRAME_MS) return;
      const dt = Math.min(0.05, (now - lastDraw) / 1000 || 0.033);
      lastDraw = now;
      const t = now * 0.001;
      const wallNow = Date.now();

      holoDisc.rotation.y = t * 0.5;

      // 4-Button Drone Joystick Camera Control (ZERO Auto-Rotate!)
      const j = joyInputRef.current;
      let moved = false;
      if (j.left)  { camRef.current.yaw -= 1.15 * dt; moved = true; }
      if (j.right) { camRef.current.yaw += 1.15 * dt; moved = true; }
      if (j.up)    { camRef.current.pitch = Math.min(1.18, camRef.current.pitch + 0.85 * dt); moved = true; }
      if (j.down)  { camRef.current.pitch = Math.max(0.22, camRef.current.pitch - 0.85 * dt); moved = true; }
      if (moved) savePermanentCamera(camRef.current);

      const { yaw, pitch, dist } = camRef.current;
      const horiz = Math.cos(pitch) * dist;
      camera.position.set(Math.sin(yaw) * horiz, 1.2 + Math.sin(pitch) * dist, Math.cos(yaw) * horiz);
      camera.lookAt(0, 1.0, 0.25);

      // Boss Animation
      if (wallNow < bossSpeakRef.current) {
        bossBody.leftArmPivot.rotation.x = -0.35 + Math.sin(t * 7) * 0.4;
        bossBody.rightArmPivot.rotation.x = -0.35 + Math.cos(t * 7) * 0.4;
      } else {
        bossBody.leftArmPivot.rotation.x = Math.sin(t * 1.2) * 0.04;
        bossBody.rightArmPivot.rotation.x = Math.cos(t * 1.2) * 0.04;
      }

      const isWritingNow = wallNow < writingUntilRef.current;
      const isClapActive = wallNow < clappingStateRef.current.until;
      const praisedId = clappingStateRef.current.praisedId;

      // Compute Whisper Huddle Center if 2-3 AIs are whispering together!
      const whisperActors = activeActors.filter(a => whisperRef.current.has(a.id));
      const whisperCenter = new THREE.Vector3();
      if (whisperActors.length >= 2) {
        whisperActors.forEach(a => whisperCenter.add(a.seatPos));
        whisperCenter.divideScalar(whisperActors.length);
        whisperCenter.y = 1.35;
      }

      activeActors.forEach((a, idx) => {
        const meta = animMetaRef.current[a.id] || { mode: 'seated', startedAt: 0, introUntil: 0 };
        const elapsed = Math.max(0, (wallNow - (meta.startedAt || 0)) / 1000);
        const isMuted = mutedRef.current.has(a.id);
        const isRaised = raisedIdsRef.current.has(a.id) && !isMuted;
        const isWhispering = whisperRef.current.has(a.id) && whisperActors.length >= 2 && !isMuted;

        if (meta.mode === 'walk_out') {
          const p = Math.min(1, elapsed / 1.8);
          a.body.position.lerpVectors(meta.fromPos || a.seatPos, exitDoor, p);
          a.body.position.y = Math.abs(Math.sin(t * 10 + idx)) * 0.08;
          a.body.lookAt(exitDoor.x, 0, exitDoor.z);
          a.leftLegPivot.rotation.x = Math.sin(t * 10 + idx) * 0.55;
          a.rightLegPivot.rotation.x = -Math.sin(t * 10 + idx) * 0.55;
          a.deskKit.visible = false;
        } else if ((meta.mode === 'walk_in' && elapsed < 2.0) || (meta.mode === 'move_seat' && elapsed < 1.6)) {
          const dur = meta.mode === 'walk_in' ? 2.0 : 1.6;
          const p = Math.min(1, elapsed / dur);
          const ease = 1 - Math.pow(1 - p, 3);
          a.body.position.lerpVectors(meta.fromPos || new THREE.Vector3(0, 0, -7.2), a.seatPos, ease);
          a.body.position.y = Math.abs(Math.sin(t * 9 + idx)) * 0.08;
          a.body.lookAt(a.seatPos.x, 0, a.seatPos.z);
          a.leftLegPivot.rotation.x = Math.sin(t * 9 + idx) * 0.55;
          a.rightLegPivot.rotation.x = -Math.sin(t * 9 + idx) * 0.55;
          a.leftArmPivot.rotation.x = -Math.sin(t * 9 + idx) * 0.4;
          a.rightArmPivot.rotation.x = Math.sin(t * 9 + idx) * 0.4;
          a.deskKit.visible = false;
        } else {
          // SEATED IN ASSIGNED CHAIR!
          meta.mode = 'seated';
          a.body.position.copy(a.seatPos);
          a.body.position.y = 0;
          a.body.lookAt(0, 0, 0);
          a.leftLegPivot.rotation.x = -1.25;
          a.rightLegPivot.rotation.x = -1.25;
          a.deskKit.visible = true;

          // Reset arm Z angles before state animations
          a.leftArmPivot.rotation.z = 0;
          a.rightArmPivot.rotation.z = 0;

          if (isClapActive && a.id !== praisedId) {
            // EVERYONE ELSE CLAPS THEIR HANDS TOGETHER IN 3D FOR THE PRAISED AI!
            const clapOsc = Math.abs(Math.sin(t * 13 + idx));
            a.headPivot.lookAt(BOSS_HEAD_POS);
            a.leftArmPivot.rotation.x = -0.95;
            a.rightArmPivot.rotation.x = -0.95;
            a.leftArmPivot.rotation.z = 0.28 + clapOsc * 0.28;
            a.rightArmPivot.rotation.z = -0.28 - clapOsc * 0.28;
            a.penPivot.position.set(0.14, 0.032, 0.02);
          } else if (isWhispering) {
            // 2 OR 3 AIs LEAN HEADS TOWARD EACH OTHER & WHISPER!
            a.headPivot.lookAt(whisperCenter);
            a.body.position.lerp(new THREE.Vector3(whisperCenter.x, 0, whisperCenter.z), 0.12);
            a.rightArmPivot.rotation.x = -0.55;
            a.leftArmPivot.rotation.x = -0.35;
          } else if (isRaised) {
            // HAND RAISED HIGH WAITING FOR BOSS'S ACCEPT IN LEFT PANEL!
            a.headPivot.lookAt(BOSS_HEAD_POS);
            a.rightArmPivot.rotation.x = -2.85 + Math.sin(t * 4 + idx) * 0.08;
            a.leftArmPivot.rotation.x = -0.15;
            a.penPivot.position.set(0.14, 0.032, 0.02);
          } else if (isWritingNow && !isMuted) {
            // WRITING ON 3D NOTEPAD WITH 3D PEN!
            a.headPivot.lookAt(BOSS_HEAD_POS);
            a.headPivot.rotation.x += 0.28;
            a.rightArmPivot.rotation.x = -0.85 + Math.sin(t * 11 + idx) * 0.14;
            a.rightArmPivot.rotation.z = -0.15 + Math.cos(t * 8 + idx) * 0.12;
            a.leftArmPivot.rotation.x = -0.45;
            a.penPivot.position.x = Math.sin(t * 7.5 + idx) * 0.13;
            a.penPivot.position.z = -0.05 + ((Math.sin(t * 2.1 + idx) + 1) * 0.07);
            a.penPivot.position.y = 0.085 + Math.abs(Math.sin(t * 14 + idx)) * 0.02;
            a.penPivot.rotation.z = -0.45 + Math.sin(t * 9 + idx) * 0.18;
            a.padMat.emissive.setHex(a.accentHex);
            a.padMat.emissiveIntensity = 0.24;
          } else {
            // Attentive seated watching Boss Maruf (or quiet muted posture)
            a.headPivot.lookAt(BOSS_HEAD_POS);
            if (isMuted) a.headPivot.rotation.x += 0.22;
            a.rightArmPivot.rotation.x = isMuted ? -0.35 : (-0.15 + Math.sin(t * 1.4 + idx) * 0.04);
            a.leftArmPivot.rotation.x = isMuted ? -0.35 : (-0.15 + Math.cos(t * 1.4 + idx) * 0.04);
            a.penPivot.position.set(0.14, 0.032, 0.02);
            a.penPivot.rotation.set(0, 0, 0);
            a.padMat.emissive.setHex(0x000000);
            a.padMat.emissiveIntensity = 0;
          }
        }
        meta.currentPos = a.body.position.clone();
        animMetaRef.current[a.id] = meta;
      });

      renderer.render(scene, camera);

      // Update Projected Overlays: ONLY Accepted Speaker gets head card (or brief 6s intro!), plus subtle clickable Notepad pins!
      frameTick++;
      if (frameTick % 3 === 0) {
        const w = el.clientWidth || window.innerWidth;
        const h = el.clientHeight || window.innerHeight;
        const items = [];

        const bp = new THREE.Vector3(0, 2.02, 2.92).project(camera);
        if (bp.z < 1) {
          items.push({ id: 'boss_maruf', type: 'boss', name: 'Boss Maruf', badge: 'OWNER', x: Math.round((bp.x * 0.5 + 0.5) * w), y: Math.round((-bp.y * 0.5 + 0.5) * h) });
        }

        const acc = acceptedSpeakerRef.current;
        for (const a of activeActors) {
          const meta = animMetaRef.current[a.id] || {};
          const seated = meta.mode === 'seated';
          const showIntro = seated && wallNow < (meta.introUntil || 0);
          const isAcceptedHead = acc && acc.id === a.id;
          const isRaised = raisedIdsRef.current.has(a.id);
          const isWhispering = whisperRef.current.has(a.id);
          const isClapping = isClapActive && a.id !== praisedId;
          const isMuted = mutedRef.current.has(a.id);

          const hp = new THREE.Vector3(a.body.position.x, a.body.position.y + 1.98, a.body.position.z).project(camera);
          if (hp.z < 1) {
            items.push({
              id: a.id,
              type: 'ai',
              name: a.name,
              badge: `C${a.seatIdx + 1} · ${a.badge}`,
              headCardText: isAcceptedHead ? acc.text : (showIntro ? a.introText : ''),
              statusChip: isClapping ? '👏 Clapping!' : isWhispering ? '🤫 Whispering' : isRaised ? '✋ Hand Raised' : isMuted ? '🔇 Muted' : '',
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
                writing: isWritingNow && !isMuted,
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
  }, [seatedList, bossFaceUrl]);

  const activeNotepadMember = allRoster.find(m => m.id === selectedNotepadId) || null;
  const notepadItems = Array.isArray(activeNotepadMember?.workspace?.items) ? activeNotepadMember.workspace.items : [];
  const latestReplyText = activeNotepadMember?.latestReply?.text || liveComments.find(c => c.name === activeNotepadMember?.name)?.text || '';

  // RENDER VIA REACT PORTAL DIRECTLY TO document.body -> 100% TRUE EDGE-TO-EDGE FULLSCREEN!
  return createPortal(
    <div ref={rootRef} className="fixed inset-0 z-[9999] bg-[#090b1a] text-white flex flex-col overflow-hidden select-none">
      {/* 3D WebGL Canvas */}
      <div ref={mountRef} className="absolute inset-0 w-full h-full" />

      {/* Projected Nameplates, Accepted Speaker Head Card ONLY, Status Chips & Clickable Notepad Pins */}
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
              >
                <BookOpen size={10} /> {it.writing ? 'Writing...' : 'Notepad'}
              </button>
            );
          }

          return (
            <div
              key={it.id}
              style={{ left: `${it.x}px`, top: `${it.y}px`, transform: 'translate(-50%, -100%)' }}
              className="absolute flex flex-col items-center max-w-[230px]"
            >
              {it.headCardText ? (
                <div className="mb-1.5 px-3 py-2 rounded-2xl bg-slate-950/90 backdrop-blur-md border border-violet-400/65 text-[11px] leading-snug text-white shadow-2xl">
                  {it.headCardText}
                </div>
              ) : null}
              {it.statusChip ? (
                <div className="mb-1 px-2 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[9.5px] font-black shadow animate-bounce">
                  {it.statusChip}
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

      {/* TOP BAR (TRUE FULLSCREEN BUTTON + FACE UPLOAD + EXIT) */}
      <div className="relative z-20 px-4 pt-3.5 flex items-center justify-between gap-2 pointer-events-none">
        <div className="pointer-events-auto flex items-center gap-2">
          <div className="flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-slate-950/80 backdrop-blur-xl border border-violet-500/35">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
            <span className="text-xs font-black">LIVE 3D</span>
            <span className="text-[11px] font-bold text-violet-300">· {seatedList.length}/7 Seated</span>
          </div>
          <button
            type="button"
            onClick={() => setLeftPanelOpen(v => !v)}
            className="px-3 py-1.5 rounded-full bg-slate-950/80 border border-white/15 text-[11px] font-extrabold text-slate-200 cursor-pointer"
          >
            ✋ Raise ({raisedQueue.length}) &amp; Feed
          </button>
        </div>

        {praiseBanner && (
          <div className="pointer-events-auto px-4 py-1.5 rounded-full bg-gradient-to-r from-amber-400 to-yellow-300 text-slate-950 text-xs font-black shadow-xl animate-bounce">
            {praiseBanner}
          </div>
        )}

        <div className="pointer-events-auto flex items-center gap-2">
          <button
            type="button"
            onClick={() => setRightPanelOpen(v => !v)}
            className="px-3 py-1.5 rounded-full bg-slate-950/80 border border-white/15 text-[11px] font-extrabold text-slate-200 cursor-pointer"
          >
            🎛️ AI Control
          </button>

          <label className="px-3 py-1.5 rounded-full text-[11px] font-extrabold border border-amber-400/40 bg-amber-500/15 text-amber-300 cursor-pointer inline-flex items-center gap-1">
            <Upload size={12} /> My Face
            <input type="file" accept="image/*" className="hidden" onChange={handleFaceUpload} />
          </label>

          <button
            type="button"
            onClick={toggleFullscreen}
            className="w-9 h-9 rounded-full bg-slate-950/80 border border-violet-400/40 hover:bg-violet-600 text-white flex items-center justify-center cursor-pointer"
            title="Toggle OS Fullscreen"
          >
            {isBrowserFs ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
          </button>

          <button
            type="button"
            onClick={() => {
              savePermanentCamera(camRef.current);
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

      {/* LEFT PANEL: RAISE HAND QUEUE + LIVE COMMENTS STREAM */}
      {leftPanelOpen && (
        <div className="fixed left-4 top-16 bottom-24 z-20 w-[275px] flex flex-col gap-2.5 pointer-events-none">
          {/* RAISE HAND SECTION */}
          <div className="pointer-events-auto rounded-3xl bg-slate-950/82 backdrop-blur-xl border border-amber-400/35 p-3 space-y-2 max-h-[42%] overflow-y-auto custom-scrollbar">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-black text-amber-300 inline-flex items-center gap-1.5">
                <Hand size={13} /> Raise Hand ({raisedQueue.length})
              </span>
              {acceptedSpeaker && (
                <button
                  type="button"
                  onClick={() => setAcceptedSpeaker(null)}
                  className="text-[10px] font-bold text-slate-400 hover:text-white cursor-pointer"
                >
                  Clear Card
                </button>
              )}
            </div>
            {raisedQueue.length === 0 ? (
              <div className="text-[10.5px] text-slate-400 py-1">কোনো AI এখনো হাত তোলেনি। প্রশ্ন করলে সবাই হাত তুলবে।</div>
            ) : raisedQueue.map((r, i) => (
              <div key={r.id} className="p-2 rounded-2xl bg-white/[0.05] border border-white/10 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-[11px] font-black text-white truncate">#{i + 1} {r.name}</div>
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
          <div className="pointer-events-auto flex-1 rounded-3xl bg-slate-950/80 backdrop-blur-xl border border-violet-500/30 p-3 flex flex-col min-h-0">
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
                  <span className="font-black text-[10px] text-violet-300 block">{c.name}</span>
                  {c.text}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* RIGHT PANEL: AI CHAIR MOVE + WHISPER + SABBAS (APPLAUSE) + MUTE + KICK */}
      {rightPanelOpen && (
        <div className="fixed right-4 top-16 bottom-48 z-20 w-[265px] rounded-3xl bg-slate-950/82 backdrop-blur-xl border border-violet-500/35 p-3 flex flex-col gap-2 pointer-events-auto">
          <div className="flex items-center justify-between shrink-0">
            <span className="text-[11px] font-black text-violet-300 inline-flex items-center gap-1.5">
              <Users size={13} /> AI Seat Control
            </span>
            <button
              type="button"
              onClick={triggerWhisperHuddle}
              disabled={seatedList.length < 2}
              className={`px-2.5 py-1 rounded-full text-[10px] font-black cursor-pointer disabled:opacity-40 ${
                whisperIds.length > 0 ? 'bg-amber-400 text-slate-950' : 'bg-violet-600/40 text-violet-200 border border-violet-400/40'
              }`}
              title="2-3 AI কানে কানে কথা বলবে"
            >
              🤫 {whisperIds.length > 0 ? 'Stop Whisper' : 'Whisper'}
            </button>
          </div>

          <div className="flex-1 overflow-y-auto space-y-2 custom-scrollbar pr-1">
            {seatedList.length === 0 ? (
              <div className="text-[11px] text-slate-400 py-4 text-center">নিচে বামপাশের <b>+ Invite</b> বাটন দিয়ে AI-দের ডাকুন।</div>
            ) : seatedList.map(({ id, seatIdx }) => {
              const m = allRoster.find(x => x.id === id);
              const isMuted = mutedIds.includes(id);
              const isKicking = kickingIds.includes(id);
              const occupied = new Set(seatedList.map(s => s.seatIdx));
              return (
                <div key={id} className="p-2.5 rounded-2xl bg-white/[0.05] border border-white/10 space-y-2">
                  <div className="flex items-center justify-between gap-1">
                    <div className="text-xs font-black text-white truncate">
                      {m?.name || id} <span className="text-[10px] text-violet-300">· Chair {seatIdx + 1}</span>
                    </div>
                  </div>

                  {/* Quick Actions: Sabbas (Applause!), Mute, Kick */}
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
                      title="চুপ করান / আনমিউট"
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

                  {/* Move Chair Selector (1–7) */}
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
                          className={`w-6 h-5 rounded-md text-[9.5px] font-black transition-all ${
                            isHere
                              ? 'bg-violet-600 text-white'
                              : taken
                                ? 'bg-white/5 text-slate-600 cursor-not-allowed'
                                : 'bg-white/10 hover:bg-violet-500 text-slate-200 cursor-pointer'
                          }`}
                          title={isHere ? 'Current chair' : taken ? 'Occupied' : `Move to Chair ${idx + 1}`}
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
      )}

      {/* FLOATING INVITE BUTTON AT BOTTOM-LEFT (EXACTLY AS BOSS REQUESTED!) */}
      <button
        type="button"
        onClick={() => setInviteOpen(true)}
        className="fixed left-5 bottom-5 z-30 px-4 py-3 rounded-full bg-gradient-to-r from-violet-600 via-purple-600 to-fuchsia-600 text-white text-xs font-black shadow-2xl shadow-violet-600/50 inline-flex items-center gap-2 cursor-pointer hover:scale-105 active:scale-95 transition-transform"
      >
        <UserPlus size={16} /> Invite AI
      </button>

      {/* 4-BUTTON PERMANENT DRONE CAMERA JOYSTICK AT BOTTOM-RIGHT */}
      <div className="fixed right-5 bottom-5 z-30 flex flex-col items-center gap-1 pointer-events-auto">
        <div className="px-2 py-0.5 rounded-full bg-slate-950/80 border border-violet-500/35 text-[9px] font-black text-violet-300">
          DRONE CAM
        </div>
        <div className="p-2 rounded-3xl bg-slate-950/85 backdrop-blur-xl border border-violet-500/35 shadow-2xl grid grid-cols-3 grid-rows-3 gap-1 w-[118px] h-[118px]">
          <div />
          <button type="button" onMouseDown={() => setJoy('up', true)} onMouseUp={() => setJoy('up', false)} onMouseLeave={() => setJoy('up', false)} onTouchStart={() => setJoy('up', true)} onTouchEnd={() => setJoy('up', false)} className="rounded-xl bg-white/10 hover:bg-violet-600 text-white flex items-center justify-center cursor-pointer"><ChevronUp size={16} /></button>
          <div />
          <button type="button" onMouseDown={() => setJoy('left', true)} onMouseUp={() => setJoy('left', false)} onMouseLeave={() => setJoy('left', false)} onTouchStart={() => setJoy('left', true)} onTouchEnd={() => setJoy('left', false)} className="rounded-xl bg-white/10 hover:bg-violet-600 text-white flex items-center justify-center cursor-pointer"><ChevronLeft size={16} /></button>
          <div className="rounded-full bg-violet-600/30 border border-violet-400/50 flex items-center justify-center"><span className="w-2 h-2 rounded-full bg-violet-400" /></div>
          <button type="button" onMouseDown={() => setJoy('right', true)} onMouseUp={() => setJoy('right', false)} onMouseLeave={() => setJoy('right', false)} onTouchStart={() => setJoy('right', true)} onTouchEnd={() => setJoy('right', false)} className="rounded-xl bg-white/10 hover:bg-violet-600 text-white flex items-center justify-center cursor-pointer"><ChevronRight size={16} /></button>
          <div />
          <button type="button" onMouseDown={() => setJoy('down', true)} onMouseUp={() => setJoy('down', false)} onMouseLeave={() => setJoy('down', false)} onTouchStart={() => setJoy('down', true)} onTouchEnd={() => setJoy('down', false)} className="rounded-xl bg-white/10 hover:bg-violet-600 text-white flex items-center justify-center cursor-pointer"><ChevronDown size={16} /></button>
          <div />
        </div>
      </div>

      {/* CENTER BOTTOM COMMAND BAR */}
      <div className="relative z-20 mt-auto pb-5 px-4 flex justify-center pointer-events-none">
        <div className="pointer-events-auto w-full max-w-xl p-1.5 rounded-full bg-slate-950/88 backdrop-blur-xl border border-violet-500/40 flex items-center gap-2 shadow-2xl">
          <input
            type="text"
            value={promptInput}
            onChange={(e) => setPromptInput(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') handleSendTask(); }}
            placeholder={seatedList.length === 0 ? 'নিচে বামের "Invite AI" দিয়ে AI-দের ডাকুন...' : 'প্রশ্ন বা কাজ দিন — AI-রা লিখে হাত তুলবে...'}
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

      {/* INVITE MODAL */}
      {inviteOpen && (
        <div className="fixed inset-0 z-40 bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-4" onClick={() => setInviteOpen(false)}>
          <div className="w-full max-w-md rounded-[28px] bg-[#111022] border border-violet-500/35 p-5 space-y-4 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-black text-white flex items-center gap-2"><Sparkles size={16} className="text-violet-400" /> Invite AI</h3>
                <p className="text-[11px] text-slate-400 mt-0.5">ইনভাইট করলেই হেঁটে এসে চেয়ারে বসে নিজের পরিচয় দেবে!</p>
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
        <div className="fixed inset-0 z-40 bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-4" onClick={() => setSelectedNotepadId(null)}>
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
