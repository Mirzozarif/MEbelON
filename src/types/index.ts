export type Language = 'ru' | 'tj' | 'en';
export type LocalizedText = Record<Language, string>;
export type ThemeMode = 'system' | 'light' | 'dark';
export type Role = 'customer' | 'master' | 'admin';

export const LANGUAGES: { code: Language; label: string; nativeLabel: string }[] = [
  { code: 'ru', label: 'Русский', nativeLabel: 'Русский' },
  { code: 'tj', label: 'Тоҷикӣ', nativeLabel: 'Тоҷикӣ' },
  { code: 'en', label: 'English', nativeLabel: 'English' },
];

export type OrderStatus =
  | 'new'
  | 'consultation'
  | 'measurement'
  | 'design_approval'
  | 'production'
  | 'ready'
  | 'installation'
  | 'completed';

export const ORDER_STATUSES: OrderStatus[] = [
  'new',
  'consultation',
  'measurement',
  'design_approval',
  'production',
  'ready',
  'installation',
  'completed',
];

export type FurnitureType = 'wardrobe' | 'kitchen' | 'cabinet' | 'shelving' | 'desk';
export const FURNITURE_TYPES: FurnitureType[] = ['wardrobe', 'kitchen', 'cabinet', 'shelving', 'desk'];

export type AccessoryUnit = 'fixed' | 'per_door' | 'per_drawer' | 'per_m2';

export interface AccessoryOption {
  id: string;
  name: LocalizedText;
  price: number;
  unit: AccessoryUnit;
}

export type HardwareTierId = 'economy' | 'standard' | 'premium';

export interface HardwareTier {
  id: HardwareTierId;
  name: LocalizedText;
  perDoor: number;
  perDrawer: number;
  perShelf: number;
}

export interface CalculatorConfig {
  currency: 'TJS';
  sheetWastePercent: number;
  edgeWastePercent: number;
  laborRatePerM2: number;
  edgeBandingRatePerM: number;
  installationRatePerM2: number;
  installationFixed: number;
  manufacturingOverheadPercent: number;
  targetMarginPercent: number;
  hardwareTiers: HardwareTier[];
  accessories: AccessoryOption[];
}

export interface CalculatorInput {
  furnitureType: FurnitureType;
  heightMm: number;
  widthMm: number;
  depthMm: number;
  boardThicknessMm: number;
  shelves: number;
  doors: number;
  drawers: number;
  materialId: string;
  edgeMaterialId: string;
  hardwareTierId: HardwareTierId;
  edgeBanding: boolean;
}

export interface CalculationResult {
  ok: boolean;
  errors: string[];
  boardAreaM2: number;
  boardVolumeM3: number;
  boardAreaBreakdown: {
    sides: number;
    topBottom: number;
    back: number;
    shelves: number;
    dividers: number;
    fronts: number;
    drawerFronts: number;
    drawerBoxes: number;
  };
  sheetAreaM2: number;
  sheetsRequired: number;
  edgeLengthM: number;
  boardCost: number;
  edgeCost: number;
  hardwareCost: number;
  materialCost: number;
  laborCost: number;
  edgeLaborCost: number;
  overheadCost: number;
  installationCost: number;
  productionCost: number;
  sellingPrice: number;
  estimatedProfit: number;
  actualMarginPercent: number;
}

export interface Category {
  id: string;
  slug: string;
  name: LocalizedText;
  description: LocalizedText;
  icon: string;
  coverUrl: string;
  calculatorType: FurnitureType;
  sortOrder: number;
  isActive: boolean;
}

export interface ProductColor {
  name: LocalizedText;
  hex: string;
}

export interface Product {
  id: string;
  categoryId: string;
  slug: string;
  name: LocalizedText;
  description: LocalizedText;
  images: string[];
  materialIds: string[];
  colors: ProductColor[];
  widthCm: number;
  heightCm: number;
  depthCm: number;
  startingPrice: number;
  customizationOptions: LocalizedText[];
  isFeatured: boolean;
  isPopular: boolean;
  isActive: boolean;
  discountPercent: number;
  createdAt: string;
}

export type MaterialKind = 'board' | 'edge';

export interface Material {
  id: string;
  name: LocalizedText;
  kind: MaterialKind;
  pricePerUnit: number;
  sheetWidthMm: number;
  sheetHeightMm: number;
  thicknessMm: number;
  colorHex: string;
  isActive: boolean;
  sortOrder: number;
}

export interface BusinessSettings {
  brandName: string;
  city: string;
  country: string;
  landmark: LocalizedText;
  address: LocalizedText;
  currency: 'TJS';
  phone: string;
  whatsapp: string;
  telegram: string;
  instagram: string;
  email: string;
  workingHours: LocalizedText;
  about: LocalizedText;
}

export interface Banner {
  id: string;
  title: LocalizedText;
  subtitle: LocalizedText;
  imageUrl: string;
  ctaLabel: LocalizedText;
  ctaTarget: string;
  isActive: boolean;
  sortOrder: number;
}

