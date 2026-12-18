import {
  applyActionCode,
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

export function isDuplicateEmailAuthError(err: unknown): boolean {
  const code = (err as { code?: string })?.code || '';
  const msg = err instanceof Error ? err.message : String(err || '');
  return (
    code === 'auth/email-already-in-use' ||
    msg.includes('auth/email-already-in-use') ||
    msg.includes('EMAIL_EXISTS')
  );
}

export function mapFirebaseAuthError(err: unknown): string {
  if (isDuplicateEmailAuthError(err)) {
    return 'هشدار: این ایمیل قبلاً استفاده شده است. لطفاً وارد حساب خود شوید یا از ایمیل دیگری استفاده کنید.';
  }
  const code = (err as { code?: string })?.code || '';
  switch (code) {
    case 'auth/invalid-email':
      return 'نشانی ایمیل معتبر نیست.';
    case 'auth/user-not-found':
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return 'ایمیل یا رمز عبور اشتباه است.';
    case 'auth/weak-password':
      return 'رمز عبور باید حداقل ۶ کاراکتر باشد.';
    case 'auth/too-many-requests':
      return 'تعداد درخواست‌ها زیاد بوده است؛ چند دقیقه بعد دوباره تلاش کنید.';
    case 'auth/operation-not-allowed':
      return 'این روش ورود هنوز در Firebase Console -> Authentication -> Sign-in method فعال نشده است.';
    case 'auth/unauthorized-domain':
      return 'دامنه فعلی در بخش Authorized domains کنسول Firebase ثبت نشده است.';
    case 'auth/expired-action-code':
    case 'auth/invalid-action-code':
      return 'این لینک یا کد تایید منقضی شده یا قبلاً استفاده شده است. اگر قبلاً لینک را باز کرده‌اید، دکمه «تایید کردم» را بزنید یا لینک جدید دریافت کنید.';
    case 'auth/popup-closed-by-user':
      return 'پنجره ورود بسته شد.';
    default:
      return err instanceof Error ? err.message : 'خطا در احراز هویت رخ داد.';
  }
}

export function isPasswordUserVerified(user: User | null): boolean {
  if (!user) return false;
  if (user.emailVerified) return true;
  // Non-password providers (e.g., Google) are considered verified
  return user.providerData.some((p) => p.providerId !== 'password');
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
    const origin =
      typeof window !== 'undefined' ? window.location.origin : undefined;
    if (origin) {
      await sendEmailVerification(cred.user, { url: origin });
    } else {
      await sendEmailVerification(cred.user);
    }
  } catch {
    try {
      await sendEmailVerification(cred.user);
    } catch {
      // Non-blocking if email template is not yet configured
    }
  }
  return cred.user;
}

export async function refreshAuthenticatedUser(): Promise<User | null> {
  if (!auth.currentUser) return null;
  await auth.currentUser.reload();
  await auth.currentUser.getIdToken(true);
  return auth.currentUser;
}

export function extractOobCode(rawInput: string): string | null {
  const trimmed = rawInput.trim();
  if (!trimmed) return null;

  try {
    if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
      const parsed = new URL(trimmed);
      const code = parsed.searchParams.get('oobCode');
      if (code) return code;
    }
  } catch {
    // Fall back to regex extraction below
  }

  const match = trimmed.match(/[?&]oobCode=([^&\s]+)/i);
  if (match?.[1]) {
    try {
      return decodeURIComponent(match[1]);
    } catch {
      return match[1];
    }
  }

  if (!trimmed.includes(' ') && trimmed.length >= 16) {
    return trimmed;
  }

  return null;
}

export async function verifyEmailWithActionLinkOrCode(
  linkOrCode: string
): Promise<User | null> {
  const oobCode = extractOobCode(linkOrCode);
  if (!oobCode) {
    throw new Error('لینک یا کد تایید واردشده معتبر نیست.');
  }

  try {
    await applyActionCode(auth, oobCode);
  } catch (err) {
    // If code was already consumed by the Firebase page, check if current user is now verified
    const refreshedAfterFail = await refreshAuthenticatedUser();
    if (refreshedAfterFail && isPasswordUserVerified(refreshedAfterFail)) {
      return refreshedAfterFail;
    }
    throw err;
  }

  return refreshAuthenticatedUser();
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

export const BOOTSTRAP_ADMIN_EMAIL = 'mehrdadmahmodkhanli@gmail.com';

function timestampToIso(value: unknown, fallbackIso: string): string {
  if (value instanceof Timestamp) {
    return value.toDate().toISOString();
  }
  if (typeof value === 'string') return value;
  return fallbackIso;
}

async function resolveAdminStatus(user: User): Promise<{
  isAdmin: boolean;
  isPendingAdminVerification: boolean;
}> {
  const normalizedEmail = (user.email || '').trim().toLowerCase();
  const isBootstrapEmail = normalizedEmail === BOOTSTRAP_ADMIN_EMAIL;
  const isVerifiedBootstrapAdmin = isBootstrapEmail && Boolean(user.emailVerified);

  let hasAdminDoc = false;
  try {
    const adminSnap = await getDoc(doc(db, 'admins', user.uid));
    hasAdminDoc = adminSnap.exists();
  } catch {
    hasAdminDoc = false;
  }

  const isAdmin = Boolean(isVerifiedBootstrapAdmin || hasAdminDoc);
  const isPendingAdminVerification = Boolean(
    isBootstrapEmail && !user.emailVerified && !hasAdminDoc
  );

  return { isAdmin, isPendingAdminVerification };
}

export async function resendCurrentUserVerification(): Promise<void> {
  if (!auth.currentUser) {
    throw new Error('ابتدا وارد حساب کاربری خود شوید.');
  }
  try {
    const origin =
      typeof window !== 'undefined' ? window.location.origin : undefined;
    if (origin) {
      await sendEmailVerification(auth.currentUser, { url: origin });
    } else {
      await sendEmailVerification(auth.currentUser);
    }
  } catch {
    await sendEmailVerification(auth.currentUser);
  }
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
    const [snap, adminStatus] = await Promise.all([
      getDoc(userRef),
      resolveAdminStatus(user),
    ]);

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
        isAdmin: adminStatus.isAdmin,
        isPendingAdminVerification: adminStatus.isPendingAdminVerification,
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
      isAdmin: adminStatus.isAdmin,
      isPendingAdminVerification: adminStatus.isPendingAdminVerification,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function reloadCurrentUserProfile(): Promise<UserProfile | null> {
  if (!auth.currentUser) return null;
  await auth.currentUser.reload();
  await auth.currentUser.getIdToken(true);
  return ensureUserProfile(auth.currentUser);
}

export async function updateUserSubscriptionPlan(
  uid: string,
  planId: PlanId
): Promise<void> {
  const path = `users/${uid}`;
  try {
    const expires = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString();
    await updateDoc(doc(db, 'users', uid), {
      plan: planId,
      planExpiresAt: planId === 'free' ? '' : expires,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}
