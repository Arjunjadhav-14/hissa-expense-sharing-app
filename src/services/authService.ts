import {
  GoogleAuthProvider,
  onAuthStateChanged,
  RecaptchaVerifier,
  signInWithPhoneNumber,
  signInWithPopup,
  signOut,
  type ConfirmationResult,
  type Unsubscribe,
  type User,
} from 'firebase/auth';
import { getFirebaseAuth, isFirebaseConfigured } from './firebaseConfig';

/**
 * Firebase allows only one popup-based sign-in at a time. A second concurrent
 * `signInWithPopup` call fails with `auth/cancelled-popup-request` and can also
 * cancel the first attempt. Keep a single in-flight popup promise so duplicate
 * clicks share the same request instead of launching overlapping popups.
 */
let googlePopupInFlight: Promise<User> | null = null;

export function normalizeAuthError(error: unknown): string {
  const code = typeof error === 'object' && error !== null && 'code' in error
    ? String((error as { code?: unknown }).code)
    : '';

  switch (code) {
    case 'auth/cancelled-popup-request':
      return 'Google sign-in is already in progress. Please wait for the popup to finish.';
    case 'auth/popup-closed-by-user':
      return 'Google sign-in was cancelled. You can try again anytime.';
    case 'auth/popup-blocked':
      return 'Your browser blocked the Google sign-in popup. Allow popups for this site and try again.';
    case 'auth/account-exists-with-different-credential':
      return 'An account already exists with this email using a different sign-in method.';
    case 'auth/credential-already-in-use':
      return 'This credential is already linked to another account.';
    case 'auth/invalid-phone-number':
      return 'Enter a valid phone number in international format (e.g. +919876543210).';
    case 'auth/invalid-verification-code':
      return 'That OTP code is incorrect. Please check and try again.';
    case 'auth/code-expired':
      return 'That OTP code has expired. Request a new one.';
    case 'auth/too-many-requests':
      return 'Too many sign-in attempts. Please wait a moment and try again.';
    case 'auth/network-request-failed':
      return 'Network error. Check your connection and try again.';
    case 'auth/operation-not-allowed':
      return 'This sign-in method is not enabled in Firebase.';
    case 'auth/unauthorized-domain':
      return 'This domain is not authorized for sign-in in Firebase.';
    default:
      return error instanceof Error && error.message
        ? error.message
        : 'Sign-in failed. Please try again.';
  }
}

export function subscribeToAuthState(callback: (user: User | null) => void): Unsubscribe {
  if (!isFirebaseConfigured()) {
    callback(null);
    return () => {};
  }
  return onAuthStateChanged(getFirebaseAuth(), callback);
}

export async function signInWithGoogle(): Promise<User> {
  const auth = getFirebaseAuth();
  if (auth.currentUser) {
    return auth.currentUser;
  }
  if (googlePopupInFlight) {
    return googlePopupInFlight;
  }

  const provider = new GoogleAuthProvider();
  const request = signInWithPopup(auth, provider)
    .then((credential) => credential.user)
    .finally(() => {
      googlePopupInFlight = null;
    });
  googlePopupInFlight = request;
  return request;
}

export function createPhoneRecaptcha(containerId: string): RecaptchaVerifier {
  return new RecaptchaVerifier(getFirebaseAuth(), containerId, {
    size: 'invisible',
  });
}

export async function sendPhoneOtp(
  phoneNumberE164: string,
  recaptchaVerifier: RecaptchaVerifier,
): Promise<ConfirmationResult> {
  return signInWithPhoneNumber(getFirebaseAuth(), phoneNumberE164, recaptchaVerifier);
}

export async function confirmPhoneOtp(
  confirmationResult: ConfirmationResult,
  otpCode: string,
): Promise<User> {
  const credential = await confirmationResult.confirm(otpCode.trim());
  return credential.user;
}

export async function signOutAdmin(): Promise<void> {
  if (!isFirebaseConfigured()) {
    return;
  }
  await signOut(getFirebaseAuth());
}
