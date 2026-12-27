import test from 'node:test';
import assert from 'node:assert/strict';
import { inspectElfBinary } from './elfParser';

test('inspectElfBinary detects ELF32 4KB alignment', () => {
  const elf = new Uint8Array(128);
  elf.set([0x7f, 0x45, 0x4c, 0x46, 1, 1], 0); // ELF32 LE
  const v = new DataView(elf.buffer);
  v.setUint16(18, 0x28, true); // ARM
  v.setUint32(28, 52, true); // e_phoff
  v.setUint16(42, 32, true); // e_phentsize
  v.setUint16(44, 1, true); // e_phnum
  v.setUint32(52, 1, true); // PT_LOAD
  v.setUint32(52 + 28, 4096, true); // p_align

  const res = inspectElfBinary('lib/armeabi-v7a/libunity.so', elf);
  assert.equal(res.elfClass, 'ELF32');
  assert.equal(res.machine, 'ARM (32-bit)');
  assert.equal(res.maxPtLoadAlign, 4096);
  assert.equal(res.supports16Kb, false);
});

test('inspectElfBinary detects ELF64 16KB alignment', () => {
  const elf = new Uint8Array(160);
  elf.set([0x7f, 0x45, 0x4c, 0x46, 2, 1], 0); // ELF64 LE
  const v = new DataView(elf.buffer);
  v.setUint16(18, 0xb7, true); // AArch64
  v.setBigUint64(32, 64n, true); // e_phoff
  v.setUint16(54, 56, true); // e_phentsize
  v.setUint16(56, 1, true); // e_phnum
  v.setUint32(64, 1, true); // PT_LOAD
  v.setBigUint64(64 + 48, 16384n, true); // p_align

  const res = inspectElfBinary('lib/arm64-v8a/libil2cpp.so', elf);
  assert.equal(res.elfClass, 'ELF64');
  assert.equal(res.machine, 'AArch64 (64-bit)');
  assert.equal(res.maxPtLoadAlign, 16384);
  assert.equal(res.supports16Kb, true);
});
