import { useEffect, useRef, useState } from 'react';
import type { ConfirmationResult, RecaptchaVerifier, User } from 'firebase/auth';
import {
  confirmPhoneOtp,
  createPhoneRecaptcha,
  normalizeAuthError,
  sendPhoneOtp,
  signInWithGoogle,
  signOutAdmin,
  subscribeToAuthState,
} from '../services/authService';
import { isFirebaseConfigured } from '../services/firebaseConfig';
import { saveAdminProfile } from '../services/firestoreRepository';

export function useAuth() {
  const configured = isFirebaseConfigured();
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(configured);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [otpSent, setOtpSent] = useState(false);

  const userRef = useRef<User | null>(null);
  const busyRef = useRef(false);
  const confirmationRef = useRef<ConfirmationResult | null>(null);
  const recaptchaRef = useRef<RecaptchaVerifier | null>(null);

  const clearRecaptchaVerifier = () => {
    try {
      recaptchaRef.current?.clear();
    } catch {
      // Firebase may have already cleared the verifier on sign-out.
    }
    recaptchaRef.current = null;
  };

  useEffect(() => {
    const unsubscribe = subscribeToAuthState((nextUser) => {
      userRef.current = nextUser;
      setUser(nextUser);
      setLoading(false);
    });
    return unsubscribe;
  }, []);

  /** Runs at most one sign-in attempt at a time and never re-prompts a signed-in admin. */
  const runSignIn = async (action: () => Promise<void>) => {
    if (busyRef.current || userRef.current) {
      return;
    }
    setError(null);
    busyRef.current = true;
    setBusy(true);
    try {
      await action();
    } catch (err) {
      setError(normalizeAuthError(err));
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  /** Profile writes are best-effort; failures surface via sync status, not auth status. */
  const saveProfileBestEffort = async (signedInUser: User) => {
    try {
      await saveAdminProfile(signedInUser.uid, {
        displayName: signedInUser.displayName,
        email: signedInUser.email,
        phoneNumber: signedInUser.phoneNumber,
      });
    } catch {
      // Keep authentication and Firestore sync status separate.
    }
  };

  const signInGoogle = () =>
    runSignIn(async () => {
      const signedIn = await signInWithGoogle();
      void saveProfileBestEffort(signedIn);
    });

  const sendOtp = (phoneNumberE164: string, recaptchaContainerId: string) =>
    runSignIn(async () => {
      try {
        if (!recaptchaRef.current) {
          recaptchaRef.current = createPhoneRecaptcha(recaptchaContainerId);
        }
        confirmationRef.current = await sendPhoneOtp(phoneNumberE164.trim(), recaptchaRef.current);
        setOtpSent(true);
      } catch (err) {
        // A failed OTP request may leave reCAPTCHA in a bad state; recreate on retry.
        clearRecaptchaVerifier();
        throw err;
      }
    });

  const verifyOtp = (otpCode: string) =>
    runSignIn(async () => {
      const confirmation = confirmationRef.current;
      if (!confirmation) {
        setError('Request an OTP first.');
        return;
      }
      const signedIn = await confirmPhoneOtp(confirmation, otpCode);
      void saveProfileBestEffort(signedIn);
      setOtpSent(false);
      confirmationRef.current = null;
      clearRecaptchaVerifier();
    });

  const signOut = async () => {
    if (busyRef.current) {
      return;
    }
    setError(null);
    busyRef.current = true;
    setBusy(true);
    try {
      await signOutAdmin();
      userRef.current = null;
      setOtpSent(false);
      confirmationRef.current = null;
      clearRecaptchaVerifier();
    } catch (err) {
      setError(normalizeAuthError(err));
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  const resetRecaptcha = () => {
    confirmationRef.current = null;
    clearRecaptchaVerifier();
    setOtpSent(false);
    setError(null);
  };

  return {
    user,
    loading,
    busy,
    isConfigured: configured,
    error,
    otpSent,
    clearError: () => setError(null),
    resetRecaptcha,
    signInGoogle,
    sendOtp,
    verifyOtp,
    signOut,
  };
}
