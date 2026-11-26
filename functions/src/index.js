const functions = require('firebase-functions');
const admin = require('firebase-admin');

admin.initializeApp();
const db = admin.firestore();

const ADMIN_EMAIL = 'stmarysyouthassociationkundara@gmail.com';

/**
 * Callable Function: placeOrder
 * Generates consecutive unique token number (0, 1, 2, 3...) using an atomic transaction.
 */
exports.placeOrder = functions.https.onCall(async (data, _context) => {
  const { customerName, mobileNumber, items, notes } = data;

  if (!customerName || customerName.trim().length < 2) {
    throw new functions.https.HttpsError('invalid-argument', 'Customer name is required.');
  }

  if (!mobileNumber || !/^[6-9]\d{9}$/.test(mobileNumber.trim())) {
    throw new functions.https.HttpsError('invalid-argument', 'Valid 10-digit mobile number is required.');
  }

  if (!items || !Array.isArray(items) || items.length === 0) {
    throw new functions.https.HttpsError('invalid-argument', 'Order must contain at least one item.');
  }

  const counterRef = db.doc('settings/tokenCounter');
  const orderRef = db.collection('orders').doc();

  return db.runTransaction(async (transaction) => {
    const counterDoc = await transaction.get(counterRef);

    let nextToken = 0;
    if (counterDoc.exists) {
      const cData = counterDoc.data();
      if (typeof cData.currentCount === 'number') {
        nextToken = cData.currentCount;
      }
    }

    // Build item snapshots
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
        subtotal: price * quantity,
        imageUrlSnapshot: item.imageUrl || '',
      };
    });

    const totalItems = itemSnapshots.reduce((s, i) => s + i.quantity, 0);
    const totalAmount = itemSnapshots.reduce((s, i) => s + i.subtotal, 0);

    const orderPayload = {
      orderId: orderRef.id,
      tokenNumber: nextToken,
      customerName: customerName.trim(),
      mobileNumber: mobileNumber.trim(),
      items: itemSnapshots,
      totalItems,
      totalAmount,
      notes: (notes || '').trim(),
      status: 'active',
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    };

    // Save order
    transaction.set(orderRef, orderPayload);

    // Increment atomic counter
    transaction.set(counterRef, {
      currentCount: nextToken + 1,
      lastAssignedToken: nextToken,
      lastOrderId: orderRef.id,
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    }, { merge: true });

    return {
      success: true,
      orderId: orderRef.id,
      tokenNumber: nextToken,
      totalAmount,
      totalItems,
    };
  });
});

/**
 * Callable Function: resetCounter
 * Admin only operation to reset the counter
 */
exports.resetCounter = functions.https.onCall(async (data, context) => {
  if (!context.auth || context.auth.token.email.toLowerCase() !== ADMIN_EMAIL.toLowerCase()) {
    throw new functions.https.HttpsError('permission-denied', 'Only authorized administrator can reset counter.');
  }

  const { newCount = 0 } = data;
  const counterRef = db.doc('settings/tokenCounter');

  await counterRef.set({
    currentCount: Number(newCount),
    lastResetAt: admin.firestore.FieldValue.serverTimestamp(),
    resetBy: context.auth.token.email,
  }, { merge: true });

  await db.collection('adminLogs').add({
    adminId: context.auth.token.email,
    action: 'RESET_TOKEN_COUNTER',
    targetId: 'tokenCounter',
    description: `Reset token counter to ${newCount}`,
    timestamp: admin.firestore.FieldValue.serverTimestamp(),
  });

  return { success: true, newCount };
});
