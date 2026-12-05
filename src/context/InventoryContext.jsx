import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { categoryService } from '../services/categoryService';
import { useAuth } from './AuthContext';

const InventoryContext = createContext(null);

export function InventoryProvider({ children }) {
  const { session } = useAuth();
  const [categories, setCategories] = useState([]);
  const [categoriesLoading, setCategoriesLoading] = useState(false);
  const [schemaError, setSchemaError] = useState('');
  const [inventoryVersion, setInventoryVersion] = useState(0);

  // Global Add Item Modal state (can be triggered from anywhere)
  const [addItemOpen, setAddItemOpen] = useState(false);
  const [addItemPreset, setAddItemPreset] = useState({ categoryId: '', subcategoryId: '' });

  const refreshCategories = useCallback(async () => {
    if (!session) return;
    setCategoriesLoading(true);
    try {
      const tree = await categoryService.fetchCategoriesTree();
      setCategories(tree);
      setSchemaError('');
    } catch (err) {
      console.error('Failed to load category tree:', err);
      setSchemaError(err?.message || 'Failed to load database schema');
    } finally {
      setCategoriesLoading(false);
    }
  }, [session]);

  useEffect(() => {
    if (session) {
      refreshCategories();
    } else {
      setCategories([]);
    }
  }, [session, refreshCategories]);

  const notifyInventoryChanged = useCallback(async () => {
    setInventoryVersion((v) => v + 1);
    await refreshCategories();
  }, [refreshCategories]);

  const openAddItemModal = useCallback((categoryId = '', subcategoryId = '') => {
    setAddItemPreset({ categoryId: categoryId || '', subcategoryId: subcategoryId || '' });
    setAddItemOpen(true);
  }, []);

  const closeAddItemModal = useCallback(() => {
    setAddItemOpen(false);
  }, []);

  return (
    <InventoryContext.Provider
      value={{
        categories,
        categoriesLoading,
        schemaError,
        refreshCategories,
        inventoryVersion,
        notifyInventoryChanged,
        addItemOpen,
        addItemPreset,
        openAddItemModal,
        closeAddItemModal,
      }}
    >
      {children}
    </InventoryContext.Provider>
  );
}

export function useInventory() {
  const ctx = useContext(InventoryContext);
  if (!ctx) throw new Error('useInventory must be used inside InventoryProvider');
  return ctx;
}
