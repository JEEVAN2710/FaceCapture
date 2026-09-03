import React from 'react';
import { CameraDeviceInfo } from '../../types/capture';
import { Modal } from '../common/Modal';
import { Camera, Check } from 'lucide-react';

interface DeviceSelectorProps {
  isOpen: boolean;
  onClose: () => void;
  devices: CameraDeviceInfo[];
  activeDeviceId?: string;
  onSelectDevice: (deviceId: string) => void;
}

export const DeviceSelector: React.FC<DeviceSelectorProps> = ({
  isOpen,
  onClose,
  devices,
  activeDeviceId,
  onSelectDevice,
}) => {
  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Select Camera" maxWidth="sm">
      <div className="flex flex-col gap-2 mt-2">
        {devices.length === 0 ? (
          <p className="text-sm text-zinc-400 py-4 text-center">No camera devices found.</p>
        ) : (
          devices.map((device) => {
            const isSelected = device.deviceId === activeDeviceId;
            return (
              <button
                key={device.deviceId}
                onClick={() => {
                  onSelectDevice(device.deviceId);
                  onClose();
                }}
                className={`flex items-center justify-between p-3.5 rounded-2xl border transition-all duration-200 text-left ${
                  isSelected
                    ? 'bg-apple-accent/15 border-apple-accent/40 text-apple-accent'
                    : 'bg-zinc-800/40 border-white/5 text-zinc-200 hover:bg-zinc-800'
                }`}
              >
                <div className="flex items-center gap-3">
                  <Camera className="w-5 h-5 shrink-0" />
                  <span className="text-sm font-medium">{device.label}</span>
                </div>
                {isSelected && <Check className="w-4 h-4 text-apple-accent shrink-0" />}
              </button>
            );
          })
        )}
      </div>
    </Modal>
  );
};
