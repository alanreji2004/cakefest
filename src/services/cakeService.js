import {
  collection,
  doc,
  addDoc,
  updateDoc,
  deleteDoc,
  getDoc,
  setDoc,
  getDocs,
  writeBatch,
  query,
  where,
  orderBy,
  onSnapshot,
  serverTimestamp
} from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { db, storage, auth } from './firebase';
import { logAdminAction } from './adminLogService';

const CAKES_COLLECTION = 'cakes';

export async function uploadCakeImage(file) {
  if (!file) return '';
  const timestamp = Date.now();
  const sanitizedName = file.name.replace(/[^a-zA-Z0-9.-]/g, '_');
  const storageRef = ref(storage, `cakes/${timestamp}_${sanitizedName}`);

  const snapshot = await uploadBytes(storageRef, file);
  return getDownloadURL(snapshot.ref);
}

function getTimestampSeconds(ts) {
  if (!ts) return 0;
  if (typeof ts.seconds === 'number') return ts.seconds;
  if (ts instanceof Date) return Math.floor(ts.getTime() / 1000);
  return 0;
}

function sortCakesByDisplayOrder(cakes) {
  return [...cakes].sort((a, b) => {
    const hasOrderA = typeof a.displayOrder === 'number';
    const hasOrderB = typeof b.displayOrder === 'number';

    if (hasOrderA && hasOrderB) {
      if (a.displayOrder !== b.displayOrder) {
        return a.displayOrder - b.displayOrder;
      }
    } else if (hasOrderA) {
      return -1;
    } else if (hasOrderB) {
      return 1;
    }

    // Fallback tiebreaker: newest first
    return getTimestampSeconds(b.createdAt) - getTimestampSeconds(a.createdAt);
  });
}

export function subscribeToCakes(callback, activeOnly = false) {
  let activeUnsub = () => {};

  try {
    let q;
    if (activeOnly) {
      q = query(
        collection(db, CAKES_COLLECTION),
        where('isActive', '==', true),
        orderBy('createdAt', 'desc')
      );
    } else {
      q = query(
        collection(db, CAKES_COLLECTION),
        orderBy('createdAt', 'desc')
      );
    }

    activeUnsub = onSnapshot(
      q,
      (snapshot) => {
        const cakes = snapshot.docs.map((doc) => ({
          id: doc.id,
          cakeId: doc.id,
          ...doc.data(),
        }));
        callback(sortCakesByDisplayOrder(cakes));
      },
      (error) => {
        console.error('Error in subscribeToCakes:', error);

        const simpleQ = activeOnly
          ? query(collection(db, CAKES_COLLECTION), where('isActive', '==', true))
          : collection(db, CAKES_COLLECTION);

        activeUnsub = onSnapshot(simpleQ, (fallbackSnap) => {
          const cakes = fallbackSnap.docs.map((doc) => ({
            id: doc.id,
            cakeId: doc.id,
            ...doc.data(),
          }));
          callback(sortCakesByDisplayOrder(cakes));
        }, (err2) => {
          console.error('Fallback cake query error:', err2);
          callback([]);
        });
      }
    );

    return () => activeUnsub();
  } catch (error) {
    console.error('Cake subscription failed:', error);
    callback([]);
    return () => {};
  }
}

