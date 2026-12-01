import { create } from 'zustand';
import { persist } from 'zustand/middleware';

/**
 * Extensible Multi-Language Architecture for Gradian Digital Twin Studio.
 * Currently ships with English (`en`, LTR) and Persian / Farsi (`fa`, RTL, Vazirmatn).
 * Adding future locales (e.g. `ar`, `de`, `es`, `fr`, `tr`) only requires adding a
 * descriptor in `LANGUAGE_REGISTRY` and a translation table in `TRANSLATIONS`.
 */
export type BuiltInLanguageCode = 'en' | 'fa';
export type LanguageCode = BuiltInLanguageCode | (string & {});

export interface LanguageDescriptor {
  code: LanguageCode;
  name: string;
  nativeName: string;
  shortLabel: string;
  dir: 'ltr' | 'rtl';
  bcp47: string;
  fontClass: string;
  /** Natural language name sent to Gemini / MAYA AI & TTS */
  aiLanguageName: string;
}

export const LANGUAGE_REGISTRY: Record<string, LanguageDescriptor> = {
  en: {
    code: 'en',
    name: 'English',
    nativeName: 'English',
    shortLabel: 'EN',
    dir: 'ltr',
    bcp47: 'en-US',
    fontClass: '',
    aiLanguageName: 'English',
  },
  fa: {
    code: 'fa',
    name: 'Persian (Farsi)',
    nativeName: 'فارسی',
    shortLabel: 'فا',
    dir: 'rtl',
    bcp47: 'fa-IR',
    fontClass: 'font-persian',
    aiLanguageName: 'Persian (Farsi)',
  },
};

export interface TranslationDictionary {
  common: {
    language: string;
    switchLanguage: string;
    close: string;
    reset: string;
    cancel: string;
    save: string;
    apply: string;
    retry: string;
    search: string;
    searchPlaceholder: string;
    active: string;
    loading: string;
    back: string;
    open: string;
    exit: string;
    on: string;
    off: string;
    day: string;
    night: string;
    rooms: string;
    assets: string;
    floors: string;
    campus: string;
    focus: string;
    info: string;
    schedule: string;
    walk: string;
    hvac: string;
    eligibility: string;
  };
  toolbar: {
    backToHub: string;
    design: string;
    view: string;
    tools: string;
    cadToolsTitle: string;
    select: string;
    room: string;
    wall: string;
    door: string;
    window: string;
    staircase: string;
    equipment: string;
    paint: string;
    flowRoute: string;
    camera: string;
    measure: string;
    allBuildingsSite: string;
    allFloorsBuilding: string;
    searchQuick: string;
    mode2d: string;
    mode3d: string;
    modeOrtho: string;
    modeSplit: string;
    viewPresets: string;
    heatmap: string;
    sectionCut: string;
    floorDecomp: string;
    nightMode: string;
    dayMode: string;
    navMeshOverlay: string;
    flowsOverlay: string;
    undo: string;
    redo: string;
    walkthrough: string;
    vrMode: string;
    arMode: string;
    exitVr: string;
    exitAr: string;
    saveValidate: string;
    autoSaveOn: string;
    autoSaveOff: string;
    voiceCommand: string;
    mayaAi: string;
    mayaLife: string;
    telemetry: string;
    gmpOps: string;
    scheduling: string;
    cadOcr: string;
    qrScanner: string;
    more: string;
    moreTitle: string;
    themeToggle: string;
    studiosSection: string;
    gmpSection: string;
    securitySection: string;
    aiFloorPlanner: string;
    modelsGallery: string;
    camerasPanel: string;
    rackDesigner: string;
    xrStudio: string;
    auditTrail: string;
    riskHeatmap: string;
    assetPdf: string;
    productionLines: string;
    predictiveForecast: string;
    gmpWorkflows: string;
    workOrders: string;
    complianceCalendar: string;
    sopsWiki: string;
    qrDesigner: string;
    miniMap: string;
    aclRoles: string;
    autoSaveIdle: string;
    saveCloud: string;
    signInSync: string;
    syncing: string;
    captureSnapshot: string;
    exportReport: string;
    units: string;
    lightTheme: string;
    darkTheme: string;
    restorePanels: string;
    focusViewport: string;
  };
  studio: {
    floors: string;
    rooms: string;
    walls: string;
    doors: string;
    windows: string;
    staircase: string;
    equipment: string;
    hvac: string;
    lights: string;
    textures: string;
    snap: string;
    measure: string;
    detectSpaces: string;
    selectTool: string;
    move: string;
    rotate: string;
    scale: string;
    paint: string;
    clearMeasure: string;
    grid: string;
    snapOn: string;
    snapOff: string;
  };
  staircase: {
    title: string;
    subtitle: string;
    placeHint: string;
    style: string;
    styleStraight: string;
    styleLShaped: string;
    styleUShaped: string;
    styleSpiral: string;
    styleFireCore: string;
    fromFloor: string;
    toFloor: string;
    width: string;
    length: string;
    steps: string;
    rotation: string;
    handrails: string;
    fireRated: string;
    navMeshSnapped: string;
    navMeshPending: string;
    reSnapNavMesh: string;
    deleteStaircase: string;
    climbTo: string;
    descendTo: string;
    takeStairs: string;
    multiFloorRoute: string;
    noTargetFloor: string;
    placedToast: string;
    allBuildingFloors: string;
    currentFloorTag: string;
    otherFloorTag: string;
  };
  panels: {
    hierarchy: string;
    spaces: string;
    objects: string;
    layers: string;
    references: string;
    properties: string;
    materials: string;
    cameras: string;
    analytics: string;
    flows: string;
    validation: string;
    copilot: string;
    schema: string;
    sceneDock: string;
    xray: string;
    sensors: string;
    fmea: string;
    staircases: string;
    timeline: string;
    playback: string;
    today: string;
    noSelection: string;
    selectPrompt: string;
    nameLabel: string;
    codeLabel: string;
    dimensions: string;
    position: string;
    deleteLabel: string;
  };
  mobile: {
    explore: string;
    site: string;
    assets: string;
    qrAr: string;
    alerts: string;
    touchHint: string;
    launchVr: string;
    launchAr: string;
    switch2d: string;
    switch3d: string;
    searchFacility: string;
    facilityBrowser: string;
    liveAlerts: string;
    noActiveAlerts: string;
  };
  viewport: {
    walkMode: string;
    walkShort: string;
    firstPerson: string;
    thirdPersonMaya: string;
    gownOn: string;
    gownOff: string;
    navMesh: string;
    hidePad: string;
    showPad: string;
    goTo: string;
    guide: string;
    here: string;
    destinations: string;
    routingNoGo: string;
    gmpPath: string;
    shortestPath: string;
    uncongestedPath: string;
    walkControlsHint: string;
    doorsOpenCount: string;
    openDoor: string;
    closeDoor: string;
    toggleLight: string;
    webxrVrActive: string;
    webxrArActive: string;
    vrImmersionWalk: string;
    arPassthroughWalk: string;
    vrSubtitleWebxr: string;
    vrSubtitlePreview: string;
    arSubtitleWebxr: string;
    arSubtitlePassthrough: string;
    stereoEyes: string;
    stereoOn: string;
    switchToAr: string;
    switchToVr: string;
    scale1to1: string;
    scaleTabletop: string;
    exitXr: string;
    touchGesturesHint: string;
    touchWalkHint: string;
    doubleTapReset: string;
    sectionCut: string;
    flip: string;
    recenter: string;
  };
  xrModal: {
    title: string;
    subtitle: string;
    liveWebxrVr: string;
    liveWebxrAr: string;
    vrSupported: string;
    arSupported: string;
    fallbackReady: string;
    launchVrNow: string;
    launchArNow: string;
    tabAr: string;
    tabVr: string;
    tabWalk: string;
    tabQr: string;
    enterWalkthrough: string;
  };
  mayaLife: {
    studioTitle: string;
    studioSubtitle: string;
    backToTwin: string;
    walkIn3d: string;
    tabChat: string;
    tabSops: string;
    tabActivity: string;
    tabControls: string;
    readSop: string;
    explainAi: string;
    translateSop: string;
    listenSummary: string;
    stopAudio: string;
    pauseAudio: string;
    resumeAudio: string;
    generatingVoice: string;
    voiceLabel: string;
    speedLabel: string;
    sampleSummaryTitle: string;
    requiredGowning: string;
    fullGownRequired: string;
    standardPpe: string;
    criticalParams: string;
    executionChecklist: string;
    paramCol: string;
    targetCol: string;
    limitCol: string;
    estimatedTime: string;
    minutesUnit: string;
    newChat: string;
    chatsCount: string;
    askPlaceholder: string;
    send: string;
    clearChat: string;
    searchSops: string;
    gowningCleanroom: string;
    standardUniform: string;
    poseLabel: string;
    expressionLabel: string;
    activityLog: string;
    openInTwin: string;
    listenMessage: string;
    listen: string;
    pause: string;
    resume: string;
    preparing: string;
    readAloud: string;
    sampleSummary: string;
    sendToChat: string;
    acknowledge: string;
    acknowledged: string;
    listening: string;
    resumeWalk: string;
    sopsCount: string;
    doorsOpen: string;
    lightsOn: string;
    studioTab: string;
    sopsTab: string;
    chatTab: string;
    facilityTab: string;
  };
  mayaChat: {
    title: string;
    studioTitle: string;
    subtitle: string;
    placeholder: string;
    templates: string;
    newThread: string;
    threads: string;
    applySelected: string;
    thinking: string;
    speakReply: string;
    openLifeStudio: string;
    clearThread: string;
    autoLanguageNote: string;
    send: string;
    hint: string;
  };
  hub: {
    title: string;
    subtitle: string;
    openDemo: string;
    newProject: string;
    mayaLifeCta: string;
    quickSearch: string;
    gmpReadiness: string;
    savedProjects: string;
    openWorkspace: string;
    attentionRequired: string;
    minorDrift: string;
    gmpNominal: string;
  };
  fiveD: {
    modeLabel: string;
    panelTitle: string;
    costManager: string;
    activeFloor: string;
    allFloors: string;
    metricVariance: string;
    metricCapex: string;
    metricTco5y: string;
    metricOpex: string;
    overBudget: string;
    nearCap: string;
    onBudget: string;
    allAssets: string;
    totalBudget: string;
    estimatedCapex: string;
    variance: string;
    tco5Year: string;
    contingency: string;
    energyRate: string;
    targetBudget: string;
    exportCsv: string;
    searchAssets: string;
    tabAssets: string;
    tabRooms: string;
    tabCategories: string;
    budgetCap: string;
    actualCapex: string;
    annualOpex: string;
    focus3d: string;
  };
}

