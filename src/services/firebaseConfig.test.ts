import { afterEach, describe, expect, it, vi } from 'vitest';

describe('firebaseConfig', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it('reports configured and initializes reusable App, Auth, and Firestore instances when env vars are set', async () => {
    vi.stubEnv('VITE_FIREBASE_API_KEY', 'test-api-key');
    vi.stubEnv('VITE_FIREBASE_AUTH_DOMAIN', 'test-project.firebaseapp.com');
    vi.stubEnv('VITE_FIREBASE_DATABASE_URL', 'https://test-project-default-rtdb.firebaseio.com');
    vi.stubEnv('VITE_FIREBASE_PROJECT_ID', 'test-project');
    vi.stubEnv('VITE_FIREBASE_STORAGE_BUCKET', 'test-project.firebasestorage.app');
    vi.stubEnv('VITE_FIREBASE_MESSAGING_SENDER_ID', '1234567890');
    vi.stubEnv('VITE_FIREBASE_APP_ID', '1:1234567890:web:abcdef123456');

    const { getFirebaseApp, getFirebaseAuth, getFirebaseDb, isFirebaseConfigured } = await import(
      './firebaseConfig'
    );

    expect(isFirebaseConfigured()).toBe(true);

    const app1 = getFirebaseApp();
    const app2 = getFirebaseApp();
    expect(app1).toBe(app2);
    expect(app1.options.projectId).toBe('test-project');
    expect(app1.options.databaseURL).toBe('https://test-project-default-rtdb.firebaseio.com');

    const auth1 = getFirebaseAuth();
    const auth2 = getFirebaseAuth();
    expect(auth1).toBe(auth2);

    const db1 = getFirebaseDb();
    const db2 = getFirebaseDb();
    expect(db1).toBe(db2);
  });

  it('reports unconfigured when required env vars are missing', async () => {
    vi.stubEnv('VITE_FIREBASE_API_KEY', '');
    vi.stubEnv('VITE_FIREBASE_AUTH_DOMAIN', '');
    vi.stubEnv('VITE_FIREBASE_PROJECT_ID', '');
    vi.stubEnv('VITE_FIREBASE_APP_ID', '');

    const { getFirebaseApp, isFirebaseConfigured } = await import('./firebaseConfig');

    expect(isFirebaseConfigured()).toBe(false);
    expect(() => getFirebaseApp()).toThrow(/Firebase is not configured/i);
  });
});
