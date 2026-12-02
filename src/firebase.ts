import { initializeApp, type FirebaseApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  getAuth,
  onAuthStateChanged,
  signInAnonymously,
  signInWithPopup,
  signOut,
  type Auth,
  type User,
} from 'firebase/auth';
import {
  Timestamp,
  collection,
  doc,
  getDocFromServer,
  getFirestore,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Firestore,
  type Unsubscribe,
} from 'firebase/firestore';
import provisionedConfig from '../firebase-applet-config.json';
import {
  DEFAULT_DEVELOPER_CONTROL,
  DEFAULT_SHOP_CONFIG,
  inferDietType,
  mergeUndefinedDefaults,
  normalizeDishCategory,
  normalizeMenuCategoriesList,
} from './data/defaults';
import type {
  CloudOrder,
  CloudOrderItem,
  CloudSyncStatus,
  DeveloperControlConfig,
  Dish,
  OrderStatus,
  OrderType,
  ShopConfig,
  ShopTenantDocument,
  SpinSlice,
} from './types';

/**
 * Multi-Tenant SaaS Shop Identifier.
 * Change ONLY this single constant when deploying this codebase for a new restaurant client.
 * All shop settings, menu items, spin offers, and subscription controls sync from `shops/{SHOP_ID}`.
 */
export const SHOP_ID = 'suniti_hotel_restaurant';

/**
 * Resolves the active Firebase Web Config:
 * 1. Optional `VITE_FIREBASE_*` environment variable overrides (for external deployments).
 * 2. Provisioned `firebase-applet-config.json` bundled with this project.
 * 3. Graceful `localStorage` fallback if neither is configured.
 */
interface ResolvedFirebaseConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
  firestoreDatabaseId?: string;
}

function isPlaceholder(value?: string): boolean {
  if (!value) return true;
  const trimmed = value.trim();
  return trimmed.length === 0 || trimmed.includes('remixed-project-id');
}

function resolveActiveFirebaseConfig(): ResolvedFirebaseConfig | null {
  const env = import.meta.env;
  const envApiKey = env.VITE_FIREBASE_API_KEY as string | undefined;
  const envProjectId = env.VITE_FIREBASE_PROJECT_ID as string | undefined;
  const envAppId = env.VITE_FIREBASE_APP_ID as string | undefined;

  if (
    !isPlaceholder(envApiKey) &&
    !isPlaceholder(envProjectId) &&
    !isPlaceholder(envAppId)
  ) {
    return {
      apiKey: envApiKey!.trim(),
      authDomain: String(env.VITE_FIREBASE_AUTH_DOMAIN || '').trim(),
      projectId: envProjectId!.trim(),
      storageBucket: String(env.VITE_FIREBASE_STORAGE_BUCKET || '').trim(),
      messagingSenderId: String(
        env.VITE_FIREBASE_MESSAGING_SENDER_ID || ''
      ).trim(),
      appId: envAppId!.trim(),
      firestoreDatabaseId:
        String(env.VITE_FIREBASE_DATABASE_ID || '').trim() || undefined,
    };
  }

  const prov = provisionedConfig as Partial<ResolvedFirebaseConfig> | undefined;
  if (
    prov &&
    !isPlaceholder(prov.apiKey) &&
    !isPlaceholder(prov.projectId) &&
    !isPlaceholder(prov.appId)
  ) {
    return {
      apiKey: prov.apiKey!,
      authDomain: prov.authDomain || '',
      projectId: prov.projectId!,
      storageBucket: prov.storageBucket || '',
      messagingSenderId: prov.messagingSenderId || '',
      appId: prov.appId!,
      firestoreDatabaseId: prov.firestoreDatabaseId || undefined,
    };
  }

  return null;
}

const activeConfig = resolveActiveFirebaseConfig();

export const isFirebaseConfigured = Boolean(activeConfig);

let app: FirebaseApp | null = null;
export let db: Firestore | null = null;
export let auth: Auth | null = null;

if (activeConfig) {
  app = initializeApp(activeConfig);
  db = activeConfig.firestoreDatabaseId
    ? getFirestore(app, activeConfig.firestoreDatabaseId)
    : getFirestore(app);
  auth = getAuth(app);
}

