import { put, rboxGeo, sphereGeo, cylGeo, coneGeo, torusGeo, octaGeo } from './core';
import {
  addBrows, addCape, addFace, addFringe, buildBow, buildLantern, buildQuiver, buildShield,
  buildStaff, buildSword, type RigKit,
} from './rigParts';

/* ---------------------------- Knight ------------------------------ */
export function dressKnight(kit: RigKit): void {
  const { Chest, Hips, Spine, Head } = kit.bones;
  const { steel, armorLight, gold, glow, accent, cloth, clothDark } = kit.mats;

  addCape(kit, cloth, 0.42, 1.0);

  // Cuirass and trim
  put(Chest, rboxGeo(0.72, 0.6, 0.46, 0.18), steel, [0, 0.27, 0]);
  put(Chest, rboxGeo(0.5, 0.32, 0.08, 0.06), armorLight, [0, 0.33, 0.215]);
  put(Chest, octaGeo(0.085, 0), gold, [0, 0.36, 0.262], [0, 0, 0], [1, 1.35, 0.4]);
  put(Chest, octaGeo(0.05, 0), glow, [0, 0.36, 0.285], [0, 0, 0], [1, 1.3, 0.4]);
  put(Chest, torusGeo(0.23, 0.05, 8, 28), gold, [0, 0.6, 0], [Math.PI / 2, 0, 0]);
  for (const sx of [-1, 1]) {
    put(Chest, sphereGeo(0.055, 14, 10), gold, [sx * 0.24, 0.52, 0.2]);
    put(Chest, rboxGeo(0.2, 0.05, 0.06, 0.02), cloth, [sx * 0.13, 0.17, 0.215]);
    put(Chest, octaGeo(0.035, 0), accent, [sx * 0.34, 0.42, 0.16], [0, 0, sx * -0.4], [0.9, 1.2, 0.4]);
  }

  // Tabard and tassets
  put(Hips, rboxGeo(0.26, 0.42, 0.045, 0.02), cloth, [0, -0.1, 0.195]);
  put(Hips, octaGeo(0.06, 0), gold, [0, -0.12, 0.225], [0, 0, 0], [1, 1.3, 0.4]);
  put(Hips, rboxGeo(0.29, 0.05, 0.05, 0.02), gold, [0, -0.305, 0.198]);
  for (const sx of [-1, 1]) {
    put(Hips, rboxGeo(0.15, 0.34, 0.34, 0.06), steel, [sx * 0.32, -0.1, 0], [0, 0, sx * 0.1]);
  }
  put(Spine, rboxGeo(0.56, 0.26, 0.4, 0.1), clothDark, [0, 0.03, 0]);

  // Open-face helmet and plume
  addFace(kit);
  addBrows(kit, 0.034, 0.12);
  for (const sx of [-1, 1]) {
    put(Head, rboxGeo(0.12, 0.25, 0.3, 0.055), steel, [sx * 0.28, 0.22, 0.05], [0, 0, sx * 0.05]);
  }
  put(Head, sphereGeo(0.375, 30, 20, 0, Math.PI * 2, 0, Math.PI * 0.47), steel, [0, 0.34, 0], [0, 0, 0], [1.03, 1, 1.03]);
  put(Head, torusGeo(0.365, 0.038, 10, 36), gold, [0, 0.35, 0], [Math.PI / 2, 0, 0], [1.03, 1.02, 1.02]);
  put(Head, rboxGeo(0.055, 0.22, 0.06, 0.025), gold, [0, 0.31, 0.345]);
  const plume: [number, number, number, number][] = [
    [0, 0.72, 0.02, 0.11], [0, 0.8, -0.14, 0.12], [0, 0.76, -0.31, 0.105], [0, 0.64, -0.45, 0.085],
  ];
  plume.forEach(([x, y, z, r]) => {
    put(Head, sphereGeo(r, 16, 12), cloth, [x, y, z], [0.3, 0, 0], [0.55, 1.15, 1.35]);
  });
  put(Head, coneGeo(0.075, 0.26, 12), cloth, [0, 0.74, -0.56], [-1.75, 0, 0]);

  buildSword(kit);
  buildShield(kit);
}

