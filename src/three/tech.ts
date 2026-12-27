import * as THREE from 'three';
import type { ModelSpec } from '../types';
import {
  M, mat, put, bone, rng, tint,
  sphereGeo, rboxGeo, cylGeo, coneGeo, torusGeo, capsuleGeo, octaGeo, dodecaGeo,
} from './core';

type Builder = (spec: ModelSpec) => THREE.Group;

/* ------------------------------------------------------------------ */
/* Retro robot                                                         */
/* ------------------------------------------------------------------ */
export const buildRobot: Builder = (spec) => {
  const g = new THREE.Group();
  const [p, s, a] = spec.colors;
  const prim = M(p, spec, { rough: 0.34, metal: 0.25 });
  const plate = M(s, spec, { rough: 0.38, metal: 0.3 });
  const plateDark = M(tint(s, -0.12), spec, { rough: 0.42, metal: 0.35 });
  const glow = M(a, spec, { emit: a, emitI: 1.9, rough: 0.2 });
  const dark = mat('#20222b', { rough: 0.34, metal: 0.45 });
  const metal = mat('#c5ccd8', { rough: 0.26, metal: 0.86 });
  const white = mat('#fffdf6', { rough: 0.3 });
  const flame = new THREE.MeshBasicMaterial({ color: a, transparent: true, opacity: 0.72, blending: THREE.AdditiveBlending, depthWrite: false });

  // Feet and legs
  for (const sgn of [-1, 1]) {
    put(g, rboxGeo(0.4, 0.25, 0.64, 0.12), plateDark, [sgn * 0.28, 0.18, 0.1]);
    put(g, rboxGeo(0.42, 0.11, 0.3, 0.05), plate, [sgn * 0.28, 0.12, 0.24]);
    put(g, sphereGeo(0.06, 12, 10), glow, [sgn * 0.28, 0.18, 0.49], [0, 0, 0], [2.4, 0.6, 0.5]);
    put(g, capsuleGeo(0.155, 0.28, 8, 14), prim, [sgn * 0.27, 0.68, 0]);
    put(g, rboxGeo(0.29, 0.2, 0.34, 0.09), plate, [sgn * 0.27, 0.62, 0.1]);
    put(g, sphereGeo(0.045, 10, 8), metal, [sgn * 0.27, 0.62, 0.28]);
  }

  // Hips, torso and belt
  put(g, rboxGeo(0.78, 0.28, 0.46, 0.12), plateDark, [0, 0.9, 0]);
  put(g, rboxGeo(0.96, 0.82, 0.58, 0.17), prim, [0, 1.38, 0]);
  put(g, rboxGeo(0.98, 0.13, 0.62, 0.06), plate, [0, 1.0, 0]);
  put(g, rboxGeo(0.22, 0.17, 0.08, 0.04), metal, [0, 1.0, 0.32]);
  put(g, rboxGeo(0.58, 0.44, 0.13, 0.07), white, [0, 1.43, 0.27]);
  put(g, torusGeo(0.145, 0.045, 12, 28), plateDark, [0, 1.45, 0.35]);
  put(g, sphereGeo(0.1, 18, 14), glow, [0, 1.45, 0.36], [0, 0, 0], [1, 1, 0.55]);
  for (const sgn of [-1, 1]) {
    put(g, sphereGeo(0.025, 8, 8), metal, [sgn * 0.2, 1.6, 0.35]);
    put(g, sphereGeo(0.025, 8, 8), metal, [sgn * 0.2, 1.28, 0.35]);
  }
  // Chest vent bars
  for (let i = 0; i < 3; i++) {
    put(g, rboxGeo(0.2, 0.032, 0.03, 0.015), dark, [0.33, 1.32, 0.3 - 0.0]);
  }

  // Jetpack
  put(g, rboxGeo(0.64, 0.64, 0.3, 0.12), plateDark, [0, 1.4, -0.38]);
  put(g, rboxGeo(0.36, 0.2, 0.08, 0.04), glow, [0, 1.5, -0.54], [0, 0, 0], [1, 0.32, 0.3]);
  for (const sgn of [-1, 1]) {
    put(g, cylGeo(0.12, 0.14, 0.46, 18), metal, [sgn * 0.25, 1.3, -0.62]);
    put(g, cylGeo(0.16, 0.1, 0.15, 18), dark, [sgn * 0.25, 1.03, -0.62]);
    put(g, coneGeo(0.1, 0.36, 14), flame, [sgn * 0.25, 0.78, -0.62], [Math.PI, 0, 0]);
  }

  // Neck and head
  put(g, cylGeo(0.19, 0.2, 0.2, 20), plateDark, [0, 1.86, 0]);
  put(g, torusGeo(0.2, 0.035, 10, 24), metal, [0, 1.82, 0], [Math.PI / 2, 0, 0]);
  put(g, rboxGeo(0.82, 0.62, 0.64, 0.19), prim, [0, 2.24, 0]);
  put(g, rboxGeo(0.66, 0.28, 0.12, 0.09), dark, [0, 2.27, 0.3]);
  for (const sgn of [-1, 1]) {
    put(g, rboxGeo(0.12, 0.12, 0.05, 0.04), glow, [sgn * 0.16, 2.28, 0.365]);
    put(g, sphereGeo(0.055, 10, 8), white, [sgn * 0.16 + 0.03, 2.31, 0.392]);
    put(g, cylGeo(0.125, 0.125, 0.12, 20), metal, [sgn * 0.44, 2.25, 0], [0, 0, Math.PI / 2]);
    put(g, cylGeo(0.075, 0.075, 0.15, 16), plate, [sgn * 0.46, 2.25, 0], [0, 0, Math.PI / 2]);
    // Rosy cheek plates
    put(g, rboxGeo(0.12, 0.065, 0.04, 0.03), plate, [sgn * 0.31, 2.11, 0.305]);
  }
  // Mouth grille
  put(g, rboxGeo(0.26, 0.08, 0.05, 0.03), plateDark, [0, 2.035, 0.305]);
  for (let i = -2; i <= 2; i++) put(g, rboxGeo(0.025, 0.07, 0.03, 0.01), metal, [i * 0.048, 2.035, 0.335]);
  // Antenna
  put(g, cylGeo(0.026, 0.032, 0.34, 10), metal, [0.22, 2.7, 0], [0, 0, -0.14]);
  put(g, sphereGeo(0.08, 16, 12), glow, [0.25, 2.88, 0]);
  put(g, torusGeo(0.08, 0.02, 8, 18), plate, [0.25, 2.88, 0], [0, 0, 0.4]);
  put(g, cylGeo(0.045, 0.055, 0.16, 10), metal, [-0.2, 2.63, 0]);
  put(g, sphereGeo(0.05, 12, 10), plate, [-0.2, 2.72, 0]);

  // Arms
  for (const sgn of [-1, 1]) {
    put(g, sphereGeo(0.26, 22, 16), plate, [sgn * 0.61, 1.62, 0]);
    put(g, torusGeo(0.17, 0.04, 10, 24), metal, [sgn * 0.66, 1.62, 0], [0, Math.PI / 2, 0]);
    put(g, sphereGeo(0.045, 10, 8), metal, [sgn * 0.6, 1.82, 0.13]);

    const arm = new THREE.Group();
    arm.position.set(sgn * 0.64, 1.6, 0);
    if (sgn === 1) arm.rotation.set(-0.1, 0, 2.25);
    else arm.rotation.set(0.05, 0, -0.36);
    put(arm, capsuleGeo(0.12, 0.2, 8, 14), prim, [0, -0.17, 0]);
    put(arm, sphereGeo(0.165, 18, 14), plate, [0, -0.4, 0]);
    const fore = new THREE.Group();
    fore.position.set(0, -0.4, 0);
    if (sgn === 1) fore.rotation.z = -0.95;
    else fore.rotation.z = 0.35;
    put(fore, capsuleGeo(0.14, 0.18, 8, 14), prim, [0, -0.14, 0]);
    put(fore, torusGeo(0.14, 0.038, 8, 22), plate, [0, -0.08, 0], [Math.PI / 2, 0, 0]);
    put(fore, sphereGeo(0.17, 18, 14), dark, [0, -0.34, 0]);
    put(fore, sphereGeo(0.085, 14, 10), plate, [0, -0.34, 0.11], [0, 0, 0], [1, 0.75, 0.7]);
    put(fore, rboxGeo(0.22, 0.07, 0.16, 0.035), plate, [0, -0.48, 0.05]);
    arm.add(fore);
    g.add(arm);
  }
  g.userData.spinParts = [];
  return g;
};

