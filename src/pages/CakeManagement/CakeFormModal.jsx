import React, { useState, useEffect } from 'react';
import { AlertCircle, Link as LinkIcon } from 'lucide-react';
import Modal from '../../components/Modal/Modal';
import { validateCakeData } from '../../utils/validation';
import { subscribeToCategories, DEFAULT_FESTIVAL_CATEGORIES } from '../../services/cakeService';
import styles from './CakeManagement.module.css';

export default function CakeFormModal({
  isOpen,
  onClose,
  onSave,
  initialData = null,
  categories: categoriesProp = null
}) {
  const isEditing = Boolean(initialData && (initialData.id || initialData.cakeId));

  const [subscribedCategories, setSubscribedCategories] = useState(DEFAULT_FESTIVAL_CATEGORIES);
  const categories = categoriesProp && categoriesProp.length > 0 ? categoriesProp : subscribedCategories;
  const [name, setName] = useState('');
  const [weight, setWeight] = useState('');
  const [weightUnit, setWeightUnit] = useState('g');
  const [price, setPrice] = useState('');
  const [category, setCategory] = useState(DEFAULT_FESTIVAL_CATEGORIES[0] || 'Plum Cake');
  const [description, setDescription] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [availableCount, setAvailableCount] = useState('');
  const [imageUrl, setImageUrl] = useState('');

  const [errors, setErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (categoriesProp && categoriesProp.length > 0) return undefined;
    const unsub = subscribeToCategories((cats) => {
      if (cats && cats.length > 0) {
        setSubscribedCategories(cats);
      }
    });
    return () => unsub();
  }, [categoriesProp]);

  useEffect(() => {
    if (initialData) {
      setName(initialData.name || '');
      setWeight(initialData.weight !== undefined ? String(initialData.weight) : '');
      setWeightUnit(initialData.weightUnit || 'g');
      setPrice(initialData.price !== undefined ? String(initialData.price) : '');
      setCategory(initialData.category || categories[0] || 'Plum Cake');
      setDescription(initialData.description || '');
      setIsActive(initialData.isActive !== false);
      setAvailableCount(
        initialData.availableCount !== undefined && initialData.availableCount !== null
          ? String(initialData.availableCount)
          : ''
      );
      setImageUrl(initialData.imageUrl || '');
    } else {
      setName('');
      setWeight('500');
      setWeightUnit('g');
      setPrice('350');
      setCategory(categories[0] || 'Plum Cake');
      setDescription('');
      setIsActive(true);
      setAvailableCount('');
      setImageUrl('');
    }
    setErrors({});
  }, [initialData, isOpen, categories]);

  const handleSubmit = async (e) => {
    e.preventDefault();

    const parsedCount = availableCount.trim() === '' ? null : Math.max(0, parseInt(availableCount, 10));

    const payload = {
      name,
      weight,
      weightUnit,
      price,
      category,
      description,
      availableCount: parsedCount,
      isActive: parsedCount !== null && parsedCount === 0 ? false : isActive,
      imageUrl: imageUrl.trim(),
    };

    const validation = validateCakeData(payload);
    if (!validation.isValid) {
      setErrors(validation.errors);
      return;
    }

    setErrors({});
    setIsSubmitting(true);

    try {
      await onSave(payload);
      onClose();
    } catch (err) {
      console.error('Error saving cake:', err);
      setErrors({ form: err.message || 'Failed to save cake data.' });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEditing ? `Edit Cake: ${initialData?.name}` : 'Add New Festival Cake'}
      maxWidth="600px"
    >
      <form onSubmit={handleSubmit} className={styles.modalForm} noValidate>
        {errors.form && (
          <div className={styles.formAlert}>
            <AlertCircle size={16} />
            <span>{errors.form}</span>
          </div>
        )}

        {/* Cake Name */}
        <div className={styles.formGroup}>
          <label htmlFor="cakeName" className={styles.label}>
            Cake Name <span className={styles.required}>*</span>
          </label>
          <input
            id="cakeName"
            type="text"
            placeholder="e.g. Traditional St. Mary's Plum Cake"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className={`${styles.input} ${errors.name ? styles.inputError : ''}`}
            disabled={isSubmitting}
            autoFocus
          />
          {errors.name && <span className={styles.fieldError}>{errors.name}</span>}
        </div>

        {/* Weight, Unit & Price */}
        <div className={styles.formRow}>
          <div className={styles.formGroup}>
            <label htmlFor="cakeWeight" className={styles.label}>
              Weight <span className={styles.required}>*</span>
            </label>
            <input
              id="cakeWeight"
              type="number"
              step="any"
              min="1"
              placeholder="e.g. 500"
              value={weight}
              onChange={(e) => setWeight(e.target.value)}
              className={`${styles.input} ${errors.weight ? styles.inputError : ''}`}
              disabled={isSubmitting}
            />
            {errors.weight && <span className={styles.fieldError}>{errors.weight}</span>}
          </div>

          <div className={styles.formGroup}>
            <label htmlFor="weightUnit" className={styles.label}>
              Weight Unit <span className={styles.required}>*</span>
            </label>
            <select
              id="weightUnit"
              value={weightUnit}
              onChange={(e) => setWeightUnit(e.target.value)}
              className={styles.select}
              disabled={isSubmitting}
            >
              <option value="g">Grams (g)</option>
              <option value="kg">Kilograms (kg)</option>
            </select>
          </div>

          <div className={styles.formGroup}>
            <label htmlFor="cakePrice" className={styles.label}>
              Price (₹) <span className={styles.required}>*</span>
            </label>
            <input
              id="cakePrice"
              type="number"
              min="1"
              placeholder="e.g. 350"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              className={`${styles.input} ${errors.price ? styles.inputError : ''}`}
              disabled={isSubmitting}
            />
            {errors.price && <span className={styles.fieldError}>{errors.price}</span>}
          </div>
        </div>

        {/* Category, Stock Limit & Status */}
        <div className={styles.formRow}>
          <div className={styles.formGroup}>
            <label htmlFor="cakeCategory" className={styles.label}>
              Festival Category
            </label>
            <select
              id="cakeCategory"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className={styles.select}
              disabled={isSubmitting}
            >
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
              {/* Fallback option if cake has a custom or legacy category not in active list */}
              {category && !categories.includes(category) && (
                <option value={category}>{category}</option>
              )}
            </select>
          </div>

          <div className={styles.formGroup}>
            <label htmlFor="cakeStock" className={styles.label}>
              Stock Limit (Units Available)
            </label>
            <input
              id="cakeStock"
              type="number"
              min="0"
              placeholder="Blank = Unlimited"
              value={availableCount}
              onChange={(e) => {
                const val = e.target.value;
                setAvailableCount(val);
                // If admin restocks an inactive cake (> 0), automatically switch to Active
                if (parseInt(val, 10) > 0 && !isActive) {
                  setIsActive(true);
                }
              }}
              className={`${styles.input} ${errors.availableCount ? styles.inputError : ''}`}
              disabled={isSubmitting}
            />
            {errors.availableCount && <span className={styles.fieldError}>{errors.availableCount}</span>}
          </div>

          <div className={styles.formGroup}>
            <label htmlFor="cakeStatus" className={styles.label}>
              Catalogue Status
            </label>
            <select
              id="cakeStatus"
              value={isActive ? 'true' : 'false'}
              onChange={(e) => setIsActive(e.target.value === 'true')}
              className={styles.select}
              disabled={isSubmitting}
            >
              <option value="true">Active (Visible in Storefront)</option>
              <option value="false">Deactivated (Hidden / Out of Stock)</option>
            </select>
          </div>
        </div>

        <div className={styles.formStockHint}>
          <span>💡 Tip: Leave stock blank for unlimited cakes. If a number is specified, units decrement atomically with customer orders and automatically deactivate to "Out of Stock" when 0. Adding count here reactivates and re-opens the cake.</span>
        </div>

        {/* Image Link Only */}
        <div className={styles.formGroup}>
          <label htmlFor="cakeImageUrl" className={styles.label}>
            <div className={styles.labelWithIcon}>
              <LinkIcon size={14} />
              <span>Cake Image Link (URL only)</span>
            </div>
          </label>
          <input
            id="cakeImageUrl"
            type="url"
            placeholder="https://example.com/cake-image.jpg"
            value={imageUrl}
            onChange={(e) => setImageUrl(e.target.value)}
            className={styles.input}
            disabled={isSubmitting}
          />
          <span className={styles.helperText}>
            Direct image link only. Paste a valid HTTPS image URL from your hosting or image source.
          </span>

          {imageUrl && (
            <div className={styles.imageLinkPreview}>
              <img
                src={imageUrl}
                alt="Cake Preview"
                className={styles.previewThumbnail}
                onError={(e) => {
                  e.currentTarget.style.display = 'none';
                }}
                onLoad={(e) => {
                  e.currentTarget.style.display = 'block';
                }}
              />
              <span className={styles.previewTag}>Live Link Preview</span>
            </div>
          )}
        </div>

        {/* Description */}
        <div className={styles.formGroup}>
          <label htmlFor="cakeDescription" className={styles.label}>
            Description (Optional)
          </label>
          <textarea
            id="cakeDescription"
            rows={2}
            placeholder="e.g. Rich traditional festive cake with dried fruits and nuts..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className={styles.textarea}
            disabled={isSubmitting}
          />
        </div>

        {/* Action Buttons */}
        <div className={styles.modalActions}>
          <button
            type="button"
            className={styles.cancelBtn}
            onClick={onClose}
            disabled={isSubmitting}
          >
            Cancel
          </button>

          <button
            type="submit"
            className={styles.saveBtn}
            disabled={isSubmitting}
          >
            {isSubmitting ? 'Saving...' : isEditing ? 'Save Changes' : 'Add Cake to Catalogue'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
