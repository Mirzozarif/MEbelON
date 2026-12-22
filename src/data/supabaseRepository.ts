import 'react-native-url-polyfill/auto';

import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { decode } from 'base64-arraybuffer';
import { Platform } from 'react-native';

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
import { newId } from '@/utils/id';
import { l } from '@/utils/text';
import { RepoError, type ImageUpload, type Repository, type StorageBucket } from './repository';
import {
  bannerToRow,
  calculatorConfigToRow,
  categoryToRow,
  customerToRow,
  mapAuthUser,
  mapBanner,
  mapCalculation,
  mapCalculatorConfig,
  mapCategory,
  mapCustomer,
  mapMaster,
  mapMaterial,
  mapNotification,
  mapOrder,
  mapProduct,
  mapProject,
  mapReview,
  mapSettings,
  masterToRow,
  materialToRow,
  orderPatchToRow,
  productToRow,
  projectToRow,
  settingsToRow,
  type Row,
} from './supabaseMappers';

type AnyClient = SupabaseClient;

const ORDER_SELECT = '*, order_payments(*), order_status_history(*)';
const ALLOWED_BUCKETS: StorageBucket[] = ['product-images', 'portfolio', 'avatars', 'order-attachments'];
const STAFF_ONLY_WRITES = new Set(['categories', 'products', 'materials', 'masters', 'portfolio_projects', 'calculator_config', 'business_settings', 'banners']);

/**
 * Production repository: Supabase Auth + PostgREST + Storage.
 * Client checks improve UX; PostgreSQL RLS and triggers are the security boundary.
 */
export class SupabaseRepository implements Repository {
  readonly mode = 'supabase' as const;
  private client: AnyClient;

  constructor(url: string, anonKey: string) {
    this.client = createClient(url, anonKey, {
      auth: {
        storage: AsyncStorage,
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: Platform.OS === 'web',
      },
    });
  }

  private mapError(error: unknown): RepoError {
    if (error instanceof RepoError) return error;
    const source = (error ?? {}) as { code?: string; message?: string };
    const message = (source.message ?? '').toLowerCase();
    const code = source.code ?? '';
    if (message.includes('invalid login credentials')) return new RepoError('invalid_credentials');
    if (message.includes('email not confirmed')) return new RepoError('email_not_confirmed');
    if (message.includes('already registered') || code === '23505') return new RepoError('already_exists');
    if (message.includes('password should be') || message.includes('weak password')) return new RepoError('weak_password');
    if (message.includes('rate limit') || code === '429') return new RepoError('rate_limit');
    if (message.includes('failed to fetch') || message.includes('network request failed') || message.includes('networkerror')) return new RepoError('network');
    if (code === '42501' || message.includes('row-level security')) return new RepoError('not_authorized');
    if (code === 'PGRST116') return new RepoError('not_found');
    if (code === '23503') return new RepoError('in_use');
    if (message.includes('payment_exceeds')) return new RepoError('payment_exceeds');
    if (message.includes('review_exists')) return new RepoError('review_exists');
    if (message.includes('not_authenticated')) return new RepoError('not_authenticated');
    if (message.includes('file too large')) return new RepoError('file_too_large');
    if (message.includes('mime type') || message.includes('invalid_mime')) return new RepoError('invalid_file_type');
    return new RepoError('server_error', source.message ?? 'Supabase request failed');
  }

  // Supabase is untyped here, so PostgREST returns `any`; callers map rows with the helpers above.
  private check(result: { data: any; error: any }): any {
    if (result.error) throw this.mapError(result.error);
    if (result.data === null || result.data === undefined) throw new RepoError('not_found');
    return result.data;
  }

  // ---------------------------------------------------------------- Auth & profile

  private async currentUser(): Promise<AuthUser | null> {
    const { data: sessionData, error: sessionError } = await this.client.auth.getSession();
    if (sessionError) throw this.mapError(sessionError);
    const authUser = sessionData.session?.user;
    if (!authUser) return null;
    const { data, error } = await this.client.from('profiles').select('*').eq('id', authUser.id).maybeSingle();
    if (error) throw this.mapError(error);
    if (!data) return null;
    return mapAuthUser(data as Row, authUser.email ?? '');
  }

  private async requireUser(): Promise<AuthUser> {
    const user = await this.currentUser();
    if (!user) throw new RepoError('not_authenticated');
    return user;
  }

  private async requireStaff(): Promise<AuthUser> {
    const user = await this.requireUser();
    if (user.role !== 'admin' && user.role !== 'master') throw new RepoError('not_authorized');
    return user;
  }

