'use strict';

// Release gate for android/build.ps1's own output, not a general APK parser.
// Require the pinned signing identity across Android 6 (JAR), 7–8 (v2) and 9+ (v3).
// https://source.android.com/docs/security/features/apksigning/{v2,v3}
const {createHash, verify, X509Certificate} = require('node:crypto');
const {inflateRawSync, crc32} = require('node:zlib');
const PACKAGE = 'work.altis.studio';
const CERT = '2b53b7a472f23de97ca53353f9e53f898d7881fdefa3c7c1b7511eb244a53e4e';
const V2 = 0x7109871a, V3 = 0xf05368c0, PADDING = 0x42726577;
const SHA256_RSA = 0x0103;
const MiB = 1024 * 1024;
const INVALID = 'Choose a complete, signed Altis Studio APK.';
const SIGN = 'The APK signature is invalid or the file has changed.';
const MANIFEST = 'Unable to read the signed Android manifest.';
const hash = (buf, encoding) => createHash('sha256').update(buf).digest(encoding);

class Invalid extends Error {}
function check(test, message=INVALID) {
  if (!test) throw new Invalid(message);
}
function slice(buf, offset, length) {
  check(offset >= 0 && length >= 0 && offset + length <= buf.length);
  return buf.subarray(offset, offset + length);
}
function fields(buf) {
  let pos = 0;
  function number() { const n = buf.readUInt32LE(pos); pos += 4; return n; }
  function next() { const n = number(), data = slice(buf,pos,n); pos += n; return data; }
  function end() { check(pos === buf.length,SIGN); }
  return {number, next, end, remaining:()=>buf.length-pos};
}
function single(buf) {
  const r = fields(buf), item = r.next();
  r.end();
  return item;
}
function record(buf) {
  const r = fields(single(buf));
  check(r.number() === SHA256_RSA, SIGN);
  const data = r.next();
  r.end();
  return data;
}

function signer(block, scheme) {
  const signer = fields(single(single(block)));
  const data = signer.next(), signed = fields(data);
  const digest = record(signed.next()), certBytes = single(signed.next());
  check(hash(certBytes,'hex') === CERT, 'Use the original Altis Studio signing certificate.');
  const cert = new X509Certificate(certBytes);
  if (scheme === V3) {
    const min = signed.number(), max = signed.number();
    check(min >= 1 && min <= 28 && max === 0x7fffffff &&
      signer.number() === min && signer.number() === max, SIGN);
    check(signed.next().length === 0, SIGN); // This app has no rotation lineage.
  } else {
    // apksigner's signed stripping-protection attribute requires v3.
    const attr = fields(single(signed.next()));
    check(attr.number() === 0xbeeff00d && attr.number() === 3, SIGN);
    attr.end();
    if (signed.remaining() === 4) check(signed.number() === 0, SIGN);
  }
  signed.end();
  const sig = record(signer.next()), spki = signer.next();
  signer.end();
  check(cert.publicKey.export({type:'spki',format:'der'}).equals(spki) &&
    verify('sha256',data,cert.publicKey,sig), SIGN);
  return {digest, key:cert.publicKey};
}

// Android's signed content is in three separate regions. The signed EOCD
// refers to the start of the APK Signing Block, not the on-disk CD offset.
function contentDigest(apk, start, cd, eocd) {
  const end = Buffer.from(apk.subarray(eocd));
  end.writeUInt32LE(start,16);
  const parts = [apk.subarray(0,start), apk.subarray(cd,eocd), end];
  const prefix = Buffer.alloc(5);
  prefix[0] = 0x5a;
  prefix.writeUInt32LE(parts.reduce((n,b)=>n+Math.ceil(b.length / MiB),0),1);
  const root = createHash('sha256').update(prefix);
  prefix[0] = 0xa5;
  for (const part of parts) {
    for (let pos=0; pos<part.length; pos+=MiB) {
      const chunk = part.subarray(pos,pos+MiB);
      prefix.writeUInt32LE(chunk.length,1);
      root.update(createHash('sha256').update(prefix).update(chunk).digest());
    }
  }
  return root.digest();
}

