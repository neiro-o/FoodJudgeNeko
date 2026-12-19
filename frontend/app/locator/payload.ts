import 'server-only';

export interface LocatorSecretPayload {
  openButtonLabel: string;
  targetUrlBase: string;
  schemePrefix: string;
  notes: string[];
}

// Multi-layer encrypted payload (Layer 1: bit-rotation + affine shift;
// Layer 2: keyed Fisher-Yates transposition; Layer 3: RC4-drop512 + feedback chaining).
const ENCRYPTED_LOCATOR_PAYLOAD =
  'ZgqRaJebeJ/Cv7vkKdMEoQwqXFdnEiOSX2G6Xb5buqvzmbzrup4c907gr16hfsvenkKCe51yKUVCtlzr8Fo9Lv1vw8OEQBXzR1lgVYqV8YxHyYm+U0CqTZ1njddjWIV/FxwQbwBwAtqLXxghXCQtJlc83uilNqwuN8q5D+AhqWSgg01N97IN2EyLFrNlGXg5gl+PzEu9huspMNXcfGZvPi3/igv9VYKxHJDSU3mtrzSARmqjYaIaqAQE/Yv9J5TXy6d9Z4RjrPtr2pKLZ8rUrUZMwy++SczND7yUn3JOEx0meVO6lSS5YUnRGeh6+t+Ee2tQB+dfbEzd6ouzUMCjjEJvNP3tiAVZmJo61SaCPoio/0BDC8u96d3TfXOsJ2a9MiqZp1YDjLgKGl0KpSA49pPVRyy6l/NVNRs7LXLbO8zK5lYKOgEXOtFs1OqiRFBpEMf6BKSp3KN+gg==';

function toBytes(str: string): number[] {
  return Array.from(new TextEncoder().encode(str));
}

function fromBytes(bytes: number[]): string {
  return new TextDecoder().decode(new Uint8Array(bytes));
}

function fnvSeeds(key: string): [number, number] {
  const kb = toBytes(key);
  let h1 = 0x811c9dc5 >>> 0;
  let h2 = 0x811c9dc5 >>> 0;
  for (let i = 0; i < kb.length; i++) {
    h1 ^= kb[i];
    h1 = Math.imul(h1, 0x01000193) >>> 0;
    h2 ^= kb[kb.length - 1 - i] ^ (i * 0x9e3779b9);
    h2 = Math.imul(h2, 0x01000193) >>> 0;
  }
  return [h1 || 1, h2 || 2];
}

function xorshift32(seed: number): () => number {
  let x = seed >>> 0 || 1;
  return () => {
    x ^= (x << 13) >>> 0;
    x ^= x >>> 17;
    x ^= (x << 5) >>> 0;
    return x >>> 0;
  };
}

function decryptLayer1(bytes: number[], key: string): number[] {
  const kb = toBytes(key);
  return bytes.map((b, i) => {
    const k = kb[i % kb.length];
    const shift = (k % 7) + 1;
    const unadded = (b - k - ((i * 31) % 256) + 512) & 0xff;
    return ((unadded >>> shift) | (unadded << (8 - shift))) & 0xff;
  });
}

function buildPermutation(len: number, key: string): number[] {
  const [s1, s2] = fnvSeeds(key);
  const rand = xorshift32(s1 ^ s2);
  const idx = Array.from({ length: len }, (_, i) => i);
  for (let i = len - 1; i > 0; i--) {
    const j = rand() % (i + 1);
    const tmp = idx[i];
    idx[i] = idx[j];
    idx[j] = tmp;
  }
  return idx;
}

function decryptLayer2(bytes: number[], key: string): number[] {
  const perm = buildPermutation(bytes.length, key);
  const out = new Array<number>(bytes.length);
  for (let i = 0; i < perm.length; i++) {
    out[perm[i]] = bytes[i];
  }
  return out;
}

function rc4Stream(keyBytes: number[], drop: number): () => number {
  const S = Array.from({ length: 256 }, (_, i) => i);
  let j = 0;
  for (let i = 0; i < 256; i++) {
    j = (j + S[i] + keyBytes[i % keyBytes.length]) & 0xff;
    [S[i], S[j]] = [S[j], S[i]];
  }
  let i = 0;
  j = 0;
  const next = () => {
    i = (i + 1) & 0xff;
    j = (j + S[i]) & 0xff;
    [S[i], S[j]] = [S[j], S[i]];
    return S[(S[i] + S[j]) & 0xff];
  };
  for (let d = 0; d < drop; d++) next();
  return next;
}

function decryptLayer3(bytes: number[], key: string): number[] {
  const kb = toBytes(key);
  const next = rc4Stream(kb, 512);
  let prev = 0xa5;
  return bytes.map((c) => {
    const b = (c ^ next() ^ prev) & 0xff;
    prev = c;
    return b;
  });
}

export function decryptLocatorPayload(): LocatorSecretPayload | null {
  // Read legacy NEXT_PUBLIC names dynamically on the server, after the image is built.
  const env = process.env;
  const k1 = env.NEXT_PUBLIC_LOCATOR_KEY_1;
  const k2 = env.NEXT_PUBLIC_LOCATOR_KEY_2;
  const k3 = env.NEXT_PUBLIC_LOCATOR_KEY_3;
  if (!k1 || !k2 || !k3) return null;
  try {
    const cipherBytes = Array.from(Buffer.from(ENCRYPTED_LOCATOR_PAYLOAD, 'base64'));
    const afterL3 = decryptLayer3(cipherBytes, k3);
    const afterL2 = decryptLayer2(afterL3, k2);
    const plainBytes = decryptLayer1(afterL2, k1);
    const parsed = JSON.parse(fromBytes(plainBytes)) as LocatorSecretPayload;
    if (
      typeof parsed?.openButtonLabel === 'string' && parsed.openButtonLabel &&
      typeof parsed.targetUrlBase === 'string' && parsed.targetUrlBase &&
      typeof parsed.schemePrefix === 'string' && parsed.schemePrefix &&
      Array.isArray(parsed.notes) && parsed.notes.length && parsed.notes.every(note => typeof note === 'string')
    ) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}
