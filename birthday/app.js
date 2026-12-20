(() => {
  'use strict';

  // --- Web Crypto AES-256-GCM + PBKDF2-SHA256 Bundle Decryptor ---
  function b64ToBytes(b64) {
    const bin = atob(b64);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  async function deriveAesKey(password, saltBytes, iterations) {
    const enc = new TextEncoder();
    const baseKey = await crypto.subtle.importKey(
      'raw',
      enc.encode(password),
      'PBKDF2',
      false,
      ['deriveKey']
    );
    return crypto.subtle.deriveKey(
      {
        name: 'PBKDF2',
        salt: saltBytes,
        iterations,
        hash: 'SHA-256',
      },
      baseKey,
      { name: 'AES-GCM', length: 256 },
      false,
      ['decrypt']
    );
  }

  async function unlockBundle(password, onStatus) {
    if (!window.crypto || !window.crypto.subtle) {
      throw new Error('NO_WEBCRYPTO');
    }
    const manifestResp = await fetch('data/manifest.json', { cache: 'no-cache' });
    if (!manifestResp.ok) throw new Error('MANIFEST_LOAD_FAILED');
    const manifest = await manifestResp.json();
    const iterations = manifest.iterations || 600000;
    const dec = new TextDecoder();

    // Test password against each bundle's lightweight AES-GCM probe in parallel
    const probeResults = await Promise.all(
      manifest.entries.map(async (entry) => {
        try {
          const salt = b64ToBytes(entry.salt);
          const key = await deriveAesKey(password, salt, iterations);
          const probePlain = await crypto.subtle.decrypt(
            { name: 'AES-GCM', iv: b64ToBytes(entry.probeIv) },
            key,
            b64ToBytes(entry.probeCt)
          );
          if (dec.decode(probePlain) === 'INVITE_OK_V1') {
            return { entry, key };
          }
        } catch (_) {
          // Wrong password for this entry — expected
        }
        return null;
      })
    );

    const match = probeResults.find(Boolean);
    if (!match) return null;

    if (onStatus) onStatus('Pobieram i odszyfrowuję zaproszenie…');
    const encResp = await fetch(match.entry.file);
    if (!encResp.ok) throw new Error('BUNDLE_LOAD_FAILED');
    const encBuf = await encResp.arrayBuffer();

    const plainBuf = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: b64ToBytes(match.entry.dataIv) },
      match.key,
      encBuf
    );

    const view = new DataView(plainBuf);
    const headerLen = view.getUint32(0, true);
    const headerBytes = new Uint8Array(plainBuf, 4, headerLen);
    const header = JSON.parse(dec.decode(headerBytes));
    const payloadStart = 4 + headerLen;

    const blobs = {};
    for (const [key, meta] of Object.entries(header.files)) {
      const slice = new Uint8Array(plainBuf, payloadStart + meta.offset, meta.length);
      blobs[key] = new Blob([slice], { type: meta.mime });
    }

    return { config: header, blobs };
  }

  // --- Minimal 4x4 Matrix Math ---
  const M4 = {
    identity() {
      const m = new Float32Array(16);
      m[0] = m[5] = m[10] = m[15] = 1;
      return m;
    },
    multiply(a, b) {
      const out = new Float32Array(16);
      for (let c = 0; c < 4; c++) {
        const b0 = b[c * 4], b1 = b[c * 4 + 1], b2 = b[c * 4 + 2], b3 = b[c * 4 + 3];
        out[c * 4]     = a[0] * b0 + a[4] * b1 + a[8]  * b2 + a[12] * b3;
        out[c * 4 + 1] = a[1] * b0 + a[5] * b1 + a[9]  * b2 + a[13] * b3;
        out[c * 4 + 2] = a[2] * b0 + a[6] * b1 + a[10] * b2 + a[14] * b3;
        out[c * 4 + 3] = a[3] * b0 + a[7] * b1 + a[11] * b2 + a[15] * b3;
      }
      return out;
    },
    translate(m, x, y, z) {
      const t = M4.identity();
      t[12] = x; t[13] = y; t[14] = z;
      return M4.multiply(m, t);
    },
    scale(m, x, y, z) {
      const s = M4.identity();
      s[0] = x; s[5] = y; s[10] = z;
      return M4.multiply(m, s);
    },
    rotateX(m, rad) {
      const r = M4.identity();
      const c = Math.cos(rad), s = Math.sin(rad);
      r[5] = c; r[6] = s; r[9] = -s; r[10] = c;
      return M4.multiply(m, r);
    },
    rotateY(m, rad) {
      const r = M4.identity();
      const c = Math.cos(rad), s = Math.sin(rad);
      r[0] = c; r[2] = -s; r[8] = s; r[10] = c;
      return M4.multiply(m, r);
    },
    rotateZ(m, rad) {
      const r = M4.identity();
      const c = Math.cos(rad), s = Math.sin(rad);
      r[0] = c; r[1] = s; r[4] = -s; r[5] = c;
      return M4.multiply(m, r);
    },
    perspective(fovRad, aspect, near, far) {
      const f = 1.0 / Math.tan(fovRad * 0.5);
      const nf = 1.0 / (near - far);
      const out = new Float32Array(16);
      out[0] = f / aspect;
      out[5] = f;
      out[10] = (far + near) * nf;
      out[11] = -1;
      out[14] = 2 * far * near * nf;
      return out;
    },
    lookAt(eye, target, up) {
      let zx = eye[0] - target[0], zy = eye[1] - target[1], zz = eye[2] - target[2];
      const zLen = Math.hypot(zx, zy, zz) || 1;
      zx /= zLen; zy /= zLen; zz /= zLen;

      let xx = up[1] * zz - up[2] * zy;
      let xy = up[2] * zx - up[0] * zz;
      let xz = up[0] * zy - up[1] * zx;
      const xLen = Math.hypot(xx, xy, xz) || 1;
      xx /= xLen; xy /= xLen; xz /= xLen;

      const yx = zy * xz - zz * xy;
      const yy = zz * xx - zx * xz;
      const yz = zx * xy - zy * xx;

      const out = new Float32Array(16);
      out[0] = xx; out[4] = xy; out[8]  = xz; out[12] = -(xx * eye[0] + xy * eye[1] + xz * eye[2]);
      out[1] = yx; out[5] = yy; out[9]  = yz; out[13] = -(yx * eye[0] + yy * eye[1] + yz * eye[2]);
      out[2] = zx; out[6] = zy; out[10] = zz; out[14] = -(zx * eye[0] + zy * eye[1] + zz * eye[2]);
      out[3] = 0;  out[7] = 0;  out[11] = 0;  out[15] = 1;
      return out;
    },
    normalMat3(m) {
      const a00 = m[0], a01 = m[1], a02 = m[2];
      const a10 = m[4], a11 = m[5], a12 = m[6];
      const a20 = m[8], a21 = m[9], a22 = m[10];
      const b01 = a22 * a11 - a12 * a21;
      const b11 = -a22 * a10 + a12 * a20;
      const b21 = a21 * a10 - a11 * a20;
      let det = a00 * b01 + a01 * b11 + a02 * b21;
      if (Math.abs(det) < 1e-8) det = 1;
      const id = 1.0 / det;
      return new Float32Array([
        b01 * id, b11 * id, b21 * id,
        (-a22 * a01 + a02 * a21) * id, (a22 * a00 - a02 * a20) * id, (-a21 * a00 + a01 * a20) * id,
        (a12 * a01 - a02 * a11) * id, (-a12 * a00 + a02 * a10) * id, (a11 * a00 - a01 * a10) * id,
      ]);
    },
  };

  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  function smoothstep(e0, e1, x) {
    const t = clamp((x - e0) / (e1 - e0), 0, 1);
    return t * t * (3 - 2 * t);
  }
  function lerp(a, b, t) { return a + (b - a) * t; }

  // --- Shaders ---
  const VERT_SRC = `#version 300 es
    precision highp float;
    layout(location = 0) in vec3 aPos;
    layout(location = 1) in vec3 aNormal;
    layout(location = 2) in vec2 aUV;
    layout(location = 3) in vec3 aTangent;

    uniform mat4 uModel;
    uniform mat4 uViewProj;
    uniform mat3 uNormalMat;

    out vec3 vWorldPos;
    out vec3 vNormal;
    out vec3 vTangent;
    out vec2 vUV;

    void main() {
      vec4 wp = uModel * vec4(aPos, 1.0);
      vWorldPos = wp.xyz;
      vNormal = normalize(uNormalMat * aNormal);
      vTangent = normalize(uNormalMat * aTangent);
      vUV = aUV;
      gl_Position = uViewProj * wp;
    }
  `;

  const FRAG_SRC = `#version 300 es
    precision highp float;

    in vec3 vWorldPos;
    in vec3 vNormal;
    in vec3 vTangent;
    in vec2 vUV;

    uniform sampler2D uAlbedo;
    uniform sampler2D uNormalMap;
    uniform int uUseTexture;
    uniform int uUseNormalMap;
    uniform vec3 uSolidColor;
    uniform float uOpacity;
    uniform float uAlphaCutoff;
    uniform float uNormalStrength;
    uniform float uCreaseAO;
    uniform float uFlapShadow;
    uniform float uPaperSheen;
    uniform vec3 uCamPos;

    out vec4 fragColor;

    void main() {
      vec4 tex = uUseTexture == 1 ? texture(uAlbedo, vUV) : vec4(uSolidColor, 1.0);
      float alpha = tex.a * uOpacity;
      if (alpha < uAlphaCutoff) discard;

      vec3 baseCol = tex.rgb;

      vec3 N = normalize(vNormal);
      if (uUseNormalMap == 1) {
        vec3 T = normalize(vTangent - N * dot(vTangent, N));
        vec3 B = cross(N, T);
        vec3 nm = texture(uNormalMap, vUV).rgb * 2.0 - 1.0;
        nm.xy *= uNormalStrength;
        N = normalize(T * nm.x + B * nm.y + N * nm.z);
      }

      vec3 V = normalize(uCamPos - vWorldPos);
      if (dot(N, V) < 0.0) N = -N;

      vec3 L1 = normalize(vec3(-0.55, 0.65, 0.65));
      vec3 L2 = normalize(vec3(0.55, 0.42, -0.74));
      vec3 L3 = normalize(vec3(0.0, -0.85, 0.25));

      float ndl1 = max(dot(N, L1), 0.0);
      float ndl2 = max(dot(N, L2), 0.0);
      float ndl3 = max(dot(N, L3), 0.0);

      float wrap1 = clamp((dot(N, L1) + 0.35) / 1.35, 0.0, 1.0);
      float wrap2 = clamp((dot(N, L2) + 0.35) / 1.35, 0.0, 1.0);

      vec3 ambient = vec3(0.71, 0.705, 0.70);
      vec3 key1 = vec3(0.33, 0.325, 0.318) * (0.42 * wrap1 + 0.58 * ndl1);
      vec3 key2 = vec3(0.32, 0.32, 0.326) * (0.42 * wrap2 + 0.58 * ndl2);
      vec3 bounce = vec3(0.055, 0.052, 0.048) * ndl3;

      vec3 H1 = normalize(L1 + V);
      vec3 H2 = normalize(L2 + V);
      float spec1 = pow(max(dot(N, H1), 0.0), 22.0) * 0.028 * uPaperSheen;
      float spec2 = pow(max(dot(N, H2), 0.0), 22.0) * 0.024 * uPaperSheen;
      float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.4) * 0.024 * uPaperSheen;

      vec3 lit = baseCol * (ambient + key1 + key2 + bounce) + vec3(1.0, 0.99, 0.97) * (spec1 + spec2 + fresnel);

      if (uCreaseAO > 0.001) {
        float distFromSpine = abs(vUV.x - 0.5);
        float crease = exp(-distFromSpine * 24.0);
        lit *= (1.0 - uCreaseAO * 0.18 * crease);
      }

      if (uFlapShadow > 0.001) {
        float topBand = smoothstep(0.45, 0.98, vUV.y);
        lit *= (1.0 - uFlapShadow * 0.06 * topBand);
      }

      lit = clamp(lit, 0.0, 1.0);
      fragColor = vec4(lit, alpha);
    }
  `;

  const SHADOW_VERT = `#version 300 es
    precision highp float;
    layout(location = 0) in vec3 aPos;
    layout(location = 2) in vec2 aUV;
    uniform mat4 uModel;
    uniform mat4 uViewProj;
    out vec2 vUV;
    void main() {
      vUV = aUV;
      gl_Position = uViewProj * uModel * vec4(aPos, 1.0);
    }
  `;

  const SHADOW_FRAG = `#version 300 es
    precision highp float;
    in vec2 vUV;
    uniform float uShadowAlpha;
    uniform vec3 uShadowColor;
    out vec4 fragColor;
    void main() {
      vec2 p = (vUV - 0.5) * 2.0;
      float d = dot(p, p);
      float a = exp(-d * 3.1) * (1.0 - smoothstep(0.55, 1.0, d));
      fragColor = vec4(uShadowColor, a * uShadowAlpha);
    }
  `;

  function createQuadData(x0, x1, y0, y1, z, normalZ, u0, u1, v0, v1) {
    const nz = normalZ;
    const tx = (u1 > u0) ? 1 : -1;
    const verts = normalZ > 0
      ? [
          x0, y0, z,  0, 0, nz,  u0, v0,  tx, 0, 0,
          x1, y0, z,  0, 0, nz,  u1, v0,  tx, 0, 0,
          x1, y1, z,  0, 0, nz,  u1, v1,  tx, 0, 0,
          x0, y0, z,  0, 0, nz,  u0, v0,  tx, 0, 0,
          x1, y1, z,  0, 0, nz,  u1, v1,  tx, 0, 0,
          x0, y1, z,  0, 0, nz,  u0, v1,  tx, 0, 0,
        ]
      : [
          x0, y0, z,  0, 0, nz,  u0, v0,  tx, 0, 0,
          x1, y1, z,  0, 0, nz,  u1, v1,  tx, 0, 0,
          x1, y0, z,  0, 0, nz,  u1, v0,  tx, 0, 0,
          x0, y0, z,  0, 0, nz,  u0, v0,  tx, 0, 0,
          x0, y1, z,  0, 0, nz,  u0, v1,  tx, 0, 0,
          x1, y1, z,  0, 0, nz,  u1, v1,  tx, 0, 0,
        ];
    return new Float32Array(verts);
  }

  // --- Pinched-Edge Pillow Envelope Geometry ---
  const ENV_EDGE_HALF = 0.0016;
  const ENV_MAX_PUFF  = 0.031;

  function envPillowHalfZ(u, v) {
    const sx = Math.pow(Math.max(0, Math.sin(Math.PI * u)), 0.42);
    const botPinch = Math.pow(Math.max(0, Math.sin(Math.PI * Math.min(1, v * 0.72))), 0.46);
    const topTaper = 1.0 - 0.36 * Math.pow(smoothstep(0.45, 1.0, v), 1.4);
    return ENV_EDGE_HALF + ENV_MAX_PUFF * sx * botPinch * topTaper;
  }

  function buildPillowWallData(aspect, sideSign, zInset, flipU, segsU = 32, segsV = 22) {
    const Ew = aspect, Eh = 1.0;
    const halfW = Ew * 0.5, halfH = Eh * 0.5;
    const pts = [];
    const eps = 0.003;

    for (let j = 0; j <= segsV; j++) {
      const v = j / segsV;
      const y = -halfH + v * Eh;
      const row = [];
      for (let i = 0; i <= segsU; i++) {
        const u = i / segsU;
        const x = -halfW + u * Ew;
        const hz = Math.max(0.0004, envPillowHalfZ(u, v) - zInset);
        const z = sideSign * hz;

        const u0 = Math.max(0, u - eps), u1 = Math.min(1, u + eps);
        const v0 = Math.max(0, v - eps), v1 = Math.min(1, v + eps);
        const dzdx = sideSign * (envPillowHalfZ(u1, v) - envPillowHalfZ(u0, v)) / ((u1 - u0) * Ew);
        const dzdy = sideSign * (envPillowHalfZ(u, v1) - envPillowHalfZ(u, v0)) / ((v1 - v0) * Eh);
        let nx = -dzdx * sideSign, ny = -dzdy * sideSign, nz = sideSign;
        const nLen = Math.hypot(nx, ny, nz) || 1;
        nx /= nLen; ny /= nLen; nz /= nLen;

        const texU = flipU ? (1.0 - u) : u;
        row.push({ x, y, z, nx, ny, nz, u: texU, v });
      }
      pts.push(row);
    }

    const out = [];
    const tx = flipU ? -1 : 1;
    function pushV(p, normalFlip) {
      out.push(p.x, p.y, p.z, p.nx * normalFlip, p.ny * normalFlip, p.nz * normalFlip, p.u, p.v, tx, 0, 0);
    }

    const nFlip = zInset > 0 ? -1 : 1;
    const frontFacing = (sideSign * nFlip) > 0;

    for (let j = 0; j < segsV; j++) {
      for (let i = 0; i < segsU; i++) {
        const a = pts[j][i], b = pts[j][i + 1], c = pts[j + 1][i + 1], d = pts[j + 1][i];
        if (frontFacing) {
          pushV(a, nFlip); pushV(b, nFlip); pushV(c, nFlip);
          pushV(a, nFlip); pushV(c, nFlip); pushV(d, nFlip);
        } else {
          pushV(a, nFlip); pushV(c, nFlip); pushV(b, nFlip);
          pushV(a, nFlip); pushV(d, nFlip); pushV(c, nFlip);
        }
      }
    }
    return new Float32Array(out);
  }

  function buildPinchedSeamEdgesData(aspect) {
    const halfW = aspect * 0.5, halfH = 0.5, z = ENV_EDGE_HALF;
    const out = [];
    function quad(a, b, c, d, n) {
      out.push(...a, ...n, 0, 0, 1, 0, 0);
      out.push(...b, ...n, 1, 0, 1, 0, 0);
      out.push(...c, ...n, 1, 1, 1, 0, 0);
      out.push(...a, ...n, 0, 0, 1, 0, 0);
      out.push(...c, ...n, 1, 1, 1, 0, 0);
      out.push(...d, ...n, 0, 1, 1, 0, 0);
    }
    quad([-halfW, -halfH, -z], [-halfW, -halfH, z], [-halfW, halfH, z], [-halfW, halfH, -z], [-1, 0, 0]);
    quad([ halfW, -halfH,  z], [ halfW, -halfH,-z], [ halfW, halfH,-z], [ halfW, halfH,  z], [ 1, 0, 0]);
    quad([-halfW, -halfH, -z], [ halfW, -halfH,-z], [ halfW,-halfH, z], [-halfW,-halfH,  z], [ 0,-1, 0]);
    return new Float32Array(out);
  }

  function buildPillowHingeAndFlapData(aspect, flapProgress, segsU = 32, segsArc = 8, segsFlapV = 14) {
    const Ew = aspect, Eh = 1.0;
    const halfW = Ew * 0.5, halfH = Eh * 0.5;
    const bendAngle = lerp(Math.PI, -0.20, clamp(flapProgress, 0, 1));
    const arcTheta = Math.max(0.005, bendAngle);
    const closedBlend = Math.pow(1.0 - clamp(flapProgress, 0, 1), 1.6);

    const arcPts = [];
    for (let j = 0; j <= segsArc; j++) {
      const a = (j / segsArc) * arcTheta;
      const sinA = Math.sin(a), cosA = Math.cos(a);
      const row = [];
      for (let i = 0; i <= segsU; i++) {
        const u = i / segsU;
        const x = -halfW + u * Ew;
        const R = envPillowHalfZ(u, 1.0);
        const y = halfH + R * sinA;
        const z = R * cosA;
        row.push({ x, y, z, nx: 0, ny: sinA, nz: cosA, u, v: j / segsArc });
      }
      arcPts.push(row);
    }

    const arcOut = [];
    for (let j = 0; j < segsArc; j++) {
      for (let i = 0; i < segsU; i++) {
        const a = arcPts[j][i], b = arcPts[j][i + 1], c = arcPts[j + 1][i + 1], d = arcPts[j + 1][i];
        arcOut.push(a.x, a.y, a.z, a.nx, a.ny, a.nz, a.u, a.v, 1, 0, 0);
        arcOut.push(b.x, b.y, b.z, b.nx, b.ny, b.nz, b.u, b.v, 1, 0, 0);
        arcOut.push(c.x, c.y, c.z, c.nx, c.ny, c.nz, c.u, c.v, 1, 0, 0);
        arcOut.push(a.x, a.y, a.z, a.nx, a.ny, a.nz, a.u, a.v, 1, 0, 0);
        arcOut.push(c.x, c.y, c.z, c.nx, c.ny, c.nz, c.u, c.v, 1, 0, 0);
        arcOut.push(d.x, d.y, d.z, d.nx, d.ny, d.nz, d.u, d.v, 1, 0, 0);
      }
    }

    const ty = Math.cos(bendAngle), tz = -Math.sin(bendAngle);
    const baseNy = Math.sin(bendAngle), baseNz = Math.cos(bendAngle);

    const flapGrid = [];
    for (let j = 0; j <= segsFlapV; j++) {
      const f = j / segsFlapV;
      const backV = 1.0 - f;
      const row = [];
      for (let i = 0; i <= segsU; i++) {
        const u = i / segsU;
        const x = -halfW + u * Ew;
        const R = envPillowHalfZ(u, 1.0);
        const startY = halfH + R * Math.sin(arcTheta);
        const startZ = R * Math.cos(arcTheta);
        const extraDome = Math.max(0, envPillowHalfZ(u, backV) - R) * closedBlend;
        const lift = extraDome + 0.0014 * closedBlend;
        const y = startY + f * Eh * ty + lift * baseNy;
        const z = startZ + f * Eh * tz + lift * baseNz;
        row.push({ x, y, z, texU: 1.0 - u, texV: 1.0 - f });
      }
      flapGrid.push(row);
    }

    const flapNormals = [];
    for (let j = 0; j <= segsFlapV; j++) {
      const row = [];
      for (let i = 0; i <= segsU; i++) {
        const pL = flapGrid[j][Math.max(0, i - 1)];
        const pR = flapGrid[j][Math.min(segsU, i + 1)];
        const pD = flapGrid[Math.max(0, j - 1)][i];
        const pU = flapGrid[Math.min(segsFlapV, j + 1)][i];
        const ux = pR.x - pL.x, uy = pR.y - pL.y, uz = pR.z - pL.z;
        const vx = pU.x - pD.x, vy = pU.y - pD.y, vz = pU.z - pD.z;
        let nx = uy * vz - uz * vy;
        let ny = uz * vx - ux * vz;
        let nz = ux * vy - uy * vx;
        if (ny * baseNy + nz * baseNz < 0) { nx = -nx; ny = -ny; nz = -nz; }
        const nLen = Math.hypot(nx, ny, nz) || 1;
        row.push({ nx: nx / nLen, ny: ny / nLen, nz: nz / nLen });
      }
      flapNormals.push(row);
    }

    const flapFrontOut = [], flapInsideOut = [];
    const sep = 0.0011;
    function pushFlapV(arr, p, n, offset, nSign) {
      arr.push(
        p.x + n.nx * offset, p.y + n.ny * offset, p.z + n.nz * offset,
        n.nx * nSign, n.ny * nSign, n.nz * nSign,
        p.texU, p.texV, -1, 0, 0
      );
    }

    for (let j = 0; j < segsFlapV; j++) {
      for (let i = 0; i < segsU; i++) {
        const pA = flapGrid[j][i], pB = flapGrid[j][i + 1], pC = flapGrid[j + 1][i + 1], pD = flapGrid[j + 1][i];
        const nA = flapNormals[j][i], nB = flapNormals[j][i + 1], nC = flapNormals[j + 1][i + 1], nD = flapNormals[j + 1][i];
        pushFlapV(flapFrontOut, pA, nA, +sep, +1);
        pushFlapV(flapFrontOut, pB, nB, +sep, +1);
        pushFlapV(flapFrontOut, pC, nC, +sep, +1);
        pushFlapV(flapFrontOut, pA, nA, +sep, +1);
        pushFlapV(flapFrontOut, pC, nC, +sep, +1);
        pushFlapV(flapFrontOut, pD, nD, +sep, +1);
        pushFlapV(flapInsideOut, pA, nA, -sep, -1);
        pushFlapV(flapInsideOut, pC, nC, -sep, -1);
        pushFlapV(flapInsideOut, pB, nB, -sep, -1);
        pushFlapV(flapInsideOut, pA, nA, -sep, -1);
        pushFlapV(flapInsideOut, pD, nD, -sep, -1);
        pushFlapV(flapInsideOut, pC, nC, -sep, -1);
      }
    }

    return {
      arc: new Float32Array(arcOut),
      flapFront: new Float32Array(flapFrontOut),
      flapInside: new Float32Array(flapInsideOut),
    };
  }

  // --- Continuous Single-Sheet Folding Card ---
  function buildContinuousCardData(Cw, Ch, thickness, foldAngle, spineHalfArc = 0.015) {
    const halfH = Ch * 0.5;
    const h = spineHalfArc;
    const Larc = 2 * h;
    const halfT = thickness * 0.5;

    const sVals = [];
    for (let i = 0; i < 4; i++) sVals.push(lerp(-Cw, -h, i / 4));
    for (let i = 0; i <= 18; i++) sVals.push(lerp(-h, h, i / 18));
    for (let i = 1; i <= 4; i++) sVals.push(lerp(h, Cw, i / 4));

    const phi = clamp(foldAngle, 0, Math.PI);
    const R = phi > 0.002 ? Larc / phi : 1e6;
    const xLeftSeam = phi > 0.002 ? (h - R * Math.sin(phi)) : -h;
    const zLeftSeam = phi > 0.002 ? (R * (1 - Math.cos(phi))) : 0;

    const cols = sVals.map(s => {
      let x, z, tx, tz, nx, nz;
      if (s >= h) {
        x = s; z = 0; tx = 1; tz = 0; nx = 0; nz = 1;
      } else if (s <= -h) {
        const d = (-h) - s;
        x = xLeftSeam - d * Math.cos(phi);
        z = zLeftSeam + d * Math.sin(phi);
        tx = Math.cos(phi); tz = -Math.sin(phi);
        nx = Math.sin(phi); nz = Math.cos(phi);
      } else {
        if (phi > 0.002) {
          const alpha = ((h - s) / Larc) * phi;
          x = h - R * Math.sin(alpha);
          z = R * (1 - Math.cos(alpha));
          tx = Math.cos(alpha); tz = -Math.sin(alpha);
          nx = Math.sin(alpha); nz = Math.cos(alpha);
        } else {
          x = s; z = 0; tx = 1; tz = 0; nx = 0; nz = 1;
        }
      }
      const uIn = (s + Cw) / (2 * Cw);
      const uOut = 1.0 - uIn;
      return { x, z, tx, tz, nx, nz, uIn, uOut };
    });

    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const c of cols) {
      if (c.x < minX) minX = c.x;
      if (c.x > maxX) maxX = c.x;
      if (c.z < minZ) minZ = c.z;
      if (c.z > maxZ) maxZ = c.z;
    }
    const cx = (minX + maxX) * 0.5;
    const cz = (minZ + maxZ) * 0.5;
    for (const c of cols) { c.x -= cx; c.z -= cz; }

    const insideVerts = [], outsideVerts = [], edgeVerts = [];
    function pushV(arr, x, y, z, nx, ny, nz, u, v, tx, ty, tz) {
      arr.push(x, y, z, nx, ny, nz, u, v, tx, ty, tz);
    }

    for (let i = 0; i < cols.length - 1; i++) {
      const a = cols[i], b = cols[i + 1];
      const iax = a.x + a.nx * halfT, iaz = a.z + a.nz * halfT;
      const ibx = b.x + b.nx * halfT, ibz = b.z + b.nz * halfT;
      pushV(insideVerts, iax, -halfH, iaz, a.nx, 0, a.nz, a.uIn, 0, a.tx, 0, a.tz);
      pushV(insideVerts, ibx, -halfH, ibz, b.nx, 0, b.nz, b.uIn, 0, b.tx, 0, b.tz);
      pushV(insideVerts, ibx,  halfH, ibz, b.nx, 0, b.nz, b.uIn, 1, b.tx, 0, b.tz);
      pushV(insideVerts, iax, -halfH, iaz, a.nx, 0, a.nz, a.uIn, 0, a.tx, 0, a.tz);
      pushV(insideVerts, ibx,  halfH, ibz, b.nx, 0, b.nz, b.uIn, 1, b.tx, 0, b.tz);
      pushV(insideVerts, iax,  halfH, iaz, a.nx, 0, a.nz, a.uIn, 1, a.tx, 0, a.tz);

      const oax = a.x - a.nx * halfT, oaz = a.z - a.nz * halfT;
      const obx = b.x - b.nx * halfT, obz = b.z - b.nz * halfT;
      pushV(outsideVerts, oax, -halfH, oaz, -a.nx, 0, -a.nz, a.uOut, 0, -a.tx, 0, -a.tz);
      pushV(outsideVerts, obx,  halfH, obz, -b.nx, 0, -b.nz, b.uOut, 1, -b.tx, 0, -b.tz);
      pushV(outsideVerts, obx, -halfH, obz, -b.nx, 0, -b.nz, b.uOut, 0, -b.tx, 0, -b.tz);
      pushV(outsideVerts, oax, -halfH, oaz, -a.nx, 0, -a.nz, a.uOut, 0, -a.tx, 0, -a.tz);
      pushV(outsideVerts, oax,  halfH, oaz, -a.nx, 0, -a.nz, a.uOut, 1, -a.tx, 0, -a.tz);
      pushV(outsideVerts, obx,  halfH, obz, -b.nx, 0, -b.nz, b.uOut, 1, -b.tx, 0, -b.tz);

      pushV(edgeVerts, iax, halfH, iaz, 0, 1, 0, a.uOut, 0.998, 1, 0, 0);
      pushV(edgeVerts, ibx, halfH, ibz, 0, 1, 0, b.uOut, 0.998, 1, 0, 0);
      pushV(edgeVerts, obx, halfH, obz, 0, 1, 0, b.uOut, 0.998, 1, 0, 0);
      pushV(edgeVerts, iax, halfH, iaz, 0, 1, 0, a.uOut, 0.998, 1, 0, 0);
      pushV(edgeVerts, obx, halfH, obz, 0, 1, 0, b.uOut, 0.998, 1, 0, 0);
      pushV(edgeVerts, oax, halfH, oaz, 0, 1, 0, a.uOut, 0.998, 1, 0, 0);

      pushV(edgeVerts, oax, -halfH, oaz, 0, -1, 0, a.uOut, 0.002, 1, 0, 0);
      pushV(edgeVerts, obx, -halfH, obz, 0, -1, 0, b.uOut, 0.002, 1, 0, 0);
      pushV(edgeVerts, ibx, -halfH, ibz, 0, -1, 0, b.uOut, 0.002, 1, 0, 0);
      pushV(edgeVerts, oax, -halfH, oaz, 0, -1, 0, a.uOut, 0.002, 1, 0, 0);
      pushV(edgeVerts, ibx, -halfH, ibz, 0, -1, 0, b.uOut, 0.002, 1, 0, 0);
      pushV(edgeVerts, iax, -halfH, iaz, 0, -1, 0, a.uOut, 0.002, 1, 0, 0);
    }

    const first = cols[0];
    const fIx = first.x + first.nx * halfT, fIz = first.z + first.nz * halfT;
    const fOx = first.x - first.nx * halfT, fOz = first.z - first.nz * halfT;
    pushV(edgeVerts, fOx, -halfH, fOz, -first.tx, 0, -first.tz, 0.998, 0, 0, 1, 0);
    pushV(edgeVerts, fIx, -halfH, fIz, -first.tx, 0, -first.tz, 0.998, 0, 0, 1, 0);
    pushV(edgeVerts, fIx,  halfH, fIz, -first.tx, 0, -first.tz, 0.998, 1, 0, 1, 0);
    pushV(edgeVerts, fOx, -halfH, fOz, -first.tx, 0, -first.tz, 0.998, 0, 0, 1, 0);
    pushV(edgeVerts, fIx,  halfH, fIz, -first.tx, 0, -first.tz, 0.998, 1, 0, 1, 0);
    pushV(edgeVerts, fOx,  halfH, fOz, -first.tx, 0, -first.tz, 0.998, 1, 0, 1, 0);

    const last = cols[cols.length - 1];
    const lIx = last.x + last.nx * halfT, lIz = last.z + last.nz * halfT;
    const lOx = last.x - last.nx * halfT, lOz = last.z - last.nz * halfT;
    pushV(edgeVerts, lIx, -halfH, lIz, last.tx, 0, last.tz, 0.002, 0, 0, 1, 0);
    pushV(edgeVerts, lOx, -halfH, lOz, last.tx, 0, last.tz, 0.002, 0, 0, 1, 0);
    pushV(edgeVerts, lOx,  halfH, lOz, last.tx, 0, last.tz, 0.002, 1, 0, 1, 0);
    pushV(edgeVerts, lIx, -halfH, lIz, last.tx, 0, last.tz, 0.002, 0, 0, 1, 0);
    pushV(edgeVerts, lOx,  halfH, lOz, last.tx, 0, last.tz, 0.002, 1, 0, 1, 0);
    pushV(edgeVerts, lIx,  halfH, lIz, last.tx, 0, last.tz, 0.002, 1, 0, 1, 0);

    return {
      inside: new Float32Array(insideVerts),
      outside: new Float32Array(outsideVerts),
      edges: new Float32Array(edgeVerts),
    };
  }

  class ConfettiFX {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.particles = [];
      this.running = false;
    }
    resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.canvas.width = Math.floor(window.innerWidth * dpr);
      this.canvas.height = Math.floor(window.innerHeight * dpr);
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    burst(colors) {
      const w = window.innerWidth, h = window.innerHeight;
      for (let i = 0; i < 40; i++) {
        const angle = -Math.PI * 0.5 + (Math.random() - 0.5) * 1.45;
        const speed = 2.6 + Math.random() * 5.2;
        this.particles.push({
          x: w * 0.5 + (Math.random() - 0.5) * Math.min(260, w * 0.5),
          y: h * 0.45 + (Math.random() - 0.5) * 80,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 1.5,
          size: 4 + Math.random() * 5.5,
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 0.14,
          color: colors[i % colors.length],
          shape: i % 3 === 0 ? 'star' : (i % 3 === 1 ? 'ribbon' : 'dot'),
          life: 1.0,
          decay: 0.0065 + Math.random() * 0.006,
        });
      }
      this.running = true;
    }
    update() {
      if (!this.running) return;
      const ctx = this.ctx;
      const w = window.innerWidth, h = window.innerHeight;
      ctx.clearRect(0, 0, w, h);
      let alive = 0;
      for (const p of this.particles) {
        if (p.life <= 0) continue;
        alive++;
        p.x += p.vx; p.y += p.vy; p.vy += 0.095; p.vx *= 0.992;
        p.rot += p.vrot; p.life -= p.decay;
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, p.life * 1.4));
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        if (p.shape === 'ribbon') {
          ctx.fillRect(-p.size * 0.7, -p.size * 0.28, p.size * 1.4, p.size * 0.56);
        } else if (p.shape === 'dot') {
          ctx.beginPath(); ctx.arc(0, 0, p.size * 0.42, 0, Math.PI * 2); ctx.fill();
        } else {
          const r = p.size * 0.85, ri = r * 0.34;
          ctx.beginPath();
          for (let k = 0; k < 8; k++) {
            const rad = k % 2 === 0 ? r : ri;
            const a = k * Math.PI / 4;
            if (k === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
            else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
          }
          ctx.closePath(); ctx.fill();
        }
        ctx.restore();
      }
      if (alive === 0) {
        this.particles.length = 0;
        this.running = false;
        ctx.clearRect(0, 0, w, h);
      }
    }
  }

  class InvitationViewer3D {
    constructor() {
      this.canvas = document.getElementById('gl-canvas');
      this.fxCanvas = document.getElementById('fx-canvas');
      this.loader = document.getElementById('loader');
      this.loaderText = document.getElementById('loader-text');
      this.confetti = new ConfettiFX(this.fxCanvas);

      this.ui = {
        unlockScreen: document.getElementById('unlock-screen'),
        unlockForm: document.getElementById('unlock-form'),
        unlockInput: document.getElementById('unlock-input'),
        unlockError: document.getElementById('unlock-error'),
        controlsDock: document.getElementById('controls-dock'),
        primaryBtn: document.getElementById('primary-btn'),
        secondaryBtn: document.getElementById('secondary-btn'),
        sliderWrap: document.getElementById('slider-wrap'),
        sliderLabel: document.getElementById('slider-label'),
        sliderVal: document.getElementById('slider-val'),
        sliderInput: document.getElementById('slider-input'),
        stagePills: Array.from(document.querySelectorAll('.stage-pill')),
        hint: document.getElementById('gesture-hint'),
      };

      this.stage = 'envelope_front';
      this.celebrated = false;
      this.hasInteracted = false;
      this.started = false;
      this.rafId = null;
      this.lastFrameTime = 0;
      this.isIntersecting = true;
      this.lastActivityTime = performance.now();
      this.bundleConfig = null;

      this.anim = {
        yaw: 0,        targetYaw: 0,
        pitch: 0.07,   targetPitch: 0.07,
        zoom: 1.0,     targetZoom: 1.0,
        flap: 0.0,     targetFlap: 0.0,
        slide: 0.0,    targetSlide: 0.0,
        cardOpen: 0.0, targetCardOpen: 0.0,
        rhsZoom: 0.0,  targetRhsZoom: 0.0,
        time: 0,
      };

      this.cardDims = { Cw: 0.78, Ch: 1.17, thickness: 0.0046 };
      this.lastFoldBuilt = -999;
      this.lastFlapBuilt = -999;

      this.textures = new Map();
      this.meshes = {};
      this.initGL();
      this.bindUI();
      this.bindGestures();
      this.resize();
      window.addEventListener('resize', () => this.resize());
      window.addEventListener('hashchange', () => this.tryUnlockFromHash());
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) this.pauseLoop();
        else this.wake();
      });
      window.addEventListener('pagehide', () => this.pauseLoop());
      if ('IntersectionObserver' in window) {
        this.io = new IntersectionObserver((entries) => {
          const visible = entries.some(e => e.isIntersecting);
          this.isIntersecting = visible;
          if (!visible) this.pauseLoop();
          else this.wake();
        }, { threshold: 0.01 });
        this.io.observe(this.canvas);
      }
      this.canvas.addEventListener('webglcontextlost', (e) => {
        e.preventDefault();
        this.pauseLoop();
      });
      this.canvas.addEventListener('webglcontextrestored', () => this.wake());

      this.tryUnlockFromHash();
    }

    initGL() {
      const gl = this.canvas.getContext('webgl2', {
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      });
      if (!gl) {
        this.showError('Twoja przeglądarka nie obsługuje WebGL2.');
        throw new Error('WebGL2 unavailable');
      }
      this.gl = gl;
      this.anisoExt = gl.getExtension('EXT_texture_filter_anisotropic')
        || gl.getExtension('WEBKIT_EXT_texture_filter_anisotropic')
        || gl.getExtension('MOZ_EXT_texture_filter_anisotropic');
      this.maxAniso = this.anisoExt ? Math.min(8, gl.getParameter(this.anisoExt.MAX_TEXTURE_MAX_ANISOTROPY_EXT)) : 1;

      this.prog = this.createProgram(VERT_SRC, FRAG_SRC);
      this.shadowProg = this.createProgram(SHADOW_VERT, SHADOW_FRAG);

      this.loc = {
        uModel: gl.getUniformLocation(this.prog, 'uModel'),
        uViewProj: gl.getUniformLocation(this.prog, 'uViewProj'),
        uNormalMat: gl.getUniformLocation(this.prog, 'uNormalMat'),
        uAlbedo: gl.getUniformLocation(this.prog, 'uAlbedo'),
        uNormalMap: gl.getUniformLocation(this.prog, 'uNormalMap'),
        uUseTexture: gl.getUniformLocation(this.prog, 'uUseTexture'),
        uUseNormalMap: gl.getUniformLocation(this.prog, 'uUseNormalMap'),
        uSolidColor: gl.getUniformLocation(this.prog, 'uSolidColor'),
        uOpacity: gl.getUniformLocation(this.prog, 'uOpacity'),
        uAlphaCutoff: gl.getUniformLocation(this.prog, 'uAlphaCutoff'),
        uNormalStrength: gl.getUniformLocation(this.prog, 'uNormalStrength'),
        uCreaseAO: gl.getUniformLocation(this.prog, 'uCreaseAO'),
        uFlapShadow: gl.getUniformLocation(this.prog, 'uFlapShadow'),
        uPaperSheen: gl.getUniformLocation(this.prog, 'uPaperSheen'),
        uCamPos: gl.getUniformLocation(this.prog, 'uCamPos'),
      };

      this.shadowLoc = {
        uModel: gl.getUniformLocation(this.shadowProg, 'uModel'),
        uViewProj: gl.getUniformLocation(this.shadowProg, 'uViewProj'),
        uShadowAlpha: gl.getUniformLocation(this.shadowProg, 'uShadowAlpha'),
        uShadowColor: gl.getUniformLocation(this.shadowProg, 'uShadowColor'),
      };

      this.meshes.cardInside = this.createDynamicMesh();
      this.meshes.cardOutside = this.createDynamicMesh();
      this.meshes.cardEdges = this.createDynamicMesh();
      this.meshes.envHingeArc = this.createDynamicMesh();
      this.meshes.envFlapFront = this.createDynamicMesh();
      this.meshes.envFlapInside = this.createDynamicMesh();
      this.meshes.shadow = this.createMesh(createQuadData(-1, 1, -1, 1, 0, 1, 0, 1, 0, 1));
    }

    createProgram(vSrc, fSrc) {
      const gl = this.gl;
      const compile = (type, src) => {
        const s = gl.createShader(type);
        gl.shaderSource(s, src);
        gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
        return s;
      };
      const p = gl.createProgram();
      gl.attachShader(p, compile(gl.VERTEX_SHADER, vSrc));
      gl.attachShader(p, compile(gl.FRAGMENT_SHADER, fSrc));
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
      return p;
    }

    createDynamicMesh() {
      const gl = this.gl;
      const vao = gl.createVertexArray();
      const vbo = gl.createBuffer();
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
      const stride = 11 * 4;
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, stride, 0);
      gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, stride, 3 * 4);
      gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 2, gl.FLOAT, false, stride, 6 * 4);
      gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 3, gl.FLOAT, false, stride, 8 * 4);
      gl.bindVertexArray(null);
      return { vao, vbo, count: 0 };
    }

    updateDynamicMesh(mesh, data) {
      const gl = this.gl;
      gl.bindBuffer(gl.ARRAY_BUFFER, mesh.vbo);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
      mesh.count = data.length / 11;
    }

    createMesh(data) {
      const m = this.createDynamicMesh();
      const gl = this.gl;
      gl.bindBuffer(gl.ARRAY_BUFFER, m.vbo);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      m.count = data.length / 11;
      return m;
    }

    disposeMesh(m) {
      if (!m) return;
      this.gl.deleteVertexArray(m.vao);
      this.gl.deleteBuffer(m.vbo);
    }

    buildEnvelopeMeshes(aspect) {
      for (const k of ['envFront', 'envFrontInner', 'envBackBody', 'envBackInner', 'envEdges']) {
        this.disposeMesh(this.meshes[k]);
      }
      this.meshes.envFront      = this.createMesh(buildPillowWallData(aspect, +1, 0.0,    false));
      this.meshes.envFrontInner = this.createMesh(buildPillowWallData(aspect, +1, 0.0014, true));
      this.meshes.envBackBody   = this.createMesh(buildPillowWallData(aspect, -1, 0.0,    true));
      this.meshes.envBackInner  = this.createMesh(buildPillowWallData(aspect, -1, 0.0014, true));
      this.meshes.envEdges      = this.createMesh(buildPinchedSeamEdgesData(aspect));
      this.lastFlapBuilt = -999;
    }

    loadTextureFromBlob(key, blob) {
      return new Promise((resolve, reject) => {
        const objUrl = URL.createObjectURL(blob);
        const img = new Image();
        img.decoding = 'async';
        img.onload = () => {
          URL.revokeObjectURL(objUrl);
          const gl = this.gl;
          if (this.textures.has(key)) gl.deleteTexture(this.textures.get(key));
          const tex = gl.createTexture();
          gl.bindTexture(gl.TEXTURE_2D, tex);
          gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
          gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
          gl.generateMipmap(gl.TEXTURE_2D);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
          if (this.anisoExt) {
            gl.texParameterf(gl.TEXTURE_2D, this.anisoExt.TEXTURE_MAX_ANISOTROPY_EXT, this.maxAniso);
          }
          gl.bindTexture(gl.TEXTURE_2D, null);
          this.textures.set(key, tex);
          resolve(tex);
        };
        img.onerror = () => {
          URL.revokeObjectURL(objUrl);
          reject(new Error(`Decode failed for ${key}`));
        };
        img.src = objUrl;
      });
    }

    showUnlock(errorMsg = '') {
      this.loader.classList.add('hidden');
      this.ui.controlsDock.classList.add('hidden');
      this.ui.hint.classList.add('hidden');
      this.ui.unlockScreen.classList.remove('hidden');
      if (errorMsg) {
        this.ui.unlockError.textContent = errorMsg;
        this.ui.unlockError.classList.remove('hidden');
      } else {
        this.ui.unlockError.classList.add('hidden');
      }
    }

    async tryUnlockFromHash() {
      let rawHash = (window.location.hash || '').replace(/^#/, '');
      try { rawHash = decodeURIComponent(rawHash); } catch (_) {}
      const password = rawHash.trim();

      if (!password) {
        this.showUnlock('');
        return;
      }
      await this.attemptUnlock(password);
    }

    async attemptUnlock(password) {
      this.ui.unlockScreen.classList.add('hidden');
      this.ui.unlockError.classList.add('hidden');
      this.loaderText.textContent = 'Odszyfrowuję zaproszenie…';
      this.loader.classList.remove('hidden');

      try {
        const result = await unlockBundle(password, (msg) => {
          this.loaderText.textContent = msg;
        });
        if (!result) {
          this.showUnlock('Nieprawidłowe hasło. Sprawdź link lub spróbuj ponownie.');
          return;
        }

        // Apply decrypted theme palette dynamically
        if (result.config.theme) {
          for (const [k, v] of Object.entries(result.config.theme)) {
            document.documentElement.style.setProperty(k, v);
          }
        }
        this.bundleConfig = result.config;

        // Decode decrypted in-memory Blobs straight into WebGL textures
        await Promise.all(
          Object.entries(result.blobs).map(([k, blob]) => this.loadTextureFromBlob(k, blob))
        );
        this.buildEnvelopeMeshes(this.bundleConfig.envAspect);
        this.celebrated = false;
        this.goToStage('envelope_front', true);

        this.ui.controlsDock.classList.remove('hidden');
        if (!this.hasInteracted) this.ui.hint.classList.remove('hidden');
        this.loader.classList.add('hidden');

        if (!this.started) {
          this.started = true;
        }
        this.requestFrame();
      } catch (err) {
        if (err && err.message === 'NO_WEBCRYPTO') {
          this.showUnlock('Ta strona wymaga bezpiecznego połączenia (HTTPS).');
        } else {
          this.showUnlock('Nie udało się wczytać zaproszenia. Spróbuj odświeżyć stronę.');
        }
      }
    }

    goToStage(stage, snap = false) {
      this.stage = stage;
      const a = this.anim;
      a.targetRhsZoom = 0.0;
      if (stage === 'envelope_front') {
        a.targetYaw = 0; a.targetPitch = 0.06; a.targetZoom = 1.0;
        a.targetFlap = 0.0; a.targetSlide = 0.0; a.targetCardOpen = 0.0;
      } else if (stage === 'envelope_back') {
        a.targetYaw = Math.PI; a.targetPitch = 0.06; a.targetZoom = 1.0;
        a.targetFlap = 0.0; a.targetSlide = 0.0; a.targetCardOpen = 0.0;
      } else if (stage === 'envelope_open') {
        a.targetYaw = Math.PI; a.targetPitch = 0.10; a.targetZoom = 1.0;
        a.targetFlap = 1.0; a.targetSlide = 0.17; a.targetCardOpen = 0.0;
      } else if (stage === 'card_closed') {
        a.targetYaw = Math.PI - 0.22; a.targetPitch = 0.07; a.targetZoom = 1.0;
        a.targetFlap = 1.0; a.targetSlide = 1.0; a.targetCardOpen = 0.0;
      } else if (stage === 'card_open') {
        a.targetYaw = Math.PI; a.targetPitch = 0.05; a.targetZoom = 1.0;
        a.targetFlap = 1.0; a.targetSlide = 1.0; a.targetCardOpen = 0.92;
        this.maybeCelebrate();
      } else if (stage === 'card_back') {
        a.targetYaw = 0.08; a.targetPitch = 0.06; a.targetZoom = 1.0;
        a.targetFlap = 1.0; a.targetSlide = 1.0; a.targetCardOpen = 0.0;
      }

      if (snap) {
        a.yaw = a.targetYaw; a.pitch = a.targetPitch; a.zoom = a.targetZoom;
        a.flap = a.targetFlap; a.slide = a.targetSlide; a.cardOpen = a.targetCardOpen;
        a.rhsZoom = a.targetRhsZoom;
      }
      this.syncUI();
      this.requestFrame();
    }

    toggleRhsZoom() {
      const a = this.anim;
      const enable = a.targetRhsZoom < 0.5;
      a.targetRhsZoom = enable ? 1.0 : 0.0;
      a.targetYaw = Math.PI;
      a.targetPitch = enable ? 0.02 : 0.05;
      a.targetZoom = 1.0;
      a.targetCardOpen = enable ? 0.96 : 0.92;
      this.requestFrame();
    }

    maybeCelebrate() {
      if (!this.celebrated && this.bundleConfig) {
        this.celebrated = true;
        setTimeout(() => {
          this.confetti.burst(this.bundleConfig.confetti);
          this.requestFrame();
        }, 280);
      }
    }

    syncUI() {
      const { primaryBtn, secondaryBtn, sliderWrap, sliderLabel, sliderVal, sliderInput, stagePills } = this.ui;
      const st = this.stage;

      stagePills.forEach(p => {
        const s = p.dataset.stage;
        const active =
          (s === 'envelope' && (st === 'envelope_front' || st === 'envelope_back' || st === 'envelope_open')) ||
          (s === 'cover' && st === 'card_closed') ||
          (s === 'inside' && st === 'card_open') ||
          (s === 'back' && st === 'card_back');
        p.classList.toggle('active', active);
      });

      if (st === 'envelope_front') {
        primaryBtn.textContent = 'Otwórz kopertę';
        secondaryBtn.textContent = 'Odwróć';
        secondaryBtn.classList.remove('hidden');
        sliderWrap.classList.add('hidden');
      } else if (st === 'envelope_back') {
        primaryBtn.textContent = 'Otwórz kopertę';
        secondaryBtn.textContent = 'Przód koperty';
        secondaryBtn.classList.remove('hidden');
        sliderWrap.classList.add('hidden');
      } else if (st === 'envelope_open') {
        primaryBtn.textContent = 'Wysuń zaproszenie';
        secondaryBtn.textContent = 'Zamknij kopertę';
        secondaryBtn.classList.remove('hidden');
        sliderWrap.classList.remove('hidden');
        sliderLabel.textContent = 'Wysuń kartkę z koperty';
        const pct = Math.round(this.anim.targetSlide * 100);
        sliderVal.textContent = `${pct}%`;
        sliderInput.value = String(pct);
      } else if (st === 'card_closed') {
        primaryBtn.textContent = 'Otwórz zaproszenie';
        secondaryBtn.textContent = 'Włóż do koperty';
        secondaryBtn.classList.remove('hidden');
        sliderWrap.classList.remove('hidden');
        sliderLabel.textContent = 'Otwórz / zamknij zaproszenie';
        const deg = Math.round(this.anim.targetCardOpen * 180);
        sliderVal.textContent = `${deg}°`;
        sliderInput.value = String(Math.round(this.anim.targetCardOpen * 100));
      } else if (st === 'card_open') {
        primaryBtn.textContent = 'Zamknij zaproszenie';
        secondaryBtn.textContent = 'Włóż do koperty';
        secondaryBtn.classList.remove('hidden');
        sliderWrap.classList.remove('hidden');
        sliderLabel.textContent = 'Kąt otwarcia kartki';
        const deg = Math.round(this.anim.targetCardOpen * 180);
        sliderVal.textContent = `${deg}°`;
        sliderInput.value = String(Math.round(this.anim.targetCardOpen * 100));
      } else if (st === 'card_back') {
        primaryBtn.textContent = 'Otwórz zaproszenie';
        secondaryBtn.textContent = 'Włóż do koperty';
        secondaryBtn.classList.remove('hidden');
        sliderWrap.classList.add('hidden');
      }
    }

    hideHint() {
      if (!this.hasInteracted) {
        this.hasInteracted = true;
        if (this.ui.hint) this.ui.hint.classList.add('hidden');
      }
    }

    bindUI() {
      this.ui.unlockForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const pw = this.ui.unlockInput.value.trim();
        if (!pw) return;
        // Update hash so refreshing keeps the invitation unlocked
        const encoded = '#' + encodeURIComponent(pw);
        if (window.location.hash !== encoded) {
          window.location.hash = encoded;
        } else {
          this.attemptUnlock(pw);
        }
      });

      this.ui.primaryBtn.addEventListener('click', () => {
        if (!this.bundleConfig) return;
        this.hideHint();
        if (this.stage === 'envelope_front' || this.stage === 'envelope_back') {
          this.goToStage('envelope_open');
        } else if (this.stage === 'envelope_open') {
          this.goToStage('card_closed');
        } else if (this.stage === 'card_closed' || this.stage === 'card_back') {
          this.goToStage('card_open');
        } else if (this.stage === 'card_open') {
          this.goToStage('card_closed');
        }
      });

      this.ui.secondaryBtn.addEventListener('click', () => {
        if (!this.bundleConfig) return;
        this.hideHint();
        if (this.stage === 'envelope_front') this.goToStage('envelope_back');
        else if (this.stage === 'envelope_back') this.goToStage('envelope_front');
        else if (this.stage === 'envelope_open') this.goToStage('envelope_back');
        else this.goToStage('envelope_open');
      });

      this.ui.sliderInput.addEventListener('input', (e) => {
        if (!this.bundleConfig) return;
        this.hideHint();
        this.requestFrame();
        const v = Number(e.target.value) / 100;
        if (this.stage === 'envelope_open') {
          this.anim.targetSlide = v;
          this.ui.sliderVal.textContent = `${Math.round(v * 100)}%`;
          if (v >= 0.96) {
            this.stage = 'card_closed';
            this.anim.targetSlide = 1.0;
            this.anim.targetCardOpen = 0.0;
            this.syncUI();
          }
        } else if (this.stage === 'card_closed' || this.stage === 'card_open') {
          this.anim.targetCardOpen = v;
          if (v < 0.5) this.anim.targetRhsZoom = 0.0;
          const deg = Math.round(v * 180);
          this.ui.sliderVal.textContent = `${deg}°`;
          if (v > 0.65) this.maybeCelebrate();
          const newStage = v > 0.25 ? 'card_open' : 'card_closed';
          if (newStage !== this.stage) {
            this.stage = newStage;
            this.ui.primaryBtn.textContent = this.stage === 'card_open' ? 'Zamknij zaproszenie' : 'Otwórz zaproszenie';
            this.ui.stagePills.forEach(p => {
              p.classList.toggle('active',
                (p.dataset.stage === 'inside' && this.stage === 'card_open') ||
                (p.dataset.stage === 'cover' && this.stage === 'card_closed'));
            });
          }
        }
      });

      this.ui.stagePills.forEach(pill => {
        pill.addEventListener('click', () => {
          if (!this.bundleConfig) return;
          this.hideHint();
          const s = pill.dataset.stage;
          if (s === 'envelope') this.goToStage(this.stage === 'envelope_front' ? 'envelope_open' : 'envelope_front');
          else if (s === 'cover') this.goToStage('card_closed');
          else if (s === 'inside') this.goToStage('card_open');
          else if (s === 'back') this.goToStage('card_back');
        });
      });

      window.addEventListener('keydown', (e) => {
        if (!this.bundleConfig) return;
        if (e.code === 'Space' || e.code === 'Enter') {
          if (document.activeElement && (document.activeElement.tagName === 'BUTTON' || document.activeElement.tagName === 'INPUT')) return;
          e.preventDefault();
          this.ui.primaryBtn.click();
        } else if (e.code === 'ArrowLeft') {
          this.anim.targetYaw -= 0.35;
          this.requestFrame();
        } else if (e.code === 'ArrowRight') {
          this.anim.targetYaw += 0.35;
          this.requestFrame();
        }
      });
    }

    bindGestures() {
      const el = this.canvas;
      const pointers = new Map();
      let downPos = null;
      let totalMove = 0;
      let lastPinchDist = null;

      el.addEventListener('pointerdown', (e) => {
        if (!this.bundleConfig) return;
        el.setPointerCapture(e.pointerId);
        pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (pointers.size === 1) {
          downPos = { x: e.clientX, y: e.clientY };
          totalMove = 0;
          el.classList.add('dragging');
        } else if (pointers.size === 2) {
          const pts = Array.from(pointers.values());
          lastPinchDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        }
      });

      el.addEventListener('pointermove', (e) => {
        if (!pointers.has(e.pointerId)) return;
        const prev = pointers.get(e.pointerId);
        const dx = e.clientX - prev.x;
        const dy = e.clientY - prev.y;
        pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

        if (pointers.size === 1) {
          totalMove += Math.hypot(dx, dy);
          if (totalMove > 5) this.hideHint();
          this.anim.targetYaw -= dx * 0.0085;
          this.anim.targetPitch = clamp(this.anim.targetPitch + dy * 0.0075, -1.15, 1.15);
          this.requestFrame();
        } else if (pointers.size === 2) {
          this.hideHint();
          totalMove += 20;
          const pts = Array.from(pointers.values());
          const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
          if (lastPinchDist && dist > 10) {
            this.anim.targetZoom = clamp(this.anim.targetZoom * (dist / lastPinchDist), 0.55, 2.5);
            this.requestFrame();
          }
          lastPinchDist = dist;
        }
      });

      const endPointer = (e) => {
        const wasSingle = pointers.size === 1;
        pointers.delete(e.pointerId);
        if (pointers.size < 2) lastPinchDist = null;
        if (pointers.size === 0) {
          el.classList.remove('dragging');
          if (wasSingle && downPos && totalMove < 8) {
            this.hideHint();
            if (this.stage === 'card_open' && this.anim.cardOpen > 0.55) {
              this.toggleRhsZoom();
            } else {
              this.ui.primaryBtn.click();
            }
          }
          downPos = null;
        }
      };

      el.addEventListener('pointerup', endPointer);
      el.addEventListener('pointercancel', endPointer);

      el.addEventListener('wheel', (e) => {
        if (!this.bundleConfig) return;
        e.preventDefault();
        this.hideHint();
        const factor = Math.exp(-e.deltaY * 0.0012);
        this.anim.targetZoom = clamp(this.anim.targetZoom * factor, 0.55, 2.5);
        this.requestFrame();
      }, { passive: false });
    }

    resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
      const w = window.innerWidth;
      const h = window.innerHeight;
      this.canvas.width = Math.max(1, Math.floor(w * dpr));
      this.canvas.height = Math.max(1, Math.floor(h * dpr));
      this.aspect = w / Math.max(1, h);
      this.gl.viewport(0, 0, this.canvas.width, this.canvas.height);
      this.confetti.resize();
      this.requestFrame();
    }

    computeCameraDistance(fovRad) {
      const tanHalfY = Math.tan(fovRad * 0.5);
      const tanHalfX = tanHalfY * this.aspect;

      const openT = smoothstep(0.0, 1.0, this.anim.cardOpen);
      const slideT = smoothstep(0.45, 1.0, this.anim.slide);
      const flapT = smoothstep(0.0, 1.0, this.anim.flap);
      const rhsT = smoothstep(0.0, 1.0, this.anim.rhsZoom);

      const envW = (this.bundleConfig ? this.bundleConfig.envAspect : 1.5) * 1.18;
      const envH = lerp(1.22, 1.85, flapT);

      const closedCardW = this.cardDims.Cw * 1.18;
      const closedCardH = this.cardDims.Ch * 1.16;
      const openCardW = lerp((this.cardDims.Cw * 2.0) * 1.12, this.cardDims.Cw * 0.96, rhsT);
      const openCardH = lerp(this.cardDims.Ch * 1.16, this.cardDims.Ch * 0.96, rhsT);

      const cardW = lerp(closedCardW, openCardW, openT);
      const cardH = lerp(closedCardH, openCardH, openT);

      const targetW = lerp(envW, cardW, slideT);
      const targetH = lerp(envH, cardH, slideT);

      const verticalPadding = lerp(this.aspect < 0.75 ? 1.36 : 1.24, this.aspect < 0.75 ? 1.24 : 1.34, rhsT);
      const horizPadding = lerp(this.aspect < 0.75 ? 1.08 : 1.14, this.aspect < 0.75 ? 1.02 : 1.10, rhsT);

      const distForH = (targetH * 0.5 * verticalPadding) / tanHalfY;
      const distForW = (targetW * 0.5 * horizPadding) / tanHalfX;
      return Math.max(distForH, distForW, 1.45) / this.anim.zoom;
    }

    drawMesh(mesh, model, viewProj, opts) {
      const gl = this.gl;
      const L = this.loc;
      gl.uniformMatrix4fv(L.uModel, false, model);
      gl.uniformMatrix4fv(L.uViewProj, false, viewProj);
      gl.uniformMatrix3fv(L.uNormalMat, false, M4.normalMat3(model));

      if (opts.texture) {
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, opts.texture);
        gl.uniform1i(L.uAlbedo, 0);
        gl.uniform1i(L.uUseTexture, 1);
      } else {
        gl.uniform1i(L.uUseTexture, 0);
        gl.uniform3fv(L.uSolidColor, opts.color || [0.95, 0.91, 0.85]);
      }

      if (opts.normalMap) {
        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, opts.normalMap);
        gl.uniform1i(L.uNormalMap, 1);
        gl.uniform1i(L.uUseNormalMap, 1);
        gl.uniform1f(L.uNormalStrength, opts.normalStrength ?? 0.24);
      } else {
        gl.uniform1i(L.uUseNormalMap, 0);
      }

      gl.uniform1f(L.uOpacity, opts.opacity ?? 1.0);
      gl.uniform1f(L.uAlphaCutoff, opts.alphaCutoff ?? 0.02);
      gl.uniform1f(L.uCreaseAO, opts.creaseAO ?? 0.0);
      gl.uniform1f(L.uFlapShadow, opts.flapShadow ?? 0.0);
      gl.uniform1f(L.uPaperSheen, opts.paperSheen ?? 0.45);

      gl.bindVertexArray(mesh.vao);
      gl.drawArrays(gl.TRIANGLES, 0, mesh.count);
    }

    render(dt) {
      if (!this.bundleConfig) return;
      const a = this.anim;
      const speed = 1.0 - Math.exp(-dt * 8.5);
      const slowSpeed = 1.0 - Math.exp(-dt * 6.8);
      const fastClose = 1.0 - Math.exp(-dt * 11.0);

      // Strict physical sequencing so the card NEVER passes through the envelope paper in any transition!
      // 1. If sliding back into the envelope (targetSlide < 0.99), first fully close the card (cardOpen -> 0) before sliding!
      const effectiveTargetCardOpen = a.targetSlide < 0.95 ? 0.0 : a.targetCardOpen;
      const cardCloseRate = effectiveTargetCardOpen < a.cardOpen ? fastClose : slowSpeed;
      a.cardOpen += (effectiveTargetCardOpen - a.cardOpen) * cardCloseRate;
      a.rhsZoom += ((effectiveTargetCardOpen < 0.5 ? 0.0 : a.targetRhsZoom) - a.rhsZoom) * fastClose;

      // 2. Only slide back toward envelope once card is folded shut (cardOpen < 0.04)!
      //    And only slide OUT once flap is mostly open (flap > 0.72)!
      let effectiveTargetSlide = a.targetSlide;
      if (a.targetSlide < a.slide && a.cardOpen > 0.04) {
        effectiveTargetSlide = a.slide; // Wait for card to finish closing first!
      } else if (a.targetSlide > a.slide && a.flap < 0.72 && a.slide < 0.20) {
        effectiveTargetSlide = a.slide; // Wait for flap to open first!
      }
      a.slide += (effectiveTargetSlide - a.slide) * slowSpeed;

      // 3. Keep flap wide open whenever the card is peeking out or outside the envelope!
      const effectiveTargetFlap = (a.slide > 0.03 || a.targetSlide > 0.03) ? 1.0 : a.targetFlap;
      a.flap += (effectiveTargetFlap - a.flap) * slowSpeed;

      // 4. When returning to envelope_front from the card, keep viewing the back while tucking the card in & sealing the flap, then flip to front!
      const tuckingInToFront = (this.stage === 'envelope_front' && (a.slide > 0.04 || a.flap > 0.25));
      const effectiveTargetYaw = tuckingInToFront ? Math.PI : a.targetYaw;
      a.yaw += (effectiveTargetYaw - a.yaw) * speed;
      a.pitch += (a.targetPitch - a.pitch) * speed;
      a.zoom += (a.targetZoom - a.zoom) * speed;
      a.time += dt;

      const foldAngle = (1.0 - clamp(a.cardOpen, 0, 1)) * Math.PI;
      if (Math.abs(foldAngle - this.lastFoldBuilt) > 0.0005) {
        this.lastFoldBuilt = foldAngle;
        const geom = buildContinuousCardData(this.cardDims.Cw, this.cardDims.Ch, this.cardDims.thickness, foldAngle, 0.015);
        this.updateDynamicMesh(this.meshes.cardInside, geom.inside);
        this.updateDynamicMesh(this.meshes.cardOutside, geom.outside);
        this.updateDynamicMesh(this.meshes.cardEdges, geom.edges);
      }

      const flapClamped = clamp(Math.max(a.flap, smoothstep(0.015, 0.08, a.slide)), 0, 1);
      if (Math.abs(flapClamped - this.lastFlapBuilt) > 0.0005) {
        this.lastFlapBuilt = flapClamped;
        const hf = buildPillowHingeAndFlapData(this.bundleConfig.envAspect, flapClamped);
        this.updateDynamicMesh(this.meshes.envHingeArc, hf.arc);
        this.updateDynamicMesh(this.meshes.envFlapFront, hf.flapFront);
        this.updateDynamicMesh(this.meshes.envFlapInside, hf.flapInside);
      }

      const gl = this.gl;
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LEQUAL);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

      const fovRad = (this.aspect < 0.75 ? 40 : 35) * Math.PI / 180;
      const dist = this.computeCameraDistance(fovRad);
      const rhsT = smoothstep(0.0, 1.0, a.rhsZoom);
      // Center of the right-hand invitation text column (x=1450/2000 -> +0.45*Cw in card-local X -> -0.45*Cw in world X!)
      const lookX = -this.cardDims.Cw * 0.45 * rhsT;
      const lookY = lerp(this.aspect < 0.75 ? -0.09 : -0.06, this.aspect < 0.75 ? -0.11 : -0.14, rhsT);

      const camX = lookX + dist * Math.cos(a.pitch) * Math.sin(a.yaw);
      const camY = lookY + dist * Math.sin(a.pitch);
      const camZ = dist * Math.cos(a.pitch) * Math.cos(a.yaw);

      const proj = M4.perspective(fovRad, this.aspect, 0.1, 40.0);
      const view = M4.lookAt([camX, camY, camZ], [lookX, lookY, 0], [0, 1, 0]);
      const viewProj = M4.multiply(proj, view);

      // Gently stop hover motion when zoomed in or after 12s of inactivity so GPU drops to 0% when idle!
      const manualZoomDamp = smoothstep(1.25, 1.75, a.zoom);
      const idleSec = (performance.now() - this.lastActivityTime) * 0.001;
      const idleDamp = smoothstep(10.0, 12.5, idleSec);
      const hoverAmp = 0.015 * (1.0 - rhsT) * (1.0 - manualZoomDamp) * (1.0 - idleDamp);
      const floatY = Math.sin(a.time * 1.45) * hoverAmp;
      // Strictly non-overlapping 3-phase reversible path (0->1 AND 1->0):
      //  Phase 1 (0.00 -> 0.52): Strictly straight vertical slide inside pocket at z=0 (landscape, compressed) until bottom edge clears +0.50!
      //  Phase 2 (0.52 -> 0.74): Card steps cleanly forward (-Z) above pocket while envelope retreats down (-Y) & back (+Z) — still landscape!
      //  Phase 3 (0.74 -> 1.00): Envelope is already well below & behind; card rotates upright (90°->0°), centers, and relaxes thickness!
      const pullOut    = smoothstep(0.00, 0.52, a.slide);
      const stepClear  = smoothstep(0.52, 0.74, a.slide);
      const standUp    = smoothstep(0.74, 1.00, a.slide);
      const envRetreat = smoothstep(0.54, 0.96, a.slide);
      const envOpacity = 1.0 - smoothstep(0.76, 0.99, a.slide);

      const flapCenterShift = -0.17 * smoothstep(0.0, 1.0, flapClamped) * (1.0 - envRetreat);
      const envY = floatY + flapCenterShift - envRetreat * 1.75;
      const envZ = envRetreat * 0.76;

      const envBaseY = floatY + flapCenterShift;
      const pulledY  = envBaseY - 0.02 + pullOut * 0.96;
      const cardLocalY = lerp(pulledY, floatY, standUp);
      const cardLocalZ = lerp(0.0, -0.34, stepClear) * (1.0 - standUp) + (-0.06) * standUp;
      const cardRotZ   = lerp(Math.PI * 0.5, 0.0, standUp);
      const cardZScale = lerp(0.45, 1.0, smoothstep(0.72, 0.96, a.slide));

      // --- 1. Soft Ground Shadow ---
      gl.useProgram(this.shadowProg);
      gl.depthMask(false);
      let sm = M4.identity();
      const shadowW = lerp(0.95, lerp(0.75, 1.25, a.cardOpen), standUp);
      const shadowY = lerp(-0.82, -0.88, standUp);
      sm = M4.translate(sm, 0, shadowY, 0);
      sm = M4.rotateX(sm, -Math.PI * 0.5);
      sm = M4.scale(sm, shadowW, 0.42, 1);
      gl.uniformMatrix4fv(this.shadowLoc.uModel, false, sm);
      gl.uniformMatrix4fv(this.shadowLoc.uViewProj, false, viewProj);
      gl.uniform1f(this.shadowLoc.uShadowAlpha, 0.22);
      gl.uniform3fv(this.shadowLoc.uShadowColor, this.bundleConfig.shadowColor);
      gl.bindVertexArray(this.meshes.shadow.vao);
      gl.drawArrays(gl.TRIANGLES, 0, this.meshes.shadow.count);
      gl.depthMask(true);

      // --- 2. Main Paper-PBR Pass ---
      gl.useProgram(this.prog);
      gl.uniform3f(this.loc.uCamPos, camX, camY, camZ);

      const paperNormalTex = this.textures.get('paperNormal');

      let cardRoot = M4.identity();
      cardRoot = M4.translate(cardRoot, 0, cardLocalY, cardLocalZ);
      cardRoot = M4.rotateY(cardRoot, Math.PI);
      cardRoot = M4.rotateZ(cardRoot, cardRotZ);
      cardRoot = M4.scale(cardRoot, 1.0, 1.0, cardZScale);

      const cardVisible = a.flap > 0.03 || a.slide > 0.01;
      if (cardVisible) {
        const creaseIntensity = Math.sin(clamp(a.cardOpen, 0, 1) * Math.PI * 0.85) * 0.65 + (1.0 - a.cardOpen) * 0.35;
        this.drawMesh(this.meshes.cardOutside, cardRoot, viewProj, {
          texture: this.textures.get('cardOutside'),
          normalMap: paperNormalTex,
          normalStrength: 0.24,
          paperSheen: 0.45,
        });
        this.drawMesh(this.meshes.cardInside, cardRoot, viewProj, {
          texture: this.textures.get('cardInside'),
          normalMap: paperNormalTex,
          normalStrength: 0.24,
          creaseAO: creaseIntensity,
          paperSheen: 0.45,
        });
        this.drawMesh(this.meshes.cardEdges, cardRoot, viewProj, {
          texture: this.textures.get('cardOutside'),
          paperSheen: 0.25,
        });
      }

      // --- 3. Pinched-Edge Pillow 3D Envelope ---
      if (envOpacity > 0.01) {
        let envModel = M4.identity();
        envModel = M4.translate(envModel, 0, envY, envZ);

        this.drawMesh(this.meshes.envFront, envModel, viewProj, {
          texture: this.textures.get('envFront'),
          opacity: envOpacity,
          paperSheen: 0.42,
        });
        this.drawMesh(this.meshes.envFrontInner, envModel, viewProj, {
          texture: this.textures.get('envPocketInside'),
          opacity: envOpacity,
          paperSheen: 0.22,
        });
        this.drawMesh(this.meshes.envEdges, envModel, viewProj, {
          color: this.bundleConfig.envEdgeColor,
          opacity: envOpacity,
          paperSheen: 0.3,
        });
        this.drawMesh(this.meshes.envHingeArc, envModel, viewProj, {
          color: this.bundleConfig.envEdgeColor,
          opacity: envOpacity,
          paperSheen: 0.35,
        });

        const flapShadow = (1.0 - smoothstep(0.0, 0.55, a.flap));
        this.drawMesh(this.meshes.envBackBody, envModel, viewProj, {
          texture: this.textures.get('envBackBody'),
          opacity: envOpacity,
          alphaCutoff: 0.15,
          flapShadow: flapShadow,
          paperSheen: 0.42,
        });
        this.drawMesh(this.meshes.envBackInner, envModel, viewProj, {
          texture: this.textures.get('envBackBody'),
          opacity: envOpacity,
          alphaCutoff: 0.15,
          paperSheen: 0.2,
        });
        this.drawMesh(this.meshes.envFlapFront, envModel, viewProj, {
          texture: this.textures.get('envFlapFront'),
          opacity: envOpacity,
          alphaCutoff: 0.12,
          paperSheen: 0.46,
        });
        this.drawMesh(this.meshes.envFlapInside, envModel, viewProj, {
          texture: this.textures.get('envFlapInside'),
          opacity: envOpacity,
          alphaCutoff: 0.15,
          paperSheen: 0.32,
        });
      }

      this.confetti.update();

      // Return true only if still animating (settling springs, gentle unzoomed hover, or active confetti).
      // When zoomed in and settled (or tab hidden), stop rAF completely to save battery & GPU!
      const settling =
        Math.abs(effectiveTargetYaw - a.yaw) > 0.0004 ||
        Math.abs(a.targetPitch - a.pitch) > 0.0004 ||
        Math.abs(a.targetZoom - a.zoom) > 0.0004 ||
        Math.abs(effectiveTargetFlap - a.flap) > 0.0004 ||
        Math.abs(effectiveTargetSlide - a.slide) > 0.0004 ||
        Math.abs(effectiveTargetCardOpen - a.cardOpen) > 0.0004 ||
        Math.abs((effectiveTargetCardOpen < 0.5 ? 0.0 : a.targetRhsZoom) - a.rhsZoom) > 0.0004 ||
        tuckingInToFront;
      return settling || hoverAmp > 0.0002 || this.confetti.running;
    }

    wake() {
      this.lastActivityTime = performance.now();
      this.requestFrame();
    }

    requestFrame() {
      this.lastActivityTime = performance.now();
      if (!this.started || document.hidden || !this.isIntersecting || this.rafId !== null) return;
      this.lastFrameTime = performance.now();
      this.rafId = requestAnimationFrame((now) => this.tick(now));
    }

    pauseLoop() {
      if (this.rafId !== null) {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
    }

    tick(now) {
      this.rafId = null;
      if (document.hidden || !this.isIntersecting || !this.started) return;
      const dt = Math.min(0.05, Math.max(0, (now - this.lastFrameTime) * 0.001));
      this.lastFrameTime = now;
      const keepRunning = this.render(dt);
      if (keepRunning && !document.hidden && this.isIntersecting) {
        this.rafId = requestAnimationFrame((t) => this.tick(t));
      }
    }

    showError(msg) {
      const div = document.createElement('div');
      div.className = 'webgl-error';
      div.innerHTML = `<h2>Ups!</h2><p>${msg}</p>`;
      document.getElementById('app').appendChild(div);
    }
  }

  window.addEventListener('DOMContentLoaded', () => {
    window.__viewer = new InvitationViewer3D();
  });
})();
