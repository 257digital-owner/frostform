import * as THREE from 'three';

/**
 * CAD / 3D-printing exporters.
 * All files use millimeters, Z-up orientation, a base sitting on Z = 0,
 * and are scaled so the longest side matches the model's rescale size (100 mm by default).
 */
export interface CadMeshData {
  title: string;
  /** Longest side of the exported mesh in millimeters. */
  longestMm: number;
  positions: Float32Array;
  triangleColors: Uint16Array;
  triangleGroups: Uint16Array;
  palette: string[];
  groupNames: string[];
  triangleCount: number;
}

function quantizeKey(x: number, y: number, z: number): string {
  return `${Math.round(x * 1000)}|${Math.round(y * 1000)}|${Math.round(z * 1000)}`;
}

function fmt3(n: number): string {
  return (Math.abs(n) < 0.0005 ? 0 : n).toFixed(3);
}

function fmt4(n: number): string {
  return (Math.abs(n) < 0.00005 ? 0 : n).toFixed(4);
}

function faceNormal(p: Float32Array, o: number): [number, number, number] {
  const ux = p[o + 3] - p[o];
  const uy = p[o + 4] - p[o + 1];
  const uz = p[o + 5] - p[o + 2];
  const vx = p[o + 6] - p[o];
  const vy = p[o + 7] - p[o + 1];
  const vz = p[o + 8] - p[o + 2];
  let nx = uy * vz - uz * vy;
  let ny = uz * vx - ux * vz;
  let nz = ux * vy - uy * vx;
  const len = Math.hypot(nx, ny, nz);
  if (len < 1e-9) {
    nx = 0;
    ny = 0;
    nz = 1;
  } else {
    nx /= len;
    ny /= len;
    nz /= len;
  }
  return [nx, ny, nz];
}

