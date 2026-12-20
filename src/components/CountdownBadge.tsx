import React from 'react';
import { AlertTriangle, CheckCircle2, Clock, Leaf, XCircle } from 'lucide-react';
import { ExpiryStatus } from '../types';
import { getExpiryMeta } from '../utils/expiry';

export function CountdownBadge({
  status,
  label,
}: {
  status?: ExpiryStatus;
  label: string;
}) {
  const meta = getExpiryMeta(status);

  let icon = <Leaf className="h-3.5 w-3.5 shrink-0" />;
  if (status === 'expired') icon = <XCircle className="h-3.5 w-3.5 shrink-0" />;
  else if (status === 'expiring_today' || status === 'expiring_1') {
    icon = <AlertTriangle className="h-3.5 w-3.5 shrink-0" />;
  } else if (status === 'expiring_3' || status === 'expiring_7') {
    icon = <Clock className="h-3.5 w-3.5 shrink-0" />;
  } else if (status === 'consumed') {
    icon = <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />;
  }

  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-semibold tabular-nums whitespace-nowrap shrink-0 ${meta.textClass}`}>
      {icon}
      <span>{label}</span>
    </span>
  );
}
