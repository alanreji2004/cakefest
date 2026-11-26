import { 
  collection, 
  doc, 
  addDoc, 
  updateDoc, 
  deleteDoc, 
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

/**
 * Upload an image file to Firebase Storage
 * @param {File} file
 * @returns {Promise<string>} Download URL
 */
export async function uploadCakeImage(file) {
  if (!file) return '';
  const timestamp = Date.now();
  const sanitizedName = file.name.replace(/[^a-zA-Z0-9.-]/g, '_');
  const storageRef = ref(storage, `cakes/${timestamp}_${sanitizedName}`);
  
  const snapshot = await uploadBytes(storageRef, file);
  return getDownloadURL(snapshot.ref);
}

/**
 * Subscribe to cakes in real-time
 * @param {Function} callback
 * @param {boolean} activeOnly - If true, only active cakes are returned (for customer catalogue)
 * @returns {Function} Unsubscribe function
 */
export function subscribeToCakes(callback, activeOnly = false) {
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

    return onSnapshot(
      q,
      (snapshot) => {
        const cakes = snapshot.docs.map((doc) => ({
          id: doc.id,
          cakeId: doc.id,
          ...doc.data(),
        }));
        callback(cakes);
      },
      (error) => {
        console.error('Error in subscribeToCakes:', error);
        // Fallback: try querying without order if composite index pending
        const simpleQ = activeOnly 
          ? query(collection(db, CAKES_COLLECTION), where('isActive', '==', true))
          : collection(db, CAKES_COLLECTION);
          
        return onSnapshot(simpleQ, (fallbackSnap) => {
          const cakes = fallbackSnap.docs.map((doc) => ({
            id: doc.id,
            cakeId: doc.id,
            ...doc.data(),
          }));
          callback(cakes);
        }, (err2) => {
          console.error('Fallback cake query error:', err2);
          callback([]);
        });
      }
    );
  } catch (error) {
    console.error('Cake subscription failed:', error);
    callback([]);
    return () => {};
  }
}

/**
 * Add a new cake to Firestore
 * @param {Object} cakeData
 * @param {File} [imageFile]
 * @returns {Promise<string>} cakeId
 */
export async function addCake(cakeData, imageFile = null) {
  let imageUrl = cakeData.imageUrl || '';

  if (imageFile) {
    imageUrl = await uploadCakeImage(imageFile);
  }

  const newCake = {
    name: cakeData.name.trim(),
    weight: Number(cakeData.weight),
    weightUnit: cakeData.weightUnit || 'g',
    price: Number(cakeData.price),
    imageUrl: imageUrl || 'https://images.unsplash.com/photo-1578985545062-69928b1d9587?w=600&auto=format&fit=crop&q=80',
    description: (cakeData.description || '').trim(),
    category: cakeData.category || 'Special',
    isActive: cakeData.isActive !== undefined ? Boolean(cakeData.isActive) : true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  const docRef = await addDoc(collection(db, CAKES_COLLECTION), newCake);

  await logAdminAction({
    adminId: auth.currentUser?.email || 'admin',
    action: 'ADD_CAKE',
    targetId: docRef.id,
    description: `Added cake: "${newCake.name}" (${newCake.weight}${newCake.weightUnit}) - ₹${newCake.price}`,
  });

  return docRef.id;
}

/**
 * Update an existing cake
 * @param {string} cakeId
 * @param {Object} cakeData
 * @param {File} [newImageFile]
 */
export async function updateCake(cakeId, cakeData, newImageFile = null) {
  let imageUrl = cakeData.imageUrl;

  if (newImageFile) {
    imageUrl = await uploadCakeImage(newImageFile);
  }

  const docRef = doc(db, CAKES_COLLECTION, cakeId);
  const updatePayload = {
    name: cakeData.name.trim(),
    weight: Number(cakeData.weight),
    weightUnit: cakeData.weightUnit || 'g',
    price: Number(cakeData.price),
    description: (cakeData.description || '').trim(),
    category: cakeData.category || 'Special',
    isActive: Boolean(cakeData.isActive),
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
    description: `Updated cake: "${updatePayload.name}" - ₹${updatePayload.price}`,
  });

  return true;
}

/**
 * Toggle active / deactivated status of a cake
 * @param {string} cakeId
 * @param {boolean} currentStatus
 */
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

/**
 * Delete a cake (historical orders retain their snapshot data)
 * @param {string} cakeId
 * @param {string} cakeName
 */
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

/**
 * Seed initial delicious festive cakes if catalogue is empty
 */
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
