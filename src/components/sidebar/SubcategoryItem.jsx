export default function SubcategoryItem({ subcategory, isSelected, onSelect }) {
  return (
    <button
      type="button"
      onClick={() => onSelect(subcategory)}
      className={`w-full flex items-center justify-between gap-2 pl-9 pr-3 py-1.5 rounded-lg text-left text-xs transition-colors ${
        isSelected
          ? 'bg-[#E8F4EC] text-[#174C35] font-semibold shadow-xs'
          : 'text-emerald-100/85 hover:bg-white/10 hover:text-white'
      }`}
    >
      <span className="truncate">{subcategory.name}</span>
      <span
        className={`shrink-0 text-[11px] px-1.5 py-0.5 rounded-full tabular-nums ${
          isSelected ? 'bg-[#174C35]/15 text-[#174C35] font-semibold' : 'bg-white/10 text-emerald-100/80'
        }`}
      >
        {subcategory.product_count ?? 0}
      </span>
    </button>
  );
}
