declare namespace Cloudflare {
  interface Env {
    DB: D1Database;
    ASSETS: Fetcher;
    TEST_MIGRATIONS: import('cloudflare:test').D1Migration[];
    APP_URL?: string;
    SHOP_PROVINCE_CODE?: string;
    ALLOW_LEGACY_BCRYPT?: string;
  }
  interface GlobalProps {
    mainModule: typeof import('../src/index');
  }
}
