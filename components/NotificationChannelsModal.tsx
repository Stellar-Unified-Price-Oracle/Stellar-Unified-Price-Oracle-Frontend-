import React, { useState } from 'react';
import { maskSecret } from '../utils/maskSecret';

interface NotificationChannelsModalProps {
  isOpen: boolean;
  onClose: () => void;
  webhookUrl?: string;
  webhookSecret?: string;
}

const NotificationChannelsModal: React.FC<NotificationChannelsModalProps> = ({
  isOpen,
  onClose,
  webhookUrl,
  webhookSecret,
}) => {
  const [showSecret, setShowSecret] = useState(false);
  const [divergenceThreshold, setDivergenceThreshold] = useState(5);
  const [divergenceDuration, setDivergenceDuration] = useState(5);

  if (!isOpen) {
    return null;
  }

  return (
    <div className="modal-overlay" role="dialog" aria-modal="true">
      <div className="modal-content">
        <h2>Notification Channels</h2>

        <div className="channel-field">
          <label>Webhook URL</label>
          <span className="channel-value">{webhookUrl || 'Not configured'}</span>
        </div>

        <div className="channel-field">
          <label>Webhook Secret</label>
          <span className="channel-value">
            {webhookSecret
              ? showSecret
                ? webhookSecret
                : maskSecret(webhookSecret)
              : 'Not configured'}
          </span>
          {webhookSecret && (
            <button
              type="button"
              onClick={() => setShowSecret((prev) => !prev)}
            >
              {showSecret ? 'Hide' : 'Show'}
            </button>
          )}
        </div>

        <div className="channel-field">
          <label htmlFor="divergence-threshold">
            Source disagreement threshold (%)
          </label>
          <input
            id="divergence-threshold"
            type="number"
            min={0}
            step={0.1}
            value={divergenceThreshold}
            onChange={(e) => setDivergenceThreshold(Number(e.target.value))}
          />
        </div>

        <div className="channel-field">
          <label htmlFor="divergence-duration">
            Source disagreement duration (minutes)
          </label>
          <input
            id="divergence-duration"
            type="number"
            min={1}
            step={1}
            value={divergenceDuration}
            onChange={(e) => setDivergenceDuration(Number(e.target.value))}
          />
        </div>

        <div className="modal-actions">
          <button type="button" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
};

export default NotificationChannelsModal;
