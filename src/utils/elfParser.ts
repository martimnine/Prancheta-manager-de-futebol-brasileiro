import type { ElfInspection } from '../types/apk';

const ELF_MAGIC = [0x7f, 0x45, 0x4c, 0x46]; // \x7fELF
const PT_LOAD = 1;

function mapMachine(machineCode: number): string {
  switch (machineCode) {
    case 0x28:
      return 'ARM (32-bit)';
    case 0xb7:
      return 'AArch64 (64-bit)';
    case 0x03:
      return 'x86 (32-bit)';
    case 0x3e:
      return 'x86-64 (64-bit)';
    default:
      return `0x${machineCode.toString(16)}`;
  }
}

export function inspectElfBinary(path: string, bytes: Uint8Array): ElfInspection {
  const parts = path.split('/');
  const name = parts[parts.length - 1] || path;

  if (
    bytes.length < 64 ||
    bytes[0] !== ELF_MAGIC[0] ||
    bytes[1] !== ELF_MAGIC[1] ||
    bytes[2] !== ELF_MAGIC[2] ||
    bytes[3] !== ELF_MAGIC[3]
  ) {
    return {
      path,
      name,
      elfClass: 'unknown',
      machine: 'Desconhecido',
      maxPtLoadAlign: 0,
      supports16Kb: false,
    };
  }

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const eiClass = bytes[4]; // 1 = 32-bit, 2 = 64-bit
  const littleEndian = bytes[5] !== 2;
  const machineCode = view.getUint16(18, littleEndian);
  const machine = mapMachine(machineCode);

  if (eiClass === 1) {
    // ELF32
    const phoff = view.getUint32(28, littleEndian);
    const phentsize = view.getUint16(42, littleEndian);
    const phnum = view.getUint16(44, littleEndian);

    let maxAlign = 0;
    for (let i = 0; i < phnum; i++) {
      const off = phoff + i * phentsize;
      if (off + 32 > bytes.length) break;
      const pType = view.getUint32(off, littleEndian);
      if (pType === PT_LOAD) {
        const pAlign = view.getUint32(off + 28, littleEndian);
        if (pAlign > maxAlign) maxAlign = pAlign;
      }
    }

    return {
      path,
      name,
      elfClass: 'ELF32',
      machine,
      maxPtLoadAlign: maxAlign,
      supports16Kb: maxAlign >= 16384,
    };
  }

  if (eiClass === 2) {
    // ELF64
    const phoff = Number(view.getBigUint64(32, littleEndian));
    const phentsize = view.getUint16(54, littleEndian);
    const phnum = view.getUint16(56, littleEndian);

    let maxAlign = 0;
    for (let i = 0; i < phnum; i++) {
      const off = phoff + i * phentsize;
      if (off + 56 > bytes.length) break;
      const pType = view.getUint32(off, littleEndian);
      if (pType === PT_LOAD) {
        const pAlign = Number(view.getBigUint64(off + 48, littleEndian));
        if (pAlign > maxAlign) maxAlign = pAlign;
      }
    }

    return {
      path,
      name,
      elfClass: 'ELF64',
      machine,
      maxPtLoadAlign: maxAlign,
      supports16Kb: maxAlign >= 16384,
    };
  }

  return {
    path,
    name,
    elfClass: 'unknown',
    machine,
    maxPtLoadAlign: 0,
    supports16Kb: false,
  };
}