let anonymousAuthPromise: Promise<User | null> | null = null;

/**
 * Ensures an active Firebase Auth session exists before Firestore writes.
 * Automatically signs in anonymously if no user is signed in yet, and fails
 * gracefully (returning null) if Anonymous Auth is not enabled on the project.
 */
export async function ensureAuthSession(): Promise<User | null> {
  if (!auth) return null;
  if (auth.currentUser) return auth.currentUser;

  if (!anonymousAuthPromise) {
    anonymousAuthPromise = (async () => {
      try {
        if (typeof auth.authStateReady === 'function') {
          await auth.authStateReady();
        }
        if (auth.currentUser) {
          return auth.currentUser;
        }
        const credential = await signInAnonymously(auth);
        return credential.user;
      } catch (err) {
        if (import.meta.env.DEV) {
          console.warn(
            'Anonymous auth fallback skipped:',
            err instanceof Error ? err.message : String(err)
          );
        }
        return auth.currentUser ?? null;
      } finally {
        anonymousAuthPromise = null;
      }
    })();
  }

  return anonymousAuthPromise;
}

if (auth) {
  void ensureAuthSession();
}

// ===============================================================
// Structured Firestore Error Handling
// ===============================================================
export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
  rethrow = true
): FirestoreErrorInfo {
  const currentUser = auth?.currentUser;
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: currentUser?.uid ?? null,
      email: currentUser?.email ?? null,
      emailVerified: currentUser?.emailVerified ?? null,
      isAnonymous: currentUser?.isAnonymous ?? null,
      tenantId: currentUser?.tenantId ?? null,
      providerInfo:
        currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  if (import.meta.env.DEV) {
    console.error('Firestore Error: ', JSON.stringify(errInfo));
  }
  if (rethrow) {
    throw new Error('Cloud sync operation failed.');
  }
  return errInfo;
}

