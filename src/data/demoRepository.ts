import AsyncStorage from '@react-native-async-storage/async-storage';

import { createDemoDb } from '@/demo/seed';
import type { DemoDb, DemoUser } from '@/demo/types';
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
  NotificationType,
  Order,
  OrderPatch,
  PaymentMethod,
  PortfolioProject,
  Product,
  Review,
  ReviewStatus,
  Role,
  UploadedImage,
} from '@/types';
import { newId } from '@/utils/id';
import { l } from '@/utils/text';
import { RepoError, type ImageUpload, type Repository, type StorageBucket } from './repository';

const DEMO_KEY = '@mebelon/demo-db/v1';
const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

function deepFreezeNoop(): void {
  // placeholder keeps tree-shakers from merging demo code into production chunks
}

/**
 * Local demo repository. All data stays in AsyncStorage on the current device.
 * It intentionally mimics the production Repository contract, including role checks,
 * so the UI can be tested end-to-end without pretending to be a live server.
 */
export class DemoRepository implements Repository {
  readonly mode = 'demo' as const;
  private db: DemoDb | null = null;

  private async load(): Promise<DemoDb> {
    if (this.db) return this.db;
    try {
      const raw = await AsyncStorage.getItem(DEMO_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as DemoDb;
        if (parsed && parsed.version === 1 && Array.isArray(parsed.products)) {
          this.db = parsed;
          return parsed;
        }
      }
    } catch {
      // Corrupt or unavailable storage: recreate the explicit demo dataset.
    }
    const seeded = createDemoDb();
    this.db = seeded;
    await this.persist();
    return seeded;
  }

  private async persist(): Promise<void> {
    if (!this.db) return;
    try {
      await AsyncStorage.setItem(DEMO_KEY, JSON.stringify(this.db));
    } catch {
      throw new RepoError('storage_full', 'Demo storage is unavailable or full');
    }
  }

  private async user(): Promise<DemoUser | null> {
    const db = await this.load();
    return db.users.find((item) => item.id === db.sessionUserId) ?? null;
  }

  private async requireUser(): Promise<DemoUser> {
    const user = await this.user();
    if (!user) throw new RepoError('not_authenticated');
    return user;
  }

  private async requireStaff(): Promise<DemoUser> {
    const user = await this.requireUser();
    if (user.role !== 'admin' && user.role !== 'master') throw new RepoError('not_authorized');
    return user;
  }

  private async requireAdmin(): Promise<DemoUser> {
    const user = await this.requireUser();
    if (user.role !== 'admin') throw new RepoError('not_authorized');
    return user;
  }

  private toAuth(user: DemoUser): AuthUser {
    const { password: _password, ...rest } = user;
    return clone(rest);
  }

  async getSession(): Promise<AuthUser | null> {
    const user = await this.user();
    return user ? this.toAuth(user) : null;
  }

  async signIn(email: string, password: string): Promise<AuthUser> {
    const db = await this.load();
    const normalized = email.trim().toLowerCase();
    const user = db.users.find((item) => item.email.toLowerCase() === normalized);
    if (!user || user.password !== password) throw new RepoError('invalid_credentials');
    db.sessionUserId = user.id;
    await this.persist();
    return this.toAuth(user);
  }

  async signUp(input: { email: string; password: string; fullName: string; phone: string }): Promise<AuthUser> {
    const db = await this.load();
    const email = input.email.trim().toLowerCase();
    const fullName = input.fullName.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new RepoError('invalid_email');
    if (input.password.length < 6) throw new RepoError('weak_password');
    if (!fullName) throw new RepoError('invalid_name');
    if (db.users.some((item) => item.email.toLowerCase() === email)) throw new RepoError('email_exists');
    const user: DemoUser = {
      id: newId(),
      email,
      password: input.password,
      role: 'customer',
      fullName,
      phone: input.phone.trim(),
      address: '',
      avatarUrl: '',
      preferredLanguage: 'ru',
    };
    db.users.push(user);
    db.customers.push({
      id: newId(),
      profileId: user.id,
      fullName: user.fullName,
      phone: user.phone,
      address: '',
      notes: '',
      createdAt: new Date().toISOString(),
    });
    db.sessionUserId = user.id;
    await this.persist();
    return this.toAuth(user);
  }

