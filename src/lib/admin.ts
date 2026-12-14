import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
} from 'firebase/firestore';
import type {
  AdminRecord,
  BusinessCard,
  NearbyReportReason,
  NearbyReportRecord,
  PaymentTransaction,
  PlanId,
  UserProfile,
} from '../types';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
import { BOOTSTRAP_ADMIN_EMAIL, updateUserSubscriptionPlan } from './firebaseAuth';
import { cardRepository } from './repository';

function timestampToIso(val: unknown, fallback: string): string {
  if (val instanceof Timestamp) return val.toDate().toISOString();
  if (typeof val === 'string') return val;
  return fallback;
}

function docToUserProfile(id: string, data: Record<string, unknown>): UserProfile {
  const nowIso = new Date().toISOString();
  return {
    uid: String(data.uid || id),
    displayName: typeof data.displayName === 'string' ? data.displayName : undefined,
    email: typeof data.email === 'string' ? data.email : undefined,
    phoneNumber: typeof data.phoneNumber === 'string' ? data.phoneNumber : undefined,
    plan: (data.plan as PlanId) || 'free',
    planExpiresAt: typeof data.planExpiresAt === 'string' ? data.planExpiresAt : undefined,
    createdAt: timestampToIso(data.createdAt, nowIso),
    updatedAt: timestampToIso(data.updatedAt, nowIso),
  };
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
      typeof data.locationUpdatedAt === 'string' ? data.locationUpdatedAt : undefined,
    geohash: typeof data.geohash === 'string' ? data.geohash : undefined,
    nearbyVisible: typeof data.nearbyVisible === 'boolean' ? data.nearbyVisible : true,
    mapQuery: typeof data.mapQuery === 'string' ? data.mapQuery : undefined,
    appearance: data.appearance as BusinessCard['appearance'],
    qr: data.qr as BusinessCard['qr'] | undefined,
    createdAt: timestampToIso(data.createdAt, nowIso),
    updatedAt: timestampToIso(data.updatedAt, nowIso),
    isDemo: false,
  };
}

function docToTransaction(id: string, data: Record<string, unknown>): PaymentTransaction {
  const nowIso = new Date().toISOString();
  return {
    id,
    userId: String(data.userId || ''),
    planId: (data.planId as PlanId) || 'free',
    amountToman: typeof data.amountToman === 'number' ? data.amountToman : 0,
    gateway: String(data.gateway || 'sandbox'),
    authority: typeof data.authority === 'string' ? data.authority : undefined,
    refId: typeof data.refId === 'string' ? data.refId : undefined,
    status: (data.status as PaymentTransaction['status']) || 'pending',
    createdAt: timestampToIso(data.createdAt, nowIso),
    updatedAt: timestampToIso(data.updatedAt, nowIso),
  };
}

function docToReport(id: string, data: Record<string, unknown>): NearbyReportRecord {
  const nowIso = new Date().toISOString();
  return {
    id,
    cardId: String(data.cardId || ''),
    reporterId: String(data.reporterId || ''),
    reason: (data.reason as NearbyReportReason) || 'spam',
    createdAt: timestampToIso(data.createdAt, nowIso),
  };
}

function docToAdminRecord(id: string, data: Record<string, unknown>): AdminRecord {
  const nowIso = new Date().toISOString();
  return {
    uid: String(data.uid || id),
    email: typeof data.email === 'string' ? data.email : undefined,
    displayName: typeof data.displayName === 'string' ? data.displayName : undefined,
    grantedBy: String(data.grantedBy || ''),
    createdAt: timestampToIso(data.createdAt, nowIso),
    updatedAt: timestampToIso(data.updatedAt, nowIso),
  };
}

export interface AdminDashboardData {
  users: UserProfile[];
  cards: BusinessCard[];
  transactions: PaymentTransaction[];
  reports: NearbyReportRecord[];
  admins: AdminRecord[];
}

