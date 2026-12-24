import { randomUUID } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import { transaction } from './db';
import type { Order, OrderItem, Product } from './types';

export class HttpError extends Error {
  constructor(public status: number, message: string) { super(message); }
}
// Accept only product ids and quantities; client-sent prices are ignored.
function parseItems(items: unknown): [number, number][] {
  if (!Array.isArray(items) || items.length === 0) throw new HttpError(400, 'Cart is empty');
  const merged = new Map<number, number>();
  for (const item of items) {
    const { productId, quantity } = (item ?? {}) as { productId?: unknown; quantity?: unknown };
    if (typeof productId !== 'number' || typeof quantity !== 'number' || !Number.isSafeInteger(productId) || !Number.isSafeInteger(quantity) || quantity < 1 || quantity > 1000) {
      throw new HttpError(400, 'Each item needs a productId and a quantity from 1 to 1000');
    }
    merged.set(productId, (merged.get(productId) ?? 0) + quantity);
  }
  return [...merged];
}

export function getOrder(db: DatabaseSync, id: string): Order {
  const order = db.prepare('SELECT id, status, total_cents AS totalCents, created_at AS createdAt FROM orders WHERE id = ?').get(id) as Omit<Order, 'items'> | undefined;
  if (!order) throw new HttpError(404, 'Order not found');
  const items = db.prepare('SELECT product_id AS productId, name, unit_price_cents AS unitPriceCents, quantity FROM order_items WHERE order_id = ?').all(id) as OrderItem[];
  return { ...order, items };
}

export function createOrder(db: DatabaseSync, items: unknown): Order {
  const wanted = parseItems(items);
  return transaction(db, () => {
    const id = randomUUID();
    const lines = wanted.map(([productId, quantity]) => {
      const product = db.prepare('SELECT * FROM products WHERE id = ?').get(productId) as { id: number; name: string; price_cents: number; stock: number } | undefined;
      if (!product) throw new HttpError(400, `Unknown product ${productId}`);
      // Check and decrement in one statement, so stock cannot be oversold.
      const { changes } = db.prepare('UPDATE products SET stock = stock - ? WHERE id = ? AND stock >= ?').run(quantity, productId, quantity);
      if (!changes) throw new HttpError(409, `Only ${product.stock} of ${product.name} left`);
      return { ...product, quantity };
    });
    const total = lines.reduce((sum, l) => sum + l.price_cents * l.quantity, 0);
    db.prepare("INSERT INTO orders (id, status, total_cents) VALUES (?, 'confirmed', ?)").run(id, total);
    const insert = db.prepare('INSERT INTO order_items VALUES (?, ?, ?, ?, ?)');
    for (const l of lines) insert.run(id, l.id, l.name, l.price_cents, l.quantity);
    return getOrder(db, id);
  });
}

export function cancelOrder(db: DatabaseSync, id: string): Order {
  return transaction(db, () => {
    const order = getOrder(db, id);
    if (order.status === 'cancelled') throw new HttpError(409, 'Order is already cancelled');
    db.prepare("UPDATE orders SET status = 'cancelled' WHERE id = ?").run(id);
    const restock = db.prepare('UPDATE products SET stock = stock + ? WHERE id = ?');
    for (const item of order.items) restock.run(item.quantity, item.productId);
    return { ...order, status: 'cancelled' as const };
  });
}

export function listProducts(db: DatabaseSync): Product[] {
  return db.prepare('SELECT id, name, price_cents AS priceCents, stock FROM products ORDER BY id').all() as Product[];
}