const EN: TranslationDictionary = {
  common: {
    language: 'Language',
    switchLanguage: 'Switch Language',
    close: 'Close',
    reset: 'Reset',
    cancel: 'Cancel',
    save: 'Save',
    apply: 'Apply',
    retry: 'Retry',
    search: 'Search',
    searchPlaceholder: 'Search rooms, equipment, SOPs...',
    active: 'Active',
    loading: 'Loading...',
    back: 'Back',
    open: 'Open',
    exit: 'Exit',
    on: 'ON',
    off: 'OFF',
    day: 'Day',
    night: 'Night',
    rooms: 'Rooms',
    assets: 'Assets',
    floors: 'Floors',
    campus: 'Campus',
    focus: 'Focus',
    info: 'Info',
    schedule: 'Schedule',
    walk: 'Walk',
    hvac: 'HVAC',
    eligibility: 'Eligibility',
  },
  toolbar: {
    backToHub: 'Project Hub',
    design: 'Design',
    view: 'View',
    tools: 'Tools',
    cadToolsTitle: 'Authoring & CAD Tools',
    select: 'Select',
    room: 'Room',
    wall: 'Wall',
    door: 'Door',
    window: 'Window',
    staircase: 'Staircase',
    equipment: 'Equipment',
    paint: 'Paint',
    flowRoute: 'Flow Route',
    camera: 'Camera',
    measure: 'Measure',
    allBuildingsSite: 'All Buildings (Site)',
    allFloorsBuilding: 'All Floors (Building)',
    searchQuick: 'Quick Search',
    mode2d: '2D',
    mode3d: '3D',
    modeOrtho: 'Ortho',
    modeSplit: 'Split',
    viewPresets: 'View Presets',
    heatmap: '3D Environmental Heatmap',
    sectionCut: 'Section Cut',
    floorDecomp: 'Floor Decomposition',
    nightMode: 'Night Mode',
    dayMode: 'Day Mode',
    navMeshOverlay: 'Walkable NavMesh',
    flowsOverlay: 'Material & GMP Flows',
    undo: 'Undo',
    redo: 'Redo',
    walkthrough: 'Character Walkthrough',
    vrMode: 'WebXR VR Walkthrough',
    arMode: 'WebXR AR Mode',
    exitVr: 'Exit VR',
    exitAr: 'Exit AR',
    saveValidate: 'Save & Validate',
    autoSaveOn: 'Auto-save ON',
    autoSaveOff: 'Auto-save OFF',
    voiceCommand: 'Global Voice Command ("Maya, ...")',
    mayaAi: 'Maya AI',
    mayaLife: 'MAYA Life',
    telemetry: 'Live Telemetry',
    gmpOps: 'GMP Operations',
    scheduling: 'Resource Scheduling',
    cadOcr: 'CAD / SVG OCR',
    qrScanner: 'QR Scanner',
    more: 'More Tools',
    moreTitle: 'More Studios, Export & Settings',
    themeToggle: 'Toggle Theme',
    studiosSection: 'Studios & Libraries',
    gmpSection: 'GMP Operations & Labels',
    securitySection: 'Security, Project & Sync',
    aiFloorPlanner: 'AI Floor Planner Playground',
    modelsGallery: '3D Models Gallery (80+ PBR)',
    camerasPanel: 'Cameras & LiveCam Panel',
    rackDesigner: '42U IT / Network Rack Designer',
    xrStudio: 'AR Surface Detection / VR Stereo',
    auditTrail: '21 CFR Part 11 Audit Trail',
    riskHeatmap: 'Facility Risk Heatmap (S×O)',
    assetPdf: 'Asset FMEA & GMP PDF Report',
    productionLines: 'Production Line Eligibility',
    predictiveForecast: 'Predictive Failure Forecast',
    gmpWorkflows: 'GMP Workflows & E-Sign',
    workOrders: 'Work Orders & Cron Jobs',
    complianceCalendar: 'Compliance & Service Calendar',
    sopsWiki: 'SOPs, Records & Troubleshoot Wiki',
    qrDesigner: 'QR Scanner & Label Designer',
    miniMap: 'Draggable Birds-Eye Mini-Map',
    aclRoles: 'ACL, Roles & User Grouping',
    autoSaveIdle: 'Auto-save (60s idle)',
    saveCloud: 'Save to Cloud Workspace',
    signInSync: 'Sign In with Google to Sync',
    syncing: 'Syncing...',
    captureSnapshot: 'Capture Revision Snapshot',
    exportReport: 'Export GLB / JSON / Report',
    units: 'Units',
    lightTheme: 'Switch to Light Theme',
    darkTheme: 'Switch to Dark Charcoal',
    restorePanels: 'Restore Side Panels',
    focusViewport: 'Focus Full Viewport',
  },
  studio: {
    floors: 'Floors',
    rooms: 'Room',
    walls: 'Wall',
    doors: 'Door',
    windows: 'Window',
    staircase: 'Stairs',
    equipment: 'Equipment',
    hvac: 'HVAC',
    lights: 'Lights',
    textures: 'Materials',
    snap: 'Snap',
    measure: 'Measure',
    detectSpaces: 'Detect Rooms',
    selectTool: 'Select',
    move: 'Move',
    rotate: 'Rotate',
    scale: 'Scale',
    paint: 'Paint',
    clearMeasure: 'Clear',
    grid: 'Grid',
    snapOn: 'Snap ON',
    snapOff: 'Snap OFF',
  },
  staircase: {
    title: 'Staircase & Floor Connector',
    subtitle: 'Place vertical transitions snapped to both floor NavMeshes',
    placeHint: 'Click 2D plan or 3D floor to place — auto-snaps landings to NavMesh',
    style: 'Staircase Style',
    styleStraight: 'Straight Run',
    styleLShaped: 'L-Shaped Turn',
    styleUShaped: 'U-Shaped Switchback',
    styleSpiral: 'Spiral Core',
    styleFireCore: 'Fire-Rated GMP Core',
    fromFloor: 'Lower Floor',
    toFloor: 'Connected Floor',
    width: 'Width (m)',
    length: 'Run Length (m)',
    steps: 'Step Count',
    rotation: 'Rotation (°)',
    handrails: 'Safety Handrails',
    fireRated: 'Fire-Rated Enclosure',
    navMeshSnapped: 'NavMesh Snapped',
    navMeshPending: 'Needs Snap',
    reSnapNavMesh: 'Re-Snap to NavMeshes',
    deleteStaircase: 'Delete Staircase',
    climbTo: 'Climb to',
    descendTo: 'Descend to',
    takeStairs: 'Take Stairs',
    multiFloorRoute: 'Multi-Floor Stair Route',
    noTargetFloor: 'Add another floor to this building first',
    placedToast: 'Staircase placed and snapped to floor NavMeshes',
    allBuildingFloors: 'All Building Floors',
    currentFloorTag: 'This Floor',
    otherFloorTag: 'Via Stairs',
  },
  panels: {
    hierarchy: 'Tree',
    spaces: 'Spaces',
    objects: 'Objects',
    layers: 'Layers',
    references: 'Plans',
    properties: 'Properties',
    materials: 'Materials',
    cameras: 'Cameras',
    analytics: 'Analytics',
    flows: 'Flows',
    validation: 'Checks',
    copilot: 'Copilot',
    schema: 'Schema',
    sceneDock: 'Scene Dock',
    xray: 'X-Ray',
    sensors: 'Sensors',
    fmea: 'FMEA',
    staircases: 'Staircases',
    timeline: '4D Timeline',
    playback: 'Playback',
    today: 'Today',
    noSelection: 'Nothing selected',
    selectPrompt: 'Click a room, wall, door, staircase, or asset to inspect and edit.',
    nameLabel: 'Name',
    codeLabel: 'Code',
    dimensions: 'Dimensions',
    position: 'Position',
    deleteLabel: 'Delete',
  },
  mobile: {
    explore: 'Explore',
    site: 'Site',
    assets: 'Assets',
    qrAr: 'QR/AR',
    alerts: 'Alerts',
    touchHint: '1-finger rotate · 2-finger pinch zoom & pan',
    launchVr: 'VR',
    launchAr: 'AR',
    switch2d: '2D',
    switch3d: '3D',
    searchFacility: 'Search rooms & assets...',
    facilityBrowser: 'Facility Browser',
    liveAlerts: 'Live Alarms & Warnings',
    noActiveAlerts: 'All facility sensors are operating within GMP limits.',
  },
  viewport: {
    walkMode: 'Walk Mode',
    walkShort: 'Walk',
    firstPerson: '1st Person',
    thirdPersonMaya: '3rd Person · MAYA',
    gownOn: 'Cleanroom Gown ON',
    gownOff: 'Standard Uniform',
    navMesh: 'NavMesh',
    hidePad: 'Hide Pad',
    showPad: 'Show Pad',
    goTo: 'Go To',
    guide: 'Guide',
    here: 'Here',
    destinations: 'Destinations',
    routingNoGo: 'Routing & No-Go',
    gmpPath: 'GMP Path',
    shortestPath: 'Shortest',
    uncongestedPath: 'Uncongested',
    walkControlsHint: 'WASD / Joystick to walk · Use Go To for multi-floor routes',
    doorsOpenCount: 'doors open',
    openDoor: 'Open Door',
    closeDoor: 'Close Door',
    toggleLight: 'Toggle Light',
    webxrVrActive: 'WebXR VR Active',
    webxrArActive: 'WebXR AR Active',
    vrImmersionWalk: 'VR Immersion Walk',
    arPassthroughWalk: 'AR Passthrough Walk',
    vrSubtitleWebxr: 'Headset Tracked · Thumbstick Walk · Collision Safe',
    vrSubtitlePreview: 'Drag to Look · WASD / Joystick Walk · Stereo Preview',
    arSubtitleWebxr: 'Real-World Passthrough · Walk or Place Digital Twin',
    arSubtitlePassthrough: 'Live Camera AR Overlay · Drag to Look · Joystick Walk',
    stereoEyes: 'Stereo Eyes',
    stereoOn: 'Stereo SBS On',
    switchToAr: 'AR Mode',
    switchToVr: 'VR Mode',
    scale1to1: '1:1 Walk Scale',
    scaleTabletop: 'Tabletop 1:25',
    exitXr: 'Exit XR',
    touchGesturesHint: '1-finger orbit · 2-finger pinch & pan',
    touchWalkHint: 'Drag to look · Pinch zoom · Joystick to walk',
    doubleTapReset: 'Double-tap to focus',
    sectionCut: 'Section Cut',
    flip: 'Flip',
    recenter: 'Recenter',
  },
  xrModal: {
    title: 'WebXR Immersive VR & AR Studio',
    subtitle: 'Walk through the digital twin in real WebXR VR/AR or live camera passthrough',
    liveWebxrVr: 'Immersive VR Walkthrough',
    liveWebxrAr: 'Immersive AR Mode',
    vrSupported: 'WebXR VR Headset Ready',
    arSupported: 'WebXR AR Device Ready',
    fallbackReady: 'Interactive Fallback Ready',
    launchVrNow: 'Launch VR Walkthrough',
    launchArNow: 'Launch AR Mode',
    tabAr: 'AR Surface',
    tabVr: 'VR Stereo',
    tabWalk: 'Walkthrough',
    tabQr: 'Mobile QR',
    enterWalkthrough: 'Enter 1st-Person Walk',
  },
  mayaLife: {
    studioTitle: 'MAYA Life Studio',
    studioSubtitle: '3D GMP Companion · SOP Summaries · Voice Briefing & AI',
    backToTwin: 'Back to Twin',
    walkIn3d: 'Walk in 3D',
    tabChat: 'MAYA Chat',
    tabSops: 'SOP Library',
    tabActivity: 'Activity',
    tabControls: '3D Controls',
    readSop: 'Read SOP',
    explainAi: 'Explain AI',
    translateSop: 'Summarize in Farsi',
    listenSummary: 'Listen',
    stopAudio: 'Stop',
    pauseAudio: 'Pause',
    resumeAudio: 'Resume',
    generatingVoice: 'Synthesizing...',
    voiceLabel: 'Voice',
    speedLabel: 'Speed',
    sampleSummaryTitle: 'GMP SOP Sample Summary',
    requiredGowning: 'Required PPE & Gowning',
    fullGownRequired: 'Full Cleanroom Gown Mandatory',
    standardPpe: 'Standard Facility PPE',
    criticalParams: 'Critical Process Parameters (CPPs)',
    executionChecklist: 'Execution Checklist',
    paramCol: 'Parameter',
    targetCol: 'Target',
    limitCol: 'Action Limit',
    estimatedTime: 'Est. Time',
    minutesUnit: 'min',
    newChat: 'New',
    chatsCount: 'chats',
    askPlaceholder: 'Ask MAYA about SOPs, cleanrooms, HVAC, or tap Mic...',
    send: 'Send',
    clearChat: 'Clear chat',
    searchSops: 'Search SOPs by code, room, or equipment...',
    gowningCleanroom: 'Full Cleanroom Gown',
    standardUniform: 'Standard Uniform',
    poseLabel: 'Action Pose',
    expressionLabel: 'Facial Expression',
    activityLog: 'Recent MAYA Activity',
    openInTwin: 'Open in 3D Twin',
    listenMessage: 'Listen',
    listen: 'Listen',
    pause: 'Pause',
    resume: 'Resume',
    preparing: 'Preparing...',
    readAloud: 'Read Aloud',
    sampleSummary: 'Sample Summary',
    sendToChat: 'Send to Chat',
    acknowledge: 'Acknowledge',
    acknowledged: 'Acknowledged',
    listening: 'Listening... tap Insert or Send',
    resumeWalk: 'Resume Walk',
    sopsCount: 'SOPs',
    doorsOpen: 'Doors Open',
    lightsOn: 'Lights On',
    studioTab: '3D Studio',
    sopsTab: 'SOPs',
    chatTab: 'AI Chat',
    facilityTab: 'Facility',
  },
  mayaChat: {
    title: 'Maya AI Copilot',
    studioTitle: 'Maya AI Map Studio',
    subtitle: 'Digital Twin Architect & GMP Assistant',
    placeholder: 'Ask Maya in English or Farsi to inspect, analyze, or modify the facility...',
    templates: 'Templates',
    newThread: 'New Chat',
    threads: 'Threads',
    applySelected: 'Apply Selected Actions',
    thinking: 'Maya is analyzing the digital twin...',
    speakReply: 'Listen',
    openLifeStudio: 'MAYA Life',
    clearThread: 'Clear',
    autoLanguageNote: 'Responds in your active language',
    send: 'Send to Maya (Enter)',
    hint: 'Enter to send · Tap Mic to dictate',
  },
  hub: {
    title: 'Gradian Digital Twin Studio',
    subtitle: 'Enterprise 2D/3D/5D Spatial Digital Twin & GMP Operations Platform',
    openDemo: 'Open Live Facility',
    newProject: 'New Twin Project',
    mayaLifeCta: 'MAYA Life Studio',
    quickSearch: 'Quick Search',
    gmpReadiness: 'GMP Readiness',
    savedProjects: 'Projects & Facilities',
    openWorkspace: 'Open Studio',
    attentionRequired: 'Attention Required',
    minorDrift: 'Minor Drift',
    gmpNominal: 'GMP Nominal',
  },
  fiveD: {
    modeLabel: '5D Mode',
    panelTitle: '5D Cost Estimation & Budget Control',
    costManager: 'Cost Manager',
    activeFloor: 'Active Floor',
    allFloors: 'All Floors',
    metricVariance: 'Budget Variance',
    metricCapex: 'Total CAPEX',
    metricTco5y: '5-Year TCO',
    metricOpex: 'Annual OPEX',
    overBudget: 'Over Budget',
    nearCap: 'Near Cap',
    onBudget: 'On Budget',
    allAssets: 'All',
    totalBudget: 'Allocated Budget',
    estimatedCapex: 'Est. CAPEX + Cont.',
    variance: 'Net Variance',
    tco5Year: '5-Year TCO',
    contingency: 'Contingency',
    energyRate: 'Power $/kWh',
    targetBudget: 'Facility Target',
    exportCsv: 'Export CSV',
    searchAssets: 'Filter assets, codes, or rooms…',
    tabAssets: 'Asset Ledger',
    tabRooms: 'Rooms & Fit-Out',
    tabCategories: 'By Category',
    budgetCap: 'Budget Cap',
    actualCapex: 'Base CAPEX',
    annualOpex: 'Annual OPEX',
    focus3d: 'Focus in 3D',
  },
};

