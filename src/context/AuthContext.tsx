import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  auth,
  BOOTSTRAP_ADMIN_EMAIL,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';
import type {
  AppNotification,
  CustomerProfile,
  SellerApplication,
  UserAccount,
  UserRole,
} from '../types/marketplace';

interface AuthContextValue {
  firebaseUser: User | null;
  userAccount: UserAccount | null;
  customerProfile: CustomerProfile | null;
  sellerApplication: SellerApplication | null;
  notifications: AppNotification[];
  isAdmin: boolean;
  isApprovedSeller: boolean;
  authReady: boolean;
  authError: string | null;
  clearAuthError: () => void;
  signInWithGoogle: () => Promise<void>;
  signUpWithEmail: (fullName: string, email: string, password: string) => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  sendPasswordReset: (email: string) => Promise<void>;
  resendVerification: () => Promise<void>;
  logout: () => Promise<void>;
  updateCustomerProfile: (updates: Partial<CustomerProfile>) => Promise<void>;
  markNotificationRead: (notificationId: string) => Promise<void>;
  getIdToken: () => Promise<string | null>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [userAccount, setUserAccount] = useState<UserAccount | null>(null);
  const [customerProfile, setCustomerProfile] = useState<CustomerProfile | null>(null);
  const [sellerApplication, setSellerApplication] = useState<SellerApplication | null>(null);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [isAdminDoc, setIsAdminDoc] = useState(false);
  const [authReady, setAuthReady] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    let unsubUser: (() => void) | undefined;
    let unsubCustomer: (() => void) | undefined;
    let unsubSeller: (() => void) | undefined;
    let unsubAdmin: (() => void) | undefined;
    let unsubNotifications: (() => void) | undefined;

    const unsubAuth = onAuthStateChanged(auth, async (user) => {
      unsubUser?.();
      unsubCustomer?.();
      unsubSeller?.();
      unsubAdmin?.();
      unsubNotifications?.();

      setFirebaseUser(user);

      if (!user) {
        setUserAccount(null);
        setCustomerProfile(null);
        setSellerApplication(null);
        setNotifications([]);
        setIsAdminDoc(false);
        setAuthReady(true);
        return;
      }

      const isBootstrapAdmin =
        user.emailVerified && user.email?.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL.toLowerCase();

      if (user.emailVerified) {
        try {
          const userRef = doc(db, 'users', user.uid);
          const userSnap = await getDoc(userRef);
          const targetRole: UserRole = isBootstrapAdmin ? 'admin' : 'customer';

          if (!userSnap.exists()) {
            await setDoc(userRef, {
              uid: user.uid,
              displayName: (user.displayName || user.email?.split('@')[0] || 'Customer').slice(0, 100),
              role: targetRole,
              isActive: true,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          } else if (isBootstrapAdmin && userSnap.data()?.role !== 'admin') {
            await updateDoc(userRef, {
              role: 'admin',
              updatedAt: serverTimestamp(),
            });
          }

          if (isBootstrapAdmin) {
            const adminRef = doc(db, 'admins', user.uid);
            const adminSnap = await getDoc(adminRef);
            if (!adminSnap.exists()) {
              await setDoc(adminRef, {
                uid: user.uid,
                email: user.email || BOOTSTRAP_ADMIN_EMAIL,
                createdAt: serverTimestamp(),
              });
            }
          }

          const custRef = doc(db, 'customers', user.uid);
          const custSnap = await getDoc(custRef);
          if (!custSnap.exists()) {
            await setDoc(custRef, {
              uid: user.uid,
              fullName: (user.displayName || user.email?.split('@')[0] || 'Zenvora Shopper').slice(0, 100),
              email: user.email || '',
              savedAddresses: [],
              updatedAt: serverTimestamp(),
            });
          }
        } catch (error) {
          console.error('User provisioning sync error:', error);
        }
      }

      unsubUser = onSnapshot(
        doc(db, 'users', user.uid),
        (snap) => {
          setUserAccount(snap.exists() ? (snap.data() as UserAccount) : null);
        },
        (err) => {
          if (user.emailVerified) {
            handleFirestoreError(err, OperationType.GET, `users/${user.uid}`);
          }
        }
      );

      unsubCustomer = onSnapshot(
        doc(db, 'customers', user.uid),
        (snap) => {
          setCustomerProfile(snap.exists() ? (snap.data() as CustomerProfile) : null);
        },
        (err) => {
          if (user.emailVerified) {
            handleFirestoreError(err, OperationType.GET, `customers/${user.uid}`);
          }
        }
      );

      unsubSeller = onSnapshot(
        doc(db, 'sellers', user.uid),
        (snap) => {
          setSellerApplication(snap.exists() ? (snap.data() as SellerApplication) : null);
        },
        (err) => {
          if (user.emailVerified) {
            handleFirestoreError(err, OperationType.GET, `sellers/${user.uid}`);
          }
        }
      );

      unsubAdmin = onSnapshot(
        doc(db, 'admins', user.uid),
        (snap) => {
          setIsAdminDoc(snap.exists());
        },
        () => {
          setIsAdminDoc(false);
        }
      );

      unsubNotifications = onSnapshot(
        query(collection(db, 'notifications'), where('userId', '==', user.uid)),
        (snap) => {
          const list = snap.docs.map((d) => ({ id: d.id, ...d.data() } as AppNotification));
          setNotifications(list);
        },
        (err) => {
          if (user.emailVerified) {
            handleFirestoreError(err, OperationType.LIST, 'notifications');
          }
        }
      );

      setAuthReady(true);
    });

    return () => {
      unsubAuth();
      unsubUser?.();
      unsubCustomer?.();
      unsubSeller?.();
      unsubAdmin?.();
      unsubNotifications?.();
    };
  }, []);

