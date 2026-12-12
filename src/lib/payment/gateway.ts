import {
  doc,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import type { PlanId } from '../../types';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { updateUserSubscriptionPlan } from '../firebaseAuth';
import { getPlanConfig } from '../plans';

export interface PaymentRequest {
  orderId: string;
  userId: string;
  planId: PlanId;
  amountToman: number;
  description: string;
  callbackUrl: string;
  mobile?: string;
  email?: string;
}

export interface PaymentInitResult {
  success: boolean;
  authority?: string;
  paymentUrl?: string;
  errorMessage?: string;
}

export interface PaymentVerifyRequest {
  authority: string;
  amountToman: number;
  statusParam?: string;
}

export interface PaymentVerifyResult {
  success: boolean;
  refId?: string;
  cardPan?: string;
  errorMessage?: string;
}

/**
 * Decoupled PaymentGateway contract.
 * Implement this interface for ZarinPal (via server-side proxy) or any other PSP
 * without modifying Pricing UI or subscription logic.
 */
export interface PaymentGateway {
  readonly id: string;
  readonly displayNameFa: string;
  readonly isSandbox: boolean;
  initiatePayment(req: PaymentRequest): Promise<PaymentInitResult>;
  verifyPayment(req: PaymentVerifyRequest): Promise<PaymentVerifyResult>;
}

/**
 * Ready-to-wire ZarinPal v4 adapter.
 * Connects to your backend proxy (/api/payments/zarinpal/request & /verify)
 * so MERCHANT_ID stays strictly on the server.
 */
export class ZarinpalPaymentGateway implements PaymentGateway {
  readonly id = 'zarinpal';
  readonly displayNameFa = 'درگاه پرداخت زرین‌پال';
  readonly isSandbox = false;

  async initiatePayment(req: PaymentRequest): Promise<PaymentInitResult> {
    const res = await fetch('/api/payments/zarinpal/request', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(req),
    });
    if (!res.ok) {
      return {
        success: false,
        errorMessage: 'خطا در برقراری ارتباط با سرور درگاه زرین‌پال.',
      };
    }
    const data = (await res.json()) as {
      authority?: string;
      errorMessage?: string;
    };
    if (!data.authority) {
      return {
        success: false,
        errorMessage: data.errorMessage || 'کد Authority از زرین‌پال دریافت نشد.',
      };
    }
    return {
      success: true,
      authority: data.authority,
      paymentUrl: `https://www.zarinpal.com/pg/StartPay/${data.authority}`,
    };
  }

  async verifyPayment(req: PaymentVerifyRequest): Promise<PaymentVerifyResult> {
    if (req.statusParam && req.statusParam !== 'OK') {
      return {
        success: false,
        errorMessage: 'پرداخت توسط کاربر لغو شد.',
      };
    }
    const res = await fetch('/api/payments/zarinpal/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(req),
    });
    if (!res.ok) {
      return {
        success: false,
        errorMessage: 'تایید تراکنش از سمت سرور زرین‌پال ناموفق بود.',
      };
    }
    return (await res.json()) as PaymentVerifyResult;
  }
}

/**
 * Active development gateway implementing the exact PaymentGateway interface,
 * allowing full checkout & plan upgrade testing before connecting ZarinPal Merchant ID.
 */
export class SandboxPaymentGateway implements PaymentGateway {
  readonly id = 'sandbox_zarinpal_ready';
  readonly displayNameFa = 'درگاه آزمایشی (آماده اتصال به زرین‌پال)';
  readonly isSandbox = true;

  async initiatePayment(req: PaymentRequest): Promise<PaymentInitResult> {
    const authority = `A000000000000000000000000000${Date.now().toString().slice(-8)}`;
    return {
      success: true,
      authority,
      paymentUrl: `${req.callbackUrl}?Authority=${authority}&Status=OK`,
    };
  }

  async verifyPayment(req: PaymentVerifyRequest): Promise<PaymentVerifyResult> {
    if (req.statusParam && req.statusParam !== 'OK') {
      return {
        success: false,
        errorMessage: 'پرداخت ناموفق یا لغوشده توسط کاربر.',
      };
    }
    return {
      success: true,
      refId: String(Math.floor(10000000 + Math.random() * 89999999)),
      cardPan: '6037-99**-****-1234',
    };
  }
}

// Swap this single export with `new ZarinpalPaymentGateway()` once backend proxy is deployed.
export const activePaymentGateway: PaymentGateway = new SandboxPaymentGateway();

export async function checkoutPlanWithGateway(
  userId: string,
  planId: PlanId,
  contact?: { email?: string; mobile?: string }
): Promise<{
  success: boolean;
  refId?: string;
  authority?: string;
  redirectUrl?: string;
  errorMessage?: string;
}> {
  const plan = getPlanConfig(planId);

  // Free plan switch requires no monetary transaction
  if (plan.priceMonthlyToman === 0) {
    await updateUserSubscriptionPlan(userId, 'free');
    return { success: true };
  }

  const txId = `tx_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const txPath = `paymentTransactions/${txId}`;
  const txRef = doc(db, 'paymentTransactions', txId);

  try {
    await setDoc(txRef, {
      id: txId,
      userId,
      planId,
      amountToman: plan.priceMonthlyToman,
      gateway: activePaymentGateway.id,
      status: 'pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, txPath);
  }

  const callbackUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/pricing?tx=${txId}&plan=${planId}`
      : `/pricing?tx=${txId}&plan=${planId}`;

  const init = await activePaymentGateway.initiatePayment({
    orderId: txId,
    userId,
    planId,
    amountToman: plan.priceMonthlyToman,
    description: `ارتقای حساب کارت‌نگار به پلن ${plan.nameFa}`,
    callbackUrl,
    email: contact?.email,
    mobile: contact?.mobile,
  });

  if (!init.success || !init.authority) {
    try {
      await updateDoc(txRef, {
        status: 'failed',
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, txPath);
    }
    return {
      success: false,
      errorMessage: init.errorMessage || 'خطا در شروع تراکنش پرداخت.',
    };
  }

  // Real gateway redirects to external PSP page (e.g. ZarinPal StartPay)
  if (!activePaymentGateway.isSandbox && init.paymentUrl && typeof window !== 'undefined') {
    try {
      await updateDoc(txRef, {
        authority: init.authority,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, txPath);
    }
    return {
      success: true,
      authority: init.authority,
      redirectUrl: init.paymentUrl,
    };
  }

  // Sandbox verifies immediately via the same PaymentGateway interface
  const verify = await activePaymentGateway.verifyPayment({
    authority: init.authority,
    amountToman: plan.priceMonthlyToman,
    statusParam: 'OK',
  });

  if (!verify.success) {
    try {
      await updateDoc(txRef, {
        authority: init.authority,
        status: 'failed',
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, txPath);
    }
    return {
      success: false,
      errorMessage: verify.errorMessage || 'تایید تراکنش ناموفق بود.',
    };
  }

  try {
    await updateDoc(txRef, {
      authority: init.authority,
      refId: verify.refId || '',
      status: 'verified',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, txPath);
  }

  await updateUserSubscriptionPlan(userId, planId);

  return {
    success: true,
    authority: init.authority,
    refId: verify.refId,
  };
}