export function collectCadTriangles(root: THREE.Object3D, targetMm = 100): CadMeshData {
  const raw: number[] = [];
  const palette: string[] = [];
  const paletteIndex = new Map<string, number>();
  const triangleColors: number[] = [];
  const groupNames: string[] = [];
  const groupIndex = new Map<string, number>();
  const triangleGroups: number[] = [];

  const colorIdx = (hex: string): number => {
    const existing = paletteIndex.get(hex);
    if (existing !== undefined) return existing;
    const idx = palette.length;
    palette.push(hex);
    paletteIndex.set(hex, idx);
    return idx;
  };
  const groupIdx = (name: string): number => {
    const existing = groupIndex.get(name);
    if (existing !== undefined) return existing;
    const idx = groupNames.length;
    groupNames.push(name);
    groupIndex.set(name, idx);
    return idx;
  };

  const va = new THREE.Vector3();
  const vb = new THREE.Vector3();
  const vc = new THREE.Vector3();

  root.traverseVisible((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh || !mesh.geometry) return;
    const geo = mesh.geometry;
    const pos = geo.getAttribute('position');
    if (!pos) return;
    const index = geo.getIndex();
    const triCount = index ? Math.floor(index.count / 3) : Math.floor(pos.count / 3);
    if (triCount === 0) return;

    const mats = (Array.isArray(mesh.material) ? mesh.material : [mesh.material]).filter(Boolean) as THREE.Material[];
    const matOf = new Uint16Array(triCount);
    if (mats.length > 1) {
      for (const group of geo.groups) {
        const start = Math.max(0, Math.floor(group.start / 3));
        const end = Math.min(triCount, start + Math.floor(group.count / 3));
        const mi = Math.min(mats.length - 1, Math.max(0, Math.round(group.materialIndex ?? 0)));
        for (let t = start; t < end; t++) matOf[t] = mi;
      }
    }
    const hexByMat = mats.map((mat) => {
      const color = (mat as THREE.MeshStandardMaterial).color;
      return color && typeof color.getHexString === 'function' ? color.getHexString() : 'cccccc';
    });
    const colorAttr = geo.getAttribute('color');
    const useVertexColors = Boolean(colorAttr) && mats.some((mat) => Boolean((mat as THREE.MeshStandardMaterial).vertexColors));
    const tmpColor = new THREE.Color();

    const matrix = mesh.matrixWorld;
    const flip = matrix.determinant() < 0;
    const gi = groupIdx((mesh.name || '').trim() || 'part');

    for (let t = 0; t < triCount; t++) {
      const i0 = index ? index.getX(t * 3) : t * 3;
      let i1 = index ? index.getX(t * 3 + 1) : t * 3 + 1;
      let i2 = index ? index.getX(t * 3 + 2) : t * 3 + 2;
      if (flip) {
        const swap = i1;
        i1 = i2;
        i2 = swap;
      }
      va.fromBufferAttribute(pos, i0).applyMatrix4(matrix);
      vb.fromBufferAttribute(pos, i1).applyMatrix4(matrix);
      vc.fromBufferAttribute(pos, i2).applyMatrix4(matrix);
      raw.push(
        va.x, va.y, va.z,
        vb.x, vb.y, vb.z,
        vc.x, vc.y, vc.z,
      );
      let triHex: string | undefined;
      if (useVertexColors && colorAttr) {
        tmpColor.setRGB(colorAttr.getX(i0), colorAttr.getY(i0), colorAttr.getZ(i0));
        triHex = tmpColor.getHexString();
      }
      triangleColors.push(colorIdx(triHex ?? hexByMat[matOf[t]] ?? hexByMat[0] ?? 'cccccc'));
      triangleGroups.push(gi);
    }
  });

  const triangleCount = Math.floor(raw.length / 9);
  if (triangleCount === 0) {
    throw new Error('This model has no triangles to export.');
  }

  // World bounds (Three.js: Y up).
  let minX = Infinity;
  let minY = Infinity;
  let minZ = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  let maxZ = -Infinity;
  for (let i = 0; i < raw.length; i += 3) {
    const x = raw[i];
    const y = raw[i + 1];
    const z = raw[i + 2];
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
    if (z < minZ) minZ = z;
    if (z > maxZ) maxZ = z;
  }
  const longestMm = Math.min(400, Math.max(10, targetMm));
  const maxDim = Math.max(maxX - minX, maxY - minY, maxZ - minZ, 0.0001);
  const scale = longestMm / maxDim;
  const centerX = (minX + maxX) / 2;
  const centerZ = (minZ + maxZ) / 2;

  // Rotate Y-up to Z-up: (x, y, z) -> (x, -z, y). Translate to center X/Y with the base on Z = 0.
  const positions = new Float32Array(raw.length);
  for (let i = 0; i < raw.length; i += 3) {
    positions[i] = (raw[i] - centerX) * scale;
    positions[i + 1] = -(raw[i + 2] - centerZ) * scale;
    positions[i + 2] = (raw[i + 1] - minY) * scale;
  }

  return {
    title: root.name || 'Frostform model',
    longestMm,
    positions,
    triangleColors: Uint16Array.from(triangleColors),
    triangleGroups: Uint16Array.from(triangleGroups),
    palette,
    groupNames,
    triangleCount,
  };
}

export function buildBinarySTL(data: CadMeshData, title: string): Blob {
  const buffer = new ArrayBuffer(84 + data.triangleCount * 50);
  const view = new DataView(buffer);
  const header = `Frostform ${title} | millimeters | Z-up`.replace(/[^\x20-\x7e]/g, '?').slice(0, 79);
  for (let i = 0; i < header.length; i++) view.setUint8(i, header.charCodeAt(i));
  view.setUint32(80, data.triangleCount, true);

  const p = data.positions;
  let offset = 84;
  for (let t = 0; t < data.triangleCount; t++) {
    const o = t * 9;
    const [nx, ny, nz] = faceNormal(p, o);
    view.setFloat32(offset, nx, true);
    view.setFloat32(offset + 4, ny, true);
    view.setFloat32(offset + 8, nz, true);
    offset += 12;
    for (let i = 0; i < 9; i++) {
      view.setFloat32(offset, p[o + i], true);
      offset += 4;
    }
    view.setUint16(offset, 0, true);
    offset += 2;
  }
  return new Blob([buffer], { type: 'model/stl' });
}

function sanitizeObjName(name: string): string {
  return name.replace(/[\r\n]+/g, ' ').trim().slice(0, 64) || 'part';
}

