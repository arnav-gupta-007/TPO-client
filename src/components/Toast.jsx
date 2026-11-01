import { useEffect } from 'react';
import { Check, X } from 'lucide-react';

export default function Toast({ message, onClose }) {
  useEffect(() => {
    if (!message) return undefined;
    const timer = window.setTimeout(onClose, 3600);
    return () => window.clearTimeout(timer);
  }, [message, onClose]);

  if (!message) return null;
  return <div className="success-toast" role="status" aria-live="polite">
    <span className="success-toast-icon"><Check size={16} strokeWidth={2.5}/></span>
    <span className="success-toast-message">{message}</span>
    <button type="button" className="success-toast-close" onClick={onClose} aria-label="Dismiss notification"><X size={15}/></button>
  </div>;
}