/* ----------------------------- Mage ------------------------------- */
export function dressMage(kit: RigKit): void {
  const { Chest, Hips, Head } = kit.bones;
  const { cloth, clothDark, clothDouble, gold, glow, accent } = kit.mats;

  addCape(kit, clothDark, 0.4, 1.06);

  // Robe bodice
  put(Chest, rboxGeo(0.7, 0.6, 0.44, 0.18), cloth, [0, 0.27, 0]);
  put(Chest, rboxGeo(0.075, 0.52, 0.05, 0.025), gold, [0, 0.29, 0.212]);
  for (const sx of [-1, 1]) {
    put(Chest, sphereGeo(0.055, 12, 10), gold, [sx * 0.14, 0.47, 0.222]);
    put(Chest, sphereGeo(0.05, 12, 10), gold, [sx * 0.25, 0.52, 0.2]);
  }
  put(Chest, octaGeo(0.07, 0), glow, [0, 0.39, 0.245], [0, 0, 0], [1, 1.3, 0.4]);
  put(Chest, torusGeo(0.225, 0.05, 8, 26), gold, [0, 0.6, 0]);
  put(Chest, octaGeo(0.035, 0), accent, [0.2, 0.2, 0.212], [0, 0, 0.5], [1, 1.3, 0.4]);
  put(Chest, octaGeo(0.03, 0), accent, [-0.22, 0.33, 0.2], [0, 0, -0.4], [1, 1.3, 0.4]);

  // Open-front robe skirt
  put(Hips, cylGeo(0.34, 0.5, 0.6, 22, true, 0.62, Math.PI * 2 - 1.24), clothDouble, [0, -0.2, 0]);
  put(Hips, torusGeo(0.492, 0.028, 8, 32), gold, [0, -0.5, 0], [Math.PI / 2, 0, 0]);
  put(Hips, rboxGeo(0.22, 0.52, 0.045, 0.025), clothDark, [0, -0.17, 0.235]);
  put(Hips, octaGeo(0.065, 0), glow, [0, -0.06, 0.262], [0, 0, 0], [1, 1.3, 0.4]);
  put(Hips, octaGeo(0.035, 0), accent, [-0.36, -0.28, 0.16], [0, 0, 0.4], [1, 1.3, 0.4]);
  put(Hips, octaGeo(0.03, 0), accent, [0.37, -0.36, 0.12], [0, 0, -0.4], [1, 1.3, 0.4]);

  // Face, brows, beard and long hair
  addFace(kit, { mouth: false });
  addBrows(kit, 0.05, 0.2);
  addFringe(kit);
  const { hair } = kit.mats;
  for (const sx of [-1, 1]) {
    put(Head, sphereGeo(0.08, 16, 12), hair, [sx * 0.085, 0.205, 0.31], [0, 0, 0], [1.15, 0.55, 0.6]);
    put(Head, sphereGeo(0.15, 16, 12), hair, [sx * 0.3, 0.22, 0.06], [0, 0, 0], [0.6, 1.4, 0.85]);
  }
  put(Head, coneGeo(0.24, 0.55, 20), hair, [0, 0.03, 0.2], [Math.PI, 0, 0], [1, 1, 0.6]);
  put(Head, sphereGeo(0.15, 18, 12), hair, [0, -0.06, 0.17], [0, 0, 0], [1.28, 1.15, 0.7]);
  put(Head, sphereGeo(0.28, 20, 14), hair, [0, 0.24, -0.18], [0, 0, 0], [1, 1.1, 0.6]);

  // Pointed hat with bent tip, band and stars
  put(Head, cylGeo(0.6, 0.64, 0.06, 36), clothDark, [0, 0.5, 0], [0.04, 0, 0]);
  put(Head, coneGeo(0.42, 0.9, 30), cloth, [0.06, 0.97, -0.04], [-0.1, 0, -0.16]);
  put(Head, coneGeo(0.17, 0.34, 18), cloth, [0.24, 1.34, -0.07], [-0.12, 0, -0.85]);
  put(Head, torusGeo(0.402, 0.045, 10, 32), gold, [0.052, 0.61, -0.035], [-0.1, 0, -0.16]);
  put(Head, octaGeo(0.065, 0), gold, [0.02, 0.86, 0.3], [0, 0, 0.3], [1, 1.3, 0.4]);
  put(Head, octaGeo(0.045, 0), glow, [0.22, 1.04, 0.21], [0, 0, -0.2], [1, 1.3, 0.4]);
  put(Head, sphereGeo(0.07, 14, 10), accent, [0.34, 1.26, -0.06]);

  buildStaff(kit);
}