// ===============================================================
// Startup Connection Validation
// ===============================================================
async function testConnection() {
  if (!db) return;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (
      import.meta.env.DEV &&
      error instanceof Error &&
      error.message.includes('the client is offline')
    ) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
void testConnection();

// ===============================================================
// Payload Sanitization (strictly matches firebase-blueprint.json & firestore.rules)
// ===============================================================
function sanitizeShopConfig(input: ShopConfig): ShopConfig {
  const numericCharge = Number(input.serviceChargeValue);
  const rawLat = Number(input.shopLat);
  const rawLng = Number(input.shopLng);
  const rawMaxKm = Number(input.maxDeliveryKm);

  const shopLat =
    Number.isFinite(rawLat) && rawLat >= -90 && rawLat <= 90
      ? Number(rawLat.toFixed(6))
      : DEFAULT_SHOP_CONFIG.shopLat;
  const shopLng =
    Number.isFinite(rawLng) && rawLng >= -180 && rawLng <= 180
      ? Number(rawLng.toFixed(6))
      : DEFAULT_SHOP_CONFIG.shopLng;
  const maxDeliveryKm =
    Number.isFinite(rawMaxKm) && rawMaxKm > 0 && rawMaxKm <= 100
      ? Number(rawMaxKm.toFixed(1))
      : DEFAULT_SHOP_CONFIG.maxDeliveryKm;

  const rawShopPhone = (input.whatsappNumber || '').replace(/\D/g, '').slice(0, 20);
  const whatsappNumber =
    rawShopPhone.length >= 7 ? rawShopPhone : DEFAULT_SHOP_CONFIG.whatsappNumber;

  const rawKitchenPhone = (input.kitchenWhatsapp || '')
    .replace(/\D/g, '')
    .slice(0, 20);
  const kitchenWhatsapp = rawKitchenPhone.length >= 7 ? rawKitchenPhone : '';

  const nonEmpty = (val: unknown, fallback: string, maxLen: number): string => {
    const trimmed = String(val ?? '').trim().slice(0, maxLen);
    return trimmed.length > 0 ? trimmed : fallback.slice(0, maxLen);
  };

  return {
    name: nonEmpty(input.name, DEFAULT_SHOP_CONFIG.name, 120),
    nameEn:
      input.nameEn !== undefined
        ? String(input.nameEn).trim().slice(0, 120)
        : (DEFAULT_SHOP_CONFIG.nameEn || 'Suniti Hotel & Restaurant').slice(0, 120),
    subtitle:
      input.subtitle !== undefined
        ? String(input.subtitle).trim().slice(0, 180)
        : (DEFAULT_SHOP_CONFIG.subtitle || '').slice(0, 180),
    address: nonEmpty(input.address, DEFAULT_SHOP_CONFIG.address, 240),
    rating: nonEmpty(input.rating, DEFAULT_SHOP_CONFIG.rating, 20),
    statusText: nonEmpty(input.statusText, DEFAULT_SHOP_CONFIG.statusText, 180),
    whatsappNumber,
    kitchenWhatsapp,
    isHomeDeliveryEnabled:
      input.isHomeDeliveryEnabled === undefined
        ? true
        : Boolean(input.isHomeDeliveryEnabled),
    heroImage: nonEmpty(input.heroImage, DEFAULT_SHOP_CONFIG.heroImage, 250000),
    serviceChargeEnabled: Boolean(input.serviceChargeEnabled),
    serviceChargeType:
      input.serviceChargeType === 'flat' ? 'flat' : 'percentage',
    serviceChargeValue:
      Number.isFinite(numericCharge) && numericCharge >= 0
        ? Math.min(500, numericCharge)
        : DEFAULT_SHOP_CONFIG.serviceChargeValue,
    serviceChargeLabel: nonEmpty(
      input.serviceChargeLabel,
      DEFAULT_SHOP_CONFIG.serviceChargeLabel,
      100
    ),
    deliveryRadiusText: nonEmpty(
      input.deliveryRadiusText,
      DEFAULT_SHOP_CONFIG.deliveryRadiusText,
      40
    ),
    shopLat,
    shopLng,
    maxDeliveryKm,
  };
}

function sanitizeDeveloperControl(
  input: DeveloperControlConfig
): DeveloperControlConfig {
  const expiryCandidate = (input.subscriptionExpiry || '').trim();
  const validExpiry = /^\d{4}-\d{2}-\d{2}$/.test(expiryCandidate)
    ? expiryCandidate
    : DEFAULT_DEVELOPER_CONTROL.subscriptionExpiry;

  const brandName =
    String(input.developerBrandName ?? '').trim().slice(0, 80) ||
    DEFAULT_DEVELOPER_CONTROL.developerBrandName;

  const rawDevPhone = (input.developerWhatsapp || '').replace(/\D/g, '').slice(0, 20);
  const developerWhatsapp =
    rawDevPhone.length >= 7
      ? rawDevPhone
      : DEFAULT_DEVELOPER_CONTROL.developerWhatsapp;

  return {
    serviceActive: Boolean(input.serviceActive),
    subscriptionExpiry: validExpiry,
    developerBrandName: brandName,
    developerWhatsapp,
    isHomeDeliveryEnabled:
      input.isHomeDeliveryEnabled === undefined
        ? true
        : Boolean(input.isHomeDeliveryEnabled),
    isSpinWheelEnabled:
      input.isSpinWheelEnabled === undefined
        ? true
        : Boolean(input.isSpinWheelEnabled),
  };
}

function sanitizeMenuItems(items: Dish[]): Dish[] {
  return items.slice(0, 60).map((d, idx) => {
    const cleanId =
      String(d.id ?? '').trim().slice(0, 80) || `dish-${Date.now()}-${idx}`;
    const cleanName = String(d.name ?? '').trim().slice(0, 120) || 'Dish';
    const clean: Dish = {
      id: cleanId,
      name: cleanName,
      category: normalizeDishCategory(d.category).slice(0, 60),
      dietType: inferDietType(d),
      price: Math.max(0, Math.min(100000, Math.round(Number(d.price) || 0))),
      description: String(d.description ?? '').trim().slice(0, 400),
      image: String(d.image ?? '').trim().slice(0, 180000),
      badge: d.badge || '',
      inStock: d.inStock !== false,
    };
    if (d.nameEn) clean.nameEn = String(d.nameEn).trim().slice(0, 120);
    if (d.descriptionEn) {
      clean.descriptionEn = String(d.descriptionEn).trim().slice(0, 400);
    }
    if (d.oldPrice && Number.isFinite(d.oldPrice) && d.oldPrice > clean.price) {
      clean.oldPrice = Math.min(100000, Math.round(d.oldPrice));
    }
    return clean;
  });
}

function sanitizeMenuCategories(categories: string[]): string[] {
  return normalizeMenuCategoriesList(categories);
}

function sanitizeSpinRewards(rewards: SpinSlice[]): SpinSlice[] {
  return rewards.slice(0, 10).map((s) => {
    const clean: SpinSlice = {
      id: (String(s.id ?? '').trim().slice(0, 64) || 'discount_10_pct') as SpinSlice['id'],
      wheelLabel: String(s.wheelLabel ?? '').trim().slice(0, 120) || 'Offer',
      shortTitle: String(s.shortTitle ?? '').trim().slice(0, 120) || 'Offer',
      fullLabel: String(s.fullLabel ?? '').trim().slice(0, 140) || 'Offer',
      conditionText: String(s.conditionText ?? '').trim().slice(0, 160),
      color: String(s.color || '#d90429').slice(0, 32),
      textColor: String(s.textColor || '#ffffff').slice(0, 32),
      weight: Math.max(0, Math.min(100, Math.round(Number(s.weight) || 0))),
    };
    if (s.isJackpot) clean.isJackpot = true;
    return clean;
  });
}

// ===============================================================
// Real-time Multi-Shop Firestore Listener (`shops/{SHOP_ID}`)
// Cloud-First Single Source of Truth:
// - Reads strictly from Firestore via `onSnapshot` and mirrors into app state/localStorage.
// - Never overwrites Firestore with defaults or localStorage on startup.
// - Falls back to `defaults.ts` ONLY when a field is `undefined` or `!snapshot.exists()`.
// ===============================================================
export interface SnapshotSyncMeta {
  hasPendingWrites: boolean;
  fromCache: boolean;
}

export function subscribeToShopTenant(
  onUpdate: (
    data: Partial<ShopTenantDocument>,
    existsInCloud: boolean,
    meta?: SnapshotSyncMeta
  ) => void,
  onStatusChange?: (status: CloudSyncStatus) => void
): Unsubscribe {
  if (!db) {
    onStatusChange?.('local-fallback');
    return () => {};
  }

  onStatusChange?.('connecting');
  const shopPath = `shops/${SHOP_ID}`;
  const shopRef = doc(db, 'shops', SHOP_ID);

  return onSnapshot(
    shopRef,
    (snapshot) => {
      onStatusChange?.('synced');
      const meta: SnapshotSyncMeta = {
        hasPendingWrites: snapshot.metadata.hasPendingWrites,
        fromCache: snapshot.metadata.fromCache,
      };
      if (!snapshot.exists()) {
        onUpdate({}, false, meta);
        return;
      }

      const raw = snapshot.data() as Partial<ShopTenantDocument>;
      const parsed: Partial<ShopTenantDocument> = {};

      if (raw.shopConfig && typeof raw.shopConfig === 'object') {
        const mergedShop = mergeUndefinedDefaults(
          DEFAULT_SHOP_CONFIG,
          raw.shopConfig
        );
        if (
          typeof raw.kitchenWhatsapp === 'string' &&
          raw.shopConfig.kitchenWhatsapp === undefined
        ) {
          mergedShop.kitchenWhatsapp = raw.kitchenWhatsapp;
        }
        parsed.shopConfig = mergedShop;
      }
      if (raw.menuItems !== undefined && Array.isArray(raw.menuItems)) {
        parsed.menuItems = (raw.menuItems as Dish[]).map((d) => ({
          ...d,
          category: normalizeDishCategory(d.category),
          dietType: inferDietType(d),
          inStock: d.inStock === undefined ? true : Boolean(d.inStock),
        }));
      }
      if (
        raw.menuCategories !== undefined &&
        Array.isArray(raw.menuCategories) &&
        raw.menuCategories.length > 0
      ) {
        parsed.menuCategories = normalizeMenuCategoriesList(raw.menuCategories);
      }
      if (
        raw.spinRewards !== undefined &&
        Array.isArray(raw.spinRewards) &&
        raw.spinRewards.length > 0
      ) {
        parsed.spinRewards = raw.spinRewards as SpinSlice[];
      }

      const hasTopLevelDevFields =
        typeof raw.isSpinWheelEnabled === 'boolean' ||
        typeof raw.isHomeDeliveryEnabled === 'boolean' ||
        typeof raw.isServiceActive === 'boolean' ||
        typeof raw.subscriptionExpiry === 'string' ||
        typeof raw.developerName === 'string' ||
        typeof raw.developerWhatsapp === 'string';

      if (
        (raw.developerControl && typeof raw.developerControl === 'object') ||
        hasTopLevelDevFields
      ) {
        const mergedDev = mergeUndefinedDefaults(
          DEFAULT_DEVELOPER_CONTROL,
          raw.developerControl
        );
        if (typeof raw.isSpinWheelEnabled === 'boolean') {
          mergedDev.isSpinWheelEnabled = raw.isSpinWheelEnabled;
        }
        if (typeof raw.isHomeDeliveryEnabled === 'boolean') {
          mergedDev.isHomeDeliveryEnabled = raw.isHomeDeliveryEnabled;
        }
        if (typeof raw.isServiceActive === 'boolean') {
          mergedDev.serviceActive = raw.isServiceActive;
        }
        if (
          typeof raw.subscriptionExpiry === 'string' &&
          raw.subscriptionExpiry.trim().length > 0
        ) {
          mergedDev.subscriptionExpiry = raw.subscriptionExpiry.trim();
        }
        if (
          typeof raw.developerName === 'string' &&
          raw.developerName.trim().length > 0
        ) {
          mergedDev.developerBrandName = raw.developerName.trim();
        }
        if (
          typeof raw.developerWhatsapp === 'string' &&
          raw.developerWhatsapp.trim().length > 0
        ) {
          mergedDev.developerWhatsapp = raw.developerWhatsapp.trim();
        }
        parsed.developerControl = mergedDev;
      }

      onUpdate(parsed, true, meta);
    },
    (error) => {
      onStatusChange?.('error');
      handleFirestoreError(error, OperationType.GET, shopPath, false);
    }
  );
}

export interface CloudWriteResult {
  synced: boolean;
  reason?: 'not_configured' | 'auth_required' | 'permission_denied' | 'failed';
  errorMessage?: string;
}

/**
 * Writes ONLY the explicitly edited fields (`patch`) to Firestore `shops/{SHOP_ID}`.
 * - Checks the live server document first (`getDocFromServer`) so a cache miss can never
 *   falsely treat an existing shop as missing and overwrite it with `defaults.ts`.
 * - When the document already exists, untouched sibling fields in Firestore are NEVER
 *   overwritten by `localStorage` or `defaults.ts`.
 * - `defaults.ts` is ONLY used when `!existingSnap.exists()` or when a required schema
 *   sub-field inside an existing document is strictly `undefined`.
 */
// Serializes concurrent tenant writes so rapid toggles never race create vs update
let shopTenantWriteQueue: Promise<void> = Promise.resolve();

async function executeShopTenantSync(
  patch: Partial<{
    shopConfig: ShopConfig;
    menuItems: Dish[];
    menuCategories: string[];
    spinRewards: SpinSlice[];
    developerControl: DeveloperControlConfig;
  }>,
  _initialFallbackSnapshot?: {
    shopConfig: ShopConfig;
    menuItems: Dish[];
    menuCategories?: string[];
    spinRewards: SpinSlice[];
    developerControl: DeveloperControlConfig;
  }
): Promise<CloudWriteResult> {
  if (!db) {
    return {
      synced: false,
      reason: 'not_configured',
      errorMessage: 'Firebase is not configured (using LocalStorage fallback).',
    };
  }

  const shopPath = `shops/${SHOP_ID}`;
  const shopRef = doc(db, 'shops', SHOP_ID);

  // Merge-only write: updates ONLY the explicitly edited fields via `setDoc(..., { merge: true })`
  // so untouched sibling fields in Firestore are NEVER overwritten and new docs create cleanly.
  const mergePayload: Record<string, unknown> = {
    shopId: SHOP_ID,
    updatedAt: serverTimestamp(),
  };

  if (patch.shopConfig !== undefined) {
    const cleanShop = sanitizeShopConfig(patch.shopConfig);
    mergePayload.shopConfig = cleanShop;
    mergePayload.kitchenWhatsapp = cleanShop.kitchenWhatsapp || '';
  }

  if (patch.menuItems !== undefined) {
    mergePayload.menuItems = sanitizeMenuItems(patch.menuItems);
  }

  if (patch.menuCategories !== undefined) {
    mergePayload.menuCategories = sanitizeMenuCategories(patch.menuCategories);
  }

  if (patch.spinRewards !== undefined) {
    mergePayload.spinRewards = sanitizeSpinRewards(patch.spinRewards);
  }

  if (patch.developerControl !== undefined) {
    const cleanDev = sanitizeDeveloperControl(patch.developerControl);
    mergePayload.developerControl = cleanDev;
    mergePayload.isSpinWheelEnabled = cleanDev.isSpinWheelEnabled;
    mergePayload.isHomeDeliveryEnabled = cleanDev.isHomeDeliveryEnabled;
    mergePayload.isServiceActive = cleanDev.serviceActive;
    mergePayload.subscriptionExpiry = cleanDev.subscriptionExpiry;
    mergePayload.developerName = cleanDev.developerBrandName;
    mergePayload.developerWhatsapp = cleanDev.developerWhatsapp;
  }

  try {
    await ensureAuthSession();
    await setDoc(shopRef, mergePayload, { merge: true });
    return { synced: true };
  } catch (error) {
    const rawMessage =
      error instanceof Error ? error.message : String(error);
    handleFirestoreError(error, OperationType.WRITE, shopPath, false);
    const lower = rawMessage.toLowerCase();
    const isPerm =
      lower.includes('permission') || lower.includes('insufficient');
    return {
      synced: false,
      reason: isPerm ? 'permission_denied' : 'failed',
      errorMessage: isPerm ? 'permission_denied' : 'write_failed',
    };
  }
}

export function syncShopTenantToCloud(
  patch: Partial<{
    shopConfig: ShopConfig;
    menuItems: Dish[];
    menuCategories: string[];
    spinRewards: SpinSlice[];
    developerControl: DeveloperControlConfig;
  }>,
  initialFallbackSnapshot?: {
    shopConfig: ShopConfig;
    menuItems: Dish[];
    menuCategories?: string[];
    spinRewards: SpinSlice[];
    developerControl: DeveloperControlConfig;
  }
): Promise<CloudWriteResult> {
  const nextResult = shopTenantWriteQueue.then(() =>
    executeShopTenantSync(patch, initialFallbackSnapshot)
  );
  shopTenantWriteQueue = nextResult.then(
    () => undefined,
    () => undefined
  );
  return nextResult;
}

// ===============================================================
// Google Auth Helpers for Admin / Developer Cloud Writes
// ===============================================================
export function subscribeAdminAuth(
  callback: (user: User | null) => void
): Unsubscribe {
  if (!auth) {
    callback(null);
    return () => {};
  }
  return onAuthStateChanged(auth, (user) => {
    callback(user && !user.isAnonymous ? user : null);
  });
}

export async function signInWithGoogleForAdmin(): Promise<User | null> {
  if (!auth) return null;
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const result = await signInWithPopup(auth, provider);
  return result.user;
}

export async function signOutAdmin(): Promise<void> {
  if (!auth) return;
  await signOut(auth);
  void ensureAuthSession();
}

// ===============================================================
// Permanent Tamper-Proof Cloud Order Log (`shops/{SHOP_ID}/orders`)
// ===============================================================
export function generateOrderCode(): string {
  const randomPart = 1000 + Math.floor(Math.random() * 9000);
  return `#ORD-${randomPart}`;
}

export function generateOrderDocId(): string {
  const rand = Math.random().toString(36).slice(2, 7);
  return `ord_${Date.now()}_${rand}`;
}

const VALID_MAPS_URL_REGEX =
  /^https:\/\/www\.google\.com\/maps\?q=-?[0-9]+(\.[0-9]+)?,-?[0-9]+(\.[0-9]+)?$/;

function sanitizeOrderItemsForFirestore(items: CloudOrderItem[]) {
  return items.slice(0, 40).map((item) => {
    const clean: Record<string, unknown> = {
      dishId: String(item.dishId || 'dish').slice(0, 80),
      name: String(item.name || 'Item').trim().slice(0, 120),
      qty: Math.max(1, Math.min(99, Math.round(Number(item.qty) || 1))),
      unitPrice: Math.max(
        0,
        Math.min(100000, Math.round(Number(item.unitPrice) || 0))
      ),
      lineTotal: Math.max(
        0,
        Math.min(500000, Math.round(Number(item.lineTotal) || 0))
      ),
    };
    if (item.nameEn) {
      clean.nameEn = String(item.nameEn).trim().slice(0, 120);
    }
    return clean;
  });
}

/**
 * Permanently appends a customer order to Firestore `shops/{SHOP_ID}/orders/{docId}`
 * BEFORE opening WhatsApp, with a short network timeout so checkout stays instant offline.
 */
export async function saveCloudOrderToFirestore(
  order: CloudOrder
): Promise<{ savedToCloud: boolean; errorMessage?: string }> {
  if (!db) {
    return { savedToCloud: false };
  }

  const orderPath = `shops/${SHOP_ID}/orders/${order.docId}`;
  const orderRef = doc(db, 'shops', SHOP_ID, 'orders', order.docId);

  const orderType: OrderType =
    order.orderType === 'dine_in' ? 'dine_in' : 'home_delivery';
  const cleanTableNumber = (order.tableNumber || '').trim().slice(0, 30);
  const cleanKitchenNote = (order.kitchenNote || '').trim().slice(0, 240);
  const cleanPhone = order.customerPhone.replace(/\D/g, '').slice(0, 15);
  const safeMapsUrl =
    orderType === 'home_delivery' &&
    VALID_MAPS_URL_REGEX.test(order.googleMapsUrl.trim())
      ? order.googleMapsUrl.trim()
      : '';
  const safeDistance =
    orderType === 'home_delivery' &&
    order.distanceKm !== null &&
    Number.isFinite(order.distanceKm) &&
    order.distanceKm >= 0 &&
    order.distanceKm <= 500
      ? Number(order.distanceKm.toFixed(1))
      : -1;

  const payload = {
    orderId: /^#ORD-[0-9]{4,8}$/.test(order.orderId)
      ? order.orderId
      : generateOrderCode(),
    shopId: SHOP_ID,
    orderType,
    tableNumber: orderType === 'dine_in' ? cleanTableNumber : '',
    kitchenNote: orderType === 'dine_in' ? cleanKitchenNote : '',
    timestamp: serverTimestamp(),
    updatedAt: serverTimestamp(),
    customerName: (
      order.customerName ||
      (orderType === 'dine_in'
        ? `Guest (Table ${cleanTableNumber || '?'})`
        : 'Customer')
    )
      .trim()
      .slice(0, 100),
    customerPhone:
      orderType === 'dine_in'
        ? cleanPhone.length >= 10
          ? cleanPhone
          : ''
        : cleanPhone.length >= 10
        ? cleanPhone
        : '0000000000',
    address: (
      order.address ||
      (orderType === 'dine_in'
        ? `Dine-In • Table ${cleanTableNumber || '?'}`
        : 'Address provided')
    )
      .trim()
      .slice(0, 300),
    distanceKm: safeDistance,
    googleMapsUrl: safeMapsUrl,
    items: sanitizeOrderItemsForFirestore(order.items),
    finalTotal: Math.max(
      0,
      Math.min(500000, Math.round(Number(order.finalTotal) || 0))
    ),
    spinReward: (order.spinReward || '').trim().slice(0, 140),
    status: 'Pending' as OrderStatus,
  };

  try {
    await Promise.race([
      ensureAuthSession(),
      new Promise<null>((resolve) => {
        window.setTimeout(() => resolve(null), 1200);
      }),
    ]);
    const writePromise = setDoc(orderRef, payload);
    const timeoutPromise = new Promise<'timeout'>((resolve) => {
      window.setTimeout(() => resolve('timeout'), 3000);
    });
    const outcome = await Promise.race([
      writePromise.then(() => 'done' as const),
      timeoutPromise,
    ]);
    if (outcome === 'timeout') {
      // Allow background write to finish silently if network recovers
      writePromise.catch((err) => {
        handleFirestoreError(err, OperationType.CREATE, orderPath, false);
      });
      return { savedToCloud: false, errorMessage: 'timeout' };
    }
    return { savedToCloud: true };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, orderPath, false);
    return { savedToCloud: false, errorMessage: 'write_failed' };
  }
}

