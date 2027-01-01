import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CURRENT_SAVE_FORMAT_VERSION,
  DEFAULT_DATA_PACK_VERSION,
  resolveSaveEnvelopeMetadata,
} from './saveMetadata';

test('current-format saves without metadata use the legacy fallback, not the active pack default', () => {
  assert.equal(DEFAULT_DATA_PACK_VERSION, '2027.1');
  const metadata = resolveSaveEnvelopeMetadata({
    version: CURRENT_SAVE_FORMAT_VERSION,
    dataPackId: 'private-real-world-2027-brazil-europe-south-america',
  });
  assert.equal(metadata.dataPackVersion, '2026.1');
});

test('new careers can explicitly pin active pack version 2027.1 independently of pack ID', () => {
  const metadata = resolveSaveEnvelopeMetadata(
    {
      version: CURRENT_SAVE_FORMAT_VERSION,
      dataPackId: 'private-real-world-2027-brazil-europe-south-america',
    },
    { dataPackVersion: DEFAULT_DATA_PACK_VERSION }
  );
  assert.equal(metadata.dataPackVersion, '2027.1');
});

test('old and unversioned saves use a deterministic legacy fallback, never their pack ID', () => {
  const oldSave = resolveSaveEnvelopeMetadata({
    version: '1.4',
    dataPackId: 'private-real-world-2027-brazil-europe-south-america',
  });
  const unversionedSave = resolveSaveEnvelopeMetadata({
    dataPackId: 'private-real-world-2027-brazil-europe-south-america',
  });
  assert.equal(oldSave.dataPackVersion, '2026.1');
  assert.equal(unversionedSave.dataPackVersion, '2026.1');
  assert.equal(
    resolveSaveEnvelopeMetadata({ dataPackId: 'private-real-world-2027-brazil-europe-south-america' }).dataPackVersion,
    unversionedSave.dataPackVersion
  );
});

test('known legacy pack-version metadata remains unchanged', () => {
  const metadata = resolveSaveEnvelopeMetadata({
    version: CURRENT_SAVE_FORMAT_VERSION,
    dataPackId: 'private-real-world-2027-brazil-europe-south-america',
    saveMetadata: { dataPackVersion: '2026.1' },
  });
  assert.equal(metadata.dataPackVersion, '2026.1');
});
