import { getDb } from '../../../../lib/db';
import { getOrder } from '../../../../lib/orders';
import { respond } from '../../../../lib/respond';

export const dynamic = 'force-dynamic';
export const GET = (_: Request, { params }: { params: Promise<{ id: string }> }) =>
  respond(async () => getOrder(getDb(), (await params).id));
