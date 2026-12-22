import type {
  AppNotification,
  AuthUser,
  Banner,
  BusinessSettings,
  CalculationRecord,
  CalculatorConfig,
  Category,
  Customer,
  Master,
  Material,
  Order,
  OrderPatch,
  PortfolioProject,
  Product,
  Review,
  UploadedImage,
} from '@/types';

/** PostgREST rows are untyped here because the project ships SQL migrations, not generated DB types. */
export type Row = Record<string, any>;

const num = (value: unknown, fallback = 0): number => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};
const nullableNum = (value: unknown): number | null => (value === null || value === undefined ? null : num(value));
const text = (value: unknown, fallback = ''): string => (typeof value === 'string' ? value : fallback);

export function mapAuthUser(profile: Row, email: string): AuthUser {
  return {
    id: text(profile.id),
    email,
    role: profile.role === 'admin' || profile.role === 'master' ? profile.role : 'customer',
    fullName: text(profile.full_name),
    phone: text(profile.phone),
    address: text(profile.address),
    avatarUrl: text(profile.avatar_url),
    preferredLanguage: profile.preferred_language === 'tj' || profile.preferred_language === 'en' ? profile.preferred_language : 'ru',
  };
}

export function mapCategory(row: Row): Category {
  return {
    id: text(row.id),
    slug: text(row.slug),
    name: row.name ?? { ru: '', tj: '', en: '' },
    description: row.description ?? { ru: '', tj: '', en: '' },
    icon: text(row.icon, 'grid-outline'),
    coverUrl: text(row.cover_url),
    calculatorType: ['wardrobe', 'kitchen', 'cabinet', 'shelving', 'desk'].includes(row.calculator_type) ? row.calculator_type : 'wardrobe',
    sortOrder: num(row.sort_order),
    isActive: Boolean(row.is_active),
  };
}

export function categoryToRow(item: Category): Row {
  return {
    id: item.id,
    slug: item.slug,
    name: item.name,
    description: item.description,
    icon: item.icon,
    cover_url: item.coverUrl,
    calculator_type: item.calculatorType,
    sort_order: item.sortOrder,
    is_active: item.isActive,
  };
}

export function mapProduct(row: Row): Product {
  return {
    id: text(row.id),
    categoryId: text(row.category_id),
    slug: text(row.slug),
    name: row.name ?? { ru: '', tj: '', en: '' },
    description: row.description ?? { ru: '', tj: '', en: '' },
    images: Array.isArray(row.images) ? row.images.filter((x: unknown): x is string => typeof x === 'string') : [],
    materialIds: Array.isArray(row.material_ids) ? row.material_ids.filter((x: unknown): x is string => typeof x === 'string') : [],
    colors: Array.isArray(row.colors) ? row.colors : [],
    widthCm: num(row.width_cm),
    heightCm: num(row.height_cm),
    depthCm: num(row.depth_cm),
    startingPrice: num(row.starting_price),
    customizationOptions: Array.isArray(row.customization_options) ? row.customization_options : [],
    isFeatured: Boolean(row.is_featured),
    isPopular: Boolean(row.is_popular),
    isActive: Boolean(row.is_active),
    discountPercent: num(row.discount_percent),
    createdAt: text(row.created_at, new Date().toISOString()),
  };
}

export function productToRow(item: Product): Row {
  return {
    id: item.id,
    category_id: item.categoryId,
    slug: item.slug,
    name: item.name,
    description: item.description,
    images: item.images,
    material_ids: item.materialIds,
    colors: item.colors,
    width_cm: item.widthCm,
    height_cm: item.heightCm,
    depth_cm: item.depthCm,
    starting_price: item.startingPrice,
    customization_options: item.customizationOptions,
    is_featured: item.isFeatured,
    is_popular: item.isPopular,
    is_active: item.isActive,
    discount_percent: item.discountPercent,
    created_at: item.createdAt,
  };
}