export async function fetchAdminDashboardData(): Promise<AdminDashboardData> {
  if (!auth.currentUser) {
    throw new Error('ابتدا وارد حساب ادمین شوید.');
  }

  let users: UserProfile[] = [];
  let cards: BusinessCard[] = [];
  let transactions: PaymentTransaction[] = [];
  let reports: NearbyReportRecord[] = [];
  let admins: AdminRecord[] = [];

  try {
    const usersSnap = await getDocs(query(collection(db, 'users'), limit(100)));
    users = usersSnap.docs
      .map((d) => docToUserProfile(d.id, d.data()))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'users');
  }

  try {
    const cardsSnap = await getDocs(query(collection(db, 'cards'), limit(100)));
    cards = cardsSnap.docs
      .map((d) => docToBusinessCard(d.id, d.data()))
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'cards');
  }

  try {
    const txSnap = await getDocs(
      query(collection(db, 'paymentTransactions'), limit(100))
    );
    transactions = txSnap.docs
      .map((d) => docToTransaction(d.id, d.data()))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'paymentTransactions');
  }

  try {
    const repSnap = await getDocs(query(collection(db, 'nearbyReports'), limit(100)));
    reports = repSnap.docs
      .map((d) => docToReport(d.id, d.data()))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'nearbyReports');
  }

  try {
    const adminsSnap = await getDocs(query(collection(db, 'admins'), limit(100)));
    admins = adminsSnap.docs.map((d) => docToAdminRecord(d.id, d.data()));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'admins');
  }

  const adminUidSet = new Set(admins.map((a) => a.uid));
  const enrichedUsers = users.map((u) => ({
    ...u,
    isAdmin:
      adminUidSet.has(u.uid) ||
      (u.email || '').trim().toLowerCase() === BOOTSTRAP_ADMIN_EMAIL,
  }));

  return {
    users: enrichedUsers,
    cards,
    transactions,
    reports,
    admins,
  };
}

export async function adminUpdateUserPlan(uid: string, planId: PlanId): Promise<void> {
  await updateUserSubscriptionPlan(uid, planId);
}

export async function adminSetAdminAccess(
  targetUser: UserProfile,
  grant: boolean
): Promise<void> {
  const actorUid = auth.currentUser?.uid;
  if (!actorUid) {
    throw new Error('ابتدا وارد حساب کاربری شوید.');
  }

  const targetEmail = (targetUser.email || '').trim().toLowerCase();
  if (!grant && targetUser.uid === actorUid) {
    throw new Error('امکان لغو دسترسی ادمینِ حساب فعلی خودتان وجود ندارد.');
  }
  if (!grant && targetEmail === BOOTSTRAP_ADMIN_EMAIL) {
    throw new Error('امکان لغو دسترسی ادمین اصلی سامانه وجود ندارد.');
  }

  const adminPath = `admins/${targetUser.uid}`;
  const adminRef = doc(db, 'admins', targetUser.uid);

  try {
    if (grant) {
      const payload: Record<string, unknown> = {
        uid: targetUser.uid,
        grantedBy: actorUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (targetUser.email?.trim()) {
        payload.email = targetUser.email.trim().slice(0, 160);
      }
      if (targetUser.displayName?.trim()) {
        payload.displayName = targetUser.displayName.trim().slice(0, 120);
      }
      await setDoc(adminRef, payload);
    } else {
      await deleteDoc(adminRef);
    }
  } catch (error) {
    handleFirestoreError(
      error,
      grant ? OperationType.WRITE : OperationType.DELETE,
      adminPath
    );
  }
}

export async function adminToggleCardNearby(
  card: BusinessCard,
  visible: boolean
): Promise<BusinessCard> {
  return cardRepository.saveCard({
    ...card,
    nearbyVisible: visible,
  });
}

export async function adminDeleteCard(cardId: string): Promise<void> {
  await cardRepository.deleteCard(cardId);
}

export async function adminUpdateTransactionStatus(
  tx: PaymentTransaction,
  status: 'verified' | 'failed'
): Promise<void> {
  if (tx.status === 'verified') {
    throw new Error('تراکنش تایید شده قابل تغییر نیست.');
  }

  const txPath = `paymentTransactions/${tx.id}`;
  try {
    await updateDoc(doc(db, 'paymentTransactions', tx.id), {
      status,
      refId:
        tx.refId ||
        (status === 'verified' ? `ADM-${Date.now().toString().slice(-6)}` : ''),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, txPath);
  }

  if (status === 'verified') {
    await updateUserSubscriptionPlan(tx.userId, tx.planId);
  }
}

export async function adminResolveReport(reportId: string): Promise<void> {
  const reportPath = `nearbyReports/${reportId}`;
  try {
    await deleteDoc(doc(db, 'nearbyReports', reportId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, reportPath);
  }
}
