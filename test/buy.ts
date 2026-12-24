// Child process used by the concurrency test: tries to buy one desk lamp.
import { openDb } from '../lib/db';
import { createOrder, HttpError } from '../lib/orders';

try {
  createOrder(openDb(process.argv[2]), [{ productId: 4, quantity: 1 }]);
  console.log('bought');
} catch (err) {
  if (!(err instanceof HttpError && err.status === 409)) throw err;
  console.log('sold out');
}
