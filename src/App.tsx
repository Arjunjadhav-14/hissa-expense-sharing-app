import { HissaLogo } from './components/HissaLogo';
import { useAuth } from './hooks/useAuth';
import { useHissaStore } from './hooks/useHissaStore';
import { useTheme, type ThemeMode } from './hooks/useTheme';
import { LoginScreen } from './screens/LoginScreen';
import { TripScreen } from './screens/TripScreen';
import styles from './App.module.css';

interface AdminAppProps {
  adminUid: string;
  theme: ThemeMode;
  onToggleTheme: () => void;
  auth: ReturnType<typeof useAuth>;
}

function AdminApp({ adminUid, theme, onToggleTheme, auth }: AdminAppProps) {
  // Mounted with `key={adminUid}` so each sign-in / account switch starts from
  // a clean in-memory store loaded exclusively from that UID's namespace.
  const store = useHissaStore(adminUid);
  return <TripScreen theme={theme} onToggleTheme={onToggleTheme} auth={auth} store={store} />;
}

export function App() {
  const { theme, toggleTheme } = useTheme();
  const auth = useAuth();

  if (auth.loading) {
    return (
      <div className={styles.loadingShell} role="status" aria-live="polite">
        <HissaLogo />
        <div className={styles.spinner} aria-hidden="true" />
        <p className={styles.status}>Checking your session…</p>
      </div>
    );
  }

  if (!auth.user) {
    return <LoginScreen auth={auth} theme={theme} onToggleTheme={toggleTheme} />;
  }

  return (
    <AdminApp
      key={auth.user.uid}
      adminUid={auth.user.uid}
      theme={theme}
      onToggleTheme={toggleTheme}
      auth={auth}
    />
  );
}
