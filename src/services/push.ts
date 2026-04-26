interface PushSubscription {
  endpoint: string;
  keys: {
    p256dh: string;
    auth: string;
  };
}

// --- RFC 8291 + RFC 8188 payload encryption ---

function base64urlToBytes(base64url: string): Uint8Array {
  const base64 = base64url.replace(/-/g, '+').replace(/_/g, '/');
  const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function bytesToBase64url(bytes: Uint8Array): string {
  let binary = '';
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');
}

function concat(...arrays: Uint8Array[]): Uint8Array {
  const total = arrays.reduce((s, a) => s + a.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const arr of arrays) {
    out.set(arr, offset);
    offset += arr.length;
  }
  return out;
}

async function hkdfDerive(
  ikm: Uint8Array,
  salt: Uint8Array,
  info: Uint8Array,
  length: number
): Promise<Uint8Array> {
  const baseKey = await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'HKDF', hash: 'SHA-256', salt, info },
    baseKey,
    length * 8
  );
  return new Uint8Array(bits);
}

async function encryptPayload(
  keys: PushSubscription['keys'],
  plaintext: string
): Promise<ArrayBuffer> {
  const subscriberPublicBytes = base64urlToBytes(keys.p256dh);
  const authSecret = base64urlToBytes(keys.auth);

  const subscriberPublicKey = await crypto.subtle.importKey(
    'raw',
    subscriberPublicBytes,
    { name: 'ECDH', namedCurve: 'P-256' },
    true,
    []
  );

  const serverKeyPair = await crypto.subtle.generateKey(
    { name: 'ECDH', namedCurve: 'P-256' },
    true,
    ['deriveBits']
  );

  const serverPublicRaw = new Uint8Array(
    await crypto.subtle.exportKey('raw', serverKeyPair.publicKey)
  );

  const sharedSecret = new Uint8Array(
    await crypto.subtle.deriveBits(
      { name: 'ECDH', public: subscriberPublicKey },
      serverKeyPair.privateKey,
      256
    )
  );

  // RFC 8291: IKM = HKDF(salt=auth, ikm=shared_secret, info="WebPush: info\0" || ua_pub || as_pub, L=32)
  const ikm = await hkdfDerive(
    sharedSecret,
    authSecret,
    concat(new TextEncoder().encode('WebPush: info\0'), subscriberPublicBytes, serverPublicRaw),
    32
  );

  // RFC 8188: random 16-byte content salt → derive CEK + nonce
  const contentSalt = crypto.getRandomValues(new Uint8Array(16));
  const cek = await hkdfDerive(
    ikm,
    contentSalt,
    new TextEncoder().encode('Content-Encoding: aes128gcm\0'),
    16
  );
  const nonce = await hkdfDerive(
    ikm,
    contentSalt,
    new TextEncoder().encode('Content-Encoding: nonce\0'),
    12
  );

  // AES-128-GCM: encrypt plaintext || 0x02 (last-record delimiter)
  const plaintextBytes = new TextEncoder().encode(plaintext);
  const padded = new Uint8Array(plaintextBytes.length + 1);
  padded.set(plaintextBytes);
  padded[plaintextBytes.length] = 2;

  const cekKey = await crypto.subtle.importKey('raw', cek, { name: 'AES-GCM' }, false, ['encrypt']);
  const ciphertext = new Uint8Array(
    await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, cekKey, padded)
  );

  // RFC 8188 binary header: salt(16) || rs(4 BE) || idlen(1) || keyid(65) || ciphertext
  const header = new Uint8Array(16 + 4 + 1 + serverPublicRaw.length);
  header.set(contentSalt, 0);
  new DataView(header.buffer).setUint32(16, 4096, false);
  header[20] = serverPublicRaw.length;
  header.set(serverPublicRaw, 21);

  const result = new Uint8Array(header.length + ciphertext.length);
  result.set(header);
  result.set(ciphertext, header.length);
  return result.buffer;
}

// Wrap a raw 32-byte P-256 private key scalar into a PKCS8 DER envelope
// so that crypto.subtle.importKey('pkcs8', ...) accepts it.
// Standard VAPID key generation tools (e.g. web-push generate-vapid-keys)
// output raw base64url keys, not PKCS8.
function wrapP256RawKeyInPkcs8(rawKey: Uint8Array): ArrayBuffer {
  // DER structure: SEQUENCE { version, AlgorithmIdentifier, ECPrivateKey }
  const header = new Uint8Array([
    0x30, 0x41,                                           // SEQUENCE (65 bytes)
    0x02, 0x01, 0x00,                                     // INTEGER version=0
    0x30, 0x13,                                           // SEQUENCE AlgorithmIdentifier
      0x06, 0x07, 0x2a, 0x86, 0x48, 0xce, 0x3d, 0x02, 0x01, // OID ecPublicKey
      0x06, 0x08, 0x2a, 0x86, 0x48, 0xce, 0x3d, 0x03, 0x01, 0x07, // OID P-256
    0x04, 0x27,                                           // OCTET STRING (39 bytes)
      0x30, 0x25,                                         // SEQUENCE ECPrivateKey
        0x02, 0x01, 0x01,                                 // INTEGER version=1
        0x04, 0x20,                                       // OCTET STRING (32 bytes)
  ]);
  const pkcs8 = new Uint8Array(header.length + rawKey.length);
  pkcs8.set(header);
  pkcs8.set(rawKey, header.length);
  return pkcs8.buffer;
}

// --- VAPID JWT + send ---

export async function sendPushNotification(
  subscription: PushSubscription,
  payload: { title: string; body: string; url?: string },
  vapidPublicKey: string,
  vapidPrivateKey: string,
  contactEmail: string
): Promise<boolean> {
  try {
    const audience = new URL(subscription.endpoint).origin;

    const header = btoa(JSON.stringify({ typ: 'JWT', alg: 'ES256' }))
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=/g, '');

    const now = Math.floor(Date.now() / 1000);
    const claims = btoa(
      JSON.stringify({ aud: audience, exp: now + 12 * 3600, sub: `mailto:${contactEmail}` })
    )
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=/g, '');

    const signingInput = `${header}.${claims}`;

    const cryptoKey = await crypto.subtle.importKey(
      'pkcs8',
      wrapP256RawKeyInPkcs8(base64urlToBytes(vapidPrivateKey)),
      { name: 'ECDSA', namedCurve: 'P-256' },
      false,
      ['sign']
    );

    const signature = await crypto.subtle.sign(
      { name: 'ECDSA', hash: 'SHA-256' },
      cryptoKey,
      new TextEncoder().encode(signingInput)
    );

    const jwt = `${signingInput}.${bytesToBase64url(new Uint8Array(signature))}`;

    const encryptedBody = await encryptPayload(subscription.keys, JSON.stringify(payload));

    const response = await fetch(subscription.endpoint, {
      method: 'POST',
      headers: {
        Authorization: `vapid t=${jwt}, k=${vapidPublicKey}`,
        'Content-Encoding': 'aes128gcm',
        'Content-Type': 'application/octet-stream',
        TTL: '86400',
      },
      body: encryptedBody,
    });

    return response.ok;
  } catch (e) {
    console.error('Push notification failed:', e);
    return false;
  }
}
