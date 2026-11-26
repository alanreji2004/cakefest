import {
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  EmailAuthProvider,
  reauthenticateWithCredential,
  createUserWithEmailAndPassword,
  updateProfile
} from 'firebase/auth';
import { auth, ADMIN_EMAIL } from './firebase';
import { logAdminAction } from './adminLogService';

export async function loginAdmin(email, password) {
  const normalizedEmail = email.trim().toLowerCase();
  const normalizedAdmin = ADMIN_EMAIL.trim().toLowerCase();

  if (normalizedEmail !== normalizedAdmin) {
    throw new Error(`Unauthorized: Only ${ADMIN_EMAIL} is permitted to access the administrative system.`);
  }

  const credential = await signInWithEmailAndPassword(auth, normalizedEmail, password);
  const user = credential.user;

  if (!user.email || user.email.toLowerCase() !== normalizedAdmin) {
    await signOut(auth);
    throw new Error('Unauthorized access: Account email does not match the designated administrator.');
  }

  await logAdminAction({
    adminId: user.email,
    action: 'ADMIN_LOGIN',
    description: `Administrator ${user.email} signed into the Cake Fest management dashboard.`,
  });

  return user;
}

export async function logoutAdmin() {
  const currentUser = auth.currentUser;
  if (currentUser) {
    await logAdminAction({
      adminId: currentUser.email || 'admin',
      action: 'ADMIN_LOGOUT',
      description: 'Administrator signed out.',
    });
  }
  return signOut(auth);
}

export async function reauthenticateAdmin(password) {
  const user = auth.currentUser;
  if (!user || !user.email) {
    throw new Error('No administrator currently signed in.');
  }

  const credential = EmailAuthProvider.credential(user.email, password);
  await reauthenticateWithCredential(user, credential);
  return true;
}

export async function setupAdminAccount(email, password) {
  const normalizedEmail = email.trim().toLowerCase();
  const normalizedAdmin = ADMIN_EMAIL.trim().toLowerCase();

  if (normalizedEmail !== normalizedAdmin) {
    throw new Error(`Only ${ADMIN_EMAIL} can be initialized as admin.`);
  }

  const cred = await createUserWithEmailAndPassword(auth, normalizedEmail, password);
  await updateProfile(cred.user, {
    displayName: "St. Mary's Youth Association Admin"
  });

  await logAdminAction({
    adminId: normalizedEmail,
    action: 'ADMIN_SETUP',
    description: 'Initial administrator account created successfully.',
  });

  return cred.user;
}

export function onAdminAuthStateChanged(callback) {
  return onAuthStateChanged(auth, (user) => {
    if (user) {
      const isAuthorized = user.email && user.email.toLowerCase() === ADMIN_EMAIL.trim().toLowerCase();
      callback({
        user,
        isAuthenticated: isAuthorized,
        isAdmin: isAuthorized,
      });
    } else {
      callback({
        user: null,
        isAuthenticated: false,
        isAdmin: false,
      });
    }
  });
}