export interface Master {
  id: string;
  name: string;
  specialization: LocalizedText;
  experienceYears: number;
  bio: LocalizedText;
  photoUrl: string;
  phone: string;
  whatsapp: string;
  telegram: string;
  instagram: string;
  completedProjects: number;
  isActive: boolean;
  sortOrder: number;
}

export interface PortfolioProject {
  id: string;
  title: LocalizedText;
  description: LocalizedText;
  categoryId: string;
  images: string[];
  materials: LocalizedText[];
  widthCm: number;
  heightCm: number;
  depthCm: number;
  approximatePrice: number;
  completedAt: string;
  masterId: string | null;
  isPublished: boolean;
  createdAt: string;
}

export type ReviewStatus = 'pending' | 'approved' | 'rejected';

export interface Review {
  id: string;
  orderId: string;
  profileId: string;
  customerName: string;
  rating: number;
  text: string;
  status: ReviewStatus;
  createdAt: string;
}

export type PaymentMethod = 'cash' | 'card' | 'transfer';

export interface Payment {
  id: string;
  orderId: string;
  amount: number;
  method: PaymentMethod;
  note: string;
  paidAt: string;
}

export interface OrderStatusEvent {
  id: string;
  orderId: string;
  fromStatus: OrderStatus | null;
  toStatus: OrderStatus;
  changedBy: string | null;
  createdAt: string;
}

export type OrderSource = 'catalog' | 'builder' | 'calculator' | 'admin' | 'manual';

export interface OrderMeasurements {
  widthCm: number;
  heightCm: number;
  depthCm: number;
}

export interface OrderSpecs {
  materialId?: string;
  materialName?: string;
  color?: string;
  hardwareTierId?: string;
  accessories?: string[];
  requirements?: string;
  comment?: string;
  calculatorResult?: CalculationResult;
  productName?: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  customerId: string;
  profileId: string | null;
  customerName: string;
  customerPhone: string;
  customerAddress: string;
  description: string;
  categoryId: string | null;
  productId: string | null;
  measurements: OrderMeasurements | null;
  specs: OrderSpecs | null;
  estimatedPrice: number | null;
  finalPrice: number | null;
  advancePayment: number;
  productionDeadline: string | null;
  installationDate: string | null;
  status: OrderStatus;
  source: OrderSource;
  comments: string;
  attachments: string[];
  assignedMasterId: string | null;
  payments: Payment[];
  history: OrderStatusEvent[];
  createdAt: string;
  updatedAt: string;
}

export interface Customer {
  id: string;
  profileId: string | null;
  fullName: string;
  phone: string;
  address: string;
  notes: string;
  createdAt: string;
}

export type NotificationType = 'new_order' | 'status' | 'payment' | 'offer' | 'system';

export interface AppNotification {
  id: string;
  userId: string | null;
  roleTarget: Role | null;
  type: NotificationType;
  title: LocalizedText;
  body: LocalizedText;
  orderId: string | null;
  isRead: boolean;
  createdAt: string;
}

export interface CalculationRecord {
  id: string;
  userId: string;
  name: string;
  input: CalculatorInput;
  result: CalculationResult;
  note: string;
  createdAt: string;
  updatedAt: string;
}

export interface AuthUser {
  id: string;
  email: string;
  role: Role;
  fullName: string;
  phone: string;
  address: string;
  avatarUrl: string;
  preferredLanguage: Language;
}

export interface UploadedImage {
  url: string;
  path: string;
}

export interface CreateOrderInput {
  customerName: string;
  customerPhone: string;
  customerAddress: string;
  description: string;
  categoryId?: string | null;
  productId?: string | null;
  measurements?: OrderMeasurements | null;
  specs?: OrderSpecs | null;
  estimatedPrice?: number | null;
  source: OrderSource;
  comments?: string;
  attachments?: string[];
  assignedMasterId?: string | null;
}

export interface OrderPatch {
  customerName?: string;
  customerPhone?: string;
  customerAddress?: string;
  description?: string;
  measurements?: OrderMeasurements | null;
  specs?: OrderSpecs | null;
  estimatedPrice?: number | null;
  finalPrice?: number | null;
  productionDeadline?: string | null;
  installationDate?: string | null;
  status?: OrderStatus;
  comments?: string;
  assignedMasterId?: string | null;
  categoryId?: string | null;
}

export interface DataSnapshot {
  categories: Category[];
  products: Product[];
  materials: Material[];
  calculatorConfig: CalculatorConfig;
  settings: BusinessSettings;
  banners: Banner[];
  orders: Order[];
  customers: Customer[];
  masters: Master[];
  portfolio: PortfolioProject[];
  reviews: Review[];
  favorites: string[];
  notifications: AppNotification[];
  calculations: CalculationRecord[];
  savedAt?: string;
}