  async signOut(): Promise<void> {
    const db = await this.load();
    db.sessionUserId = null;
    await this.persist();
  }

  async updateProfile(patch: Partial<Pick<AuthUser, 'fullName' | 'phone' | 'address' | 'avatarUrl' | 'preferredLanguage'>>): Promise<AuthUser> {
    const db = await this.load();
    const user = await this.requireUser();
    Object.assign(user, {
      fullName: patch.fullName?.trim() ?? user.fullName,
      phone: patch.phone?.trim() ?? user.phone,
      address: patch.address?.trim() ?? user.address,
      avatarUrl: patch.avatarUrl ?? user.avatarUrl,
      preferredLanguage: patch.preferredLanguage ?? user.preferredLanguage,
    });
    const customer = db.customers.find((item) => item.profileId === user.id);
    if (customer) {
      customer.fullName = user.fullName;
      customer.phone = user.phone;
      customer.address = user.address;
    }
    await this.persist();
    return this.toAuth(user);
  }

  // ---------------------------------------------------------------- Catalog

  async getCategories(includeInactive = false): Promise<Category[]> {
    const db = await this.load();
    const user = await this.user();
    const canSeeAll = includeInactive && user?.role === 'admin';
    return clone(db.categories.filter((item) => canSeeAll || item.isActive).sort((a, b) => a.sortOrder - b.sortOrder));
  }

  async saveCategory(category: Category): Promise<Category> {
    await this.requireAdmin();
    const db = await this.load();
    const index = db.categories.findIndex((item) => item.id === category.id);
    if (index >= 0) db.categories[index] = clone(category);
    else db.categories.push(clone(category));
    await this.persist();
    return clone(category);
  }

  async deleteCategory(id: string): Promise<void> {
    await this.requireAdmin();
    const db = await this.load();
    if (db.products.some((item) => item.categoryId === id) || db.portfolio.some((item) => item.categoryId === id)) {
      throw new RepoError('category_in_use');
    }
    db.categories = db.categories.filter((item) => item.id !== id);
    await this.persist();
  }