function verifyAndroid(apk) {
  const eocd = apk.length - 22, cd = apk.readUInt32LE(eocd+16);
  const count = apk.readUInt16LE(eocd+10);
  // The project emits conventional, single-disk, comment-free ZIPs.
  check(apk.readUInt32LE(0) === 0x04034b50 && apk.readUInt32LE(eocd) === 0x06054b50 &&
    apk.readUInt32LE(eocd+4) === 0 && apk.readUInt16LE(eocd+20) === 0 &&
    count > 0 && count <= 4096 && apk.readUInt16LE(eocd+8) === count &&
    cd > 32 && cd + apk.readUInt32LE(eocd+12) === eocd);
  check(apk.subarray(cd-16,cd).equals(Buffer.from('APK Sig Block 42')), SIGN);
  const size = Number(apk.readBigUInt64LE(cd-24)), start = cd - size - 8;
  check(size > 24 && size <= 256*1024 && start > 0 &&
    Number(apk.readBigUInt64LE(start)) === size,SIGN);
  const blocks = new Map();
  for (let pos=start+8; pos<cd-24;) {
    const n = Number(apk.readBigUInt64LE(pos)), id = apk.readUInt32LE(pos+8);
    check(n >= 4 && pos+8+n <= cd-24 && !blocks.has(id) &&
      [V2,V3,PADDING].includes(id),SIGN);
    const value = apk.subarray(pos+12,pos+8+n);
    if (id === PADDING) check(value.every(b=>b===0),SIGN);
    blocks.set(id,value);
    pos += 8+n;
  }
  check(blocks.has(V2) && blocks.has(V3), SIGN);
  const v2 = signer(blocks.get(V2),V2), v3 = signer(blocks.get(V3),V3);
  check(v2.digest.equals(v3.digest) && v2.digest.equals(contentDigest(apk,start,cd,eocd)),SIGN);
  return {start,cd,eocd,count,key:v2.key};
}

// Never extract files to disk. Authenticate the entire archive before opening
// even the manifest. Check local and central names, alignment and bounded sizes.
function entries(apk, {start,cd,eocd,count}) {
  let pos=cd, previous=0, total=0;
  const directory = new Map();
  for (let i=0; i<count; i++) {
    const header = slice(apk,pos,46);
    const flags = header.readUInt16LE(8), method = header.readUInt16LE(10);
    const packed = header.readUInt32LE(20), size = header.readUInt32LE(24);
    const length = header.readUInt16LE(28), offset = header.readUInt32LE(42);
    const nameBytes = slice(apk,pos+46,length), name = nameBytes.toString('utf8');
    const local = slice(apk,offset,30);
    check(header.readUInt32LE() === 0x02014b50 && header.readUInt16LE(34) === 0 &&
      local.readUInt32LE() === 0x04034b50 && offset === previous &&
      (flags & ~0x808) === 0 && local.readUInt16LE(6) === flags &&
      (method === 0 || method === 8) && local.readUInt16LE(8) === method &&
      length > 0 && length <= 1024 && !/[\x00-\x1f\\\uFFFD]/.test(name) &&
      !directory.has(name) && local.readUInt16LE(26) === length &&
      slice(apk,offset+30,length).equals(nameBytes));
    const data = offset+30+length+local.readUInt16LE(28);
    check(method !== 0 || (packed === size && data%4 === 0), 'The APK must be ZIP aligned.');
    total += size;
    check(total <= 192*MiB && size <= 64*MiB && data+packed <= start);
    previous = data+packed;
    const crcAndSizes = header.subarray(16,28);
    if (flags & 8) {
      check(apk.readUInt32LE(previous) === 0x08074b50 &&
        slice(apk,previous+4,12).equals(crcAndSizes));
      previous += 16;
    } else check(local.subarray(14,26).equals(crcAndSizes));
    directory.set(name, (max=64*MiB)=>{
      check(size <= max);
      const bytes = apk.subarray(data,data+packed);
      const value = method ? inflateRawSync(bytes,{maxOutputLength:Math.max(1,size)}) : bytes;
      check(value.length === size && crc32(value) === header.readUInt32LE(16));
      return value;
    });
    pos += 46+length+header.readUInt16LE(30)+header.readUInt16LE(32);
  }
  check(pos === eocd && previous <= start && start-previous < 4096 &&
    apk.subarray(previous,start).every(b=>b===0));
  check(directory.has('AndroidManifest.xml') && directory.has('classes.dex'));
  return directory;
}

