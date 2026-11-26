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

  // Persist cart to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cartItems));
    } catch (err) {
      console.warn('Failed to save cart to storage:', err);
    }
  }, [cartItems]);

  /**
   * Get current quantity of a cake in cart
   * @param {string} cakeId
   * @returns {number}
   */
  const getItemQuantity = (cakeId) => {
    const item = cartItems.find((i) => i.id === cakeId || i.cakeId === cakeId);
    return item ? item.quantity : 0;
  };

  /**
   * Add cake or increase quantity by 1
   * Inspired by Swiggy's [+ ADD] -> [- 1 +]
   * @param {Object} cake
   */
  const addItem = (cake) => {
    setCartItems((prev) => {
      const id = cake.id || cake.cakeId;
      const index = prev.findIndex((i) => i.id === id || i.cakeId === id);

      if (index > -1) {
        // Increase existing quantity
        const updated = [...prev];
        const existing = updated[index];
        const newQty = existing.quantity + 1;
        updated[index] = {
          ...existing,
          quantity: newQty,
          subtotal: (Number(existing.price) || 0) * newQty,
        };
        return updated;
      } else {
        // Add new item with quantity 1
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
            quantity: 1,
            subtotal: price,
          },
        ];
      }
    });
  };

  /**
   * Decrease cake quantity by 1. If reaches 0, removes the item.
   * @param {string} cakeId
   */
  const removeItem = (cakeId) => {
    setCartItems((prev) => {
      const index = prev.findIndex((i) => i.id === cakeId || i.cakeId === cakeId);
      if (index === -1) return prev;

      const item = prev[index];
      if (item.quantity <= 1) {
        // Remove item if quantity becomes 0
        return prev.filter((i) => i.id !== cakeId && i.cakeId !== cakeId);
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

  /**
   * Set specific quantity for an item (e.g., in checkout page)
   * @param {string} cakeId
   * @param {number} quantity
   */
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

  /**
   * Completely remove a line item from cart
   * @param {string} cakeId
   */
  const deleteItem = (cakeId) => {
    setCartItems((prev) => prev.filter((i) => i.id !== cakeId && i.cakeId !== cakeId));
  };

  /**
   * Empty the entire cart
   */
  const clearCart = () => {
    setCartItems([]);
    try {
      localStorage.removeItem(CART_STORAGE_KEY);
    } catch {
      // ignore
    }
  };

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
