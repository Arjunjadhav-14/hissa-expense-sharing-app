import { beforeEach, describe, expect, it, vi } from 'vitest';

const { signInWithPopupMock, authState } = vi.hoisted(() => ({
  signInWithPopupMock: vi.fn(),
  authState: { currentUser: null as unknown },
}));

vi.mock('./firebaseConfig', () => ({
  isFirebaseConfigured: () => true,
  getFirebaseAuth: () => ({ currentUser: authState.currentUser }),
}));

vi.mock('firebase/auth', () => ({
  GoogleAuthProvider: class GoogleAuthProvider {},
  signInWithPopup: (...args: unknown[]) => signInWithPopupMock(...args),
  onAuthStateChanged: vi.fn(),
  RecaptchaVerifier: class RecaptchaVerifier {},
  signInWithPhoneNumber: vi.fn(),
  signOut: vi.fn(),
}));

import { normalizeAuthError, signInWithGoogle } from './authService';

describe('normalizeAuthError', () => {
  it('handles popup cancellation and duplicate popup requests gracefully', () => {
    expect(normalizeAuthError({ code: 'auth/cancelled-popup-request' })).toMatch(
      /already in progress/i,
    );
    expect(normalizeAuthError({ code: 'auth/popup-closed-by-user' })).toMatch(/cancelled/i);
    expect(normalizeAuthError({ code: 'auth/popup-blocked' })).toMatch(/blocked/i);
  });

  it('maps OTP and network errors to readable messages', () => {
    expect(normalizeAuthError({ code: 'auth/invalid-verification-code' })).toMatch(/incorrect/i);
    expect(normalizeAuthError({ code: 'auth/code-expired' })).toMatch(/expired/i);
    expect(normalizeAuthError({ code: 'auth/network-request-failed' })).toMatch(/network/i);
    expect(normalizeAuthError(new Error('Unexpected'))).toBe('Unexpected');
    expect(normalizeAuthError(null)).toMatch(/sign-in failed/i);
  });
});

describe('signInWithGoogle popup guard', () => {
  const fakeUser = { uid: 'admin-1' };

  beforeEach(() => {
    authState.currentUser = null;
    signInWithPopupMock.mockReset();
  });

  it('shares one popup promise across simultaneous calls to prevent auth/cancelled-popup-request', async () => {
    let resolvePopup!: (value: { user: unknown }) => void;
    signInWithPopupMock.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolvePopup = resolve;
        }),
    );

    const first = signInWithGoogle();
    const second = signInWithGoogle();
    const third = signInWithGoogle();

    expect(signInWithPopupMock).toHaveBeenCalledTimes(1);

    resolvePopup({ user: fakeUser });
    await expect(Promise.all([first, second, third])).resolves.toEqual([
      fakeUser,
      fakeUser,
      fakeUser,
    ]);
  });

  it('never opens a popup when an admin is already signed in', async () => {
    authState.currentUser = fakeUser;

    await expect(signInWithGoogle()).resolves.toBe(fakeUser);
    expect(signInWithPopupMock).not.toHaveBeenCalled();
  });

  it('releases the in-flight guard after a cancelled popup so the user can retry', async () => {
    signInWithPopupMock
      .mockRejectedValueOnce({ code: 'auth/popup-closed-by-user' })
      .mockResolvedValueOnce({ user: fakeUser });

    await expect(signInWithGoogle()).rejects.toMatchObject({ code: 'auth/popup-closed-by-user' });
    await expect(signInWithGoogle()).resolves.toBe(fakeUser);
    expect(signInWithPopupMock).toHaveBeenCalledTimes(2);
  });
});
