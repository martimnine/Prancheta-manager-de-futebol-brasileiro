import test from 'node:test';
import assert from 'node:assert/strict';
import { parseAndroidManifestBinary, parseAndroidManifestText } from './axmlParser';

function buildMinimalBinaryAxml(): Uint8Array {
  const strings = [
    'manifest',
    'package',
    'versionCode',
    'versionName',
    'uses-sdk',
    'minSdkVersion',
    'targetSdkVersion',
    'uses-permission',
    'name',
    'activity',
    'intent-filter',
    'com.legacy.testgame',
    '1.9.4',
    'android.permission.WRITE_EXTERNAL_STORAGE',
    'com.unity3d.player.UnityPlayerActivity',
  ];

  // Build UTF-8 string pool chunk
  const encodedStrings: Uint8Array[] = [];
  const offsets: number[] = [];
  let dataLen = 0;
  for (const s of strings) {
    offsets.push(dataLen);
    const bytes = new TextEncoder().encode(s);
    const entry = new Uint8Array(2 + bytes.length + 1);
    entry[0] = s.length;
    entry[1] = bytes.length;
    entry.set(bytes, 2);
    entry[2 + bytes.length] = 0;
    encodedStrings.push(entry);
    dataLen += entry.length;
  }

  const spHeaderSize = 28;
  const offsetsSize = strings.length * 4;
  const stringsStart = spHeaderSize + offsetsSize;
  const paddedDataLen = Math.ceil(dataLen / 4) * 4;
  const spChunkSize = stringsStart + paddedDataLen;

  const spBuf = new Uint8Array(spChunkSize);
  const spView = new DataView(spBuf.buffer);
  spView.setUint16(0, 0x0001, true); // RES_STRING_POOL_TYPE
  spView.setUint16(2, spHeaderSize, true);
  spView.setUint32(4, spChunkSize, true);
  spView.setUint32(8, strings.length, true);
  spView.setUint32(12, 0, true); // styleCount
  spView.setUint32(16, 0x00000100, true); // UTF-8 flag
  spView.setUint32(20, stringsStart, true);
  spView.setUint32(24, 0, true);

  for (let i = 0; i < offsets.length; i++) {
    spView.setUint32(spHeaderSize + i * 4, offsets[i], true);
  }
  let writePos = stringsStart;
  for (const entry of encodedStrings) {
    spBuf.set(entry, writePos);
    writePos += entry.length;
  }

  function makeStartElement(
    nameIdx: number,
    attrs: Array<{ nameIdx: number; rawStrIdx: number; dataType: number; data: number }>
  ): Uint8Array {
    const headerSize = 16;
    const extSize = 20 + attrs.length * 20;
    const chunkSize = headerSize + extSize;
    const buf = new Uint8Array(chunkSize);
    const v = new DataView(buf.buffer);
    v.setUint16(0, 0x0102, true); // START_ELEMENT
    v.setUint16(2, headerSize, true);
    v.setUint32(4, chunkSize, true);
    v.setUint32(8, 1, true);
    v.setInt32(12, -1, true);

    v.setInt32(16, -1, true); // ns
    v.setInt32(20, nameIdx, true);
    v.setUint16(24, 20, true); // attrStart
    v.setUint16(26, 20, true); // attrSize
    v.setUint16(28, attrs.length, true);

    for (let i = 0; i < attrs.length; i++) {
      const a = attrs[i];
      const base = 36 + i * 20;
      v.setInt32(base, -1, true);
      v.setInt32(base + 4, a.nameIdx, true);
      v.setInt32(base + 8, a.rawStrIdx, true);
      v.setUint16(base + 12, 8, true);
      buf[base + 14] = 0;
      buf[base + 15] = a.dataType;
      v.setInt32(base + 16, a.data, true);
    }
    return buf;
  }

  function makeEndElement(nameIdx: number): Uint8Array {
    const buf = new Uint8Array(24);
    const v = new DataView(buf.buffer);
    v.setUint16(0, 0x0103, true);
    v.setUint16(2, 16, true);
    v.setUint32(4, 24, true);
    v.setInt32(12, -1, true);
    v.setInt32(16, -1, true);
    v.setInt32(20, nameIdx, true);
    return buf;
  }

  const chunks = [
    spBuf,
    makeStartElement(0, [
      { nameIdx: 1, rawStrIdx: 11, dataType: 0x03, data: 11 },
      { nameIdx: 2, rawStrIdx: -1, dataType: 0x10, data: 42 },
      { nameIdx: 3, rawStrIdx: 12, dataType: 0x03, data: 12 },
    ]),
    makeStartElement(4, [
      { nameIdx: 5, rawStrIdx: -1, dataType: 0x10, data: 15 },
      { nameIdx: 6, rawStrIdx: -1, dataType: 0x10, data: 23 },
    ]),
    makeEndElement(4),
    makeStartElement(7, [{ nameIdx: 8, rawStrIdx: 13, dataType: 0x03, data: 13 }]),
    makeEndElement(7),
    makeStartElement(9, [{ nameIdx: 8, rawStrIdx: 14, dataType: 0x03, data: 14 }]),
    makeStartElement(10, []),
    makeEndElement(10),
    makeEndElement(9),
    makeEndElement(0),
  ];

  const bodySize = chunks.reduce((sum, c) => sum + c.length, 0);
  const totalSize = 8 + bodySize;
  const out = new Uint8Array(totalSize);
  const rootView = new DataView(out.buffer);
  rootView.setUint16(0, 0x0003, true); // RES_XML_TYPE
  rootView.setUint16(2, 8, true);
  rootView.setUint32(4, totalSize, true);

  let pos = 8;
  for (const c of chunks) {
    out.set(c, pos);
    pos += c.length;
  }
  return out;
}

test('parseAndroidManifestBinary extracts binary AXML fields accurately', () => {
  const axml = buildMinimalBinaryAxml();
  const parsed = parseAndroidManifestBinary(axml);

  assert.equal(parsed.sourceFormat, 'binary-axml');
  assert.equal(parsed.packageName, 'com.legacy.testgame');
  assert.equal(parsed.versionCode, 42);
  assert.equal(parsed.versionName, '1.9.4');
  assert.equal(parsed.minSdkVersion, 15);
  assert.equal(parsed.targetSdkVersion, 23);
  assert.deepEqual(parsed.permissions, ['android.permission.WRITE_EXTERNAL_STORAGE']);
  assert.equal(parsed.components.length, 1);
  assert.equal(parsed.components[0].name, 'com.unity3d.player.UnityPlayerActivity');
  assert.equal(parsed.components[0].hasIntentFilter, true);
  assert.equal(parsed.components[0].exported, null);
});

test('parseAndroidManifestText parses XML manifest attributes', () => {
  const xml = `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android" package="com.studio.pixel" android:versionCode="10" android:versionName="1.0">
  <uses-sdk android:minSdkVersion="14" android:targetSdkVersion="22" />
  <uses-feature android:glEsVersion="0x00020000" />
  <uses-permission android:name="android.permission.INTERNET" />
  <activity android:name=".MainActivity">
    <intent-filter><action android:name="android.intent.action.MAIN" /></intent-filter>
  </activity>
</manifest>`;

  const parsed = parseAndroidManifestText(xml);
  assert.equal(parsed.packageName, 'com.studio.pixel');
  assert.equal(parsed.minSdkVersion, 14);
  assert.equal(parsed.targetSdkVersion, 22);
  assert.equal(parsed.glEsVersion, '2.0');
  assert.equal(parsed.components[0].hasIntentFilter, true);
  assert.equal(parsed.components[0].exported, null);
});
