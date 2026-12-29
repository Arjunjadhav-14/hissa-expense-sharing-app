import { useState, type FormEvent } from 'react';
import { HissaLogo } from '../components/HissaLogo';
import type { useAuth } from '../hooks/useAuth';
import type { ThemeMode } from '../hooks/useTheme';
import styles from './LoginScreen.module.css';

const RECAPTCHA_CONTAINER_ID = 'hissa-login-recaptcha';

interface LoginScreenProps {
  auth: ReturnType<typeof useAuth>;
  theme: ThemeMode;
  onToggleTheme: () => void;
}

function GoogleMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.48h4.84a4.14 4.14 0 0 1-1.8 2.72v2.26h2.91c1.7-1.57 2.69-3.88 2.69-6.62z"
      />
      <path
        fill="#34A853"
        d="M9 18c2.43 0 4.47-.8 5.96-2.18l-2.91-2.26c-.81.54-1.84.86-3.05.86-2.35 0-4.34-1.59-5.05-3.72H.95v2.33A9 9 0 0 0 9 18z"
      />
      <path
        fill="#FBBC05"
        d="M3.95 10.7a5.4 5.4 0 0 1 0-3.4V4.97H.95a9 9 0 0 0 0 8.06l3-2.33z"
      />
      <path
        fill="#EA4335"
        d="M9 3.58c1.32 0 2.5.45 3.44 1.35l2.58-2.58C13.46.89 11.43 0 9 0A9 9 0 0 0 .95 4.97l3 2.33C4.66 5.17 6.65 3.58 9 3.58z"
      />
    </svg>
  );
}

export function LoginScreen({ auth, theme, onToggleTheme }: LoginScreenProps) {
  const [phone, setPhone] = useState('+91');
  const [otp, setOtp] = useState('');

  const handleSendOtp = (event: FormEvent) => {
    event.preventDefault();
    auth.clearError();
    void auth.sendOtp(phone, RECAPTCHA_CONTAINER_ID);
  };

  const handleVerifyOtp = (event: FormEvent) => {
    event.preventDefault();
    auth.clearError();
    void auth.verifyOtp(otp);
  };

  const handleChangeNumber = () => {
    setOtp('');
    auth.resetRecaptcha();
  };

  return (
    <div className={styles.page}>
      <div className={styles.frame}>
        <header className={styles.header}>
          <HissaLogo />
          <button
            type="button"
            className={styles.iconButton}
            onClick={onToggleTheme}
            aria-label={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
          >
            {theme === 'light' ? '🌙' : '☀️'}
          </button>
        </header>

        <main className={styles.main}>
          <section className={styles.hero} aria-label="Welcome">
            <p className={styles.tagline}>APNA PAISA APNA HISAB</p>
            <h1 className={styles.heading}>Welcome to hissa</h1>
            <p className={styles.subtitle}>
              Sign in as the group admin to keep your shared expenses and settlements in sync.
            </p>
          </section>

          <section className={styles.card} aria-label="Admin sign in">
            {!auth.isConfigured ? (
              <div className={styles.notice}>
                <p className={styles.noticeTitle}>Firebase is not configured</p>
                <p className={styles.noticeText}>
                  Copy <code>.env.example</code> to <code>.env.local</code> with your Firebase Web
                  App keys to enable Google / Phone OTP sign-in and Cloud Firestore sync.
                </p>
              </div>
            ) : (
              <>
                <button
                  type="button"
                  className={styles.googleButton}
                  onClick={() => void auth.signInGoogle()}
                  disabled={auth.busy}
                >
                  <GoogleMark />
                  <span>{auth.busy && !auth.otpSent ? 'Signing in…' : 'Continue with Google'}</span>
                </button>

                <div className={styles.dividerRow}>
                  <span className={styles.dividerLine} />
                  <span className={styles.dividerText}>OR PHONE OTP</span>
                  <span className={styles.dividerLine} />
                </div>

                {!auth.otpSent ? (
                  <form className={styles.form} onSubmit={handleSendOtp}>
                    <label className={styles.field}>
                      <span className={styles.label}>PHONE NUMBER (E.164)</span>
                      <input
                        type="tel"
                        className={styles.input}
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="+919876543210"
                        autoComplete="tel"
                        required
                        disabled={auth.busy}
                      />
                    </label>
                    <button
                      type="submit"
                      className={styles.primaryButton}
                      disabled={auth.busy}
                    >
                      {auth.busy ? 'Sending OTP…' : 'Send OTP'}
                    </button>
                  </form>
                ) : (
                  <form className={styles.form} onSubmit={handleVerifyOtp}>
                    <label className={styles.field}>
                      <span className={styles.label}>ENTER 6-DIGIT OTP</span>
                      <input
                        type="text"
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        maxLength={6}
                        className={styles.input}
                        value={otp}
                        onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                        placeholder="123456"
                        required
                        disabled={auth.busy}
                        autoFocus
                      />
                    </label>
                    <button
                      type="submit"
                      className={styles.primaryButton}
                      disabled={auth.busy}
                    >
                      {auth.busy ? 'Verifying…' : 'Verify & Sign In'}
                    </button>
                    <button
                      type="button"
                      className={styles.textLink}
                      onClick={handleChangeNumber}
                      disabled={auth.busy}
                    >
                      Change phone number
                    </button>
                  </form>
                )}

                {auth.error && <p className={styles.error}>{auth.error}</p>}
                <div id={RECAPTCHA_CONTAINER_ID} />
              </>
            )}
          </section>

          <div className={styles.singleAdminNote}>
            <span className={styles.noteIcon} aria-hidden="true">
              👥
            </span>
            <p className={styles.noteText}>
              Friends and members don&apos;t need an account. Just add them by name to a group.
            </p>
          </div>
        </main>

        <footer className={styles.footer}>Single Admin Model &bull; hissa</footer>
      </div>
    </div>
  );
}
