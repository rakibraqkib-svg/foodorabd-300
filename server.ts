import 'dotenv/config';
import express from 'express';
import http from 'node:http';
import path from 'node:path';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import JSZip from 'jszip';
import { and, asc, desc, eq, inArray, isNull, ne, notInArray, or, sql } from 'drizzle-orm';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import { z } from 'zod';
import { db, hasDatabaseConfig } from './src/db/index.ts';
import {
  aiProviders,
  auditLogs,
  commissionLedger,
  coupons,
  customerAddresses,
  favorites,
  foodItems,
  localCredentials,
  notifications,
  orderEmailLogs,
  orderItems,
  orders,
  orderStatusHistory,
  partnerApiKeys,
  paymentGateways,
  paymentTransactions,
  platformSettings,
  restaurantPayouts,
  restaurants,
  reviews,
  riderJobApplications,
  riderJobs,
  riders,
  riderWalletLedger,
  serviceAreas,
  users,
  vendorAdminMessages,
} from './src/db/schema.ts';
import { ensureSchemaTables } from './src/db/ensure-schema.ts';
import { ensureDatabaseSeeded, IMG_BANGLA } from './src/db/seed.ts';
import { IMG_SHOP_BANNER, resolveSandboxDemoPersona } from './src/lib/foodron-shops-logic.ts';
import {
  inferProductPackMeta,
  normalizeProductStockUnit,
  sanitizePositiveDecimal,
} from './src/lib/product-stock-logic.ts';
import {
  buildNotificationRecipientFilter,
  ensureDefaultAiProviders,
  ensureDefaultPaymentGateways,
  getActiveCoupons,
  getAdminWorkspace,
  getApprovedRestaurants,
  getCustomerAddresses,
  getCustomerFavorites,
  getCustomerOrders,
  getFoodronServiceAreas,
  getNotificationsForUser,
  getOrderById,
  getPlatformSettingsRow,
  getRestaurantBySlug,
  getRiderWorkspace,
  getStorefrontProducts,
  getVendorWorkspace,
  toggleCustomerFavorite,
} from './src/db/queries.ts';
import {
  buildPayoutNotificationForOwner,
  buildRestaurantStatusNotification,
  buildReviewNotificationForOwner,
} from './src/lib/notifications-logic.ts';
import { validateScheduledDelivery } from './src/lib/scheduled-delivery.ts';
import {
  calculateAllBangladeshDeliveryRate,
  validateDhakaOnlyDeliveryArea,
} from './src/lib/all-bangladesh-delivery.ts';
import {
  type AuthRequest,
  getOrCreateUser,
  optionalAuth,
  requireAuth,
  requireRole,
  signSandboxToken,
  type UserRole,
} from './src/middleware/auth.ts';
import { supabaseServer } from './src/lib/supabase-admin.ts';
import {
  ADMIN_PIN_DEFAULT_EMAIL,
  type AiHelpLangPreference,
  buildAiHelpSystemInstruction,
  buildBranchRestaurantNames,
  buildOpenRouterChatPayload,
  buildRestaurantUnavailableMessage,
  buildRobotsTxt,
  buildSitemapXml,
  calculateCartItemUnitPrice,
  calculateOrderFinancials,
  calculateSplitOrderFinancials,
  calculateZoneDistanceDeliveryFee,
  canActorModifyUserAccount,
  canOwnerOpenNewRestaurant,
  canRiderAcceptOrders,
  canTransitionOrderStatus,
  canVendorProcessPrepaidOrder,
  type DeliveryMode,
  doesEmailMatchOrder,
  estimateDeliveryFeeAndEta,
  evaluateDeliveryOnlineConversion,
  parseUploadedImageDataUrl,
  evaluateCoupon,
  evaluatePostDeliveryBkashPayment,
  extractAiReplyText,
  coerceSafeErrorText,
  filterGeminiCandidateModels,
  generateFoodoraOwnAiReply,
  getNvidiaCandidateModels,
  haversineDistanceKm,
  isBicycleVehicleType,
  isProtectedSuperAdminEmail,
  isValidExternalAiBaseUrl,
  mergeDeliveryFinancialConfig,
  normalizeAiProviderCode,
  normalizeGatewayCode,
  normalizePartnerProductInput,
  type OrderStatus,
  type PaymentMethod,
  pickNearestStandbyRider,
  resolveRiderCashCollectAmount,
  selectAutoBangladeshiDeliveryService,
  summarizeDhakaZoneRiderCoverage,
  summarizeRiderWalletLedger,
  toAdminAiProviderView,
  toAdminPaymentGatewayView,
  toPublicAiProviderView,
  toPublicPaymentGatewayView,
  validateBroadcastNotification,
  validateRiderJobPayload,
  normalizeVariationsList,
  normalizeAddonsList,
  sanitizeRiderAssignedAreaInput,
  sanitizeRiderProfileUpdate,
  validateVendorAddRiderPayload,
  canActorDeleteUserAccount,
  sanitizeCouponPatch,
  recalculateAdminOrderTotals,
  buildUpdatedRestaurantRatingSummary,
  canActorManageRestaurantOffer,
  buildDefaultSeoJsonLdGraph,
  buildProductRichJsonLdNode,
  buildSeoAuditReport,
  injectDynamicSeoHead,
  injectGoogleSiteVerificationMeta,
  normalizeGoogleAnalyticsId,
  normalizeGoogleSiteVerificationToken,
  normalizeGoogleTagManagerId,
  normalizeMetaPixelId,
  resolveAbsoluteSeoUrl,
} from './src/lib/marketplace-logic.ts';
import { SHOP_CUISINE_PRESETS } from './src/lib/foodron-shops-logic.ts';
import {
  computeAffiliateMarkedUpPrice,
  deriveBasePriceFromSitePrice,
  escapeHtmlText,
  isSafeExternalMenuUrl,
  matchPartnerWebsiteFeedFallback,
  normalizePricingMode,
  parseRestaurantWebsiteMenu,
  type AffiliateOrderActionKind,
} from './src/lib/affiliate-restaurant-logic.ts';
import {
  mergeStorefrontConfig,
  normalizeCustomBanners,
} from './src/lib/storefront-config.ts';
import {
  computeRestaurantLiveStatus,
  DIRECTORY_ONLY_NOTICE_EN,
  normalizeAvailabilityOverride,
  validateFoodronServiceArea,
} from './src/lib/foodron-directory-logic.ts';
import {
  DHAKA_BEST_RESTAURANTS,
  getDefaultCoverForCuisine,
  isCuratedRestaurantAlreadyAdded,
  normalizeRestaurantLookupName,
} from './src/lib/dhaka-restaurants-catalog.ts';
import { getDeliveryProvider } from './src/services/delivery.ts';
import {
  fetchBdtExchangeRates,
  fetchDhakaWeather,
  fetchOsrmRoute,
  reverseOsmGeocode,
  searchMealDbDishes,
  searchOsmPlaces,
} from './src/services/free-apis.ts';
import {
  createAffiliateOrderActionToken,
  getAdminEmailSettingsView,
  getEmailTransportStatus,
  getRecentOrderEmailLogs,
  resendOrderEmailLog,
  resolveCustomerEmailForOrder,
  saveAdminEmailSettings,
  sendAndLogOrderTrackingEmail,
  sendMerchantOrderAlertEmail,
  sendRiderAssignmentEmail,
  sendTestEmail,
  sendTransactionalEmail,
  verifyAffiliateOrderActionToken,
  verifyEmailTransportConnection,
} from './src/services/order-email.ts';
import {
  attachSseRealtimeClient,
  broadcastNotificationEvent,
  broadcastOrderEvent,
  broadcastVendorAdminMessage,
  initRealtimeWebSocketServer,
} from './src/services/realtime.ts';
import {
  clearCustomerLiveLocation,
  setCustomerLiveLocation,
} from './src/services/customer-live-location.ts';
import {
  canShareCustomerLiveLocation,
  isCustomerLiveLocationTerminalStatus,
  sanitizeCustomerLiveLocationInput,
} from './src/lib/customer-location.ts';
import {
  createRealtimeAnalyticsStore,
  getRealtimeAnalyticsSnapshot,
  recordAnalyticsEvent,
  sanitizeAnalyticsInput,
} from './src/lib/realtime-analytics.ts';
import {
  getGatewayAvailability,
  initiatePaymentSession,
  isEnvConfiguredForGateway,
  validatePaymentGatewayConfiguration,
  verifyPaymentServerSide,
} from './src/services/payments.ts';
import {
  canAccessTrackByEmailLookup,
  canUserTrackFullOrder,
  constantTimeEqualStrings,
  consumeRateLimitSlot,
  isValidCoordinatePair,
  isValidMediaOrProofUrl,
  parsePositiveIntId,
  sanitizeNoteText,
  sanitizeOrderDetailForPublicTracking,
  validateBangladeshNid,
  validateBangladeshPhone,
  validateBangladeshTradeLicense,
  validateCheckoutPaymentCompatibility,
  validateContactPhone,
  validateRiderNidOrLicense,
} from './src/lib/order-security.ts';

const authRateLimitBuckets = new Map<string, number[]>();

function createRateLimitMiddleware(scope: string, maxRequests: number, windowMs: number) {
  return (req: express.Request, res: express.Response, next: express.NextFunction) => {
    const clientIp =
      String(req.headers['x-forwarded-for'] || '')
        .split(',')[0]
        .trim() ||
      req.ip ||
      req.socket.remoteAddress ||
      'unknown';
    const check = consumeRateLimitSlot(
      authRateLimitBuckets,
      `${scope}:${clientIp}`,
      maxRequests,
      windowMs
    );
    if (!check.allowed) {
      res.setHeader('Retry-After', String(check.retryAfterSec));
      return res.status(429).json({
        error: `Too many requests. Please wait ${check.retryAfterSec}s before trying again.`,
      });
    }
    next();
  };
}

function timingSafeSecretEquals(expected: string, provided: string): boolean {
  const a = crypto.createHash('sha256').update(expected, 'utf8').digest();
  const b = crypto.createHash('sha256').update(provided, 'utf8').digest();
  return crypto.timingSafeEqual(a, b);
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PROJECT_ROOT =
  path.basename(__dirname) === 'api' ? path.resolve(__dirname, '..') : __dirname;
const UPLOADS_DIR = process.env.VERCEL
  ? path.join('/tmp', 'foodora-uploads')
  : path.resolve(PROJECT_ROOT, 'public', 'uploads');
try {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
} catch {
  // ignore read-only FS in serverless runtimes
}

const app = express();
app.disable('x-powered-by');
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(self), geolocation=(self), microphone=()');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
  res.setHeader('X-XSS-Protection', '0');
  const proto = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim();
  if (req.secure || proto === 'https') {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
  next();
});
app.use(express.json({ limit: '8mb' }));
app.use('/uploads', express.static(UPLOADS_DIR));

// Ensure DB is lazily seeded once on first API hit (no eager startup probe at module load)
app.use('/api', async (req, res, next) => {
  if (req.path === '/health' || req.path === '/export/project-zip') {
    return next();
  }
  if (!hasDatabaseConfig()) {
    return res.status(503).json({
      error:
        'Database is not configured. Please add DATABASE_URL in Vercel Environment Variables and redeploy.',
    });
  }
  try {
    await ensureDatabaseSeeded();
  } catch (err) {
    console.error('Lazy database seed check failed:', err);
  }
  next();
});

// Idempotent financial settlement when order is delivered
async function settleOrderCommissionIdempotent(orderId: number) {
  await db.transaction(async (tx) => {
    const existing = await tx
      .select()
      .from(commissionLedger)
      .where(
        and(
          eq(commissionLedger.orderId, orderId),
          eq(commissionLedger.entryType, 'commission_earned')
        )
      )
      .limit(1);

    if (existing.length > 0) {
      return; // Idempotency guard: never double-count
    }

    const orderRows = await tx.select().from(orders).where(eq(orders.id, orderId)).limit(1);
    if (orderRows.length === 0) return;
    const order = orderRows[0];

    await tx.insert(commissionLedger).values({
      orderId: order.id,
      restaurantId: order.restaurantId,
      entryType: 'commission_earned',
      grossAmount: Math.max(0, order.subtotal - order.discountAmount),
      commissionAmount: order.platformCommission,
      netRestaurantAmount: order.restaurantEarnings,
      deliveryFeeAmount: order.deliveryFee,
      note: `Commission (${order.commissionRate}%) settled for ${order.orderNumber}`,
    });
  });
}

async function recordRiderDeliveryWalletIdempotent(
  orderId: number,
  collectedCashInput?: number | null,
  actorUid: string = 'system'
) {
  await db.transaction(async (tx) => {
    const orderRows = await tx.select().from(orders).where(eq(orders.id, orderId)).limit(1);
    if (orderRows.length === 0) return;
    const order = orderRows[0];

    const expectedCash =
      order.paymentSplitMode === 'online_food_cash_delivery'
        ? Math.max(0, order.cashDueToRider || order.deliveryFee || 0)
        : order.paymentMethod === 'cod'
        ? Math.max(0, order.totalAmount)
        : 0;

    const finalCollectedCash =
      typeof collectedCashInput === 'number' && Number.isFinite(collectedCashInput)
        ? Math.max(0, Math.round(collectedCashInput))
        : expectedCash;

    // Update order cash collection status once
    if (order.cashCollectionStatus !== 'collected') {
      await tx
        .update(orders)
        .set({
          cashCollectionStatus: 'collected',
          cashCollectedAmount: finalCollectedCash,
          cashCollectedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(orders.id, order.id));
    }

    // Mark delivery_cash transaction succeeded or create idempotently (skip note overwrite if already ৳0 full_online)
    const delCashKey = `delivery_cash:${order.orderNumber}`;
    const existingDelTx = await tx
      .select()
      .from(paymentTransactions)
      .where(eq(paymentTransactions.idempotencyKey, delCashKey))
      .limit(1);

    const isPrepaidOnlineDelivery =
      (order.paymentSplitMode === 'full_online' ||
        order.paymentSplitMode === 'pay_after_delivery_bkash') &&
      finalCollectedCash === 0;
    if (existingDelTx.length > 0) {
      if (!isPrepaidOnlineDelivery || existingDelTx[0].status !== 'succeeded') {
        await tx
          .update(paymentTransactions)
          .set({
            amount: finalCollectedCash,
            status: 'succeeded',
            riderUid: order.riderUid || existingDelTx[0].riderUid || '',
            note: isPrepaidOnlineDelivery
              ? existingDelTx[0].note || 'Settled online in full (৳0 cash due to rider)'
              : `Cash delivery charge collected by rider (${actorUid})`,
            updatedAt: new Date(),
          })
          .where(eq(paymentTransactions.idempotencyKey, delCashKey));
      }
    } else if (!isPrepaidOnlineDelivery) {
      await tx
        .insert(paymentTransactions)
        .values({
          orderId: order.id,
          orderNumber: order.orderNumber,
          txKind: 'delivery_cash',
          idempotencyKey: delCashKey,
          payerRole: 'customer',
          recipientRole: 'rider',
          paymentMethod: 'cash',
          amount: finalCollectedCash,
          status: 'succeeded',
          riderUid: order.riderUid || '',
          note: `Cash delivery charge collected by rider (${actorUid})`,
        })
        .onConflictDoNothing({ target: paymentTransactions.idempotencyKey });
    }

    if (!order.riderUid) return;

    const earnKey = `delivery_earn:${order.orderNumber}`;
    const existingEarn = await tx
      .select()
      .from(riderWalletLedger)
      .where(eq(riderWalletLedger.idempotencyKey, earnKey))
      .limit(1);

    if (existingEarn.length > 0) {
      return; // Idempotency guard: never double-credit rider earnings/deliveries
    }

    const riderShare =
      order.riderEarningAmount > 0
        ? order.riderEarningAmount
        : Math.max(0, Math.round((order.cashDueToRider || order.deliveryFee || 0) * 0.75));
    const foodoraCommission =
      order.foodoraDeliveryCommission > 0 || (order.cashDueToRider || order.deliveryFee) > 0
        ? Math.max(0, (order.cashDueToRider || order.deliveryFee || 0) - riderShare)
        : 0;

    await tx
      .insert(riderWalletLedger)
      .values({
        riderUid: order.riderUid,
        orderId: order.id,
        orderNumber: order.orderNumber,
        entryType: 'delivery_earning',
        idempotencyKey: earnKey,
        cashCollected: finalCollectedCash,
        riderEarningDelta: riderShare,
        commissionOwedDelta: 0,
        commissionSettledDelta: 0,
        referenceId: `DEL-${order.orderNumber}`,
        note: isPrepaidOnlineDelivery
          ? `Online delivery paid (৳0 cash) · Rider earned ৳${riderShare}`
          : `Cash collected ৳${finalCollectedCash} · Rider earned ৳${riderShare}`,
      })
      .onConflictDoNothing({ target: riderWalletLedger.idempotencyKey });

    if (foodoraCommission > 0 && finalCollectedCash > 0) {
      await tx
        .insert(riderWalletLedger)
        .values({
          riderUid: order.riderUid,
          orderId: order.id,
          orderNumber: order.orderNumber,
          entryType: 'commission_owed',
          idempotencyKey: `commission_owed:${order.orderNumber}`,
          cashCollected: 0,
          riderEarningDelta: 0,
          commissionOwedDelta: foodoraCommission,
          commissionSettledDelta: 0,
          referenceId: `COM-${order.orderNumber}`,
          note: `Foodron delivery commission owed on ${order.orderNumber}`,
        })
        .onConflictDoNothing({ target: riderWalletLedger.idempotencyKey });
    }

    await tx
      .update(riders)
      .set({
        totalDeliveries: sql`${riders.totalDeliveries} + 1`,
        totalEarnings: sql`${riders.totalEarnings} + ${riderShare}`,
      })
      .where(eq(riders.uid, order.riderUid));
  });
}

async function reverseOrderSplitFinancialsTx(
  tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
  order: typeof orders.$inferSelect,
  reason: string
) {
  const foodPaidAmt =
    order.paymentSplitMode === 'online_food_cash_delivery'
      ? Math.max(0, order.onlineFoodPaidAmount || 0)
      : Math.max(0, order.totalAmount);

  if (order.paymentStatus === 'paid' && foodPaidAmt > 0) {
    await tx
      .insert(paymentTransactions)
      .values({
        orderId: order.id,
        orderNumber: order.orderNumber,
        txKind: 'food_refund',
        idempotencyKey: `food_refund:${order.orderNumber}`,
        payerRole: 'platform',
        recipientRole: 'customer',
        paymentMethod: order.paymentMethod,
        amount: foodPaidAmt,
        status: 'refunded',
        gatewayTxId: order.paymentTxId || '',
        note: reason,
      })
      .onConflictDoNothing({ target: paymentTransactions.idempotencyKey });
  }

  const delCashKey = `delivery_cash:${order.orderNumber}`;
  const collectedAmt =
    order.paymentSplitMode === 'full_online'
      ? 0
      : order.cashCollectedAmount || order.cashDueToRider || order.deliveryFee || 0;
  if (order.cashCollectionStatus === 'collected' && collectedAmt > 0) {
    await tx
      .insert(paymentTransactions)
      .values({
        orderId: order.id,
        orderNumber: order.orderNumber,
        txKind: 'delivery_reversal',
        idempotencyKey: `delivery_reversal:${order.orderNumber}`,
        payerRole: 'rider',
        recipientRole: 'customer',
        paymentMethod: 'cash',
        amount: collectedAmt,
        status: 'refunded',
        riderUid: order.riderUid || '',
        note: reason,
      })
      .onConflictDoNothing({ target: paymentTransactions.idempotencyKey });

    await tx
      .update(orders)
      .set({ cashCollectionStatus: 'reversed', updatedAt: new Date() })
      .where(eq(orders.id, order.id));
  } else if (collectedAmt > 0) {
    await tx
      .update(paymentTransactions)
      .set({ status: 'cancelled', note: reason, updatedAt: new Date() })
      .where(eq(paymentTransactions.idempotencyKey, delCashKey));
  }

  if (order.riderUid) {
    const existingEarn = await tx
      .select()
      .from(riderWalletLedger)
      .where(eq(riderWalletLedger.idempotencyKey, `delivery_earn:${order.orderNumber}`))
      .limit(1);
    if (existingEarn.length > 0) {
      const earnRow = existingEarn[0];
      const existingOwed = await tx
        .select()
        .from(riderWalletLedger)
        .where(eq(riderWalletLedger.idempotencyKey, `commission_owed:${order.orderNumber}`))
        .limit(1);
      const owedAmt = existingOwed[0]?.commissionOwedDelta || 0;
      await tx
        .insert(riderWalletLedger)
        .values({
          riderUid: order.riderUid,
          orderId: order.id,
          orderNumber: order.orderNumber,
          entryType: 'commission_reversal',
          idempotencyKey: `delivery_rev:${order.orderNumber}`,
          cashCollected: -(earnRow.cashCollected || 0),
          riderEarningDelta: -(earnRow.riderEarningDelta || 0),
          commissionOwedDelta: -owedAmt,
          commissionSettledDelta: 0,
          referenceId: `REV-${order.orderNumber}`,
          note: reason,
        })
        .onConflictDoNothing({ target: riderWalletLedger.idempotencyKey });
    }
  }
}

function getRequestOrigin(req: express.Request): string {
  const protoHeader = String(req.headers['x-forwarded-proto'] || req.protocol || 'http')
    .split(',')[0]
    .trim();
  const hostHeader = String(req.headers['x-forwarded-host'] || req.get('host') || 'localhost:3000')
    .split(',')[0]
    .trim();
  return `${protoHeader || 'http'}://${hostHeader || 'localhost:3000'}`;
}

const SEO_SITEMAP_OPTIONS = {
  areas: [
    'Gulshan 2',
    'Banani',
    'Dhanmondi',
    'Uttara',
    'Mirpur',
    'Bashundhara R/A',
    'Motijheel',
    'Chattogram',
    'Sylhet',
    'Rajshahi',
    'Khulna',
  ],
  cuisines: [
    'Biriyani',
    'Burger',
    'Pizza',
    'Bangladeshi',
    'Kabab',
    'Chinese & Momos',
    'Bakery & Cakes',
    'Coffee & Drinks',
  ],
  includeShops: true,
  shopCategories: [...SHOP_CUISINE_PRESETS],
};

app.get('/robots.txt', (req, res) => {
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=3600');
  res.send(buildRobotsTxt(getRequestOrigin(req)));
});

app.get(['/sitemap.xml', '/sitemap.xml/'], async (req, res) => {
  try {
    if (hasDatabaseConfig()) {
      await ensureDatabaseSeeded();
    }
    const approved = hasDatabaseConfig() ? await getApprovedRestaurants() : [];
    const xml = buildSitemapXml(
      getRequestOrigin(req),
      approved.map((r) => ({ slug: r.slug, updatedAt: r.updatedAt })),
      SEO_SITEMAP_OPTIONS
    );
    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=900');
    res.send(xml);
  } catch {
    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.send(buildSitemapXml(getRequestOrigin(req), [], SEO_SITEMAP_OPTIONS));
  }
});

app.get(/^\/(google[a-zA-Z0-9_-]+\.html)$/, async (req, res, next) => {
  const filename = req.params[0] || '';
  if (!filename) return next();
  try {
    const settings = hasDatabaseConfig() ? await getPlatformSettingsRow() : null;
    const sc = mergeStorefrontConfig(settings?.storefrontConfig);
    const rawToken = (
      sc.googleSiteVerification ||
      process.env.GOOGLE_SITE_VERIFICATION ||
      ''
    ).trim();
    const configuredToken = normalizeGoogleSiteVerificationToken(rawToken);
    const expectedFilename = configuredToken.endsWith('.html')
      ? configuredToken
      : configuredToken.startsWith('google')
      ? `${configuredToken}.html`
      : '';
    if (configuredToken && (filename === expectedFilename || configuredToken === filename)) {
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      return res.send(`google-site-verification: ${filename}`);
    }
  } catch {
    // fall through
  }
  return res.status(404).send('Google Search Console verification file not configured.');
});

// ---------- Public & Health Routes ----------

app.get('/api/health', async (_req, res) => {
  res.json({
    ok: true,
    service: 'foodora-bd',
    databaseConfigured: hasDatabaseConfig(),
    timestamp: new Date().toISOString(),
  });
});

app.get('/api/public-config', async (_req, res) => {
  try {
    const [settings, gatewayRows, activeOrderRows, allRiders] = await Promise.all([
      getPlatformSettingsRow(),
      ensureDefaultPaymentGateways(),
      db
        .select({
          id: orders.id,
          orderNumber: orders.orderNumber,
          trackingToken: orders.trackingToken,
          restaurantName: orders.restaurantName,
          estimatedMinutes: orders.estimatedMinutes,
          status: orders.status,
        })
        .from(orders)
        .where(and(ne(orders.status, 'delivered'), ne(orders.status, 'cancelled')))
        .orderBy(desc(orders.createdAt))
        .limit(30)
        .catch(() => []),
      db
        .select({
          zone: riders.zone,
          status: riders.status,
          isAvailable: riders.isAvailable,
        })
        .from(riders)
        .catch(() => []),
    ]);
    const paymentGatewaysList = gatewayRows.map((row) =>
      toPublicPaymentGatewayView(row, isEnvConfiguredForGateway(row.code))
    );
    const emailTransport = await getEmailTransportStatus();
    const sc = mergeStorefrontConfig(settings?.storefrontConfig);
    if (!sc.googleSiteVerification && process.env.GOOGLE_SITE_VERIFICATION) {
      sc.googleSiteVerification = process.env.GOOGLE_SITE_VERIFICATION.trim();
    }
    const deliveryFinancialConfig = mergeDeliveryFinancialConfig(
      (settings?.deliveryFinancialConfig as Record<string, unknown> | undefined) || null
    );
    const dhakaZoneCoverage = summarizeDhakaZoneRiderCoverage(allRiders, deliveryFinancialConfig);
    const settingsWithVerification = settings
      ? { ...settings, storefrontConfig: sc, deliveryFinancialConfig }
      : settings;
    const pinnedId = Number(sc.featuredActiveOrderId);
    const activeRow =
      sc.showActiveDeliveryBar === false
        ? undefined
        : (Number.isInteger(pinnedId) && pinnedId > 0
            ? activeOrderRows.find((r) => r.id === pinnedId)
            : undefined) || activeOrderRows[0];
    res.json({
      mapsApiKey: process.env.VITE_GOOGLE_MAPS_API_KEY || process.env.GOOGLE_MAPS_API_KEY || '',
      gateways: getGatewayAvailability(),
      paymentGateways: paymentGatewaysList,
      emailTransport,
      settings: settingsWithVerification,
      deliveryFinancialConfig,
      dhakaZoneCoverage,
      featuredActiveOrder: activeRow
        ? {
            orderId: activeRow.id,
            orderNumber: activeRow.orderNumber,
            restaurantName: activeRow.restaurantName,
            estimatedMinutes: activeRow.estimatedMinutes,
            status: activeRow.status,
          }
        : null,
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to load public config' });
  }
});

app.get('/api/realtime/stream', async (req, res) => {
  const qs = new URLSearchParams();
  if (typeof req.query.token === 'string') qs.set('token', req.query.token);
  if (typeof req.query.orderId === 'string') qs.set('orderId', req.query.orderId);
  if (typeof req.query.trackingToken === 'string') qs.set('trackingToken', req.query.trackingToken);
  const cleanup = await attachSseRealtimeClient(res, qs);
  req.on('close', cleanup);
});

// ---------- Auth & Sandbox Personas ----------

app.post('/api/auth/sync', requireAuth, async (req: AuthRequest, res) => {
  res.json({ user: req.user });
});

app.post('/api/auth/sandbox-session', async (req, res) => {
  const requestedRole = typeof req.body?.role === 'string' ? req.body.role : '';
  if (requestedRole === 'super_admin' || requestedRole === 'admin') {
    return res.status(403).json({
      error: 'Admin and Super Admin access is restricted. Please sign in with an authorized Admin account.',
    });
  }
  const schema = z.object({
    role: z.enum(['customer', 'restaurant_owner', 'shop_partner', 'rider']),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid demo workspace role' });
  }

  const persona = resolveSandboxDemoPersona(parsed.data.role);
  if (!persona) {
    return res.status(400).json({ error: 'Invalid demo workspace role' });
  }

  if (parsed.data.role === 'shop_partner') {
    try {
      await ensureDatabaseSeeded();
      await db
        .insert(users)
        .values({
          uid: persona.uid,
          email: persona.email,
          fullName: persona.fullName,
          phone: '+8801711000004',
          role: persona.role,
        })
        .onConflictDoNothing();
    } catch {
      // Non-fatal: sandbox token still authenticates against seeded Meena Bazar shop
    }
  }

  const p: { uid: string; email: string; fullName: string; role: UserRole } = {
    uid: persona.uid,
    email: persona.email,
    fullName: persona.fullName,
    role: persona.role,
  };
  const token = signSandboxToken(p);
  res.json({ token, user: { ...p, isSandbox: true } });
});

function hashPasswordScrypt(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

function verifyPasswordScrypt(password: string, stored: string): boolean {
  const [salt, keyHex] = stored.split(':');
  if (!salt || !keyHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const storedBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}

const ADMIN_PIN_VAULT_KEY = '__admin_panel_pin__';
const ADMIN_PIN_VAULT_UID = 'admin-pin-vault';
const ADMIN_PIN_EMAIL_PREFIX = '__admin_pin__:';

function adminPinKeyForEmail(email: string): string {
  return `${ADMIN_PIN_EMAIL_PREFIX}${email.trim().toLowerCase()}`;
}

function getFallbackAdminPin(): string {
  return process.env.ADMIN_ACCESS_PIN || '2026';
}

async function verifyAdminPinValue(pin: string): Promise<boolean> {
  const rows = await db
    .select({ passwordHash: localCredentials.passwordHash })
    .from(localCredentials)
    .where(eq(localCredentials.email, ADMIN_PIN_VAULT_KEY))
    .limit(1);

  if (rows.length > 0) {
    return verifyPasswordScrypt(pin, rows[0].passwordHash);
  }

  const fallback = getFallbackAdminPin();
  const a = Buffer.from(pin, 'utf8');
  const b = Buffer.from(fallback, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

async function verifyAdminPinForEmail(email: string, pin: string): Promise<boolean> {
  const normalized = email.trim().toLowerCase();
  if (!normalized) return false;

  const specificRows = await db
    .select({ passwordHash: localCredentials.passwordHash })
    .from(localCredentials)
    .where(eq(localCredentials.email, adminPinKeyForEmail(normalized)))
    .limit(1);

  if (specificRows.length > 0) {
    return verifyPasswordScrypt(pin, specificRows[0].passwordHash);
  }

  if (isProtectedSuperAdminEmail(normalized)) {
    return verifyAdminPinValue(pin);
  }

  return false;
}

app.post(
  '/api/auth/admin-pin',
  createRateLimitMiddleware('admin_pin', 12, 5 * 60 * 1000),
  async (req, res) => {
  const schema = z.object({
    pin: z.string().trim().min(4).max(16),
    email: z.string().trim().email().optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Please enter a valid Admin email and 4–16 character PIN.' });
  }

  const targetEmail = (parsed.data.email || ADMIN_PIN_DEFAULT_EMAIL).trim().toLowerCase();

  try {
    const valid = await verifyAdminPinForEmail(targetEmail, parsed.data.pin);
    if (!valid) {
      return res.status(401).json({ error: 'Incorrect Admin email or PIN. Please try again.' });
    }

    const existingRows = await db
      .select()
      .from(users)
      .where(sql`lower(${users.email}) = ${targetEmail}`)
      .limit(1);

    if (existingRows[0]?.status === 'suspended') {
      return res.status(403).json({ error: 'This Admin account has been suspended.' });
    }

    const assignedRole: UserRole = isProtectedSuperAdminEmail(targetEmail)
      ? 'super_admin'
      : existingRows[0]?.role === 'super_admin'
      ? 'super_admin'
      : 'admin';

    let dbUser = existingRows[0];
    if (dbUser) {
      if (dbUser.role !== assignedRole) {
        const updated = await db
          .update(users)
          .set({ role: assignedRole, updatedAt: new Date() })
          .where(eq(users.id, dbUser.id))
          .returning();
        dbUser = updated[0];
      }
    } else {
      const uid = `adm-${crypto.randomBytes(8).toString('hex')}`;
      const defaultName =
        targetEmail === ADMIN_PIN_DEFAULT_EMAIL ? 'Raqib Rony (Admin)' : targetEmail.split('@')[0];
      dbUser = await getOrCreateUser(uid, targetEmail, defaultName, assignedRole);
    }

    const token = signSandboxToken({
      uid: dbUser.uid,
      email: dbUser.email,
      fullName: dbUser.fullName,
      role: assignedRole,
      isSandbox: false,
    });

    try {
      await db.insert(auditLogs).values({
        actorUid: dbUser.uid,
        action: 'admin_pin_unlock',
        targetType: 'auth',
        targetId: dbUser.email,
        details: `Admin workspace (${assignedRole}) unlocked via Admin PIN for ${dbUser.email}`,
      });
    } catch {
      // non-fatal audit log skip
    }

    return res.json({
      token,
      user: {
        uid: dbUser.uid,
        email: dbUser.email,
        fullName: dbUser.fullName,
        role: assignedRole,
        isSandbox: false,
      },
    });
  } catch (error: any) {
    console.error('Admin PIN unlock failed:', error);
    return res.status(500).json({ error: error.message || 'Failed to verify Admin PIN' });
  }
});

app.post(
  '/api/admin/pin',
  requireAuth,
  requireRole(['super_admin']),
  async (req: AuthRequest, res) => {
    const schema = z.object({
      currentPin: z.string().trim().min(4).max(16),
      newPin: z.string().trim().min(4).max(16),
      adminEmail: z.string().trim().email().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res
        .status(400)
        .json({ error: 'Valid Admin email, current PIN, and new PIN (4–16 chars) are required.' });
    }

    const targetEmail = (parsed.data.adminEmail || ADMIN_PIN_DEFAULT_EMAIL).trim().toLowerCase();

    try {
      const valid =
        (await verifyAdminPinForEmail(req.user!.email, parsed.data.currentPin)) ||
        (await verifyAdminPinForEmail(targetEmail, parsed.data.currentPin)) ||
        (await verifyAdminPinValue(parsed.data.currentPin));
      if (!valid) {
        return res.status(401).json({ error: 'Current Admin PIN is incorrect.' });
      }

      const nextHash = hashPasswordScrypt(parsed.data.newPin);
      const pinKey = adminPinKeyForEmail(targetEmail);
      const pinUid = `admin-pin-${crypto.createHash('sha256').update(targetEmail).digest('hex').slice(0, 16)}`;

      await db
        .insert(localCredentials)
        .values({
          email: pinKey,
          uid: pinUid,
          passwordHash: nextHash,
        })
        .onConflictDoUpdate({
          target: localCredentials.email,
          set: { passwordHash: nextHash },
        });

      const existingTarget = await db
        .select()
        .from(users)
        .where(sql`lower(${users.email}) = ${targetEmail}`)
        .limit(1);

      const targetRole: UserRole = isProtectedSuperAdminEmail(targetEmail)
        ? 'super_admin'
        : existingTarget[0]?.role === 'super_admin'
        ? 'super_admin'
        : 'admin';

      if (existingTarget.length > 0) {
        if (existingTarget[0].role !== targetRole) {
          await db
            .update(users)
            .set({ role: targetRole, updatedAt: new Date() })
            .where(eq(users.id, existingTarget[0].id));
        }
      } else {
        await getOrCreateUser(
          `adm-${crypto.randomBytes(8).toString('hex')}`,
          targetEmail,
          targetEmail === ADMIN_PIN_DEFAULT_EMAIL ? 'Raqib Rony (Admin)' : targetEmail.split('@')[0],
          targetRole
        );
      }

      await db.insert(auditLogs).values({
        actorUid: req.user!.uid,
        action: 'admin_pin_updated',
        targetType: 'security',
        targetId: targetEmail,
        details: `Admin Panel PIN created/updated for ${targetEmail} (${targetRole})`,
      });

      return res.json({
        ok: true,
        adminEmail: targetEmail,
        message: `Admin Panel PIN saved for ${targetEmail}.`,
      });
    } catch (error: any) {
      console.error('Admin PIN update failed:', error);
      return res.status(500).json({ error: error.message || 'Failed to update Admin PIN' });
    }
  }
);

function isMissingTableError(err: any): boolean {
  const code = err?.code || err?.cause?.code;
  return code === '42P01';
}

function isUniqueViolationError(err: any): boolean {
  const code = err?.code || err?.cause?.code;
  return code === '23505';
}

app.post(
  '/api/auth/register',
  createRateLimitMiddleware('register', 10, 10 * 60 * 1000),
  async (req, res) => {
  const schema = z.object({
    fullName: z.string().trim().min(2).max(100),
    email: z.string().trim().email(),
    password: z.string().min(6).max(128),
    role: z.enum(['customer', 'restaurant_owner', 'rider']).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Please provide a valid name, email, and password (min 6 chars).' });
  }

  const emailLower = parsed.data.email.trim().toLowerCase();
  const fullName = parsed.data.fullName.trim();
  const requestedRole = parsed.data.role || 'customer';

  const attemptRegister = async () => {
    const existingCred = await db
      .select({ uid: localCredentials.uid })
      .from(localCredentials)
      .where(eq(localCredentials.email, emailLower))
      .limit(1);
    if (existingCred.length > 0) {
      return { status: 409 as const, body: { error: 'An account with this email already exists. Please sign in.' } };
    }

    const existingUser = await db
      .select()
      .from(users)
      .where(sql`lower(${users.email}) = ${emailLower}`)
      .limit(1);
    if (existingUser.length > 0) {
      return {
        status: 409 as const,
        body: {
          error: 'An account with this email already exists. Please sign in with Google or your existing credentials.',
        },
      };
    }

    const uid = `usr-${crypto.randomBytes(8).toString('hex')}`;
    const role: UserRole = isProtectedSuperAdminEmail(emailLower) ? 'super_admin' : requestedRole;
    const passwordHash = hashPasswordScrypt(parsed.data.password);

    await db.transaction(async (tx) => {
      await tx.insert(localCredentials).values({
        email: emailLower,
        uid,
        passwordHash,
      });

      await tx.insert(users).values({
        uid,
        email: emailLower,
        fullName,
        role,
      });

      if (role === 'rider') {
        await tx
          .insert(riders)
          .values({
            uid,
            fullName,
            phone: '+8801700000000',
            email: emailLower,
            vehicleType: 'Motorbike',
            zone: 'ZONE 01 — GULSHAN',
            isAvailable: false,
            status: 'pending',
          })
          .onConflictDoNothing();

        await tx.insert(notifications).values({
          recipientUid: 'role-super_admin',
          roleTarget: 'super_admin',
          title: 'New Dhaka Zone Rider Pending Approval',
          message: `${fullName} registered as a rider and awaits zone approval.`,
          type: 'system',
        });
      }
    });

    const token = signSandboxToken({ uid, email: emailLower, fullName, role, isSandbox: false });
    return {
      status: 201 as const,
      body: {
        token,
        user: { uid, email: emailLower, fullName, role, isSandbox: false },
      },
    };
  };

  try {
    let result;
    try {
      result = await attemptRegister();
    } catch (err: any) {
      if (isMissingTableError(err)) {
        await ensureSchemaTables();
        result = await attemptRegister();
      } else {
        throw err;
      }
    }
    return res.status(result.status).json(result.body);
  } catch (error: any) {
    if (isUniqueViolationError(error)) {
      return res.status(409).json({ error: 'An account with this email already exists. Please sign in.' });
    }
    console.error('Register failed:', error);
    return res.status(500).json({ error: error.message || 'Registration failed' });
  }
});

app.post(
  '/api/auth/login',
  createRateLimitMiddleware('login', 20, 5 * 60 * 1000),
  async (req, res) => {
  const schema = z.object({
    email: z.string().trim().email(),
    password: z.string().min(1),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Please enter a valid email and password.' });
  }

  const emailLower = parsed.data.email.trim().toLowerCase();

  const attemptLogin = async () => {
    const credRows = await db
      .select()
      .from(localCredentials)
      .where(eq(localCredentials.email, emailLower))
      .limit(1);

    if (credRows.length === 0) {
      // Fallback: check if user registered via Supabase Email & Password
      try {
        const { data: supaAuth, error: supaErr } = await supabaseServer.auth.signInWithPassword({
          email: emailLower,
          password: parsed.data.password,
        });
        if (!supaErr && supaAuth?.user) {
          const meta = (supaAuth.user.user_metadata || {}) as Record<string, unknown>;
          const metaName =
            (typeof meta.full_name === 'string' && meta.full_name.trim()) ||
            (typeof meta.name === 'string' && meta.name.trim()) ||
            emailLower.split('@')[0];
          const dbUser = await getOrCreateUser(supaAuth.user.id, emailLower, metaName, 'customer');
          if (dbUser.status === 'suspended') {
            return { status: 403 as const, body: { error: 'This account has been suspended by an administrator.' } };
          }
          const role = (dbUser.role as UserRole) || 'customer';
          const token = signSandboxToken({
            uid: dbUser.uid,
            email: dbUser.email,
            fullName: dbUser.fullName,
            role,
            isSandbox: false,
          });
          return {
            status: 200 as const,
            body: {
              token,
              user: { uid: dbUser.uid, email: dbUser.email, fullName: dbUser.fullName, role, isSandbox: false },
            },
          };
        }
      } catch {
        // ignore Supabase fallback network error and return 401
      }
      return {
        status: 401 as const,
        body: { error: 'No password account found for this email. Try Google Sign-In or Create Account.' },
      };
    }

    const { uid, passwordHash: storedHash } = credRows[0];
    if (!verifyPasswordScrypt(parsed.data.password, storedHash)) {
      return { status: 401 as const, body: { error: 'Incorrect password. Please try again.' } };
    }

    const userRows = await db.select().from(users).where(eq(users.uid, uid)).limit(1);
    const dbUser = userRows[0];
    if (dbUser?.status === 'suspended') {
      return { status: 403 as const, body: { error: 'This account has been suspended by an administrator.' } };
    }

    const role: UserRole =
      (dbUser?.role as UserRole) || (isProtectedSuperAdminEmail(emailLower) ? 'super_admin' : 'customer');
    const fullName = dbUser?.fullName || emailLower.split('@')[0];

    const token = signSandboxToken({ uid, email: emailLower, fullName, role, isSandbox: false });
    return {
      status: 200 as const,
      body: {
        token,
        user: { uid, email: emailLower, fullName, role, isSandbox: false },
      },
    };
  };

  try {
    let result;
    try {
      result = await attemptLogin();
    } catch (err: any) {
      if (isMissingTableError(err)) {
        await ensureSchemaTables();
        result = await attemptLogin();
      } else {
        throw err;
      }
    }
    return res.status(result.status).json(result.body);
  } catch (error: any) {
    console.error('Login failed:', error);
    return res.status(500).json({ error: error.message || 'Sign in failed' });
  }
});

const PW_RESET_EMAIL_PREFIX = '__pw_reset__:';
function pwResetKeyForEmail(email: string): string {
  return `${PW_RESET_EMAIL_PREFIX}${email.trim().toLowerCase()}`;
}

app.post(
  '/api/auth/forgot-password',
  createRateLimitMiddleware('forgot_password', 8, 10 * 60 * 1000),
  async (req, res) => {
  const schema = z.object({
    email: z.string().trim().email(),
    redirectTo: z.string().url().optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Please enter a valid email address.' });
  }

  const emailLower = parsed.data.email.trim().toLowerCase();

  try {
    const [existingUsers, existingCreds] = await Promise.all([
      db.select().from(users).where(sql`lower(${users.email}) = ${emailLower}`).limit(1),
      db.select().from(localCredentials).where(eq(localCredentials.email, emailLower)).limit(1),
    ]);

    const userRow = existingUsers[0];
    if (!userRow && existingCreds.length === 0) {
      return res.status(404).json({
        error: 'No account found with this email address. Please create an account first.',
      });
    }

    if (userRow?.status === 'suspended') {
      return res.status(403).json({ error: 'This account has been suspended by an administrator.' });
    }

    const isAdminAccount =
      isProtectedSuperAdminEmail(emailLower) ||
      userRow?.role === 'admin' ||
      userRow?.role === 'super_admin';

    // Best-effort Supabase email recovery trigger (works for Supabase-registered emails)
    try {
      await supabaseServer.auth.resetPasswordForEmail(
        emailLower,
        parsed.data.redirectTo ? { redirectTo: parsed.data.redirectTo } : undefined
      );
    } catch {
      // non-fatal if Supabase email quota or non-Supabase user
    }

    if (isAdminAccount) {
      return res.json({
        ok: true,
        mode: 'admin_pin_or_email',
        isAdminAccount: true,
        message:
          'Admin account verified. Enter your Admin PIN below (or open the password reset link in your email) to set a new password.',
      });
    }

    const otp = String(crypto.randomInt(100000, 1000000));
    const expiresAt = Date.now() + 15 * 60 * 1000;
    const otpHash = hashPasswordScrypt(otp);
    const resetKey = pwResetKeyForEmail(emailLower);
    const resetUid = `pw-reset-${crypto.createHash('sha256').update(emailLower).digest('hex').slice(0, 16)}`;

    await db
      .insert(localCredentials)
      .values({
        email: resetKey,
        uid: resetUid,
        passwordHash: `${expiresAt}|${otpHash}`,
      })
      .onConflictDoUpdate({
        target: localCredentials.email,
        set: { passwordHash: `${expiresAt}|${otpHash}` },
      });

    // If Email transport (Gmail SMTP / Custom SMTP / Resend) is configured, send real email and do not expose code in JSON
    const emailTransport = await getEmailTransportStatus();
    if (emailTransport.configured) {
      const otpDispatch = await sendTransactionalEmail({
        to: emailLower,
        subject: 'Foodron BD Password Reset Code',
        html: `<p>Your Foodron BD password reset code is <strong>${otp}</strong>. It expires in 15 minutes.</p>`,
        text: `Your Foodron BD password reset code is ${otp}. It expires in 15 minutes.`,
      });
      if (otpDispatch.ok) {
        return res.json({
          ok: true,
          mode: 'email',
          isAdminAccount: false,
          message: 'A 6-digit password reset code has been sent to your email address.',
        });
      }
    }

    return res.json({
      ok: true,
      mode: 'preview',
      isAdminAccount: false,
      previewCode: otp,
      message:
        'Verification code ready. Enter the 6-digit code and your new password below (valid for 15 minutes).',
    });
  } catch (error: any) {
    console.error('Forgot password error:', error);
    return res.status(500).json({ error: error.message || 'Failed to initiate password reset' });
  }
});

app.post('/api/auth/reset-password', async (req, res) => {
  const schema = z.object({
    email: z.string().trim().email(),
    code: z.string().trim().min(4).max(16),
    newPassword: z.string().min(6).max(128),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      error: 'Please enter a valid email, verification code, and new password (min 6 characters).',
    });
  }

  const emailLower = parsed.data.email.trim().toLowerCase();

  try {
    const [existingUsers, existingCreds] = await Promise.all([
      db.select().from(users).where(sql`lower(${users.email}) = ${emailLower}`).limit(1),
      db.select().from(localCredentials).where(eq(localCredentials.email, emailLower)).limit(1),
    ]);

    const userRow = existingUsers[0];
    if (!userRow && existingCreds.length === 0) {
      return res.status(404).json({ error: 'Account not found for this email.' });
    }
    if (userRow?.status === 'suspended') {
      return res.status(403).json({ error: 'This account has been suspended by an administrator.' });
    }

    const isAdminAccount =
      isProtectedSuperAdminEmail(emailLower) ||
      userRow?.role === 'admin' ||
      userRow?.role === 'super_admin';

    if (isAdminAccount) {
      const validAdminPin = await verifyAdminPinForEmail(emailLower, parsed.data.code);
      if (!validAdminPin) {
        return res.status(401).json({
          error: 'Incorrect Admin PIN. Enter your Admin PIN to reset an Admin password.',
        });
      }
    } else {
      const resetKey = pwResetKeyForEmail(emailLower);
      const tokenRows = await db
        .select()
        .from(localCredentials)
        .where(eq(localCredentials.email, resetKey))
        .limit(1);

      if (tokenRows.length === 0) {
        return res.status(401).json({
          error: 'Reset code not found or already used. Please request a new code.',
        });
      }

      const sepIdx = tokenRows[0].passwordHash.indexOf('|');
      const expMs = Number(sepIdx > 0 ? tokenRows[0].passwordHash.slice(0, sepIdx) : '0');
      const storedOtpHash = sepIdx > 0 ? tokenRows[0].passwordHash.slice(sepIdx + 1) : '';
      if (!expMs || expMs < Date.now()) {
        await db.delete(localCredentials).where(eq(localCredentials.email, resetKey));
        return res.status(401).json({ error: 'Reset code has expired. Please request a new one.' });
      }
      if (!verifyPasswordScrypt(parsed.data.code, storedOtpHash)) {
        return res.status(401).json({ error: 'Invalid verification code. Please check and try again.' });
      }
    }

    const uid =
      userRow?.uid || existingCreds[0]?.uid || `usr-${crypto.randomBytes(8).toString('hex')}`;
    const role: UserRole = isProtectedSuperAdminEmail(emailLower)
      ? 'super_admin'
      : ((userRow?.role as UserRole) || 'customer');
    const fullName = userRow?.fullName || emailLower.split('@')[0];
    const nextPasswordHash = hashPasswordScrypt(parsed.data.newPassword);

    await db.transaction(async (tx) => {
      await tx
        .insert(localCredentials)
        .values({
          email: emailLower,
          uid,
          passwordHash: nextPasswordHash,
        })
        .onConflictDoUpdate({
          target: localCredentials.email,
          set: { passwordHash: nextPasswordHash },
        });

      if (!userRow) {
        await tx
          .insert(users)
          .values({
            uid,
            email: emailLower,
            fullName,
            role,
          })
          .onConflictDoNothing();
      }

      await tx.delete(localCredentials).where(eq(localCredentials.email, pwResetKeyForEmail(emailLower)));
    });

    try {
      await db.insert(auditLogs).values({
        actorUid: uid,
        action: 'password_reset',
        targetType: 'auth',
        targetId: emailLower,
        details: `Password updated via recovery flow for ${emailLower}`,
      });
    } catch {
      // non-fatal
    }

    const token = signSandboxToken({ uid, email: emailLower, fullName, role, isSandbox: false });
    return res.json({
      ok: true,
      token,
      user: { uid, email: emailLower, fullName, role, isSandbox: false },
    });
  } catch (error: any) {
    console.error('Reset password error:', error);
    return res.status(500).json({ error: error.message || 'Failed to reset password' });
  }
});

app.post('/api/auth/sync-password', requireAuth, async (req: AuthRequest, res) => {
  const schema = z.object({
    newPassword: z.string().min(6).max(128),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Password must be at least 6 characters.' });
  }

  try {
    const emailLower = req.user!.email.trim().toLowerCase();
    const nextHash = hashPasswordScrypt(parsed.data.newPassword);
    await db
      .insert(localCredentials)
      .values({
        email: emailLower,
        uid: req.user!.uid,
        passwordHash: nextHash,
      })
      .onConflictDoUpdate({
        target: localCredentials.email,
        set: { passwordHash: nextHash },
      });
    return res.json({ ok: true });
  } catch (error: any) {
    return res.status(500).json({ error: error.message || 'Failed to sync password' });
  }
});

// ---------- Storefront & Discovery ----------

app.get('/api/restaurants', async (req, res) => {
  try {
    const rawType = String(req.query.storeType || '').trim().toLowerCase();
    const list = await getApprovedRestaurants();
    const filtered =
      rawType === 'shop'
        ? list.filter((r) => r.storeType === 'shop')
        : rawType === 'restaurant'
        ? list.filter((r) => r.storeType !== 'shop')
        : list;
    res.setHeader('Cache-Control', 'public, max-age=15, s-maxage=45, stale-while-revalidate=90');
    res.json({ restaurants: filtered });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to fetch restaurants' });
  }
});

app.get('/api/service-areas', async (_req, res) => {
  try {
    const list = await getFoodronServiceAreas();
    res.setHeader('Cache-Control', 'public, max-age=15, s-maxage=45, stale-while-revalidate=90');
    res.json({ serviceAreas: list });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to fetch service areas' });
  }
});

app.get('/api/products', async (_req, res) => {
  try {
    const products = await getStorefrontProducts();
    res.setHeader('Cache-Control', 'public, max-age=15, s-maxage=45, stale-while-revalidate=90');
    res.json({ products });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to fetch storefront products' });
  }
});

app.get('/api/restaurants/:slug', async (req, res) => {
  try {
    const data = await getRestaurantBySlug(req.params.slug);
    if (!data) {
      return res.status(404).json({ error: 'Restaurant not found' });
    }
    res.setHeader('Cache-Control', 'public, max-age=15, s-maxage=45, stale-while-revalidate=90');
    res.json(data);
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to fetch restaurant' });
  }
});

app.get('/api/coupons', async (_req, res) => {
  try {
    const list = await getActiveCoupons();
    res.setHeader('Cache-Control', 'public, max-age=20, s-maxage=60, stale-while-revalidate=120');
    res.json({ coupons: list });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to fetch coupons' });
  }
});

app.post('/api/coupons/validate', async (req, res) => {
  const schema = z.object({
    code: z.string().min(2),
    subtotal: z.number().nonnegative(),
    deliveryFee: z.number().nonnegative(),
    restaurantId: z.number().int().positive(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid coupon request' });
  }

  try {
    const rows = await db
      .select()
      .from(coupons)
      .where(eq(coupons.code, parsed.data.code.trim().toUpperCase()))
      .limit(1);

    if (rows.length === 0) {
      return res.status(404).json({ valid: false, reason: 'Coupon code not found' });
    }

    const c = rows[0];
    const result = evaluateCoupon(
      {
        code: c.code,
        type: c.type as 'percentage' | 'fixed' | 'free_delivery',
        value: c.value,
        minOrder: c.minOrder,
        maxDiscount: c.maxDiscount,
        restaurantId: c.restaurantId,
        isActive: c.isActive,
        usedCount: c.usedCount,
        usageLimit: c.usageLimit,
        expiresAt: c.expiresAt,
      },
      parsed.data.subtotal,
      parsed.data.deliveryFee,
      parsed.data.restaurantId
    );
    res.json({ ...result, coupon: c });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Coupon check failed' });
  }
});

app.get('/api/free/weather', async (req, res) => {
  const lat = Number(req.query.lat) || 23.7949;
  const lng = Number(req.query.lng) || 90.4144;
  const weather = await fetchDhakaWeather(lat, lng);
  res.json({ weather });
});

app.get('/api/free/geocode', async (req, res) => {
  const q = String(req.query.q || '').trim();
  if (!q) return res.json({ places: [] });
  const lat = req.query.lat !== undefined ? Number(req.query.lat) : undefined;
  const lng = req.query.lng !== undefined ? Number(req.query.lng) : undefined;
  const places = await searchOsmPlaces(q, { lat, lng });
  res.json({ places });
});

app.get('/api/free/reverse-geocode', async (req, res) => {
  const lat = Number(req.query.lat) || 23.7949;
  const lng = Number(req.query.lng) || 90.4144;
  const lang = req.query.lang === 'bn' ? 'bn' : 'en';
  const result = await reverseOsmGeocode(lat, lng, lang);
  res.json(result);
});

app.get('/api/free/route', async (req, res) => {
  const fromLat = Number(req.query.fromLat);
  const fromLng = Number(req.query.fromLng);
  const toLat = Number(req.query.toLat);
  const toLng = Number(req.query.toLng);
  if (![fromLat, fromLng, toLat, toLng].every(Number.isFinite)) {
    return res.status(400).json({ error: 'Invalid coordinates' });
  }
  const includeSteps = req.query.steps === '1' || req.query.steps === 'true';
  const vehicleMode = typeof req.query.mode === 'string' ? req.query.mode : undefined;
  const route = await fetchOsrmRoute(fromLat, fromLng, toLat, toLng, {
    includeSteps,
    vehicleMode,
  });
  res.json({ route });
});

app.get('/api/free/rates', async (_req, res) => {
  const rates = await fetchBdtExchangeRates();
  res.json(rates);
});

app.get('/api/free/meals', async (req, res) => {
  const q = String(req.query.q || 'biryani').trim();
  const meals = await searchMealDbDishes(q);
  res.json({ meals });
});

app.post('/api/delivery/quote', async (req, res) => {
  const schema = z.object({
    restaurantId: z.number().int().positive(),
    dropoffLat: z.number(),
    dropoffLng: z.number(),
    dropoffArea: z.string().trim().max(120).optional(),
    deliveryMode: z.enum(['platform', 'restaurant', 'third_party']).optional(),
    deliveryServiceCode: z.string().trim().max(32).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success || !isValidCoordinatePair(parsed.data.dropoffLat, parsed.data.dropoffLng)) {
    return res.status(400).json({ error: 'Invalid delivery quote coordinates or parameters' });
  }

  try {
    const [restRows, settingsRows] = await Promise.all([
      db
        .select()
        .from(restaurants)
        .where(eq(restaurants.id, parsed.data.restaurantId))
        .limit(1),
      db.select().from(platformSettings).limit(1).catch(() => []),
    ]);
    if (restRows.length === 0) return res.status(404).json({ error: 'Restaurant not found' });
    const rest = restRows[0];
    const deliveryFinancialConfig = mergeDeliveryFinancialConfig(
      (settingsRows[0]?.deliveryFinancialConfig as Record<string, unknown> | undefined) || null
    );
    const selectedService = selectAutoBangladeshiDeliveryService({
      restaurantDeliveryMode: rest.deliveryMode as DeliveryMode,
      preferredServiceCode: parsed.data.deliveryServiceCode,
      deliveryModeOverride: parsed.data.deliveryMode,
      pathaoEnabled: settingsRows[0]?.pathaoEnabled ?? true,
    });
    const provider = getDeliveryProvider(selectedService.mode, selectedService.code);
    const [baseQuote, osrmRoute, weather] = await Promise.all([
      provider.getQuote({
        orderNumber: 'QUOTE',
        restaurantName: rest.name,
        pickupAddress: rest.address,
        pickupLat: rest.lat,
        pickupLng: rest.lng,
        dropoffAddress: 'Customer Pin',
        dropoffArea: parsed.data.dropoffArea || rest.area,
        dropoffLat: parsed.data.dropoffLat,
        dropoffLng: parsed.data.dropoffLng,
        customerName: 'Guest',
        customerPhone: '',
        baseFee: rest.deliveryFee,
        orderValue: 0,
      }),
      fetchOsrmRoute(rest.lat, rest.lng, parsed.data.dropoffLat, parsed.data.dropoffLng),
      fetchDhakaWeather(parsed.data.dropoffLat, parsed.data.dropoffLng),
    ]);

    const baseFeeInput =
      selectedService.mode === 'third_party'
        ? Math.max(selectedService.minBaseFee, rest.deliveryFee)
        : rest.deliveryFee;
    const roadCalc = estimateDeliveryFeeAndEta(
      osrmRoute.distanceKm,
      baseFeeInput,
      selectedService.mode
    );
    const zoneDistanceCalc = calculateZoneDistanceDeliveryFee({
      area: parsed.data.dropoffArea || rest.area,
      distanceKm: osrmRoute.distanceKm,
      fallbackFee: roadCalc.fee,
      restaurantId: rest.id,
      config: deliveryFinancialConfig,
    });

    const dhakaAreaCheck = validateDhakaOnlyDeliveryArea(parsed.data.dropoffArea || rest.area);
    if (dhakaAreaCheck.valid === false) {
      return res.status(400).json({ error: dhakaAreaCheck.reason, dhakaOnly: true });
    }
    const rawEtaMinutes = Math.max(
      12,
      osrmRoute.drivingMinutes + 12 + weather.rainBufferMin + selectedService.etaOffsetMin
    );
    const bdRate = calculateAllBangladeshDeliveryRate({
      area: dhakaAreaCheck.area.name,
      fallbackFee: zoneDistanceCalc.deliveryFee,
      etaMinutes: rawEtaMinutes,
    });

    res.json({
      quote: {
        ...baseQuote,
        serviceCode: selectedService.code,
        provider: provider.name,
        mode: selectedService.mode,
        distanceKm: osrmRoute.distanceKm,
        fee: bdRate.fee,
        zoneCode: zoneDistanceCalc.zoneCode,
        zoneName: zoneDistanceCalc.zoneName,
        pricingSource: bdRate.isNationwideCourier ? `bd_${bdRate.tier}` : zoneDistanceCalc.pricingSource,
        etaMinutes: bdRate.etaMinutes,
        deliveryTier: bdRate.tier,
        deliveryTierLabelEn: bdRate.tierLabelEn,
        deliveryTierLabelBn: bdRate.tierLabelBn,
        etaLabelEn: bdRate.etaLabelEn,
        etaLabelBn: bdRate.etaLabelBn,
        isNationwideCourier: bdRate.isNationwideCourier,
        recommendedServiceCode: bdRate.recommendedServiceCode,
        routeSource: osrmRoute.source,
        rainBufferMin: weather.rainBufferMin,
        weatherLabel: weather.labelEn,
      },
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to compute delivery quote' });
  }
});

// ---------- Customer Routes ----------

app.get('/api/customer/addresses', requireAuth, async (req: AuthRequest, res) => {
  try {
    const addresses = await getCustomerAddresses(req.user!.uid);
    res.json({ addresses });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/customer/addresses', requireAuth, async (req: AuthRequest, res) => {
  const schema = z.object({
    label: z.string().trim().min(1).max(60),
    area: z.string().trim().min(2).max(80),
    addressLine: z.string().trim().min(4).max(240),
    lat: z.number(),
    lng: z.number(),
    instructions: z.string().trim().max(300).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success || !isValidCoordinatePair(parsed.data.lat, parsed.data.lng)) {
    return res.status(400).json({ error: 'Please complete all required address fields with a valid map pin' });
  }
  try {
    const inserted = await db
      .insert(customerAddresses)
      .values({
        userUid: req.user!.uid,
        label: parsed.data.label,
        area: parsed.data.area,
        addressLine: parsed.data.addressLine,
        lat: Math.round(parsed.data.lat * 1e6) / 1e6,
        lng: Math.round(parsed.data.lng * 1e6) / 1e6,
        instructions: parsed.data.instructions || '',
        isDefault: true,
      })
      .returning();
    res.status(201).json({ address: inserted[0] });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/customer/favorites', requireAuth, async (req: AuthRequest, res) => {
  const list = await getCustomerFavorites(req.user!.uid);
  res.json({ favorites: list });
});

app.post('/api/customer/favorites', requireAuth, async (req: AuthRequest, res) => {
  const schema = z.object({ restaurantId: z.number().int().positive() });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid restaurantId' });
  try {
    const result = await toggleCustomerFavorite(req.user!.uid, parsed.data.restaurantId);
    res.json(result);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/customer/orders', requireAuth, async (req: AuthRequest, res) => {
  try {
    const list = await getCustomerOrders(req.user!.uid);
    res.json({ orders: list });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

app.get(
  '/api/orders/track-by-id',
  createRateLimitMiddleware('track_by_id', 40, 5 * 60 * 1000),
  optionalAuth,
  async (req: AuthRequest, res) => {
    const rawOrderId = String(req.query.orderId || req.query.orderNumber || '')
      .trim()
      .replace(/^#/, '')
      .toUpperCase();
    if (!rawOrderId || rawOrderId.length < 1 || rawOrderId.length > 40) {
      return res.status(400).json({ error: 'Please enter a valid FOODRON Order ID (e.g. FD-1001).' });
    }

    try {
      const numericId = /^\d+$/.test(rawOrderId) ? parsePositiveIntId(rawOrderId) : null;
      const matched = await db
        .select()
        .from(orders)
        .where(
          numericId
            ? or(
                sql`upper(${orders.orderNumber}) = ${rawOrderId}`,
                sql`upper(${orders.orderNumber}) = ${`FD-${numericId}`}`,
                eq(orders.id, numericId)
              )
            : sql`upper(${orders.orderNumber}) = ${rawOrderId}`
        )
        .limit(1);

      if (matched.length === 0) {
        return res.status(404).json({ error: `Order ${rawOrderId} was not found.` });
      }

      const detail = await getOrderById(matched[0].id);
      if (!detail) return res.status(404).json({ error: 'Order not found' });

      const providedToken = String(req.query.token || '').trim();
      const fullAccess = canUserTrackFullOrder({
        userUid: req.user?.uid,
        userRole: req.user?.role,
        providedToken,
        orderCustomerUid: detail.order.customerUid,
        orderRiderUid: detail.order.riderUid,
        orderTrackingToken: detail.order.trackingToken,
        restaurantOwnerUid: detail.restaurant?.ownerUid,
      });
      if (!fullAccess) {
        return res.json(sanitizeOrderDetailForPublicTracking(detail));
      }
      return res.json({ ...detail, publicRedacted: false });
    } catch (error: any) {
      return res.status(500).json({ error: error.message || 'Failed to look up order by Order ID' });
    }
  }
);

app.get(
  '/api/orders/track-by-email',
  createRateLimitMiddleware('track_by_email', 20, 5 * 60 * 1000),
  optionalAuth,
  async (req: AuthRequest, res) => {
    const email = String(req.query.email || '').trim().toLowerCase();
    const orderNumber = String(req.query.orderNumber || '').trim().toUpperCase();
    const lookupAccess = canAccessTrackByEmailLookup({
      requesterUid: req.user?.uid,
      requesterRole: req.user?.role,
      requesterEmail: req.user?.email,
      targetEmail: email,
      orderNumber,
    });
    if (lookupAccess.allowed === false) {
      return res.status(lookupAccess.statusCode).json({ error: lookupAccess.reason });
    }

    try {
      let matched: Array<typeof orders.$inferSelect> = [];
      if (orderNumber) {
        matched = await db
          .select()
          .from(orders)
          .where(sql`upper(${orders.orderNumber}) = ${orderNumber}`)
          .limit(1);

        if (matched.length === 0) {
          return res.status(404).json({ error: `Order ${orderNumber} was not found.` });
        }
        const ord = matched[0];
        let matches = doesEmailMatchOrder(ord.customerEmail, email);
        if (!matches && ord.customerUid) {
          const custUsers = await db.select().from(users).where(eq(users.uid, ord.customerUid)).limit(1);
          if (custUsers[0] && doesEmailMatchOrder(custUsers[0].email, email)) {
            matches = true;
          }
        }
        if (!matches) {
          return res.status(403).json({
            error: 'The email address does not match the tracking email on this order.',
          });
        }
      } else {
        matched = await db
          .select()
          .from(orders)
          .where(sql`lower(${orders.customerEmail}) = ${email}`)
          .orderBy(desc(orders.createdAt))
          .limit(1);

        if (matched.length === 0) {
          const custUsers = await db
            .select()
            .from(users)
            .where(sql`lower(${users.email}) = ${email}`)
            .limit(1);
          if (custUsers[0]) {
            matched = await db
              .select()
              .from(orders)
              .where(eq(orders.customerUid, custUsers[0].uid))
              .orderBy(desc(orders.createdAt))
              .limit(1);
          }
        }

        if (matched.length === 0) {
          return res.status(404).json({ error: `No orders found for ${email}.` });
        }
      }

      const detail = await getOrderById(matched[0].id);
      if (!detail) return res.status(404).json({ error: 'Order not found' });
      return res.json(detail);
    } catch (error: any) {
      return res.status(500).json({ error: error.message || 'Failed to look up order by email' });
    }
  }
);

app.get('/api/orders/:id', optionalAuth, async (req: AuthRequest, res) => {
  const id = parsePositiveIntId(req.params.id);
  if (!id) {
    return res.status(400).json({ error: 'Invalid order ID' });
  }
  try {
    const detail = await getOrderById(id);
    if (!detail) return res.status(404).json({ error: 'Order not found' });
    const providedToken = String(req.query.token || '').trim();
    const fullAccess = canUserTrackFullOrder({
      userUid: req.user?.uid,
      userRole: req.user?.role,
      providedToken,
      orderCustomerUid: detail.order.customerUid,
      orderRiderUid: detail.order.riderUid,
      orderTrackingToken: detail.order.trackingToken,
      restaurantOwnerUid: detail.restaurant?.ownerUid,
    });
    if (!fullAccess) {
      return res.json(sanitizeOrderDetailForPublicTracking(detail));
    }
    res.json({ ...detail, publicRedacted: false });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Customer opt-in live GPS sharing (browser permission required on client; ephemeral TTL store)
const customerLocationRateLimit = createRateLimitMiddleware('customer_live_loc', 60, 60_000);

app.patch(
  '/api/orders/:id/customer-location',
  customerLocationRateLimit,
  optionalAuth,
  async (req: AuthRequest, res) => {
    const orderId = parsePositiveIntId(req.params.id);
    if (!orderId) {
      return res.status(400).json({ error: 'Invalid order ID' });
    }
    const schema = z.object({
      lat: z.number().finite().min(-90).max(90),
      lng: z.number().finite().min(-180).max(180),
      accuracy: z.number().finite().min(0).max(10000).optional().nullable(),
      trackingToken: z.string().trim().min(6).max(160).optional(),
    });
    const parsed = schema.safeParse(req.body || {});
    if (!parsed.success) {
      return res.status(400).json({ error: 'Valid GPS latitude and longitude required.' });
    }
    const cleanCoords = sanitizeCustomerLiveLocationInput({
      lat: parsed.data.lat,
      lng: parsed.data.lng,
      accuracy: parsed.data.accuracy,
    });
    if (!cleanCoords) {
      return res.status(400).json({ error: 'Valid GPS coordinates required.' });
    }

    try {
      const orderRows = await db.select().from(orders).where(eq(orders.id, orderId)).limit(1);
      if (orderRows.length === 0) return res.status(404).json({ error: 'Order not found' });
      const order = orderRows[0];

      const providedToken =
        parsed.data.trackingToken ||
        (typeof req.query.token === 'string' ? req.query.token.trim() : '');
      const authorized = canShareCustomerLiveLocation({
        userUid: req.user?.uid,
        userRole: req.user?.role,
        userEmail: req.user?.email,
        providedToken,
        orderCustomerUid: order.customerUid,
        orderCustomerEmail: order.customerEmail,
        orderTrackingToken: order.trackingToken,
      });
      if (!authorized) {
        if (!req.user && !providedToken) {
          return res.status(401).json({ error: 'Authentication or valid tracking token required.' });
        }
        return res.status(403).json({
          error: 'Forbidden: Only the order owner or valid tracking link can share live location.',
        });
      }

      if (isCustomerLiveLocationTerminalStatus(order.status)) {
        clearCustomerLiveLocation(orderId);
        return res.status(409).json({
          error: 'Live location sharing is closed because this order is no longer active.',
        });
      }

      const restRows = await db
        .select({ ownerUid: restaurants.ownerUid })
        .from(restaurants)
        .where(eq(restaurants.id, order.restaurantId))
        .limit(1);

      const live = setCustomerLiveLocation(orderId, cleanCoords);
      broadcastOrderEvent('customer:location', {
        orderId: order.id,
        orderNumber: order.orderNumber,
        restaurantId: order.restaurantId,
        restaurantName: order.restaurantName,
        restaurantOwnerUid: restRows[0]?.ownerUid ?? null,
        customerUid: order.customerUid,
        riderUid: order.riderUid,
        status: order.status,
        lat: live.lat,
        lng: live.lng,
        accuracyMeters: live.accuracyMeters,
        sharingActive: true,
        updatedAt: live.updatedAt,
      });

      res.json({ customerLiveLocation: live });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  }
);

app.delete(
  '/api/orders/:id/customer-location',
  customerLocationRateLimit,
  optionalAuth,
  async (req: AuthRequest, res) => {
    const orderId = parsePositiveIntId(req.params.id);
    if (!orderId) {
      return res.status(400).json({ error: 'Invalid order ID' });
    }
    const providedToken =
      typeof req.query.token === 'string'
        ? req.query.token.trim()
        : typeof req.body?.trackingToken === 'string'
        ? req.body.trackingToken.trim()
        : '';

    try {
      const orderRows = await db.select().from(orders).where(eq(orders.id, orderId)).limit(1);
      if (orderRows.length === 0) return res.status(404).json({ error: 'Order not found' });
      const order = orderRows[0];

      const authorized = canShareCustomerLiveLocation({
        userUid: req.user?.uid,
        userRole: req.user?.role,
        userEmail: req.user?.email,
        providedToken,
        orderCustomerUid: order.customerUid,
        orderCustomerEmail: order.customerEmail,
        orderTrackingToken: order.trackingToken,
      });
      if (!authorized) {
        if (!req.user && !providedToken) {
          return res.status(401).json({ error: 'Authentication or valid tracking token required.' });
        }
        return res.status(403).json({
          error: 'Forbidden: Only the order owner or valid tracking link can stop location sharing.',
        });
      }

      clearCustomerLiveLocation(orderId);
      const restRows = await db
        .select({ ownerUid: restaurants.ownerUid })
        .from(restaurants)
        .where(eq(restaurants.id, order.restaurantId))
        .limit(1);

      broadcastOrderEvent('customer:location', {
        orderId: order.id,
        orderNumber: order.orderNumber,
        restaurantId: order.restaurantId,
        restaurantName: order.restaurantName,
        restaurantOwnerUid: restRows[0]?.ownerUid ?? null,
        customerUid: order.customerUid,
        riderUid: order.riderUid,
        status: order.status,
        sharingActive: false,
        updatedAt: new Date().toISOString(),
      });

      res.json({ cleared: true });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  }
);

app.post('/api/orders/:id/send-tracking-email', optionalAuth, async (req: AuthRequest, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: 'Invalid order ID' });
  }
  const schema = z.object({
    email: z.string().trim().email().optional(),
    token: z.string().optional(),
  });
  const parsed = schema.safeParse(req.body || {});
  if (!parsed.success) {
    return res.status(400).json({ error: 'Please enter a valid email address.' });
  }

  try {
    const orderRows = await db.select().from(orders).where(eq(orders.id, id)).limit(1);
    if (orderRows.length === 0) return res.status(404).json({ error: 'Order not found' });
    let order = orderRows[0];

    const isAdmin = req.user?.role === 'super_admin' || req.user?.role === 'admin';
    const isOwner = Boolean(req.user?.uid && req.user.uid === order.customerUid);
    const hasToken = Boolean(
      parsed.data.token && order.trackingToken && parsed.data.token.trim() === order.trackingToken
    );

    if (!isAdmin && !isOwner && !hasToken) {
      return res.status(403).json({ error: 'Sign in or use your order tracking token to email updates.' });
    }

    const targetEmail = (parsed.data.email || order.customerEmail || req.user?.email || '')
      .trim()
      .toLowerCase();
    if (!targetEmail || !targetEmail.includes('@')) {
      return res.status(400).json({ error: 'Please provide an email address for tracking updates.' });
    }

    const nextToken = order.trackingToken || crypto.randomBytes(12).toString('hex');
    if (targetEmail !== order.customerEmail || nextToken !== order.trackingToken) {
      const upd = await db
        .update(orders)
        .set({ customerEmail: targetEmail, trackingToken: nextToken, updatedAt: new Date() })
        .where(eq(orders.id, order.id))
        .returning();
      order = upd[0] || order;
    }

    const [restRows, riderRows] = await Promise.all([
      db.select({ lat: restaurants.lat, lng: restaurants.lng }).from(restaurants).where(eq(restaurants.id, order.restaurantId)).limit(1),
      order.riderUid
        ? db.select({ phone: riders.phone }).from(riders).where(eq(riders.uid, order.riderUid)).limit(1)
        : Promise.resolve([]),
    ]);

    const [emailLog, emailTransport] = await Promise.all([
      sendAndLogOrderTrackingEmail({
        origin: getRequestOrigin(req),
        orderId: order.id,
        orderNumber: order.orderNumber,
        trackingToken: nextToken,
        customerName: order.customerName,
        customerEmail: targetEmail,
        restaurantName: order.restaurantName,
        deliveryArea: order.deliveryArea,
        deliveryAddress: order.deliveryAddress,
        subtotal: order.subtotal,
        discountAmount: order.discountAmount,
        couponCode: order.couponCode,
        deliveryFee: order.deliveryFee,
        serviceFee: order.serviceFee,
        taxAmount: order.taxAmount,
        totalAmount: order.totalAmount,
        paymentMethod: order.paymentMethod,
        paymentStatus: order.paymentStatus,
        status: order.status,
        statusEvent: order.status,
        statusNote: `Live tracking update requested (${order.status.replace(/_/g, ' ')})`,
        riderName: order.riderName,
        riderPhone: riderRows[0]?.phone || null,
        etaMinutes: order.estimatedMinutes,
        createdAt: order.createdAt,
        paymentSplitMode: order.paymentSplitMode,
        onlineFoodPaidAmount: order.onlineFoodPaidAmount,
        cashDueToRider: order.cashDueToRider,
        items: order.itemsSnapshotJson,
      }),
      getEmailTransportStatus(),
    ]);

    return res.json({
      ok: true,
      customerEmail: targetEmail,
      emailLog,
      emailTransport,
      trackingUrl: emailLog?.trackingUrl || '',
      restaurantLat: restRows[0]?.lat ?? null,
    });
  } catch (error: any) {
    return res.status(500).json({ error: error.message || 'Failed to send tracking email' });
  }
});

// Post-checkout option: convert remaining cash delivery fee (or COD) to online payment
app.post('/api/orders/:id/pay-delivery-online', optionalAuth, async (req: AuthRequest, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: 'Invalid order ID' });
  }
  const schema = z.object({
    paymentMethod: z.string().trim().min(2).max(40).optional(),
    token: z.string().trim().optional(),
  });
  const parsed = schema.safeParse(req.body || {});
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid payment conversion request' });
  }

  try {
    const gatewayRows = await ensureDefaultPaymentGateways();
    const actorUid = req.user?.uid || 'tracking_token_customer';

    const outcome = await db.transaction(async (tx) => {
      const orderRows = await tx.select().from(orders).where(eq(orders.id, id)).limit(1);
      if (orderRows.length === 0) {
        return { ok: false as const, statusCode: 404, error: 'Order not found' };
      }
      const order = orderRows[0];

      const isAdmin = req.user?.role === 'super_admin' || req.user?.role === 'admin';
      const isOwner = Boolean(
        (req.user?.uid && req.user.uid === order.customerUid) ||
          (req.user?.email && doesEmailMatchOrder(order.customerEmail, req.user.email))
      );
      const hasToken = Boolean(
        parsed.data.token && order.trackingToken && parsed.data.token === order.trackingToken
      );

      if (!isAdmin && !isOwner && !hasToken) {
        return {
          ok: false as const,
          statusCode: 403,
          error: 'Sign in or use your order tracking link to pay the delivery fee online.',
        };
      }

      const evaluation = evaluateDeliveryOnlineConversion(order);
      if (!evaluation.eligible) {
        return {
          ok: false as const,
          statusCode: 400,
          error: evaluation.reason || 'Order is not eligible for online delivery fee payment.',
        };
      }

      const requestedMethod = normalizeGatewayCode(parsed.data.paymentMethod || '');
      const fallbackOnlineMethod =
        order.paymentMethod && normalizeGatewayCode(order.paymentMethod) !== 'cod'
          ? normalizeGatewayCode(order.paymentMethod)
          : 'bkash';
      const chosenMethod = requestedMethod || fallbackOnlineMethod;
      if (!chosenMethod || chosenMethod === 'cod') {
        return {
          ok: false as const,
          statusCode: 400,
          error: 'Please select an online payment gateway (bKash, Nagad, or SSLCommerz).',
        };
      }

      const matchedGateway = gatewayRows.find(
        (g) => normalizeGatewayCode(g.code) === chosenMethod && g.isActive
      );
      if (!matchedGateway) {
        return {
          ok: false as const,
          statusCode: 400,
          error: `Selected payment gateway "${chosenMethod}" is inactive or unavailable.`,
        };
      }

      const restRows = await tx
        .select({ ownerUid: restaurants.ownerUid })
        .from(restaurants)
        .where(eq(restaurants.id, order.restaurantId))
        .limit(1);
      const restaurantOwnerUid = restRows[0]?.ownerUid || '';

      const delCashKey = `delivery_cash:${order.orderNumber}`;
      const foodPayKey = `food_pay:${order.orderNumber}`;
      let updatedOrder = order;
      let statusNote = '';
      let actionMessage = '';

      if (evaluation.conversionKind === 'merge_pending_to_full_online') {
        const updatedRows = await tx
          .update(orders)
          .set({
            paymentMethod: chosenMethod,
            paymentSplitMode: 'full_online',
            onlineFoodPaidAmount: evaluation.nextOnlineFoodPaidAmount,
            cashDueToRider: 0,
            cashCollectionStatus: 'collected',
            cashCollectedAmount: 0,
            updatedAt: new Date(),
          })
          .where(eq(orders.id, order.id))
          .returning();
        updatedOrder = updatedRows[0] || order;

        const existingFoodTx = await tx
          .select()
          .from(paymentTransactions)
          .where(eq(paymentTransactions.idempotencyKey, foodPayKey))
          .limit(1);
        if (existingFoodTx.length > 0) {
          await tx
            .update(paymentTransactions)
            .set({
              paymentMethod: chosenMethod,
              amount: evaluation.nextOnlineFoodPaidAmount,
              note: `Full total online payment (Food + Delivery merged after checkout via ${chosenMethod.toUpperCase()})`,
              updatedAt: new Date(),
            })
            .where(eq(paymentTransactions.idempotencyKey, foodPayKey));
        }

        const existingDelCashTx = await tx
          .select()
          .from(paymentTransactions)
          .where(eq(paymentTransactions.idempotencyKey, delCashKey))
          .limit(1);
        if (existingDelCashTx.length > 0) {
          await tx
            .update(paymentTransactions)
            .set({
              amount: 0,
              status: 'succeeded',
              note: `Delivery fee merged into full online payment via ${chosenMethod.toUpperCase()}`,
              updatedAt: new Date(),
            })
            .where(eq(paymentTransactions.idempotencyKey, delCashKey));
        }

        statusNote = `Customer switched to Full Total Pay Online via ${chosenMethod.toUpperCase()} (৳${evaluation.nextOnlineFoodPaidAmount} pending verification · ৳0 cash to rider)`;
        actionMessage = `Delivery fee added to your ${chosenMethod.toUpperCase()} total (৳${evaluation.nextOnlineFoodPaidAmount}). Verify payment below to complete.`;
      } else if (evaluation.conversionKind === 'convert_cod_to_full_online') {
        const session = initiatePaymentSession(
          chosenMethod as PaymentMethod,
          order.orderNumber,
          evaluation.chargeAmount,
          matchedGateway
        );
        const verification = verifyPaymentServerSide(
          chosenMethod as PaymentMethod,
          session.transactionId,
          evaluation.chargeAmount,
          matchedGateway
        );
        if (!verification.verified) {
          return {
            ok: false as const,
            statusCode: 400,
            error: verification.message || 'Online payment verification failed.',
          };
        }

        const updatedRows = await tx
          .update(orders)
          .set({
            paymentMethod: chosenMethod,
            paymentStatus: 'paid',
            paymentTxId: verification.transactionId,
            paymentSplitMode: 'full_online',
            onlineFoodPaidAmount: evaluation.chargeAmount,
            cashDueToRider: 0,
            cashCollectionStatus: 'collected',
            cashCollectedAmount: 0,
            cashCollectedAt: new Date(),
            updatedAt: new Date(),
          })
          .where(eq(orders.id, order.id))
          .returning();
        updatedOrder = updatedRows[0] || order;

        await tx
          .insert(paymentTransactions)
          .values({
            orderId: order.id,
            orderNumber: order.orderNumber,
            txKind: 'food_payment',
            idempotencyKey: foodPayKey,
            payerRole: 'customer',
            recipientRole: 'platform_restaurant',
            paymentMethod: chosenMethod,
            amount: evaluation.chargeAmount,
            status: 'succeeded',
            gatewayTxId: verification.transactionId,
            note: `Converted from COD to Full Total Online via ${chosenMethod.toUpperCase()}`,
          })
          .onConflictDoNothing({ target: paymentTransactions.idempotencyKey });

        const existingDelCashTx = await tx
          .select()
          .from(paymentTransactions)
          .where(eq(paymentTransactions.idempotencyKey, delCashKey))
          .limit(1);
        if (existingDelCashTx.length > 0) {
          await tx
            .update(paymentTransactions)
            .set({
              amount: 0,
              status: 'succeeded',
              note: `Converted from COD to online payment (${verification.transactionId})`,
              updatedAt: new Date(),
            })
            .where(eq(paymentTransactions.idempotencyKey, delCashKey));
        }

        statusNote = `Converted from Cash on Delivery to Full Online Payment ৳${evaluation.chargeAmount} via ${chosenMethod.toUpperCase()} (${verification.transactionId})`;
        actionMessage = `Full order total ৳${evaluation.chargeAmount} paid online via ${chosenMethod.toUpperCase()}. ৳0 cash due to rider.`;
      } else {
        // State B: Food payment already paid, charge remaining delivery fee online
        const delSession = initiatePaymentSession(
          chosenMethod as PaymentMethod,
          `${order.orderNumber}-DEL`,
          evaluation.chargeAmount,
          matchedGateway
        );
        const delVerification = verifyPaymentServerSide(
          chosenMethod as PaymentMethod,
          delSession.transactionId,
          evaluation.chargeAmount,
          matchedGateway
        );
        if (!delVerification.verified) {
          return {
            ok: false as const,
            statusCode: 400,
            error: delVerification.message || 'Online delivery fee payment verification failed.',
          };
        }

        const updatedRows = await tx
          .update(orders)
          .set({
            paymentSplitMode: 'full_online',
            onlineFoodPaidAmount: evaluation.nextOnlineFoodPaidAmount,
            cashDueToRider: 0,
            cashCollectionStatus: 'collected',
            cashCollectedAmount: 0,
            cashCollectedAt: new Date(),
            updatedAt: new Date(),
          })
          .where(eq(orders.id, order.id))
          .returning();
        updatedOrder = updatedRows[0] || order;

        await tx
          .insert(paymentTransactions)
          .values({
            orderId: order.id,
            orderNumber: order.orderNumber,
            txKind: 'delivery_online_payment',
            idempotencyKey: `delivery_online:${order.orderNumber}`,
            payerRole: 'customer',
            recipientRole: 'platform_rider',
            paymentMethod: chosenMethod,
            amount: evaluation.chargeAmount,
            status: 'succeeded',
            gatewayTxId: delVerification.transactionId,
            riderUid: order.riderUid || '',
            note: `Delivery fee ৳${evaluation.chargeAmount} paid online via ${chosenMethod.toUpperCase()} (৳0 cash due to rider)`,
          })
          .onConflictDoNothing({ target: paymentTransactions.idempotencyKey });

        const existingDelCashTx = await tx
          .select()
          .from(paymentTransactions)
          .where(eq(paymentTransactions.idempotencyKey, delCashKey))
          .limit(1);
        if (existingDelCashTx.length > 0) {
          await tx
            .update(paymentTransactions)
            .set({
              amount: 0,
              status: 'succeeded',
              note: `Settled online via ${chosenMethod.toUpperCase()} (${delVerification.transactionId}) — ৳0 cash due`,
              updatedAt: new Date(),
            })
            .where(eq(paymentTransactions.idempotencyKey, delCashKey));
        }

        statusNote = `Delivery fee ৳${evaluation.chargeAmount} paid online via ${chosenMethod.toUpperCase()} (${delVerification.transactionId}) — ৳0 cash due to rider`;
        actionMessage = `Delivery fee ৳${evaluation.chargeAmount} paid online via ${chosenMethod.toUpperCase()}. ৳0 cash due to rider!`;
      }

      await tx.insert(orderStatusHistory).values({
        orderId: order.id,
        status: updatedOrder.status,
        note: statusNote,
        actorUid,
      });

      const notifRows: Array<{
        recipientUid: string;
        roleTarget: string;
        title: string;
        message: string;
        type: string;
        relatedOrderId: number;
      }> = [
        {
          recipientUid: order.customerUid,
          roleTarget: 'customer',
          title: `Delivery Fee Online · ${order.orderNumber}`,
          message: actionMessage,
          type: 'order',
          relatedOrderId: order.id,
        },
        {
          recipientUid: 'role-super_admin',
          roleTarget: 'super_admin',
          title: `Delivery Online Update · ${order.orderNumber}`,
          message: statusNote,
          type: 'order',
          relatedOrderId: order.id,
        },
      ];
      if (restaurantOwnerUid) {
        notifRows.push({
          recipientUid: restaurantOwnerUid,
          roleTarget: 'restaurant_owner',
          title: `Order ${order.orderNumber} Payment Updated`,
          message: statusNote,
          type: 'order',
          relatedOrderId: order.id,
        });
      }
      if (order.riderUid) {
        notifRows.push({
          recipientUid: order.riderUid,
          roleTarget: 'rider',
          title: `৳0 Cash Due · ${order.orderNumber}`,
          message: `Customer paid delivery fee online for ${order.orderNumber}. Do NOT collect cash on delivery.`,
          type: 'order',
          relatedOrderId: order.id,
        });
      }
      await tx.insert(notifications).values(notifRows);

      return {
        ok: true as const,
        order: updatedOrder,
        evaluation,
        chosenMethod,
        restaurantOwnerUid,
        statusNote,
        actionMessage,
      };
    });

    if (!outcome.ok) {
      return res.status(outcome.statusCode).json({ error: outcome.error });
    }

    const detail = await getOrderById(id);
    const updatedOrder = detail?.order || outcome.order;

    const recipientEmail = await resolveCustomerEmailForOrder(
      updatedOrder.customerEmail,
      updatedOrder.customerUid
    );
    if (recipientEmail && updatedOrder.paymentStatus === 'paid') {
      await sendAndLogOrderTrackingEmail({
        origin: getRequestOrigin(req),
        orderId: updatedOrder.id,
        orderNumber: updatedOrder.orderNumber,
        trackingToken: updatedOrder.trackingToken,
        customerName: updatedOrder.customerName,
        customerEmail: recipientEmail,
        restaurantName: updatedOrder.restaurantName,
        deliveryArea: updatedOrder.deliveryArea,
        deliveryAddress: updatedOrder.deliveryAddress,
        subtotal: updatedOrder.subtotal,
        discountAmount: updatedOrder.discountAmount,
        couponCode: updatedOrder.couponCode,
        deliveryFee: updatedOrder.deliveryFee,
        serviceFee: updatedOrder.serviceFee,
        taxAmount: updatedOrder.taxAmount,
        totalAmount: updatedOrder.totalAmount,
        paymentMethod: updatedOrder.paymentMethod,
        paymentStatus: updatedOrder.paymentStatus,
        status: updatedOrder.status,
        statusEvent: 'payment_verified',
        statusNote: outcome.statusNote,
        riderName: updatedOrder.riderName,
        etaMinutes: updatedOrder.estimatedMinutes,
        createdAt: updatedOrder.createdAt,
        paymentSplitMode: updatedOrder.paymentSplitMode,
        onlineFoodPaidAmount: updatedOrder.onlineFoodPaidAmount,
        cashDueToRider: updatedOrder.cashDueToRider,
        items: updatedOrder.itemsSnapshotJson,
      }).catch(() => null);
    }

    broadcastOrderEvent('order:updated', {
      orderId: updatedOrder.id,
      orderNumber: updatedOrder.orderNumber,
      restaurantId: updatedOrder.restaurantId,
      restaurantName: updatedOrder.restaurantName,
      restaurantOwnerUid: outcome.restaurantOwnerUid || null,
      customerUid: updatedOrder.customerUid,
      riderUid: updatedOrder.riderUid,
      riderName: updatedOrder.riderName,
      status: updatedOrder.status,
      deliveryMode: updatedOrder.deliveryMode,
      deliveryArea: updatedOrder.deliveryArea,
      totalAmount: updatedOrder.totalAmount,
    });

    broadcastNotificationEvent({
      recipientUid: updatedOrder.customerUid,
      roleTarget: 'customer',
      title: `Delivery Fee Online · ${updatedOrder.orderNumber}`,
      message: outcome.actionMessage,
      type: 'order',
      relatedOrderId: updatedOrder.id,
    });
    if (updatedOrder.riderUid) {
      broadcastNotificationEvent({
        recipientUid: updatedOrder.riderUid,
        roleTarget: 'rider',
        title: `৳0 Cash Due · ${updatedOrder.orderNumber}`,
        message: `Customer paid delivery fee online for ${updatedOrder.orderNumber}. Do NOT collect cash on delivery.`,
        type: 'order',
        relatedOrderId: updatedOrder.id,
      });
    }

    return res.json({
      ok: true,
      order: updatedOrder,
      transactions: detail?.transactions || [],
      history: detail?.history || [],
      conversion: outcome.evaluation,
      message: outcome.actionMessage,
    });
  } catch (error: any) {
    return res.status(500).json({ error: error.message || 'Could not process online delivery payment' });
  }
});

// Transactional Checkout & Order Creation (Supports Guest & Signed-in Customers in Gulshan, Banani, Bashundhara R/A)
app.post('/api/orders', optionalAuth, async (req: AuthRequest, res) => {
  const schema = z.object({
    restaurantId: z.number().int().positive(),
    customerName: z.string().trim().min(2).max(100),
    customerPhone: z.string().trim().min(7).max(25),
    customerEmail: z.string().trim().email().max(160).optional().or(z.literal('')),
    deliveryAddress: z.string().trim().min(5).max(300),
    deliveryArea: z.string().trim().min(2).max(120),
    deliveryLat: z.number().finite().optional(),
    deliveryLng: z.number().finite().optional(),
    deliveryInstructions: z.string().trim().max(300).optional(),
    deliveryMode: z.enum(['platform', 'restaurant', 'third_party']).default('restaurant'),
    deliveryServiceCode: z.string().trim().max(32).optional(),
    paymentMethod: z.string().trim().min(2).max(32).default('cod'),
    paymentSplitMode: z
      .enum([
        'online_food_cash_delivery',
        'full_online',
        'legacy_cod',
        'pay_after_delivery_bkash',
      ])
      .optional(),
    couponCode: z.string().trim().max(40).optional(),
    tipAmount: z.number().finite().min(0).max(5000).optional(),
    scheduledFor: z.string().trim().max(40).optional(),
    items: z
      .array(
        z.object({
          foodItemId: z.number().int().positive(),
          quantity: z.number().int().min(1).max(50),
          variationName: z.string().trim().max(80).optional(),
          addons: z.array(z.string().trim().max(80)).max(30).default([]),
          specialInstructions: z.string().trim().max(250).optional(),
        })
      )
      .min(1)
      .max(60),
  });

  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid order payload', details: parsed.error.flatten() });
  }

  const input = parsed.data;
  const scheduleCheck = validateScheduledDelivery(input.scheduledFor);
  if (scheduleCheck.valid === false) {
    return res.status(400).json({ error: scheduleCheck.reason });
  }
  const phoneCheck = validateContactPhone(input.customerPhone);
  if (phoneCheck.valid === false) {
    return res.status(400).json({ error: phoneCheck.reason });
  }

  const activeAreas = await getFoodronServiceAreas().catch(() => []);
  const areaCheck = validateDhakaOnlyDeliveryArea(input.deliveryArea, activeAreas);
  if (areaCheck.valid === false) {
    return res.status(400).json({ error: areaCheck.reason });
  }
  const normalizedDeliveryArea = areaCheck.area.name;

  const resolvedLat =
    typeof input.deliveryLat === 'number' &&
    typeof input.deliveryLng === 'number' &&
    isValidCoordinatePair(input.deliveryLat, input.deliveryLng)
      ? input.deliveryLat
      : areaCheck.area.lat;
  const resolvedLng =
    typeof input.deliveryLat === 'number' &&
    typeof input.deliveryLng === 'number' &&
    isValidCoordinatePair(input.deliveryLat, input.deliveryLng)
      ? input.deliveryLng
      : areaCheck.area.lng;

  const normalizedMethod = normalizeGatewayCode(input.paymentMethod);
  const splitCompat = validateCheckoutPaymentCompatibility(normalizedMethod, input.paymentSplitMode);
  if (splitCompat.valid === false) {
    return res.status(400).json({ error: splitCompat.reason });
  }

  const effectiveCustomerUid = req.user?.uid || `guest:${phoneCheck.e164 || phoneCheck.normalized}`;
  const resolvedCustomerEmail = (
    input.customerEmail?.trim() ||
    (req.user?.email && req.user.email.includes('@') ? req.user.email : '')
  )
    .trim()
    .toLowerCase();
  const trackingToken = crypto.randomBytes(12).toString('hex');

  try {
    const gatewayRows = await ensureDefaultPaymentGateways();
    const matchedGateway = gatewayRows.find(
      (g) => normalizeGatewayCode(g.code) === normalizedMethod && g.isActive
    );
    if (!matchedGateway) {
      return res.status(400).json({
        error: `Selected payment method "${input.paymentMethod}" is currently inactive or unsupported.`,
      });
    }

    const created = await db.transaction(async (tx) => {
      // 1. Load authoritative restaurant record
      const restRows = await tx
        .select()
        .from(restaurants)
        .where(eq(restaurants.id, input.restaurantId))
        .limit(1);
      if (restRows.length === 0) throw new Error('Restaurant not found');
      const rest = restRows[0];
      if (!rest.orderingEnabled) {
        const permErr: any = new Error(DIRECTORY_ONLY_NOTICE_EN);
        permErr.statusCode = 403;
        throw permErr;
      }
      const liveStatus = computeRestaurantLiveStatus(rest);
      if (!liveStatus.canOrder) {
        const closedErr: any = new Error(
          `${rest.name} is currently ${liveStatus.labelEn}. Online ordering is unavailable right now.`
        );
        closedErr.statusCode = 400;
        throw closedErr;
      }
      if (rest.status !== 'approved' || !rest.isOpen) {
        throw new Error(
          buildRestaurantUnavailableMessage(rest.name, rest.status, rest.isOpen, 'en')
        );
      }

      // 2. Load authoritative menu items & calculate snapshot totals
      const dbMenu = await tx
        .select()
        .from(foodItems)
        .where(eq(foodItems.restaurantId, rest.id));

      const snapshotItems: Array<{
        foodItemId: number;
        name: string;
        nameBn: string;
        imageUrl?: string;
        quantity: number;
        unitPrice: number;
        basePrice?: number;
        variation?: string;
        addons: Array<{ name: string; price: number }>;
        specialInstructions?: string;
        lineTotal: number;
      }> = [];

      let subtotal = 0;
      let affiliateBaseSubtotal = 0;

      for (const reqItem of input.items) {
        const found = dbMenu.find((m) => m.id === reqItem.foodItemId);
        if (!found) {
          throw new Error(`Menu item #${reqItem.foodItemId} does not belong to ${rest.name}`);
        }
        if (!found.inStock || !found.isAvailable) {
          throw new Error(`"${found.name}" is currently out of stock`);
        }

        const matchedVar = (found.variationsJson || []).find(
          (v) => v.name === reqItem.variationName
        );
        const selectedAddons = (found.addonsJson || []).filter((a) =>
          reqItem.addons.includes(a.name)
        );

        const unitPrice = calculateCartItemUnitPrice({
          basePrice: found.price,
          discountPrice: found.discountPrice,
          variationDelta: matchedVar?.priceDelta ?? 0,
          addons: selectedAddons,
        });

        const itemBasePriceOnly =
          normalizePricingMode(rest.pricingMode) === 'affiliate_markup'
            ? found.basePrice ??
              deriveBasePriceFromSitePrice({
                sitePrice: found.price,
                commissionType: rest.commissionType,
                commissionRate: rest.commissionRate,
                fixedCommission: rest.fixedCommission,
              })
            : found.price;
        const unitBasePrice =
          itemBasePriceOnly +
          (matchedVar?.priceDelta ?? 0) +
          selectedAddons.reduce((acc, a) => acc + a.price, 0);

        const lineTotal = unitPrice * reqItem.quantity;
        subtotal += lineTotal;
        affiliateBaseSubtotal += Math.max(0, unitBasePrice * reqItem.quantity);

        const rawImg = (found.imageUrl || '').trim();
        const isMissingLocalUpload =
          rawImg.startsWith('/uploads/') &&
          !fs.existsSync(path.join(UPLOADS_DIR, rawImg.replace(/^\/uploads\//, '')));
        const resolvedSnapshotImg =
          !rawImg || isMissingLocalUpload
            ? rest.coverUrl || '/src/assets/images/food_kacchi_biriyani_1794831373742.jpg'
            : rawImg;

        snapshotItems.push({
          foodItemId: found.id,
          name: found.name,
          nameBn: found.nameBn,
          imageUrl: resolvedSnapshotImg,
          quantity: reqItem.quantity,
          unitPrice,
          basePrice: unitBasePrice,
          variation: matchedVar?.name,
          addons: selectedAddons,
          specialInstructions: reqItem.specialInstructions,
          lineTotal,
        });
      }

      if (subtotal < rest.minOrder) {
        throw new Error(`Minimum order for ${rest.name} is ৳${rest.minOrder}`);
      }

      // 3. Delivery quote via modular Bangladeshi DeliveryProvider
      const orderSettings = await tx.select().from(platformSettings).limit(1);
      const selectedService = selectAutoBangladeshiDeliveryService({
        restaurantDeliveryMode: rest.deliveryMode as DeliveryMode,
        preferredServiceCode: input.deliveryServiceCode,
        deliveryModeOverride: input.deliveryMode,
        pathaoEnabled: orderSettings[0]?.pathaoEnabled ?? true,
      });
      const provider = getDeliveryProvider(selectedService.mode, selectedService.code);
      const quote = await provider.getQuote({
        orderNumber: 'NEW',
        restaurantName: rest.name,
        pickupAddress: rest.address,
        pickupLat: rest.lat,
        pickupLng: rest.lng,
        dropoffAddress: input.deliveryAddress,
        dropoffArea: normalizedDeliveryArea,
        dropoffLat: resolvedLat,
        dropoffLng: resolvedLng,
        customerName: input.customerName,
        customerPhone: input.customerPhone,
        baseFee: rest.deliveryFee,
        orderValue: subtotal,
      });

      const settings = orderSettings;
      const serviceFee = settings[0]?.serviceFee ?? 10;
      const deliveryFinancialConfig = mergeDeliveryFinancialConfig(
        (settings[0]?.deliveryFinancialConfig as Record<string, unknown> | undefined) || null
      );
      const estRoadKm =
        Math.round(
          haversineDistanceKm(rest.lat, rest.lng, resolvedLat, resolvedLng) * 1.25 * 10
        ) / 10;
      const zoneFeeCalc = calculateZoneDistanceDeliveryFee({
        area: normalizedDeliveryArea,
        distanceKm: estRoadKm,
        fallbackFee: quote.fee,
        restaurantId: rest.id,
        config: deliveryFinancialConfig,
      });
      const bdRate = calculateAllBangladeshDeliveryRate({
        area: normalizedDeliveryArea,
        fallbackFee: zoneFeeCalc.deliveryFee,
        etaMinutes: quote.etaMinutes,
      });

      // 4. Coupon evaluation & atomic usage increment
      let discountAmount = 0;
      let deliveryFeeAfterCoupon = bdRate.fee;
      let appliedCouponCode = '';

      if (input.couponCode && input.couponCode.trim()) {
        const cleanCode = input.couponCode.trim().toUpperCase();
        const cRows = await tx
          .select()
          .from(coupons)
          .where(eq(coupons.code, cleanCode))
          .limit(1);
        if (cRows.length === 0) {
          throw new Error(`Promo coupon "${cleanCode}" is invalid or expired.`);
        }
        const c = cRows[0];
        const evalRes = evaluateCoupon(
          {
            code: c.code,
            type: c.type as 'percentage' | 'fixed' | 'free_delivery',
            value: c.value,
            minOrder: c.minOrder,
            maxDiscount: c.maxDiscount,
            restaurantId: c.restaurantId,
            isActive: c.isActive,
            usedCount: c.usedCount,
            usageLimit: c.usageLimit,
            expiresAt: c.expiresAt,
          },
          subtotal,
          bdRate.fee,
          rest.id
        );
        if (!evalRes.valid) {
          throw new Error(evalRes.reason || `Promo coupon "${cleanCode}" cannot be applied.`);
        }
        const incrementedCoupon = await tx
          .update(coupons)
          .set({ usedCount: sql`${coupons.usedCount} + 1` })
          .where(
            and(
              eq(coupons.id, c.id),
              eq(coupons.isActive, true),
              sql`${coupons.usedCount} < ${coupons.usageLimit}`
            )
          )
          .returning({ id: coupons.id });
        if (incrementedCoupon.length === 0) {
          throw new Error(`Promo coupon "${cleanCode}" usage limit has been reached.`);
        }
        discountAmount = evalRes.discountAmount;
        deliveryFeeAfterCoupon = evalRes.deliveryFeeAfterCoupon;
        appliedCouponCode = c.code;
      }

      // 5. Financial calculations (Split: Online Food + Cash Delivery, Full Online, Post-Delivery bKash, OR COD)
      const financials = calculateSplitOrderFinancials({
        subtotal,
        discountAmount,
        deliveryFee: deliveryFeeAfterCoupon,
        serviceFee,
        commissionType: (rest.commissionType as 'percentage' | 'fixed') || 'percentage',
        commissionRate: Number(rest.commissionRate) || 15,
        fixedCommission: rest.fixedCommission || 0,
        pricingMode: normalizePricingMode(rest.pricingMode),
        affiliateBaseSubtotal,
        paymentMethod: normalizedMethod,
        paymentSplitMode: splitCompat.effectiveSplitMode,
        riderEarningRule: deliveryFinancialConfig.riderEarningRule,
        tipAmount: input.tipAmount,
      });

      const provisionalOrderNumber = `FD-TMP-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
      const onlineChargeAmount =
        financials.paymentSplitMode === 'online_food_cash_delivery' ||
        financials.paymentSplitMode === 'full_online'
          ? financials.onlineFoodPayable
          : financials.customerTotalCost;

      const insertedOrders = await tx
        .insert(orders)
        .values({
          orderNumber: provisionalOrderNumber,
          customerUid: effectiveCustomerUid,
          customerName: input.customerName.trim(),
          customerPhone: phoneCheck.normalized,
          customerEmail: resolvedCustomerEmail,
          trackingToken,
          restaurantId: rest.id,
          restaurantName: rest.name,
          deliveryAddress: input.deliveryAddress,
          deliveryArea: normalizedDeliveryArea,
          deliveryLat: resolvedLat,
          deliveryLng: resolvedLng,
          deliveryInstructions: input.deliveryInstructions || '',
          deliveryMode: selectedService.mode,
          deliveryProvider: '',
          consignmentId: '',
          paymentMethod: normalizedMethod,
          paymentStatus: 'pending',
          paymentTxId: '',
          subtotal: financials.subtotal,
          discountAmount: financials.discountAmount,
          couponCode: appliedCouponCode,
          deliveryFee: financials.deliveryFee,
          serviceFee: financials.serviceFee,
          taxAmount: financials.taxAmount,
          tipAmount: financials.tipAmount,
          scheduledFor: scheduleCheck.normalized,
          totalAmount: financials.customerTotalCost,
          commissionRate: rest.commissionRate,
          platformCommission: financials.platformCommission,
          restaurantEarnings: financials.restaurantEarnings,
          paymentSplitMode: financials.paymentSplitMode,
          affiliateBaseSubtotal: financials.affiliateBaseSubtotal,
          onlineFoodPaidAmount: financials.onlineFoodPayable,
          cashDueToRider: financials.cashDueToRider,
          riderEarningAmount: financials.riderEarningAmount,
          foodoraDeliveryCommission: financials.foodoraDeliveryCommission,
          cashCollectionStatus: financials.cashDueToRider === 0 ? 'collected' : 'pending',
          cashCollectedAmount: 0,
          status: 'pending_confirmation',
          estimatedMinutes: bdRate.etaMinutes,
          itemsSnapshotJson: snapshotItems,
        })
        .returning();

      const rawInsertedOrder = insertedOrders[0];
      const orderNumber = `FD-${1000 + rawInsertedOrder.id}`;
      const paymentInit = initiatePaymentSession(
        normalizedMethod as PaymentMethod,
        orderNumber,
        onlineChargeAmount,
        matchedGateway
      );
      const deliveryDispatch = await provider.createDelivery({
        orderNumber,
        restaurantName: rest.name,
        pickupAddress: rest.address,
        pickupLat: rest.lat,
        pickupLng: rest.lng,
        dropoffAddress: input.deliveryAddress,
        dropoffArea: normalizedDeliveryArea,
        dropoffLat: resolvedLat,
        dropoffLng: resolvedLng,
        customerName: input.customerName,
        customerPhone: input.customerPhone,
        baseFee: deliveryFeeAfterCoupon,
        orderValue: financials.totalPayable,
      });

      const updatedFinalOrders = await tx
        .update(orders)
        .set({
          orderNumber,
          deliveryProvider: deliveryDispatch.provider,
          consignmentId: deliveryDispatch.consignmentId,
          paymentTxId: paymentInit.transactionId,
        })
        .where(eq(orders.id, rawInsertedOrder.id))
        .returning();

      const newOrder = updatedFinalOrders[0] || { ...rawInsertedOrder, orderNumber };

      if (snapshotItems.length > 0) {
        await tx.insert(orderItems).values(
          snapshotItems.map((item) => ({
            orderId: newOrder.id,
            foodItemId: item.foodItemId,
            name: item.name,
            nameBn: item.nameBn || item.name,
            quantity: item.quantity,
            unitPrice: item.unitPrice,
            basePrice: item.basePrice ?? item.unitPrice,
            variation: item.variation || '',
            addonsJson: item.addons || [],
            specialInstructions: item.specialInstructions || '',
            lineTotal: item.lineTotal,
          }))
        );
      }

      // Record separate idempotent transaction entries for Online Food Payment / Full Total Pay / Post-Delivery bKash / Delivery Cash Charge
      if (financials.paymentSplitMode === 'online_food_cash_delivery') {
        await tx
          .insert(paymentTransactions)
          .values([
            {
              orderId: newOrder.id,
              orderNumber: newOrder.orderNumber,
              txKind: 'food_payment',
              idempotencyKey: `food_pay:${newOrder.orderNumber}`,
              payerRole: 'customer',
              recipientRole: 'platform_restaurant',
              paymentMethod: normalizedMethod,
              amount: financials.onlineFoodPayable,
              status: 'pending',
              gatewayTxId: paymentInit.transactionId,
              note: `Online food payment via ${normalizedMethod.toUpperCase()} (excludes delivery charge)`,
            },
            {
              orderId: newOrder.id,
              orderNumber: newOrder.orderNumber,
              txKind: 'delivery_cash',
              idempotencyKey: `delivery_cash:${newOrder.orderNumber}`,
              payerRole: 'customer',
              recipientRole: 'rider',
              paymentMethod: 'cash',
              amount: financials.cashDueToRider,
              status: financials.cashDueToRider === 0 ? 'succeeded' : 'pending',
              note:
                financials.cashDueToRider === 0
                  ? 'Free delivery coupon applied (৳0 cash due to rider)'
                  : `Pay cash to rider on delivery (Rider ৳${financials.riderEarningAmount} + Foodron commission ৳${financials.foodoraDeliveryCommission})`,
            },
          ])
          .onConflictDoNothing({ target: paymentTransactions.idempotencyKey });
      } else if (financials.paymentSplitMode === 'full_online') {
        await tx
          .insert(paymentTransactions)
          .values({
            orderId: newOrder.id,
            orderNumber: newOrder.orderNumber,
            txKind: 'food_payment',
            idempotencyKey: `food_pay:${newOrder.orderNumber}`,
            payerRole: 'customer',
            recipientRole: 'platform_restaurant',
            paymentMethod: normalizedMethod,
            amount: financials.totalPayable,
            status: 'pending',
            gatewayTxId: paymentInit.transactionId,
            note: `Full total online payment (Food + Delivery) via ${normalizedMethod.toUpperCase()}`,
          })
          .onConflictDoNothing({ target: paymentTransactions.idempotencyKey });
      } else if (financials.paymentSplitMode === 'pay_after_delivery_bkash') {
        await tx
          .insert(paymentTransactions)
          .values({
            orderId: newOrder.id,
            orderNumber: newOrder.orderNumber,
            txKind: 'food_payment',
            idempotencyKey: `food_pay:${newOrder.orderNumber}`,
            payerRole: 'customer',
            recipientRole: 'platform_restaurant',
            paymentMethod: 'bkash',
            amount: financials.totalPayable,
            status: 'pending',
            gatewayTxId: paymentInit.transactionId,
            note: `Post-delivery bKash payment due on site after ${rest.name} completes self-delivery (Restaurant Base ৳${financials.restaurantEarnings} + Affiliate Commission ৳${financials.platformCommission})`,
          })
          .onConflictDoNothing({ target: paymentTransactions.idempotencyKey });
      } else {
        await tx
          .insert(paymentTransactions)
          .values({
            orderId: newOrder.id,
            orderNumber: newOrder.orderNumber,
            txKind: 'delivery_cash',
            idempotencyKey: `delivery_cash:${newOrder.orderNumber}`,
            payerRole: 'customer',
            recipientRole: 'rider',
            paymentMethod: 'cod',
            amount: financials.cashDueToRider,
            status: 'pending',
            note: 'Cash on Delivery full order collection',
          })
          .onConflictDoNothing({ target: paymentTransactions.idempotencyKey });
      }

      await tx.insert(orderStatusHistory).values({
        orderId: newOrder.id,
        status: 'pending_confirmation',
        note:
          financials.paymentSplitMode === 'online_food_cash_delivery'
            ? `Order submitted (Pending Restaurant Confirmation) · ${input.paymentMethod.toUpperCase()} (Food Online ৳${financials.onlineFoodPayable} · Delivery Cash ৳${financials.cashDueToRider})`
            : financials.paymentSplitMode === 'full_online'
            ? `Order submitted (Pending Restaurant Confirmation) · ${input.paymentMethod.toUpperCase()} (Full Total ৳${financials.totalPayable})`
            : financials.paymentSplitMode === 'pay_after_delivery_bkash'
            ? `Order submitted (Pending Restaurant Confirmation) · Pay ৳${financials.totalPayable} via bKash after delivery`
            : `Order submitted (Pending Restaurant Confirmation) · ${input.paymentMethod.toUpperCase()} (${deliveryDispatch.provider})`,
        actorUid: effectiveCustomerUid,
      });

      await tx.insert(notifications).values([
        {
          recipientUid: rest.ownerUid,
          roleTarget: 'restaurant_owner',
          title: `New Order ${newOrder.orderNumber}`,
          message:
            financials.paymentSplitMode === 'online_food_cash_delivery'
              ? `Food ৳${financials.onlineFoodPayable} (${normalizedMethod.toUpperCase()} pending verify) · Delivery Cash ৳${financials.cashDueToRider} · ${normalizedDeliveryArea}`
              : financials.paymentSplitMode === 'full_online'
              ? `Full Total ৳${financials.totalPayable} (${normalizedMethod.toUpperCase()} pending verify) · ${normalizedDeliveryArea}`
              : financials.paymentSplitMode === 'pay_after_delivery_bkash'
              ? `Self-delivery order ৳${financials.totalPayable} (bKash after delivery · Restaurant Base ৳${financials.restaurantEarnings}) · ${normalizedDeliveryArea}`
              : `৳${newOrder.totalAmount} order from ${input.customerName} (${normalizedDeliveryArea})`,
          type: 'order',
          relatedOrderId: newOrder.id,
        },
        {
          recipientUid: 'role-super_admin',
          roleTarget: 'super_admin',
          title: `New Order ${newOrder.orderNumber} · ${rest.name}`,
          message:
            financials.paymentSplitMode === 'online_food_cash_delivery'
              ? `Food ৳${financials.onlineFoodPayable} + Cash Delivery ৳${financials.cashDueToRider} (${normalizedDeliveryArea})`
              : financials.paymentSplitMode === 'full_online'
              ? `Full Total Online ৳${financials.totalPayable} (${normalizedDeliveryArea})`
              : financials.paymentSplitMode === 'pay_after_delivery_bkash'
              ? `Partner Self-Delivery · bKash After Delivery ৳${financials.totalPayable} (Comm ৳${financials.platformCommission})`
              : `Total ৳${financials.totalPayable} (${normalizedDeliveryArea})`,
          type: 'order',
          relatedOrderId: newOrder.id,
        },
        {
          recipientUid: effectiveCustomerUid,
          roleTarget: 'customer',
          title: `Order ${newOrder.orderNumber} Pending Confirmation`,
          message:
            financials.paymentSplitMode === 'online_food_cash_delivery'
              ? `Pay food ৳${financials.onlineFoodPayable} online; pay ৳${financials.cashDueToRider} delivery cash to rider.`
              : financials.paymentSplitMode === 'full_online'
              ? `Pay full total ৳${financials.totalPayable} online (৳0 cash due to rider).`
              : financials.paymentSplitMode === 'pay_after_delivery_bkash'
              ? `${rest.name} will confirm & deliver · Pay ৳${financials.totalPayable} via bKash once delivered.`
              : `Order sent to ${rest.name} for confirmation. Total payable ৳${financials.totalPayable}.`,
          type: 'order',
          relatedOrderId: newOrder.id,
        },
      ]);

      return {
        order: newOrder,
        paymentSession: paymentInit,
        deliveryDispatch,
        restaurantOwnerUid: rest.ownerUid,
        restaurantEmail: rest.email,
        pricingMode: rest.pricingMode,
      };
    });

    const ownerEmailRows = created.restaurantOwnerUid
      ? await db
          .select({ email: users.email })
          .from(users)
          .where(eq(users.uid, created.restaurantOwnerUid))
          .limit(1)
      : [];

    const [emailLog, emailTransport, merchantEmailLogs] = await Promise.all([
      resolvedCustomerEmail
        ? sendAndLogOrderTrackingEmail({
            origin: getRequestOrigin(req),
            orderId: created.order.id,
            orderNumber: created.order.orderNumber,
            trackingToken: created.order.trackingToken,
            customerName: created.order.customerName,
            customerEmail: resolvedCustomerEmail,
            restaurantName: created.order.restaurantName,
            deliveryArea: created.order.deliveryArea,
            deliveryAddress: created.order.deliveryAddress,
            subtotal: created.order.subtotal,
            discountAmount: created.order.discountAmount,
            couponCode: created.order.couponCode,
            deliveryFee: created.order.deliveryFee,
            serviceFee: created.order.serviceFee,
            taxAmount: created.order.taxAmount,
            totalAmount: created.order.totalAmount,
            paymentMethod: created.order.paymentMethod,
            paymentStatus: created.order.paymentStatus,
            status: created.order.status,
            statusEvent: 'pending_confirmation',
            statusNote: `Order placed (Pending Restaurant Confirmation) via ${input.paymentMethod.toUpperCase()}`,
            etaMinutes: created.order.estimatedMinutes,
            createdAt: created.order.createdAt,
            paymentSplitMode: created.order.paymentSplitMode,
            onlineFoodPaidAmount: created.order.onlineFoodPaidAmount,
            cashDueToRider: created.order.cashDueToRider,
            items: created.order.itemsSnapshotJson,
          })
        : Promise.resolve(null),
      getEmailTransportStatus(),
      sendMerchantOrderAlertEmail({
        origin: getRequestOrigin(req),
        orderId: created.order.id,
        orderNumber: created.order.orderNumber,
        trackingToken: created.order.trackingToken,
        eventKind: 'new_order',
        restaurantName: created.order.restaurantName,
        restaurantEmail: created.restaurantEmail,
        ownerEmail: ownerEmailRows[0]?.email || null,
        customerName: created.order.customerName,
        customerPhone: created.order.customerPhone,
        customerEmail: resolvedCustomerEmail || null,
        deliveryArea: created.order.deliveryArea,
        deliveryAddress: created.order.deliveryAddress,
        specialInstructions: created.order.deliveryInstructions || '',
        deliveryMode: created.order.deliveryMode,
        pricingMode: created.pricingMode || 'commission_deduct',
        paymentSplitMode: created.order.paymentSplitMode,
        subtotal: created.order.subtotal,
        affiliateBaseSubtotal: created.order.affiliateBaseSubtotal,
        platformCommission: created.order.platformCommission,
        restaurantEarnings: created.order.restaurantEarnings,
        deliveryFee: created.order.deliveryFee,
        totalAmount: created.order.totalAmount,
        paymentMethod: created.order.paymentMethod,
        paymentStatus: created.order.paymentStatus,
        status: created.order.status,
        statusNote: `New FOODRON order submitted via ${input.paymentMethod.toUpperCase()}`,
        items: created.order.itemsSnapshotJson,
      }).catch(() => []),
    ]);

    broadcastOrderEvent('order:created', {
      orderId: created.order.id,
      orderNumber: created.order.orderNumber,
      restaurantId: created.order.restaurantId,
      restaurantName: created.order.restaurantName,
      restaurantOwnerUid: created.restaurantOwnerUid,
      customerUid: created.order.customerUid,
      customerName: created.order.customerName,
      status: created.order.status,
      deliveryMode: created.order.deliveryMode,
      deliveryArea: created.order.deliveryArea,
      totalAmount: created.order.totalAmount,
    });
    broadcastNotificationEvent({
      recipientUid: created.restaurantOwnerUid,
      roleTarget: 'restaurant_owner',
      title: `New Order ${created.order.orderNumber}`,
      message: `৳${created.order.totalAmount} order from ${created.order.customerName} (${created.order.deliveryArea})`,
      type: 'order',
      relatedOrderId: created.order.id,
    });
    broadcastNotificationEvent({
      recipientUid: 'role-super_admin',
      roleTarget: 'super_admin',
      title: `New Order ${created.order.orderNumber} · ${created.order.restaurantName}`,
      message: `৳${created.order.totalAmount} order from ${created.order.customerName} (${created.order.deliveryArea})`,
      type: 'order',
      relatedOrderId: created.order.id,
    });
    broadcastNotificationEvent({
      recipientUid: created.order.customerUid,
      roleTarget: 'customer',
      title: `Order ${created.order.orderNumber} Received`,
      message: `Your order has been sent to ${created.order.restaurantName} for confirmation.`,
      type: 'order',
      relatedOrderId: created.order.id,
    });

    res.status(201).json({ ...created, emailLog, merchantEmailLogs, emailTransport });
  } catch (error: any) {
    console.error('Order creation failed:', error);
    const statusCode = Number(error?.statusCode) >= 400 && Number(error?.statusCode) < 500 ? Number(error.statusCode) : 400;
    res.status(statusCode).json({ error: error.message || 'Could not place order' });
  }
});

// Post-Delivery bKash Payment (Customer pays on-site via bKash after restaurant self-delivery finishes)
app.post('/api/orders/:id/complete-bkash-delivery-payment', optionalAuth, async (req: AuthRequest, res) => {
  const orderId = parsePositiveIntId(req.params.id);
  if (!orderId) {
    return res.status(400).json({ error: 'Invalid order ID' });
  }

  const schema = z.object({
    transactionId: z.string().trim().min(3).max(120).optional(),
    trackingToken: z.string().trim().min(6).max(160).optional(),
  });
  const parsed = schema.safeParse(req.body || {});
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid bKash payment payload' });
  }

  try {
    const orderRows = await db.select().from(orders).where(eq(orders.id, orderId)).limit(1);
    if (orderRows.length === 0) return res.status(404).json({ error: 'Order not found' });
    const order = orderRows[0];

    const isAdmin = req.user?.role === 'super_admin' || req.user?.role === 'admin';
    const isOrderOwner = Boolean(
      req.user &&
        (req.user.uid === order.customerUid ||
          (req.user.email && doesEmailMatchOrder(order.customerEmail, req.user.email)))
    );
    const providedTrackingToken =
      parsed.data.trackingToken ||
      (typeof req.query.token === 'string' ? req.query.token.trim() : '');
    const hasValidTrackingToken = Boolean(
      providedTrackingToken &&
        order.trackingToken &&
        constantTimeEqualStrings(providedTrackingToken, order.trackingToken)
    );

    if (!isAdmin && !isOrderOwner && !hasValidTrackingToken) {
      if (!req.user && !providedTrackingToken) {
        return res.status(401).json({ error: 'Authentication or valid tracking token required.' });
      }
      return res.status(403).json({
        error: 'Forbidden: Only the order owner, valid tracking link, or Admin can complete this payment.',
      });
    }

    const evalCheck = evaluatePostDeliveryBkashPayment({
      status: order.status,
      paymentStatus: order.paymentStatus,
      paymentSplitMode: order.paymentSplitMode,
      totalAmount: order.totalAmount,
    });
    if (!evalCheck.eligible) {
      return res.status(order.paymentStatus === 'paid' ? 409 : 400).json({ error: evalCheck.reason });
    }

    const gatewayRows = await ensureDefaultPaymentGateways();
    const bkashGateway = gatewayRows.find((g) => normalizeGatewayCode(g.code) === 'bkash');
    if (!bkashGateway || !bkashGateway.isActive) {
      return res.status(400).json({ error: 'bKash gateway is currently disabled.' });
    }

    const providedTx = parsed.data.transactionId?.trim();
    const candidateTxId =
      providedTx ||
      initiatePaymentSession('bkash', order.orderNumber, evalCheck.payableAmount, bkashGateway)
        .transactionId;
    const verification = verifyPaymentServerSide(
      'bkash',
      candidateTxId,
      evalCheck.payableAmount,
      bkashGateway
    );
    if (!verification.verified) {
      return res.status(400).json({ error: verification.message || 'bKash verification failed.' });
    }

    const updated = await db.transaction(async (tx) => {
      const rows = await tx
        .update(orders)
        .set({
          paymentMethod: 'bkash',
          paymentStatus: 'paid',
          paymentTxId: verification.transactionId,
          onlineFoodPaidAmount: evalCheck.payableAmount,
          cashDueToRider: 0,
          cashCollectionStatus: 'collected',
          updatedAt: new Date(),
        })
        .where(and(eq(orders.id, order.id), ne(orders.paymentStatus, 'paid')))
        .returning();
      if (rows.length === 0) return null;

      const foodPayKey = `food_pay:${order.orderNumber}`;
      const existingTx = await tx
        .select()
        .from(paymentTransactions)
        .where(eq(paymentTransactions.idempotencyKey, foodPayKey))
        .limit(1);
      if (existingTx.length > 0) {
        await tx
          .update(paymentTransactions)
          .set({
            paymentMethod: 'bkash',
            amount: evalCheck.payableAmount,
            status: 'succeeded',
            gatewayTxId: verification.transactionId,
            note: `Post-delivery bKash payment completed (${verification.transactionId})`,
            updatedAt: new Date(),
          })
          .where(eq(paymentTransactions.idempotencyKey, foodPayKey));
      } else {
        await tx
          .insert(paymentTransactions)
          .values({
            orderId: order.id,
            orderNumber: order.orderNumber,
            txKind: 'food_payment',
            idempotencyKey: foodPayKey,
            payerRole: 'customer',
            recipientRole: 'platform_restaurant',
            paymentMethod: 'bkash',
            amount: evalCheck.payableAmount,
            status: 'succeeded',
            gatewayTxId: verification.transactionId,
            note: `Post-delivery bKash payment completed (${verification.transactionId})`,
          })
          .onConflictDoNothing({ target: paymentTransactions.idempotencyKey });
      }

      await tx.insert(orderStatusHistory).values({
        orderId: order.id,
        status: order.status,
        note: `Customer paid ৳${evalCheck.payableAmount} via bKash after delivery (${verification.transactionId})`,
        actorUid: req.user?.uid || `customer_token:${order.id}`,
      });

      return rows[0];
    });

    if (!updated) {
      return res.status(409).json({ error: 'Order payment was already completed.' });
    }

    const restRowsForBroadcast = await db
      .select({ ownerUid: restaurants.ownerUid })
      .from(restaurants)
      .where(eq(restaurants.id, updated.restaurantId))
      .limit(1);

    const customerEmail = await resolveCustomerEmailForOrder(updated.customerEmail, updated.customerUid);
    if (customerEmail) {
      await sendAndLogOrderTrackingEmail({
        origin: getRequestOrigin(req),
        orderId: updated.id,
        orderNumber: updated.orderNumber,
        trackingToken: updated.trackingToken,
        customerName: updated.customerName,
        customerEmail,
        restaurantName: updated.restaurantName,
        deliveryArea: updated.deliveryArea,
        deliveryAddress: updated.deliveryAddress,
        subtotal: updated.subtotal,
        discountAmount: updated.discountAmount,
        couponCode: updated.couponCode,
        deliveryFee: updated.deliveryFee,
        serviceFee: updated.serviceFee,
        taxAmount: updated.taxAmount,
        totalAmount: updated.totalAmount,
        paymentMethod: updated.paymentMethod,
        paymentStatus: updated.paymentStatus,
        paymentSplitMode: updated.paymentSplitMode,
        onlineFoodPaidAmount: updated.onlineFoodPaidAmount,
        cashDueToRider: updated.cashDueToRider,
        status: updated.status,
        statusEvent: 'bkash_payment_completed',
        statusNote: `Post-delivery bKash payment confirmed (${verification.transactionId})`,
        riderName: updated.riderName,
        etaMinutes: updated.estimatedMinutes,
        createdAt: updated.createdAt,
        items: updated.itemsSnapshotJson,
      }).catch(() => null);
    }

    await db.insert(notifications).values([
      {
        recipientUid: updated.customerUid,
        roleTarget: 'customer',
        title: `bKash Paid · ${updated.orderNumber}`,
        message: `৳${evalCheck.payableAmount} bKash payment confirmed (${verification.transactionId}).`,
        type: 'payment',
        relatedOrderId: updated.id,
      },
      {
        recipientUid: 'role-super_admin',
        roleTarget: 'super_admin',
        title: `Post-Delivery bKash Paid · ${updated.orderNumber}`,
        message: `৳${evalCheck.payableAmount} paid via bKash (Commission earned: ৳${updated.platformCommission}).`,
        type: 'payment',
        relatedOrderId: updated.id,
      },
    ]);

    broadcastOrderEvent('order:updated', {
      orderId: updated.id,
      orderNumber: updated.orderNumber,
      restaurantId: updated.restaurantId,
      restaurantName: updated.restaurantName,
      restaurantOwnerUid: restRowsForBroadcast[0]?.ownerUid || null,
      customerUid: updated.customerUid,
      riderUid: updated.riderUid,
      riderName: updated.riderName,
      status: updated.status,
      deliveryMode: updated.deliveryMode,
      deliveryArea: updated.deliveryArea,
      totalAmount: updated.totalAmount,
    });

    res.json({
      verified: true,
      order: updated,
      transactionId: verification.transactionId,
      message: `bKash payment of ৳${evalCheck.payableAmount} completed successfully!`,
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Could not complete post-delivery bKash payment.' });
  }
});

// Safe Gmail One-Click Action Confirmation Page (GET never mutates DB!)
app.get('/api/affiliate/order-action', async (req, res) => {
  const token = typeof req.query.token === 'string' ? req.query.token : '';
  const verified = verifyAffiliateOrderActionToken(token);
  if (!verified) {
    return res.status(400).send(`<!doctype html><html><body style="font-family:system-ui,sans-serif;background:#f8fafc;padding:32px;color:#0f172a;"><div style="max-width:520px;margin:0 auto;background:#fff;border:1px solid #e2e8f0;border-radius:16px;padding:28px;"><h2 style="margin:0 0 8px;color:#b91c1c;">Invalid or Expired Order Link</h2><p style="margin:0;color:#475569;font-size:14px;">This restaurant email action link has expired or could not be verified. Please log in to your Vendor Portal or ask Platform Admin for a fresh link.</p></div></body></html>`);
  }

  try {
    const orderRows = await db.select().from(orders).where(eq(orders.id, verified.orderId)).limit(1);
    if (orderRows.length === 0) {
      return res.status(404).send(`<!doctype html><html><body style="font-family:system-ui,sans-serif;padding:32px;"><h2>Order not found</h2></body></html>`);
    }
    const order = orderRows[0];
    const actionLabels: Record<AffiliateOrderActionKind, { title: string; btn: string; nextStatus: string; color: string }> = {
      accept: {
        title: 'Accept Order & Prepare Restaurant Self-Delivery',
        btn: 'Confirm & Accept Order',
        nextStatus: 'accepted',
        color: '#047857',
      },
      reject: {
        title: 'Reject Customer Order',
        btn: 'Confirm & Reject Order',
        nextStatus: 'rejected',
        color: '#b91c1c',
      },
      on_the_way: {
        title: 'Dispatch Order via Restaurant Rider',
        btn: 'Confirm Out for Self-Delivery',
        nextStatus: 'on_the_way',
        color: '#0f172a',
      },
      delivered: {
        title: 'Complete Delivery & Mark Delivered',
        btn: 'Confirm Delivered',
        nextStatus: 'delivered',
        color: '#047857',
      },
    };
    const meta = actionLabels[verified.action];
    const itemsHtml = (order.itemsSnapshotJson || [])
      .map(
        (item) =>
          `<li style="margin:6px 0;"><strong>${escapeHtmlText(item.name)}</strong> × ${item.quantity} — ৳${item.lineTotal}</li>`
      )
      .join('');

    res.send(`<!doctype html>
<html lang="en">
<head><meta charset="utf-8" /><meta name="viewport" content="width=device-width,initial-scale=1" /><title>${escapeHtmlText(order.orderNumber)} · FOODRON Order Action</title></head>
<body style="margin:0;background:#f8fafc;padding:24px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#0f172a;">
  <div style="max-width:580px;margin:24px auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:16px;overflow:hidden;box-shadow:0 8px 24px rgba(15,23,42,0.06);">
    <div style="background:${meta.color};padding:22px 24px;color:#ffffff;">
      <div style="font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:.08em;opacity:.9;">FOODRON Restaurant Action</div>
      <h1 style="margin:6px 0 0;font-size:20px;font-weight:800;">${escapeHtmlText(meta.title)}</h1>
    </div>
    <div style="padding:24px;">
      <p style="margin:0 0 12px;font-size:14px;color:#334155;">Restaurant: <strong>${escapeHtmlText(order.restaurantName)}</strong> · Order: <strong>#${escapeHtmlText(order.orderNumber)}</strong> · Current Status: <strong>${escapeHtmlText(order.status.toUpperCase())}</strong></p>
      <p style="margin:0 0 14px;font-size:14px;color:#334155;">Customer: <strong>${escapeHtmlText(order.customerName)}</strong> (${escapeHtmlText(order.customerPhone)})${order.customerEmail ? ` · ${escapeHtmlText(order.customerEmail)}` : ''}<br />Address: ${escapeHtmlText(order.deliveryAddress)}, ${escapeHtmlText(order.deliveryArea)}${order.deliveryInstructions ? `<br /><strong>Instructions:</strong> ${escapeHtmlText(order.deliveryInstructions)}` : ''}</p>
      <ul style="padding-left:18px;margin:0 0 16px;font-size:13px;color:#1e293b;">${itemsHtml}</ul>
      <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:12px 14px;margin-bottom:20px;font-size:13px;">
        <div><strong>Order Total:</strong> ৳${order.totalAmount}</div>
        <div><strong>Restaurant Net Payout Base:</strong> ৳${order.restaurantEarnings}</div>
      </div>
      <form method="POST" action="/api/affiliate/order-action" style="margin:0;">
        <input type="hidden" name="token" value="${escapeHtmlText(token)}" />
        ${verified.action === 'reject' ? `<label style="display:block;font-size:12px;font-weight:700;margin-bottom:6px;color:#334155;">Reason for rejection (optional)</label><input type="text" name="reason" placeholder="e.g. Item unavailable or kitchen closed" style="width:100%;box-sizing:border-box;padding:10px 12px;border:1px solid #cbd5e1;border-radius:10px;margin-bottom:14px;font-size:13px;" />` : ''}
        <button type="submit" style="width:100%;padding:14px 18px;border:none;border-radius:12px;background:${meta.color};color:#ffffff;font-size:15px;font-weight:700;cursor:pointer;">${escapeHtmlText(meta.btn)}</button>
      </form>
    </div>
  </div>
</body>
</html>`);
  } catch (error: any) {
    res.status(500).send(`<!doctype html><html><body style="font-family:system-ui,sans-serif;padding:32px;"><h2>Error loading order</h2><p>${escapeHtmlText(error?.message || 'Unexpected error')}</p></body></html>`);
  }
});

// Mutating POST Handler for Restaurant Gmail Order Action Links
app.post(
  '/api/affiliate/order-action',
  express.urlencoded({ extended: false }),
  async (req, res) => {
    const token = String(req.body?.token || req.query?.token || '').trim();
    const verified = verifyAffiliateOrderActionToken(token);
    const wantsJson =
      req.headers.accept?.includes('application/json') ||
      req.headers['content-type']?.includes('application/json');

    if (!verified) {
      if (wantsJson) return res.status(400).json({ error: 'Invalid or expired email action token.' });
      return res.status(400).send(`<!doctype html><html><body style="font-family:system-ui,sans-serif;padding:32px;"><h2>Invalid or expired action link.</h2></body></html>`);
    }

    const actionToStatus: Record<AffiliateOrderActionKind, OrderStatus> = {
      accept: 'accepted',
      reject: 'rejected',
      on_the_way: 'on_the_way',
      delivered: 'delivered',
    };
    const nextStatus = actionToStatus[verified.action];

    try {
      const orderRows = await db.select().from(orders).where(eq(orders.id, verified.orderId)).limit(1);
      if (orderRows.length === 0) {
        if (wantsJson) return res.status(404).json({ error: 'Order not found' });
        return res.status(404).send('Order not found');
      }
      const order = orderRows[0];
      if (order.status === 'cancelled' || (order.status === 'rejected' && nextStatus !== 'rejected')) {
        if (wantsJson) return res.status(409).json({ error: `Order is already ${order.status}.` });
        return res.status(409).send(`Order is already ${order.status}.`);
      }

      const restRows = await db
        .select()
        .from(restaurants)
        .where(eq(restaurants.id, order.restaurantId))
        .limit(1);
      const rest = restRows[0];
      const reasonInput = sanitizeNoteText(req.body?.reason, 240);

      const noteMap: Record<AffiliateOrderActionKind, string> = {
        accept: `${order.restaurantName} accepted order via FOODRON email confirmation link`,
        reject: reasonInput
          ? `${order.restaurantName} rejected order: ${reasonInput}`
          : `${order.restaurantName} rejected order via FOODRON email link`,
        on_the_way: `${order.restaurantName}'s delivery rider is out for delivery`,
        delivered: `${order.restaurantName} completed delivery.`,
      };

      let updatedOrder = order;
      if (order.status !== nextStatus) {
        const updated = await db.transaction(async (tx) => {
          const rows = await tx
            .update(orders)
            .set({
              status: nextStatus,
              cancelReason:
                nextStatus === 'rejected'
                  ? reasonInput || 'Rejected by restaurant'
                  : order.cancelReason,
              paymentStatus:
                nextStatus === 'rejected'
                  ? order.paymentStatus === 'paid'
                    ? 'refunded'
                    : 'failed'
                  : order.paymentStatus,
              updatedAt: new Date(),
            })
            .where(and(eq(orders.id, order.id), eq(orders.status, order.status)))
            .returning();
          if (rows.length === 0) return null;

          await tx.insert(orderStatusHistory).values({
            orderId: order.id,
            status: nextStatus,
            note: noteMap[verified.action],
            actorUid: rest?.ownerUid || `partner_email:${order.restaurantId}`,
          });

          if (nextStatus === 'rejected') {
            await reverseOrderSplitFinancialsTx(
              tx,
              order,
              reasonInput || 'Rejected by restaurant'
            );
          }

          return rows[0];
        });
        if (!updated) {
          if (wantsJson) return res.status(409).json({ error: 'Order status changed concurrently.' });
          return res.status(409).send('Order status changed concurrently. Refresh and retry.');
        }
        updatedOrder = updated;

        if (nextStatus === 'delivered') {
          await settleOrderCommissionIdempotent(order.id);
        }

        await db.insert(notifications).values([
          {
            recipientUid: updatedOrder.customerUid,
            roleTarget: 'customer',
            title:
              nextStatus === 'accepted'
                ? `Order ${updatedOrder.orderNumber} Accepted!`
                : nextStatus === 'rejected'
                ? `Order ${updatedOrder.orderNumber} Rejected`
                : nextStatus === 'delivered'
                ? `Order ${updatedOrder.orderNumber} Delivered!`
                : `${updatedOrder.restaurantName} · ${nextStatus.replace(/_/g, ' ')}`,
            message: noteMap[verified.action],
            type: 'order',
            relatedOrderId: updatedOrder.id,
          },
          {
            recipientUid: 'role-super_admin',
            roleTarget: 'super_admin',
            title: `Restaurant Action · ${updatedOrder.orderNumber}`,
            message: `${updatedOrder.restaurantName} set status to ${nextStatus.replace(/_/g, ' ')} via email.`,
            type: 'order',
            relatedOrderId: updatedOrder.id,
          },
        ]);

        const customerRecipient = await resolveCustomerEmailForOrder(
          updatedOrder.customerEmail,
          updatedOrder.customerUid
        );
        if (customerRecipient) {
          await sendAndLogOrderTrackingEmail({
            origin: getRequestOrigin(req),
            orderId: updatedOrder.id,
            orderNumber: updatedOrder.orderNumber,
            trackingToken: updatedOrder.trackingToken,
            customerName: updatedOrder.customerName,
            customerEmail: customerRecipient,
            restaurantName: updatedOrder.restaurantName,
            deliveryArea: updatedOrder.deliveryArea,
            deliveryAddress: updatedOrder.deliveryAddress,
            subtotal: updatedOrder.subtotal,
            discountAmount: updatedOrder.discountAmount,
            couponCode: updatedOrder.couponCode,
            deliveryFee: updatedOrder.deliveryFee,
            serviceFee: updatedOrder.serviceFee,
            taxAmount: updatedOrder.taxAmount,
            totalAmount: updatedOrder.totalAmount,
            paymentMethod: updatedOrder.paymentMethod,
            paymentStatus: updatedOrder.paymentStatus,
            paymentSplitMode: updatedOrder.paymentSplitMode,
            onlineFoodPaidAmount: updatedOrder.onlineFoodPaidAmount,
            cashDueToRider: updatedOrder.cashDueToRider,
            status: updatedOrder.status,
            statusEvent: nextStatus,
            statusNote: noteMap[verified.action],
            riderName: updatedOrder.riderName,
            etaMinutes: updatedOrder.estimatedMinutes,
            createdAt: updatedOrder.createdAt,
            items: updatedOrder.itemsSnapshotJson,
          }).catch(() => null);
        }

        broadcastOrderEvent('order:updated', {
          orderId: updatedOrder.id,
          orderNumber: updatedOrder.orderNumber,
          restaurantId: updatedOrder.restaurantId,
          restaurantName: updatedOrder.restaurantName,
          restaurantOwnerUid: rest?.ownerUid || null,
          customerUid: updatedOrder.customerUid,
          riderUid: updatedOrder.riderUid,
          riderName: updatedOrder.riderName,
          status: updatedOrder.status,
          deliveryMode: updatedOrder.deliveryMode,
          deliveryArea: updatedOrder.deliveryArea,
          totalAmount: updatedOrder.totalAmount,
        });
      }

      if (wantsJson) {
        return res.json({ ok: true, order: updatedOrder, message: noteMap[verified.action] });
      }

      const origin = getRequestOrigin(req);
      const trackingUrl = `${origin}/?order=${updatedOrder.id}${
        updatedOrder.trackingToken
          ? `&token=${encodeURIComponent(updatedOrder.trackingToken)}`
          : ''
      }`;
      const nextActionButtons: string[] = [];
      if (updatedOrder.status === 'accepted') {
        const dispatchUrl = `${origin}/api/affiliate/order-action?token=${encodeURIComponent(
          createAffiliateOrderActionToken(updatedOrder.id, 'on_the_way')
        )}`;
        nextActionButtons.push(
          `<a href="${escapeHtmlText(dispatchUrl)}" style="display:inline-block;padding:12px 18px;border-radius:10px;background:#2563eb;color:#ffffff;text-decoration:none;font-size:14px;font-weight:700;margin-right:8px;margin-bottom:8px;">Out for Self-Delivery</a>`
        );
      }
      if (updatedOrder.status === 'accepted' || updatedOrder.status === 'on_the_way') {
        const deliverUrl = `${origin}/api/affiliate/order-action?token=${encodeURIComponent(
          createAffiliateOrderActionToken(updatedOrder.id, 'delivered')
        )}`;
        nextActionButtons.push(
          `<a href="${escapeHtmlText(deliverUrl)}" style="display:inline-block;padding:12px 18px;border-radius:10px;background:#047857;color:#ffffff;text-decoration:none;font-size:14px;font-weight:700;margin-right:8px;margin-bottom:8px;">Mark Delivered (Trigger bKash)</a>`
        );
      }
      return res.send(`<!doctype html>
<html lang="en">
<head><meta charset="utf-8" /><meta name="viewport" content="width=device-width,initial-scale=1" /><title>Updated ${escapeHtmlText(updatedOrder.orderNumber)}</title></head>
<body style="margin:0;background:#f8fafc;padding:24px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#0f172a;">
  <div style="max-width:540px;margin:24px auto;background:#ffffff;border:1px solid #d1fae5;border-radius:16px;padding:28px;box-shadow:0 8px 24px rgba(15,23,42,0.06);">
    <div style="font-size:12px;font-weight:800;color:#047857;text-transform:uppercase;letter-spacing:.08em;">Updated Successfully</div>
    <h1 style="margin:8px 0 10px;font-size:22px;color:#0f172a;">Order ${escapeHtmlText(updatedOrder.orderNumber)} is now ${escapeHtmlText(updatedOrder.status.replace(/_/g, ' ').toUpperCase())}</h1>
    <p style="margin:0 0 18px;font-size:14px;color:#475569;line-height:1.6;">${escapeHtmlText(noteMap[verified.action])}</p>
    <div>
      ${nextActionButtons.join('')}
      <a href="${escapeHtmlText(trackingUrl)}" style="display:inline-block;padding:12px 18px;border-radius:10px;background:#e21b70;color:#ffffff;text-decoration:none;font-size:14px;font-weight:700;margin-bottom:8px;">View Live Order Status</a>
    </div>
  </div>
</body>
</html>`);
    } catch (error: any) {
      if (wantsJson) return res.status(500).json({ error: error.message });
      return res.status(500).send(`Error updating order: ${escapeHtmlText(error?.message || 'Unknown error')}`);
    }
  }
);

// Server-side Payment Verification (idempotent + ownership-checked)
app.post('/api/payments/verify', requireAuth, async (req: AuthRequest, res) => {
  const schema = z.object({
    orderId: z.number().int().positive(),
    transactionId: z.string().trim().min(3).max(120),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid verification payload' });

  try {
    const orderRows = await db
      .select()
      .from(orders)
      .where(eq(orders.id, parsed.data.orderId))
      .limit(1);
    if (orderRows.length === 0) return res.status(404).json({ error: 'Order not found' });
    const order = orderRows[0];

    const isAdmin = req.user!.role === 'super_admin' || req.user!.role === 'admin';
    const isOrderOwner = Boolean(
      req.user!.uid === order.customerUid ||
        (req.user!.email && doesEmailMatchOrder(order.customerEmail, req.user!.email))
    );
    if (!isAdmin && !isOrderOwner) {
      return res.status(403).json({ error: 'Forbidden: Only the order owner or an Admin can verify this payment.' });
    }
    if (order.status === 'cancelled' || order.paymentStatus === 'refunded') {
      return res.status(409).json({ error: 'Cannot verify payment for a cancelled or refunded order.' });
    }
    if (normalizeGatewayCode(order.paymentMethod) === 'cod' && !isAdmin) {
      return res.status(400).json({
        error: 'Cash on Delivery orders cannot be verified via an online transaction.',
      });
    }

    if (order.paymentStatus === 'paid') {
      return res.json({ verified: true, order, message: 'Payment already verified' });
    }

    const gatewayRows = await ensureDefaultPaymentGateways();
    const matchedGateway = gatewayRows.find(
      (g) => normalizeGatewayCode(g.code) === normalizeGatewayCode(order.paymentMethod)
    );
    const verifyExpectedAmount =
      order.paymentSplitMode === 'online_food_cash_delivery' && (order.onlineFoodPaidAmount || 0) > 0
        ? order.onlineFoodPaidAmount
        : order.totalAmount;
    const verification = verifyPaymentServerSide(
      order.paymentMethod as PaymentMethod,
      parsed.data.transactionId,
      verifyExpectedAmount,
      matchedGateway
    );

    if (!verification.verified) {
      return res.status(400).json({ error: verification.message });
    }

    const updated = await db
      .update(orders)
      .set({
        paymentStatus: 'paid',
        paymentTxId: verification.transactionId,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(orders.id, order.id),
          ne(orders.status, 'cancelled'),
          ne(orders.paymentStatus, 'refunded')
        )
      )
      .returning();
    if (updated.length === 0) {
      return res.status(409).json({ error: 'Order payment state changed concurrently.' });
    }

    const foodPayKey = `food_pay:${order.orderNumber}`;
    const existingFoodTx = await db
      .select()
      .from(paymentTransactions)
      .where(eq(paymentTransactions.idempotencyKey, foodPayKey))
      .limit(1);
    if (existingFoodTx.length > 0) {
      await db
        .update(paymentTransactions)
        .set({
          status: 'succeeded',
          gatewayTxId: verification.transactionId,
          note: verification.message,
          updatedAt: new Date(),
        })
        .where(eq(paymentTransactions.idempotencyKey, foodPayKey));
    } else {
      await db
        .insert(paymentTransactions)
        .values({
          orderId: order.id,
          orderNumber: order.orderNumber,
          txKind: 'food_payment',
          idempotencyKey: foodPayKey,
          payerRole: 'customer',
          recipientRole: 'platform_restaurant',
          paymentMethod: order.paymentMethod,
          amount: verifyExpectedAmount,
          status: 'succeeded',
          gatewayTxId: verification.transactionId,
          note: verification.message,
        })
        .onConflictDoNothing({ target: paymentTransactions.idempotencyKey });
    }

    await db.insert(orderStatusHistory).values({
      orderId: order.id,
      status: order.status,
      note: verification.message,
      actorUid: req.user!.uid,
    });

    const restRowsForBroadcast = await db
      .select({ ownerUid: restaurants.ownerUid })
      .from(restaurants)
      .where(eq(restaurants.id, updated[0].restaurantId))
      .limit(1);

    const verifyRecipientEmail = await resolveCustomerEmailForOrder(
      updated[0].customerEmail,
      updated[0].customerUid
    );
    if (verifyRecipientEmail) {
      await sendAndLogOrderTrackingEmail({
        origin: getRequestOrigin(req),
        orderId: updated[0].id,
        orderNumber: updated[0].orderNumber,
        trackingToken: updated[0].trackingToken,
        customerName: updated[0].customerName,
        customerEmail: verifyRecipientEmail,
        restaurantName: updated[0].restaurantName,
        deliveryArea: updated[0].deliveryArea,
        deliveryAddress: updated[0].deliveryAddress,
        subtotal: updated[0].subtotal,
        discountAmount: updated[0].discountAmount,
        couponCode: updated[0].couponCode,
        deliveryFee: updated[0].deliveryFee,
        serviceFee: updated[0].serviceFee,
        taxAmount: updated[0].taxAmount,
        totalAmount: updated[0].totalAmount,
        paymentMethod: updated[0].paymentMethod,
        paymentStatus: updated[0].paymentStatus,
        status: updated[0].status,
        statusEvent: 'payment_verified',
        statusNote: verification.message,
        riderName: updated[0].riderName,
        etaMinutes: updated[0].estimatedMinutes,
        createdAt: updated[0].createdAt,
        paymentSplitMode: updated[0].paymentSplitMode,
        onlineFoodPaidAmount: updated[0].onlineFoodPaidAmount,
        cashDueToRider: updated[0].cashDueToRider,
        items: updated[0].itemsSnapshotJson,
      });
    }

    broadcastOrderEvent('order:updated', {
      orderId: updated[0].id,
      orderNumber: updated[0].orderNumber,
      restaurantId: updated[0].restaurantId,
      restaurantName: updated[0].restaurantName,
      restaurantOwnerUid: restRowsForBroadcast[0]?.ownerUid || null,
      customerUid: updated[0].customerUid,
      riderUid: updated[0].riderUid,
      riderName: updated[0].riderName,
      status: updated[0].status,
      deliveryMode: updated[0].deliveryMode,
      deliveryArea: updated[0].deliveryArea,
      totalAmount: updated[0].totalAmount,
    });

    res.json({ verified: true, order: updated[0], message: verification.message });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Payment verification failed' });
  }
});

// Extensible Payment Gateway Webhook Callback (bKash, Nagad, SSLCommerz, Rocket, Upay, Stripe, Custom)
app.post('/api/payments/webhook/:code', optionalAuth, async (req: AuthRequest, res) => {
  const code = normalizeGatewayCode(String(req.params.code || ''));
  if (!code) return res.status(400).json({ error: 'Invalid gateway code' });

  try {
    const gwRows = await db
      .select()
      .from(paymentGateways)
      .where(eq(paymentGateways.code, code))
      .limit(1);
    const gateway = gwRows[0];
    if (!gateway) return res.status(404).json({ error: `Payment gateway "${code}" not registered` });

    const expectedSecret = String(
      gateway.webhookSecret || process.env.PAYMENT_WEBHOOK_SECRET || ''
    ).trim();
    const isAdminCaller = req.user?.role === 'super_admin' || req.user?.role === 'admin';
    if (expectedSecret) {
      const providedSecret = String(
        req.header('x-webhook-secret') || req.body?.webhookSecret || ''
      ).trim();
      if (!providedSecret || !timingSafeSecretEquals(expectedSecret, providedSecret)) {
        return res.status(401).json({ error: 'Invalid payment webhook secret' });
      }
    } else if (gateway.mode === 'live') {
      return res.status(503).json({
        error: `Webhook secret is not configured for live gateway "${code}".`,
      });
    } else if (!isAdminCaller) {
      return res.status(401).json({
        error: 'Webhook secret or Admin authorization is required for payment webhook callbacks.',
      });
    }

    const orderNumber = typeof req.body?.orderNumber === 'string' ? req.body.orderNumber.trim() : '';
    const txId = typeof req.body?.transactionId === 'string' ? req.body.transactionId.trim().slice(0, 120) : '';
    const statusRaw = typeof req.body?.status === 'string' ? req.body.status.trim().toLowerCase() : 'paid';
    if (statusRaw !== 'paid' && statusRaw !== 'failed') {
      return res.status(400).json({ error: 'Webhook status must be "paid" or "failed".' });
    }
    const nextPaymentStatus = statusRaw === 'failed' ? 'failed' : 'paid';

    if (!orderNumber && !txId) {
      return res.status(400).json({ error: 'orderNumber or transactionId is required' });
    }

    const matchingOrders = orderNumber
      ? await db.select().from(orders).where(eq(orders.orderNumber, orderNumber)).limit(1)
      : await db.select().from(orders).where(eq(orders.paymentTxId, txId)).limit(1);

    if (matchingOrders.length === 0) {
      return res.status(404).json({ error: 'Matching order not found' });
    }
    const targetOrder = matchingOrders[0];
    if (targetOrder.status === 'cancelled' || targetOrder.paymentStatus === 'refunded') {
      return res.status(409).json({
        error: 'Cannot modify payment state of a cancelled or refunded order.',
      });
    }
    if (
      targetOrder.paymentMethod !== 'cod' &&
      normalizeGatewayCode(targetOrder.paymentMethod) !== code
    ) {
      return res.status(400).json({
        error: `Order payment method (${targetOrder.paymentMethod}) does not match webhook gateway "${code}".`,
      });
    }

    const updated = await db
      .update(orders)
      .set({
        paymentStatus: nextPaymentStatus,
        paymentTxId: txId || targetOrder.paymentTxId,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(orders.id, targetOrder.id),
          ne(orders.status, 'cancelled'),
          ne(orders.paymentStatus, 'refunded')
        )
      )
      .returning();
    if (updated.length === 0) {
      return res.status(409).json({ error: 'Order state changed concurrently.' });
    }

    const webhookFoodKey = `food_pay:${targetOrder.orderNumber}`;
    const existingWebhookTx = await db
      .select()
      .from(paymentTransactions)
      .where(eq(paymentTransactions.idempotencyKey, webhookFoodKey))
      .limit(1);
    const webhookTxStatus = nextPaymentStatus === 'paid' ? 'succeeded' : 'failed';
    if (existingWebhookTx.length > 0) {
      await db
        .update(paymentTransactions)
        .set({
          status: webhookTxStatus,
          gatewayTxId: txId || targetOrder.paymentTxId || '',
          note: `Webhook (${gateway.name}) marked food payment as ${nextPaymentStatus}`,
          updatedAt: new Date(),
        })
        .where(eq(paymentTransactions.idempotencyKey, webhookFoodKey));
    } else {
      await db
        .insert(paymentTransactions)
        .values({
          orderId: targetOrder.id,
          orderNumber: targetOrder.orderNumber,
          txKind: 'food_payment',
          idempotencyKey: webhookFoodKey,
          payerRole: 'customer',
          recipientRole: 'platform_restaurant',
          paymentMethod: targetOrder.paymentMethod,
          amount:
            targetOrder.paymentSplitMode === 'online_food_cash_delivery'
              ? targetOrder.onlineFoodPaidAmount || 0
              : targetOrder.totalAmount,
          status: webhookTxStatus,
          gatewayTxId: txId || targetOrder.paymentTxId || '',
          note: `Webhook (${gateway.name}) marked food payment as ${nextPaymentStatus}`,
        })
        .onConflictDoNothing({ target: paymentTransactions.idempotencyKey });
    }

    await db.insert(orderStatusHistory).values({
      orderId: targetOrder.id,
      status: targetOrder.status,
      note: `Webhook (${gateway.name}) marked payment as ${nextPaymentStatus}`,
      actorUid: `webhook:${code}`,
    });

    const restOwnerRows = await db
      .select({ ownerUid: restaurants.ownerUid, email: restaurants.email })
      .from(restaurants)
      .where(eq(restaurants.id, updated[0].restaurantId))
      .limit(1);

    const webhookRecipient = await resolveCustomerEmailForOrder(
      updated[0].customerEmail,
      updated[0].customerUid
    );
    if (webhookRecipient && nextPaymentStatus === 'paid') {
      await sendAndLogOrderTrackingEmail({
        origin: getRequestOrigin(req),
        orderId: updated[0].id,
        orderNumber: updated[0].orderNumber,
        trackingToken: updated[0].trackingToken,
        customerName: updated[0].customerName,
        customerEmail: webhookRecipient,
        restaurantName: updated[0].restaurantName,
        deliveryArea: updated[0].deliveryArea,
        deliveryAddress: updated[0].deliveryAddress,
        subtotal: updated[0].subtotal,
        discountAmount: updated[0].discountAmount,
        couponCode: updated[0].couponCode,
        deliveryFee: updated[0].deliveryFee,
        serviceFee: updated[0].serviceFee,
        taxAmount: updated[0].taxAmount,
        totalAmount: updated[0].totalAmount,
        paymentMethod: updated[0].paymentMethod,
        paymentStatus: updated[0].paymentStatus,
        status: 'payment_verified',
        statusEvent: 'payment_verified',
        statusNote: `${gateway.name} confirmed payment`,
        riderName: updated[0].riderName,
        etaMinutes: updated[0].estimatedMinutes,
        createdAt: updated[0].createdAt,
        paymentSplitMode: updated[0].paymentSplitMode,
        onlineFoodPaidAmount: updated[0].onlineFoodPaidAmount,
        cashDueToRider: updated[0].cashDueToRider,
        items: updated[0].itemsSnapshotJson,
      });
    }

    await sendMerchantOrderAlertEmail({
      origin: getRequestOrigin(req),
      orderId: updated[0].id,
      orderNumber: updated[0].orderNumber,
      trackingToken: updated[0].trackingToken,
      eventKind: 'status_update',
      restaurantName: updated[0].restaurantName,
      restaurantEmail: restOwnerRows[0]?.email || null,
      customerName: updated[0].customerName,
      customerPhone: updated[0].customerPhone,
      deliveryArea: updated[0].deliveryArea,
      deliveryAddress: updated[0].deliveryAddress,
      totalAmount: updated[0].totalAmount,
      paymentMethod: updated[0].paymentMethod,
      paymentStatus: updated[0].paymentStatus,
      status: updated[0].status,
      statusNote: `Webhook (${gateway.name}): ${nextPaymentStatus}`,
      riderName: updated[0].riderName,
      items: updated[0].itemsSnapshotJson,
    }).catch(() => []);

    broadcastOrderEvent('order:updated', {
      orderId: updated[0].id,
      orderNumber: updated[0].orderNumber,
      restaurantId: updated[0].restaurantId,
      restaurantName: updated[0].restaurantName,
      restaurantOwnerUid: restOwnerRows[0]?.ownerUid || null,
      customerUid: updated[0].customerUid,
      riderUid: updated[0].riderUid,
      riderName: updated[0].riderName,
      status: updated[0].status,
      deliveryMode: updated[0].deliveryMode,
      deliveryArea: updated[0].deliveryArea,
      totalAmount: updated[0].totalAmount,
    });

    res.json({ ok: true, order: updated[0] });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Webhook processing failed' });
  }
});

// Verified Customer Review
app.post('/api/reviews', requireAuth, async (req: AuthRequest, res) => {
  const schema = z.object({
    restaurantId: z.number().int().positive(),
    orderId: z.number().int().positive().optional(),
    rating: z.number().int().min(1).max(5),
    foodRating: z.number().int().min(1).max(5),
    comment: z.string().trim().min(2).max(500),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Please write a short review and rating' });

  try {
    if (parsed.data.orderId) {
      const orderRows = await db
        .select()
        .from(orders)
        .where(eq(orders.id, parsed.data.orderId))
        .limit(1);
      if (orderRows.length === 0) {
        return res.status(404).json({ error: 'Reviewed order not found.' });
      }
      const ord = orderRows[0];
      if (ord.customerUid !== req.user!.uid) {
        return res.status(403).json({ error: 'You can only review your own delivered orders.' });
      }
      if (ord.restaurantId !== parsed.data.restaurantId) {
        return res.status(400).json({ error: 'Order does not match the selected restaurant.' });
      }
      if (ord.status !== 'delivered') {
        return res.status(400).json({ error: 'You can review an order only after delivery.' });
      }
      const existingReview = await db
        .select({ id: reviews.id })
        .from(reviews)
        .where(eq(reviews.orderId, parsed.data.orderId))
        .limit(1);
      if (existingReview.length > 0) {
        return res.status(409).json({ error: 'A review has already been submitted for this order.' });
      }
    }

    const inserted = await db
      .insert(reviews)
      .values({
        restaurantId: parsed.data.restaurantId,
        orderId: parsed.data.orderId ?? null,
        customerUid: req.user!.uid,
        customerName: req.user!.fullName,
        rating: parsed.data.rating,
        foodRating: parsed.data.foodRating,
        comment: parsed.data.comment,
      })
      .returning();

    const allReviews = await db
      .select()
      .from(reviews)
      .where(eq(reviews.restaurantId, parsed.data.restaurantId));
    const avg =
      allReviews.reduce((s, r) => s + r.rating, 0) / Math.max(1, allReviews.length);

    const updatedRestRows = await db
      .update(restaurants)
      .set({
        rating: avg.toFixed(1),
        reviewCount: sql`${restaurants.reviewCount} + 1`,
      })
      .where(eq(restaurants.id, parsed.data.restaurantId))
      .returning({ ownerUid: restaurants.ownerUid, name: restaurants.name });

    if (updatedRestRows[0]?.ownerUid) {
      const reviewNotif = buildReviewNotificationForOwner({
        restaurantName: updatedRestRows[0].name,
        customerName: req.user!.fullName,
        rating: parsed.data.rating,
        comment: parsed.data.comment,
      });
      await db.insert(notifications).values({
        recipientUid: updatedRestRows[0].ownerUid,
        roleTarget: 'restaurant_owner',
        title: reviewNotif.title,
        message: reviewNotif.message,
        type: 'system',
        relatedOrderId: parsed.data.orderId ?? null,
      });
      broadcastNotificationEvent({
        recipientUid: updatedRestRows[0].ownerUid,
        roleTarget: 'restaurant_owner',
        title: reviewNotif.title,
        message: reviewNotif.message,
        type: 'system',
        relatedOrderId: parsed.data.orderId ?? null,
      });
    }

    res.status(201).json({ review: inserted[0] });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// ---------- Multi-Vendor Restaurant Onboarding & Vendor Dashboard ----------

app.post('/api/restaurants/register', requireAuth, async (req: AuthRequest, res) => {
  const schema = z.object({
    ownerName: z.string().trim().min(2),
    name: z.string().trim().min(2),
    nameBn: z.string().trim().optional().default(''),
    cuisine: z.string().trim().min(2),
    area: z.string().trim().min(2),
    address: z.string().trim().min(5),
    lat: z.number(),
    lng: z.number(),
    phone: z.string().trim().min(6),
    email: z.string().trim().email(),
    description: z.string().trim().optional().default(''),
    tradeLicense: z.string().trim().min(3),
    nidNumber: z.string().trim().min(5),
    payoutMethod: z.string().trim().min(2).max(40),
    payoutAccount: z.string().trim().min(5),
    logoUrl: z.string().optional().default(''),
    coverUrl: z.string().optional().default(''),
    deliveryFee: z.number().int().min(0).max(300).default(49),
    minOrder: z.number().int().min(50).max(5000).default(150),
    deliveryMode: z.enum(['platform', 'restaurant', 'third_party']).default('platform'),
    storeType: z.enum(['restaurant', 'shop']).optional().default('restaurant'),
  });

  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    const fieldName = firstIssue?.path?.join('.') || 'onboarding fields';
    return res.status(400).json({
      error: `Please complete ${fieldName}: ${firstIssue?.message || 'Please check required partner onboarding fields.'}`,
    });
  }

  const phoneCheck = validateBangladeshPhone(parsed.data.phone);
  if (phoneCheck.valid === false) {
    return res.status(400).json({ error: phoneCheck.reason });
  }
  const tradeCheck = validateBangladeshTradeLicense(parsed.data.tradeLicense, { required: true });
  if (tradeCheck.valid === false) {
    return res.status(400).json({ error: tradeCheck.reason });
  }
  const nidCheck = validateBangladeshNid(parsed.data.nidNumber, { required: true });
  if (nidCheck.valid === false) {
    return res.status(400).json({ error: nidCheck.reason });
  }
  const normalizedPayoutMethod = parsed.data.payoutMethod.trim().toLowerCase();
  if (['bkash', 'nagad', 'rocket', 'upay'].includes(normalizedPayoutMethod)) {
    const payoutPhoneCheck = validateBangladeshPhone(parsed.data.payoutAccount);
    if (payoutPhoneCheck.valid === false) {
      return res.status(400).json({
        error: `Invalid ${parsed.data.payoutMethod} account number: ${payoutPhoneCheck.reason}`,
      });
    }
  }

  try {
    const isOwnerAdmin = req.user!.role === 'admin' || req.user!.role === 'super_admin';
    const existingOwned = await db
      .select({ id: restaurants.id })
      .from(restaurants)
      .where(eq(restaurants.ownerUid, req.user!.uid))
      .limit(1);

    const limitCheck = canOwnerOpenNewRestaurant(existingOwned.length, req.user!.role);
    if (!limitCheck.allowed) {
      return res.status(400).json({ error: limitCheck.error });
    }

    const slugBase = parsed.data.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');
    const slug = `${slugBase}-${Date.now().toString(36).slice(-4)}`;

    const inserted = await db
      .insert(restaurants)
      .values({
        ownerUid: req.user!.uid,
        name: parsed.data.name,
        nameBn: parsed.data.nameBn || parsed.data.name,
        slug,
        storeType: parsed.data.storeType,
        description:
          parsed.data.description && parsed.data.description.length >= 5
            ? parsed.data.description
            : `${parsed.data.name} — Verified ${
                parsed.data.storeType === 'shop' ? 'shop' : 'kitchen'
              } in ${parsed.data.area}, Bangladesh.`,
        cuisine: parsed.data.cuisine,
        area: parsed.data.area,
        address: parsed.data.address,
        lat: parsed.data.lat,
        lng: parsed.data.lng,
        phone: phoneCheck.normalized,
        email: parsed.data.email,
        logoUrl: parsed.data.logoUrl?.trim() || '',
        coverUrl:
          parsed.data.coverUrl?.trim() ||
          (parsed.data.storeType === 'shop' ? IMG_SHOP_BANNER : IMG_BANGLA),
        tradeLicense: tradeCheck.normalized,
        nidNumber: nidCheck.normalized,
        payoutMethod: parsed.data.payoutMethod,
        payoutAccount: parsed.data.payoutAccount,
        deliveryFee: parsed.data.deliveryFee,
        minOrder: parsed.data.minOrder,
        deliveryMode: parsed.data.deliveryMode,
        isNew: true,
        status: isOwnerAdmin ? 'approved' : 'pending',
      })
      .returning();

    if (req.user!.role === 'customer') {
      await db
        .update(users)
        .set({ role: 'restaurant_owner', fullName: parsed.data.ownerName })
        .where(eq(users.uid, req.user!.uid));
    }

    const isShopReg = parsed.data.storeType === 'shop';
    await db.insert(notifications).values({
      recipientUid: 'demo-admin-uid',
      roleTarget: 'super_admin',
      title: isOwnerAdmin
        ? isShopReg
          ? 'Owner Shop Launched'
          : 'Owner Store Launched'
        : isShopReg
        ? 'New Shop Application'
        : 'New Restaurant Application',
      message: isOwnerAdmin
        ? `${parsed.data.name} (${parsed.data.area}) launched directly by Platform Owner.`
        : `${parsed.data.name} (${parsed.data.area}) submitted documents for approval.`,
      type: 'approval',
    });

    res.status(201).json({ restaurant: inserted[0] });
  } catch (error: any) {
    console.error('Restaurant registration error:', error);
    res.status(500).json({ error: error.message || 'Failed to register restaurant' });
  }
});

app.post(
  '/api/vendor/branches',
  requireAuth,
  requireRole(['restaurant_owner', 'admin', 'super_admin']),
  async (req: AuthRequest, res) => {
    const schema = z.object({
      primaryRestaurantId: z.number().int().positive().optional(),
      branchName: z.string().trim().min(2).max(60),
      branchNameBn: z.string().trim().max(60).optional().default(''),
      area: z.string().trim().min(2).max(80),
      address: z.string().trim().min(5).max(200),
      lat: z.number().min(-90).max(90),
      lng: z.number().min(-180).max(180),
      phone: z.string().trim().min(6).max(30),
      deliveryFee: z.number().int().min(0).max(300).default(49),
      minOrder: z.number().int().min(50).max(5000).default(150),
      deliveryMode: z.enum(['platform', 'restaurant', 'third_party']).default('platform'),
      copyMenu: z.boolean().default(true),
    });

    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Please complete all branch fields.' });
    }
    const branchPhoneCheck = validateBangladeshPhone(parsed.data.phone);
    if (branchPhoneCheck.valid === false) {
      return res.status(400).json({ error: branchPhoneCheck.reason });
    }

    try {
      const isSuperAdmin = req.user!.role === 'admin' || req.user!.role === 'super_admin';
      const primaryRows =
        isSuperAdmin && parsed.data.primaryRestaurantId
          ? await db
              .select()
              .from(restaurants)
              .where(eq(restaurants.id, parsed.data.primaryRestaurantId))
              .limit(1)
          : parsed.data.primaryRestaurantId
          ? await db
              .select()
              .from(restaurants)
              .where(
                and(
                  eq(restaurants.id, parsed.data.primaryRestaurantId),
                  eq(restaurants.ownerUid, req.user!.uid)
                )
              )
              .limit(1)
          : await db
              .select()
              .from(restaurants)
              .where(eq(restaurants.ownerUid, req.user!.uid))
              .orderBy(asc(restaurants.id))
              .limit(1);

      const primary = primaryRows[0];
      if (!primary) {
        return res.status(404).json({
          error: 'Please open your primary restaurant first before adding a branch.',
        });
      }

      const branchNames = buildBranchRestaurantNames(
        primary.name,
        primary.nameBn,
        parsed.data.branchName,
        parsed.data.branchNameBn
      );

      const slugBase = branchNames.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '');
      const slug = `${slugBase}-${Date.now().toString(36).slice(-4)}`;

      const branchStatus =
        primary.status === 'approved' || isSuperAdmin ? 'approved' : 'pending';

      const inserted = await db
        .insert(restaurants)
        .values({
          ownerUid: primary.ownerUid,
          name: branchNames.name,
          nameBn: branchNames.nameBn,
          slug,
          storeType: primary.storeType,
          description: primary.description,
          cuisine: primary.cuisine,
          area: parsed.data.area,
          address: parsed.data.address,
          lat: parsed.data.lat,
          lng: parsed.data.lng,
          phone: branchPhoneCheck.normalized,
          email: primary.email,
          logoUrl: primary.logoUrl || '',
          coverUrl:
            primary.coverUrl ||
            (primary.storeType === 'shop' ? IMG_SHOP_BANNER : IMG_BANGLA),
          tradeLicense: primary.tradeLicense || '',
          nidNumber: primary.nidNumber || '',
          payoutMethod: primary.payoutMethod,
          payoutAccount: primary.payoutAccount,
          deliveryFee: parsed.data.deliveryFee,
          minOrder: parsed.data.minOrder,
          deliveryMode: parsed.data.deliveryMode,
          commissionRate: primary.commissionRate,
          isNew: true,
          status: branchStatus,
        })
        .returning();

      const createdBranch = inserted[0];
      let copiedItemsCount = 0;

      if (parsed.data.copyMenu) {
        const sourceItems = await db
          .select()
          .from(foodItems)
          .where(eq(foodItems.restaurantId, primary.id));

        if (sourceItems.length > 0) {
          await db.insert(foodItems).values(
            sourceItems.map((it) => ({
              restaurantId: createdBranch.id,
              category: it.category,
              name: it.name,
              nameBn: it.nameBn,
              description: it.description,
              imageUrl: it.imageUrl,
              price: it.price,
              discountPrice: it.discountPrice,
              variationsJson: it.variationsJson,
              addonsJson: it.addonsJson,
              inStock: it.inStock,
              isAvailable: it.isAvailable,
              isPopular: it.isPopular,
              isVisibleOnStorefront: it.isVisibleOnStorefront,
            }))
          );
          copiedItemsCount = sourceItems.length;
        }
      }

      await db.insert(auditLogs).values({
        actorUid: req.user!.uid,
        action: 'vendor_added_branch',
        targetType: 'restaurant',
        targetId: String(createdBranch.id),
        details: `Added branch "${createdBranch.name}" (${createdBranch.area}) under primary restaurant #${primary.id} (${copiedItemsCount} menu items copied)`,
      });

      await db.insert(notifications).values({
        recipientUid: 'demo-admin-uid',
        roleTarget: 'super_admin',
        title: primary.storeType === 'shop' ? 'New Shop Branch Added' : 'New Restaurant Branch Added',
        message: `${createdBranch.name} (${createdBranch.area}) was added as a branch.`,
        type: 'system',
      });

      res.status(201).json({ branch: createdBranch, copiedItemsCount });
    } catch (error: any) {
      console.error('Add branch error:', error);
      res.status(500).json({ error: error.message || 'Failed to add restaurant branch' });
    }
  }
);

app.get(
  '/api/vendor/workspace',
  requireAuth,
  requireRole(['restaurant_owner', 'admin', 'super_admin']),
  async (req: AuthRequest, res) => {
    try {
      const isSuperAdmin = req.user!.role === 'super_admin' || req.user!.role === 'admin';
      const requestedRaw = Number(req.query.restaurantId);
      const requestedRestaurantId =
        Number.isInteger(requestedRaw) && (requestedRaw > 0 || requestedRaw === -1) ? requestedRaw : null;
      const data = await getVendorWorkspace(req.user!.uid, isSuperAdmin, requestedRestaurantId);
      res.json(data);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  }
);

app.post(
  '/api/vendor/menu',
  requireAuth,
  requireRole(['restaurant_owner', 'admin', 'super_admin']),
  async (req: AuthRequest, res) => {
    const schema = z.object({
      restaurantId: z.number().int().positive(),
      category: z.string().min(2),
      name: z.string().min(2),
      nameBn: z.string().min(2),
      description: z.string().max(4000).default(''),
      imageUrl: z.string().max(900000).default(IMG_BANGLA),
      price: z.number().int().positive(),
      discountPrice: z.number().int().positive().nullable().optional(),
      inStock: z.boolean().optional(),
      stockUnit: z.string().trim().max(24).optional(),
      unitMeasure: z.number().positive().max(100000).nullable().optional(),
      stockQuantity: z.number().min(0).max(1000000).nullable().optional(),
      isPopular: z.boolean().default(false),
      variationsJson: z
        .array(z.object({ name: z.string(), priceDelta: z.number() }))
        .optional(),
      addonsJson: z
        .array(z.object({ name: z.string(), price: z.number() }))
        .optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid food item details' });

    try {
      const restRows = await db
        .select()
        .from(restaurants)
        .where(eq(restaurants.id, parsed.data.restaurantId))
        .limit(1);
      if (restRows.length === 0) return res.status(404).json({ error: 'Restaurant not found' });
      const isAdmin = req.user!.role === 'super_admin' || req.user!.role === 'admin';
      if (!isAdmin && restRows[0].ownerUid !== req.user!.uid) {
        return res.status(403).json({ error: 'Forbidden: Not owner of this restaurant' });
      }

      const variationsJson = normalizeVariationsList(parsed.data.variationsJson, true);
      const addonsJson = normalizeAddonsList(parsed.data.addonsJson);
      const inferredPack = inferProductPackMeta(
        parsed.data.name,
        parsed.data.stockUnit,
        parsed.data.unitMeasure
      );
      const cleanQty = sanitizePositiveDecimal(parsed.data.stockQuantity, true);
      const nextInStock =
        cleanQty !== null ? (cleanQty > 0 ? parsed.data.inStock ?? true : false) : parsed.data.inStock ?? true;

      const inserted = await db
        .insert(foodItems)
        .values({
          restaurantId: parsed.data.restaurantId,
          category: parsed.data.category,
          name: parsed.data.name,
          nameBn: parsed.data.nameBn,
          description: parsed.data.description,
          imageUrl: parsed.data.imageUrl || restRows[0].coverUrl,
          price: parsed.data.price,
          discountPrice: parsed.data.discountPrice ?? null,
          variationsJson,
          addonsJson,
          inStock: nextInStock,
          stockUnit: inferredPack.stockUnit,
          unitMeasure: inferredPack.unitMeasure,
          stockQuantity: cleanQty,
          isPopular: parsed.data.isPopular,
        })
        .returning();

      res.status(201).json({ item: inserted[0] });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  }
);

app.patch(
  '/api/vendor/menu/:id',
  requireAuth,
  requireRole(['restaurant_owner', 'admin', 'super_admin']),
  async (req: AuthRequest, res) => {
    const itemId = Number(req.params.id);
    if (!Number.isInteger(itemId)) return res.status(400).json({ error: 'Invalid item ID' });

    const schema = z.object({
      category: z.string().trim().min(1).max(60).optional(),
      name: z.string().trim().min(1).max(120).optional(),
      nameBn: z.string().trim().min(1).max(120).optional(),
      description: z.string().max(4000, 'Description must be 4000 characters or fewer.').optional(),
      imageUrl: z.string().max(900000, 'Image URL or uploaded image data is too large.').optional(),
      inStock: z.boolean().optional(),
      stockUnit: z.string().trim().max(24).optional(),
      unitMeasure: z.number().positive().max(100000).nullable().optional(),
      stockQuantity: z.number().min(0).max(1000000).nullable().optional(),
      isAvailable: z.boolean().optional(),
      isPopular: z.boolean().optional(),
      isVisibleOnStorefront: z.boolean().optional(),
      price: z.number().int().positive().max(100000).optional(),
      discountPrice: z.number().int().positive().max(100000).nullable().optional(),
      variationsJson: z
        .array(z.object({ name: z.string(), priceDelta: z.number() }))
        .optional(),
      addonsJson: z
        .array(z.object({ name: z.string(), price: z.number() }))
        .optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      const fieldPrefix = issue?.path?.length ? `${issue.path.join('.')}: ` : '';
      return res.status(400).json({
        error: `${fieldPrefix}${issue?.message || 'Invalid menu item update'}`,
      });
    }

    try {
      const itemRows = await db.select().from(foodItems).where(eq(foodItems.id, itemId)).limit(1);
      if (itemRows.length === 0) return res.status(404).json({ error: 'Food item not found' });

      const restRows = await db
        .select()
        .from(restaurants)
        .where(eq(restaurants.id, itemRows[0].restaurantId))
        .limit(1);
      const isAdmin = req.user!.role === 'super_admin' || req.user!.role === 'admin';
      if (!isAdmin && restRows[0]?.ownerUid !== req.user!.uid) {
        return res.status(403).json({ error: 'Forbidden' });
      }

      const d = parsed.data;
      const nextVariations =
        d.variationsJson !== undefined
          ? normalizeVariationsList(d.variationsJson, true)
          : itemRows[0].variationsJson;
      const nextAddons =
        d.addonsJson !== undefined
          ? normalizeAddonsList(d.addonsJson)
          : itemRows[0].addonsJson;
      const nextStockUnit =
        d.stockUnit !== undefined ? normalizeProductStockUnit(d.stockUnit) : itemRows[0].stockUnit;
      const nextUnitMeasure =
        d.unitMeasure === undefined
          ? itemRows[0].unitMeasure
          : sanitizePositiveDecimal(d.unitMeasure, false);
      const nextStockQuantity =
        d.stockQuantity === undefined
          ? itemRows[0].stockQuantity
          : d.stockQuantity === null
          ? null
          : sanitizePositiveDecimal(d.stockQuantity, true);
      let nextInStock = d.inStock ?? itemRows[0].inStock;
      if (d.stockQuantity !== undefined && d.stockQuantity !== null) {
        if (nextStockQuantity === 0) {
          nextInStock = false;
        } else if (nextStockQuantity !== null && nextStockQuantity > 0 && d.inStock === undefined) {
          nextInStock = true;
        }
      }

      const updated = await db
        .update(foodItems)
        .set({
          category: d.category ?? itemRows[0].category,
          name: d.name ?? itemRows[0].name,
          nameBn: d.nameBn ?? itemRows[0].nameBn,
          description: d.description ?? itemRows[0].description,
          imageUrl: d.imageUrl && d.imageUrl.trim() ? d.imageUrl.trim() : itemRows[0].imageUrl,
          inStock: nextInStock,
          stockUnit: nextStockUnit,
          unitMeasure: nextUnitMeasure,
          stockQuantity: nextStockQuantity,
          isAvailable: d.isAvailable ?? itemRows[0].isAvailable,
          isPopular: d.isPopular ?? itemRows[0].isPopular,
          isVisibleOnStorefront: d.isVisibleOnStorefront ?? itemRows[0].isVisibleOnStorefront,
          price: d.price ?? itemRows[0].price,
          discountPrice: d.discountPrice === undefined ? itemRows[0].discountPrice : d.discountPrice,
          variationsJson: nextVariations,
          addonsJson: nextAddons,
          updatedAt: new Date(),
        })
        .where(eq(foodItems.id, itemId))
        .returning();
      res.json({ item: updated[0] });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  }
);

app.delete(
  '/api/vendor/menu/:id',
  requireAuth,
  requireRole(['restaurant_owner', 'admin', 'super_admin']),
  async (req: AuthRequest, res) => {
    const itemId = Number(req.params.id);
    if (!Number.isInteger(itemId)) return res.status(400).json({ error: 'Invalid item ID' });
    try {
      const itemRows = await db.select().from(foodItems).where(eq(foodItems.id, itemId)).limit(1);
      if (itemRows.length === 0) return res.status(404).json({ error: 'Item not found' });
      const restRows = await db
        .select()
        .from(restaurants)
        .where(eq(restaurants.id, itemRows[0].restaurantId))
        .limit(1);
      const isAdmin = req.user!.role === 'super_admin' || req.user!.role === 'admin';
      if (!isAdmin && restRows[0]?.ownerUid !== req.user!.uid) {
        return res.status(403).json({ error: 'Forbidden' });
      }
      await db.delete(foodItems).where(eq(foodItems.id, itemId));
      res.json({ deleted: true });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  }
);

function hashPartnerApiKey(rawKey: string): string {
  return crypto.createHash('sha256').update(rawKey.trim()).digest('hex');
}

function extractPartnerApiKey(req: express.Request): string | null {
  const headerKey = req.header('x-partner-api-key')?.trim();
  if (headerKey) return headerKey;
  const authHeader = req.header('authorization')?.trim();
  if (authHeader && authHeader.toLowerCase().startsWith('bearer fbd_')) {
    return authHeader.slice(7).trim();
  }
  return null;
}

async function resolvePartnerRestaurant(
  req: express.Request
): Promise<
  | { ok: false; error: string; status: 401 | 403 | 404 }
  | {
      ok: true;
      restaurant: typeof restaurants.$inferSelect;
      apiKeyRow: typeof partnerApiKeys.$inferSelect;
    }
> {
  const rawKey = extractPartnerApiKey(req);
  if (!rawKey) return { ok: false, error: 'Missing X-Partner-API-Key header', status: 401 };
  const keyHash = hashPartnerApiKey(rawKey);
  const keyRows = await db
    .select()
    .from(partnerApiKeys)
    .where(eq(partnerApiKeys.keyHash, keyHash))
    .limit(1);
  if (keyRows.length === 0) {
    return { ok: false, error: 'Invalid or revoked Partner API key', status: 401 };
  }
  const restRows = await db
    .select()
    .from(restaurants)
    .where(eq(restaurants.id, keyRows[0].restaurantId))
    .limit(1);
  if (restRows.length === 0) {
    return { ok: false, error: 'Linked restaurant no longer exists', status: 404 };
  }
  if (restRows[0].status === 'suspended' || restRows[0].status === 'rejected') {
    return { ok: false, error: 'Restaurant account is not active for Partner API access', status: 403 };
  }
  await db
    .update(partnerApiKeys)
    .set({ lastUsedAt: new Date() })
    .where(eq(partnerApiKeys.id, keyRows[0].id));
  return { ok: true, restaurant: restRows[0], apiKeyRow: keyRows[0] };
}

app.get(
  '/api/vendor/api-key',
  requireAuth,
  requireRole(['restaurant_owner', 'admin', 'super_admin']),
  async (req: AuthRequest, res) => {
    try {
      const requestedId = Number(req.query.restaurantId);
      const isAdmin = req.user!.role === 'super_admin' || req.user!.role === 'admin';
      let restRows =
        Number.isInteger(requestedId) && requestedId > 0
          ? await db.select().from(restaurants).where(eq(restaurants.id, requestedId)).limit(1)
          : await db
              .select()
              .from(restaurants)
              .where(eq(restaurants.ownerUid, req.user!.uid))
              .limit(1);

      if (restRows.length === 0 && isAdmin && !(Number.isInteger(requestedId) && requestedId > 0)) {
        restRows = await db.select().from(restaurants).limit(1);
      }

      if (restRows.length === 0) {
        return res.json({ hasKey: false, restaurantId: null, keyPrefix: null, label: null, lastUsedAt: null });
      }
      if (!isAdmin && restRows[0].ownerUid !== req.user!.uid) {
        return res.status(403).json({ error: 'Forbidden' });
      }

      const keyRows = await db
        .select()
        .from(partnerApiKeys)
        .where(eq(partnerApiKeys.restaurantId, restRows[0].id))
        .limit(1);

      if (keyRows.length === 0) {
        return res.json({
          hasKey: false,
          restaurantId: restRows[0].id,
          keyPrefix: null,
          label: null,
          lastUsedAt: null,
          updatedAt: null,
        });
      }

      return res.json({
        hasKey: true,
        restaurantId: restRows[0].id,
        keyPrefix: keyRows[0].keyPrefix,
        label: keyRows[0].label,
        lastUsedAt: keyRows[0].lastUsedAt,
        updatedAt: keyRows[0].updatedAt,
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  }
);

app.post(
  '/api/vendor/api-key/rotate',
  requireAuth,
  requireRole(['restaurant_owner', 'admin', 'super_admin']),
  async (req: AuthRequest, res) => {
    const schema = z.object({
      restaurantId: z.number().int().positive(),
      label: z.string().min(2).max(60).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid API key rotation request' });
    }

    try {
      const restRows = await db
        .select()
        .from(restaurants)
        .where(eq(restaurants.id, parsed.data.restaurantId))
        .limit(1);
      if (restRows.length === 0) return res.status(404).json({ error: 'Restaurant not found' });
      const isAdmin = req.user!.role === 'super_admin' || req.user!.role === 'admin';
      if (!isAdmin && restRows[0].ownerUid !== req.user!.uid) {
        return res.status(403).json({ error: 'Forbidden' });
      }

      const rawKey = `fbd_live_${crypto.randomBytes(16).toString('hex')}`;
      const keyHash = hashPartnerApiKey(rawKey);
      const keyPrefix = `${rawKey.slice(0, 14)}...${rawKey.slice(-4)}`;
      const label = parsed.data.label?.trim() || 'Partner Menu API Key';

      const upserted = await db
        .insert(partnerApiKeys)
        .values({
          restaurantId: restRows[0].id,
          keyHash,
          keyPrefix,
          label,
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: partnerApiKeys.restaurantId,
          set: {
            keyHash,
            keyPrefix,
            label,
            lastUsedAt: null,
            updatedAt: new Date(),
          },
        })
        .returning();

      await db.insert(auditLogs).values({
        actorUid: req.user!.uid,
        action: 'partner_api_key_rotated',
        targetType: 'restaurant',
        targetId: String(restRows[0].id),
        details: JSON.stringify({ keyPrefix, label }),
      });

      res.status(201).json({
        apiKey: rawKey,
        restaurantId: restRows[0].id,
        keyPrefix: upserted[0].keyPrefix,
        label: upserted[0].label,
        updatedAt: upserted[0].updatedAt,
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  }
);

app.get('/api/partner/v1/products', async (req, res) => {
  try {
    const auth = await resolvePartnerRestaurant(req);
    if (auth.ok === false) return res.status(auth.status).json({ error: auth.error });

    const products = await db
      .select()
      .from(foodItems)
      .where(eq(foodItems.restaurantId, auth.restaurant.id))
      .orderBy(desc(foodItems.id));

    res.json({
      restaurant: {
        id: auth.restaurant.id,
        name: auth.restaurant.name,
        nameBn: auth.restaurant.nameBn,
        slug: auth.restaurant.slug,
        area: auth.restaurant.area,
        status: auth.restaurant.status,
      },
      count: products.length,
      products,
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to fetch partner products' });
  }
});

app.post('/api/partner/v1/products', async (req, res) => {
  try {
    const auth = await resolvePartnerRestaurant(req);
    if (auth.ok === false) return res.status(auth.status).json({ error: auth.error });

    const body = req.body;
    const rawItems = Array.isArray(body?.products)
      ? body.products
      : Array.isArray(body)
      ? body
      : [body];

    if (rawItems.length === 0 || rawItems.length > 50) {
      return res.status(400).json({ error: 'Provide between 1 and 50 products per request.' });
    }

    const normalizedList: Array<ReturnType<typeof normalizePartnerProductInput> & { valid: true }> = [];
    for (let i = 0; i < rawItems.length; i++) {
      const check = normalizePartnerProductInput(
        rawItems[i] && typeof rawItems[i] === 'object' ? rawItems[i] : {},
        auth.restaurant.coverUrl || IMG_BANGLA
      );
      if (!check.valid) {
        return res.status(400).json({ error: check.reason, index: i });
      }
      normalizedList.push(check);
    }

    const inserted = await db
      .insert(foodItems)
      .values(
        normalizedList.map((entry) => ({
          restaurantId: auth.restaurant.id,
          category: entry.product.category,
          name: entry.product.name,
          nameBn: entry.product.nameBn,
          description: entry.product.description,
          imageUrl: entry.product.imageUrl,
          price: entry.product.price,
          discountPrice: entry.product.discountPrice,
          inStock: entry.product.inStock,
          isAvailable: entry.product.isAvailable,
          isVisibleOnStorefront: true,
          isPopular: entry.product.isPopular,
          variationsJson: entry.product.variationsJson,
          addonsJson: entry.product.addonsJson,
        }))
      )
      .returning();

    await db.insert(auditLogs).values({
      actorUid: auth.restaurant.ownerUid,
      action: 'partner_api_product_created',
      targetType: 'food_item',
      targetId: String(inserted[0].id),
      details: JSON.stringify({
        restaurantId: auth.restaurant.id,
        count: inserted.length,
        names: inserted.map((p) => p.name),
      }),
    });

    res.status(201).json({
      count: inserted.length,
      product: inserted.length === 1 ? inserted[0] : undefined,
      products: inserted,
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Partner API failed to add product' });
  }
});

app.patch('/api/partner/v1/products/:id', async (req, res) => {
  const itemId = Number(req.params.id);
  if (!Number.isInteger(itemId) || itemId <= 0) {
    return res.status(400).json({ error: 'Invalid product ID' });
  }

  try {
    const auth = await resolvePartnerRestaurant(req);
    if (auth.ok === false) return res.status(auth.status).json({ error: auth.error });

    const existing = await db
      .select()
      .from(foodItems)
      .where(and(eq(foodItems.id, itemId), eq(foodItems.restaurantId, auth.restaurant.id)))
      .limit(1);
    if (existing.length === 0) {
      return res.status(404).json({ error: 'Product not found for this partner restaurant' });
    }
    const cur = existing[0];

    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const merged = normalizePartnerProductInput(
      {
        name: body.name ?? cur.name,
        nameBn: body.nameBn ?? cur.nameBn,
        category: body.category ?? cur.category,
        description: body.description ?? cur.description,
        imageUrl: body.imageUrl ?? cur.imageUrl,
        price: body.price ?? cur.price,
        discountPrice:
          body.discountPrice === undefined ? cur.discountPrice : body.discountPrice,
        inStock: body.inStock ?? cur.inStock,
        isAvailable: body.isAvailable ?? cur.isAvailable,
        isPopular: body.isPopular ?? cur.isPopular,
        variations: body.variations ?? cur.variationsJson,
        addons: body.addons ?? cur.addonsJson,
      },
      cur.imageUrl || auth.restaurant.coverUrl || IMG_BANGLA
    );

    if (!merged.valid) {
      return res.status(400).json({ error: merged.reason });
    }

    const updated = await db
      .update(foodItems)
      .set({
        name: merged.product.name,
        nameBn: merged.product.nameBn,
        category: merged.product.category,
        description: merged.product.description,
        imageUrl: merged.product.imageUrl,
        price: merged.product.price,
        discountPrice: merged.product.discountPrice,
        inStock: merged.product.inStock,
        isAvailable: merged.product.isAvailable,
        isPopular: merged.product.isPopular,
        variationsJson: merged.product.variationsJson,
        addonsJson: merged.product.addonsJson,
        updatedAt: new Date(),
      })
      .where(and(eq(foodItems.id, itemId), eq(foodItems.restaurantId, auth.restaurant.id)))
      .returning();

    res.json({ product: updated[0] });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to update partner product' });
  }
});

app.delete('/api/partner/v1/products/:id', async (req, res) => {
  const itemId = Number(req.params.id);
  if (!Number.isInteger(itemId) || itemId <= 0) {
    return res.status(400).json({ error: 'Invalid product ID' });
  }

  try {
    const auth = await resolvePartnerRestaurant(req);
    if (auth.ok === false) return res.status(auth.status).json({ error: auth.error });

    const deleted = await db
      .delete(foodItems)
      .where(and(eq(foodItems.id, itemId), eq(foodItems.restaurantId, auth.restaurant.id)))
      .returning();

    if (deleted.length === 0) {
      return res.status(404).json({ error: 'Product not found for this partner restaurant' });
    }

    res.json({ deleted: true, id: itemId });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to delete partner product' });
  }
});

app.patch(
  '/api/vendor/restaurant',
  requireAuth,
  requireRole(['restaurant_owner', 'admin', 'super_admin']),
  async (req: AuthRequest, res) => {
    const schema = z.object({
      restaurantId: z.number().int().positive(),
      isOpen: z.boolean().optional(),
      openingHours: z.string().optional(),
      deliveryFee: z.number().int().min(0).max(500).optional(),
      minOrder: z.number().int().min(0).max(5000).optional(),
      discountPct: z.number().int().min(0).max(90).optional(),
      deliveryMode: z.enum(['platform', 'restaurant', 'third_party']).optional(),
      sourceWebsiteUrl: z.string().max(400).optional(),
      pricingMode: z.enum(['commission_deduct', 'affiliate_markup']).optional(),
      logoUrl: z.string().optional(),
      coverUrl: z.string().optional(),
      description: z.string().optional(),
      area: z.string().min(2).optional(),
      address: z.string().min(3).optional(),
      lat: z.number().optional(),
      lng: z.number().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid restaurant settings' });

    if (parsed.data.sourceWebsiteUrl && parsed.data.sourceWebsiteUrl.trim()) {
      if (!isSafeExternalMenuUrl(parsed.data.sourceWebsiteUrl.trim())) {
        return res.status(400).json({ error: 'Please provide a valid public http/https website URL.' });
      }
    }

    try {
      const rows = await db
        .select()
        .from(restaurants)
        .where(eq(restaurants.id, parsed.data.restaurantId))
        .limit(1);
      if (rows.length === 0) return res.status(404).json({ error: 'Restaurant not found' });
      const canManage = canActorManageRestaurantOffer({
        actorUid: req.user!.uid,
        actorRole: req.user!.role,
        restaurantOwnerUid: rows[0].ownerUid,
      });
      if (!canManage) {
        return res.status(403).json({ error: 'Forbidden' });
      }

      const updated = await db
        .update(restaurants)
        .set({
          isOpen: parsed.data.isOpen ?? rows[0].isOpen,
          openingHours: parsed.data.openingHours ?? rows[0].openingHours,
          deliveryFee: parsed.data.deliveryFee ?? rows[0].deliveryFee,
          minOrder: parsed.data.minOrder ?? rows[0].minOrder,
          discountPct: parsed.data.discountPct ?? rows[0].discountPct,
          deliveryMode: parsed.data.deliveryMode ?? rows[0].deliveryMode,
          sourceWebsiteUrl:
            parsed.data.sourceWebsiteUrl !== undefined
              ? parsed.data.sourceWebsiteUrl.trim()
              : rows[0].sourceWebsiteUrl,
          pricingMode: parsed.data.pricingMode ?? rows[0].pricingMode,
          area: parsed.data.area !== undefined ? parsed.data.area.trim() : rows[0].area,
          address: parsed.data.address !== undefined ? parsed.data.address.trim() : rows[0].address,
          lat: parsed.data.lat !== undefined ? parsed.data.lat : rows[0].lat,
          lng: parsed.data.lng !== undefined ? parsed.data.lng : rows[0].lng,
          logoUrl:
            parsed.data.logoUrl !== undefined ? parsed.data.logoUrl.trim() : rows[0].logoUrl,
          coverUrl:
            parsed.data.coverUrl !== undefined && parsed.data.coverUrl.trim()
              ? parsed.data.coverUrl.trim()
              : rows[0].coverUrl,
          description:
            parsed.data.description !== undefined
              ? parsed.data.description.trim()
              : rows[0].description,
          updatedAt: new Date(),
        })
        .where(eq(restaurants.id, rows[0].id))
        .returning();

      if (parsed.data.discountPct !== undefined && parsed.data.discountPct !== rows[0].discountPct) {
        await db.insert(auditLogs).values({
          actorUid: req.user!.uid,
          action: 'vendor_offer_discount_updated',
          targetType: 'restaurant',
          targetId: String(rows[0].id),
          details: JSON.stringify({
            fromDiscountPct: rows[0].discountPct,
            toDiscountPct: parsed.data.discountPct,
          }),
        });
      }

      res.json({ restaurant: updated[0] });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  }
);

async function syncRestaurantWebsiteMenuHelper(params: {
  restaurant: typeof restaurants.$inferSelect;
  sourceUrlOverride?: string;
  rawFeedPayload?: string;
  pricingModeOverride?: 'commission_deduct' | 'affiliate_markup';
  useFallbackPreset?: boolean;
  actorUid: string;
}) {
  const rest = params.restaurant;
  const targetUrl = String(params.sourceUrlOverride ?? rest.sourceWebsiteUrl ?? '').trim();
  const effectivePricingMode = normalizePricingMode(
    params.pricingModeOverride ?? rest.pricingMode
  );

  let parsedDishes: ReturnType<typeof parseRestaurantWebsiteMenu> = [];
  let sourceKind: 'live_url' | 'manual_feed' | 'partner_catalog' = 'live_url';
  let liveFetchWarning = '';

  const rawFeed = String(params.rawFeedPayload || '').trim();
  if (rawFeed) {
    sourceKind = 'manual_feed';
    parsedDishes = parseRestaurantWebsiteMenu(rawFeed, {
      sourceUrl: targetUrl || 'https://partner.foodron.bd',
      fallbackImageUrl: rest.coverUrl || IMG_BANGLA,
    });
  } else if (targetUrl) {
    if (!isSafeExternalMenuUrl(targetUrl)) {
      throw new Error('Blocked unsafe or private website URL. Only public http/https URLs are allowed.');
    }
    try {
      const response = await fetch(targetUrl, {
        method: 'GET',
        redirect: 'follow',
        signal: AbortSignal.timeout(9000),
        headers: {
          'User-Agent': 'FoodronMenuSyncBot/1.0 (+https://foodron.bd)',
          Accept: 'application/json,text/html,application/xhtml+xml;q=0.9,*/*;q=0.8',
        },
      });
      if (response.url && !isSafeExternalMenuUrl(response.url)) {
        throw new Error('Redirect target pointed to a blocked internal/private host.');
      }
      if (!response.ok) {
        liveFetchWarning = `Website returned HTTP ${response.status}`;
      } else {
        const text = (await response.text()).slice(0, 1_500_000);
        parsedDishes = parseRestaurantWebsiteMenu(text, {
          sourceUrl: response.url || targetUrl,
          fallbackImageUrl: rest.coverUrl || IMG_BANGLA,
        });
      }
    } catch (err: any) {
      liveFetchWarning = err?.message || 'Could not reach partner website directly';
    }
  }

  const matchedFallback =
    parsedDishes.length === 0 && params.useFallbackPreset !== false
      ? matchPartnerWebsiteFeedFallback(`${targetUrl} ${rest.name}`.trim())
      : null;

  if (matchedFallback) {
    sourceKind = 'partner_catalog';
    parsedDishes = matchedFallback.items.map((item) => ({
      name: item.name,
      nameBn: item.nameBn,
      category: item.category,
      description: item.description,
      basePrice: item.basePrice,
      imageUrl: item.imageUrl || rest.coverUrl || IMG_BANGLA,
      sourceItemUrl: targetUrl || matchedFallback.websiteUrl,
      inStock: item.inStock,
    }));
  }

  if (parsedDishes.length === 0) {
    throw new Error(
      liveFetchWarning
        ? `No menu items could be parsed (${liveFetchWarning}). Try pasting the page JSON/HTML or choosing a valid menu URL.`
        : 'No menu items with BDT prices were found on the provided website URL.'
    );
  }

  const now = new Date();
  const effectiveUrl =
    targetUrl ||
    matchedFallback?.websiteUrl ||
    matchPartnerWebsiteFeedFallback(`${targetUrl} ${rest.name}`.trim())?.websiteUrl ||
    rest.sourceWebsiteUrl ||
    '';

  const existingItems = await db
    .select()
    .from(foodItems)
    .where(eq(foodItems.restaurantId, rest.id));

  const existingByName = new Map(
    existingItems.map((it) => [it.name.trim().toLowerCase(), it])
  );

  let insertedCount = 0;
  let updatedCount = 0;
  const syncedProducts: Array<typeof foodItems.$inferSelect> = [];

  for (let i = 0; i < parsedDishes.length; i++) {
    const dish = parsedDishes[i];
    const cleanName = dish.name.trim().slice(0, 120);
    if (!cleanName || dish.basePrice <= 0) continue;

    const finalSitePrice = computeAffiliateMarkedUpPrice({
      basePrice: dish.basePrice,
      pricingMode: effectivePricingMode,
      commissionType: rest.commissionType,
      commissionRate: rest.commissionRate,
      fixedCommission: rest.fixedCommission,
    }).customerPrice;

    const match = existingByName.get(cleanName.toLowerCase());
    if (match) {
      const nextImage =
        dish.imageUrl &&
        dish.imageUrl !== rest.coverUrl &&
        (dish.imageUrl.startsWith('https://') || dish.imageUrl.startsWith('/'))
          ? dish.imageUrl
          : match.imageUrl;

      const [updated] = await db
        .update(foodItems)
        .set({
          category: dish.category || match.category,
          nameBn: dish.nameBn || match.nameBn,
          description: dish.description || match.description,
          imageUrl: nextImage,
          basePrice: dish.basePrice,
          price: finalSitePrice,
          sourceItemUrl: dish.sourceItemUrl || effectiveUrl,
          inStock: dish.inStock,
          isAvailable: true,
          lastSyncedAt: now,
          updatedAt: now,
        })
        .where(eq(foodItems.id, match.id))
        .returning();
      if (updated) {
        updatedCount++;
        syncedProducts.push(updated);
      }
    } else {
      const [inserted] = await db
        .insert(foodItems)
        .values({
          restaurantId: rest.id,
          category: dish.category || 'Chef Specials',
          name: cleanName,
          nameBn: dish.nameBn || cleanName,
          description: dish.description || `${cleanName} synced from ${rest.name}`,
          imageUrl: dish.imageUrl || rest.coverUrl || IMG_BANGLA,
          basePrice: dish.basePrice,
          price: finalSitePrice,
          discountPrice: null,
          sourceItemUrl: dish.sourceItemUrl || effectiveUrl,
          lastSyncedAt: now,
          variationsJson: [{ name: 'Regular', priceDelta: 0 }],
          addonsJson: [],
          inStock: dish.inStock,
          isAvailable: true,
          isVisibleOnStorefront: true,
          isPopular: i < 2,
        })
        .returning();
      if (inserted) {
        insertedCount++;
        syncedProducts.push(inserted);
        existingByName.set(cleanName.toLowerCase(), inserted);
      }
    }
  }

  const [updatedRestaurant] = await db
    .update(restaurants)
    .set({
      sourceWebsiteUrl: effectiveUrl,
      pricingMode: effectivePricingMode,
      lastSyncedAt: now,
      updatedAt: now,
    })
    .where(eq(restaurants.id, rest.id))
    .returning();

  await db.insert(auditLogs).values({
    actorUid: params.actorUid,
    action: 'restaurant_menu_synced',
    targetType: 'restaurant',
    targetId: String(rest.id),
    details: JSON.stringify({
      sourceKind,
      effectiveUrl,
      pricingMode: effectivePricingMode,
      insertedCount,
      updatedCount,
      liveFetchWarning: liveFetchWarning || undefined,
    }),
  });

  return {
    restaurant: updatedRestaurant ?? rest,
    sourceKind,
    effectiveUrl,
    pricingMode: effectivePricingMode,
    insertedCount,
    updatedCount,
    totalSynced: insertedCount + updatedCount,
    liveFetchWarning: liveFetchWarning || null,
    products: syncedProducts,
  };
}

app.post(
  '/api/vendor/menu/sync-website',
  requireAuth,
  requireRole(['restaurant_owner', 'admin', 'super_admin']),
  async (req: AuthRequest, res) => {
    const schema = z.object({
      restaurantId: z.number().int().positive(),
      sourceWebsiteUrl: z.string().max(400).optional(),
      rawFeedPayload: z.string().max(1_000_000).optional(),
      pricingMode: z.enum(['commission_deduct', 'affiliate_markup']).optional(),
      useFallbackPreset: z.boolean().optional().default(true),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid menu sync payload' });
    }

    try {
      const rows = await db
        .select()
        .from(restaurants)
        .where(eq(restaurants.id, parsed.data.restaurantId))
        .limit(1);
      if (rows.length === 0) return res.status(404).json({ error: 'Restaurant not found' });

      const canManage = canActorManageRestaurantOffer({
        actorUid: req.user!.uid,
        actorRole: req.user!.role,
        restaurantOwnerUid: rows[0].ownerUid,
      });
      if (!canManage) return res.status(403).json({ error: 'Forbidden' });

      const result = await syncRestaurantWebsiteMenuHelper({
        restaurant: rows[0],
        sourceUrlOverride: parsed.data.sourceWebsiteUrl,
        rawFeedPayload: parsed.data.rawFeedPayload,
        pricingModeOverride: parsed.data.pricingMode,
        useFallbackPreset: parsed.data.useFallbackPreset,
        actorUid: req.user!.uid,
      });
      res.json(result);
    } catch (error: any) {
      res.status(400).json({ error: error.message || 'Menu website sync failed' });
    }
  }
);

app.get(
  '/api/vendor/coupons',
  requireAuth,
  requireRole(['restaurant_owner', 'admin', 'super_admin']),
  async (req: AuthRequest, res) => {
    try {
      const requestedRestId = req.query.restaurantId ? Number(req.query.restaurantId) : null;
      const isAdmin = req.user!.role === 'super_admin' || req.user!.role === 'admin';
      let targetRestIds: number[] = [];

      if (requestedRestId && Number.isInteger(requestedRestId) && requestedRestId > 0) {
        const restRows = await db
          .select({ id: restaurants.id, ownerUid: restaurants.ownerUid })
          .from(restaurants)
          .where(eq(restaurants.id, requestedRestId))
          .limit(1);
        if (restRows.length === 0) return res.status(404).json({ error: 'Restaurant not found' });
        if (
          !canActorManageRestaurantOffer({
            actorUid: req.user!.uid,
            actorRole: req.user!.role,
            restaurantOwnerUid: restRows[0].ownerUid,
          })
        ) {
          return res.status(403).json({ error: 'Forbidden' });
        }
        targetRestIds = [restRows[0].id];
      } else {
        const ownedRows = isAdmin
          ? await db.select({ id: restaurants.id }).from(restaurants)
          : await db
              .select({ id: restaurants.id })
              .from(restaurants)
              .where(eq(restaurants.ownerUid, req.user!.uid));
        targetRestIds = ownedRows.map((r) => r.id);
      }

      if (targetRestIds.length === 0) {
        return res.json({ coupons: [] });
      }
      const rows = await db
        .select()
        .from(coupons)
        .where(inArray(coupons.restaurantId, targetRestIds))
        .orderBy(desc(coupons.createdAt));
      res.json({ coupons: rows });
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Failed to load offers' });
    }
  }
);

app.post(
  '/api/vendor/coupons',
  requireAuth,
  requireRole(['restaurant_owner', 'admin', 'super_admin']),
  async (req: AuthRequest, res) => {
    const restaurantId = Number(req.body?.restaurantId);
    if (!Number.isInteger(restaurantId) || restaurantId <= 0) {
      return res.status(400).json({ error: 'Valid restaurantId is required for store offer.' });
    }
    const sanitized = sanitizeCouponPatch({ ...(req.body || {}), restaurantId });
    if (!sanitized.valid || !sanitized.data.code || !sanitized.data.title || !sanitized.data.type) {
      return res.status(400).json({
        error: !sanitized.valid
          ? sanitized.reason
          : 'Offer code, title, and discount type are required.',
      });
    }

    try {
      const restRows = await db
        .select({ id: restaurants.id, ownerUid: restaurants.ownerUid, name: restaurants.name })
        .from(restaurants)
        .where(eq(restaurants.id, restaurantId))
        .limit(1);
      if (restRows.length === 0) return res.status(404).json({ error: 'Restaurant not found' });
      if (
        !canActorManageRestaurantOffer({
          actorUid: req.user!.uid,
          actorRole: req.user!.role,
          restaurantOwnerUid: restRows[0].ownerUid,
        })
      ) {
        return res.status(403).json({ error: 'Forbidden: you do not own this restaurant.' });
      }

      const duplicate = await db
        .select({ id: coupons.id })
        .from(coupons)
        .where(eq(coupons.code, sanitized.data.code))
        .limit(1);
      if (duplicate.length > 0) {
        return res.status(409).json({
          error: `Offer code "${sanitized.data.code}" already exists. Choose a unique code.`,
        });
      }

      const inserted = await db
        .insert(coupons)
        .values({
          code: sanitized.data.code,
          title: sanitized.data.title,
          type: sanitized.data.type,
          value: sanitized.data.value ?? 0,
          minOrder: sanitized.data.minOrder ?? 0,
          maxDiscount: sanitized.data.maxDiscount ?? 300,
          usageLimit: sanitized.data.usageLimit ?? 500,
          restaurantId: restRows[0].id,
          isActive: sanitized.data.isActive ?? true,
          expiresAt: sanitized.data.expiresAt ? new Date(sanitized.data.expiresAt) : null,
        })
        .returning();

      await db.insert(auditLogs).values({
        actorUid: req.user!.uid,
        action: 'vendor_coupon_created',
        targetType: 'coupon',
        targetId: String(inserted[0].id),
        details: JSON.stringify({ code: inserted[0].code, restaurantId: restRows[0].id }),
      });

      res.status(201).json({ coupon: inserted[0] });
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Failed to create store offer' });
    }
  }
);

app.patch(
  '/api/vendor/coupons/:id',
  requireAuth,
  requireRole(['restaurant_owner', 'admin', 'super_admin']),
  async (req: AuthRequest, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'Invalid offer ID' });
    }
    const sanitized = sanitizeCouponPatch(req.body || {});
    if (!sanitized.valid) {
      return res.status(400).json({ error: sanitized.reason });
    }

    try {
      const existingRows = await db.select().from(coupons).where(eq(coupons.id, id)).limit(1);
      if (existingRows.length === 0) return res.status(404).json({ error: 'Offer not found' });
      const cur = existingRows[0];

      const isAdmin = req.user!.role === 'super_admin' || req.user!.role === 'admin';
      if (!cur.restaurantId) {
        if (!isAdmin) {
          return res.status(403).json({
            error: 'Platform-wide offers can only be modified by Admin.',
          });
        }
      } else {
        const restRows = await db
          .select({ id: restaurants.id, ownerUid: restaurants.ownerUid })
          .from(restaurants)
          .where(eq(restaurants.id, cur.restaurantId))
          .limit(1);
        if (
          restRows.length === 0 ||
          !canActorManageRestaurantOffer({
            actorUid: req.user!.uid,
            actorRole: req.user!.role,
            restaurantOwnerUid: restRows[0].ownerUid,
          })
        ) {
          return res.status(403).json({ error: 'Forbidden' });
        }
      }

      if (sanitized.data.code && sanitized.data.code !== cur.code) {
        const dup = await db
          .select({ id: coupons.id })
          .from(coupons)
          .where(and(eq(coupons.code, sanitized.data.code), ne(coupons.id, id)))
          .limit(1);
        if (dup.length > 0) {
          return res.status(409).json({
            error: `Offer code "${sanitized.data.code}" is already in use.`,
          });
        }
      }

      const updated = await db
        .update(coupons)
        .set({
          code: sanitized.data.code ?? cur.code,
          title: sanitized.data.title ?? cur.title,
          type: sanitized.data.type ?? cur.type,
          value: sanitized.data.value ?? cur.value,
          minOrder: sanitized.data.minOrder ?? cur.minOrder,
          maxDiscount: sanitized.data.maxDiscount ?? cur.maxDiscount,
          usageLimit: sanitized.data.usageLimit ?? cur.usageLimit,
          restaurantId: cur.restaurantId,
          isActive: sanitized.data.isActive ?? cur.isActive,
          expiresAt:
            sanitized.data.expiresAt !== undefined
              ? sanitized.data.expiresAt
                ? new Date(sanitized.data.expiresAt)
                : null
              : cur.expiresAt,
        })
        .where(eq(coupons.id, id))
        .returning();

      await db.insert(auditLogs).values({
        actorUid: req.user!.uid,
        action: 'vendor_coupon_updated',
        targetType: 'coupon',
        targetId: String(id),
        details: JSON.stringify(sanitized.data),
      });

      res.json({ coupon: updated[0] });
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Failed to update store offer' });
    }
  }
);

app.delete(
  '/api/vendor/coupons/:id',
  requireAuth,
  requireRole(['restaurant_owner', 'admin', 'super_admin']),
  async (req: AuthRequest, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'Invalid offer ID' });
    }

    try {
      const existingRows = await db.select().from(coupons).where(eq(coupons.id, id)).limit(1);
      if (existingRows.length === 0) return res.status(404).json({ error: 'Offer not found' });
      const cur = existingRows[0];

      const isAdmin = req.user!.role === 'super_admin' || req.user!.role === 'admin';
      if (!cur.restaurantId) {
        if (!isAdmin) {
          return res.status(403).json({
            error: 'Platform-wide offers can only be deleted by Admin.',
          });
        }
      } else {
        const restRows = await db
          .select({ id: restaurants.id, ownerUid: restaurants.ownerUid })
          .from(restaurants)
          .where(eq(restaurants.id, cur.restaurantId))
          .limit(1);
        if (
          restRows.length === 0 ||
          !canActorManageRestaurantOffer({
            actorUid: req.user!.uid,
            actorRole: req.user!.role,
            restaurantOwnerUid: restRows[0].ownerUid,
          })
        ) {
          return res.status(403).json({ error: 'Forbidden' });
        }
      }

      await db.delete(coupons).where(eq(coupons.id, id));
      await db.insert(auditLogs).values({
        actorUid: req.user!.uid,
        action: 'vendor_coupon_deleted',
        targetType: 'coupon',
        targetId: String(id),
        details: JSON.stringify({ code: cur.code, restaurantId: cur.restaurantId }),
      });
      res.json({ deleted: true });
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Failed to delete store offer' });
    }
  }
);

app.patch(
  '/api/vendor/delivery-zone',
  requireAuth,
  requireRole(['restaurant_owner', 'admin', 'super_admin']),
  async (req: AuthRequest, res) => {
    const schema = z.object({
      restaurantId: z.number().int().positive(),
      zoneName: z.string().trim().min(2).max(60),
      zoneNameBn: z.string().trim().min(1).max(60).optional(),
      lat: z.number().min(-90).max(90),
      lng: z.number().min(-180).max(180),
      radiusMeters: z.number().int().min(300).max(15000),
      deliveryFee: z.number().int().min(0).max(1000),
      isEnabled: z.boolean().default(true),
    });
    const parsed = schema.safeParse(req.body || {});
    if (!parsed.success) {
      return res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Invalid restaurant delivery zone payload',
      });
    }

    try {
      const restRows = await db
        .select()
        .from(restaurants)
        .where(eq(restaurants.id, parsed.data.restaurantId))
        .limit(1);
      if (restRows.length === 0) {
        return res.status(404).json({ error: 'Restaurant not found' });
      }
      const rest = restRows[0];
      const isAdmin = req.user!.role === 'super_admin' || req.user!.role === 'admin';
      if (!isAdmin && rest.ownerUid !== req.user!.uid) {
        return res.status(403).json({
          error: 'Forbidden: You can only edit the delivery zone of your own restaurant.',
        });
      }

      const settingsRows = await db.select().from(platformSettings).limit(1);
      if (settingsRows.length === 0) {
        return res.status(404).json({ error: 'Platform settings missing' });
      }
      const curSettings = settingsRows[0];
      const currentMerged = mergeDeliveryFinancialConfig(curSettings.deliveryFinancialConfig);
      const nextOverride = {
        restaurantId: rest.id,
        zoneName: parsed.data.zoneName.trim(),
        zoneNameBn: (parsed.data.zoneNameBn || parsed.data.zoneName).trim(),
        lat: Math.round(parsed.data.lat * 1e6) / 1e6,
        lng: Math.round(parsed.data.lng * 1e6) / 1e6,
        radiusMeters: Math.round(parsed.data.radiusMeters),
        deliveryFee: Math.round(parsed.data.deliveryFee),
        isEnabled: parsed.data.isEnabled,
        updatedAt: new Date().toISOString(),
      };

      const nextConfig = mergeDeliveryFinancialConfig({
        ...currentMerged,
        restaurantZoneOverrides: {
          ...(currentMerged.restaurantZoneOverrides || {}),
          [String(rest.id)]: nextOverride,
        },
      });

      await db
        .update(platformSettings)
        .set({
          deliveryFinancialConfig: nextConfig as unknown as Record<string, unknown>,
          updatedAt: new Date(),
        })
        .where(eq(platformSettings.id, curSettings.id));

      if (parsed.data.isEnabled) {
        await db
          .update(restaurants)
          .set({
            deliveryFee: nextOverride.deliveryFee,
            updatedAt: new Date(),
          })
          .where(eq(restaurants.id, rest.id));
      }

      await db.insert(auditLogs).values({
        actorUid: req.user!.uid,
        action: 'vendor_delivery_zone_updated',
        targetType: 'restaurant',
        targetId: String(rest.id),
        details: JSON.stringify(nextOverride),
      });

      res.json({
        zoneOverride: nextOverride,
        deliveryFinancialConfig: nextConfig,
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Failed to update restaurant delivery zone' });
    }
  }
);

app.patch(
  '/api/vendor/orders/:id/status',
  requireAuth,
  requireRole(['restaurant_owner', 'admin', 'super_admin']),
  async (req: AuthRequest, res) => {
    const orderId = parsePositiveIntId(req.params.id);
    const schema = z.object({
      status: z.enum(['accepted', 'rejected', 'preparing', 'ready', 'on_the_way', 'delivered', 'cancelled']),
      note: z.string().trim().max(300).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!orderId || !parsed.success) {
      return res.status(400).json({ error: 'Invalid status update' });
    }

    try {
      const orderRows = await db.select().from(orders).where(eq(orders.id, orderId)).limit(1);
      if (orderRows.length === 0) return res.status(404).json({ error: 'Order not found' });
      const order = orderRows[0];

      const restRows = await db
        .select()
        .from(restaurants)
        .where(eq(restaurants.id, order.restaurantId))
        .limit(1);
      const isAdmin = req.user!.role === 'super_admin' || req.user!.role === 'admin';
      if (!isAdmin && restRows[0]?.ownerUid !== req.user!.uid) {
        return res.status(403).json({ error: 'Forbidden: Order belongs to another restaurant' });
      }

      const allowSelfDeliveryTransition =
        order.deliveryMode === 'restaurant' &&
        ['pending_confirmation', 'confirmed', 'accepted', 'preparing', 'ready', 'on_the_way'].includes(order.status) &&
        ['accepted', 'rejected', 'preparing', 'ready', 'on_the_way', 'delivered', 'cancelled'].includes(
          parsed.data.status
        );

      if (
        !allowSelfDeliveryTransition &&
        !canTransitionOrderStatus(order.status as OrderStatus, parsed.data.status)
      ) {
        return res.status(400).json({
          error: `Cannot transition order from ${order.status} to ${parsed.data.status}`,
        });
      }

      const prepaidCheck = canVendorProcessPrepaidOrder({
        paymentMethod: order.paymentMethod,
        paymentStatus: order.paymentStatus,
        paymentSplitMode: order.paymentSplitMode,
        nextStatus: parsed.data.status,
      });
      if (!prepaidCheck.allowed) {
        return res.status(400).json({ error: prepaidCheck.reason });
      }

      const cleanNote = sanitizeNoteText(parsed.data.note, 300);

      const updated = await db.transaction(async (tx) => {
        const nextPaymentStatus =
          parsed.data.status === 'cancelled' || parsed.data.status === 'rejected'
            ? order.paymentStatus === 'paid'
              ? 'refunded'
              : 'failed'
            : order.paymentStatus;
        const rows = await tx
          .update(orders)
          .set({
            status: parsed.data.status,
            paymentStatus: nextPaymentStatus,
            cancelReason:
              parsed.data.status === 'cancelled' || parsed.data.status === 'rejected'
                ? cleanNote || (parsed.data.status === 'rejected' ? 'Rejected by restaurant' : 'Cancelled by restaurant')
                : order.cancelReason,
            updatedAt: new Date(),
          })
          .where(and(eq(orders.id, order.id), eq(orders.status, order.status)))
          .returning();
        if (rows.length === 0) {
          return null;
        }

        await tx.insert(orderStatusHistory).values({
          orderId: order.id,
          status: parsed.data.status,
          note: cleanNote || `Updated to ${parsed.data.status}`,
          actorUid: req.user!.uid,
        });

        if (
          (parsed.data.status === 'cancelled' || parsed.data.status === 'rejected') &&
          order.status !== 'cancelled' &&
          order.status !== 'rejected'
        ) {
          await reverseOrderSplitFinancialsTx(
            tx,
            order,
            cleanNote || (parsed.data.status === 'rejected' ? 'Rejected by restaurant' : 'Cancelled by restaurant')
          );
        }

        return rows;
      });
      if (!updated || updated.length === 0) {
        return res.status(409).json({ error: 'Order status changed concurrently. Please refresh and retry.' });
      }

      if (parsed.data.status === 'delivered') {
        await settleOrderCommissionIdempotent(order.id);
        if (order.deliveryMode === 'platform' || order.riderUid) {
          await recordRiderDeliveryWalletIdempotent(order.id, undefined, req.user!.uid);
        }
      }

      await db.insert(notifications).values({
        recipientUid: order.customerUid,
        roleTarget: 'customer',
        title:
          parsed.data.status === 'delivered' &&
          order.paymentSplitMode === 'pay_after_delivery_bkash' &&
          updated[0].paymentStatus !== 'paid'
            ? `Delivered! Pay ৳${updated[0].totalAmount} via bKash`
            : `Order ${order.orderNumber}: ${parsed.data.status.replace('_', ' ')}`,
        message:
          parsed.data.note ||
          (parsed.data.status === 'delivered' &&
          order.paymentSplitMode === 'pay_after_delivery_bkash' &&
          updated[0].paymentStatus !== 'paid'
            ? `${order.restaurantName} completed self-delivery. Open Order Tracking to pay ৳${updated[0].totalAmount} via bKash.`
            : `${order.restaurantName} updated your order status.`),
        type: 'order',
        relatedOrderId: order.id,
      });

      const vendorStatusRecipient = await resolveCustomerEmailForOrder(
        updated[0].customerEmail,
        updated[0].customerUid
      );
      if (vendorStatusRecipient) {
        await sendAndLogOrderTrackingEmail({
          origin: getRequestOrigin(req),
          orderId: updated[0].id,
          orderNumber: updated[0].orderNumber,
          trackingToken: updated[0].trackingToken,
          customerName: updated[0].customerName,
          customerEmail: vendorStatusRecipient,
          restaurantName: updated[0].restaurantName,
          deliveryArea: updated[0].deliveryArea,
          deliveryAddress: updated[0].deliveryAddress,
          subtotal: updated[0].subtotal,
          discountAmount: updated[0].discountAmount,
          couponCode: updated[0].couponCode,
          deliveryFee: updated[0].deliveryFee,
          serviceFee: updated[0].serviceFee,
          taxAmount: updated[0].taxAmount,
          totalAmount: updated[0].totalAmount,
          paymentMethod: updated[0].paymentMethod,
          paymentStatus: updated[0].paymentStatus,
          paymentSplitMode: updated[0].paymentSplitMode,
          onlineFoodPaidAmount: updated[0].onlineFoodPaidAmount,
          cashDueToRider: updated[0].cashDueToRider,
          status: updated[0].status,
          statusEvent: parsed.data.status,
          statusNote: parsed.data.note || `${order.restaurantName} updated order status`,
          riderName: updated[0].riderName,
          etaMinutes: updated[0].estimatedMinutes,
          createdAt: updated[0].createdAt,
          items: updated[0].itemsSnapshotJson,
        });
      }

      await sendMerchantOrderAlertEmail({
        origin: getRequestOrigin(req),
        orderId: updated[0].id,
        orderNumber: updated[0].orderNumber,
        trackingToken: updated[0].trackingToken,
        eventKind: 'status_update',
        restaurantName: updated[0].restaurantName,
        restaurantEmail: restRows[0]?.email || null,
        customerName: updated[0].customerName,
        customerPhone: updated[0].customerPhone,
        deliveryArea: updated[0].deliveryArea,
        deliveryAddress: updated[0].deliveryAddress,
        deliveryMode: updated[0].deliveryMode,
        pricingMode: restRows[0]?.pricingMode || 'commission_deduct',
        paymentSplitMode: updated[0].paymentSplitMode,
        subtotal: updated[0].subtotal,
        affiliateBaseSubtotal: updated[0].affiliateBaseSubtotal,
        platformCommission: updated[0].platformCommission,
        restaurantEarnings: updated[0].restaurantEarnings,
        deliveryFee: updated[0].deliveryFee,
        totalAmount: updated[0].totalAmount,
        paymentMethod: updated[0].paymentMethod,
        paymentStatus: updated[0].paymentStatus,
        status: updated[0].status,
        statusNote: parsed.data.note || `${order.restaurantName} updated order status`,
        riderName: updated[0].riderName,
        items: updated[0].itemsSnapshotJson,
      }).catch(() => []);

      broadcastOrderEvent('order:updated', {
        orderId: updated[0].id,
        orderNumber: updated[0].orderNumber,
        restaurantId: updated[0].restaurantId,
        restaurantName: updated[0].restaurantName,
        restaurantOwnerUid: restRows[0]?.ownerUid || null,
        customerUid: updated[0].customerUid,
        customerName: updated[0].customerName,
        riderUid: updated[0].riderUid,
        riderName: updated[0].riderName,
        status: updated[0].status,
        deliveryMode: updated[0].deliveryMode,
        deliveryArea: updated[0].deliveryArea,
        totalAmount: updated[0].totalAmount,
      });
      broadcastNotificationEvent({
        recipientUid: order.customerUid,
        roleTarget: 'customer',
        title: `Order ${order.orderNumber}: ${parsed.data.status.replace('_', ' ')}`,
        message: parsed.data.note || `${order.restaurantName} updated your order status.`,
        type: 'order',
        relatedOrderId: order.id,
      });
      broadcastNotificationEvent({
        recipientUid: 'role-super_admin',
        roleTarget: 'super_admin',
        title: `Order ${order.orderNumber}: ${parsed.data.status.replace('_', ' ')}`,
        message: `${order.restaurantName} updated order ${order.orderNumber}.`,
        type: 'order',
        relatedOrderId: order.id,
      });

      res.json({ order: updated[0] });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  }
);

// Vendor Dispatch: list available approved riders (prioritizing restaurant's own riders, then availability & distance)
app.get(
  '/api/vendor/riders',
  requireAuth,
  requireRole(['restaurant_owner', 'admin', 'super_admin']),
  async (req: AuthRequest, res) => {
    try {
      const restId = Number(req.query.restaurantId);
      const isAdmin = req.user!.role === 'super_admin' || req.user!.role === 'admin';
      let targetRest: typeof restaurants.$inferSelect | null = null;
      if (Number.isInteger(restId) && restId > 0) {
        const restRows = await db
          .select()
          .from(restaurants)
          .where(eq(restaurants.id, restId))
          .limit(1);
        if (restRows.length === 0) return res.status(404).json({ error: 'Restaurant not found' });
        if (!isAdmin && restRows[0].ownerUid !== req.user!.uid) {
          return res.status(403).json({ error: 'Forbidden' });
        }
        targetRest = restRows[0];
      }

      const [ownedStores, riderRows, settingsRow] = await Promise.all([
        isAdmin
          ? Promise.resolve([])
          : db
              .select({ id: restaurants.id })
              .from(restaurants)
              .where(eq(restaurants.ownerUid, req.user!.uid)),
        db
          .select({
            id: riders.id,
            uid: riders.uid,
            restaurantId: riders.restaurantId,
            addedByUid: riders.addedByUid,
            fullName: riders.fullName,
            phone: riders.phone,
            email: riders.email,
            vehicleType: riders.vehicleType,
            zone: riders.zone,
            isAvailable: riders.isAvailable,
            status: riders.status,
            currentLat: riders.currentLat,
            currentLng: riders.currentLng,
            totalDeliveries: riders.totalDeliveries,
          })
          .from(riders)
          .where(eq(riders.status, 'approved')),
        getPlatformSettingsRow(),
      ]);
      const ownedSet = new Set(ownedStores.map((s) => s.id));
      const financialConfig = mergeDeliveryFinancialConfig(
        (settingsRow?.deliveryFinancialConfig as Record<string, unknown> | undefined) || null
      );

      const enriched = riderRows
        .map((r) => {
          const isOwnRider = Boolean(
            (targetRest && r.restaurantId === targetRest.id) ||
              (r.restaurantId && ownedSet.has(r.restaurantId)) ||
              r.addedByUid === req.user!.uid
          );
          const assignedArea =
            isOwnRider || isAdmin
              ? financialConfig.riderAssignedAreas?.[r.uid] || null
              : null;
          return {
            ...r,
            isOwnRider,
            assignedArea,
            distanceKm: targetRest
              ? Math.round(
                  haversineDistanceKm(r.currentLat, r.currentLng, targetRest.lat, targetRest.lng) *
                    100
                ) / 100
              : null,
          };
        })
        .sort((a, b) => {
          if (a.isOwnRider !== b.isOwnRider) return a.isOwnRider ? -1 : 1;
          if (a.isAvailable !== b.isAvailable) return a.isAvailable ? -1 : 1;
          if (a.distanceKm !== null && b.distanceKm !== null) {
            return a.distanceKm - b.distanceKm;
          }
          return b.totalDeliveries - a.totalDeliveries;
        });

      res.json({ riders: enriched });
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Failed to load riders' });
    }
  }
);

// Vendor Direct Delivery Man: restaurant owner directly adds a delivery man to their store fleet
app.post(
  '/api/vendor/riders',
  requireAuth,
  requireRole(['restaurant_owner', 'admin', 'super_admin']),
  async (req: AuthRequest, res) => {
    const check = validateVendorAddRiderPayload(req.body || {});
    if (check.valid === false) {
      return res.status(400).json({ error: check.reason });
    }
    const { restaurantId, fullName, phone, email, password, vehicleType, zone, nidNumber } =
      check.data;

    try {
      const restRows = await db
        .select()
        .from(restaurants)
        .where(eq(restaurants.id, restaurantId))
        .limit(1);
      if (restRows.length === 0) return res.status(404).json({ error: 'Restaurant not found' });
      const rest = restRows[0];
      const isAdmin = req.user!.role === 'super_admin' || req.user!.role === 'admin';
      if (!isAdmin && rest.ownerUid !== req.user!.uid) {
        return res.status(403).json({ error: 'Forbidden: Not owner of this restaurant' });
      }

      const existingUsers = await db
        .select()
        .from(users)
        .where(sql`lower(${users.email}) = ${email}`)
        .limit(1);
      if (
        existingUsers.length > 0 &&
        (existingUsers[0].role === 'admin' || existingUsers[0].role === 'super_admin')
      ) {
        return res.status(409).json({
          error: 'This email belongs to an admin account and cannot be registered as a rider.',
        });
      }

      const riderUid = existingUsers[0]?.uid || `rdr-${crypto.randomBytes(6).toString('hex')}`;

      if (existingUsers.length === 0) {
        await db.insert(users).values({
          uid: riderUid,
          email,
          fullName,
          phone,
          role: 'rider',
        });
      } else if (existingUsers[0].role === 'customer') {
        await db
          .update(users)
          .set({ role: 'rider', fullName, phone, updatedAt: new Date() })
          .where(eq(users.uid, existingUsers[0].uid));
      }

      if (password) {
        await db
          .insert(localCredentials)
          .values({
            email,
            uid: riderUid,
            passwordHash: hashPasswordScrypt(password),
          })
          .onConflictDoUpdate({
            target: localCredentials.email,
            set: { passwordHash: hashPasswordScrypt(password) },
          });
      }

      const upserted = await db
        .insert(riders)
        .values({
          uid: riderUid,
          restaurantId: rest.id,
          addedByUid: req.user!.uid,
          fullName,
          phone,
          email,
          vehicleType,
          nidNumber,
          zone,
          isAvailable: true,
          status: 'approved',
          currentLat: rest.lat,
          currentLng: rest.lng,
          locationUpdatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: riders.uid,
          set: {
            restaurantId: rest.id,
            addedByUid: req.user!.uid,
            fullName,
            phone,
            email,
            vehicleType,
            nidNumber: nidNumber || undefined,
            zone,
            isAvailable: true,
            status: 'approved',
            locationUpdatedAt: new Date(),
          },
        })
        .returning();

      const rawAssignedArea = req.body?.assignedArea;
      let savedAssignedArea: ReturnType<typeof sanitizeRiderAssignedAreaInput> extends infer U
        ? U extends { valid: true; data: infer D }
          ? D | null
          : null
        : null = null;
      if (rawAssignedArea && typeof rawAssignedArea === 'object') {
        const sanitizedArea = sanitizeRiderAssignedAreaInput(riderUid, {
          areaName: rawAssignedArea.areaName || zone,
          areaNameBn: rawAssignedArea.areaNameBn || rawAssignedArea.areaName || zone,
          lat: Number(rawAssignedArea.lat),
          lng: Number(rawAssignedArea.lng),
          radiusMeters: Number(rawAssignedArea.radiusMeters ?? 2000),
          assignedByUid: req.user!.uid,
          assignedByRole: req.user!.role,
        });
        if (sanitizedArea.valid) {
          savedAssignedArea = sanitizedArea.data;
          const settingsRow = await getPlatformSettingsRow();
          if (settingsRow) {
            const currentMerged = mergeDeliveryFinancialConfig(settingsRow.deliveryFinancialConfig);
            const nextConfig = mergeDeliveryFinancialConfig({
              ...currentMerged,
              riderAssignedAreas: {
                ...(currentMerged.riderAssignedAreas || {}),
                [riderUid]: sanitizedArea.data,
              },
            });
            await db
              .update(platformSettings)
              .set({
                deliveryFinancialConfig: nextConfig as unknown as Record<string, unknown>,
                updatedAt: new Date(),
              })
              .where(eq(platformSettings.id, settingsRow.id));
          }
        }
      }

      await db.insert(auditLogs).values({
        actorUid: req.user!.uid,
        action: 'vendor_added_rider',
        targetType: 'rider',
        targetId: String(upserted[0].id),
        details: JSON.stringify({ restaurantId: rest.id, fullName, email, vehicleType, assignedArea: savedAssignedArea }),
      });

      broadcastNotificationEvent({
        recipientUid: riderUid,
        roleTarget: 'rider',
        title: `Added as Rider · ${rest.name}`,
        message: `${rest.name} added you as a delivery rider for ${savedAssignedArea?.areaName || zone}.`,
        type: 'system',
      });

      res.status(201).json({
        rider: {
          ...upserted[0],
          isOwnRider: true,
          assignedArea: savedAssignedArea,
          distanceKm: 0,
        },
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Failed to add delivery man' });
    }
  }
);

app.patch(
  '/api/vendor/riders/:id',
  requireAuth,
  requireRole(['restaurant_owner', 'admin', 'super_admin']),
  async (req: AuthRequest, res) => {
    const riderId = Number(req.params.id);
    if (!Number.isInteger(riderId)) return res.status(400).json({ error: 'Invalid rider ID' });
    const schema = z.object({
      isAvailable: z.boolean().optional(),
      fullName: z.string().trim().min(2).max(100).optional(),
      phone: z.string().trim().min(6).max(30).optional(),
      vehicleType: z.string().trim().min(2).max(60).optional(),
      zone: z.string().trim().min(2).max(120).optional(),
      assignedArea: z
        .object({
          areaName: z.string().trim().min(1).max(80).optional(),
          areaNameBn: z.string().trim().min(1).max(80).optional(),
          lat: z.number().min(-90).max(90),
          lng: z.number().min(-180).max(180),
          radiusMeters: z.number().int().min(300).max(15000).optional(),
        })
        .optional(),
      clearAssignedArea: z.boolean().optional(),
    });
    const parsed = schema.safeParse(req.body || {});
    if (!parsed.success) return res.status(400).json({ error: 'Invalid rider update payload' });

    if (parsed.data.phone !== undefined) {
      const pCheck = validateBangladeshPhone(parsed.data.phone);
      if (pCheck.valid === false) {
        return res.status(400).json({ error: pCheck.reason });
      }
    }

    try {
      const existing = await db.select().from(riders).where(eq(riders.id, riderId)).limit(1);
      if (existing.length === 0) return res.status(404).json({ error: 'Rider not found' });
      const row = existing[0];

      const isAdmin = req.user!.role === 'super_admin' || req.user!.role === 'admin';
      let ownsRest = row.addedByUid === req.user!.uid;
      if (!ownsRest && row.restaurantId) {
        const restRows = await db
          .select({ ownerUid: restaurants.ownerUid })
          .from(restaurants)
          .where(eq(restaurants.id, row.restaurantId))
          .limit(1);
        ownsRest = restRows[0]?.ownerUid === req.user!.uid;
      }
      if (!isAdmin && !ownsRest) {
        return res.status(403).json({
          error: 'Only riders added to your own restaurant can be modified here.',
        });
      }

      const d = parsed.data;
      let savedAssignedArea: ReturnType<typeof sanitizeRiderAssignedAreaInput> extends infer U
        ? U extends { valid: true; data: infer D }
          ? D | null
          : null
        : null = null;
      let nextFinancialConfig: ReturnType<typeof mergeDeliveryFinancialConfig> | null = null;
      let nextZone = d.zone ?? row.zone;

      if (d.assignedArea || d.clearAssignedArea) {
        const settingsRow = await getPlatformSettingsRow();
        if (settingsRow) {
          const currentMerged = mergeDeliveryFinancialConfig(settingsRow.deliveryFinancialConfig);
          const nextAreas = { ...(currentMerged.riderAssignedAreas || {}) };
          if (d.clearAssignedArea) {
            delete nextAreas[row.uid];
          } else if (d.assignedArea) {
            const sanitized = sanitizeRiderAssignedAreaInput(row.uid, {
              areaName: d.assignedArea.areaName || d.zone || row.zone,
              areaNameBn: d.assignedArea.areaNameBn || d.assignedArea.areaName || d.zone || row.zone,
              lat: d.assignedArea.lat,
              lng: d.assignedArea.lng,
              radiusMeters: d.assignedArea.radiusMeters ?? 2000,
              assignedByUid: req.user!.uid,
              assignedByRole: req.user!.role,
            });
            if (sanitized.valid === false) {
              return res.status(400).json({ error: sanitized.reason });
            }
            nextAreas[row.uid] = sanitized.data;
            savedAssignedArea = sanitized.data;
            nextZone = sanitized.data.areaName;
          }
          nextFinancialConfig = mergeDeliveryFinancialConfig({
            ...currentMerged,
            riderAssignedAreas: nextAreas,
          });
          await db
            .update(platformSettings)
            .set({
              deliveryFinancialConfig: nextFinancialConfig as unknown as Record<string, unknown>,
              updatedAt: new Date(),
            })
            .where(eq(platformSettings.id, settingsRow.id));
        }
      }

      const updated = await db
        .update(riders)
        .set({
          isAvailable: d.isAvailable ?? row.isAvailable,
          fullName: d.fullName ?? row.fullName,
          phone: d.phone ?? row.phone,
          vehicleType: d.vehicleType ?? row.vehicleType,
          zone: nextZone,
        })
        .where(eq(riders.id, riderId))
        .returning();

      if (savedAssignedArea) {
        await db.insert(auditLogs).values({
          actorUid: req.user!.uid,
          action: 'vendor_updated_rider_area',
          targetType: 'rider',
          targetId: String(riderId),
          details: JSON.stringify(savedAssignedArea),
        });
        broadcastNotificationEvent({
          recipientUid: row.uid,
          roleTarget: 'rider',
          title: `Delivery Area Updated · ${savedAssignedArea.areaName}`,
          message: `Your delivery map area is now ${savedAssignedArea.areaName} (${(savedAssignedArea.radiusMeters / 1000).toFixed(1)} km).`,
          type: 'system',
        });
      }

      res.json({
        rider: {
          ...updated[0],
          isOwnRider: true,
          assignedArea:
            savedAssignedArea ??
            nextFinancialConfig?.riderAssignedAreas?.[row.uid] ??
            null,
        },
        ...(nextFinancialConfig ? { deliveryFinancialConfig: nextFinancialConfig } : {}),
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Failed to update rider' });
    }
  }
);

app.delete(
  '/api/vendor/riders/:id',
  requireAuth,
  requireRole(['restaurant_owner', 'admin', 'super_admin']),
  async (req: AuthRequest, res) => {
    const riderId = Number(req.params.id);
    if (!Number.isInteger(riderId)) return res.status(400).json({ error: 'Invalid rider ID' });
    try {
      const existing = await db.select().from(riders).where(eq(riders.id, riderId)).limit(1);
      if (existing.length === 0) return res.status(404).json({ error: 'Rider not found' });
      const row = existing[0];

      const isAdmin = req.user!.role === 'super_admin' || req.user!.role === 'admin';
      let ownsRest = row.addedByUid === req.user!.uid;
      if (!ownsRest && row.restaurantId) {
        const restRows = await db
          .select({ ownerUid: restaurants.ownerUid })
          .from(restaurants)
          .where(eq(restaurants.id, row.restaurantId))
          .limit(1);
        ownsRest = restRows[0]?.ownerUid === req.user!.uid;
      }
      if (!isAdmin && !ownsRest) {
        return res.status(403).json({ error: 'Forbidden: Rider does not belong to your restaurant' });
      }

      await db.delete(riders).where(eq(riders.id, riderId));
      res.json({ deleted: true });
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Failed to remove rider' });
    }
  }
);

// Vendor Dispatch: assign or auto-pick nearest rider to restaurant's order
app.post(
  '/api/vendor/orders/:id/assign-rider',
  requireAuth,
  requireRole(['restaurant_owner', 'admin', 'super_admin']),
  async (req: AuthRequest, res) => {
    const orderId = parsePositiveIntId(req.params.id);
    const schema = z.object({
      riderUid: z.string().trim().max(120).nullable().optional(),
      autoAssignNearest: z.boolean().optional(),
      note: z.string().trim().max(240).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!orderId || !parsed.success) {
      return res.status(400).json({ error: 'Invalid rider assignment request' });
    }

    try {
      const orderRows = await db.select().from(orders).where(eq(orders.id, orderId)).limit(1);
      if (orderRows.length === 0) return res.status(404).json({ error: 'Order not found' });
      const order = orderRows[0];

      const restRows = await db
        .select()
        .from(restaurants)
        .where(eq(restaurants.id, order.restaurantId))
        .limit(1);
      if (restRows.length === 0) return res.status(404).json({ error: 'Restaurant not found' });
      const rest = restRows[0];

      const isAdmin = req.user!.role === 'super_admin' || req.user!.role === 'admin';
      if (!isAdmin && rest.ownerUid !== req.user!.uid) {
        return res.status(403).json({ error: 'Forbidden: Order belongs to another restaurant' });
      }

      if (order.status === 'delivered' || order.status === 'cancelled') {
        return res.status(400).json({
          error: `Cannot assign rider to a ${order.status} order.`,
        });
      }
      if (order.status === 'picked_up' || order.status === 'on_the_way') {
        return res.status(409).json({
          error: 'Cannot reassign or unassign rider after food has already been picked up.',
        });
      }

      const prepaidAssignCheck = canVendorProcessPrepaidOrder({
        paymentMethod: order.paymentMethod,
        paymentStatus: order.paymentStatus,
        paymentSplitMode: order.paymentSplitMode,
        nextStatus: 'rider_assigned',
      });
      if (!prepaidAssignCheck.allowed) {
        return res.status(400).json({ error: prepaidAssignCheck.reason });
      }

      let nextRiderUid: string | null = order.riderUid || null;
      let nextRiderName: string | null = order.riderName || null;
      let assignedRiderPhone = '';
      let assignedRiderEmail = '';

      if (parsed.data.autoAssignNearest) {
        const approvedRiders = await db
          .select()
          .from(riders)
          .where(eq(riders.status, 'approved'));
        const picked = pickNearestStandbyRider(
          approvedRiders.map((r) => ({
            uid: r.uid,
            fullName: r.fullName,
            phone: r.phone,
            vehicleType: r.vehicleType,
            zone: r.zone,
            isAvailable: r.isAvailable,
            lat: r.currentLat,
            lng: r.currentLng,
            locationUpdatedAt: r.locationUpdatedAt,
          })),
          rest.lat,
          rest.lng
        );
        if (!picked) {
          return res.status(404).json({ error: 'No approved riders available to assign right now.' });
        }
        nextRiderUid = picked.rider.uid;
        nextRiderName = picked.rider.fullName;
        assignedRiderPhone = picked.rider.phone;
        assignedRiderEmail = approvedRiders.find((r) => r.uid === picked.rider.uid)?.email || '';
      } else if (parsed.data.riderUid === null || parsed.data.riderUid === '') {
        nextRiderUid = null;
        nextRiderName = null;
      } else if (parsed.data.riderUid) {
        const riderRows = await db
          .select()
          .from(riders)
          .where(eq(riders.uid, parsed.data.riderUid))
          .limit(1);
        if (riderRows.length === 0) {
          return res.status(404).json({ error: 'Selected rider not found' });
        }
        if (riderRows[0].status !== 'approved') {
          return res.status(400).json({ error: 'Selected rider is pending Admin approval and cannot be assigned yet.' });
        }
        nextRiderUid = riderRows[0].uid;
        nextRiderName = riderRows[0].fullName;
        assignedRiderPhone = riderRows[0].phone;
        assignedRiderEmail = riderRows[0].email || '';
      }

      const shouldMoveToAssigned =
        Boolean(nextRiderUid) &&
        ['confirmed', 'accepted', 'preparing', 'ready'].includes(order.status);
      const nextStatus: OrderStatus = shouldMoveToAssigned
        ? 'rider_assigned'
        : (order.status as OrderStatus);

      const updated = await db
        .update(orders)
        .set({
          riderUid: nextRiderUid,
          riderName: nextRiderName,
          status: nextStatus,
          deliveryMode: nextRiderUid ? 'platform' : order.deliveryMode,
          deliveryProvider: nextRiderUid ? 'Foodron Rider' : order.deliveryProvider,
          updatedAt: new Date(),
        })
        .where(eq(orders.id, order.id))
        .returning();

      const statusNote =
        parsed.data.note?.trim() ||
        (nextRiderName
          ? `Rider ${nextRiderName} assigned by ${order.restaurantName}`
          : `Rider unassigned by ${order.restaurantName}`);

      await db.insert(orderStatusHistory).values({
        orderId: order.id,
        status: nextStatus,
        note: statusNote,
        actorUid: req.user!.uid,
      });

      await db.insert(notifications).values({
        recipientUid: order.customerUid,
        roleTarget: 'customer',
        title: nextRiderName
          ? `Rider Assigned · ${order.orderNumber}`
          : `Order Updated · ${order.orderNumber}`,
        message: nextRiderName
          ? `${nextRiderName} is assigned to pick up your order from ${order.restaurantName}.`
          : statusNote,
        type: 'order',
        relatedOrderId: order.id,
      });

      if (nextRiderUid) {
        await db.insert(notifications).values({
          recipientUid: nextRiderUid,
          roleTarget: 'rider',
          title: `Delivery Assigned · ${order.orderNumber}`,
          message: `Pickup at ${order.restaurantName} → Dropoff ${order.deliveryArea}`,
          type: 'order',
          relatedOrderId: order.id,
        });
      }

      const recipientEmail = await resolveCustomerEmailForOrder(
        updated[0].customerEmail,
        updated[0].customerUid
      );
      if (recipientEmail) {
        await sendAndLogOrderTrackingEmail({
          origin: getRequestOrigin(req),
          orderId: updated[0].id,
          orderNumber: updated[0].orderNumber,
          trackingToken: updated[0].trackingToken,
          customerName: updated[0].customerName,
          customerEmail: recipientEmail,
          restaurantName: updated[0].restaurantName,
          deliveryArea: updated[0].deliveryArea,
          deliveryAddress: updated[0].deliveryAddress,
          subtotal: updated[0].subtotal,
          discountAmount: updated[0].discountAmount,
          couponCode: updated[0].couponCode,
          deliveryFee: updated[0].deliveryFee,
          serviceFee: updated[0].serviceFee,
          taxAmount: updated[0].taxAmount,
          totalAmount: updated[0].totalAmount,
          paymentMethod: updated[0].paymentMethod,
          paymentStatus: updated[0].paymentStatus,
          paymentSplitMode: updated[0].paymentSplitMode,
          onlineFoodPaidAmount: updated[0].onlineFoodPaidAmount,
          cashDueToRider: updated[0].cashDueToRider,
          status: updated[0].status,
          statusEvent: updated[0].status,
          statusNote,
          riderName: updated[0].riderName,
          riderPhone: assignedRiderPhone || null,
          etaMinutes: updated[0].estimatedMinutes,
          createdAt: updated[0].createdAt,
          items: updated[0].itemsSnapshotJson,
        }).catch(() => null);
      }

      if (nextRiderUid && assignedRiderEmail && nextRiderName) {
        await sendRiderAssignmentEmail({
          origin: getRequestOrigin(req),
          orderId: updated[0].id,
          orderNumber: updated[0].orderNumber,
          trackingToken: updated[0].trackingToken,
          riderName: nextRiderName,
          riderEmail: assignedRiderEmail,
          riderPhone: assignedRiderPhone || null,
          restaurantName: updated[0].restaurantName,
          restaurantArea: rest.area,
          restaurantAddress: rest.address,
          customerName: updated[0].customerName,
          customerPhone: updated[0].customerPhone,
          deliveryArea: updated[0].deliveryArea,
          deliveryAddress: updated[0].deliveryAddress,
          paymentMethod: updated[0].paymentMethod,
          paymentStatus: updated[0].paymentStatus,
          paymentSplitMode: updated[0].paymentSplitMode,
          totalAmount: updated[0].totalAmount,
          cashDueToRider: updated[0].cashDueToRider,
          riderEarningAmount: updated[0].riderEarningAmount,
          etaMinutes: updated[0].estimatedMinutes,
          items: updated[0].itemsSnapshotJson,
        }).catch(() => null);
      }

      broadcastOrderEvent('order:updated', {
        orderId: updated[0].id,
        orderNumber: updated[0].orderNumber,
        restaurantId: updated[0].restaurantId,
        restaurantName: updated[0].restaurantName,
        restaurantOwnerUid: rest.ownerUid,
        customerUid: updated[0].customerUid,
        customerName: updated[0].customerName,
        riderUid: updated[0].riderUid,
        riderName: updated[0].riderName,
        status: updated[0].status,
        deliveryMode: updated[0].deliveryMode,
        deliveryArea: updated[0].deliveryArea,
        totalAmount: updated[0].totalAmount,
      });
      broadcastNotificationEvent({
        recipientUid: order.customerUid,
        roleTarget: 'customer',
        title: `Order ${order.orderNumber}: ${updated[0].status.replace(/_/g, ' ')}`,
        message: statusNote,
        type: 'order',
        relatedOrderId: order.id,
      });
      if (nextRiderUid) {
        broadcastNotificationEvent({
          recipientUid: nextRiderUid,
          roleTarget: 'rider',
          title: `New Delivery · ${order.orderNumber}`,
          message: `Pickup from ${order.restaurantName} (${order.deliveryArea})`,
          type: 'order',
          relatedOrderId: order.id,
        });
      }

      res.json({ order: updated[0] });
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Failed to assign rider' });
    }
  }
);

// ---------- Restaurant Rider Job Board & Applications ----------

app.get('/api/rider-jobs', async (_req, res) => {
  try {
    const jobs = await db
      .select({
        id: riderJobs.id,
        restaurantId: riderJobs.restaurantId,
        restaurantName: riderJobs.restaurantName,
        ownerUid: riderJobs.ownerUid,
        title: riderJobs.title,
        titleBn: riderJobs.titleBn,
        zone: riderJobs.zone,
        vehicleType: riderJobs.vehicleType,
        salaryRange: riderJobs.salaryRange,
        shiftHours: riderJobs.shiftHours,
        vacancies: riderJobs.vacancies,
        description: riderJobs.description,
        isActive: riderJobs.isActive,
        createdAt: riderJobs.createdAt,
        updatedAt: riderJobs.updatedAt,
      })
      .from(riderJobs)
      .innerJoin(restaurants, eq(riderJobs.restaurantId, restaurants.id))
      .where(and(eq(riderJobs.isActive, true), eq(restaurants.status, 'approved')))
      .orderBy(desc(riderJobs.createdAt));

    res.json({ jobs });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to load rider jobs' });
  }
});

app.post('/api/rider-jobs/:id/apply', optionalAuth, async (req: AuthRequest, res) => {
  const jobId = Number(req.params.id);
  const schema = z.object({
    fullName: z.string().trim().min(2).max(100),
    phone: z.string().trim().min(6).max(30),
    email: z.string().trim().email(),
    vehicleType: z.string().trim().min(2).max(50).default('Motorbike'),
    zone: z.string().trim().min(2).max(120),
    nidNumber: z.string().trim().max(50).optional().default(''),
    experienceNote: z.string().trim().max(400).optional().default(''),
  });
  const parsed = schema.safeParse(req.body);
  if (!Number.isInteger(jobId) || !parsed.success) {
    return res.status(400).json({
      error: parsed.success ? 'Invalid job ID' : parsed.error.issues[0]?.message || 'Invalid application',
    });
  }
  const jobPhoneCheck = validateBangladeshPhone(parsed.data.phone);
  if (jobPhoneCheck.valid === false) {
    return res.status(400).json({ error: jobPhoneCheck.reason });
  }
  const jobNidCheck = validateBangladeshNid(parsed.data.nidNumber, { required: true });
  if (jobNidCheck.valid === false) {
    return res.status(400).json({ error: jobNidCheck.reason });
  }

  try {
    const jobRows = await db.select().from(riderJobs).where(eq(riderJobs.id, jobId)).limit(1);
    if (jobRows.length === 0 || !jobRows[0].isActive) {
      return res.status(404).json({ error: 'This rider job post is no longer open.' });
    }
    const job = jobRows[0];

    const inserted = await db
      .insert(riderJobApplications)
      .values({
        jobId: job.id,
        restaurantId: job.restaurantId,
        applicantUid: req.user?.uid || '',
        fullName: parsed.data.fullName,
        phone: jobPhoneCheck.normalized,
        email: parsed.data.email.toLowerCase(),
        vehicleType: parsed.data.vehicleType,
        zone: parsed.data.zone,
        nidNumber: jobNidCheck.normalized,
        experienceNote: parsed.data.experienceNote,
        status: 'pending',
      })
      .returning();

    await db.insert(notifications).values({
      recipientUid: job.ownerUid,
      roleTarget: 'restaurant_owner',
      title: `New Rider Applicant · ${job.restaurantName}`,
      message: `${parsed.data.fullName} (${parsed.data.vehicleType}) applied for "${job.title}".`,
      type: 'system',
    });

    broadcastNotificationEvent({
      recipientUid: job.ownerUid,
      roleTarget: 'restaurant_owner',
      title: `New Rider Applicant · ${job.restaurantName}`,
      message: `${parsed.data.fullName} applied for ${job.title}`,
      type: 'system',
    });

    res.status(201).json({ application: inserted[0] });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to submit rider application' });
  }
});

app.get(
  '/api/vendor/rider-jobs',
  requireAuth,
  requireRole(['restaurant_owner', 'admin', 'super_admin']),
  async (req: AuthRequest, res) => {
    try {
      const isAdmin = req.user!.role === 'super_admin' || req.user!.role === 'admin';
      const reqRestId = Number(req.query.restaurantId);
      const owned = isAdmin
        ? await db.select().from(restaurants)
        : await db.select().from(restaurants).where(eq(restaurants.ownerUid, req.user!.uid));

      let targetIds = owned.map((r) => r.id);
      if (Number.isInteger(reqRestId) && reqRestId > 0) {
        if (!isAdmin && !targetIds.includes(reqRestId)) {
          return res.status(403).json({ error: 'Forbidden' });
        }
        targetIds = [reqRestId];
      }

      if (targetIds.length === 0) {
        return res.json({ jobs: [], applications: [] });
      }

      const [jobs, applications] = await Promise.all([
        db
          .select()
          .from(riderJobs)
          .where(inArray(riderJobs.restaurantId, targetIds))
          .orderBy(desc(riderJobs.createdAt)),
        db
          .select()
          .from(riderJobApplications)
          .where(inArray(riderJobApplications.restaurantId, targetIds))
          .orderBy(desc(riderJobApplications.createdAt)),
      ]);

      res.json({ jobs, applications });
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Failed to load restaurant rider jobs' });
    }
  }
);

app.post(
  '/api/vendor/rider-jobs',
  requireAuth,
  requireRole(['restaurant_owner', 'admin', 'super_admin']),
  async (req: AuthRequest, res) => {
    const check = validateRiderJobPayload(req.body || {});
    if (check.valid === false) {
      return res.status(400).json({ error: check.reason });
    }

    try {
      const restRows = await db
        .select()
        .from(restaurants)
        .where(eq(restaurants.id, check.data.restaurantId))
        .limit(1);
      if (restRows.length === 0) return res.status(404).json({ error: 'Restaurant not found' });
      const rest = restRows[0];

      const isAdmin = req.user!.role === 'super_admin' || req.user!.role === 'admin';
      if (!isAdmin && rest.ownerUid !== req.user!.uid) {
        return res.status(403).json({ error: 'Forbidden: Not owner of this restaurant' });
      }

      const inserted = await db
        .insert(riderJobs)
        .values({
          restaurantId: rest.id,
          restaurantName: rest.name,
          ownerUid: rest.ownerUid,
          title: check.data.title,
          titleBn: check.data.titleBn,
          zone: check.data.zone,
          vehicleType: check.data.vehicleType,
          salaryRange: check.data.salaryRange,
          shiftHours: check.data.shiftHours,
          vacancies: check.data.vacancies,
          description: check.data.description,
          isActive: true,
        })
        .returning();

      res.status(201).json({ job: inserted[0] });
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Failed to publish rider job' });
    }
  }
);

app.patch(
  '/api/vendor/rider-jobs/:id',
  requireAuth,
  requireRole(['restaurant_owner', 'admin', 'super_admin']),
  async (req: AuthRequest, res) => {
    const jobId = Number(req.params.id);
    if (!Number.isInteger(jobId)) return res.status(400).json({ error: 'Invalid job ID' });

    const schema = z.object({
      isActive: z.boolean().optional(),
      title: z.string().trim().min(3).max(120).optional(),
      titleBn: z.string().trim().min(2).max(120).optional(),
      zone: z.string().trim().min(2).max(120).optional(),
      vehicleType: z.string().trim().min(2).max(60).optional(),
      salaryRange: z.string().trim().min(2).max(80).optional(),
      shiftHours: z.string().trim().min(2).max(80).optional(),
      vacancies: z.number().int().min(1).max(100).optional(),
      description: z.string().max(2000).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid job update' });

    try {
      const rows = await db.select().from(riderJobs).where(eq(riderJobs.id, jobId)).limit(1);
      if (rows.length === 0) return res.status(404).json({ error: 'Rider job not found' });

      const restRows = await db
        .select()
        .from(restaurants)
        .where(eq(restaurants.id, rows[0].restaurantId))
        .limit(1);
      const isAdmin = req.user!.role === 'super_admin' || req.user!.role === 'admin';
      if (!isAdmin && restRows[0]?.ownerUid !== req.user!.uid) {
        return res.status(403).json({ error: 'Forbidden' });
      }

      const d = parsed.data;
      const updated = await db
        .update(riderJobs)
        .set({
          isActive: d.isActive ?? rows[0].isActive,
          title: d.title ?? rows[0].title,
          titleBn: d.titleBn ?? rows[0].titleBn,
          zone: d.zone ?? rows[0].zone,
          vehicleType: d.vehicleType ?? rows[0].vehicleType,
          salaryRange: d.salaryRange ?? rows[0].salaryRange,
          shiftHours: d.shiftHours ?? rows[0].shiftHours,
          vacancies: d.vacancies ?? rows[0].vacancies,
          description: d.description ?? rows[0].description,
          updatedAt: new Date(),
        })
        .where(eq(riderJobs.id, jobId))
        .returning();

      res.json({ job: updated[0] });
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Failed to update rider job' });
    }
  }
);

app.delete(
  '/api/vendor/rider-jobs/:id',
  requireAuth,
  requireRole(['restaurant_owner', 'admin', 'super_admin']),
  async (req: AuthRequest, res) => {
    const jobId = Number(req.params.id);
    if (!Number.isInteger(jobId)) return res.status(400).json({ error: 'Invalid job ID' });

    try {
      const rows = await db.select().from(riderJobs).where(eq(riderJobs.id, jobId)).limit(1);
      if (rows.length === 0) return res.status(404).json({ error: 'Rider job not found' });

      const restRows = await db
        .select()
        .from(restaurants)
        .where(eq(restaurants.id, rows[0].restaurantId))
        .limit(1);
      const isAdmin = req.user!.role === 'super_admin' || req.user!.role === 'admin';
      if (!isAdmin && restRows[0]?.ownerUid !== req.user!.uid) {
        return res.status(403).json({ error: 'Forbidden' });
      }

      await db.delete(riderJobs).where(eq(riderJobs.id, jobId));
      res.json({ deleted: true });
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Failed to delete rider job' });
    }
  }
);

app.patch(
  '/api/vendor/rider-applications/:id',
  requireAuth,
  requireRole(['restaurant_owner', 'admin', 'super_admin']),
  async (req: AuthRequest, res) => {
    const appId = Number(req.params.id);
    const schema = z.object({
      status: z.enum(['pending', 'hired', 'rejected']),
    });
    const parsed = schema.safeParse(req.body);
    if (!Number.isInteger(appId) || !parsed.success) {
      return res.status(400).json({ error: 'Invalid rider application update' });
    }

    try {
      const appRows = await db
        .select()
        .from(riderJobApplications)
        .where(eq(riderJobApplications.id, appId))
        .limit(1);
      if (appRows.length === 0) return res.status(404).json({ error: 'Application not found' });
      const appRow = appRows[0];

      const restRows = await db
        .select()
        .from(restaurants)
        .where(eq(restaurants.id, appRow.restaurantId))
        .limit(1);
      const rest = restRows[0];
      const isAdmin = req.user!.role === 'super_admin' || req.user!.role === 'admin';
      if (!isAdmin && rest?.ownerUid !== req.user!.uid) {
        return res.status(403).json({ error: 'Forbidden' });
      }

      const updated = await db
        .update(riderJobApplications)
        .set({
          status: parsed.data.status,
          updatedAt: new Date(),
        })
        .where(eq(riderJobApplications.id, appId))
        .returning();

      if (parsed.data.status === 'hired') {
        const emailLower = appRow.email.trim().toLowerCase();
        const existingUsers = await db
          .select()
          .from(users)
          .where(sql`lower(${users.email}) = ${emailLower}`)
          .limit(1);

        let riderUid = appRow.applicantUid?.trim() || existingUsers[0]?.uid || '';
        if (!riderUid) {
          riderUid = `rdr-${crypto.randomBytes(6).toString('hex')}`;
        }

        if (existingUsers.length === 0) {
          await db.insert(users).values({
            uid: riderUid,
            email: emailLower,
            fullName: appRow.fullName,
            phone: appRow.phone,
            role: 'rider',
          });
        } else if (existingUsers[0].role === 'customer') {
          await db
            .update(users)
            .set({ role: 'rider', fullName: appRow.fullName, phone: appRow.phone })
            .where(eq(users.uid, existingUsers[0].uid));
        }

        await db
          .insert(riders)
          .values({
            uid: riderUid,
            restaurantId: appRow.restaurantId,
            addedByUid: req.user!.uid,
            fullName: appRow.fullName,
            phone: appRow.phone,
            email: emailLower,
            vehicleType: appRow.vehicleType,
            zone: appRow.zone,
            nidNumber: appRow.nidNumber || '',
            currentLat: rest?.lat ?? 23.7949,
            currentLng: rest?.lng ?? 90.4043,
            isAvailable: true,
            status: 'approved',
          })
          .onConflictDoUpdate({
            target: riders.uid,
            set: {
              restaurantId: appRow.restaurantId,
              addedByUid: req.user!.uid,
              fullName: appRow.fullName,
              phone: appRow.phone,
              vehicleType: appRow.vehicleType,
              zone: appRow.zone,
              isAvailable: true,
              status: 'approved',
            },
          });

        await db.insert(notifications).values({
          recipientUid: riderUid,
          roleTarget: 'rider',
          title: `Hired by ${rest?.name || 'Restaurant'}!`,
          message: `You are now an approved rider for ${rest?.name || 'Foodron BD'}. Open Rider Portal to start deliveries.`,
          type: 'system',
        });

        broadcastNotificationEvent({
          recipientUid: riderUid,
          roleTarget: 'rider',
          title: `Rider Application Hired · ${rest?.name || 'Foodron BD'}`,
          message: `You have been hired as a delivery rider!`,
          type: 'system',
        });
      }

      res.json({ application: updated[0] });
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Failed to update rider application' });
    }
  }
);

// ---------- Vendor ↔ Admin Live Messaging ----------

app.get(
  '/api/messages/vendor-admin',
  requireAuth,
  requireRole(['restaurant_owner', 'admin', 'super_admin']),
  async (req: AuthRequest, res) => {
    try {
      const isAdmin = req.user!.role === 'super_admin' || req.user!.role === 'admin';
      const reqRestId = Number(req.query.restaurantId);

      const accessibleRestaurants = isAdmin
        ? await db.select().from(restaurants).orderBy(asc(restaurants.id))
        : await db
            .select()
            .from(restaurants)
            .where(eq(restaurants.ownerUid, req.user!.uid))
            .orderBy(asc(restaurants.id));

      const allowedIds = accessibleRestaurants.map((r) => r.id);
      if (Number.isInteger(reqRestId) && reqRestId > 0) {
        if (!isAdmin && !allowedIds.includes(reqRestId)) {
          return res.status(403).json({ error: 'Forbidden' });
        }
      }

      const queryIds =
        Number.isInteger(reqRestId) && reqRestId > 0 ? [reqRestId] : allowedIds;

      const messages =
        queryIds.length > 0
          ? await db
              .select()
              .from(vendorAdminMessages)
              .where(inArray(vendorAdminMessages.restaurantId, queryIds))
              .orderBy(asc(vendorAdminMessages.createdAt))
          : [];

      const threadMap = new Map<
        number,
        {
          restaurantId: number;
          restaurantName: string;
          ownerUid: string;
          lastMessage: string;
          lastSenderRole: string;
          lastAt: string;
          unreadForAdmin: number;
          unreadForVendor: number;
        }
      >();

      for (const r of accessibleRestaurants) {
        threadMap.set(r.id, {
          restaurantId: r.id,
          restaurantName: r.name,
          ownerUid: r.ownerUid,
          lastMessage: '',
          lastSenderRole: '',
          lastAt: '',
          unreadForAdmin: 0,
          unreadForVendor: 0,
        });
      }

      for (const msg of messages) {
        const cur = threadMap.get(msg.restaurantId) || {
          restaurantId: msg.restaurantId,
          restaurantName: msg.restaurantName,
          ownerUid: msg.ownerUid,
          lastMessage: '',
          lastSenderRole: '',
          lastAt: '',
          unreadForAdmin: 0,
          unreadForVendor: 0,
        };
        cur.lastMessage = msg.message;
        cur.lastSenderRole = msg.senderRole;
        cur.lastAt = new Date(msg.createdAt).toISOString();
        if (!msg.isReadByAdmin) cur.unreadForAdmin += 1;
        if (!msg.isReadByVendor) cur.unreadForVendor += 1;
        threadMap.set(msg.restaurantId, cur);
      }

      const threads = Array.from(threadMap.values()).sort((a, b) => {
        if (a.lastAt && b.lastAt) return b.lastAt.localeCompare(a.lastAt);
        if (a.lastAt) return -1;
        if (b.lastAt) return 1;
        return a.restaurantId - b.restaurantId;
      });

      res.json({ messages, threads });
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Failed to load messages' });
    }
  }
);

app.post(
  '/api/messages/vendor-admin',
  requireAuth,
  requireRole(['restaurant_owner', 'admin', 'super_admin']),
  async (req: AuthRequest, res) => {
    const schema = z.object({
      restaurantId: z.number().int().positive(),
      message: z.string().trim().min(1, 'Message cannot be empty').max(1200),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid message' });
    }

    try {
      const restRows = await db
        .select()
        .from(restaurants)
        .where(eq(restaurants.id, parsed.data.restaurantId))
        .limit(1);
      if (restRows.length === 0) return res.status(404).json({ error: 'Restaurant not found' });
      const rest = restRows[0];

      const isAdmin = req.user!.role === 'super_admin' || req.user!.role === 'admin';
      if (!isAdmin && rest.ownerUid !== req.user!.uid) {
        return res.status(403).json({ error: 'Forbidden: Not owner of this restaurant' });
      }

      const inserted = await db
        .insert(vendorAdminMessages)
        .values({
          restaurantId: rest.id,
          restaurantName: rest.name,
          ownerUid: rest.ownerUid,
          senderUid: req.user!.uid,
          senderName: req.user!.fullName,
          senderRole: req.user!.role,
          message: parsed.data.message,
          isReadByAdmin: isAdmin,
          isReadByVendor: !isAdmin,
        })
        .returning();

      const saved = inserted[0];
      if (isAdmin) {
        await db.insert(notifications).values({
          recipientUid: rest.ownerUid,
          roleTarget: 'restaurant_owner',
          title: `Message from Admin · ${rest.name}`,
          message: parsed.data.message.slice(0, 140),
          type: 'system',
        });
        broadcastNotificationEvent({
          recipientUid: rest.ownerUid,
          roleTarget: 'restaurant_owner',
          title: `Message from Admin · ${rest.name}`,
          message: parsed.data.message.slice(0, 140),
          type: 'system',
        });
      } else {
        await db.insert(notifications).values({
          recipientUid: 'demo-admin-uid',
          roleTarget: 'super_admin',
          title: `Vendor Message · ${rest.name}`,
          message: parsed.data.message.slice(0, 140),
          type: 'system',
        });
        broadcastNotificationEvent({
          recipientUid: 'role-super_admin',
          roleTarget: 'super_admin',
          title: `Vendor Message · ${rest.name}`,
          message: parsed.data.message.slice(0, 140),
          type: 'system',
        });
      }

      broadcastVendorAdminMessage({
        id: saved.id,
        restaurantId: saved.restaurantId,
        restaurantName: saved.restaurantName,
        ownerUid: saved.ownerUid,
        senderUid: saved.senderUid,
        senderName: saved.senderName,
        senderRole: saved.senderRole,
        message: saved.message,
        createdAt: new Date(saved.createdAt).toISOString(),
      });

      res.status(201).json({ message: saved });
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Failed to send message' });
    }
  }
);

app.patch(
  '/api/messages/vendor-admin/read',
  requireAuth,
  requireRole(['restaurant_owner', 'admin', 'super_admin']),
  async (req: AuthRequest, res) => {
    const schema = z.object({
      restaurantId: z.number().int().positive(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid restaurantId' });

    try {
      const restRows = await db
        .select()
        .from(restaurants)
        .where(eq(restaurants.id, parsed.data.restaurantId))
        .limit(1);
      if (restRows.length === 0) return res.status(404).json({ error: 'Restaurant not found' });

      const isAdmin = req.user!.role === 'super_admin' || req.user!.role === 'admin';
      if (!isAdmin && restRows[0].ownerUid !== req.user!.uid) {
        return res.status(403).json({ error: 'Forbidden' });
      }

      if (isAdmin) {
        await db
          .update(vendorAdminMessages)
          .set({ isReadByAdmin: true })
          .where(eq(vendorAdminMessages.restaurantId, parsed.data.restaurantId));
      } else {
        await db
          .update(vendorAdminMessages)
          .set({ isReadByVendor: true })
          .where(eq(vendorAdminMessages.restaurantId, parsed.data.restaurantId));
      }

      res.json({ ok: true });
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Failed to mark messages read' });
    }
  }
);

app.post(
  '/api/vendor/payouts',
  requireAuth,
  requireRole(['restaurant_owner', 'admin', 'super_admin']),
  async (req: AuthRequest, res) => {
    const schema = z.object({
      restaurantId: z.number().int().positive(),
      amount: z.number().int().positive(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid payout request' });

    try {
      const restRows = await db
        .select()
        .from(restaurants)
        .where(eq(restaurants.id, parsed.data.restaurantId))
        .limit(1);
      if (restRows.length === 0) return res.status(404).json({ error: 'Restaurant not found' });
      const rest = restRows[0];
      const isAdmin = req.user!.role === 'super_admin' || req.user!.role === 'admin';
      if (!isAdmin && rest.ownerUid !== req.user!.uid) {
        return res.status(403).json({ error: 'Forbidden' });
      }

      const inserted = await db
        .insert(restaurantPayouts)
        .values({
          restaurantId: rest.id,
          restaurantName: rest.name,
          amount: parsed.data.amount,
          method: rest.payoutMethod,
          accountNumber: rest.payoutAccount || rest.phone,
          status: 'pending',
        })
        .returning();

      const payoutReqTitle = `Payout Request · ৳${parsed.data.amount.toLocaleString('en-US')}`;
      const payoutReqMsg = `${rest.name} requested ৳${parsed.data.amount.toLocaleString('en-US')} payout via ${rest.payoutMethod.toUpperCase()}.`;
      await db.insert(notifications).values({
        recipientUid: 'demo-admin-uid',
        roleTarget: 'super_admin',
        title: payoutReqTitle,
        message: payoutReqMsg,
        type: 'system',
      });
      broadcastNotificationEvent({
        recipientUid: 'role-super_admin',
        roleTarget: 'super_admin',
        title: payoutReqTitle,
        message: payoutReqMsg,
        type: 'system',
      });

      res.status(201).json({ payout: inserted[0] });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  }
);

// ---------- Delivery Rider Routes ----------

// Open public Rider Job Application & activation anywhere in Bangladesh
app.post(
  '/api/riders/apply',
  createRateLimitMiddleware('rider_apply', 10, 10 * 60 * 1000),
  optionalAuth,
  async (req: AuthRequest, res) => {
  const schema = z.object({
    fullName: z.string().trim().min(2).max(100),
    phone: z.string().trim().min(6).max(30),
    email: z.string().trim().email(),
    password: z.string().min(6).max(128).optional().or(z.literal('')),
    vehicleType: z.string().trim().min(2).max(40).default('Motorbike'),
    zone: z.string().trim().min(2).max(120),
    nidNumber: z.string().trim().max(50).optional().default(''),
    avatarUrl: z.string().trim().max(600_000).optional().default(''),
    lat: z.number().min(-90).max(90).optional(),
    lng: z.number().min(-180).max(180).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Please complete all rider job application fields.' });
  }
  const cleanAvatarUrl = String(parsed.data.avatarUrl || '').trim();
  if (!cleanAvatarUrl || !isValidMediaOrProofUrl(cleanAvatarUrl)) {
    return res.status(400).json({
      error: 'A clear profile picture (JPG, PNG, or WebP) is required first for rider security verification.',
    });
  }
  const riderPhoneCheck = validateBangladeshPhone(parsed.data.phone);
  if (riderPhoneCheck.valid === false) {
    return res.status(400).json({ error: riderPhoneCheck.reason });
  }
  const riderNidCheck = validateBangladeshNid(parsed.data.nidNumber, { required: true });
  if (riderNidCheck.valid === false) {
    return res.status(400).json({ error: riderNidCheck.reason });
  }

  const emailLower = parsed.data.email.trim().toLowerCase();
  if (isProtectedSuperAdminEmail(emailLower)) {
    return res.status(409).json({
      error: 'This email belongs to a Super Admin account. Please use a rider email.',
    });
  }

  try {
    const existingUsers = await db
      .select()
      .from(users)
      .where(sql`lower(${users.email}) = ${emailLower}`)
      .limit(1);

    let uid = existingUsers[0]?.uid || '';
    if (existingUsers[0]) {
      if (existingUsers[0].status === 'suspended') {
        return res.status(403).json({ error: 'This account has been suspended by an administrator.' });
      }
      if (['admin', 'super_admin'].includes(existingUsers[0].role)) {
        return res.status(409).json({
          error: 'This email belongs to an Admin account. Please use a separate rider email.',
        });
      }
      const isSameAuthenticatedUser =
        Boolean(req.user) && !req.user!.isSandbox && req.user!.uid === existingUsers[0].uid;
      const credRows = await db
        .select()
        .from(localCredentials)
        .where(eq(localCredentials.email, emailLower))
        .limit(1);
      if (!isSameAuthenticatedUser) {
        if (credRows.length === 0) {
          return res.status(409).json({
            error:
              'An account with this email already exists. Please sign in first to submit a rider application.',
          });
        }
        if (
          !parsed.data.password ||
          !verifyPasswordScrypt(parsed.data.password, credRows[0].passwordHash)
        ) {
          return res.status(401).json({
            error:
              'An account with this email already exists. Please sign in or enter your matching account password.',
          });
        }
      }
      await db
        .update(users)
        .set({
          fullName: parsed.data.fullName,
          phone: riderPhoneCheck.normalized,
          avatarUrl: cleanAvatarUrl,
          role: 'rider',
          updatedAt: new Date(),
        })
        .where(eq(users.uid, uid));
    } else {
      uid = `rdr-${crypto.randomBytes(8).toString('hex')}`;
      await db.insert(users).values({
        uid,
        email: emailLower,
        fullName: parsed.data.fullName,
        phone: riderPhoneCheck.normalized,
        avatarUrl: cleanAvatarUrl,
        role: 'rider',
      });
      if (parsed.data.password && parsed.data.password.length >= 6) {
        await db
          .insert(localCredentials)
          .values({
            email: emailLower,
            uid,
            passwordHash: hashPasswordScrypt(parsed.data.password),
          })
          .onConflictDoNothing();
      }
    }

    const startLat = Number.isFinite(parsed.data.lat) ? Math.round((parsed.data.lat as number) * 1e6) / 1e6 : 23.7949;
    const startLng = Number.isFinite(parsed.data.lng) ? Math.round((parsed.data.lng as number) * 1e6) / 1e6 : 90.4144;

    const existingRider = await db
      .select()
      .from(riders)
      .where(eq(riders.uid, uid))
      .limit(1);

    const inserted =
      existingRider.length > 0
        ? await db
            .update(riders)
            .set({
              fullName: parsed.data.fullName,
              phone: riderPhoneCheck.normalized,
              email: emailLower,
              vehicleType: parsed.data.vehicleType,
              zone: parsed.data.zone,
              nidNumber: riderNidCheck.normalized,
              currentLat: startLat,
              currentLng: startLng,
              locationUpdatedAt: new Date(),
            })
            .where(eq(riders.uid, uid))
            .returning()
        : await db
            .insert(riders)
            .values({
              uid,
              fullName: parsed.data.fullName,
              phone: riderPhoneCheck.normalized,
              email: emailLower,
              vehicleType: parsed.data.vehicleType,
              zone: parsed.data.zone,
              nidNumber: riderNidCheck.normalized,
              currentLat: startLat,
              currentLng: startLng,
              locationUpdatedAt: new Date(),
              isAvailable: false,
              status: 'pending',
            })
            .returning();

    const adminNotifTitle =
      existingRider.length > 0
        ? `Rider Profile Updated · ${parsed.data.zone}`
        : `New Rider Application Pending Approval · ${parsed.data.zone}`;
    const adminNotifMsg = `${parsed.data.fullName} (${parsed.data.vehicleType}) applied for ${parsed.data.zone}. Review and approve in Admin Panel.`;

    await db.insert(notifications).values({
      recipientUid: 'demo-admin-uid',
      roleTarget: 'super_admin',
      title: adminNotifTitle,
      message: adminNotifMsg,
      type: 'system',
    });
    broadcastNotificationEvent({
      recipientUid: 'role-super_admin',
      roleTarget: 'super_admin',
      title: adminNotifTitle,
      message: adminNotifMsg,
      type: 'system',
    });

    const userPayload = {
      uid,
      email: emailLower,
      fullName: parsed.data.fullName,
      role: 'rider' as UserRole,
      avatarUrl: cleanAvatarUrl,
      isSandbox: false,
    };
    const token = signSandboxToken(userPayload);

    return res.status(201).json({
      token,
      user: userPayload,
      rider: { ...inserted[0], avatarUrl: cleanAvatarUrl },
    });
  } catch (error: any) {
    console.error('Rider application failed:', error);
    return res.status(500).json({ error: error.message || 'Could not submit rider application' });
  }
});

app.post(
  '/api/riders/register',
  createRateLimitMiddleware('rider_register', 10, 10 * 60 * 1000),
  requireAuth,
  async (req: AuthRequest, res) => {
  const schema = z.object({
    fullName: z.string().trim().min(2).max(100),
    phone: z.string().trim().min(6).max(30),
    email: z.string().trim().email(),
    vehicleType: z.string().trim().min(2).max(40),
    zone: z.string().trim().min(2).max(120),
    nidNumber: z.string().trim().max(50).optional().default(''),
    avatarUrl: z.string().trim().max(600_000).optional().default(''),
    lat: z.number().min(-90).max(90).optional(),
    lng: z.number().min(-180).max(180).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid rider registration data' });
  const regPhoneCheck = validateBangladeshPhone(parsed.data.phone);
  if (regPhoneCheck.valid === false) {
    return res.status(400).json({ error: regPhoneCheck.reason });
  }
  const regNidCheck = validateBangladeshNid(parsed.data.nidNumber, { required: true });
  if (regNidCheck.valid === false) {
    return res.status(400).json({ error: regNidCheck.reason });
  }

  try {
    const existingUserRows = await db
      .select({ avatarUrl: users.avatarUrl })
      .from(users)
      .where(eq(users.uid, req.user!.uid))
      .limit(1);
    const bodyAvatar = String(parsed.data.avatarUrl || '').trim();
    if (bodyAvatar && !isValidMediaOrProofUrl(bodyAvatar)) {
      return res.status(400).json({
        error: 'Invalid profile picture format. Please upload a JPG, PNG, or WebP photo.',
      });
    }
    const resolvedAvatarUrl =
      bodyAvatar ||
      (existingUserRows[0]?.avatarUrl && isValidMediaOrProofUrl(existingUserRows[0].avatarUrl)
        ? existingUserRows[0].avatarUrl
        : '');
    if (!resolvedAvatarUrl) {
      return res.status(400).json({
        error: 'A clear profile picture (JPG, PNG, or WebP) is required first for rider security verification.',
      });
    }
    const startLat = Number.isFinite(parsed.data.lat) ? Math.round((parsed.data.lat as number) * 1e6) / 1e6 : 23.7949;
    const startLng = Number.isFinite(parsed.data.lng) ? Math.round((parsed.data.lng as number) * 1e6) / 1e6 : 90.4144;

    const existingRider = await db
      .select()
      .from(riders)
      .where(eq(riders.uid, req.user!.uid))
      .limit(1);

    const inserted =
      existingRider.length > 0
        ? await db
            .update(riders)
            .set({
              fullName: parsed.data.fullName,
              phone: regPhoneCheck.normalized,
              vehicleType: parsed.data.vehicleType,
              zone: parsed.data.zone,
              nidNumber: regNidCheck.normalized,
              currentLat: startLat,
              currentLng: startLng,
              locationUpdatedAt: new Date(),
            })
            .where(eq(riders.uid, req.user!.uid))
            .returning()
        : await db
            .insert(riders)
            .values({
              uid: req.user!.uid,
              fullName: parsed.data.fullName,
              phone: regPhoneCheck.normalized,
              email: parsed.data.email.trim().toLowerCase(),
              vehicleType: parsed.data.vehicleType,
              zone: parsed.data.zone,
              nidNumber: regNidCheck.normalized,
              currentLat: startLat,
              currentLng: startLng,
              locationUpdatedAt: new Date(),
              isAvailable: false,
              status: 'pending',
            })
            .returning();

    if (existingRider.length === 0) {
      await db.insert(notifications).values({
        recipientUid: 'demo-admin-uid',
        roleTarget: 'super_admin',
        title: `New Rider Application Pending Approval · ${parsed.data.zone}`,
        message: `${parsed.data.fullName} (${parsed.data.vehicleType}) applied for ${parsed.data.zone}.`,
        type: 'system',
      });
      broadcastNotificationEvent({
        recipientUid: 'role-super_admin',
        roleTarget: 'super_admin',
        title: `New Rider Application Pending Approval · ${parsed.data.zone}`,
        message: `${parsed.data.fullName} (${parsed.data.vehicleType}) applied for ${parsed.data.zone}.`,
        type: 'system',
      });
    }

    let nextUser = req.user!;
    if (req.user!.role === 'customer') {
      await db
        .update(users)
        .set({ role: 'rider', fullName: parsed.data.fullName, avatarUrl: resolvedAvatarUrl, updatedAt: new Date() })
        .where(eq(users.uid, req.user!.uid));
      nextUser = { ...req.user!, role: 'rider', fullName: parsed.data.fullName };
    } else if (bodyAvatar) {
      await db
        .update(users)
        .set({ avatarUrl: resolvedAvatarUrl, updatedAt: new Date() })
        .where(eq(users.uid, req.user!.uid));
    }
    const freshToken = signSandboxToken({
      uid: nextUser.uid,
      email: nextUser.email,
      fullName: nextUser.fullName,
      role: nextUser.role,
      isSandbox: nextUser.isSandbox,
    });
    res.status(201).json({
      rider: { ...inserted[0], avatarUrl: resolvedAvatarUrl },
      token: freshToken,
      user: { ...nextUser, avatarUrl: resolvedAvatarUrl },
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

app.get(
  '/api/rider/workspace',
  requireAuth,
  requireRole(['rider', 'admin', 'super_admin']),
  async (req: AuthRequest, res) => {
    try {
      const targetUid =
        req.user!.role === 'super_admin' || req.user!.role === 'admin'
          ? 'demo-rider-uid'
          : req.user!.uid;
      const data = await getRiderWorkspace(targetUid);
      res.json(data);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  }
);

app.patch(
  '/api/rider/location',
  requireAuth,
  requireRole(['rider', 'admin', 'super_admin']),
  async (req: AuthRequest, res) => {
    const schema = z.object({
      lat: z.number().finite().min(-90).max(90),
      lng: z.number().finite().min(-180).max(180),
      isAvailable: z.boolean().optional(),
      zone: z.string().trim().min(2).max(100).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success || !isValidCoordinatePair(parsed.data.lat, parsed.data.lng)) {
      return res.status(400).json({ error: 'Valid GPS latitude and longitude required.' });
    }

    try {
      const riderUid =
        req.user!.role === 'super_admin' || req.user!.role === 'admin'
          ? 'demo-rider-uid'
          : req.user!.uid;
      const existing = await db.select().from(riders).where(eq(riders.uid, riderUid)).limit(1);
      if (existing.length === 0) {
        return res.status(404).json({ error: 'Rider profile not found.' });
      }
      const cur = existing[0];
      const isAdminCaller = req.user!.role === 'super_admin' || req.user!.role === 'admin';
      if (!isAdminCaller && cur.status === 'suspended') {
        return res.status(403).json({ error: 'Your rider account is suspended and cannot broadcast location.' });
      }
      if (!isAdminCaller && parsed.data.isAvailable === true && cur.status !== 'approved') {
        return res.status(403).json({ error: 'Only Admin-approved riders can go online for deliveries.' });
      }
      const nextIsAvailable =
        cur.status === 'approved' && typeof parsed.data.isAvailable === 'boolean'
          ? parsed.data.isAvailable
          : cur.status === 'approved'
          ? cur.isAvailable
          : false;
      const updated = await db
        .update(riders)
        .set({
          currentLat: Math.round(parsed.data.lat * 1e6) / 1e6,
          currentLng: Math.round(parsed.data.lng * 1e6) / 1e6,
          locationUpdatedAt: new Date(),
          isAvailable: nextIsAvailable,
          zone: parsed.data.zone ? parsed.data.zone.trim() : cur.zone,
        })
        .where(eq(riders.uid, riderUid))
        .returning();

      const activeRiderOrders = await db
        .select({
          id: orders.id,
          orderNumber: orders.orderNumber,
          restaurantId: orders.restaurantId,
          restaurantName: orders.restaurantName,
          customerUid: orders.customerUid,
          status: orders.status,
        })
        .from(orders)
        .where(eq(orders.riderUid, riderUid));

      const notifiedRestaurantIds = new Set<number>();
      for (const ord of activeRiderOrders) {
        if (!['delivered', 'cancelled'].includes(ord.status)) {
          notifiedRestaurantIds.add(ord.restaurantId);
          broadcastOrderEvent('rider:location', {
            orderId: ord.id,
            orderNumber: ord.orderNumber,
            restaurantId: ord.restaurantId,
            restaurantName: ord.restaurantName,
            customerUid: ord.customerUid,
            riderUid,
            riderName: updated[0].fullName,
            status: ord.status,
            lat: updated[0].currentLat,
            lng: updated[0].currentLng,
          });
        }
      }

      if (
        updated[0].restaurantId &&
        !notifiedRestaurantIds.has(updated[0].restaurantId)
      ) {
        broadcastOrderEvent('rider:location', {
          orderId: 0,
          orderNumber: '',
          restaurantId: updated[0].restaurantId,
          restaurantName: '',
          customerUid: '',
          riderUid,
          riderName: updated[0].fullName,
          status: updated[0].isAvailable ? 'ready' : 'confirmed',
          lat: updated[0].currentLat,
          lng: updated[0].currentLng,
        });
      }

      res.json({ rider: updated[0] });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  }
);

app.patch(
  '/api/rider/profile',
  requireAuth,
  requireRole(['rider', 'admin', 'super_admin']),
  async (req: AuthRequest, res) => {
    const check = sanitizeRiderProfileUpdate({
      fullName: req.body?.fullName,
      phone: req.body?.phone,
      vehicleType: req.body?.vehicleType,
      zone: req.body?.zone,
      nidNumber: req.body?.nidNumber,
      isAvailable: req.body?.isAvailable,
      avatarUrl: req.body?.avatarUrl,
    });
    if (!check.valid) {
      return res.status(400).json({ error: check.error });
    }

    try {
      const riderUid =
        req.user!.role === 'super_admin' || req.user!.role === 'admin'
          ? 'demo-rider-uid'
          : req.user!.uid;
      const existing = await db.select().from(riders).where(eq(riders.uid, riderUid)).limit(1);
      if (existing.length === 0) {
        return res.status(404).json({ error: 'Rider profile not found.' });
      }
      const cur = existing[0];
      const isAdminCaller = req.user!.role === 'super_admin' || req.user!.role === 'admin';
      if (!isAdminCaller && cur.status === 'suspended') {
        return res.status(403).json({ error: 'Your rider account has been suspended by Admin.' });
      }
      const d = check.data;
      if (!isAdminCaller && d.isAvailable === true && cur.status !== 'approved') {
        return res.status(403).json({ error: 'Only Admin-approved riders can switch online availability on.' });
      }
      const safeAvailability = cur.status === 'approved' ? d.isAvailable : false;

      const updatedRows = await db
        .update(riders)
        .set({
          fullName: d.fullName,
          phone: d.phone,
          vehicleType: d.vehicleType,
          zone: d.zone,
          nidNumber: d.nidNumber,
          isAvailable: safeAvailability,
        })
        .where(eq(riders.uid, riderUid))
        .returning();

      const updatedUserRows = await db
        .update(users)
        .set({
          fullName: d.fullName,
          phone: d.phone,
          avatarUrl: d.avatarUrl,
          updatedAt: new Date(),
        })
        .where(eq(users.uid, riderUid))
        .returning();

      if (d.fullName !== cur.fullName) {
        await db
          .update(orders)
          .set({ riderName: d.fullName })
          .where(
            and(
              eq(orders.riderUid, riderUid),
              notInArray(orders.status, ['delivered', 'cancelled'])
            )
          );
      }

      let restaurantName: string | null = null;
      if (updatedRows[0].restaurantId) {
        const restRows = await db
          .select({ name: restaurants.name })
          .from(restaurants)
          .where(eq(restaurants.id, updatedRows[0].restaurantId))
          .limit(1);
        restaurantName = restRows[0]?.name || null;
      }

      await db.insert(auditLogs).values({
        actorUid: req.user!.uid,
        action: 'rider_updated_profile',
        targetType: 'rider',
        targetId: String(updatedRows[0].id),
        details: `${d.fullName} updated rider profile (${d.vehicleType}, ${d.zone}, available=${d.isAvailable})`,
      });

      res.json({
        rider: {
          ...updatedRows[0],
          avatarUrl: updatedUserRows[0]?.avatarUrl ?? d.avatarUrl ?? '',
          restaurantName,
        },
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Failed to update rider profile' });
    }
  }
);

app.post(
  '/api/rider/orders/:id/accept',
  requireAuth,
  requireRole(['rider', 'admin', 'super_admin']),
  async (req: AuthRequest, res) => {
    const orderId = parsePositiveIntId(req.params.id);
    if (!orderId) return res.status(400).json({ error: 'Invalid order ID' });

    try {
      const riderUid =
        req.user!.role === 'super_admin' || req.user!.role === 'admin'
          ? 'demo-rider-uid'
          : req.user!.uid;
      const orderRows = await db.select().from(orders).where(eq(orders.id, orderId)).limit(1);
      if (orderRows.length === 0) return res.status(404).json({ error: 'Order not found' });
      const existingOrder = orderRows[0];
      if (existingOrder.deliveryMode === 'third_party') {
        return res.status(400).json({ error: 'Third-party courier orders cannot be claimed by Foodron riders.' });
      }
      if (['delivered', 'cancelled'].includes(existingOrder.status)) {
        return res.status(409).json({ error: 'Order is already closed and cannot be claimed.' });
      }
      if (existingOrder.riderUid && existingOrder.riderUid !== riderUid) {
        return res.status(409).json({ error: 'Order has already been claimed by another rider.' });
      }

      const prepaidRiderCheck = canVendorProcessPrepaidOrder({
        paymentMethod: existingOrder.paymentMethod,
        paymentStatus: existingOrder.paymentStatus,
        paymentSplitMode: existingOrder.paymentSplitMode,
        nextStatus: 'rider_assigned',
      });
      if (!prepaidRiderCheck.allowed) {
        return res.status(400).json({ error: prepaidRiderCheck.reason });
      }

      const riderRows = await db.select().from(riders).where(eq(riders.uid, riderUid)).limit(1);
      const isAdminCaller = req.user!.role === 'super_admin' || req.user!.role === 'admin';
      if (!isAdminCaller) {
        const settingsRows = await db.select().from(platformSettings).limit(1);
        const financialConfig = mergeDeliveryFinancialConfig(settingsRows[0]?.deliveryFinancialConfig);
        const ledgerRows = await db
          .select()
          .from(riderWalletLedger)
          .where(eq(riderWalletLedger.riderUid, riderUid));
        const walletSummary = summarizeRiderWalletLedger(
          ledgerRows.map((e) => ({
            entryType: e.entryType,
            cashCollected: e.cashCollected,
            riderEarningDelta: e.riderEarningDelta,
            commissionOwedDelta: e.commissionOwedDelta,
            commissionSettledDelta: e.commissionSettledDelta,
          }))
        );
        const riderAcceptCheck = canRiderAcceptOrders({
          riderStatus: riderRows[0]?.status,
          outstandingCommission: walletSummary.outstandingCommission,
          settlementRules: financialConfig.settlementRules,
        });
        if (!riderAcceptCheck.allowed) {
          return res.status(403).json({ error: riderAcceptCheck.reason });
        }
      }

      const riderName = riderRows[0]?.fullName || req.user!.fullName;

      const updated = await db
        .update(orders)
        .set({
          riderUid,
          riderName,
          status: 'rider_assigned',
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(orders.id, orderId),
            notInArray(orders.status, ['delivered', 'cancelled']),
            or(isNull(orders.riderUid), eq(orders.riderUid, ''), eq(orders.riderUid, riderUid))
          )
        )
        .returning();
      if (updated.length === 0) {
        return res.status(409).json({ error: 'Order was already claimed by another rider or closed.' });
      }

      await db.insert(orderStatusHistory).values({
        orderId,
        status: 'rider_assigned',
        note: `Rider ${riderName} accepted delivery assignment`,
        actorUid: riderUid,
      });

      await db.insert(notifications).values({
        recipientUid: existingOrder.customerUid,
        roleTarget: 'customer',
        title: 'Rider Assigned to Your Order',
        message: `${riderName} is assigned for ${existingOrder.orderNumber}. Track live rider GPS on your map.`,
        type: 'order',
        relatedOrderId: existingOrder.id,
      });

      const restOwnerRows = await db
        .select({ ownerUid: restaurants.ownerUid, email: restaurants.email, area: restaurants.area, address: restaurants.address })
        .from(restaurants)
        .where(eq(restaurants.id, updated[0].restaurantId))
        .limit(1);

      const riderAcceptRecipient = await resolveCustomerEmailForOrder(
        updated[0].customerEmail,
        updated[0].customerUid
      );
      if (riderAcceptRecipient) {
        await sendAndLogOrderTrackingEmail({
          origin: getRequestOrigin(req),
          orderId: updated[0].id,
          orderNumber: updated[0].orderNumber,
          trackingToken: updated[0].trackingToken,
          customerName: updated[0].customerName,
          customerEmail: riderAcceptRecipient,
          restaurantName: updated[0].restaurantName,
          deliveryArea: updated[0].deliveryArea,
          deliveryAddress: updated[0].deliveryAddress,
          subtotal: updated[0].subtotal,
          discountAmount: updated[0].discountAmount,
          couponCode: updated[0].couponCode,
          deliveryFee: updated[0].deliveryFee,
          serviceFee: updated[0].serviceFee,
          taxAmount: updated[0].taxAmount,
          totalAmount: updated[0].totalAmount,
          paymentMethod: updated[0].paymentMethod,
          paymentStatus: updated[0].paymentStatus,
          paymentSplitMode: updated[0].paymentSplitMode,
          onlineFoodPaidAmount: updated[0].onlineFoodPaidAmount,
          cashDueToRider: updated[0].cashDueToRider,
          status: updated[0].status,
          statusEvent: 'rider_assigned',
          statusNote: `Rider ${riderName} accepted delivery assignment`,
          riderName,
          riderPhone: riderRows[0]?.phone || null,
          etaMinutes: updated[0].estimatedMinutes,
          createdAt: updated[0].createdAt,
          items: updated[0].itemsSnapshotJson,
        });
      }

      if (riderRows[0]?.email) {
        await sendRiderAssignmentEmail({
          origin: getRequestOrigin(req),
          orderId: updated[0].id,
          orderNumber: updated[0].orderNumber,
          trackingToken: updated[0].trackingToken,
          riderName,
          riderEmail: riderRows[0].email,
          riderPhone: riderRows[0].phone || null,
          restaurantName: updated[0].restaurantName,
          restaurantArea: restOwnerRows[0]?.area || null,
          restaurantAddress: restOwnerRows[0]?.address || null,
          customerName: updated[0].customerName,
          customerPhone: updated[0].customerPhone,
          deliveryArea: updated[0].deliveryArea,
          deliveryAddress: updated[0].deliveryAddress,
          paymentMethod: updated[0].paymentMethod,
          paymentStatus: updated[0].paymentStatus,
          paymentSplitMode: updated[0].paymentSplitMode,
          totalAmount: updated[0].totalAmount,
          cashDueToRider: updated[0].cashDueToRider,
          riderEarningAmount: updated[0].riderEarningAmount,
          etaMinutes: updated[0].estimatedMinutes,
          items: updated[0].itemsSnapshotJson,
        }).catch(() => null);
      }

      await sendMerchantOrderAlertEmail({
        origin: getRequestOrigin(req),
        orderId: updated[0].id,
        orderNumber: updated[0].orderNumber,
        trackingToken: updated[0].trackingToken,
        eventKind: 'status_update',
        restaurantName: updated[0].restaurantName,
        restaurantEmail: restOwnerRows[0]?.email || null,
        customerName: updated[0].customerName,
        customerPhone: updated[0].customerPhone,
        deliveryArea: updated[0].deliveryArea,
        deliveryAddress: updated[0].deliveryAddress,
        totalAmount: updated[0].totalAmount,
        paymentMethod: updated[0].paymentMethod,
        paymentStatus: updated[0].paymentStatus,
        status: updated[0].status,
        statusNote: `Rider ${riderName} accepted delivery assignment`,
        riderName,
        items: updated[0].itemsSnapshotJson,
      }).catch(() => []);

      broadcastOrderEvent('order:updated', {
        orderId: updated[0].id,
        orderNumber: updated[0].orderNumber,
        restaurantId: updated[0].restaurantId,
        restaurantName: updated[0].restaurantName,
        restaurantOwnerUid: restOwnerRows[0]?.ownerUid || null,
        customerUid: updated[0].customerUid,
        riderUid: updated[0].riderUid,
        riderName: updated[0].riderName,
        status: updated[0].status,
        deliveryMode: updated[0].deliveryMode,
        deliveryArea: updated[0].deliveryArea,
        totalAmount: updated[0].totalAmount,
      });
      broadcastNotificationEvent({
        recipientUid: existingOrder.customerUid,
        roleTarget: 'customer',
        title: 'Rider Assigned to Your Order',
        message: `${riderName} is assigned for ${existingOrder.orderNumber}. Track live rider GPS on your map.`,
        type: 'order',
        relatedOrderId: existingOrder.id,
      });
      broadcastNotificationEvent({
        recipientUid: 'role-super_admin',
        roleTarget: 'super_admin',
        title: `Rider Assigned · ${existingOrder.orderNumber}`,
        message: `${riderName} accepted ${existingOrder.orderNumber} (${existingOrder.restaurantName}).`,
        type: 'order',
        relatedOrderId: existingOrder.id,
      });

      res.json({ order: updated[0] });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  }
);

app.patch(
  '/api/rider/orders/:id/status',
  requireAuth,
  requireRole(['rider', 'admin', 'super_admin']),
  async (req: AuthRequest, res) => {
    const orderId = parsePositiveIntId(req.params.id);
    const schema = z.object({
      status: z.enum(['picked_up', 'on_the_way', 'delivered']),
      note: z.string().trim().max(300).optional(),
      pickupRating: z.enum(['good', 'bad']).optional(),
      proofPhotoUrl: z.string().trim().max(2000000).optional(),
      collectedCashAmount: z.number().finite().nonnegative().max(1000000).optional(),
      cashCollectedConfirmed: z.boolean().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!orderId || !parsed.success) {
      return res.status(400).json({ error: 'Invalid rider status update' });
    }
    if (parsed.data.proofPhotoUrl && !isValidMediaOrProofUrl(parsed.data.proofPhotoUrl)) {
      return res.status(400).json({ error: 'Invalid drop-off proof photo format.' });
    }

    try {
      const orderRows = await db.select().from(orders).where(eq(orders.id, orderId)).limit(1);
      if (orderRows.length === 0) return res.status(404).json({ error: 'Order not found' });
      const order = orderRows[0];

      const isAdmin = req.user!.role === 'super_admin' || req.user!.role === 'admin';
      if (!isAdmin) {
        if (order.riderUid !== req.user!.uid) {
          return res.status(403).json({ error: 'Forbidden: Order is assigned to another rider' });
        }
        const riderRecord = await db
          .select({ status: riders.status })
          .from(riders)
          .where(eq(riders.uid, req.user!.uid))
          .limit(1);
        if (riderRecord[0]?.status === 'suspended') {
          return res.status(403).json({ error: 'Your rider account is suspended by Admin.' });
        }
      }
      const allowAssignedPickup =
        parsed.data.status === 'picked_up' &&
        Boolean(order.riderUid) &&
        ['confirmed', 'accepted', 'preparing', 'ready', 'rider_assigned'].includes(order.status);
      if (
        !allowAssignedPickup &&
        !canTransitionOrderStatus(order.status as OrderStatus, parsed.data.status)
      ) {
        return res
          .status(400)
          .json({ error: `Cannot change order from ${order.status} to ${parsed.data.status}` });
      }

      const prepaidCheck = canVendorProcessPrepaidOrder({
        paymentMethod: order.paymentMethod,
        paymentStatus: order.paymentStatus,
        paymentSplitMode: order.paymentSplitMode,
        nextStatus: parsed.data.status,
      });
      if (!prepaidCheck.allowed) {
        return res.status(400).json({ error: prepaidCheck.reason });
      }

      if (parsed.data.status === 'delivered' && !isAdmin) {
        const expectedCashDue =
          order.paymentSplitMode === 'online_food_cash_delivery'
            ? Math.max(0, order.cashDueToRider || order.deliveryFee || 0)
            : order.paymentMethod === 'cod'
            ? Math.max(0, order.totalAmount)
            : 0;
        const settingsRows = await db.select().from(platformSettings).limit(1);
        const financialConfig = mergeDeliveryFinancialConfig(settingsRows[0]?.deliveryFinancialConfig);
        const requireCashConfirm = financialConfig.settlementRules?.requireCashConfirmation ?? true;
        const explicitlyDeclined = parsed.data.cashCollectedConfirmed === false;
        const missingConfirm =
          requireCashConfirm &&
          parsed.data.cashCollectedConfirmed !== true &&
          typeof parsed.data.collectedCashAmount !== 'number';
        const insufficientCash =
          typeof parsed.data.collectedCashAmount === 'number' &&
          expectedCashDue > 0 &&
          parsed.data.collectedCashAmount < expectedCashDue;
        if (expectedCashDue > 0 && (explicitlyDeclined || missingConfirm || insufficientCash)) {
          return res.status(400).json({
            error: `Please confirm collection of ${expectedCashDue} BDT cash from the customer before marking delivered.`,
          });
        }
      }

      const updated = await db
        .update(orders)
        .set({
          status: parsed.data.status,
          paymentStatus:
            parsed.data.status === 'delivered' && order.paymentMethod === 'cod'
              ? 'paid'
              : order.paymentStatus,
          updatedAt: new Date(),
        })
        .where(and(eq(orders.id, order.id), notInArray(orders.status, ['delivered', 'cancelled'])))
        .returning();
      if (updated.length === 0) {
        return res.status(409).json({ error: 'Order has already been completed or cancelled.' });
      }

      const noteSegments = [
        `Rider updated status to ${parsed.data.status.replace(/_/g, ' ')}`,
        parsed.data.pickupRating ? `pickup experience: ${parsed.data.pickupRating}` : '',
        typeof parsed.data.collectedCashAmount === 'number'
          ? `cash collected: ৳${parsed.data.collectedCashAmount}`
          : '',
        parsed.data.proofPhotoUrl ? 'drop-off proof photo attached' : '',
        parsed.data.note ? parsed.data.note : '',
      ].filter(Boolean);

      await db.insert(orderStatusHistory).values({
        orderId: order.id,
        status: parsed.data.status,
        note: noteSegments.join(' · ').slice(0, 480),
        actorUid: req.user!.uid,
      });

      const statusLabels: Record<string, string> = {
        picked_up: 'Order Picked Up',
        on_the_way: 'Rider Is On The Way',
        delivered: 'Order Delivered!',
      };
      await db.insert(notifications).values({
        recipientUid: order.customerUid,
        roleTarget: 'customer',
        title: statusLabels[parsed.data.status] || 'Delivery Update',
        message: `${order.orderNumber} (${order.restaurantName}) is now ${parsed.data.status.replace(/_/g, ' ')}.`,
        type: 'order',
        relatedOrderId: order.id,
      });

      if (parsed.data.status === 'delivered') {
        await settleOrderCommissionIdempotent(order.id);
        await recordRiderDeliveryWalletIdempotent(
          order.id,
          parsed.data.collectedCashAmount,
          req.user!.uid
        );
      }

      const restOwnerRows = await db
        .select({ ownerUid: restaurants.ownerUid, email: restaurants.email })
        .from(restaurants)
        .where(eq(restaurants.id, updated[0].restaurantId))
        .limit(1);

      const riderStatusRecipient = await resolveCustomerEmailForOrder(
        updated[0].customerEmail,
        updated[0].customerUid
      );
      if (riderStatusRecipient) {
        const assignedRiderRows = updated[0].riderUid
          ? await db
              .select({ phone: riders.phone })
              .from(riders)
              .where(eq(riders.uid, updated[0].riderUid))
              .limit(1)
          : [];
        await sendAndLogOrderTrackingEmail({
          origin: getRequestOrigin(req),
          orderId: updated[0].id,
          orderNumber: updated[0].orderNumber,
          trackingToken: updated[0].trackingToken,
          customerName: updated[0].customerName,
          customerEmail: riderStatusRecipient,
          restaurantName: updated[0].restaurantName,
          deliveryArea: updated[0].deliveryArea,
          deliveryAddress: updated[0].deliveryAddress,
          subtotal: updated[0].subtotal,
          discountAmount: updated[0].discountAmount,
          couponCode: updated[0].couponCode,
          deliveryFee: updated[0].deliveryFee,
          serviceFee: updated[0].serviceFee,
          taxAmount: updated[0].taxAmount,
          totalAmount: updated[0].totalAmount,
          paymentMethod: updated[0].paymentMethod,
          paymentStatus: updated[0].paymentStatus,
          paymentSplitMode: updated[0].paymentSplitMode,
          onlineFoodPaidAmount: updated[0].onlineFoodPaidAmount,
          cashDueToRider: updated[0].cashDueToRider,
          status: updated[0].status,
          statusEvent: parsed.data.status,
          statusNote: statusLabels[parsed.data.status] || 'Delivery Update',
          riderName: updated[0].riderName,
          riderPhone: assignedRiderRows[0]?.phone || null,
          etaMinutes: updated[0].estimatedMinutes,
          createdAt: updated[0].createdAt,
          items: updated[0].itemsSnapshotJson,
        });
      }

      await sendMerchantOrderAlertEmail({
        origin: getRequestOrigin(req),
        orderId: updated[0].id,
        orderNumber: updated[0].orderNumber,
        trackingToken: updated[0].trackingToken,
        eventKind: 'status_update',
        restaurantName: updated[0].restaurantName,
        restaurantEmail: restOwnerRows[0]?.email || null,
        customerName: updated[0].customerName,
        customerPhone: updated[0].customerPhone,
        deliveryArea: updated[0].deliveryArea,
        deliveryAddress: updated[0].deliveryAddress,
        totalAmount: updated[0].totalAmount,
        paymentMethod: updated[0].paymentMethod,
        paymentStatus: updated[0].paymentStatus,
        status: updated[0].status,
        statusNote: statusLabels[parsed.data.status] || 'Delivery Update',
        riderName: updated[0].riderName,
        items: updated[0].itemsSnapshotJson,
      }).catch(() => []);

      broadcastOrderEvent('order:updated', {
        orderId: updated[0].id,
        orderNumber: updated[0].orderNumber,
        restaurantId: updated[0].restaurantId,
        restaurantName: updated[0].restaurantName,
        restaurantOwnerUid: restOwnerRows[0]?.ownerUid || null,
        customerUid: updated[0].customerUid,
        riderUid: updated[0].riderUid,
        riderName: updated[0].riderName,
        status: updated[0].status,
        deliveryMode: updated[0].deliveryMode,
        deliveryArea: updated[0].deliveryArea,
        totalAmount: updated[0].totalAmount,
      });
      broadcastNotificationEvent({
        recipientUid: order.customerUid,
        roleTarget: 'customer',
        title: statusLabels[parsed.data.status] || 'Delivery Update',
        message: `${order.orderNumber} (${order.restaurantName}) is now ${parsed.data.status.replace(/_/g, ' ')}.`,
        type: 'order',
        relatedOrderId: order.id,
      });
      broadcastNotificationEvent({
        recipientUid: 'role-super_admin',
        roleTarget: 'super_admin',
        title: `${statusLabels[parsed.data.status] || 'Delivery Update'} · ${order.orderNumber}`,
        message: `${order.orderNumber} (${order.restaurantName}) is now ${parsed.data.status.replace(/_/g, ' ')}.`,
        type: 'order',
        relatedOrderId: order.id,
      });

      let finalOrder = updated[0];
      if (parsed.data.status === 'delivered') {
        const refreshedRows = await db
          .select()
          .from(orders)
          .where(eq(orders.id, order.id))
          .limit(1);
        if (refreshedRows[0]) finalOrder = refreshedRows[0];
      }

      res.json({ order: finalOrder });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  }
);

// ---------- Media Upload Route (Product & Storefront Images) ----------

app.post(
  '/api/upload-image',
  requireAuth,
  async (req: AuthRequest, res) => {
    const schema = z.object({
      dataUrl: z.string().min(20),
      filename: z.string().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid image upload payload' });
    }

    const parsedImg = parseUploadedImageDataUrl(parsed.data.dataUrl, parsed.data.filename);
    if (!parsedImg.valid) {
      return res.status(400).json({ error: parsedImg.reason });
    }
    try {
      const ext = parsedImg.ext;
      const buffer = Buffer.from(parsedImg.base64Data, 'base64');
      if (buffer.byteLength > 8 * 1024 * 1024) {
        return res.status(400).json({ error: 'Image must be 8 MB or smaller' });
      }
      const safeStem = (parsed.data.filename || 'food')
        .replace(/\.[^.]+$/, '')
        .toLowerCase()
        .replace(/[^a-z0-9-_]+/g, '-')
        .slice(0, 32) || 'food';
      const outName = `${safeStem}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}.${ext}`;
      const isAvatarUpload = /avatar/i.test(safeStem);
      if ((process.env.VERCEL || isAvatarUpload) && buffer.byteLength <= 450 * 1024) {
        return res.status(201).json({
          imageUrl: `data:${parsedImg.mimeType};base64,${parsedImg.base64Data}`,
        });
      }
      if (process.env.VERCEL && buffer.byteLength > 450 * 1024) {
        return res.status(400).json({
          error:
            'Compressed image is still over 450 KB. Please choose a smaller photo to save database bandwidth.',
        });
      }
      const outPath = path.join(UPLOADS_DIR, outName);
      await fs.promises.writeFile(outPath, buffer);
      res.status(201).json({ imageUrl: `/uploads/${outName}` });
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Image upload failed' });
    }
  }
);

// ---------- Super Admin Dashboard Routes ----------

app.get(
  '/api/admin/workspace',
  requireAuth,
  requireRole(['admin', 'super_admin']),
  async (_req, res) => {
    try {
      const data = await getAdminWorkspace();
      res.json(data);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  }
);

app.patch(
  '/api/admin/service-areas/:code',
  requireAuth,
  requireRole(['admin', 'super_admin']),
  async (req: AuthRequest, res) => {
    const code = String(req.params.code || '').trim().toLowerCase();
    if (!['gulshan', 'banani', 'bashundhara'].includes(code)) {
      return res.status(400).json({ error: 'Only gulshan, banani, and bashundhara are supported FOODRON service areas.' });
    }
    const schema = z.object({
      isActive: z.boolean().optional(),
      deliveryFee: z.number().int().min(0).max(500).optional(),
      minOrder: z.number().int().min(0).max(10000).optional(),
    });
    const parsed = schema.safeParse(req.body || {});
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid service area update payload' });
    }

    try {
      const existingRows = await db
        .select()
        .from(serviceAreas)
        .where(eq(serviceAreas.code, code))
        .limit(1);
      if (existingRows.length === 0) {
        return res.status(404).json({ error: 'Service area not found' });
      }
      const cur = existingRows[0];
      const updated = await db
        .update(serviceAreas)
        .set({
          isActive: parsed.data.isActive ?? cur.isActive,
          deliveryFee: parsed.data.deliveryFee ?? cur.deliveryFee,
          minOrder: parsed.data.minOrder ?? cur.minOrder,
          updatedAt: new Date(),
        })
        .where(eq(serviceAreas.code, code))
        .returning();

      await db.insert(auditLogs).values({
        actorUid: req.user!.uid,
        action: 'service_area_updated',
        targetType: 'service_area',
        targetId: code,
        details: JSON.stringify(parsed.data),
      });

      res.json({ serviceArea: updated[0] });
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Failed to update service area' });
    }
  }
);

app.post(
  '/api/admin/restaurants',
  requireAuth,
  requireRole(['admin', 'super_admin']),
  async (req: AuthRequest, res) => {
    const schema = z.object({
      name: z.string().min(2),
      nameBn: z.string().min(1),
      storeType: z.enum(['restaurant', 'shop']).optional().default('restaurant'),
      cuisine: z.string().min(2),
      area: z.string().min(2),
      address: z.string().min(3),
      lat: z.number().min(-90).max(90).optional(),
      lng: z.number().min(-180).max(180).optional(),
      phone: z.string().default('+8801710000000'),
      email: z.string().email().default('partner@foodora.bd'),
      description: z.string().default(''),
      logoUrl: z.string().default(''),
      coverUrl: z.string().default(IMG_BANGLA),
      deliveryFee: z.number().int().min(0).max(500).default(60),
      minOrder: z.number().int().min(0).max(10000).default(250),
      discountPct: z.number().int().min(0).max(90).default(0),
      openingHours: z.string().default('11:00 AM - 11:00 PM'),
      openingTime: z.string().max(24).optional().default('11:00'),
      closingTime: z.string().max(24).optional().default('23:00'),
      orderingEnabled: z.boolean().optional().default(false),
      availabilityOverride: z
        .enum(['auto', 'open_now', 'closed', 'temporarily_unavailable', 'ordering_paused'])
        .optional()
        .default('auto'),
      deliveryMode: z.enum(['platform', 'restaurant', 'third_party']).default('restaurant'),
      sourceWebsiteUrl: z.string().max(400).optional().default(''),
      pricingMode: z.enum(['commission_deduct', 'affiliate_markup']).optional().default('commission_deduct'),
      commissionRate: z.string().default('15.00'),
      subscriptionPlan: z.enum(['free', 'basic', 'premium', 'enterprise']).default('free'),
      isSponsored: z.boolean().default(false),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid restaurant creation payload' });
    }
    if (parsed.data.sourceWebsiteUrl && parsed.data.sourceWebsiteUrl.trim()) {
      if (!isSafeExternalMenuUrl(parsed.data.sourceWebsiteUrl.trim())) {
        return res.status(400).json({ error: 'Please provide a valid public http/https website URL.' });
      }
    }
    const adminRestPhoneCheck = validateContactPhone(parsed.data.phone);
    if (adminRestPhoneCheck.valid === false) {
      return res.status(400).json({ error: adminRestPhoneCheck.reason });
    }

    try {
      const slugBase = parsed.data.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '');
      const slug = `${slugBase}-${Date.now().toString(36).slice(-4)}`;

      const inserted = await db
        .insert(restaurants)
        .values({
          ownerUid: req.user!.uid,
          name: parsed.data.name,
          nameBn: parsed.data.nameBn,
          slug,
          storeType: parsed.data.storeType,
          description: parsed.data.description || `${parsed.data.name} in ${parsed.data.area}, Bangladesh.`,
          cuisine: parsed.data.cuisine,
          area: parsed.data.area,
          address: parsed.data.address,
          lat: Number.isFinite(parsed.data.lat) ? (parsed.data.lat as number) : 23.7937,
          lng: Number.isFinite(parsed.data.lng) ? (parsed.data.lng as number) : 90.4066,
          phone: adminRestPhoneCheck.normalized,
          email: parsed.data.email,
          logoUrl: parsed.data.logoUrl?.trim() || '',
          coverUrl:
            parsed.data.storeType === 'shop' && (!parsed.data.coverUrl || parsed.data.coverUrl === IMG_BANGLA)
              ? IMG_SHOP_BANNER
              : parsed.data.coverUrl || IMG_BANGLA,
          deliveryFee: parsed.data.deliveryFee,
          minOrder: parsed.data.minOrder,
          discountPct: parsed.data.discountPct,
          openingHours: parsed.data.openingHours,
          openingTime: parsed.data.openingTime,
          closingTime: parsed.data.closingTime,
          orderingEnabled: parsed.data.orderingEnabled,
          availabilityOverride: normalizeAvailabilityOverride(parsed.data.availabilityOverride),
          menuVerifiedAt: new Date(),
          deliveryMode: parsed.data.deliveryMode,
          sourceWebsiteUrl: parsed.data.sourceWebsiteUrl?.trim() || '',
          pricingMode: parsed.data.pricingMode,
          commissionRate: parsed.data.commissionRate,
          subscriptionPlan: parsed.data.subscriptionPlan,
          isSponsored: parsed.data.isSponsored,
          isNew: true,
          isOpen: true,
          status: 'approved',
        })
        .returning();

      await db.insert(auditLogs).values({
        actorUid: req.user!.uid,
        action: 'restaurant_created',
        targetType: 'restaurant',
        targetId: String(inserted[0].id),
        details: JSON.stringify({ name: inserted[0].name, area: inserted[0].area }),
      });

      res.status(201).json({ restaurant: inserted[0] });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  }
);

app.post(
  '/api/admin/restaurants/import-dhaka',
  requireAuth,
  requireRole(['admin', 'super_admin']),
  async (req: AuthRequest, res) => {
    const schema = z.object({
      presetSlugs: z.array(z.string().min(2)).max(40).optional().default([]),
      useAffiliateMarkup: z.boolean().optional(),
      useRestaurantSelfDelivery: z.boolean().optional(),
      commissionRate: z.string().max(12).optional(),
      customRestaurants: z
        .array(
          z.object({
            name: z.string().min(2).max(120),
            nameBn: z.string().min(1).max(120).optional(),
            area: z.string().min(2).max(80),
            cuisine: z.string().min(2).max(60),
            address: z.string().min(3).max(220),
            phone: z.string().min(6).max(40),
            email: z.string().email().optional(),
            sourceWebsiteUrl: z.string().max(400).optional(),
            deliveryFee: z.number().int().min(0).max(500).optional().default(49),
            minOrder: z.number().int().min(0).max(10000).optional().default(180),
            coverUrl: z.string().max(900000).optional(),
          })
        )
        .max(40)
        .optional()
        .default([]),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid bulk Dhaka restaurants payload' });
    }

    const { presetSlugs, customRestaurants, useAffiliateMarkup, useRestaurantSelfDelivery, commissionRate } =
      parsed.data;
    if (presetSlugs.length === 0 && customRestaurants.length === 0) {
      return res.status(400).json({ error: 'Select at least one restaurant or enter custom restaurants to import.' });
    }

    for (const item of customRestaurants) {
      const phoneCheck = validateContactPhone(item.phone);
      if (phoneCheck.valid === false) {
        return res.status(400).json({ error: `${item.name}: ${phoneCheck.reason}` });
      }
      if (item.sourceWebsiteUrl?.trim() && !isSafeExternalMenuUrl(item.sourceWebsiteUrl.trim())) {
        return res.status(400).json({ error: `${item.name}: Invalid public website URL` });
      }
    }

    try {
      const existingRows = await db
        .select({ id: restaurants.id, slug: restaurants.slug, name: restaurants.name })
        .from(restaurants);

      const addedRestaurants: any[] = [];
      const skippedNames: string[] = [];

      const presetSet = new Set(presetSlugs);
      const selectedPresets = DHAKA_BEST_RESTAURANTS.filter((r) => presetSet.has(r.slug));

      for (const preset of selectedPresets) {
        if (isCuratedRestaurantAlreadyAdded(preset, existingRows)) {
          skippedNames.push(preset.name);
          continue;
        }
        const uniqueSlug = `${preset.slug}-${Date.now().toString(36).slice(-4)}`;
        const resolvedPricingMode = useAffiliateMarkup
          ? 'affiliate_markup'
          : preset.pricingMode || 'commission_deduct';
        const resolvedDeliveryMode = useRestaurantSelfDelivery
          ? 'restaurant'
          : preset.deliveryMode || 'platform';
        const resolvedCommissionRate = commissionRate || preset.commissionRate || '15.00';

        const [inserted] = await db
          .insert(restaurants)
          .values({
            ownerUid: req.user!.uid,
            name: preset.name,
            nameBn: preset.nameBn,
            slug: uniqueSlug,
            description: preset.description,
            cuisine: preset.cuisine,
            area: preset.area,
            address: preset.address,
            lat: preset.lat,
            lng: preset.lng,
            phone: preset.phone,
            email: preset.email,
            logoUrl: '',
            coverUrl: preset.coverUrl,
            deliveryTimeMin: preset.deliveryTimeMin,
            deliveryFee: preset.deliveryFee,
            minOrder: preset.minOrder,
            priceTier: preset.priceTier,
            discountPct: 0,
            openingHours: preset.openingHours,
            deliveryMode: resolvedDeliveryMode,
            sourceWebsiteUrl: preset.sourceWebsiteUrl || '',
            pricingMode: resolvedPricingMode,
            commissionRate: resolvedCommissionRate,
            subscriptionPlan: 'basic',
            isSponsored: preset.isSponsored,
            isNew: true,
            isOpen: true,
            status: 'approved',
          })
          .returning();

        if (inserted && preset.starterItems.length > 0) {
          await db.insert(foodItems).values(
            preset.starterItems.map((item, idx) => {
              const basePrice = item.basePrice ?? item.price;
              const finalPrice = computeAffiliateMarkedUpPrice({
                basePrice,
                pricingMode: resolvedPricingMode,
                commissionType: 'percentage',
                commissionRate: resolvedCommissionRate,
                fixedCommission: 0,
              }).customerPrice;
              return {
                restaurantId: inserted.id,
                category: item.category,
                name: item.name,
                nameBn: item.nameBn,
                description: item.description,
                imageUrl: item.imageUrl,
                price: finalPrice,
                basePrice,
                discountPrice: null,
                sourceItemUrl: preset.sourceWebsiteUrl || '',
                inStock: true,
                isAvailable: true,
                isVisibleOnStorefront: true,
                isPopular: idx === 0,
                variationsJson: [{ name: 'Regular', priceDelta: 0 }],
                addonsJson: [],
              };
            })
          );
        }

        if (inserted) {
          existingRows.push({ id: inserted.id, slug: inserted.slug, name: inserted.name });
          addedRestaurants.push(inserted);
        }
      }

      for (const custom of customRestaurants) {
        const normName = normalizeRestaurantLookupName(custom.name);
        const already = existingRows.some(
          (r) => normalizeRestaurantLookupName(r.name || '') === normName
        );
        if (already) {
          skippedNames.push(custom.name);
          continue;
        }
        const phoneCheck = validateContactPhone(custom.phone);
        if (phoneCheck.valid === false) continue;

        const slugBase = custom.name
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/(^-|-$)/g, '') || 'dhaka-kitchen';
        const uniqueSlug = `${slugBase}-${Date.now().toString(36).slice(-4)}`;

        const [inserted] = await db
          .insert(restaurants)
          .values({
            ownerUid: req.user!.uid,
            name: custom.name.trim(),
            nameBn: (custom.nameBn || custom.name).trim(),
            slug: uniqueSlug,
            description: `${custom.name.trim()} in ${custom.area.trim()}, Dhaka.`,
            cuisine: custom.cuisine.trim(),
            area: custom.area.trim(),
            address: custom.address.trim(),
            lat: 23.7937,
            lng: 90.4066,
            phone: phoneCheck.normalized,
            email: custom.email?.trim() || 'partner@foodora.bd',
            logoUrl: '',
            coverUrl: custom.coverUrl?.trim() || getDefaultCoverForCuisine(custom.cuisine),
            deliveryTimeMin: 30,
            deliveryFee: custom.deliveryFee,
            minOrder: custom.minOrder,
            priceTier: '৳৳',
            discountPct: 0,
            openingHours: '10:00 AM - 11:30 PM',
            deliveryMode: useRestaurantSelfDelivery ? 'restaurant' : 'platform',
            sourceWebsiteUrl: custom.sourceWebsiteUrl?.trim() || '',
            pricingMode: useAffiliateMarkup ? 'affiliate_markup' : 'commission_deduct',
            commissionRate: commissionRate || '15.00',
            subscriptionPlan: 'basic',
            isSponsored: false,
            isNew: true,
            isOpen: true,
            status: 'approved',
          })
          .returning();

        if (inserted) {
          existingRows.push({ id: inserted.id, slug: inserted.slug, name: inserted.name });
          addedRestaurants.push(inserted);
        }
      }

      if (addedRestaurants.length > 0) {
        await db.insert(auditLogs).values({
          actorUid: req.user!.uid,
          action: 'restaurants_bulk_imported',
          targetType: 'restaurant',
          targetId: addedRestaurants.map((r) => r.id).join(','),
          details: JSON.stringify({
            addedCount: addedRestaurants.length,
            skippedCount: skippedNames.length,
            names: addedRestaurants.map((r) => r.name),
          }),
        });
      }

      res.status(addedRestaurants.length > 0 ? 201 : 200).json({
        addedCount: addedRestaurants.length,
        skippedCount: skippedNames.length,
        addedRestaurants,
        skippedNames,
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  }
);

app.post(
  '/api/admin/restaurants/sync-all-menus',
  requireAuth,
  requireRole(['admin', 'super_admin']),
  async (req: AuthRequest, res) => {
    try {
      const allRests = await db
        .select()
        .from(restaurants)
        .where(eq(restaurants.status, 'approved'));
      const results: Array<{
        restaurantId: number;
        name: string;
        status: 'synced' | 'skipped' | 'error';
        insertedCount?: number;
        updatedCount?: number;
        sourceKind?: string;
        message?: string;
      }> = [];

      for (const rest of allRests) {
        const hasSource = Boolean(rest.sourceWebsiteUrl?.trim());
        const hasPreset = Boolean(
          matchPartnerWebsiteFeedFallback(`${rest.sourceWebsiteUrl || ''} ${rest.name}`.trim())
        );
        if (!hasSource && !hasPreset) {
          results.push({ restaurantId: rest.id, name: rest.name, status: 'skipped' });
          continue;
        }
        try {
          const synced = await syncRestaurantWebsiteMenuHelper({
            restaurant: rest,
            useFallbackPreset: true,
            actorUid: req.user!.uid,
          });
          results.push({
            restaurantId: rest.id,
            name: rest.name,
            status: 'synced',
            insertedCount: synced.insertedCount,
            updatedCount: synced.updatedCount,
            sourceKind: synced.sourceKind,
          });
        } catch (err: any) {
          results.push({
            restaurantId: rest.id,
            name: rest.name,
            status: 'error',
            message: err?.message || 'Sync error',
          });
        }
      }

      res.json({
        syncedCount: results.filter((r) => r.status === 'synced').length,
        results,
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Bulk menu sync failed' });
    }
  }
);

app.post(
  '/api/admin/restaurants/:id/sync-website-menu',
  requireAuth,
  requireRole(['admin', 'super_admin']),
  async (req: AuthRequest, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return res.status(400).json({ error: 'Invalid restaurant ID' });

    const schema = z.object({
      sourceWebsiteUrl: z.string().max(400).optional(),
      rawFeedPayload: z.string().max(1_000_000).optional(),
      pricingMode: z.enum(['commission_deduct', 'affiliate_markup']).optional(),
      useFallbackPreset: z.boolean().optional().default(true),
    });
    const parsed = schema.safeParse(req.body || {});
    if (!parsed.success) return res.status(400).json({ error: 'Invalid website sync payload' });

    try {
      const rows = await db.select().from(restaurants).where(eq(restaurants.id, id)).limit(1);
      if (rows.length === 0) return res.status(404).json({ error: 'Restaurant not found' });

      const result = await syncRestaurantWebsiteMenuHelper({
        restaurant: rows[0],
        sourceUrlOverride: parsed.data.sourceWebsiteUrl,
        rawFeedPayload: parsed.data.rawFeedPayload,
        pricingModeOverride: parsed.data.pricingMode,
        useFallbackPreset: parsed.data.useFallbackPreset,
        actorUid: req.user!.uid,
      });
      res.json(result);
    } catch (error: any) {
      res.status(400).json({ error: error.message || 'Website menu sync failed' });
    }
  }
);

app.patch(
  '/api/admin/restaurants/:id',
  requireAuth,
  requireRole(['admin', 'super_admin']),
  async (req: AuthRequest, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return res.status(400).json({ error: 'Invalid restaurant ID' });

    const schema = z.object({
      name: z.string().min(2).optional(),
      nameBn: z.string().min(1).optional(),
      storeType: z.enum(['restaurant', 'shop']).optional(),
      cuisine: z.string().min(2).optional(),
      area: z.string().min(2).optional(),
      address: z.string().min(3).optional(),
      phone: z.string().min(4).max(40).optional(),
      email: z.string().email().optional(),
      lat: z.number().min(-90).max(90).optional(),
      lng: z.number().min(-180).max(180).optional(),
      description: z.string().optional(),
      logoUrl: z.string().optional(),
      coverUrl: z.string().optional(),
      deliveryTimeMin: z.number().int().min(5).max(180).optional(),
      deliveryFee: z.number().int().min(0).max(500).optional(),
      minOrder: z.number().int().min(0).max(10000).optional(),
      priceTier: z.string().min(1).max(10).optional(),
      discountPct: z.number().int().min(0).max(90).optional(),
      openingHours: z.string().optional(),
      openingTime: z.string().max(24).optional(),
      closingTime: z.string().max(24).optional(),
      orderingEnabled: z.boolean().optional(),
      availabilityOverride: z
        .enum(['auto', 'open_now', 'closed', 'temporarily_unavailable', 'ordering_paused'])
        .optional(),
      deliveryMode: z.enum(['platform', 'restaurant', 'third_party']).optional(),
      sourceWebsiteUrl: z.string().max(400).optional(),
      pricingMode: z.enum(['commission_deduct', 'affiliate_markup']).optional(),
      isOpen: z.boolean().optional(),
      isNew: z.boolean().optional(),
      status: z.enum(['pending', 'approved', 'rejected', 'suspended']).optional(),
      commissionRate: z.string().optional(),
      commissionType: z.enum(['percentage', 'fixed']).optional(),
      fixedCommission: z.number().int().min(0).optional(),
      subscriptionPlan: z.enum(['free', 'basic', 'premium', 'enterprise']).optional(),
      isSponsored: z.boolean().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid admin restaurant update' });
    if (parsed.data.sourceWebsiteUrl && parsed.data.sourceWebsiteUrl.trim()) {
      if (!isSafeExternalMenuUrl(parsed.data.sourceWebsiteUrl.trim())) {
        return res.status(400).json({ error: 'Please provide a valid public http/https website URL.' });
      }
    }
    let nextAdminRestPhone: string | undefined;
    if (parsed.data.phone !== undefined) {
      const pCheck = validateContactPhone(parsed.data.phone);
      if (pCheck.valid === false) {
        return res.status(400).json({ error: pCheck.reason });
      }
      nextAdminRestPhone = pCheck.normalized;
    }

    try {
      const rows = await db.select().from(restaurants).where(eq(restaurants.id, id)).limit(1);
      if (rows.length === 0) return res.status(404).json({ error: 'Restaurant not found' });
      const current = rows[0];

      const updated = await db
        .update(restaurants)
        .set({
          name: parsed.data.name ?? current.name,
          nameBn: parsed.data.nameBn ?? current.nameBn,
          storeType: parsed.data.storeType ?? current.storeType,
          cuisine: parsed.data.cuisine ?? current.cuisine,
          area: parsed.data.area ?? current.area,
          address: parsed.data.address ?? current.address,
          phone: nextAdminRestPhone ?? current.phone,
          email: parsed.data.email ?? current.email,
          lat: parsed.data.lat ?? current.lat,
          lng: parsed.data.lng ?? current.lng,
          description: parsed.data.description ?? current.description,
          logoUrl: parsed.data.logoUrl !== undefined ? parsed.data.logoUrl.trim() : current.logoUrl,
          coverUrl: parsed.data.coverUrl || current.coverUrl,
          deliveryTimeMin: parsed.data.deliveryTimeMin ?? current.deliveryTimeMin,
          deliveryFee: parsed.data.deliveryFee ?? current.deliveryFee,
          minOrder: parsed.data.minOrder ?? current.minOrder,
          priceTier: parsed.data.priceTier ?? current.priceTier,
          discountPct: parsed.data.discountPct ?? current.discountPct,
          openingHours: parsed.data.openingHours ?? current.openingHours,
          openingTime: parsed.data.openingTime ?? current.openingTime,
          closingTime: parsed.data.closingTime ?? current.closingTime,
          orderingEnabled: parsed.data.orderingEnabled ?? current.orderingEnabled,
          availabilityOverride:
            parsed.data.availabilityOverride !== undefined
              ? normalizeAvailabilityOverride(parsed.data.availabilityOverride)
              : current.availabilityOverride,
          deliveryMode: parsed.data.deliveryMode ?? current.deliveryMode,
          sourceWebsiteUrl:
            parsed.data.sourceWebsiteUrl !== undefined
              ? parsed.data.sourceWebsiteUrl.trim()
              : current.sourceWebsiteUrl,
          pricingMode: parsed.data.pricingMode ?? current.pricingMode,
          isOpen: parsed.data.isOpen ?? current.isOpen,
          isNew: parsed.data.isNew ?? current.isNew,
          status: parsed.data.status ?? current.status,
          commissionRate: parsed.data.commissionRate ?? current.commissionRate,
          commissionType: parsed.data.commissionType ?? current.commissionType,
          fixedCommission: parsed.data.fixedCommission ?? current.fixedCommission,
          subscriptionPlan: parsed.data.subscriptionPlan ?? current.subscriptionPlan,
          isSponsored: parsed.data.isSponsored ?? current.isSponsored,
          updatedAt: new Date(),
        })
        .where(eq(restaurants.id, id))
        .returning();

      await db.insert(auditLogs).values({
        actorUid: req.user!.uid,
        action: `restaurant_update_${parsed.data.status || 'config'}`,
        targetType: 'restaurant',
        targetId: String(id),
        details: JSON.stringify(parsed.data),
      });

      const statusAlert = parsed.data.status
        ? buildRestaurantStatusNotification({
            restaurantName: updated[0].name,
            nextStatus: parsed.data.status,
            previousStatus: current.status,
          })
        : null;
      if (statusAlert && updated[0].ownerUid) {
        await db.insert(notifications).values({
          recipientUid: updated[0].ownerUid,
          roleTarget: 'restaurant_owner',
          title: statusAlert.title,
          message: statusAlert.message,
          type: 'system',
        });
        broadcastNotificationEvent({
          recipientUid: updated[0].ownerUid,
          roleTarget: 'restaurant_owner',
          title: statusAlert.title,
          message: statusAlert.message,
          type: 'system',
        });
      }

      res.json({ restaurant: updated[0] });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  }
);

app.delete(
  '/api/admin/restaurants/:id',
  requireAuth,
  requireRole(['admin', 'super_admin']),
  async (req: AuthRequest, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return res.status(400).json({ error: 'Invalid restaurant ID' });

    try {
      const existing = await db.select().from(restaurants).where(eq(restaurants.id, id)).limit(1);
      if (existing.length === 0) return res.status(404).json({ error: 'Restaurant not found' });
      const target = existing[0];

      await db.transaction(async (tx) => {
        const restOrders = await tx
          .select({ id: orders.id })
          .from(orders)
          .where(eq(orders.restaurantId, id));
        const orderIds = restOrders.map((o) => o.id);
        if (orderIds.length > 0) {
          await tx.delete(riderWalletLedger).where(inArray(riderWalletLedger.orderId, orderIds));
          await tx.delete(paymentTransactions).where(inArray(paymentTransactions.orderId, orderIds));
          await tx.delete(orderStatusHistory).where(inArray(orderStatusHistory.orderId, orderIds));
          await tx.delete(orderEmailLogs).where(inArray(orderEmailLogs.orderId, orderIds));
          await tx.delete(orderItems).where(inArray(orderItems.orderId, orderIds));
        }
        await tx.delete(commissionLedger).where(eq(commissionLedger.restaurantId, id));
        await tx.delete(restaurantPayouts).where(eq(restaurantPayouts.restaurantId, id));
        await tx.delete(reviews).where(eq(reviews.restaurantId, id));
        await tx.delete(favorites).where(eq(favorites.restaurantId, id));
        if (orderIds.length > 0) {
          await tx.delete(orders).where(eq(orders.restaurantId, id));
        }
        await tx.delete(foodItems).where(eq(foodItems.restaurantId, id));
        await tx.delete(partnerApiKeys).where(eq(partnerApiKeys.restaurantId, id));
        await tx.delete(riderJobApplications).where(eq(riderJobApplications.restaurantId, id));
        await tx.delete(riderJobs).where(eq(riderJobs.restaurantId, id));
        await tx.delete(vendorAdminMessages).where(eq(vendorAdminMessages.restaurantId, id));
        await tx.delete(restaurants).where(eq(restaurants.id, id));
      });

      await db.insert(auditLogs).values({
        actorUid: req.user!.uid,
        action: 'restaurant_deleted',
        targetType: 'restaurant',
        targetId: String(id),
        details: JSON.stringify({ name: target.name, area: target.area }),
      });

      res.json({ deleted: true, id });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  }
);

app.post(
  '/api/admin/products',
  requireAuth,
  requireRole(['admin', 'super_admin']),
  async (req: AuthRequest, res) => {
    const schema = z.object({
      restaurantId: z.number().int().positive(),
      category: z.string().min(2),
      name: z.string().min(2),
      nameBn: z.string().min(1),
      description: z.string().default(''),
      imageUrl: z.string().default(IMG_BANGLA),
      price: z.number().int().positive(),
      basePrice: z.number().int().positive().nullable().optional(),
      discountPrice: z.number().int().positive().nullable().optional(),
      inStock: z.boolean().default(true),
      stockUnit: z.string().trim().max(24).optional(),
      unitMeasure: z.number().positive().max(100000).nullable().optional(),
      stockQuantity: z.number().min(0).max(1000000).nullable().optional(),
      isAvailable: z.boolean().default(true),
      isVisibleOnStorefront: z.boolean().default(true),
      isPopular: z.boolean().default(false),
      variationsJson: z
        .array(z.object({ name: z.string(), priceDelta: z.number() }))
        .optional(),
      addonsJson: z
        .array(z.object({ name: z.string(), price: z.number() }))
        .optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid product payload' });

    try {
      const restRows = await db
        .select()
        .from(restaurants)
        .where(eq(restaurants.id, parsed.data.restaurantId))
        .limit(1);
      if (restRows.length === 0) return res.status(404).json({ error: 'Restaurant not found' });

      const rest = restRows[0];
      const baseVal = parsed.data.basePrice ?? null;
      const computedPrice =
        baseVal && normalizePricingMode(rest.pricingMode) === 'affiliate_markup'
          ? computeAffiliateMarkedUpPrice({
              basePrice: baseVal,
              pricingMode: rest.pricingMode,
              commissionType: rest.commissionType,
              commissionRate: rest.commissionRate,
              fixedCommission: rest.fixedCommission,
            }).customerPrice
          : parsed.data.price;
      const inferredPack = inferProductPackMeta(
        parsed.data.name,
        parsed.data.stockUnit,
        parsed.data.unitMeasure
      );
      const cleanQty = sanitizePositiveDecimal(parsed.data.stockQuantity, true);
      const nextInStock = cleanQty === 0 ? false : parsed.data.inStock;

      const inserted = await db
        .insert(foodItems)
        .values({
          restaurantId: parsed.data.restaurantId,
          category: parsed.data.category.trim(),
          name: parsed.data.name.trim(),
          nameBn: parsed.data.nameBn.trim(),
          description: parsed.data.description,
          imageUrl: parsed.data.imageUrl.trim() || rest.coverUrl || IMG_BANGLA,
          price: computedPrice,
          basePrice: baseVal,
          discountPrice: parsed.data.discountPrice ?? null,
          inStock: nextInStock,
          stockUnit: inferredPack.stockUnit,
          unitMeasure: inferredPack.unitMeasure,
          stockQuantity: cleanQty,
          isAvailable: parsed.data.isAvailable,
          isVisibleOnStorefront: parsed.data.isVisibleOnStorefront,
          isPopular: parsed.data.isPopular,
          variationsJson:
            parsed.data.variationsJson && parsed.data.variationsJson.length > 0
              ? parsed.data.variationsJson
              : [{ name: 'Regular', priceDelta: 0 }],
          addonsJson: parsed.data.addonsJson ?? [],
          menuVerifiedAt: new Date(),
        })
        .returning();

      await db
        .update(restaurants)
        .set({ menuVerifiedAt: new Date(), updatedAt: new Date() })
        .where(eq(restaurants.id, parsed.data.restaurantId));

      await db.insert(auditLogs).values({
        actorUid: req.user!.uid,
        action: 'product_created',
        targetType: 'food_item',
        targetId: String(inserted[0].id),
        details: JSON.stringify({
          name: inserted[0].name,
          restaurantId: inserted[0].restaurantId,
          isVisibleOnStorefront: inserted[0].isVisibleOnStorefront,
        }),
      });

      res.status(201).json({ product: inserted[0] });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  }
);

app.patch(
  '/api/admin/products/:id',
  requireAuth,
  requireRole(['admin', 'super_admin']),
  async (req: AuthRequest, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return res.status(400).json({ error: 'Invalid product ID' });

    const schema = z.object({
      restaurantId: z.number().int().positive().optional(),
      category: z.string().min(2).optional(),
      name: z.string().min(2).optional(),
      nameBn: z.string().min(1).optional(),
      description: z.string().optional(),
      imageUrl: z.string().optional(),
      price: z.number().int().positive().optional(),
      basePrice: z.number().int().positive().nullable().optional(),
      discountPrice: z.number().int().positive().nullable().optional(),
      inStock: z.boolean().optional(),
      stockUnit: z.string().trim().max(24).optional(),
      unitMeasure: z.number().positive().max(100000).nullable().optional(),
      stockQuantity: z.number().min(0).max(1000000).nullable().optional(),
      isAvailable: z.boolean().optional(),
      isVisibleOnStorefront: z.boolean().optional(),
      isPopular: z.boolean().optional(),
      variationsJson: z
        .array(z.object({ name: z.string(), priceDelta: z.number() }))
        .optional(),
      addonsJson: z
        .array(z.object({ name: z.string(), price: z.number() }))
        .optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid product update payload' });

    try {
      const existing = await db.select().from(foodItems).where(eq(foodItems.id, id)).limit(1);
      if (existing.length === 0) return res.status(404).json({ error: 'Product not found' });
      const cur = existing[0];

      const nextBasePrice =
        parsed.data.basePrice === undefined ? cur.basePrice : parsed.data.basePrice;
      const targetRestId = parsed.data.restaurantId ?? cur.restaurantId;
      let nextPrice = parsed.data.price ?? cur.price;
      if (parsed.data.basePrice !== undefined && parsed.data.basePrice !== null && parsed.data.price === undefined) {
        const restRows = await db
          .select()
          .from(restaurants)
          .where(eq(restaurants.id, targetRestId))
          .limit(1);
        if (restRows[0] && normalizePricingMode(restRows[0].pricingMode) === 'affiliate_markup') {
          nextPrice = computeAffiliateMarkedUpPrice({
            basePrice: parsed.data.basePrice,
            pricingMode: restRows[0].pricingMode,
            commissionType: restRows[0].commissionType,
            commissionRate: restRows[0].commissionRate,
            fixedCommission: restRows[0].fixedCommission,
          }).customerPrice;
        }
      }

      const nextStockUnit =
        parsed.data.stockUnit !== undefined
          ? normalizeProductStockUnit(parsed.data.stockUnit)
          : cur.stockUnit;
      const nextUnitMeasure =
        parsed.data.unitMeasure === undefined
          ? cur.unitMeasure
          : sanitizePositiveDecimal(parsed.data.unitMeasure, false);
      const nextStockQuantity =
        parsed.data.stockQuantity === undefined
          ? cur.stockQuantity
          : parsed.data.stockQuantity === null
          ? null
          : sanitizePositiveDecimal(parsed.data.stockQuantity, true);
      let nextInStock = parsed.data.inStock ?? cur.inStock;
      if (parsed.data.stockQuantity !== undefined && parsed.data.stockQuantity !== null) {
        if (nextStockQuantity === 0) {
          nextInStock = false;
        } else if (
          nextStockQuantity !== null &&
          nextStockQuantity > 0 &&
          parsed.data.inStock === undefined
        ) {
          nextInStock = true;
        }
      }

      const updated = await db
        .update(foodItems)
        .set({
          restaurantId: targetRestId,
          category: parsed.data.category?.trim() || cur.category,
          name: parsed.data.name?.trim() || cur.name,
          nameBn: parsed.data.nameBn?.trim() || cur.nameBn,
          description: parsed.data.description ?? cur.description,
          imageUrl: parsed.data.imageUrl?.trim() || cur.imageUrl,
          price: nextPrice,
          basePrice: nextBasePrice,
          discountPrice:
            parsed.data.discountPrice === undefined ? cur.discountPrice : parsed.data.discountPrice,
          inStock: nextInStock,
          stockUnit: nextStockUnit,
          unitMeasure: nextUnitMeasure,
          stockQuantity: nextStockQuantity,
          isAvailable: parsed.data.isAvailable ?? cur.isAvailable,
          isVisibleOnStorefront:
            parsed.data.isVisibleOnStorefront ?? cur.isVisibleOnStorefront,
          isPopular: parsed.data.isPopular ?? cur.isPopular,
          variationsJson: parsed.data.variationsJson ?? cur.variationsJson,
          addonsJson: parsed.data.addonsJson ?? cur.addonsJson,
          menuVerifiedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(foodItems.id, id))
        .returning();

      await db
        .update(restaurants)
        .set({ menuVerifiedAt: new Date(), updatedAt: new Date() })
        .where(eq(restaurants.id, targetRestId));

      const visibilityChanged =
        parsed.data.isVisibleOnStorefront !== undefined &&
        parsed.data.isVisibleOnStorefront !== cur.isVisibleOnStorefront;

      await db.insert(auditLogs).values({
        actorUid: req.user!.uid,
        action: visibilityChanged ? 'product_visibility_toggled' : 'product_updated',
        targetType: 'food_item',
        targetId: String(id),
        details: JSON.stringify({
          name: updated[0].name,
          price: updated[0].price,
          isVisibleOnStorefront: updated[0].isVisibleOnStorefront,
        }),
      });

      res.json({ product: updated[0] });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  }
);

app.delete(
  '/api/admin/products/:id',
  requireAuth,
  requireRole(['admin', 'super_admin']),
  async (req: AuthRequest, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return res.status(400).json({ error: 'Invalid product ID' });

    try {
      const deleted = await db.delete(foodItems).where(eq(foodItems.id, id)).returning();
      if (deleted.length === 0) return res.status(404).json({ error: 'Product not found' });

      await db.insert(auditLogs).values({
        actorUid: req.user!.uid,
        action: 'product_deleted',
        targetType: 'food_item',
        targetId: String(id),
        details: JSON.stringify({ name: deleted[0].name }),
      });

      res.json({ deleted: true });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  }
);

app.patch(
  '/api/admin/orders/:id/status',
  requireAuth,
  requireRole(['admin', 'super_admin']),
  async (req: AuthRequest, res) => {
    const orderId = parsePositiveIntId(req.params.id);
    const schema = z.object({
      status: z.enum([
        'pending_confirmation',
        'confirmed',
        'accepted',
        'rejected',
        'preparing',
        'ready',
        'rider_assigned',
        'picked_up',
        'on_the_way',
        'delivered',
        'cancelled',
      ]),
      riderUid: z.string().trim().max(120).nullable().optional(),
      note: z.string().trim().max(300).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!orderId || !parsed.success) {
      return res.status(400).json({ error: 'Invalid admin order status payload' });
    }

    try {
      const rows = await db.select().from(orders).where(eq(orders.id, orderId)).limit(1);
      if (rows.length === 0) return res.status(404).json({ error: 'Order not found' });
      const order = rows[0];

      let nextRiderUid = order.riderUid;
      let nextRiderName = order.riderName;
      if (parsed.data.riderUid !== undefined) {
        if (parsed.data.riderUid === null || parsed.data.riderUid === '') {
          nextRiderUid = null;
          nextRiderName = null;
        } else {
          const riderRows = await db
            .select()
            .from(riders)
            .where(eq(riders.uid, parsed.data.riderUid))
            .limit(1);
          if (riderRows.length === 0) {
            return res.status(404).json({ error: 'Selected rider not found' });
          }
          if (riderRows[0].status === 'suspended') {
            return res.status(400).json({ error: 'Cannot assign a suspended rider to an order.' });
          }
          nextRiderUid = riderRows[0].uid;
          nextRiderName = riderRows[0].fullName;
        }
      }

      const cleanNote = sanitizeNoteText(parsed.data.note, 300);

      const updated = await db.transaction(async (tx) => {
        const nextPaymentStatus =
          parsed.data.status === 'delivered' && order.paymentMethod === 'cod'
            ? 'paid'
            : parsed.data.status === 'cancelled' || parsed.data.status === 'rejected'
            ? order.paymentStatus === 'paid'
              ? 'refunded'
              : 'failed'
            : order.paymentStatus;

        const rows = await tx
          .update(orders)
          .set({
            status: parsed.data.status,
            riderUid: nextRiderUid,
            riderName: nextRiderName,
            paymentStatus: nextPaymentStatus,
            cancelReason:
              parsed.data.status === 'cancelled' || parsed.data.status === 'rejected'
                ? cleanNote || (parsed.data.status === 'rejected' ? 'Rejected by Admin/Restaurant' : 'Cancelled by Admin')
                : order.cancelReason,
            updatedAt: new Date(),
          })
          .where(and(eq(orders.id, orderId), eq(orders.status, order.status)))
          .returning();
        if (rows.length === 0) {
          return null;
        }

        await tx.insert(orderStatusHistory).values({
          orderId,
          status: parsed.data.status,
          note: cleanNote || `Admin updated status to ${parsed.data.status.replace(/_/g, ' ')}`,
          actorUid: req.user!.uid,
        });

        if (
          (parsed.data.status === 'cancelled' || parsed.data.status === 'rejected') &&
          order.status !== 'cancelled' &&
          order.status !== 'rejected'
        ) {
          await reverseOrderSplitFinancialsTx(
            tx,
            order,
            cleanNote || (parsed.data.status === 'rejected' ? 'Rejected by Admin/Restaurant' : 'Cancelled by Admin')
          );
        }

        return rows;
      });
      if (!updated || updated.length === 0) {
        return res.status(409).json({ error: 'Order status changed concurrently. Please refresh.' });
      }

      if (parsed.data.status === 'delivered') {
        await settleOrderCommissionIdempotent(orderId);
        await recordRiderDeliveryWalletIdempotent(orderId, undefined, req.user!.uid);
      }

      await db.insert(auditLogs).values({
        actorUid: req.user!.uid,
        action: 'order_override',
        targetType: 'order',
        targetId: String(orderId),
        details: JSON.stringify(parsed.data),
      });

      const restOwnerRows = await db
        .select({ ownerUid: restaurants.ownerUid, email: restaurants.email })
        .from(restaurants)
        .where(eq(restaurants.id, updated[0].restaurantId))
        .limit(1);

      const adminStatusRecipient = await resolveCustomerEmailForOrder(
        updated[0].customerEmail,
        updated[0].customerUid
      );
      if (adminStatusRecipient) {
        const assignedRiderRows = updated[0].riderUid
          ? await db
              .select({ phone: riders.phone })
              .from(riders)
              .where(eq(riders.uid, updated[0].riderUid))
              .limit(1)
          : [];
        await sendAndLogOrderTrackingEmail({
          origin: getRequestOrigin(req),
          orderId: updated[0].id,
          orderNumber: updated[0].orderNumber,
          trackingToken: updated[0].trackingToken,
          customerName: updated[0].customerName,
          customerEmail: adminStatusRecipient,
          restaurantName: updated[0].restaurantName,
          deliveryArea: updated[0].deliveryArea,
          deliveryAddress: updated[0].deliveryAddress,
          subtotal: updated[0].subtotal,
          discountAmount: updated[0].discountAmount,
          couponCode: updated[0].couponCode,
          deliveryFee: updated[0].deliveryFee,
          serviceFee: updated[0].serviceFee,
          taxAmount: updated[0].taxAmount,
          totalAmount: updated[0].totalAmount,
          paymentMethod: updated[0].paymentMethod,
          paymentStatus: updated[0].paymentStatus,
          paymentSplitMode: updated[0].paymentSplitMode,
          onlineFoodPaidAmount: updated[0].onlineFoodPaidAmount,
          cashDueToRider: updated[0].cashDueToRider,
          status: updated[0].status,
          statusEvent: parsed.data.status,
          statusNote:
            parsed.data.note || `Order update: ${parsed.data.status.replace(/_/g, ' ')}`,
          riderName: updated[0].riderName,
          riderPhone: assignedRiderRows[0]?.phone || null,
          etaMinutes: updated[0].estimatedMinutes,
          createdAt: updated[0].createdAt,
          items: updated[0].itemsSnapshotJson,
        });
      }

      await sendMerchantOrderAlertEmail({
        origin: getRequestOrigin(req),
        orderId: updated[0].id,
        orderNumber: updated[0].orderNumber,
        trackingToken: updated[0].trackingToken,
        eventKind: 'status_update',
        restaurantName: updated[0].restaurantName,
        restaurantEmail: restOwnerRows[0]?.email || null,
        customerName: updated[0].customerName,
        customerPhone: updated[0].customerPhone,
        deliveryArea: updated[0].deliveryArea,
        deliveryAddress: updated[0].deliveryAddress,
        totalAmount: updated[0].totalAmount,
        paymentMethod: updated[0].paymentMethod,
        paymentStatus: updated[0].paymentStatus,
        status: updated[0].status,
        statusNote: parsed.data.note || `Order update: ${parsed.data.status.replace(/_/g, ' ')}`,
        riderName: updated[0].riderName,
        items: updated[0].itemsSnapshotJson,
      }).catch(() => []);

      broadcastOrderEvent('order:updated', {
        orderId: updated[0].id,
        orderNumber: updated[0].orderNumber,
        restaurantId: updated[0].restaurantId,
        restaurantName: updated[0].restaurantName,
        restaurantOwnerUid: restOwnerRows[0]?.ownerUid || null,
        customerUid: updated[0].customerUid,
        riderUid: updated[0].riderUid,
        riderName: updated[0].riderName,
        status: updated[0].status,
        deliveryMode: updated[0].deliveryMode,
        deliveryArea: updated[0].deliveryArea,
        totalAmount: updated[0].totalAmount,
      });
      broadcastNotificationEvent({
        recipientUid: updated[0].customerUid,
        roleTarget: 'customer',
        title: `Order ${updated[0].orderNumber}: ${parsed.data.status.replace('_', ' ')}`,
        message: parsed.data.note || `${updated[0].restaurantName} order updated.`,
        type: 'order',
        relatedOrderId: updated[0].id,
      });
      if (restOwnerRows[0]?.ownerUid) {
        broadcastNotificationEvent({
          recipientUid: restOwnerRows[0].ownerUid,
          roleTarget: 'restaurant_owner',
          title: `Order ${updated[0].orderNumber}: ${parsed.data.status.replace('_', ' ')}`,
          message: `Order status updated to ${parsed.data.status.replace('_', ' ')}.`,
          type: 'order',
          relatedOrderId: updated[0].id,
        });
      }

      res.json({ order: updated[0] });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  }
);

app.patch(
  '/api/admin/orders/:id/refund',
  requireAuth,
  requireRole(['admin', 'super_admin']),
  async (req: AuthRequest, res) => {
    const orderId = parsePositiveIntId(req.params.id);
    const schema = z.object({
      reason: z.string().trim().max(300).optional(),
    });
    const parsed = schema.safeParse(req.body || {});
    if (!orderId || !parsed.success) return res.status(400).json({ error: 'Invalid refund request' });

    const cleanReason = parsed.data.reason || 'Cancelled & refunded by Super Admin';

    try {
      const result = await db.transaction(async (tx) => {
        const rows = await tx.select().from(orders).where(eq(orders.id, orderId)).limit(1);
        if (rows.length === 0) return { kind: 'not_found' as const };
        const order = rows[0];
        if (
          order.status === 'cancelled' &&
          (order.paymentStatus === 'refunded' || order.paymentStatus === 'failed')
        ) {
          return { kind: 'conflict' as const };
        }

        const updated = await tx
          .update(orders)
          .set({
            status: 'cancelled',
            paymentStatus: order.paymentStatus === 'paid' ? 'refunded' : 'failed',
            cancelReason: cleanReason,
            updatedAt: new Date(),
          })
          .where(and(eq(orders.id, order.id), eq(orders.status, order.status)))
          .returning();
        if (updated.length === 0) {
          return { kind: 'conflict' as const };
        }

        const existingReversal = await tx
          .select()
          .from(commissionLedger)
          .where(
            and(
              eq(commissionLedger.orderId, order.id),
              eq(commissionLedger.entryType, 'commission_reversal')
            )
          )
          .limit(1);

        if (existingReversal.length === 0 && order.platformCommission > 0) {
          await tx.insert(commissionLedger).values({
            orderId: order.id,
            restaurantId: order.restaurantId,
            entryType: 'commission_reversal',
            grossAmount: -Math.max(0, order.subtotal - order.discountAmount),
            commissionAmount: -order.platformCommission,
            netRestaurantAmount: -order.restaurantEarnings,
            deliveryFeeAmount: -order.deliveryFee,
            note: `Refund reversal for ${order.orderNumber}`,
          });
        }

        await tx.insert(orderStatusHistory).values({
          orderId: order.id,
          status: 'cancelled',
          note: 'Order cancelled and commission reversed by Super Admin',
          actorUid: req.user!.uid,
        });

        await reverseOrderSplitFinancialsTx(tx, order, cleanReason);

        await tx.insert(auditLogs).values({
          actorUid: req.user!.uid,
          action: 'order_refund',
          targetType: 'order',
          targetId: String(order.id),
          details: JSON.stringify({ orderNumber: order.orderNumber }),
        });

        return { kind: 'ok' as const, order: updated[0] };
      });
      if (result.kind === 'not_found') return res.status(404).json({ error: 'Order not found' });
      if (result.kind === 'conflict') {
        return res.status(409).json({ error: 'Order has already been cancelled and refunded.' });
      }
      const refundedOrder = result.order;

      const restOwnerRows = await db
        .select({ ownerUid: restaurants.ownerUid, email: restaurants.email })
        .from(restaurants)
        .where(eq(restaurants.id, refundedOrder.restaurantId))
        .limit(1);

      const refundRecipient = await resolveCustomerEmailForOrder(
        refundedOrder.customerEmail,
        refundedOrder.customerUid
      );
      if (refundRecipient) {
        await sendAndLogOrderTrackingEmail({
          origin: getRequestOrigin(req),
          orderId: refundedOrder.id,
          orderNumber: refundedOrder.orderNumber,
          trackingToken: refundedOrder.trackingToken,
          customerName: refundedOrder.customerName,
          customerEmail: refundRecipient,
          restaurantName: refundedOrder.restaurantName,
          deliveryArea: refundedOrder.deliveryArea,
          deliveryAddress: refundedOrder.deliveryAddress,
          subtotal: refundedOrder.subtotal,
          discountAmount: refundedOrder.discountAmount,
          couponCode: refundedOrder.couponCode,
          deliveryFee: refundedOrder.deliveryFee,
          serviceFee: refundedOrder.serviceFee,
          taxAmount: refundedOrder.taxAmount,
          totalAmount: refundedOrder.totalAmount,
          paymentMethod: refundedOrder.paymentMethod,
          paymentStatus: refundedOrder.paymentStatus,
          paymentSplitMode: refundedOrder.paymentSplitMode,
          onlineFoodPaidAmount: refundedOrder.onlineFoodPaidAmount,
          cashDueToRider: refundedOrder.cashDueToRider,
          status: refundedOrder.status,
          statusEvent: 'cancelled',
          statusNote: refundedOrder.cancelReason || 'Order cancelled & refunded by Admin',
          riderName: refundedOrder.riderName,
          etaMinutes: refundedOrder.estimatedMinutes,
          createdAt: refundedOrder.createdAt,
          items: refundedOrder.itemsSnapshotJson,
        });
      }

      await sendMerchantOrderAlertEmail({
        origin: getRequestOrigin(req),
        orderId: refundedOrder.id,
        orderNumber: refundedOrder.orderNumber,
        trackingToken: refundedOrder.trackingToken,
        eventKind: 'status_update',
        restaurantName: refundedOrder.restaurantName,
        restaurantEmail: restOwnerRows[0]?.email || null,
        customerName: refundedOrder.customerName,
        customerPhone: refundedOrder.customerPhone,
        deliveryArea: refundedOrder.deliveryArea,
        deliveryAddress: refundedOrder.deliveryAddress,
        totalAmount: refundedOrder.totalAmount,
        paymentMethod: refundedOrder.paymentMethod,
        paymentStatus: refundedOrder.paymentStatus,
        status: refundedOrder.status,
        statusNote: refundedOrder.cancelReason || 'Order cancelled & refunded by Admin',
        riderName: refundedOrder.riderName,
        items: refundedOrder.itemsSnapshotJson,
      }).catch(() => []);

      broadcastOrderEvent('order:updated', {
        orderId: refundedOrder.id,
        orderNumber: refundedOrder.orderNumber,
        restaurantId: refundedOrder.restaurantId,
        restaurantName: refundedOrder.restaurantName,
        restaurantOwnerUid: restOwnerRows[0]?.ownerUid || null,
        customerUid: refundedOrder.customerUid,
        riderUid: refundedOrder.riderUid,
        riderName: refundedOrder.riderName,
        status: refundedOrder.status,
        deliveryMode: refundedOrder.deliveryMode,
        deliveryArea: refundedOrder.deliveryArea,
        totalAmount: refundedOrder.totalAmount,
      });
      broadcastNotificationEvent({
        recipientUid: refundedOrder.customerUid,
        roleTarget: 'customer',
        title: `Order ${refundedOrder.orderNumber}: Cancelled & Refunded`,
        message: refundedOrder.cancelReason || `${refundedOrder.restaurantName} order cancelled and refunded.`,
        type: 'order',
        relatedOrderId: refundedOrder.id,
      });
      if (restOwnerRows[0]?.ownerUid) {
        broadcastNotificationEvent({
          recipientUid: restOwnerRows[0].ownerUid,
          roleTarget: 'restaurant_owner',
          title: `Order ${refundedOrder.orderNumber}: Cancelled`,
          message: refundedOrder.cancelReason || 'Order cancelled and commission reversed by Admin.',
          type: 'order',
          relatedOrderId: refundedOrder.id,
        });
      }

      res.json({ order: refundedOrder });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  }
);

app.patch(
  '/api/admin/orders/:id',
  requireAuth,
  requireRole(['admin', 'super_admin']),
  async (req: AuthRequest, res) => {
    const orderId = parsePositiveIntId(req.params.id);
    if (!orderId) return res.status(400).json({ error: 'Invalid order ID' });

    const schema = z.object({
      customerName: z.string().trim().min(2).max(120).optional(),
      customerPhone: z.string().trim().min(7).max(25).optional(),
      customerEmail: z.string().trim().email().max(160).optional().or(z.literal('')),
      deliveryAddress: z.string().trim().min(3).max(300).optional(),
      deliveryArea: z.string().trim().min(2).max(120).optional(),
      deliveryInstructions: z.string().trim().max(300).optional(),
      estimatedMinutes: z.number().int().min(5).max(240).optional(),
      deliveryFee: z.number().int().min(0).max(2000).optional(),
      serviceFee: z.number().int().min(0).max(1000).optional(),
      discountAmount: z.number().int().min(0).max(50000).optional(),
      taxAmount: z.number().int().min(0).max(10000).optional(),
      paymentMethod: z.string().trim().min(2).max(40).optional(),
      paymentStatus: z.enum(['pending', 'paid', 'failed', 'refunded']).optional(),
      paymentSplitMode: z
        .enum(['online_food_cash_delivery', 'full_online', 'legacy_cod'])
        .optional(),
      cashCollectionStatus: z.enum(['pending', 'collected', 'reversed']).optional(),
      note: z.string().trim().max(240).optional(),
    });
    const parsed = schema.safeParse(req.body || {});
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid admin order edit payload' });
    }
    let normalizedAdminPhone: string | undefined;
    if (parsed.data.customerPhone !== undefined) {
      const pCheck = validateContactPhone(parsed.data.customerPhone);
      if (pCheck.valid === false) {
        return res.status(400).json({ error: pCheck.reason });
      }
      normalizedAdminPhone = pCheck.normalized;
    }

    try {
      const existingRows = await db.select().from(orders).where(eq(orders.id, orderId)).limit(1);
      if (existingRows.length === 0) return res.status(404).json({ error: 'Order not found' });
      const cur = existingRows[0];

      if (parsed.data.paymentMethod !== undefined) {
        const normalizedPm = normalizeGatewayCode(parsed.data.paymentMethod);
        const gatewayRows = await ensureDefaultPaymentGateways();
        const known =
          normalizedPm === 'cod' ||
          gatewayRows.some((g) => normalizeGatewayCode(g.code) === normalizedPm);
        if (!known) {
          return res.status(400).json({ error: `Unsupported payment method "${parsed.data.paymentMethod}".` });
        }
      }

      const settingsRow = await getPlatformSettingsRow();
      const financialConfig = mergeDeliveryFinancialConfig(settingsRow?.deliveryFinancialConfig);
      const recalculated = recalculateAdminOrderTotals(
        {
          subtotal: cur.subtotal,
          discountAmount: cur.discountAmount,
          deliveryFee: cur.deliveryFee,
          serviceFee: cur.serviceFee,
          taxAmount: cur.taxAmount,
          commissionRate: cur.commissionRate,
          paymentMethod: cur.paymentMethod,
          paymentStatus: cur.paymentStatus,
          paymentSplitMode: cur.paymentSplitMode,
          cashCollectionStatus: cur.cashCollectionStatus,
          riderEarningRule: financialConfig.riderEarningRule,
        },
        parsed.data
      );

      const updated = await db
        .update(orders)
        .set({
          customerName: parsed.data.customerName ?? cur.customerName,
          customerPhone: normalizedAdminPhone ?? cur.customerPhone,
          customerEmail:
            parsed.data.customerEmail !== undefined
              ? parsed.data.customerEmail.trim()
              : cur.customerEmail,
          deliveryAddress: parsed.data.deliveryAddress ?? cur.deliveryAddress,
          deliveryArea: parsed.data.deliveryArea ?? cur.deliveryArea,
          deliveryInstructions:
            parsed.data.deliveryInstructions !== undefined
              ? parsed.data.deliveryInstructions
              : cur.deliveryInstructions,
          estimatedMinutes: parsed.data.estimatedMinutes ?? cur.estimatedMinutes,
          discountAmount: recalculated.discountAmount,
          deliveryFee: recalculated.deliveryFee,
          serviceFee: recalculated.serviceFee,
          taxAmount: recalculated.taxAmount,
          totalAmount: recalculated.totalAmount,
          platformCommission: recalculated.platformCommission,
          restaurantEarnings: recalculated.restaurantEarnings,
          paymentMethod: recalculated.paymentMethod,
          paymentStatus: recalculated.paymentStatus,
          paymentSplitMode: recalculated.paymentSplitMode,
          onlineFoodPaidAmount: recalculated.onlineFoodPaidAmount,
          cashDueToRider: recalculated.cashDueToRider,
          riderEarningAmount: recalculated.riderEarningAmount,
          foodoraDeliveryCommission: recalculated.foodoraDeliveryCommission,
          cashCollectionStatus: recalculated.cashCollectionStatus,
          cashCollectedAmount: recalculated.cashCollectedAmount,
          cashCollectedAt:
            recalculated.cashCollectionStatus === 'collected' && !cur.cashCollectedAt
              ? new Date()
              : cur.cashCollectedAt,
          updatedAt: new Date(),
        })
        .where(eq(orders.id, orderId))
        .returning();

      await db.insert(orderStatusHistory).values({
        orderId,
        status: updated[0].status,
        note: parsed.data.note?.trim() || 'Order details updated by Super Admin',
        actorUid: req.user!.uid,
      });

      await db.insert(auditLogs).values({
        actorUid: req.user!.uid,
        action: 'order_edited',
        targetType: 'order',
        targetId: String(orderId),
        details: JSON.stringify(parsed.data),
      });

      broadcastOrderEvent('order:updated', {
        orderId: updated[0].id,
        orderNumber: updated[0].orderNumber,
        restaurantId: updated[0].restaurantId,
        restaurantName: updated[0].restaurantName,
        customerUid: updated[0].customerUid,
        riderUid: updated[0].riderUid,
        riderName: updated[0].riderName,
        status: updated[0].status,
        deliveryMode: updated[0].deliveryMode,
        deliveryArea: updated[0].deliveryArea,
        totalAmount: updated[0].totalAmount,
      });

      res.json({ order: updated[0] });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  }
);

app.delete(
  '/api/admin/orders/:id',
  requireAuth,
  requireRole(['admin', 'super_admin']),
  async (req: AuthRequest, res) => {
    const orderId = parsePositiveIntId(req.params.id);
    if (!orderId) return res.status(400).json({ error: 'Invalid order ID' });

    try {
      const existing = await db.select().from(orders).where(eq(orders.id, orderId)).limit(1);
      if (existing.length === 0) return res.status(404).json({ error: 'Order not found' });
      const cur = existing[0];

      await db.transaction(async (tx) => {
        await tx.delete(riderWalletLedger).where(eq(riderWalletLedger.orderId, orderId));
        await tx.delete(paymentTransactions).where(eq(paymentTransactions.orderId, orderId));
        await tx.delete(commissionLedger).where(eq(commissionLedger.orderId, orderId));
        await tx.delete(reviews).where(eq(reviews.orderId, orderId));
        await tx.delete(orderStatusHistory).where(eq(orderStatusHistory.orderId, orderId));
        await tx.delete(orderEmailLogs).where(eq(orderEmailLogs.orderId, orderId));
        await tx.delete(orderItems).where(eq(orderItems.orderId, orderId));
        await tx.delete(orders).where(eq(orders.id, orderId));
      });

      await db.insert(auditLogs).values({
        actorUid: req.user!.uid,
        action: 'order_deleted',
        targetType: 'order',
        targetId: String(orderId),
        details: JSON.stringify({ orderNumber: cur.orderNumber, totalAmount: cur.totalAmount }),
      });

      res.json({ deleted: true, id: orderId });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  }
);

app.patch(
  '/api/admin/payouts/:id',
  requireAuth,
  requireRole(['admin', 'super_admin']),
  async (req: AuthRequest, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return res.status(400).json({ error: 'Invalid payout ID' });
    const status = req.body.status === 'rejected' ? 'rejected' : 'paid';

    try {
      const updated = await db
        .update(restaurantPayouts)
        .set({
          status,
          referenceId: status === 'paid' ? `PAY-${Date.now().toString(36).toUpperCase()}` : '',
          processedAt: new Date(),
        })
        .where(eq(restaurantPayouts.id, id))
        .returning();
      if (updated.length === 0) return res.status(404).json({ error: 'Payout not found' });

      await db.insert(auditLogs).values({
        actorUid: req.user!.uid,
        action: `payout_${status}`,
        targetType: 'payout',
        targetId: String(id),
        details: JSON.stringify({ amount: updated[0].amount }),
      });

      const ownerRows = await db
        .select({ ownerUid: restaurants.ownerUid })
        .from(restaurants)
        .where(eq(restaurants.id, updated[0].restaurantId))
        .limit(1);
      const ownerUid = ownerRows[0]?.ownerUid;
      if (ownerUid) {
        const payoutNotif = buildPayoutNotificationForOwner({
          restaurantName: updated[0].restaurantName,
          amount: updated[0].amount,
          status: status === 'paid' ? 'paid' : 'rejected',
          referenceId: updated[0].referenceId || undefined,
        });
        await db.insert(notifications).values({
          recipientUid: ownerUid,
          roleTarget: 'restaurant_owner',
          title: payoutNotif.title,
          message: payoutNotif.message,
          type: 'system',
        });
        broadcastNotificationEvent({
          recipientUid: ownerUid,
          roleTarget: 'restaurant_owner',
          title: payoutNotif.title,
          message: payoutNotif.message,
          type: 'system',
        });
      }

      res.json({ payout: updated[0] });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  }
);

app.post(
  '/api/admin/coupons',
  requireAuth,
  requireRole(['admin', 'super_admin']),
  async (req: AuthRequest, res) => {
    const sanitized = sanitizeCouponPatch(req.body || {});
    if (!sanitized.valid || !sanitized.data.code || !sanitized.data.title || !sanitized.data.type) {
      return res.status(400).json({
        error: !sanitized.valid ? sanitized.reason : 'Code, title, and discount type are required.',
      });
    }

    try {
      const inserted = await db
        .insert(coupons)
        .values({
          code: sanitized.data.code,
          title: sanitized.data.title,
          type: sanitized.data.type,
          value: sanitized.data.value ?? 0,
          minOrder: sanitized.data.minOrder ?? 0,
          maxDiscount: sanitized.data.maxDiscount ?? 300,
          usageLimit: sanitized.data.usageLimit ?? 1000,
          restaurantId: sanitized.data.restaurantId ?? null,
          isActive: sanitized.data.isActive ?? true,
          expiresAt: sanitized.data.expiresAt ? new Date(sanitized.data.expiresAt) : null,
        })
        .returning();

      await db.insert(auditLogs).values({
        actorUid: req.user!.uid,
        action: 'coupon_created',
        targetType: 'coupon',
        targetId: String(inserted[0].id),
        details: JSON.stringify({ code: inserted[0].code }),
      });

      res.status(201).json({ coupon: inserted[0] });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  }
);

app.patch(
  '/api/admin/coupons/:id',
  requireAuth,
  requireRole(['admin', 'super_admin']),
  async (req: AuthRequest, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return res.status(400).json({ error: 'Invalid coupon ID' });

    const sanitized = sanitizeCouponPatch(req.body || {});
    if (!sanitized.valid) {
      return res.status(400).json({ error: sanitized.reason });
    }

    try {
      const rows = await db.select().from(coupons).where(eq(coupons.id, id)).limit(1);
      if (rows.length === 0) return res.status(404).json({ error: 'Coupon not found' });
      const cur = rows[0];

      const updated = await db
        .update(coupons)
        .set({
          code: sanitized.data.code ?? cur.code,
          title: sanitized.data.title ?? cur.title,
          type: sanitized.data.type ?? cur.type,
          value: sanitized.data.value ?? cur.value,
          minOrder: sanitized.data.minOrder ?? cur.minOrder,
          maxDiscount: sanitized.data.maxDiscount ?? cur.maxDiscount,
          usageLimit: sanitized.data.usageLimit ?? cur.usageLimit,
          restaurantId:
            sanitized.data.restaurantId !== undefined ? sanitized.data.restaurantId : cur.restaurantId,
          isActive: sanitized.data.isActive ?? cur.isActive,
          expiresAt:
            sanitized.data.expiresAt !== undefined
              ? sanitized.data.expiresAt
                ? new Date(sanitized.data.expiresAt)
                : null
              : cur.expiresAt,
        })
        .where(eq(coupons.id, id))
        .returning();

      await db.insert(auditLogs).values({
        actorUid: req.user!.uid,
        action: 'coupon_updated',
        targetType: 'coupon',
        targetId: String(id),
        details: JSON.stringify(sanitized.data),
      });

      res.json({ coupon: updated[0] });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  }
);

app.delete(
  '/api/admin/coupons/:id',
  requireAuth,
  requireRole(['admin', 'super_admin']),
  async (req: AuthRequest, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return res.status(400).json({ error: 'Invalid coupon ID' });

    try {
      await db.delete(coupons).where(eq(coupons.id, id));
      await db.insert(auditLogs).values({
        actorUid: req.user!.uid,
        action: 'coupon_deleted',
        targetType: 'coupon',
        targetId: String(id),
        details: JSON.stringify({ id }),
      });
      res.json({ deleted: true });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  }
);

app.patch(
  '/api/admin/settings',
  requireAuth,
  requireRole(['admin', 'super_admin']),
  async (req: AuthRequest, res) => {
    const settingsSchema = z.object({
      platformName: z.string().trim().min(2).max(120).optional(),
      defaultCommissionPct: z.union([z.number().finite().min(0).max(50), z.string()]).optional(),
      defaultDeliveryFee: z.number().finite().min(0).max(1000).optional(),
      serviceFee: z.number().finite().min(0).max(500).optional(),
      minOrderDefault: z.number().finite().min(0).max(10000).optional(),
      pathaoEnabled: z.boolean().optional(),
      pathaoSandbox: z.boolean().optional(),
      bkashEnabled: z.boolean().optional(),
      bkashSandbox: z.boolean().optional(),
      sslcommerzEnabled: z.boolean().optional(),
      sslcommerzSandbox: z.boolean().optional(),
      storefrontConfig: z.record(z.string(), z.unknown()).optional(),
    });
    const parsedSettings = settingsSchema.safeParse(req.body || {});
    if (!parsedSettings.success) {
      return res.status(400).json({ error: 'Invalid platform settings values.' });
    }
    const numericComm =
      parsedSettings.data.defaultCommissionPct !== undefined
        ? Number(parsedSettings.data.defaultCommissionPct)
        : null;
    if (numericComm !== null && (!Number.isFinite(numericComm) || numericComm < 0 || numericComm > 50)) {
      return res.status(400).json({ error: 'Commission percentage must be between 0 and 50.' });
    }

    try {
      const existing = await db.select().from(platformSettings).limit(1);
      if (existing.length === 0) return res.status(404).json({ error: 'Settings missing' });
      const cur = existing[0];
      const curStorefront =
        cur.storefrontConfig && typeof cur.storefrontConfig === 'object' ? cur.storefrontConfig : {};
      const incomingStorefront =
        req.body.storefrontConfig && typeof req.body.storefrontConfig === 'object'
          ? (req.body.storefrontConfig as Record<string, unknown>)
          : null;
      const sanitizedStorefront = incomingStorefront
        ? {
            ...incomingStorefront,
            ...(typeof incomingStorefront.googleSiteVerification === 'string'
              ? {
                  googleSiteVerification: normalizeGoogleSiteVerificationToken(
                    incomingStorefront.googleSiteVerification
                  ),
                }
              : {}),
            ...(typeof incomingStorefront.googleAnalyticsId === 'string'
              ? {
                  googleAnalyticsId: normalizeGoogleAnalyticsId(
                    incomingStorefront.googleAnalyticsId
                  ),
                }
              : {}),
            ...(typeof incomingStorefront.googleTagManagerId === 'string'
              ? {
                  googleTagManagerId: normalizeGoogleTagManagerId(
                    incomingStorefront.googleTagManagerId
                  ),
                }
              : {}),
            ...(typeof incomingStorefront.metaPixelId === 'string'
              ? {
                  metaPixelId: normalizeMetaPixelId(incomingStorefront.metaPixelId),
                }
              : {}),
            ...(Array.isArray(incomingStorefront.customBanners)
              ? {
                  customBanners: normalizeCustomBanners(incomingStorefront.customBanners),
                }
              : {}),
          }
        : null;
      const nextStorefront = sanitizedStorefront
        ? { ...curStorefront, ...sanitizedStorefront }
        : curStorefront;

      const updated = await db
        .update(platformSettings)
        .set({
          platformName:
            typeof req.body.platformName === 'string' && req.body.platformName.trim()
              ? req.body.platformName.trim()
              : cur.platformName,
          defaultCommissionPct: req.body.defaultCommissionPct ?? cur.defaultCommissionPct,
          defaultDeliveryFee:
            typeof req.body.defaultDeliveryFee === 'number'
              ? req.body.defaultDeliveryFee
              : cur.defaultDeliveryFee,
          serviceFee:
            typeof req.body.serviceFee === 'number' ? req.body.serviceFee : cur.serviceFee,
          minOrderDefault:
            typeof req.body.minOrderDefault === 'number'
              ? req.body.minOrderDefault
              : cur.minOrderDefault,
          pathaoEnabled: req.body.pathaoEnabled ?? cur.pathaoEnabled,
          pathaoSandbox: req.body.pathaoSandbox ?? cur.pathaoSandbox,
          bkashEnabled: req.body.bkashEnabled ?? cur.bkashEnabled,
          bkashSandbox: req.body.bkashSandbox ?? cur.bkashSandbox,
          sslcommerzEnabled: req.body.sslcommerzEnabled ?? cur.sslcommerzEnabled,
          sslcommerzSandbox: req.body.sslcommerzSandbox ?? cur.sslcommerzSandbox,
          storefrontConfig: nextStorefront,
          updatedAt: new Date(),
        })
        .where(eq(platformSettings.id, cur.id))
        .returning();

      await db.insert(auditLogs).values({
        actorUid: req.user!.uid,
        action: 'platform_settings_updated',
        targetType: 'platform_settings',
        targetId: String(cur.id),
        details: JSON.stringify(req.body),
      });

      res.json({ settings: updated[0] });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  }
);

app.post(
  '/api/admin/users',
  requireAuth,
  requireRole(['admin', 'super_admin']),
  async (req: AuthRequest, res) => {
    const schema = z.object({
      email: z.string().trim().email(),
      fullName: z.string().trim().min(2).max(120),
      phone: z.string().trim().max(40).optional(),
      role: z.enum(['customer', 'restaurant_owner', 'rider', 'admin', 'super_admin']).default('customer'),
      status: z.enum(['active', 'suspended']).default('active'),
      password: z.string().min(6).max(100).optional(),
    });
    const parsed = schema.safeParse(req.body || {});
    if (!parsed.success) {
      return res.status(400).json({ error: 'Valid email and full name are required.' });
    }
    let normalizedUserPhone = '';
    if (parsed.data.phone && parsed.data.phone.trim()) {
      const pCheck = validateContactPhone(parsed.data.phone);
      if (pCheck.valid === false) {
        return res.status(400).json({ error: pCheck.reason });
      }
      normalizedUserPhone = pCheck.normalized;
    }

    const emailLower = parsed.data.email.toLowerCase();
    if (
      (parsed.data.role === 'admin' || parsed.data.role === 'super_admin') &&
      req.user!.role !== 'super_admin'
    ) {
      return res.status(403).json({
        error: 'Only Super Admin can create Admin or Super Admin accounts.',
      });
    }

    try {
      const existing = await db.select().from(users).where(eq(users.email, emailLower)).limit(1);
      if (existing.length > 0) {
        return res.status(409).json({ error: 'A user with this email already exists.' });
      }
      const uid = `usr-${crypto.randomUUID().slice(0, 12)}`;
      const inserted = await db
        .insert(users)
        .values({
          uid,
          email: emailLower,
          fullName: parsed.data.fullName,
          phone: normalizedUserPhone,
          role: parsed.data.role,
          status: parsed.data.status,
        })
        .returning();

      if (parsed.data.password) {
        await db
          .insert(localCredentials)
          .values({
            email: emailLower,
            uid,
            passwordHash: hashPasswordScrypt(parsed.data.password),
          })
          .onConflictDoUpdate({
            target: localCredentials.email,
            set: { uid, passwordHash: hashPasswordScrypt(parsed.data.password) },
          });
      }

      await db.insert(auditLogs).values({
        actorUid: req.user!.uid,
        action: 'user_created',
        targetType: 'user',
        targetId: String(inserted[0].id),
        details: JSON.stringify({ email: emailLower, role: parsed.data.role }),
      });

      res.status(201).json({ user: inserted[0] });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  }
);

app.patch(
  '/api/admin/users/:id',
  requireAuth,
  requireRole(['admin', 'super_admin']),
  async (req: AuthRequest, res) => {
    const id = parsePositiveIntId(req.params.id);
    if (!id) return res.status(400).json({ error: 'Invalid user ID' });

    const allowedRoles = ['customer', 'restaurant_owner', 'rider', 'admin', 'super_admin'];
    try {
      const existing = await db.select().from(users).where(eq(users.id, id)).limit(1);
      if (existing.length === 0) return res.status(404).json({ error: 'User not found' });
      const target = existing[0];
      const nextStatus =
        req.body.status === 'suspended' || req.body.status === 'active'
          ? req.body.status
          : target.status;
      const nextRole =
        typeof req.body.role === 'string' && allowedRoles.includes(req.body.role)
          ? req.body.role
          : target.role;

      const decision = canActorModifyUserAccount({
        actorUid: req.user!.uid,
        actorRole: req.user!.role,
        targetUid: target.uid,
        targetEmail: target.email,
        currentRole: target.role,
        nextRole,
        nextStatus,
      });
      if (!decision.allowed) {
        return res.status(403).json({ error: decision.reason || 'Forbidden: Role change not permitted.' });
      }

      const nextFullName =
        typeof req.body.fullName === 'string' && req.body.fullName.trim().length >= 2
          ? req.body.fullName.trim().slice(0, 120)
          : target.fullName;
      let nextPhone = target.phone;
      if (typeof req.body.phone === 'string') {
        const trimmedPhone = req.body.phone.trim();
        if (trimmedPhone) {
          const pCheck = validateContactPhone(trimmedPhone);
          if (pCheck.valid === false) {
            return res.status(400).json({ error: pCheck.reason });
          }
          nextPhone = pCheck.normalized;
        } else {
          nextPhone = '';
        }
      }
      const nextEmail =
        typeof req.body.email === 'string' &&
        req.body.email.includes('@') &&
        !isProtectedSuperAdminEmail(target.email)
          ? req.body.email.trim().toLowerCase()
          : target.email;

      const updated = await db
        .update(users)
        .set({
          fullName: nextFullName,
          phone: nextPhone,
          email: nextEmail,
          status: nextStatus,
          role: nextRole,
          updatedAt: new Date(),
        })
        .where(eq(users.id, id))
        .returning();

      if (typeof req.body.newPassword === 'string' && req.body.newPassword.trim().length >= 6) {
        await db
          .insert(localCredentials)
          .values({
            email: updated[0].email.toLowerCase(),
            uid: updated[0].uid,
            passwordHash: hashPasswordScrypt(req.body.newPassword.trim()),
          })
          .onConflictDoUpdate({
            target: localCredentials.email,
            set: { uid: updated[0].uid, passwordHash: hashPasswordScrypt(req.body.newPassword.trim()) },
          });
      }

      await db.insert(auditLogs).values({
        actorUid: req.user!.uid,
        action: 'user_updated',
        targetType: 'user',
        targetId: String(id),
        details: JSON.stringify({ role: nextRole, status: nextStatus, fullName: nextFullName }),
      });

      res.json({ user: updated[0] });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  }
);

app.delete(
  '/api/admin/users/:id',
  requireAuth,
  requireRole(['admin', 'super_admin']),
  async (req: AuthRequest, res) => {
    const id = parsePositiveIntId(req.params.id);
    if (!id) return res.status(400).json({ error: 'Invalid user ID' });

    try {
      const existing = await db.select().from(users).where(eq(users.id, id)).limit(1);
      if (existing.length === 0) return res.status(404).json({ error: 'User not found' });
      const target = existing[0];

      const decision = canActorDeleteUserAccount({
        actorUid: req.user!.uid,
        actorRole: req.user!.role,
        targetUid: target.uid,
        targetEmail: target.email,
        targetRole: target.role,
      });
      if (!decision.allowed) {
        return res.status(403).json({ error: decision.reason || 'Forbidden' });
      }

      await db.transaction(async (tx) => {
        await tx.delete(localCredentials).where(eq(localCredentials.uid, target.uid));
        await tx.delete(customerAddresses).where(eq(customerAddresses.userUid, target.uid));
        await tx.delete(favorites).where(eq(favorites.customerUid, target.uid));
        await tx.delete(notifications).where(eq(notifications.recipientUid, target.uid));
        await tx.delete(users).where(eq(users.id, id));
      });

      await db.insert(auditLogs).values({
        actorUid: req.user!.uid,
        action: 'user_deleted',
        targetType: 'user',
        targetId: String(id),
        details: JSON.stringify({ email: target.email, role: target.role }),
      });

      res.json({ deleted: true, id });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  }
);

app.post(
  '/api/admin/riders',
  requireAuth,
  requireRole(['admin', 'super_admin']),
  async (req: AuthRequest, res) => {
    const schema = z.object({
      fullName: z.string().trim().min(2).max(120),
      phone: z.string().trim().min(6).max(40),
      email: z.string().trim().email(),
      vehicleType: z.string().trim().min(2).max(40).default('Motorbike'),
      zone: z.string().trim().min(2).max(120).default('Gulshan / Banani'),
      nidNumber: z.string().trim().max(60).optional(),
      restaurantId: z.number().int().positive().nullable().optional(),
      status: z.enum(['pending', 'approved', 'suspended']).default('approved'),
      isAvailable: z.boolean().default(true),
      currentLat: z.number().min(-90).max(90).optional(),
      currentLng: z.number().min(-180).max(180).optional(),
    });
    const parsed = schema.safeParse(req.body || {});
    if (!parsed.success) {
      return res.status(400).json({ error: 'Valid rider name, phone, and email are required.' });
    }
    const adminRiderPhoneCheck = validateBangladeshPhone(parsed.data.phone);
    if (adminRiderPhoneCheck.valid === false) {
      return res.status(400).json({ error: adminRiderPhoneCheck.reason });
    }
    const adminRiderNidCheck = validateRiderNidOrLicense(
      parsed.data.nidNumber || '',
      parsed.data.vehicleType,
      { optionalForAll: true }
    );
    if (adminRiderNidCheck.valid === false) {
      return res.status(400).json({ error: adminRiderNidCheck.reason });
    }

    try {
      const uid = `rider-${crypto.randomUUID().slice(0, 10)}`;
      const inserted = await db
        .insert(riders)
        .values({
          uid,
          restaurantId: parsed.data.restaurantId ?? null,
          addedByUid: req.user!.uid,
          fullName: parsed.data.fullName,
          phone: adminRiderPhoneCheck.normalized,
          email: parsed.data.email.toLowerCase(),
          vehicleType: parsed.data.vehicleType,
          nidNumber: adminRiderNidCheck.normalized,
          zone: parsed.data.zone,
          status: parsed.data.status,
          isAvailable: parsed.data.status === 'approved' ? parsed.data.isAvailable : false,
          currentLat: parsed.data.currentLat ?? 23.7949,
          currentLng: parsed.data.currentLng ?? 90.4144,
        })
        .returning();

      await db.insert(auditLogs).values({
        actorUid: req.user!.uid,
        action: 'rider_created',
        targetType: 'rider',
        targetId: String(inserted[0].id),
        details: JSON.stringify({ fullName: inserted[0].fullName, zone: inserted[0].zone }),
      });

      res.status(201).json({ rider: inserted[0] });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  }
);

app.patch(
  '/api/admin/riders/:id',
  requireAuth,
  requireRole(['admin', 'super_admin']),
  async (req: AuthRequest, res) => {
    const id = parsePositiveIntId(req.params.id);
    if (!id) return res.status(400).json({ error: 'Invalid rider ID' });

    const schema = z.object({
      fullName: z.string().trim().min(2).max(120).optional(),
      phone: z.string().trim().min(4).max(40).optional(),
      email: z.string().trim().email().optional(),
      nidNumber: z.string().trim().max(60).optional(),
      avatarUrl: z.string().trim().max(600_000).optional(),
      restaurantId: z.number().int().positive().nullable().optional(),
      status: z.enum(['pending', 'approved', 'suspended']).optional(),
      isAvailable: z.boolean().optional(),
      zone: z.string().trim().min(2).max(120).optional(),
      vehicleType: z.string().trim().min(2).max(40).optional(),
      currentLat: z.number().min(-90).max(90).optional(),
      currentLng: z.number().min(-180).max(180).optional(),
      assignedArea: z
        .object({
          areaName: z.string().trim().min(1).max(80).optional(),
          areaNameBn: z.string().trim().min(1).max(80).optional(),
          lat: z.number().min(-90).max(90),
          lng: z.number().min(-180).max(180),
          radiusMeters: z.number().int().min(300).max(15000).optional(),
        })
        .optional(),
      clearAssignedArea: z.boolean().optional(),
    });
    const parsed = schema.safeParse(req.body || {});
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid rider update payload' });
    }
    let nextAdminRiderPhone: string | undefined;
    if (parsed.data.phone !== undefined) {
      const pCheck = validateBangladeshPhone(parsed.data.phone);
      if (pCheck.valid === false) {
        return res.status(400).json({ error: pCheck.reason });
      }
      nextAdminRiderPhone = pCheck.normalized;
    }

    try {
      const existing = await db.select().from(riders).where(eq(riders.id, id)).limit(1);
      if (existing.length === 0) return res.status(404).json({ error: 'Rider not found' });
      const cur = existing[0];
      let nextAdminRiderNid: string | undefined;
      if (parsed.data.nidNumber !== undefined) {
        const nidCheck = validateRiderNidOrLicense(
          parsed.data.nidNumber,
          parsed.data.vehicleType ?? cur.vehicleType,
          { optionalForAll: true }
        );
        if (nidCheck.valid === false) {
          return res.status(400).json({ error: nidCheck.reason });
        }
        nextAdminRiderNid = nidCheck.normalized;
      }

      const hasCoords =
        typeof parsed.data.currentLat === 'number' || typeof parsed.data.currentLng === 'number';
      const nextStatus = parsed.data.status ?? cur.status;
      const nextIsAvailable =
        typeof parsed.data.isAvailable === 'boolean'
          ? parsed.data.isAvailable
          : parsed.data.status === 'approved' && cur.status === 'pending'
          ? true
          : parsed.data.status === 'suspended'
          ? false
          : cur.isAvailable;

      let nextZone = parsed.data.zone ? parsed.data.zone : cur.zone;
      let savedAssignedArea: ReturnType<typeof sanitizeRiderAssignedAreaInput> extends infer U
        ? U extends { valid: true; data: infer D }
          ? D | null
          : null
        : null = null;
      let nextFinancialConfig: ReturnType<typeof mergeDeliveryFinancialConfig> | null = null;

      if (parsed.data.assignedArea || parsed.data.clearAssignedArea) {
        const settingsRow = await getPlatformSettingsRow();
        if (settingsRow) {
          const currentMerged = mergeDeliveryFinancialConfig(settingsRow.deliveryFinancialConfig);
          const nextAreas = { ...(currentMerged.riderAssignedAreas || {}) };
          if (parsed.data.clearAssignedArea) {
            delete nextAreas[cur.uid];
          } else if (parsed.data.assignedArea) {
            const sanitized = sanitizeRiderAssignedAreaInput(cur.uid, {
              areaName: parsed.data.assignedArea.areaName || nextZone,
              areaNameBn:
                parsed.data.assignedArea.areaNameBn ||
                parsed.data.assignedArea.areaName ||
                nextZone,
              lat: parsed.data.assignedArea.lat,
              lng: parsed.data.assignedArea.lng,
              radiusMeters: parsed.data.assignedArea.radiusMeters ?? 2000,
              assignedByUid: req.user!.uid,
              assignedByRole: req.user!.role,
            });
            if (sanitized.valid === false) {
              return res.status(400).json({ error: sanitized.reason });
            }
            nextAreas[cur.uid] = sanitized.data;
            savedAssignedArea = sanitized.data;
            nextZone = sanitized.data.areaName;
          }
          nextFinancialConfig = mergeDeliveryFinancialConfig({
            ...currentMerged,
            riderAssignedAreas: nextAreas,
          });
          await db
            .update(platformSettings)
            .set({
              deliveryFinancialConfig: nextFinancialConfig as unknown as Record<string, unknown>,
              updatedAt: new Date(),
            })
            .where(eq(platformSettings.id, settingsRow.id));
        }
      }

      const updated = await db
        .update(riders)
        .set({
          fullName: parsed.data.fullName ?? cur.fullName,
          phone: nextAdminRiderPhone ?? cur.phone,
          email: parsed.data.email ? parsed.data.email.toLowerCase() : cur.email,
          nidNumber: nextAdminRiderNid !== undefined ? nextAdminRiderNid : cur.nidNumber,
          restaurantId:
            parsed.data.restaurantId !== undefined ? parsed.data.restaurantId : cur.restaurantId,
          status: nextStatus,
          isAvailable: nextIsAvailable,
          zone: nextZone,
          vehicleType: parsed.data.vehicleType ? parsed.data.vehicleType : cur.vehicleType,
          currentLat:
            typeof parsed.data.currentLat === 'number'
              ? Math.round(parsed.data.currentLat * 1e6) / 1e6
              : cur.currentLat,
          currentLng:
            typeof parsed.data.currentLng === 'number'
              ? Math.round(parsed.data.currentLng * 1e6) / 1e6
              : cur.currentLng,
          locationUpdatedAt: hasCoords ? new Date() : cur.locationUpdatedAt,
        })
        .where(eq(riders.id, id))
        .returning();

      let savedAvatarUrl: string | undefined;
      if (parsed.data.avatarUrl !== undefined) {
        const cleanAvatar = parsed.data.avatarUrl.trim();
        const isSafeAvatar =
          cleanAvatar === '' ||
          cleanAvatar.startsWith('/uploads/') ||
          cleanAvatar.startsWith('https://') ||
          cleanAvatar.startsWith('http://') ||
          /^data:image\/(jpeg|jpg|png|webp);base64,/i.test(cleanAvatar);
        if (!isSafeAvatar) {
          return res.status(400).json({ error: 'Invalid rider photo format' });
        }
        const targetEmail = (updated[0].email || cur.email || '').trim().toLowerCase();
        const matchedUsers = await db
          .update(users)
          .set({ avatarUrl: cleanAvatar })
          .where(eq(users.uid, updated[0].uid))
          .returning({ uid: users.uid });
        if (matchedUsers.length === 0 && targetEmail) {
          await db
            .update(users)
            .set({ avatarUrl: cleanAvatar })
            .where(eq(users.email, targetEmail));
        }
        savedAvatarUrl = cleanAvatar;
      }

      if (savedAssignedArea) {
        broadcastNotificationEvent({
          recipientUid: updated[0].uid,
          roleTarget: 'rider',
          title: `Operating Area Updated · ${savedAssignedArea.areaName}`,
          message: `Admin assigned your operating map area: ${savedAssignedArea.areaName} (${(savedAssignedArea.radiusMeters / 1000).toFixed(1)} km).`,
          type: 'system',
        });
      }

      if (parsed.data.status && parsed.data.status !== cur.status) {
        const statusTitle =
          parsed.data.status === 'approved'
            ? `Rider Account Approved · ${updated[0].zone}`
            : parsed.data.status === 'suspended'
            ? 'Rider Account Suspended'
            : 'Rider Status Set to Pending';
        const statusMsg =
          parsed.data.status === 'approved'
            ? `Welcome! You are now approved to accept deliveries in ${updated[0].zone}.`
            : parsed.data.status === 'suspended'
            ? 'Your rider dispatch access has been suspended by Admin.'
            : 'Your rider application is under Admin review.';

        await db.insert(notifications).values({
          recipientUid: updated[0].uid,
          roleTarget: 'rider',
          title: statusTitle,
          message: statusMsg,
          type: 'system',
        });
        broadcastNotificationEvent({
          recipientUid: updated[0].uid,
          roleTarget: 'rider',
          title: statusTitle,
          message: statusMsg,
          type: 'system',
        });
      }

      await db.insert(auditLogs).values({
        actorUid: req.user!.uid,
        action: savedAssignedArea
          ? 'rider_assigned_area_updated'
          : hasCoords
          ? 'rider_gps_override'
          : 'rider_updated',
        targetType: 'rider',
        targetId: String(id),
        details: JSON.stringify({
          ...parsed.data,
          ...(parsed.data.avatarUrl !== undefined
            ? {
                avatarUrl: parsed.data.avatarUrl.startsWith('data:image/')
                  ? '[uploaded-photo]'
                  : parsed.data.avatarUrl,
              }
            : {}),
        }),
      });

      res.json({
        rider: {
          ...updated[0],
          ...(savedAvatarUrl !== undefined ? { avatarUrl: savedAvatarUrl } : {}),
        },
        ...(savedAssignedArea ? { assignedArea: savedAssignedArea } : {}),
        ...(nextFinancialConfig ? { deliveryFinancialConfig: nextFinancialConfig } : {}),
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  }
);

app.delete(
  '/api/admin/riders/:id',
  requireAuth,
  requireRole(['admin', 'super_admin']),
  async (req: AuthRequest, res) => {
    const id = parsePositiveIntId(req.params.id);
    if (!id) return res.status(400).json({ error: 'Invalid rider ID' });

    try {
      const existing = await db.select().from(riders).where(eq(riders.id, id)).limit(1);
      if (existing.length === 0) return res.status(404).json({ error: 'Rider not found' });
      const target = existing[0];

      await db.transaction(async (tx) => {
        const settingsRow = await getPlatformSettingsRow();
        if (settingsRow) {
          const merged = mergeDeliveryFinancialConfig(settingsRow.deliveryFinancialConfig);
          if (merged.riderAssignedAreas && merged.riderAssignedAreas[target.uid]) {
            const nextAreas = { ...merged.riderAssignedAreas };
            delete nextAreas[target.uid];
            const nextConfig = mergeDeliveryFinancialConfig({ ...merged, riderAssignedAreas: nextAreas });
            await tx
              .update(platformSettings)
              .set({
                deliveryFinancialConfig: nextConfig as unknown as Record<string, unknown>,
                updatedAt: new Date(),
              })
              .where(eq(platformSettings.id, settingsRow.id));
          }
        }
        await tx.delete(riders).where(eq(riders.id, id));
      });

      await db.insert(auditLogs).values({
        actorUid: req.user!.uid,
        action: 'rider_deleted',
        targetType: 'rider',
        targetId: String(id),
        details: JSON.stringify({ fullName: target.fullName, uid: target.uid }),
      });

      res.json({ deleted: true, id });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  }
);

app.post(
  '/api/admin/riders/:id/contact',
  requireAuth,
  requireRole(['admin', 'super_admin']),
  async (req: AuthRequest, res) => {
    const id = parsePositiveIntId(req.params.id);
    if (!id) return res.status(400).json({ error: 'Invalid rider ID' });

    const schema = z.object({
      title: z.string().trim().min(2).max(120).optional(),
      message: z.string().trim().min(2).max(1500),
    });
    const parsed = schema.safeParse(req.body || {});
    if (!parsed.success) {
      return res.status(400).json({ error: 'Please enter a valid message for the rider.' });
    }

    try {
      const existing = await db.select().from(riders).where(eq(riders.id, id)).limit(1);
      if (existing.length === 0) return res.status(404).json({ error: 'Rider not found' });
      const target = existing[0];

      const title =
        parsed.data.title?.trim() || `Admin Dispatch Message · ${target.zone}`;
      const message = parsed.data.message.trim();

      const inserted = await db
        .insert(notifications)
        .values({
          recipientUid: target.uid,
          roleTarget: 'rider',
          title,
          message,
          type: 'system',
        })
        .returning();

      broadcastNotificationEvent({
        recipientUid: target.uid,
        roleTarget: 'rider',
        title,
        message,
        type: 'system',
      });

      await db.insert(auditLogs).values({
        actorUid: req.user!.uid,
        action: 'admin_contacted_rider',
        targetType: 'rider',
        targetId: String(id),
        details: JSON.stringify({ riderUid: target.uid, title }),
      });

      res.status(201).json({ notification: inserted[0] });
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Failed to message rider' });
    }
  }
);

app.patch(
  '/api/admin/reviews/:id',
  requireAuth,
  requireRole(['admin', 'super_admin']),
  async (req: AuthRequest, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return res.status(400).json({ error: 'Invalid review ID' });

    const schema = z.object({
      rating: z.number().int().min(1).max(5).optional(),
      foodRating: z.number().int().min(1).max(5).optional(),
      comment: z.string().max(1500).optional(),
      customerName: z.string().trim().min(1).max(120).optional(),
    });
    const parsed = schema.safeParse(req.body || {});
    if (!parsed.success) return res.status(400).json({ error: 'Invalid review update payload' });

    try {
      const rows = await db.select().from(reviews).where(eq(reviews.id, id)).limit(1);
      if (rows.length === 0) return res.status(404).json({ error: 'Review not found' });
      const cur = rows[0];

      const updated = await db
        .update(reviews)
        .set({
          rating: parsed.data.rating ?? cur.rating,
          foodRating: parsed.data.foodRating ?? cur.foodRating,
          comment: parsed.data.comment ?? cur.comment,
          customerName: parsed.data.customerName ?? cur.customerName,
        })
        .where(eq(reviews.id, id))
        .returning();

      const allRestReviews = await db
        .select({ rating: reviews.rating })
        .from(reviews)
        .where(eq(reviews.restaurantId, cur.restaurantId));
      const summary = buildUpdatedRestaurantRatingSummary(allRestReviews);
      await db
        .update(restaurants)
        .set({ rating: summary.rating, reviewCount: summary.reviewCount, updatedAt: new Date() })
        .where(eq(restaurants.id, cur.restaurantId));

      await db.insert(auditLogs).values({
        actorUid: req.user!.uid,
        action: 'review_updated',
        targetType: 'review',
        targetId: String(id),
        details: JSON.stringify(parsed.data),
      });

      res.json({ review: updated[0], restaurantRating: summary });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  }
);

app.delete(
  '/api/admin/reviews/:id',
  requireAuth,
  requireRole(['admin', 'super_admin']),
  async (req: AuthRequest, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return res.status(400).json({ error: 'Invalid review ID' });

    try {
      const rows = await db.select().from(reviews).where(eq(reviews.id, id)).limit(1);
      if (rows.length === 0) return res.status(404).json({ error: 'Review not found' });
      const cur = rows[0];

      await db.delete(reviews).where(eq(reviews.id, id));
      const remaining = await db
        .select({ rating: reviews.rating })
        .from(reviews)
        .where(eq(reviews.restaurantId, cur.restaurantId));
      const summary = buildUpdatedRestaurantRatingSummary(remaining);
      await db
        .update(restaurants)
        .set({ rating: summary.rating, reviewCount: summary.reviewCount, updatedAt: new Date() })
        .where(eq(restaurants.id, cur.restaurantId));

      await db.insert(auditLogs).values({
        actorUid: req.user!.uid,
        action: 'review_deleted',
        targetType: 'review',
        targetId: String(id),
        details: JSON.stringify({ restaurantId: cur.restaurantId, customerName: cur.customerName }),
      });

      res.json({ deleted: true, id, restaurantRating: summary });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  }
);

app.patch(
  '/api/admin/delivery-financial-config',
  requireAuth,
  requireRole(['admin', 'super_admin']),
  async (req: AuthRequest, res) => {
    try {
      const existing = await db.select().from(platformSettings).limit(1);
      if (existing.length === 0) return res.status(404).json({ error: 'Platform settings missing' });
      const cur = existing[0];
      const currentMerged = mergeDeliveryFinancialConfig(cur.deliveryFinancialConfig);
      const body = req.body && typeof req.body === 'object' ? req.body : {};
      const nextConfig = mergeDeliveryFinancialConfig({
        zoneFees: { ...currentMerged.zoneFees, ...(body.zoneFees || {}) },
        zoneMapAreas: body.zoneMapAreas ?? currentMerged.zoneMapAreas,
        restaurantZoneOverrides:
          body.restaurantZoneOverrides ?? currentMerged.restaurantZoneOverrides,
        riderAssignedAreas: body.riderAssignedAreas ?? currentMerged.riderAssignedAreas,
        distancePricing: { ...currentMerged.distancePricing, ...(body.distancePricing || {}) },
        riderEarningRule: { ...currentMerged.riderEarningRule, ...(body.riderEarningRule || {}) },
        settlementRules: { ...currentMerged.settlementRules, ...(body.settlementRules || {}) },
      });

      await db
        .update(platformSettings)
        .set({
          deliveryFinancialConfig: nextConfig as unknown as Record<string, unknown>,
          updatedAt: new Date(),
        })
        .where(eq(platformSettings.id, cur.id));

      await db.insert(auditLogs).values({
        actorUid: req.user!.uid,
        action: 'delivery_financial_config_updated',
        targetType: 'platform_settings',
        targetId: String(cur.id),
        details: JSON.stringify(nextConfig),
      });

      res.json({ deliveryFinancialConfig: nextConfig });
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Failed to update delivery financial config' });
    }
  }
);

app.post(
  '/api/admin/riders/:uid/settle-commission',
  requireAuth,
  requireRole(['admin', 'super_admin']),
  async (req: AuthRequest, res) => {
    const riderUid = String(req.params.uid || '').trim();
    const schema = z.object({
      amount: z.number().int().positive(),
      method: z.string().trim().min(2).max(40).default('cash'),
      referenceId: z.string().trim().max(80).optional(),
      note: z.string().trim().max(240).optional(),
    });
    const parsed = schema.safeParse(req.body || {});
    if (!riderUid || !parsed.success) {
      return res.status(400).json({ error: 'Valid positive settlement amount required' });
    }

    try {
      const riderRows = await db.select().from(riders).where(eq(riders.uid, riderUid)).limit(1);
      if (riderRows.length === 0) return res.status(404).json({ error: 'Rider not found' });

      const existingEntries = await db
        .select()
        .from(riderWalletLedger)
        .where(eq(riderWalletLedger.riderUid, riderUid));
      const summaryBefore = summarizeRiderWalletLedger(
        existingEntries.map((e) => ({
          entryType: e.entryType,
          cashCollected: e.cashCollected,
          riderEarningDelta: e.riderEarningDelta,
          commissionOwedDelta: e.commissionOwedDelta,
          commissionSettledDelta: e.commissionSettledDelta,
        }))
      );

      if (summaryBefore.outstandingCommission <= 0) {
        return res.status(400).json({ error: 'This rider has no outstanding Foodron commission owed.' });
      }
      if (parsed.data.amount > summaryBefore.outstandingCommission) {
        return res.status(400).json({
          error: `Settlement amount (৳${parsed.data.amount}) exceeds outstanding commission owed (৳${summaryBefore.outstandingCommission}).`,
        });
      }

      const ref =
        parsed.data.referenceId?.trim() ||
        `STL-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
      const idempotencyKey = `settle:${riderUid}:${Date.now()}:${crypto.randomBytes(4).toString('hex')}`;

      const inserted = await db
        .insert(riderWalletLedger)
        .values({
          riderUid,
          orderId: null,
          orderNumber: '',
          entryType: 'commission_settled',
          idempotencyKey,
          cashCollected: 0,
          riderEarningDelta: 0,
          commissionOwedDelta: 0,
          commissionSettledDelta: parsed.data.amount,
          referenceId: ref,
          note:
            parsed.data.note?.trim() ||
            `Commission settled (${parsed.data.method}) · Recorded by Admin`,
        })
        .returning();

      await db.insert(notifications).values({
        recipientUid: riderUid,
        roleTarget: 'rider',
        title: `Commission Settled · ৳${parsed.data.amount}`,
        message: `Admin recorded your Foodron commission settlement of ৳${parsed.data.amount} (${ref}).`,
        type: 'system',
      });
      broadcastNotificationEvent({
        recipientUid: riderUid,
        roleTarget: 'rider',
        title: `Commission Settled · ৳${parsed.data.amount}`,
        message: `Admin recorded your Foodron commission settlement of ৳${parsed.data.amount} (${ref}).`,
        type: 'system',
      });

      await db.insert(auditLogs).values({
        actorUid: req.user!.uid,
        action: 'rider_commission_settled',
        targetType: 'rider',
        targetId: riderUid,
        details: JSON.stringify({ amount: parsed.data.amount, method: parsed.data.method, referenceId: ref }),
      });

      const updatedSummary = summarizeRiderWalletLedger([
        ...existingEntries.map((e) => ({
          entryType: e.entryType,
          cashCollected: e.cashCollected,
          riderEarningDelta: e.riderEarningDelta,
          commissionOwedDelta: e.commissionOwedDelta,
          commissionSettledDelta: e.commissionSettledDelta,
        })),
        {
          entryType: 'commission_settled',
          cashCollected: 0,
          riderEarningDelta: 0,
          commissionOwedDelta: 0,
          commissionSettledDelta: parsed.data.amount,
        },
      ]);

      res.status(201).json({
        entry: inserted[0],
        walletSummary: updatedSummary,
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Failed to settle rider commission' });
    }
  }
);

app.get(
  '/api/admin/transactions',
  requireAuth,
  requireRole(['admin', 'super_admin']),
  async (_req: AuthRequest, res) => {
    try {
      const [txRows, walletRows] = await Promise.all([
        db.select().from(paymentTransactions).orderBy(desc(paymentTransactions.id)).limit(250),
        db.select().from(riderWalletLedger).orderBy(desc(riderWalletLedger.id)).limit(250),
      ]);
      res.json({ paymentTransactions: txRows, riderWalletLedger: walletRows });
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Failed to load financial transactions' });
    }
  }
);

// ---------- Super Admin Extensible Payment Gateway Integrations (bKash, Nagad, SSLCommerz & Future Gateways) ----------

app.get(
  '/api/admin/payment-gateways',
  requireAuth,
  requireRole(['admin', 'super_admin']),
  async (req: AuthRequest, res) => {
    try {
      const origin = getRequestOrigin(req);
      const rows = await ensureDefaultPaymentGateways();
      res.json({
        paymentGateways: rows.map((r) =>
          toAdminPaymentGatewayView(r, origin, isEnvConfiguredForGateway(r.code))
        ),
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Failed to load payment gateways' });
    }
  }
);

app.put(
  '/api/admin/payment-gateways',
  requireAuth,
  requireRole(['admin', 'super_admin']),
  async (req: AuthRequest, res) => {
    const schema = z.object({
      code: z.string().min(2).max(32),
      name: z.string().min(2).max(60),
      nameBn: z.string().min(1).max(60).optional(),
      providerType: z.enum(['mfs', 'card', 'wallet', 'cod', 'custom']).default('mfs'),
      mode: z.enum(['sandbox', 'live']).default('sandbox'),
      isActive: z.boolean().default(true),
      apiBaseUrl: z.string().max(240).optional().default(''),
      merchantId: z.string().max(120).optional().default(''),
      apiKey: z.string().max(240).optional(),
      apiSecret: z.string().max(240).optional(),
      webhookSecret: z.string().max(240).optional(),
      instructions: z.string().max(300).optional().default(''),
      sortOrder: z.number().int().min(1).max(100).optional().default(10),
    });

    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid payment gateway configuration payload' });
    }

    const code = normalizeGatewayCode(parsed.data.code);
    if (code.length < 2) {
      return res.status(400).json({ error: 'Gateway code must contain at least 2 alphanumeric characters' });
    }

    try {
      await ensureDefaultPaymentGateways();
      const existing = await db
        .select()
        .from(paymentGateways)
        .where(eq(paymentGateways.code, code))
        .limit(1);

      const keepOrReplaceSecret = (incoming: string | undefined, prev: string | null | undefined) => {
        if (incoming === undefined) return prev || '';
        const clean = incoming.trim();
        if (!clean || clean.startsWith('••••')) return prev || '';
        return clean;
      };

      const cur = existing[0];
      const nextValues = {
        code,
        name: parsed.data.name.trim(),
        nameBn: parsed.data.nameBn?.trim() || parsed.data.name.trim(),
        providerType: parsed.data.providerType,
        mode: code === 'cod' ? 'live' : parsed.data.mode,
        isActive: parsed.data.isActive,
        apiBaseUrl: parsed.data.apiBaseUrl.trim(),
        merchantId: parsed.data.merchantId.trim(),
        apiKey: keepOrReplaceSecret(parsed.data.apiKey, cur?.apiKey),
        apiSecret: keepOrReplaceSecret(parsed.data.apiSecret, cur?.apiSecret),
        webhookSecret: keepOrReplaceSecret(parsed.data.webhookSecret, cur?.webhookSecret),
        instructions: parsed.data.instructions.trim(),
        sortOrder: parsed.data.sortOrder,
        updatedAt: new Date(),
      };

      const saved = await db
        .insert(paymentGateways)
        .values(nextValues)
        .onConflictDoUpdate({
          target: paymentGateways.code,
          set: nextValues,
        })
        .returning();

      if (code === 'bkash' || code === 'sslcommerz') {
        const settingsRows = await db.select().from(platformSettings).limit(1);
        if (settingsRows.length > 0) {
          await db
            .update(platformSettings)
            .set(
              code === 'bkash'
                ? {
                    bkashEnabled: nextValues.isActive,
                    bkashSandbox: nextValues.mode !== 'live',
                    updatedAt: new Date(),
                  }
                : {
                    sslcommerzEnabled: nextValues.isActive,
                    sslcommerzSandbox: nextValues.mode !== 'live',
                    updatedAt: new Date(),
                  }
            )
            .where(eq(platformSettings.id, settingsRows[0].id));
        }
      }

      await db.insert(auditLogs).values({
        actorUid: req.user!.uid,
        action: cur ? 'payment_gateway_updated' : 'payment_gateway_created',
        targetType: 'payment_gateway',
        targetId: code,
        details: JSON.stringify({
          name: nextValues.name,
          mode: nextValues.mode,
          isActive: nextValues.isActive,
          providerType: nextValues.providerType,
        }),
      });

      res.json({
        paymentGateway: toAdminPaymentGatewayView(
          saved[0],
          getRequestOrigin(req),
          isEnvConfiguredForGateway(code)
        ),
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Failed to save payment gateway' });
    }
  }
);

app.post(
  '/api/admin/payment-gateways/:code/test',
  requireAuth,
  requireRole(['admin', 'super_admin']),
  async (req: AuthRequest, res) => {
    const code = normalizeGatewayCode(String(req.params.code || ''));
    if (!code) return res.status(400).json({ error: 'Invalid gateway code' });
    try {
      await ensureDefaultPaymentGateways();
      const rows = await db
        .select()
        .from(paymentGateways)
        .where(eq(paymentGateways.code, code))
        .limit(1);
      if (rows.length === 0) return res.status(404).json({ error: 'Gateway not found' });
      const result = validatePaymentGatewayConfiguration(
        rows[0],
        isEnvConfiguredForGateway(code)
      );
      res.json(result);
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Gateway test failed' });
    }
  }
);

app.delete(
  '/api/admin/payment-gateways/:code',
  requireAuth,
  requireRole(['admin', 'super_admin']),
  async (req: AuthRequest, res) => {
    const code = normalizeGatewayCode(String(req.params.code || ''));
    if (!code) return res.status(400).json({ error: 'Invalid gateway code' });
    if (['bkash', 'nagad', 'sslcommerz', 'cod'].includes(code)) {
      return res.status(400).json({
        error: 'Built-in gateways cannot be deleted. Disable them instead.',
      });
    }
    try {
      await db.delete(paymentGateways).where(eq(paymentGateways.code, code));
      await db.insert(auditLogs).values({
        actorUid: req.user!.uid,
        action: 'payment_gateway_deleted',
        targetType: 'payment_gateway',
        targetId: code,
        details: `Removed custom payment gateway ${code}`,
      });
      res.json({ deleted: true });
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Failed to delete payment gateway' });
    }
  }
);

// ---------- Super Admin Backend Control (DB Diagnostics, Broadcasts, Maintenance & Backup) ----------

app.get(
  '/api/admin/backend/status',
  requireAuth,
  requireRole(['admin', 'super_admin']),
  async (_req, res) => {
    const started = Date.now();
    try {
      await db.execute(sql`SELECT 1`);
      const latencyMs = Math.max(1, Date.now() - started);

      const [
        usersCount,
        restaurantsCount,
        foodItemsCount,
        ordersCount,
        ridersCount,
        couponsCount,
        notificationsCount,
        ledgerCount,
        auditCount,
      ] = await Promise.all([
        db.select({ count: sql<number>`count(*)::int` }).from(users),
        db.select({ count: sql<number>`count(*)::int` }).from(restaurants),
        db.select({ count: sql<number>`count(*)::int` }).from(foodItems),
        db.select({ count: sql<number>`count(*)::int` }).from(orders),
        db.select({ count: sql<number>`count(*)::int` }).from(riders),
        db.select({ count: sql<number>`count(*)::int` }).from(coupons),
        db.select({ count: sql<number>`count(*)::int` }).from(notifications),
        db.select({ count: sql<number>`count(*)::int` }).from(commissionLedger),
        db.select({ count: sql<number>`count(*)::int` }).from(auditLogs),
      ]);

      const connStr =
        process.env.DATABASE_URL ||
        process.env.POSTGRES_URL ||
        process.env.SUPABASE_DB_URL ||
        '';
      const databaseProvider = connStr
        ? 'supabase-or-external-url'
        : process.env.SQL_HOST
        ? 'cloudsql-pg'
        : 'local-pg';
      const sslActive =
        Boolean(connStr) && !connStr.includes('localhost') && !connStr.includes('127.0.0.1');

      const emailStatus = await getEmailTransportStatus();

      res.json({
        ok: true,
        checkedAt: new Date().toISOString(),
        latencyMs,
        runtime: process.env.VERCEL ? 'vercel-serverless' : 'node-express',
        databaseProvider,
        sslActive,
        integrations: {
          databaseConfigured: Boolean(connStr || process.env.SQL_HOST),
          supabaseAuthConfigured: Boolean(
            process.env.SUPABASE_URL ||
              process.env.VITE_SUPABASE_URL ||
              'https://uvqptlflvdtxbrqiztzi.supabase.co'
          ),
          googleMapsConfigured: Boolean(
            process.env.VITE_GOOGLE_MAPS_API_KEY || process.env.GOOGLE_MAPS_API_KEY
          ),
          bkashLiveConfigured: Boolean(process.env.BKASH_APP_KEY && process.env.BKASH_APP_SECRET),
          sslcommerzLiveConfigured: Boolean(
            process.env.SSLCOMMERZ_STORE_ID && process.env.SSLCOMMERZ_STORE_PASSWD
          ),
          pathaoLiveConfigured: Boolean(
            process.env.PATHAO_CLIENT_ID && process.env.PATHAO_CLIENT_SECRET
          ),
          emailConfigured: emailStatus.configured,
          emailProvider: emailStatus.provider,
        },
        tableCounts: {
          users: Number(usersCount[0]?.count ?? 0),
          restaurants: Number(restaurantsCount[0]?.count ?? 0),
          foodItems: Number(foodItemsCount[0]?.count ?? 0),
          orders: Number(ordersCount[0]?.count ?? 0),
          riders: Number(ridersCount[0]?.count ?? 0),
          coupons: Number(couponsCount[0]?.count ?? 0),
          notifications: Number(notificationsCount[0]?.count ?? 0),
          commissionLedger: Number(ledgerCount[0]?.count ?? 0),
          auditLogs: Number(auditCount[0]?.count ?? 0),
        },
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Database health check failed' });
    }
  }
);

app.get(
  '/api/admin/seo-check',
  requireAuth,
  requireRole(['admin', 'super_admin']),
  async (req, res) => {
    try {
      const origin = getRequestOrigin(req);
      const [settings, approved, productsList] = await Promise.all([
        getPlatformSettingsRow(),
        getApprovedRestaurants(),
        getStorefrontProducts().catch(() => []),
      ]);
      const sc = mergeStorefrontConfig(settings?.storefrontConfig);
      const verificationToken = (
        sc.googleSiteVerification ||
        process.env.GOOGLE_SITE_VERIFICATION ||
        ''
      ).trim();
      const sitemapXml = buildSitemapXml(
        origin,
        approved.map((r) => ({ slug: r.slug, updatedAt: r.updatedAt })),
        SEO_SITEMAP_OPTIONS
      );
      const robotsTxt = buildRobotsTxt(origin);
      const robotsOk = robotsTxt.includes('Sitemap:');
      const indexedUrls = (sitemapXml.match(/<url>/g) || []).length;
      const approvedShops = approved.filter((r) => r.storeType === 'shop').length;
      const approvedRestaurants = approved.length - approvedShops;
      const audit = buildSeoAuditReport({
        origin,
        titleEn: sc.seoTitleEn,
        descriptionEn: sc.seoDescriptionEn,
        keywords: sc.seoKeywords,
        indexedUrls,
        robotsOk,
        googleVerificationConfigured: Boolean(verificationToken),
        googleAnalyticsId: sc.googleAnalyticsId,
        googleTagManagerId: sc.googleTagManagerId,
        approvedStoresCount: approved.length,
        menuItemsCount: productsList.length,
      });
      res.json({
        ok: true,
        origin,
        sitemapUrl: `${origin}/sitemap.xml`,
        robotsUrl: `${origin}/robots.txt`,
        indexedUrls,
        approvedRestaurants,
        approvedShops,
        totalMenuItems: productsList.length,
        googleVerificationConfigured: Boolean(verificationToken),
        verificationPreview: verificationToken
          ? `${verificationToken.slice(0, 6)}...`
          : '',
        sitemapBytes: sitemapXml.length,
        robotsOk,
        audit,
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'SEO verification check failed' });
    }
  }
);

const realtimeAnalyticsStore = createRealtimeAnalyticsStore();

app.post('/api/analytics/track', (req, res) => {
  try {
    const clean = sanitizeAnalyticsInput(req.body);
    if (!clean) {
      res.status(400).json({ ok: false });
      return;
    }
    recordAnalyticsEvent(realtimeAnalyticsStore, clean);
    res.json({ ok: true });
  } catch {
    res.status(200).json({ ok: false });
  }
});

app.get(
  '/api/admin/analytics/realtime',
  requireAuth,
  requireRole(['admin', 'super_admin']),
  async (_req, res) => {
    try {
      const now = new Date();
      // Compute start of today in Asia/Dhaka (UTC+6)
      const dhakaOffsetMs = 6 * 60 * 60 * 1000;
      const dhakaNow = new Date(now.getTime() + dhakaOffsetMs);
      const startOfDhakaDayUtc = new Date(
        Date.UTC(dhakaNow.getUTCFullYear(), dhakaNow.getUTCMonth(), dhakaNow.getUTCDate()) -
          dhakaOffsetMs
      );

      const [todayAgg, activeDelivAgg, approvedRestaurantsList, usersCount] = await Promise.all([
        db
          .select({
            count: sql<number>`count(*)::int`,
            revenue: sql<number>`coalesce(sum(${orders.totalAmount}), 0)::int`,
          })
          .from(orders)
          .where(
            and(
              sql`${orders.createdAt} >= ${startOfDhakaDayUtc}`,
              ne(orders.status, 'cancelled')
            )
          )
          .catch(() => [{ count: 0, revenue: 0 }]),
        db
          .select({ count: sql<number>`count(*)::int` })
          .from(orders)
          .where(
            notInArray(orders.status, ['delivered', 'cancelled'])
          )
          .catch(() => [{ count: 0 }]),
        getApprovedRestaurants().catch(() => []),
        db
          .select({ count: sql<number>`count(*)::int` })
          .from(users)
          .catch(() => [{ count: 0 }]),
      ]);

      const totalShops = approvedRestaurantsList.filter((r) => r.storeType === 'shop').length;
      const totalRestaurants = approvedRestaurantsList.length - totalShops;

      const snapshot = getRealtimeAnalyticsSnapshot(realtimeAnalyticsStore, {
        todayOrders: Number(todayAgg[0]?.count ?? 0),
        todayRevenue: Number(todayAgg[0]?.revenue ?? 0),
        activeDeliveries: Number(activeDelivAgg[0]?.count ?? 0),
        totalRestaurants,
        totalShops,
        totalUsers: Number(usersCount[0]?.count ?? 0),
      });

      res.json({ ok: true, ...snapshot });
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Failed to load real-time analytics' });
    }
  }
);

app.get(
  '/api/admin/email-settings',
  requireAuth,
  requireRole(['admin', 'super_admin']),
  async (_req, res) => {
    try {
      const settings = await getAdminEmailSettingsView();
      res.json({ settings });
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Failed to load email settings' });
    }
  }
);

app.put(
  '/api/admin/email-settings',
  requireAuth,
  requireRole(['admin', 'super_admin']),
  async (req: AuthRequest, res) => {
    const schema = z.object({
      provider: z.enum(['gmail', 'smtp', 'resend']),
      smtpHost: z.string().trim().max(200).optional(),
      smtpPort: z.number().int().min(1).max(65535).optional(),
      smtpSecure: z.boolean().optional(),
      smtpUser: z.string().trim().max(200).optional(),
      smtpPass: z.string().max(200).optional(),
      fromAddress: z.string().trim().max(200).optional(),
      notifyEmail: z.string().trim().email().or(z.literal('')).optional(),
      resendApiKey: z.string().max(300).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid email transport configuration payload' });
    }
    try {
      const saved = await saveAdminEmailSettings(parsed.data);
      const verification = saved.configured
        ? await verifyEmailTransportConnection()
        : { ok: false, message: 'Credentials incomplete', error: undefined };
      await db.insert(auditLogs).values({
        actorUid: req.user!.uid,
        action: 'email_settings_updated',
        targetType: 'email_transport',
        targetId: saved.provider,
        details: `Updated email delivery provider to ${saved.provider} (configured: ${saved.configured}, verified: ${verification.ok})`,
      });
      res.json({
        ok: true,
        settings: saved,
        verified: verification.ok,
        verifyMessage: verification.message,
        verifyError: verification.error,
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Failed to save email settings' });
    }
  }
);

app.post(
  '/api/admin/email-settings/verify',
  requireAuth,
  requireRole(['admin', 'super_admin']),
  async (_req, res) => {
    try {
      const result = await verifyEmailTransportConnection();
      if (!result.ok) {
        return res.status(400).json(result);
      }
      res.json(result);
    } catch (error: any) {
      res.status(500).json({ ok: false, error: error.message || 'SMTP verification failed' });
    }
  }
);

app.post(
  '/api/admin/email-settings/test',
  requireAuth,
  requireRole(['admin', 'super_admin']),
  async (req: AuthRequest, res) => {
    const schema = z.object({
      to: z.string().trim().email(),
      templateStatus: z.string().trim().max(40).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Please enter a valid recipient email address.' });
    }
    try {
      const result = await sendTestEmail(
        parsed.data.to,
        parsed.data.templateStatus,
        getRequestOrigin(req)
      );
      if (!result.ok) {
        return res.status(400).json({
          ok: false,
          provider: result.provider,
          status: result.status,
          error: result.error || 'Failed to send test invoice email',
        });
      }
      res.json({
        ok: true,
        provider: result.provider,
        message: `Test "${(parsed.data.templateStatus || 'confirmed').replace(/_/g, ' ')}" template email sent to ${parsed.data.to} via ${result.provider.toUpperCase()}.`,
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Failed to send test email' });
    }
  }
);

app.get(
  '/api/admin/email-logs',
  requireAuth,
  requireRole(['admin', 'super_admin']),
  async (req, res) => {
    try {
      const limit = Number(req.query.limit || 25);
      const logs = await getRecentOrderEmailLogs(limit);
      res.json({ logs });
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Failed to load order email logs' });
    }
  }
);

app.post(
  '/api/admin/email-logs/:id/resend',
  requireAuth,
  requireRole(['admin', 'super_admin']),
  async (req, res) => {
    const logId = Number(req.params.id);
    if (!Number.isInteger(logId) || logId <= 0) {
      return res.status(400).json({ error: 'Invalid email log ID' });
    }
    try {
      const result = await resendOrderEmailLog(logId);
      if (!result) return res.status(404).json({ error: 'Email log record not found' });
      if (!result.ok) {
        return res.status(400).json({
          ok: false,
          error: result.dispatchResult.error || 'Email resend failed',
          log: result.log,
        });
      }
      res.json({
        ok: true,
        message: `Email re-sent to ${result.log.recipientEmail} via ${result.dispatchResult.provider.toUpperCase()}.`,
        log: result.log,
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Failed to resend email' });
    }
  }
);

app.post(
  '/api/admin/notifications/broadcast',
  requireAuth,
  requireRole(['admin', 'super_admin']),
  async (req: AuthRequest, res) => {
    const validated = validateBroadcastNotification({
      targetRole: String(req.body?.targetRole || ''),
      title: String(req.body?.title || ''),
      message: String(req.body?.message || ''),
      type: typeof req.body?.type === 'string' ? req.body.type : 'system',
    });
    if (!validated.valid) {
      return res.status(400).json({ error: validated.reason });
    }

    try {
      const recipientUid =
        validated.targetRole === 'all' ? 'broadcast-all' : `role-${validated.targetRole}`;
      const inserted = await db
        .insert(notifications)
        .values({
          recipientUid,
          roleTarget: validated.targetRole,
          title: validated.title,
          message: validated.message,
          type: validated.type,
        })
        .returning();

      await db.insert(auditLogs).values({
        actorUid: req.user!.uid,
        action: 'notification_broadcast',
        targetType: 'notification',
        targetId: String(inserted[0].id),
        details: JSON.stringify({ targetRole: validated.targetRole, title: validated.title }),
      });

      broadcastNotificationEvent({
        recipientUid,
        roleTarget: validated.targetRole,
        title: validated.title,
        message: validated.message,
        type: validated.type,
      });

      res.status(201).json({ notification: inserted[0] });
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Failed to send broadcast' });
    }
  }
);

app.post(
  '/api/admin/backend/reseed',
  requireAuth,
  requireRole(['super_admin']),
  async (req: AuthRequest, res) => {
    try {
      await ensureDatabaseSeeded();
      await db.insert(auditLogs).values({
        actorUid: req.user!.uid,
        action: 'backend_reseed_verified',
        targetType: 'database',
        targetId: 'seed',
        details: 'Verified and repaired baseline marketplace seed records without wiping data.',
      });
      res.json({ ok: true, message: 'Database seed integrity verified cleanly.' });
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Database seed verification failed' });
    }
  }
);

app.delete(
  '/api/admin/audit-logs',
  requireAuth,
  requireRole(['admin', 'super_admin']),
  async (_req: AuthRequest, res) => {
    try {
      const deleted = await db
        .delete(auditLogs)
        .returning({ id: auditLogs.id });
      res.json({
        ok: true,
        clearedCount: deleted.length,
        message: `Cleared ${deleted.length} database audit log(s).`,
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Failed to clear database audit logs' });
    }
  }
);

app.get(
  '/api/admin/backend/backup',
  requireAuth,
  requireRole(['super_admin']),
  async (req: AuthRequest, res) => {
    try {
      const [
        allUsers,
        allRestaurants,
        allFoodItems,
        allOrders,
        allRiders,
        allCoupons,
        allLedger,
        allPayouts,
        allSettings,
        allNotifications,
      ] = await Promise.all([
        db
          .select({
            id: users.id,
            uid: users.uid,
            email: users.email,
            fullName: users.fullName,
            phone: users.phone,
            role: users.role,
            status: users.status,
            createdAt: users.createdAt,
          })
          .from(users),
        db.select().from(restaurants),
        db.select().from(foodItems),
        db.select().from(orders),
        db.select().from(riders),
        db.select().from(coupons),
        db.select().from(commissionLedger),
        db.select().from(restaurantPayouts),
        db.select().from(platformSettings),
        db.select().from(notifications),
      ]);

      await db.insert(auditLogs).values({
        actorUid: req.user!.uid,
        action: 'backend_backup_exported',
        targetType: 'database',
        targetId: 'json',
        details: JSON.stringify({
          exportedBy: req.user!.email,
          orders: allOrders.length,
          restaurants: allRestaurants.length,
        }),
      });

      const payload = {
        exportedAt: new Date().toISOString(),
        exportedBy: req.user!.email,
        platform: 'Foodron BD',
        tables: {
          users: allUsers,
          restaurants: allRestaurants,
          foodItems: allFoodItems,
          orders: allOrders,
          riders: allRiders,
          coupons: allCoupons,
          commissionLedger: allLedger,
          restaurantPayouts: allPayouts,
          platformSettings: allSettings,
          notifications: allNotifications,
        },
      };

      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="foodora-bd-db-backup.json"');
      res.send(JSON.stringify(payload, null, 2));
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Failed to generate database backup' });
    }
  }
);

// ---------- Project Source ZIP Export (Clean, Verified, No Secrets/Temp Bloat) ----------

const EXCLUDED_ZIP_DIRS = new Set([
  'node_modules',
  'dist',
  '.git',
  '.playwright-cli',
  '.aistudio',
  '.cache',
  '.gmp_cache',
  'tmp',
]);

const EXCLUDED_ZIP_FILES = new Set(['.env', '.DS_Store']);

async function addDirectoryToZip(zipFolder: JSZip, fsDir: string, relBase = '') {
  const entries = await fs.promises.readdir(fsDir, { withFileTypes: true });
  for (const entry of entries) {
    const relPath = relBase ? `${relBase}/${entry.name}` : entry.name;
    const fullPath = path.join(fsDir, entry.name);

    if (entry.isDirectory()) {
      if (EXCLUDED_ZIP_DIRS.has(entry.name)) continue;
      // Skip public/assets/aistudio reference screenshot PDF (115MB+)
      if (relPath === 'public/assets/aistudio' || relPath === 'public\\assets\\aistudio') continue;
      await addDirectoryToZip(zipFolder, fullPath, relPath);
    } else if (entry.isFile()) {
      if (EXCLUDED_ZIP_FILES.has(entry.name)) continue;
      if (entry.name.endsWith('.log') || entry.name.endsWith('.zip')) continue;
      const content = await fs.promises.readFile(fullPath);
      zipFolder.file(relPath, content);
    }
  }
}

app.get(
  '/api/export/project-zip',
  requireAuth,
  requireRole(['admin', 'super_admin']),
  async (_req: AuthRequest, res) => {
  try {
    const zip = new JSZip();
    const rootFolder = zip.folder('foodora-bd');
    if (!rootFolder) {
      return res.status(500).json({ error: 'Failed to initialize ZIP archive' });
    }

    await addDirectoryToZip(rootFolder, PROJECT_ROOT);

    const buffer = await zip.generateAsync({
      type: 'nodebuffer',
      compression: 'DEFLATE',
      compressionOptions: { level: 6 },
    });

    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', 'attachment; filename="foodora-bd-project.zip"');
    res.setHeader('Content-Length', String(buffer.byteLength));
    res.send(buffer);
  } catch (error: any) {
    console.error('Project ZIP export failed:', error);
    res.status(500).json({ error: error.message || 'Failed to generate ZIP file' });
  }
});

// ---------- Notifications ----------

app.get('/api/notifications', requireAuth, async (req: AuthRequest, res) => {
  const list = await getNotificationsForUser(req.user!.uid, req.user!.role);
  res.json({ notifications: list });
});

app.post('/api/notifications/read-all', requireAuth, async (req: AuthRequest, res) => {
  const filter = buildNotificationRecipientFilter(req.user!.uid, req.user!.role);
  if (!filter) return res.json({ ok: true });
  await db.update(notifications).set({ isRead: true }).where(filter);
  res.json({ ok: true });
});

app.post('/api/notifications/:id/read', requireAuth, async (req: AuthRequest, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) return res.status(400).json({ error: 'Invalid notification ID' });
  const filter = buildNotificationRecipientFilter(req.user!.uid, req.user!.role);
  if (!filter) return res.json({ ok: true });
  await db
    .update(notifications)
    .set({ isRead: true })
    .where(and(eq(notifications.id, id), filter));
  res.json({ ok: true });
});

app.delete('/api/notifications/clear-read', requireAuth, async (req: AuthRequest, res) => {
  const filter = buildNotificationRecipientFilter(req.user!.uid, req.user!.role);
  if (!filter) return res.json({ ok: true });
  await db
    .delete(notifications)
    .where(and(eq(notifications.isRead, true), filter));
  res.json({ ok: true });
});

app.delete('/api/notifications/:id', requireAuth, async (req: AuthRequest, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) return res.status(400).json({ error: 'Invalid notification ID' });
  const filter = buildNotificationRecipientFilter(req.user!.uid, req.user!.role);
  if (!filter) return res.json({ ok: true });
  await db
    .delete(notifications)
    .where(and(eq(notifications.id, id), filter));
  res.json({ ok: true });
});

// ---------- Bilingual AI Help Assistant (Multi-Provider: Foodora Own AI, OpenRouter Gemma 4, Gemini, ChatGPT, Groq, DeepSeek, Claude, Custom) ----------

function getGeminiApiKey(): string {
  return (
    process.env.GEMINI_API_KEY ||
    process.env.AI_STUDIO_API_KEY ||
    process.env.GOOGLE_GENERATIVE_AI_API_KEY ||
    ''
  ).trim();
}

function getProviderEnvApiKey(providerType: string): string {
  switch (providerType) {
    case 'openrouter':
      return (process.env.OPENROUTER_API_KEY || '').trim();
    case 'openai':
      return (process.env.OPENAI_API_KEY || '').trim();
    case 'groq':
      return (process.env.GROQ_API_KEY || '').trim();
    case 'deepseek':
      return (process.env.DEEPSEEK_API_KEY || '').trim();
    case 'anthropic':
      return (process.env.ANTHROPIC_API_KEY || '').trim();
    case 'mistral':
      return (process.env.MISTRAL_API_KEY || '').trim();
    case 'xai':
      return (process.env.XAI_API_KEY || '').trim();
    case 'together':
      return (process.env.TOGETHER_API_KEY || '').trim();
    case 'cerebras':
      return (process.env.CEREBRAS_API_KEY || '').trim();
    case 'perplexity':
      return (process.env.PERPLEXITY_API_KEY || '').trim();
    case 'cohere':
      return (process.env.COHERE_API_KEY || '').trim();
    case 'huggingface':
      return (process.env.HUGGINGFACE_API_KEY || process.env.HF_TOKEN || '').trim();
    case 'nvidia':
      return (process.env.NVIDIA_API_KEY || process.env.NGC_API_KEY || '').trim();
    default:
      return '';
  }
}

function getAiEnvFlags() {
  return {
    hasGeminiKey: Boolean(getGeminiApiKey()),
    hasOpenRouterKey: Boolean(getProviderEnvApiKey('openrouter')),
    hasOpenAIKey: Boolean(getProviderEnvApiKey('openai')),
    hasGroqKey: Boolean(getProviderEnvApiKey('groq')),
    hasDeepSeekKey: Boolean(getProviderEnvApiKey('deepseek')),
    hasAnthropicKey: Boolean(getProviderEnvApiKey('anthropic')),
    hasMistralKey: Boolean(getProviderEnvApiKey('mistral')),
    hasXaiKey: Boolean(getProviderEnvApiKey('xai')),
    hasTogetherKey: Boolean(getProviderEnvApiKey('together')),
    hasCerebrasKey: Boolean(getProviderEnvApiKey('cerebras')),
    hasPerplexityKey: Boolean(getProviderEnvApiKey('perplexity')),
    hasCohereKey: Boolean(getProviderEnvApiKey('cohere')),
    hasHuggingFaceKey: Boolean(getProviderEnvApiKey('huggingface')),
    hasNvidiaKey: Boolean(getProviderEnvApiKey('nvidia')),
  };
}

function getGeminiHelpClient(): GoogleGenAI | null {
  const apiKey = getGeminiApiKey();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

const aiHelpRequestSchema = z.object({
  message: z.string().trim().min(1, 'Please enter a question.').max(1500),
  langPreference: z.enum(['auto', 'bn', 'en']).optional().default('auto'),
  uiLang: z.enum(['en', 'bn']).optional().default('en'),
  providerCode: z.string().trim().max(32).optional(),
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'model']),
        text: z.string().trim().min(1).max(3000),
        reasoning_details: z.unknown().optional(),
      })
    )
    .optional()
    .default([]),
  context: z
    .object({
      area: z.string().trim().max(120).optional(),
      viewType: z.string().trim().max(60).optional(),
      activeOrderNumber: z.string().trim().max(60).optional(),
    })
    .optional(),
});

function extractReadableGeminiError(err: unknown): { status: number; message: string } {
  const rawStatus =
    typeof (err as { status?: unknown })?.status === 'number'
      ? (err as { status: number }).status
      : 502;
  const rawMsg = coerceSafeErrorText(err, 'Failed to generate AI Help response.');

  let parsedMessage = rawMsg;
  let parsedStatus = rawStatus;
  if (rawMsg.trim().startsWith('{')) {
    try {
      const obj = JSON.parse(rawMsg) as {
        error?: { code?: number; message?: unknown; status?: string };
        message?: unknown;
      };
      const candidate = coerceSafeErrorText(obj.error?.message ?? obj.message, '');
      if (candidate) parsedMessage = candidate;
      if (typeof obj.error?.code === 'number') parsedStatus = obj.error.code;
    } catch {
      // keep rawMsg
    }
  }

  return {
    status: parsedStatus >= 400 && parsedStatus < 600 ? parsedStatus : 502,
    message: coerceSafeErrorText(parsedMessage, 'Failed to generate AI Help response.'),
  };
}

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      const err = new Error(`${label} timed out after ${Math.round(ms / 1000)}s`);
      (err as Error & { status?: number }).status = 504;
      reject(err);
    }, ms);
    promise.then(
      (val) => {
        clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

function resolveDefaultBaseUrlForAiType(providerType: string): string {
  if (providerType === 'pollinations') return 'https://text.pollinations.ai';
  if (providerType === 'openrouter') return 'https://openrouter.ai/api/v1';
  if (providerType === 'openai') return 'https://api.openai.com/v1';
  if (providerType === 'groq') return 'https://api.groq.com/openai/v1';
  if (providerType === 'deepseek') return 'https://api.deepseek.com/v1';
  if (providerType === 'anthropic') return 'https://api.anthropic.com';
  if (providerType === 'mistral') return 'https://api.mistral.ai/v1';
  if (providerType === 'xai') return 'https://api.x.ai/v1';
  if (providerType === 'together') return 'https://api.together.xyz/v1';
  if (providerType === 'cerebras') return 'https://api.cerebras.ai/v1';
  if (providerType === 'perplexity') return 'https://api.perplexity.ai';
  if (providerType === 'cohere') return 'https://api.cohere.com/compatibility/v1';
  if (providerType === 'huggingface') return 'https://router.huggingface.co/v1';
  if (providerType === 'nvidia') return 'https://integrate.api.nvidia.com/v1';
  return '';
}

async function runSingleOpenRouterRequest(options: {
  baseUrl: string;
  apiKey: string;
  refererOrigin?: string;
  payload: Record<string, unknown>;
  timeoutMs: number;
}): Promise<{ reply: string; reasoningDetails?: unknown }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), options.timeoutMs);
  try {
    const res = await fetch(`${options.baseUrl}/chat/completions`, {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${options.apiKey}`,
        'HTTP-Referer': options.refererOrigin || 'https://foodronbd.vercel.app',
        'X-Title': 'Foodron BD',
      },
      body: JSON.stringify(options.payload),
    });
    const json = (await res.json().catch(() => ({}))) as {
      choices?: Array<{
        message?: {
          content?: string;
          reasoning_details?: unknown;
        };
      }>;
      error?: { message?: string };
    };
    if (!res.ok) {
      const errMsg = coerceSafeErrorText(json?.error?.message ?? json?.error, `OpenRouter API failed (${res.status})`);
      const err = new Error(errMsg);
      (err as Error & { status?: number }).status = res.status;
      throw err;
    }
    const msg = json?.choices?.[0]?.message;
    const text = extractAiReplyText(msg?.content);
    if (!text) {
      const err = new Error('OpenRouter returned an empty response.');
      (err as Error & { status?: number }).status = 502;
      throw err;
    }
    return {
      reply: text,
      reasoningDetails: msg?.reasoning_details,
    };
  } finally {
    clearTimeout(timer);
  }
}

async function callExternalAiProvider(options: {
  providerType: string;
  model: string;
  apiBaseUrl: string;
  apiKey: string;
  systemInstruction: string;
  history: Array<{ role: 'user' | 'model'; text: string; reasoning_details?: unknown }>;
  message: string;
  refererOrigin?: string;
}): Promise<{ reply: string; reasoningDetails?: unknown; actualModel?: string }> {
  const baseUrl = (options.apiBaseUrl || resolveDefaultBaseUrlForAiType(options.providerType))
    .trim()
    .replace(/\/+$/, '')
    .replace(/\/chat\/completions$/i, '');
  if (!isValidExternalAiBaseUrl(baseUrl)) {
    const err = new Error('Invalid external AI API base URL (HTTPS required).');
    (err as Error & { status?: number }).status = 400;
    throw err;
  }

  if (options.providerType === 'pollinations') {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 18000);
    try {
      const endpoint = baseUrl.endsWith('/openai') ? baseUrl : `${baseUrl}/openai`;
      const res = await fetch(endpoint, {
        method: 'POST',
        signal: controller.signal,
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: options.model || 'openai-fast',
          messages: [
            { role: 'system', content: options.systemInstruction },
            ...options.history.slice(-6).map((h) => ({
              role: h.role === 'model' ? 'assistant' : 'user',
              content: h.text,
            })),
            { role: 'user', content: options.message },
          ],
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        choices?: Array<{ message?: { content?: string } }>;
        error?: { message?: string };
      };
      if (!res.ok) {
        const err = new Error(coerceSafeErrorText(json?.error?.message ?? json?.error, `Pollinations AI failed (${res.status})`));
        (err as Error & { status?: number }).status = res.status;
        throw err;
      }
      const text = extractAiReplyText(json?.choices?.[0]?.message?.content);
      if (!text) throw new Error('Pollinations AI returned an empty response.');
      return { reply: text, actualModel: options.model || 'openai-fast' };
    } finally {
      clearTimeout(timer);
    }
  }

  if (options.providerType === 'openrouter') {
    const primaryModel = (options.model || '').trim() || 'google/gemma-4-31b-it:free';
    const attempts: Array<{ model: string; strictProvider: boolean; enableReasoning: boolean }> = [
      { model: primaryModel, strictProvider: true, enableReasoning: true },
      { model: primaryModel, strictProvider: false, enableReasoning: false },
    ];
    for (const fallbackModel of [
      'google/gemma-3-27b-it:free',
      'meta-llama/llama-3.3-70b-instruct:free',
      'openrouter/free',
    ]) {
      if (fallbackModel !== primaryModel) {
        attempts.push({ model: fallbackModel, strictProvider: false, enableReasoning: false });
      }
    }

    let lastErr: unknown = null;
    for (const attempt of attempts) {
      try {
        const payload = buildOpenRouterChatPayload({
          model: attempt.model,
          systemInstruction: options.systemInstruction,
          history: options.history,
          message: options.message,
          strictProvider: attempt.strictProvider,
          enableReasoning: attempt.enableReasoning,
        });
        const out = await runSingleOpenRouterRequest({
          baseUrl,
          apiKey: options.apiKey,
          refererOrigin: options.refererOrigin,
          payload,
          timeoutMs: 18000,
        });
        return { ...out, actualModel: attempt.model };
      } catch (err) {
        lastErr = err;
        const status = (err as { status?: number })?.status;
        // Stop retrying if the OpenRouter API key itself is rejected (401/403)
        if (status === 401 || status === 403) {
          throw err;
        }
      }
    }
    throw lastErr || new Error('OpenRouter API failed.');
  }

  if (options.providerType === 'nvidia') {
    const candidateModels = getNvidiaCandidateModels(options.model);
    let lastErr: unknown = null;
    for (const candidateModel of candidateModels) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 16000);
      try {
        const res = await fetch(`${baseUrl}/chat/completions`, {
          method: 'POST',
          signal: controller.signal,
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${options.apiKey}`,
          },
          body: JSON.stringify({
            model: candidateModel,
            temperature: 0.4,
            max_tokens: 700,
            messages: [
              { role: 'system', content: options.systemInstruction },
              ...options.history.slice(-8).map((h) => ({
                role: h.role === 'model' ? 'assistant' : 'user',
                content: h.text,
              })),
              { role: 'user', content: options.message },
            ],
          }),
        });
        const json = (await res.json().catch(() => ({}))) as {
          choices?: Array<{ message?: { content?: unknown } }>;
          error?: { message?: unknown };
          detail?: unknown;
          title?: unknown;
          message?: unknown;
        };
        if (!res.ok) {
          const rawMsg = coerceSafeErrorText(
            json?.error?.message ?? json?.error ?? json?.detail ?? json?.message ?? json?.title ?? json,
            `NVIDIA NIM API failed (${res.status})`
          );
          if (res.status === 401 || res.status === 403) {
            const hint =
              /invalid jwt|missing dot/i.test(rawMsg)
                ? 'NVIDIA NIM API key rejected (401). Please generate an "nvapi-..." API key from build.nvidia.com and paste it here.'
                : rawMsg;
            const authErr = new Error(hint);
            (authErr as Error & { status?: number }).status = res.status;
            throw authErr;
          }
          const err = new Error(rawMsg);
          (err as Error & { status?: number }).status = res.status;
          // Retry with the next active NVIDIA NIM model on 410 (EOL) or 404 (not found)
          if (res.status === 410 || res.status === 404) {
            lastErr = err;
            continue;
          }
          throw err;
        }
        const text = extractAiReplyText(json?.choices?.[0]?.message?.content);
        if (!text) throw new Error('NVIDIA NIM AI returned an empty response.');
        return { reply: text, actualModel: candidateModel };
      } catch (err) {
        lastErr = err;
        const status = (err as { status?: number })?.status;
        if (status === 401 || status === 403) {
          throw err;
        }
        if (status !== 410 && status !== 404) {
          throw err;
        }
      } finally {
        clearTimeout(timer);
      }
    }
    throw lastErr || new Error('NVIDIA NIM API failed.');
  }

  const controller = new AbortController();
  const timeoutMs = 15000;
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    if (options.providerType === 'anthropic') {
      const res = await fetch(`${baseUrl}/v1/messages`, {
        method: 'POST',
        signal: controller.signal,
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': options.apiKey,
          'anthropic-version': '2023-06-01',
        },
        body: JSON.stringify({
          model: options.model,
          max_tokens: 700,
          system: options.systemInstruction,
          messages: [
            ...options.history.slice(-8).map((h) => ({
              role: h.role === 'model' ? 'assistant' : 'user',
              content: h.text,
            })),
            { role: 'user', content: options.message },
          ],
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        content?: Array<{ text?: string }>;
        error?: { message?: string };
      };
      if (!res.ok) {
        const err = new Error(coerceSafeErrorText(json?.error?.message ?? json?.error ?? json, `Anthropic API failed (${res.status})`));
        (err as Error & { status?: number }).status = res.status;
        throw err;
      }
      const text = extractAiReplyText(json?.content);
      if (!text) throw new Error('Anthropic returned an empty response.');
      return { reply: text, actualModel: options.model };
    }

    const res = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${options.apiKey}`,
      },
      body: JSON.stringify({
        model: options.model,
        temperature: 0.4,
        max_tokens: 700,
        messages: [
          { role: 'system', content: options.systemInstruction },
          ...options.history.slice(-8).map((h) => ({
            role: h.role === 'model' ? 'assistant' : 'user',
            content: h.text,
          })),
          { role: 'user', content: options.message },
        ],
      }),
    });
    const json = (await res.json().catch(() => ({}))) as {
      choices?: Array<{ message?: { content?: unknown } }>;
      error?: { message?: unknown };
      detail?: unknown;
      title?: unknown;
      message?: unknown;
    };
    if (!res.ok) {
      const err = new Error(
        coerceSafeErrorText(
          json?.error?.message ?? json?.error ?? json?.detail ?? json?.message ?? json?.title ?? json,
          `AI API failed (${res.status})`
        )
      );
      (err as Error & { status?: number }).status = res.status;
      throw err;
    }
    const text = extractAiReplyText(json?.choices?.[0]?.message?.content);
    if (!text) throw new Error('AI API returned an empty response.');
    return { reply: text, actualModel: options.model };
  } finally {
    clearTimeout(timer);
  }
}

app.get('/api/ai/providers', async (_req, res) => {
  try {
    const envFlags = getAiEnvFlags();
    const rows = await ensureDefaultAiProviders();
    res.json({
      providers: rows
        .map((r) => toPublicAiProviderView(r, envFlags))
        .filter((p) => p.isActive),
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to load AI providers' });
  }
});

app.get(
  '/api/admin/ai-providers',
  requireAuth,
  requireRole(['admin', 'super_admin']),
  async (_req, res) => {
    try {
      const envFlags = getAiEnvFlags();
      const rows = await ensureDefaultAiProviders();
      res.json({
        aiProviders: rows.map((r) => toAdminAiProviderView(r, envFlags)),
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Failed to load admin AI providers' });
    }
  }
);

app.put(
  '/api/admin/ai-providers',
  requireAuth,
  requireRole(['admin', 'super_admin']),
  async (req: AuthRequest, res) => {
    const schema = z.object({
      code: z.string().min(2).max(32),
      name: z.string().trim().min(2).max(80),
      providerType: z.enum([
        'foodora',
        'pollinations',
        'gemini',
        'openrouter',
        'openai',
        'groq',
        'deepseek',
        'anthropic',
        'mistral',
        'xai',
        'together',
        'cerebras',
        'perplexity',
        'cohere',
        'huggingface',
        'nvidia',
        'custom_openai',
      ]),
      model: z.string().trim().min(2).max(100),
      apiBaseUrl: z.string().trim().max(240).optional().default(''),
      apiKey: z.string().max(400).optional(),
      isActive: z.boolean().default(true),
      isDefault: z.boolean().default(false),
      sortOrder: z.number().int().min(1).max(100).optional().default(10),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Invalid AI provider configuration',
      });
    }

    const code = normalizeAiProviderCode(parsed.data.code);
    if (code.length < 2) {
      return res.status(400).json({ error: 'Provider code must be at least 2 characters.' });
    }

    const isBuiltinNoExternalUrl =
      parsed.data.providerType === 'gemini' || parsed.data.providerType === 'foodora';
    const isKeylessProvider =
      isBuiltinNoExternalUrl || parsed.data.providerType === 'pollinations';
    const resolvedBaseUrl = isBuiltinNoExternalUrl
      ? ''
      : parsed.data.apiBaseUrl || resolveDefaultBaseUrlForAiType(parsed.data.providerType);

    if (!isBuiltinNoExternalUrl && resolvedBaseUrl) {
      if (!isValidExternalAiBaseUrl(resolvedBaseUrl)) {
        return res.status(400).json({
          error: 'API Base URL must be a valid public HTTPS endpoint.',
        });
      }
    }

    try {
      await ensureDefaultAiProviders();
      const existing = await db
        .select()
        .from(aiProviders)
        .where(eq(aiProviders.code, code))
        .limit(1);
      const cur = existing[0];

      let nextApiKey = '';
      if (!isKeylessProvider) {
        const incoming = parsed.data.apiKey;
        if (incoming === undefined) {
          nextApiKey = cur?.apiKey || '';
        } else {
          const clean = incoming.trim();
          nextApiKey = !clean || clean.startsWith('••••') ? cur?.apiKey || '' : clean;
        }
      }

      if (parsed.data.isDefault) {
        await db.update(aiProviders).set({ isDefault: false });
      }

      const nextValues = {
        code,
        name: parsed.data.name,
        providerType: parsed.data.providerType,
        model: parsed.data.model,
        apiBaseUrl: resolvedBaseUrl,
        apiKey: nextApiKey,
        isActive: parsed.data.isActive,
        isDefault: parsed.data.isDefault,
        sortOrder: parsed.data.sortOrder,
        updatedAt: new Date(),
      };

      const saved = await db
        .insert(aiProviders)
        .values(nextValues)
        .onConflictDoUpdate({
          target: aiProviders.code,
          set: nextValues,
        })
        .returning();

      await db.insert(auditLogs).values({
        actorUid: req.user!.uid,
        action: cur ? 'ai_provider_updated' : 'ai_provider_created',
        targetType: 'ai_provider',
        targetId: code,
        details: JSON.stringify({
          name: nextValues.name,
          providerType: nextValues.providerType,
          model: nextValues.model,
          isActive: nextValues.isActive,
          isDefault: nextValues.isDefault,
        }),
      });

      res.json({
        aiProvider: toAdminAiProviderView(saved[0], getAiEnvFlags()),
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Failed to save AI provider' });
    }
  }
);

app.post(
  '/api/admin/ai-providers/:code/test',
  requireAuth,
  requireRole(['admin', 'super_admin']),
  async (req: AuthRequest, res) => {
    const code = normalizeAiProviderCode(String(req.params.code || ''));
    if (!code) return res.status(400).json({ error: 'Invalid provider code' });

    try {
      await ensureDefaultAiProviders();
      const rows = await db.select().from(aiProviders).where(eq(aiProviders.code, code)).limit(1);
      if (rows.length === 0) return res.status(404).json({ error: 'AI provider not found' });
      const row = rows[0];

      if (row.providerType === 'foodora') {
        const ai = getGeminiHelpClient();
        if (ai) {
          try {
            const resp = await withTimeout(
              ai.models.generateContent({
                model: 'gemini-4-hydrogen',
                contents: [{ role: 'user', parts: [{ text: 'Reply strictly with: OK' }] }],
              }),
              7000,
              'gemini-4-hydrogen'
            );
            if ((resp.text || '').trim()) {
              return res.json({
                ok: true,
                message: 'Foodron Own AI connected cleanly (Gemini 4 + Built-in Knowledge Engine).',
                model: row.model,
              });
            }
          } catch {
            // fallback to built-in check below
          }
        }
        return res.json({
          ok: true,
          message: 'Foodron Own AI built-in bilingual assistant is online and ready.',
          model: row.model,
        });
      }

      if (row.providerType === 'pollinations') {
        const { reply, actualModel } = await callExternalAiProvider({
          providerType: 'pollinations',
          model: row.model || 'openai-fast',
          apiBaseUrl: row.apiBaseUrl || 'https://text.pollinations.ai',
          apiKey: '',
          systemInstruction: 'Reply strictly with OK.',
          history: [],
          message: 'Reply strictly with: OK',
        });
        return res.json({
          ok: Boolean(reply),
          message: `Connected cleanly to Pollinations Free AI (${actualModel || row.model}).`,
          model: actualModel || row.model,
        });
      }

      if (row.providerType === 'gemini') {
        const ai = getGeminiHelpClient();
        if (!ai) {
          return res.json({
            ok: false,
            message: 'GEMINI_API_KEY is missing in Settings > Secrets.',
            model: row.model,
          });
        }
        const testModel = row.model || 'gemini-4-hydrogen';
        const resp = await withTimeout(
          ai.models.generateContent({
            model: testModel,
            contents: [{ role: 'user', parts: [{ text: 'Reply strictly with: OK' }] }],
          }),
          8000,
          testModel
        );
        return res.json({
          ok: Boolean((resp.text || '').trim()),
          message: `Connected cleanly to Gemini (${testModel}).`,
          model: testModel,
        });
      }

      const resolvedKey =
        (row.apiKey || '').trim() || getProviderEnvApiKey(row.providerType);

      if (!resolvedKey) {
        return res.json({
          ok: false,
          message: `No API key saved for ${row.name}. Add an API key first.`,
          model: row.model,
        });
      }

      const { reply, actualModel } = await callExternalAiProvider({
        providerType: row.providerType,
        model: row.model,
        apiBaseUrl: row.apiBaseUrl || '',
        apiKey: resolvedKey,
        systemInstruction: 'You are a concise health check responder.',
        history: [],
        message: 'Reply strictly with: OK',
        refererOrigin: getRequestOrigin(req),
      });

      return res.json({
        ok: Boolean(reply),
        message: `Connected cleanly to ${row.name} (${actualModel || row.model}).`,
        model: actualModel || row.model,
      });
    } catch (error: unknown) {
      const { message } = extractReadableGeminiError(error);
      return res.json({
        ok: false,
        message,
      });
    }
  }
);

app.delete(
  '/api/admin/ai-providers/:code',
  requireAuth,
  requireRole(['admin', 'super_admin']),
  async (req: AuthRequest, res) => {
    const code = normalizeAiProviderCode(String(req.params.code || ''));
    if (!code) return res.status(400).json({ error: 'Invalid provider code' });
    if (code === 'gemini' || code === 'foodora') {
      return res.status(400).json({
        error: 'Built-in Foodron AI and Google Gemini providers cannot be deleted. Disable instead.',
      });
    }

    try {
      await db.delete(aiProviders).where(eq(aiProviders.code, code));
      await db.insert(auditLogs).values({
        actorUid: req.user!.uid,
        action: 'ai_provider_deleted',
        targetType: 'ai_provider',
        targetId: code,
        details: `Deleted custom AI Help provider ${code}`,
      });
      res.json({ deleted: true });
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Failed to delete AI provider' });
    }
  }
);

async function runGeminiHelpCompletion(params: {
  preferredModel: string;
  systemInstruction: string;
  history: Array<{ role: 'user' | 'model'; text: string }>;
  message: string;
}): Promise<{ reply: string; model: string }> {
  const ai = getGeminiHelpClient();
  if (!ai) {
    const missingErr = new Error('GEMINI_API_KEY is not configured');
    (missingErr as Error & { status?: number }).status = 503;
    throw missingErr;
  }

  const contents = [
    ...params.history.slice(-8).map((item) => ({
      role: item.role,
      parts: [{ text: item.text }],
    })),
    {
      role: 'user' as const,
      parts: [{ text: params.message }],
    },
  ];

  const candidateModels = filterGeminiCandidateModels(params.preferredModel);

  let lastError: unknown = null;
  for (let i = 0; i < candidateModels.length; i += 1) {
    const modelName = candidateModels[i];
    try {
      const config: {
        systemInstruction: string;
        thinkingConfig?: { thinkingLevel: ThinkingLevel };
      } = {
        systemInstruction: params.systemInstruction,
      };
      if (modelName.startsWith('gemini-4')) {
        config.thinkingConfig = { thinkingLevel: ThinkingLevel.LOW };
      }
      const response = await withTimeout(
        ai.models.generateContent({
          model: modelName,
          contents,
          config,
        }),
        9000,
        modelName
      );
      const text = (response.text || '').trim();
      if (!text) {
        const emptyErr = new Error('AI Help returned an empty response.');
        (emptyErr as Error & { status?: number }).status = 502;
        throw emptyErr;
      }
      return { reply: text, model: modelName };
    } catch (err) {
      lastError = err;
      if (i < candidateModels.length - 1) {
        await new Promise((r) => setTimeout(r, 300));
      }
    }
  }
  throw lastError || new Error('Gemini API unavailable');
}

app.post('/api/ai/help', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const parsed = aiHelpRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Invalid AI Help request payload.',
      });
    }

    const { message, langPreference, uiLang, providerCode, history, context } = parsed.data;
    const systemInstruction = buildAiHelpSystemInstruction({
      langPreference: langPreference as AiHelpLangPreference,
      uiLang,
      area: context?.area,
      viewType: context?.viewType,
      activeOrderNumber: context?.activeOrderNumber,
    });

    const allProviders = await ensureDefaultAiProviders();
    const activeProviders = allProviders.filter((p) => p.isActive);
    const envFlags = getAiEnvFlags();

    const normalizedRequestedCode = providerCode ? normalizeAiProviderCode(providerCode) : '';
    const chosenProvider =
      (normalizedRequestedCode
        ? activeProviders.find((p) => normalizeAiProviderCode(p.code) === normalizedRequestedCode)
        : undefined) ||
      activeProviders.find((p) => p.isDefault && toPublicAiProviderView(p, envFlags).isConfigured) ||
      activeProviders.find((p) => toPublicAiProviderView(p, envFlags).isConfigured) ||
      activeProviders.find((p) => p.providerType === 'foodora') ||
      activeProviders.find((p) => p.providerType === 'pollinations') ||
      allProviders[0];

    const chosenType = chosenProvider?.providerType || 'foodora';

    // 1. Foodora Own AI (Tries Gemini backend when configured, seamlessly guarantees built-in bilingual Foodora AI answer)
    if (chosenType === 'foodora') {
      const openRestaurants = await getApprovedRestaurants().catch(() => []);
      if (envFlags.hasGeminiKey) {
        try {
          const liveRestLine = openRestaurants
            .filter((r) => r.isOpen)
            .slice(0, 6)
            .map((r) => `${r.name} (${r.area} · ${r.cuisine})`)
            .join(', ');
          const enrichedInstruction = liveRestLine
            ? `${systemInstruction}\nLive Open Restaurants: ${liveRestLine}`
            : systemInstruction;
          const geminiOut = await runGeminiHelpCompletion({
            preferredModel: 'gemini-4-hydrogen',
            systemInstruction: enrichedInstruction,
            history,
            message,
          });
          return res.json({
            reply: geminiOut.reply,
            model: 'foodron-own-ai',
            providerCode: chosenProvider?.code || 'foodora',
            providerName: chosenProvider?.name || 'Foodron Own AI',
          });
        } catch {
          // Fall back cleanly to built-in Foodron knowledge assistant
        }
      }

      const fallbackReply = generateFoodoraOwnAiReply({
        message,
        langPreference: langPreference as AiHelpLangPreference,
        uiLang,
        area: context?.area,
        activeOrderNumber: context?.activeOrderNumber,
        openRestaurants: openRestaurants
          .filter((r) => r.isOpen)
          .slice(0, 6)
          .map((r) => ({ name: r.name, area: r.area, cuisine: r.cuisine })),
      });
      return res.json({
        reply: fallbackReply,
        model: chosenProvider?.model || 'foodron-bd-assistant',
        providerCode: chosenProvider?.code || 'foodora',
        providerName: chosenProvider?.name || 'Foodron Own AI',
      });
    }

    // 2. Pollinations Free AI (Keyless real LLM)
    if (chosenType === 'pollinations') {
      const extRes = await callExternalAiProvider({
        providerType: 'pollinations',
        model: chosenProvider?.model || 'openai-fast',
        apiBaseUrl: chosenProvider?.apiBaseUrl || 'https://text.pollinations.ai',
        apiKey: '',
        systemInstruction,
        history,
        message,
        refererOrigin: getRequestOrigin(req),
      });
      return res.json({
        reply: extRes.reply,
        model: extRes.actualModel || chosenProvider?.model || 'openai-fast',
        providerCode: chosenProvider?.code || 'pollinations',
        providerName: chosenProvider?.name || 'Pollinations Free AI',
      });
    }

    // 3. OpenRouter / OpenAI / Groq / DeepSeek / Anthropic / Mistral / xAI / Together / Cerebras / Perplexity / Cohere / HuggingFace / Custom
    if (chosenProvider && chosenType !== 'gemini') {
      const apiKey =
        (chosenProvider.apiKey || '').trim() || getProviderEnvApiKey(chosenType);

      // If user picked OpenRouter (Gemma 4) without OPENROUTER_API_KEY, route through GEMINI_API_KEY if configured
      if (!apiKey && chosenType === 'openrouter' && envFlags.hasGeminiKey) {
        const geminiOut = await runGeminiHelpCompletion({
          preferredModel: 'gemini-4-hydrogen',
          systemInstruction,
          history,
          message,
        });
        return res.json({
          reply: geminiOut.reply,
          model: geminiOut.model,
          providerCode: chosenProvider.code,
          providerName: `${chosenProvider.name} (Gemini 4 Route)`,
        });
      }

      if (!apiKey) {
        return res.status(503).json({
          error: `${chosenProvider.name} requires an API key in Super Admin > Backend Control. Switch to Foodron Own AI or Pollinations Free AI to chat instantly.`,
          suggestedFallback: 'foodora',
        });
      }

      const extRes = await callExternalAiProvider({
        providerType: chosenType,
        model: chosenProvider.model,
        apiBaseUrl: chosenProvider.apiBaseUrl || '',
        apiKey,
        systemInstruction,
        history,
        message,
        refererOrigin: getRequestOrigin(req),
      });

      return res.json({
        reply: extRes.reply,
        model: extRes.actualModel || chosenProvider.model,
        providerCode: chosenProvider.code,
        providerName: chosenProvider.name,
        ...(extRes.reasoningDetails !== undefined
          ? { reasoningDetails: extRes.reasoningDetails }
          : {}),
      });
    }

    // 4. Direct Google Gemini provider
    if (!envFlags.hasGeminiKey) {
      return res.status(503).json({
        error:
          'Google Gemini requires GEMINI_API_KEY in Settings > Secrets, or switch AI Engine to Foodron Own AI / Pollinations Free AI.',
        suggestedFallback: 'foodora',
      });
    }

    const geminiOut = await runGeminiHelpCompletion({
      preferredModel: chosenProvider?.model?.trim() || 'gemini-4-hydrogen',
      systemInstruction,
      history,
      message,
    });

    return res.json({
      reply: geminiOut.reply,
      model: geminiOut.model,
      providerCode: chosenProvider?.code || 'gemini',
      providerName: chosenProvider?.name || 'Google Gemini 4',
    });
  } catch (err: unknown) {
    const { status, message } = extractReadableGeminiError(err);
    console.error('POST /api/ai/help error:', message);
    return res.status(status).json({
      error: message,
      suggestedFallback: 'foodora',
    });
  }
});

async function withQuickSeoTimeout<T>(promise: Promise<T>, fallback: T, ms = 1200): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise.catch(() => fallback),
      new Promise<T>((resolve) => {
        timer = setTimeout(() => resolve(fallback), ms);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function injectDynamicSeoIntoHtml(
  html: string,
  req: express.Request
): Promise<string> {
  try {
    const reqOrigin = getRequestOrigin(req);
    const origin =
      reqOrigin && !/localhost|127\.0\.0\.1/i.test(reqOrigin)
        ? reqOrigin
        : (process.env.APP_URL || reqOrigin || 'https://foodronbd.vercel.app').replace(/\/+$/, '');

    const settings = hasDatabaseConfig()
      ? await withQuickSeoTimeout(getPlatformSettingsRow(), null)
      : null;
    const sc = mergeStorefrontConfig(settings?.storefrontConfig);
    const rawToken = (
      sc.googleSiteVerification ||
      process.env.GOOGLE_SITE_VERIFICATION ||
      ''
    ).trim();

    const restSlug = typeof req.query.restaurant === 'string' ? req.query.restaurant.trim() : '';
    const areaQuery = typeof req.query.area === 'string' ? req.query.area.trim() : '';
    const cuisineQuery = typeof req.query.cuisine === 'string' ? req.query.cuisine.trim() : '';
    const tabQuery =
      typeof req.query.tab === 'string'
        ? req.query.tab.trim().toLowerCase()
        : req.path === '/shops'
        ? 'shops'
        : '';

    const trackingTags = {
      googleAnalyticsId: sc.googleAnalyticsId,
      googleTagManagerId: sc.googleTagManagerId,
      metaPixelId: sc.metaPixelId,
    };

    if (restSlug && hasDatabaseConfig()) {
      const restData = await withQuickSeoTimeout(getRestaurantBySlug(restSlug), null);
      if (restData?.restaurant) {
        const r = restData.restaurant;
        const isShop = r.storeType === 'shop';
        const canonicalUrl = `${origin}/?restaurant=${encodeURIComponent(r.slug)}`;
        const ogImageUrl = resolveAbsoluteSeoUrl(origin, r.coverUrl, '/og-banner.jpg');
        const title = isShop
          ? `${r.name} — Groceries & Online Order | Foodron BD`
          : `${r.name} — Menu & Online Order | Foodron BD`;
        const description = isShop
          ? `Order groceries, ${r.cuisine} & daily essentials online from ${r.name} in ${r.area}, Bangladesh with fast delivery on Foodron BD.`
          : `Order ${r.cuisine} online from ${r.name} in ${r.area}, Bangladesh. Fast delivery with bKash, Nagad & Cash on Delivery on Foodron BD.`;
        const storeItems = Array.isArray(restData.items) ? restData.items : [];
        return injectDynamicSeoHead(html, {
          title,
          description,
          keywords: `${r.name}, ${r.cuisine}, ${r.area} ${isShop ? 'grocery delivery' : 'food delivery'}, ${sc.seoKeywords}`,
          canonicalUrl,
          ogImageUrl,
          siteName: 'Foodron BD',
          googleSiteVerification: rawToken,
          trackingTags,
          jsonLdGraph: [
            {
              '@type': 'WebSite',
              name: 'Foodron BD',
              url: `${origin}/`,
            },
            {
              '@type': 'BreadcrumbList',
              itemListElement: [
                { '@type': 'ListItem', position: 1, name: 'Home', item: `${origin}/` },
                isShop
                  ? { '@type': 'ListItem', position: 2, name: 'Shops', item: `${origin}/?tab=shops` }
                  : {
                      '@type': 'ListItem',
                      position: 2,
                      name: r.area || 'Dhaka',
                      item: `${origin}/?area=${encodeURIComponent(r.area || 'Dhaka')}`,
                    },
                { '@type': 'ListItem', position: 3, name: r.name, item: canonicalUrl },
              ],
            },
            {
              '@type': isShop ? 'GroceryStore' : 'Restaurant',
              name: r.name,
              url: canonicalUrl,
              ...(isShop ? {} : { servesCuisine: r.cuisine }),
              telephone: r.phone || '+8801710000000',
              image: ogImageUrl,
              priceRange: r.priceTier || '৳৳',
              address: {
                '@type': 'PostalAddress',
                streetAddress: r.address || `${r.area || 'Dhaka'}, Bangladesh`,
                addressLocality: r.area,
                addressRegion: r.area || 'Dhaka',
                addressCountry: 'BD',
              },
              aggregateRating: {
                '@type': 'AggregateRating',
                ratingValue: Number(r.rating) || 4.7,
                bestRating: 5,
                worstRating: 1,
                reviewCount: Math.max(1, Number(r.reviewCount) || 1),
              },
            },
            ...(storeItems.length > 0
              ? [
                  {
                    '@type': 'ItemList',
                    name: `${r.name} Catalog`,
                    numberOfItems: storeItems.length,
                    itemListElement: storeItems.slice(0, 16).map((item, idx) => ({
                      '@type': 'ListItem',
                      position: idx + 1,
                      url: canonicalUrl,
                      item: buildProductRichJsonLdNode({
                        origin,
                        id: item.id,
                        name: item.name,
                        category: item.category,
                        description: item.description,
                        imageUrl: item.imageUrl,
                        price: Number(item.price) || 0,
                        discountPrice: item.discountPrice != null ? Number(item.discountPrice) : null,
                        inStock: Boolean(item.inStock),
                        isAvailable: true,
                        deliveryFee: Number(r.deliveryFee) || 49,
                        restaurantName: r.name,
                        restaurantSlug: r.slug,
                        restaurantCuisine: r.cuisine,
                        rating: r.rating,
                        reviewCount: r.reviewCount,
                      }),
                    })),
                  },
                ]
              : []),
          ],
        });
      }
    }

    const ogImageUrl = resolveAbsoluteSeoUrl(origin, sc.heroImageUrl, '/og-banner.jpg');
    const approvedList = hasDatabaseConfig()
      ? await withQuickSeoTimeout(getApprovedRestaurants(), [])
      : [];

    if (tabQuery === 'shops') {
      const catLabel = cuisineQuery && cuisineQuery !== 'All' ? cuisineQuery : '';
      const canonicalUrl = catLabel
        ? `${origin}/?tab=shops&cuisine=${encodeURIComponent(catLabel)}`
        : `${origin}/?tab=shops`;
      const title = catLabel
        ? `${catLabel} Shops & Online Delivery in Dhaka | Foodron BD`
        : 'Foodron BD Shops — Online Grocery, Kacha Bazar & Pharmacy in Dhaka';
      const description = catLabel
        ? `Order ${catLabel} products online from trusted shops in Dhaka on Foodron BD with fast delivery & bKash/Nagad.`
        : 'Shop groceries, kacha bazar vegetables, fresh fruits, meat, fish & pharmacy items online in Dhaka with Foodron BD.';
      return injectDynamicSeoHead(html, {
        title,
        description,
        keywords: `${catLabel ? `${catLabel}, ` : ''}grocery delivery dhaka, kacha bazar online, pharmacy delivery dhaka, ${sc.seoKeywords}`,
        canonicalUrl,
        ogImageUrl,
        siteName: 'Foodron BD',
        googleSiteVerification: rawToken,
        trackingTags,
        jsonLdGraph: [
          {
            '@type': 'CollectionPage',
            name: title,
            description,
            url: canonicalUrl,
          },
          {
            '@type': 'BreadcrumbList',
            itemListElement: [
              { '@type': 'ListItem', position: 1, name: 'Home', item: `${origin}/` },
              { '@type': 'ListItem', position: 2, name: 'Shops', item: `${origin}/?tab=shops` },
              ...(catLabel
                ? [{ '@type': 'ListItem', position: 3, name: catLabel, item: canonicalUrl }]
                : []),
            ],
          },
          ...buildDefaultSeoJsonLdGraph({
            origin,
            brandName: 'Foodron BD',
            description,
            ogImageUrl,
            restaurants: approvedList.filter((r) => r.storeType === 'shop'),
          }),
        ],
      });
    }

    if (areaQuery || cuisineQuery) {
      const topic = areaQuery || cuisineQuery;
      const paramKey = areaQuery ? 'area' : 'cuisine';
      const canonicalUrl = `${origin}/?${paramKey}=${encodeURIComponent(topic)}`;
      const title = areaQuery
        ? `Food Delivery in ${areaQuery} — Restaurants | Foodron BD`
        : `${cuisineQuery} Delivery in Dhaka & Bangladesh | Foodron BD`;
      const description = areaQuery
        ? `Order from top restaurants in ${areaQuery}, Bangladesh on Foodron BD with fast delivery, bKash, Nagad & live tracking.`
        : `Order authentic ${cuisineQuery} online from verified Bangladesh restaurants on Foodron BD with fast delivery & live tracking.`;
      return injectDynamicSeoHead(html, {
        title,
        description,
        keywords: `${topic}, ${sc.seoKeywords}`,
        canonicalUrl,
        ogImageUrl,
        siteName: 'Foodron BD',
        googleSiteVerification: rawToken,
        trackingTags,
        jsonLdGraph: [
          {
            '@type': 'CollectionPage',
            name: title,
            description,
            url: canonicalUrl,
          },
          {
            '@type': 'BreadcrumbList',
            itemListElement: [
              { '@type': 'ListItem', position: 1, name: 'Home', item: `${origin}/` },
              { '@type': 'ListItem', position: 2, name: topic, item: canonicalUrl },
            ],
          },
          ...buildDefaultSeoJsonLdGraph({
            origin,
            brandName: 'Foodron BD',
            description,
            ogImageUrl,
            restaurants: approvedList,
          }),
        ],
      });
    }

    return injectDynamicSeoHead(html, {
      title: sc.seoTitleEn || 'Foodron BD — Food & Grocery Delivery in Dhaka & Bangladesh',
      description:
        sc.seoDescriptionEn ||
        'Order kacchi biriyani, burgers, pizza & fresh groceries across Dhaka & Bangladesh on Foodron BD. Fast delivery with bKash, Nagad & live tracking.',
      keywords: sc.seoKeywords,
      canonicalUrl: `${origin}/`,
      ogImageUrl,
      siteName: 'Foodron BD',
      googleSiteVerification: rawToken,
      trackingTags,
      jsonLdGraph: buildDefaultSeoJsonLdGraph({
        origin,
        brandName: 'Foodron BD',
        description: sc.seoDescriptionEn,
        ogImageUrl,
        restaurants: approvedList,
      }),
    });
  } catch {
    return injectGoogleSiteVerificationMeta(
      html,
      process.env.GOOGLE_SITE_VERIFICATION || 'EE0dm3j6bGeP23OoYLmpli2U62IyimH9ebYM4euKACU'
    );
  }
}

function resolveProductionHtmlPath(): string | null {
  const candidates = [
    path.join(__dirname, 'index.html'),
    path.resolve(PROJECT_ROOT, 'dist', 'index.html'),
    path.resolve(PROJECT_ROOT, 'api', 'index.html'),
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) return candidate;
  }
  return null;
}

const isServerless = Boolean(
  process.env.VERCEL ||
    process.env.VERCEL_ENV ||
    process.env.AWS_LAMBDA_FUNCTION_NAME ||
    process.env.NOW_REGION ||
    path.basename(__dirname) === 'api'
);

if (isServerless) {
  app.get('*', async (req, res, next) => {
    if (
      req.path.startsWith('/api/') ||
      req.path === '/robots.txt' ||
      req.path === '/sitemap.xml'
    ) {
      return next();
    }
    const indexPath = resolveProductionHtmlPath();
    if (!indexPath) {
      return res.status(404).send('Application bundle not found.');
    }
    try {
      const rawHtml = fs.readFileSync(indexPath, 'utf8');
      const html = await injectDynamicSeoIntoHtml(rawHtml, req);
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Cache-Control', 'public, max-age=0, must-revalidate');
      return res.send(html);
    } catch {
      return res.sendFile(indexPath);
    }
  });
}

// ---------- Server Bootstrap (Vite Dev Middleware or Static Production) ----------

async function startServer() {
  const port = Number(process.env.PORT || 3000);

  if (process.env.NODE_ENV !== 'production') {
    const vitePkg = 'vite';
    const { createServer } = await import(/* @vite-ignore */ vitePkg);
    const vite = await createServer({
      server: { middlewareMode: true, hmr: false, ws: false },
      appType: 'spa',
    });
    app.get(['/', '/index.html', '/shops'], async (req, res, next) => {
      try {
        const rootHtmlPath = path.resolve(PROJECT_ROOT, 'index.html');
        let html = fs.readFileSync(rootHtmlPath, 'utf8');
        html = await vite.transformIndexHtml(req.originalUrl, html);
        html = await injectDynamicSeoIntoHtml(html, req);
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        return res.status(200).send(html);
      } catch {
        return next();
      }
    });
    app.get('/figma-prototype.html', (_req, res, next) => {
      const protoPath = path.resolve(PROJECT_ROOT, 'public', 'figma-prototype.html');
      if (fs.existsSync(protoPath)) {
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        return res.sendFile(protoPath);
      }
      return next();
    });
    app.get('/foodronbd-figma-kit.svg', (req, res, next) => {
      const svgPath = path.resolve(PROJECT_ROOT, 'public', 'foodronbd-figma-kit.svg');
      if (fs.existsSync(svgPath)) {
        res.setHeader('Content-Type', 'image/svg+xml; charset=utf-8');
        if (req.query.download === '1') {
          res.setHeader('Content-Disposition', 'attachment; filename="foodronbd-figma-kit.svg"');
        }
        return res.sendFile(svgPath);
      }
      return next();
    });
    app.get('/@vite/client', async (_req, res, next) => {
      try {
        const result = await vite.transformRequest('/@vite/client');
        if (!result?.code) return next();
        const patched = result.code
          .replace(
            'transport.connect(createHMRHandler(handleMessage));',
            '/* HMR WebSocket disabled in Express middleware mode */'
          )
          .replace(
            'this.transport.send(payload).catch((err) => {',
            'Promise.resolve(payload).catch((err) => {'
          );
        res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
        res.setHeader('Cache-Control', 'no-cache');
        return res.status(200).send(patched);
      } catch {
        return next();
      }
    });
    app.get('/dev-sw.js', (_req, res) => {
      res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store, max-age=0');
      return res.status(200).send(
        `self.addEventListener('install', () => self.skipWaiting());` +
          `self.addEventListener('activate', (event) => {` +
          `event.waitUntil((async () => {` +
          `const keys = await caches.keys();` +
          `await Promise.all(keys.map((k) => caches.delete(k)));` +
          `await self.registration.unregister();` +
          `const clients = await self.clients.matchAll({ type: 'window' });` +
          `clients.forEach((c) => c.navigate(c.url));` +
          `})());});`
      );
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(PROJECT_ROOT, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath, { index: false }));
      app.get('*', async (req, res) => {
        const indexPath = resolveProductionHtmlPath() || path.join(distPath, 'index.html');
        try {
          const rawHtml = fs.readFileSync(indexPath, 'utf8');
          const html = await injectDynamicSeoIntoHtml(rawHtml, req);
          res.setHeader('Content-Type', 'text/html; charset=utf-8');
          res.setHeader('Cache-Control', 'public, max-age=0, must-revalidate');
          return res.send(html);
        } catch {
          return res.sendFile(indexPath);
        }
      });
    }
  }

  const httpServer = http.createServer(app);
  initRealtimeWebSocketServer(httpServer);

  httpServer.listen(port, '0.0.0.0', () => {
    console.log(`Foodron BD server (HTTP + WS) listening on http://0.0.0.0:${port}`);
  });
}

if (!isServerless) {
  startServer();
}

export { app };
export default app;