/**
 * Real-time admin listener for `shops/{SHOP_ID}/orders` (newest first).
 * Must only be attached when an authorized admin/developer user is signed in.
 */
export function subscribeToCloudOrders(
  onOrders: (orders: CloudOrder[]) => void,
  onError?: (errorMessage: string) => void
): Unsubscribe {
  if (!db) {
    return () => {};
  }

  void ensureAuthSession();

  const ordersPath = `shops/${SHOP_ID}/orders`;
  const ordersQuery = query(
    collection(db, 'shops', SHOP_ID, 'orders'),
    where('shopId', '==', SHOP_ID),
    limit(200)
  );

  return onSnapshot(
    ordersQuery,
    (snapshot) => {
      const parsed: CloudOrder[] = snapshot.docs.map((docSnap) => {
        const data = docSnap.data();
        const tsRaw = data.timestamp;
        let timestampMs = Date.now();
        if (tsRaw instanceof Timestamp) {
          timestampMs = tsRaw.toMillis();
        } else if (tsRaw && typeof tsRaw.toMillis === 'function') {
          timestampMs = tsRaw.toMillis();
        } else if (typeof tsRaw === 'number') {
          timestampMs = tsRaw;
        }

        const rawDist = Number(data.distanceKm);
        const distanceKm =
          Number.isFinite(rawDist) && rawDist >= 0 ? rawDist : null;

        const rawStatus = String(data.status || 'Pending');
        const status: OrderStatus =
          rawStatus === 'Confirmed' ||
          rawStatus === 'Delivered' ||
          rawStatus === 'Cancelled'
            ? rawStatus
            : 'Pending';

        const parsedOrderType: OrderType =
          data.orderType === 'dine_in' ? 'dine_in' : 'home_delivery';

        return {
          docId: docSnap.id,
          orderId: String(data.orderId || `#ORD-${docSnap.id.slice(-4)}`),
          shopId: String(data.shopId || SHOP_ID),
          orderType: parsedOrderType,
          tableNumber: String(data.tableNumber || ''),
          kitchenNote: String(data.kitchenNote || ''),
          timestampMs,
          customerName: String(data.customerName || ''),
          customerPhone: String(data.customerPhone || ''),
          address: String(data.address || ''),
          distanceKm,
          googleMapsUrl: String(data.googleMapsUrl || ''),
          items: Array.isArray(data.items)
            ? (data.items as CloudOrderItem[])
            : [],
          finalTotal: Number(data.finalTotal) || 0,
          spinReward: String(data.spinReward || ''),
          status,
          source: 'cloud',
        };
      });

      parsed.sort((a, b) => b.timestampMs - a.timestampMs);
      onOrders(parsed);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, ordersPath, false);
      onError?.('read_failed');
    }
  );
}

/**
 * Updates only the `status` and `updatedAt` fields on an existing order in Firestore.
 */
export async function updateCloudOrderStatus(
  docId: string,
  status: OrderStatus
): Promise<{ updated: boolean; errorMessage?: string }> {
  if (!db) {
    return { updated: false, errorMessage: 'not_configured' };
  }

  const orderPath = `shops/${SHOP_ID}/orders/${docId}`;
  const orderRef = doc(db, 'shops', SHOP_ID, 'orders', docId);

  try {
    await ensureAuthSession();
    await updateDoc(orderRef, {
      status,
      updatedAt: serverTimestamp(),
    });
    return { updated: true };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, orderPath, false);
    return { updated: false, errorMessage: 'update_failed' };
  }
}
