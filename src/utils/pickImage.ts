import * as ImagePicker from 'expo-image-picker';

import type { ImageUpload } from '@/data/repository';

/**
 * Picks one image from the library. We always compress and request base64:
 * Supabase Storage uploads use the bytes directly, and local demo needs a portable data URI.
 */
export async function pickImageFromLibrary(quality = 0.45): Promise<ImageUpload | null> {
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsEditing: false,
    allowsMultipleSelection: false,
    quality,
    base64: true,
  });
  if (result.canceled || result.assets.length === 0) return null;
  const asset = result.assets[0];
  return {
    uri: asset.uri,
    base64: asset.base64 ?? null,
    mimeType: asset.mimeType ?? null,
    fileName: asset.fileName ?? null,
  };
}
