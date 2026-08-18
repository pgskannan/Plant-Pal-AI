import { createContext, useContext, useEffect, useState, ReactNode } from "react";
import {
  User,
  onAuthStateChanged,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  signOut as firebaseSignOut,
  RecaptchaVerifier,
  signInWithPhoneNumber,
  ConfirmationResult
} from "firebase/auth";
import { doc, onSnapshot, setDoc, serverTimestamp } from "firebase/firestore";
import { auth, db, googleProvider, facebookProvider, appleProvider } from "@/lib/firebase";
import type { UserProfile } from "@/types/models";

interface AuthContextValue {
  user: User | null;
  profile: UserProfile | null;
  loading: boolean;
  signInWithGoogle: () => Promise<void>;
  signInWithFacebook: () => Promise<void>;
  signInWithApple: () => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  signUpWithEmail: (email: string, password: string) => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  startPhoneSignIn: (phoneNumber: string, containerId: string) => Promise<ConfirmationResult>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setLoading(false);
    });
    return unsub;
  }, []);

  useEffect(() => {
    if (!user) {
      setProfile(null);
      return;
    }
    // FR-AUTH-7: create the profile doc on first sign-in, client-side. (An earlier
    // version did this via a Cloud Function auth trigger, but those need either a
    // GCIP project upgrade (v2 blocking triggers) or hit gen1/gen2 mixing errors
    // deploying alongside our other v2 functions — see firestore.rules for details.)
    // `{ merge: true }` on a first write is effectively `create`; on every later
    // sign-in the doc already exists so this is a no-op beyond the snapshot read.
    const ref = doc(db, "users", user.uid);
    const unsub = onSnapshot(ref, (snap) => {
      if (snap.exists()) {
        setProfile(snap.data() as UserProfile);
        return;
      }
      const providers = user.providerData.map((p) => p.providerId);
      setDoc(
        ref,
        {
          uid: user.uid,
          displayName: user.displayName ?? null,
          email: user.email ?? null,
          photoUrl: user.photoURL ?? null,
          linkedProviders: providers,
          location: null,
          notificationPrefs: { careReminders: true, communityActivity: true },
          fcmTokens: [],
          createdAt: serverTimestamp()
        },
        { merge: true }
      ).catch((err) => {
        // eslint-disable-next-line no-console
        console.error("Failed to create user profile doc:", err);
      });
      // Don't setProfile here — the onSnapshot listener above will fire again once
      // the write lands, with the real server-generated createdAt timestamp.
    });
    return unsub;
  }, [user]);

  const value: AuthContextValue = {
    user,
    profile,
    loading,
    signInWithGoogle: async () => {
      await signInWithPopup(auth, googleProvider);
    },
    signInWithFacebook: async () => {
      await signInWithPopup(auth, facebookProvider);
    },
    signInWithApple: async () => {
      await signInWithPopup(auth, appleProvider);
    },
    signInWithEmail: async (email, password) => {
      await signInWithEmailAndPassword(auth, email, password);
    },
    signUpWithEmail: async (email, password) => {
      const cred = await createUserWithEmailAndPassword(auth, email, password);
      await sendEmailVerification(cred.user);
    },
    resetPassword: async (email) => {
      await sendPasswordResetEmail(auth, email);
    },
    startPhoneSignIn: async (phoneNumber, containerId) => {
      const verifier = new RecaptchaVerifier(auth, containerId, { size: "invisible" });
      return signInWithPhoneNumber(auth, phoneNumber, verifier);
    },
    signOut: async () => {
      await firebaseSignOut(auth);
    }
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within an AuthProvider");
  return ctx;
}
