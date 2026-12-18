import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  Camera,
  Video,
  Send,
  X,
  Upload,
  Sparkles,
  Crown,
  Radio
} from 'lucide-react';

const CAMERA_PRESETS = [
  { id: 'drone', label: '🚁 Drone Orbit' },
  { id: 'cctv1', label: '📹 CCTV-01' },
  { id: 'cctv2', label: '📹 CCTV-02' },
  { id: 'boss', label: '👑 Boss POV' }
];

function createAvatarCharacter({ colorHex, accentHex, isBoss = false, isTom = false, faceDataUrl = null }) {
  const group = new THREE.Group();

  // Executive Chair
  const chairMat = new THREE.MeshStandardMaterial({ color: isBoss ? 0x3b0764 : 0x1e293b, roughness: 0.45, metalness: 0.25 });
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.1, 0.62), chairMat);
  seat.position.set(0, 0.52, -0.05);
  group.add(seat);
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.85, 0.1), chairMat);
  back.position.set(0, 0.96, -0.34);
  group.add(back);
  const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.5, 12), new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.7, roughness: 0.25 }));
  leg.position.set(0, 0.26, -0.05);
  group.add(leg);

  // Sculpted Torso (Executive Suit)
  const suitMat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.42, metalness: 0.22 });
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.62, 16), suitMat);
  torso.position.set(0, 0.88, 0);
  group.add(torso);

  // Subtle Chest Accent Emblem
  const emblemMat = new THREE.MeshStandardMaterial({ color: accentHex, emissive: accentHex, emissiveIntensity: 0.55, roughness: 0.2 });
  const tie = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.28, 0.05), emblemMat);
  tie.position.set(0, 0.92, 0.25);
  group.add(tie);

  // Articulated Left & Right Arms (Pivoted at shoulders so they wave/gesture when speaking!)
  const armMat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.45 });
  const handMat = new THREE.MeshStandardMaterial({ color: isBoss ? 0xf1c27d : 0xe2e8f0, roughness: 0.5 });

  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(-0.31, 1.12, 0);
  const lUpper = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.065, 0.46, 12), armMat);
  lUpper.position.set(0, -0.2, 0.1);
  lUpper.rotation.x = -0.55;
  leftArmPivot.add(lUpper);
  const lHand = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 12), handMat);
  lHand.position.set(0, -0.38, 0.24);
  leftArmPivot.add(lHand);
  group.add(leftArmPivot);

  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(0.31, 1.12, 0);
  const rUpper = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.065, 0.46, 12), armMat);
  rUpper.position.set(0, -0.2, 0.1);
  rUpper.rotation.x = -0.55;
  rightArmPivot.add(rUpper);
  const rHand = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 12), handMat);
  rHand.position.set(0, -0.38, 0.24);
  rightArmPivot.add(rHand);
  group.add(rightArmPivot);

  // Head Group
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 1.38, 0);
  const headMat = new THREE.MeshStandardMaterial({
    color: isBoss ? 0xf1c27d : (isTom ? 0xf8fafc : 0xe2e8f0),
    roughness: 0.35,
    metalness: isBoss ? 0.05 : 0.25
  });
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 24, 24), headMat);
  headPivot.add(head);

  if (isBoss && faceDataUrl) {
    const texLoader = new THREE.TextureLoader();
    texLoader.load(faceDataUrl, (tex) => {
      tex.colorSpace = THREE.SRGBColorSpace;
      const facePlane = new THREE.Mesh(
        new THREE.CircleGeometry(0.18, 28),
        new THREE.MeshBasicMaterial({ map: tex })
      );
      facePlane.position.set(0, 0.01, 0.215);
      headPivot.add(facePlane);
    });
  } else {
    // Sleek glowing visor eyes for AI / Tom or clean eyes for Boss default
    const visor = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.07, 0.06),
      new THREE.MeshStandardMaterial({ color: accentHex, emissive: accentHex, emissiveIntensity: 0.85, roughness: 0.1 })
    );
    visor.position.set(0, 0.03, 0.19);
    headPivot.add(visor);
  }

  // Crown ring for Boss or Tom
  if (isBoss || isTom) {
    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(0.17, 0.022, 10, 28),
      new THREE.MeshStandardMaterial({ color: isBoss ? 0xf59e0b : 0xa855f7, emissive: isBoss ? 0xf59e0b : 0x7c3aed, emissiveIntensity: 0.7 })
    );
    halo.rotation.x = Math.PI / 2;
    halo.position.set(0, 0.26, 0);
    headPivot.add(halo);
  }

  group.add(headPivot);

  return { group, leftArmPivot, rightArmPivot, headPivot };
}