  private async requireAdmin(): Promise<AuthUser> {
    const user = await this.requireUser();
    if (user.role !== 'admin') throw new RepoError('not_authorized');
    return user;
  }

  async getSession(): Promise<AuthUser | null> {
    return this.currentUser();
  }

  async signIn(email: string, password: string): Promise<AuthUser> {
    const { error } = await this.client.auth.signInWithPassword({ email: email.trim(), password });
    if (error) throw this.mapError(error);
    const user = await this.currentUser();
    if (!user) throw new RepoError('profile_missing');
    return user;
  }

  async signUp(input: { email: string; password: string; fullName: string; phone: string }): Promise<AuthUser> {
    const { data, error } = await this.client.auth.signUp({
      email: input.email.trim(),
      password: input.password,
      options: { data: { full_name: input.fullName.trim(), phone: input.phone.trim() } },
    });
    if (error) throw this.mapError(error);
    if (!data.session) throw new RepoError('email_confirmation_required');
    const user = await this.currentUser();
    if (!user) throw new RepoError('profile_missing');
    return user;
  }

  async signOut(): Promise<void> {
    const { error } = await this.client.auth.signOut();
    if (error) throw this.mapError(error);
  }

  async updateProfile(patch: Partial<Pick<AuthUser, 'fullName' | 'phone' | 'address' | 'avatarUrl' | 'preferredLanguage'>>): Promise<AuthUser> {
    const user = await this.requireUser();
    const row: Row = {};
    if (patch.fullName !== undefined) row.full_name = patch.fullName.trim();
    if (patch.phone !== undefined) row.phone = patch.phone.trim();
    if (patch.address !== undefined) row.address = patch.address.trim();
    if (patch.avatarUrl !== undefined) row.avatar_url = patch.avatarUrl;
    if (patch.preferredLanguage !== undefined) row.preferred_language = patch.preferredLanguage;
    const { error } = await this.client.from('profiles').update(row).eq('id', user.id);
    if (error) throw this.mapError(error);
    const updated = await this.currentUser();
    if (!updated) throw new RepoError('profile_missing');
    return updated;
  }

  // ---------------------------------------------------------------- Catalog & content

  async getCategories(includeInactive = false): Promise<Category[]> {
    let query = this.client.from('categories').select('*').order('sort_order', { ascending: true });
    if (!includeInactive) query = query.eq('is_active', true);
    const rows = this.check(await query);
    return (rows as Row[]).map(mapCategory);
  }

  async saveCategory(category: Category): Promise<Category> {
    await this.requireAdmin();
    const data = this.check(await this.client.from('categories').upsert(categoryToRow(category), { onConflict: 'id' }).select('*').single());
    return mapCategory(data as Row);
  }

  async deleteCategory(id: string): Promise<void> {
    await this.requireAdmin();
    const { error } = await this.client.from('categories').delete().eq('id', id);
    if (error) throw this.mapError(error);
  }

  async getProducts(includeInactive = false): Promise<Product[]> {
    let query = this.client.from('products').select('*').order('created_at', { ascending: false });
    if (!includeInactive) query = query.eq('is_active', true);
    const rows = this.check(await query);
    return (rows as Row[]).map(mapProduct);
  }

  async saveProduct(product: Product): Promise<Product> {
    await this.requireAdmin();
    const data = this.check(await this.client.from('products').upsert(productToRow(product), { onConflict: 'id' }).select('*').single());
    return mapProduct(data as Row);
  }

  async deleteProduct(id: string): Promise<void> {
    await this.requireAdmin();
    const { error } = await this.client.from('products').delete().eq('id', id);
    if (error) throw this.mapError(error);
  }

  async getMaterials(includeInactive = false): Promise<Material[]> {
    let query = this.client.from('materials').select('*').order('sort_order', { ascending: true });
    if (!includeInactive) query = query.eq('is_active', true);
    const rows = this.check(await query);
    return (rows as Row[]).map(mapMaterial);
  }

  async saveMaterial(material: Material): Promise<Material> {
    await this.requireAdmin();
    const data = this.check(await this.client.from('materials').upsert(materialToRow(material), { onConflict: 'id' }).select('*').single());
    return mapMaterial(data as Row);
  }

  async deleteMaterial(id: string): Promise<void> {
    await this.requireAdmin();
    const { error } = await this.client.from('materials').delete().eq('id', id);
    if (error) throw this.mapError(error);
  }

