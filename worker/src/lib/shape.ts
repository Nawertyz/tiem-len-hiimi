/** Converts D1 rows (snake_case) to the camelCase shapes the frontend received from Prisma. */
import type { Row } from './db';

const parseImages = (json: unknown): string[] => {
  try {
    const v = JSON.parse(String(json ?? '[]'));
    return Array.isArray(v) ? v.map(String) : [];
  } catch {
    return [];
  }
};

export function product(r: Row) {
  return {
    id: r.id as string,
    name: r.name as string,
    slug: r.slug as string,
    price: r.price as number,
    quantity: r.quantity as number,
    description: r.description as string,
    category: r.category as string,
    imagesJson: r.images_json as string,
    images: parseImages(r.images_json),
    isActive: r.is_active === 1,
    wholesalePrice: (r.wholesale_price as number | null) ?? null,
    wholesaleQty: (r.wholesale_qty as number | null) ?? null,
    weightGram: r.weight_gram as number,
    createdAt: r.created_at as string,
    updatedAt: r.updated_at as string,
  };
}

/** Public product view: weight is used only by the server for shipping (as before). */
export function publicProduct(r: Row) {
  const { weightGram: _w, ...rest } = product(r);
  void _w;
  return rest;
}

export function order(r: Row) {
  return {
    id: r.id,
    code: r.code,
    status: r.status,
    itemsTotal: r.items_total,
    shippingFee: r.shipping_fee,
    total: r.total,
    depositAmount: r.deposit_amount,
    remainingAmount: r.remaining_amount,
    paymentMethod: r.payment_method,
    depositChannel: r.deposit_channel,
    shippingName: r.shipping_name,
    shippingPhone: r.shipping_phone,
    shippingAddress: r.shipping_address,
    note: r.note,
    payerName: r.payer_name,
    depositProofUrl: r.deposit_proof_url,
    depositDeclaredAt: r.deposit_declared_at,
    depositApprovedAt: r.deposit_approved_at,
    stockDeductedAt: r.stock_deducted_at,
    makingStartedAt: r.making_started_at,
    shippedAt: r.shipped_at,
    completedAt: r.completed_at,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

export function item(r: Row) {
  return {
    id: r.id,
    productId: r.product_id,
    nameSnapshot: r.name_snapshot,
    priceSnapshot: r.price_snapshot,
    quantity: r.quantity,
    imageSnapshot: r.image_snapshot,
  };
}

export function profile(r: Row) {
  return {
    id: r.id,
    email: r.email,
    name: r.name,
    phone: r.phone,
    role: r.role,
    createdAt: r.created_at,
    provinceId: r.province_id,
    districtId: r.district_id,
    wardId: r.ward_id,
    street: r.street,
    addressNote: r.address_note,
  };
}
