import type {
  AppNotification,
  AuthUser,
  Banner,
  BusinessSettings,
  CalculationRecord,
  CalculatorConfig,
  Category,
  CreateOrderInput,
  Customer,
  LocalizedText,
  Master,
  Material,
  Order,
  OrderPatch,
  PaymentMethod,
  PortfolioProject,
  Product,
  Review,
  ReviewStatus,
  UploadedImage,
} from '@/types';

export type StorageBucket = 'product-images' | 'portfolio' | 'avatars' | 'order-attachments';

export interface ImageUpload {
  uri: string;
  base64?: string | null;
  mimeType?: string | null;
  fileName?: string | null;
}

/**
 * One data contract for both implementations:
 * - DemoRepository: on-device AsyncStorage, explicitly labelled demo.
 * - SupabaseRepository: PostgreSQL + Auth + Storage with RLS.
 *
 * UI code never calls Supabase or AsyncStorage directly.
 */
export interface Repository {
  readonly mode: 'demo' | 'supabase';

  // Auth & profile
  getSession(): Promise<AuthUser | null>;
  signIn(email: string, password: string): Promise<AuthUser>;
  signUp(input: { email: string; password: string; fullName: string; phone: string }): Promise<AuthUser>;
  signOut(): Promise<void>;
  updateProfile(patch: Partial<Pick<AuthUser, 'fullName' | 'phone' | 'address' | 'avatarUrl' | 'preferredLanguage'>>): Promise<AuthUser>;

  // Catalog & site content
  getCategories(includeInactive?: boolean): Promise<Category[]>;
  saveCategory(category: Category): Promise<Category>;
  deleteCategory(id: string): Promise<void>;
  getProducts(includeInactive?: boolean): Promise<Product[]>;
  saveProduct(product: Product): Promise<Product>;
  deleteProduct(id: string): Promise<void>;
  getMaterials(includeInactive?: boolean): Promise<Material[]>;
  saveMaterial(material: Material): Promise<Material>;
  deleteMaterial(id: string): Promise<void>;
  getCalculatorConfig(): Promise<CalculatorConfig>;
  saveCalculatorConfig(config: CalculatorConfig): Promise<CalculatorConfig>;
  getBusinessSettings(): Promise<BusinessSettings>;
  saveBusinessSettings(settings: BusinessSettings): Promise<BusinessSettings>;
  getBanners(includeInactive?: boolean): Promise<Banner[]>;
  saveBanner(banner: Banner): Promise<Banner>;
  deleteBanner(id: string): Promise<void>;

  // Favorites & calculations
  getFavorites(): Promise<string[]>;
  toggleFavorite(productId: string): Promise<boolean>;
  getCalculations(): Promise<CalculationRecord[]>;
  saveCalculation(record: CalculationRecord): Promise<CalculationRecord>;
  deleteCalculation(id: string): Promise<void>;

  // CRM
  getOrders(): Promise<Order[]>;
  getOrder(id: string): Promise<Order | null>;
  createOrder(input: CreateOrderInput): Promise<Order>;
  updateOrder(id: string, patch: OrderPatch): Promise<Order>;
  deleteOrder(id: string): Promise<void>;
  addPayment(orderId: string, input: { amount: number; method: PaymentMethod; note: string }): Promise<Order>;
  sendPaymentReminder(orderId: string): Promise<void>;
  getCustomers(): Promise<Customer[]>;
  saveCustomer(customer: Customer): Promise<Customer>;
  deleteCustomer(id: string): Promise<void>;

  // Team, portfolio, reviews
  getMasters(includeInactive?: boolean): Promise<Master[]>;
  saveMaster(master: Master): Promise<Master>;
  deleteMaster(id: string): Promise<void>;
  getPortfolio(includeUnpublished?: boolean): Promise<PortfolioProject[]>;
  saveProject(project: PortfolioProject): Promise<PortfolioProject>;
  deleteProject(id: string): Promise<void>;
  getReviews(includeAll?: boolean): Promise<Review[]>;
  getReviewsForOrder(orderId: string): Promise<Review[]>;
  submitReview(input: { orderId: string; rating: number; text: string }): Promise<Review>;
  moderateReview(id: string, status: ReviewStatus): Promise<Review>;
  deleteReview(id: string): Promise<void>;

  // Notifications
  getNotifications(): Promise<AppNotification[]>;
  markNotificationRead(id: string): Promise<void>;
  markAllNotificationsRead(): Promise<void>;
  broadcastOffer(title: LocalizedText, body: LocalizedText): Promise<number>;

  // Files
  uploadImage(bucket: StorageBucket, file: ImageUpload): Promise<UploadedImage>;
}

export const DEMO_PASSWORD = 'demo1234';

export const DEMO_ACCOUNTS = [
  { role: 'admin' as const, email: 'admin@novamebel.tj', labelKey: 'auth.demoAdmin' as const },
  { role: 'master' as const, email: 'master@novamebel.tj', labelKey: 'auth.demoMaster' as const },
  { role: 'customer' as const, email: 'client@mebelon.tj', labelKey: 'auth.demoCustomer' as const },
];

/** Error codes thrown by repositories. UI maps them to localized messages. */
export class RepoError extends Error {
  code: string;
  constructor(code: string, message?: string) {
    super(message ?? code);
    this.name = 'RepoError';
    this.code = code;
  }
}

export function repoErrorCode(error: unknown, fallback = 'generic'): string {
  if (error instanceof RepoError) return error.code;
  if (error && typeof error === 'object' && 'code' in error && typeof (error as { code?: unknown }).code === 'string') {
    return (error as { code: string }).code;
  }
  return fallback;
}
