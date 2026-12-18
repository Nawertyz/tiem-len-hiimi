/** Tiệm Len Hiimi Worker: JSON API under /api/*, the React app (static assets) for everything else, cron reconcile. */
import { Hono } from 'hono';
import type { AppEnv, Env } from './env';
import { HttpError } from './lib/http';
import { sameOriginGuard } from './lib/session';
import { account } from './routes/account';
import { admin } from './routes/admin';
import { auth } from './routes/auth';
import { files } from './routes/files';
import { orders } from './routes/orders';
import { pub } from './routes/public';
import { reconcileBatch } from './services/orders';

const api = new Hono<AppEnv>();
api.use('*', async (c, next) => {
  await next();
  if (!c.res.headers.has('Cache-Control')) c.header('Cache-Control', 'no-store');
  c.header('X-Content-Type-Options', 'nosniff');
});
api.use('*', sameOriginGuard);
api.get('/health', async (c) => {
  const m = await c.env.DB.prepare('SELECT COUNT(*) AS n FROM d1_migrations').first<{ n: number }>().catch(() => null);
  return c.json({ ok: true, migrations: m?.n ?? null, time: new Date().toISOString() });
});
api.route('/auth', auth);
api.route('/account', account);
api.route('/', pub);
api.route('/', orders);
api.route('/', admin);
api.route('/', files);
api.notFound((c) => c.json({ message: 'Not found' }, 404));
api.onError((err, c) => {
  if (err instanceof HttpError) return c.json({ ok: false, message: err.message, ...err.extra }, err.status as 400);
  console.error('Unhandled', err);
  return c.json({ ok: false, message: 'Lỗi máy chủ. Vui lòng thử lại.' }, 500);
});

const app = new Hono<AppEnv>();
app.route('/api', api);
app.all('*', (c) => c.env.ASSETS.fetch(c.req.raw));

export default {
  fetch: app.fetch,
  async scheduled(_event: ScheduledController, env: Env, ctx: ExecutionContext) {
    ctx.waitUntil(reconcileBatch(env).then((r) => console.log('reconcile', r)).catch((e) => console.error('reconcile cron', e)));
  },
} satisfies ExportedHandler<Env>;
