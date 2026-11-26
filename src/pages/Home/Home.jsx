import React, { useState, useEffect, useMemo } from 'react';
import { Search, Sparkles, Calendar, MapPin, Cake } from 'lucide-react';
import CakeCard from '../../components/CakeCard/CakeCard';
import CartBar from '../../components/CartBar/CartBar';
import LoadingSpinner from '../../components/Loading/LoadingSpinner';
import FirebaseNotice from '../../components/FirebaseNotice/FirebaseNotice';
import { subscribeToCakes } from '../../services/cakeService';
import { useCart } from '../../context/CartContext';
import styles from './Home.module.css';

const CATEGORIES = ['All', 'Plum Cake', 'Fruit Cake', 'Cream Cake', 'Special'];

export default function Home() {
  const [cakes, setCakes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');

  const { getItemQuantity, addItem, removeItem } = useCart();

  useEffect(() => {
    // Subscribe to active cakes in real-time
    const unsubscribe = subscribeToCakes((fetchedCakes) => {
      setCakes(fetchedCakes);
      setLoading(false);
    }, true);

    return () => unsubscribe();
  }, []);

  // Filter and search cakes
  const filteredCakes = useMemo(() => {
    return cakes.filter((cake) => {
      const matchesSearch =
        cake.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (cake.description && cake.description.toLowerCase().includes(searchQuery.toLowerCase())) ||
        (cake.category && cake.category.toLowerCase().includes(searchQuery.toLowerCase()));

      const matchesCategory =
        selectedCategory === 'All' ||
        (cake.category && cake.category.toLowerCase() === selectedCategory.toLowerCase());

      return matchesSearch && matchesCategory;
    });
  }, [cakes, searchQuery, selectedCategory]);

  return (
    <div className={styles.page}>
      {/* Hero & Event Information Banner */}
      <section className={styles.heroSection}>
        <div className={`container ${styles.heroContainer}`}>
          <div className={styles.heroBadge}>
            <Sparkles size={14} className={styles.sparkleIcon} />
            <span>Annual Christmas & New Year Special</span>
          </div>

          <h1 className={styles.heroTitle}>
            St. Mary's Cake Fest
          </h1>

          <p className={styles.heroSubtitle}>
            Organized by <strong>St. Mary's Orthodox Syrian Youth Association, Kundara</strong>.
            Handcrafted with devotion, authentic spices, and the finest natural ingredients.
            Pre-order your festive cakes today!
          </p>

          <div className={styles.eventMeta}>
            <div className={styles.metaItem}>
              <Calendar size={15} className={styles.metaIcon} />
              <span>Festive Season 2026-2027</span>
            </div>
            <div className={styles.metaDivider}>•</div>
            <div className={styles.metaItem}>
              <MapPin size={15} className={styles.metaIcon} />
              <span>St. Mary's Youth Hall, Kundara</span>
            </div>
          </div>
        </div>
      </section>

      {/* Main Content Area */}
      <main className={`container ${styles.mainContainer}`}>
        {/* Firebase / Initial Data Notice banner */}
        <FirebaseNotice cakesCount={cakes.length} />

        {/* Filter and Search Bar */}
        <div className={styles.filterSection}>
          <div className={styles.searchWrapper}>
            <Search size={18} className={styles.searchIcon} />
            <input
              type="text"
              placeholder="Search cakes (e.g. Plum cake, Truffle, Fruit cake)..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className={styles.searchInput}
              aria-label="Search cakes"
            />
            {searchQuery && (
              <button
                type="button"
                className={styles.clearSearch}
                onClick={() => setSearchQuery('')}
              >
                Clear
              </button>
            )}
          </div>

          <div className={styles.categoryFilters} role="tablist" aria-label="Cake categories">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                role="tab"
                aria-selected={selectedCategory === cat}
                className={`${styles.categoryPill} ${selectedCategory === cat ? styles.activeCategory : ''}`}
                onClick={() => setSelectedCategory(cat)}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {/* Cake Catalogue Section */}
        <section className={styles.catalogueSection} aria-label="Cake Catalogue">
          <div className={styles.catalogueHeader}>
            <h2 className={styles.sectionTitle}>
              Festive Cake Catalogue
            </h2>
            <span className={styles.itemsCount}>
              {filteredCakes.length} {filteredCakes.length === 1 ? 'Variety' : 'Varieties'} Available
            </span>
          </div>

          {loading ? (
            <div className={styles.loadingWrapper}>
              <LoadingSpinner message="Fetching freshly baked cakes..." size="large" />
            </div>
          ) : filteredCakes.length === 0 ? (
            <div className={styles.emptyState}>
              <div className={styles.emptyIconCircle}>
                <Cake size={36} />
              </div>
              <h3 className={styles.emptyTitle}>No cakes found</h3>
              <p className={styles.emptyText}>
                {searchQuery || selectedCategory !== 'All'
                  ? 'No cakes match your current search or category filter. Try clearing filters.'
                  : 'No cakes have been added to the festival catalogue yet. Check back shortly!'}
              </p>
              {(searchQuery || selectedCategory !== 'All') && (
                <button
                  type="button"
                  className={styles.resetFilterBtn}
                  onClick={() => {
                    setSearchQuery('');
                    setSelectedCategory('All');
                  }}
                >
                  Reset Filters
                </button>
              )}
            </div>
          ) : (
            <div className={styles.cakeGrid}>
              {filteredCakes.map((cake) => {
                const cakeId = cake.id || cake.cakeId;
                const quantity = getItemQuantity(cakeId);

                return (
                  <CakeCard
                    key={cakeId}
                    cake={cake}
                    quantity={quantity}
                    onAdd={() => addItem(cake)}
                    onRemove={() => removeItem(cakeId)}
                  />
                );
              })}
            </div>
          )}
        </section>

        {/* Association Footer Note */}
        <footer className={styles.footerNote}>
          <p className={styles.footerBrand}>
            St. Mary's Youth Association, Kundara
          </p>
          <p className={styles.footerSub}>
            All proceeds support the parish charitable initiatives and youth ministry outreach.
          </p>
        </footer>
      </main>

      {/* Floating Bottom Cart Bar (Appears when cart has >= 1 items) */}
      <CartBar />
    </div>
  );
}
