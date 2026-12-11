import React, { useState, useEffect, useMemo } from 'react';
import { Search, Calendar, MapPin, Cake, X } from 'lucide-react';
import CakeCard from '../../components/CakeCard/CakeCard';
import CartBar from '../../components/CartBar/CartBar';
import LoadingSpinner from '../../components/Loading/LoadingSpinner';
import {
  subscribeToCakes,
  subscribeToCategories,
  DEFAULT_FESTIVAL_CATEGORIES
} from '../../services/cakeService';
import { useCart } from '../../context/CartContext';
import styles from './Home.module.css';

export default function Home() {
  const [cakes, setCakes] = useState([]);
  const [categories, setCategories] = useState(DEFAULT_FESTIVAL_CATEGORIES);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  const { getItemQuantity, addItem, removeItem } = useCart();

  useEffect(() => {
    const unsubCakes = subscribeToCakes((fetchedCakes) => {
      setCakes(fetchedCakes);
      setLoading(false);
    }, true);

    const unsubCategories = subscribeToCategories((fetchedCats) => {
      if (Array.isArray(fetchedCats) && fetchedCats.length > 0) {
        setCategories(fetchedCats);
      }
    });

    return () => {
      unsubCakes();
      unsubCategories();
    };
  }, []);

  const filteredCakes = useMemo(() => {
    if (!searchQuery.trim()) {
      return cakes;
    }
    const query = searchQuery.toLowerCase().trim();
    return cakes.filter((cake) => {
      return (
        cake.name?.toLowerCase().includes(query) ||
        cake.description?.toLowerCase().includes(query) ||
        cake.category?.toLowerCase().includes(query)
      );
    });
  }, [cakes, searchQuery]);

  const groupedSections = useMemo(() => {
    const bucketMap = new Map();
    const displayLabelMap = new Map();

    // Seed configured section headings in exact Admin order
    for (const cat of categories) {
      const trimmed = (cat || '').trim();
      if (!trimmed) continue;
      const lower = trimmed.toLowerCase();
      if (!bucketMap.has(lower)) {
        bucketMap.set(lower, []);
        displayLabelMap.set(lower, trimmed);
      }
    }

    // Group cakes into their sections (preserving each cake's displayOrder)
    for (const cake of filteredCakes) {
      const rawCat = (cake.category || 'Special').trim() || 'Special';
      const lower = rawCat.toLowerCase();
      if (!bucketMap.has(lower)) {
        bucketMap.set(lower, []);
        displayLabelMap.set(lower, rawCat);
      }
      bucketMap.get(lower).push(cake);
    }

    const sections = [];
    for (const [lowerKey, sectionCakes] of bucketMap.entries()) {
      if (sectionCakes.length > 0) {
        sections.push({
          key: lowerKey,
          title: displayLabelMap.get(lowerKey),
          cakes: sectionCakes,
        });
      }
    }
    return sections;
  }, [filteredCakes, categories]);

  return (
    <div className={styles.page}>
      {/* Seamless Hero Intro Section */}
      <section className={styles.heroSection}>
        <div className={`container ${styles.heroContainer}`}>
          <div className={styles.orgTag}>
            St. Mary's Youth Association Kundara
          </div>

          <h1 className={styles.heroTitle}>
            Cake Fest 2026
          </h1>

          <p className={styles.heroSubtitle}>
            Pre-order cakes for your Christmas & New Year celebrations.
          </p>

          <div className={styles.eventMeta}>
            <div className={styles.metaItem}>
              <Calendar size={15} className={styles.metaIcon} />
              <span>Sunday, 20th December</span>
            </div>
            <span className={styles.metaDot} aria-hidden="true">•</span>
            <div className={styles.metaItem}>
              <MapPin size={15} className={styles.metaIcon} />
              <span>St Mary's Jacobite Syrian Cathedral, Kundara</span>
            </div>
          </div>
        </div>
      </section>

      {/* Main Content Area: Search & Cake Catalogue */}
      <main className={`container ${styles.mainContainer}`}>
        {/* Clean, Filter-Free Responsive Search Bar */}
        <div className={styles.searchSection}>
          <div className={styles.searchWrapper}>
            <Search size={18} className={styles.searchIcon} aria-hidden="true" />
            <input
              type="text"
              placeholder="Search cakes (e.g. Traditional Plum, Rich Fruit, Truffle)..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className={styles.searchInput}
              aria-label="Search cakes by name or ingredients"
            />
            {searchQuery && (
              <button
                type="button"
                className={styles.clearSearch}
                onClick={() => setSearchQuery('')}
                aria-label="Clear search input"
              >
                <X size={14} />
                <span>Clear</span>
              </button>
            )}
          </div>
        </div>

        {/* Cake Catalogue Section */}
        <section className={styles.catalogueSection} aria-label="Festive Cake Catalogue">
          <div className={styles.catalogueHeader}>
            <div className={styles.headerTitleGroup}>
              <h2 className={styles.sectionTitle}>
                Festive Cake Catalogue
              </h2>
              <p className={styles.sectionSubtitle}>
                Select freshly baked cakes for your celebration
              </p>
            </div>
            <span className={styles.itemsCount}>
              {filteredCakes.length} {filteredCakes.length === 1 ? 'Variety' : 'Varieties'}
            </span>
          </div>

          {loading ? (
            <div className={styles.loadingWrapper}>
              <LoadingSpinner message="Fetching freshly baked cakes..." size="large" />
            </div>
          ) : filteredCakes.length === 0 ? (
            <div className={styles.emptyState}>
              <div className={styles.emptyIconCircle}>
                <Cake size={32} />
              </div>
              <h3 className={styles.emptyTitle}>No cakes found</h3>
              <p className={styles.emptyText}>
                {searchQuery
                  ? `No cakes match "${searchQuery}". Try searching for Plum, Fruit, or Chocolate.`
                  : 'No cakes have been added to the festival catalogue yet. Check back shortly!'}
              </p>
              {searchQuery && (
                <button
                  type="button"
                  className={styles.resetFilterBtn}
                  onClick={() => setSearchQuery('')}
                >
                  Clear Search
                </button>
              )}
            </div>
          ) : (
            <div className={styles.sectionsList}>
              {groupedSections.map((section) => (
                <div key={section.key} className={styles.categorySection}>
                  <div className={styles.categorySectionHeader}>
                    <h3 className={styles.categorySectionTitle}>{section.title}</h3>
                    <span className={styles.categorySectionCount}>
                      {section.cakes.length} {section.cakes.length === 1 ? 'item' : 'items'}
                    </span>
                  </div>

                  <div className={styles.cakeGrid}>
                    {section.cakes.map((cake) => {
                      const cakeId = cake.id || cake.cakeId;
                      const quantity = getItemQuantity(cakeId);

                      return (
                        <CakeCard
                          key={cakeId}
                          cake={cake}
                          quantity={quantity}
                          onAdd={addItem}
                          onRemove={removeItem}
                        />
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Seamless Footer Note */}
        <footer className={styles.footerNote}>
          <p className={styles.footerBrand}>
            St. Mary's Youth Association Kundara
          </p>
          <p className={styles.footerSub}>
            All proceeds support charitable initiatives and youth association outreach.
          </p>
        </footer>
      </main>

      {/* Floating Bottom Cart Bar (Appears when cart has >= 1 items) */}
      <CartBar />
    </div>
  );
}
