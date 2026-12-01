import * as THREE from 'three';
import type { Staircase } from '../types/twin';

export interface BuildStaircase3DOptions {
  heightDelta: number;
  selected: boolean;
  clipPlanes?: THREE.Plane[];
  showNavNodes?: boolean;
}

/**
 * Builds a composite, multi-part procedural 3D staircase mesh group spanning `0 -> heightDelta`
 * in local Y (positioned at `fromFloor.elevation`), centered at `(stair.x, fromFloorElev, stair.z)`
 * with `rotation.y = stair.rotationY`.
 */
export function buildProceduralStaircaseGroup(
  stair: Staircase,
  opts: BuildStaircase3DOptions
): THREE.Group {
  const { heightDelta, selected, clipPlanes = [], showNavNodes = false } = opts;
  const h = Math.max(2.0, heightDelta);
  const w = Math.max(1.0, stair.width);
  const len = Math.max(2.2, stair.length);
  const steps = Math.max(8, Math.min(36, stair.stepCount || Math.round(h / 0.18)));

  const group = new THREE.Group();
  group.name = `staircase-${stair.id}`;
  group.position.set(stair.x, 0, stair.z);
  group.rotation.y = stair.rotationY;

  const stringerMat = new THREE.MeshStandardMaterial({
    color: selected ? '#6D28D9' : stair.fireRated ? '#334155' : '#475569',
    roughness: 0.36,
    metalness: 0.72,
    clippingPlanes: clipPlanes,
  });

  const treadMat = new THREE.MeshStandardMaterial({
    color: selected ? '#A78BFA' : stair.style === 'cleanroom-core' ? '#CBD5E1' : '#94A3B8',
    roughness: 0.48,
    metalness: 0.32,
    clippingPlanes: clipPlanes,
  });

  const nosingMat = new THREE.MeshStandardMaterial({
    color: selected ? '#34D399' : '#10B981',
    emissive: selected ? '#10B981' : '#059669',
    emissiveIntensity: selected ? 0.55 : 0.2,
    roughness: 0.32,
    metalness: 0.4,
    clippingPlanes: clipPlanes,
  });

  const railMat = new THREE.MeshStandardMaterial({
    color: '#E2E8F0',
    roughness: 0.2,
    metalness: 0.88,
    clippingPlanes: clipPlanes,
  });

  const glassMat = new THREE.MeshStandardMaterial({
    color: '#38BDF8',
    transparent: true,
    opacity: 0.18,
    roughness: 0.08,
    metalness: 0.15,
    side: THREE.DoubleSide,
    depthWrite: false,
    clippingPlanes: clipPlanes,
  });

  const landingThickness = 0.14;
  const landingPadLen = Math.min(1.0, len * 0.22);

  if (stair.style === 'spiral') {
    const radius = Math.max(0.85, Math.min(w, len) * 0.46);
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.13, h + 1.05, 16),
      stringerMat
    );
    pole.position.set(0, (h + 1.05) * 0.5, 0);
    pole.castShadow = true;
    pole.receiveShadow = true;
    group.add(pole);

    const stepRise = h / steps;
    const totalAngle = Math.PI * 1.85;
    const treadGeo = new THREE.BoxGeometry(radius * 0.92, 0.06, (2 * Math.PI * radius) / steps * 0.72);
    const postGeo = new THREE.CylinderGeometry(0.018, 0.018, 0.96, 8);

    const railPoints: THREE.Vector3[] = [];
    for (let i = 0; i < steps; i++) {
      const t = (i + 0.5) / steps;
      const angle = t * totalAngle;
      const y = (i + 1) * stepRise;
      const stepGrp = new THREE.Group();
      stepGrp.position.set(0, y, 0);
      stepGrp.rotation.y = angle;

      const tread = new THREE.Mesh(treadGeo, treadMat);
      tread.position.set(radius * 0.52, -0.03, 0);
      tread.castShadow = true;
      tread.receiveShadow = true;
      stepGrp.add(tread);

      if (stair.handrails && i % 2 === 0) {
        const post = new THREE.Mesh(postGeo, railMat);
        post.position.set(radius * 0.94, 0.48, 0);
        stepGrp.add(post);
      }

      railPoints.push(
        new THREE.Vector3(Math.cos(-angle) * radius * 0.94, y + 0.96, Math.sin(-angle) * radius * 0.94)
      );
      group.add(stepGrp);
    }

    if (stair.handrails && railPoints.length >= 2) {
      const curve = new THREE.CatmullRomCurve3(railPoints);
      const railTube = new THREE.Mesh(
        new THREE.TubeGeometry(curve, Math.max(24, steps * 2), 0.028, 8, false),
        railMat
      );
      group.add(railTube);
    }
  } else if (stair.style === 'u-shaped') {
    // Switchback U-shaped staircase with mid-landing
    const halfW = (w - 0.14) * 0.5;
    const runLen = len - landingPadLen;
    const halfSteps = Math.max(4, Math.floor(steps / 2));
    const stepRise = h / (halfSteps * 2);
    const stepDepth = runLen / halfSteps;

    const treadGeo = new THREE.BoxGeometry(halfW - 0.04, 0.055, stepDepth * 1.04);
    const nosingGeo = new THREE.BoxGeometry(halfW - 0.06, 0.018, 0.035);

    // Lower flight (left half, +Z -> -Z)
    for (let i = 0; i < halfSteps; i++) {
      const y = (i + 1) * stepRise;
      const z = len * 0.5 - (i + 0.5) * stepDepth;
      const tread = new THREE.Mesh(treadGeo, treadMat);
      tread.position.set(-w * 0.25 - 0.03, y - 0.028, z);
      tread.castShadow = true;
      tread.receiveShadow = true;
      group.add(tread);

      const nosing = new THREE.Mesh(nosingGeo, nosingMat);
      nosing.position.set(-w * 0.25 - 0.03, y + 0.005, z + stepDepth * 0.46);
      group.add(nosing);
    }

    // Mid-landing platform
    const midY = h * 0.5;
    const midLanding = new THREE.Mesh(
      new THREE.BoxGeometry(w, landingThickness, landingPadLen),
      stringerMat
    );
    midLanding.position.set(0, midY - landingThickness * 0.5, -len * 0.5 + landingPadLen * 0.5);
    midLanding.castShadow = true;
    midLanding.receiveShadow = true;
    group.add(midLanding);

    // Upper flight (right half, -Z -> +Z)
    for (let i = 0; i < halfSteps; i++) {
      const y = midY + (i + 1) * stepRise;
      const z = -len * 0.5 + landingPadLen + (i + 0.5) * stepDepth;
      const tread = new THREE.Mesh(treadGeo, treadMat);
      tread.position.set(w * 0.25 + 0.03, y - 0.028, z);
      tread.castShadow = true;
      tread.receiveShadow = true;
      group.add(tread);

      const nosing = new THREE.Mesh(nosingGeo, nosingMat);
      nosing.position.set(w * 0.25 + 0.03, y + 0.005, z - stepDepth * 0.46);
      group.add(nosing);
    }

    // Top landing apron
    const topApron = new THREE.Mesh(
      new THREE.BoxGeometry(halfW, landingThickness, 0.55),
      stringerMat
    );
    topApron.position.set(w * 0.25 + 0.03, h - landingThickness * 0.5, len * 0.5 + 0.25);
    group.add(topApron);

    // Central steel divider spine
    const spine = new THREE.Mesh(new THREE.BoxGeometry(0.08, h + 0.85, runLen), stringerMat);
    spine.position.set(0, (h + 0.85) * 0.5, landingPadLen * 0.5);
    group.add(spine);
  } else {
    // Straight / L-shaped / Cleanroom-Core architectural steel-stringer run (+Z bottom -> -Z top)
    const runLen = len;
    const stepRise = h / steps;
    const stepDepth = runLen / steps;
    const slopeLen = Math.hypot(runLen, h);
    const slopeAngle = Math.atan2(h, runLen);

    // Left & Right Structural Steel Stringer Beams
    const stringerGeo = new THREE.BoxGeometry(0.09, 0.28, slopeLen);
    [-w * 0.5 + 0.045, w * 0.5 - 0.045].forEach((sx) => {
      const beam = new THREE.Mesh(stringerGeo, stringerMat);
      beam.position.set(sx, h * 0.5 - 0.08, 0);
      beam.rotation.x = slopeAngle;
      beam.castShadow = true;
      beam.receiveShadow = true;
      group.add(beam);
    });

    // Bottom & Top Landing Threshold Plates
    const plateGeo = new THREE.BoxGeometry(w, 0.08, 0.65);
    const botPlate = new THREE.Mesh(plateGeo, stringerMat);
    botPlate.position.set(0, 0.04, runLen * 0.5 + 0.32);
    botPlate.receiveShadow = true;
    group.add(botPlate);

    const topPlate = new THREE.Mesh(plateGeo, stringerMat);
    topPlate.position.set(0, h - 0.04, -runLen * 0.5 - 0.32);
    topPlate.receiveShadow = true;
    group.add(topPlate);

    // Treads, Risers & High-Visibility Anti-Slip Nosings
    const treadGeo = new THREE.BoxGeometry(w - 0.14, 0.055, stepDepth * 1.06);
    const riserGeo = new THREE.BoxGeometry(w - 0.16, stepRise * 0.94, 0.025);
    const nosingGeo = new THREE.BoxGeometry(w - 0.18, 0.018, 0.036);

    for (let i = 0; i < steps; i++) {
      const y = (i + 1) * stepRise;
      const z = runLen * 0.5 - (i + 0.5) * stepDepth;

      const tread = new THREE.Mesh(treadGeo, treadMat);
      tread.position.set(0, y - 0.028, z);
      tread.castShadow = true;
      tread.receiveShadow = true;
      group.add(tread);

      const riser = new THREE.Mesh(riserGeo, stringerMat);
      riser.position.set(0, y - stepRise * 0.5, z + stepDepth * 0.48);
      group.add(riser);

      const nosing = new THREE.Mesh(nosingGeo, nosingMat);
      nosing.position.set(0, y + 0.004, z + stepDepth * 0.48);
      group.add(nosing);
    }

    // Brushed Stainless Handrails & Balusters
    if (stair.handrails) {
      const railH = 0.96;
      const railGeo = new THREE.CylinderGeometry(0.026, 0.026, slopeLen + 0.4, 10);
      const postGeo = new THREE.CylinderGeometry(0.018, 0.018, railH, 8);
      const postCount = Math.max(3, Math.min(7, Math.ceil(runLen / 0.95)));

      [-w * 0.5 + 0.05, w * 0.5 - 0.05].forEach((sx) => {
        const rail = new THREE.Mesh(railGeo, railMat);
        rail.position.set(sx, h * 0.5 + railH, 0);
        rail.rotation.x = Math.PI * 0.5 + slopeAngle;
        group.add(rail);

        for (let p = 0; p <= postCount; p++) {
          const frac = p / postCount;
          const pz = runLen * 0.5 - frac * runLen;
          const py = frac * h + railH * 0.5;
          const post = new THREE.Mesh(postGeo, railMat);
          post.position.set(sx, py, pz);
          group.add(post);
        }
      });
    }

    // Fire-Rated / Cleanroom Core Glazed Side Enclosure
    if (stair.fireRated || stair.style === 'cleanroom-core') {
      const panelGeo = new THREE.BoxGeometry(0.03, 1.35, slopeLen);
      [-w * 0.5 - 0.01, w * 0.5 + 0.01].forEach((sx) => {
        const glass = new THREE.Mesh(panelGeo, glassMat);
        glass.position.set(sx, h * 0.5 + 0.65, 0);
        glass.rotation.x = slopeAngle;
        group.add(glass);
      });
    }
  }

  // Optional NavMesh-Snapped Transition Landing Rings (visible when NavMesh or Staircase tool active)
  if (showNavNodes || selected) {
    const ringGeo = new THREE.RingGeometry(0.28, 0.42, 24);
    const botRingMat = new THREE.MeshBasicMaterial({
      color: stair.navMeshSnapped ? '#10B981' : '#F59E0B',
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
    });
    const topRingMat = new THREE.MeshBasicMaterial({
      color: '#06B6D4',
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
    });
    const botRing = new THREE.Mesh(ringGeo, botRingMat);
    botRing.rotation.x = -Math.PI / 2;
    botRing.position.set(0, 0.09, len * 0.5 + 0.48);
    group.add(botRing);

    const topRing = new THREE.Mesh(ringGeo, topRingMat);
    topRing.rotation.x = -Math.PI / 2;
    topRing.position.set(0, h + 0.09, -len * 0.5 - 0.48);
    group.add(topRing);
  }

  return group;
}