export function mapMaterial(row: Row): Material {
  return {
    id: text(row.id),
    name: row.name ?? { ru: '', tj: '', en: '' },
    kind: row.kind === 'edge' ? 'edge' : 'board',
    pricePerUnit: num(row.price_per_unit),
    sheetWidthMm: num(row.sheet_width_mm),
    sheetHeightMm: num(row.sheet_height_mm),
    thicknessMm: num(row.thickness_mm),
    colorHex: text(row.color_hex, '#CCCCCC'),
    isActive: Boolean(row.is_active),
    sortOrder: num(row.sort_order),
  };
}

export function materialToRow(item: Material): Row {
  return {
    id: item.id,
    name: item.name,
    kind: item.kind,
    price_per_unit: item.pricePerUnit,
    sheet_width_mm: item.sheetWidthMm,
    sheet_height_mm: item.sheetHeightMm,
    thickness_mm: item.thicknessMm,
    color_hex: item.colorHex,
    is_active: item.isActive,
    sort_order: item.sortOrder,
  };
}

export function mapCalculatorConfig(row: Row): CalculatorConfig {
  return {
    currency: 'TJS',
    sheetWastePercent: num(row.sheet_waste_percent),
    edgeWastePercent: num(row.edge_waste_percent),
    laborRatePerM2: num(row.labor_rate_per_m2),
    edgeBandingRatePerM: num(row.edge_banding_rate_per_m),
    installationRatePerM2: num(row.installation_rate_per_m2),
    installationFixed: num(row.installation_fixed),
    manufacturingOverheadPercent: num(row.manufacturing_overhead_percent),
    targetMarginPercent: num(row.target_margin_percent),
    hardwareTiers: Array.isArray(row.hardware_tiers) ? row.hardware_tiers : [],
    accessories: Array.isArray(row.accessories) ? row.accessories : [],
  };
}

export function calculatorConfigToRow(item: CalculatorConfig): Row {
  return {
    id: 1,
    currency: 'TJS',
    sheet_waste_percent: item.sheetWastePercent,
    edge_waste_percent: item.edgeWastePercent,
    labor_rate_per_m2: item.laborRatePerM2,
    edge_banding_rate_per_m: item.edgeBandingRatePerM,
    installation_rate_per_m2: item.installationRatePerM2,
    installation_fixed: item.installationFixed,
    manufacturing_overhead_percent: item.manufacturingOverheadPercent,
    target_margin_percent: item.targetMarginPercent,
    hardware_tiers: item.hardwareTiers,
    accessories: item.accessories,
  };
}

export function mapSettings(row: Row): BusinessSettings {
  return {
    brandName: text(row.brand_name, 'NOVA MEBEL'),
    city: text(row.city),
    country: text(row.country),
    landmark: row.landmark ?? { ru: '', tj: '', en: '' },
    address: row.address ?? { ru: '', tj: '', en: '' },
    currency: 'TJS',
    phone: text(row.phone),
    whatsapp: text(row.whatsapp),
    telegram: text(row.telegram),
    instagram: text(row.instagram),
    email: text(row.email),
    workingHours: row.working_hours ?? { ru: '', tj: '', en: '' },
    about: row.about ?? { ru: '', tj: '', en: '' },
  };
}

export function settingsToRow(item: BusinessSettings): Row {
  return {
    id: 1,
    brand_name: item.brandName,
    city: item.city,
    country: item.country,
    landmark: item.landmark,
    address: item.address,
    currency: 'TJS',
    phone: item.phone,
    whatsapp: item.whatsapp,
    telegram: item.telegram,
    instagram: item.instagram,
    email: item.email,
    working_hours: item.workingHours,
    about: item.about,
  };
}

export function mapBanner(row: Row): Banner {
  return {
    id: text(row.id),
    title: row.title ?? { ru: '', tj: '', en: '' },
    subtitle: row.subtitle ?? { ru: '', tj: '', en: '' },
    imageUrl: text(row.image_url),
    ctaLabel: row.cta_label ?? { ru: '', tj: '', en: '' },
    ctaTarget: text(row.cta_target),
    isActive: Boolean(row.is_active),
    sortOrder: num(row.sort_order),
  };
}

export function bannerToRow(item: Banner): Row {
  return {
    id: item.id,
    title: item.title,
    subtitle: item.subtitle,
    image_url: item.imageUrl,
    cta_label: item.ctaLabel,
    cta_target: item.ctaTarget,
    is_active: item.isActive,
    sort_order: item.sortOrder,
  };
}