  async getCalculatorConfig(): Promise<CalculatorConfig> {
    const data = this.check(await this.client.from('calculator_config').select('*').eq('id', 1).single());
    return mapCalculatorConfig(data as Row);
  }

  async saveCalculatorConfig(config: CalculatorConfig): Promise<CalculatorConfig> {
    await this.requireAdmin();
    const data = this.check(await this.client.from('calculator_config').upsert(calculatorConfigToRow(config), { onConflict: 'id' }).select('*').single());
    return mapCalculatorConfig(data as Row);
  }

  async getBusinessSettings(): Promise<BusinessSettings> {
    const data = this.check(await this.client.from('business_settings').select('*').eq('id', 1).single());
    return mapSettings(data as Row);
  }

  async saveBusinessSettings(settings: BusinessSettings): Promise<BusinessSettings> {
    await this.requireAdmin();
    const data = this.check(await this.client.from('business_settings').upsert(settingsToRow(settings), { onConflict: 'id' }).select('*').single());
    return mapSettings(data as Row);
  }

  async getBanners(includeInactive = false): Promise<Banner[]> {
    let query = this.client.from('banners').select('*').order('sort_order', { ascending: true });
    if (!includeInactive) query = query.eq('is_active', true);
    const rows = this.check(await query);
    return (rows as Row[]).map(mapBanner);
  }

  async saveBanner(banner: Banner): Promise<Banner> {
    await this.requireAdmin();
    const data = this.check(await this.client.from('banners').upsert(bannerToRow(banner), { onConflict: 'id' }).select('*').single());
    return mapBanner(data as Row);
  }

  async deleteBanner(id: string): Promise<void> {
    await this.requireAdmin();
    const { error } = await this.client.from('banners').delete().eq('id', id);
    if (error) throw this.mapError(error);
  }

  // ---------------------------------------------------------------- Favorites & calculations

  async getFavorites(): Promise<string[]> {
    const user = await this.requireUser();
    const rows = this.check(await this.client.from('favorites').select('product_id').eq('user_id', user.id));
    return (rows as Row[]).map((row) => String(row.product_id));
  }

  async toggleFavorite(productId: string): Promise<boolean> {
    const user = await this.requireUser();
    const existing = await this.client.from('favorites').select('product_id').eq('user_id', user.id).eq('product_id', productId).maybeSingle();
    if (existing.error) throw this.mapError(existing.error);
    if (existing.data) {
      const { error } = await this.client.from('favorites').delete().eq('user_id', user.id).eq('product_id', productId);
      if (error) throw this.mapError(error);
      return false;
    }
    const { error } = await this.client.from('favorites').insert({ user_id: user.id, product_id: productId });
    if (error) throw this.mapError(error);
    return true;
  }

  async getCalculations(): Promise<CalculationRecord[]> {
    const user = await this.requireUser();
    const rows = this.check(await this.client.from('calculations').select('*').eq('user_id', user.id).order('updated_at', { ascending: false }));
    return (rows as Row[]).map(mapCalculation);
  }

  async saveCalculation(record: CalculationRecord): Promise<CalculationRecord> {
    const user = await this.requireUser();
    const now = new Date().toISOString();
    const row = {
      id: record.id,
      user_id: user.id,
      name: record.name,
      input: record.input,
      result: record.result,
      note: record.note,
      created_at: record.createdAt || now,
      updated_at: now,
    };
    const data = this.check(await this.client.from('calculations').upsert(row, { onConflict: 'id' }).select('*').single());
    return mapCalculation(data as Row);
  }

  async deleteCalculation(id: string): Promise<void> {
    const user = await this.requireUser();
    const { error } = await this.client.from('calculations').delete().eq('id', id).eq('user_id', user.id);
    if (error) throw this.mapError(error);
  }

  // ---------------------------------------------------------------- CRM

  private async hydrateOrder(row: Row): Promise<Order> {
    const order = mapOrder(row);
    const paths = order.attachments.filter((item) => !/^https?:|^data:/.test(item));
    if (paths.length === 0) return order;
    try {
      const { data } = await this.client.storage.from('order-attachments').createSignedUrls(paths, 60 * 60 * 24 * 7);
      const urlByPath = new Map<string, string>();
      for (const item of data ?? []) {
        if (item.path && item.signedUrl) urlByPath.set(item.path, item.signedUrl);
      }
      order.attachments = order.attachments.map((item) => urlByPath.get(item) ?? item);
    } catch {
      // Private reference photos stay as paths if signing fails; order data is still usable.
    }
    return order;
  }

