import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  Activity,
  ArrowLeft,
  BookOpen,
  Bot,
  CheckCircle2,
  ChevronDown,
  Clock,
  Compass,
  DoorOpen,
  Eye,
  FileText,
  Footprints,
  Home,
  Lightbulb,
  List,
  Loader2,
  MapPin,
  MessageSquare,
  MessageSquarePlus,
  Mic,
  Pause,
  Play,
  RotateCcw,
  Search,
  Send,
  ShieldCheck,
  Sliders,
  Sparkles,
  Square,
  Trash2,
  Volume2,
  VolumeX,
  Wrench,
  X,
} from 'lucide-react';
import { useTwinStore } from '../store/useTwinStore';
import { useMayaStore, type MayaLifeNavTarget } from '../store/useMayaStore';
import { useGmpStore } from '../store/useGmpStore';
import { useTelemetryStore } from '../store/useTelemetryStore';
import {
  containsPersianOrArabic,
  detectTextDirection,
  useI18n,
  type LanguageCode,
} from '../store/useI18nStore';
import { useMayaTranscribe } from '../hooks/useMayaTranscribe';
import {
  MAYA_TTS_SPEEDS,
  MAYA_TTS_VOICES,
  buildSopSummarySpeechScript,
  stripMarkdownForSpeech,
  useMayaTts,
} from '../hooks/useMayaTts';
import { LanguageSwitcher } from './LanguageSwitcher';
import {
  MARKDOWN_TEMPLATES,
  RichMarkdownRenderer,
} from './RichMarkdownRenderer';
import {
  MAYA_EXPRESSIONS,
  MAYA_STATES,
  MayaController,
  loadMayaGltf,
  type MayaExpressionName,
  type MayaStateName,
} from '../lib/mayaController';
import {
  getDefaultRoomOwner,
  getDepartmentCostCenter,
  getEffectiveRoomFireSafety,
  getSceneDepartments,
} from '../utils/fireSafety';
import { attachCanvasPinchGuard } from '../utils/preventPinchZoom';

function formatWorkflowDuration(ms?: number): string {
  if (ms === undefined || ms === null || !Number.isFinite(ms)) return '—';
  if (ms < 1000) return `${Math.max(10, Math.round(ms))}ms`;
  if (ms < 60_000) return `${(ms / 1000).toFixed(1)}s`;
  const mins = Math.floor(ms / 60_000);
  const secs = Math.round((ms % 60_000) / 1000);
  return `${mins}m ${secs}s`;
}

