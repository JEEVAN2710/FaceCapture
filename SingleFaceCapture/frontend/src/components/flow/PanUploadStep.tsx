import React, { useState, useRef } from 'react';
import { motion } from 'framer-motion';
import {
  CreditCard,
  User,
  Upload,
  ArrowRight,
  ShieldCheck,
  AlertCircle,
  Loader2,
  FileImage,
  Trash2,
  CheckCircle2,
} from 'lucide-react';
import { Button } from '../common/Button';
import { Card } from '../common/Card';
import { apiClient } from '../../services/apiClient';

interface PanUploadStepProps {
  user: { userId: number; fullName: string; email: string };
  onSuccess: (pan: {
    panDocumentId: number;
    panNumber: string;
    panName: string;
    panImageBase64: string;
  }) => void;
  onBack?: () => void;
}

const PAN_REGEX = /^[A-Z]{5}[0-9]{4}[A-Z]{1}$/;

export const PanUploadStep: React.FC<PanUploadStepProps> = ({
  user,
  onSuccess,
  onBack,
}) => {
  const [panNumber, setPanNumber] = useState('');
  const [panName, setPanName] = useState(user.fullName || '');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!['image/jpeg', 'image/jpg', 'image/png', 'image/webp'].includes(file.type)) {
      setError('Please select a valid image file (JPEG, PNG, WEBP)');
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      setError('Image exceeds maximum allowed size of 10MB');
      return;
    }

    setError(null);
    setSelectedFile(file);

    const reader = new FileReader();
    reader.onload = () => {
      setPreviewUrl(reader.result as string);
    };
    reader.readAsDataURL(file);
  };

  const handleRemoveImage = () => {
    setSelectedFile(null);
    setPreviewUrl(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanPan = panNumber.trim().toUpperCase();

    if (!cleanPan) {
      setError('Please enter your PAN number');
      return;
    }

    if (!PAN_REGEX.test(cleanPan)) {
      setError('Invalid PAN format. Must be 10 characters (e.g. ABCDE1234F)');
      return;
    }

    if (!panName.trim()) {
      setError('Please enter the name on your PAN card');
      return;
    }

    if (!selectedFile && !previewUrl) {
      setError('Please upload a photo of your PAN card');
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      const formData = new FormData();
      formData.append('userId', user.userId.toString());
      formData.append('panNumber', cleanPan);
      formData.append('panName', panName.trim());

      if (selectedFile) {
        formData.append('image', selectedFile);
      } else if (previewUrl) {
        formData.append('panImageBase64', previewUrl);
      }

      const res = await apiClient.uploadPan(formData);
      if (res.success && res.panDocumentId) {
        onSuccess({
          panDocumentId: res.panDocumentId,
          panNumber: cleanPan,
          panName: panName.trim(),
          panImageBase64: (res as any).panImageBase64 || previewUrl || '',
        });
      } else {
        throw new Error(res.message || 'Failed to upload PAN document');
      }
    } catch (err: any) {
      setError(err.message || 'Error saving PAN document to MySQL');
    } finally {
      setIsLoading(false);
    }
  };

  const isPanValid = PAN_REGEX.test(panNumber.trim().toUpperCase());

  return (
    <div className="min-h-screen w-full bg-slate-950 text-slate-100 p-4 flex flex-col items-center justify-center select-none overflow-y-auto relative grid-pattern">
      {/* Background Aurora Glow */}
      <div className="aurora-glow-blob w-[500px] h-[500px] bg-amber-500/20 top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 blur-[140px]" />

      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 15 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="w-full max-w-md relative z-10"
      >
        <Card variant="glass-card" className="p-6 sm:p-8 flex flex-col gap-6 shadow-2xl">
          {/* Header */}
          <div className="flex flex-col items-center text-center gap-2">
            <div className="w-12 h-12 rounded-2xl bg-amber-500/15 border border-amber-500/30 text-amber-400 flex items-center justify-center mb-1 shadow-glow-primary">
              <CreditCard className="w-6 h-6 stroke-[2.2]" />
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-amber-400">
                Step 2 of 3 · PAN Verification
              </span>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-800 border border-slate-700/60 text-slate-300 font-mono">
                User #{user.userId}
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-100 tracking-tight">
              Upload PAN Document
            </h1>
            <p className="text-xs text-slate-400 max-w-xs">
              Provide your 10-digit PAN number and a clear photo of your physical PAN card.
            </p>
          </div>

          {/* Error Alert */}
          {error && (
            <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs flex items-start gap-2 animate-fadeIn">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {/* Form */}
          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            {/* PAN Number */}
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold text-slate-300 flex items-center justify-between">
                <span className="flex items-center gap-1.5">
                  <CreditCard className="w-3.5 h-3.5 text-amber-400/80" />
                  <span>PAN Number <span className="text-rose-400">*</span></span>
                </span>
                {panNumber && (
                  <span className={`text-[10px] font-mono ${isPanValid ? 'text-emerald-400' : 'text-amber-400'}`}>
                    {isPanValid ? 'Valid Format ✓' : 'Format: ABCDE1234F'}
                  </span>
                )}
              </label>
              <input
                type="text"
                value={panNumber}
                onChange={(e) => {
                  setPanNumber(e.target.value.toUpperCase());
                  if (error) setError(null);
                }}
                maxLength={10}
                placeholder="e.g. ABCDE1234F"
                disabled={isLoading}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900/90 border border-slate-700/60 text-sm text-slate-100 font-mono uppercase tracking-wider placeholder:text-slate-500 focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500 transition-colors"
                autoFocus
              />
            </div>

            {/* Name on PAN */}
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                <User className="w-3.5 h-3.5 text-amber-400/80" />
                <span>Name as per PAN Card <span className="text-rose-400">*</span></span>
              </label>
              <input
                type="text"
                value={panName}
                onChange={(e) => {
                  setPanName(e.target.value);
                  if (error) setError(null);
                }}
                placeholder="e.g. John Doe"
                disabled={isLoading}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900/90 border border-slate-700/60 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500 transition-colors"
              />
            </div>

            {/* PAN Image Upload Dropzone / Preview */}
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold text-slate-300 flex items-center justify-between">
                <span className="flex items-center gap-1.5">
                  <FileImage className="w-3.5 h-3.5 text-amber-400/80" />
                  <span>PAN Card Photo <span className="text-rose-400">*</span></span>
                </span>
                <span className="text-[10px] text-slate-500">Max 10MB (JPEG, PNG)</span>
              </label>

              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleFileChange}
                className="hidden"
              />

              {previewUrl ? (
                <div className="relative rounded-2xl overflow-hidden border border-slate-700/60 bg-slate-900 aspect-[16/10] flex items-center justify-center group">
                  <img
                    src={previewUrl}
                    alt="PAN Card Preview"
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-slate-950/70 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-3">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="px-3 py-1.5 rounded-xl bg-white/20 hover:bg-white/30 text-xs font-medium text-white flex items-center gap-1.5 backdrop-blur-md"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>Change</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleRemoveImage}
                      className="px-3 py-1.5 rounded-xl bg-rose-500/40 hover:bg-rose-500/60 text-xs font-medium text-white flex items-center gap-1.5 backdrop-blur-md"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Remove</span>
                    </button>
                  </div>
                  <div className="absolute bottom-2 left-2 px-2 py-0.5 rounded-md bg-slate-950/80 backdrop-blur-md text-[10px] text-amber-400 border border-amber-500/30 flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                    <span>Image Selected</span>
                  </div>
                </div>
              ) : (
                <div
                  onClick={() => fileInputRef.current?.click()}
                  className="rounded-2xl border-2 border-dashed border-slate-700/60 hover:border-amber-500/60 bg-slate-900/50 hover:bg-slate-900/80 p-6 flex flex-col items-center justify-center gap-2.5 cursor-pointer transition-all duration-200"
                >
                  <div className="w-10 h-10 rounded-full bg-slate-800 border border-slate-700/60 flex items-center justify-center text-slate-400 group-hover:text-amber-400">
                    <Upload className="w-5 h-5" />
                  </div>
                  <div className="text-center">
                    <span className="text-xs font-semibold text-slate-100 block">
                      Click to upload PAN Card Image
                    </span>
                    <span className="text-[11px] text-slate-500">
                      Supports JPG, PNG, WEBP high-resolution documents
                    </span>
                  </div>
                </div>
              )}
            </div>

            <div className="pt-2 flex items-center gap-3">
              {onBack && (
                <Button
                  type="button"
                  variant="glass"
                  size="lg"
                  onClick={onBack}
                  disabled={isLoading}
                  className="px-4"
                >
                  Back
                </Button>
              )}

              <Button
                type="submit"
                variant="primary"
                size="lg"
                disabled={isLoading || !isPanValid || !panName.trim() || !previewUrl}
                rightIcon={isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <ArrowRight className="w-4 h-4" />}
                className="flex-1 justify-center shadow-glow-primary"
              >
                {isLoading ? 'Verifying Document & Photo Clarity...' : 'Proceed to Face Capture'}
              </Button>
            </div>
          </form>

          {/* Security Footer note */}
          <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between text-[11px] text-slate-500">
            <span className="flex items-center gap-1">
              <ShieldCheck className="w-3 h-3 text-amber-400" />
              <span>Secure Biometric Storage</span>
            </span>
            <span>Document Verified</span>
          </div>
        </Card>
      </motion.div>
    </div>
  );
};
