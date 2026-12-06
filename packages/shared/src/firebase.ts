import { initializeApp, getApps, type FirebaseApp } from 'firebase/app';
import {
  browserLocalPersistence,
  browserPopupRedirectResolver,
  createUserWithEmailAndPassword,
  deleteUser,
  getAuth,
  getRedirectResult,
  GoogleAuthProvider,
  indexedDBLocalPersistence,
  initializeAuth,
  onAuthStateChanged,
  sendEmailVerification,
  setPersistence,
  signInWithCredential,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  updateProfile,
  type Auth,
  type User,
} from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  getFirestore,
  limit,
  orderBy,
  query,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Firestore,
} from 'firebase/firestore';
import type { TranslateFn, TranslationKey } from './i18n';
import type { UserProfile } from './types';

const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env ?? {};

export const firebaseConfig = {
  apiKey: env.VITE_FIREBASE_API_KEY || 'AIzaSyAjK2y49ia3YnDY3L1bMhwasAQGRikvAHA',
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN || 'studysync-al-2026.firebaseapp.com',
  projectId: env.VITE_FIREBASE_PROJECT_ID || 'studysync-al-2026',
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET || 'studysync-al-2026.firebasestorage.app',
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID || '99176264496',
  appId: env.VITE_FIREBASE_APP_ID || '1:99176264496:web:20c25ff038aa1055a98ef5',
};

let appInstance: FirebaseApp | null = null;
let authInstance: Auth | null = null;
let dbInstance: Firestore | null = null;

export function getFirebaseApp(): FirebaseApp {
  if (!appInstance) {
    appInstance = getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig);
  }
  return appInstance;
}

export function getFirebaseAuth(): Auth {
  if (!authInstance) {
    const app = getFirebaseApp();
    try {
      authInstance = initializeAuth(app, {
        persistence: [indexedDBLocalPersistence, browserLocalPersistence],
        popupRedirectResolver: browserPopupRedirectResolver,
      });
    } catch {
      authInstance = getAuth(app);
      void setPersistence(authInstance, browserLocalPersistence).catch(() => {});
    }
  }
  return authInstance;
}

export function getFirebaseDb(): Firestore {
  if (!dbInstance) {
    dbInstance = getFirestore(getFirebaseApp());
  }
  return dbInstance;
}

export const googleProvider = new GoogleAuthProvider();

export const googleSwitchAccountProvider = new GoogleAuthProvider();
googleSwitchAccountProvider.setCustomParameters({ prompt: 'select_account' });

export interface EnsureUserProfileResult {
  ok: boolean;
  permissionDenied?: boolean;
  error?: unknown;
}

export interface MappedFirebaseError {
  code: string;
  message: string;
  isPermissionDenied: boolean;
  isAuthConfigIssue: boolean;
}

function extractFirebaseErrorCode(err: unknown): string {
  if (err && typeof err === 'object') {
    const rawCode = (err as { code?: unknown }).code;
    if (typeof rawCode === 'string' && rawCode.trim().length > 0) {
      return rawCode.trim().toLowerCase();
    }
    const rawMsg = (err as { message?: unknown }).message;
    if (typeof rawMsg === 'string') {
      const codeMatch = rawMsg.match(/\((auth\/[a-z0-9-]+|permission-denied|firestore\/permission-denied)\)/i);
      if (codeMatch?.[1]) return codeMatch[1].toLowerCase();
      if (/insufficient permissions|permission[-_ ]denied/i.test(rawMsg)) {
        return 'permission-denied';
      }
    }
  }
  if (typeof err === 'string') {
    const codeMatch = err.match(/\((auth\/[a-z0-9-]+|permission-denied|firestore\/permission-denied)\)/i);
    if (codeMatch?.[1]) return codeMatch[1].toLowerCase();
    if (/insufficient permissions|permission[-_ ]denied/i.test(err)) {
      return 'permission-denied';
    }
  }
  return 'unknown';
}

function translateWithFallback(
  t: TranslateFn | undefined,
  key: TranslationKey,
  fallback: string,
): string {
  if (!t) return fallback;
  try {
    const val = t(key);
    if (typeof val === 'string' && val.trim().length > 0 && val !== key) {
      return val;
    }
  } catch {
    // ignore missing translation key
  }
  return fallback;
}

