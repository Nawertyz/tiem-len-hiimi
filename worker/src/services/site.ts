/** Site content (hero, about, contact, featured products) stored in D1 – replaces data/site.json. */
import type { Env } from '../env';
import { first } from '../lib/db';

export interface SiteContent {
  heroTitle: string;
  heroSubtitle: string;
  aboutTitle: string;
  aboutBody: string;
  hotline: string;
  address: string;
  facebookUrl?: string;
  instagramUrl?: string;
  zaloUrl?: string;
  featuredProductIds: string[];
}

export const DEFAULT_SITE: SiteContent = {
  heroTitle: 'Móc len thủ công',
  heroSubtitle: 'Làm bằng cả sự tỉ mỉ và yêu thương.',
  aboutTitle: 'Tiệm Len Hiimi',
  aboutBody: 'Sản phẩm móc len thủ công – làm bằng cả sự tỉ mỉ và yêu thương. Bạn có thể chỉnh sửa nội dung này trong trang Admin.',
  hotline: '0916846860',
  address: '850 Láng, phường Láng, Hà Nội',
  facebookUrl: '',
  instagramUrl: '',
  zaloUrl: '',
  featuredProductIds: [],
};

export async function getSite(env: Env): Promise<SiteContent> {
  const row = await first<{ value_json: string }>(env, "SELECT value_json FROM site_settings WHERE key = 'site'");
  if (!row) return DEFAULT_SITE;
  try {
    return { ...DEFAULT_SITE, ...(JSON.parse(row.value_json) as Partial<SiteContent>) };
  } catch {
    return DEFAULT_SITE;
  }
}

const TEXT_KEYS = ['heroTitle', 'heroSubtitle', 'aboutTitle', 'aboutBody', 'hotline', 'address', 'facebookUrl', 'instagramUrl', 'zaloUrl'] as const;

/** Only known keys are stored; URLs must be http(s) (the old version stored any JSON the admin sent). */
export async function updateSite(env: Env, patch: Record<string, unknown>): Promise<SiteContent> {
  const next: SiteContent = { ...(await getSite(env)) };
  for (const k of TEXT_KEYS) {
    if (typeof patch[k] === 'string') {
      const v = (patch[k] as string).slice(0, k === 'aboutBody' ? 5000 : 300);
      if (k.endsWith('Url') && v && !/^https?:\/\//i.test(v)) throw new Error(`${k} phải bắt đầu bằng http(s)://`);
      next[k] = v;
    }
  }
  if (Array.isArray(patch.featuredProductIds)) next.featuredProductIds = patch.featuredProductIds.map(String).filter(Boolean).slice(0, 24);
  await env.DB.prepare(
    "INSERT INTO site_settings (key, value_json, updated_at) VALUES ('site', ?, ?) ON CONFLICT (key) DO UPDATE SET value_json = excluded.value_json, updated_at = excluded.updated_at",
  )
    .bind(JSON.stringify(next), new Date().toISOString())
    .run();
  return next;
}