export function buildOBJ(data: CadMeshData, title: string): Blob {
  const p = data.positions;
  const vMap = new Map<string, number>();
  const vLines: string[] = [];
  const nMap = new Map<string, number>();
  const nLines: string[] = [];
  const faceLines: string[] = [];
  let lastGroup = -1;
  let lastColor = -1;

  for (let t = 0; t < data.triangleCount; t++) {
    const o = t * 9;
    const ids: number[] = [];
    for (let v = 0; v < 3; v++) {
      const x = p[o + v * 3];
      const y = p[o + v * 3 + 1];
      const z = p[o + v * 3 + 2];
      const key = quantizeKey(x, y, z);
      const existing = vMap.get(key);
      if (existing !== undefined) {
        ids.push(existing);
      } else {
        const id = vLines.length + 1;
        vMap.set(key, id);
        vLines.push(`v ${fmt3(x)} ${fmt3(y)} ${fmt3(z)}`);
        ids.push(id);
      }
    }
    const [nx, ny, nz] = faceNormal(p, o);
    const nKey = `${Math.round(nx * 1000)}|${Math.round(ny * 1000)}|${Math.round(nz * 1000)}`;
    let nId = nMap.get(nKey);
    if (nId === undefined) {
      nId = nLines.length + 1;
      nMap.set(nKey, nId);
      nLines.push(`vn ${fmt4(nx)} ${fmt4(ny)} ${fmt4(nz)}`);
    }
    const group = data.triangleGroups[t];
    if (group !== lastGroup) {
      faceLines.push(`g ${sanitizeObjName(data.groupNames[group] ?? 'part')}`);
      lastGroup = group;
    }
    const color = data.triangleColors[t];
    if (color !== lastColor) {
      faceLines.push(`usemtl color_${data.palette[color] ?? 'cccccc'}`);
      lastColor = color;
    }
    faceLines.push(`f ${ids[0]}//${nId} ${ids[1]}//${nId} ${ids[2]}//${nId}`);
  }

  const lines = [
    '# Frostform OBJ export',
    `# ${sanitizeObjName(title)}`,
    `# Units: millimeters | Z-up | base on Z = 0 | longest side ${data.longestMm} mm`,
    `o ${sanitizeObjName(title).replace(/\s+/g, '_')}`,
    ...vLines,
    ...nLines,
    ...faceLines,
  ];
  return new Blob([lines.join('\n') + '\n'], { type: 'model/obj' });
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    crc ^= bytes[i];
    for (let k = 0; k < 8; k++) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
  }
  return (crc ^ 0xffffffff) >>> 0;
}

interface ZipEntry {
  name: string;
  data: Uint8Array;
}

/** Minimal ZIP writer with stored (uncompressed) entries, enough for a 3MF package. */
function createStoredZip(entries: ZipEntry[]): Blob {
  const encoder = new TextEncoder();
  const now = new Date();
  const dosTime = ((now.getHours() & 31) << 11) | ((now.getMinutes() & 63) << 5) | ((now.getSeconds() >> 1) & 31);
  const dosDate = (((now.getFullYear() - 1980) & 127) << 9) | (((now.getMonth() + 1) & 15) << 5) | (now.getDate() & 31);
  const prepared = entries.map((entry) => {
    const nameBytes = encoder.encode(entry.name);
    const dataBytes = entry.data;
    return { name: nameBytes, data: dataBytes, size: dataBytes.length, crc: crc32(dataBytes), local: 0 };
  });

  let total = 22;
  for (const entry of prepared) {
    total += 30 + entry.name.length + entry.size + 46 + entry.name.length;
  }
  const out = new Uint8Array(total);
  const view = new DataView(out.buffer);
  let offset = 0;

  for (const entry of prepared) {
    entry.local = offset;
    view.setUint32(offset, 0x04034b50, true);
    view.setUint16(offset + 4, 20, true);
    view.setUint16(offset + 6, 0x0800, true);
    view.setUint16(offset + 8, 0, true);
    view.setUint16(offset + 10, dosTime, true);
    view.setUint16(offset + 12, dosDate, true);
    view.setUint32(offset + 14, entry.crc, true);
    view.setUint32(offset + 18, entry.size, true);
    view.setUint32(offset + 22, entry.size, true);
    view.setUint16(offset + 26, entry.name.length, true);
    view.setUint16(offset + 28, 0, true);
    offset += 30;
    out.set(entry.name, offset);
    offset += entry.name.length;
    out.set(entry.data, offset);
    offset += entry.size;
  }

  const centralStart = offset;
  for (const entry of prepared) {
    view.setUint32(offset, 0x02014b50, true);
    view.setUint16(offset + 4, 20, true);
    view.setUint16(offset + 6, 20, true);
    view.setUint16(offset + 8, 0x0800, true);
    view.setUint16(offset + 10, 0, true);
    view.setUint16(offset + 12, dosTime, true);
    view.setUint16(offset + 14, dosDate, true);
    view.setUint32(offset + 16, entry.crc, true);
    view.setUint32(offset + 20, entry.size, true);
    view.setUint32(offset + 24, entry.size, true);
    view.setUint16(offset + 28, entry.name.length, true);
    view.setUint16(offset + 30, 0, true);
    view.setUint16(offset + 32, 0, true);
    view.setUint16(offset + 34, 0, true);
    view.setUint16(offset + 36, 0, true);
    view.setUint32(offset + 38, 0, true);
    view.setUint32(offset + 42, entry.local, true);
    offset += 46;
    out.set(entry.name, offset);
    offset += entry.name.length;
  }

  const centralSize = offset - centralStart;
  view.setUint32(offset, 0x06054b50, true);
  view.setUint16(offset + 4, 0, true);
  view.setUint16(offset + 6, 0, true);
  view.setUint16(offset + 8, prepared.length, true);
  view.setUint16(offset + 10, prepared.length, true);
  view.setUint32(offset + 12, centralSize, true);
  view.setUint32(offset + 16, centralStart, true);
  view.setUint16(offset + 20, 0, true);

  return new Blob([out], { type: 'model/3mf' });
}