export async function ensureUserProfile(
  db: Firestore,
  user: User,
  extra?: Partial<UserProfile>,
): Promise<EnsureUserProfileResult> {
  const now = new Date().toISOString();
  const ref = doc(db, 'users', user.uid);

  let existingData: Record<string, unknown> | null = null;
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      existingData = snap.data() as Record<string, unknown>;
    }
  } catch (readErr) {
    const readCode = extractFirebaseErrorCode(readErr);
    if (readCode === 'permission-denied' || readCode === 'firestore/permission-denied') {
      return { ok: false, permissionDenied: true, error: readErr };
    }
  }

  const payload: Record<string, unknown> = {
    uid: user.uid,
    email: user.email ?? null,
    emailVerified: Boolean(user.emailVerified),
    updatedAt: now,
  };

  if (!existingData) {
    payload.displayName = user.displayName || user.email?.split('@')[0] || 'Member';
    payload.photoURL = user.photoURL ?? null;
    payload.plan = 'free';
    payload.sessionVersion = 1;
    payload.createdAt = now;
  } else {
    if (!existingData.displayName) {
      payload.displayName = user.displayName || user.email?.split('@')[0] || 'Member';
    }
    if (existingData.photoURL === undefined && user.photoURL) {
      payload.photoURL = user.photoURL;
    }
    if (!existingData.createdAt) {
      payload.createdAt = now;
    }
  }

  if (extra) {
    for (const [key, value] of Object.entries(extra)) {
      if (value !== undefined) {
        payload[key] = value;
      }
    }
  }

  try {
    await setDoc(ref, payload, { merge: true });
    return { ok: true };
  } catch (err) {
    const code = extractFirebaseErrorCode(err);
    const permissionDenied =
      code === 'permission-denied' || code === 'firestore/permission-denied';
    return { ok: false, permissionDenied, error: err };
  }
}

export function mapFirebaseError(
  err: unknown,
  t?: TranslateFn,
): MappedFirebaseError {
  const code = extractFirebaseErrorCode(err);

  switch (code) {
    case 'auth/operation-not-allowed':
      return {
        code,
        message: translateWithFallback(
          t,
          'errAuthDisabled',
          'This sign-in method is not enabled yet. Please try another option or contact support.',
        ),
        isPermissionDenied: false,
        isAuthConfigIssue: true,
      };
    case 'auth/unauthorized-domain':
      return {
        code,
        message: translateWithFallback(
          t,
          'errAuthDomain',
          'Sign-in is not allowed from this web address yet. Please try again from the official PARRY site.',
        ),
        isPermissionDenied: false,
        isAuthConfigIssue: true,
      };
    case 'auth/popup-blocked':
      return {
        code,
        message: translateWithFallback(
          t,
          'errPopupBlocked',
          'Your browser blocked the sign-in window. Allow pop-ups for this site and try again.',
        ),
        isPermissionDenied: false,
        isAuthConfigIssue: false,
      };
    case 'auth/popup-closed-by-user':
      return {
        code,
        message: translateWithFallback(
          t,
          'errPopupClosed',
          'The sign-in window closed before finishing. Try again whenever you are ready.',
        ),
        isPermissionDenied: false,
        isAuthConfigIssue: false,
      };
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return {
        code,
        message: translateWithFallback(
          t,
          'errInvalidCredentials',
          'That email or password did not match our records. Please double-check and try again.',
        ),
        isPermissionDenied: false,
        isAuthConfigIssue: false,
      };
    case 'auth/email-already-in-use':
      return {
        code,
        message: translateWithFallback(
          t,
          'errEmailInUse',
          'An account with this email already exists. Try signing in instead.',
        ),
        isPermissionDenied: false,
        isAuthConfigIssue: false,
      };
    case 'auth/weak-password':
      return {
        code,
        message: translateWithFallback(
          t,
          'errWeakPassword',
          'Please choose a stronger password with at least 6 characters.',
        ),
        isPermissionDenied: false,
        isAuthConfigIssue: false,
      };
    case 'auth/network-request-failed':
      return {
        code,
        message: translateWithFallback(
          t,
          'errNetwork',
          'We could not connect right now. Check your internet connection and try again.',
        ),
        isPermissionDenied: false,
        isAuthConfigIssue: false,
      };
    case 'permission-denied':
    case 'firestore/permission-denied':
      return {
        code: 'permission-denied',
        message: translateWithFallback(
          t,
          'errPermissionDenied',
          'We could not save this to your cloud account right now. Your progress stays safely on this device.',
        ),
        isPermissionDenied: true,
        isAuthConfigIssue: false,
      };
    default:
      return {
        code,
        message: translateWithFallback(
          t,
          'errGeneric',
          'Something did not go as expected. Please try again in a moment.',
        ),
        isPermissionDenied: false,
        isAuthConfigIssue: false,
      };
  }
}

export async function isFounderUser(uid: string): Promise<boolean> {
  try {
    const snap = await getDoc(doc(getFirebaseDb(), 'admins', uid));
    return snap.exists() && snap.data()?.role === 'FOUNDER';
  } catch {
    return false;
  }
}

export {
  GoogleAuthProvider,
  browserLocalPersistence,
  getRedirectResult,
  indexedDBLocalPersistence,
  setPersistence,
  signInWithCredential,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  deleteUser,
  sendEmailVerification,
  updateProfile,
  onAuthStateChanged,
  doc,
  getDoc,
  setDoc,
  deleteDoc,
  collection,
  getDocs,
  addDoc,
  updateDoc,
  query,
  where,
  orderBy,
  limit,
  writeBatch,
  type Auth,
  type Firestore,
  type User,
};