/* ---------------------------- Ranger ------------------------------ */
export function dressRanger(kit: RigKit): void {
  const { Chest, Hips, Head } = kit.bones;
  const {
    armor, cloth, clothDouble, leather, gold, glow, accent, skin, pink,
  } = kit.mats;

  addCape(kit, cloth, 0.43, 1.05);

  // Leather tunic with a diagonal strap
  put(Chest, rboxGeo(0.7, 0.6, 0.45, 0.17), armor, [0, 0.27, 0]);
  put(Chest, rboxGeo(0.09, 0.74, 0.055, 0.025), leather, [0, 0.31, 0.224], [0, 0, 0.62]);
  put(Chest, rboxGeo(0.46, 0.12, 0.06, 0.03), leather, [0, 0.1, 0.2]);
  put(Chest, torusGeo(0.225, 0.045, 8, 26), cloth, [0, 0.6, 0]);
  put(Chest, sphereGeo(0.06, 12, 10), gold, [0.18, 0.45, 0.218]);
  put(Chest, sphereGeo(0.045, 12, 10), gold, [-0.2, 0.44, 0.2]);
  put(Chest, rboxGeo(0.085, 0.085, 0.05, 0.025), glow, [0, 0.34, 0.238], [0, 0, 0.78]);

  // Open-front tunic skirt, hip flap and belt pouch
  put(Hips, cylGeo(0.34, 0.44, 0.38, 20, true, 0.64, Math.PI * 2 - 1.28), clothDouble, [0, -0.1, 0]);
  put(Hips, torusGeo(0.432, 0.026, 8, 30), leather, [0, -0.28, 0], [Math.PI / 2, 0, 0]);
  put(Hips, rboxGeo(0.18, 0.28, 0.045, 0.02), leather, [0, -0.06, 0.2]);
  put(Hips, rboxGeo(0.09, 0.09, 0.035, 0.03), gold, [0, -0.06, 0.228]);
  put(Hips, rboxGeo(0.22, 0.2, 0.12, 0.05), leather, [-0.31, -0.02, 0.06], [0, 0.3, 0.05]);

  // Face, brows, fringe and pointed elf ears
  addFace(kit);
  addBrows(kit, 0.03, 0.05);
  addFringe(kit);
  for (const sx of [-1, 1]) {
    put(Head, coneGeo(0.07, 0.3, 12), skin, [sx * 0.39, 0.29, 0.02], [0, 0, sx * -1.15]);
    put(Head, coneGeo(0.036, 0.2, 10), pink, [sx * 0.41, 0.3, 0.05], [0, 0, sx * -1.15]);
  }

  // Hood shell with an open face, pointed tip and feather
  put(
    Head,
    sphereGeo(0.395, 30, 20, Math.PI * 0.75, Math.PI * 1.57, 0, Math.PI * 0.64),
    cloth,
    [0, 0.32, -0.015],
    [0.06, 0, 0],
    [1.03, 1.02, 1.05],
  );
  put(Head, coneGeo(0.16, 0.36, 16), cloth, [0, 0.66, -0.2], [-0.8, 0, 0]);
  put(Head, sphereGeo(0.065, 12, 10), accent, [0, 0.56, -0.42]);
  put(Head, coneGeo(0.055, 0.3, 8), accent, [0.2, 0.62, -0.16], [0.35, 0, -0.75], [1, 1, 0.4]);
  put(Head, octaGeo(0.055, 0), gold, [0.335, 0.44, 0.1], [0, 0, 0.3], [1, 1.3, 0.5]);

  buildQuiver(kit);
  buildBow(kit);
}

