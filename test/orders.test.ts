import { test, after } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { getDb } from '../lib/db';
import { POST } from '../app/api/orders/route';
import { cancelOrder, getOrder } from '../lib/orders';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'shop-'));
process.env.DB_FILE = path.join(dir, 'test.db');
const db = getDb();
after(() => { db.close(); fs.rmSync(dir, { recursive: true, force: true }); });

const post = (items: unknown) => POST(new Request('http://test/api/orders', { method: 'POST', body: JSON.stringify({ items }) }));
const stock = (id: number) => (db.prepare('SELECT stock FROM products WHERE id = ?').get(id) as { stock: number }).stock;

test('persists an order using server prices', async () => {
  const res = await post([{ productId: 1, quantity: 2, priceCents: 1 }, { productId: 3, quantity: 1 }]);
  assert.equal(res.status, 201);
  const order = await res.json();
  assert.equal(order.totalCents, 3750);
  assert.equal(getOrder(db, order.id).items.length, 2);
  assert.equal(stock(1), 23);
});

test('rolls back the whole order when one line lacks stock', async () => {
  const before = stock(1);
  assert.equal((await post([{ productId: 1, quantity: 1 }, { productId: 4, quantity: 6 }])).status, 409);
  assert.equal(stock(1), before);
});

test('rejects invalid input and duplicate lines that exceed stock', async () => {
  for (const items of [[], [null], [{ productId: 1, quantity: -1 }], [{ productId: 1, quantity: 1.5 }], [{ productId: 99, quantity: 1 }]]) {
    assert.equal((await post(items)).status, 400);
  }
  const line = { productId: 4, quantity: 3 };
  assert.equal((await post([line, line])).status, 409);
});

test('cancelling restores stock only once', async () => {
  const { id } = await (await post([{ productId: 4, quantity: 2 }])).json();
  cancelOrder(db, id);
  assert.throws(() => cancelOrder(db, id), /already cancelled/);
  assert.equal(stock(4), 5);
});

test('separate processes cannot oversell', async () => {
  const run = () => promisify(execFile)(process.execPath, ['--import', 'tsx', 'test/buy.ts', process.env.DB_FILE!]);
  const results = await Promise.all(Array.from({ length: 10 }, run));
  assert.equal(results.filter((r) => r.stdout.trim() === 'bought').length, 5);
  assert.equal(stock(4), 0);
});
