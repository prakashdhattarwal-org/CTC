import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  onAuthStateChanged,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';
import { auth, db, googleProvider } from '@/src/firebase/firebaseConfig';
import { handleFirestoreError, OperationType } from '@/src/firebase/errorHandler';
import {
  ensureBootstrapAdminProfile,
  recordUserLastLogin,
} from '@/src/services/userService';
import type { UserProfile } from '@/src/types';

interface AuthContextValue {
  firebaseUser: User | null;
  profile: UserProfile | null;
  loading: boolean;
  isAdmin: boolean;
  isActive: boolean;
  canEditEntries: boolean;
  needsVerification: boolean;
  missingProfile: boolean;
  signInEmail: (email: string, password: string) => Promise<void>;
  signInGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  resendVerificationEmail: () => Promise<void>;
  reloadAuthUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [missingProfile, setMissingProfile] = useState(false);

  useEffect(() => {
    let unsubProfile: (() => void) | null = null;

    const unsubAuth = onAuthStateChanged(auth, async (user) => {
      if (unsubProfile) {
        unsubProfile();
        unsubProfile = null;
      }

      setFirebaseUser(user);
      setProfile(null);
      setMissingProfile(false);

      if (!user) {
        setLoading(false);
        return;
      }

      if (!user.emailVerified) {
        setLoading(false);
        return;
      }

      try {
        await ensureBootstrapAdminProfile(user);
        await recordUserLastLogin(user.uid);
      } catch (err) {
        console.error('Bootstrap/login profile check error:', err);
      }

      unsubProfile = onSnapshot(
        doc(db, 'users', user.uid),
        (snap) => {
          if (snap.exists()) {
            setProfile(snap.data() as UserProfile);
            setMissingProfile(false);
          } else {
            setProfile(null);
            setMissingProfile(true);
          }
          setLoading(false);
        },
        (error) => {
          setLoading(false);
          handleFirestoreError(error, OperationType.GET, `users/${user.uid}`);
        }
      );
    });

    return () => {
      unsubAuth();
      if (unsubProfile) unsubProfile();
    };
  }, []);

  const signInEmail = useCallback(async (email: string, password: string) => {
    await signInWithEmailAndPassword(auth, email.trim(), password);
  }, []);

  const signInGoogle = useCallback(async () => {
    await signInWithPopup(auth, googleProvider);
  }, []);

  const logout = useCallback(async () => {
    await signOut(auth);
  }, []);

  const resendVerificationEmail = useCallback(async () => {
    if (auth.currentUser) {
      await sendEmailVerification(auth.currentUser);
    }
  }, []);

  const reloadAuthUser = useCallback(async () => {
    if (auth.currentUser) {
      await auth.currentUser.reload();
      const refreshed = auth.currentUser;
      setFirebaseUser(refreshed ? ({ ...refreshed } as User) : null);
      if (refreshed?.emailVerified) {
        window.location.reload();
      }
    }
  }, []);

  const isActive = Boolean(profile && profile.status === 'active');
  const isAdmin = Boolean(isActive && profile?.role === 'admin');
  const canEditEntries = Boolean(isAdmin || (isActive && profile?.canEditEntries));
  const needsVerification = Boolean(firebaseUser && !firebaseUser.emailVerified);

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        profile,
        loading,
        isAdmin,
        isActive,
        canEditEntries,
        needsVerification,
        missingProfile,
        signInEmail,
        signInGoogle,
        logout,
        resendVerificationEmail,
        reloadAuthUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
