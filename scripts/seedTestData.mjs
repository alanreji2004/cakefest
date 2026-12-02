import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import { initializeApp } from 'firebase/app';
import { getAuth, signInWithEmailAndPassword } from 'firebase/auth';
import {
  getFirestore,
  collection,
  doc,
  getDoc,
  writeBatch,
  Timestamp,
  serverTimestamp,
} from 'firebase/firestore';

// ---------------------------------------------------------------------------
// Load .env manually (zero external dependencies)
// ---------------------------------------------------------------------------
function loadEnv(envPath) {
  if (!fs.existsSync(envPath)) {
    throw new Error(`.env file not found at ${envPath}`);
  }
  const env = {};
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIndex = line.indexOf('=');
    if (eqIndex === -1) continue;
    const key = line.slice(0, eqIndex).trim();
    let val = line.slice(eqIndex + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    env[key] = val;
  }
  return env;
}

function promptQuestion(questionText) {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });
  return new Promise((resolve) => {
    rl.question(questionText, (answer) => {
      rl.close();
      resolve(answer.trim());
    });
  });
}

// ---------------------------------------------------------------------------
// Seed Catalogue: 7 Cakes (5 Unlimited + 2 Stock-Limited) with Image Links
// ---------------------------------------------------------------------------
const SEED_CAKES = [
  {
    name: 'Traditional Kerala Plum Cake',
    weight: 1,
    weightUnit: 'kg',
    price: 650,
    category: 'Plum Cake',
    description:
      'Rich, aromatic festive plum cake matured with dry fruits, warm spices, and caramelized syrup.',
    imageUrl:
      'https://images.unsplash.com/photo-1542826438-bd32f43d626f?w=600&auto=format&fit=crop&q=80',
    availableCount: null, // Unlimited
    isActive: true,
  },
  {
    name: "St. Mary's Royal Plum Cake",
    weight: 500,
    weightUnit: 'g',
    price: 350,
    category: 'Plum Cake',
    description:
      'Classic half-kilogram dark plum cake packed with raisins, candied peel, cashews, and festive warmth.',
    imageUrl:
      'https://images.unsplash.com/photo-1578985545062-69928b1d9587?w=600&auto=format&fit=crop&q=80',
    availableCount: null, // Unlimited
    isActive: true,
  },
  {
    name: 'Classic Black Forest Cake',
    weight: 1,
    weightUnit: 'kg',
    price: 600,
    category: 'Cream Cake',
    description:
      'Soft chocolate sponge layered with whipped fresh cream, cherry compote, and chocolate shavings.',
    imageUrl:
      'https://images.unsplash.com/photo-1606313564200-e75d5e30476c?w=600&auto=format&fit=crop&q=80',
    availableCount: null, // Unlimited
    isActive: true,
  },
  {
    name: 'Belgian Chocolate Truffle Cake',
    weight: 1,
    weightUnit: 'kg',
    price: 850,
    category: 'Cream Cake',
    description:
      'Decadent cocoa sponge layered with silky dark chocolate ganache and roasted hazelnut glaze.',
    imageUrl:
      'https://images.unsplash.com/photo-1588195538326-c5b1e9f80a1b?w=600&auto=format&fit=crop&q=80',
    availableCount: null, // Unlimited
    isActive: true,
  },
  {
    name: 'Vanilla Butterscotch Delight',
    weight: 500,
    weightUnit: 'g',
    price: 400,
    category: 'Cream Cake',
    description:
      'Light vanilla sponge topped with whipped cream and crunchy homemade praline butterscotch.',
    imageUrl:
      'https://images.unsplash.com/photo-1464349095431-e9a21285b5f3?w=600&auto=format&fit=crop&q=80',
    availableCount: null, // Unlimited
    isActive: true,
  },
  {
    name: 'Supreme Rich Fruit & Nut Cake',
    weight: 1,
    weightUnit: 'kg',
    price: 750,
    category: 'Fruit Cake',
    description:
      'Limited batch artisan fruit cake loaded with almonds, cashews, dates, and black currants.',
    imageUrl:
      'https://images.unsplash.com/photo-1606890737304-57a1ca8a5b62?w=600&auto=format&fit=crop&q=80',
    availableCount: 30, // Limited Cake #1
    isActive: true,
  },
  {
    name: 'Festive Carrot & Walnut Cake (Eggless)',
    weight: 500,
    weightUnit: 'g',
    price: 420,
    category: 'Special',
    description:
      'Limited batch moist spiced carrot cake studded with toasted walnuts and cream cheese.',
    imageUrl:
      'https://images.unsplash.com/photo-1621303837174-89787a7d4729?w=600&auto=format&fit=crop&q=80',
    availableCount: 20, // Limited Cake #2
    isActive: true,
  },
];

