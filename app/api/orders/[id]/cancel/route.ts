import { getDb } from '../../../../../lib/db';
import { cancelOrder } from '../../../../../lib/orders';
import { respond } from '../../../../../lib/respond';

export const POST = (_: Request, { params }: { params: Promise<{ id: string }> }) =>
  respond(async () => cancelOrder(getDb(), (await params).id));
