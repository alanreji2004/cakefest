import React, { useState, useEffect, useMemo, useCallback, memo } from 'react';
import { ArrowUp, ArrowDown, GripVertical, Check, AlertCircle } from 'lucide-react';
import Modal from '../../components/Modal/Modal';
import LoadingSpinner from '../../components/Loading/LoadingSpinner';
import {
  subscribeToCategories,
  updateSectionCakesOrder,
  DEFAULT_FESTIVAL_CATEGORIES
} from '../../services/cakeService';
import { formatCurrency } from '../../utils/currency';
import styles from './CakeManagement.module.css';

const FALLBACK_THUMB = 'https://images.unsplash.com/photo-1578985545062-69928b1d9587?w=100';

function buildSections(cakes, categories) {
  const bucketMap = new Map();
  const labelMap = new Map();

  for (const cat of categories) {
    const trimmed = (cat || '').trim();
    if (!trimmed) continue;
    const lower = trimmed.toLowerCase();
    if (!bucketMap.has(lower)) {
      bucketMap.set(lower, []);
      labelMap.set(lower, trimmed);
    }
  }

  for (const cake of cakes) {
    const rawCat = (cake.category || 'Special').trim() || 'Special';
    const lower = rawCat.toLowerCase();
    if (!bucketMap.has(lower)) {
      bucketMap.set(lower, []);
      labelMap.set(lower, rawCat);
    }
    bucketMap.get(lower).push(cake);
  }

  const result = [];
  for (const [key, list] of bucketMap.entries()) {
    if (list.length > 0) {
      result.push({
        key,
        title: labelMap.get(key),
        cakes: list,
      });
    }
  }
  return result;
}

const ReorderItemRow = memo(function ReorderItemRow({
  cake,
  index,
  isFirst,
  isLast,
  isDragging,
  isSaving,
  onMove,
  onDragStart,
  onDrop,
  onDragEnd,
}) {
  return (
    <div
      draggable={!isSaving}
      onDragStart={() => onDragStart(index)}
      onDragOver={(e) => e.preventDefault()}
      onDrop={() => onDrop(index)}
      onDragEnd={onDragEnd}
      className={`${styles.reorderItemRow} ${isDragging ? styles.reorderItemDragging : ''}`}
    >
      <div className={styles.reorderLeft}>
        <span className={styles.dragHandle} title="Drag to reorder">
          <GripVertical size={16} />
        </span>
        <span className={styles.positionBadge}>{index + 1}</span>
        <img
          src={cake.imageUrl || FALLBACK_THUMB}
          alt={cake.name}
          className={styles.reorderThumb}
          loading="lazy"
          decoding="async"
        />
        <div className={styles.reorderInfo}>
          <strong className={styles.reorderCakeName}>{cake.name}</strong>
          <span className={styles.reorderCakeMeta}>
            {cake.weight} {cake.weightUnit || 'g'} • {formatCurrency(cake.price)}
            {cake.isActive === false ? ' • Deactivated' : ''}
          </span>
        </div>
      </div>

      <div className={styles.reorderControls}>
        <button
          type="button"
          className={styles.moveBtn}
          onClick={() => onMove(index, -1)}
          disabled={isFirst || isSaving}
          title="Move Up"
          aria-label={`Move ${cake.name} up`}
        >
          <ArrowUp size={15} />
        </button>
        <button
          type="button"
          className={styles.moveBtn}
          onClick={() => onMove(index, 1)}
          disabled={isLast || isSaving}
          title="Move Down"
          aria-label={`Move ${cake.name} down`}
        >
          <ArrowDown size={15} />
        </button>
      </div>
    </div>
  );
});

