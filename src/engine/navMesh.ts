import * as THREE from 'three';
import type { DigitalTwinScene, Floor, Opening, Room, SpatialAsset, Staircase, Wall } from '../types/twin';
import { getAssetBounds } from '../utils/spatial';

export type PathRoutingAlgorithm = 'gmp-compliant' | 'shortest' | 'least-congested';

export interface NoGoZone {
  id: string;
  floorId: string;
  label: string;
  kind: 'room' | 'circle';
  roomId?: string;
  x: number;
  z: number;
  width?: number;
  depth?: number;
  radius?: number;
}

export interface GmpRouteCheckpoint {
  x: number;
  z: number;
  kind: 'gowning' | 'degowning' | 'airlock-purge';
  roomId: string;
  roomCode: string;
  roomName: string;
  durationMs: number;
  label: string;
}

export interface GmpRoutePlan {
  points: { x: number; z: number }[];
  checkpoints: GmpRouteCheckpoint[];
  roomSequence: { id: string; code: string; name: string; grade: string }[];
  gmpProtocolSummary: string;
  passesThroughPal: boolean;
}

export interface PathFindOptions {
  algorithm?: PathRoutingAlgorithm;
  noGoZones?: NoGoZone[];
  rooms?: Room[];
  extraNoGoRoomIds?: string[];
  isGowned?: boolean;
}

export function getCleanroomGradeRank(room: Room): number {
  const g = (room.environmental?.cleanroomGrade || '').toLowerCase();
  if (g.includes('grade a') || g.includes('iso 5')) return 5;
  if (g.includes('grade b') || g.includes('iso 6')) return 4;
  if (g.includes('grade c') || g.includes('iso 7')) return 3;
  if (g.includes('grade d') || g.includes('iso 8')) return 2;
  if (g.includes('cnc') || g.includes('controlled')) return 1;
  return 0;
}

export function isRoomCorridor(room: Room): boolean {
  const txt = `${room.name} ${room.spaceTypeId ?? ''}`.toLowerCase();
  return txt.includes('corridor') || txt.includes('hallway') || txt.includes('lobby');
}

export function isRoomPersonnelAirlock(room: Room): boolean {
  const txt = `${room.name} ${room.code} ${room.spaceTypeId ?? ''}`.toLowerCase();
  return (
    txt.includes('personnel airlock') ||
    txt.includes('gowning') ||
    txt.includes('st-pal') ||
    /\bpal\b/.test(txt)
  );
}

export function isRoomMaterialAirlock(room: Room): boolean {
  const txt = `${room.name} ${room.code} ${room.spaceTypeId ?? ''}`.toLowerCase();
  return (
    txt.includes('material airlock') ||
    txt.includes('st-mal') ||
    /\bmal\b/.test(txt)
  );
}

export function findRoomAtPoint(rooms: Room[], x: number, z: number): Room | null {
  for (let i = 0; i < rooms.length; i++) {
    const r = rooms[i];
    if (x >= r.x && x <= r.x + r.width && z >= r.z && z <= r.z + r.depth) {
      return r;
    }
  }
  return null;
}

export interface FloorNavMesh {
  floorId: string;
  cellSize: number;
  cols: number;
  rows: number;
  width: number;
  depth: number;
  /** 1 = walkable, 0 = blocked by wall or equipment */
  grid: Uint8Array;
  /** 0.0 (wide open corridor) to 1.0 (tight / high-equipment-density congestion zone) */
  congestionCost: Float32Array;
  walkableCount: number;
  totalCount: number;
  walkablePercent: number;
  isWalkable: (x: number, z: number) => boolean;
  resolveMove: (
    fromX: number,
    fromZ: number,
    toX: number,
    toZ: number
  ) => { x: number; z: number; collided: boolean };
  findNearestWalkable: (x: number, z: number, noGoZones?: NoGoZone[]) => { x: number; z: number };
  findPath: (
    fromX: number,
    fromZ: number,
    toX: number,
    toZ: number,
    options?: PathFindOptions
  ) => { x: number; z: number }[];
}

interface DoorPortal {
  cx: number;
  cz: number;
  ux: number; // unit tangent along wall
  uz: number;
  nx: number; // unit normal perpendicular to wall
  nz: number;
  halfWidth: number;
  halfDepth: number; // clearance on both sides of the door so overlapping room walls also open
}

export function isPointInsideNoGoZones(
  wx: number,
  wz: number,
  zones?: NoGoZone[],
  padding = 0.2
): boolean {
  if (!zones || zones.length === 0) return false;
  for (let i = 0; i < zones.length; i++) {
    const z = zones[i];
    if (z.kind === 'room' && z.width && z.depth) {
      if (
        wx >= z.x - padding &&
        wx <= z.x + z.width + padding &&
        wz >= z.z - padding &&
        wz <= z.z + z.depth + padding
      ) {
        return true;
      }
    } else {
      const r = (z.radius ?? 2.0) + padding;
      const dx = wx - z.x;
      const dz = wz - z.z;
      if (dx * dx + dz * dz <= r * r) {
        return true;
      }
    }
  }
  return false;
}

/**
 * Automatically computes a high-resolution walkable NavMesh for a floor by rasterizing:
 * 1. All architectural walls (with character shoulder clearance radius)
 * 2. World-space doorway portals that cleanly cut through BOTH the host wall AND any overlapping
 *    adjacent room wall (preventing rooms with shared double-walls from trapping walk mode)
 * 3. Blocking placed equipment footprints while preserving clear doorway egress corridors
 * 4. A multi-source congestion / clearance cost field for 'Least Congested' routing
 */