function formatAudioSeconds(sec: number): string {
  if (!Number.isFinite(sec) || sec <= 0) return '0:00';
  const total = Math.floor(sec);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

const QUICK_STATES: { id: MayaStateName; label: string }[] = [
  { id: 'idle', label: 'Idle' },
  { id: 'wave', label: 'Wave' },
  { id: 'thinking', label: 'Think' },
  { id: 'analyze', label: 'Analyze' },
  { id: 'teach', label: 'Teach' },
  { id: 'working', label: 'Work' },
  { id: 'laptop', label: 'Laptop' },
  { id: 'searching', label: 'Search' },
  { id: 'present', label: 'Present' },
  { id: 'chat', label: 'Chat' },
  { id: 'celebrate', label: 'Celebrate' },
  { id: 'sleeping', label: 'Rest' },
];

const QUICK_EXPRESSIONS: MayaExpressionName[] = [
  'neutral',
  'happy',
  'curious',
  'thinking',
  'confident',
  'approval',
  'proud',
  'concerned',
  'surprised',
  'wink',
];

interface SopSampleSummary {
  sopId: string;
  docNumber: string;
  title: string;
  executiveOverview: string;
  requiredGowning: string[];
  requiresFullGown: boolean;
  estimatedMinutes: number;
  cpps: { parameter: string; target: string; actionLimit: string }[];
  checklist: string[];
  qaNote: string;
}

function buildSopSampleSummary(
  sop: {
    id: string;
    docNumber: string;
    title: string;
    version: string;
    status: string;
    equipmentCategory: string;
    actionType: string;
    markdown: string;
  },
  language: LanguageCode = 'en'
): SopSampleSummary {
  const isFa = language === 'fa';
  const hay = `${sop.docNumber} ${sop.title} ${sop.equipmentCategory} ${sop.actionType} ${sop.markdown}`.toLowerCase();
  const isCleanroomSterile =
    /aseptic|grade a|grade b|grade c|bioreactor|steril|filling|lyophil|microbiolog|cleanroom|gown|pal|upstream|downstream|chrom|tff|isolator/.test(
      hay
    );

  const extractedSteps: string[] = [];
  if (!isFa) {
    for (const rawLine of sop.markdown.split('\n')) {
      const line = rawLine.trim();
      const match = line.match(/^(?:\d+[.)]|[-*])\s+(.+)$/);
      if (match) {
        const cleaned = match[1].replace(/\*\*/g, '').replace(/`/g, '').trim();
        if (cleaned.length >= 16 && cleaned.length <= 135 && extractedSteps.length < 5) {
          extractedSteps.push(cleaned);
        }
      }
    }
  }

  let cpps: { parameter: string; target: string; actionLimit: string }[];
  if (/bioreactor|cell culture|upstream|ferment/.test(hay)) {
    cpps = isFa
      ? [
          { parameter: 'دمای مخزن بیوراکتور', target: '37.0 °C', actionLimit: '± 0.3 °C' },
          { parameter: 'اکسیژن محلول (DO)', target: '40.0 %', actionLimit: '30 – 50 %' },
          { parameter: 'اسیدیته محیط کشت (pH)', target: '7.10', actionLimit: '6.95 – 7.25' },
          { parameter: 'دما و زمان استریل SIP', target: '121.5 °C / 30m', actionLimit: '≥ 121.0 °C' },
        ]
      : [
          { parameter: 'Vessel Temperature', target: '37.0 °C', actionLimit: '± 0.3 °C' },
          { parameter: 'Dissolved Oxygen (DO)', target: '40.0 %', actionLimit: '30 – 50 %' },
          { parameter: 'Culture pH', target: '7.10', actionLimit: '6.95 – 7.25' },
          { parameter: 'SIP Hold Temp / Time', target: '121.5 °C / 30m', actionLimit: '≥ 121.0 °C' },
        ];
  } else if (/filling|aseptic|lyophil|isolator|vial/.test(hay)) {
    cpps = isFa
      ? [
          { parameter: 'سرعت جریان لمینار گرید A', target: '0.45 m/s', actionLimit: '0.36 – 0.54 m/s' },
          { parameter: 'ذرات زنده (≥0.5µm)', target: '0 CFU / <3,520', actionLimit: 'هشدار صفر ISO 5' },
          { parameter: 'اختلاف فشار اتاق (ΔP)', target: '+30 Pa', actionLimit: '≥ +15 Pa نسبت به گرید C' },
          { parameter: 'دقت وزن پرکنی ویال', target: '± 1.0 %', actionLimit: '± 2.0 % رد خودکار' },
        ]
      : [
          { parameter: 'Grade A Laminar Flow', target: '0.45 m/s', actionLimit: '0.36 – 0.54 m/s' },
          { parameter: 'Viable Particles (≥0.5µm)', target: '0 CFU / <3,520', actionLimit: 'ISO 5 Zero-Alert' },
          { parameter: 'Room Cascade ΔP', target: '+30 Pa', actionLimit: '≥ +15 Pa vs Grade C' },
          { parameter: 'Fill Weight Accuracy', target: '± 1.0 %', actionLimit: '± 2.0 % Reject' },
        ];
  } else if (/hvac|ahu|cleanroom|pressure|airlock|gown/.test(hay)) {
    cpps = isFa
      ? [
          { parameter: 'اختلاف فشار کلین‌روم', target: '+15 تا +30 Pa', actionLimit: 'آلارم کمتر از +10 Pa' },
          { parameter: 'تعداد تعویض هوا در ساعت (ACH)', target: '≥ 20 ACH', actionLimit: 'هشدار زیر 15 ACH' },
          { parameter: 'دما و رطوبت نسبی اتاق', target: '20 °C / 45 %RH', actionLimit: '18–22 °C / 35–55%' },
          { parameter: 'افت فشار فیلتر HEPA H14', target: '140 Pa', actionLimit: 'تعویض بالای 250 Pa' },
        ]
      : [
          { parameter: 'Room Pressure Differential', target: '+15 to +30 Pa', actionLimit: '< +10 Pa Alarm' },
          { parameter: 'Air Changes / Hour (ACH)', target: '≥ 20 ACH', actionLimit: '< 15 ACH Alert' },
          { parameter: 'Room Temp / RH', target: '20 °C / 45 %RH', actionLimit: '18–22 °C / 35–55%' },
          { parameter: 'HEPA H14 Filter ΔP', target: '140 Pa', actionLimit: '> 250 Pa Replace' },
        ];
  } else if (/chrom|tff|purif|filtration|buffer|media/.test(hay)) {
    cpps = isFa
      ? [
          { parameter: 'فشار تراغشایی (TMP)', target: '1.2 bar', actionLimit: 'حداکثر ≤ 2.0 bar' },
          { parameter: 'هدایت الکتریکی بافر', target: '14.2 mS/cm', actionLimit: '± 0.8 mS/cm' },
          { parameter: 'پیک جذب UV280', target: '≥ 150 mAU', actionLimit: 'جمع‌آوری 100–250 mAU' },
          { parameter: 'زمان نگهداری میکروبی', target: '≤ 24 ساعت', actionLimit: 'تأیید شده در 2–8 °C' },
        ]
      : [
          { parameter: 'Transmembrane Pressure', target: '1.2 bar', actionLimit: '≤ 2.0 bar Max' },
          { parameter: 'Buffer Conductivity', target: '14.2 mS/cm', actionLimit: '± 0.8 mS/cm' },
          { parameter: 'UV280 Elution Peak', target: '≥ 150 mAU', actionLimit: 'Collect 100–250 mAU' },
          { parameter: 'Bioburden Hold Time', target: '≤ 24 h', actionLimit: '2–8 °C Verified' },
        ];
  } else if (/cold|warehouse|storage|stability|chamber/.test(hay)) {
    cpps = isFa
      ? [
          { parameter: 'دمای نگهداری سردخانه', target: '5.0 °C', actionLimit: '2.0 – 8.0 °C' },
          { parameter: 'رطوبت نسبی (RH)', target: '45 %RH', actionLimit: '35 – 60 %RH' },
          { parameter: 'مدت باز ماندن درب', target: 'کمتر از 2 دقیقه', actionLimit: 'انحراف QA بالای 5 دقیقه' },
        ]
      : [
          { parameter: 'Storage Temperature', target: '5.0 °C', actionLimit: '2.0 – 8.0 °C' },
          { parameter: 'Relative Humidity', target: '45 %RH', actionLimit: '35 – 60 %RH' },
          { parameter: 'Door-Open Excursion', target: '< 2 min', actionLimit: '> 5 min QA Deviation' },
        ];
  } else {
    cpps = isFa
      ? [
          { parameter: 'وضعیت کالیبراسیون تجهیز', target: 'معتبر و به‌روز', actionLimit: 'قفل عملیاتی در صورت انقضا' },
          { parameter: 'آزمون یکپارچگی پیش از کار', target: 'قبولی 100%', actionLimit: 'توقف و اطلاع به QA' },
          { parameter: 'شرایط محیطی BMS اتاق', target: 'در محدوده مجاز', actionLimit: 'توقف در صورت آلارم فعال' },
        ]
      : [
          { parameter: 'Calibration Status', target: 'Current Valid', actionLimit: 'Lockout if Overdue' },
          { parameter: 'Pre-Use Integrity Check', target: 'Pass 100%', actionLimit: 'Hold & Notify QA' },
          { parameter: 'Room Environmental Spec', target: 'In-Spec BMS', actionLimit: 'Active Alarm = Pause' },
        ];
  }

  const checklist = isFa
    ? [
        `پیش از شروع ${sop.docNumber}، برچسب کالیبراسیون، اختلاف فشار اتاق و اعتبار زمان نگهداری تمیز (Clean-Hold) را کنترل کنید.`,
        isCleanroomSterile
          ? 'پوشش کامل استریل کلین‌روم مطابق EU GMP Annex 1 (لباس یکسره استریل، کلاه، عینک ضدبخار، ماسک، دستکش دولایه نیتریل و روکفشی) را در اتاق گانینگ (PAL) تکمیل کنید.'
          : 'تجهیزات ایمنی استاندارد کارخانه، کارت دسترسی مجاز و تأییدیه بچ رکورد فعال را بررسی نمایید.',
        `توالی عملیات ${sop.actionType} برای ${sop.equipmentCategory} را ضمن پایش پیوسته پارامترهای حیاتی (CPP) در بازه مجاز اجرا کنید.`,
        'پاکسازی خط پس از عملیات (Line Clearance)، ثبت امضای الکترونیک (21 CFR Part 11) و نبود هرگونه آلارم فعال را تأیید نمایید.',
      ]
    : extractedSteps.length >= 3
      ? extractedSteps
      : [
          `Verify calibration seal, room differential pressure, and clean-hold expiry before starting ${sop.docNumber}.`,
          isCleanroomSterile
            ? 'Complete full EU GMP Annex 1 sterile gowning (bunny suit, hood, anti-fog goggles, mask, nitrile gloves & over-boots) in PAL.'
            : 'Confirm required facility PPE, badge authorization, and active batch record sign-off.',
          `Execute ${sop.actionType.toLowerCase()} sequence for ${sop.equipmentCategory} while monitoring CPPs inside acceptance limits.`,
          'Verify post-operation line clearance, log electronic signature (21 CFR Part 11), and confirm zero active alarms.',
        ];

  const requiredGowning = isFa
    ? isCleanroomSterile
      ? ['لباس یکسره استریل کلین‌روم', 'کلاه استریل (Hood)', 'عینک ضدبخار', 'ماسک استریل', 'دستکش نیتریل دولایه', 'چکمه/روکفشی کلین‌روم']
      : ['روپوش استاندارد کارخانه', 'عینک ایمنی', 'کفش ایمنی/ESD', 'کارت تردد مجاز']
    : isCleanroomSterile
      ? ['Full Sterile Coverall', 'Cleanroom Hood', 'Anti-Fog Goggles', 'Sterile Mask', 'Double Nitrile Gloves', 'Over-Boots']
      : ['Facility Coat / Polo', 'Safety Glasses', 'ESD / Clean Footwear', 'Access Badge'];

  return {
    sopId: sop.id,
    docNumber: sop.docNumber,
    title: sop.title,
    executiveOverview: isFa
      ? `دستورالعمل استاندارد GMP برای عملیات «${sop.actionType}» روی تجهیز «${sop.equipmentCategory}» (سند ${sop.docNumber}، نسخه ${sop.version}). این رویه کنترل تکرارپذیر پارامترهای حیاتی، انطباق محیطی کلین‌روم و مستندسازی مطابق 21 CFR Part 11 را در هر چرخه اجرایی تضمین می‌کند.`
      : `Standardized GMP ${sop.actionType.toLowerCase()} procedure for ${sop.equipmentCategory} (${sop.docNumber}, v${sop.version}). Ensures reproducible parameter control, environmental compliance, and documented 21 CFR Part 11 verification across every execution cycle.`,
    requiredGowning,
    requiresFullGown: isCleanroomSterile,
    estimatedMinutes: isCleanroomSterile ? 25 : 15,
    cpps,
    checklist,
    qaNote: isFa
      ? `وضعیت سند: ${sop.status} · منطبق با EU GMP Annex 1 و اصول یکپارچگی داده ALCOA+. هرگونه خروج از حدود مجاز را فوراً به تضمین کیفیت (QA) گزارش دهید.`
      : `Status: ${sop.status} · EU GMP Annex 1 & ALCOA+ Data Integrity compliant. Escalate any limit excursion immediately to QA.`,
  };
}

/** Clean, accessible collapsible accordion section */
const AccordionSection: React.FC<{
  title: string;
  meta?: string;
  open: boolean;
  onToggle: () => void;
  action?: React.ReactNode;
  children: React.ReactNode;
}> = ({ title, meta, open, onToggle, action, children }) => (
  <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#14141C] overflow-hidden">
    <div className="flex items-center justify-between gap-2 min-h-[44px] px-3.5 py-2">
      <button
        type="button"
        aria-expanded={open}
        onClick={onToggle}
        className="flex-1 flex items-center justify-between gap-2 text-left min-w-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 rounded-lg py-0.5"
      >
        <div className="min-w-0">
          <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 truncate">
            {title}
          </div>
          {meta && (
            <div className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate tabular-nums">
              {meta}
            </div>
          )}
        </div>
        <ChevronDown
          className={`w-4 h-4 text-zinc-400 shrink-0 transition-transform duration-200 ${
            open ? 'rotate-180 text-violet-500' : ''
          }`}
        />
      </button>
      {action && <div className="shrink-0 pl-1">{action}</div>}
    </div>
    {open && (
      <div className="px-3.5 pb-3.5 pt-2 border-t border-zinc-200/70 dark:border-zinc-800/80">
        {children}
      </div>
    )}
  </div>
);

/** Interactive 3D WebGL Studio Stage for MAYA */
const MayaStage3D: React.FC<{
  stateName: MayaStateName;
  expression: MayaExpressionName;
  isThinking: boolean;
  isReadingSop: boolean;
  isSpeaking: boolean;
  isGowned: boolean;
  onToggleGown: () => void;
  statusNote: string;
}> = ({
  stateName,
  expression,
  isThinking,
  isReadingSop,
  isSpeaking,
  isGowned,
  onToggleGown,
  statusNote,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const controllerRef = useRef<MayaController | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    let disposed = false;
    const width = Math.max(240, el.clientWidth);
    const height = Math.max(240, el.clientHeight);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    el.innerHTML = '';
    el.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;

    const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 40);
    camera.position.set(0.25, 1.15, 4.35);
    cameraRef.current = camera;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.target.set(0, 0.85, 0);
    controls.minDistance = 1.8;
    controls.maxDistance = 7.2;
    controls.maxPolarAngle = Math.PI * 0.495;
    controls.minPolarAngle = 0.35;
    controls.enablePan = false;
    controlsRef.current = controls;

    const hemi = new THREE.HemisphereLight(0xf5f3ff, 0x1e1b2e, 1.0);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xffffff, 1.8);
    keyLight.position.set(2.8, 4.8, 3.6);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.bias = -0.0005;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xa78bfa, 1.25);
    rimLight.position.set(-3.2, 2.8, -2.5);
    scene.add(rimLight);

    const warmFill = new THREE.PointLight(0xf59e0b, 1.2, 8);
    warmFill.position.set(2.2, 1.6, -1.8);
    scene.add(warmFill);

    const pedestalGeo = new THREE.CylinderGeometry(0.92, 1.05, 0.08, 48);
    const pedestalMat = new THREE.MeshStandardMaterial({
      color: 0x181822,
      roughness: 0.35,
      metalness: 0.25,
    });
    const pedestal = new THREE.Mesh(pedestalGeo, pedestalMat);
    pedestal.position.y = -0.04;
    pedestal.receiveShadow = true;
    scene.add(pedestal);

    const ringGeo = new THREE.RingGeometry(0.92, 0.96, 64);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x8b5cf6,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.72,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.004;
    scene.add(ring);

    const grid = new THREE.PolarGridHelper(2.6, 12, 6, 48, 0x4c1d95, 0x27273a);
    grid.position.y = -0.075;
    scene.add(grid);

    loadMayaGltf('/models/maya.glb')
      .then((gltf) => {
        if (disposed) return;
        const ctrl = new MayaController(gltf);
        controllerRef.current = ctrl;
        const mayaRoot = ctrl.scene;
        mayaRoot.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh) {
            obj.castShadow = true;
            obj.receiveShadow = true;
          }
        });
        scene.add(mayaRoot);
        const st = useMayaStore.getState();
        ctrl.setGowned(st.isGowned);
        ctrl.setState(st.isThinking ? 'thinking' : st.currentState, {
          expression: st.currentExpression,
          fade: 0.2,
          restart: true,
        });
        setLoaded(true);
      })
      .catch(() => {
        if (!disposed) setLoaded(true);
      });

    const detachPinch = attachCanvasPinchGuard(el, (deltaY) => {
      const offset = camera.position.clone().sub(controls.target);
      const nextLen = Math.max(1.8, Math.min(7.2, offset.length() * (deltaY > 0 ? 1.08 : 0.92)));
      offset.setLength(nextLen);
      camera.position.copy(controls.target).add(offset);
      controls.update();
    });

    const ro = new ResizeObserver(() => {
      if (!el || disposed) return;
      const w = Math.max(240, el.clientWidth);
      const h = Math.max(240, el.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    ro.observe(el);

    const clock = new THREE.Clock();
    let rafId = 0;
    const animate = () => {
      if (disposed) return;
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(clock.getDelta(), 0.05);
      controls.update();
      controllerRef.current?.update(dt);
      const pulse = 0.55 + 0.25 * Math.sin(performance.now() * 0.003);
      ringMat.opacity = useMayaStore.getState().isThinking ? 0.95 : pulse;
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      ro.disconnect();
      detachPinch();
      controls.dispose();
      envTex.dispose();
      pmrem.dispose();
      pedestalGeo.dispose();
      pedestalMat.dispose();
      ringGeo.dispose();
      ringMat.dispose();
      scene.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.geometry) mesh.geometry.dispose();
        if (mesh.material) {
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          mats.forEach((m) => m.dispose());
        }
      });
      renderer.dispose();
      controllerRef.current = null;
      controlsRef.current = null;
      cameraRef.current = null;
    };
  }, []);

  useEffect(() => {
    const ctrl = controllerRef.current;
    if (!ctrl) return;
    const targetState: MayaStateName = isThinking
      ? 'thinking'
      : isSpeaking
        ? 'present'
        : stateName;
    const targetExpr: MayaExpressionName = isThinking
      ? 'thinking'
      : isSpeaking
        ? 'confident'
        : expression;
    ctrl.setState(targetState, { expression: targetExpr, fade: 0.28, restart: false });
  }, [stateName, expression, isThinking, isSpeaking]);

  useEffect(() => {
    controllerRef.current?.setGowned(isGowned);
  }, [isGowned]);

  const handleResetView = () => {
    if (!cameraRef.current || !controlsRef.current) return;
    cameraRef.current.position.set(0.25, 1.15, 4.35);
    controlsRef.current.target.set(0, 0.85, 0);
    controlsRef.current.update();
  };

  const activeModeLabel = isThinking
    ? 'Thinking'
    : isSpeaking
      ? 'Speaking'
      : isReadingSop
        ? 'Reading SOP'
        : stateName;

  return (
    <div className="relative w-full h-full min-h-[300px] overflow-hidden rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-[radial-gradient(ellipse_at_top,_rgba(139,92,246,0.22),_rgba(12,12,18,0.96)_72%)]">
      <div ref={mountRef} className="w-full h-full touch-none cursor-grab active:cursor-grabbing" />

      {!loaded && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-[#0E0E14]/90 text-zinc-300 text-xs">
          <Loader2 className="w-5 h-5 animate-spin text-violet-400" />
          <span>Loading MAYA 3D Companion...</span>
        </div>
      )}

      {/* Top Live Status Banner */}
      <div className="absolute top-3 left-3 right-3 flex items-start justify-between gap-2 pointer-events-none">
        <div className="pointer-events-auto max-w-[82%] px-3 py-2 rounded-xl bg-zinc-950/92 border border-zinc-700/80 text-white shadow-lg">
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-violet-300">
            <span className="capitalize">{activeModeLabel}</span>
            <span className="text-zinc-500" aria-hidden="true">·</span>
            <span className="text-amber-300 capitalize">{expression}</span>
          </div>
          <p className="text-xs text-zinc-100 mt-0.5 line-clamp-2">{statusNote}</p>
        </div>

        <button
          type="button"
          onClick={handleResetView}
          className="pointer-events-auto min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl bg-zinc-950/80 border border-zinc-700/80 text-zinc-300 hover:text-white hover:border-violet-400 transition-colors cursor-pointer"
          title="Reset 3D Camera"
          aria-label="Reset 3D Camera"
        >
          <RotateCcw className="w-4 h-4" />
        </button>
      </div>

      {/* Bottom Controls */}
      <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between gap-2 text-[11px] text-zinc-300 pointer-events-none">
        <span className="hidden sm:inline px-2.5 py-1 rounded-lg bg-zinc-950/75 border border-zinc-800 text-zinc-400">
          Drag to orbit · Scroll to zoom
        </span>
        <button
          type="button"
          onClick={onToggleGown}
          className={`pointer-events-auto ml-auto flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 rounded-xl border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
            isGowned
              ? 'bg-cyan-500/20 border-cyan-400/60 text-cyan-100 hover:bg-cyan-500/30'
              : 'bg-zinc-950/85 border-zinc-700 text-zinc-100 hover:border-cyan-400/60 hover:text-cyan-200'
          }`}
          title="Toggle MAYA between Standard Polo Uniform and Full Grade A/B Cleanroom Gown"
        >
          <ShieldCheck className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
          <span>{isGowned ? 'Full Cleanroom Gown On' : 'Wear Cleanroom Gown'}</span>
        </button>
      </div>
    </div>
  );
};

export const MayaLifePage: React.FC = () => {
  const { t, language, dir, descriptor } = useI18n();
  const scene = useTwinStore((s) => s.scene);
  const theme = useTwinStore((s) => s.theme);
  const setScreen = useTwinStore((s) => s.setScreen);
  const focusEntity = useTwinStore((s) => s.focusEntity);
  const walkInsideRoom = useTwinStore((s) => s.walkInsideRoom);
  const openEntityInfo = useTwinStore((s) => s.openEntityInfo);
  const showToast = useTwinStore((s) => s.showToast);

  const setActiveFloor = useTwinStore((s) => s.setActiveFloor);
  const setFirstPersonMode = useTwinStore((s) => s.setFirstPersonMode);
  const setViewMode = useTwinStore((s) => s.setViewMode);

  const sops = useGmpStore((s) => s.sops);
  const sensors = useTelemetryStore((s) => s.sensors);
  const readings = useTelemetryStore((s) => s.readings);

  const currentState = useMayaStore((s) => s.currentState);
  const currentExpression = useMayaStore((s) => s.currentExpression);
  const statusNote = useMayaStore((s) => s.statusNote);
  const isThinking = useMayaStore((s) => s.isThinking);
  const isReadingSop = useMayaStore((s) => s.isReadingSop);
  const isGowned = useMayaStore((s) => s.isGowned);
  const activeRoomCode = useMayaStore((s) => s.activeRoomCode);
  const activeRoomName = useMayaStore((s) => s.activeRoomName);
  const activeSopId = useMayaStore((s) => s.activeSopId);
  const openDoors = useMayaStore((s) => s.openDoors);
  const roomLights = useMayaStore((s) => s.roomLights);
  const interactions = useMayaStore((s) => s.interactions);
  const workflowEvents = useMayaStore((s) => s.workflowEvents);
  const savedWalkPose = useMayaStore((s) => s.savedWalkPose);
  const lifeThreads = useMayaStore((s) => s.lifeThreads);
  const activeLifeThreadId = useMayaStore((s) => s.activeLifeThreadId);
  const lifeChatMessages = useMayaStore((s) => s.lifeChatMessages);

  const setMood = useMayaStore((s) => s.setMood);
  const setGowned = useMayaStore((s) => s.setGowned);
  const setThinking = useMayaStore((s) => s.setThinking);
  const startReadingSop = useMayaStore((s) => s.startReadingSop);
  const stopReadingSop = useMayaStore((s) => s.stopReadingSop);
  const startWorkflowEvent = useMayaStore((s) => s.startWorkflowEvent);
  const completeWorkflowEvent = useMayaStore((s) => s.completeWorkflowEvent);
  const clearWorkflowEvents = useMayaStore((s) => s.clearWorkflowEvents);
  const requestRestoreWalkPose = useMayaStore((s) => s.requestRestoreWalkPose);
  const addLifeMessage = useMayaStore((s) => s.addLifeMessage);
  const createLifeThread = useMayaStore((s) => s.createLifeThread);
  const selectLifeThread = useMayaStore((s) => s.selectLifeThread);
  const deleteLifeThread = useMayaStore((s) => s.deleteLifeThread);
  const renameLifeThread = useMayaStore((s) => s.renameLifeThread);
  const clearLifeChat = useMayaStore((s) => s.clearLifeChat);
  const logInteraction = useMayaStore((s) => s.logInteraction);

  // Mobile/Tablet top-level tabs vs Desktop center-column tabs
  const [mobileTab, setMobileTab] = useState<'studio' | 'sops' | 'chat' | 'logs'>('sops');
  const [centerTab, setCenterTab] = useState<'sops' | 'workflow' | 'interactions' | 'facility'>('sops');
  const [logsSubTab, setLogsSubTab] = useState<'facility' | 'workflow' | 'interactions'>('facility');

  // Accordion states for clean, scroll-friendly disclosure
  const [studioMoodOpen, setStudioMoodOpen] = useState(false);
  const [studioVoiceOpen, setStudioVoiceOpen] = useState(false);
  const [sopCatalogOpen, setSopCatalogOpen] = useState(false);
  const [sopAccordions, setSopAccordions] = useState({
    summary: true,
    gowning: true,
    cpps: true,
    checklist: true,
    fullDoc: false,
  });

  const [showThreadList, setShowThreadList] = useState(false);
  const [nowTick, setNowTick] = useState(() => Date.now());
  const [sopQuery, setSopQuery] = useState('');
  const [selectedSopId, setSelectedSopId] = useState<string | null>(activeSopId ?? sops[0]?.id ?? null);
  const [sopReadingState, setSopReadingState] = useState<{
    sopId: string;
    progress: number;
    phase: string;
  } | null>(null);
  const [sopSummaries, setSopSummaries] = useState<Record<string, SopSampleSummary>>({});
  const [checkedSopSteps, setCheckedSopSteps] = useState<Record<string, boolean>>({});
  const [acknowledgedSops, setAcknowledgedSops] = useState<Record<string, boolean>>({});
  const sopReadTimersRef = useRef<number[]>([]);
  const [facilityQuery, setFacilityQuery] = useState('');
  const [chatInput, setChatInput] = useState('');
  const [sending, setSending] = useState(false);
  const chatScrollRef = useRef<HTMLDivElement | null>(null);

  // MAYA Gemini Text-to-Speech Hook
  const tts = useMayaTts({
    onStartSpeaking: (label) => {
      setMood('present', 'confident', `Reading aloud: ${label}`);
    },
    onStopSpeaking: () => {
      if (!useMayaStore.getState().isThinking && !useMayaStore.getState().isReadingSop) {
        setMood('idle', 'happy', 'Finished voice briefing — ready for next task', 2500);
      }
    },
    onError: (msg) => {
      showToast(msg, 'error');
    },
  });

  const activeLifeThread = useMemo(
    () => lifeThreads.find((t) => t.id === activeLifeThreadId) ?? lifeThreads[0],
    [lifeThreads, activeLifeThreadId]
  );

  useEffect(() => {
    return () => {
      sopReadTimersRef.current.forEach((id) => window.clearTimeout(id));
      sopReadTimersRef.current = [];
    };
  }, []);

  const toggleSopSection = useCallback((key: keyof typeof sopAccordions) => {
    setSopAccordions((prev) => ({ ...prev, [key]: !prev[key] }));
  }, []);

  const triggerSopSampleRead = useCallback(
    (sop: (typeof sops)[number], options?: { collapseCatalog?: boolean }) => {
      sopReadTimersRef.current.forEach((id) => window.clearTimeout(id));
      sopReadTimersRef.current = [];

      setSelectedSopId(sop.id);
      setCenterTab('sops');
      setMobileTab('sops');
      if (options?.collapseCatalog) {
        setSopCatalogOpen(false);
      }
      setSopAccordions((prev) => ({ ...prev, summary: true }));
      startReadingSop(sop.id, sop.title, null, sop.docNumber);

      setSopReadingState({
        sopId: sop.id,
        progress: 28,
        phase:
          language === 'fa'
            ? `در حال اسکن بخش‌ها و دامنه کاربرد ${sop.docNumber}...`
            : `Scanning ${sop.docNumber} sections & scope...`,
      });

      const t1 = window.setTimeout(() => {
        setSopReadingState({
          sopId: sop.id,
          progress: 68,
          phase:
            language === 'fa'
              ? 'استخراج پارامترهای حیاتی فرآیند (CPP) و حدود مجاز GMP...'
              : 'Extracting Critical Process Parameters & GMP limits...',
        });
      }, 550);

      const t2 = window.setTimeout(() => {
        setSopReadingState({
          sopId: sop.id,
          progress: 94,
          phase:
            language === 'fa'
              ? 'تدوین خلاصه مدیریتی و چک‌لیست اجرایی...'
              : 'Compiling executive sample summary & checklist...',
        });
      }, 1150);

      const t3 = window.setTimeout(() => {
        const summary = buildSopSampleSummary(sop, language);
        const key = `${sop.id}:${language}`;
        setSopSummaries((prev) => ({ ...prev, [key]: summary }));
        setSopReadingState(null);
        stopReadingSop(
          language === 'fa'
            ? `خلاصه نمونه برای ${sop.docNumber} آماده شد`
            : `Generated sample summary for ${sop.docNumber}`
        );
        showToast(
          language === 'fa'
            ? `مطالعه ${sop.docNumber} توسط MAYA کامل شد — خلاصه آماده است`
            : `MAYA finished reading ${sop.docNumber} — Summary ready`,
          'success'
        );
      }, 1700);

      sopReadTimersRef.current = [t1, t2, t3];
    },
    [startReadingSop, stopReadingSop, showToast, language]
  );

  const handleSpeakSopSummary = useCallback(
    (sop: (typeof sops)[number]) => {
      const key = `${sop.id}:${language}`;
      let summary = sopSummaries[key];
      if (!summary) {
        summary = buildSopSampleSummary(sop, language);
        setSopSummaries((prev) => ({ ...prev, [key]: summary }));
        setSopAccordions((prev) => ({ ...prev, summary: true }));
      }
      const script = buildSopSummarySpeechScript(summary, language);
      void tts.speak({
        id: `sop-summary-${sop.id}-${language}`,
        label:
          language === 'fa' ? `خلاصه ${sop.docNumber}` : `${sop.docNumber} Summary`,
        text: script,
        language,
        style:
          language === 'fa'
            ? 'Clear, warm, natural Persian biopharmaceutical GMP specialist delivering a concise SOP briefing in fluent Farsi'
            : 'Clear, warm, articulate biopharmaceutical GMP specialist delivering a concise SOP briefing',
      });
    },
    [sopSummaries, tts, language]
  );

  const handleSpeakChatMessage = useCallback(
    (msgId: string, content: string, label: string) => {
      const msgLang: LanguageCode = containsPersianOrArabic(content) ? 'fa' : language;
      const spoken = stripMarkdownForSpeech(content, msgLang);
      if (!spoken) return;
      void tts.speak({
        id: `chat-msg-${msgId}`,
        label,
        text: spoken,
        language: msgLang,
        style:
          msgLang === 'fa'
            ? 'Helpful, clear, natural Persian digital twin engineering specialist explaining findings conversationally in fluent Farsi'
            : 'Helpful, clear, articulate digital twin engineering specialist explaining findings conversationally',
      });
    },
    [tts, language]
  );

  useEffect(() => {
    const hasRunning = workflowEvents.some((e) => e.status === 'running');
    if (!hasRunning) return;
    const id = window.setInterval(() => setNowTick(Date.now()), 500);
    return () => window.clearInterval(id);
  }, [workflowEvents]);

  const handleResumePreviousGamePos = useCallback(() => {
    tts.stop();
    if (!savedWalkPose) {
      setScreen('workspace');
      return;
    }
    setActiveFloor(savedWalkPose.floorId);
    setViewMode('3d-perspective');
    requestRestoreWalkPose();
    setFirstPersonMode(true);
    setScreen('workspace');
    showToast(
      `Resumed MAYA at ${savedWalkPose.roomCode ? `${savedWalkPose.roomCode} (${savedWalkPose.x}, ${savedWalkPose.z})` : `(${savedWalkPose.x}, ${savedWalkPose.z})`}`,
      'info'
    );
  }, [tts, savedWalkPose, setActiveFloor, setViewMode, requestRestoreWalkPose, setFirstPersonMode, setScreen, showToast]);

  const departments = useMemo(() => getSceneDepartments(scene), [scene]);

  useEffect(() => {
    if (activeSopId) {
      setSelectedSopId(activeSopId);
      setCenterTab('sops');
      setMobileTab('sops');
      const matched = sops.find((s) => s.id === activeSopId);
      if (matched && !sopSummaries[matched.id]) {
        triggerSopSampleRead(matched, { collapseCatalog: true });
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeSopId]);

  useEffect(() => {
    const el = chatScrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [lifeChatMessages, sending, mobileTab]);

  const filteredSops = useMemo(() => {
    const q = sopQuery.trim().toLowerCase();
    if (!q) return sops;
    return sops.filter(
      (sop) =>
        sop.docNumber.toLowerCase().includes(q) ||
        sop.title.toLowerCase().includes(q) ||
        sop.equipmentCategory.toLowerCase().includes(q) ||
        sop.actionType.toLowerCase().includes(q) ||
        (sop.archetypes ?? []).some((a) => a.toLowerCase().includes(q))
    );
  }, [sops, sopQuery]);

  const selectedSop = useMemo(
    () => sops.find((s) => s.id === selectedSopId) ?? filteredSops[0] ?? null,
    [sops, selectedSopId, filteredSops]
  );

  const filteredRooms = useMemo(() => {
    const q = facilityQuery.trim().toLowerCase();
    if (!q) return scene.rooms;
    return scene.rooms.filter(
      (r) =>
        r.code.toLowerCase().includes(q) ||
        r.name.toLowerCase().includes(q) ||
        r.environmental.cleanroomGrade.toLowerCase().includes(q) ||
        (r.owner || r.metadata?.owner || '').toLowerCase().includes(q)
    );
  }, [scene.rooms, facilityQuery]);

  const openDoorCount = useMemo(
    () => Object.values(openDoors).filter(Boolean).length,
    [openDoors]
  );
  const lightsOffCount = useMemo(
    () => Object.values(roomLights).filter((v) => v === false).length,
    [roomLights]
  );

  const buildFacilityPayload = useCallback(() => {
    const roomsSummary = scene.rooms.slice(0, 32).map((r) => {
      const dept = departments.find((d) => d.id === r.departmentId);
      const fire = getEffectiveRoomFireSafety(r);
      const eqCount = scene.assets.filter((a) => a.roomId === r.id).length;
      const camCount = scene.cameras.filter((c) => c.roomId === r.id).length;
      return {
        id: r.id,
        code: r.code,
        name: r.name,
        cleanroomGrade: r.environmental.cleanroomGrade,
        owner: getDefaultRoomOwner(r, dept),
        department: dept?.name || 'Operations',
        costCenter: r.costCenter || getDepartmentCostCenter(dept),
        hvac: r.environmental.hvac
          ? {
              ahu: r.environmental.hvac.ahuName,
              ach: r.environmental.hvac.airChangesPerHour,
              dpPa: r.environmental.hvac.targetPressurePa,
              tempC: r.environmental.hvac.supplyTempC,
            }
          : {
              ach: r.environmental.airChangesPerHour,
              dpPa: r.environmental.pressurePa,
              tempC: r.environmental.temperatureC,
            },
        equipmentCount: eqCount,
        cameraCount: camCount,
        fireSensors: fire.sensors.length,
        fireExtinguishers: fire.extinguishers.length,
        lightOn: roomLights[r.id] ?? true,
      };
    });

    const assetsSummary = scene.assets.slice(0, 48).map((a) => {
      const room = scene.rooms.find((r) => r.id === a.roomId);
      return {
        id: a.id,
        code: a.assetId,
        name: a.name,
        archetype: a.archetype,
        category: a.category,
        status: a.operationalStatus,
        roomCode: room?.code ?? 'N/A',
        roomName: room?.name ?? 'Unassigned',
        energyKw: a.energyKw,
      };
    });

    const alarms = sensors
      .filter((s) => {
        const rd = readings[s.id];
        return rd && (rd.status === 'alarm' || rd.status === 'warning');
      })
      .slice(0, 12)
      .map((s) => ({
        tag: s.tag,
        name: s.name,
        value: readings[s.id]?.value,
        unit: s.unit,
        status: readings[s.id]?.status,
      }));

    return {
      facilityName: scene.name,
      buildings: scene.buildings.map((b) => ({ id: b.id, code: b.code, name: b.name })),
      floors: scene.floors.map((f) => ({ id: f.id, code: f.code, name: f.name })),
      rooms: roomsSummary,
      assets: assetsSummary,
      activeAlarms: alarms,
      openDoorCount,
      lightsOffCount,
    };
  }, [scene, departments, sensors, readings, roomLights, openDoorCount, lightsOffCount]);

  const generateAsyncLifeTitle = useCallback(
    async (threadId: string, userMsg: string, assistantMsg?: string) => {
      try {
        const res = await fetch('/api/maya/generate-title', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            userMessage: userMsg,
            assistantPreview: assistantMsg?.slice(0, 320),
            language,
            languageName: descriptor.aiLanguageName,
          }),
        });
        if (!res.ok) return;
        const data = await res.json();
        if (data?.title && typeof data.title === 'string') {
          renameLifeThread(threadId, data.title, true);
        }
      } catch {
        // Non-blocking async title fallback
      }
    },
    [renameLifeThread, language, descriptor.aiLanguageName]
  );

  const sendMessage = useCallback(
    async (text: string, focusSopId?: string | null) => {
      const trimmed = text.trim();
      if (!trimmed || sending) return;

      const targetThreadId = useMayaStore.getState().activeLifeThreadId;
      const targetThread = useMayaStore
        .getState()
        .lifeThreads.find((t) => t.id === targetThreadId);
      const shouldGenerateTitle = Boolean(targetThread && !targetThread.titleGenerated);

      addLifeMessage({ role: 'user', content: trimmed }, targetThreadId);
      const wfId = startWorkflowEvent({
        kind: focusSopId ? 'sop' : 'chat',
        action: focusSopId ? 'Explain SOP with MAYA' : 'MAYA AI Query',
        targetCode: focusSopId ? 'SOP-AI' : 'MAYA-AI',
        targetName: trimmed.slice(0, 56),
        toState: 'thinking',
        sopId: focusSopId ?? null,
      });

      logInteraction({
        kind: 'chat',
        targetId: focusSopId || 'maya-chat',
        targetCode: 'MAYA-AI',
        targetName: trimmed.slice(0, 48),
        summary: `Asked MAYA: "${trimmed.slice(0, 64)}"`,
        mayaState: 'chat',
        sopId: focusSopId ?? null,
      });

      setChatInput('');
      setSending(true);
      setThinking(true, 'Analyzing digital twin rooms, telemetry & SOPs...');

      try {
        const activeSop = (focusSopId ? sops.find((s) => s.id === focusSopId) : null) || selectedSop;
        const matchingSops = sops
          .filter((sop) => {
            const hay = `${sop.docNumber} ${sop.title} ${sop.equipmentCategory} ${sop.actionType} ${(sop.archetypes ?? []).join(' ')}`.toLowerCase();
            return trimmed
              .toLowerCase()
              .split(/\s+/)
              .filter((w) => w.length > 3)
              .some((w) => hay.includes(w));
          })
          .slice(0, 5);

        const sopContext = [
          ...(activeSop ? [activeSop] : []),
          ...matchingSops.filter((m) => m.id !== activeSop?.id),
        ]
          .slice(0, 6)
          .map((s) => ({
            id: s.id,
            code: s.docNumber,
            title: s.title,
            category: s.equipmentCategory,
            actionType: s.actionType,
            content: s.markdown.slice(0, 1400),
          }));

        const history = useMayaStore
          .getState()
          .lifeChatMessages.slice(-8)
          .map((m) => ({ role: m.role, content: m.content }));

        const res = await fetch('/api/maya/life-chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            message: trimmed,
            history,
            language,
            languageName: descriptor.aiLanguageName,
            facilityContext: buildFacilityPayload(),
            mayaContext: {
              activeRoomCode,
              activeRoomName,
              recentInteractions: interactions.slice(0, 10).map((i) => ({
                kind: i.kind,
                code: i.targetCode,
                name: i.targetName,
                summary: i.summary,
              })),
            },
            sopContext,
          }),
        });

        const data = await res.json();
        if (!res.ok) {
          throw new Error(data?.error || 'MAYA could not respond right now.');
        }

        const nextState = (
          MAYA_STATES[data.mayaState as MayaStateName] ? data.mayaState : 'teach'
        ) as MayaStateName;
        const nextExpr = (
          (MAYA_EXPRESSIONS as readonly string[]).includes(data.mayaExpression)
            ? data.mayaExpression
            : 'confident'
        ) as MayaExpressionName;
        const nextNote = data.statusNote || 'Answered your facility & SOP question';
        const replyText = data.reply || 'I reviewed the facility records for you.';

        setThinking(false);
        completeWorkflowEvent(wfId, {
          status: 'completed',
          finalState: nextState,
          statusNote: nextNote,
        });
        if (focusSopId || useMayaStore.getState().isReadingSop) {
          stopReadingSop(`Finished explaining ${activeSop?.docNumber ?? 'SOP'} — ready for next task`);
        } else {
          setMood(nextState, nextExpr, nextNote, 6500);
        }

        addLifeMessage(
          {
            role: 'assistant',
            content: replyText,
            mayaState: nextState,
            mayaExpression: nextExpr,
            statusNote: nextNote,
            citedSopCodes: Array.isArray(data.citedSopCodes) ? data.citedSopCodes : [],
            navigationTargets: Array.isArray(data.navigationTargets) ? data.navigationTargets : [],
            suggestedPrompts: Array.isArray(data.suggestedPrompts) ? data.suggestedPrompts : [],
            modelUsed: data.modelUsed,
          },
          targetThreadId
        );

        if (shouldGenerateTitle) {
          void generateAsyncLifeTitle(targetThreadId, trimmed, replyText);
        }
      } catch (err: any) {
        setThinking(false);
        completeWorkflowEvent(wfId, {
          status: 'cancelled',
          finalState: 'idle',
          statusNote: 'AI request interrupted',
        });
        setMood('error', 'concerned', 'Temporary connection issue with AI service', 4000);
        addLifeMessage(
          {
            role: 'assistant',
            content: err?.message || 'Unable to reach the MAYA AI service right now. Please retry in a moment.',
            mayaState: 'error',
            mayaExpression: 'concerned',
            statusNote: 'AI request interrupted',
          },
          targetThreadId
        );
      } finally {
        setSending(false);
      }
    },
    [
      sending,
      addLifeMessage,
      startWorkflowEvent,
      completeWorkflowEvent,
      stopReadingSop,
      logInteraction,
      setThinking,
      setMood,
      sops,
      selectedSop,
      buildFacilityPayload,
      activeRoomCode,
      activeRoomName,
      interactions,
      generateAsyncLifeTitle,
    ]
  );

  const transcribe = useMayaTranscribe({
    onTranscript: (text) => {
      setChatInput((prev) => (prev.trim() ? `${prev.trim()} ${text}` : text));
      setMood('chat', 'happy', 'Transcribed your voice note — ready to respond');
    },
    onError: (msg) => {
      showToast(msg, 'error');
      setMood('idle', 'concerned', msg);
    },
  });

  const handleToggleVoice = async () => {
    if (transcribe.isRecording) {
      setMood('thinking', 'curious', 'Transcribing your voice...');
      await transcribe.stopAndTranscribe();
    } else {
      tts.stop();
      setMood('chat', 'curious', 'Listening to your microphone...');
      await transcribe.startRecording();
    }
  };

  const handleStopAndSendVoice = async () => {
    if (!transcribe.isRecording) return;
    setMood('thinking', 'curious', 'Transcribing voice & preparing response...');
    await transcribe.stopAndTranscribe((transcript) => {
      const merged = chatInput.trim() ? `${chatInput.trim()} ${transcript}` : transcript;
      sendMessage(merged);
    });
  };

  const handleNavigateTarget = (target: MayaLifeNavTarget) => {
    if (target.type === 'sop') {
      const matched = sops.find(
        (s) =>
          s.id === target.id ||
          s.docNumber.toLowerCase() === target.code.toLowerCase() ||
          s.title.toLowerCase().includes(target.name.toLowerCase())
      );
      if (matched) {
        triggerSopSampleRead(matched, { collapseCatalog: true });
        return;
      }
    }
    if (target.type === 'room') {
      const room = scene.rooms.find(
        (r) => r.id === target.id || r.code.toLowerCase() === target.code.toLowerCase()
      );
      if (room) {
        tts.stop();
        setScreen('workspace');
        walkInsideRoom(room.id);
        showToast(`Teleported MAYA into ${room.code} · ${room.name}`, 'info');
        return;
      }
    }
    if (target.type === 'asset') {
      const asset = scene.assets.find(
        (a) => a.id === target.id || a.assetId.toLowerCase() === target.code.toLowerCase()
      );
      if (asset) {
        tts.stop();
        setScreen('workspace');
        focusEntity({ type: 'asset', id: asset.id });
        openEntityInfo({ type: 'asset', id: asset.id });
        return;
      }
    }
    tts.stop();
    setScreen('workspace');
  };

  const cyclePlaybackSpeed = () => {
    const idx = MAYA_TTS_SPEEDS.indexOf(tts.playbackRate as (typeof MAYA_TTS_SPEEDS)[number]);
    const next = MAYA_TTS_SPEEDS[(idx + 1) % MAYA_TTS_SPEEDS.length];
    tts.setPlaybackRate(next);
  };

  const hasActiveAudio = Boolean(tts.loadingId || tts.speakingId);

  // Reusable SOPs View (renders identically in Mobile 'sops' tab and Desktop center 'sops' tab)
  const renderSopsContent = () => {
    const summary = selectedSop ? sopSummaries[`${selectedSop.id}:${language}`] : undefined;
    const sopTtsId = selectedSop ? `sop-summary-${selectedSop.id}-${language}` : '';
    const isSopLoadingTts = Boolean(selectedSop && tts.loadingId === sopTtsId);
    const isSopSpeaking = Boolean(selectedSop && tts.speakingId === sopTtsId && tts.isPlaying);
    const isSopPaused = Boolean(selectedSop && tts.speakingId === sopTtsId && tts.isPaused);
    const isAck = Boolean(selectedSop && acknowledgedSops[selectedSop.id]);
    const completedStepsCount = summary
      ? summary.checklist.filter((_, idx) => Boolean(checkedSopSteps[`${selectedSop?.id}-${idx}`])).length
      : 0;

    return (
      <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
        {/* Compact Collapsible SOP Library Picker */}
        <div className="border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50/90 dark:bg-[#15151E] shrink-0">
          <button
            type="button"
            aria-expanded={sopCatalogOpen}
            onClick={() => setSopCatalogOpen((v) => !v)}
            className="w-full min-h-[48px] px-3.5 py-2 flex items-center justify-between gap-2 text-left hover:bg-zinc-100/80 dark:hover:bg-[#1B1B27] transition-colors cursor-pointer"
          >
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 text-[11px] font-mono text-violet-600 dark:text-violet-400">
                <span className="font-semibold">{selectedSop?.docNumber ?? 'SOP Library'}</span>
                <span className="text-zinc-400" aria-hidden="true">·</span>
                <span className="text-zinc-500 dark:text-zinc-400 font-sans">
                  {sops.length} Procedures
                </span>
              </div>
              <div className="text-xs font-semibold text-zinc-900 dark:text-white truncate">
                {selectedSop?.title ?? 'Select a procedure to read'}
              </div>
            </div>
            <span className="flex items-center gap-1 text-[11px] font-medium text-zinc-500 dark:text-zinc-400 whitespace-nowrap shrink-0">
              <span>{sopCatalogOpen ? 'Hide List' : 'Change SOP'}</span>
              <ChevronDown
                className={`w-4 h-4 transition-transform duration-200 ${
                  sopCatalogOpen ? 'rotate-180 text-violet-500' : ''
                }`}
              />
            </span>
          </button>

          {sopCatalogOpen && (
            <div className="border-t border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#111118]">
              <div className="p-2.5 border-b border-zinc-200/80 dark:border-zinc-800">
                <div className="relative">
                  <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    value={sopQuery}
                    onChange={(e) => setSopQuery(e.target.value)}
                    placeholder="Search equipment SOP, tag, or doc number..."
                    className="w-full min-h-[40px] pl-9 pr-8 py-1.5 rounded-xl bg-zinc-100 dark:bg-[#191923] border border-zinc-200 dark:border-zinc-800 text-xs focus:outline-none focus:border-violet-500"
                  />
                  {sopQuery && (
                    <button
                      type="button"
                      onClick={() => setSopQuery('')}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 cursor-pointer"
                      aria-label="Clear search"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
              <div className="max-h-60 overflow-y-auto overscroll-contain divide-y divide-zinc-200/70 dark:divide-zinc-800/70">
                {filteredSops.map((sop) => {
                  const active = selectedSop?.id === sop.id;
                  return (
                    <button
                      key={sop.id}
                      type="button"
                      onClick={() => triggerSopSampleRead(sop, { collapseCatalog: true })}
                      className={`w-full min-h-[50px] text-left px-3.5 py-2.5 flex items-center justify-between gap-2.5 transition-colors cursor-pointer ${
                        active
                          ? 'bg-violet-500/12 text-zinc-900 dark:text-white'
                          : 'hover:bg-zinc-50 dark:hover:bg-[#191922]'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 text-[11px] text-zinc-500 dark:text-zinc-400">
                          <span className="font-mono font-semibold text-violet-600 dark:text-violet-400">
                            {sop.docNumber}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="truncate">{sop.actionType}</span>
                          {sopSummaries[`${sop.id}:${language}`] && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="text-emerald-600 dark:text-emerald-400 font-medium">
                                {language === 'fa' ? 'خلاصه آماده' : 'Summary ready'}
                              </span>
                            </>
                          )}
                        </div>
                        <div className="text-xs font-medium text-zinc-900 dark:text-zinc-100 truncate mt-0.5">
                          {sop.title}
                        </div>
                      </div>
                      <FileText className="w-4 h-4 text-zinc-400 shrink-0" />
                    </button>
                  );
                })}
                {filteredSops.length === 0 && (
                  <div className="py-8 px-4 text-center text-xs text-zinc-500">
                    No SOPs match &ldquo;{sopQuery}&rdquo;.
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Pinned Action Bar for Active SOP */}
        {selectedSop && (
          <div className="px-3.5 py-2.5 border-b border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#121219] flex flex-wrap items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-1.5 text-[11px] text-zinc-500 dark:text-zinc-400 font-mono">
              <span className="text-violet-600 dark:text-violet-400 font-semibold">
                v{selectedSop.version}
              </span>
              <span aria-hidden="true">·</span>
              <span className="capitalize">{selectedSop.status}</span>
              <span aria-hidden="true">·</span>
              <span className="font-sans truncate max-w-[140px]">
                {selectedSop.equipmentCategory}
              </span>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => triggerSopSampleRead(selectedSop)}
                className="min-h-[36px] flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-zinc-100 dark:bg-[#1C1C27] hover:bg-zinc-200 dark:hover:bg-[#262635] text-zinc-900 dark:text-zinc-100 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                title={t.mayaLife.readSop}
              >
                <BookOpen className="w-3.5 h-3.5 text-cyan-500" />
                <span>{t.mayaLife.readSop}</span>
              </button>

              <button
                type="button"
                disabled={isSopLoadingTts}
                onClick={() => handleSpeakSopSummary(selectedSop)}
                className={`min-h-[36px] flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60 ${
                  isSopSpeaking || isSopPaused
                    ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                    : 'bg-violet-600 hover:bg-violet-500 text-white'
                }`}
                title={t.mayaLife.listen}
              >
                {isSopLoadingTts ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : isSopSpeaking ? (
                  <Pause className="w-3.5 h-3.5" />
                ) : (
                  <Volume2 className="w-3.5 h-3.5" />
                )}
                <span>
                  {isSopLoadingTts
                    ? t.mayaLife.preparing
                    : isSopSpeaking
                      ? t.mayaLife.pause
                      : isSopPaused
                        ? t.mayaLife.resume
                        : t.mayaLife.listen}
                </span>
              </button>

              <button
                type="button"
                disabled={sending}
                onClick={() => {
                  startReadingSop(selectedSop.id, selectedSop.title, null, selectedSop.docNumber);
                  setMobileTab('chat');
                  const promptText =
                    language === 'fa'
                      ? `دستورالعمل ${selectedSop.docNumber} (${selectedSop.title}) را به زبان فارسی روان و تخصصی GMP توضیح بده: نکات ایمنی حیاتی، پارامترهای کلیدی فرآیند، واکنش به آلارم‌ها و گام‌های نگهداری پیشگیرانه را برجسته کن.`
                      : `Read and explain ${selectedSop.docNumber} (${selectedSop.title}): highlight critical safety precautions, key operating parameters, alarm response, and preventive maintenance steps.`;
                  sendMessage(promptText, selectedSop.id);
                }}
                className="min-h-[36px] flex items-center gap-1.5 px-3 py-1.5 rounded-xl gradian-violet-amber text-white text-xs font-semibold hover:opacity-95 transition-opacity cursor-pointer whitespace-nowrap disabled:opacity-50"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>{t.mayaLife.explainAi}</span>
              </button>
            </div>
          </div>
        )}

        {/* Single Smooth Scrollable Accordion Reader */}
        {selectedSop ? (
          <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-3.5 space-y-3">
            {/* Live SOP Reading Progress */}
            {sopReadingState && sopReadingState.sopId === selectedSop.id && (
              <div className="rounded-xl border border-cyan-500/40 bg-cyan-500/10 p-3.5 space-y-2">
                <div className="flex items-center justify-between gap-2 text-xs font-semibold text-cyan-700 dark:text-cyan-300">
                  <span className="flex items-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Reading {selectedSop.docNumber}</span>
                  </span>
                  <span className="font-mono tabular-nums">{sopReadingState.progress}%</span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-cyan-950/20 dark:bg-zinc-800 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-cyan-500 to-violet-500 transition-all duration-500"
                    style={{ width: `${sopReadingState.progress}%` }}
                  />
                </div>
                <p className="text-xs text-zinc-600 dark:text-zinc-300">{sopReadingState.phase}</p>
              </div>
            )}

            {/* Empty Prompt Before First Read */}
            {!summary && !sopReadingState && (
              <div className="rounded-xl border border-dashed border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-[#15151E] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <div className="text-xs font-semibold text-zinc-900 dark:text-white">
                    Executive Summary &amp; Voice Briefing
                  </div>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    Tap Read SOP for a structured summary, or tap Listen to hear MAYA brief you aloud.
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => triggerSopSampleRead(selectedSop)}
                    className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-zinc-900 dark:bg-white text-white dark:text-zinc-900 text-xs font-semibold cursor-pointer whitespace-nowrap"
                  >
                    Generate Summary
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSpeakSopSummary(selectedSop)}
                    className="min-h-[38px] px-3 py-1.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                    <span>Listen</span>
                  </button>
                </div>
              </div>
            )}

            {/* Accordion 1: Sample Summary */}
            {summary && (
              <AccordionSection
                title={t.mayaLife.sampleSummary}
                meta={`~${summary.estimatedMinutes} min · ${summary.docNumber}${isAck ? ` · ${t.mayaLife.acknowledged}` : ''}`}
                open={sopAccordions.summary}
                onToggle={() => toggleSopSection('summary')}
                action={
                  <button
                    type="button"
                    disabled={isSopLoadingTts}
                    onClick={() => handleSpeakSopSummary(selectedSop)}
                    className={`min-h-[34px] px-2.5 py-1 rounded-lg text-[11px] font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                      isSopSpeaking
                        ? 'bg-emerald-600 text-white'
                        : 'bg-violet-500/15 text-violet-700 dark:text-violet-300 hover:bg-violet-500/25'
                    }`}
                    title={t.mayaLife.readAloud}
                  >
                    {isSopLoadingTts ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : isSopSpeaking ? (
                      <Pause className="w-3.5 h-3.5" />
                    ) : (
                      <Volume2 className="w-3.5 h-3.5" />
                    )}
                    <span>{isSopSpeaking ? t.mayaLife.pause : t.mayaLife.readAloud}</span>
                  </button>
                }
              >
                <div
                  dir={language === 'fa' ? 'rtl' : 'ltr'}
                  className={`space-y-3 text-xs ${language === 'fa' ? 'font-persian text-right' : ''}`}
                >
                  <p className="leading-relaxed text-zinc-700 dark:text-zinc-200">
                    {summary.executiveOverview}
                  </p>
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                    {summary.qaNote}
                  </p>
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        const md =
                          language === 'fa'
                            ? [
                                `### خلاصه نمونه — ${summary.docNumber}: ${summary.title}`,
                                summary.executiveOverview,
                                '',
                                `**پوشش ایمنی مورد نیاز:** ${summary.requiredGowning.join('، ')}`,
                                '',
                                '| پارامتر حیاتی | مقدار هدف | حد اقدام |',
                                '| --- | --- | --- |',
                                ...summary.cpps.map((c) => `| ${c.parameter} | ${c.target} | ${c.actionLimit} |`),
                                '',
                                '**مراحل کلیدی اجرا:**',
                                ...summary.checklist.map((s, i) => `${i + 1}. ${s}`),
                              ].join('\n')
                            : [
                                `### Sample Summary — ${summary.docNumber}: ${summary.title}`,
                                summary.executiveOverview,
                                '',
                                `**Required PPE:** ${summary.requiredGowning.join(', ')}`,
                                '',
                                '| Parameter | Target | Action Limit |',
                                '| --- | --- | --- |',
                                ...summary.cpps.map((c) => `| ${c.parameter} | ${c.target} | ${c.actionLimit} |`),
                                '',
                                '**Key Steps:**',
                                ...summary.checklist.map((s, i) => `${i + 1}. ${s}`),
                              ].join('\n');
                        addLifeMessage({
                          role: 'assistant',
                          content: md,
                          mayaState: 'teach',
                          mayaExpression: 'confident',
                          statusNote:
                            language === 'fa'
                              ? `خلاصه نمونه ${summary.docNumber} در چت ارسال شد`
                              : `Posted sample summary for ${summary.docNumber}`,
                          citedSopCodes: [summary.docNumber],
                        });
                        setMood('teach', 'confident', `Shared ${summary.docNumber} summary in chat`, 3500);
                        setMobileTab('chat');
                        showToast(
                          language === 'fa'
                            ? `خلاصه ${summary.docNumber} به چت MAYA ارسال شد`
                            : `Sent ${summary.docNumber} summary to MAYA Chat`,
                          'info'
                        );
                      }}
                      className="min-h-[36px] px-3 py-1.5 rounded-lg bg-zinc-100 dark:bg-[#1E1E2A] hover:bg-violet-600 hover:text-white text-zinc-800 dark:text-zinc-200 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                    >
                      {t.mayaLife.sendToChat}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAcknowledgedSops((prev) => ({ ...prev, [selectedSop.id]: true }));
                        setMood('celebrate', 'joyful', `QA acknowledged ${summary.docNumber}`, 3200);
                        logInteraction({
                          kind: 'sop',
                          targetId: selectedSop.id,
                          targetCode: selectedSop.docNumber,
                          targetName: selectedSop.title,
                          summary: `Acknowledged SOP sample summary & checklist (${selectedSop.docNumber})`,
                          mayaState: 'approval',
                          sopId: selectedSop.id,
                        });
                        showToast(
                          language === 'fa'
                            ? `سند ${summary.docNumber} تأیید مطالعه شد`
                            : `Acknowledged ${summary.docNumber}`,
                          'success'
                        );
                      }}
                      className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                        isAck
                          ? 'bg-emerald-600 text-white'
                          : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/35 hover:bg-emerald-600 hover:text-white'
                      }`}
                    >
                      {isAck ? t.mayaLife.acknowledged : t.mayaLife.acknowledge}
                    </button>
                  </div>
                </div>
              </AccordionSection>
            )}

            {/* Accordion 2: Gowning & PPE */}
            {summary && (
              <AccordionSection
                title="Gowning & PPE Requirements"
                meta={`${summary.requiredGowning.length} items · ${summary.requiresFullGown ? 'Full Sterile Cleanroom Gown' : 'Standard Facility PPE'}`}
                open={sopAccordions.gowning}
                onToggle={() => toggleSopSection('gowning')}
                action={
                  summary.requiresFullGown && !isGowned ? (
                    <button
                      type="button"
                      onClick={() => {
                        setGowned(true, `${summary.docNumber} Pre-Entry Gowning`);
                        showToast('MAYA changed into Full Sterile Cleanroom Gown', 'success');
                      }}
                      className="min-h-[32px] px-2.5 py-1 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-[11px] font-semibold cursor-pointer whitespace-nowrap"
                    >
                      Put On Gown
                    </button>
                  ) : undefined
                }
              >
                <div className="space-y-2">
                  <p className="text-xs text-zinc-700 dark:text-zinc-200 leading-relaxed">
                    {summary.requiredGowning.join(' · ')}
                  </p>
                  {summary.requiresFullGown && (
                    <div className="flex items-center justify-between gap-2 pt-1 text-[11px] text-zinc-500 dark:text-zinc-400">
                      <span>
                        MAYA status:{' '}
                        <strong className={isGowned ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'}>
                          {isGowned ? 'Full Cleanroom Gown Active' : 'Standard Polo (Gowning Required)'}
                        </strong>
                      </span>
                      <button
                        type="button"
                        onClick={() => setGowned(!isGowned, `${summary.docNumber} PPE Toggle`)}
                        className="text-violet-600 dark:text-violet-400 font-semibold hover:underline cursor-pointer"
                      >
                        {isGowned ? 'Remove Gown' : 'Equip Now'}
                      </button>
                    </div>
                  )}
                </div>
              </AccordionSection>
            )}

            {/* Accordion 3: Critical Process Parameters */}
            {summary && (
              <AccordionSection
                title="Critical Process Parameters"
                meta={`${summary.cpps.length} monitored limits`}
                open={sopAccordions.cpps}
                onToggle={() => toggleSopSection('cpps')}
              >
                <div className="overflow-x-auto -mx-1 px-1">
                  <table className="w-full min-w-[280px] text-left text-xs border-collapse">
                    <thead className="border-b border-zinc-200 dark:border-zinc-800 text-[11px] text-zinc-500 dark:text-zinc-400">
                      <tr>
                        <th className="py-1.5 pr-2 font-medium">Parameter</th>
                        <th className="py-1.5 px-2 font-medium">Target</th>
                        <th className="py-1.5 pl-2 font-medium">Action Limit</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-200/70 dark:divide-zinc-800/70 font-mono tabular-nums text-[11px]">
                      {summary.cpps.map((row) => (
                        <tr key={row.parameter}>
                          <td className="py-2 pr-2 font-sans font-medium text-zinc-900 dark:text-zinc-100">
                            {row.parameter}
                          </td>
                          <td className="py-2 px-2 text-emerald-600 dark:text-emerald-400 font-semibold whitespace-nowrap">
                            {row.target}
                          </td>
                          <td className="py-2 pl-2 text-amber-600 dark:text-amber-300 whitespace-nowrap">
                            {row.actionLimit}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </AccordionSection>
            )}

            {/* Accordion 4: Execution Checklist */}
            {summary && (
              <AccordionSection
                title="Execution Checklist"
                meta={`${completedStepsCount} of ${summary.checklist.length} verified`}
                open={sopAccordions.checklist}
                onToggle={() => toggleSopSection('checklist')}
              >
                <div className="space-y-2.5">
                  {summary.checklist.map((step, idx) => {
                    const stepKey = `${selectedSop.id}-${idx}`;
                    const checked = Boolean(checkedSopSteps[stepKey]);
                    return (
                      <label
                        key={stepKey}
                        className="flex items-start gap-2.5 text-xs text-zinc-700 dark:text-zinc-200 cursor-pointer min-h-[32px]"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setCheckedSopSteps((prev) => ({
                              ...prev,
                              [stepKey]: !prev[stepKey],
                            }))
                          }
                          className="mt-0.5 w-4 h-4 accent-violet-600 rounded shrink-0 cursor-pointer"
                        />
                        <span className={`leading-relaxed ${checked ? 'line-through opacity-55' : ''}`}>
                          {step}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </AccordionSection>
            )}

            {/* Accordion 5: Full SOP Document (Collapsed by default for clean scanning) */}
            <AccordionSection
              title="Full SOP Procedure"
              meta={`${selectedSop.docNumber} · ${selectedSop.markdown.split('\n').length} lines`}
              open={sopAccordions.fullDoc}
              onToggle={() => toggleSopSection('fullDoc')}
            >
              <RichMarkdownRenderer
                markdown={selectedSop.markdown}
                isDark={theme === 'dark'}
                compact
              />
            </AccordionSection>
          </div>
        ) : (
          <div className="flex-1 flex items-center justify-center text-xs text-zinc-500 p-6">
            Open Change SOP above to choose a procedure.
          </div>
        )}
      </div>
    );
  };

  const renderWorkflowContent = () => (
    <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
      <div className="px-3.5 py-2.5 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-2 shrink-0 bg-zinc-50/70 dark:bg-[#15151D]">
        <div>
          <div className="text-xs font-semibold text-zinc-900 dark:text-white">
            Actions &amp; State Transition Log
          </div>
          <div className="text-[11px] text-zinc-500">
            Live and completed durations across SOPs, doors, lights, voice &amp; chat
          </div>
        </div>
        {workflowEvents.length > 0 && (
          <button
            type="button"
            onClick={clearWorkflowEvents}
            className="min-h-[34px] px-2.5 py-1 rounded-lg border border-zinc-200 dark:border-zinc-700 text-xs font-medium text-zinc-500 hover:text-rose-500 hover:border-rose-500/40 cursor-pointer"
          >
            Clear
          </button>
        )}
      </div>

      <div className="flex-1 overflow-auto overscroll-contain">
        {workflowEvents.length === 0 ? (
          <div className="text-center py-12 px-4 space-y-2">
            <Clock className="w-7 h-7 text-violet-400 mx-auto" />
            <div className="text-xs font-semibold text-zinc-800 dark:text-zinc-200">
              No workflow events recorded yet
            </div>
            <p className="text-xs text-zinc-500 max-w-xs mx-auto">
              Read an SOP, chat with MAYA, or interact with doors and lights to inspect durations here.
            </p>
          </div>
        ) : (
          <table className="w-full text-left border-collapse text-xs">
            <thead className="sticky top-0 bg-zinc-100 dark:bg-[#181822] border-b border-zinc-200 dark:border-zinc-800 text-[11px] text-zinc-500">
              <tr>
                <th className="py-2 px-3 font-medium">Time</th>
                <th className="py-2 px-2 font-medium">Action &amp; Target</th>
                <th className="py-2 px-2 font-medium">State</th>
                <th className="py-2 px-3 font-medium text-right">Duration</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200/70 dark:divide-zinc-800/70">
              {workflowEvents.map((ev) => {
                const liveMs =
                  ev.status === 'running'
                    ? Math.max(0, nowTick - new Date(ev.startedAt).getTime())
                    : ev.durationMs;
                return (
                  <tr
                    key={ev.id}
                    className="hover:bg-zinc-50 dark:hover:bg-[#181822]/70 transition-colors"
                  >
                    <td className="py-2.5 px-3 font-mono text-[11px] text-zinc-400 tabular-nums whitespace-nowrap align-top">
                      {new Date(ev.startedAt).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                        second: '2-digit',
                      })}
                    </td>
                    <td className="py-2.5 px-2 align-top">
                      <div className="font-medium text-zinc-900 dark:text-zinc-100 leading-snug">
                        {ev.action}
                      </div>
                      <div className="text-[11px] text-zinc-500 truncate max-w-[170px]">
                        <span className="font-mono text-violet-500 dark:text-violet-400">
                          {ev.targetCode}
                        </span>{' '}
                        · {ev.targetName}
                      </div>
                    </td>
                    <td className="py-2.5 px-2 align-top whitespace-nowrap">
                      <div className="font-mono text-[10.5px] text-zinc-400">
                        {ev.fromState} → <span className="text-violet-400 font-semibold">{ev.toState}</span>
                      </div>
                      <div
                        className={`text-[10.5px] font-medium capitalize mt-0.5 ${
                          ev.status === 'running'
                            ? 'text-amber-500'
                            : ev.status === 'completed'
                              ? 'text-emerald-500'
                              : 'text-rose-400'
                        }`}
                      >
                        {ev.status}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-[11px] font-semibold tabular-nums align-top whitespace-nowrap text-zinc-700 dark:text-zinc-200">
                      {formatWorkflowDuration(liveMs)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );

  const renderInteractionsContent = () => (
    <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-3.5 space-y-2.5">
      {interactions.length === 0 ? (
        <div className="text-center py-12 px-4 space-y-2">
          <Footprints className="w-7 h-7 text-violet-400 mx-auto" />
          <div className="text-xs font-semibold text-zinc-800 dark:text-zinc-200">
            No facility interactions logged yet
          </div>
          <p className="text-xs text-zinc-500 max-w-xs mx-auto">
            Walk through the 3D facility as MAYA and interact with doors, lights, gowning lockers, or equipment to build a live trail.
          </p>
        </div>
      ) : (
        interactions.map((entry) => {
          const icon =
            entry.kind === 'door' ? (
              <DoorOpen className="w-4 h-4 text-cyan-500" />
            ) : entry.kind === 'light' ? (
              <Lightbulb className="w-4 h-4 text-amber-500" />
            ) : entry.kind === 'sop' ? (
              <BookOpen className="w-4 h-4 text-violet-500" />
            ) : entry.kind === 'equipment' ? (
              <Wrench className="w-4 h-4 text-emerald-500" />
            ) : entry.kind === 'gown' ? (
              <ShieldCheck className="w-4 h-4 text-cyan-400" />
            ) : entry.kind === 'room' ? (
              <MapPin className="w-4 h-4 text-sky-500" />
            ) : (
              <MessageSquare className="w-4 h-4 text-pink-500" />
            );

          return (
            <div
              key={entry.id}
              className="p-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-[#171720] flex items-start justify-between gap-2.5"
            >
              <div className="flex items-start gap-2.5 min-w-0">
                <div className="mt-0.5 p-2 rounded-lg bg-white dark:bg-[#1F1F2B] border border-zinc-200 dark:border-zinc-800 shrink-0">
                  {icon}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-[11px] text-zinc-400">
                    <span className="font-mono font-semibold text-violet-600 dark:text-violet-400">
                      {entry.targetCode}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">
                      {new Date(entry.timestamp).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                  <div className="text-xs font-semibold text-zinc-900 dark:text-white truncate mt-0.5">
                    {entry.targetName}
                  </div>
                  <div className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                    {entry.summary}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                {entry.roomId && (
                  <button
                    type="button"
                    onClick={() => {
                      tts.stop();
                      setScreen('workspace');
                      walkInsideRoom(entry.roomId!);
                    }}
                    className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg bg-violet-500/15 text-violet-600 dark:text-violet-300 hover:bg-violet-500/25 transition-colors cursor-pointer"
                    title="Walk inside room in 3D"
                  >
                    <Footprints className="w-4 h-4" />
                  </button>
                )}
                {entry.kind === 'equipment' && (
                  <button
                    type="button"
                    onClick={() => {
                      tts.stop();
                      setScreen('workspace');
                      focusEntity({ type: 'asset', id: entry.targetId });
                      openEntityInfo({ type: 'asset', id: entry.targetId });
                    }}
                    className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 hover:bg-emerald-500/25 transition-colors cursor-pointer"
                    title="Inspect equipment in 3D"
                  >
                    <Eye className="w-4 h-4" />
                  </button>
                )}
                {entry.sopId && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedSopId(entry.sopId!);
                      setCenterTab('sops');
                      setMobileTab('sops');
                    }}
                    className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg bg-amber-500/15 text-amber-600 dark:text-amber-300 hover:bg-amber-500/25 transition-colors cursor-pointer"
                    title="Open SOP"
                  >
                    <BookOpen className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          );
        })
      )}
    </div>
  );

  const renderFacilityContent = () => (
    <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
      <div className="p-3 border-b border-zinc-200 dark:border-zinc-800 shrink-0">
        <div className="relative">
          <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={facilityQuery}
            onChange={(e) => setFacilityQuery(e.target.value)}
            placeholder="Filter rooms by code, grade, or owner..."
            className="w-full min-h-[40px] pl-9 pr-3 py-1.5 rounded-xl bg-zinc-100 dark:bg-[#191922] border border-zinc-200 dark:border-zinc-800 text-xs focus:outline-none focus:border-violet-500"
          />
        </div>
      </div>
      <div className="flex-1 overflow-y-auto overscroll-contain p-3 space-y-2.5">
        {filteredRooms.map((room) => {
          const dept = departments.find((d) => d.id === room.departmentId);
          const owner = getDefaultRoomOwner(room, dept);
          const cc = room.costCenter || getDepartmentCostCenter(dept);
          const eqCount = scene.assets.filter((a) => a.roomId === room.id).length;
          const fire = getEffectiveRoomFireSafety(room);
          const lightOn = roomLights[room.id] ?? true;

          return (
            <div
              key={room.id}
              className="p-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-[#171720] space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-[11px] text-zinc-500 dark:text-zinc-400">
                    <span className="font-mono font-semibold text-violet-600 dark:text-violet-400">
                      {room.code}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{room.environmental.cleanroomGrade}</span>
                    <span aria-hidden="true">·</span>
                    <span className={lightOn ? 'text-amber-500' : 'text-zinc-500'}>
                      {lightOn ? 'Lights On' : 'Lights Off'}
                    </span>
                  </div>
                  <div className="text-xs font-semibold text-zinc-900 dark:text-white truncate mt-0.5">
                    {room.name}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      tts.stop();
                      setScreen('workspace');
                      walkInsideRoom(room.id);
                    }}
                    className="min-h-[34px] px-3 py-1 rounded-lg bg-violet-600 text-white text-xs font-semibold hover:bg-violet-500 transition-colors cursor-pointer"
                  >
                    Walk
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      tts.stop();
                      setScreen('workspace');
                      focusEntity({ type: 'room', id: room.id });
                      openEntityInfo({ type: 'room', id: room.id });
                    }}
                    className="min-h-[34px] px-3 py-1 rounded-lg bg-zinc-200 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-200 text-xs font-semibold hover:bg-zinc-300 dark:hover:bg-zinc-700 transition-colors cursor-pointer"
                  >
                    Info
                  </button>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] text-zinc-500 dark:text-zinc-400 tabular-nums">
                <span>Owner: {owner}</span>
                <span aria-hidden="true">·</span>
                <span>CC: {cc}</span>
                <span aria-hidden="true">·</span>
                <span>{eqCount} Assets</span>
                <span aria-hidden="true">·</span>
                <span>{fire.sensors.length} Fire Sensors</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );

  // Studio Column (3D MAYA Stage + Collapsible Accordions for Mood & Voice)
  const studioPanel = (
    <section
      className={`${
        mobileTab === 'studio' ? 'flex' : 'hidden'
      } lg:flex lg:col-span-4 flex-col gap-3 min-h-0 flex-1 lg:flex-initial overflow-y-auto lg:overflow-hidden`}
    >
      <div className="flex-1 min-h-[300px] lg:min-h-[260px]">
        <MayaStage3D
          stateName={currentState}
          expression={currentExpression}
          isThinking={isThinking}
          isReadingSop={isReadingSop}
          isSpeaking={tts.isPlaying}
          isGowned={isGowned}
          onToggleGown={() => setGowned(!isGowned, 'MAYA Life Studio')}
          statusNote={statusNote}
        />
      </div>

      {/* Collapsible Controls below Stage — keeps 3D viewport spacious */}
      <div className="space-y-2 shrink-0 lg:max-h-[42%] lg:overflow-y-auto overscroll-contain">
        <AccordionSection
          title="Pose & Expression"
          meta={`${currentState} · ${currentExpression}`}
          open={studioMoodOpen}
          onToggle={() => setStudioMoodOpen((v) => !v)}
          action={
            isReadingSop ? (
              <button
                type="button"
                onClick={() => stopReadingSop()}
                className="text-[11px] font-semibold text-violet-500 hover:underline cursor-pointer whitespace-nowrap"
              >
                Stop SOP
              </button>
            ) : undefined
          }
        >
          <div className="space-y-3">
            <div className="grid grid-cols-4 gap-1.5">
              {QUICK_STATES.map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() =>
                    setMood(st.id, MAYA_STATES[st.id].expression, `Switched MAYA into ${st.label} state`)
                  }
                  className={`min-h-[36px] px-2 py-1.5 rounded-lg text-[11px] font-medium transition-colors cursor-pointer ${
                    currentState === st.id && !isThinking
                      ? 'bg-violet-600 text-white shadow-sm'
                      : 'bg-zinc-100 dark:bg-[#1B1B26] text-zinc-700 dark:text-zinc-300 hover:bg-violet-500/15 hover:text-violet-600 dark:hover:text-violet-300'
                  }`}
                >
                  {st.label}
                </button>
              ))}
            </div>

            <div className="pt-2.5 border-t border-zinc-200 dark:border-zinc-800">
              <div className="text-[11px] font-medium text-zinc-500 mb-2">
                Facial Expression
              </div>
              <div className="flex flex-wrap gap-1.5">
                {QUICK_EXPRESSIONS.map((expr) => (
                  <button
                    key={expr}
                    type="button"
                    onClick={() => setMood(currentState, expr, `Expression: ${expr}`)}
                    className={`min-h-[32px] px-2.5 py-1 rounded-lg text-[11px] capitalize transition-colors cursor-pointer ${
                      currentExpression === expr
                        ? 'bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-500/40 font-semibold'
                        : 'bg-zinc-100 dark:bg-[#1B1B26] text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
                    }`}
                  >
                    {expr}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </AccordionSection>

        <AccordionSection
          title="MAYA Voice & Reading"
          meta={`Voice: ${tts.voiceName} · ${tts.playbackRate}× speed`}
          open={studioVoiceOpen}
          onToggle={() => setStudioVoiceOpen((v) => !v)}
          action={
            <button
              type="button"
              onClick={() =>
                void tts.speak({
                  id: 'maya-voice-sample',
                  label: `Voice Check (${tts.voiceName})`,
                  text: `Hello! I am Maya, your GMP digital twin specialist. Select any SOP summary or chat reply, and I will read the key parameters and safety steps aloud for you.`,
                })
              }
              className="min-h-[32px] px-2.5 py-1 rounded-lg bg-violet-500/15 hover:bg-violet-500/25 text-violet-700 dark:text-violet-300 text-[11px] font-semibold flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <Volume2 className="w-3.5 h-3.5" />
              <span>Test</span>
            </button>
          }
        >
          <div className="space-y-3">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
              {MAYA_TTS_VOICES.map((v) => (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => tts.setVoiceName(v.id)}
                  className={`px-2.5 py-2 rounded-lg border text-left transition-colors cursor-pointer ${
                    tts.voiceName === v.id
                      ? 'bg-violet-600/15 border-violet-500/60 text-zinc-900 dark:text-white'
                      : 'bg-zinc-50 dark:bg-[#1A1A25] border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400 hover:border-violet-500/40'
                  }`}
                >
                  <div className="text-xs font-semibold">{v.label}</div>
                  <div className="text-[10px] opacity-75">{v.tone}</div>
                </button>
              ))}
            </div>

            <div className="flex items-center justify-between gap-2 pt-2 border-t border-zinc-200 dark:border-zinc-800">
              <span className="text-[11px] font-medium text-zinc-500">Reading Speed</span>
              <div className="flex items-center gap-1">
                {MAYA_TTS_SPEEDS.map((spd) => (
                  <button
                    key={spd}
                    type="button"
                    onClick={() => tts.setPlaybackRate(spd)}
                    className={`min-h-[32px] px-2.5 py-1 rounded-lg text-[11px] font-mono tabular-nums cursor-pointer transition-colors ${
                      tts.playbackRate === spd
                        ? 'bg-violet-600 text-white font-semibold'
                        : 'bg-zinc-100 dark:bg-[#1B1B26] text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
                    }`}
                  >
                    {spd}×
                  </button>
                ))}
              </div>
            </div>
          </div>
        </AccordionSection>
      </div>
    </section>
  );

  // Center Column on Desktop (SOPs + Workflow + Activity + Rooms)
  // On Mobile: 'sops' tab shows SOPs directly; 'logs' tab shows Rooms / Workflow / Activity sub-tabs
  const centerPanel = (
    <section
      className={`${
        mobileTab === 'sops' || mobileTab === 'logs' ? 'flex' : 'hidden'
      } lg:flex lg:col-span-4 flex-col rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#121218] overflow-hidden min-h-0 flex-1 lg:flex-initial`}
    >
      {/* Desktop Segmented Tabs */}
      <div className="hidden lg:flex items-center gap-1 p-2 border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-[#16161E] shrink-0">
        {(
          [
            { id: 'sops', label: `SOPs (${sops.length})`, icon: BookOpen },
            { id: 'workflow', label: `Workflow (${workflowEvents.length})`, icon: Clock },
            { id: 'interactions', label: `Activity (${interactions.length})`, icon: Activity },
            { id: 'facility', label: `Rooms (${scene.rooms.length})`, icon: Compass },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = centerTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setCenterTab(tab.id)}
              className={`flex-1 min-h-[38px] flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-xl text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                active
                  ? 'bg-violet-600 text-white shadow-xs'
                  : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-200/70 dark:hover:bg-zinc-800'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Mobile Sub-tabs when on Logs tab */}
      {mobileTab === 'logs' && (
        <div className="flex lg:hidden items-center gap-1 p-2 border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-[#16161E] shrink-0">
          {(
            [
              { id: 'facility', label: `Rooms (${scene.rooms.length})`, icon: Compass },
              { id: 'workflow', label: `Workflow (${workflowEvents.length})`, icon: Clock },
              { id: 'interactions', label: `Activity (${interactions.length})`, icon: Activity },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = logsSubTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setLogsSubTab(tab.id)}
                className={`flex-1 min-h-[40px] flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-violet-600 text-white'
                    : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-200/70 dark:hover:bg-zinc-800'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Desktop Active View */}
      <div className="hidden lg:flex flex-1 min-h-0 flex-col overflow-hidden">
        {centerTab === 'sops' && renderSopsContent()}
        {centerTab === 'workflow' && renderWorkflowContent()}
        {centerTab === 'interactions' && renderInteractionsContent()}
        {centerTab === 'facility' && renderFacilityContent()}
      </div>

      {/* Mobile Active View */}
      <div className="flex lg:hidden flex-1 min-h-0 flex-col overflow-hidden">
        {mobileTab === 'sops' ? (
          renderSopsContent()
        ) : logsSubTab === 'facility' ? (
          renderFacilityContent()
        ) : logsSubTab === 'workflow' ? (
          renderWorkflowContent()
        ) : (
          renderInteractionsContent()
        )}
      </div>
    </section>
  );

  // Right Column: Live Multi-Thread AI Chat with MAYA + Per-Message TTS
  const chatPanel = (
    <section
      className={`${
        mobileTab === 'chat' ? 'flex' : 'hidden'
      } lg:flex lg:col-span-4 flex-col rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#121218] overflow-hidden min-h-0 flex-1 lg:flex-initial`}
    >
      {/* Chat Thread Header */}
      <div className="px-3.5 py-2.5 border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-[#16161E] flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => setShowThreadList((v) => !v)}
            className={`min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl border text-xs transition-colors cursor-pointer shrink-0 ${
              showThreadList
                ? 'bg-violet-600 border-violet-500 text-white'
                : 'bg-white dark:bg-[#1D1D28] border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-300 hover:border-violet-500'
            }`}
            title={`Conversations (${lifeThreads.length})`}
            aria-label="Toggle conversation threads"
          >
            <List className="w-4 h-4" />
          </button>
          <div className="min-w-0">
            <div className="text-xs font-bold text-zinc-900 dark:text-white truncate">
              {activeLifeThread?.title || 'Chat with MAYA'}
            </div>
            <div className="text-[11px] text-zinc-500 truncate">
              {lifeThreads.length} {lifeThreads.length === 1 ? 'thread' : 'threads'} · Auto AI Titles · SOPs &amp; Twin
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              createLifeThread();
              setShowThreadList(false);
            }}
            className="min-h-[36px] flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
            title="Start a new dedicated MAYA chat"
          >
            <MessageSquarePlus className="w-3.5 h-3.5" />
            <span>New</span>
          </button>
          <button
            type="button"
            onClick={clearLifeChat}
            className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-xl text-zinc-400 hover:text-rose-500 hover:bg-rose-500/10 transition-colors cursor-pointer"
            title="Clear current chat"
            aria-label="Clear current chat"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Collapsible Thread Selector Drawer */}
      {showThreadList && (
        <div className="border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50/90 dark:bg-[#14141C] p-2.5 space-y-1.5 max-h-52 overflow-y-auto overscroll-contain shrink-0">
          {lifeThreads.map((th) => {
            const isAct = th.id === activeLifeThreadId;
            return (
              <div
                key={th.id}
                className={`min-h-[44px] flex items-center justify-between gap-2 px-3 py-2 rounded-xl border transition cursor-pointer ${
                  isAct
                    ? 'bg-violet-600/15 border-violet-500/60 text-zinc-900 dark:text-white'
                    : 'bg-white dark:bg-[#191923] border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-300 hover:border-violet-500/40'
                }`}
                onClick={() => {
                  selectLifeThread(th.id);
                  setShowThreadList(false);
                }}
              >
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-semibold truncate">{th.title}</div>
                  <div className="text-[10.5px] text-zinc-400 font-mono tabular-nums">
                    {th.messages.length} msgs ·{' '}
                    {new Date(th.updatedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </div>
                </div>
                {lifeThreads.length > 1 && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      deleteLifeThread(th.id);
                    }}
                    className="p-1.5 rounded-lg text-zinc-400 hover:text-rose-500 cursor-pointer shrink-0"
                    title="Delete chat thread"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Single Smooth Scroll Message Feed */}
      <div ref={chatScrollRef} className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-3.5 space-y-3">
        {lifeChatMessages.map((msg) => {
          const isUser = msg.role === 'user';
          const msgTtsId = `chat-msg-${msg.id}`;
          const isMsgLoading = tts.loadingId === msgTtsId;
          const isMsgPlaying = tts.speakingId === msgTtsId && tts.isPlaying;
          const isMsgPaused = tts.speakingId === msgTtsId && tts.isPaused;

          return (
            <div key={msg.id} className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}>
              <div
                className={`max-w-[94%] rounded-2xl px-3.5 py-2.5 text-xs ${
                  isUser
                    ? 'bg-violet-600 text-white rounded-br-md'
                    : 'bg-zinc-100 dark:bg-[#191923] border border-zinc-200/80 dark:border-zinc-800 text-zinc-800 dark:text-zinc-200 rounded-bl-md'
                }`}
              >
                {!isUser && (
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <div className="flex items-center gap-1.5 text-[11px] font-mono text-violet-600 dark:text-violet-400 min-w-0 truncate">
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                      <span>MAYA{msg.mayaState ? ` · ${msg.mayaState}` : ''}</span>
                      {msg.citedSopCodes && msg.citedSopCodes.length > 0 && (
                        <span className="text-amber-600 dark:text-amber-400 truncate">
                          · {msg.citedSopCodes.join(', ')}
                        </span>
                      )}
                    </div>

                    <button
                      type="button"
                      disabled={isMsgLoading}
                      onClick={() =>
                        handleSpeakChatMessage(
                          msg.id,
                          msg.content,
                          msg.citedSopCodes?.[0]
                            ? `${msg.citedSopCodes[0]} Explanation`
                            : activeLifeThread?.title || 'MAYA Summary'
                        )
                      }
                      className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[10.5px] font-semibold transition-colors cursor-pointer shrink-0 disabled:opacity-55 ${
                        isMsgPlaying || isMsgPaused
                          ? 'bg-emerald-600 text-white'
                          : 'bg-white dark:bg-[#12121A] border border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200 hover:border-violet-500 hover:text-violet-600 dark:hover:text-violet-300'
                      }`}
                      title="Have MAYA read this message aloud"
                    >
                      {isMsgLoading ? (
                        <Loader2 className="w-3 h-3 animate-spin" />
                      ) : isMsgPlaying ? (
                        <Pause className="w-3 h-3" />
                      ) : (
                        <Volume2 className="w-3 h-3" />
                      )}
                      <span>
                        {isMsgLoading
                          ? t.common.loading
                          : isMsgPlaying
                            ? t.mayaLife.pause
                            : isMsgPaused
                              ? t.mayaLife.resume
                              : t.mayaLife.listen}
                      </span>
                    </button>
                  </div>
                )}

                {isUser ? (
                  <p
                    dir={detectTextDirection(msg.content)}
                    className={`whitespace-pre-wrap leading-relaxed ${
                      containsPersianOrArabic(msg.content) ? 'font-persian text-right' : ''
                    }`}
                  >
                    {msg.content}
                  </p>
                ) : (
                  <RichMarkdownRenderer
                    markdown={msg.content}
                    isDark={theme === 'dark'}
                    compact
                  />
                )}

                {/* Navigation Targets */}
                {!isUser && msg.navigationTargets && msg.navigationTargets.length > 0 && (
                  <div className="mt-2.5 pt-2 border-t border-zinc-200/80 dark:border-zinc-800 flex flex-wrap gap-1.5">
                    {msg.navigationTargets.map((tgt, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => handleNavigateTarget(tgt)}
                        className="inline-flex items-center gap-1.5 min-h-[32px] px-2.5 py-1 rounded-lg bg-violet-500/15 hover:bg-violet-500/25 text-violet-700 dark:text-violet-300 text-[11px] font-semibold transition-colors cursor-pointer"
                      >
                        {tgt.type === 'sop' ? (
                          <BookOpen className="w-3.5 h-3.5" />
                        ) : tgt.type === 'room' ? (
                          <Footprints className="w-3.5 h-3.5" />
                        ) : (
                          <ShieldCheck className="w-3.5 h-3.5" />
                        )}
                        <span>{tgt.code || tgt.name}</span>
                      </button>
                    ))}
                  </div>
                )}

                {/* Suggested Follow-Ups */}
                {!isUser && msg.suggestedPrompts && msg.suggestedPrompts.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {msg.suggestedPrompts.slice(0, 3).map((prompt, idx) => (
                      <button
                        key={idx}
                        type="button"
                        disabled={sending}
                        onClick={() => sendMessage(prompt)}
                        className="text-left px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#121218] border border-zinc-200 dark:border-zinc-700 hover:border-violet-500 text-[11px] text-zinc-600 dark:text-zinc-300 transition-colors cursor-pointer disabled:opacity-50"
                      >
                        {prompt}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          );
        })}

        {sending && (
          <div className="flex items-center gap-2 text-xs text-violet-600 dark:text-violet-400 px-2">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>MAYA is analyzing facility telemetry &amp; SOPs...</span>
          </div>
        )}
      </div>

      {/* Voice Recording / Transcribing Strip */}
      {(transcribe.isRecording || transcribe.isTranscribing) && (
        <div className="px-3.5 py-2 border-t border-violet-500/30 bg-violet-500/10 flex items-center justify-between gap-2 text-xs shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            {transcribe.isTranscribing ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin text-violet-500 shrink-0" />
                <span className="text-violet-700 dark:text-violet-300 font-medium truncate">
                  Transcribing audio...
                </span>
              </>
            ) : (
              <>
                <span className="w-2 h-2 rounded-full bg-rose-500 shrink-0" />
                <span className="font-mono text-xs font-semibold text-rose-600 dark:text-rose-400 tabular-nums">
                  {String(Math.floor(transcribe.durationSec / 60)).padStart(2, '0')}:
                  {String(transcribe.durationSec % 60).padStart(2, '0')}
                </span>
                <div className="flex items-end gap-0.5 h-3.5">
                  {[0.35, 0.7, 1, 0.65, 0.4].map((w, idx) => (
                    <span
                      key={idx}
                      className="w-1 rounded-full bg-violet-500 transition-all duration-75"
                      style={{
                        height: `${Math.max(25, Math.min(100, Math.round((0.2 + transcribe.audioLevel * w) * 100)))}%`,
                      }}
                    />
                  ))}
                </div>
              </>
            )}
          </div>

          {transcribe.isRecording && (
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => {
                  transcribe.cancelRecording();
                  setMood('idle', 'neutral', 'Voice recording cancelled');
                }}
                className="p-1.5 rounded-lg text-zinc-500 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-200/70 dark:hover:bg-zinc-800 cursor-pointer"
                title="Cancel recording"
              >
                <X className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handleToggleVoice}
                className="min-h-[32px] px-2.5 py-1 rounded-lg bg-zinc-200 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200 text-[11px] font-semibold hover:bg-zinc-300 dark:hover:bg-zinc-700 cursor-pointer"
              >
                Insert
              </button>
              <button
                type="button"
                onClick={handleStopAndSendVoice}
                className="min-h-[32px] px-3 py-1 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-[11px] font-semibold cursor-pointer"
              >
                Send
              </button>
            </div>
          )}
        </div>
      )}

      {/* Quick Chart & Table Prompt Strip */}
      <div className="px-3 py-1.5 border-t border-zinc-200/80 dark:border-zinc-800/80 bg-zinc-50/70 dark:bg-[#13131A] flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0">
        <span className="text-[11px] text-zinc-500 whitespace-nowrap">Templates:</span>
        {MARKDOWN_TEMPLATES.slice(0, 6).map((tpl) => (
          <button
            key={tpl.id}
            type="button"
            disabled={sending}
            onClick={() => sendMessage(tpl.chatPrompt)}
            title={tpl.description}
            className="min-h-[28px] px-2.5 py-1 rounded-lg border border-zinc-200 dark:border-zinc-700/80 bg-white dark:bg-[#1B1C26] text-[11px] font-medium text-zinc-700 dark:text-zinc-300 hover:border-violet-500 hover:text-violet-600 dark:hover:text-violet-300 transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-45"
          >
            {tpl.shortLabel}
          </button>
        ))}
      </div>

      {/* Input Composer */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          sendMessage(chatInput);
        }}
        className="p-2.5 border-t border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-[#16161E] flex items-center gap-2 shrink-0"
      >
        <button
          type="button"
          disabled={sending || transcribe.isTranscribing}
          onClick={handleToggleVoice}
          className={`min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl border transition-colors shrink-0 cursor-pointer disabled:opacity-45 ${
            transcribe.isRecording
              ? 'bg-rose-600 border-rose-500 text-white shadow-sm'
              : 'bg-white dark:bg-[#101016] border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-300 hover:border-violet-500 hover:text-violet-500'
          }`}
          title={transcribe.isRecording ? 'Stop & Transcribe Voice' : 'Speak to MAYA'}
          aria-label={transcribe.isRecording ? 'Stop recording' : 'Start voice transcription'}
        >
          {transcribe.isTranscribing ? (
            <Loader2 className="w-4 h-4 animate-spin text-violet-500" />
          ) : transcribe.isRecording ? (
            <Square className="w-4 h-4 fill-current" />
          ) : (
            <Mic className="w-4 h-4" />
          )}
        </button>
        <input
          dir={detectTextDirection(chatInput, dir)}
          value={chatInput}
          onChange={(e) => setChatInput(e.target.value)}
          placeholder={
            transcribe.isRecording
              ? t.mayaLife.listening
              : t.mayaLife.askPlaceholder
          }
          className={`flex-1 min-h-[42px] px-3.5 py-2 rounded-xl bg-white dark:bg-[#101016] border border-zinc-200 dark:border-zinc-700 text-xs focus:outline-none focus:border-violet-500 ${
            containsPersianOrArabic(chatInput) || language === 'fa' ? 'font-persian' : ''
          }`}
        />
        <button
          type="submit"
          disabled={sending || !chatInput.trim()}
          className="min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl gradian-violet-amber text-white shadow-sm hover:opacity-95 transition-opacity disabled:opacity-45 cursor-pointer shrink-0"
          aria-label="Send message to MAYA"
        >
          <Send className="w-4 h-4" />
        </button>
      </form>
    </section>
  );

  return (
    <div className="flex flex-col h-[100dvh] w-screen overflow-hidden bg-zinc-100 dark:bg-[#09090D] text-zinc-900 dark:text-zinc-100">
      {/* Compact Top Studio Header */}
      <header className="h-13 px-3 sm:px-5 border-b border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#111117] flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => {
              tts.stop();
              setScreen('workspace');
            }}
            className="min-h-[38px] flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-[#181822] hover:border-violet-500 text-xs font-medium text-zinc-700 dark:text-zinc-200 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
            <span className="hidden sm:inline">{t.mayaLife.backToTwin}</span>
          </button>

          {savedWalkPose && (
            <button
              type="button"
              onClick={handleResumePreviousGamePos}
              className="min-h-[38px] flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
              title={`Return MAYA to saved 3D position (${savedWalkPose.x}, ${savedWalkPose.z})`}
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span className="hidden md:inline">
                {t.mayaLife.resumeWalk}{savedWalkPose.roomCode ? ` · ${savedWalkPose.roomCode}` : ''}
              </span>
              <span className="md:hidden">{t.mayaLife.resume}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              tts.stop();
              setScreen('hub');
            }}
            className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-[#181822] hover:border-violet-500 text-zinc-600 dark:text-zinc-300 transition-colors cursor-pointer shrink-0"
            title={t.hub.title}
            aria-label={t.hub.title}
          >
            <Home className="w-4 h-4" />
          </button>

          <div className="h-5 w-px bg-zinc-200 dark:bg-zinc-800 hidden sm:block" />

          <div className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 rounded-xl gradian-violet-amber text-white flex items-center justify-center shadow-sm shrink-0">
              <Bot className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h1 className="text-sm font-bold text-zinc-900 dark:text-white truncate leading-tight">
                {t.mayaLife.studioTitle}
              </h1>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate leading-tight">
                {activeRoomCode ? `${activeRoomCode} · ${activeRoomName}` : scene.name}
              </p>
            </div>
          </div>
        </div>

        {/* Right Header Controls: Language Switcher + Quiet Inline Facility Summary */}
        <div className="flex items-center gap-2.5 shrink-0">
          <div className="hidden lg:flex items-center gap-3 text-xs text-zinc-500 dark:text-zinc-400 font-mono tabular-nums">
            <span>{sops.length} {t.mayaLife.sopsCount}</span>
            <span aria-hidden="true">·</span>
            <span>{openDoorCount} {t.mayaLife.doorsOpen}</span>
            <span aria-hidden="true">·</span>
            <span>
              {Math.max(0, scene.rooms.length - lightsOffCount)}/{scene.rooms.length} {t.mayaLife.lightsOn}
            </span>
          </div>
          <LanguageSwitcher variant="pill" />
        </div>
      </header>

      {/* Contextual MAYA Voice Player Bar (only visible while TTS is loading, playing, or paused) */}
      {hasActiveAudio && (
        <div className="px-3 sm:px-5 py-2 border-b border-violet-500/35 bg-violet-500/[0.08] dark:bg-[#161426] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <button
              type="button"
              disabled={Boolean(tts.loadingId)}
              onClick={tts.togglePause}
              className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-full bg-violet-600 hover:bg-violet-500 text-white cursor-pointer shrink-0 disabled:opacity-60"
              aria-label={tts.isPlaying ? 'Pause voice' : 'Resume voice'}
            >
              {tts.loadingId ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : tts.isPlaying ? (
                <Pause className="w-3.5 h-3.5" />
              ) : (
                <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
              )}
            </button>

            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-zinc-900 dark:text-white truncate">
                  {tts.loadingId ? `Synthesizing ${tts.activeLabel}...` : tts.activeLabel}
                </span>
                <span className="font-mono text-[11px] text-zinc-500 dark:text-zinc-400 tabular-nums shrink-0">
                  {tts.loadingId
                    ? tts.voiceName
                    : `${formatAudioSeconds(tts.currentTime)} / ${formatAudioSeconds(tts.duration)}`}
                </span>
              </div>
              <button
                type="button"
                onClick={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  const ratio = (e.clientX - rect.left) / Math.max(1, rect.width);
                  tts.seekToRatio(ratio);
                }}
                className="block w-full h-1.5 rounded-full bg-zinc-300 dark:bg-zinc-800 overflow-hidden cursor-pointer"
                aria-label="Seek voice briefing"
              >
                <span
                  className="block h-full rounded-full bg-gradient-to-r from-violet-500 to-cyan-400 transition-all duration-150"
                  style={{ width: `${tts.loadingId ? 35 : tts.progressPct}%` }}
                />
              </button>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={cyclePlaybackSpeed}
              className="min-h-[32px] px-2 py-1 rounded-lg bg-white dark:bg-[#1E1C32] border border-zinc-200 dark:border-zinc-700 text-[11px] font-mono font-semibold text-zinc-700 dark:text-zinc-200 tabular-nums cursor-pointer"
              title="Change reading speed"
            >
              {tts.playbackRate}×
            </button>
            <button
              type="button"
              onClick={tts.stop}
              className="min-h-[32px] min-w-[32px] flex items-center justify-center rounded-lg text-zinc-500 hover:text-rose-500 hover:bg-rose-500/10 cursor-pointer"
              title="Stop MAYA voice"
              aria-label="Stop MAYA voice"
            >
              <VolumeX className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Main Responsive Workspace: Single-Panel Tabbed on Mobile/Tablet, 3-Column Studio on Desktop */}
      <main className="flex-1 min-h-0 flex flex-col lg:grid lg:grid-cols-12 gap-3 p-2.5 sm:p-3 overflow-hidden">
        {studioPanel}
        {centerPanel}
        {chatPanel}
      </main>

      {/* Mobile & Tablet Thumb-Zone Bottom Tab Bar */}
      <nav
        aria-label="MAYA Life Navigation"
        className="lg:hidden grid grid-cols-4 border-t border-zinc-200 dark:border-zinc-800 bg-white/95 dark:bg-[#111117]/95 backdrop-blur-md shrink-0"
      >
        {(
          [
            { id: 'studio', label: t.mayaLife.studioTab, icon: Sliders },
            { id: 'sops', label: t.mayaLife.sopsTab, icon: BookOpen },
            { id: 'chat', label: t.mayaLife.chatTab, icon: MessageSquare },
            { id: 'logs', label: t.mayaLife.facilityTab, icon: Compass },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = mobileTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setMobileTab(item.id)}
              className={`min-h-[54px] flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-colors cursor-pointer ${
                active
                  ? 'text-violet-600 dark:text-violet-400'
                  : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
};