function ReorderModalContent({ onClose, cakes, categories, isLoading, onOrderSaved }) {
  const sections = useMemo(() => buildSections(cakes, categories), [cakes, categories]);
  const [selectedSectionKey, setSelectedSectionKey] = useState(() => sections[0]?.key || '');
  const [orderedItems, setOrderedItems] = useState(() => sections[0]?.cakes || []);
  const [draggedIndex, setDraggedIndex] = useState(null);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');

  const activeSection = useMemo(() => {
    if (sections.length === 0) return null;
    return sections.find((s) => s.key === selectedSectionKey) || sections[0];
  }, [sections, selectedSectionKey]);

  const handleSelectSection = useCallback(
    (sectionKey) => {
      setSelectedSectionKey(sectionKey);
      const found = sections.find((s) => s.key === sectionKey);
      setOrderedItems(found ? found.cakes : []);
      setError('');
    },
    [sections]
  );

  const moveItem = useCallback((index, delta) => {
    setOrderedItems((prev) => {
      const targetIndex = index + delta;
      if (targetIndex < 0 || targetIndex >= prev.length) return prev;
      const next = [...prev];
      const [moved] = next.splice(index, 1);
      next.splice(targetIndex, 0, moved);
      return next;
    });
  }, []);

  const handleDragStart = useCallback((index) => {
    setDraggedIndex(index);
  }, []);

  const handleDragEnd = useCallback(() => {
    setDraggedIndex(null);
  }, []);

  const handleDrop = useCallback(
    (dropIndex) => {
      setDraggedIndex((currDragged) => {
        if (currDragged === null || currDragged === dropIndex) {
          return null;
        }
        setOrderedItems((prev) => {
          const next = [...prev];
          const [moved] = next.splice(currDragged, 1);
          next.splice(dropIndex, 0, moved);
          return next;
        });
        return null;
      });
    },
    []
  );

  const handleSave = async () => {
    if (!activeSection || orderedItems.length === 0) {
      onClose();
      return;
    }

    setError('');
    setIsSaving(true);
    try {
      const orderedIds = orderedItems.map((c) => c.id || c.cakeId);
      await updateSectionCakesOrder(activeSection.title, orderedIds);
      if (onOrderSaved) {
        onOrderSaved(activeSection.title);
      }
      onClose();
    } catch (err) {
      console.error('Failed to save cake order:', err);
      setError(err.message || 'Failed to save section order.');
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <div className={styles.reorderLoadingBox}>
        <LoadingSpinner message="Loading sections and cake list..." size="medium" />
      </div>
    );
  }

  return (
    <div className={styles.reorderModalBody}>
      <p className={styles.reorderIntro}>
        Select a festival section below and arrange the cakes in the exact order customers will see on the homepage.
      </p>

      {error && (
        <div className={styles.formAlert}>
          <AlertCircle size={16} />
          <span>{error}</span>
        </div>
      )}

      {sections.length === 0 ? (
        <div className={styles.emptyReorder}>
          No cakes available to reorder yet.
        </div>
      ) : (
        <>
          {/* Section Tabs */}
          <div className={styles.reorderTabs}>
            {sections.map((section) => {
              const isSelected = activeSection?.key === section.key;
              return (
                <button
                  key={section.key}
                  type="button"
                  className={`${styles.reorderTabBtn} ${isSelected ? styles.reorderTabActive : ''}`}
                  onClick={() => handleSelectSection(section.key)}
                  disabled={isSaving}
                >
                  <span>{section.title}</span>
                  <span className={styles.reorderTabCount}>{section.cakes.length}</span>
                </button>
              );
            })}
          </div>

          {/* Draggable / Arrow-Button Reorder List */}
          <div className={styles.reorderList}>
            {orderedItems.map((cake, index) => {
              const cakeId = cake.id || cake.cakeId;
              return (
                <ReorderItemRow
                  key={cakeId}
                  cake={cake}
                  index={index}
                  isFirst={index === 0}
                  isLast={index === orderedItems.length - 1}
                  isDragging={draggedIndex === index}
                  isSaving={isSaving}
                  onMove={moveItem}
                  onDragStart={handleDragStart}
                  onDrop={handleDrop}
                  onDragEnd={handleDragEnd}
                />
              );
            })}
          </div>
        </>
      )}

      <div className={styles.modalActions}>
        <button
          type="button"
          className={styles.cancelBtn}
          onClick={onClose}
          disabled={isSaving}
        >
          Cancel
        </button>
        <button
          type="button"
          className={styles.saveBtn}
          onClick={handleSave}
          disabled={isSaving || orderedItems.length === 0}
        >
          <Check size={16} style={{ marginRight: 6, verticalAlign: 'middle' }} />
          <span>{isSaving ? 'Saving Order...' : `Save "${activeSection?.title || 'Section'}" Order`}</span>
        </button>
      </div>
    </div>
  );
}

export default function CakeReorderModal({
  isOpen,
  onClose,
  cakes = [],
  categories: categoriesProp = null,
  isLoading: isLoadingProp = false,
  onOrderSaved
}) {
  const [subscribedCategories, setSubscribedCategories] = useState(DEFAULT_FESTIVAL_CATEGORIES);
  const [loadingSub, setLoadingSub] = useState(true);

  useEffect(() => {
    if (categoriesProp && categoriesProp.length > 0) return undefined;
    const unsub = subscribeToCategories((cats) => {
      if (Array.isArray(cats) && cats.length > 0) {
        setSubscribedCategories(cats);
      }
      setLoadingSub(false);
    });
    return () => unsub();
  }, [categoriesProp]);

  const categories = categoriesProp && categoriesProp.length > 0 ? categoriesProp : subscribedCategories;
  const isModalLoading = isLoadingProp || (!categoriesProp && loadingSub);

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Reorder Cakes Under Section"
      maxWidth="620px"
    >
      {isOpen && (
        <ReorderModalContent
          onClose={onClose}
          cakes={cakes}
          categories={categories}
          isLoading={isModalLoading}
          onOrderSaved={onOrderSaved}
        />
      )}
    </Modal>
  );
}
