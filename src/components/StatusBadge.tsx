import React from 'react';
import { BillStatus } from '../types/pos';

const STATUS_CONFIG: Record<
  BillStatus,
  { label: string; className: string }
> = {
  draft: { label: 'Draft', className: 'badge badge-draft' },
  sent: { label: 'Sent / Due', className: 'badge badge-sent' },
  partial: { label: 'Part Paid', className: 'badge badge-partial' },
  paid: { label: 'Paid', className: 'badge badge-paid' },
  overdue: { label: 'Overdue', className: 'badge badge-overdue' },
};

export const StatusBadge: React.FC<{ status: BillStatus }> = ({ status }) => {
  const cfg = STATUS_CONFIG[status] || STATUS_CONFIG.draft;
  return <span className={cfg.className}>{cfg.label}</span>;
};