export function mapCustomer(row: Row): Customer {
  return {
    id: text(row.id),
    profileId: row.profile_id ? text(row.profile_id) : null,
    fullName: text(row.full_name),
    phone: text(row.phone),
    address: text(row.address),
    notes: text(row.notes),
    createdAt: text(row.created_at),
  };
}

export function customerToRow(item: Customer): Row {
  return {
    id: item.id,
    profile_id: item.profileId,
    full_name: item.fullName,
    phone: item.phone,
    address: item.address,
    notes: item.notes,
    created_at: item.createdAt,
  };
}

export function mapOrder(row: Row): Order {
  return {
    id: text(row.id),
    orderNumber: text(row.order_number),
    customerId: text(row.customer_id),
    profileId: row.profile_id ? text(row.profile_id) : null,
    customerName: text(row.customer_name),
    customerPhone: text(row.customer_phone),
    customerAddress: text(row.customer_address),
    description: text(row.description),
    categoryId: row.category_id ? text(row.category_id) : null,
    productId: row.product_id ? text(row.product_id) : null,
    measurements: row.measurements ?? null,
    specs: row.specs ?? null,
    estimatedPrice: nullableNum(row.estimated_price),
    finalPrice: nullableNum(row.final_price),
    advancePayment: num(row.advance_payment),
    productionDeadline: row.production_deadline ? text(row.production_deadline) : null,
    installationDate: row.installation_date ? text(row.installation_date) : null,
    status: row.status,
    source: row.source,
    comments: text(row.comments),
    attachments: Array.isArray(row.attachments) ? row.attachments.filter((x: unknown): x is string => typeof x === 'string') : [],
    assignedMasterId: row.assigned_master_id ? text(row.assigned_master_id) : null,
    payments: Array.isArray(row.order_payments)
      ? row.order_payments
          .map((payment: Row) => ({
            id: text(payment.id),
            orderId: text(payment.order_id),
            amount: num(payment.amount),
            method: payment.method,
            note: text(payment.note),
            paidAt: text(payment.paid_at),
          }))
          .sort((a: Order['payments'][number], b: Order['payments'][number]) => a.paidAt.localeCompare(b.paidAt))
      : [],
    history: Array.isArray(row.order_status_history)
      ? row.order_status_history
          .map((event: Row) => ({
            id: text(event.id),
            orderId: text(event.order_id),
            fromStatus: event.from_status ?? null,
            toStatus: event.to_status,
            changedBy: event.changed_by ?? null,
            createdAt: text(event.created_at),
          }))
          .sort((a: Order['history'][number], b: Order['history'][number]) => a.createdAt.localeCompare(b.createdAt))
      : [],
    createdAt: text(row.created_at),
    updatedAt: text(row.updated_at),
  };
}

/** Only editable business fields are sent. Status, payments and advance are handled by DB triggers/RPCs. */
export function orderPatchToRow(patch: OrderPatch): Row {
  const row: Row = {};
  if ('customerName' in patch) row.customer_name = patch.customerName;
  if ('customerPhone' in patch) row.customer_phone = patch.customerPhone;
  if ('customerAddress' in patch) row.customer_address = patch.customerAddress;
  if ('description' in patch) row.description = patch.description;
  if ('measurements' in patch) row.measurements = patch.measurements ?? null;
  if ('specs' in patch) row.specs = patch.specs ?? null;
  if ('estimatedPrice' in patch) row.estimated_price = patch.estimatedPrice ?? null;
  if ('finalPrice' in patch) row.final_price = patch.finalPrice ?? null;
  if ('productionDeadline' in patch) row.production_deadline = patch.productionDeadline ?? null;
  if ('installationDate' in patch) row.installation_date = patch.installationDate ?? null;
  if ('status' in patch) row.status = patch.status;
  if ('comments' in patch) row.comments = patch.comments ?? '';
  if ('assignedMasterId' in patch) row.assigned_master_id = patch.assignedMasterId ?? null;
  if ('categoryId' in patch) row.category_id = patch.categoryId ?? null;
  return row;
}

