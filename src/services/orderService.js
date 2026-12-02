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
const CAKES_COLLECTION = 'cakes';
const TOKEN_COUNTER_DOC = 'tokenCounter';

export async function placeOrderWithAtomicToken({ customerName, mobileNumber, items, notes = '' }) {
  if (!items || !items.length) {
    throw new Error('Cannot place an empty order. Please select at least one cake.');
  }

  const preliminaryItems = items.map((item) => {
    const quantity = Math.floor(Number(item.quantity));
    if (!Number.isFinite(quantity) || quantity < 1) {
      throw new Error(`Invalid quantity for "${item.name || 'Cake'}".`);
    }
    return {
      cakeId: item.cakeId || item.id,
      cakeNameSnapshot: item.name || item.cakeNameSnapshot || 'Cake',
      weightSnapshot: Number(item.weight) || 500,
      weightUnitSnapshot: item.weightUnit || 'g',
      priceSnapshot: Number(item.price) || 0,
      quantity,
      imageUrlSnapshot: item.imageUrl || '',
    };
  });

  const counterRef = doc(db, SETTINGS_COLLECTION, TOKEN_COUNTER_DOC);
  const newOrderRef = doc(collection(db, ORDERS_COLLECTION));

  let assignedTokenNumber = 1;
  let orderData = null;

  await runTransaction(db, async (transaction) => {
    // 1. Transaction Reads
    const counterSnap = await transaction.get(counterRef);

    let nextToken = 1;
    if (counterSnap.exists()) {
      const data = counterSnap.data();
      if (typeof data.currentCount === 'number') {
        nextToken = data.currentCount <= 0 ? 1 : data.currentCount;
      }
    }

    assignedTokenNumber = nextToken;

    // Verify authoritative cake availability, active state, pricing, and stock limits
    const cakeUpdates = [];
    const verifiedItems = [];

    for (const item of preliminaryItems) {
      const cakeId = item.cakeId;
      if (!cakeId) {
        throw new Error(`Missing product reference for "${item.cakeNameSnapshot}".`);
      }

      const cakeRef = doc(db, CAKES_COLLECTION, cakeId);
      const cakeSnap = await transaction.get(cakeRef);
      if (!cakeSnap.exists()) {
        throw new Error(`"${item.cakeNameSnapshot}" is no longer available in the catalogue.`);
      }

      const cakeData = cakeSnap.data();
      if (cakeData.isActive === false) {
        throw new Error(`"${cakeData.name || item.cakeNameSnapshot}" is currently out of stock or unavailable.`);
      }

      if (
        cakeData.availableCount !== null &&
        cakeData.availableCount !== undefined &&
        typeof cakeData.availableCount === 'number'
      ) {
        if (cakeData.availableCount < item.quantity) {
          throw new Error(
            `Only ${cakeData.availableCount} unit(s) remaining for "${cakeData.name}". Please adjust your cart.`
          );
        }
        const remaining = cakeData.availableCount - item.quantity;
        const updatePayload = {
          availableCount: Math.max(0, remaining),
          updatedAt: serverTimestamp(),
        };
        if (remaining <= 0) {
          updatePayload.isActive = false; // automatically deactivated when out of stock
        }
        cakeUpdates.push({ ref: cakeRef, updatePayload });
      }

      const authoritativePrice = Number(cakeData.price) || item.priceSnapshot;
      verifiedItems.push({
        cakeId,
        cakeNameSnapshot: cakeData.name || item.cakeNameSnapshot,
        weightSnapshot: Number(cakeData.weight) || item.weightSnapshot,
        weightUnitSnapshot: cakeData.weightUnit || item.weightUnitSnapshot,
        priceSnapshot: authoritativePrice,
        quantity: item.quantity,
        subtotal: calculateItemSubtotal(authoritativePrice, item.quantity),
        imageUrlSnapshot: cakeData.imageUrl || item.imageUrlSnapshot || '',
      });
    }

    const totalItems = calculateTotalItems(verifiedItems);
    const totalAmount = calculateGrandTotal(verifiedItems);

    // 2. Transaction Writes
    orderData = {
      orderId: newOrderRef.id,
      tokenNumber: assignedTokenNumber,
      customerName: customerName.trim(),
      mobileNumber: mobileNumber.trim(),
      items: verifiedItems,
      totalItems,
      totalAmount,
      notes: notes.trim(),
      status: 'active',
      isDeactivated: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    transaction.set(newOrderRef, orderData);

    transaction.set(counterRef, {
      currentCount: assignedTokenNumber + 1,
      lastAssignedToken: assignedTokenNumber,
      lastOrderId: newOrderRef.id,
      updatedAt: serverTimestamp(),
    }, { merge: true });

    for (const cu of cakeUpdates) {
      transaction.update(cu.ref, cu.updatePayload);
    }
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

export function subscribeToOrders(callback, filterOptions = {}, onError = null) {
  let activeUnsub = () => {};

  try {
    const q = query(
      collection(db, ORDERS_COLLECTION),
      orderBy('createdAt', 'desc')
    );

    activeUnsub = onSnapshot(
      q,
      (snapshot) => {
        let orders = snapshot.docs.map((docSnap) => ({
          id: docSnap.id,
          orderId: docSnap.id,
          ...docSnap.data(),
        }));

        if (filterOptions.status && filterOptions.status !== 'all') {
          orders = orders.filter((o) => (o.status || 'active').toLowerCase() === filterOptions.status.toLowerCase());
        }

        callback(orders);
      },
      (error) => {
        console.error('Error in subscribeToOrders:', error);

        const fallbackQuery = collection(db, ORDERS_COLLECTION);
        activeUnsub = onSnapshot(fallbackQuery, (snap) => {
          let list = snap.docs.map(d => ({ id: d.id, orderId: d.id, ...d.data() }));
          list.sort((a, b) => {
            const timeA = a.createdAt?.seconds || 0;
            const timeB = b.createdAt?.seconds || 0;
            return timeB - timeA;
          });
          if (filterOptions.status && filterOptions.status !== 'all') {
            list = list.filter((o) => (o.status || 'active').toLowerCase() === filterOptions.status.toLowerCase());
          }
          callback(list);
        }, (err2) => {
          console.error('Orders fallback query error:', err2);
          if (onError) onError(err2);
          callback([]);
        });
      }
    );

    return () => activeUnsub();
  } catch (err) {
    console.error('Failed to subscribe to orders:', err);
    if (onError) onError(err);
    callback([]);
    return () => {};
  }
}

export async function getOrderById(orderId) {
  const docRef = doc(db, ORDERS_COLLECTION, orderId);
  const snap = await getDoc(docRef);
  if (!snap.exists()) {
    throw new Error('Order not found');
  }
  return { id: snap.id, ...snap.data() };
}

export async function updateOrder(orderId, updatePayload) {
  const docRef = doc(db, ORDERS_COLLECTION, orderId);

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
    const normalizedStatus = updatePayload.status.toLowerCase();
    finalUpdate.status = normalizedStatus;
    finalUpdate.isDeactivated = normalizedStatus === 'cancelled';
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

export async function updateOrderStatus(orderId, status) {
  const normalizedStatus = (status || 'active').toLowerCase();
  const docRef = doc(db, ORDERS_COLLECTION, orderId);
  await updateDoc(docRef, {
    status: normalizedStatus,
    isDeactivated: normalizedStatus === 'cancelled',
    updatedAt: serverTimestamp(),
  });

  await logAdminAction({
    adminId: auth.currentUser?.email || 'admin',
    action: 'UPDATE_ORDER_STATUS',
    targetId: orderId,
    description: `Order status changed to "${normalizedStatus}"`,
  });

  return true;
}

export async function markOrderCollected({
  orderId,
  counterNumber,
  paymentMode,
  remarks = ''
}) {
  const docRef = doc(db, ORDERS_COLLECTION, orderId);
  const cNum = Number(counterNumber);
  if (![1, 2, 3, 4].includes(cNum)) {
    throw new Error('Invalid delivery counter number.');
  }
  const pMode = (paymentMode || '').toLowerCase();
  if (!['gpay', 'cash'].includes(pMode)) {
    throw new Error('Payment mode must be GPay or Cash.');
  }

  const updateData = {
    status: 'completed',
    isDeactivated: false,
    counterNumber: cNum,
    counterName: `Counter ${cNum}`,
    paymentMode: pMode,
    remarks: (remarks || '').trim().slice(0, 500),
    collectedAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  await updateDoc(docRef, updateData);

  await logAdminAction({
    adminId: `Counter ${cNum}`,
    action: 'COLLECT_ORDER',
    targetId: orderId,
    description: `Order collected at Counter ${cNum} via ${pMode.toUpperCase()}${remarks ? ` (Remarks: ${remarks})` : ''}`,
  });

  return true;
}

export async function revokeOrderCollection(orderId, counterNumber = null) {
  const docRef = doc(db, ORDERS_COLLECTION, orderId);
  const cNum = counterNumber ? Number(counterNumber) : null;

  const updateData = {
    status: 'active',
    isDeactivated: false,
    revokedAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (cNum) {
    updateData.revokedByCounter = cNum;
  }

  await updateDoc(docRef, updateData);

  await logAdminAction({
    adminId: cNum ? `Counter ${cNum}` : 'admin',
    action: 'REVOKE_ORDER_COLLECTION',
    targetId: orderId,
    description: `Order status revoked from completed back to active by Counter ${cNum || 'Admin'}`,
  });

  return true;
}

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

export async function resetTokenCounter(newCount = 1) {
  const finalCount = Math.max(1, Number(newCount) || 1);
  const counterRef = doc(db, SETTINGS_COLLECTION, TOKEN_COUNTER_DOC);
  await setDoc(counterRef, {
    currentCount: finalCount,
    lastResetAt: serverTimestamp(),
    resetBy: auth.currentUser?.email || 'admin',
  }, { merge: true });

  await logAdminAction({
    adminId: auth.currentUser?.email || 'admin',
    action: 'RESET_TOKEN_COUNTER',
    targetId: 'tokenCounter',
    description: `Reset token counter to start from ${finalCount}`,
  });

  return true;
}

export async function getCurrentTokenCounter() {
  const counterRef = doc(db, SETTINGS_COLLECTION, TOKEN_COUNTER_DOC);
  const snap = await getDoc(counterRef);
  if (snap.exists()) {
    const count = snap.data().currentCount;
    if (typeof count === 'number' && count > 0) {
      return count;
    }
    // Auto-correct to 1 in Firestore if counter exists but is 0
    try {
      await setDoc(counterRef, { currentCount: 1, updatedAt: serverTimestamp() }, { merge: true });
    } catch {
      // Ignore if read-only
    }
    return 1;
  }
  return 1;
}

export async function deleteAllOrders() {
  const snapshot = await getDocs(collection(db, ORDERS_COLLECTION));

  let deletedCount = 0;
  if (!snapshot.empty) {
    const docs = snapshot.docs;

    for (let i = 0; i < docs.length; i += 400) {
      const chunk = docs.slice(i, i + 400);
      const batch = writeBatch(db);
      chunk.forEach((d) => batch.delete(d.ref));
      await batch.commit();
      deletedCount += chunk.length;
    }
  }

  // Automatically reset consecutive token counter to start from 1 (#001) for future orders
  await resetTokenCounter(1);

  await logAdminAction({
    adminId: auth.currentUser?.email || 'admin',
    action: 'DELETE_ALL_ORDERS',
    targetId: 'orders_collection',
    description: `Danger Zone: Deleted all ${deletedCount} orders from system and reset token counter to 1 (#001).`,
  });

  return deletedCount;
}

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