// ---------------------------------------------------------------------------
// Realistic Customer Data Pools
// ---------------------------------------------------------------------------
const FIRST_NAMES = [
  'Alan', 'Mathew', 'Thomas', 'George', 'John', 'Joseph', 'Samuel', 'Daniel',
  'Jacob', 'Alex', 'Rohan', 'Kevin', 'Joel', 'Nithin', 'Bibin', 'Tintu',
  'Ann', 'Mary', 'Merin', 'Sneha', 'Meera', 'Anjali', 'Divya', 'Reshma',
  'Riya', 'Sarah', 'Elizabeth', 'Grace', 'Rebecca', 'Hannah',
];

const LAST_NAMES = [
  'Reji', 'Varghese', 'George', 'Thomas', 'Mathew', 'Philip', 'Kurian', 'Chacko',
  'Koshy', 'John', 'Alex', 'Daniel', 'Abraham', 'Baby', 'Thankachan', 'Sunny',
  'Jose', 'Saji', 'Babu', 'Moncy', 'Jacob', 'Samuel', 'Sebastian', 'Paul',
];

const OPTIONAL_NOTES = [
  '',
  '',
  '',
  '',
  '',
  'Will collect after Sunday morning service',
  'Please pack carefully for travel',
  'Evening pickup around 5 PM',
  'Gift packing if available',
];

function randomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function generateMobileNumber(index) {
  const prefixes = ['98', '94', '97', '96', '89', '85', '81', '75', '70', '91'];
  const prefix = prefixes[index % prefixes.length];
  const suffix = String(10000000 + ((index * 7919 + 123456) % 89999999)).padStart(8, '0');
  return `${prefix}${suffix}`;
}

