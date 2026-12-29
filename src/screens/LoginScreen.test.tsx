// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { LoginScreen } from './LoginScreen';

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

describe('LoginScreen', () => {
  it('offers Google and Phone OTP sign-in and never signs out on a popup error', () => {
    const auth = authValue({
      error: 'Google sign-in is already in progress. Please wait for the popup to finish.',
    });
    render(<LoginScreen auth={auth as never} theme="light" onToggleTheme={vi.fn()} />);

    expect(screen.getByText('Continue with Google')).toBeTruthy();
    expect(screen.getByText('APNA PAISA APNA HISAB')).toBeTruthy();
    expect(screen.getByText(/Friends and members don't need an account/i)).toBeTruthy();
    expect(screen.getByText(/already in progress/i)).toBeTruthy();

    fireEvent.click(screen.getByText('Continue with Google'));
    expect(auth.signInGoogle).toHaveBeenCalledTimes(1);
    expect(auth.signOut).not.toHaveBeenCalled();

    const phoneInput = screen.getByPlaceholderText('+919876543210');
    fireEvent.change(phoneInput, { target: { value: '+919876543210' } });
    fireEvent.click(screen.getByText('Send OTP'));
    expect(auth.sendOtp).toHaveBeenCalledWith('+919876543210', 'hissa-login-recaptcha');
  });

  it('shows the OTP verification UI after an OTP is sent', () => {
    const auth = authValue({ otpSent: true });
    render(<LoginScreen auth={auth as never} theme="light" onToggleTheme={vi.fn()} />);

    expect(screen.getByText('ENTER 6-DIGIT OTP')).toBeTruthy();
    const otpInput = screen.getByPlaceholderText('123456');
    fireEvent.change(otpInput, { target: { value: '12ab34' } });
    expect((otpInput as HTMLInputElement).value).toBe('1234');
    fireEvent.click(screen.getByText('Verify & Sign In'));
    expect(auth.verifyOtp).toHaveBeenCalledWith('1234');

    fireEvent.click(screen.getByText('Change phone number'));
    expect(auth.resetRecaptcha).toHaveBeenCalledTimes(1);
  });
});