  const isAdmin = Boolean(
    firebaseUser?.emailVerified &&
      (isAdminDoc ||
        userAccount?.role === 'admin' ||
        firebaseUser.email?.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL.toLowerCase())
  );

  const isApprovedSeller = Boolean(
    firebaseUser?.emailVerified && sellerApplication?.status === 'approved'
  );

  function mapAuthError(err: unknown): string {
    const code = (err as { code?: string })?.code || '';
    if (code === 'auth/operation-not-allowed' || code === 'auth/configuration-not-found') {
      return 'Email/Password sign-in is not yet enabled in Firebase Console -> Authentication -> Sign-in method. Please use Google Sign-In below or enable Email/Password in Firebase Console.';
    }
    if (code === 'auth/email-already-in-use') return 'An account with this email already exists.';
    if (code === 'auth/invalid-credential' || code === 'auth/wrong-password') return 'Invalid email or password.';
    if (code === 'auth/user-not-found') return 'No account found with this email address.';
    if (code === 'auth/weak-password') return 'Password must be at least 6 characters.';
    if (code === 'auth/popup-closed-by-user') return 'Sign-in popup was closed before completing.';
    return err instanceof Error ? err.message : 'Authentication request failed.';
  }

  async function signInWithGoogle() {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = mapAuthError(err);
      setAuthError(msg);
      throw new Error(msg);
    }
  }

  async function signUpWithEmail(fullName: string, email: string, password: string) {
    setAuthError(null);
    try {
      const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
      await updateProfile(cred.user, { displayName: fullName.trim().slice(0, 100) });
      await sendEmailVerification(cred.user);
    } catch (err) {
      const msg = mapAuthError(err);
      setAuthError(msg);
      throw new Error(msg);
    }
  }

  async function signInWithEmail(email: string, password: string) {
    setAuthError(null);
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
    } catch (err) {
      const msg = mapAuthError(err);
      setAuthError(msg);
      throw new Error(msg);
    }
  }

  async function sendPasswordReset(email: string) {
    setAuthError(null);
    try {
      await sendPasswordResetEmail(auth, email.trim());
    } catch (err) {
      const msg = mapAuthError(err);
      setAuthError(msg);
      throw new Error(msg);
    }
  }

  async function resendVerification() {
    if (!auth.currentUser) return;
    await sendEmailVerification(auth.currentUser);
  }

  async function logout() {
    await signOut(auth);
  }

  async function updateCustomerProfile(updates: Partial<CustomerProfile>) {
    if (!firebaseUser) throw new Error('Sign in required.');
    const path = `customers/${firebaseUser.uid}`;
    try {
      await setDoc(
        doc(db, 'customers', firebaseUser.uid),
        {
          uid: firebaseUser.uid,
          fullName: (updates.fullName ?? customerProfile?.fullName ?? firebaseUser.displayName ?? 'Customer').slice(0, 100),
          email: customerProfile?.email || firebaseUser.email || '',
          ...(updates.phone !== undefined ? { phone: updates.phone.slice(0, 24) } : customerProfile?.phone ? { phone: customerProfile.phone } : {}),
          ...(updates.city !== undefined ? { city: updates.city.slice(0, 64) } : customerProfile?.city ? { city: customerProfile.city } : {}),
          ...(updates.address !== undefined ? { address: updates.address.slice(0, 300) } : customerProfile?.address ? { address: customerProfile.address } : {}),
          ...(updates.postalCode !== undefined ? { postalCode: updates.postalCode.slice(0, 16) } : customerProfile?.postalCode ? { postalCode: customerProfile.postalCode } : {}),
          ...(updates.savedAddresses !== undefined ? { savedAddresses: updates.savedAddresses.slice(0, 10) } : customerProfile?.savedAddresses ? { savedAddresses: customerProfile.savedAddresses } : {}),
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  }

  async function markNotificationRead(notificationId: string) {
    const path = `notifications/${notificationId}`;
    try {
      await updateDoc(doc(db, 'notifications', notificationId), { isRead: true });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  }

  async function getIdToken() {
    if (!auth.currentUser) return null;
    return auth.currentUser.getIdToken();
  }

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        userAccount,
        customerProfile,
        sellerApplication,
        notifications,
        isAdmin,
        isApprovedSeller,
        authReady,
        authError,
        clearAuthError: () => setAuthError(null),
        signInWithGoogle,
        signUpWithEmail,
        signInWithEmail,
        sendPasswordReset,
        resendVerification,
        logout,
        updateCustomerProfile,
        markNotificationRead,
        getIdToken,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