/* ----------------------------- Hero ------------------------------- */
export function dressHero(kit: RigKit): void {
  const { Chest, Hips, Neck, Head } = kit.bones;
  const {
    cloth, clothDark, clothDouble, leather, gold, accent, white,
  } = kit.mats;

  addCape(kit, clothDark, 0.4, 0.8);

  // Quilted winter coat with gold zip, toggles and fur collar
  put(Chest, rboxGeo(0.72, 0.62, 0.47, 0.19), cloth, [0, 0.27, 0]);
  put(Chest, rboxGeo(0.07, 0.54, 0.05, 0.025), gold, [0, 0.29, 0.232]);
  for (const sx of [-1, 1]) {
    put(Chest, rboxGeo(0.16, 0.05, 0.05, 0.02), clothDark, [sx * 0.2, 0.36, 0.225]);
    put(Chest, rboxGeo(0.16, 0.05, 0.05, 0.02), clothDark, [sx * 0.2, 0.22, 0.225]);
    put(Chest, sphereGeo(0.05, 12, 10), gold, [sx * 0.14, 0.1, 0.235]);
  }
  put(Chest, torusGeo(0.245, 0.075, 10, 28), white, [0, 0.59, 0], [Math.PI / 2, 0, 0]);

  // Scarf wrap around the neck and a tail down the front
  put(Neck, torusGeo(0.235, 0.07, 10, 28), accent, [0, 0.015, 0.03], [Math.PI / 2, 0, 0]);
  put(Chest, sphereGeo(0.1, 14, 10), accent, [0.2, 0.57, 0.21]);
  put(Chest, rboxGeo(0.14, 0.44, 0.055, 0.035), accent, [0.25, 0.36, 0.235], [0.12, 0, -0.08]);
  put(Chest, rboxGeo(0.142, 0.1, 0.06, 0.03), clothDark, [0.275, 0.16, 0.255], [0.12, 0, -0.08]);

  // Open-front coat skirt with fur hem, belt and satchel
  put(Hips, cylGeo(0.35, 0.46, 0.42, 20, true, 0.62, Math.PI * 2 - 1.24), clothDouble, [0, -0.1, 0]);
  put(Hips, torusGeo(0.455, 0.028, 8, 30), white, [0, -0.31, 0], [Math.PI / 2, 0, 0]);
  put(Hips, rboxGeo(0.2, 0.3, 0.045, 0.025), clothDark, [0, -0.1, 0.2]);
  put(Hips, rboxGeo(0.15, 0.045, 0.05, 0.02), gold, [0, -0.02, 0.222]);
  put(Hips, rboxGeo(0.24, 0.26, 0.15, 0.07), leather, [-0.3, 0, 0.09], [0.05, 0.35, 0.06]);
  put(Hips, rboxGeo(0.09, 0.09, 0.035, 0.025), gold, [-0.3, 0.02, 0.175], [0.05, 0.35, 0.06]);

  // Face, brows, hair tufts and festive beanie with pom-pom
  addFace(kit);
  addBrows(kit, 0.034, 0.08);
  const { hair } = kit.mats;
  for (const sx of [-1, 1]) {
    put(Head, sphereGeo(0.11, 16, 12), hair, [sx * 0.3, 0.33, 0.1], [0, 0, 0], [0.6, 1.1, 0.85]);
  }
  put(Head, sphereGeo(0.08, 14, 10), hair, [-0.14, 0.37, 0.275], [0, 0, 0.15], [1.15, 0.7, 0.8]);
  put(Head, sphereGeo(0.075, 14, 10), hair, [0.1, 0.37, 0.275], [0, 0, -0.12], [1.1, 0.7, 0.8]);
  put(Head, sphereGeo(0.355, 26, 16, 0, Math.PI * 2, 0, Math.PI * 0.52), cloth, [0, 0.4, 0], [0, 0, 0], [1.03, 0.95, 1]);
  put(Head, torusGeo(0.345, 0.062, 10, 32), kit.isSanta ? white : clothDark, [0, 0.4, 0], [Math.PI / 2, 0, 0]);
  put(Head, sphereGeo(0.105, 16, 12), white, [0, 0.79, 0]);
  put(Head, octaGeo(0.05, 0), gold, [0.2, 0.46, 0.225], [0, 0, 0.2], [1, 1.3, 0.5]);

  buildLantern(kit);
}