export function buildFloorNavMesh(
  floor: Floor,
  walls: Wall[],
  openings: Opening[],
  assets: SpatialAsset[],
  cellSize = 0.35,
  agentRadius = 0.24,
  staircases?: Staircase[]
): FloorNavMesh {
  const width = Math.max(4, floor.width);
  const depth = Math.max(4, floor.depth);
  const cols = Math.ceil(width / cellSize);
  const rows = Math.ceil(depth / cellSize);
  const total = cols * rows;
  const grid = new Uint8Array(total);
  grid.fill(1);

  const floorWalls = walls.filter((w) => w.floorId === floor.id);
  const wallById = new Map<string, Wall>();
  floorWalls.forEach((w) => wallById.set(w.id, w));

  const floorDoors = openings.filter((o) => o.floorId === floor.id && o.kind === 'door');
  const floorAssets = assets.filter((a) => a.floorId === floor.id && !a.hidden);

  // Build world-space door portals so any door punches cleanly through double/shared walls
  const doorPortals: DoorPortal[] = [];
  floorDoors.forEach((d) => {
    const host = wallById.get(d.wallId);
    if (!host) return;
    const dx = host.x2 - host.x1;
    const dz = host.z2 - host.z1;
    const len = Math.hypot(dx, dz);
    if (len < 0.1) return;
    const ux = dx / len;
    const uz = dz / len;
    const nx = -uz;
    const nz = ux;
    const cx = host.x1 + dx * d.offsetRatio;
    const cz = host.z1 + dz * d.offsetRatio;
    doorPortals.push({
      cx,
      cz,
      ux,
      uz,
      nx,
      nz,
      halfWidth: Math.max(0.52, d.width * 0.5 + 0.06),
      halfDepth: Math.max(0.95, host.thickness + agentRadius + 0.48),
    });
  });

  const floorStairLandingPads: { x: number; z: number; radius: number }[] = [];
  if (staircases && staircases.length > 0) {
    for (let i = 0; i < staircases.length; i++) {
      const st = staircases[i];
      if (st.fromFloorId === floor.id) {
        const raw = st.bottomLanding ?? computeStaircaseRawLandings(st).bottomLanding;
        floorStairLandingPads.push({
          x: raw.x,
          z: raw.z,
          radius: Math.max(0.95, st.width * 0.58),
        });
      }
      if (st.toFloorId === floor.id) {
        const raw = st.topLanding ?? computeStaircaseRawLandings(st).topLanding;
        floorStairLandingPads.push({
          x: raw.x,
          z: raw.z,
          radius: Math.max(0.95, st.width * 0.58),
        });
      }
    }
  }

  const isInsideAnyStairLanding = (wx: number, wz: number) => {
    for (let i = 0; i < floorStairLandingPads.length; i++) {
      const pad = floorStairLandingPads[i];
      const dx = wx - pad.x;
      const dz = wz - pad.z;
      if (dx * dx + dz * dz <= pad.radius * pad.radius) return true;
    }
    return false;
  };

  const isInsideAnyDoorPortal = (wx: number, wz: number) => {
    for (let i = 0; i < doorPortals.length; i++) {
      const p = doorPortals[i];
      const rx = wx - p.cx;
      const rz = wz - p.cz;
      const along = Math.abs(rx * p.ux + rz * p.uz);
      const perp = Math.abs(rx * p.nx + rz * p.nz);
      if (along <= p.halfWidth && perp <= p.halfDepth) {
        return true;
      }
    }
    return false;
  };

  const distToSeg = (px: number, pz: number, x1: number, z1: number, x2: number, z2: number) => {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const lenSq = dx * dx + dz * dz;
    if (lenSq < 1e-6) return Math.hypot(px - x1, pz - z1);
    const t = Math.max(0, Math.min(1, ((px - x1) * dx + (pz - z1) * dz) / lenSq));
    return Math.hypot(px - (x1 + t * dx), pz - (z1 + t * dz));
  };

  const assetBoxes = floorAssets.map((a) => {
    const b = getAssetBounds(a);
    const pad = Math.min(agentRadius, 0.18);
    return {
      cx: a.x,
      cz: a.z,
      weight: a.operationalStatus === 'running' ? 1.0 : 0.55,
      minX: b.minX - pad,
      maxX: b.maxX + pad,
      minZ: b.minZ - pad,
      maxZ: b.maxZ + pad,
    };
  });

  let walkableCount = 0;

  for (let r = 0; r < rows; r++) {
    const wz = (r + 0.5) * cellSize;
    for (let c = 0; c < cols; c++) {
      const wx = (c + 0.5) * cellSize;
      const idx = r * cols + c;

      if (wx < 0.2 || wx > width - 0.2 || wz < 0.2 || wz > depth - 0.2) {
        grid[idx] = 0;
        continue;
      }

      if (isInsideAnyDoorPortal(wx, wz) || isInsideAnyStairLanding(wx, wz)) {
        grid[idx] = 1;
        walkableCount++;
        continue;
      }

      let blocked = false;
      for (let wi = 0; wi < floorWalls.length; wi++) {
        const w = floorWalls[wi];
        const dist = distToSeg(wx, wz, w.x1, w.z1, w.x2, w.z2);
        const halfThick = w.thickness * 0.5 + agentRadius;
        if (dist <= halfThick) {
          blocked = true;
          break;
        }
      }

      if (!blocked) {
        for (let ai = 0; ai < assetBoxes.length; ai++) {
          const box = assetBoxes[ai];
          if (wx >= box.minX && wx <= box.maxX && wz >= box.minZ && wz <= box.maxZ) {
            blocked = true;
            break;
          }
        }
      }

      if (blocked) {
        grid[idx] = 0;
      } else {
        grid[idx] = 1;
        walkableCount++;
      }
    }
  }

  // Build congestion cost field (0.0 = wide open uncongested path, 1.0 = tight bottleneck / dense equipment)
  const congestionCost = new Float32Array(total);
  const obsDist = new Int16Array(total);
  obsDist.fill(999);
  const bfsQueue = new Int32Array(total);
  let qHead = 0;
  let qTail = 0;

  for (let i = 0; i < total; i++) {
    if (grid[i] === 0) {
      obsDist[i] = 0;
      bfsQueue[qTail++] = i;
    }
  }

  const maxClearCells = 6; // ~2.1m clearance radius
  while (qHead < qTail) {
    const cur = bfsQueue[qHead++];
    const curD = obsDist[cur];
    if (curD >= maxClearCells) continue;
    const cr = Math.floor(cur / cols);
    const cc = cur - cr * cols;
    const nextD = curD + 1;
    if (cc + 1 < cols) {
      const ni = cur + 1;
      if (obsDist[ni] > nextD) {
        obsDist[ni] = nextD;
        bfsQueue[qTail++] = ni;
      }
    }
    if (cc - 1 >= 0) {
      const ni = cur - 1;
      if (obsDist[ni] > nextD) {
        obsDist[ni] = nextD;
        bfsQueue[qTail++] = ni;
      }
    }
    if (cr + 1 < rows) {
      const ni = cur + cols;
      if (obsDist[ni] > nextD) {
        obsDist[ni] = nextD;
        bfsQueue[qTail++] = ni;
      }
    }
    if (cr - 1 >= 0) {
      const ni = cur - cols;
      if (obsDist[ni] > nextD) {
        obsDist[ni] = nextD;
        bfsQueue[qTail++] = ni;
      }
    }
  }

  for (let r = 0; r < rows; r++) {
    const wz = (r + 0.5) * cellSize;
    for (let c = 0; c < cols; c++) {
      const idx = r * cols + c;
      if (grid[idx] !== 1) {
        congestionCost[idx] = 1;
        continue;
      }
      // 1. Wall/obstacle proximity bottleneck penalty
      const dCells = Math.min(maxClearCells, obsDist[idx]);
      const wallProximity = 1 - dCells / maxClearCells; // 1 near wall, 0 in wide corridor

      // 2. Active equipment cluster density penalty
      const wx = (c + 0.5) * cellSize;
      let eqCrowd = 0;
      for (let ai = 0; ai < assetBoxes.length; ai++) {
        const a = assetBoxes[ai];
        const dist = Math.hypot(wx - a.cx, wz - a.cz);
        if (dist < 2.8) {
          eqCrowd += ((2.8 - dist) / 2.8) * 0.42 * a.weight;
        }
      }

      congestionCost[idx] = Math.min(1, wallProximity * 0.62 + Math.min(0.65, eqCrowd));
    }
  }

  const isWalkable = (x: number, z: number) => {
    const c = Math.floor(x / cellSize);
    const r = Math.floor(z / cellSize);
    if (c < 0 || c >= cols || r < 0 || r >= rows) return false;
    return grid[r * cols + c] === 1;
  };

  const resolveSingleStep = (fromX: number, fromZ: number, toX: number, toZ: number) => {
    if (isWalkable(toX, toZ)) {
      return { x: toX, z: toZ, collided: false };
    }
    if (isWalkable(toX, fromZ)) {
      return { x: toX, z: fromZ, collided: true };
    }
    if (isWalkable(fromX, toZ)) {
      return { x: fromX, z: toZ, collided: true };
    }
    for (let i = 0; i < doorPortals.length; i++) {
      const p = doorPortals[i];
      const distToCenter = Math.hypot(fromX - p.cx, fromZ - p.cz);
      if (distToCenter < p.halfWidth + 0.9) {
        const stepX = fromX + (p.cx - fromX) * 0.18;
        const stepZ = fromZ + (p.cz - fromZ) * 0.18;
        if (isWalkable(stepX, stepZ)) {
          return { x: stepX, z: stepZ, collided: false };
        }
      }
    }
    if (!isWalkable(fromX, fromZ)) {
      const safe = findNearestWalkable(fromX, fromZ);
      const dx = safe.x - fromX;
      const dz = safe.z - fromZ;
      const dist = Math.hypot(dx, dz);
      if (dist > 0.001) {
        const pull = Math.min(dist, 0.15);
        return { x: fromX + (dx / dist) * pull, z: fromZ + (dz / dist) * pull, collided: true };
      }
    }
    return { x: fromX, z: fromZ, collided: true };
  };

  const resolveMove = (fromX: number, fromZ: number, toX: number, toZ: number) => {
    const totalDx = toX - fromX;
    const totalDz = toZ - fromZ;
    const totalDist = Math.hypot(totalDx, totalDz);
    if (totalDist < 1e-5) {
      return { x: fromX, z: fromZ, collided: false };
    }
    const steps = Math.max(1, Math.ceil(totalDist / 0.08));
    let cx = fromX;
    let cz = fromZ;
    let collided = false;
    for (let s = 0; s < steps; s++) {
      const nx = cx + totalDx / steps;
      const nz = cz + totalDz / steps;
      const res = resolveSingleStep(cx, cz, nx, nz);
      cx = res.x;
      cz = res.z;
      if (res.collided) collided = true;
    }
    return { x: cx, z: cz, collided };
  };

  const findNearestWalkable = (x: number, z: number, noGoZones?: NoGoZone[]) => {
    const floorNoGo = noGoZones?.filter((zn) => zn.floorId === floor.id);
    if (isWalkable(x, z) && !isPointInsideNoGoZones(x, z, floorNoGo)) {
      return { x, z };
    }
    const startC = Math.max(0, Math.min(cols - 1, Math.floor(x / cellSize)));
    const startR = Math.max(0, Math.min(rows - 1, Math.floor(z / cellSize)));
    for (let rad = 1; rad <= Math.max(cols, rows); rad++) {
      for (let dr = -rad; dr <= rad; dr++) {
        for (let dc = -rad; dc <= rad; dc++) {
          if (Math.abs(dr) !== rad && Math.abs(dc) !== rad) continue;
          const nc = startC + dc;
          const nr = startR + dr;
          if (nc >= 0 && nc < cols && nr >= 0 && nr < rows && grid[nr * cols + nc] === 1) {
            const wx = (nc + 0.5) * cellSize;
            const wz = (nr + 0.5) * cellSize;
            if (!isPointInsideNoGoZones(wx, wz, floorNoGo)) {
              return { x: wx, z: wz };
            }
          }
        }
      }
    }
    return { x: width / 2, z: depth / 2 };
  };

  /**
   * 8-directional A* pathfinder supporting:
   * - 'shortest': minimum Euclidean walking distance with line-of-sight string-pull smoothing
   * - 'least-congested': penalizes narrow bottlenecks & high-equipment-density zones
   * - User-defined 'No-Go' zones completely excluded from traversal
   */
  const findPath = (
    fromX: number,
    fromZ: number,
    toX: number,
    toZ: number,
    options?: PathFindOptions
  ): { x: number; z: number }[] => {
    const algorithm: PathRoutingAlgorithm = options?.algorithm ?? 'shortest';
    const floorNoGo = (options?.noGoZones ?? []).filter((z) => z.floorId === floor.id);
    const floorRooms = (options?.rooms ?? []).filter((r) => r.floorId === floor.id);
    const extraNoGoSet = new Set(options?.extraNoGoRoomIds ?? []);

    // Pre-rasterize No-Go cells for fast O(1) lookup during A*
    let noGoMask: Uint8Array | null = null;
    if (floorNoGo.length > 0 || extraNoGoSet.size > 0) {
      noGoMask = new Uint8Array(total);
      for (let r = 0; r < rows; r++) {
        const wz = (r + 0.5) * cellSize;
        for (let c = 0; c < cols; c++) {
          const wx = (c + 0.5) * cellSize;
          if (isPointInsideNoGoZones(wx, wz, floorNoGo, 0.22)) {
            noGoMask[r * cols + c] = 1;
            continue;
          }
          if (extraNoGoSet.size > 0) {
            const rm = findRoomAtPoint(floorRooms, wx, wz);
            if (rm && extraNoGoSet.has(rm.id)) {
              noGoMask[r * cols + c] = 1;
            }
          }
        }
      }
    }

    const startPt = isWalkable(fromX, fromZ)
      ? { x: fromX, z: fromZ }
      : findNearestWalkable(fromX, fromZ, floorNoGo);
    const goalPt =
      isWalkable(toX, toZ) && !isPointInsideNoGoZones(toX, toZ, floorNoGo, 0.22)
        ? { x: toX, z: toZ }
        : findNearestWalkable(toX, toZ, floorNoGo);

    if (Math.hypot(goalPt.x - startPt.x, goalPt.z - startPt.z) < cellSize * 0.6) {
      return [startPt, goalPt];
    }

    // Build GMP Annex 1 personnel flow cost field:
    // - Corridors, PALs, origin room, and destination room have 0 penalty
    // - Material Airlocks (MAL) are hard-blocked for personnel (unless origin or dest)
    // - Unrelated production/cleanrooms/labs receive high transit penalties so personnel
    //   always route through Clean Corridors rather than cutting across active GMP suites
    let gmpPenalty: Float32Array | null = null;
    if (algorithm === 'gmp-compliant' && floorRooms.length > 0) {
      const originRoom = findRoomAtPoint(floorRooms, startPt.x, startPt.z);
      const destRoom = findRoomAtPoint(floorRooms, goalPt.x, goalPt.z);
      gmpPenalty = new Float32Array(total);
      if (!noGoMask) noGoMask = new Uint8Array(total);

      for (let r = 0; r < rows; r++) {
        const wz = (r + 0.5) * cellSize;
        for (let c = 0; c < cols; c++) {
          const idx = r * cols + c;
          if (grid[idx] !== 1) continue;
          const rm = findRoomAtPoint(floorRooms, (c + 0.5) * cellSize, wz);
          if (!rm) continue;
          if (rm.id === originRoom?.id || rm.id === destRoom?.id) continue;
          if (isRoomCorridor(rm) || isRoomPersonnelAirlock(rm)) continue;

          if (isRoomMaterialAirlock(rm)) {
            // Personnel must not transit through Material Airlocks
            noGoMask[idx] = 1;
            gmpPenalty[idx] = 40;
            continue;
          }

          const rank = getCleanroomGradeRank(rm);
          const nameLc = rm.name.toLowerCase();
          if (
            nameLc.includes('quarantine') ||
            nameLc.includes('dangerous') ||
            nameLc.includes('electrical') ||
            nameLc.includes('wastewater')
          ) {
            gmpPenalty[idx] = 28;
          } else if (rank >= 4) {
            gmpPenalty[idx] = 32; // Never cut through Grade A/B aseptic suites
          } else if (rank >= 3) {
            gmpPenalty[idx] = 22; // Never cut through unrelated Grade C suites
          } else {
            gmpPenalty[idx] = 14; // Prefer corridors over cutting through any other room
          }
        }
      }
    }

    const hasCleanLineOfSight = (
      ax: number,
      az: number,
      bx: number,
      bz: number,
      checkCongestion: boolean,
      checkGmp: boolean
    ) => {
      const dist = Math.hypot(bx - ax, bz - az);
      const steps = Math.max(2, Math.ceil(dist / (cellSize * 0.42)));
      let maxAllowedCongestion = 1;
      if (checkCongestion) {
        const cA =
          congestionCost[
            Math.max(0, Math.min(rows - 1, Math.floor(az / cellSize))) * cols +
              Math.max(0, Math.min(cols - 1, Math.floor(ax / cellSize)))
          ];
        const cB =
          congestionCost[
            Math.max(0, Math.min(rows - 1, Math.floor(bz / cellSize))) * cols +
              Math.max(0, Math.min(cols - 1, Math.floor(bx / cellSize)))
          ];
        maxAllowedCongestion = Math.max(cA, cB) + 0.22;
      }

      for (let i = 1; i < steps; i++) {
        const t = i / steps;
        const px = ax + (bx - ax) * t;
        const pz = az + (bz - az) * t;
        const c = Math.floor(px / cellSize);
        const r = Math.floor(pz / cellSize);
        if (c < 0 || c >= cols || r < 0 || r >= rows) return false;
        const idx = r * cols + c;
        if (grid[idx] !== 1) return false;
        if (noGoMask && noGoMask[idx] === 1) return false;
        if (checkCongestion && congestionCost[idx] > maxAllowedCongestion) return false;
        if (checkGmp && gmpPenalty && gmpPenalty[idx] > 0.5) return false;
      }
      return true;
    };

    // Fast path for shortest mode when completely unobstructed and outside No-Go zones
    if (
      algorithm === 'shortest' &&
      hasCleanLineOfSight(startPt.x, startPt.z, goalPt.x, goalPt.z, false, false)
    ) {
      return [startPt, goalPt];
    }

    const sc = Math.max(0, Math.min(cols - 1, Math.floor(startPt.x / cellSize)));
    const sr = Math.max(0, Math.min(rows - 1, Math.floor(startPt.z / cellSize)));
    const gc = Math.max(0, Math.min(cols - 1, Math.floor(goalPt.x / cellSize)));
    const gr = Math.max(0, Math.min(rows - 1, Math.floor(goalPt.z / cellSize)));

    const startIdx = sr * cols + sc;
    const goalIdx = gr * cols + gc;
    const startedInNoGo = Boolean(noGoMask && noGoMask[startIdx] === 1);

    const gScore = new Float32Array(total);
    gScore.fill(Infinity);
    const cameFrom = new Int32Array(total);
    cameFrom.fill(-1);
    const closed = new Uint8Array(total);

    const heapIdx: number[] = [];
    const heapF: number[] = [];
    const pushHeap = (idx: number, f: number) => {
      let i = heapIdx.length;
      heapIdx.push(idx);
      heapF.push(f);
      while (i > 0) {
        const p = (i - 1) >> 1;
        if (heapF[p] <= heapF[i]) break;
        [heapIdx[p], heapIdx[i]] = [heapIdx[i], heapIdx[p]];
        [heapF[p], heapF[i]] = [heapF[i], heapF[p]];
        i = p;
      }
    };
    const popHeap = (): number => {
      const top = heapIdx[0];
      const lastIdx = heapIdx.pop()!;
      const lastF = heapF.pop()!;
      if (heapIdx.length > 0) {
        heapIdx[0] = lastIdx;
        heapF[0] = lastF;
        let i = 0;
        const n = heapIdx.length;
        while (true) {
          let smallest = i;
          const l = (i << 1) + 1;
          const r = l + 1;
          if (l < n && heapF[l] < heapF[smallest]) smallest = l;
          if (r < n && heapF[r] < heapF[smallest]) smallest = r;
          if (smallest === i) break;
          [heapIdx[i], heapIdx[smallest]] = [heapIdx[smallest], heapIdx[i]];
          [heapF[i], heapF[smallest]] = [heapF[smallest], heapF[i]];
          i = smallest;
        }
      }
      return top;
    };

    const octile = (c1: number, r1: number, c2: number, r2: number) => {
      const dx = Math.abs(c1 - c2);
      const dz = Math.abs(r1 - r2);
      return Math.max(dx, dz) + 0.41421356 * Math.min(dx, dz);
    };

    gScore[startIdx] = 0;
    pushHeap(startIdx, octile(sc, sr, gc, gr));

    const dirs: [number, number, number][] = [
      [1, 0, 1],
      [-1, 0, 1],
      [0, 1, 1],
      [0, -1, 1],
      [1, 1, 1.41421356],
      [1, -1, 1.41421356],
      [-1, 1, 1.41421356],
      [-1, -1, 1.41421356],
    ];

    let found = false;
    let bestClosestIdx = startIdx;
    let bestClosestH = octile(sc, sr, gc, gr);
    let expanded = 0;
    const maxExpansions = Math.min(total, 18000);
    const congestionWeight = algorithm === 'least-congested' ? 3.2 : 0.0;

    while (heapIdx.length > 0 && expanded < maxExpansions) {
      const cur = popHeap();
      if (closed[cur]) continue;
      closed[cur] = 1;
      expanded++;

      if (cur === goalIdx) {
        found = true;
        break;
      }

      const cr = Math.floor(cur / cols);
      const cc = cur - cr * cols;
      const hCur = octile(cc, cr, gc, gr);
      if (hCur < bestClosestH) {
        bestClosestH = hCur;
        bestClosestIdx = cur;
      }

      const curInNoGo = Boolean(noGoMask && noGoMask[cur] === 1);

      for (let d = 0; d < dirs.length; d++) {
        const [dc, dr, baseCost] = dirs[d];
        const nc = cc + dc;
        const nr = cr + dr;
        if (nc < 0 || nc >= cols || nr < 0 || nr >= rows) continue;
        const nIdx = nr * cols + nc;
        if (closed[nIdx] || grid[nIdx] !== 1) continue;

        const nextInNoGo = Boolean(noGoMask && noGoMask[nIdx] === 1);
        // Never enter a No-Go zone unless escaping outward from starting inside one
        if (nextInNoGo && !(startedInNoGo && curInNoGo)) continue;

        // Prevent clipping diagonal corners through walls/equipment/No-Go zones
        if (dc !== 0 && dr !== 0) {
          const idx1 = cr * cols + nc;
          const idx2 = nr * cols + cc;
          if (grid[idx1] !== 1 || grid[idx2] !== 1) continue;
          if (!curInNoGo && noGoMask && (noGoMask[idx1] === 1 || noGoMask[idx2] === 1)) continue;
        }

        const stepMultiplier =
          1 +
          congestionCost[nIdx] * congestionWeight +
          (gmpPenalty ? gmpPenalty[nIdx] : 0) +
          (nextInNoGo ? 12.0 : 0);
        const tentative = gScore[cur] + baseCost * stepMultiplier;
        if (tentative < gScore[nIdx]) {
          cameFrom[nIdx] = cur;
          gScore[nIdx] = tentative;
          pushHeap(nIdx, tentative + octile(nc, nr, gc, gr));
        }
      }
    }

    const endIdx = found ? goalIdx : bestClosestIdx;
    const rawPts: { x: number; z: number }[] = [];
    let walk = endIdx;
    while (walk !== -1) {
      const wr = Math.floor(walk / cols);
      const wc = walk - wr * cols;
      rawPts.push({ x: (wc + 0.5) * cellSize, z: (wr + 0.5) * cellSize });
      if (walk === startIdx) break;
      walk = cameFrom[walk];
    }
    rawPts.reverse();

    if (rawPts.length === 0) return [startPt, goalPt];
    rawPts[0] = startPt;
    if (found) rawPts[rawPts.length - 1] = goalPt;

    // Greedy line-of-sight string-pull smoothing (preserving least-congested & GMP corridor detours!)
    const checkCongestion = algorithm === 'least-congested';
    const checkGmp = algorithm === 'gmp-compliant';
    const smoothed: { x: number; z: number }[] = [rawPts[0]];
    let anchor = 0;
    while (anchor < rawPts.length - 1) {
      let furthest = anchor + 1;
      for (let probe = rawPts.length - 1; probe > anchor + 1; probe--) {
        if (
          hasCleanLineOfSight(
            rawPts[anchor].x,
            rawPts[anchor].z,
            rawPts[probe].x,
            rawPts[probe].z,
            checkCongestion,
            checkGmp
          )
        ) {
          furthest = probe;
          break;
        }
      }
      smoothed.push(rawPts[furthest]);
      anchor = furthest;
    }

    return smoothed;
  };

  return {
    floorId: floor.id,
    cellSize,
    cols,
    rows,
    width,
    depth,
    grid,
    congestionCost,
    walkableCount,
    totalCount: total,
    walkablePercent: total > 0 ? Math.round((walkableCount / total) * 100) : 0,
    isWalkable,
    resolveMove,
    findNearestWalkable,
    findPath,
  };
}

