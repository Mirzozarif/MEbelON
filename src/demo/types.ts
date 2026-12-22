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
  PortfolioProject,
  Product,
  Review,
} from '@/types';

/** Demo-only user record. Passwords live only in the on-device demo database. */
export interface DemoUser extends AuthUser {
  password: string;
}

/** Demo-only database persisted under one AsyncStorage key. */
export interface DemoDb {
  version: 1;
  sessionUserId: string | null;
  users: DemoUser[];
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
  favorites: { userId: string; productId: string }[];
  notifications: AppNotification[];
  calculations: CalculationRecord[];
  orderSeq: number;
}
