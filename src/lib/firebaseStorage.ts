import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import type { BusinessCard } from '../types';
import { storage } from './firebase';

export async function uploadCardAssetDataUrl(
  uid: string,
  cardId: string,
  kind: 'avatar' | 'logo',
  dataUrl: string
): Promise<string> {
  if (!dataUrl.startsWith('data:')) {
    return dataUrl;
  }

  const response = await fetch(dataUrl);
  const blob = await response.blob();
  const ext = blob.type.includes('png') ? 'png' : 'jpg';
  const storagePath = `cards/${uid}/${cardId}/${kind}_${Date.now()}.${ext}`;
  const storageRef = ref(storage, storagePath);
  storage.maxUploadRetryTime = 8000;

  const uploadTask = uploadBytes(storageRef, blob, {
    contentType: blob.type || 'image/jpeg',
    cacheControl: 'public,max-age=31536000',
  }).then(() => getDownloadURL(storageRef));

  let timeoutId: ReturnType<typeof setTimeout> | undefined;
  const timeoutPromise = new Promise<string>((_, reject) => {
    timeoutId = setTimeout(() => reject(new Error('Storage upload timed out')), 8000);
  });

  try {
    return await Promise.race([uploadTask, timeoutPromise]);
  } finally {
    if (timeoutId !== undefined) clearTimeout(timeoutId);
  }
}

export async function uploadCardImageFile(
  uid: string,
  cardId: string,
  kind: 'avatar' | 'logo',
  file: File
): Promise<string> {
  const ext = file.type.includes('png') ? 'png' : 'jpg';
  const storagePath = `cards/${uid}/${cardId}/${kind}_${Date.now()}.${ext}`;
  const storageRef = ref(storage, storagePath);

  await uploadBytes(storageRef, file, {
    contentType: file.type || 'image/jpeg',
    cacheControl: 'public,max-age=31536000',
  });

  return getDownloadURL(storageRef);
}

export async function syncCardImagesToStorage(
  uid: string,
  card: BusinessCard
): Promise<BusinessCard> {
  let avatarDataUrl = card.avatarDataUrl;
  let logoDataUrl = card.logoDataUrl;

  if (avatarDataUrl && avatarDataUrl.startsWith('data:')) {
    try {
      avatarDataUrl = await uploadCardAssetDataUrl(
        uid,
        card.id,
        'avatar',
        avatarDataUrl
      );
    } catch (err) {
      console.warn('Storage upload skipped for avatar:', err);
    }
  }

  if (logoDataUrl && logoDataUrl.startsWith('data:')) {
    try {
      logoDataUrl = await uploadCardAssetDataUrl(
        uid,
        card.id,
        'logo',
        logoDataUrl
      );
    } catch (err) {
      console.warn('Storage upload skipped for logo:', err);
    }
  }

  return {
    ...card,
    avatarDataUrl,
    logoDataUrl,
  };
}
