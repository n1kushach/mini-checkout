import { getDb } from '../../../lib/db';
import { listProducts } from '../../../lib/orders';
import { respond } from '../../../lib/respond';

export const dynamic = 'force-dynamic';
export const GET = () => respond(() => listProducts(getDb()));