// android/build.ps1 uses build-tools 35 and a fixed 3072-bit RSA certificate.
// The detached PKCS#7 header (issuer, algorithms, certificate, no signed
// attributes) is constant. Pin that public envelope and verify the variable
// signature with the same X.509 key as v2/v3. Reject unsupported JAR formats.
const JAR_HEADER = 'a0223ecdace86f3a349b63c97e78103e8579b7c9f5384e39a857318acec985ce';
function verifyJar(files,key) {
  const names = ['META-INF/ALTIS-ST.SF','META-INF/ALTIS-ST.RSA','META-INF/MANIFEST.MF'];
  check(names.every(name=>files.has(name)), SIGN);
  const [sf,rsa,mf] = names.map(name=>files.get(name)(MiB));
  check(rsa.length === 1617 && hash(rsa.subarray(0,-384),'hex') === JAR_HEADER &&
    verify('sha256',sf,key,rsa.subarray(-384)),SIGN);
  function sections(data) {
    const parts = new TextDecoder('utf-8',{fatal:true}).decode(data).split('\r\n\r\n');
    check(parts.pop() === '', SIGN);
    const header = parts.shift(), entries = new Map();
    for (const section of parts) {
      const match = /^Name: (.+)\r\nSHA-256-Digest: ([A-Za-z0-9+/]{43}=)$/.exec(section.replace(/\r\n /g,''));
      check(match && !entries.has(match[1]), SIGN);
      entries.set(match[1], {digest:match[2],raw:section+'\r\n\r\n'});
    }
    return {header,entries};
  }
  const manifest = sections(mf), signed = sections(sf);
  check(manifest.header === 'Manifest-Version: 1.0' &&
    signed.header?.split('\r\n').includes('SHA-256-Digest-Manifest: '+hash(mf,'base64')) &&
    signed.header.split('\r\n').includes('X-Android-APK-Signed: 2, 3') &&
    signed.entries.size === files.size-3 && manifest.entries.size === files.size-3,SIGN);
  let xml;
  for (const [name,read] of files) {
    if (names.includes(name)) continue;
    const entry = manifest.entries.get(name);
    check(entry && signed.entries.get(name)?.digest === hash(entry.raw,'base64'),SIGN);
    const bytes = read(name === 'AndroidManifest.xml' ? MiB : 64*MiB);
    check(entry.digest === hash(bytes,'base64'),SIGN);
    if (name === 'AndroidManifest.xml') xml = bytes;
    if (name === 'classes.dex') check(bytes.subarray(0,4).equals(Buffer.from('dex\n')));
  }
  return xml;
}