const FA: TranslationDictionary = {
  common: {
    language: 'زبان',
    switchLanguage: 'تغییر زبان',
    close: 'بستن',
    reset: 'بازنشانی',
    cancel: 'انصراف',
    save: 'ذخیره',
    apply: 'اعمال',
    retry: 'تلاش مجدد',
    search: 'جستجو',
    searchPlaceholder: 'جستجوی اتاق‌ها، تجهیزات و دستورالعمل‌ها (SOP)...',
    active: 'فعال',
    loading: 'در حال بارگذاری...',
    back: 'بازگشت',
    open: 'باز کردن',
    exit: 'خروج',
    on: 'روشن',
    off: 'خاموش',
    day: 'روز',
    night: 'شب',
    rooms: 'اتاق‌ها',
    assets: 'تجهیزات',
    floors: 'طبقات',
    campus: 'سایت اصلی',
    focus: 'تمرکز نما',
    info: 'مشخصات',
    schedule: 'زمان‌بندی',
    walk: 'پیاده‌روی',
    hvac: 'تهویه مطبوع',
    eligibility: 'صلاحیت GMP',
  },
  toolbar: {
    backToHub: 'صفحه پروژه‌ها',
    design: 'طراحی',
    view: 'نمایش',
    tools: 'ابزارها',
    cadToolsTitle: 'ابزارهای طراحی و CAD',
    select: 'انتخاب',
    room: 'اتاق',
    wall: 'دیوار',
    door: 'در',
    window: 'پنجره',
    staircase: 'راه‌پله',
    equipment: 'تجهیزات',
    paint: 'متریال',
    flowRoute: 'مسیر جریان',
    camera: 'دوربین',
    measure: 'اندازه‌گیری',
    allBuildingsSite: 'همه ساختمان‌ها (کل سایت)',
    allFloorsBuilding: 'همه طبقات (ساختمان)',
    searchQuick: 'جستجوی سریع',
    mode2d: '۲بعدی',
    mode3d: '۳بعدی',
    modeOrtho: 'ارتو',
    modeSplit: 'دوتایی',
    viewPresets: 'زوایای دوربین',
    heatmap: 'نقشه حرارتی زنده سه‌بعدی',
    sectionCut: 'برش مقطعی سه‌بعدی',
    floorDecomp: 'تفکیک طبقات',
    nightMode: 'حالت شب',
    dayMode: 'حالت روز',
    navMeshOverlay: 'شبکه مسیر مجاز (NavMesh)',
    flowsOverlay: 'جریان‌های GMP و مواد',
    undo: 'بازگشت (Undo)',
    redo: 'انجام مجدد (Redo)',
    walkthrough: 'پیاده‌روی در دوقلوی دیجیتال',
    vrMode: 'حالت واقعیت مجازی (WebXR VR)',
    arMode: 'حالت واقعیت افزوده (WebXR AR)',
    exitVr: 'خروج از VR',
    exitAr: 'خروج از AR',
    saveValidate: 'ذخیره و اعتبارسنجی',
    autoSaveOn: 'ذخیره خودکار روشن',
    autoSaveOff: 'ذخیره خودکار خاموش',
    voiceCommand: 'فرمان صوتی سراسری («مایا، ...»)',
    mayaAi: 'هوش مصنوعی مایا',
    mayaLife: 'استودیو مایا',
    telemetry: 'تله‌متری زنده',
    gmpOps: 'عملیات GMP',
    scheduling: 'زمان‌بندی منابع',
    cadOcr: 'تبدیل نقشه CAD/SVG',
    qrScanner: 'اسکنر QR',
    more: 'ابزارهای بیشتر',
    moreTitle: 'استودیوها، خروجی و تنظیمات',
    themeToggle: 'تغییر پوسته',
    studiosSection: 'استودیوها و کتابخانه‌ها',
    gmpSection: 'عملیات GMP و برچسب‌ها',
    securitySection: 'امنیت، پروژه و همگام‌سازی',
    aiFloorPlanner: 'طراح هوشمند نقشه با AI',
    modelsGallery: 'گالری مدل‌های سه‌بعدی (+۸۰ مدل)',
    camerasPanel: 'پنل دوربین‌ها و نظارت زنده',
    rackDesigner: 'طراح رک شبکه و سرور ۴۲U',
    xrStudio: 'تشخیص سطح AR و نمای دوچشمی VR',
    auditTrail: 'گزارش ممیزی 21 CFR Part 11',
    riskHeatmap: 'نقشه حرارتی ریسک سایت (S×O)',
    assetPdf: 'گزارش PDF تحلیل FMEA تجهیزات',
    productionLines: 'صلاحیت خطوط تولید',
    predictiveForecast: 'پیش‌بینی خرابی هوشمند',
    gmpWorkflows: 'گردش‌کار GMP و امضای الکترونیک',
    workOrders: 'دستور کارها و نگهداری دوره‌ای',
    complianceCalendar: 'تقویم انطباق و سرویس‌ها',
    sopsWiki: 'دستورالعمل‌ها (SOP) و دانشنامه',
    qrDesigner: 'اسکنر QR و طراح برچسب',
    miniMap: 'نقشه کوچک شناور (Mini-Map)',
    aclRoles: 'سطوح دسترسی، نقش‌ها و کاربران',
    autoSaveIdle: 'ذخیره خودکار (۶۰ ثانیه بیکاری)',
    saveCloud: 'ذخیره در فضای ابری',
    signInSync: 'ورود با گوگل برای همگام‌سازی',
    syncing: 'در حال همگام‌سازی...',
    captureSnapshot: 'ثبت نسخه پشتیبان (Snapshot)',
    exportReport: 'خروجی GLB / JSON / گزارش',
    units: 'واحد اندازه‌گیری',
    lightTheme: 'تغییر به پوسته روشن',
    darkTheme: 'تغییر به پوسته تیره',
    restorePanels: 'بازگردانی پنل‌های کناری',
    focusViewport: 'نمای تمام‌صفحه مدل',
  },
  studio: {
    floors: 'طبقات',
    rooms: 'اتاق',
    walls: 'دیوار',
    doors: 'در',
    windows: 'پنجره',
    staircase: 'راه‌پله',
    equipment: 'تجهیزات',
    hvac: 'تهویه',
    lights: 'روشنایی',
    textures: 'متریال',
    snap: 'اسنپ',
    measure: 'متر',
    detectSpaces: 'تشخیص اتاق',
    selectTool: 'انتخاب',
    move: 'جابه‌جایی',
    rotate: 'چرخش',
    scale: 'مقیاس',
    paint: 'رنگ‌آمیزی',
    clearMeasure: 'پاک‌سازی',
    grid: 'شبکه',
    snapOn: 'اسنپ روشن',
    snapOff: 'اسنپ خاموش',
  },
  staircase: {
    title: 'راه‌پله و اتصال طبقات',
    subtitle: 'قراردهی اتصال عمودی با اسنپ خودکار روی شبکه NavMesh هر دو طبقه',
    placeHint: 'روی نقشه ۲بعدی یا کف ۳بعدی کلیک کنید — پاگردها خودکار به NavMesh متصل می‌شوند',
    style: 'نوع راه‌پله',
    styleStraight: 'مستقیم (یک‌طرفه)',
    styleLShaped: 'ال‌شکل (L-Shaped)',
    styleUShaped: 'دوطرفه (U-Shaped)',
    styleSpiral: 'مارپیچ (Spiral)',
    styleFireCore: 'پله فرار ضدحریق GMP',
    fromFloor: 'طبقه مبدا',
    toFloor: 'طبقه متصل',
    width: 'عرض (متر)',
    length: 'طول مسیر (متر)',
    steps: 'تعداد پله',
    rotation: 'زاویه چرخش (°)',
    handrails: 'نرده ایمنی',
    fireRated: 'محفظه ضدحریق',
    navMeshSnapped: 'متصل به NavMesh',
    navMeshPending: 'نیازمند اسنپ',
    reSnapNavMesh: 'اسنپ مجدد به NavMesh طبقات',
    deleteStaircase: 'حذف راه‌پله',
    climbTo: 'بالا رفتن به',
    descendTo: 'پایین آمدن به',
    takeStairs: 'عبور از راه‌پله',
    multiFloorRoute: 'مسیر چندطبقه با راه‌پله',
    noTargetFloor: 'ابتدا طبقه دیگری به این ساختمان اضافه کنید',
    placedToast: 'راه‌پله قرار گرفت و روی NavMesh طبقات اسنپ شد',
    allBuildingFloors: 'همه طبقات ساختمان',
    currentFloorTag: 'طبقه فعلی',
    otherFloorTag: 'از طریق پله',
  },
  panels: {
    hierarchy: 'ساختار',
    spaces: 'فضاها',
    objects: 'تجهیزات',
    layers: 'لایه‌ها',
    references: 'نقشه‌ها',
    properties: 'مشخصات',
    materials: 'متریال',
    cameras: 'دوربین‌ها',
    analytics: 'تحلیل',
    flows: 'جریان‌ها',
    validation: 'بررسی‌ها',
    copilot: 'دستیار',
    schema: 'ساختار داده',
    sceneDock: 'نوار صحنه',
    xray: 'ایکس‌ری',
    sensors: 'سنسورها',
    fmea: 'ریسک FMEA',
    staircases: 'راه‌پله‌ها',
    timeline: 'زمان‌بندی ۴بعدی',
    playback: 'پخش',
    today: 'امروز',
    noSelection: 'موردی انتخاب نشده',
    selectPrompt: 'برای ویرایش، روی یک اتاق، دیوار، در، راه‌پله یا تجهیز کلیک کنید.',
    nameLabel: 'نام',
    codeLabel: 'کد',
    dimensions: 'ابعاد',
    position: 'موقعیت',
    deleteLabel: 'حذف',
  },
  mobile: {
    explore: 'کاوش',
    site: 'سایت',
    assets: 'تجهیزات',
    qrAr: 'QR / AR',
    alerts: 'هشدارها',
    touchHint: 'یک انگشت: چرخش · دو انگشت: زوم و جابه‌جایی',
    launchVr: 'VR',
    launchAr: 'AR',
    switch2d: '۲بعدی',
    switch3d: '۳بعدی',
    searchFacility: 'جستجوی اتاق‌ها و تجهیزات...',
    facilityBrowser: 'مرورگر بخش‌های سایت',
    liveAlerts: 'آلارم‌ها و هشدارهای زنده',
    noActiveAlerts: 'تمامی سنسورهای سایت در محدوده استاندارد GMP قرار دارند.',
  },
  viewport: {
    walkMode: 'حالت پیاده‌روی',
    walkShort: 'پیاده‌روی',
    firstPerson: 'اول شخص',
    thirdPersonMaya: 'سوم شخص · مایا',
    gownOn: 'لباس اتاق تمیز فعال',
    gownOff: 'یونیفرم استاندارد',
    navMesh: 'مسیر مجاز',
    hidePad: 'مخفی‌سازی پنل',
    showPad: 'نمایش پنل',
    goTo: 'مسیریابی به',
    guide: 'راهنما',
    here: 'اینجا',
    destinations: 'مقصدها',
    routingNoGo: 'مسیریابی و نواحی ممنوعه',
    gmpPath: 'مسیر GMP',
    shortestPath: 'کوتاه‌ترین',
    uncongestedPath: 'کم‌تردد',
    walkControlsHint: 'حرکت با WASD یا جوی‌استیک · از «مسیریابی به» برای رفتن به طبقات و اتاق‌ها استفاده کنید',
    doorsOpenCount: 'درِ باز',
    openDoor: 'باز کردن در',
    closeDoor: 'بستن در',
    toggleLight: 'روشن/خاموش چراغ',
    webxrVrActive: 'واقعیت مجازی WebXR فعال',
    webxrArActive: 'واقعیت افزوده WebXR فعال',
    vrImmersionWalk: 'پیاده‌روی واقعیت مجازی (VR)',
    arPassthroughWalk: 'واقعیت افزوده با دوربین زنده (AR)',
    vrSubtitleWebxr: 'ردیابی هدست · حرکت با دسته کنترلر · تشخیص برخورد فعال',
    vrSubtitlePreview: 'کشیدن برای چرخش سر · حرکت با جوی‌استیک یا WASD',
    arSubtitleWebxr: 'نمایش روی محیط واقعی · پیاده‌روی یا مقیاس رومیزی',
    arSubtitlePassthrough: 'لایه دوربین زنده AR · کشیدن برای نگاه · حرکت با جوی‌استیک',
    stereoEyes: 'نمای دوچشمی VR',
    stereoOn: 'نمای دوچشمی روشن',
    switchToAr: 'حالت AR',
    switchToVr: 'حالت VR',
    scale1to1: 'مقیاس واقعی ۱:۱',
    scaleTabletop: 'مقیاس رومیزی ۱:۲۵',
    exitXr: 'خروج از XR',
    touchGesturesHint: '۱ انگشت: چرخش · ۲ انگشت: زوم و پن',
    touchWalkHint: 'کشیدن: چرخش نگاه · دو انگشت: فاصله · جوی‌استیک: حرکت',
    doubleTapReset: 'دو ضربه برای تمرکز',
    sectionCut: 'برش مقطعی',
    flip: 'معکوس',
    recenter: 'تنظیم مرکز',
  },
  xrModal: {
    title: 'استودیو واقعیت مجازی (VR) و واقعیت افزوده (AR)',
    subtitle: 'پیاده‌روی همه‌جانبه در دوقلوی دیجیتال با WebXR یا دوربین زنده دستگاه',
    liveWebxrVr: 'پیاده‌روی واقعیت مجازی (WebXR VR)',
    liveWebxrAr: 'حالت واقعیت افزوده (WebXR AR)',
    vrSupported: 'هدست WebXR VR آماده است',
    arSupported: 'دستگاه WebXR AR آماده است',
    fallbackReady: 'حالت تعاملی بدون هدست آماده است',
    launchVrNow: 'شروع پیاده‌روی VR',
    launchArNow: 'شروع حالت AR',
    tabAr: 'سطح AR',
    tabVr: 'دوچشمی VR',
    tabWalk: 'پیاده‌روی',
    tabQr: 'کد QR موبایل',
    enterWalkthrough: 'ورود به پیاده‌روی اول‌شخص',
  },
  mayaLife: {
    studioTitle: 'استودیو مایا لایف',
    studioSubtitle: 'همیار سه‌بعدی GMP · خلاصه دستورالعمل‌ها (SOP) · خوانش صوتی و هوش مصنوعی',
    backToTwin: 'بازگشت به مدل',
    walkIn3d: 'پیاده‌روی سه‌بعدی',
    tabChat: 'گفتگو با مایا',
    tabSops: 'کتابخانه SOP',
    tabActivity: 'فعالیت‌ها',
    tabControls: 'کنترل سه‌بعدی',
    readSop: 'خلاصه SOP',
    explainAi: 'تحلیل هوشمند',
    translateSop: 'توضیح فارسی با مایا',
    listenSummary: 'پخش صوتی',
    stopAudio: 'توقف',
    pauseAudio: 'مکث',
    resumeAudio: 'ادامه',
    generatingVoice: 'در حال تولید صدا...',
    voiceLabel: 'گوینده',
    speedLabel: 'سرعت',
    sampleSummaryTitle: 'خلاصه اجرایی دستورالعمل (SOP)',
    requiredGowning: 'تجهیزات حفاظت فردی و لباس اتاق تمیز',
    fullGownRequired: 'پوشیدن لباس کامل اتاق تمیز الزامی است',
    standardPpe: 'تجهیزات ایمنی استاندارد سایت',
    criticalParams: 'پارامترهای بحرانی فرآیند (CPP)',
    executionChecklist: 'چک‌لیست مراحل اجرا',
    paramCol: 'پارامتر',
    targetCol: 'مقدار هدف',
    limitCol: 'حد اقدام / هشدار',
    estimatedTime: 'زمان تقریبی',
    minutesUnit: 'دقیقه',
    newChat: 'جدید',
    chatsCount: 'گفتگو',
    askPlaceholder: 'از مایا درباره SOPها، اتاق تمیز یا تهویه بپرسید یا میکروفون را بزنید...',
    send: 'ارسال',
    clearChat: 'پاک کردن گفتگو',
    searchSops: 'جستجوی SOP بر اساس کد، اتاق یا تجهیز...',
    gowningCleanroom: 'لباس کامل اتاق تمیز',
    standardUniform: 'یونیفرم استاندارد',
    poseLabel: 'حالت حرکتی',
    expressionLabel: 'حالت چهره',
    activityLog: 'گزارش فعالیت‌های اخیر مایا',
    openInTwin: 'مشاهده در مدل سه‌بعدی',
    listenMessage: 'شنیدن پاسخ',
    listen: 'پخش صوتی',
    pause: 'مکث',
    resume: 'ادامه',
    preparing: 'در حال آماده‌سازی...',
    readAloud: 'خواندن صوتی',
    sampleSummary: 'خلاصه نمونه',
    sendToChat: 'ارسال به گفتگو',
    acknowledge: 'تأیید مطالعه',
    acknowledged: 'تأیید شده',
    listening: 'در حال گوش دادن... ارسال یا درج را بزنید',
    resumeWalk: 'ادامه پیاده‌روی',
    sopsCount: 'دستورالعمل',
    doorsOpen: 'درِ باز',
    lightsOn: 'چراغ روشن',
    studioTab: 'استودیو ۳بعدی',
    sopsTab: 'SOPها',
    chatTab: 'گفتگوی مایا',
    facilityTab: 'سایت',
  },
  mayaChat: {
    title: 'دستیار هوشمند مایا',
    studioTitle: 'استودیو نقشه هوشمند مایا',
    subtitle: 'معمار دوقلوی دیجیتال و متخصص GMP',
    placeholder: 'به فارسی یا انگلیسی از مایا بخواهید سایت را تحلیل یا ویرایش کند...',
    templates: 'الگوهای آماده',
    newThread: 'گفتگوی جدید',
    threads: 'گفتگوها',
    applySelected: 'اعمال تغییرات انتخاب‌شده',
    thinking: 'مایا در حال تحلیل دوقلوی دیجیتال است...',
    speakReply: 'پخش صوتی',
    openLifeStudio: 'استودیو مایا',
    clearThread: 'پاک‌سازی',
    autoLanguageNote: 'پاسخ‌گویی خودکار به زبان فارسی و انگلیسی',
    send: 'ارسال به مایا (Enter)',
    hint: 'کلید Enter برای ارسال · میکروفون برای گفتار',
  },
  hub: {
    title: 'استودیو دوقلوی دیجیتال گرادیان',
    subtitle: 'پلتفرم جامع دوقلوی دیجیتال ۲بعدی/۳بعدی و عملیات دارویی GMP',
    openDemo: 'ورود به سایت زنده',
    newProject: 'پروژه دوقلوی جدید',
    mayaLifeCta: 'استودیو مایا لایف',
    quickSearch: 'جستجوی سریع',
    gmpReadiness: 'آمادگی GMP',
    savedProjects: 'پروژه‌ها و سایت‌ها',
    openWorkspace: 'ورود به محیط کار',
    attentionRequired: 'نیاز به رسیدگی',
    minorDrift: 'انحراف جزئی',
    gmpNominal: 'استاندارد GMP',
  },
  fiveD: {
    modeLabel: 'حالت ۵بعدی',
    panelTitle: 'برآورد هزینه ۵بعدی و کنترل بودجه',
    costManager: 'مدیریت هزینه',
    activeFloor: 'طبقه فعال',
    allFloors: 'همه طبقات',
    metricVariance: 'انحراف بودجه',
    metricCapex: 'کل CAPEX',
    metricTco5y: 'هزینه کل ۵ ساله',
    metricOpex: 'OPEX سالانه',
    overBudget: 'مازاد بودجه',
    nearCap: 'نزدیک سقف',
    onBudget: 'در محدوده بودجه',
    allAssets: 'همه',
    totalBudget: 'بودجه مصوب',
    estimatedCapex: 'برآورد CAPEX',
    variance: 'انحراف خالص',
    tco5Year: 'هزینه ۵ ساله TCO',
    contingency: 'ذخیره احتیاطی',
    energyRate: 'تعرفه برق $/kWh',
    targetBudget: 'سقف بودجه سایت',
    exportCsv: 'خروجی CSV',
    searchAssets: 'جستجوی تجهیز، کد یا اتاق…',
    tabAssets: 'دفتر تجهیزات',
    tabRooms: 'اتاق‌ها و ساخت',
    tabCategories: 'بر اساس دسته',
    budgetCap: 'سقف بودجه',
    actualCapex: 'CAPEX پایه',
    annualOpex: 'OPEX سالانه',
    focus3d: 'نمایش سه‌بعدی',
  },
};

