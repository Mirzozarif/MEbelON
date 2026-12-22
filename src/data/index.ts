import type { RuntimeConfig } from './config';
import { getRuntimeConfig } from './config';
import type { Repository } from './repository';

export async function createRepository(config: RuntimeConfig = getRuntimeConfig()): Promise<Repository | null> {
  if (config.mode === 'supabase') {
    const { SupabaseRepository } = await import('./supabaseRepository');
    return new SupabaseRepository(config.supabaseUrl, config.supabaseAnonKey);
  }
  if (config.mode === 'demo') {
    // Demo code and demo seeds are loaded only through this branch.
    const { DemoRepository } = await import('./demoRepository');
    return new DemoRepository();
  }
  return null;
}

export { getRuntimeConfig } from './config';
export type { RuntimeConfig, RuntimeMode } from './config';
export type { Repository } from './repository';
