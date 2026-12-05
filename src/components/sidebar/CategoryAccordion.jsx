import { ChevronDown, ChevronRight } from 'lucide-react';
import { CategoryIcon } from '../../utils/icons';
import SubcategoryItem from './SubcategoryItem';

export default function CategoryAccordion({
  category,
  isExpanded,
  selectedCategoryId,
  selectedSubcategoryId,
  onToggleExpand,
  onSelectCategory,
  onSelectSubcategory,
}) {
  const isCategorySelected = selectedCategoryId === category.id && !selectedSubcategoryId;
  const hasSelectedChild = selectedCategoryId === category.id && Boolean(selectedSubcategoryId);

  return (
    <div className="space-y-0.5">
      <div
        className={`flex items-center rounded-xl transition-colors ${
          isCategorySelected
            ? 'bg-[#E8F4EC] text-[#174C35] font-semibold shadow-xs'
            : hasSelectedChild
              ? 'bg-white/12 text-white font-medium'
              : 'text-white/90 hover:bg-white/10'
        }`}
      >
        <button
          type="button"
          onClick={() => {
            onSelectCategory(category);
            if (!isExpanded) onToggleExpand(category.id);
          }}
          className="flex-1 flex items-center gap-2.5 px-3 py-2 text-left text-sm min-w-0"
        >
          <CategoryIcon
            name={category.icon}
            className={`w-4 h-4 shrink-0 ${
              isCategorySelected ? 'text-[#174C35]' : 'text-emerald-200'
            }`}
          />
          <span className="truncate flex-1">{category.name}</span>
          <span
            className={`text-[11px] px-1.5 py-0.5 rounded-full tabular-nums shrink-0 ${
              isCategorySelected
                ? 'bg-[#174C35]/15 text-[#174C35] font-semibold'
                : 'bg-white/10 text-emerald-100/80'
            }`}
          >
            {category.product_count ?? 0}
          </span>
        </button>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleExpand(category.id);
          }}
          aria-label={isExpanded ? `Collapse ${category.name}` : `Expand ${category.name}`}
          className={`p-2 rounded-r-xl transition-colors ${
            isCategorySelected ? 'text-[#174C35] hover:bg-[#174C35]/10' : 'text-emerald-200 hover:bg-white/10'
          }`}
        >
          {isExpanded ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
        </button>
      </div>

      <div className="accordion-content" data-open={isExpanded ? 'true' : 'false'}>
        <div className="accordion-inner">
          <div className="py-1 space-y-0.5">
            {category.subcategories?.length > 0 ? (
              category.subcategories.map((sub) => (
                <SubcategoryItem
                  key={sub.id}
                  subcategory={sub}
                  isSelected={selectedSubcategoryId === sub.id}
                  onSelect={(s) => onSelectSubcategory(category, s)}
                />
              ))
            ) : (
              <p className="pl-9 pr-3 py-1 text-[11px] text-emerald-200/60 italic">No subcategories</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
