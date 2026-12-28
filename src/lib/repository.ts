import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import type { BusinessCard, CardLocation, CardRepository } from '../types';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
import { syncCardImagesToStorage } from './firebaseStorage';
import { encodeGeohash } from './geohash';
import {
  SAMPLE_B_NEARBY_CARDS,
  sampleBToBusinessCard,
} from './nearbySampleB';
import { DEMO_SHOWCASE_CARDS } from './seed';
import { ensureCardStatsDoc } from './stats';
import { sanitizeSlug } from './slug';
import { getCardsStorageKey, readStoredJson, writeStoredJson } from './storage';

function timestampToIso(val: unknown, fallback: string): string {
  if (val instanceof Timestamp) return val.toDate().toISOString();
  if (typeof val === 'string') return val;
  return fallback;
}

function docToBusinessCard(id: string, data: Record<string, unknown>): BusinessCard {
  const nowIso = new Date().toISOString();
  return {
    id,
    ownerId: typeof data.ownerId === 'string' ? data.ownerId : undefined,
    slug: String(data.slug || id),
    guild: (data.guild as BusinessCard['guild']) || 'other',
    templateId: (data.templateId as BusinessCard['templateId']) || 'classic',
    fullName: String(data.fullName || ''),
    jobTitle: String(data.jobTitle || ''),
    companyName: String(data.companyName || ''),
    bio: typeof data.bio === 'string' ? data.bio : undefined,
    phone: String(data.phone || ''),
    email: typeof data.email === 'string' ? data.email : undefined,
    website: typeof data.website === 'string' ? data.website : undefined,
    address: typeof data.address === 'string' ? data.address : undefined,
    bankCardNumber: typeof data.bankCardNumber === 'string' ? data.bankCardNumber : undefined,
    workingHours: typeof data.workingHours === 'string' ? data.workingHours : undefined,
    logoDataUrl: typeof data.logoDataUrl === 'string' ? data.logoDataUrl : undefined,
    avatarDataUrl: typeof data.avatarDataUrl === 'string' ? data.avatarDataUrl : undefined,
    socials: (data.socials as BusinessCard['socials']) || {},
    maps: (data.maps as BusinessCard['maps']) || {},
    location: data.location as BusinessCard['location'] | undefined,
    floatingLocation:
      typeof data.floatingLocation === 'boolean'
        ? data.floatingLocation
        : data.guild === 'personal',
    locationUpdatedAt:
      typeof data.locationUpdatedAt === 'string'
        ? data.locationUpdatedAt
        : undefined,
    geohash: typeof data.geohash === 'string' ? data.geohash : undefined,
    nearbyVisible:
      typeof data.nearbyVisible === 'boolean' ? data.nearbyVisible : true,
    mapQuery: typeof data.mapQuery === 'string' ? data.mapQuery : undefined,
    appearance: data.appearance as BusinessCard['appearance'],
    qr: data.qr as BusinessCard['qr'] | undefined,
    createdAt: timestampToIso(data.createdAt, nowIso),
    updatedAt: timestampToIso(data.updatedAt, nowIso),
    isDemo: false,
  };
}

function stripUndefinedDeep(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(stripUndefinedDeep).filter((v) => v !== undefined);
  }
  if (value && typeof value === 'object' && !(value instanceof Timestamp)) {
    const proto = Object.getPrototypeOf(value);
    if (proto === Object.prototype || proto === null) {
      const out: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
        if (v !== undefined) {
          out[k] = stripUndefinedDeep(v);
        }
      }
      return out;
    }
  }
  return value;
}