  async getOrders(): Promise<Order[]> {
    await this.requireUser();
    const rows = this.check(await this.client.from('orders').select(ORDER_SELECT).order('created_at', { ascending: false }));
    return Promise.all((rows as Row[]).map((row) => this.hydrateOrder(row)));
  }

  async getOrder(id: string): Promise<Order | null> {
    await this.requireUser();
    const { data, error } = await this.client.from('orders').select(ORDER_SELECT).eq('id', id).maybeSingle();
    if (error) throw this.mapError(error);
    return data ? this.hydrateOrder(data as Row) : null;
  }

  async createOrder(input: CreateOrderInput): Promise<Order> {
    const user = await this.requireUser();
    const phone = input.customerPhone.trim();
    const fullName = input.customerName.trim() || user.fullName;

    let customer: Row | null = null;
    if (user.role === 'customer') {
      const result = await this.client.from('customers').select('*').eq('profile_id', user.id).maybeSingle();
      if (result.error) throw this.mapError(result.error);
      customer = (result.data as Row | null) ?? null;
    } else if (phone) {
      const result = await this.client.from('customers').select('*').eq('phone', phone).limit(1).maybeSingle();
      if (result.error) throw this.mapError(result.error);
      customer = (result.data as Row | null) ?? null;
    }

    if (!customer) {
      const result = await this.client
        .from('customers')
        .insert({
          profile_id: user.role === 'customer' ? user.id : null,
          full_name: fullName,
          phone,
          address: input.customerAddress.trim(),
          notes: '',
        })
        .select('*')
        .single();
      customer = this.check(result) as Row;
    } else {
      const updateResult = await this.client
        .from('customers')
        .update({
          full_name: fullName,
          phone: phone || customer.phone,
          address: input.customerAddress.trim() || customer.address,
        })
        .eq('id', customer.id);
      if (updateResult.error) throw this.mapError(updateResult.error);
    }

    const inserted = this.check(
      await this.client
        .from('orders')
        .insert({
          customer_id: customer.id,
          profile_id: customer.profile_id ?? null,
          customer_name: fullName,
          customer_phone: phone || customer.phone,
          customer_address: input.customerAddress.trim() || customer.address,
          description: input.description.trim(),
          category_id: input.categoryId ?? null,
          product_id: input.productId ?? null,
          measurements: input.measurements ?? null,
          specs: input.specs ?? null,
          estimated_price: input.estimatedPrice ?? null,
          source: input.source,
          comments: input.comments?.trim() ?? '',
          attachments: input.attachments ?? [],
          assigned_master_id: input.assignedMasterId ?? null,
        })
        .select('id')
        .single(),
    ) as Row;
    const order = await this.getOrder(String(inserted.id));
    if (!order) throw new RepoError('not_found');
    return order;
  }

  async updateOrder(id: string, patch: OrderPatch): Promise<Order> {
    await this.requireStaff();
    if (patch.finalPrice !== undefined && patch.finalPrice !== null && patch.finalPrice < 0) throw new RepoError('invalid_amount');
    const { data, error } = await this.client.from('orders').update(orderPatchToRow(patch)).eq('id', id).select('id').maybeSingle();
    if (error) throw this.mapError(error);
    if (!data) throw new RepoError('not_found');
    const order = await this.getOrder(id);
    if (!order) throw new RepoError('not_found');
    return order;
  }

  async deleteOrder(id: string): Promise<void> {
    await this.requireAdmin();
    const { error } = await this.client.from('orders').delete().eq('id', id);
    if (error) throw this.mapError(error);
  }

  async addPayment(orderId: string, input: { amount: number; method: PaymentMethod; note: string }): Promise<Order> {
    await this.requireStaff();
    if (!Number.isFinite(input.amount) || input.amount <= 0) throw new RepoError('invalid_amount');
    const { data, error } = await this.client.from('orders').select('final_price, advance_payment').eq('id', orderId).maybeSingle();
    if (error) throw this.mapError(error);
    const row = data as Row | null;
    if (!row) throw new RepoError('not_found');
    if (row.final_price === null || row.final_price === undefined) throw new RepoError('final_price_required');
    if (Number(row.advance_payment) + input.amount > Number(row.final_price) + 0.01) throw new RepoError('payment_exceeds');
    const { error: insertError } = await this.client.from('order_payments').insert({
      order_id: orderId,
      amount: Math.round(input.amount * 100) / 100,
      method: input.method,
      note: input.note.trim(),
    });
    if (insertError) throw this.mapError(insertError);
    const order = await this.getOrder(orderId);
    if (!order) throw new RepoError('not_found');
    return order;
  }

