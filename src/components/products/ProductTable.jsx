import { Link } from 'react-router-dom';
import { Edit2, Eye, Package, Trash2 } from 'lucide-react';
import { formatCurrency, formatDate } from '../../utils/formatters';
import StockStatusBadge from '../common/StockStatusBadge';

export default function ProductTable({
  products,
  loading,
  onEdit,
  onDelete,
  emptyTitle = 'No products found',
  emptyDescription = 'Add a new item or adjust your filters to see inventory here.',
}) {
  if (loading) {
    return (
      <div className="bg-white rounded-2xl border border-gray-200 p-6 space-y-3">
        {[1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="h-12 rounded-xl bg-gray-100 animate-pulse" />
        ))}
      </div>
    );
  }

  if (!products || products.length === 0) {
    return (
      <div className="bg-white rounded-2xl border border-gray-200 p-10 text-center">
        <div className="w-12 h-12 rounded-2xl bg-[#E8F4EC] text-[#174C35] flex items-center justify-center mx-auto mb-3">
          <Package className="w-6 h-6" />
        </div>
        <h3 className="text-base font-semibold text-[#202A25]">{emptyTitle}</h3>
        <p className="text-sm text-[#7B8580] mt-1 max-w-md mx-auto">{emptyDescription}</p>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-2xl border border-gray-200 shadow-xs overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-[#F8FAF9] border-b border-gray-200 text-[11px] font-semibold uppercase tracking-wider text-[#7B8580]">
              <th className="py-3.5 px-4">Product Name</th>
              <th className="py-3.5 px-4">Brand</th>
              <th className="py-3.5 px-4">Category</th>
              <th className="py-3.5 px-4 text-right">Available Qty</th>
              <th className="py-3.5 px-4 text-right">Purchase Price</th>
              <th className="py-3.5 px-4 text-right">Selling Price</th>
              <th className="py-3.5 px-4">Expiry Date</th>
              <th className="py-3.5 px-4">Stock Status</th>
              <th className="py-3.5 px-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100 text-sm">
            {products.map((product) => (
              <tr key={product.id} className="hover:bg-[#F8FAF9]/80 transition-colors">
                <td className="py-3 px-4">
                  <div className="flex items-center gap-3">
                    {product.image_url ? (
                      <img
                        src={product.image_url}
                        alt={product.name}
                        className="w-9 h-9 rounded-lg object-cover border border-gray-200 shrink-0"
                      />
                    ) : (
                      <div className="w-9 h-9 rounded-lg bg-[#E8F4EC] text-[#174C35] flex items-center justify-center shrink-0">
                        <Package className="w-4 h-4" />
                      </div>
                    )}
                    <div className="min-w-0">
                      <Link
                        to={`/products/${product.id}`}
                        className="font-semibold text-[#202A25] hover:text-[#2E8054] transition-colors block truncate max-w-[220px]"
                      >
                        {product.name}
                      </Link>
                      {product.generic_name && (
                        <span className="text-xs text-[#7B8580] block truncate max-w-[220px]">
                          {product.generic_name}
                        </span>
                      )}
                    </div>
                  </div>
                </td>
                <td className="py-3 px-4 text-[#202A25]">{product.brand || '—'}</td>
                <td className="py-3 px-4">
                  <div className="text-xs font-medium text-[#202A25]">{product.category_name}</div>
                  <div className="text-[11px] text-[#7B8580]">{product.subcategory_name}</div>
                </td>
                <td className="py-3 px-4 text-right font-semibold tabular-nums">
                  {product.available_stock}{' '}
                  <span className="text-xs font-normal text-[#7B8580]">{product.unit_type}</span>
                </td>
                <td className="py-3 px-4 text-right tabular-nums text-[#7B8580]">
                  {formatCurrency(product.purchase_price)}
                </td>
                <td className="py-3 px-4 text-right tabular-nums font-medium text-[#202A25]">
                  {formatCurrency(product.selling_price)}
                </td>
                <td className="py-3 px-4 text-xs text-[#202A25] whitespace-nowrap">
                  {formatDate(product.nearest_expiry_date)}
                </td>
                <td className="py-3 px-4">
                  <StockStatusBadge
                    availableStock={product.available_stock}
                    minStockLevel={product.minimum_stock_level}
                    nearestExpiryDate={product.nearest_expiry_date}
                  />
                </td>
                <td className="py-3 px-4 text-right">
                  <div className="inline-flex items-center justify-end gap-1">
                    <Link
                      to={`/products/${product.id}`}
                      title="View Details & Batches"
                      className="p-1.5 rounded-lg text-[#7B8580] hover:text-[#174C35] hover:bg-[#E8F4EC] transition-colors"
                    >
                      <Eye className="w-4 h-4" />
                    </Link>
                    {onEdit && (
                      <button
                        type="button"
                        onClick={() => onEdit(product)}
                        title="Edit Product"
                        className="p-1.5 rounded-lg text-[#7B8580] hover:text-[#2E8054] hover:bg-[#E8F4EC] transition-colors"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                    )}
                    {onDelete && (
                      <button
                        type="button"
                        onClick={() => onDelete(product)}
                        title="Delete Product"
                        className="p-1.5 rounded-lg text-[#7B8580] hover:text-red-600 hover:bg-red-50 transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
