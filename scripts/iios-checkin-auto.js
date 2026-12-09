// iios.Club 签到（纯 JS 复刻站点 WASM e()，无 Node crypto / WebCrypto 依赖）
// 凭证：优先读 Surge 本地抓取保存的 TOKEN / CF_CLEARANCE / UA；模块参数仅作备用
(function () {
  'use strict';
  var UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.2 Mobile/15E148 Safari/604.1';
  var HOST = 'www.iios.club';
  var BASE_URL = '/api';
  var URL_PATH = '/task';
  var FULL_URL = 'https://www.iios.club/api/task';
  var METHOD = 'POST';
  var DATA = '{"type":2,"webapp":false}';

  // ---------- byte helpers ----------
  function u8(a) { return a instanceof Uint8Array ? a : new Uint8Array(a); }
  function concat() {
    var n = 0, i;
    for (i = 0; i < arguments.length; i++) n += arguments[i].length;
    var out = new Uint8Array(n), o = 0;
    for (i = 0; i < arguments.length; i++) { out.set(arguments[i], o); o += arguments[i].length; }
    return out;
  }
  function utf8(str) {
    var out = [];
    for (var i = 0; i < str.length; i++) {
      var c = str.charCodeAt(i);
      if (c < 0x80) out.push(c);
      else if (c < 0x800) out.push(0xc0 | (c >> 6), 0x80 | (c & 63));
      else if (c >= 0xd800 && c <= 0xdbff && i + 1 < str.length) {
        var c2 = str.charCodeAt(++i);
        var cp = 0x10000 + ((c - 0xd800) << 10) + (c2 - 0xdc00);
        out.push(0xf0 | (cp >> 18), 0x80 | ((cp >> 12) & 63), 0x80 | ((cp >> 6) & 63), 0x80 | (cp & 63));
      } else out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
    }
    return new Uint8Array(out);
  }
  function utf8Decode(bytes) {
    var s = '', i = 0;
    while (i < bytes.length) {
      var c = bytes[i++];
      if (c < 0x80) s += String.fromCharCode(c);
      else if ((c & 0xe0) === 0xc0) {
        s += String.fromCharCode(((c & 0x1f) << 6) | (bytes[i++] & 63));
      } else if ((c & 0xf0) === 0xe0) {
        s += String.fromCharCode(((c & 0x0f) << 12) | ((bytes[i++] & 63) << 6) | (bytes[i++] & 63));
      } else {
        var cp = (((c & 0x07) << 18) | ((bytes[i++] & 63) << 12) | ((bytes[i++] & 63) << 6) | (bytes[i++] & 63)) - 0x10000;
        s += String.fromCharCode(0xd800 + (cp >> 10), 0xdc00 + (cp & 0x3ff));
      }
    }
    return s;
  }
  function hexLower(bytes) {
    var s = '';
    for (var i = 0; i < bytes.length; i++) s += (bytes[i] < 16 ? '0' : '') + bytes[i].toString(16);
    return s;
  }
  function hexUpperStr(str) { return hexLower(utf8(str)).toUpperCase(); }
  function hexLowerStr(str) { return hexLower(utf8(str)); }
  var B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  function base64(bytes) {
    var s = '', i;
    for (i = 0; i + 2 < bytes.length; i += 3) {
      var n = (bytes[i] << 16) | (bytes[i + 1] << 8) | bytes[i + 2];
      s += B64[(n >> 18) & 63] + B64[(n >> 12) & 63] + B64[(n >> 6) & 63] + B64[n & 63];
    }
    var r = bytes.length - i;
    if (r === 1) {
      var n1 = bytes[i] << 16;
      s += B64[(n1 >> 18) & 63] + B64[(n1 >> 12) & 63] + '==';
    } else if (r === 2) {
      var n2 = (bytes[i] << 16) | (bytes[i + 1] << 8);
      s += B64[(n2 >> 18) & 63] + B64[(n2 >> 12) & 63] + B64[(n2 >> 6) & 63] + '=';
    }
    return s;
  }
  var B64_REV = (function () {
    var rev = {};
    for (var i = 0; i < B64.length; i++) rev[B64.charAt(i)] = i;
    return rev;
  })();
  function base64Decode(str) {
    str = String(str).replace(/[^A-Za-z0-9+/]/g, '');
    var out = [], i;
    for (i = 0; i + 4 <= str.length; i += 4) {
      var n = (B64_REV[str.charAt(i)] << 18) | (B64_REV[str.charAt(i + 1)] << 12) |
              (B64_REV[str.charAt(i + 2)] << 6) | B64_REV[str.charAt(i + 3)];
      out.push((n >> 16) & 255, (n >> 8) & 255, n & 255);
    }
    var r = str.length - i;
    if (r === 2) {
      var n2 = (B64_REV[str.charAt(i)] << 18) | (B64_REV[str.charAt(i + 1)] << 12);
      out.push((n2 >> 16) & 255);
    } else if (r === 3) {
      var n3 = (B64_REV[str.charAt(i)] << 18) | (B64_REV[str.charAt(i + 1)] << 12) |
               (B64_REV[str.charAt(i + 2)] << 6);
      out.push((n3 >> 16) & 255, (n3 >> 8) & 255);
    }
    return new Uint8Array(out);
  }
  var B58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
  function base58(bytes) {
    var zeros = 0;
    while (zeros < bytes.length && bytes[zeros] === 0) zeros++;
    var digits = [0];
    for (var i = zeros; i < bytes.length; i++) {
      var carry = bytes[i];
      for (var j = 0; j < digits.length; j++) {
        carry += digits[j] << 8;
        digits[j] = carry % 58;
        carry = (carry / 58) | 0;
      }
      while (carry > 0) { digits.push(carry % 58); carry = (carry / 58) | 0; }
    }
    var s = '';
    for (var z = 0; z < zeros; z++) s += '1';
    if (!(digits.length === 1 && digits[0] === 0)) {
      for (var k = digits.length - 1; k >= 0; k--) s += B58[digits[k]];
    }
    return s;
  }
  function u64be(n) {
    var out = new Uint8Array(8);
    var hi = Math.floor(n / 4294967296), lo = n >>> 0;
    out[0] = (hi >>> 24) & 255; out[1] = (hi >>> 16) & 255; out[2] = (hi >>> 8) & 255; out[3] = hi & 255;
    out[4] = (lo >>> 24) & 255; out[5] = (lo >>> 16) & 255; out[6] = (lo >>> 8) & 255; out[7] = lo & 255;
    return out;
  }
  function u64le(n) {
    var b = u64be(n), out = new Uint8Array(8);
    for (var i = 0; i < 8; i++) out[i] = b[7 - i];
    return out;
  }
  function be32(n) {
    return new Uint8Array([(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255]);
  }
  function rotl32(x, n) { return ((x << n) | (x >>> (32 - n))) >>> 0; }
  function rotr32(x, n) { return ((x >>> n) | (x << (32 - n))) >>> 0; }
  function rotl8(x, n) { x &= 255; n &= 7; return n === 0 ? x : (((x << n) | (x >> (8 - n))) & 255); }
  function rotr8(x, n) { x &= 255; n &= 7; return n === 0 ? x : (((x >> n) | (x << (8 - n))) & 255); }
  function bswap32(x) {
    return (((x & 255) << 24) | ((x & 0xff00) << 8) | ((x >>> 8) & 0xff00) | (x >>> 24)) >>> 0;
  }

  // ---------- SHA-256 / SHA-256* ----------
  var SHA_K = [
    0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
    0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
    0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,
    0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
    0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,
    0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
    0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,
    0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2];
  function sha256(msg, variant) {
    msg = u8(msg);
    var H = [0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19];
    var bitLen = msg.length * 8;
    var padded = new Uint8Array(((msg.length + 9 + 63) >> 6) << 6);
    padded.set(msg);
    padded[msg.length] = 0x80;
    var hi = Math.floor(bitLen / 4294967296), lo = bitLen >>> 0, L = padded.length;
    padded[L-4] = (lo >>> 24) & 255; padded[L-3] = (lo >>> 16) & 255;
    padded[L-2] = (lo >>> 8) & 255; padded[L-1] = lo & 255;
    padded[L-8] = (hi >>> 24) & 255; padded[L-7] = (hi >>> 16) & 255;
    padded[L-6] = (hi >>> 8) & 255; padded[L-5] = hi & 255;
    var rounds = variant ? 80 : 64;
    var W = new Array(rounds);
    for (var blk = 0; blk < L; blk += 64) {
      var t;
      for (t = 0; t < 16; t++) {
        W[t] = ((padded[blk + t*4] << 24) | (padded[blk + t*4 + 1] << 16) |
                (padded[blk + t*4 + 2] << 8) | padded[blk + t*4 + 3]) >>> 0;
      }
      for (t = 16; t < rounds; t++) {
        var s0 = (rotr32(W[t-15], 7) ^ rotr32(W[t-15], 18) ^ (W[t-15] >>> 3)) >>> 0;
        var s1 = (rotr32(W[t-2], 17) ^ rotr32(W[t-2], 19) ^ (W[t-2] >>> 10)) >>> 0;
        var w = (W[t-16] + s0 + W[t-7] + s1) >>> 0;
        if (variant) w = (w + rotl32(W[t-13], 27)) >>> 0;
        W[t] = w;
      }
      var a=H[0],b=H[1],c=H[2],d=H[3],e=H[4],f=H[5],g=H[6],h=H[7];
      for (t = 0; t < rounds; t++) {
        var K = variant && t >= 64 ? SHA_K[45 + (t - 64)] : SHA_K[t];
        var wt = W[t];
        if (variant && t >= 40) wt = (rotl32(wt, 3) ^ rotl32(wt, 25) ^ wt ^ 0x9e3779b9) >>> 0;
        var S1 = (rotr32(e, 6) ^ rotr32(e, 11) ^ rotr32(e, 25)) >>> 0;
        var ch = ((e & f) ^ (~e & g)) >>> 0;
        var t1 = (h + S1 + ch + K + wt) >>> 0;
        var S0 = (rotr32(a, 2) ^ rotr32(a, 13) ^ rotr32(a, 22)) >>> 0;
        var maj = ((a & b) ^ (a & c) ^ (b & c)) >>> 0;
        var t2 = (S0 + maj) >>> 0;
        h=g; g=f; f=e; e=(d+t1)>>>0; d=c; c=b; b=a; a=(t1+t2)>>>0;
      }
      H[0]=(H[0]+a)>>>0; H[1]=(H[1]+b)>>>0; H[2]=(H[2]+c)>>>0; H[3]=(H[3]+d)>>>0;
      H[4]=(H[4]+e)>>>0; H[5]=(H[5]+f)>>>0; H[6]=(H[6]+g)>>>0; H[7]=(H[7]+h)>>>0;
    }
    var out = new Uint8Array(32);
    for (var i = 0; i < 8; i++) out.set(be32(H[i]), i * 4);
    return out;
  }
  function sha256s(msg) { return sha256(msg, true); }
  function hmacSha256(key, msg) {
    key = u8(key); msg = u8(msg);
    if (key.length > 64) key = sha256(key);
    var ipad = new Uint8Array(64), opad = new Uint8Array(64);
    for (var i = 0; i < 64; i++) {
      var k = i < key.length ? key[i] : 0;
      ipad[i] = k ^ 0x36; opad[i] = k ^ 0x5c;
    }
    return sha256(concat(opad, sha256(concat(ipad, msg))));
  }

  // ---------- MD5 / MD5* ----------
  var MD5_S = [7,12,17,22,7,12,17,22,7,12,17,22,7,12,17,22,
               5,9,14,20,5,9,14,20,5,9,14,20,5,9,14,20,
               4,11,16,23,4,11,16,23,4,11,16,23,4,11,16,23,
               6,10,15,21,6,10,15,21,6,10,15,21,6,10,15,21];
  var MD5_K = [];
  for (var mi = 0; mi < 64; mi++) MD5_K.push(Math.floor(Math.abs(Math.sin(mi + 1)) * 4294967296) >>> 0);
  function md5(msg, variant) {
    msg = u8(msg);
    var A0 = variant ? 0x01234567 : 0x67452301;
    var B0 = variant ? 0x89abcdef : 0xefcdab89;
    var C0 = variant ? 0xfedcba98 : 0x98badcfe;
    var D0 = variant ? 0x76543210 : 0x10325476;
    var bitLen = variant ? (msg.length % 64) * 8 : msg.length * 8;
    var padded = new Uint8Array(((msg.length + 9 + 63) >> 6) << 6);
    padded.set(msg);
    padded[msg.length] = 0x80;
    var lo = bitLen >>> 0, hi = variant ? 0 : Math.floor(bitLen / 4294967296), L = padded.length;
    padded[L-8]=lo&255; padded[L-7]=(lo>>>8)&255; padded[L-6]=(lo>>>16)&255; padded[L-5]=(lo>>>24)&255;
    padded[L-4]=hi&255; padded[L-3]=(hi>>>8)&255; padded[L-2]=(hi>>>16)&255; padded[L-1]=(hi>>>24)&255;
    for (var blk = 0; blk < L; blk += 64) {
      var M = [];
      for (var j = 0; j < 16; j++) {
        M.push((padded[blk+j*4] | (padded[blk+j*4+1]<<8) | (padded[blk+j*4+2]<<16) | (padded[blk+j*4+3]<<24)) >>> 0);
      }
      var A=A0,B=B0,C=C0,D=D0;
      for (var i = 0; i < 64; i++) {
        var F, g;
        if (i < 16)      { F = variant ? (C ^ (D & (B ^ C))) : ((B & C) | (~B & D)); g = i; }
        else if (i < 32) { F = variant ? ((B & C) | (~B & D)) : (C ^ (D & (B ^ C))); g = (5*i + 1) % 16; }
        else if (i < 48) { F = B ^ C ^ D; g = (3*i + 5) % 16; }
        else             { F = variant ? (B ^ (C | ~D)) : (C ^ (B | ~D)); g = (7*i) % 16; }
        F = (F + A + MD5_K[i] + M[g]) >>> 0;
        A = D; D = C; C = B;
        B = (B + rotl32(F, MD5_S[i])) >>> 0;
      }
      A0=(A0+A)>>>0; B0=(B0+B)>>>0; C0=(C0+C)>>>0; D0=(D0+D)>>>0;
    }
    var out = new Uint8Array(16), words = [A0,B0,C0,D0];
    for (var w = 0; w < 4; w++) {
      out[w*4]=words[w]&255; out[w*4+1]=(words[w]>>>8)&255;
      out[w*4+2]=(words[w]>>>16)&255; out[w*4+3]=(words[w]>>>24)&255;
    }
    return out;
  }
  function md5s(msg) { return md5(msg, true); }

  // ---------- AES-256-GCM ----------
  var AES_SBOX = (function () {
    function gfMul(a, b) {
      var p = 0;
      for (var i = 0; i < 8; i++) {
        if (b & 1) p ^= a;
        var hiBit = a & 0x80;
        a = (a << 1) & 255;
        if (hiBit) a ^= 0x1b;
        b >>= 1;
      }
      return p;
    }
    var sbox = new Array(256);
    for (var i = 0; i < 256; i++) {
      var inv = 0;
      if (i !== 0) {
        inv = 1;
        for (var e = 0; e < 254; e++) inv = gfMul(inv, i);
      }
      var s = inv ^ rotl8(inv, 1) ^ rotl8(inv, 2) ^ rotl8(inv, 3) ^ rotl8(inv, 4) ^ 0x63;
      sbox[i] = s & 255;
    }
    return sbox;
  })();
  function aes256ExpandKey(key) {
    var w = [];
    for (var i = 0; i < 32; i++) w.push(key[i]);
    var rcon = 1;
    for (var word = 8; word < 60; word++) {
      var t = w.slice((word - 1) * 4, word * 4);
      if (word % 8 === 0) {
        t = [AES_SBOX[t[1]] ^ rcon, AES_SBOX[t[2]], AES_SBOX[t[3]], AES_SBOX[t[0]]];
        rcon = ((rcon << 1) ^ (rcon & 0x80 ? 0x1b : 0)) & 255;
      } else if (word % 8 === 4) {
        t = [AES_SBOX[t[0]], AES_SBOX[t[1]], AES_SBOX[t[2]], AES_SBOX[t[3]]];
      }
      for (var j = 0; j < 4; j++) w.push(w[(word - 8) * 4 + j] ^ t[j]);
    }
    return w;
  }
  function aesEncryptBlock(roundKeys, input) {
    var s = new Array(16), i, r, c;
    for (i = 0; i < 16; i++) s[i] = input[i] ^ roundKeys[i];
    function xtime(x) { return ((x << 1) ^ (x & 0x80 ? 0x1b : 0)) & 255; }
    for (var round = 1; round <= 14; round++) {
      for (i = 0; i < 16; i++) s[i] = AES_SBOX[s[i]];
      var t = s.slice();
      for (r = 0; r < 4; r++)
        for (c = 0; c < 4; c++)
          s[c*4 + r] = t[((c + r) % 4) * 4 + r];
      if (round < 14) {
        for (c = 0; c < 4; c++) {
          var a0=s[c*4], a1=s[c*4+1], a2=s[c*4+2], a3=s[c*4+3];
          s[c*4]   = xtime(a0) ^ (xtime(a1) ^ a1) ^ a2 ^ a3;
          s[c*4+1] = a0 ^ xtime(a1) ^ (xtime(a2) ^ a2) ^ a3;
          s[c*4+2] = a0 ^ a1 ^ xtime(a2) ^ (xtime(a3) ^ a3);
          s[c*4+3] = (xtime(a0) ^ a0) ^ a1 ^ a2 ^ xtime(a3);
        }
      }
      for (i = 0; i < 16; i++) s[i] ^= roundKeys[round * 16 + i];
    }
    return new Uint8Array(s);
  }
  function ghash(h, data) {
    // data: multiple-of-16 padded ciphertext; returns 16B
    function mul(x, y) {
      var z = new Uint8Array(16), v = new Uint8Array(y);
      for (var i = 0; i < 128; i++) {
        if ((x[i >> 3] >> (7 - (i & 7))) & 1) {
          for (var j = 0; j < 16; j++) z[j] ^= v[j];
        }
        var lsb = v[15] & 1;
        for (var k = 15; k > 0; k--) v[k] = ((v[k] >> 1) | ((v[k-1] & 1) << 7)) & 255;
        v[0] >>= 1;
        if (lsb) v[0] ^= 0xe1;
      }
      return z;
    }
    var y = new Uint8Array(16);
    for (var blk = 0; blk < data.length; blk += 16) {
      for (var i = 0; i < 16; i++) y[i] ^= data[blk + i];
      y = mul(y, h);
    }
    return y;
  }
  function aesGcmEncrypt(key, nonce, plain) {
    var rk = aes256ExpandKey(key);
    var h = aesEncryptBlock(rk, new Uint8Array(16));
    var j0 = concat(nonce, new Uint8Array([0,0,0,1]));
    var ct = new Uint8Array(plain.length);
    var counter = new Uint8Array(j0);
    for (var off = 0; off < plain.length; off += 16) {
      var ctrVal = ((counter[12]<<24)|(counter[13]<<16)|(counter[14]<<8)|counter[15]) >>> 0;
      ctrVal = (ctrVal + 1) >>> 0;
      counter[12]=(ctrVal>>>24)&255; counter[13]=(ctrVal>>>16)&255;
      counter[14]=(ctrVal>>>8)&255; counter[15]=ctrVal&255;
      var ks = aesEncryptBlock(rk, counter);
      var n = Math.min(16, plain.length - off);
      for (var i = 0; i < n; i++) ct[off + i] = plain[off + i] ^ ks[i];
    }
    var paddedCt = new Uint8Array(((ct.length + 15) >> 4) << 4);
    paddedCt.set(ct);
    var lenBlock = concat(u64be(0), u64be(ct.length * 8));
    var s = ghash(h, concat(paddedCt, lenBlock));
    var ej0 = aesEncryptBlock(rk, j0);
    var tag = new Uint8Array(16);
    for (var t = 0; t < 16; t++) tag[t] = s[t] ^ ej0[t];
    return concat(ct, tag);
  }
  function aesGcmDecrypt(key, nonce, ctWithTag) {
    // 解密方向（encrypt 的逆操作，复用 aesEncryptBlock / ghash）：先验 tag 再解密。
    if (ctWithTag.length < 16) throw new Error('ciphertext too short');
    var rk = aes256ExpandKey(key);
    var h = aesEncryptBlock(rk, new Uint8Array(16));
    var j0 = concat(nonce, new Uint8Array([0, 0, 0, 1]));
    var ct = ctWithTag.subarray(0, ctWithTag.length - 16);
    var tag = ctWithTag.subarray(ctWithTag.length - 16);
    var paddedCt = new Uint8Array(((ct.length + 15) >> 4) << 4);
    paddedCt.set(ct);
    var lenBlock = concat(u64be(0), u64be(ct.length * 8));
    var s = ghash(h, concat(paddedCt, lenBlock));
    var ej0 = aesEncryptBlock(rk, j0);
    for (var t = 0; t < 16; t++) {
      if ((s[t] ^ ej0[t]) !== tag[t]) throw new Error('GCM tag mismatch');
    }
    var pt = new Uint8Array(ct.length);
    var counter = new Uint8Array(j0);
    for (var off = 0; off < ct.length; off += 16) {
      var ctrVal = ((counter[12] << 24) | (counter[13] << 16) | (counter[14] << 8) | counter[15]) >>> 0;
      ctrVal = (ctrVal + 1) >>> 0;
      counter[12] = (ctrVal >>> 24) & 255; counter[13] = (ctrVal >>> 16) & 255;
      counter[14] = (ctrVal >>> 8) & 255; counter[15] = ctrVal & 255;
      var ks = aesEncryptBlock(rk, counter);
      var n = Math.min(16, ct.length - off);
      for (var i = 0; i < n; i++) pt[off + i] = ct[off + i] ^ ks[i];
    }
    return pt;
  }

  // ---------- ChaCha20-Poly1305 ----------
  function chachaBlock(key, nonce, counter) {
    var consts = utf8('expand 32-byte k');
    var st = new Array(16), i;
    function le32(b, o) { return (b[o] | (b[o+1]<<8) | (b[o+2]<<16) | (b[o+3]<<24)) >>> 0; }
    for (i = 0; i < 4; i++) st[i] = le32(consts, i * 4);
    for (i = 0; i < 8; i++) st[4 + i] = le32(key, i * 4);
    st[12] = counter >>> 0;
    for (i = 0; i < 3; i++) st[13 + i] = le32(nonce, i * 4);
    var x = st.slice();
    function qr(a, b, c, d) {
      x[a] = (x[a] + x[b]) >>> 0; x[d] = rotl32(x[d] ^ x[a], 16);
      x[c] = (x[c] + x[d]) >>> 0; x[b] = rotl32(x[b] ^ x[c], 12);
      x[a] = (x[a] + x[b]) >>> 0; x[d] = rotl32(x[d] ^ x[a], 8);
      x[c] = (x[c] + x[d]) >>> 0; x[b] = rotl32(x[b] ^ x[c], 7);
    }
    for (var round = 0; round < 10; round++) {
      qr(0,4,8,12); qr(1,5,9,13); qr(2,6,10,14); qr(3,7,11,15);
      qr(0,5,10,15); qr(1,6,11,12); qr(2,7,8,13); qr(3,4,9,14);
    }
    var out = new Uint8Array(64);
    for (i = 0; i < 16; i++) {
      var v = (x[i] + st[i]) >>> 0;
      out[i*4]=v&255; out[i*4+1]=(v>>>8)&255; out[i*4+2]=(v>>>16)&255; out[i*4+3]=(v>>>24)&255;
    }
    return out;
  }
  function poly1305Mac(msg, key32) {
    // BigInt-free: 26-bit limbs would be long; use schoolbook with 16-bit limbs.
    // r clamped, s = key[16:32]
    var rBytes = new Uint8Array(key32.subarray(0, 16));
    rBytes[3] &= 15; rBytes[7] &= 15; rBytes[11] &= 15; rBytes[15] &= 15;
    rBytes[4] &= 252; rBytes[8] &= 252; rBytes[12] &= 252;
    function toLimbs(bytes) { // little-endian 16-bit limbs
      var limbs = [];
      for (var i = 0; i < bytes.length; i += 2)
        limbs.push(bytes[i] | ((bytes[i+1] || 0) << 8));
      return limbs;
    }
    function addLimbs(a, b) {
      var out = [], carry = 0, n = Math.max(a.length, b.length);
      for (var i = 0; i < n; i++) {
        var v = (a[i] || 0) + (b[i] || 0) + carry;
        out.push(v & 0xffff); carry = v >> 16;
      }
      if (carry) out.push(carry);
      return out;
    }
    function mulLimbs(a, b) {
      var out = new Array(a.length + b.length).fill(0);
      for (var i = 0; i < a.length; i++) {
        var carry = 0;
        for (var j = 0; j < b.length; j++) {
          var v = out[i+j] + a[i] * b[j] + carry;
          out[i+j] = v % 65536;
          carry = Math.floor(v / 65536);
        }
        var k = i + b.length;
        while (carry) {
          var v2 = out[k] + carry;
          out[k] = v2 % 65536;
          carry = Math.floor(v2 / 65536);
          k++;
        }
      }
      while (out.length > 1 && out[out.length-1] === 0) out.pop();
      return out;
    }
    // p = 2^130 - 5, limbs: 0xfffb, then 0xffff *7, 0x0003 (bits 128..129)
    var P = [0xfffb,0xffff,0xffff,0xffff,0xffff,0xffff,0xffff,0xffff,0x0003];
    function cmpLimbs(a, b) {
      var n = Math.max(a.length, b.length);
      for (var i = n - 1; i >= 0; i--) {
        if ((a[i]||0) !== (b[i]||0)) return (a[i]||0) < (b[i]||0) ? -1 : 1;
      }
      return 0;
    }
    function subLimbs(a, b) {
      var out = [], borrow = 0;
      for (var i = 0; i < a.length; i++) {
        var v = a[i] - (b[i] || 0) - borrow;
        if (v < 0) { v += 65536; borrow = 1; } else borrow = 0;
        out.push(v);
      }
      while (out.length > 1 && out[out.length-1] === 0) out.pop();
      return out;
    }
    function modP(a) {
      // fold high limbs: 2^130 = 5 (mod p); limb index 8 holds bits 128.., value v8:
      // contribution = (v8 >> 2) * 5 at low, plus (v8 & 3) << 128
      var guard = 0;
      while ((a.length > 9 || (a.length === 9 && a[8] > 3) || cmpLimbs(a, P) >= 0) && guard++ < 100) {
        if (a.length > 8) {
          var hi = a.slice(8); // bits >=128
          var lo = a.slice(0, 8);
          // hi * 2^128 = ((hi>>2)*5 + (hi&3)*2^128); compute hiVal = hi as integer, split
          var hiLow2 = (hi[0] || 0) & 3;
          var hiShifted = []; // hi >> 2
          var carry = 0;
          for (var i = hi.length - 1; i >= 0; i--) {
            var cur = (carry << 16) | hi[i];
            hiShifted[i] = Math.floor(cur / 4);
            carry = cur % 4;
          }
          while (hiShifted.length > 1 && hiShifted[hiShifted.length-1] === 0) hiShifted.pop();
          var add = mulLimbs(hiShifted, [5]);
          a = addLimbs(lo, add);
          if (hiLow2) {
            var top = new Array(9).fill(0); top[8] = hiLow2;
            a = addLimbs(a, top);
          }
        }
        while (cmpLimbs(a, P) >= 0) a = subLimbs(a, P);
      }
      return a;
    }
    var r = toLimbs(rBytes);
    var acc = [0];
    for (var off = 0; off < msg.length; off += 16) {
      var block = msg.subarray(off, Math.min(off + 16, msg.length));
      var limbs = toLimbs(block);
      // append 1 byte after block
      var pos = block.length;
      if (pos % 2 === 0) limbs[pos/2] = (limbs[pos/2] || 0) | 1;
      else limbs[(pos-1)/2] |= 0x100;
      acc = modP(mulLimbs(addLimbs(acc, limbs), r));
    }
    var s = toLimbs(key32.subarray(16, 32));
    var total = addLimbs(acc, s);
    var out = new Uint8Array(16);
    for (var i = 0; i < 8; i++) {
      var v = total[i] || 0;
      out[i*2] = v & 255; out[i*2+1] = (v >> 8) & 255;
    }
    return out;
  }
  function chachaPolyEncrypt(key, nonce, plain) {
    var polyKey = chachaBlock(key, nonce, 0).subarray(0, 32);
    var ct = new Uint8Array(plain.length);
    var counter = 1;
    for (var off = 0; off < plain.length; off += 64) {
      var ks = chachaBlock(key, nonce, counter++);
      var n = Math.min(64, plain.length - off);
      for (var i = 0; i < n; i++) ct[off + i] = plain[off + i] ^ ks[i];
    }
    var padLen = (16 - (ct.length % 16)) % 16;
    var macData = concat(ct, new Uint8Array(padLen), u64le(0), u64le(ct.length));
    var tag = poly1305Mac(macData, polyKey);
    return concat(ct, tag);
  }

  // ---------- RC4 variant ----------
  function rc4Variant(key, drop, data) {
    var S = new Array(256), i, j;
    for (i = 0; i < 256; i++) S[i] = i;
    for (var round = 0; round < 8; round++) {
      j = 0;
      for (i = 0; i < 256; i++) {
        j = (j + S[i] + key[i % key.length]) & 255;
        var tmp = S[i]; S[i] = S[j]; S[j] = tmp;
      }
    }
    var a = 0, b = 0;
    function nextByte() {
      a = (a + 1) & 255;
      b = (b + S[a]) & 255;
      var tmp = S[a]; S[a] = S[b]; S[b] = tmp;
      return S[(S[a] + S[b]) & 255];
    }
    for (i = 0; i < drop; i++) nextByte();
    var out = new Uint8Array(data.length);
    for (i = 0; i < data.length; i++) out[i] = data[i] ^ nextByte();
    return out;
  }

  // ---------- f60 ----------
  function f60(inp, aux) {
    inp = u8(inp); aux = u8(aux);
    var i, round;
    var A = [];
    for (i = 0; i < inp.length; i++) {
      var t = inp[i] + i;
      var v = (t << 3) | ((t & 224) >> 5);
      A.push(((v * -99) ^ -75) & 255);
    }
    var sum = 0;
    for (i = 0; i < inp.length; i++) sum += inp[i];
    var x = (Math.imul(sum, 1812433253) + 1) >>> 0;
    if (inp.length === 0) x = 1;
    while (A.length < 32) {
      x = (Math.imul(x, 1103515245) + 12345) >>> 0;
      A.push((x >>> 16) & 255);
    }
    // 3 rounds Murmur block mix + chain
    for (round = 0; round < 3; round++) {
      for (var blk = 0; blk + 4 <= A.length; blk += 4) {
        var w = (A[blk] | (A[blk+1] << 8) | (A[blk+2] << 16) | (A[blk+3] << 24)) >>> 0;
        w = bswap32(w);
        w = Math.imul(w, 0xcc9e2d51) >>> 0;
        w = rotl32(w, 15);
        w = Math.imul(w, 0x1b873593) >>> 0;
        w = (w ^ 0xe6546b64) >>> 0;
        w = bswap32(w);
        A[blk] = w & 255; A[blk+1] = (w >>> 8) & 255;
        A[blk+2] = (w >>> 16) & 255; A[blk+3] = (w >>> 24) & 255;
      }
      for (i = 1; i < A.length; i++) A[i] = (A[i] ^ rotl8(A[i-1], 2)) & 255;
    }
    var B64;
    if (A.length > 64) {
      B64 = new Uint8Array(64);
      B64.set(sha256s(new Uint8Array(A)));
    } else {
      B64 = new Uint8Array(64);
      B64.set(new Uint8Array(A));
    }
    var X = sha256s(B64);
    var Y = sha256s(X);
    var C = new Uint8Array(32);
    for (i = 0; i < 32; i++) C[i] = X[i] ^ rotl8(Y[31 - i], 5);
    for (i = 0; i < 32; i++) C[i] = rotl8(C[i] + 7 * i, 1) ^ 0xaa;
    var P = new Uint8Array(64), Q = new Uint8Array(64);
    for (i = 0; i < 64; i++) {
      P[i] = ((27 * i) ^ rotl8(C[i & 31] + (B64[i] ^ 42), i % 7)) & 255;
      Q[i] = ((55 * i) ^ rotr8((B64[i] ^ 127) - C[i & 31], i % 5)) & 255;
    }
    function transform129(data, seed) {
      var out = new Uint8Array(data.length);
      for (var k = 0; k < data.length; k++) {
        out[k] = ((k + 69) ^ (rotl8(data[k] + C[(k + 17 * seed) & 31], (k + seed) % 7) * (seed - 101))) & 255;
      }
      return out;
    }
    var Pp = transform129(P, 0);
    var Qp = transform129(Q, 1);
    var D = new Uint8Array(aux);
    for (round = 0; round < 3; round++) {
      for (i = 0; i < D.length; i++) {
        D[i] = rotl8(D[i] + C[(29 * round + 13 * i) & 31], (i + round) & 7) ^ ((119 * round) & 255);
      }
      for (var j = 1; j < D.length; j++) {
        var idx = (round + 3 * j) % D.length;
        var tmp = D[j]; D[j] = D[idx]; D[idx] = tmp;
      }
    }
    var E = sha256s(concat(Pp, D));
    for (round = 0; round < 3; round++) {
      for (i = 0; i < 32; i++) {
        E[i] = (rotr8(E[i] - C[(11 * round + i) & 31], (round + 2 * i) % 7) ^ (round - 120)) & 255;
      }
      for (var blk2 = 0; blk2 < 32; blk2 += 4) {
        var w2 = (E[blk2] | (E[blk2+1] << 8) | (E[blk2+2] << 16) | (E[blk2+3] << 24)) >>> 0;
        w2 = bswap32(w2);
        w2 = rotl32(Math.imul(w2, 0x85ebca6b) >>> 0, 9);
        w2 = (w2 ^ 0xc2b2ae35) >>> 0;
        w2 = bswap32(w2);
        E[blk2] = w2 & 255; E[blk2+1] = (w2 >>> 8) & 255;
        E[blk2+2] = (w2 >>> 16) & 255; E[blk2+3] = (w2 >>> 24) & 255;
      }
    }
    var F = sha256s(concat(Qp, E));
    var out = new Uint8Array(32);
    for (i = 0; i < 32; i++) {
      out[i] = ((C[i] - i) & 255) ^ rotl8(C[31 - i] + F[i], 5);
    }
    out.reverse();
    return out;
  }

  // ---------- e() ----------
  // cfg: {method, url, baseURL, data(string), auth(string, may be ''), ua, host, headerTs, now, R1, R2}
  function eCompute(cfg) {
    var method = cfg.method.toUpperCase();
    var fullUrl = cfg.baseURL + cfg.url;
    var authBytes = utf8(cfg.auth || '');
    var uaBytes = utf8(cfg.ua);
    var in1 = sha256s(utf8(cfg.host + fullUrl));
    var out1 = f60(in1, concat(md5(utf8(method)), sha256(uaBytes)));
    var xyKey = concat(sha256(concat(sha256(uaBytes), md5(utf8(method)))), out1);
    var xy48 = rc4Variant(xyKey, 1024, concat(md5s(u64be(cfg.headerTs)), in1));
    var key1 = sha256(md5(concat(out1, xy48)));
    var A = sha256s(concat(utf8(base64(utf8(method))), md5(uaBytes)));
    var B = md5s(concat(sha256s(u64be(cfg.now)), utf8(hexLowerStr(cfg.host + fullUrl)), authBytes));
    var hmacKey = sha256(B.subarray(12, 16));
    var msg28 = chachaPolyEncrypt(A, B.subarray(0, 12), cfg.R1);
    var key2 = hmacSha256(hmacKey, msg28);
    var aux84 = concat(cfg.R2, key1, utf8(hexUpperStr(method)), sha256s(utf8(fullUrl)), authBytes);
    var out2 = f60(sha256(u64be(cfg.headerTs)), aux84);
    var nonce2 = md5(out2).subarray(0, 12);
    var aux120 = concat(cfg.R2, sha256(utf8(method)), utf8(hexLowerStr(fullUrl)), md5s(uaBytes));
    var out3 = f60(sha256s(nonce2), aux120);
    var nonce1 = md5(out3).subarray(0, 12);
    var plain1 = concat(u64le(cfg.now), u64le(12), cfg.R1);
    var ct1 = aesGcmEncrypt(key1, nonce1, plain1);
    var b58 = base58(cfg.R2);
    var s = '1' + base64(concat(ct1, utf8(b58), new Uint8Array([b58.length])));
    // d: reorder data bytes by key_i then AES-GCM
    var dataBytes = utf8(cfg.data);
    var inner = sha256(authBytes);
    var order = [];
    for (var i = 0; i < dataBytes.length; i++) {
      var kh = sha256(concat(inner, be32(i)));
      var ki = ((kh[0] << 24) | (kh[1] << 16) | (kh[2] << 8) | kh[3]) >>> 0;
      order.push([ki, i]);
    }
    order.sort(function (p, q) { return p[0] < q[0] ? -1 : (p[0] > q[0] ? 1 : 0); });
    var reordered = new Uint8Array(dataBytes.length);
    for (var j = 0; j < order.length; j++) reordered[j] = dataBytes[order[j][1]];
    var d = base64(aesGcmEncrypt(key2, nonce2, reordered));
    return { s: s, d: d };
  }

  // ---------- d(): 响应解密（纯 JS 复刻站点 WASM d()，无 WebCrypto 依赖） ----------
  // 输入与站点拦截器一致：host / 完整 URL / 方法大写 / UA / Authorization 原值 /
  // 该次请求的 X-Timestamp / 响应头 x-signature（'1' + base64(57 字节)）/
  // 响应体 resp.data（base64 密文）。
  // 两段解密：① x-signature 解出 41 字节 pt1（密钥材料，不是 JSON）；
  // ② 由 pt1 派生第二组 key/nonce 再解响应体，得到真正 JSON。
  // 任何一步失败抛错，由调用方静默回落。
  function deriveKeyNonce(o) {
    var tsBE = u64be(o.ts);
    var md5ts = md5(tsBE);
    var md5url = md5(utf8(o.url));
    var md5ua = md5(utf8(o.ua));
    var shaTs = sha256(tsBE);
    var b64ts = base64(tsBE);
    var A16 = md5s(concat(utf8(o.host), utf8(o.url)));
    var sUA = sha256s(utf8(o.ua));
    var B16 = sUA.subarray(0, 16);
    var T16 = sUA.subarray(16, 32);
    var sM = sha256s(utf8(o.method));
    var X = sM.subarray(0, 16);
    var Y = sM.subarray(16, 32);
    var T32 = concat(A16, B16);
    var key1 = sha256(concat(T32, T16));
    var hmac1msg = base64(concat(md5ts, utf8(hexLowerStr(o.method))));
    var AES = hmacSha256(key1, utf8(hmac1msg));
    var hmac2msg = concat(AES, md5url, utf8(b64ts), utf8(o.auth));
    var HMAC2 = hmacSha256(sha256(utf8(o.ua)), hmac2msg);
    var hmac2Hex = hexLower(HMAC2);
    var v92 = concat(utf8(hmac2Hex.slice(0, 12)), md5ua, shaTs, X, Y);
    var nonceFull = hmacSha256(sha256(AES), utf8(base64(v92)));
    return { AES: AES, nonce: nonceFull.subarray(0, 12), hmac2Hex: hmac2Hex };
  }
  function sigToCt(sig) {
    var ct = new Uint8Array(sig.length);
    ct[0] = 0xd4 | (sig[0] >> 6);
    for (var i = 1; i < sig.length; i++) ct[i] = ((sig[i - 1] << 2) & 0xff) | (sig[i] >> 6);
    return ct;
  }
  // 第二组 key/nonce：由第一段明文 pt1（41 字节）派生。
  // X = SHA256(pt1[0:8])；S = SHA256*( base64(host+URL) ‖ X ‖ pt1[8:41] )（129 字节）；
  // HMAC key = SHA256(S)；key2 = HMAC-SHA256(HMAC key, base64( base64(method) ‖ MD5(UA) ‖ auth ))；
  // nonce2 = HMAC#2 十六进制前 12 位 ASCII（即 v92 开头）。
  function deriveBodyKey(o, pt1, hmac2Hex) {
    if (!pt1 || (pt1.length !== 41 && pt1.length !== 20)) throw new Error('pt1 must be 41 or 20 bytes, got ' + (pt1 ? pt1.length : pt1));
    var X = sha256(pt1.subarray(0, 8));
    var sIn = concat(utf8(base64(concat(utf8(o.host), utf8(o.url)))), X, pt1.subarray(8));
    var S = sha256s(sIn);
    var hmacKey = sha256(S);
    var preMsg = concat(utf8(base64(utf8(o.method))), md5(utf8(o.ua)), utf8(o.auth));
    var key2 = hmacSha256(hmacKey, utf8(base64(preMsg)));
    var iv2 = utf8(hmac2Hex.slice(0, 12));
    return { key: key2, nonce: iv2 };
  }
  function decryptResponse(o) {
    var d = deriveKeyNonce(o);
    var sig = o.sig;
    var shifted = false;
    if (typeof sig === 'string') {
      // 真机验证（2026-12-08，本地 WASM oracle 双探针）：
      // x-signature 带 '1' 前缀时，去掉 '1' 再 base64 解码、经 sigToCt 移位才得到密文；
      // 不带 '1' 时（真机 48 字符签名），base64 解码后就是密文原样，不移位。
      if (sig.charAt(0) === '1') { sig = sig.slice(1); shifted = true; }
      sig = base64Decode(sig);
    }
    var ct = shifted ? sigToCt(sig) : sig;
    var pt1;
    try { pt1 = aesGcmDecrypt(d.AES, d.nonce, ct); } catch (e) { throw new Error('stage1: ' + (e && e.message ? e.message : e)); }
    var b2 = deriveBodyKey(o, pt1, d.hmac2Hex);
    var body = o.body;
    if (typeof body === 'string') {
      body = body.trim();
      if (body.charAt(0) === '"') { try { body = JSON.parse(body); } catch (e) {} }
    }
    var bodyBytes = base64Decode(body);
    try { return aesGcmDecrypt(b2.key, b2.nonce, bodyBytes); } catch (e) { throw new Error('stage2: ' + (e && e.message ? e.message : e)); }
  }

  var INFO_BASE = 'https://' + HOST + '/api';
  var INFO_URL = INFO_BASE + '/user/info';
  var INFO_URL_REL = '/api/user/info'; // 解密只认相对路径（见 relurl 修复），请求仍走完整地址
  // 签到成功后取总积分：GET /user/info（同款 e() 加密），用该次请求的
  // X-Timestamp、响应头 x-signature 与响应体两段解密。任何一步失败返回 null，
  // 调用方静默回落到不带积分的通知，绝不影响签到显示。
  function fetchPoints(auth, cf, ua, cb) {
    try {
      var headerTs = Date.now();
      var res = eCompute({
        method: 'GET', url: '/user/info', baseURL: INFO_BASE, data: '',
        auth: auth, ua: ua, host: HOST, headerTs: headerTs, now: Date.now(),
        R1: random12(), R2: random12()
      });
      var headers = {
        'Authorization': auth,
        'X-Timestamp': String(headerTs),
        'X-Signature': res.s,
        'User-Agent': ua,
        'Accept': '*/*',
        'Accept-Language': 'zh-CN,zh-Hans;q=0.9',
        'Origin': 'https://www.iios.club',
        'Referer': 'https://www.iios.club/'
      };
      if (cf) headers['Cookie'] = 'cf_clearance=' + cf;
      $httpClient.get({ url: INFO_URL, headers: headers, timeout: 30, policy: 'DIRECT', 'auto-cookie': false, 'auto-redirect': false }, function (error, response, data) {
        if (error || !response) { cb(null); return; }
        try {
          var sig = headerValue(response.headers, 'x-signature');
          if (!sig) { cb(null); return; }
          var pt = decryptResponse({
            host: HOST, url: INFO_URL_REL, method: 'GET', ua: ua, auth: auth, ts: headerTs, sig: sig, body: data
          });
          var obj = JSON.parse(utf8Decode(pt));
          var pts = obj && obj.result ? obj.result.points : undefined;
          cb(typeof pts === 'number' ? pts : null);
        } catch (e) { cb(null); }
      });
    } catch (e) { cb(null); }
  }
  // /task 签到响应的 result.points 是本次签到所得积分（不是总积分）。
  // 响应同样是两段加密，用相对路径 /api/task + POST 解。任何一步失败返回 null，
  // 调用方只当没有今日积分，不影响签到与总积分显示。
  function decryptTaskPoints(response, data, auth, ua, headerTs) {
    try {
      var sig = headerValue(response.headers, 'x-signature');
      if (!sig || !data) return null;
      var pt = decryptResponse({ host: HOST, url: '/api/task', method: 'POST', ua: ua, auth: auth, ts: headerTs, sig: sig, body: data });
      var obj = JSON.parse(utf8Decode(pt));
      if (obj && typeof obj.token === 'string' && obj.token) { var nt = obj.token.replace(/^Basic\s+/i, ''); if (nt && $persistentStore.read(STORE_TOKEN) !== nt) $persistentStore.write(nt, STORE_TOKEN); }
      var pts = obj && obj.result ? obj.result.points : undefined;
      return (typeof pts === 'number') ? pts : null;
    } catch (e) { return null; }
  }
  function readTodayPoints() {
    var today = beijingDate(Date.now());
    if (($persistentStore.read(STORE_TODAY_POINTS_DATE) || '') !== today) return null;
    var v = parseInt($persistentStore.read(STORE_TODAY_POINTS) || '', 10);
    return isNaN(v) ? null : v;
  }
  function postWithPoints(baseLine, earned, auth, cf, ua, elapsed) {
    var line = baseLine;
    var saved = parseInt($persistentStore.read(STORE_POINTS) || '', 10);
    var today = beijingDate(Date.now());
    var totalDate = $persistentStore.read(STORE_TOTAL_DATE) || '';
    // 自动刷新总积分：今天第一次拿到当日所得积分时，总积分 = 存的总积分 + 今日所得，并存回
    if (typeof earned === 'number' && totalDate !== today && !isNaN(saved)) {
      var newTotal = saved + earned;
      $persistentStore.write(String(newTotal), STORE_POINTS);
      $persistentStore.write(today, STORE_TOTAL_DATE);
      saved = newTotal;
    }
    if (!isNaN(saved)) line += ' | 总积分 ' + saved;
    $notification.post('iios.Club 签到', line, '');
    console.log('\n📣 系统通知:\niios.Club 签到\n\n' + line + '\n{}');
    console.log('\n🚩 执行结束！\n⏱ ' + elapsed + ' 秒');
    $done({});
  }

  function random12() {
    var out = new Uint8Array(12);
    if (typeof crypto !== 'undefined' && crypto && crypto.getRandomValues) {
      crypto.getRandomValues(out);
    } else {
      for (var i = 0; i < 12; i++) out[i] = Math.floor(Math.random() * 256);
    }
    return out;
  }

  function parseArgument(arg) {
    var out = {};
    if (!arg) return out;
    if (typeof arg === 'object') return arg;
    String(arg).split('&').forEach(function (pair) {
      var idx = pair.indexOf('=');
      if (idx > 0) out[pair.slice(0, idx).trim()] = pair.slice(idx + 1).trim();
    });
    return out;
  }

  // expose for Node verification harness
  if (typeof globalThis !== 'undefined') {
    globalThis.__iios = {
      eCompute: eCompute, sha256: sha256, sha256s: sha256s, md5: md5, md5s: md5s,
      hmacSha256: hmacSha256, aesGcmEncrypt: aesGcmEncrypt,
      chachaPolyEncrypt: chachaPolyEncrypt, rc4Variant: rc4Variant,
      f60: f60, base58: base58, base64: base64, utf8: utf8, hexLower: hexLower,
      base64Decode: base64Decode, utf8Decode: utf8Decode,
      aesGcmDecrypt: aesGcmDecrypt, deriveKeyNonce: deriveKeyNonce,
      sigToCt: sigToCt, decryptResponse: decryptResponse,
      deriveBodyKey: deriveBodyKey
    };
  }

  var STORE_TOKEN = 'iios.club.token';
  var STORE_CF = 'iios.club.cf_clearance';
  var STORE_UA = 'iios.club.user_agent';
  var STORE_COOKIE = 'iios.club.cookie';
  var STORE_POINTS = 'iios.club.total_points';
  var STORE_TOTAL_DATE = 'iios.club.total_points_date';
  var STORE_TODAY_POINTS = 'iios.club.today_points';
  var STORE_TODAY_POINTS_DATE = 'iios.club.today_points_date';

  function headerValue(headers, name) {
    if (!headers) return '';
    var lower = name.toLowerCase();
    for (var k in headers) {
      if (k.toLowerCase() === lower) return headers[k] || '';
    }
    return '';
  }

  function capture() {
    var headers = (typeof $request !== 'undefined' && $request.headers) || {};
    var auth = headerValue(headers, 'Authorization');
    var cookie = headerValue(headers, 'Cookie');
    var ua = headerValue(headers, 'User-Agent');
    // 去压缩：站方回 br 时 Surge 交给 http-response 脚本的 body 是空的，
    // 直接要不压缩（identity），响应就是明文，抓取才有内容可解。
    // 注意：改了 headers 必须经 $done({headers}) 发出去，调 $done({}) 等于没改。
    for (var k in headers) {
      if (k.toLowerCase() === 'accept-encoding') headers[k] = 'identity';
    }
    var token = auth.replace(/^Basic\s+/i, '');
    var m = cookie.match(/(?:^|;\s*)cf_clearance=([^;]+)/);
    var cf = m ? m[1] : '';
    if (token && $persistentStore.read(STORE_TOKEN) !== token) {
      $persistentStore.write(token, STORE_TOKEN);
    }
    if (cf && $persistentStore.read(STORE_CF) !== cf) {
      $persistentStore.write(cf, STORE_CF);
    }
    if (ua && $persistentStore.read(STORE_UA) !== ua) {
      $persistentStore.write(ua, STORE_UA);
    }
    if (cookie && $persistentStore.read(STORE_COOKIE) !== cookie) {
      $persistentStore.write(cookie, STORE_COOKIE);
    }
    // 注意：改了 headers 必须经 $done({headers}) 发出去，只改 $request.headers
    // 再调 $done({}) 等于原样放行，改动根本到不了服务器（这就是之前还回 br 的原因）。
    $done({headers: headers});
  }

  function mask(v) {
    if (!v) return '未保存';
    if (v.length <= 8) return v.slice(0, 2) + '****（共' + v.length + '位）';
    return v.slice(0, 4) + '****' + v.slice(-4) + '（共' + v.length + '位）';
  }

  function usableArg(v) {
    return v && v !== '请填写' ? v : '';
  }

  function beijingTime(ts) {
    var d = new Date(ts + 8 * 3600 * 1000);
    function p(n) { return (n < 10 ? '0' : '') + n; }
    return p(d.getUTCHours()) + ':' + p(d.getUTCMinutes()) + ':' + p(d.getUTCSeconds());
  }

  var STORE_STREAK = 'iios.club.streak';
  var STORE_STREAK_DATE = 'iios.club.streak_date';

  function beijingDate(ts) {
    var d = new Date(ts + 8 * 3600 * 1000);
    function p(n) { return (n < 10 ? '0' : '') + n; }
    return d.getUTCFullYear() + '-' + p(d.getUTCMonth() + 1) + '-' + p(d.getUTCDate());
  }

  function recordSuccessDay() {
    var today = beijingDate(Date.now());
    var last = $persistentStore.read(STORE_STREAK_DATE) || '';
    var streak = parseInt($persistentStore.read(STORE_STREAK) || '0', 10);
    if (isNaN(streak)) streak = 0;
    if (last === today) return streak;
    var y = new Date(Date.now() + 8 * 3600 * 1000 - 24 * 3600 * 1000);
    function p(n) { return (n < 10 ? '0' : '') + n; }
    var yesterday = y.getUTCFullYear() + '-' + p(y.getUTCMonth() + 1) + '-' + p(y.getUTCDate());
    streak = (last === yesterday) ? streak + 1 : 1;
    $persistentStore.write(String(streak), STORE_STREAK);
    $persistentStore.write(today, STORE_STREAK_DATE);
    return streak;
  }

  function main() {
    var args = parseArgument(typeof $argument !== 'undefined' ? $argument : '');
    var token = usableArg(args.TOKEN) || $persistentStore.read(STORE_TOKEN) || '';
    var cf = usableArg(args.CF_CLEARANCE) || $persistentStore.read(STORE_CF) || '';
    var ua = $persistentStore.read(STORE_UA) || UA;
    if (!token) {
      $notification.post('iios.Club', '未获取到凭证', '先打开 iios.club 积分页，让模块自动抓取');
      $done();
      return;
    }
    var auth = 'Basic ' + token;
    var headerTs = Date.now();
    var now = Date.now();
    var R1 = random12();
    var R2 = random12();
    var res = eCompute({
      method: METHOD, url: URL_PATH, baseURL: BASE_URL, data: DATA,
      auth: auth, ua: ua, host: HOST, headerTs: headerTs, now: now, R1: R1, R2: R2
    });
    var headers = {
      'Authorization': auth,
      'X-Timestamp': String(headerTs),
      'X-Signature': res.s,
      'Content-Type': 'text/plain',
      'User-Agent': ua,
      'Accept': '*/*',
      'Accept-Language': 'zh-CN,zh-Hans;q=0.9',
      'Origin': 'https://www.iios.club',
      'Referer': 'https://www.iios.club/'
    };
    if (cf) headers['Cookie'] = 'cf_clearance=' + cf;
    $httpClient.post({ url: FULL_URL, headers: headers, body: res.d, timeout: 30, policy: 'DIRECT', 'auto-cookie': false, 'auto-redirect': false }, function (error, response, data) {
      var elapsed = (Date.now() - now) / 1000;
      if (error) {
        $notification.post('iios.Club', '请求失败', String(error));
        console.log('\n🚩 执行结束！\n⏱ ' + elapsed + ' 秒');
        $done({});
      } else {
        var status = response ? response.status : 0;
        if (status >= 200 && status < 300) {
          var s1 = recordSuccessDay();
          var e1 = decryptTaskPoints(response, data, auth, ua, headerTs);
          if (typeof e1 === 'number') {
            $persistentStore.write(String(e1), STORE_TODAY_POINTS);
            $persistentStore.write(beijingDate(Date.now()), STORE_TODAY_POINTS_DATE);
          } else {
            e1 = readTodayPoints();
            if (typeof e1 !== 'number') {
              e1 = 1;
              $persistentStore.write('1', STORE_TODAY_POINTS);
              $persistentStore.write(beijingDate(Date.now()), STORE_TODAY_POINTS_DATE);
            }
          }
          var line1 = '今日已签 | 连续 ' + s1 + ' 天';
          if (typeof e1 === 'number') line1 += ' | 今日 +' + e1;
          postWithPoints(line1, e1, auth, cf, ua, elapsed);
        } else if (status === 412) {
          var s2 = recordSuccessDay();
          var e2 = decryptTaskPoints(response, data, auth, ua, headerTs);
          if (typeof e2 !== 'number') {
            e2 = readTodayPoints();
            if (typeof e2 !== 'number') {
              e2 = 1;
              $persistentStore.write('1', STORE_TODAY_POINTS);
              $persistentStore.write(beijingDate(Date.now()), STORE_TODAY_POINTS_DATE);
            }
          }
          var line2 = '今日已签 | 连续 ' + s2 + ' 天';
          if (typeof e2 === 'number') line2 += ' | 今日 +' + e2;
          postWithPoints(line2, e2, auth, cf, ua, elapsed);
        } else {
          $notification.post('iios.Club', '状态码 ' + status, '签到可能失败，请检查 TOKEN / CF_CLEARANCE');
          console.log('\n🚩 执行结束！\n⏱ ' + elapsed + ' 秒');
          $done({});
        }
      }
    });
  }

  if (typeof $request !== 'undefined' && typeof $done !== 'undefined') {
    capture();
  } else if (typeof $httpClient !== 'undefined' && typeof $done !== 'undefined') {
    main();
  }
})();
