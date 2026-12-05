import { getExpiryStatus, getStockStatus } from '../../utils/formatters';

export default function StockStatusBadge({ availableStock, minStockLevel = 10, nearestExpiryDate = null }) {
  const status = getStockStatus(availableStock, minStockLevel);
  const expiry = nearestExpiryDate ? getExpiryStatus(nearestExpiryDate) : null;

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span
        className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium border ${status.badgeClass}`}
      >
        <span className={`w-1.5 h-1.5 rounded-full ${status.dotClass}`} />
        {status.label}
      </span>
      {expiry && (expiry.key === 'EXPIRED' || expiry.key === 'EXPIRING_30' || expiry.key === 'EXPIRING_60') && (
        <span
          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium border ${expiry.badgeClass}`}
        >
          {expiry.key === 'EXPIRED' ? 'Expired' : `Exp: ${expiry.label}`}
        </span>
      )}
    </div>
  );
}
