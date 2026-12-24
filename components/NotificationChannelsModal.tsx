import React, { useState } from 'react';
import { maskSecret } from '../utils/maskSecret';

interface NotificationChannelsModalProps {
  isOpen: boolean;
  onClose: () => void;
  webhookUrl?: string;
  webhookSecret?: string;
}

type ChangeDirection = 'up' | 'down' | 'both';

const NotificationChannelsModal: React.FC<NotificationChannelsModalProps> = ({
  isOpen,
  onClose,
  webhookUrl,
  webhookSecret,
}) => {
  const [showSecret, setShowSecret] = useState(false);
  const [divergenceThreshold, setDivergenceThreshold] = useState(5);
  const [divergenceDuration, setDivergenceDuration] = useState(5);
  const [changeWindow, setChangeWindow] = useState(60);
  const [changePercent, setChangePercent] = useState(5);
  const [changeDirection, setChangeDirection] = useState<ChangeDirection>('both');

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

        <div className="channel-field">
          <label htmlFor="change-window">
            Percent change window (minutes)
          </label>
          <input
            id="change-window"
            type="number"
            min={1}
            step={1}
            value={changeWindow}
            onChange={(e) => setChangeWindow(Number(e.target.value))}
          />
        </div>

        <div className="channel-field">
          <label htmlFor="change-percent">
            Percent change threshold (%)
          </label>
          <input
            id="change-percent"
            type="number"
            min={0}
            step={0.1}
            value={changePercent}
            onChange={(e) => setChangePercent(Number(e.target.value))}
          />
        </div>

        <div className="channel-field">
          <label htmlFor="change-direction">Percent change direction</label>
          <select
            id="change-direction"
            value={changeDirection}
            onChange={(e) =>
              setChangeDirection(e.target.value as ChangeDirection)
            }
          >
            <option value="both">Both</option>
            <option value="up">Up</option>
            <option value="down">Down</option>
          </select>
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