function buildFirestoreCardPayload(
  uid: string,
  card: BusinessCard,
  isCreate: boolean
): Record<string, unknown> {
  const slug = sanitizeSlug(card.slug) || `card-${card.id.slice(-6)}`;
  const geohash = card.location
    ? encodeGeohash(card.location.lat, card.location.lng, 9)
    : undefined;
  const nearbyVisible = card.nearbyVisible !== false;

  const payload: Record<string, unknown> = {
    id: card.id,
    ownerId: uid,
    slug,
    guild: card.guild,
    templateId: String(card.templateId).slice(0, 40),
    fullName: (card.fullName || 'کارت ویزیت').trim().slice(0, 120),
    phone: (card.phone || '09120000000').trim().slice(0, 32),
    appearance: stripUndefinedDeep(card.appearance),
    nearbyVisible,
    updatedAt: serverTimestamp(),
  };

  if (isCreate) {
    payload.createdAt = serverTimestamp();
  }

  const addOptStr = (key: string, val: string | undefined, max: number) => {
    const clean = val?.trim();
    if (clean) {
      payload[key] = clean.slice(0, max);
    } else if (!isCreate) {
      payload[key] = '';
    }
  };

  addOptStr('jobTitle', card.jobTitle, 140);
  addOptStr('companyName', card.companyName, 140);
  addOptStr('bio', card.bio, 500);
  addOptStr('email', card.email, 160);
  addOptStr('website', card.website, 300);
  addOptStr('address', card.address, 350);
  addOptStr('bankCardNumber', card.bankCardNumber, 32);
  addOptStr('workingHours', card.workingHours, 140);
  addOptStr('mapQuery', card.mapQuery, 200);
  if (geohash) payload.geohash = geohash;

  if (card.logoDataUrl && card.logoDataUrl.length <= 2000) {
    payload.logoDataUrl = card.logoDataUrl;
  }
  if (card.avatarDataUrl && card.avatarDataUrl.length <= 2000) {
    payload.avatarDataUrl = card.avatarDataUrl;
  }

  if (card.socials) payload.socials = stripUndefinedDeep(card.socials);
  if (card.maps) payload.maps = stripUndefinedDeep(card.maps);
  if (card.location) payload.location = stripUndefinedDeep(card.location);
  payload.floatingLocation = Boolean(
    card.floatingLocation || card.guild === 'personal'
  );
  addOptStr('locationUpdatedAt', card.locationUpdatedAt, 40);
  if (card.qr) payload.qr = stripUndefinedDeep(card.qr);
  payload.isDemo = false;

  return payload;
}

async function syncNearbyDirectoryEntry(
  uid: string,
  card: BusinessCard,
  cleanSlug: string
): Promise<void> {
  const dirPath = `nearbyDirectory/${card.id}`;
  const dirRef = doc(db, 'nearbyDirectory', card.id);
  const shouldExpose =
    Boolean(card.location) &&
    Number.isFinite(card.location?.lat) &&
    Number.isFinite(card.location?.lng) &&
    card.nearbyVisible !== false;

  try {
    const existingSnap = await getDoc(dirRef);
    if (!shouldExpose || !card.location) {
      if (existingSnap.exists()) {
        await deleteDoc(dirRef);
      }
      return;
    }

    const geohash = encodeGeohash(card.location.lat, card.location.lng, 9);
    const entry: Record<string, unknown> = {
      id: card.id,
      ownerId: uid,
      slug: cleanSlug,
      guild: card.guild,
      templateId: String(card.templateId).slice(0, 40),
      fullName: (card.fullName || 'کارت ویزیت').trim().slice(0, 120),
      phone: (card.phone || '09120000000').trim().slice(0, 32),
      lat: card.location.lat,
      lng: card.location.lng,
      floatingLocation: Boolean(
        card.floatingLocation || card.guild === 'personal'
      ),
      geohash,
      nearbyVisible: true,
      isSampleB: false,
      updatedAt: serverTimestamp(),
    };

    const isExistingEntry = existingSnap.exists();
    const addOptStr = (key: string, val: string | undefined, max: number) => {
      const clean = val?.trim();
      if (clean) {
        entry[key] = clean.slice(0, max);
      } else if (isExistingEntry) {
        entry[key] = '';
      }
    };

    addOptStr('jobTitle', card.jobTitle, 140);
    addOptStr('companyName', card.companyName, 140);
    addOptStr('bio', card.bio, 500);
    addOptStr('website', card.website, 300);
    addOptStr('address', card.address, 350);
    addOptStr('workingHours', card.workingHours, 140);
    addOptStr('locationUpdatedAt', card.locationUpdatedAt, 40);

    if (card.logoDataUrl && card.logoDataUrl.length <= 2000) {
      entry.logoDataUrl = card.logoDataUrl;
    }
    if (card.avatarDataUrl && card.avatarDataUrl.length <= 2000) {
      entry.avatarDataUrl = card.avatarDataUrl;
    }
    if (card.socials) entry.socials = stripUndefinedDeep(card.socials);
    if (card.maps) entry.maps = stripUndefinedDeep(card.maps);

    if (existingSnap.exists()) {
      await updateDoc(dirRef, entry);
    } else {
      await setDoc(dirRef, entry);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, dirPath);
  }
}

