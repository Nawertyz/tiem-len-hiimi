import { promises as fs } from "fs";
import path from "path";

export type SiteContent = {
  // Hero trang chủ
  heroTitle: string;
  heroSubtitle: string;

  // Giới thiệu
  aboutTitle: string;
  aboutBody: string;

  // Liên hệ
  hotline: string;
  address: string;
  facebookUrl?: string;
  instagramUrl?: string;
  zaloUrl?: string;

  // Danh sách sản phẩm nổi bật (id của Product)
  featuredProductIds: string[];
};

const DEFAULT_CONTENT: SiteContent = {
  heroTitle: "Móc len thủ công",
  heroSubtitle: "Làm bằng cả sự tỉ mỉ và yêu thương.",
  aboutTitle: "Tiệm len Hiimi",
  aboutBody:
    "Sản phẩm móc len thủ công – làm bằng cả sự tỉ mỉ và yêu thương. Bạn có thể chỉnh sửa nội dung này trong trang Admin.",
  hotline: "0916846860",
  address: "850 Láng, phường Láng, Hà Nội",
  facebookUrl: "",
  instagramUrl: "",
  zaloUrl: "",
  featuredProductIds: [],
};

function filePath() {
  // Lưu vào thư mục data/ ở root project (không commit cũng được)
  return path.join(process.cwd(), "data", "site.json");
}

export async function getSiteContent(): Promise<SiteContent> {
  const fp = filePath();
  try {
    const raw = await fs.readFile(fp, "utf-8");
    const json = JSON.parse(raw);
    return { ...DEFAULT_CONTENT, ...json } as SiteContent;
  } catch {
    // Nếu chưa có file => tạo mặc định
    await fs.mkdir(path.dirname(fp), { recursive: true });
    await fs.writeFile(fp, JSON.stringify(DEFAULT_CONTENT, null, 2), "utf-8");
    return DEFAULT_CONTENT;
  }
}

export async function updateSiteContent(patch: Partial<SiteContent>): Promise<SiteContent> {
  const current = await getSiteContent();
  const next: SiteContent = {
    ...current,
    ...patch,
    featuredProductIds: Array.isArray(patch.featuredProductIds)
      ? patch.featuredProductIds.filter(Boolean)
      : current.featuredProductIds,
  };
  const fp = filePath();
  await fs.mkdir(path.dirname(fp), { recursive: true });
  await fs.writeFile(fp, JSON.stringify(next, null, 2), "utf-8");
  return next;
}