/* ------------------------------ Bot ------------------------------- */
export function dressBot(kit: RigKit): void {
  const { Chest, Hips, Spine, Head } = kit.bones;
  const { armorDark, armorLight, darkSteel, accent, glow, gold, eyeDark } = kit.mats;

  // Armored torso and glowing reactor core
  put(Chest, rboxGeo(0.74, 0.6, 0.48, 0.14), armorLight, [0, 0.27, 0]);
  put(Chest, rboxGeo(0.5, 0.34, 0.06, 0.05), armorDark, [0, 0.31, 0.232]);
  put(Chest, torusGeo(0.135, 0.035, 10, 28), accent, [0, 0.33, 0.268]);
  put(Chest, sphereGeo(0.09, 18, 14), glow, [0, 0.33, 0.278]);
  put(Chest, torusGeo(0.23, 0.05, 8, 26), darkSteel, [0, 0.6, 0], [Math.PI / 2, 0, 0]);
  for (const sx of [-1, 1]) {
    put(Chest, sphereGeo(0.038, 10, 8), gold, [sx * 0.27, 0.5, 0.215]);
    put(Chest, sphereGeo(0.038, 10, 8), gold, [sx * 0.27, 0.1, 0.215]);
    put(Chest, rboxGeo(0.05, 0.2, 0.035, 0.015), accent, [sx * 0.33, 0.3, 0.2]);
  }

  // Jetpack with twin thrusters
  put(Chest, rboxGeo(0.44, 0.42, 0.2, 0.07), armorDark, [0, 0.31, -0.31]);
  put(Chest, rboxGeo(0.3, 0.06, 0.06, 0.025), gold, [0, 0.47, -0.38]);
  for (const sx of [-1, 1]) {
    put(Chest, cylGeo(0.075, 0.09, 0.24, 14), darkSteel, [sx * 0.14, 0.15, -0.42], [0.22, 0, 0]);
    put(Chest, torusGeo(0.085, 0.024, 8, 20), gold, [sx * 0.14, 0.265, -0.445], [Math.PI / 2 + 0.22, 0, 0]);
    put(Chest, sphereGeo(0.058, 12, 10), glow, [sx * 0.14, 0.04, -0.395]);
  }

  // Waist plate and hip lights
  put(Spine, rboxGeo(0.56, 0.26, 0.4, 0.1), armorDark, [0, 0.03, 0]);
  put(Spine, rboxGeo(0.3, 0.14, 0.05, 0.025), armorLight, [0, 0.06, 0.205]);
  put(Spine, rboxGeo(0.16, 0.035, 0.025, 0.012), glow, [0, 0.06, 0.235]);
  for (const sx of [-1, 1]) put(Hips, rboxGeo(0.1, 0.035, 0.03, 0.015), glow, [sx * 0.2, 0.115, 0.207]);

  // Helmet head with visor, glowing eyes, ear discs and antenna
  put(Head, sphereGeo(0.33, 30, 22), armorLight, [0, 0.29, 0.02], [0, 0, 0], [1.03, 0.95, 1]);
  put(Head, sphereGeo(0.28, 26, 18), eyeDark, [0, 0.3, 0.255], [0, 0, 0], [1.02, 0.6, 0.52]);
  put(Head, rboxGeo(0.086, 0.08, 0.028, 0.03), glow, [-0.11, 0.315, 0.404]);
  put(Head, rboxGeo(0.086, 0.08, 0.028, 0.03), glow, [0.11, 0.315, 0.404]);
  put(Head, rboxGeo(0.13, 0.028, 0.02, 0.01), glow, [0, 0.205, 0.382]);
  put(Head, rboxGeo(0.38, 0.05, 0.05, 0.025), armorDark, [0, 0.41, 0.35], [0.22, 0, 0]);
  for (const sx of [-1, 1]) {
    put(Head, cylGeo(0.085, 0.085, 0.07, 18), gold, [sx * 0.35, 0.3, 0], [0, 0, Math.PI / 2]);
    put(Head, sphereGeo(0.036, 12, 10), accent, [sx * 0.39, 0.3, 0]);
  }
  put(Head, rboxGeo(0.2, 0.04, 0.18, 0.02), accent, [0, 0.61, 0]);
  put(Head, cylGeo(0.018, 0.022, 0.24, 8), darkSteel, [0.1, 0.69, 0], [0, 0, -0.2]);
  put(Head, torusGeo(0.045, 0.02, 8, 16), gold, [0.08, 0.615, 0], [Math.PI / 2, 0, 0]);
  put(Head, sphereGeo(0.055, 14, 10), glow, [0.165, 0.81, 0]);

  // Glowing palms
  for (const side of ['HandL', 'HandR']) {
    put(kit.bones[side], sphereGeo(0.055, 12, 10), glow, [0, -0.1, 0.06], [0, 0, 0], [1, 0.75, 0.55]);
  }
}
