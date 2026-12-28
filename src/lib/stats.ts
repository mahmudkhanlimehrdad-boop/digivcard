import {
  collection,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import type { CardStatMetric, CardStats } from '../types';
import { auth, db, handleFirestoreError, OperationType } from './firebase';

function tsToIso(val: unknown): string {
  if (val instanceof Timestamp) return val.toDate().toISOString();
  if (typeof val === 'string') return val;
  return new Date().toISOString();
}

export async function ensureCardStatsDoc(
  cardId: string,
  ownerId: string
): Promise<void> {
  const path = `cardStats/${cardId}`;
  const statsRef = doc(db, 'cardStats', cardId);
  try {
    const snap = await getDoc(statsRef);
    if (!snap.exists()) {
      await setDoc(statsRef, {
        cardId,
        ownerId,
        totalViews: 0,
        totalCalls: 0,
        totalSms: 0,
        totalShares: 0,
        totalVCardDownloads: 0,
        totalMapClicks: 0,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function recordCardStat(
  cardId: string,
  metric: CardStatMetric,
  isDemo?: boolean
): Promise<void> {
  if (!cardId || isDemo || cardId.startsWith('demo-')) return;

  if (metric === 'totalViews' && typeof window !== 'undefined') {
    const key = `kartnegar_viewed_${cardId}`;
    try {
      if (window.sessionStorage.getItem(key)) return;
      window.sessionStorage.setItem(key, '1');
    } catch {
      // Ignore sessionStorage restrictions in private mode / iframes
    }
  }

  const path = `cardStats/${cardId}`;
  const statsRef = doc(db, 'cardStats', cardId);
  try {
    await updateDoc(statsRef, {
      [metric]: increment(1),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    // Non-blocking for public visitor UX if card has no cloud stats doc yet
    console.warn(`Stat increment skipped for ${path}:`, error);
  }
}

export async function fetchOwnerCardsStats(): Promise<Record<string, CardStats>> {
  const uid = auth.currentUser?.uid;
  if (!uid) return {};

  const path = 'cardStats';
  try {
    const q = query(
      collection(db, 'cardStats'),
      where('ownerId', '==', uid),
      limit(50)
    );
    const snap = await getDocs(q);
    const map: Record<string, CardStats> = {};
    snap.forEach((docSnap) => {
      const d = docSnap.data();
      map[docSnap.id] = {
        cardId: String(d.cardId || docSnap.id),
        ownerId: String(d.ownerId || uid),
        totalViews: Number(d.totalViews || 0),
        totalCalls: Number(d.totalCalls || 0),
        totalSms: Number(d.totalSms || 0),
        totalShares: Number(d.totalShares || 0),
        totalVCardDownloads: Number(d.totalVCardDownloads || 0),
        totalMapClicks: Number(d.totalMapClicks || 0),
        updatedAt: tsToIso(d.updatedAt),
      };
    });
    return map;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}