// aapt2's binary XML. Resolve typed values and Android resource IDs rather
// than searching the string table or trusting metadata supplied by a client.
function strings(chunk) {
  const count = chunk.readUInt32LE(8), first = chunk.readUInt32LE(20);
  const utf8 = (chunk.readUInt32LE(16) & 0x100) !== 0;
  check(chunk.readUInt16LE(2) === 28 && count <= 16384 && 28+4*count <= first &&
    first <= chunk.length && chunk.readUInt32LE(12) === 0, MANIFEST);
  const decode = new TextDecoder(utf8?'utf-8':'utf-16le',{fatal:true});
  return index=>{
    check(index < count,MANIFEST);
    let pos = first + chunk.readUInt32LE(28+4*index);
    function len8() {
      const n = chunk.readUInt8(pos++);
      return n & 128 ? ((n & 127)<<8) + chunk.readUInt8(pos++) : n;
    }
    let n;
    if (utf8) {
      len8();
      n = len8();
    } else {
      n = chunk.readUInt16LE(pos);
      pos += 2;
      check(n < 0x8000,MANIFEST);
      n *= 2;
    }
    check(n <= 16384 && (utf8 ? chunk.readUInt8(pos+n) : chunk.readUInt16LE(pos+n)) === 0, MANIFEST);
    return decode.decode(slice(chunk,pos,n));
  };
}
const NS = 'http://schemas.android.com/apk/res/android';
const ANDROID_IDS = new Map([
  [0x0101021b,'versionCode'],[0x0101021c,'versionName'],[0x0101020c,'minSdkVersion'],
  [0x0101000f,'debuggable'],[0x01010576,'versionCodeMajor']
]);
function manifestInfo(xml) {
  check(xml.readUInt32LE() === 0x00080003 && xml.readUInt32LE(4) === xml.length, MANIFEST);
  let str, ids, root, sdk, app;
  const stack = [];
  for (let pos=8; pos<xml.length;) {
    const size = xml.readUInt32LE(pos+4), chunk = slice(xml,pos,size);
    const type = chunk.readUInt16LE(), header = chunk.readUInt16LE(2);
    check(header >= 8 && size >= header && size % 4 === 0, MANIFEST);
    pos += size;
    if (type === 1) {
      check(!str,MANIFEST);
      str = strings(chunk);
    } else if (type === 0x180) {
      check(str && !ids && header === 8,MANIFEST);
      ids = chunk.subarray(header);
    } else if (type === 0x102) {
      check(ids && header === 16 && chunk.readUInt16LE(24) === 20 &&
        chunk.readUInt16LE(26) === 20 && stack.length < 64, MANIFEST);
      const tag = str(chunk.readUInt32LE(20)), attrs = new Map();
      const count = chunk.readUInt16LE(28);
      check(size === 36+count*20,MANIFEST);
      for (let i=0; i<count; i++) {
        const offset = 36+i*20, ns = chunk.readUInt32LE(offset), index = chunk.readUInt32LE(offset+4);
        const name = str(index), kind = chunk[offset+15], value = chunk.readUInt32LE(offset+16);
        const key = index*4 < ids.length ? ids.readUInt32LE(index*4) : 0;
        if (ANDROID_IDS.has(key) || [...ANDROID_IDS.values()].includes(name))
          check(ANDROID_IDS.get(key) === name && ns !== 0xffffffff && str(ns) === NS, MANIFEST);
        check(!attrs.has(name) && chunk.readUInt16LE(offset+12) === 8,MANIFEST);
        if (name === 'package') check(ns === 0xffffffff && key === 0,MANIFEST);
        if (name === 'debuggable')
          check(kind === 0x12 && value === 0,'A debuggable APK cannot be published.');
        if (name === 'versionCodeMajor' || name === 'split' || name === 'isFeatureSplit')
          throw new Invalid('Choose a standalone APK with a standard version code.');
        attrs.set(name,kind === 3 ? str(value) : (kind === 16 || kind === 17) ? value : null);
      }
      if (!stack.length) {
        check(!root && tag === 'manifest',MANIFEST);
        root = attrs;
      } else if (tag === 'uses-sdk') {
        check(!sdk && stack.length === 1,MANIFEST);
        sdk = attrs;
      } else if (tag === 'application') {
        check(!app && stack.length === 1,MANIFEST);
        app = attrs;
      }
      stack.push(tag);
    } else if (type === 0x103) {
      check(stack.pop() === str(chunk.readUInt32LE(20)),MANIFEST);
    } else check(type === 0x100 || type === 0x101 || type === 0x104,MANIFEST);
  }
  check(root && app && sdk && !stack.length, MANIFEST);
  check(root.get('package') === PACKAGE,'Choose an APK for '+PACKAGE+'.');
  check(sdk.get('minSdkVersion') === 23,'This launcher must support Android 6 with minimum SDK 23.');
  const versionCode = root.get('versionCode'), versionName = root.get('versionName');
  check(Number.isInteger(versionCode) && versionCode > 0 && versionCode <= 2100000000 &&
    typeof versionName === 'string' && /^\d{1,4}(?:\.\d{1,4}){1,3}$/.test(versionName),
    'The APK version name or version code is invalid.');
  return {package:PACKAGE,versionName,versionCode};
}

function inspect(apk) {
  try {
    check(Buffer.isBuffer(apk) && apk.length >= 65536 && apk.length <= 64*MiB,
      'Choose a signed APK between 64 KiB and 64 MiB.');
    const layout = verifyAndroid(apk);
    const xml = verifyJar(entries(apk,layout),layout.key);
    return {...manifestInfo(xml),size:apk.length,sha256:hash(apk,'hex')};
  } catch (error) {
    throw new Error(error instanceof Invalid ? error.message : INVALID);
  }
}
module.exports = inspect;
module.exports.inspect = inspect;
