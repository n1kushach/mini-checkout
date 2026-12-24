export type Product = { id: number; name: string; priceCents: number; stock: number };
export type OrderItem = { productId: number; name: string; unitPriceCents: number; quantity: number };
export type Order = { id: string; status: 'confirmed' | 'cancelled'; totalCents: number; createdAt: string; items: OrderItem[] };
