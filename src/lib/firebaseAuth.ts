import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
} from 'firebase/firestore';
import type { PlanId, UserProfile } from '../types';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
import { toEnglishDigits } from './slug';

export function normalizeIranPhone(rawPhone: string): string {
  const digits = toEnglishDigits(rawPhone).replace(/[^\d+]/g, '');
  if (!digits) return '';
  if (digits.startsWith('+')) return digits;
  if (digits.startsWith('00')) return `+${digits.slice(2)}`;
  if (digits.startsWith('09') && digits.length === 11) {
    return `+98${digits.slice(1)}`;
  }
  if (digits.startsWith('9') && digits.length === 10) {
    return `+98${digits}`;
  }
  if (digits.startsWith('98') && digits.length === 12) {
    return `+${digits}`;
  }
  return digits;
}

export function mapFirebaseAuthError(err: unknown): string {
  const code = (err as { code?: string })?.code || '';
  switch (code) {
    case 'auth/invalid-email':
      return 'نشانی ایمیل معتبر نیست.';
    case 'auth/user-not-found':
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return 'ایمیل یا رمز عبور اشتباه است.';
    case 'auth/email-already-in-use':
      return 'این ایمیل قبلاً ثبت شده است؛ از بخش ورود استفاده کنید.';
    case 'auth/weak-password':
      return 'رمز عبور باید حداقل ۶ کاراکتر باشد.';
    case 'auth/too-many-requests':
      return 'تعداد درخواست‌ها زیاد بوده است؛ چند دقیقه بعد دوباره تلاش کنید.';
    case 'auth/operation-not-allowed':
      return 'این روش ورود هنوز در Firebase Console -> Authentication -> Sign-in method فعال نشده است.';
    case 'auth/unauthorized-domain':
      return 'دامنه فعلی در بخش Authorized domains کنسول Firebase ثبت نشده است.';
    case 'auth/popup-closed-by-user':
      return 'پنجره ورود بسته شد.';
    default:
      return err instanceof Error ? err.message : 'خطا در احراز هویت رخ داد.';
  }
}

export async function signInWithEmail(email: string, password: string): Promise<User> {
  const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
  return cred.user;
}

export async function registerWithEmail(
  email: string,
  password: string,
  displayName?: string
): Promise<User> {
  const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
  if (displayName?.trim()) {
    await updateProfile(cred.user, { displayName: displayName.trim() });
  }
  try {
    await sendEmailVerification(cred.user);
  } catch {
    // Non-blocking if email template is not yet configured
  }
  return cred.user;
}

export async function sendPasswordReset(email: string): Promise<void> {
  await sendPasswordResetEmail(auth, email.trim());
}

export async function signInWithGoogle(): Promise<User> {
  const provider = new GoogleAuthProvider();
  const cred = await signInWithPopup(auth, provider);
  return cred.user;
}

export async function signOutAccount(): Promise<void> {
  await signOut(auth);
}

function timestampToIso(value: unknown, fallbackIso: string): string {
  if (value instanceof Timestamp) {
    return value.toDate().toISOString();
  }
  if (typeof value === 'string') return value;
  return fallbackIso;
}

export async function ensureUserProfile(
  user: User,
  extra?: { phoneNumber?: string }
): Promise<UserProfile> {
  const path = `users/${user.uid}`;
  const userRef = doc(db, 'users', user.uid);
  const nowIso = new Date().toISOString();
  const cleanPhone = extra?.phoneNumber?.trim() || user.phoneNumber || undefined;

  try {
    const snap = await getDoc(userRef);
    if (snap.exists()) {
      const data = snap.data();
      if (cleanPhone && !data.phoneNumber) {
        await updateDoc(userRef, {
          phoneNumber: cleanPhone.slice(0, 32),
          updatedAt: serverTimestamp(),
        });
      }
      return {
        uid: data.uid,
        displayName: data.displayName || user.displayName || undefined,
        email: data.email || user.email || undefined,
        phoneNumber: data.phoneNumber || cleanPhone,
        plan: (data.plan as PlanId) || 'free',
        planExpiresAt: data.planExpiresAt || undefined,
        createdAt: timestampToIso(data.createdAt, nowIso),
        updatedAt: timestampToIso(data.updatedAt, nowIso),
      };
    }

    const payload: Record<string, unknown> = {
      uid: user.uid,
      plan: 'free',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (user.displayName) payload.displayName = user.displayName.slice(0, 120);
    if (user.email) payload.email = user.email.slice(0, 160);
    if (cleanPhone) payload.phoneNumber = cleanPhone.slice(0, 32);

    await setDoc(userRef, payload);

    return {
      uid: user.uid,
      displayName: user.displayName || undefined,
      email: user.email || undefined,
      phoneNumber: cleanPhone,
      plan: 'free',
      createdAt: nowIso,
      updatedAt: nowIso,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateUserSubscriptionPlan(
  uid: string,
  planId: PlanId
): Promise<void> {
  const path = `users/${uid}`;
  try {
    const expires = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
    await updateDoc(doc(db, 'users', uid), {
      plan: planId,
      planExpiresAt: planId === 'free' ? '' : expires,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}
