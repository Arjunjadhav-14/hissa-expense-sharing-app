// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { SideDrawer } from './SideDrawer';

describe('SideDrawer actions', () => {
  it('has no Account & Sync or Sign Out link, separates Delete All Data from Appearance, and keeps Logout last', () => {
    const onLogout = vi.fn();
    const onDeleteAllData = vi.fn();
    const onBackupRestore = vi.fn();
    const onClose = vi.fn();
    render(
      <SideDrawer
        isOpen
        groups={[]}
        activeGroupId={null}
        theme="light"
        onClose={onClose}
        onSelectGroup={vi.fn()}
        onToggleTheme={vi.fn()}
        onLogout={onLogout}
        onNewContri={vi.fn()}
        onEditGroup={vi.fn()}
        onDeleteGroup={vi.fn()}
        onBackupRestore={onBackupRestore}
        onDeleteAllData={onDeleteAllData}
      />,
    );

    expect(screen.queryByText('Account & Sync')).toBeNull();
    expect(screen.queryByText('Sign Out')).toBeNull();

    const footer = screen.getByRole('dialog', { name: 'Navigation menu' }).querySelector('footer')!;
    const children = Array.from(footer.children);
    const backup = screen.getByText('Backup & Restore');
    const deleteAll = screen.getByText('Delete All Data');
    const appearance = screen.getByText('APPEARANCE');
    const themeButton = screen.getByText('Switch to Dark Mode');
    const logout = screen.getByText('Logout');

    expect(children.indexOf(backup)).toBeLessThan(children.indexOf(deleteAll));
    expect(children.indexOf(deleteAll)).toBeLessThan(children.indexOf(appearance));
    expect(children.indexOf(logout)).toBe(children.length - 1);
    expect(appearance.nextElementSibling).toBe(themeButton);

    fireEvent.click(backup);
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onBackupRestore).toHaveBeenCalledTimes(1);

    fireEvent.click(deleteAll);
    expect(onClose).toHaveBeenCalledTimes(2);
    expect(onDeleteAllData).toHaveBeenCalledTimes(1);

    fireEvent.click(logout);
    expect(onClose).toHaveBeenCalledTimes(3);
    expect(onLogout).toHaveBeenCalledTimes(1);
  });
});