export async function syncSampleBToFirestore(): Promise<number> {
  const uid = auth.currentUser?.uid;
  if (!uid) return 0;

  let synced = 0;
  for (const item of SAMPLE_B_NEARBY_CARDS) {
    const dirRef = doc(db, 'nearbyDirectory', item.id);
    try {
      const snap = await getDoc(dirRef);
      if (!snap.exists()) {
        await setDoc(dirRef, {
          id: item.id,
          ownerId: uid,
          slug: item.slug,
          guild: item.guild,
          templateId: item.templateId,
          fullName: item.fullName,
          jobTitle: item.jobTitle,
          companyName: item.companyName,
          bio: item.bio,
          phone: item.phone,
          address: item.address,
          workingHours: item.workingHours,
          socials: item.socials,
          maps: item.maps,
          lat: item.lat,
          lng: item.lng,
          geohash: item.geohash,
          nearbyVisible: true,
          isSampleB: true,
          updatedAt: serverTimestamp(),
        });
        synced += 1;
      }
    } catch {
      // Skip if owned by another user already
    }
  }
  return synced;
}

class HybridFirebaseCardRepository implements CardRepository {
  private readLocalCards(): BusinessCard[] {
    return readStoredJson<BusinessCard[]>(getCardsStorageKey(), []);
  }

  private writeLocalCards(cards: BusinessCard[]): void {
    writeStoredJson<BusinessCard[]>(getCardsStorageKey(), cards);
  }

