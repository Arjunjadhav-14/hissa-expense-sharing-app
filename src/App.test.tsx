// @vitest-environment jsdom
import { act, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createEmptyState } from './domain';

const { useAuthMock, useHissaStoreMock, loginScreenMock, tripScreenMock } = vi.hoisted(() => ({
  useAuthMock: vi.fn(),
  useHissaStoreMock: vi.fn(),
  loginScreenMock: vi.fn(),
  tripScreenMock: vi.fn(),
}));

vi.mock('./hooks/useAuth', () => ({ useAuth: () => useAuthMock() }));
vi.mock('./hooks/useHissaStore', () => ({ useHissaStore: (uid: string | null) => useHissaStoreMock(uid) }));
vi.mock('./hooks/useTheme', () => ({ useTheme: () => ({ theme: 'light', toggleTheme: vi.fn() }) }));
vi.mock('./screens/LoginScreen', () => ({
  LoginScreen: (...args: unknown[]) => loginScreenMock(...args),
}));
vi.mock('./screens/TripScreen', () => ({
  TripScreen: (...args: unknown[]) => tripScreenMock(...args),
}));

import { App } from './App';

function authValue(overrides: Record<string, unknown> = {}) {
  return {
    user: null,
    loading: false,
    busy: false,
    isConfigured: true,
    error: null,
    otpSent: false,
    clearError: vi.fn(),
    resetRecaptcha: vi.fn(),
    signInGoogle: vi.fn(),
    sendOtp: vi.fn(),
    verifyOtp: vi.fn(),
    signOut: vi.fn(),
    ...overrides,
  };
}

function storeValue(groupId: string | null = null) {
  return {
    state: groupId
      ? { ...createEmptyState(), activeGroupId: groupId, groups: [{ id: groupId, name: groupId }] }
      : createEmptyState(),
    syncStatus: 'synced',
    syncError: null,
    retrySync: vi.fn(),
  };
}

describe('App authentication gating', () => {
  beforeEach(() => {
    useAuthMock.mockReset();
    useHissaStoreMock.mockReset();
    loginScreenMock.mockReset();
    tripScreenMock.mockReset();
    loginScreenMock.mockImplementation(() => <div data-testid="login-page">Login Page</div>);
    tripScreenMock.mockImplementation((props: { store: ReturnType<typeof storeValue> }) => (
      <div data-testid="main-screen">
        {props.store.state.groups.map((g) => g.name).join(',')}
      </div>
    ));
  });

  it('shows the loading screen while Firebase checks an existing session', () => {
    useAuthMock.mockReturnValue(authValue({ loading: true }));
    render(<App />);
    expect(screen.getByText('Checking your session…')).toBeTruthy();
    expect(screen.queryByTestId('login-page')).toBeNull();
    expect(screen.queryByTestId('main-screen')).toBeNull();
    expect(useHissaStoreMock).not.toHaveBeenCalled();
  });

  it('shows the Login Page when signed out and never opens the main screen', () => {
    useAuthMock.mockReturnValue(authValue({ loading: false, user: null }));
    render(<App />);
    expect(screen.getByTestId('login-page')).toBeTruthy();
    expect(screen.queryByTestId('main-screen')).toBeNull();
  });

  it('navigates straight to the Main Screen after authentication and back to Login Page on sign out', () => {
    let currentAuth = authValue({ user: { uid: 'uid-A' } });
    useAuthMock.mockImplementation(() => currentAuth);
    useHissaStoreMock.mockImplementation(() => storeValue('g-a'));

    const view = render(<App />);
    expect(screen.getByTestId('main-screen').textContent).toContain('g-a');
    expect(screen.queryByTestId('login-page')).toBeNull();
    expect(useHissaStoreMock).toHaveBeenCalledWith('uid-A');

    act(() => {
      currentAuth = authValue({ user: null });
      view.rerender(<App />);
    });
    expect(screen.getByTestId('login-page')).toBeTruthy();
    expect(screen.queryByTestId('main-screen')).toBeNull();
  });

  it('remounts the store with only the new account data when switching Firebase accounts', () => {
    let currentAuth = authValue({ user: { uid: 'uid-A' } });
    useAuthMock.mockImplementation(() => currentAuth);
    useHissaStoreMock.mockImplementation((uid: string | null) =>
      storeValue(uid === 'uid-A' ? 'g-a' : uid === 'uid-B' ? 'g-b' : null),
    );

    const view = render(<App />);
    expect(screen.getByTestId('main-screen').textContent).toBe('g-a');

    act(() => {
      currentAuth = authValue({ user: { uid: 'uid-B' } });
      view.rerender(<App />);
    });
    expect(screen.getByTestId('main-screen').textContent).toBe('g-b');
    expect(screen.queryByText('g-a')).toBeNull();
    expect(useHissaStoreMock).toHaveBeenLastCalledWith('uid-B');
  });
});