export function mapMaster(row: Row): Master {
  return {
    id: text(row.id),
    name: text(row.name),
    specialization: row.specialization ?? { ru: '', tj: '', en: '' },
    experienceYears: num(row.experience_years),
    bio: row.bio ?? { ru: '', tj: '', en: '' },
    photoUrl: text(row.photo_url),
    phone: text(row.phone),
    whatsapp: text(row.whatsapp),
    telegram: text(row.telegram),
    instagram: text(row.instagram),
    completedProjects: num(row.completed_projects),
    isActive: Boolean(row.is_active),
    sortOrder: num(row.sort_order),
  };
}

export function masterToRow(item: Master): Row {
  return {
    id: item.id,
    name: item.name,
    specialization: item.specialization,
    experience_years: item.experienceYears,
    bio: item.bio,
    photo_url: item.photoUrl,
    phone: item.phone,
    whatsapp: item.whatsapp,
    telegram: item.telegram,
    instagram: item.instagram,
    completed_projects: item.completedProjects,
    is_active: item.isActive,
    sort_order: item.sortOrder,
  };
}

export function mapProject(row: Row): PortfolioProject {
  return {
    id: text(row.id),
    title: row.title ?? { ru: '', tj: '', en: '' },
    description: row.description ?? { ru: '', tj: '', en: '' },
    categoryId: text(row.category_id),
    images: Array.isArray(row.images) ? row.images.filter((x: unknown): x is string => typeof x === 'string') : [],
    materials: Array.isArray(row.materials) ? row.materials : [],
    widthCm: num(row.width_cm),
    heightCm: num(row.height_cm),
    depthCm: num(row.depth_cm),
    approximatePrice: num(row.approximate_price),
    completedAt: text(row.completed_at),
    masterId: row.master_id ? text(row.master_id) : null,
    isPublished: Boolean(row.is_published),
    createdAt: text(row.created_at),
  };
}

export function projectToRow(item: PortfolioProject): Row {
  return {
    id: item.id,
    title: item.title,
    description: item.description,
    category_id: item.categoryId,
    images: item.images,
    materials: item.materials,
    width_cm: item.widthCm,
    height_cm: item.heightCm,
    depth_cm: item.depthCm,
    approximate_price: item.approximatePrice,
    completed_at: item.completedAt,
    master_id: item.masterId,
    is_published: item.isPublished,
    created_at: item.createdAt,
  };
}

export function mapReview(row: Row): Review {
  return {
    id: text(row.id),
    orderId: text(row.order_id),
    profileId: text(row.profile_id),
    customerName: text(row.customer_name),
    rating: num(row.rating),
    text: text(row.text),
    status: row.status,
    createdAt: text(row.created_at),
  };
}

export function mapNotification(row: Row): AppNotification {
  return {
    id: text(row.id),
    userId: row.user_id ? text(row.user_id) : null,
    roleTarget: row.role_target ?? null,
    type: row.type,
    title: row.title ?? { ru: '', tj: '', en: '' },
    body: row.body ?? { ru: '', tj: '', en: '' },
    orderId: row.order_id ? text(row.order_id) : null,
    isRead: Boolean(row.is_read),
    createdAt: text(row.created_at),
  };
}

export function mapCalculation(row: Row): CalculationRecord {
  return {
    id: text(row.id),
    userId: text(row.user_id),
    name: text(row.name),
    input: row.input,
    result: row.result,
    note: text(row.note),
    createdAt: text(row.created_at),
    updatedAt: text(row.updated_at),
  };
}

export function uploadedPath(bucket: string, userId: string, id: string, file: { mimeType?: string | null; fileName?: string | null }): { path: string; mime: string; ext: string } {
  const rawMime = (file.mimeType ?? '').toLowerCase();
  const fromName = (file.fileName ?? '').toLowerCase();
  let mime = 'image/jpeg';
  if (rawMime === 'image/png' || fromName.endsWith('.png')) mime = 'image/png';
  if (rawMime === 'image/webp' || fromName.endsWith('.webp')) mime = 'image/webp';
  const ext = mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : 'jpg';
  return { path: `${bucket}/${userId}/${id}.${ext}`, mime, ext };
}

export type { UploadedImage };
