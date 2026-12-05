import { ArrowUpDown, Filter, Search } from 'lucide-react';

export default function ProductFilters({
  search,
  onSearchChange,
  stockFilter,
  onStockFilterChange,
  sortBy,
  onSortByChange,
}) {
  return (
    <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
      <div className="relative flex-1 max-w-sm">
        <Search className="w-4 h-4 text-[#7B8580] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Filter items in this view..."
          className="w-full pl-9 pr-3 py-2 rounded-xl border border-gray-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#2E8054]/25 focus:border-[#2E8054]"
        />
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        <div className="flex items-center gap-1.5 bg-white border border-gray-200 rounded-xl px-2.5 py-1.5">
          <Filter className="w-3.5 h-3.5 text-[#7B8580]" />
          <select
            value={stockFilter}
            onChange={(e) => onStockFilterChange(e.target.value)}
            aria-label="Filter by stock status"
            className="text-xs font-medium text-[#202A25] bg-transparent focus:outline-none"
          >
            <option value="ALL">All Stock Status</option>
            <option value="IN_STOCK">In Stock</option>
            <option value="LOW_STOCK">Low Stock</option>
            <option value="OUT_OF_STOCK">Out of Stock</option>
          </select>
        </div>

        <div className="flex items-center gap-1.5 bg-white border border-gray-200 rounded-xl px-2.5 py-1.5">
          <ArrowUpDown className="w-3.5 h-3.5 text-[#7B8580]" />
          <select
            value={sortBy}
            onChange={(e) => onSortByChange(e.target.value)}
            aria-label="Sort products"
            className="text-xs font-medium text-[#202A25] bg-transparent focus:outline-none"
          >
            <option value="created_at_desc">Newest First</option>
            <option value="name_asc">Name (A–Z)</option>
            <option value="name_desc">Name (Z–A)</option>
            <option value="stock_asc">Stock (Low–High)</option>
            <option value="stock_desc">Stock (High–Low)</option>
            <option value="price_asc">Price (Low–High)</option>
            <option value="price_desc">Price (High–Low)</option>
          </select>
        </div>
      </div>
    </div>
  );
}
