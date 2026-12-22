import { randomUUID } from 'expo-crypto';

/** Client-side UUID so offline/demo inserts and optimistic objects share one format. */
export function newId(): string {
  return randomUUID();
}
