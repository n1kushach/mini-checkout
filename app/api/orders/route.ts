import { getDb } from '../../../lib/db';
import { createOrder } from '../../../lib/orders';
import { respond } from '../../../lib/respond';

export const POST = (request: Request) =>
  respond(async () => {
    const body = await request.json().catch(() => null);
    return createOrder(getDb(), body?.items);
  }, 201);
