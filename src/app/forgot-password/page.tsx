'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, CheckCircle2, Loader2, Mail } from 'lucide-react';
import { BrandLogo } from '@/components/ui/BrandLogo';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!email.includes('@')) {
      setError('Please enter a valid email address.');
      return;
    }
    setLoading(true);
    await new Promise((r) => setTimeout(r, 600));
    setLoading(false);
    setSent(true);
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#090B10] px-4 py-12 bg-subtle-grid">
      <div className="w-full max-w-[400px] space-y-6">
        <div className="flex flex-col items-center text-center">
          <Link href="/">
            <BrandLogo size="lg" />
          </Link>
          <h1 className="mt-6 text-xl font-semibold tracking-tight text-[#F5F7FA]">
            Reset your password
          </h1>
          <p className="mt-1.5 text-xs text-[#929BAB]">
            We&apos;ll send a secure reset link to your workspace email.
          </p>
        </div>

        <div className="rounded-xl border border-[#242C3A] bg-[#121722] p-6 shadow-2xl">
          {sent ? (
            <div className="text-center space-y-3">
              <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-[#32C48D]/15 text-[#32C48D]">
                <CheckCircle2 className="h-5 w-5" />
              </div>
              <h2 className="text-sm font-semibold text-[#F5F7FA]">Check your inbox</h2>
              <p className="text-xs leading-relaxed text-[#929BAB]">
                If an account exists for <span className="text-[#F5F7FA]">{email}</span>, a password
                reset link has been dispatched.
              </p>
              <Link
                href="/login"
                className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-[#8B7CFF] hover:underline"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back to sign in
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <div className="rounded-lg border border-[#F06B75]/35 bg-[#F06B75]/10 px-3 py-2 text-xs text-[#F06B75]">
                  {error}
                </div>
              )}
              <div className="space-y-1.5">
                <label htmlFor="reset-email" className="block text-xs font-medium text-[#D1D7E2]">
                  Work email
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#6E788B]" />
                  <input
                    id="reset-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="alex@company.com"
                    className="w-full rounded-lg border border-[#242C3A] bg-[#0D1017] py-2 pl-9 pr-3 text-xs text-[#F5F7FA] placeholder-[#6E788B] focus:border-[#8B7CFF] focus:outline-none"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#8B7CFF] px-4 py-2.5 text-xs font-medium text-white hover:bg-[#7968F5] transition-colors disabled:opacity-60"
              >
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Sending link...
                  </>
                ) : (
                  'Send reset link'
                )}
              </button>
            </form>
          )}
        </div>

        <p className="text-center text-xs text-[#929BAB]">
          <Link href="/login" className="inline-flex items-center gap-1 text-[#929BAB] hover:text-[#F5F7FA]">
            <ArrowLeft className="h-3.5 w-3.5" />
            Return to sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
