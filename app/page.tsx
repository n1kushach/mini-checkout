'use client';
import { useCallback, useEffect, useState } from 'react';
import type { Product } from '../lib/types';

type Cart = Record<number, number>;
const money = (cents: number) => `$${(cents / 100).toFixed(2)}`;

export default function Shop() {
  const [products, setProducts] = useState<Product[]>([]);
  const [cart, setCart] = useState<Cart>({});
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  // Fetch stock and reduce cart entries it can no longer cover.
  const load = useCallback(async (saved?: Cart) => {
    const res = await fetch('/api/products');
    if (!res.ok) throw new Error('Request failed');
    const list: Product[] = await res.json();
    setProducts(list);
    setCart((current) => Object.fromEntries(
      list.map((p) => [p.id, Math.min((saved ?? current)[p.id] ?? 0, p.stock)]).filter(([, q]) => q > 0)));
    setReady(true);
  }, []);

  useEffect(() => {
    let saved: Cart = {};
    try { saved = JSON.parse(localStorage.getItem('cart') ?? '{}') ?? {}; } catch {}
    load(saved).catch(() => setMessage('Could not load products. Reload the page.'));
  }, [load]);

  useEffect(() => {
    if (ready) localStorage.setItem('cart', JSON.stringify(cart));
  }, [cart, ready]);

  function setQuantity(p: Product, quantity: number) {
    const next = Math.min(Math.floor(quantity) || 0, p.stock, 1000);
    setCart((current) => {
      const copy = { ...current };
      if (next > 0) copy[p.id] = next; else delete copy[p.id];
      return copy;
    });
  }

  async function placeOrder() {
    setBusy(true);
    try {
      const items = Object.entries(cart).map(([id, quantity]) => ({ productId: Number(id), quantity }));
      const res = await fetch('/api/orders', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ items }) });
      const body = await res.json();
      if (res.ok) setCart({});
      setMessage(res.ok ? `Order placed: ${money(body.totalCents)}. Reference ${body.id}` : body.error);
      await load(res.ok ? {} : undefined);
    } catch {
      setMessage('Could not reach the shop. Check your orders before trying again.');
    } finally {
      setBusy(false);
    }
  }

  const lines = products.filter((p) => cart[p.id]);
  const subtotal = lines.reduce((sum, p) => sum + p.priceCents * cart[p.id], 0);

  return (
    <>
      <main>
        <h1>Products</h1>
        <ul>{products.map((p) => (
          <li key={p.id}>
            <span>{p.name}, {money(p.priceCents)} ({p.stock ? `${p.stock} left` : 'sold out'})</span>
            <button disabled={busy || (cart[p.id] ?? 0) >= p.stock} onClick={() => setQuantity(p, (cart[p.id] ?? 0) + 1)}>Add</button>
          </li>))}
        </ul>
      </main>
      <aside>
        <h2>Your cart</h2>
        <ul>{lines.map((p) => (
          <li key={p.id}>
            <span>{p.name}: {money(p.priceCents * cart[p.id])}</span>
            <input type="number" min={0} max={p.stock} value={cart[p.id]} disabled={busy} aria-label={`Quantity of ${p.name}`} onChange={(e) => setQuantity(p, Number(e.target.value))} />
            <button disabled={busy} onClick={() => setQuantity(p, 0)}>Remove</button>
          </li>))}
        </ul>
        <p>{lines.length ? `Subtotal ${money(subtotal)}. Total ${money(subtotal)}.` : 'Your cart is empty. Add a product to start.'}</p>
        <button disabled={busy || !lines.length} onClick={placeOrder}>Place order</button>
        <p role="status">{message}</p>
      </aside>
    </>
  );
}
