import {
  demoBanners,
  demoBusinessSettings,
  demoCalculatorConfig,
  demoCategories,
  demoMaterials,
  demoProducts,
} from './seedCatalog';
import {
  demoCalculations,
  demoCustomers,
  demoFavorites,
  demoMasters,
  demoNotifications,
  demoOrderSeq,
  demoOrders,
  demoPortfolio,
  demoReviews,
  demoUsers,
} from './seedOrders';
import type { DemoDb } from './types';

const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

/**
 * Demo data lives only in this folder and is loaded only when the runtime
 * config explicitly selects demo mode. Production uses SupabaseRepository.
 */
export function createDemoDb(): DemoDb {
  return {
    version: 1,
    sessionUserId: null,
    users: clone(demoUsers),
    categories: clone(demoCategories),
    products: clone(demoProducts),
    materials: clone(demoMaterials),
    calculatorConfig: clone(demoCalculatorConfig),
    settings: clone(demoBusinessSettings),
    banners: clone(demoBanners),
    orders: clone(demoOrders),
    customers: clone(demoCustomers),
    masters: clone(demoMasters),
    portfolio: clone(demoPortfolio),
    reviews: clone(demoReviews),
    favorites: clone(demoFavorites),
    notifications: clone(demoNotifications),
    calculations: clone(demoCalculations),
    orderSeq: demoOrderSeq,
  };
}