  async listCards(): Promise<BusinessCard[]> {
    const uid = auth.currentUser?.uid;
    if (!uid) {
      return [...this.readLocalCards()].sort((a, b) =>
        b.updatedAt.localeCompare(a.updatedAt)
      );
    }

    const path = 'cards';
    try {
      const q = query(
        collection(db, 'cards'),
        where('ownerId', '==', uid),
        limit(50)
      );
      const snap = await getDocs(q);
      const cloudCards: BusinessCard[] = [];
      snap.forEach((docSnap) => {
        cloudCards.push(docToBusinessCard(docSnap.id, docSnap.data()));
      });
      return cloudCards.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  }

  async getCardBySlug(slug: string): Promise<BusinessCard | null> {
    const normalized = sanitizeSlug(slug);
    if (!normalized) return null;

    const demoMatch = DEMO_SHOWCASE_CARDS.find(
      (c) => c.slug.toLowerCase() === normalized
    );
    if (demoMatch) return demoMatch;

    const sampleBMatch = SAMPLE_B_NEARBY_CARDS.find(
      (c) => c.slug.toLowerCase() === normalized
    );
    if (sampleBMatch) return sampleBToBusinessCard(sampleBMatch);

    // 1. Lookup cardId from /slugs/{slug}
    try {
      const slugSnap = await getDoc(doc(db, 'slugs', normalized));
      if (slugSnap.exists()) {
        const cardId = String(slugSnap.data().cardId || '');
        if (cardId) {
          const cardSnap = await getDoc(doc(db, 'cards', cardId));
          if (cardSnap.exists()) {
            return docToBusinessCard(cardSnap.id, cardSnap.data());
          }
        }
      }
    } catch {
      // Fall through to server REST relay when Firestore WebChannel is throttled/offline
    }

    // 2. Server REST relay fallback (ensures QR scans succeed even if visitor device cannot reach Firestore directly)
    if (typeof fetch === 'function') {
      try {
        const relayRes = await fetch(
          `/api/cards/public?slug=${encodeURIComponent(normalized)}`
        );
        if (relayRes.ok) {
          const json = (await relayRes.json()) as {
            card?: Record<string, unknown> | null;
          };
          if (json.card && typeof json.card === 'object') {
            return docToBusinessCard(String(json.card.id || normalized), json.card);
          }
        }
      } catch {
        // Continue to local fallback
      }
    }

    // 3. Fallback to localStorage draft if created offline or before sign-in
    const localCard = this.readLocalCards().find(
      (c) => c.slug.toLowerCase() === normalized
    );
    return localCard ?? null;
  }

  async getCardById(id: string): Promise<BusinessCard | null> {
    const demoCard = DEMO_SHOWCASE_CARDS.find((c) => c.id === id);
    if (demoCard) return demoCard;

    const sampleBCard = SAMPLE_B_NEARBY_CARDS.find((c) => c.id === id);
    if (sampleBCard) return sampleBToBusinessCard(sampleBCard);

    const path = `cards/${id}`;
    try {
      const snap = await getDoc(doc(db, 'cards', id));
      if (snap.exists()) {
        return docToBusinessCard(snap.id, snap.data());
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, path);
    }

    return this.readLocalCards().find((c) => c.id === id) ?? null;
  }

  async saveCard(card: BusinessCard): Promise<BusinessCard> {
    const uid = auth.currentUser?.uid;
    const now = new Date().toISOString();
    const geohash = card.location
      ? encodeGeohash(card.location.lat, card.location.lng, 9)
      : undefined;

    if (!uid) {
      const cards = this.readLocalCards();
      const localCard: BusinessCard = {
        ...card,
        floatingLocation: Boolean(
          card.floatingLocation || card.guild === 'personal'
        ),
        geohash,
        nearbyVisible: card.nearbyVisible !== false,
        isDemo: false,
        updatedAt: now,
        createdAt: card.createdAt || now,
      };
      const idx = cards.findIndex((c) => c.id === localCard.id);
      if (idx >= 0) cards[idx] = localCard;
      else cards.unshift(localCard);
      this.writeLocalCards(cards);
      return localCard;
    }

    // 1. Upload data:image/... assets to Firebase Storage
    const syncedCard = await syncCardImagesToStorage(uid, card);
    const cleanSlug = sanitizeSlug(syncedCard.slug) || `card-${syncedCard.id.slice(-6)}`;
    const cardPath = `cards/${syncedCard.id}`;
    const cardRef = doc(db, 'cards', syncedCard.id);

    let isCreate = true;
    let oldSlug: string | null = null;
    let effectiveOwnerId = uid;

    try {
      const existingSnap = await getDoc(cardRef);
      if (existingSnap.exists()) {
        isCreate = false;
        const existingData = existingSnap.data();
        oldSlug = String(existingData.slug || '');
        if (typeof existingData.ownerId === 'string' && existingData.ownerId) {
          effectiveOwnerId = existingData.ownerId;
        }
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, cardPath);
    }

    const payload = buildFirestoreCardPayload(
      effectiveOwnerId,
      { ...syncedCard, slug: cleanSlug },
      isCreate
    );

    try {
      if (isCreate) {
        await setDoc(cardRef, payload);
      } else {
        await updateDoc(cardRef, payload);
      }
    } catch (error) {
      handleFirestoreError(
        error,
        isCreate ? OperationType.CREATE : OperationType.UPDATE,
        cardPath
      );
    }

    // 2. Maintain /slugs/{slug} lookup index
    if (oldSlug && oldSlug !== cleanSlug) {
      const oldSlugPath = `slugs/${oldSlug}`;
      try {
        await deleteDoc(doc(db, 'slugs', oldSlug));
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, oldSlugPath);
      }
    }

    const newSlugPath = `slugs/${cleanSlug}`;
    try {
      const slugRef = doc(db, 'slugs', cleanSlug);
      const slugSnap = await getDoc(slugRef);
      if (!slugSnap.exists()) {
        await setDoc(slugRef, {
          slug: cleanSlug,
          cardId: syncedCard.id,
          ownerId: effectiveOwnerId,
          createdAt: serverTimestamp(),
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, newSlugPath);
    }

    // 3. Sync public /nearbyDirectory/{cardId} if opted-in
    await syncNearbyDirectoryEntry(effectiveOwnerId, syncedCard, cleanSlug);

    // 4. Ensure analytics document exists for this card (non-blocking)
    try {
      await ensureCardStatsDoc(syncedCard.id, effectiveOwnerId);
    } catch (statsErr) {
      console.warn('Card stats initialization skipped:', statsErr);
    }

    return {
      ...syncedCard,
      ownerId: effectiveOwnerId,
      slug: cleanSlug,
      floatingLocation: Boolean(
        syncedCard.floatingLocation || syncedCard.guild === 'personal'
      ),
      geohash,
      nearbyVisible: syncedCard.nearbyVisible !== false,
      isDemo: false,
      createdAt: syncedCard.createdAt || now,
      updatedAt: now,
    };
  }

  async deleteCard(id: string): Promise<void> {
    const uid = auth.currentUser?.uid;
    if (!uid) {
      const cards = this.readLocalCards().filter((c) => c.id !== id);
      this.writeLocalCards(cards);
      return;
    }

    const cardPath = `cards/${id}`;
    let cardSlug: string | null = null;
    try {
      const snap = await getDoc(doc(db, 'cards', id));
      if (snap.exists()) {
        cardSlug = String(snap.data().slug || '');
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, cardPath);
    }

    try {
      await deleteDoc(doc(db, 'cards', id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, cardPath);
    }

    if (cardSlug) {
      try {
        const slugRef = doc(db, 'slugs', cardSlug);
        const slugSnap = await getDoc(slugRef);
        if (slugSnap.exists()) {
          await deleteDoc(slugRef);
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, `slugs/${cardSlug}`);
      }
    }

    try {
      const dirRef = doc(db, 'nearbyDirectory', id);
      const dirSnap = await getDoc(dirRef);
      if (dirSnap.exists()) {
        await deleteDoc(dirRef);
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `nearbyDirectory/${id}`);
    }

    try {
      const statsRef = doc(db, 'cardStats', id);
      const statsSnap = await getDoc(statsRef);
      if (statsSnap.exists()) {
        await deleteDoc(statsRef);
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `cardStats/${id}`);
    }
  }

  async isSlugAvailable(slug: string, excludeCardId?: string): Promise<boolean> {
    const normalized = sanitizeSlug(slug);
    if (!normalized || normalized.length < 3) return false;

    const demoConflict = DEMO_SHOWCASE_CARDS.some(
      (c) => c.slug.toLowerCase() === normalized && c.id !== excludeCardId
    );
    if (demoConflict) return false;

    const slugPath = `slugs/${normalized}`;
    try {
      const snap = await getDoc(doc(db, 'slugs', normalized));
      if (snap.exists()) {
        const ownerCardId = String(snap.data().cardId || '');
        if (ownerCardId !== excludeCardId) return false;
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, slugPath);
    }

    if (!auth.currentUser) {
      const localConflict = this.readLocalCards().some(
        (c) => c.slug.toLowerCase() === normalized && c.id !== excludeCardId
      );
      if (localConflict) return false;
    }

    return true;
  }

  async syncLocalCardsToCloud(): Promise<number> {
    if (!auth.currentUser) return 0;
    const localCards = this.readLocalCards();
    if (localCards.length === 0) return 0;

    let syncedCount = 0;
    const remaining: BusinessCard[] = [];

    for (const localCard of localCards) {
      try {
        let candidateSlug = sanitizeSlug(localCard.slug) || `card-${localCard.id.slice(-6)}`;
        const available = await this.isSlugAvailable(candidateSlug, localCard.id);
        if (!available) {
          candidateSlug = `${candidateSlug}-${localCard.id.slice(-4)}`.slice(0, 75);
        }
        await this.saveCard({ ...localCard, slug: candidateSlug });
        syncedCount += 1;
      } catch {
        remaining.push(localCard);
      }
    }

    this.writeLocalCards(remaining);
    return syncedCount;
  }
}

export const cardRepository: CardRepository = new HybridFirebaseCardRepository();

export async function syncCardFloatingLocation(
  card: BusinessCard,
  location: CardLocation
): Promise<BusinessCard> {
  const cleanLoc: CardLocation = {
    lat: Number(location.lat.toFixed(6)),
    lng: Number(location.lng.toFixed(6)),
  };
  const nowIso = new Date().toISOString();
  const geohash = encodeGeohash(cleanLoc.lat, cleanLoc.lng, 9);
  const uid = auth.currentUser?.uid;

  const updatedCard: BusinessCard = {
    ...card,
    location: cleanLoc,
    floatingLocation: true,
    locationUpdatedAt: nowIso,
    geohash,
    updatedAt: nowIso,
  };

  if (!uid || !card.ownerId) {
    const cards = readStoredJson<BusinessCard[]>(getCardsStorageKey(), []);
    const idx = cards.findIndex((c) => c.id === card.id);
    if (idx >= 0) {
      cards[idx] = updatedCard;
      writeStoredJson<BusinessCard[]>(getCardsStorageKey(), cards);
    }
    return updatedCard;
  }

  if (card.ownerId !== uid) {
    return card;
  }

  try {
    await updateDoc(doc(db, 'cards', card.id), {
      location: cleanLoc,
      floatingLocation: true,
      locationUpdatedAt: nowIso,
      geohash,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `cards/${card.id}`);
  }

  const cleanSlug = sanitizeSlug(card.slug) || `card-${card.id.slice(-6)}`;
  await syncNearbyDirectoryEntry(uid, updatedCard, cleanSlug);

  return updatedCard;
}