export function build3MF(data: CadMeshData, title: string): Blob {
  const encoder = new TextEncoder();
  const p = data.positions;
  const vMap = new Map<string, number>();
  const vertexLines: string[] = [];
  const triangleLines: string[] = [];

  for (let t = 0; t < data.triangleCount; t++) {
    const o = t * 9;
    const ids: number[] = [];
    for (let v = 0; v < 3; v++) {
      const x = p[o + v * 3];
      const y = p[o + v * 3 + 1];
      const z = p[o + v * 3 + 2];
      const key = quantizeKey(x, y, z);
      const existing = vMap.get(key);
      if (existing !== undefined) {
        ids.push(existing);
      } else {
        const id = vertexLines.length;
        vMap.set(key, id);
        vertexLines.push(`<vertex x="${fmt3(x)}" y="${fmt3(y)}" z="${fmt3(z)}"/>`);
        ids.push(id);
      }
    }
    const color = data.triangleColors[t];
    triangleLines.push(`<triangle v1="${ids[0]}" v2="${ids[1]}" v3="${ids[2]}" pid="1" p1="${color}"/>`);
  }

  const palette = data.palette.length > 0 ? data.palette : ['cccccc'];
  const materials = palette
    .map((hex, i) => `<base name="Material ${i + 1}" displaycolor="#${hex.toUpperCase()}FF"/>`)
    .join('');

  const modelXml = '<?xml version="1.0" encoding="UTF-8"?>\n'
    + '<model unit="millimeter" xml:lang="en-US" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02">\n'
    + `  <metadata name="Title">${escapeXml(title)}</metadata>\n`
    + '  <metadata name="Application">Frostform</metadata>\n'
    + '  <resources>\n'
    + `    <basematerials id="1">${materials}</basematerials>\n`
    + `    <object id="2" type="model" name="${escapeXml(title)}" pid="1" pindex="0">\n`
    + '      <mesh>\n'
    + `        <vertices>${vertexLines.join('')}</vertices>\n`
    + `        <triangles>${triangleLines.join('')}</triangles>\n`
    + '      </mesh>\n'
    + '    </object>\n'
    + '  </resources>\n'
    + '  <build><item objectid="2"/></build>\n'
    + '</model>\n';

  const contentTypes = '<?xml version="1.0" encoding="UTF-8"?>\n'
    + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">\n'
    + '  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>\n'
    + '  <Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/>\n'
    + '</Types>\n';

  const rels = '<?xml version="1.0" encoding="UTF-8"?>\n'
    + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">\n'
    + '  <Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/>\n'
    + '</Relationships>\n';

  return createStoredZip([
    { name: '[Content_Types].xml', data: encoder.encode(contentTypes) },
    { name: '_rels/.rels', data: encoder.encode(rels) },
    { name: '3D/3dmodel.model', data: encoder.encode(modelXml) },
  ]);
}