/* ------------------------------------------------------------------ */
/* Toy rocket                                                          */
/* ------------------------------------------------------------------ */
export const buildRocket: Builder = (spec) => {
  const g = new THREE.Group();
  const [p, s, a] = spec.colors;
  const cream = M(p, spec, { rough: 0.32, metal: 0.18 });
  const red = M(s, spec, { rough: 0.35, metal: 0.16 });
  const gold = M(a, spec, { rough: 0.28, metal: 0.72 });
  const dark = mat('#2a2d38', { rough: 0.42, metal: 0.58 });
  const metal = mat('#c5ccd8', { rough: 0.24, metal: 0.86 });
  const glass = M('#1f82b0', spec, { rough: 0.06, metal: 0.55, emit: '#0d3d57', emitI: 0.45 });
  const flameOuter = new THREE.MeshBasicMaterial({ color: a, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false });
  const flameHot = new THREE.MeshBasicMaterial({ color: '#fff4c2', transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false });

  // Moon launch pad
  put(g, cylGeo(0.86, 0.98, 0.16, 40), mat('#343844', { rough: 0.8, metal: 0.15 }), [0, 0.08, 0]);
  put(g, torusGeo(0.82, 0.042, 10, 50), gold, [0, 0.166, 0], [Math.PI / 2, 0, 0]);
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2;
    put(g, rboxGeo(0.16, 0.035, 0.07, 0.02), i % 2 ? gold : metal,
      [Math.cos(ang) * 0.62, 0.172, Math.sin(ang) * 0.62], [0, -ang, 0]);
  }
  const smokeMat = mat('#f2eee6', { rough: 0.92 });
  const smoke: [number, number, number, number][] = [
    [-0.64, 0.34, 0.42, 0.27], [-0.88, 0.26, 0.16, 0.2], [0.66, 0.32, 0.36, 0.25],
    [0.88, 0.24, -0.04, 0.18], [-0.4, 0.27, 0.72, 0.17], [0.28, 0.26, -0.74, 0.18],
  ];
  smoke.forEach(([x, y, z, rad], i) => {
    put(g, sphereGeo(rad, 16, 12), smokeMat, [x, y, z], [0, i, 0], [1.15, 0.72, 1]);
  });

  const ship = new THREE.Group();
  ship.position.set(0, 0.82, 0);
  ship.rotation.set(0.02, 0, -0.06);
  g.add(ship);

  // Engine and flame
  put(ship, cylGeo(0.27, 0.37, 0.32, 24), dark, [0, 0.38, 0]);
  put(ship, torusGeo(0.3, 0.05, 10, 28), metal, [0, 0.24, 0], [Math.PI / 2, 0, 0]);
  put(ship, coneGeo(0.27, 0.64, 16), flameOuter, [0, -0.32, 0], [Math.PI, 0, 0]);
  put(ship, coneGeo(0.15, 0.46, 12), flameHot, [0, -0.27, 0], [Math.PI, 0, 0]);

  // Body
  put(ship, cylGeo(0.47, 0.53, 1.26, 36), cream, [0, 1.42, 0]);
  put(ship, cylGeo(0.55, 0.56, 0.2, 36), red, [0, 0.86, 0]);
  put(ship, coneGeo(0.47, 0.92, 36), red, [0, 2.51, 0]);
  put(ship, sphereGeo(0.085, 16, 12), gold, [0, 2.98, 0]);
  put(ship, torusGeo(0.482, 0.052, 10, 44), red, [0, 2.03, 0], [Math.PI / 2, 0, 0]);
  put(ship, torusGeo(0.512, 0.048, 10, 44), gold, [0, 0.82, 0], [Math.PI / 2, 0, 0]);

  // Porthole
  put(ship, torusGeo(0.2, 0.065, 12, 34), gold, [0, 1.52, 0.462]);
  put(ship, sphereGeo(0.19, 22, 16), glass, [0, 1.52, 0.482], [0, 0, 0], [1, 1, 0.42]);
  put(ship, torusGeo(0.145, 0.018, 8, 26), metal, [0, 1.52, 0.562]);
  put(ship, sphereGeo(0.045, 10, 8), mat('#ffffff', { rough: 0.1, opacity: 0.85 }), [-0.07, 1.585, 0.565], [0, 0, 0], [1, 0.65, 0.25]);
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2;
    put(ship, sphereGeo(0.024, 8, 8), metal, [Math.cos(ang) * 0.205, 1.52 + Math.sin(ang) * 0.205, 0.55]);
  }

  // Fins
  const fin = new THREE.Shape();
  fin.moveTo(0, 0.6);
  fin.quadraticCurveTo(0.32, 0.48, 0.68, 0.02);
  fin.quadraticCurveTo(0.8, -0.16, 0.6, -0.2);
  fin.quadraticCurveTo(0.28, -0.15, 0, -0.18);
  fin.closePath();
  const finGeo = new THREE.ExtrudeGeometry(fin, {
    depth: 0.1, bevelEnabled: true, bevelSize: 0.035, bevelThickness: 0.035, bevelSegments: 2, curveSegments: 10,
  });
  finGeo.translate(0, 0, -0.05);
  for (const ang of [0, (Math.PI * 2) / 3, (Math.PI * 4) / 3]) {
    const fg = new THREE.Group();
    fg.rotation.y = ang;
    put(fg, finGeo, red, [0.32, 0.84, 0]);
    put(fg, sphereGeo(0.055, 10, 8), gold, [0.76, 0.75, 0]);
    ship.add(fg);
  }

  // Side boosters
  for (const sgn of [-1, 1]) {
    put(ship, cylGeo(0.13, 0.15, 0.72, 18), cream, [sgn * 0.64, 0.94, 0.04]);
    put(ship, coneGeo(0.13, 0.38, 18), red, [sgn * 0.64, 1.49, 0.04]);
    put(ship, torusGeo(0.15, 0.028, 8, 22), gold, [sgn * 0.64, 1.26, 0.04], [Math.PI / 2, 0, 0]);
    put(ship, cylGeo(0.1, 0.13, 0.12, 14), dark, [sgn * 0.64, 0.52, 0.04]);
    put(ship, coneGeo(0.1, 0.36, 12), flameOuter, [sgn * 0.64, 0.28, 0.04], [Math.PI, 0, 0]);
    bone(ship, [sgn * 0.46, 1.04, 0.04], [sgn * 0.64, 1.04, 0.04], 0.04, metal, 8);
    bone(ship, [sgn * 0.46, 1.3, 0.04], [sgn * 0.64, 1.3, 0.04], 0.035, metal, 8);
  }

  // Hovering orbit ring
  const orbit = new THREE.Group();
  orbit.position.set(0, 1.78, 0);
  put(orbit, torusGeo(1.1, 0.03, 10, 64), gold, [0, 0, 0], [1.12, 0, 0.3]);
  put(orbit, sphereGeo(0.14, 20, 14), mat('#b9a6f2', { rough: 0.7 }), [1.04, 0.15, 0.2]);
  put(orbit, sphereGeo(0.055, 12, 8), gold, [-1.04, -0.15, -0.2]);
  g.add(orbit);
  for (let i = 0; i < 7; i++) {
    const ang = (i / 7) * Math.PI * 2;
    put(g, octaGeo(0.045 + (i % 3) * 0.015, 0), M(a, spec, { emit: a, emitI: 1.8, rough: 0.2 }),
      [Math.cos(ang) * 1.3, 1.2 + (i % 4) * 0.55, Math.sin(ang) * 1.0]);
  }
  g.userData.spinParts = [{ object: orbit, axis: 'y', speed: 0.34 }];
  return g;
};

