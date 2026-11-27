import React, { useState, useEffect } from 'react';
import {
  Tags,
  Plus,
  Edit2,
  Trash2,
  Check,
  X,
  RotateCcw,
  AlertCircle,
  Cake
} from 'lucide-react';
import Modal from '../../components/Modal/Modal';
import {
  subscribeToCategories,
  addFestivalCategory,
  renameFestivalCategory,
  removeFestivalCategory,
  saveFestivalCategories,
  DEFAULT_FESTIVAL_CATEGORIES
} from '../../services/cakeService';
import { useToast } from '../../context/ToastContext';
import styles from './FestivalCategoryManager.module.css';

export default function FestivalCategoryManager({ cakes = [] }) {
  const [categories, setCategories] = useState(DEFAULT_FESTIVAL_CATEGORIES);
  const [newCatName, setNewCatName] = useState('');
  const [editingIndex, setEditingIndex] = useState(-1);
  const [editingValue, setEditingValue] = useState('');
  const [categoryToDelete, setCategoryToDelete] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [isResetConfirmOpen, setIsResetConfirmOpen] = useState(false);

  const toast = useToast();

  useEffect(() => {
    const unsub = subscribeToCategories((cats) => {
      setCategories(cats);
    });
    return () => unsub();
  }, []);

  // Calculate count of cakes per category
  const categoryUsageCount = (catName) => {
    if (!catName || !cakes.length) return 0;
    return cakes.filter(
      (c) => (c.category || '').toLowerCase() === catName.toLowerCase()
    ).length;
  };

  const handleAddCategory = async (e) => {
    e.preventDefault();
    const trimmed = newCatName.trim();
    setErrorMsg('');

    if (!trimmed) {
      setErrorMsg('Please enter a category name.');
      return;
    }

    if (categories.some((c) => c.toLowerCase() === trimmed.toLowerCase())) {
      setErrorMsg(`Category "${trimmed}" already exists.`);
      return;
    }

    setIsSubmitting(true);
    try {
      await addFestivalCategory(trimmed);
      setNewCatName('');
      toast.success(`Category "${trimmed}" added.`);
    } catch (err) {
      setErrorMsg(err.message || 'Failed to add category.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const startEditing = (idx, currentName) => {
    setEditingIndex(idx);
    setEditingValue(currentName);
    setErrorMsg('');
  };

  const cancelEditing = () => {
    setEditingIndex(-1);
    setEditingValue('');
  };

  const handleSaveRename = async (oldName) => {
    const trimmed = editingValue.trim();
    if (!trimmed) {
      setErrorMsg('Category name cannot be empty.');
      return;
    }

    if (trimmed.toLowerCase() === oldName.toLowerCase()) {
      cancelEditing();
      return;
    }

    if (
      categories.some(
        (c) =>
          c.toLowerCase() === trimmed.toLowerCase() &&
          c.toLowerCase() !== oldName.toLowerCase()
      )
    ) {
      setErrorMsg(`Category "${trimmed}" already exists.`);
      return;
    }

    setIsSubmitting(true);
    try {
      await renameFestivalCategory(oldName, trimmed);
      cancelEditing();
      toast.success(`Renamed category to "${trimmed}".`);
    } catch (err) {
      setErrorMsg(err.message || 'Failed to rename category.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!categoryToDelete) return;

    if (categories.length <= 1) {
      toast.error('At least one festival category is required.');
      setCategoryToDelete(null);
      return;
    }

    setIsSubmitting(true);
    try {
      await removeFestivalCategory(categoryToDelete);
      toast.success(`Category "${categoryToDelete}" removed.`);
      setCategoryToDelete(null);
    } catch (err) {
      toast.error('Failed to remove category: ' + err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResetToDefaults = async () => {
    setIsSubmitting(true);
    try {
      await saveFestivalCategories(DEFAULT_FESTIVAL_CATEGORIES);
      setIsResetConfirmOpen(false);
      toast.success('Categories reset to festival standard list.');
    } catch (err) {
      toast.error('Failed to reset categories: ' + err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className={styles.categoryCard}>
      <div className={styles.cardHeader}>
        <div className={styles.headerTitleGroup}>
          <div className={styles.iconBadge}>
            <Tags size={20} />
          </div>
          <div>
            <h2 className={styles.cardTitle}>Festival Categories</h2>
            <p className={styles.cardSub}>
              Manage product categories displayed in the storefront and cake catalogue.
            </p>
          </div>
        </div>

        <div className={styles.headerRight}>
          <span className={styles.countBadge}>
            {categories.length} {categories.length === 1 ? 'Category' : 'Categories'}
          </span>
          <button
            type="button"
            className={styles.resetDefaultsBtn}
            onClick={() => setIsResetConfirmOpen(true)}
            title="Restore default festival categories"
          >
            <RotateCcw size={14} />
            <span>Defaults</span>
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className={styles.errorAlert}>
          <AlertCircle size={16} />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Categories Grid */}
      <div className={styles.categoryList}>
        {categories.map((cat, idx) => {
          const count = categoryUsageCount(cat);
          const isEditing = editingIndex === idx;

          return (
            <div
              key={cat}
              className={`${styles.categoryItem} ${isEditing ? styles.itemEditing : ''}`}
            >
              {isEditing ? (
                <div className={styles.editRow}>
                  <input
                    type="text"
                    value={editingValue}
                    onChange={(e) => setEditingValue(e.target.value)}
                    className={styles.editInput}
                    disabled={isSubmitting}
                    autoFocus
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleSaveRename(cat);
                      if (e.key === 'Escape') cancelEditing();
                    }}
                  />
                  <div className={styles.editActions}>
                    <button
                      type="button"
                      className={styles.saveBtn}
                      onClick={() => handleSaveRename(cat)}
                      disabled={isSubmitting}
                      title="Save name"
                    >
                      <Check size={15} />
                    </button>
                    <button
                      type="button"
                      className={styles.cancelBtn}
                      onClick={cancelEditing}
                      disabled={isSubmitting}
                      title="Cancel"
                    >
                      <X size={15} />
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <div className={styles.catInfo}>
                    <span className={styles.catName}>{cat}</span>
                    <span className={styles.cakeUsage}>
                      <Cake size={12} className={styles.usageIcon} />
                      {count} {count === 1 ? 'cake' : 'cakes'}
                    </span>
                  </div>

                  <div className={styles.catItemActions}>
                    <button
                      type="button"
                      className={styles.actionIconBtn}
                      onClick={() => startEditing(idx, cat)}
                      title={`Rename "${cat}"`}
                    >
                      <Edit2 size={14} />
                    </button>
                    <button
                      type="button"
                      className={`${styles.actionIconBtn} ${styles.deleteIconBtn}`}
                      onClick={() => setCategoryToDelete(cat)}
                      title={`Delete "${cat}"`}
                      disabled={categories.length <= 1}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </>
              )}
            </div>
          );
        })}
      </div>

      {/* Add New Category Form */}
      <form onSubmit={handleAddCategory} className={styles.addCategoryForm}>
        <div className={styles.inputWrapper}>
          <input
            type="text"
            placeholder="Add new category (e.g. Special Dry Fruit, Eggless Delight...)"
            value={newCatName}
            onChange={(e) => {
              setNewCatName(e.target.value);
              if (errorMsg) setErrorMsg('');
            }}
            className={styles.addInput}
            disabled={isSubmitting}
          />
        </div>
        <button
          type="submit"
          className={styles.addBtn}
          disabled={isSubmitting || !newCatName.trim()}
        >
          <Plus size={16} />
          <span>Add Category</span>
        </button>
      </form>

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={Boolean(categoryToDelete)}
        onClose={() => setCategoryToDelete(null)}
        title="Confirm Remove Category"
        variant="danger"
        maxWidth="460px"
      >
        <div className={styles.deleteConfirmModal}>
          <div className={styles.deleteAlertIconWrapper}>
            <AlertCircle size={28} className={styles.deleteAlertIcon} />
          </div>
          <h3 className={styles.deleteConfirmTitle}>
            Remove "{categoryToDelete}"?
          </h3>
          <p className={styles.deleteConfirmDesc}>
            {categoryUsageCount(categoryToDelete) > 0 ? (
              <span>
                There are currently <strong>{categoryUsageCount(categoryToDelete)} cake(s)</strong> assigned to this category.
                Existing cakes will keep their label until edited, but this category will no longer appear in new selection lists.
              </span>
            ) : (
              <span>
                Are you sure you want to remove this category from the festival catalogue list?
              </span>
            )}
          </p>

          <div className={styles.modalActions}>
            <button
              type="button"
              className={styles.modalCancelBtn}
              onClick={() => setCategoryToDelete(null)}
              disabled={isSubmitting}
            >
              Cancel
            </button>
            <button
              type="button"
              className={styles.modalDeleteBtn}
              onClick={handleConfirmDelete}
              disabled={isSubmitting}
            >
              {isSubmitting ? 'Removing...' : 'Yes, Remove Category'}
            </button>
          </div>
        </div>
      </Modal>

      {/* Reset Defaults Confirmation Modal */}
      <Modal
        isOpen={isResetConfirmOpen}
        onClose={() => setIsResetConfirmOpen(false)}
        title="Restore Default Categories"
        maxWidth="460px"
      >
        <div className={styles.resetModalBody}>
          <RotateCcw size={28} className={styles.resetIcon} />
          <h3 className={styles.resetModalTitle}>Restore Standard Festival Categories?</h3>
          <p className={styles.resetModalDesc}>
            This will reset the active category list back to the festival defaults:
          </p>
          <ul className={styles.defaultList}>
            {DEFAULT_FESTIVAL_CATEGORIES.map((c) => (
              <li key={c}>{c}</li>
            ))}
          </ul>
          <div className={styles.modalActions}>
            <button
              type="button"
              className={styles.modalCancelBtn}
              onClick={() => setIsResetConfirmOpen(false)}
              disabled={isSubmitting}
            >
              Cancel
            </button>
            <button
              type="button"
              className={styles.modalPrimaryBtn}
              onClick={handleResetToDefaults}
              disabled={isSubmitting}
            >
              {isSubmitting ? 'Restoring...' : 'Restore Defaults'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
