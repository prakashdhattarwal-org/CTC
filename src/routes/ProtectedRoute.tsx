import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '@/src/context/AuthContext';
import { ShieldAlert, MailCheck, LogOut, RefreshCw } from 'lucide-react';
import { CtcLogo } from '@/src/components/CtcLogo';

interface ProtectedRouteProps {
  children: React.ReactNode;
  requireAdmin?: boolean;
}

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({
  children,
  requireAdmin = false,
}) => {
  const {
    firebaseUser,
    profile,
    loading,
    isAdmin,
    isActive,
    needsVerification,
    missingProfile,
    logout,
    resendVerificationEmail,
    reloadAuthUser,
  } = useAuth();
  const location = useLocation();
  const [resent, setResent] = React.useState(false);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="flex flex-col items-center gap-3 text-slate-600">
          <div className="w-8 h-8 border-2 border-blue-900 border-t-transparent rounded-full animate-spin" />
          <p className="text-sm font-medium">Loading CTC Transport Workspace...</p>
        </div>
      </div>
    );
  }

  if (!firebaseUser) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (needsVerification) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <CtcLogo />
          <div className="flex items-start gap-3">
            <MailCheck className="w-6 h-6 text-blue-700 shrink-0 mt-0.5" />
            <div>
              <h2 className="text-lg font-semibold text-slate-900">Verify Your Email Address</h2>
              <p className="text-sm text-slate-600 mt-1">
                A verification link was sent to{' '}
                <span className="font-medium text-slate-900">{firebaseUser.email}</span>. Please
                verify your email before accessing CTC Transport records.
              </p>
            </div>
          </div>
          {resent && (
            <p className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">
              Verification email sent. Check your inbox and spam folder.
            </p>
          )}
          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={() => void reloadAuthUser()}
              className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-slate-900 text-white text-sm font-medium rounded-lg hover:bg-slate-800 whitespace-nowrap"
            >
              <RefreshCw className="w-4 h-4" />
              I Have Verified
            </button>
            <button
              type="button"
              onClick={async () => {
                await resendVerificationEmail();
                setResent(true);
              }}
              className="inline-flex items-center justify-center px-4 py-2.5 border border-slate-300 text-slate-700 text-sm font-medium rounded-lg hover:bg-slate-50 whitespace-nowrap"
            >
              Resend Email
            </button>
          </div>
          <button
            type="button"
            onClick={() => void logout()}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-sm text-slate-500 hover:text-slate-900"
          >
            <LogOut className="w-4 h-4" />
            Sign Out
          </button>
        </div>
      </div>
    );
  }

  if (missingProfile || !profile || !isActive) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <CtcLogo />
          <div className="flex items-start gap-3">
            <ShieldAlert className="w-6 h-6 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <h2 className="text-lg font-semibold text-slate-900">
                {profile?.status === 'inactive' ? 'Account Deactivated' : 'Account Pending Provisioning'}
              </h2>
              <p className="text-sm text-slate-600 mt-1">
                {profile?.status === 'inactive'
                  ? 'Your operator account has been deactivated by an administrator.'
                  : `Your account (${firebaseUser.email}) is authenticated, but does not yet have an active CTC user profile. Contact your CTC Administrator to provision access.`}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void logout()}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-slate-900 text-white text-sm font-medium rounded-lg hover:bg-slate-800"
          >
            <LogOut className="w-4 h-4" />
            Sign Out
          </button>
        </div>
      </div>
    );
  }

  if (requireAdmin && !isAdmin) {
    return <Navigate to="/" replace />;
  }

  return <>{children}</>;
};
