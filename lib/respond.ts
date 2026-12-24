import { HttpError } from './orders';

export async function respond(fn: () => unknown, status = 200): Promise<Response> {
  try {
    return Response.json(await fn(), { status });
  } catch (err) {
    if (err instanceof HttpError) return Response.json({ error: err.message }, { status: err.status });
    console.error(err);
    return Response.json({ error: 'Something went wrong' }, { status: 500 });
  }
}
