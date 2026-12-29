// @vitest-environment jsdom
import { render } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { createEmptyState } from '../domain';

const authModalProps = vi.fn();
vi.mock('../components/AuthModal', () => ({
  AuthModal: (props: unknown) => {
    authModalProps(props);
    return null;
  },
}));

import { TripScreen } from './TripScreen';

describe('TripScreen account/sync modal', () => {
  it('does not automatically open the Admin Account & Sync popup after login or app startup', () => {
    authModalProps.mockClear();
    render(
      <TripScreen
        theme="light"
        onToggleTheme={vi.fn()}
        auth={{
          user: { uid: 'uid-A', displayName: 'Admin' },
          isConfigured: true,
          signOut: vi.fn(),
        } as never}
        store={{
          state: createEmptyState(),
          syncStatus: 'synced',
          syncError: null,
        } as never}
      />,
    );

    expect(authModalProps).toHaveBeenCalled();
    expect(authModalProps.mock.calls.every(([props]) => props.isOpen === false)).toBe(true);
  });
});
