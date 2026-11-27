import React, { createContext, useContext, useState, useEffect } from 'react';
import { calculateGrandTotal, calculateTotalItems } from '../utils/calculations';

const CartContext = createContext(null);
const CART_STORAGE_KEY = 'st_marys_cakefest_cart_v1';

export function CartProvider({ children }) {
  const [cartItems, setCartItems] = useState(() => {
    try {
      const saved = localStorage.getItem(CART_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return parsed;
        }
      }
    } catch (err) {
      console.warn('Failed to parse cart from storage:', err);
    }
    return [];
  });

  const [isCartDrawerOpen, setIsCartDrawerOpen] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cartItems));
    } catch (err) {
      console.warn('Failed to save cart to storage:', err);
    }
  }, [cartItems]);

  const getItemQuantity = (cakeId) => {
    const item = cartItems.find((i) => i.id === cakeId || i.cakeId === cakeId);
    return item ? item.quantity : 0;
  };

  const addItem = (cake) => {
    setCartItems((prev) => {
      const id = cake.id || cake.cakeId;
      const index = prev.findIndex((i) => i.id === id || i.cakeId === id);

      const hasStockLimit =
        cake.availableCount !== undefined &&
        cake.availableCount !== null &&
        typeof cake.availableCount === 'number';

      if (index > -1) {
        const existing = prev[index];
        const stockLimit = hasStockLimit
          ? cake.availableCount
          : (existing.availableCount !== undefined && existing.availableCount !== null ? existing.availableCount : null);

        if (stockLimit !== null && existing.quantity >= stockLimit) {
          return prev; // Reached max available stock
        }

        const updated = [...prev];
        const newQty = existing.quantity + 1;
        updated[index] = {
          ...existing,
          availableCount: stockLimit,
          quantity: newQty,
          subtotal: (Number(existing.price) || 0) * newQty,
        };
        return updated;
      } else {
        if (hasStockLimit && cake.availableCount <= 0) {
          return prev; // Out of stock
        }
        const price = Number(cake.price) || 0;
        return [
          ...prev,
          {
            id: id,
            cakeId: id,
            name: cake.name,
            weight: cake.weight,
            weightUnit: cake.weightUnit || 'g',
            price: price,
            imageUrl: cake.imageUrl,
            category: cake.category,
            availableCount: hasStockLimit ? cake.availableCount : null,
            quantity: 1,
            subtotal: price,
          },
        ];
      }
    });
  };

  const removeItem = (cakeId) => {
    setCartItems((prev) => {
      const index = prev.findIndex((i) => i.id === cakeId || i.cakeId === cakeId);
      if (index === -1) return prev;

      const item = prev[index];
      if (item.quantity <= 1) {
        const next = prev.filter((i) => i.id !== cakeId && i.cakeId !== cakeId);
        if (next.length === 0) {
          setIsCartDrawerOpen(false);
        }
        return next;
      } else {
        const updated = [...prev];
        const newQty = item.quantity - 1;
        updated[index] = {
          ...item,
          quantity: newQty,
          subtotal: (Number(item.price) || 0) * newQty,
        };
        return updated;
      }
    });
  };

  const setItemQuantity = (cakeId, quantity) => {
    const q = Number(quantity);
    if (isNaN(q) || q <= 0) {
      deleteItem(cakeId);
      return;
    }

    setCartItems((prev) => {
      return prev.map((item) => {
        if (item.id === cakeId || item.cakeId === cakeId) {
          return {
            ...item,
            quantity: q,
            subtotal: (Number(item.price) || 0) * q,
          };
        }
        return item;
      });
    });
  };

  const deleteItem = (cakeId) => {
    setCartItems((prev) => {
      const next = prev.filter((i) => i.id !== cakeId && i.cakeId !== cakeId);
      if (next.length === 0) {
        setIsCartDrawerOpen(false);
      }
      return next;
    });
  };

  const clearCart = () => {
    setCartItems([]);
    setIsCartDrawerOpen(false);
    try {
      localStorage.removeItem(CART_STORAGE_KEY);
    } catch {
      // ignore
    }
  };

  const openCartDrawer = () => setIsCartDrawerOpen(true);
  const closeCartDrawer = () => setIsCartDrawerOpen(false);

  const totalItems = calculateTotalItems(cartItems);
  const totalAmount = calculateGrandTotal(cartItems);
  const isCartEmpty = cartItems.length === 0;

  return (
    <CartContext.Provider
      value={{
        cartItems,
        totalItems,
        totalAmount,
        isCartEmpty,
        isCartDrawerOpen,
        openCartDrawer,
        closeCartDrawer,
        getItemQuantity,
        addItem,
        removeItem,
        setItemQuantity,
        deleteItem,
        clearCart,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return context;
}