/**
 * Generates a single merged, high-performance BufferGeometry for visualizing
 * the walkable NavMesh surface in 3D (violet translucent walkable polygons + subtle wireframe).
 */
export function buildNavMeshVisualGroup(
  navMesh: FloorNavMesh,
  yOffset = 0.09,
  floorStaircases?: Staircase[]
): THREE.Group {
  const group = new THREE.Group();
  const positions: number[] = [];
  const cs = navMesh.cellSize;
  const inset = cs * 0.06;

  for (let r = 0; r < navMesh.rows; r++) {
    for (let c = 0; c < navMesh.cols; c++) {
      if (navMesh.grid[r * navMesh.cols + c] !== 1) continue;
      const x0 = c * cs + inset;
      const x1 = (c + 1) * cs - inset;
      const z0 = r * cs + inset;
      const z1 = (r + 1) * cs - inset;

      positions.push(x0, yOffset, z0, x0, yOffset, z1, x1, yOffset, z1);
      positions.push(x0, yOffset, z0, x1, yOffset, z1, x1, yOffset, z0);
    }
  }

  if (positions.length > 0) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.computeVertexNormals();

    const mat = new THREE.MeshBasicMaterial({
      color: '#8B5CF6',
      transparent: true,
      opacity: 0.24,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.renderOrder = 8;
    group.add(mesh);

    const wireMat = new THREE.MeshBasicMaterial({
      color: '#C4B5FD',
      wireframe: true,
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
    });
    const wireMesh = new THREE.Mesh(geo, wireMat);
    wireMesh.position.y = 0.005;
    wireMesh.renderOrder = 9;
    group.add(wireMesh);
  }

  // Highlight NavMesh-snapped vertical staircase transition nodes
  if (floorStaircases && floorStaircases.length > 0) {
    const ringGeo = new THREE.RingGeometry(0.36, 0.56, 24);
    const coreGeo = new THREE.CircleGeometry(0.24, 20);
    const upMat = new THREE.MeshBasicMaterial({
      color: '#10B981',
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const downMat = new THREE.MeshBasicMaterial({
      color: '#06B6D4',
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    for (let i = 0; i < floorStaircases.length; i++) {
      const st = floorStaircases[i];
      const isOrigin = st.fromFloorId === navMesh.floorId;
      const pt = isOrigin ? st.bottomLanding : st.topLanding;
      if (!pt) continue;
      const mat = isOrigin ? upMat : downMat;
      const ring = new THREE.Mesh(ringGeo, mat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(pt.x, yOffset + 0.03, pt.z);
      ring.renderOrder = 12;
      group.add(ring);

      const core = new THREE.Mesh(coreGeo, mat);
      core.rotation.x = -Math.PI / 2;
      core.position.set(pt.x, yOffset + 0.032, pt.z);
      core.renderOrder = 12;
      group.add(core);
    }
  }

  return group;
}

/**
 * Plans a full GMP Annex 1 personnel route between two points on a floor:
 * - In 'gmp-compliant' mode, enforces Clean Corridor flow, excludes Material Airlocks (MAL),
 *   prevents cross-contamination shortcuts through unrelated production suites, and automatically
 *   stages through a Personnel Airlock & Gowning (PAL) room whenever transitioning into or out of
 *   a higher cleanroom classification (e.g., Grade D → Grade C / Grade A/B).
 */
export function planGmpRoute(
  navMesh: FloorNavMesh | null,
  fromX: number,
  fromZ: number,
  toX: number,
  toZ: number,
  floorRooms: Room[],
  options?: PathFindOptions
): GmpRoutePlan {
  const algorithm: PathRoutingAlgorithm = options?.algorithm ?? 'gmp-compliant';
  const noGoZones = options?.noGoZones ?? [];

  if (!navMesh) {
    return {
      points: [
        { x: fromX, z: fromZ },
        { x: toX, z: toZ },
      ],
      checkpoints: [],
      roomSequence: [],
      gmpProtocolSummary: algorithm === 'gmp-compliant' ? 'Direct GMP Route' : 'Direct Route',
      passesThroughPal: false,
    };
  }

  const originRoom = findRoomAtPoint(floorRooms, fromX, fromZ);
  const destRoom = findRoomAtPoint(floorRooms, toX, toZ);
  const checkpoints: GmpRouteCheckpoint[] = [];
  let points: { x: number; z: number }[] = [];
  let passesThroughPal = false;
  let gmpProtocolSummary =
    algorithm === 'gmp-compliant'
      ? 'EU GMP Clean Corridor Flow'
      : algorithm === 'least-congested'
        ? 'Least Congested Corridor'
        : 'Shortest Distance';

  if (algorithm === 'gmp-compliant' && destRoom && originRoom?.id !== destRoom.id) {
    const originRank = originRoom ? getCleanroomGradeRank(originRoom) : 2;
    const destRank = getCleanroomGradeRank(destRoom);
    const currentlyGowned = Boolean(options?.isGowned);
    const floorNoGo = noGoZones.filter((z) => z.floorId === navMesh.floorId);

    // Check if an unblocked Personnel Airlock & Gowning (PAL) exists on this floor
    const palRoom = floorRooms.find(
      (r) =>
        isRoomPersonnelAirlock(r) &&
        r.id !== destRoom.id &&
        !floorNoGo.some((z) => z.kind === 'room' && z.roomId === r.id)
    );

    const destIsCleanroom =
      destRank >= 3 && !isRoomCorridor(destRoom) && !isRoomPersonnelAirlock(destRoom);
    const needsGowningEntry = Boolean(palRoom) && destIsCleanroom && !currentlyGowned;
    const needsDegowningExit =
      Boolean(palRoom) &&
      !isRoomCorridor(destRoom) &&
      !isRoomPersonnelAirlock(destRoom) &&
      destRank <= 2 &&
      (currentlyGowned || (originRoom != null && originRank >= 4));

    if ((needsGowningEntry || needsDegowningExit) && palRoom) {
      const palPt = navMesh.findNearestWalkable(
        palRoom.x + palRoom.width * 0.5,
        palRoom.z + palRoom.depth * 0.5,
        floorNoGo
      );

      // Already inside the Gowning Room (PAL) -> gown/de-gown right here then head to destination
      if (originRoom?.id === palRoom.id) {
        const directLeg = navMesh.findPath(fromX, fromZ, toX, toZ, {
          algorithm: 'gmp-compliant',
          noGoZones,
          rooms: floorRooms,
        });
        if (directLeg.length >= 2) {
          points = directLeg;
          passesThroughPal = true;
          checkpoints.push({
            x: fromX,
            z: fromZ,
            kind: needsGowningEntry ? 'gowning' : 'degowning',
            roomId: palRoom.id,
            roomCode: palRoom.code,
            roomName: palRoom.name,
            durationMs: 1450,
            label: needsGowningEntry
              ? `Donning Full Cleanroom Gown (${palRoom.code})`
              : `De-Gowning Cleanroom Suit (${palRoom.code})`,
          });
          gmpProtocolSummary = needsGowningEntry
            ? `EU GMP Annex 1 · Gowning in ${palRoom.code} → ${destRoom.code}`
            : `EU GMP Annex 1 · De-Gowning in ${palRoom.code} → ${destRoom.code}`;
        }
      } else {
        const leg1 = navMesh.findPath(fromX, fromZ, palPt.x, palPt.z, {
          algorithm: 'gmp-compliant',
          noGoZones,
          rooms: floorRooms,
        });
        const leg2 = navMesh.findPath(palPt.x, palPt.z, toX, toZ, {
          algorithm: 'gmp-compliant',
          noGoZones,
          rooms: floorRooms,
        });

        const leg1ReachedPal =
          leg1.length >= 2 &&
          Math.hypot(leg1[leg1.length - 1].x - palPt.x, leg1[leg1.length - 1].z - palPt.z) < 2.4;
        const leg2ReachedDest =
          leg2.length >= 2 &&
          Math.hypot(leg2[leg2.length - 1].x - toX, leg2[leg2.length - 1].z - toZ) < 2.6;

        if (leg1ReachedPal && leg2ReachedDest) {
          points = [...leg1, ...leg2.slice(1)];
          passesThroughPal = true;
          checkpoints.push({
            x: palPt.x,
            z: palPt.z,
            kind: needsGowningEntry ? 'gowning' : 'degowning',
            roomId: palRoom.id,
            roomCode: palRoom.code,
            roomName: palRoom.name,
            durationMs: 1650,
            label: needsGowningEntry
              ? `Donning Full Cleanroom Gown (${palRoom.code})`
              : `De-Gowning Cleanroom Suit (${palRoom.code})`,
          });
          gmpProtocolSummary = needsGowningEntry
            ? `EU GMP Annex 1 · Gowning via ${palRoom.code} (PAL)`
            : `EU GMP Annex 1 · De-Gowning via ${palRoom.code} (PAL)`;
        }
      }
    }
  }

  if (points.length === 0) {
    points = navMesh.findPath(fromX, fromZ, toX, toZ, {
      algorithm,
      noGoZones,
      rooms: floorRooms,
    });
  }

  // Extract ordered sequence of distinct rooms traversed along the planned route
  const roomSequence: { id: string; code: string; name: string; grade: string }[] = [];
  for (let i = 0; i < points.length; i++) {
    const a = points[i];
    const b = i + 1 < points.length ? points[i + 1] : a;
    const segLen = Math.hypot(b.x - a.x, b.z - a.z);
    const samples = Math.max(1, Math.ceil(segLen / 0.65));
    for (let s = 0; s <= samples; s++) {
      const t = samples > 0 ? s / samples : 0;
      const rm = findRoomAtPoint(floorRooms, a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t);
      if (rm && roomSequence[roomSequence.length - 1]?.id !== rm.id) {
        roomSequence.push({
          id: rm.id,
          code: rm.code,
          name: rm.name,
          grade: rm.environmental?.cleanroomGrade || 'Unclassified',
        });
      }
    }
  }

  return {
    points,
    checkpoints,
    roomSequence,
    gmpProtocolSummary,
    passesThroughPal,
  };
}

/**
 * Computes raw geometric bottom & top landing coordinates in world (x, z) space
 * for a staircase based on its center, width, length, rotationY, and style.
 */
export function computeStaircaseRawLandings(
  stair: Pick<Staircase, 'x' | 'z' | 'width' | 'length' | 'rotationY' | 'style'>
): { bottomLanding: { x: number; z: number }; topLanding: { x: number; z: number } } {
  const cos = Math.cos(stair.rotationY);
  const sin = Math.sin(stair.rotationY);
  // Local +Z is forward direction of ascent; local +X is right
  const toWorld = (lx: number, lz: number) => ({
    x: Number((stair.x + lx * cos + lz * sin).toFixed(2)),
    z: Number((stair.z - lx * sin + lz * cos).toFixed(2)),
  });

  const halfL = stair.length * 0.5;
  const landingOffset = 0.55;

  if (stair.style === 'u-shaped') {
    const sideOffset = stair.width * 0.28;
    return {
      bottomLanding: toWorld(-sideOffset, -(halfL + landingOffset)),
      topLanding: toWorld(sideOffset, -(halfL + landingOffset)),
    };
  }
  if (stair.style === 'l-shaped') {
    return {
      bottomLanding: toWorld(-stair.width * 0.2, -(halfL + landingOffset)),
      topLanding: toWorld(stair.width * 0.5 + landingOffset, halfL * 0.45),
    };
  }
  if (stair.style === 'spiral') {
    const r = Math.max(stair.width, stair.length) * 0.5 + 0.45;
    return {
      bottomLanding: toWorld(0, -r),
      topLanding: toWorld(r, 0),
    };
  }
  // straight & cleanroom-core
  return {
    bottomLanding: toWorld(0, -(halfL + landingOffset)),
    topLanding: toWorld(0, halfL + landingOffset),
  };
}

/**
 * Snaps both bottom (lower floor) and top (upper floor) landings of a staircase
 * onto the nearest guaranteed walkable NavMesh cells of each connected floor.
 */
export function snapStaircaseToNavMesh(
  stair: Pick<Staircase, 'x' | 'z' | 'width' | 'length' | 'rotationY' | 'style'>,
  fromNavMesh: FloorNavMesh | null,
  toNavMesh: FloorNavMesh | null
): {
  bottomLanding: { x: number; z: number };
  topLanding: { x: number; z: number };
  navMeshSnapped: boolean;
} {
  const raw = computeStaircaseRawLandings(stair);
  let bottomSnapped = raw.bottomLanding;
  let topSnapped = raw.topLanding;
  let bottomOk = false;
  let topOk = false;

  if (fromNavMesh) {
    const candidate = fromNavMesh.findNearestWalkable(raw.bottomLanding.x, raw.bottomLanding.z);
    if (Math.hypot(candidate.x - raw.bottomLanding.x, candidate.z - raw.bottomLanding.z) <= 3.6) {
      bottomSnapped = { x: Number(candidate.x.toFixed(2)), z: Number(candidate.z.toFixed(2)) };
      bottomOk = true;
    } else {
      bottomSnapped = { x: Number(candidate.x.toFixed(2)), z: Number(candidate.z.toFixed(2)) };
      bottomOk = fromNavMesh.isWalkable(candidate.x, candidate.z);
    }
  }

  if (toNavMesh) {
    const candidate = toNavMesh.findNearestWalkable(raw.topLanding.x, raw.topLanding.z);
    if (Math.hypot(candidate.x - raw.topLanding.x, candidate.z - raw.topLanding.z) <= 3.6) {
      topSnapped = { x: Number(candidate.x.toFixed(2)), z: Number(candidate.z.toFixed(2)) };
      topOk = true;
    } else {
      topSnapped = { x: Number(candidate.x.toFixed(2)), z: Number(candidate.z.toFixed(2)) };
      topOk = toNavMesh.isWalkable(candidate.x, candidate.z);
    }
  }

  return {
    bottomLanding: bottomSnapped,
    topLanding: topSnapped,
    navMeshSnapped: Boolean((fromNavMesh ? bottomOk : true) && (toNavMesh ? topOk : true)),
  };
}

/**
 * Evaluates whether world point (wx, wz) lies on a staircase footprint and returns
 * normalized vertical progress t in [0, 1] along the stair run plus world Y elevation.
 */
export function evaluateStaircaseElevationAtPoint(
  stair: Staircase,
  wx: number,
  wz: number,
  fromElevation: number,
  toElevation: number
): { onStair: boolean; progress: number; elevationY: number } {
  const dx = wx - stair.x;
  const dz = wz - stair.z;
  const cos = Math.cos(-stair.rotationY);
  const sin = Math.sin(-stair.rotationY);
  const lx = dx * cos + dz * sin;
  const lz = -dx * sin + dz * cos;

  const halfW = stair.width * 0.5 + 0.15;
  const halfL = stair.length * 0.5 + 0.15;
  if (Math.abs(lx) > halfW || Math.abs(lz) > halfL) {
    return { onStair: false, progress: 0, elevationY: fromElevation };
  }

  const rawT = Math.max(0, Math.min(1, (lz + stair.length * 0.5) / Math.max(0.5, stair.length)));
  return {
    onStair: true,
    progress: rawT,
    elevationY: fromElevation + (toElevation - fromElevation) * rawT,
  };
}

export type MultiFloorRouteLeg =
  | {
      kind: 'walk';
      floorId: string;
      plan: GmpRoutePlan;
    }
  | {
      kind: 'staircase';
      staircase: Staircase;
      fromFloorId: string;
      toFloorId: string;
      direction: 'up' | 'down';
      entryPt: { x: number; z: number };
      exitPt: { x: number; z: number };
      fromElevation: number;
      toElevation: number;
    };

export interface MultiFloorRoutePlan {
  legs: MultiFloorRouteLeg[];
  isMultiFloor: boolean;
  totalDistanceM: number;
  floorCodes: string[];
  summary: string;
}

/**
 * Plans a full single-floor OR multi-floor GMP route across connected floors via
 * NavMesh-snapped staircases. Uses BFS over the building's staircase graph to find
 * the shortest vertical floor chain, then runs `planGmpRoute` on each traversed floor.
 */
export function planMultiFloorGmpRoute(
  scene: DigitalTwinScene,
  startFloorId: string,
  startX: number,
  startZ: number,
  targetFloorId: string,
  targetX: number,
  targetZ: number,
  options?: PathFindOptions & { activeFloorNavMesh?: FloorNavMesh | null }
): MultiFloorRoutePlan {
  const allStaircases = scene.staircases ?? [];
  const floorById = new Map<string, Floor>();
  scene.floors.forEach((f) => floorById.set(f.id, f));

  const getOrBuildNavMesh = (floorId: string): FloorNavMesh | null => {
    if (floorId === startFloorId && options?.activeFloorNavMesh) {
      return options.activeFloorNavMesh;
    }
    const fl = floorById.get(floorId);
    if (!fl) return null;
    return buildFloorNavMesh(fl, scene.walls, scene.openings, scene.assets, 0.35, 0.24, allStaircases);
  };

  const pathLen = (pts: { x: number; z: number }[]) => {
    let d = 0;
    for (let i = 1; i < pts.length; i++) {
      d += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z);
    }
    return d;
  };

  // Same floor — direct GMP plan
  if (startFloorId === targetFloorId) {
    const nm = getOrBuildNavMesh(startFloorId);
    const floorRooms = scene.rooms.filter((r) => r.floorId === startFloorId);
    const plan = planGmpRoute(nm, startX, startZ, targetX, targetZ, floorRooms, options);
    const flCode = floorById.get(startFloorId)?.code ?? startFloorId;
    return {
      legs: [{ kind: 'walk', floorId: startFloorId, plan }],
      isMultiFloor: false,
      totalDistanceM: Number(pathLen(plan.points).toFixed(1)),
      floorCodes: [flCode],
      summary: plan.gmpProtocolSummary,
    };
  }

  // BFS across staircases to find floor transition chain
  interface Edge {
    staircase: Staircase;
    nextFloorId: string;
  }
  const adj = new Map<string, Edge[]>();
  for (const st of allStaircases) {
    if (!adj.has(st.fromFloorId)) adj.set(st.fromFloorId, []);
    if (!adj.has(st.toFloorId)) adj.set(st.toFloorId, []);
    adj.get(st.fromFloorId)!.push({ staircase: st, nextFloorId: st.toFloorId });
    adj.get(st.toFloorId)!.push({ staircase: st, nextFloorId: st.fromFloorId });
  }

  const visited = new Set<string>([startFloorId]);
  const parent = new Map<string, { prevFloorId: string; staircase: Staircase }>();
  const queue: string[] = [startFloorId];
  let foundChain = false;

  while (queue.length > 0) {
    const cur = queue.shift()!;
    if (cur === targetFloorId) {
      foundChain = true;
      break;
    }
    const edges = adj.get(cur) ?? [];
    // Prefer staircase closest to current start position when expanding from startFloorId
    const sortedEdges =
      cur === startFloorId
        ? [...edges].sort((a, b) => {
            const pa = a.staircase.fromFloorId === cur ? a.staircase.bottomLanding : a.staircase.topLanding;
            const pb = b.staircase.fromFloorId === cur ? b.staircase.bottomLanding : b.staircase.topLanding;
            return (
              Math.hypot((pa?.x ?? a.staircase.x) - startX, (pa?.z ?? a.staircase.z) - startZ) -
              Math.hypot((pb?.x ?? b.staircase.x) - startX, (pb?.z ?? b.staircase.z) - startZ)
            );
          })
        : edges;

    for (const edge of sortedEdges) {
      if (!visited.has(edge.nextFloorId)) {
        visited.add(edge.nextFloorId);
        parent.set(edge.nextFloorId, { prevFloorId: cur, staircase: edge.staircase });
        queue.push(edge.nextFloorId);
      }
    }
  }

  if (!foundChain) {
    return {
      legs: [],
      isMultiFloor: true,
      totalDistanceM: 0,
      floorCodes: [floorById.get(startFloorId)?.code ?? startFloorId, floorById.get(targetFloorId)?.code ?? targetFloorId],
      summary: 'No staircase connects these floors — place a Staircase tool connector first',
    };
  }

  // Reconstruct staircase transitions
  const transitions: { fromFloorId: string; toFloorId: string; staircase: Staircase }[] = [];
  let cursor = targetFloorId;
  while (cursor !== startFloorId) {
    const p = parent.get(cursor)!;
    transitions.push({ fromFloorId: p.prevFloorId, toFloorId: cursor, staircase: p.staircase });
    cursor = p.prevFloorId;
  }
  transitions.reverse();

  const legs: MultiFloorRouteLeg[] = [];
  const floorCodes: string[] = [];
  let curFloorId = startFloorId;
  let curX = startX;
  let curZ = startZ;
  let totalDist = 0;
  let curGowned = Boolean(options?.isGowned);

  for (const tr of transitions) {
    const fromFl = floorById.get(tr.fromFloorId);
    const toFl = floorById.get(tr.toFloorId);
    const fromElev = fromFl?.elevation ?? 0;
    const toElev = toFl?.elevation ?? 4;
    const goingUp = tr.staircase.fromFloorId === tr.fromFloorId;
    const rawEntry = goingUp ? tr.staircase.bottomLanding : tr.staircase.topLanding;
    const rawExit = goingUp ? tr.staircase.topLanding : tr.staircase.bottomLanding;

    const originNm = getOrBuildNavMesh(curFloorId);
    const destNm = getOrBuildNavMesh(tr.toFloorId);
    const entryPt = originNm
      ? originNm.findNearestWalkable(rawEntry?.x ?? tr.staircase.x, rawEntry?.z ?? tr.staircase.z)
      : rawEntry ?? { x: tr.staircase.x, z: tr.staircase.z };
    const exitPt = destNm
      ? destNm.findNearestWalkable(rawExit?.x ?? tr.staircase.x, rawExit?.z ?? tr.staircase.z)
      : rawExit ?? { x: tr.staircase.x, z: tr.staircase.z };

    const floorRooms = scene.rooms.filter((r) => r.floorId === curFloorId);
    const walkPlan = planGmpRoute(originNm, curX, curZ, entryPt.x, entryPt.z, floorRooms, {
      ...options,
      isGowned: curGowned,
    });
    legs.push({ kind: 'walk', floorId: curFloorId, plan: walkPlan });
    totalDist += pathLen(walkPlan.points);
    if (fromFl && floorCodes[floorCodes.length - 1] !== fromFl.code) {
      floorCodes.push(fromFl.code);
    }

    legs.push({
      kind: 'staircase',
      staircase: tr.staircase,
      fromFloorId: tr.fromFloorId,
      toFloorId: tr.toFloorId,
      direction: toElev >= fromElev ? 'up' : 'down',
      entryPt,
      exitPt,
      fromElevation: fromElev,
      toElevation: toElev,
    });
    totalDist += Math.hypot(tr.staircase.length, Math.abs(toElev - fromElev));

    curFloorId = tr.toFloorId;
    curX = exitPt.x;
    curZ = exitPt.z;
  }

  // Final walk leg on target floor
  const targetNm = getOrBuildNavMesh(targetFloorId);
  const targetRooms = scene.rooms.filter((r) => r.floorId === targetFloorId);
  const finalPlan = planGmpRoute(targetNm, curX, curZ, targetX, targetZ, targetRooms, {
    ...options,
    isGowned: curGowned,
  });
  legs.push({ kind: 'walk', floorId: targetFloorId, plan: finalPlan });
  totalDist += pathLen(finalPlan.points);
  const targetFl = floorById.get(targetFloorId);
  if (targetFl && floorCodes[floorCodes.length - 1] !== targetFl.code) {
    floorCodes.push(targetFl.code);
  }

  const stairCodes = transitions.map((tr) => tr.staircase.code).join(' → ');
  return {
    legs,
    isMultiFloor: true,
    totalDistanceM: Number(totalDist.toFixed(1)),
    floorCodes,
    summary: `Multi-Floor GMP Route (${floorCodes.join(' → ')} via ${stairCodes})`,
  };
}


