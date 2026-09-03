import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { User, Mail, ArrowRight, ShieldCheck, Loader2, AlertCircle } from 'lucide-react';
import { Button } from '../common/Button';
import { Card } from '../common/Card';
import { apiClient } from '../../services/apiClient';

interface UserRegistrationStepProps {
  onSuccess: (user: { userId: number; fullName: string; email: string }) => void;
}

export const UserRegistrationStep: React.FC<UserRegistrationStepProps> = ({ onSuccess }) => {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim()) {
      setError('Please enter your full name');
      return;
    }

    if (email.trim()) {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(email.trim())) {
        setError('Please enter a valid email address');
        return;
      }
    }

    setIsLoading(true);
    setError(null);

    try {
      const res = await apiClient.createUser(fullName.trim(), email.trim() || undefined);
      if (res.success && res.userId) {
        onSuccess({
          userId: res.userId,
          fullName: fullName.trim(),
          email: email.trim(),
        });
      } else {
        throw new Error(res.message || 'Failed to create user record');
      }
    } catch (err: any) {
      setError(err.message || 'Failed to connect to MySQL database. Please ensure backend is running.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full bg-black text-white p-4 flex flex-col items-center justify-center select-none overflow-y-auto">
      {/* Background Ambient Glow */}
      <div className="absolute w-[400px] h-[400px] rounded-full bg-blue-600/15 blur-[120px] pointer-events-none" />

      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 15 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="w-full max-w-md relative z-10"
      >
        <Card className="p-6 sm:p-8 flex flex-col gap-6 shadow-2xl border-white/15 bg-zinc-950/80 backdrop-blur-xl">
          {/* Header */}
          <div className="flex flex-col items-center text-center gap-2">
            <div className="w-12 h-12 rounded-2xl bg-blue-500/20 border border-blue-500/40 text-apple-accent flex items-center justify-center mb-1">
              <ShieldCheck className="w-6 h-6 stroke-[2.2]" />
            </div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-apple-accent">
              Step 1 of 3 · Identity Verification
            </span>
            <h1 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
              Create User Profile
            </h1>
            <p className="text-xs text-zinc-400 max-w-xs">
              Enter your details to initiate the biometric KYC and verification workflow.
            </p>
          </div>

          {/* Error Alert */}
          {error && (
            <div className="p-3 rounded-xl bg-red-500/15 border border-red-500/30 text-red-300 text-xs flex items-start gap-2 animate-fadeIn">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {/* Form */}
          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold text-zinc-300 flex items-center gap-1.5">
                <User className="w-3.5 h-3.5 text-zinc-400" />
                <span>Full Name <span className="text-red-400">*</span></span>
              </label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => {
                  setFullName(e.target.value);
                  if (error) setError(null);
                }}
                placeholder="e.g. John Doe"
                disabled={isLoading}
                className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-900/90 border border-white/15 text-sm text-white placeholder:text-zinc-600 focus:outline-none focus:border-apple-accent transition-colors"
                autoFocus
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold text-zinc-300 flex items-center gap-1.5">
                <Mail className="w-3.5 h-3.5 text-zinc-400" />
                <span>Email Address <span className="text-zinc-500 font-normal">(Optional)</span></span>
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (error) setError(null);
                }}
                placeholder="e.g. john@example.com"
                disabled={isLoading}
                className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-900/90 border border-white/15 text-sm text-white placeholder:text-zinc-600 focus:outline-none focus:border-apple-accent transition-colors"
              />
            </div>

            <div className="pt-2">
              <Button
                type="submit"
                variant="primary"
                size="lg"
                disabled={isLoading || !fullName.trim()}
                rightIcon={isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <ArrowRight className="w-4 h-4" />}
                className="w-full justify-center"
              >
                {isLoading ? 'Creating User in Database...' : 'Continue to PAN Upload'}
              </Button>
            </div>
          </form>

          {/* Security Footer note */}
          <div className="pt-2 border-t border-white/10 flex items-center justify-between text-[11px] text-zinc-500">
            <span className="flex items-center gap-1">
              <ShieldCheck className="w-3 h-3 text-emerald-400" />
              <span>256-bit Encrypted Session</span>
            </span>
            <span>Identity Protected</span>
          </div>
        </Card>
      </motion.div>
    </div>
  );
};