/* ------------------------------------------------------------------ */
/* Off-road rover                                                      */
/* ------------------------------------------------------------------ */
export const buildVehicle: Builder = (spec) => {
  const g = new THREE.Group();
  const [p, s, a] = spec.colors;
  const bodyMat = M(p, spec, { rough: 0.38, metal: 0.22 });
  const darkMat = M(s, spec, { rough: 0.52, metal: 0.26 });
  const accentMat = M(a, spec, { rough: 0.5, metal: 0.12 });
  const tireMat = mat('#1c1d21', { rough: 0.9 });
  const rimMat = M(a, spec, { rough: 0.28, metal: 0.72 });
  const glassMat = mat('#15364d', { rough: 0.06, metal: 0.62 });
  const lightMat = mat('#fff3b0', { rough: 0.2, emit: '#ffb02e', emitI: 1.7 });
  const tailMat = mat('#ff4d3d', { rough: 0.25, emit: '#e02718', emitI: 1.5 });

  // Ground slab
  put(g, cylGeo(1.12, 1.22, 0.14, 40), mat('#34373f', { rough: 0.94 }), [0, 0.07, 0]);
  put(g, torusGeo(1.05, 0.022, 8, 50), accentMat, [0, 0.144, 0], [Math.PI / 2, 0, 0]);
  const rockMat = mat('#555963', { rough: 0.95, flat: true });
  [[-0.92, 0.15, -0.5, 0.16], [0.9, 0.15, -0.58, 0.14], [0.78, 0.15, 0.62, 0.12], [-0.82, 0.15, 0.62, 0.11]].forEach(
    ([x, y, z, rad], i) => put(g, dodecaGeo(rad, 0), rockMat, [x, y, z], [i, i * 1.3, 0], [1.2, 0.7, 1]),
  );

  // Wheels
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const wheel = new THREE.Group();
      wheel.position.set(sx * 0.71, 0.63, sz * 0.58);
      put(wheel, torusGeo(0.31, 0.17, 14, 28), tireMat, [0, 0, 0], [0, Math.PI / 2, 0]);
      put(wheel, cylGeo(0.21, 0.21, 0.25, 24), rimMat, [0, 0, 0], [0, 0, Math.PI / 2]);
      put(wheel, sphereGeo(0.09, 16, 12), darkMat, [sx * 0.125, 0, 0], [0, 0, 0], [0.45, 1, 1]);
      for (let i = 0; i < 5; i++) {
        const ang = (i / 5) * Math.PI * 2;
        put(wheel, sphereGeo(0.035, 8, 8), darkMat, [sx * 0.135, Math.sin(ang) * 0.12, Math.cos(ang) * 0.12]);
      }
      for (let i = 0; i < 12; i++) {
        const ang = (i / 12) * Math.PI * 2;
        put(wheel, rboxGeo(0.33, 0.085, 0.115, 0.03), tireMat,
          [0, Math.sin(ang) * 0.46, Math.cos(ang) * 0.46], [ang, 0, 0]);
      }
      g.add(wheel);
    }
  }

  // Chassis and body
  put(g, rboxGeo(1.02, 0.28, 1.64, 0.1), darkMat, [0, 0.8, 0]);
  put(g, rboxGeo(0.98, 0.42, 1.44, 0.14), bodyMat, [0, 1.05, 0]);
  put(g, rboxGeo(0.86, 0.24, 0.52, 0.1), bodyMat, [0, 1.25, 0.48]);
  put(g, rboxGeo(0.84, 0.52, 0.66, 0.15), bodyMat, [0, 1.43, -0.1]);
  // Stripe
  put(g, rboxGeo(1.0, 0.09, 0.7, 0.04), accentMat, [0, 1.12, 0.36], [0.02, 0, 0]);
  put(g, rboxGeo(0.035, 0.12, 1.2, 0.015), accentMat, [0.502, 1.06, -0.02]);
  put(g, rboxGeo(0.035, 0.12, 1.2, 0.015), accentMat, [-0.502, 1.06, -0.02]);

  // Windows
  put(g, rboxGeo(0.68, 0.3, 0.07, 0.055), glassMat, [0, 1.47, 0.235], [-0.24, 0, 0]);
  for (const sgn of [-1, 1]) {
    put(g, rboxGeo(0.045, 0.25, 0.4, 0.04), glassMat, [sgn * 0.425, 1.48, -0.1]);
    put(g, rboxGeo(0.045, 0.22, 0.22, 0.04), glassMat, [sgn * 0.425, 1.48, 0.2], [0, 0, 0]);
    put(g, sphereGeo(0.108, 16, 12), lightMat, [sgn * 0.31, 1.16, 0.725]);
    put(g, torusGeo(0.11, 0.028, 8, 22), rimMat, [sgn * 0.31, 1.16, 0.72]);
    put(g, rboxGeo(0.16, 0.09, 0.06, 0.03), tailMat, [sgn * 0.37, 1.14, -0.735]);
  }
  // Grille and bumpers
  put(g, rboxGeo(0.52, 0.17, 0.05, 0.035), darkMat, [0, 1.07, 0.73]);
  for (let i = -1; i <= 1; i++) put(g, rboxGeo(0.42, 0.022, 0.03, 0.01), rimMat, [0, 1.07 + i * 0.048, 0.762]);
  put(g, rboxGeo(1.02, 0.16, 0.18, 0.07), darkMat, [0, 0.87, 0.85]);
  put(g, rboxGeo(1.02, 0.16, 0.16, 0.07), darkMat, [0, 0.87, -0.83]);
  // Skid plate
  put(g, rboxGeo(0.62, 0.05, 0.3, 0.03), rimMat, [0, 0.73, 0.86], [0.35, 0, 0]);

  // Roof rack, luggage and light bar
  for (const sgn of [-1, 1]) {
    put(g, rboxGeo(0.064, 0.09, 0.72, 0.03), darkMat, [sgn * 0.36, 1.75, -0.1]);
    put(g, cylGeo(0.035, 0.035, 0.13, 10), darkMat, [sgn * 0.36, 1.74, 0.18]);
    put(g, cylGeo(0.035, 0.035, 0.13, 10), darkMat, [sgn * 0.36, 1.74, -0.34]);
  }
  put(g, rboxGeo(0.82, 0.055, 0.08, 0.03), darkMat, [0, 1.79, 0.22]);
  put(g, rboxGeo(0.82, 0.055, 0.08, 0.03), darkMat, [0, 1.79, -0.4]);
  for (const x of [-0.39, 0, 0.39]) put(g, rboxGeo(0.06, 0.055, 0.72, 0.025), darkMat, [x, 1.79, -0.09]);
  put(g, rboxGeo(0.42, 0.24, 0.46, 0.08), accentMat, [-0.18, 1.96, -0.12]);
  put(g, rboxGeo(0.44, 0.05, 0.48, 0.025), darkMat, [-0.18, 2.04, -0.12]);
  put(g, sphereGeo(0.2, 18, 14), bodyMat, [0.24, 1.95, -0.14], [0, 0, 0], [1.2, 0.85, 1.1]);
  for (const x of [-0.08, 0.12, 0.3]) put(g, cylGeo(0.03, 0.03, 0.08, 8), darkMat, [x, 1.97, 0.035], [Math.PI / 2, 0, 0]);
  // Light bar
  put(g, rboxGeo(0.68, 0.06, 0.08, 0.03), darkMat, [0, 1.82, 0.3]);
  for (const x of [-0.24, -0.08, 0.08, 0.24]) put(g, sphereGeo(0.055, 12, 10), lightMat, [x, 1.86, 0.32], [0, 0, 0], [1, 1, 0.5]);

  // Spare tire and antenna
  put(g, torusGeo(0.23, 0.095, 12, 26), tireMat, [0, 1.14, -0.84]);
  put(g, cylGeo(0.16, 0.16, 0.14, 20), rimMat, [0, 1.14, -0.84], [Math.PI / 2, 0, 0]);
  put(g, sphereGeo(0.055, 10, 8), darkMat, [0, 1.14, -0.92], [0, 0, 0], [1, 1, 0.7]);
  bone(g, [-0.39, 1.7, -0.52], [-0.42, 2.25, -0.56], 0.018, darkMat, 6);
  put(g, sphereGeo(0.05, 10, 8), accentMat, [-0.42, 2.27, -0.56]);
  // Recovery boards on the side
  put(g, rboxGeo(0.06, 0.36, 0.48, 0.03), accentMat, [0.55, 1.36, -0.36], [0, 0, 0.04]);
  for (let i = 0; i < 4; i++) put(g, rboxGeo(0.02, 0.05, 0.3, 0.01), darkMat, [0.585, 1.26 + i * 0.065, -0.36]);
  g.userData.spinParts = [];
  return g;
};

