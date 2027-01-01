import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import test from 'node:test';
import { createApiApp } from '../../server.ts';

test('API offline mantém health/dados e não expõe Loja Pix, carteira ou painel comercial', async () => {
  const server = createServer(createApiApp());
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });

  const address = server.address();
  assert.ok(address && typeof address !== 'string');
  const baseUrl = `http://127.0.0.1:${address.port}`;

  try {
    const healthResponse = await fetch(`${baseUrl}/api/health`);
    assert.equal(healthResponse.status, 200);
    const health = (await healthResponse.json()) as Record<string, unknown>;
    assert.equal(health.ok, true);
    assert.equal(Object.hasOwn(health, 'paymentEnvironment'), false);
    assert.equal(Object.hasOwn(health, 'provider'), false);

    const dataResponse = await fetch(`${baseUrl}/api/data/sources`);
    assert.equal(dataResponse.status, 200);
    const dataSources = (await dataResponse.json()) as {
      scrapingDisabled?: unknown;
      sources?: Array<Record<string, unknown>>;
    };
    assert.equal(dataSources.scrapingDisabled, true);
    assert.ok(Array.isArray(dataSources.sources));
    const privateDriveSource = dataSources.sources.find((source) => source.id === 'google-drive-private');
    assert.ok(privateDriveSource);
    assert.equal(privateDriveSource.mode, 'client-oauth-read-only');
    assert.equal(privateDriveSource.configured, true);
    assert.equal(Object.hasOwn(privateDriveSource, 'folderId'), false);
    assert.deepEqual(Object.keys(privateDriveSource).sort(), ['configured', 'id', 'license', 'mode', 'name', 'notes']);

    const removedEndpoints = [
      ['POST', '/api/payments/session'],
      ['GET', '/api/payments/products'],
      ['POST', '/api/payments/orders'],
      ['POST', '/api/payments/webhook/sandbox-pix'],
      ['POST', '/api/payments/sandbox/simulate'],
      ['GET', '/api/wallet'],
      ['POST', '/api/wallet/spend'],
      ['GET', '/api/admin/auth-state'],
      ['POST', '/api/admin/login'],
      ['GET', '/api/admin/overview'],
    ] as const;

    for (const [method, path] of removedEndpoints) {
      const response = await fetch(`${baseUrl}${path}`, {
        method,
        ...(method === 'POST'
          ? { headers: { 'Content-Type': 'application/json' }, body: '{}' }
          : {}),
      });
      await response.arrayBuffer();
      assert.equal(response.status, 404, `${method} ${path} deve estar indisponível`);
    }
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
});
