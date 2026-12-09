import React, { useEffect, useState } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import {
  LogIn,
  UserPlus,
  Mail,
  Lock,
  User as UserIcon,
  Briefcase,
  AlertCircle,
  CheckCircle2,
  Loader2,
} from 'lucide-react';
import { supabase } from '../lib/supabase';

interface AuthGateProps {
  children: (props: { user: User; onSignOut: () => Promise<void> }) => React.ReactNode;
}

type AuthTab = 'login' | 'register';

export const AuthGate: React.FC<AuthGateProps> = ({ children }) => {
  const [session, setSession] = useState<Session | null>(null);
  const [isCheckingSession, setIsCheckingSession] = useState<boolean>(true);
  const [activeTab, setActiveTab] = useState<AuthTab>('login');

  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  const [fullName, setFullName] = useState('');
  const [role, setRole] = useState('Day Care Teacher');
  const [registerEmail, setRegisterEmail] = useState('');
  const [registerPassword, setRegisterPassword] = useState('');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;

    supabase.auth
      .getSession()
      .then(({ data, error }) => {
        if (!mounted) return;
        if (!error) {
          setSession(data.session ?? null);
        }
        setIsCheckingSession(false);
      })
      .catch(() => {
        if (mounted) setIsCheckingSession(false);
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!mounted) return;
      setSession(nextSession ?? null);
      setIsCheckingSession(false);
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  const handleTabSwitch = (tab: AuthTab) => {
    setActiveTab(tab);
    setErrorMsg(null);
    setSuccessMsg(null);
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setErrorMsg(null);
    setSuccessMsg(null);
    setIsSubmitting(true);

    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: loginEmail.trim(),
        password: loginPassword,
      });

      if (error) {
        setErrorMsg(error.message);
      }
    } catch {
      setErrorMsg('Unable to sign in right now. Please check your connection and try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setErrorMsg(null);
    setSuccessMsg(null);

    const trimmedName = fullName.trim();
    const trimmedRole = role.trim();
    const trimmedEmail = registerEmail.trim();

    if (!trimmedName) {
      setErrorMsg('Please enter your full name.');
      return;
    }
    if (!trimmedRole) {
      setErrorMsg('Please enter your assigned role.');
      return;
    }
    if (registerPassword.length < 6) {
      setErrorMsg('Password must be at least 6 characters.');
      return;
    }

    setIsSubmitting(true);

    try {
      const { data, error } = await supabase.auth.signUp({
        email: trimmedEmail,
        password: registerPassword,
        options: {
          data: {
            full_name: trimmedName,
            role: trimmedRole,
          },
        },
      });

      if (error) {
        setErrorMsg(error.message);
        return;
      }

      if (data.user) {
        try {
          await supabase.from('admins').upsert(
            {
              admin_id: data.user.id,
              full_name: trimmedName,
              email: trimmedEmail,
              role: trimmedRole,
            },
            { onConflict: 'admin_id' }
          );
        } catch {
          // Ignore if admins table is not provisioned
        }
      }

      if (data.user && !data.session) {
        setSuccessMsg(
          'Account created! Please check your email inbox to confirm your address before signing in.'
        );
        setActiveTab('login');
        setLoginEmail(trimmedEmail);
        setLoginPassword('');
      }
    } catch {
      setErrorMsg('Unable to create account right now. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSignOut = async () => {
    await supabase.auth.signOut();
  };

  if (isCheckingSession) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#FAF7F2] text-[#1B2A23] px-4">
        <div className="flex items-center gap-3 bg-[#FFFFFF] border border-[#E6E0D6] rounded-xl px-6 py-4">
          <Loader2 className="w-5 h-5 text-[#2D6A4F] animate-spin" />
          <span className="text-sm font-semibold">Opening classroom ledger...</span>
        </div>
      </div>
    );
  }

  if (session?.user) {
    return <>{children({ user: session.user, onSignOut: handleSignOut })}</>;
  }

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-[#FAF7F2] text-[#1B2A23] px-4 py-8">
      <div className="w-full max-w-md bg-[#FFFFFF] rounded-xl border border-[#E6E0D6] overflow-hidden">
        {/* Top Forest Green Stripe */}
        <div className="h-1.5 w-full bg-[#2D6A4F]" />

        {/* Card Header */}
        <div className="px-6 pt-6 pb-4 border-b border-[#E6E0D6]">
          <div className="flex items-center gap-3">
            {/* Custom Minimal Leaf/Bin Emblem */}
            <div className="w-10 h-10 rounded-lg bg-[#EDF6F1] border border-[#2D6A4F]/20 flex items-center justify-center shrink-0">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                className="w-5 h-5 text-[#2D6A4F]"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M5 8h14l-1.2 11.4a2 2 0 0 1-2 1.6H8.2a2 2 0 0 1-2-1.6L5 8Z" />
                <path d="M12 11c2.5-2.5 5-2 5 1 0 2.5-2.5 4-5 4s-3-1.5-3-3.5" />
                <path d="M12 16v-5" />
              </svg>
            </div>
            <div>
              <h1 className="font-display text-lg font-semibold tracking-tight text-[#1B2A23] leading-snug">
                EcoLearn Classroom Ledger
              </h1>
              <p className="text-xs text-[#5C6660]">
                Barangay San Antonio Day Care Center · Mexico, Pampanga
              </p>
            </div>
          </div>
        </div>

        <div className="p-6 space-y-5">
          {/* Segmented Tabs: Admin Login | Register Admin */}
          <div
            role="tablist"
            aria-label="Teacher and admin sign-in options"
            className="grid grid-cols-2 gap-1 p-1 bg-[#FAF7F2] border border-[#E6E0D6] rounded-lg"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'login'}
              onClick={() => handleTabSwitch('login')}
              className={`py-2 px-3 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === 'login'
                  ? 'bg-[#FFFFFF] text-[#1B2A23] border border-[#E6E0D6] shadow-2xs'
                  : 'text-[#5C6660] hover:text-[#1B2A23]'
              }`}
            >
              Admin Login
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'register'}
              onClick={() => handleTabSwitch('register')}
              className={`py-2 px-3 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === 'register'
                  ? 'bg-[#FFFFFF] text-[#1B2A23] border border-[#E6E0D6] shadow-2xs'
                  : 'text-[#5C6660] hover:text-[#1B2A23]'
              }`}
            >
              Register Admin
            </button>
          </div>

          {/* Alerts */}
          {errorMsg && (
            <div
              role="alert"
              className="flex items-start gap-2.5 p-3.5 rounded-lg bg-[#FDF1EC] border border-[#C85A32]/30 text-[#1B2A23] text-xs font-medium"
            >
              <AlertCircle className="w-4 h-4 text-[#C85A32] shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div
              role="status"
              className="flex items-start gap-2.5 p-3.5 rounded-lg bg-[#EDF6F1] border border-[#2D6A4F]/30 text-[#1B2A23] text-xs font-medium"
            >
              <CheckCircle2 className="w-4 h-4 text-[#2D6A4F] shrink-0 mt-0.5" />
              <span>{successMsg}</span>
            </div>
          )}

          {activeTab === 'login' ? (
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label
                  htmlFor="login-email"
                  className="block text-xs font-semibold text-[#1B2A23] mb-1.5"
                >
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[#5C6660] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="login-email"
                    type="email"
                    required
                    autoComplete="email"
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    placeholder="teacher@sanantonio-daycare.ph"
                    className="w-full pl-10 pr-3.5 py-2.5 text-sm bg-[#FAF7F2] border border-[#E6E0D6] rounded-lg text-[#1B2A23] placeholder:text-[#5C6660]/60 focus:outline-none focus:bg-[#FFFFFF] focus:border-[#2D6A4F] transition-colors"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="login-password"
                  className="block text-xs font-semibold text-[#1B2A23] mb-1.5"
                >
                  Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#5C6660] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="login-password"
                    type="password"
                    required
                    autoComplete="current-password"
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full pl-10 pr-3.5 py-2.5 text-sm bg-[#FAF7F2] border border-[#E6E0D6] rounded-lg text-[#1B2A23] placeholder:text-[#5C6660]/60 focus:outline-none focus:bg-[#FFFFFF] focus:border-[#2D6A4F] transition-colors"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-semibold text-white bg-[#2D6A4F] rounded-lg hover:bg-[#23533D] disabled:opacity-50 transition-colors cursor-pointer"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Signing In...
                  </>
                ) : (
                  <>
                    <LogIn className="w-4 h-4" />
                    Sign In
                  </>
                )}
              </button>
            </form>
          ) : (
            <form onSubmit={handleRegister} className="space-y-4">
              <div>
                <label
                  htmlFor="register-fullname"
                  className="block text-xs font-semibold text-[#1B2A23] mb-1.5"
                >
                  Full Name
                </label>
                <div className="relative">
                  <UserIcon className="w-4 h-4 text-[#5C6660] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="register-fullname"
                    type="text"
                    required
                    autoComplete="name"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Teacher Maria Santos"
                    className="w-full pl-10 pr-3.5 py-2.5 text-sm bg-[#FAF7F2] border border-[#E6E0D6] rounded-lg text-[#1B2A23] placeholder:text-[#5C6660]/60 focus:outline-none focus:bg-[#FFFFFF] focus:border-[#2D6A4F] transition-colors"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="register-role"
                  className="block text-xs font-semibold text-[#1B2A23] mb-1.5"
                >
                  Role / Assigned Section
                </label>
                <div className="relative">
                  <Briefcase className="w-4 h-4 text-[#5C6660] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="register-role"
                    type="text"
                    required
                    value={role}
                    onChange={(e) => setRole(e.target.value)}
                    placeholder="Day Care Teacher"
                    className="w-full pl-10 pr-3.5 py-2.5 text-sm bg-[#FAF7F2] border border-[#E6E0D6] rounded-lg text-[#1B2A23] placeholder:text-[#5C6660]/60 focus:outline-none focus:bg-[#FFFFFF] focus:border-[#2D6A4F] transition-colors"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="register-email"
                  className="block text-xs font-semibold text-[#1B2A23] mb-1.5"
                >
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[#5C6660] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="register-email"
                    type="email"
                    required
                    autoComplete="email"
                    value={registerEmail}
                    onChange={(e) => setRegisterEmail(e.target.value)}
                    placeholder="teacher@sanantonio-daycare.ph"
                    className="w-full pl-10 pr-3.5 py-2.5 text-sm bg-[#FAF7F2] border border-[#E6E0D6] rounded-lg text-[#1B2A23] placeholder:text-[#5C6660]/60 focus:outline-none focus:bg-[#FFFFFF] focus:border-[#2D6A4F] transition-colors"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="register-password"
                  className="block text-xs font-semibold text-[#1B2A23] mb-1.5"
                >
                  Password (minimum 6 characters)
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#5C6660] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="register-password"
                    type="password"
                    required
                    minLength={6}
                    autoComplete="new-password"
                    value={registerPassword}
                    onChange={(e) => setRegisterPassword(e.target.value)}
                    placeholder="At least 6 characters"
                    className="w-full pl-10 pr-3.5 py-2.5 text-sm bg-[#FAF7F2] border border-[#E6E0D6] rounded-lg text-[#1B2A23] placeholder:text-[#5C6660]/60 focus:outline-none focus:bg-[#FFFFFF] focus:border-[#2D6A4F] transition-colors"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-semibold text-white bg-[#2D6A4F] rounded-lg hover:bg-[#23533D] disabled:opacity-50 transition-colors cursor-pointer"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Creating Account...
                  </>
                ) : (
                  <>
                    <UserPlus className="w-4 h-4" />
                    Create Account
                  </>
                )}
              </button>
            </form>
          )}
        </div>
      </div>

      <p className="mt-5 text-xs text-[#5C6660] text-center">
        Republic Act No. 9003 Classroom Waste Segregation Ledger
      </p>
    </div>
  );
};
