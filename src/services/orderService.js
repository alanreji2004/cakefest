import { 
  collection, 
  doc, 
  setDoc,
  updateDoc, 
  deleteDoc, 
  getDocs, 
  getDoc,
  query, 
  where, 
  orderBy, 
  onSnapshot, 
  runTransaction, 
  serverTimestamp,
  writeBatch
} from 'firebase/firestore';
import { db, auth } from './firebase';
import { logAdminAction } from './adminLogService';
import { calculateItemSubtotal, calculateGrandTotal, calculateTotalItems } from '../utils/calculations';

const ORDERS_COLLECTION = 'orders';
const SETTINGS_COLLECTION = 'settings';
const TOKEN_COUNTER_DOC = 'tokenCounter';

/**
 * Places an order using an atomic Firestore transaction.
 * Strictly guarantees unique, consecutive token numbers starting at 0 (0, 1, 2, 3, 4...).
 * Prevents race conditions from simultaneous customer submissions.
 * 
 * @param {Object} orderPayload
 * @param {string} orderPayload.customerName
 * @param {string} orderPayload.mobileNumber
 * @param {Array<Object>} orderPayload.items - array of items in cart
 * @param {string} [orderPayload.notes]
 * @returns {Promise<{ success: boolean, orderId: string, tokenNumber: number, orderData: Object }>}
 */
