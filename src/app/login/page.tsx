'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, Eye, EyeOff, Loader2, Lock, Mail } from 'lucide-react';
import { BrandLogo } from '@/components/ui/BrandLogo';
import { useApp } from '@/context/app-context';

export default function LoginPage() {
  const router = useRouter();
  const { pushToast } = useApp();

  const [email, setEmail] = useState('alex.rivera@acme.io');
  const [password, setPassword] = useState('VoiceDB_Secure#2026');
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!email.includes('@') || password.length < 6) {
      setError('Enter a valid work email and a password of at least 6 characters.');
      return;
    }
    setLoading(true);
    await new Promise((r) => setTimeout(r, 650));
    setLoading(false);
    pushToast({
      title: 'Welcome back, Alex',
      description: 'Signed in to Acme Corp workspace.',
      variant: 'success',
    });
    router.push('/app');
  };

  const handleGoogleSignIn = async () => {
    setLoading(true);
    await new Promise((r) => setTimeout(r, 550));
    setLoading(false);
    pushToast({
      title: 'Google Workspace authenticated',
      description: 'Redirecting to your Acme Commerce workspace.',
      variant: 'info',
    });
    router.push('/app');
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#090B10] px-4 py-12 bg-subtle-grid">
      <div className="w-full max-w-[400px] space-y-6">
        <div className="flex flex-col items-center text-center">
          <Link href="/">
            <BrandLogo size="lg" />
          </Link>
          <h1 className="mt-6 text-xl font-semibold tracking-tight text-[#F5F7FA]">
            Sign in to VoiceDB AI
          </h1>
          <p className="mt-1.5 text-xs text-[#929BAB]">
            Talk to your PostgreSQL databases securely.
          </p>
        </div>

        <div className="rounded-xl border border-[#242C3A] bg-[#121722] p-6 shadow-2xl">
          <button
            type="button"
            disabled={loading}
            onClick={handleGoogleSignIn}
            className="flex w-full items-center justify-center gap-2.5 rounded-lg border border-[#242C3A] bg-[#171D29] px-4 py-2.5 text-xs font-medium text-[#F5F7FA] hover:border-[#344054] hover:bg-[#1E2636] transition-colors disabled:opacity-60"
          >
            <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true">
              <path
                fill="#EA4335"
                d="M12 10.2v3.9h5.5c-.2 1.2-1.5 3.6-5.5 3.6-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.9 1.5l2.6-2.5C16.8 3.1 14.6 2.2 12 2.2 6.6 2.2 2.2 6.6 2.2 12s4.4 9.8 9.8 9.8c5.7 0 9.4-4 9.4-9.6 0-.6-.1-1.1-.2-1.6H12z"
              />
            </svg>
            Continue with Google
          </button>

          <div className="my-5 flex items-center gap-3">
            <div className="h-px flex-1 bg-[#242C3A]" />
            <span className="text-[11px] uppercase tracking-wider text-[#6E788B]">or</span>
            <div className="h-px flex-1 bg-[#242C3A]" />
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div className="rounded-lg border border-[#F06B75]/35 bg-[#F06B75]/10 px-3 py-2 text-xs text-[#F06B75]">
                {error}
              </div>
            )}

            <div className="space-y-1.5">
              <label htmlFor="email" className="block text-xs font-medium text-[#D1D7E2]">
                Work email
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#6E788B]" />
                <input
                  id="email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@company.com"
                  className="w-full rounded-lg border border-[#242C3A] bg-[#0D1017] py-2 pl-9 pr-3 text-xs text-[#F5F7FA] placeholder-[#6E788B] focus:border-[#8B7CFF] focus:outline-none"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label htmlFor="password" className="block text-xs font-medium text-[#D1D7E2]">
                  Password
                </label>
                <Link
                  href="/forgot-password"
                  className="text-[11px] font-medium text-[#8B7CFF] hover:underline"
                >
                  Forgot password?
                </Link>
              </div>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#6E788B]" />
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-lg border border-[#242C3A] bg-[#0D1017] py-2 pl-9 pr-9 text-xs text-[#F5F7FA] placeholder-[#6E788B] focus:border-[#8B7CFF] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  className="absolute right-2.5 top-2.5 text-[#6E788B] hover:text-[#F5F7FA]"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <label className="flex items-center gap-2 text-xs text-[#929BAB] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={remember}
                onChange={(e) => setRemember(e.target.checked)}
                className="h-3.5 w-3.5 rounded border-[#242C3A] bg-[#0D1017] accent-[#8B7CFF]"
              />
              Remember me for 30 days
            </label>

            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#8B7CFF] px-4 py-2.5 text-xs font-medium text-white hover:bg-[#7968F5] transition-colors disabled:opacity-60"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Signing in...
                </>
              ) : (
                <>
                  Sign in
                  <ArrowRight className="h-3.5 w-3.5" />
                </>
              )}
            </button>
          </form>
        </div>

        <p className="text-center text-xs text-[#929BAB]">
          Don&apos;t have an account?{' '}
          <Link href="/signup" className="font-medium text-[#8B7CFF] hover:underline">
            Start for free
          </Link>
        </p>
      </div>
    </div>
  );
}