  async getProducts(includeInactive = false): Promise<Product[]> {
    const db = await this.load();
    const user = await this.user();
    const canSeeAll = includeInactive && (user?.role === 'admin' || user?.role === 'master');
    return clone(db.products.filter((item) => canSeeAll || item.isActive).sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
  }

  async saveProduct(product: Product): Promise<Product> {
    await this.requireAdmin();
    const db = await this.load();
    const index = db.products.findIndex((item) => item.id === product.id);
    if (index >= 0) db.products[index] = clone(product);
    else db.products.push(clone(product));
    await this.persist();
    return clone(product);
  }

  async deleteProduct(id: string): Promise<void> {
    await this.requireAdmin();
    const db = await this.load();
    db.products = db.products.filter((item) => item.id !== id);
    db.favorites = db.favorites.filter((item) => item.productId !== id);
    await this.persist();
  }

  async getMaterials(includeInactive = false): Promise<Material[]> {
    const db = await this.load();
    const user = await this.user();
    const canSeeAll = includeInactive && (user?.role === 'admin' || user?.role === 'master');
    return clone(db.materials.filter((item) => canSeeAll || item.isActive).sort((a, b) => a.sortOrder - b.sortOrder));
  }

  async saveMaterial(material: Material): Promise<Material> {
    await this.requireAdmin();
    const db = await this.load();
    const index = db.materials.findIndex((item) => item.id === material.id);
    if (index >= 0) db.materials[index] = clone(material);
    else db.materials.push(clone(material));
    await this.persist();
    return clone(material);
  }

  async deleteMaterial(id: string): Promise<void> {
    await this.requireAdmin();
    const db = await this.load();
    if (db.products.some((item) => item.materialIds.includes(id))) throw new RepoError('material_in_use');
    db.materials = db.materials.filter((item) => item.id !== id);
    await this.persist();
  }

  async getCalculatorConfig(): Promise<CalculatorConfig> {
    const db = await this.load();
    return clone(db.calculatorConfig);
  }

  async saveCalculatorConfig(config: CalculatorConfig): Promise<CalculatorConfig> {
    await this.requireAdmin();
    const db = await this.load();
    db.calculatorConfig = clone(config);
    await this.persist();
    return clone(config);
  }

  async getBusinessSettings(): Promise<BusinessSettings> {
    const db = await this.load();
    return clone(db.settings);
  }

  async saveBusinessSettings(settings: BusinessSettings): Promise<BusinessSettings> {
    await this.requireAdmin();
    const db = await this.load();
    db.settings = clone(settings);
    await this.persist();
    return clone(settings);
  }

  async getBanners(includeInactive = false): Promise<Banner[]> {
    const db = await this.load();
    const user = await this.user();
    const canSeeAll = includeInactive && user?.role === 'admin';
    return clone(db.banners.filter((item) => canSeeAll || item.isActive).sort((a, b) => a.sortOrder - b.sortOrder));
  }

  async saveBanner(banner: Banner): Promise<Banner> {
    await this.requireAdmin();
    const db = await this.load();
    const index = db.banners.findIndex((item) => item.id === banner.id);
    if (index >= 0) db.banners[index] = clone(banner);
    else db.banners.push(clone(banner));
    await this.persist();
    return clone(banner);
  }

  async deleteBanner(id: string): Promise<void> {
    await this.requireAdmin();
    const db = await this.load();
    db.banners = db.banners.filter((item) => item.id !== id);
    await this.persist();
  }

  // ---------------------------------------------------------------- Favorites & calculations

  async getFavorites(): Promise<string[]> {
    const db = await this.load();
    const user = await this.user();
    if (!user) return [];
    return db.favorites.filter((item) => item.userId === user.id).map((item) => item.productId);
  }

  async toggleFavorite(productId: string): Promise<boolean> {
    const db = await this.load();
    const user = await this.requireUser();
    const index = db.favorites.findIndex((item) => item.userId === user.id && item.productId === productId);
    if (index >= 0) {
      db.favorites.splice(index, 1);
      await this.persist();
      return false;
    }
    db.favorites.push({ userId: user.id, productId });
    await this.persist();
    return true;
  }

  async getCalculations(): Promise<CalculationRecord[]> {
    const db = await this.load();
    const user = await this.user();
    if (!user) return [];
    return clone(db.calculations.filter((item) => item.userId === user.id).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)));
  }

  async saveCalculation(record: CalculationRecord): Promise<CalculationRecord> {
    const db = await this.load();
    const user = await this.requireUser();
    const now = new Date().toISOString();
    const saved: CalculationRecord = { ...clone(record), userId: user.id, updatedAt: now, createdAt: record.createdAt || now };
    const index = db.calculations.findIndex((item) => item.id === saved.id && item.userId === user.id);
    if (index >= 0) db.calculations[index] = saved;
    else db.calculations.push(saved);
    await this.persist();
    return clone(saved);
  }

  async deleteCalculation(id: string): Promise<void> {
    const db = await this.load();
    const user = await this.requireUser();
    db.calculations = db.calculations.filter((item) => !(item.id === id && item.userId === user.id));
    await this.persist();
  }

  // ---------------------------------------------------------------- CRM

  async getOrders(): Promise<Order[]> {
    const db = await this.load();
    const user = await this.user();
    if (!user) return [];
    const visible = user.role === 'admin' || user.role === 'master' ? db.orders : db.orders.filter((item) => item.profileId === user.id);
    return clone([...visible].sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
  }

  async getOrder(id: string): Promise<Order | null> {
    const db = await this.load();
    const user = await this.user();
    if (!user) return null;
    const order = db.orders.find((item) => item.id === id);
    if (!order) return null;
    if (user.role === 'customer' && order.profileId !== user.id) return null;
    return clone(order);
  }

  private notifyStaff(db: DemoDb, type: NotificationType, title: LocalizedText, body: LocalizedText, orderId: string | null): void {
    for (const user of db.users) {
      if (user.role !== 'admin' && user.role !== 'master') continue;
      db.notifications.push({
        id: newId(),
        userId: user.id,
        roleTarget: user.role,
        type,
        title: clone(title),
        body: clone(body),
        orderId,
        isRead: false,
        createdAt: new Date().toISOString(),
      });
    }
  }

  async createOrder(input: CreateOrderInput): Promise<Order> {
    const db = await this.load();
    const user = await this.requireUser();
    const now = new Date().toISOString();
    const phone = input.customerPhone.trim();
    const fullName = input.customerName.trim() || user.fullName;
    let customer = db.customers.find((item) =>
      user.role === 'customer' ? item.profileId === user.id : Boolean(phone) && item.phone === phone,
    );
    if (!customer) {
      customer = {
        id: newId(),
        profileId: user.role === 'customer' ? user.id : null,
        fullName,
        phone,
        address: input.customerAddress.trim(),
        notes: '',
        createdAt: now,
      };
      db.customers.push(customer);
    } else {
      customer.fullName = fullName;
      customer.phone = phone || customer.phone;
      customer.address = input.customerAddress.trim() || customer.address;
    }

    db.orderSeq += 1;
    const year = String(new Date().getFullYear()).slice(-2);
    const order: Order = {
      id: newId(),
      orderNumber: `NM-${year}-${String(db.orderSeq).padStart(4, '0')}`,
      customerId: customer.id,
      profileId: customer.profileId,
      customerName: customer.fullName,
      customerPhone: customer.phone,
      customerAddress: customer.address,
      description: input.description.trim(),
      categoryId: input.categoryId ?? null,
      productId: input.productId ?? null,
      measurements: input.measurements ?? null,
      specs: input.specs ?? null,
      estimatedPrice: input.estimatedPrice ?? null,
      finalPrice: null,
      advancePayment: 0,
      productionDeadline: null,
      installationDate: null,
      status: 'new',
      source: input.source,
      comments: input.comments?.trim() ?? '',
      attachments: input.attachments ?? [],
      assignedMasterId: input.assignedMasterId ?? null,
      payments: [],
      history: [{ id: newId(), orderId: '', fromStatus: null, toStatus: 'new', changedBy: user.id, createdAt: now }],
      createdAt: now,
      updatedAt: now,
    };
    order.history[0].orderId = order.id;
    db.orders.push(order);

    const short = order.description.length > 70 ? `${order.description.slice(0, 70)}…` : order.description;
    this.notifyStaff(
      db,
      'new_order',
      l('Новая заявка', 'Дархости нав', 'New request'),
      l(`Заказ ${order.orderNumber}: ${short}`, `Фармоиши ${order.orderNumber}: ${short}`, `Order ${order.orderNumber}: ${short}`),
      order.id,
    );
    await this.persist();
    return clone(order);
  }

  async updateOrder(id: string, patch: OrderPatch): Promise<Order> {
    const db = await this.load();
    const actor = await this.requireStaff();
    const order = db.orders.find((item) => item.id === id);
    if (!order) throw new RepoError('not_found');
    const now = new Date().toISOString();
    const previousStatus = order.status;

    order.customerName = patch.customerName?.trim() ?? order.customerName;
    order.customerPhone = patch.customerPhone?.trim() ?? order.customerPhone;
    order.customerAddress = patch.customerAddress?.trim() ?? order.customerAddress;
    order.description = patch.description?.trim() ?? order.description;
    if ('measurements' in patch) order.measurements = patch.measurements ?? null;
    if ('specs' in patch) order.specs = patch.specs ?? null;
    if ('estimatedPrice' in patch) order.estimatedPrice = patch.estimatedPrice ?? null;
    if ('finalPrice' in patch) {
      if (patch.finalPrice !== null && patch.finalPrice !== undefined && patch.finalPrice < 0) throw new RepoError('invalid_amount');
      order.finalPrice = patch.finalPrice ?? null;
    }
    if ('productionDeadline' in patch) order.productionDeadline = patch.productionDeadline ?? null;
    if ('installationDate' in patch) order.installationDate = patch.installationDate ?? null;
    if ('comments' in patch) order.comments = patch.comments?.trim() ?? '';
    if ('assignedMasterId' in patch) order.assignedMasterId = patch.assignedMasterId ?? null;
    if ('categoryId' in patch) order.categoryId = patch.categoryId ?? null;

    if (patch.status && patch.status !== previousStatus) {
      order.status = patch.status;
      order.history.push({ id: newId(), orderId: order.id, fromStatus: previousStatus, toStatus: patch.status, changedBy: actor.id, createdAt: now });
      if (order.profileId) {
        const customerUser = db.users.find((item) => item.id === order.profileId);
        if (customerUser) {
          const status = STATUS_TEXT[patch.status];
          db.notifications.push({
            id: newId(),
            userId: customerUser.id,
            roleTarget: null,
            type: 'status',
            title: l('Статус заказа обновлён', 'Ҳолати фармоиш навсозӣ шуд', 'Order status updated'),
            body: l(`Заказ ${order.orderNumber}: ${status.ru}`, `Фармоиши ${order.orderNumber}: ${status.tj}`, `Order ${order.orderNumber}: ${status.en}`),
            orderId: order.id,
            isRead: false,
            createdAt: now,
          });
        }
      }
    }
    if (order.profileId) {
      const customer = db.customers.find((item) => item.id === order.customerId);
      if (customer) {
        customer.fullName = order.customerName;
        customer.phone = order.customerPhone;
        customer.address = order.customerAddress;
      }
    }
    order.updatedAt = now;
    await this.persist();
    return clone(order);
  }

  async deleteOrder(id: string): Promise<void> {
    await this.requireAdmin();
    const db = await this.load();
    db.orders = db.orders.filter((item) => item.id !== id);
    db.reviews = db.reviews.filter((item) => item.orderId !== id);
    db.notifications = db.notifications.filter((item) => item.orderId !== id);
    await this.persist();
  }

  async addPayment(orderId: string, input: { amount: number; method: PaymentMethod; note: string }): Promise<Order> {
    await this.requireStaff();
    const db = await this.load();
    const order = db.orders.find((item) => item.id === orderId);
    if (!order) throw new RepoError('not_found');
    if (order.finalPrice === null) throw new RepoError('final_price_required');
    if (!Number.isFinite(input.amount) || input.amount <= 0) throw new RepoError('invalid_amount');
    const paid = order.payments.reduce((sum, item) => sum + item.amount, 0);
    if (paid + input.amount > order.finalPrice + 0.01) throw new RepoError('payment_exceeds');
    const now = new Date().toISOString();
    order.payments.push({ id: newId(), orderId, amount: Math.round(input.amount * 100) / 100, method: input.method, note: input.note.trim(), paidAt: now });
    order.advancePayment = Math.round((paid + input.amount) * 100) / 100;
    order.updatedAt = now;
    await this.persist();
    return clone(order);
  }

  async sendPaymentReminder(orderId: string): Promise<void> {
    await this.requireStaff();
    const db = await this.load();
    const order = db.orders.find((item) => item.id === orderId);
    if (!order) throw new RepoError('not_found');
    if (!order.profileId) throw new RepoError('no_customer_account');
    const total = order.finalPrice ?? order.estimatedPrice ?? 0;
    const paid = order.payments.reduce((sum, item) => sum + item.amount, 0);
    const balance = Math.max(0, total - paid);
    const amount = new Intl.NumberFormat('ru-RU').format(Math.round(balance));
    try {
      db.notifications.push({
        id: newId(),
        userId: order.profileId,
        roleTarget: null,
        type: 'payment',
        title: l('Напоминание об оплате', 'Хотиррасонӣ барои пардохт', 'Payment reminder'),
        body: l(
          `По заказу ${order.orderNumber} осталось оплатить ${amount} сомони.`,
          `Аз фармоиши ${order.orderNumber} барои пардохт ${amount} сомонӣ боқӣ мондааст.`,
          `Order ${order.orderNumber} has ${amount} TJS left to pay.`,
        ),
        orderId: order.id,
        isRead: false,
        createdAt: new Date().toISOString(),
      });
    } catch {
      throw new RepoError('no_customer_account');
    }
    await this.persist();
  }

  async getCustomers(): Promise<Customer[]> {
    const db = await this.load();
    const user = await this.user();
    if (!user) return [];
    const visible = user.role === 'customer' ? db.customers.filter((item) => item.profileId === user.id) : db.customers;
    return clone([...visible].sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
  }

  async saveCustomer(customer: Customer): Promise<Customer> {
    await this.requireStaff();
    const db = await this.load();
    const index = db.customers.findIndex((item) => item.id === customer.id);
    if (index >= 0) db.customers[index] = clone(customer);
    else db.customers.push(clone(customer));
    await this.persist();
    return clone(customer);
  }

  async deleteCustomer(id: string): Promise<void> {
    await this.requireAdmin();
    const db = await this.load();
    if (db.orders.some((item) => item.customerId === id)) throw new RepoError('customer_has_orders');
    db.customers = db.customers.filter((item) => item.id !== id);
    await this.persist();
  }

  // ---------------------------------------------------------------- Team, portfolio, reviews

  async getMasters(includeInactive = false): Promise<Master[]> {
    const db = await this.load();
    const user = await this.user();
    const canSeeAll = includeInactive && (user?.role === 'admin' || user?.role === 'master');
    return clone(db.masters.filter((item) => canSeeAll || item.isActive).sort((a, b) => a.sortOrder - b.sortOrder));
  }

  async saveMaster(master: Master): Promise<Master> {
    await this.requireAdmin();
    const db = await this.load();
    const index = db.masters.findIndex((item) => item.id === master.id);
    if (index >= 0) db.masters[index] = clone(master);
    else db.masters.push(clone(master));
    await this.persist();
    return clone(master);
  }

  async deleteMaster(id: string): Promise<void> {
    await this.requireAdmin();
    const db = await this.load();
    db.masters = db.masters.filter((item) => item.id !== id);
    db.portfolio.forEach((project) => {
      if (project.masterId === id) project.masterId = null;
    });
    db.orders.forEach((order) => {
      if (order.assignedMasterId === id) order.assignedMasterId = null;
    });
    await this.persist();
  }

  async getPortfolio(includeUnpublished = false): Promise<PortfolioProject[]> {
    const db = await this.load();
    const user = await this.user();
    const canSeeAll = includeUnpublished && user?.role === 'admin';
    return clone(db.portfolio.filter((item) => canSeeAll || item.isPublished).sort((a, b) => b.completedAt.localeCompare(a.completedAt)));
  }

  async saveProject(project: PortfolioProject): Promise<PortfolioProject> {
    await this.requireAdmin();
    const db = await this.load();
    const index = db.portfolio.findIndex((item) => item.id === project.id);
    if (index >= 0) db.portfolio[index] = clone(project);
    else db.portfolio.push(clone(project));
    await this.persist();
    return clone(project);
  }

  async deleteProject(id: string): Promise<void> {
    await this.requireAdmin();
    const db = await this.load();
    db.portfolio = db.portfolio.filter((item) => item.id !== id);
    await this.persist();
  }

  async getReviews(includeAll = false): Promise<Review[]> {
    const db = await this.load();
    const user = await this.user();
    const isStaff = user?.role === 'admin' || user?.role === 'master';
    const visible = db.reviews.filter((item) => {
      if (isStaff) return includeAll || item.status === 'approved';
      return item.status === 'approved' || (Boolean(user) && item.profileId === user?.id);
    });
    return clone([...visible].sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
  }

  async getReviewsForOrder(orderId: string): Promise<Review[]> {
    const db = await this.load();
    const user = await this.user();
    if (!user) return [];
    const order = db.orders.find((item) => item.id === orderId);
    if (!order) return [];
    if (user.role === 'customer' && order.profileId !== user.id) return [];
    return clone(db.reviews.filter((item) => item.orderId === orderId));
  }

  async submitReview(input: { orderId: string; rating: number; text: string }): Promise<Review> {
    const db = await this.load();
    const user = await this.requireUser();
    if (user.role !== 'customer') throw new RepoError('only_customers');
    const order = db.orders.find((item) => item.id === input.orderId);
    if (!order || order.profileId !== user.id) throw new RepoError('not_found');
    if (order.status !== 'completed') throw new RepoError('order_not_completed');
    if (db.reviews.some((item) => item.orderId === input.orderId)) throw new RepoError('review_exists');
    if (!Number.isInteger(input.rating) || input.rating < 1 || input.rating > 5) throw new RepoError('invalid_rating');
    const text = input.text.trim();
    if (text.length < 10 || text.length > 1000) throw new RepoError('review_too_short');
    const review: Review = {
      id: newId(),
      orderId: input.orderId,
      profileId: user.id,
      customerName: user.fullName,
      rating: input.rating,
      text,
      status: 'pending',
      createdAt: new Date().toISOString(),
    };
    db.reviews.push(review);
    await this.persist();
    return clone(review);
  }

  async moderateReview(id: string, status: ReviewStatus): Promise<Review> {
    await this.requireStaff();
    const db = await this.load();
    const review = db.reviews.find((item) => item.id === id);
    if (!review) throw new RepoError('not_found');
    review.status = status;
    await this.persist();
    return clone(review);
  }

  async deleteReview(id: string): Promise<void> {
    await this.requireAdmin();
    const db = await this.load();
    db.reviews = db.reviews.filter((item) => item.id !== id);
    await this.persist();
  }

  // ---------------------------------------------------------------- Notifications & files

  async getNotifications(): Promise<AppNotification[]> {
    const db = await this.load();
    const user = await this.user();
    if (!user) return [];
    const visible = db.notifications.filter((item) => item.userId === user.id || (item.userId === null && item.roleTarget === user.role));
    return clone([...visible].sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
  }

  async markNotificationRead(id: string): Promise<void> {
    const db = await this.load();
    const user = await this.user();
    if (!user) return;
    const notification = db.notifications.find((item) => item.id === id && item.userId === user.id);
    if (notification) {
      notification.isRead = true;
      await this.persist();
    }
  }

  async markAllNotificationsRead(): Promise<void> {
    const db = await this.load();
    const user = await this.user();
    if (!user) return;
    db.notifications.forEach((item) => {
      if (item.userId === user.id) item.isRead = true;
    });
    await this.persist();
  }

  async broadcastOffer(title: LocalizedText, body: LocalizedText): Promise<number> {
    await this.requireAdmin();
    const db = await this.load();
    const customers = db.users.filter((item) => item.role === 'customer');
    const now = new Date().toISOString();
    for (const customer of customers) {
      db.notifications.push({
        id: newId(),
        userId: customer.id,
        roleTarget: null,
        type: 'offer',
        title: clone(title),
        body: clone(body),
        orderId: null,
        isRead: false,
        createdAt: now,
      });
    }
    await this.persist();
    return customers.length;
  }

  async uploadImage(_bucket: StorageBucket, file: ImageUpload): Promise<UploadedImage> {
    await this.requireUser();
    const mime = (file.mimeType ?? 'image/jpeg').toLowerCase();
    if (mime !== 'image/jpeg' && mime !== 'image/png' && mime !== 'image/webp') throw new RepoError('invalid_file_type');
    const encoded = file.base64 ? `data:${mime};base64,${file.base64}` : file.uri;
    if (encoded.length > 14_000_000) throw new RepoError('file_too_large');
    return { url: encoded, path: encoded };
  }
}

const STATUS_TEXT: Record<Order['status'], LocalizedText> = {
  new: l('Новая заявка', 'Дархости нав', 'New request'),
  consultation: l('Консультация', 'Машварат', 'Consultation'),
  measurement: l('Замер', 'Андозагирӣ', 'Measurement'),
  design_approval: l('Согласование проекта', 'Тасдиқи лоиҳа', 'Design approval'),
  production: l('Производство', 'Истеҳсол', 'Production'),
  ready: l('Готово', 'Тайёр', 'Ready'),
  installation: l('Монтаж', 'Насб', 'Installation'),
  completed: l('Завершён', 'Анҷомёфта', 'Completed'),
};

// Keeps the role union referenced in this module for compile-time checks.
const _roles: Role[] = ['customer', 'master', 'admin'];
void deepFreezeNoop;
void _roles;