const TRANSLATIONS: Record<string, TranslationDictionary> = {
  en: EN,
  fa: FA,
};

/**
 * Extensibility helper: register additional languages dynamically at runtime
 * with deep fallback to English for any untranslated keys.
 */
export function registerLanguage(
  descriptor: LanguageDescriptor,
  partialDict: Partial<TranslationDictionary>
): void {
  LANGUAGE_REGISTRY[descriptor.code] = descriptor;
  TRANSLATIONS[descriptor.code] = {
    common: { ...EN.common, ...(partialDict.common ?? {}) },
    toolbar: { ...EN.toolbar, ...(partialDict.toolbar ?? {}) },
    studio: { ...EN.studio, ...(partialDict.studio ?? {}) },
    staircase: { ...EN.staircase, ...(partialDict.staircase ?? {}) },
    panels: { ...EN.panels, ...(partialDict.panels ?? {}) },
    mobile: { ...EN.mobile, ...(partialDict.mobile ?? {}) },
    viewport: { ...EN.viewport, ...(partialDict.viewport ?? {}) },
    xrModal: { ...EN.xrModal, ...(partialDict.xrModal ?? {}) },
    mayaLife: { ...EN.mayaLife, ...(partialDict.mayaLife ?? {}) },
    mayaChat: { ...EN.mayaChat, ...(partialDict.mayaChat ?? {}) },
    hub: { ...EN.hub, ...(partialDict.hub ?? {}) },
    fiveD: { ...EN.fiveD, ...(partialDict.fiveD ?? {}) },
  };
}

