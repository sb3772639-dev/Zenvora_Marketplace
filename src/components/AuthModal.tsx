import React, { useState } from 'react';
import { CheckCircle2, Mail, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { FIREBASE_PROJECT_ID } from '../lib/firebase';
import { KineticText } from './KineticText';
import { ZenvoraLogo } from './ZenvoraLogo';

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
}

export function AuthModal({ open, onClose }: AuthModalProps) {
  const {
    firebaseUser,
    authError,
    clearAuthError,
    signInWithGoogle,
    signUpWithEmail,
    signInWithEmail,
    sendPasswordReset,
    resendVerification,
  } = useAuth();

  const [mode, setMode] = useState<'login' | 'signup' | 'reset'>('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  if (!open) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setInfoMsg(null);
    clearAuthError();
    try {
      if (mode === 'login') {
        await signInWithEmail(email, password);
        onClose();
      } else if (mode === 'signup') {
        if (fullName.trim().length < 2) throw new Error('Please enter your full name.');
        await signUpWithEmail(fullName, email, password);
        setInfoMsg('Account created! Please check your inbox and verify your email address before ordering.');
      } else {
        await sendPasswordReset(email);
        setInfoMsg('Password reset link sent to your email address.');
      }
    } catch {
      // authError is set inside AuthContext
    } finally {
      setBusy(false);
    }
  }

  async function handleGoogle() {
    setBusy(true);
    clearAuthError();
    try {
      await signInWithGoogle();
      onClose();
    } catch {
      // handled by context
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-[#1E291F]/50 flex items-center justify-center p-4">
      <div className="bg-[#FFFDF7] border border-[#E6D9B8] rounded-2xl max-w-md w-full p-6 shadow-xl relative">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close sign-in dialog"
          className="absolute top-4 right-4 w-9 h-9 rounded-lg flex items-center justify-center text-[#475648] hover:bg-[#FFF8E6]"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="mb-5">
          <div className="mb-3">
            <ZenvoraLogo variant="light" size="sm" />
          </div>
          <KineticText
            as="h2"
            text={
              mode === 'login'
                ? 'Sign in to Zenvora'
                : mode === 'signup'
                ? 'Create your Zenvora account'
                : 'Reset your password'
            }
            italicWords={['Zenvora', 'account', 'password']}
            staggerMs={45}
            replayKey={`${open}-${mode}`}
            triggerOnView={false}
            className="text-xl font-bold text-[#1E291F]"
          />
          {mode === 'signup' && (
            <p className="text-xs text-[#667567] mt-1">
              Shop nationwide or open your own seller store (10% platform commission per sale).
            </p>
          )}
        </div>

        {firebaseUser && !firebaseUser.emailVerified && (
          <div className="mb-4 p-3.5 rounded-xl bg-[#FFF8E6] border border-[#D6C79E] text-xs text-[#1E291F] space-y-2">
            <div className="font-semibold flex items-center gap-1.5 text-[#4D694E]">
              <Mail className="w-4 h-4" />
              Email verification required
            </div>
            <p>
              Please verify <strong>{firebaseUser.email}</strong> via the link sent to your inbox, then reload.
            </p>
            <button
              type="button"
              onClick={() => void resendVerification().then(() => setInfoMsg('Verification email resent.'))}
              className="font-semibold underline text-[#4D694E]"
            >
              Resend verification email
            </button>
          </div>
        )}

        <button
          type="button"
          disabled={busy}
          onClick={() => void handleGoogle()}
          className="w-full py-2.5 px-4 rounded-xl border border-[#D6C79E] bg-[#FFF8E6] text-sm font-semibold text-[#1E291F] hover:bg-[#EFE4C6]/60 transition-colors flex items-center justify-center gap-2.5 mb-4"
        >
          <span className="w-5 h-5 rounded-full bg-[#4D694E] text-[#FFF3D5] text-xs font-bold flex items-center justify-center">
            G
          </span>
          Continue with Google
        </button>

        <div className="relative flex items-center justify-center my-4">
          <div className="border-t border-[#E6D9B8] w-full" />
          <span className="bg-[#FFFDF7] px-3 text-xs text-[#667567] shrink-0">or with email</span>
          <div className="border-t border-[#E6D9B8] w-full" />
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {mode === 'signup' && (
            <div>
              <label className="block text-xs font-semibold text-[#354436] mb-1">Full Name</label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Ayesha Khan"
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#D6C79E] bg-[#FFFDF7] text-sm focus:outline-none focus:border-[#4D694E]"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-[#354436] mb-1">Email Address</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@example.com"
              className="w-full px-3.5 py-2.5 rounded-lg border border-[#D6C79E] bg-[#FFFDF7] text-sm focus:outline-none focus:border-[#4D694E]"
            />
          </div>

          {mode !== 'reset' && (
            <div>
              <label className="block text-xs font-semibold text-[#354436] mb-1">Password</label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 6 characters"
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#D6C79E] bg-[#FFFDF7] text-sm focus:outline-none focus:border-[#4D694E]"
              />
            </div>
          )}

          {authError && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
              {authError}
              {authError.includes('Firebase Console') && (
                <div className="mt-1.5 text-[11px] text-red-800">
                  Firebase Console path: Project <code>{FIREBASE_PROJECT_ID}</code> → Authentication → Sign-in method → Enable Email/Password.
                </div>
              )}
            </div>
          )}

          {infoMsg && (
            <div className="p-3 rounded-lg bg-[#EEF3EE] border border-[#C5D5C6] text-xs text-[#2B3D2C] flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{infoMsg}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={busy}
            className="w-full py-2.5 px-4 rounded-xl bg-[#4D694E] text-[#FFF3D5] text-sm font-semibold hover:bg-[#3B523C] disabled:opacity-60 transition-colors"
          >
            {busy
              ? 'Please wait...'
              : mode === 'login'
              ? 'Sign In'
              : mode === 'signup'
              ? 'Create Account'
              : 'Send Reset Email'}
          </button>
        </form>

        <div className="mt-4 flex items-center justify-between text-xs text-[#475648]">
          {mode === 'login' ? (
            <>
              <button type="button" onClick={() => setMode('signup')} className="hover:text-[#4D694E] font-medium">
                New to Zenvora? Sign up
              </button>
              <button type="button" onClick={() => setMode('reset')} className="hover:text-[#4D694E]">
                Forgot password?
              </button>
            </>
          ) : (
            <button type="button" onClick={() => setMode('login')} className="hover:text-[#4D694E] font-medium">
              Back to Sign In
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