export async function addCake(cakeData, imageFile = null) {
  let imageUrl = cakeData.imageUrl || '';

  if (imageFile) {
    imageUrl = await uploadCakeImage(imageFile);
  }

  const availableCount = (cakeData.availableCount !== undefined && cakeData.availableCount !== null && cakeData.availableCount !== '')
    ? Math.max(0, Number(cakeData.availableCount))
    : null;

  const isActive = availableCount !== null && availableCount === 0
    ? false
    : (cakeData.isActive !== undefined ? Boolean(cakeData.isActive) : true);

  const newCake = {
    name: cakeData.name.trim(),
    weight: Number(cakeData.weight),
    weightUnit: cakeData.weightUnit || 'g',
    price: Number(cakeData.price),
    imageUrl: imageUrl || 'https://images.unsplash.com/photo-1578985545062-69928b1d9587?w=600&auto=format&fit=crop&q=80',
    description: (cakeData.description || '').trim(),
    category: cakeData.category || 'Special',
    availableCount,
    isActive,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  const docRef = await addDoc(collection(db, CAKES_COLLECTION), newCake);

  await logAdminAction({
    adminId: auth.currentUser?.email || 'admin',
    action: 'ADD_CAKE',
    targetId: docRef.id,
    description: `Added cake: "${newCake.name}" (${newCake.weight}${newCake.weightUnit}) - ₹${newCake.price}${availableCount !== null ? ` [Stock: ${availableCount}]` : ' [Stock: Unlimited]'}`,
  });

  return docRef.id;
}

export async function updateCake(cakeId, cakeData, newImageFile = null) {
  let imageUrl = cakeData.imageUrl;

  if (newImageFile) {
    imageUrl = await uploadCakeImage(newImageFile);
  }

  const availableCount = (cakeData.availableCount !== undefined && cakeData.availableCount !== null && cakeData.availableCount !== '')
    ? Math.max(0, Number(cakeData.availableCount))
    : null;

  const docRef = doc(db, CAKES_COLLECTION, cakeId);
  const updatePayload = {
    name: cakeData.name.trim(),
    weight: Number(cakeData.weight),
    weightUnit: cakeData.weightUnit || 'g',
    price: Number(cakeData.price),
    description: (cakeData.description || '').trim(),
    category: cakeData.category || 'Special',
    availableCount,
    isActive: availableCount !== null && availableCount === 0 ? false : Boolean(cakeData.isActive),
    updatedAt: serverTimestamp(),
  };

  if (imageUrl) {
    updatePayload.imageUrl = imageUrl;
  }

  await updateDoc(docRef, updatePayload);

  await logAdminAction({
    adminId: auth.currentUser?.email || 'admin',
    action: 'UPDATE_CAKE',
    targetId: cakeId,
    description: `Updated cake: "${updatePayload.name}" - ₹${updatePayload.price}${availableCount !== null ? ` [Stock: ${availableCount}]` : ' [Stock: Unlimited]'}`,
  });

  return true;
}

export async function toggleCakeStatus(cakeId, currentStatus) {
  const docRef = doc(db, CAKES_COLLECTION, cakeId);
  const newStatus = !currentStatus;

  await updateDoc(docRef, {
    isActive: newStatus,
    updatedAt: serverTimestamp(),
  });

  await logAdminAction({
    adminId: auth.currentUser?.email || 'admin',
    action: newStatus ? 'ACTIVATE_CAKE' : 'DEACTIVATE_CAKE',
    targetId: cakeId,
    description: `${newStatus ? 'Activated' : 'Deactivated'} cake availability (ID: ${cakeId})`,
  });

  return newStatus;
}

export async function deleteCake(cakeId, cakeName = '') {
  const docRef = doc(db, CAKES_COLLECTION, cakeId);
  await deleteDoc(docRef);

  await logAdminAction({
    adminId: auth.currentUser?.email || 'admin',
    action: 'DELETE_CAKE',
    targetId: cakeId,
    description: `Deleted cake: "${cakeName || cakeId}" from catalogue.`,
  });

  return true;
}

export async function updateSectionCakesOrder(sectionName, orderedCakeIds = []) {
  if (!Array.isArray(orderedCakeIds) || orderedCakeIds.length === 0) {
    return false;
  }

  for (let i = 0; i < orderedCakeIds.length; i += 400) {
    const chunk = orderedCakeIds.slice(i, i + 400);
    const batch = writeBatch(db);
    chunk.forEach((cakeId, offset) => {
      const ref = doc(db, CAKES_COLLECTION, cakeId);
      batch.update(ref, {
        displayOrder: i + offset,
        updatedAt: serverTimestamp(),
      });
    });
    await batch.commit();
  }

  await logAdminAction({
    adminId: auth.currentUser?.email || 'admin',
    action: 'REORDER_CAKES',
    targetId: sectionName || 'cakes',
    description: `Reordered ${orderedCakeIds.length} cakes in section "${sectionName}".`,
  });

  return true;
}

export async function seedSampleCakes() {
  const sampleCakes = [
    {
      name: "Traditional St. Mary's Plum Cake",
      weight: 1,
      weightUnit: "kg",
      price: 650,
      category: "Plum Cake",
      description: "Rich, aromatic Kerala Syrian Christian festive plum cake matured with dry fruits, spices, and caramelized syrup.",
      imageUrl: "https://images.unsplash.com/photo-1542826438-bd32f43d626f?w=600&auto=format&fit=crop&q=80",
      isActive: true,
    },
    {
      name: "St. Mary's Royal Plum Cake",
      weight: 500,
      weightUnit: "g",
      price: 350,
      category: "Plum Cake",
      description: "Delightful half-kilogram classic dark plum cake packed with raisins, candied peel, cashews, and festive warmth.",
      imageUrl: "https://images.unsplash.com/photo-1578985545062-69928b1d9587?w=600&auto=format&fit=crop&q=80",
      isActive: true,
    },
    {
      name: "Supreme Rich Fruit & Nut Cake",
      weight: 1,
      weightUnit: "kg",
      price: 750,
      category: "Fruit Cake",
      description: "Premium fruit cake loaded with roasted almonds, cashews, dates, black currants, and natural butter.",
      imageUrl: "https://images.unsplash.com/photo-1606890737304-57a1ca8a5b62?w=600&auto=format&fit=crop&q=80",
      isActive: true,
    },
    {
      name: "Belgian Chocolate Truffle",
      weight: 1,
      weightUnit: "kg",
      price: 850,
      category: "Cream Cake",
      description: "Decadent Dutch cocoa sponge layered with silken dark chocolate ganache and chocolate curls.",
      imageUrl: "https://images.unsplash.com/photo-1588195538326-c5b1e9f80a1b?w=600&auto=format&fit=crop&q=80",
      isActive: true,
    },
    {
      name: "Classic Black Forest Festive Cake",
      weight: 1,
      weightUnit: "kg",
      price: 600,
      category: "Cream Cake",
      description: "Soft chocolate sponge layered with whipped fresh cream, tart red cherry compote, and dark chocolate shavings.",
      imageUrl: "https://images.unsplash.com/photo-1606313564200-e75d5e30476c?w=600&auto=format&fit=crop&q=80",
      isActive: true,
    },
    {
      name: "Red Velvet with Cream Cheese",
      weight: 1,
      weightUnit: "kg",
      price: 800,
      category: "Cream Cake",
      description: "Velvety crimson sponge with a touch of cocoa, frosted with smooth Madagascar vanilla cream cheese.",
      imageUrl: "https://images.unsplash.com/photo-1586788680434-30d324b2d46f?w=600&auto=format&fit=crop&q=80",
      isActive: true,
    },
    {
      name: "Festive Carrot & Walnut Cake (Eggless)",
      weight: 500,
      weightUnit: "g",
      price: 420,
      category: "Special",
      description: "Moist freshly grated carrot spiced with cinnamon and nutmeg, studded with toasted crunchy walnuts.",
      imageUrl: "https://images.unsplash.com/photo-1621303837174-89787a7d4729?w=600&auto=format&fit=crop&q=80",
      isActive: true,
    }
  ];

  for (const cake of sampleCakes) {
    await addDoc(collection(db, CAKES_COLLECTION), {
      ...cake,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  await logAdminAction({
    adminId: auth.currentUser?.email || 'admin',
    action: 'SEED_CAKES',
    description: `Seeded ${sampleCakes.length} sample festive cakes into catalogue.`,
  });

  return sampleCakes.length;
}

// -------------------------------------------------------------
// FESTIVAL CATEGORIES MANAGEMENT
// -------------------------------------------------------------

export const DEFAULT_FESTIVAL_CATEGORIES = [
  'Plum Cake',
  'Fruit Cake',
  'Cream Cake',
  'Special'
];

const SETTINGS_COLLECTION = 'settings';
const CATEGORIES_DOC = 'categories';

export function subscribeToCategories(callback) {
  try {
    const docRef = doc(db, SETTINGS_COLLECTION, CATEGORIES_DOC);
    return onSnapshot(
      docRef,
      (snap) => {
        if (snap.exists()) {
          const data = snap.data();
          if (Array.isArray(data.list) && data.list.length > 0) {
            callback(data.list);
            return;
          }
        }
        callback(DEFAULT_FESTIVAL_CATEGORIES);
      },
      (error) => {
        console.error('Error subscribing to categories:', error);
        callback(DEFAULT_FESTIVAL_CATEGORIES);
      }
    );
  } catch (err) {
    console.error('Categories subscription error:', err);
    callback(DEFAULT_FESTIVAL_CATEGORIES);
    return () => {};
  }
}

export async function getFestivalCategories() {
  try {
    const docRef = doc(db, SETTINGS_COLLECTION, CATEGORIES_DOC);
    const snap = await getDoc(docRef);
    if (snap.exists()) {
      const data = snap.data();
      if (Array.isArray(data.list) && data.list.length > 0) {
        return data.list;
      }
    }
    return DEFAULT_FESTIVAL_CATEGORIES;
  } catch (err) {
    console.error('Error fetching categories:', err);
    return DEFAULT_FESTIVAL_CATEGORIES;
  }
}

export async function saveFestivalCategories(categoriesList) {
  if (!Array.isArray(categoriesList)) {
    throw new Error('Categories must be an array.');
  }

  const seen = new Set();
  const cleaned = [];
  for (const cat of categoriesList) {
    if (typeof cat === 'string') {
      const trimmed = cat.trim();
      const lower = trimmed.toLowerCase();
      if (trimmed && !seen.has(lower)) {
        seen.add(lower);
        cleaned.push(trimmed);
      }
    }
  }

  const finalCategories = cleaned.length > 0 ? cleaned : DEFAULT_FESTIVAL_CATEGORIES;

  const docRef = doc(db, SETTINGS_COLLECTION, CATEGORIES_DOC);
  await setDoc(
    docRef,
    {
      list: finalCategories,
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );

  await logAdminAction({
    adminId: auth.currentUser?.email || 'admin',
    action: 'UPDATE_CATEGORIES',
    targetId: 'categories',
    description: `Updated festival categories (${finalCategories.length} categories: ${finalCategories.join(', ')})`,
  });

  return finalCategories;
}

export async function addFestivalCategory(newCategory) {
  const current = await getFestivalCategories();
  const trimmed = (newCategory || '').trim();
  if (!trimmed) {
    throw new Error('Category name cannot be empty.');
  }
  if (current.some((c) => c.toLowerCase() === trimmed.toLowerCase())) {
    throw new Error(`Category "${trimmed}" already exists.`);
  }
  const updated = [...current, trimmed];
  return await saveFestivalCategories(updated);
}

export async function removeFestivalCategory(categoryToRemove) {
  const current = await getFestivalCategories();
  const updated = current.filter(
    (c) => c.toLowerCase() !== categoryToRemove.trim().toLowerCase()
  );
  if (updated.length === 0) {
    throw new Error('You must keep at least one category.');
  }
  return await saveFestivalCategories(updated);
}

export async function renameFestivalCategory(oldName, newName) {
  const trimmedNew = (newName || '').trim();
  const trimmedOld = (oldName || '').trim();
  if (!trimmedNew) throw new Error('New category name cannot be empty.');
  const current = await getFestivalCategories();
  if (
    current.some(
      (c) =>
        c.toLowerCase() === trimmedNew.toLowerCase() &&
        c.toLowerCase() !== trimmedOld.toLowerCase()
    )
  ) {
    throw new Error(`Category "${trimmedNew}" already exists.`);
  }
  const updated = current.map((c) =>
    c.toLowerCase() === trimmedOld.toLowerCase() ? trimmedNew : c
  );
  await saveFestivalCategories(updated);

  // Synchronize cakes currently assigned to old category
  try {
    const q = query(collection(db, CAKES_COLLECTION), where('category', '==', trimmedOld));
    const snap = await getDocs(q);
    if (!snap.empty) {
      const batch = writeBatch(db);
      snap.docs.forEach((d) => {
        batch.update(d.ref, { category: trimmedNew, updatedAt: serverTimestamp() });
      });
      await batch.commit();
    }
  } catch (err) {
    console.warn('Note: Could not cascade category rename to cakes:', err);
  }

  return updated;
}