export function getSupportedLanguages(): LanguageDescriptor[] {
  return Object.values(LANGUAGE_REGISTRY);
}

export function getLanguageDescriptor(code: LanguageCode): LanguageDescriptor {
  return LANGUAGE_REGISTRY[code] ?? LANGUAGE_REGISTRY.en;
}

export function getTranslations(code: LanguageCode): TranslationDictionary {
  return TRANSLATIONS[code] ?? EN;
}

/** Detects whether text contains Persian / Arabic script characters for automatic RTL & Vazirmatn rendering. */
export function containsPersianOrArabic(text: string | undefined | null): boolean {
  if (!text) return false;
  return /[\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF]/.test(text);
}

/** Detects natural text direction ('rtl' | 'ltr') from content, with optional fallback to active UI direction. */
export function detectTextDirection(
  text: string | undefined | null,
  fallback: 'ltr' | 'rtl' = 'ltr'
): 'ltr' | 'rtl' {
  if (!text) return fallback;
  const rtlMatches = text.match(/[\u0600-\u06FF\u0750-\u077F]/g)?.length ?? 0;
  const ltrMatches = text.match(/[A-Za-z]/g)?.length ?? 0;
  if (rtlMatches === 0 && ltrMatches === 0) return fallback;
  return rtlMatches >= 3 && rtlMatches * 2 >= ltrMatches ? 'rtl' : rtlMatches > ltrMatches ? 'rtl' : 'ltr';
}

