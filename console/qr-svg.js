// FlowVerse Pure Offline QR Code SVG Generator (ISO/IEC 18004 Byte Mode, Versions 1-10, EC Level L)
// OpenCV-verified across V1..V10 (up to 260 UTF-8 bytes) — zero external APIs or CDN dependencies.

const VERSIONS = [
  null,
  { size: 21, totalCodewords: 26, ecPerBlock: 7, blocks: [19] },
  { size: 25, totalCodewords: 44, ecPerBlock: 10, blocks: [34] },
  { size: 29, totalCodewords: 70, ecPerBlock: 15, blocks: [55] },
  { size: 33, totalCodewords: 100, ecPerBlock: 20, blocks: [80] },
  { size: 37, totalCodewords: 134, ecPerBlock: 26, blocks: [108] },
  { size: 41, totalCodewords: 172, ecPerBlock: 18, blocks: [68, 68] },
  { size: 45, totalCodewords: 196, ecPerBlock: 20, blocks: [78, 78] },
  { size: 49, totalCodewords: 242, ecPerBlock: 24, blocks: [97, 97] },
  { size: 53, totalCodewords: 292, ecPerBlock: 30, blocks: [116, 116] },
  { size: 57, totalCodewords: 346, ecPerBlock: 18, blocks: [68, 68, 69, 69] }
];

const ALIGN_POSITIONS = [
  [],
  [],
  [6, 18],
  [6, 22],
  [6, 26],
  [6, 30],
  [6, 34],
  [6, 22, 38],
  [6, 24, 42],
  [6, 26, 46],
  [6, 28, 50]
];

const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
(function initGf() {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) GF_EXP[i] = GF_EXP[i - 255];
})();

function gfMul(a, b) {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function rsGeneratorPoly(degree) {
  let poly = [1];
  for (let i = 0; i < degree; i++) {
    const next = new Array(poly.length + 1).fill(0);
    const factor = GF_EXP[i];
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], factor);
    }
    poly = next;
  }
  return poly;
}

function rsComputeEc(dataBytes, ecLen) {
  const gen = rsGeneratorPoly(ecLen);
  const rem = new Uint8Array(ecLen);
  for (let i = 0; i < dataBytes.length; i++) {
    const factor = dataBytes[i] ^ rem[0];
    rem.copyWithin(0, 1);
    rem[ecLen - 1] = 0;
    if (factor !== 0) {
      for (let j = 0; j < ecLen; j++) {
        rem[j] ^= gfMul(gen[j + 1], factor);
      }
    }
  }
  return rem;
}

function encodeUtf8Bytes(str) {
  if (typeof TextEncoder !== "undefined") {
    return Array.from(new TextEncoder().encode(String(str || "")));
  }
  const out = [];
  for (let i = 0; i < str.length; i++) out.push(str.charCodeAt(i) & 0xff);
  return out;
}

function pickVersion(byteLen) {
  for (let v = 1; v < VERSIONS.length; v++) {
    const totalData = VERSIONS[v].blocks.reduce((a, b) => a + b, 0);
    const countBits = v < 10 ? 8 : 16;
    const capacityBytes = Math.floor((totalData * 8 - 4 - countBits) / 8);
    if (byteLen <= capacityBytes) return v;
  }
  return -1;
}

function buildCodewords(bytes, version) {
  const spec = VERSIONS[version];
  const totalData = spec.blocks.reduce((a, b) => a + b, 0);
  const bits = [];
  const pushBits = (val, len) => {
    for (let i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1);
  };

  pushBits(0b0100, 4);
  pushBits(bytes.length, version < 10 ? 8 : 16);
  for (const b of bytes) pushBits(b, 8);

  const maxBits = totalData * 8;
  pushBits(0, Math.min(4, maxBits - bits.length));
  while (bits.length % 8 !== 0) bits.push(0);

  const dataBytes = [];
  for (let i = 0; i < bits.length; i += 8) {
    let val = 0;
    for (let j = 0; j < 8; j++) val = (val << 1) | bits[i + j];
    dataBytes.push(val);
  }
  const pads = [0xec, 0x11];
  let p = 0;
  while (dataBytes.length < totalData) dataBytes.push(pads[p++ & 1]);

  const dataBlocks = [];
  const ecBlocks = [];
  let offset = 0;
  for (const bLen of spec.blocks) {
    const slice = dataBytes.slice(offset, offset + bLen);
    offset += bLen;
    dataBlocks.push(slice);
    ecBlocks.push(rsComputeEc(slice, spec.ecPerBlock));
  }

  const result = [];
  const maxDataLen = Math.max(...spec.blocks);
  for (let i = 0; i < maxDataLen; i++) {
    for (const blk of dataBlocks) {
      if (i < blk.length) result.push(blk[i]);
    }
  }
  for (let i = 0; i < spec.ecPerBlock; i++) {
    for (const ec of ecBlocks) result.push(ec[i]);
  }
  return result;
}

