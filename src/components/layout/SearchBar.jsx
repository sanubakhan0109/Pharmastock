import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Loader2, Package, Search, X } from 'lucide-react';
import { productService } from '../../services/productService';
import { formatCurrency } from '../../utils/formatters';

export default function SearchBar() {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const containerRef = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      setResults([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    const timer = setTimeout(async () => {
      try {
        const data = await productService.searchProductsGlobal(trimmed, 12);
        setResults(data);
        setOpen(true);
      } catch (err) {
        console.error('Search error:', err);
        setResults([]);
      } finally {
        setLoading(false);
      }
    }, 200);

    return () => clearTimeout(timer);
  }, [query]);

  const handleClear = () => {
    setQuery('');
    setResults([]);
    setOpen(false);
  };

  const handleSelect = (product) => {
    setOpen(false);
    navigate(`/products/${product.id}`);
  };

  return (
    <div ref={containerRef} className="relative flex-1 max-w-2xl">
      <div className="relative flex items-center">
        <Search className="w-4 h-4 text-[#7B8580] absolute left-3.5 pointer-events-none" />
        <input
          type="text"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            if (e.target.value.trim()) setOpen(true);
          }}
          onFocus={() => {
            if (query.trim()) setOpen(true);
          }}
          placeholder="Search medicines, products, brands..."
          aria-label="Search medicines, products, brands"
          className="w-full pl-10 pr-9 py-2.5 bg-[#F8FAF9] border border-gray-200 rounded-xl text-sm text-[#202A25] placeholder:text-[#7B8580] focus:outline-none focus:ring-2 focus:ring-[#2E8054]/30 focus:border-[#2E8054] focus:bg-white transition-all"
        />
        {loading ? (
          <Loader2 className="w-4 h-4 text-[#2E8054] animate-spin absolute right-3" />
        ) : (
          query && (
            <button
              type="button"
              onClick={handleClear}
              aria-label="Clear search"
              className="absolute right-2.5 p-1 rounded-md text-gray-400 hover:text-gray-700 hover:bg-gray-100"
            >
              <X className="w-4 h-4" />
            </button>
          )
        )}
      </div>

      {/* Live Dropdown Results */}
      {open && query.trim() && (
        <div className="absolute left-0 right-0 mt-2 bg-white rounded-2xl border border-gray-200 shadow-xl z-40 max-h-96 overflow-y-auto">
          {loading && results.length === 0 ? (
            <div className="p-6 text-center text-sm text-[#7B8580]">Searching inventory...</div>
          ) : results.length === 0 ? (
            <div className="p-6 text-center">
              <Package className="w-8 h-8 text-gray-300 mx-auto mb-2" />
              <p className="text-sm font-medium text-[#202A25]">No matching products found</p>
              <p className="text-xs text-[#7B8580] mt-1">
                No items matched &ldquo;{query.trim()}&rdquo; across any category or subcategory.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-gray-100">
              <div className="px-4 py-2 bg-[#F8FAF9] text-[11px] font-semibold uppercase tracking-wider text-[#7B8580]">
                {results.length} matching item{results.length === 1 ? '' : 's'}
              </div>
              {results.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelect(item)}
                  className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-[#E8F4EC]/50 transition-colors"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-[#202A25] truncate">{item.name}</span>
                      {item.brand && (
                        <span className="text-xs px-2 py-0.5 rounded-full bg-gray-100 text-[#7B8580] shrink-0">
                          {item.brand}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#7B8580] truncate mt-0.5">
                      {item.generic_name ? `${item.generic_name} • ` : ''}
                      {item.category_name} &rsaquo; {item.subcategory_name}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-sm font-semibold text-[#174C35]">
                      {formatCurrency(item.selling_price)}
                    </div>
                    <div
                      className={`text-xs font-medium ${
                        item.available_stock <= 0
                          ? 'text-red-600'
                          : item.available_stock <= item.minimum_stock_level
                            ? 'text-amber-600'
                            : 'text-[#2E8054]'
                      }`}
                    >
                      {item.available_stock} {item.unit_type}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