  async sendPaymentReminder(orderId: string): Promise<void> {
    await this.requireStaff();
    const { data, error } = await this.client.from('orders').select('id, order_number, profile_id, final_price, estimated_price, advance_payment').eq('id', orderId).maybeSingle();
    if (error) throw this.mapError(error);
    const row = data as Row | null;
    if (!row) throw new RepoError('not_found');
    if (!row.profile_id) throw new RepoError('no_customer_account');
    const total = row.final_price ?? row.estimated_price ?? 0;
    const balance = Math.max(0, Number(total) - Number(row.advance_payment ?? 0));
    const amount = new Intl.NumberFormat('ru-RU').format(Math.round(balance));
    const { error: insertError } = await this.client.from('notifications').insert({
      user_id: row.profile_id,
      type: 'payment',
      title: l('Напоминание об оплате', 'Хотиррасонӣ барои пардохт', 'Payment reminder'),
      body: l(
        `По заказу ${row.order_number} осталось оплатить ${amount} сомони.`,
        `Аз фармоиши ${row.order_number} барои пардохт ${amount} сомонӣ боқӣ мондааст.`,
        `Order ${row.order_number} has ${amount} TJS left to pay.`,
      ),
      order_id: orderId,
    });
    if (insertError) throw this.mapError(insertError);
  }

  async getCustomers(): Promise<Customer[]> {
    await this.requireUser();
    const rows = this.check(await this.client.from('customers').select('*').order('created_at', { ascending: false }));
    return (rows as Row[]).map(mapCustomer);
  }

  async saveCustomer(customer: Customer): Promise<Customer> {
    await this.requireStaff();
    const data = this.check(await this.client.from('customers').upsert(customerToRow(customer), { onConflict: 'id' }).select('*').single());
    return mapCustomer(data as Row);
  }

  async deleteCustomer(id: string): Promise<void> {
    await this.requireAdmin();
    const { error } = await this.client.from('customers').delete().eq('id', id);
    if (error) throw this.mapError(error);
  }

  // ---------------------------------------------------------------- Team, portfolio, reviews

  async getMasters(includeInactive = false): Promise<Master[]> {
    let query = this.client.from('masters').select('*').order('sort_order', { ascending: true });
    if (!includeInactive) query = query.eq('is_active', true);
    const rows = this.check(await query);
    return (rows as Row[]).map(mapMaster);
  }

  async saveMaster(master: Master): Promise<Master> {
    await this.requireAdmin();
    const data = this.check(await this.client.from('masters').upsert(masterToRow(master), { onConflict: 'id' }).select('*').single());
    return mapMaster(data as Row);
  }

  async deleteMaster(id: string): Promise<void> {
    await this.requireAdmin();
    const { error } = await this.client.from('masters').delete().eq('id', id);
    if (error) throw this.mapError(error);
  }

  async getPortfolio(includeUnpublished = false): Promise<PortfolioProject[]> {
    let query = this.client.from('portfolio_projects').select('*').order('completed_at', { ascending: false });
    if (!includeUnpublished) query = query.eq('is_published', true);
    const rows = this.check(await query);
    return (rows as Row[]).map(mapProject);
  }

  async saveProject(project: PortfolioProject): Promise<PortfolioProject> {
    await this.requireAdmin();
    const data = this.check(await this.client.from('portfolio_projects').upsert(projectToRow(project), { onConflict: 'id' }).select('*').single());
    return mapProject(data as Row);
  }

  async deleteProject(id: string): Promise<void> {
    await this.requireAdmin();
    const { error } = await this.client.from('portfolio_projects').delete().eq('id', id);
    if (error) throw this.mapError(error);
  }

  async getReviews(includeAll = false): Promise<Review[]> {
    const user = await this.currentUser();
    const isStaff = user?.role === 'admin' || user?.role === 'master';
    let query = this.client.from('reviews').select('*').order('created_at', { ascending: false });
    if (isStaff && !includeAll) query = query.eq('status', 'approved');
    const rows = this.check(await query);
    return (rows as Row[]).map(mapReview);
  }

  async getReviewsForOrder(orderId: string): Promise<Review[]> {
    await this.requireUser();
    const rows = this.check(await this.client.from('reviews').select('*').eq('order_id', orderId).order('created_at', { ascending: false }));
    return (rows as Row[]).map(mapReview);
  }

