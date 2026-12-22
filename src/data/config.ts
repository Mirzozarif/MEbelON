export type RuntimeMode = 'demo' | 'supabase' | 'unconfigured';

export interface RuntimeConfigInput {
  url?: string;
  anonKey?: string;
  demoFlag?: string;
}

export interface RuntimeConfig {
  mode: RuntimeMode;
  supabaseUrl: string;
  supabaseAnonKey: string;
}

/**
 * Pure resolver so the rule is testable and cannot silently pick demo data in production.
 * - Valid Supabase URL + anon key => Supabase, even if a demo flag is still present.
 * - Otherwise explicit EXPO_PUBLIC_DEMO_MODE=true => local demo.
 * - Otherwise unconfigured: the app shows setup instructions and never fakes a live server.
 */
export function resolveRuntimeConfig(input: RuntimeConfigInput): RuntimeConfig {
  const url = (input.url ?? '').trim();
  const anonKey = (input.anonKey ?? '').trim();
  const hasSupabase = /^https:\/\/[a-z0-9-]+\.supabase\.(co|in)$/i.test(url) && anonKey.length > 20;
  if (hasSupabase) {
    return { mode: 'supabase', supabaseUrl: url, supabaseAnonKey: anonKey };
  }
  if ((input.demoFlag ?? '').trim().toLowerCase() === 'true') {
    return { mode: 'demo', supabaseUrl: '', supabaseAnonKey: '' };
  }
  return { mode: 'unconfigured', supabaseUrl: '', supabaseAnonKey: '' };
}

export function getRuntimeConfig(): RuntimeConfig {
  return resolveRuntimeConfig({
    url: process.env.EXPO_PUBLIC_SUPABASE_URL,
    anonKey: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY,
    demoFlag: process.env.EXPO_PUBLIC_DEMO_MODE,
  });
}