/* ------------------------------------------------------------------ */
/* Glowing potion tonic                                                */
/* ------------------------------------------------------------------ */
export const buildPotion: Builder = (spec) => {
  const g = new THREE.Group();
  const [liquidColor, woodColor, glowColor] = spec.colors;
  const r = rng(spec.seed);
  const wood = M(woodColor, spec, { rough: 0.72 });
  const woodDark = M(tint(woodColor, -0.12), spec, { rough: 0.78 });
  const parchment = mat('#f2e3c1', { rough: 0.82, double: true });
  const labelInk = mat('#3c2a22', { rough: 0.8 });
  const gold = M(glowColor, spec, { rough: 0.25, metal: 0.78 });
  const glow = M(glowColor, spec, { emit: glowColor, emitI: 1.9, rough: 0.2 });
  const liquid = M(liquidColor, spec, { rough: 0.16, metal: 0.05, emit: liquidColor, emitI: 0.55 });
  const liquidLight = M(tint(liquidColor, 0.12), spec, { rough: 0.18, metal: 0.05, emit: liquidColor, emitI: 0.4 });
  const glass = mat(tint(liquidColor, 0.16), { rough: 0.05, metal: 0.05, opacity: 0.26, depthWrite: false, env: 1.7 });
  const bubbleMat = mat(glowColor, { rough: 0.1, emit: glowColor, emitI: 1.1, opacity: 0.55, depthWrite: false });

  // Coaster base
  put(g, cylGeo(0.78, 0.86, 0.14, 36), woodDark, [0, 0.07, 0]);
  put(g, cylGeo(0.72, 0.74, 0.06, 36), wood, [0, 0.16, 0]);
  put(g, torusGeo(0.66, 0.035, 10, 44), gold, [0, 0.2, 0], [Math.PI / 2, 0, 0]);
  // Small props on the coaster
  put(g, octaGeo(0.11, 0), glow, [0.6, 0.26, 0.3], [0.3, 0.5, 0.2]);
  put(g, octaGeo(0.08, 0), M(tint(liquidColor, 0.1), spec, { rough: 0.2, emit: liquidColor, emitI: 0.8 }), [-0.62, 0.24, 0.24], [0.5, 0.2, 0.4]);
  for (let i = 0; i < 5; i++) {
    const a = r() * Math.PI * 2;
    put(g, sphereGeo(0.055, 10, 8), M(i % 2 ? glowColor : '#7fc468', spec, { rough: 0.6 }),
      [Math.cos(a) * 0.6, 0.23, Math.sin(a) * 0.6], [0, 0, 0], [1.2, 0.65, 1]);
  }

  // Bottle contents
  put(g, sphereGeo(0.62, 32, 24), liquid, [0, 1.22, 0], [0, 0, 0], [1, 1.08, 1]);
  put(g, sphereGeo(0.5, 24, 18), liquidLight, [-0.12, 1.3, 0.24], [0, 0, 0], [0.8, 0.95, 0.72]);
  for (let i = 0; i < 6; i++) {
    put(g, sphereGeo(0.04 + r() * 0.035, 10, 8), M(tint(liquidColor, 0.22), spec, { rough: 0.15, emit: liquidColor, emitI: 0.7 }),
      [(r() - 0.5) * 0.6, 1.0 + r() * 0.62, (r() - 0.5) * 0.5 + 0.24]);
  }
  // Glass shell
  put(g, sphereGeo(0.65, 32, 24), glass, [0, 1.22, 0], [0, 0, 0], [1, 1.1, 1]);
  put(g, cylGeo(0.2, 0.29, 0.42, 26), glass, [0, 2.02, 0]);
  put(g, torusGeo(0.235, 0.062, 12, 34), gold, [0, 2.0, 0], [Math.PI / 2, 0, 0]);
  put(g, cylGeo(0.155, 0.145, 0.3, 18), wood, [0, 2.3, 0]);
  put(g, sphereGeo(0.17, 18, 10), wood, [0, 2.45, 0], [0, 0, 0], [1, 0.45, 1]);
  put(g, torusGeo(0.17, 0.025, 8, 24), gold, [0, 2.43, 0], [Math.PI / 2, 0, 0]);
  // Neck collar
  put(g, torusGeo(0.29, 0.05, 10, 34), gold, [0, 1.84, 0], [Math.PI / 2, 0, 0]);
  put(g, torusGeo(0.56, 0.038, 10, 42), gold, [0, 0.7, 0], [Math.PI / 2, 0, 0]);

  // Parchment label wrapped around the front
  put(g, cylGeo(0.668, 0.668, 0.42, 40, true, -1.12, 2.24), parchment, [0, 1.24, 0]);
  put(g, rboxGeo(0.94, 0.04, 0.05, 0.02), woodDark, [0, 1.46, 0.642]);
  put(g, rboxGeo(0.94, 0.04, 0.05, 0.02), woodDark, [0, 1.02, 0.642]);
  put(g, torusGeo(0.108, 0.026, 8, 28), gold, [0, 1.3, 0.674]);
  put(g, octaGeo(0.075, 0), glow, [0, 1.3, 0.688], [0, 0, 0], [1, 1.25, 0.32]);
  put(g, rboxGeo(0.34, 0.03, 0.03, 0.015), labelInk, [0, 1.16, 0.66]);
  put(g, rboxGeo(0.24, 0.025, 0.03, 0.012), labelInk, [0, 1.1, 0.66]);
  for (const sgn of [-1, 1]) {
    put(g, sphereGeo(0.036, 10, 8), gold, [sgn * 0.46, 1.3, 0.49]);
    put(g, rboxGeo(0.03, 0.24, 0.03, 0.01), labelInk, [sgn * 0.46, 1.24, 0.495]);
  }

  // Floating aroma bubbles
  const bubbles = new THREE.Group();
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2 + r();
    const rad = 0.78 + r() * 0.3;
    put(bubbles, sphereGeo(0.045 + r() * 0.07, 14, 10), bubbleMat,
      [Math.cos(ang) * rad, 0.95 + r() * 1.95, Math.sin(ang) * rad]);
  }
  g.add(bubbles);
  g.userData.spinParts = [{ object: bubbles, axis: 'y', speed: 0.22 }];
  return g;
};

export const techBuilders: Record<string, Builder> = {
  robot: buildRobot,
  rocket: buildRocket,
  vehicle: buildVehicle,
  potion: buildPotion,
};
