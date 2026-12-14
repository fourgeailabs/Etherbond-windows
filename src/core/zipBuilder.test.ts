import test from 'node:test';
import assert from 'node:assert/strict';
import { buildZipArchive, computeCrc32 } from './zipBuilder';

test('computeCrc32 matches standard IEEE 802.3 CRC32 vector for "123456789"', () => {
  const bytes = new TextEncoder().encode('123456789');
  assert.equal(computeCrc32(bytes), 0xcbf43926);
});

test('buildZipArchive emits valid PKZIP local headers and End of Central Directory', () => {
  const archive = buildZipArchive([
    { path: 'EtherBond/README.md', content: '# EtherBond' },
    { path: 'EtherBond/appsettings.json', content: '{"Version":"1.00.00"}' },
  ]);

  // Starts with Local File Header magic PK\x03\x04
  assert.equal(archive[0], 0x50);
  assert.equal(archive[1], 0x4b);
  assert.equal(archive[2], 0x03);
  assert.equal(archive[3], 0x04);

  // Ends with 22-byte EOCD starting with PK\x05\x06
  const eocdOffset = archive.length - 22;
  assert.equal(archive[eocdOffset], 0x50);
  assert.equal(archive[eocdOffset + 1], 0x4b);
  assert.equal(archive[eocdOffset + 2], 0x05);
  assert.equal(archive[eocdOffset + 3], 0x06);

  const view = new DataView(archive.buffer, archive.byteOffset, archive.byteLength);
  const entryCount = view.getUint16(eocdOffset + 10, true);
  assert.equal(entryCount, 2);
});
