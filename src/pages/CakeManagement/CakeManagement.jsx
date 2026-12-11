import React, { useState, useEffect, useMemo } from 'react';
import {
  Plus,
  Search,
  Edit3,
  Trash2,
  ToggleLeft,
  ToggleRight,
  Cake as CakeIcon,
  AlertCircle,
  Eye,
  EyeOff,
  ListOrdered
} from 'lucide-react';
import AdminHeader from '../../components/AdminHeader/AdminHeader';
import CakeFormModal from './CakeFormModal';
import CakeReorderModal from './CakeReorderModal';
import Modal from '../../components/Modal/Modal';
import LoadingSpinner from '../../components/Loading/LoadingSpinner';
import {
  subscribeToCakes,
  subscribeToCategories,
  DEFAULT_FESTIVAL_CATEGORIES,
  addCake,
  updateCake,
  toggleCakeStatus,
  deleteCake
} from '../../services/cakeService';
import { formatCurrency } from '../../utils/currency';
import { useToast } from '../../context/ToastContext';
import styles from './CakeManagement.module.css';

export default function CakeManagement() {
  const [cakes, setCakes] = useState([]);
  const [categories, setCategories] = useState(DEFAULT_FESTIVAL_CATEGORIES);
  const [loading, setLoading] = useState(true);
  const [loadingCategories, setLoadingCategories] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [selectedCakeForEdit, setSelectedCakeForEdit] = useState(null);
  const [isReorderModalOpen, setIsReorderModalOpen] = useState(false);

  const [cakeToDelete, setCakeToDelete] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const toast = useToast();

  useEffect(() => {
    const unsubCakes = subscribeToCakes((fetchedCakes) => {
      setCakes(fetchedCakes);
      setLoading(false);
    }, false);

    const unsubCats = subscribeToCategories((fetchedCats) => {
      if (Array.isArray(fetchedCats) && fetchedCats.length > 0) {
        setCategories(fetchedCats);
      }
      setLoadingCategories(false);
    });

    return () => {
      unsubCakes();
      unsubCats();
    };
  }, []);

  const filteredCakes = useMemo(() => {
    return cakes.filter((c) => {
      return (
        c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (c.category && c.category.toLowerCase().includes(searchQuery.toLowerCase()))
      );
    });
  }, [cakes, searchQuery]);

  const handleOpenAddModal = () => {
    setSelectedCakeForEdit(null);
    setIsFormModalOpen(true);
  };

  const handleOpenEditModal = (cake) => {
    setSelectedCakeForEdit(cake);
    setIsFormModalOpen(true);
  };

  const handleSaveCake = async (cakeData) => {
    if (selectedCakeForEdit) {
      const cakeId = selectedCakeForEdit.id || selectedCakeForEdit.cakeId;
      await updateCake(cakeId, cakeData);
      toast.success(`Cake "${cakeData.name}" updated successfully.`);
    } else {
      await addCake(cakeData);
      toast.success(`Cake "${cakeData.name}" added to catalogue.`);
    }
  };

  const handleToggleStatus = async (cake) => {
    try {
      const cakeId = cake.id || cake.cakeId;
      const newStatus = await toggleCakeStatus(cakeId, cake.isActive !== false);
      toast.info(`Cake "${cake.name}" is now ${newStatus ? 'Active' : 'Deactivated'}.`);
    } catch (err) {
      toast.error('Failed to change status: ' + err.message);
    }
  };

  const handleConfirmDelete = async () => {
    if (!cakeToDelete) return;
    setIsDeleting(true);
    try {
      const cakeId = cakeToDelete.id || cakeToDelete.cakeId;
      await deleteCake(cakeId, cakeToDelete.name);
      toast.success(`Cake "${cakeToDelete.name}" deleted from catalogue.`);
      setCakeToDelete(null);
    } catch (err) {
      toast.error('Failed to delete cake: ' + err.message);
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className={styles.adminPage}>
      <AdminHeader />

      <main className={`container-admin ${styles.mainContent}`}>

        <div className={styles.topHeader}>
          <div>
            <h1 className={styles.pageTitle}>Cake Management</h1>
            <p className={styles.pageSubtitle}>
              Add, update, activate, deactivate, and manage prices and weights for all festival cakes.
            </p>
          </div>

          <div className={styles.topActions}>
            <button
              type="button"
              className={styles.reorderBtn}
              onClick={() => setIsReorderModalOpen(true)}
              disabled={cakes.length < 2}
              title="Reorder cakes within each festival section"
            >
              <ListOrdered size={17} />
              <span>Reorder Sections</span>
            </button>

            <button
              type="button"
              className={styles.addBtn}
              onClick={handleOpenAddModal}
            >
              <Plus size={18} />
              <span>Add New Cake</span>
            </button>
          </div>
        </div>

        {/* Filter and Search Bar */}
        <div className={styles.searchBarRow}>
          <div className={styles.searchWrapper}>
            <Search size={18} className={styles.searchIcon} />
            <input
              type="text"
              placeholder="Search cakes by name or category..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className={styles.searchInput}
            />
          </div>

          <div className={styles.countInfo}>
            <span>Total: <strong>{cakes.length}</strong> cakes</span>
            <span>•</span>
            <span className={styles.activeCountText}>
              Active: <strong>{cakes.filter((c) => c.isActive !== false).length}</strong>
            </span>
          </div>
        </div>

        {/* Cakes Table Card */}
        <div className={styles.tableCard}>
          {loading ? (
            <div className={styles.loadingWrapper}>
              <LoadingSpinner message="Fetching cake catalogue from Firestore..." size="large" />
            </div>
          ) : filteredCakes.length === 0 ? (
            <div className={styles.emptyState}>
              <CakeIcon size={44} className={styles.emptyIcon} />
              <h3 className={styles.emptyTitle}>No cakes found</h3>
              <p className={styles.emptyDesc}>
                {searchQuery
                  ? 'No cakes match your search query.'
                  : 'Your festival cake catalogue is empty. Click "Add New Cake" to get started.'}
              </p>
            </div>
          ) : (
            <div className={styles.tableResponsive}>
              <div className={styles.mobileScrollHint}>
                <span>⇄ Swipe horizontally to view full cake details & actions</span>
              </div>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Cake</th>
                    <th>Category</th>
                    <th>Weight</th>
                    <th>Price</th>
                    <th>Available Stock</th>
                    <th>Catalogue Status</th>
                    <th style={{ textAlign: 'right' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredCakes.map((cake) => {
                    const cakeId = cake.id || cake.cakeId;
                    const hasLimit = cake.availableCount !== null && cake.availableCount !== undefined && typeof cake.availableCount === 'number';
                    const isSoldOut = hasLimit && cake.availableCount <= 0;
                    const isActive = cake.isActive !== false && !isSoldOut;

                    return (
                      <tr key={cakeId} className={!isActive ? styles.rowDeactivated : ''}>

                        <td>
                          <div className={styles.cakeInfoCell}>
                            <img
                              src={cake.imageUrl || 'https://images.unsplash.com/photo-1578985545062-69928b1d9587?w=120'}
                              alt={cake.name}
                              className={styles.cakeThumb}
                              loading="lazy"
                              decoding="async"
                            />
                            <div className={styles.cakeDetailsText}>
                              <strong className={styles.cakeName}>{cake.name}</strong>
                              {cake.description && (
                                <span className={styles.cakeDescriptionSnippet}>
                                  {cake.description}
                                </span>
                              )}
                            </div>
                          </div>
                        </td>

                        {/* Category */}
                        <td>
                          <span className={styles.categoryBadge}>{cake.category || 'Special'}</span>
                        </td>

                        {/* Weight */}
                        <td>
                          <span className={styles.weightBadge}>
                            {cake.weight} {cake.weightUnit || 'g'}
                          </span>
                        </td>

                        {/* Price */}
                        <td>
                          <strong className={styles.priceText}>
                            {formatCurrency(cake.price)}
                          </strong>
                        </td>

                        {/* Available Stock */}
                        <td>
                          {!hasLimit ? (
                            <span className={styles.unlimitedStockBadge}>Unlimited</span>
                          ) : cake.availableCount > 0 ? (
                            <span className={cake.availableCount <= 5 ? styles.lowStockCountBadge : styles.stockCountBadge}>
                              {cake.availableCount} {cake.availableCount === 1 ? 'unit' : 'units'} left
                            </span>
                          ) : (
                            <span className={styles.soldOutCountBadge}>Sold Out (0 units)</span>
                          )}
                        </td>

                        {/* Status badge */}
                        <td>
                          <span className={`badge ${isActive ? 'badge-success' : 'badge-danger'}`}>
                            {isActive ? (
                              <>
                                <Eye size={12} /> Active
                              </>
                            ) : (
                              <>
                                <EyeOff size={12} /> {isSoldOut ? 'Out of Stock' : 'Deactivated'}
                              </>
                            )}
                          </span>
                        </td>

                        {/* Actions */}
                        <td>
                          <div className={styles.actionButtonsRow}>
                            <button
                              type="button"
                              className={styles.editBtn}
                              onClick={() => handleOpenEditModal(cake)}
                              title="Edit cake details and pricing"
                            >
                              <Edit3 size={15} />
                              <span>Edit</span>
                            </button>

                            <button
                              type="button"
                              className={`${styles.toggleBtn} ${isActive ? styles.btnDeactivate : styles.btnActivate}`}
                              onClick={() => handleToggleStatus(cake)}
                              title={isActive ? 'Deactivate (hide from customer ordering)' : 'Activate (make visible in store)'}
                            >
                              {isActive ? <ToggleRight size={18} /> : <ToggleLeft size={18} />}
                              <span>{isActive ? 'Deactivate' : 'Activate'}</span>
                            </button>

                            <button
                              type="button"
                              className={styles.deleteBtn}
                              onClick={() => setCakeToDelete(cake)}
                              title="Delete cake from catalogue"
                            >
                              <Trash2 size={15} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </main>

      <CakeFormModal
        isOpen={isFormModalOpen}
        onClose={() => setIsFormModalOpen(false)}
        onSave={handleSaveCake}
        initialData={selectedCakeForEdit}
        categories={categories}
      />

      <CakeReorderModal
        isOpen={isReorderModalOpen}
        onClose={() => setIsReorderModalOpen(false)}
        cakes={cakes}
        categories={categories}
        isLoading={loading || loadingCategories}
        onOrderSaved={(sectionTitle) =>
          toast.success(`Display order saved for "${sectionTitle}" section.`)
        }
      />

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={Boolean(cakeToDelete)}
        onClose={() => setCakeToDelete(null)}
        title="Confirm Delete Cake"
        variant="danger"
        maxWidth="480px"
      >
        <div className={styles.confirmDeleteModal}>
          <div className={styles.deleteAlertIconWrapper}>
            <AlertCircle size={32} className={styles.deleteAlertIcon} />
          </div>
          <h3 className={styles.deleteConfirmTitle}>
            Delete "{cakeToDelete?.name}"?
          </h3>
          <p className={styles.deleteConfirmDesc}>
            Are you sure you want to remove this cake from the festival catalogue?
            <strong> Historical order records will be safely preserved</strong> via snapshot copies.
          </p>

          <div className={styles.modalActions}>
            <button
              type="button"
              className={styles.cancelBtn}
              onClick={() => setCakeToDelete(null)}
              disabled={isDeleting}
            >
              Cancel
            </button>
            <button
              type="button"
              className={styles.confirmDeleteBtn}
              onClick={handleConfirmDelete}
              disabled={isDeleting}
            >
              {isDeleting ? 'Deleting...' : 'Yes, Delete Cake'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
