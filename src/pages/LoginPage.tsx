import React, { useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { Eye, EyeOff, KeyRound, Lock, Mail, Truck } from 'lucide-react';
import { CtcLogo } from '@/src/components/CtcLogo';
import { useAuth } from '@/src/context/AuthContext';
import { triggerPasswordReset } from '@/src/services/userService';

export const LoginPage: React.FC = () => {
  const { firebaseUser, loading, signInEmail, signInGoogle } = useAuth();
  const location = useLocation();
  const from = (location.state as { from?: { pathname?: string } })?.from?.pathname || '/';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [infoMessage, setInfoMessage] = useState('');
  const [forgotMode, setForgotMode] = useState(false);
  const [imageFailed, setImageFailed] = useState(false);

  if (!loading && firebaseUser) {
    return <Navigate to={from} replace />;
  }

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfoMessage('');
    if (!email.trim() || !password) {
      setError('Please enter both email and password.');
      return;
    }

    setSubmitting(true);
    try {
      await signInEmail(email, password);
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code ?? '';
      if (code === 'auth/operation-not-allowed') {
        setError(
          'Email/Password sign-in is not yet enabled in Firebase Console (Authentication → Sign-in method). Enable it there or use Google Sign-In below.'
        );
      } else if (
        code === 'auth/invalid-credential' ||
        code === 'auth/wrong-password' ||
        code === 'auth/user-not-found'
      ) {
        setError('Invalid email address or password.');
      } else if (code === 'auth/too-many-requests') {
        setError('Too many failed attempts. Please wait a few minutes or reset your password.');
      } else if (code === 'auth/unauthorized-domain') {
        setError('This domain is not authorized in Firebase Authentication → Settings → Authorized domains.');
      } else if (code.includes('api-key-not-valid')) {
        setError('Firebase Web API key is invalid or misconfigured. Please check your environment configuration.');
      } else {
        setError(err instanceof Error ? err.message : 'Unable to sign in.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfoMessage('');
    if (!email.trim()) {
      setError('Enter your registered email address to receive a password reset link.');
      return;
    }

    setSubmitting(true);
    try {
      await triggerPasswordReset(email);
      setInfoMessage(`Password reset link sent to ${email.trim().toLowerCase()}.`);
      setForgotMode(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send password reset email.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setError('');
    setInfoMessage('');
    setSubmitting(true);
    try {
      await signInGoogle();
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code ?? '';
      if (code === 'auth/popup-blocked') {
        setError('Sign-in popup was blocked by your browser. Please allow popups for this site and try again.');
      } else if (code === 'auth/unauthorized-domain') {
        setError('This domain is not authorized in Firebase Authentication → Settings → Authorized domains.');
      } else if (code !== 'auth/popup-closed-by-user') {
        setError(err instanceof Error ? err.message : 'Google Sign-In failed.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-2 bg-white">
      {/* Left Hero Column */}
      <div className="relative hidden lg:flex flex-col justify-between bg-slate-900 text-white p-10 overflow-hidden">
        {!imageFailed ? (
          <img
            src="/src/assets/images/ctc_logistics_hero_1795709620079.jpg"
            alt="CTC Toll Plaza and Commercial Fleet Weighbridge"
            referrerPolicy="no-referrer"
            onError={() => setImageFailed(true)}
            className="absolute inset-0 w-full h-full object-cover opacity-35"
          />
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-slate-900 via-blue-950 to-slate-900 flex items-center justify-center opacity-40">
            <Truck className="w-48 h-48 text-blue-400" />
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-900/60 to-slate-900/40" />

        <div className="relative z-10">
          <CtcLogo darkBg />
        </div>

        <div className="relative z-10 max-w-lg space-y-4">
          <h1 className="font-display text-3xl font-bold tracking-tight text-white leading-snug">
            Centralized Weighbridge, Toll Plaza & Fleet Operations
          </h1>
          <p className="text-sm text-slate-300 leading-relaxed">
            Record weighments in KG or Ton, enforce global RST uniqueness across concurrent
            operators, and retrieve complete historical vehicle records in seconds.
          </p>
          <div className="grid grid-cols-3 gap-4 pt-4 border-t border-white/15 text-xs text-slate-300">
            <div>
              <div className="font-semibold text-white">Unique RST Lock</div>
              <div className="mt-0.5 text-slate-400">Atomic transaction safety</div>
            </div>
            <div>
              <div className="font-semibold text-white">Instant History</div>
              <div className="mt-0.5 text-slate-400">Indexed vehicle lookup</div>
            </div>
            <div>
              <div className="font-semibold text-white">Role Security</div>
              <div className="mt-0.5 text-slate-400">Admin & Operator RBAC</div>
            </div>
          </div>
        </div>
      </div>

      {/* Right Sign-In Column */}
      <div className="flex flex-col justify-center px-6 py-12 sm:px-12 lg:px-16 bg-slate-50">
        <div className="max-w-md w-full mx-auto bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6">
          <div className="lg:hidden">
            <CtcLogo />
          </div>

          <div>
            <h2 className="font-display text-2xl font-bold text-slate-900">
              {forgotMode ? 'Reset Password' : 'Sign in to CTC'}
            </h2>
            <p className="text-sm text-slate-500 mt-1">
              {forgotMode
                ? 'Enter your email address to receive a secure password reset link.'
                : 'Access your transport operations workspace.'}
            </p>
          </div>

          {error && (
            <div className="p-3 text-xs sm:text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg">
              {error}
            </div>
          )}

          {infoMessage && (
            <div className="p-3 text-xs sm:text-sm text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg">
              {infoMessage}
            </div>
          )}

          {forgotMode ? (
            <form onSubmit={handleForgotPassword} className="space-y-4">
              <div>
                <label htmlFor="reset-email" className="block text-sm font-medium text-slate-700 mb-1.5">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="reset-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="operator@company.com"
                    className="w-full pl-9 pr-3 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-800 focus:ring-2 focus:ring-blue-800/15"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-blue-900 hover:bg-blue-800 text-white text-sm font-medium rounded-lg transition-colors disabled:opacity-50"
              >
                <KeyRound className="w-4 h-4" />
                {submitting ? 'Sending Reset Link...' : 'Send Reset Link'}
              </button>

              <button
                type="button"
                onClick={() => {
                  setForgotMode(false);
                  setError('');
                }}
                className="w-full text-center text-sm text-slate-600 hover:text-slate-900 py-1"
              >
                Back to Sign In
              </button>
            </form>
          ) : (
            <>
              <form onSubmit={handleEmailLogin} className="space-y-4">
                <div>
                  <label htmlFor="login-email" className="block text-sm font-medium text-slate-700 mb-1.5">
                    Email Address
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      id="login-email"
                      type="email"
                      autoComplete="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="name@ctctransport.com"
                      className="w-full pl-9 pr-3 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-800 focus:ring-2 focus:ring-blue-800/15"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label htmlFor="login-password" className="block text-sm font-medium text-slate-700">
                      Password
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setForgotMode(true);
                        setError('');
                      }}
                      className="text-xs font-medium text-blue-800 hover:text-blue-950"
                    >
                      Forgot password?
                    </button>
                  </div>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      id="login-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter your password"
                      className="w-full pl-9 pr-10 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-800 focus:ring-2 focus:ring-blue-800/15"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((s) => !s)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full px-4 py-2.5 bg-blue-900 hover:bg-blue-800 text-white text-sm font-medium rounded-lg transition-colors disabled:opacity-50"
                >
                  {submitting ? 'Signing in...' : 'Sign In'}
                </button>
              </form>

              <div className="relative">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-slate-200" />
                </div>
                <div className="relative flex justify-center text-xs">
                  <span className="bg-white px-3 text-slate-400">or continue with</span>
                </div>
              </div>

              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleGoogleSignIn()}
                className="w-full inline-flex items-center justify-center gap-2.5 px-4 py-2.5 bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 text-sm font-medium rounded-lg transition-colors disabled:opacity-50"
              >
                <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                  />
                </svg>
                Sign in with Google
              </button>
            </>
          )}

          <p className="text-xs text-slate-400 text-center">
            Authorized personnel only. All transactions are audited.
          </p>
        </div>
      </div>
    </div>
  );
};