export async function placeOrderWithAtomicToken({ customerName, mobileNumber, items, notes = '' }) {
  if (!items || !items.length) {
    throw new Error('Cannot place an empty order. Please select at least one cake.');
  }

  // Pre-calculate and create snapshot representations of each item
  const itemSnapshots = items.map((item) => {
    const price = Number(item.price) || 0;
    const quantity = Number(item.quantity) || 1;
    return {
      cakeId: item.cakeId || item.id,
      cakeNameSnapshot: item.name || item.cakeNameSnapshot || 'Cake',
      weightSnapshot: Number(item.weight) || 500,
      weightUnitSnapshot: item.weightUnit || 'g',
      priceSnapshot: price,
      quantity: quantity,
      subtotal: calculateItemSubtotal(price, quantity),
      imageUrlSnapshot: item.imageUrl || '',
    };
  });

  const totalItems = calculateTotalItems(itemSnapshots);
  const totalAmount = calculateGrandTotal(itemSnapshots);

  const counterRef = doc(db, SETTINGS_COLLECTION, TOKEN_COUNTER_DOC);
  const newOrderRef = doc(collection(db, ORDERS_COLLECTION));

  let assignedTokenNumber = 0;
  let orderData = null;

  await runTransaction(db, async (transaction) => {
    const counterSnap = await transaction.get(counterRef);

    let nextToken = 0;
    if (counterSnap.exists()) {
      const data = counterSnap.data();
      if (typeof data.currentCount === 'number') {
        nextToken = data.currentCount;
      }
    }

    assignedTokenNumber = nextToken;

    orderData = {
      orderId: newOrderRef.id,
      tokenNumber: assignedTokenNumber,
      customerName: customerName.trim(),
      mobileNumber: mobileNumber.trim(),
      items: itemSnapshots,
      totalItems,
      totalAmount,
      notes: notes.trim(),
      status: 'active', // 'active' | 'completed' | 'cancelled'
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    // Save the order
    transaction.set(newOrderRef, orderData);

    // Increment atomic counter to next consecutive integer
    transaction.set(counterRef, {
      currentCount: assignedTokenNumber + 1,
      lastAssignedToken: assignedTokenNumber,
      lastOrderId: newOrderRef.id,
      updatedAt: serverTimestamp(),
    }, { merge: true });
  });

  return {
    success: true,
    orderId: newOrderRef.id,
    tokenNumber: assignedTokenNumber,
    orderData: {
      ...orderData,
      id: newOrderRef.id,
      createdAt: new Date(),
    },
  };
}

/**
 * Real-time listener for orders with optional filtering
 * @param {Function} callback
 * @param {Object} [filterOptions]
 * @returns {Function} unsubscribe
 */
export function subscribeToOrders(callback, filterOptions = {}) {
  try {
    let q = query(
      collection(db, ORDERS_COLLECTION),
      orderBy('createdAt', 'desc')
    );

    return onSnapshot(
      q,
      (snapshot) => {
        let orders = snapshot.docs.map((docSnap) => ({
          id: docSnap.id,
          orderId: docSnap.id,
          ...docSnap.data(),
        }));

        // In-memory filter fallback for complex status / search criteria
        if (filterOptions.status && filterOptions.status !== 'all') {
          orders = orders.filter((o) => (o.status || 'active').toLowerCase() === filterOptions.status.toLowerCase());
        }

        callback(orders);
      },
      (error) => {
        console.error('Error in subscribeToOrders:', error);
        // Fallback: simple query without orderBy in case index is building
        const fallbackQuery = collection(db, ORDERS_COLLECTION);
        return onSnapshot(fallbackQuery, (snap) => {
          const list = snap.docs.map(d => ({ id: d.id, orderId: d.id, ...d.data() }));
          list.sort((a, b) => {
            const timeA = a.createdAt?.seconds || 0;
            const timeB = b.createdAt?.seconds || 0;
            return timeB - timeA;
          });
          callback(list);
        }, (err2) => {
          console.error('Orders fallback query error:', err2);
          callback([]);
        });
      }
    );
  } catch (err) {
    console.error('Failed to subscribe to orders:', err);
    callback([]);
    return () => {};
  }
}

/**
 * Get single order by ID
 * @param {string} orderId
 */
export async function getOrderById(orderId) {
  const docRef = doc(db, ORDERS_COLLECTION, orderId);
  const snap = await getDoc(docRef);
  if (!snap.exists()) {
    throw new Error('Order not found');
  }
  return { id: snap.id, ...snap.data() };
}

/**
 * Update an existing order (Customer info and/or line items)
 * Preserves original token number and original creation timestamp!
 * 
 * @param {string} orderId
 * @param {Object} updatePayload
 * @param {string} updatePayload.customerName
 * @param {string} updatePayload.mobileNumber
 * @param {Array<Object>} updatePayload.items
 * @param {string} [updatePayload.status]
 * @param {string} [updatePayload.notes]
 */
export async function updateOrder(orderId, updatePayload) {
  const docRef = doc(db, ORDERS_COLLECTION, orderId);

  // Recalculate line items
  const recalculatedItems = (updatePayload.items || []).map((item) => {
    const price = Number(item.priceSnapshot !== undefined ? item.priceSnapshot : item.price) || 0;
    const quantity = Number(item.quantity) || 1;
    return {
      cakeId: item.cakeId || item.id,
      cakeNameSnapshot: item.cakeNameSnapshot || item.name || 'Cake',
      weightSnapshot: Number(item.weightSnapshot !== undefined ? item.weightSnapshot : item.weight) || 500,
      weightUnitSnapshot: item.weightUnitSnapshot || item.weightUnit || 'g',
      priceSnapshot: price,
      quantity: quantity,
      subtotal: calculateItemSubtotal(price, quantity),
      imageUrlSnapshot: item.imageUrlSnapshot || item.imageUrl || '',
    };
  });

  const totalItems = calculateTotalItems(recalculatedItems);
  const totalAmount = calculateGrandTotal(recalculatedItems);

  const finalUpdate = {
    customerName: updatePayload.customerName.trim(),
    mobileNumber: updatePayload.mobileNumber.trim(),
    items: recalculatedItems,
    totalItems,
    totalAmount,
    updatedAt: serverTimestamp(),
  };

  if (updatePayload.status) {
    finalUpdate.status = updatePayload.status;
  }
  if (updatePayload.notes !== undefined) {
    finalUpdate.notes = updatePayload.notes.trim();
  }

  await updateDoc(docRef, finalUpdate);

  await logAdminAction({
    adminId: auth.currentUser?.email || 'admin',
    action: 'UPDATE_ORDER',
    targetId: orderId,
    description: `Edited order: ${finalUpdate.customerName} - New Total: ₹${totalAmount}`,
  });

  return true;
}

/**
 * Update order status ('active', 'completed', 'cancelled')
 * @param {string} orderId
 * @param {'active'|'completed'|'cancelled'} status
 */
export async function updateOrderStatus(orderId, status) {
  const docRef = doc(db, ORDERS_COLLECTION, orderId);
  await updateDoc(docRef, {
    status,
    updatedAt: serverTimestamp(),
  });

  await logAdminAction({
    adminId: auth.currentUser?.email || 'admin',
    action: 'UPDATE_ORDER_STATUS',
    targetId: orderId,
    description: `Order status changed to "${status}"`,
  });

  return true;
}

/**
 * Delete or soft-delete order
 * @param {string} orderId
 * @param {boolean} softDelete
 */
export async function deleteOrder(orderId, softDelete = true) {
  const docRef = doc(db, ORDERS_COLLECTION, orderId);

  if (softDelete) {
    await updateDoc(docRef, {
      status: 'cancelled',
      isDeactivated: true,
      updatedAt: serverTimestamp(),
    });
    await logAdminAction({
      adminId: auth.currentUser?.email || 'admin',
      action: 'CANCEL_ORDER',
      targetId: orderId,
      description: `Soft-deleted / cancelled order (ID: ${orderId})`,
    });
  } else {
    await deleteDoc(docRef);
    await logAdminAction({
      adminId: auth.currentUser?.email || 'admin',
      action: 'HARD_DELETE_ORDER',
      targetId: orderId,
      description: `Hard deleted order (ID: ${orderId})`,
    });
  }

  return true;
}

/**
 * Reset token counter document (Admin Danger Zone only)
 * @param {number} newCount
 */
export async function resetTokenCounter(newCount = 0) {
  const counterRef = doc(db, SETTINGS_COLLECTION, TOKEN_COUNTER_DOC);
  await setDoc(counterRef, {
    currentCount: Number(newCount),
    lastResetAt: serverTimestamp(),
    resetBy: auth.currentUser?.email || 'admin',
  }, { merge: true });

  await logAdminAction({
    adminId: auth.currentUser?.email || 'admin',
    action: 'RESET_TOKEN_COUNTER',
    targetId: 'tokenCounter',
    description: `Reset token counter to start from ${newCount}`,
  });

  return true;
}

/**
 * Get current token counter value
 */
export async function getCurrentTokenCounter() {
  const counterRef = doc(db, SETTINGS_COLLECTION, TOKEN_COUNTER_DOC);
  const snap = await getDoc(counterRef);
  if (snap.exists()) {
    return snap.data().currentCount ?? 0;
  }
  return 0;
}

/**
 * Delete all orders from Firestore (Admin Danger Zone operation)
 * Batch deletes documents safely.
 */
export async function deleteAllOrders() {
  const snapshot = await getDocs(collection(db, ORDERS_COLLECTION));
  
  if (snapshot.empty) return 0;

  // Batch delete in chunks of 450 (Firestore limit is 500 per batch)
  const docs = snapshot.docs;
  let deletedCount = 0;

  for (let i = 0; i < docs.length; i += 400) {
    const chunk = docs.slice(i, i + 400);
    const batch = writeBatch(db);
    chunk.forEach((d) => batch.delete(d.ref));
    await batch.commit();
    deletedCount += chunk.length;
  }

  await logAdminAction({
    adminId: auth.currentUser?.email || 'admin',
    action: 'DELETE_ALL_ORDERS',
    targetId: 'orders_collection',
    description: `Danger Zone: Deleted all ${deletedCount} orders from system.`,
  });

  return deletedCount;
}

/**
 * Clear only cancelled/archived orders
 */
export async function clearArchivedOrders() {
  const q = query(collection(db, ORDERS_COLLECTION), where('status', '==', 'cancelled'));
  const snap = await getDocs(q);

  if (snap.empty) return 0;

  const docs = snap.docs;
  let deletedCount = 0;
  for (let i = 0; i < docs.length; i += 400) {
    const chunk = docs.slice(i, i + 400);
    const batch = writeBatch(db);
    chunk.forEach((d) => batch.delete(d.ref));
    await batch.commit();
    deletedCount += chunk.length;
  }

  await logAdminAction({
    adminId: auth.currentUser?.email || 'admin',
    action: 'CLEAR_ARCHIVED_ORDERS',
    description: `Cleared ${deletedCount} cancelled/archived orders.`,
  });

  return deletedCount;
}
