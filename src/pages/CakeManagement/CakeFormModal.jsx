import React, { useState, useEffect } from 'react';
import { Upload, X, Image as ImageIcon, AlertCircle } from 'lucide-react';
import Modal from '../../components/Modal/Modal';
import { validateCakeData } from '../../utils/validation';
import styles from './CakeManagement.module.css';

export default function CakeFormModal({ isOpen, onClose, onSave, initialData = null }) {
  const isEditing = Boolean(initialData && (initialData.id || initialData.cakeId));

  const [name, setName] = useState('');
  const [weight, setWeight] = useState('');
  const [weightUnit, setWeightUnit] = useState('g');
  const [price, setPrice] = useState('');
  const [category, setCategory] = useState('Plum Cake');
  const [description, setDescription] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [imageUrl, setImageUrl] = useState('');
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState('');

  const [errors, setErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (initialData) {
      setName(initialData.name || '');
      setWeight(initialData.weight !== undefined ? String(initialData.weight) : '');
      setWeightUnit(initialData.weightUnit || 'g');
      setPrice(initialData.price !== undefined ? String(initialData.price) : '');
      setCategory(initialData.category || 'Plum Cake');
      setDescription(initialData.description || '');
      setIsActive(initialData.isActive !== false);
      setImageUrl(initialData.imageUrl || '');
      setImagePreview(initialData.imageUrl || '');
      setImageFile(null);
    } else {
      // Reset form
      setName('');
      setWeight('500');
      setWeightUnit('g');
      setPrice('350');
      setCategory('Plum Cake');
      setDescription('');
      setIsActive(true);
      setImageUrl('');
      setImagePreview('');
      setImageFile(null);
    }
    setErrors({});
  }, [initialData, isOpen]);

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      setImageFile(file);
      const objectUrl = URL.createObjectURL(file);
      setImagePreview(objectUrl);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    const payload = {
      name,
      weight,
      weightUnit,
      price,
      category,
      description,
      isActive,
      imageUrl,
    };

    const validation = validateCakeData(payload);
    if (!validation.isValid) {
      setErrors(validation.errors);
      return;
    }

    setErrors({});
    setIsSubmitting(true);

    try {
      await onSave(payload, imageFile);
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
      maxWidth="620px"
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

        {/* Weight and Unit */}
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
              placeholder="e.g. 500 or 1"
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

        {/* Category & Availability */}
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
              <option value="Plum Cake">Plum Cake</option>
              <option value="Fruit Cake">Fruit Cake</option>
              <option value="Cream Cake">Cream Cake</option>
              <option value="Special">Special / Eggless</option>
            </select>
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
              <option value="false">Deactivated (Hidden from Storefront)</option>
            </select>
          </div>
        </div>

        {/* Cake Image Upload */}
        <div className={styles.formGroup}>
          <label className={styles.label}>Cake Image (Upload to Storage)</label>
          <div className={styles.imageUploadArea}>
            {imagePreview ? (
              <div className={styles.previewContainer}>
                <img src={imagePreview} alt="Cake Preview" className={styles.previewImg} />
                <button
                  type="button"
                  className={styles.clearImgBtn}
                  onClick={() => {
                    setImageFile(null);
                    setImagePreview('');
                    setImageUrl('');
                  }}
                  title="Remove image"
                >
                  <X size={14} />
                </button>
              </div>
            ) : (
              <label htmlFor="imageFileInput" className={styles.uploadPlaceholder}>
                <Upload size={24} className={styles.uploadIcon} />
                <span className={styles.uploadText}>Click to upload cake photo</span>
                <span className={styles.uploadSubtext}>Supports JPG, PNG, WEBP</span>
              </label>
            )}
            <input
              id="imageFileInput"
              type="file"
              accept="image/*"
              onChange={handleFileChange}
              className={styles.fileInputHidden}
              disabled={isSubmitting}
            />
          </div>

          <div className={styles.urlFallbackRow}>
            <span className={styles.urlFallbackLabel}>Or paste public image URL:</span>
            <input
              type="url"
              placeholder="https://images.unsplash.com/..."
              value={imageUrl}
              onChange={(e) => {
                setImageUrl(e.target.value);
                setImagePreview(e.target.value);
              }}
              className={styles.urlInput}
              disabled={isSubmitting}
            />
          </div>
        </div>

        {/* Description */}
        <div className={styles.formGroup}>
          <label htmlFor="cakeDescription" className={styles.label}>
            Description (Optional)
          </label>
          <textarea
            id="cakeDescription"
            rows={2}
            placeholder="e.g. Rich traditional Syrian Christian festive cake matured with dried fruits and spices..."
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
            {isSubmitting ? 'Saving to Firestore...' : isEditing ? 'Save Changes' : 'Add Cake to Catalogue'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