export default function Boardroom3DStage({
  members = [],
  tablePrompt = '',
  onSendPrompt,
  onClose,
  sending = false
}) {
  const mountRef = useRef(null);
  const [camMode, setCamMode] = useState('drone');
  const camModeRef = useRef('drone');
  const [promptInput, setPromptInput] = useState('');
  const [bossSpeakingUntil, setBossSpeakingUntil] = useState(0);
  const bossSpeakRef = useRef(0);
  const [bossFaceUrl, setBossFaceUrl] = useState(() => localStorage.getItem('tp_boss_3d_face') || '');
  const [bubbles, setBubbles] = useState([]);
  const [clockText, setClockText] = useState('');

  useEffect(() => { camModeRef.current = camMode; }, [camMode]);
  useEffect(() => { bossSpeakRef.current = bossSpeakingUntil; }, [bossSpeakingUntil]);

  useEffect(() => {
    const iv = setInterval(() => {
      setClockText(new Date().toLocaleTimeString('en-GB', { hour12: false }));
    }, 1000);
    setClockText(new Date().toLocaleTimeString('en-GB', { hour12: false }));
    return () => clearInterval(iv);
  }, []);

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

  const handleSend = async () => {
    const txt = promptInput.trim();
    if (!txt || sending) return;
    setPromptInput('');
    setBossSpeakingUntil(Date.now() + 6500);
    if (typeof onSendPrompt === 'function') {
      await onSendPrompt(txt);
    }
  };

  // Build & animate real Three.js 3D Executive Boardroom!
  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    const width = el.clientWidth || window.innerWidth;
    const height = el.clientHeight || window.innerHeight;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x090d1e);
    scene.fog = new THREE.FogExp2(0x090d1e, 0.042);

    const camera = new THREE.PerspectiveCamera(46, width / height, 0.1, 80);
    camera.position.set(0, 5.2, 8.2);

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    el.innerHTML = '';
    el.appendChild(renderer.domElement);

    // Studio & Architectural Lighting
    scene.add(new THREE.AmbientLight(0xd8b4fe, 0.65));
    const keyLight = new THREE.DirectionalLight(0xffffff, 1.35);
    keyLight.position.set(5, 10, 6);
    scene.add(keyLight);

    const purpleRim = new THREE.PointLight(0x8b5cf6, 2.2, 20);
    purpleRim.position.set(-5, 5, -4);
    scene.add(purpleRim);

    const cyanRim = new THREE.PointLight(0x06b6d4, 1.4, 18);
    cyanRim.position.set(5, 4.5, 4);
    scene.add(cyanRim);

    // Reflective Executive Floor + Subtle Grid Ring
    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(15, 64),
      new THREE.MeshStandardMaterial({ color: 0x0d132b, roughness: 0.35, metalness: 0.4 })
    );
    floor.rotation.x = -Math.PI / 2;
    scene.add(floor);

    const floorRing = new THREE.Mesh(
      new THREE.RingGeometry(4.6, 4.72, 64),
      new THREE.MeshBasicMaterial({ color: 0x7c3aed, transparent: true, opacity: 0.45, side: THREE.DoubleSide })
    );
    floorRing.rotation.x = -Math.PI / 2;
    floorRing.position.y = 0.01;
    scene.add(floorRing);

    // Glossy Executive Oval Conference Table
    const tableTop = new THREE.Mesh(
      new THREE.CylinderGeometry(2.55, 2.55, 0.14, 48),
      new THREE.MeshStandardMaterial({ color: 0x151c3a, roughness: 0.18, metalness: 0.55 })
    );
    tableTop.scale.set(1.22, 1, 0.85);
    tableTop.position.set(0, 0.92, 0);
    scene.add(tableTop);

    const tableTrim = new THREE.Mesh(
      new THREE.TorusGeometry(2.56, 0.03, 12, 64),
      new THREE.MeshStandardMaterial({ color: 0x8b5cf6, emissive: 0x7c3aed, emissiveIntensity: 0.7 })
    );
    tableTrim.rotation.x = Math.PI / 2;
    tableTrim.scale.set(1.22, 0.85, 1);
    tableTrim.position.set(0, 0.94, 0);
    scene.add(tableTrim);

    const tableBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.95, 1.25, 0.88, 32),
      new THREE.MeshStandardMaterial({ color: 0x0b1024, roughness: 0.5, metalness: 0.4 })
    );
    tableBase.position.set(0, 0.44, 0);
    scene.add(tableBase);

    // Glowing TrustPay Center Hologram Disc
    const holoDisc = new THREE.Mesh(
      new THREE.CylinderGeometry(0.62, 0.62, 0.03, 36),
      new THREE.MeshStandardMaterial({ color: 0x7c3aed, emissive: 0x8b5cf6, emissiveIntensity: 0.9, transparent: true, opacity: 0.85 })
    );
    holoDisc.position.set(0, 1.01, 0);
    scene.add(holoDisc);

    // Place Sculpted 3D Characters Around Table
    const avatars = [];

    // 1. Boss Maruf at Head of Table (z = +2.85)
    const bossAv = createAvatarCharacter({
      colorHex: 0x1e1b4b,
      accentHex: 0xf59e0b,
      isBoss: true,
      faceDataUrl: bossFaceUrl || null
    });
    bossAv.group.position.set(0, 0, 2.85);
    bossAv.group.lookAt(0, 0, 0);
    scene.add(bossAv.group);
    avatars.push({
      id: 'boss_maruf',
      name: 'Boss Maruf',
      badge: 'OWNER',
      isBoss: true,
      reply: tablePrompt || '',
      anchor: new THREE.Vector3(0, 2.02, 2.85),
      ...bossAv
    });

    // 2. Seated AI Members (up to 8 around oval)
    const displayList = (members.length > 0 ? members : [
      { id: 'ai_tom', name: 'Tom', badge: 'ASSISTANT', latestReply: { text: 'আমি রেডি বস!' } },
      { id: 'ai_rex', name: 'Rex VSG', badge: 'VAULT' },
      { id: 'ai_vex', name: 'Vex NCA', badge: '50-RULE' },
      { id: 'ai_kael', name: 'Kael UBG', badge: 'SHIELD' },
      { id: 'ai_nyx', name: 'Nyx BGA', badge: 'BUY' },
      { id: 'ai_orin', name: 'Orin SBA', badge: 'DEPOSIT' }
    ]).slice(0, 8);

    const palette = [0x7c3aed, 0x06b6d4, 0x10b981, 0xf43f5e, 0x6366f1, 0xec4899, 0x14b8a6, 0xf59e0b];
    displayList.forEach((m, idx) => {
      const total = displayList.length;
      // Distribute nicely along the far arc (-145deg to +145deg around back of table)
      const angle = Math.PI + ((idx - (total - 1) / 2) * (Math.PI * 1.25 / Math.max(total - 1, 1)));
      const x = Math.sin(angle) * 3.55;
      const z = Math.cos(angle) * 2.65;
      const isTom = m.id === 'ai_tom';
      const av = createAvatarCharacter({
        colorHex: isTom ? 0x312e81 : 0x1e293b,
        accentHex: palette[idx % palette.length],
        isTom
      });
      av.group.position.set(x, 0, z);
      av.group.lookAt(0, 0, 0);
      scene.add(av.group);
      avatars.push({
        id: m.id,
        name: m.name,
        badge: isTom ? 'ASSISTANT' : (m.badge || 'AI'),
        isTom,
        reply: m.latestReply?.text || '',
        hasReply: Boolean(m.latestReply?.text),
        anchor: new THREE.Vector3(x, 1.98, z),
        ...av
      });
    });

    // Interactive Drag-to-Orbit Control
    let dragging = false, lastX = 0, lastY = 0;
    let userYaw = 0, userPitch = 0.42;
    const onDown = (cx, cy) => { dragging = true; lastX = cx; lastY = cy; };
    const onMove = (cx, cy) => {
      if (!dragging) return;
      userYaw -= (cx - lastX) * 0.007;
      userPitch = Math.max(0.18, Math.min(1.15, userPitch + (cy - lastY) * 0.005));
      lastX = cx; lastY = cy;
    };
    const onUp = () => { dragging = false; };

    const dom = renderer.domElement;
    const md = (e) => onDown(e.clientX, e.clientY);
    const mm = (e) => onMove(e.clientX, e.clientY);
    const ts = (e) => { if (e.touches[0]) onDown(e.touches[0].clientX, e.touches[0].clientY); };
    const tm = (e) => { if (e.touches[0]) onMove(e.touches[0].clientX, e.touches[0].clientY); };
    dom.addEventListener('mousedown', md);
    window.addEventListener('mousemove', mm);
    window.addEventListener('mouseup', onUp);
    dom.addEventListener('touchstart', ts, { passive: true });
    dom.addEventListener('touchmove', tm, { passive: true });
    window.addEventListener('touchend', onUp);

    const onResize = () => {
      if (!el) return;
      const w = el.clientWidth || window.innerWidth;
      const h = el.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    // 30 FPS Desktop / 60 FPS Mobile Smooth Render Loop
    const isMobile = window.innerWidth < 900;
    const FRAME_MS = isMobile ? (1000 / 60) : (1000 / 30);
    let lastDraw = 0;
    let frameCount = 0;
    let rafId = 0;

    const animate = (now) => {
      rafId = requestAnimationFrame(animate);
      if (now - lastDraw < FRAME_MS) return;
      lastDraw = now;
      const t = now * 0.001;

      holoDisc.rotation.y = t * 0.6;

      // Smooth Camera Mode Transitions (Drone / CCTV-1 / CCTV-2 / Boss POV)
      const mode = camModeRef.current;
      const desiredPos = new THREE.Vector3();
      const desiredLook = new THREE.Vector3(0, 1.05, 0);

      if (mode === 'drone') {
        const ang = t * 0.18 + userYaw;
        const dist = 7.9;
        desiredPos.set(Math.sin(ang) * dist, 3.2 + userPitch * 3.8, Math.cos(ang) * dist);
      } else if (mode === 'cctv1') {
        desiredPos.set(-6.4, 5.4, 5.8);
      } else if (mode === 'cctv2') {
        desiredPos.set(6.4, 5.4, -5.2);
      } else if (mode === 'boss') {
        desiredPos.set(0, 2.25, 4.4);
        desiredLook.set(0, 1.15, -1.8);
      }
      camera.position.lerp(desiredPos, 0.08);
      camera.lookAt(desiredLook);

      // Character Speaking & Idle Animations
      const bossTalking = Date.now() < bossSpeakRef.current;
      avatars.forEach((av, i) => {
        const activeSpeak = av.isBoss ? bossTalking : av.hasReply;
        if (activeSpeak) {
          av.leftArmPivot.rotation.x = -0.35 + Math.sin(t * 6.5 + i) * 0.42;
          av.rightArmPivot.rotation.x = -0.35 + Math.cos(t * 6.5 + i) * 0.42;
          av.headPivot.rotation.y = Math.sin(t * 3.2 + i) * 0.16;
          av.headPivot.rotation.x = Math.sin(t * 4.5 + i) * 0.07;
        } else {
          av.leftArmPivot.rotation.x = Math.sin(t * 1.4 + i) * 0.05;
          av.rightArmPivot.rotation.x = Math.cos(t * 1.4 + i) * 0.05;
          av.headPivot.rotation.y = Math.sin(t * 0.8 + i) * 0.08;
        }
      });

      renderer.render(scene, camera);

      // Project 3D head positions to 2D floating speech overlay every 3rd frame (fast & zero lag)
      frameCount++;
      if (frameCount % 3 === 0) {
        const w = el.clientWidth || window.innerWidth;
        const h = el.clientHeight || window.innerHeight;
        const nextBubbles = [];
        for (const av of avatars) {
          const p = av.anchor.clone().project(camera);
          if (p.z > 1) continue;
          const sx = (p.x * 0.5 + 0.5) * w;
          const sy = (-p.y * 0.5 + 0.5) * h;
          if (sx < -60 || sx > w + 60 || sy < -40 || sy > h + 40) continue;
          nextBubbles.push({
            id: av.id,
            name: av.name,
            badge: av.badge,
            isBoss: av.isBoss,
            reply: av.reply,
            x: Math.round(sx),
            y: Math.round(sy)
          });
        }
        setBubbles(nextBubbles);
      }
    };
    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      dom.removeEventListener('mousedown', md);
      window.removeEventListener('mousemove', mm);
      window.removeEventListener('mouseup', onUp);
      dom.removeEventListener('touchstart', ts);
      dom.removeEventListener('touchmove', tm);
      window.removeEventListener('touchend', onUp);
      window.removeEventListener('resize', onResize);
      renderer.dispose();
    };
  }, [members, bossFaceUrl, tablePrompt]);

  return (
    <div className="fixed inset-0 z-50 bg-[#090d1e] text-white flex flex-col overflow-hidden">
      {/* 3D WebGL Canvas */}
      <div ref={mountRef} className="absolute inset-0 w-full h-full cursor-grab active:cursor-grabbing" />

      {/* Projected Floating Nameplates & Speech Cards */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        {bubbles.map((b) => (
          <div
            key={b.id}
            style={{ left: `${b.x}px`, top: `${b.y}px`, transform: 'translate(-50%, -100%)' }}
            className="absolute flex flex-col items-center max-w-[180px]"
          >
            {b.reply ? (
              <div className="mb-1.5 px-2.5 py-1.5 rounded-2xl bg-slate-950/85 backdrop-blur-md border border-purple-400/50 text-[10.5px] leading-snug text-slate-100 shadow-xl line-clamp-3">
                {b.reply}
              </div>
            ) : null}
            <div className={`px-2.5 py-0.5 rounded-full text-[10px] font-black shadow-lg border whitespace-nowrap ${
              b.isBoss
                ? 'bg-amber-400 text-slate-950 border-amber-300'
                : 'bg-slate-950/85 text-white border-purple-500/50'
            }`}>
              {b.name} · <span className="opacity-75">{b.badge}</span>
            </div>
          </div>
        ))}
      </div>

      {/* Top CCTV / Drone HUD */}
      <div className="relative z-10 p-3.5 sm:p-5 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
        <div className="pointer-events-auto flex items-center gap-2.5 px-3.5 py-2 rounded-2xl bg-slate-950/80 backdrop-blur-xl border border-purple-500/30">
          <span className="w-2.5 h-2.5 rounded-full bg-rose-500 animate-pulse" />
          <span className="text-xs font-black tracking-wide">LIVE 3D BOARDROOM</span>
          <span className="text-[11px] font-mono text-purple-300">{clockText}</span>
        </div>

        <div className="pointer-events-auto flex flex-wrap items-center gap-1.5">
          {CAMERA_PRESETS.map((c) => (
            <button
              key={c.id}
              onClick={() => setCamMode(c.id)}
              className={`px-3 py-1.5 rounded-xl text-[11px] font-extrabold border cursor-pointer transition-all ${
                camMode === c.id
                  ? 'bg-purple-600 border-purple-400 text-white shadow-lg shadow-purple-600/35'
                  : 'bg-slate-950/75 border-white/15 text-slate-300 hover:text-white'
              }`}
            >
              {c.label}
            </button>
          ))}

          <label className="px-3 py-1.5 rounded-xl text-[11px] font-extrabold border border-amber-400/40 bg-amber-500/15 text-amber-300 cursor-pointer inline-flex items-center gap-1">
            <Upload size={12} /> My Face
            <input type="file" accept="image/*" className="hidden" onChange={handleFaceUpload} />
          </label>

          <button
            onClick={onClose}
            className="p-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white cursor-pointer"
            title="Exit Live 3D"
          >
            <X size={16} />
          </button>
        </div>
      </div>

      {/* Bottom Floating Live Prompt Bar */}
      <div className="relative z-10 mt-auto p-3.5 sm:p-5 flex justify-center pointer-events-none">
        <div className="pointer-events-auto w-full max-w-2xl p-2 rounded-2xl bg-slate-950/85 backdrop-blur-xl border border-purple-500/35 flex items-center gap-2 shadow-2xl">
          <input
            type="text"
            value={promptInput}
            onChange={(e) => setPromptInput(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') handleSend(); }}
            placeholder="লাইভ ৩ডি টেবিলে কথা বলুন — সবার মাথার উপরে উত্তর আসবে..."
            className="flex-1 bg-transparent px-3 py-2 text-sm text-white placeholder:text-slate-400 outline-none"
          />
          <button
            onClick={handleSend}
            disabled={sending || !promptInput.trim()}
            className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 text-white text-xs font-black inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Send size={14} /> {sending ? 'Sending...' : 'Speak'}
          </button>
        </div>
      </div>
    </div>
  );
}