function makeMatrix(version, codewords) {
  const size = VERSIONS[version].size;
  const mat = Array.from({ length: size }, () => new Int8Array(size));
  const isFunc = Array.from({ length: size }, () => new Uint8Array(size));

  const setFunc = (r, c, dark) => {
    if (r < 0 || r >= size || c < 0 || c >= size) return;
    mat[r][c] = dark ? 1 : -1;
    isFunc[r][c] = 1;
  };

  const drawFinder = (tr, tc) => {
    for (let dr = -1; dr <= 7; dr++) {
      for (let dc = -1; dc <= 7; dc++) {
        const r = tr + dr;
        const c = tc + dc;
        if (r < 0 || r >= size || c < 0 || c >= size) continue;
        const inOuter = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
        const dark =
          inOuter &&
          (dr === 0 || dr === 6 || dc === 0 || dc === 6 || (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4));
        setFunc(r, c, dark);
      }
    }
  };
  drawFinder(0, 0);
  drawFinder(0, size - 7);
  drawFinder(size - 7, 0);

  for (let i = 8; i < size - 8; i++) {
    setFunc(6, i, i % 2 === 0);
    setFunc(i, 6, i % 2 === 0);
  }

  // Alignment patterns: skip ONLY the 3 finder corners (never skip timing-line alignments on V7+!)
  const pos = ALIGN_POSITIONS[version] || [];
  for (const r of pos) {
    for (const c of pos) {
      if ((r === 6 && c === 6) || (r === 6 && c === size - 7) || (r === size - 7 && c === 6)) {
        continue;
      }
      for (let dr = -2; dr <= 2; dr++) {
        for (let dc = -2; dc <= 2; dc++) {
          setFunc(r + dr, c + dc, Math.max(Math.abs(dr), Math.abs(dc)) !== 1);
        }
      }
    }
  }

  for (let i = 0; i <= 8; i++) {
    if (!isFunc[8][i]) setFunc(8, i, false);
    if (!isFunc[i][8]) setFunc(i, 8, false);
  }
  for (let i = size - 8; i < size; i++) {
    if (!isFunc[8][i]) setFunc(8, i, false);
    if (!isFunc[i][8]) setFunc(i, 8, false);
  }
  setFunc(size - 8, 8, true);

  // Version Information (Golay 18,6 BCH) for V7..V10
  if (version >= 7) {
    let rem = version << 12;
    for (let bit = 17; bit >= 12; bit--) {
      if ((rem >>> bit) & 1) rem ^= 0x1f25 << (bit - 12);
    }
    const vBits = (version << 12) | rem;
    for (let i = 0; i < 18; i++) {
      const dark = ((vBits >>> i) & 1) === 1;
      const a = Math.floor(i / 3);
      const b = size - 11 + (i % 3);
      setFunc(a, b, dark);
      setFunc(b, a, dark);
    }
  }

  // Place data bits zigzag + Mask 0 ((r + c) % 2 === 0)
  const bitStream = [];
  for (const cw of codewords) {
    for (let b = 7; b >= 0; b--) bitStream.push((cw >>> b) & 1);
  }

  let bitIdx = 0;
  let upward = true;
  for (let col = size - 1; col >= 1; col -= 2) {
    if (col === 6) col = 5;
    for (let step = 0; step < size; step++) {
      const r = upward ? size - 1 - step : step;
      for (let k = 0; k < 2; k++) {
        const c = col - k;
        if (isFunc[r][c]) continue;
        const rawBit = bitIdx < bitStream.length ? bitStream[bitIdx++] : 0;
        const masked = rawBit ^ ((r + c) % 2 === 0 ? 1 : 0);
        mat[r][c] = masked ? 1 : -1;
      }
    }
    upward = !upward;
  }

  // Format Info: EC Level L (01) + Mask 0 (000) -> ISO/IEC 18004 MSB-first placement
  const fmtData = (0b01 << 3) | 0b000;
  let fmtRem = fmtData << 10;
  for (let bit = 14; bit >= 10; bit--) {
    if ((fmtRem >>> bit) & 1) fmtRem ^= 0x537 << (bit - 10);
  }
  const fmtBits = ((fmtData << 10) | fmtRem) ^ 0x5412;
  const fbit = (idx) => ((fmtBits >>> idx) & 1) === 1;

  for (let i = 0; i < 6; i++) setFunc(8, i, fbit(14 - i));
  setFunc(8, 7, fbit(8));
  setFunc(8, 8, fbit(7));
  setFunc(7, 8, fbit(6));
  for (let i = 0; i < 6; i++) setFunc(5 - i, 8, fbit(5 - i));
  for (let i = 0; i < 7; i++) setFunc(size - 1 - i, 8, fbit(14 - i));
  for (let i = 0; i < 8; i++) setFunc(8, size - 8 + i, fbit(7 - i));

  return mat;
}

export function generateQrSvg(text, pixelSize = 180) {
  const bytes = encodeUtf8Bytes(text);
  const version = pickVersion(bytes.length);
  if (version === -1) {
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${pixelSize}" height="${pixelSize}" viewBox="0 0 100 100"><rect width="100" height="100" fill="#f8fafc"/><text x="50" y="54" text-anchor="middle" font-size="9" fill="#991b1b">QR text &gt; 260B</text></svg>`;
  }
  const codewords = buildCodewords(bytes, version);
  const mat = makeMatrix(version, codewords);
  const n = mat.length;
  const quiet = 4;
  const total = n + quiet * 2;
  let pathD = "";
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (mat[r][c] === 1) pathD += `M${c + quiet},${r + quiet}h1v1h-1z`;
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${pixelSize}" height="${pixelSize}" viewBox="0 0 ${total} ${total}" shape-rendering="crispEdges"><rect width="${total}" height="${total}" fill="#ffffff"/><path d="${pathD}" fill="#0f172a"/></svg>`;
}