interface I18nState {
  language: LanguageCode;
  setLanguage: (code: LanguageCode) => void;
  toggleLanguage: () => void;
}

export const useI18nStore = create<I18nState>()(
  persist(
    (set, get) => ({
      language: 'en',
      setLanguage: (code) => {
        if (LANGUAGE_REGISTRY[code]) {
          set({ language: code });
        }
      },
      toggleLanguage: () => {
        const codes = Object.keys(LANGUAGE_REGISTRY);
        const curIdx = codes.indexOf(get().language);
        const nextCode = codes[(curIdx + 1) % codes.length] ?? 'en';
        set({ language: nextCode });
      },
    }),
    {
      name: 'gradian-twin-i18n-v1',
    }
  )
);

/** React hook returning active language descriptor, RTL flag, and typed dictionary. */
export function useI18n() {
  const language = useI18nStore((s) => s.language);
  const setLanguage = useI18nStore((s) => s.setLanguage);
  const toggleLanguage = useI18nStore((s) => s.toggleLanguage);
  const descriptor = getLanguageDescriptor(language);
  const t = getTranslations(language);
  const isRtl = descriptor.dir === 'rtl';

  return {
    language,
    descriptor,
    dir: descriptor.dir,
    isRtl,
    t,
    setLanguage,
    toggleLanguage,
    languages: getSupportedLanguages(),
  };
}
