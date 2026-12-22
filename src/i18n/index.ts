import { en } from './en';
import type { TranslationKey } from './keys';
import { ru } from './ru';
import { tj } from './tj';
import type { FurnitureType, Language, OrderStatus, Role } from '@/types';

export type { TranslationKey } from './keys';

/** Add a language by adding its dictionary and one entry here. */
export const dictionaries: Record<Language, Record<TranslationKey, string>> = {
  ru,
  tj,
  en,
};

export type TranslateParams = Record<string, string | number>;

export function translate(language: Language, key: TranslationKey, params?: TranslateParams): string {
  const dictionary = dictionaries[language] ?? dictionaries.ru;
  let value: string = dictionary[key] ?? dictionaries.ru[key] ?? key;
  if (params) {
    for (const [name, replacement] of Object.entries(params)) {
      value = value.replaceAll(`{${name}}`, String(replacement));
    }
  }
  return value;
}

export function statusKey(status: OrderStatus): TranslationKey {
  return `status.${status}` as TranslationKey;
}

export function furnitureTypeKey(type: FurnitureType): TranslationKey {
  return `ft.${type}` as TranslationKey;
}

export function roleKey(role: Role): TranslationKey {
  return `role.${role}` as TranslationKey;
}

export function errorKey(code: string): TranslationKey {
  const known: TranslationKey[] = [
    'err.invalid_dimensions',
    'err.invalid_thickness',
    'err.invalid_counts',
    'err.board_material_missing',
    'err.board_material_kind',
    'err.board_material_invalid',
    'err.edge_material_missing',
    'err.edge_material_kind',
    'err.edge_material_invalid',
    'err.hardware_tier_missing',
    'err.invalid_config',
  ];
  const key = `err.${code}` as TranslationKey;
  return known.includes(key) ? key : 'common.errorGeneric';
}
