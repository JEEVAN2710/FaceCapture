import React from 'react';
import { Modal } from './Modal';
import { Button } from './Button';
import { ShieldCheck, Sun, Eye, UserCheck, Sparkles } from 'lucide-react';

interface HelpModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const HelpModal: React.FC<HelpModalProps> = ({ isOpen, onClose }) => {
  const tips = [
    {
      icon: <Sun className="w-5 h-5 text-amber-400" />,
      title: 'Optimal Lighting',
      desc: 'Ensure your face is evenly illuminated. Avoid bright backlight or intense overhead shadows.',
    },
    {
      icon: <Eye className="w-5 h-5 text-emerald-400" />,
      title: 'Eye Level Alignment',
      desc: 'Hold your device at eye level and keep both eyes open looking toward the lens.',
    },
    {
      icon: <UserCheck className="w-5 h-5 text-blue-400" />,
      title: 'Guided 6-Angle Flow',
      desc: 'Follow the animated guides: Center, Left Profile, Right Profile, Upward, Downward, and Final Center.',
    },
    {
      icon: <ShieldCheck className="w-5 h-5 text-purple-400" />,
      title: 'Privacy & Security',
      desc: 'Biometric validation is processed client-side. No unnecessary tracking or external data sharing.',
    },
  ];

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Biometric Face Capture Guide" maxWidth="md">
      <div className="flex flex-col gap-5 py-2">
        <div className="p-4 rounded-2xl bg-zinc-900/90 border border-white/10 flex items-center gap-3">
          <div className="p-2 rounded-xl bg-apple-accent/15 text-apple-accent border border-apple-accent/30 shadow-glow-green">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <h4 className="text-sm font-semibold text-white">How Guided Capture Works</h4>
            <p className="text-xs text-zinc-400">
              The system automatically captures each angle when your position matches the target.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {tips.map((tip, idx) => (
            <div
              key={idx}
              className="p-3.5 rounded-2xl bg-zinc-900/60 border border-white/5 flex flex-col gap-1.5"
            >
              <div className="flex items-center gap-2 font-medium text-xs text-zinc-200">
                {tip.icon}
                <span>{tip.title}</span>
              </div>
              <p className="text-[11px] text-zinc-400 leading-relaxed">{tip.desc}</p>
            </div>
          ))}
        </div>

        <div className="pt-2 flex justify-end">
          <Button variant="primary" size="md" onClick={onClose} className="w-full sm:w-auto">
            Got it
          </Button>
        </div>
      </div>
    </Modal>
  );
};