// ---------------------------------------------------------------------------
// Main Seeding Flow
// ---------------------------------------------------------------------------
async function main() {
  const rootDir = process.cwd();
  const envArg = process.argv.find((a) => a.startsWith('--env='));
  const envFileName = envArg ? envArg.slice('--env='.length) : '.env';
  const env = loadEnv(path.join(rootDir, envFileName));

  const firebaseConfig = {
    apiKey: env.VITE_FIREBASE_API_KEY,
    authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
    projectId: env.VITE_FIREBASE_PROJECT_ID,
    storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET,
    messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID,
    appId: env.VITE_FIREBASE_APP_ID,
    measurementId: env.VITE_FIREBASE_MEASUREMENT_ID,
  };

  if (!firebaseConfig.apiKey || !firebaseConfig.projectId) {
    throw new Error(`Missing Firebase config in ${envFileName} file.`);
  }

  console.log(`\nLoaded environment: ${envFileName}`);
  console.log(`Connecting to Firebase project: ${firebaseConfig.projectId}`);
  const app = initializeApp(firebaseConfig);
  const auth = getAuth(app);
  const db = getFirestore(app);

  // Optional Admin Authentication (needed if strict firestore.rules are deployed)
  const adminEmail = env.VITE_ADMIN_EMAIL || 'stmarysyouthassociationkundara@gmail.com';
  const positionalArgs = process.argv.slice(2).filter((a) => !a.startsWith('--'));
  let adminPassword = positionalArgs[0] || process.env.ADMIN_PASSWORD || '';

  if (!adminPassword && !process.argv.includes('--no-auth')) {
    adminPassword = await promptQuestion(
      `Enter admin password for ${adminEmail} (or press Enter to skip if rules are open): `
    );
  }

  if (adminPassword) {
    console.log(`Signing in as ${adminEmail}...`);
    await signInWithEmailAndPassword(auth, adminEmail, adminPassword);
    console.log('Authenticated successfully.');
  } else {
    console.log('Proceeding without Firebase Auth sign-in...');
  }

  // 1. Prepare 7 Cakes with generated Firestore IDs
  console.log('\nPreparing 7 cakes (5 unlimited + 2 limited)...');
  const cakeRecords = SEED_CAKES.map((cake) => {
    const ref = doc(collection(db, 'cakes'));
    return {
      ref,
      id: ref.id,
      initialLimit: cake.availableCount,
      remainingCount: cake.availableCount,
      data: { ...cake },
    };
  });

  // 2. Read current tokenCounter
  const counterRef = doc(db, 'settings', 'tokenCounter');
  let startToken = 1;
  try {
    const counterSnap = await getDoc(counterRef);
    if (counterSnap.exists()) {
      const curr = counterSnap.data().currentCount;
      if (typeof curr === 'number' && curr > 0) {
        startToken = curr;
      }
    }
  } catch (err) {
    console.warn('Could not read settings/tokenCounter, defaulting startToken to 1:', err.message);
  }

  // 3. Build 100 Orders strictly within limited cake stock counts
  const ORDER_COUNT = 100;
  console.log(`Generating ${ORDER_COUNT} orders starting from Token #${String(startToken).padStart(3, '0')}...`);

  const orderRecords = [];
  const baseTimeMs = Date.now() - ORDER_COUNT * 3 * 60 * 1000; // Spread over past ~5 hours

  for (let i = 0; i < ORDER_COUNT; i++) {
    const orderRef = doc(collection(db, 'orders'));
    const tokenNumber = startToken + i;

    const firstName = FIRST_NAMES[(i * 7 + randomInt(0, 4)) % FIRST_NAMES.length];
    const lastName = LAST_NAMES[(i * 11 + randomInt(0, 5)) % LAST_NAMES.length];
    const customerName = `${firstName} ${lastName}`;
    const mobileNumber = generateMobileNumber(i + 1);
    const notes = OPTIONAL_NOTES[i % OPTIONAL_NOTES.length];

    // Pick 1 to 3 distinct cakes that still have available stock
    const desiredVarieties = randomInt(1, 3);
    const eligibleCakes = cakeRecords.filter(
      (c) => c.remainingCount === null || c.remainingCount > 0
    );

    // Shuffle eligible cakes using Fisher-Yates
    const pool = [...eligibleCakes];
    for (let j = pool.length - 1; j > 0; j--) {
      const k = Math.floor(Math.random() * (j + 1));
      [pool[j], pool[k]] = [pool[k], pool[j]];
    }

    const chosenCakes = [];
    for (const candidate of pool) {
      if (chosenCakes.length >= desiredVarieties) break;
      // If candidate is limited, keep a natural chance so limited stock spans across the 100 orders
      if (candidate.remainingCount !== null && Math.random() > 0.25 && chosenCakes.length > 0) {
        continue;
      }
      chosenCakes.push(candidate);
    }

    // Guarantee at least 1 unlimited cake if all chosen got skipped
    if (chosenCakes.length === 0) {
      const unlimited = cakeRecords.filter((c) => c.remainingCount === null);
      chosenCakes.push(unlimited[i % unlimited.length]);
    }

    const items = [];
    for (const c of chosenCakes) {
      let qty = randomInt(1, 3);
      if (c.remainingCount !== null) {
        // Strictly cap within remaining stock (leave at least 2 units remaining on limited cakes if desired, or up to remaining)
        if (c.remainingCount <= 0) continue;
        qty = Math.min(qty, c.remainingCount, 2);
        c.remainingCount -= qty;
      }

      const price = c.data.price;
      items.push({
        cakeId: c.id,
        cakeNameSnapshot: c.data.name,
        weightSnapshot: c.data.weight,
        weightUnitSnapshot: c.data.weightUnit,
        priceSnapshot: price,
        quantity: qty,
        subtotal: price * qty,
        imageUrlSnapshot: c.data.imageUrl,
      });
    }

    const totalItems = items.reduce((sum, item) => sum + item.quantity, 0);
    const totalAmount = items.reduce((sum, item) => sum + item.subtotal, 0);
    const orderTimestamp = Timestamp.fromMillis(baseTimeMs + i * 3 * 60 * 1000);

    orderRecords.push({
      ref: orderRef,
      data: {
        orderId: orderRef.id,
        tokenNumber,
        customerName,
        mobileNumber,
        items,
        totalItems,
        totalAmount,
        notes,
        status: 'active',
        isDeactivated: false,
        createdAt: orderTimestamp,
        updatedAt: orderTimestamp,
      },
    });
  }

  // Finalize remaining availableCount / isActive on cake records
  for (const c of cakeRecords) {
    if (c.remainingCount !== null) {
      c.data.availableCount = Math.max(0, c.remainingCount);
      if (c.data.availableCount === 0) {
        c.data.isActive = false;
      }
    }
  }

  // 4. Commit all writes cleanly in Firestore batches (max 400 writes per batch)
  const allOps = [
    ...cakeRecords.map((c) => ({
      ref: c.ref,
      data: {
        ...c.data,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
      merge: false,
    })),
    ...orderRecords.map((o) => ({
      ref: o.ref,
      data: o.data,
      merge: false,
    })),
    {
      ref: counterRef,
      data: {
        currentCount: startToken + ORDER_COUNT,
        lastAssignedToken: startToken + ORDER_COUNT - 1,
        lastOrderId: orderRecords[orderRecords.length - 1].ref.id,
        updatedAt: serverTimestamp(),
      },
      merge: true,
    },
  ];

  console.log(`\nWriting ${allOps.length} Firestore operations in batches...`);
  for (let i = 0; i < allOps.length; i += 400) {
    const chunk = allOps.slice(i, i + 400);
    const batch = writeBatch(db);
    for (const op of chunk) {
      if (op.merge) {
        batch.set(op.ref, op.data, { merge: true });
      } else {
        batch.set(op.ref, op.data);
      }
    }
    await batch.commit();
    console.log(`Committed batch (${Math.min(i + 400, allOps.length)}/${allOps.length})`);
  }

  // 5. Summary Report
  console.log('\n==================================================');
  console.log('SEEDING COMPLETED SUCCESSFULLY');
  console.log('==================================================');
  console.log(`Cakes Added:  ${cakeRecords.length} (5 unlimited, 2 limited)`);
  for (const c of cakeRecords) {
    if (c.initialLimit !== null) {
      const ordered = c.initialLimit - c.data.availableCount;
      console.log(
        `  - [LIMITED] ${c.data.name}: initial=${c.initialLimit}, ordered=${ordered}, remaining=${c.data.availableCount}, isActive=${c.data.isActive}`
      );
    } else {
      console.log(`  - [UNLIMITED] ${c.data.name}`);
    }
  }
  console.log(`Orders Added: ${orderRecords.length}`);
  console.log(
    `Tokens Range: #${String(startToken).padStart(3, '0')} -> #${String(startToken + ORDER_COUNT - 1).padStart(3, '0')}`
  );
  console.log(
    `Next Token:   #${String(startToken + ORDER_COUNT).padStart(3, '0')}`
  );
  console.log('==================================================\n');
  process.exit(0);
}

main().catch((err) => {
  console.error('\nSeeding failed:', err.message || err);
  process.exit(1);
});