  async submitReview(input: { orderId: string; rating: number; text: string }): Promise<Review> {
    const user = await this.requireUser();
    if (user.role !== 'customer') throw new RepoError('only_customers');
    if (!Number.isInteger(input.rating) || input.rating < 1 || input.rating > 5) throw new RepoError('invalid_rating');
    const reviewText = input.text.trim();
    if (reviewText.length < 10 || reviewText.length > 1000) throw new RepoError('review_too_short');
    const orderResult = await this.client.from('orders').select('id, profile_id, status').eq('id', input.orderId).maybeSingle();
    if (orderResult.error) throw this.mapError(orderResult.error);
    const order = orderResult.data as Row | null;
    if (!order || order.profile_id !== user.id) throw new RepoError('not_found');
    if (order.status !== 'completed') throw new RepoError('order_not_completed');
    const { data, error } = await this.client
      .from('reviews')
      .insert({ order_id: input.orderId, profile_id: user.id, customer_name: user.fullName, rating: input.rating, text: reviewText, status: 'pending' })
      .select('*')
      .single();
    if (error) throw this.mapError(error);
    return mapReview(data as Row);
  }

  async moderateReview(id: string, status: ReviewStatus): Promise<Review> {
    await this.requireStaff();
    const data = this.check(await this.client.from('reviews').update({ status }).eq('id', id).select('*').single());
    return mapReview(data as Row);
  }

  async deleteReview(id: string): Promise<void> {
    await this.requireAdmin();
    const { error } = await this.client.from('reviews').delete().eq('id', id);
    if (error) throw this.mapError(error);
  }

  // ---------------------------------------------------------------- Notifications & files

  async getNotifications(): Promise<AppNotification[]> {
    await this.requireUser();
    const rows = this.check(await this.client.from('notifications').select('*').order('created_at', { ascending: false }).limit(100));
    return (rows as Row[]).map(mapNotification);
  }

  async markNotificationRead(id: string): Promise<void> {
    const user = await this.requireUser();
    const { error } = await this.client.from('notifications').update({ is_read: true }).eq('id', id).eq('user_id', user.id);
    if (error) throw this.mapError(error);
  }

  async markAllNotificationsRead(): Promise<void> {
    const user = await this.requireUser();
    const { error } = await this.client.from('notifications').update({ is_read: true }).eq('user_id', user.id).eq('is_read', false);
    if (error) throw this.mapError(error);
  }

  async broadcastOffer(title: LocalizedText, body: LocalizedText): Promise<number> {
    await this.requireAdmin();
    const { data, error } = await this.client.rpc('broadcast_offer', { p_title: title, p_body: body });
    if (error) throw this.mapError(error);
    return Number(data ?? 0);
  }

  async uploadImage(bucket: StorageBucket, file: ImageUpload): Promise<UploadedImage> {
    const user = await this.requireUser();
    if (!ALLOWED_BUCKETS.includes(bucket)) throw new RepoError('invalid_bucket');
    const rawMime = (file.mimeType ?? '').toLowerCase();
    const fileName = (file.fileName ?? '').toLowerCase();
    let mime = 'image/jpeg';
    if (rawMime === 'image/png' || fileName.endsWith('.png')) mime = 'image/png';
    if (rawMime === 'image/webp' || fileName.endsWith('.webp')) mime = 'image/webp';
    const ext = mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : 'jpg';

    let bytes: ArrayBuffer;
    if (file.base64) {
      const clean = file.base64.replace(/^data:[^;]+;base64,/, '');
      if (clean.length > 14_000_000) throw new RepoError('file_too_large');
      bytes = decode(clean);
    } else {
      try {
        const response = await fetch(file.uri);
        bytes = await response.arrayBuffer();
      } catch {
        throw new RepoError('upload_failed');
      }
    }
    if (bytes.byteLength > 10 * 1024 * 1024) throw new RepoError('file_too_large');

    const path = `${user.id}/${newId()}.${ext}`;
    const { error } = await this.client.storage.from(bucket).upload(path, bytes, { contentType: mime, upsert: false, cacheControl: '31536000' });
    if (error) throw this.mapError(error);

    if (bucket === 'order-attachments') {
      const signed = await this.client.storage.from(bucket).createSignedUrl(path, 60 * 60 * 24 * 30);
      return { url: signed.data?.signedUrl ?? '', path };
    }
    const publicUrl = this.client.storage.from(bucket).getPublicUrl(path).data.publicUrl;
    return { url: publicUrl, path };
  }
}

void STAFF_ONLY_WRITES;
