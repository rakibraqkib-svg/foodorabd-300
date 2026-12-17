import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildVendorAnalytics,
  calculateCartItemUnitPrice,
  calculateCartSubtotal,
  calculateLiveRiderEta,
  calculateOrderFinancials,
  canActorModifyUserAccount,
  canAddToSingleRestaurantCart,
  canTransitionOrderStatus,
  convertBdtToCurrency,
  estimateDeliveryFeeAndEta,
  evaluateCoupon,
  formatBdt,
  formatDurationEstimate,
  haversineDistanceKm,
  isProtectedSuperAdminEmail,
  mapOpenMeteoWeather,
  advanceRiderAlongRoute,
  validateBroadcastNotification,
  isProductVisibleToCustomers,
  filterStorefrontProducts,
  normalizePartnerProductInput,
  normalizeGatewayCode,
  maskSecretValue,
  toAdminPaymentGatewayView,
  toPublicPaymentGatewayView,
  partitionOwnedVsPartnerRestaurants,
  buildRobotsTxt,
  buildSitemapXml,
  isWithinBangladesh,
  resolveNearestAreaFromList,
  buildOrderTrackingUrl,
  doesEmailMatchOrder,
  buildOrderTrackingEmailPayload,
  normalizeCustomOptionValue,
  mergeCustomSelectOptions,
  pickNearestStandbyRider,
  computeOrderEtaSummary,
  computeMapRouteTelemetry,
  buildRestaurantUnavailableMessage,
  buildAiHelpSystemInstruction,
  parseOrderSoundPreference,
  getOrderAlertChimeNotes,
  isSandboxAuthToken,
  shouldPersistAuthToken,
  shouldRestoreTrackedOrderShortcut,
  formatResolvedMapAddress,
  shouldPlayDedupedOrderChime,
  collectMerchantOrderAlertRecipients,
  buildMerchantOrderAlertEmailPayload,
  detectOrderBatchChanges,
  isGooglePlusCodeSegment,
  isAdministrativeNoiseSegment,
  cleanMapAddressSegments,
  matchCanonicalAreaFromHints,
  extractCleanGoogleGeocodeAddress,
  findLocalAddressSuggestions,
  filterAndRankRemoteSuggestions,
  mergeAddressSuggestions,
  normalizeFuzzyAddressText,
  resolveMapPinAppearance,
  ORDER_EMAIL_TEMPLATE_PRESETS,
  ROLE_EMAIL_TEMPLATE_PRESETS,
  getOrderEmailTemplatePreview,
  buildRiderOrderAssignmentEmailPayload,
  resolveEmailLogRecipientRole,
  expandAddressSearchQueries,
  resolveOrderEmailImageUrl,
  DEFAULT_ORDER_EMAIL_IMAGE_PATH,
  classifyEmailImageSrcForCid,
  extractEmailInlineCidPlan,
  filterOrdersByRestaurantOwnership,
  isValidExternalAiBaseUrl,
  toPublicAiProviderView,
  toAdminAiProviderView,
  validateRiderJobPayload,
  normalizeVariationsList,
  normalizeAddonsList,
  validateVendorAddRiderPayload,
  DEFAULT_AI_PROVIDERS,
  buildOpenRouterChatPayload,
  generateFoodoraOwnAiReply,
  formatRiderShortOrderCode,
  calculateRiderLegEtaMin,
  resolveRiderCashCollectAmount,
  parseUploadedImageDataUrl,
  AI_PROVIDER_PRESETS,
  buildMessengerUrl,
  buildWhatsAppSupportUrl,
  buildXProfileUrl,
  extractAiReplyText,
  coerceSafeErrorText,
  sanitizeAiChatHistory,
  filterGeminiCandidateModels,
  getNvidiaCandidateModels,
  resolveNvidiaActiveModel,
  BANGLADESH_DELIVERY_SERVICES,
  getBangladeshDeliveryServiceMeta,
  selectAutoBangladeshiDeliveryService,
  summarizeTrafficCongestion,
  formatDirectionStepDistance,
  buildOsrmDirectionInstruction,
  estimateDhakaPeakTrafficFactor,
  getDeliveryVehicleMeta,
  normalizeDeliveryVehicleMode,
  DEFAULT_DELIVERY_FINANCIAL_CONFIG,
  mergeDeliveryFinancialConfig,
  matchDhakaDeliveryZone,
  calculateZoneDistanceDeliveryFee,
  calculateSplitOrderFinancials,
  canVendorProcessPrepaidOrder,
  summarizeRiderWalletLedger,
  canRiderAcceptOrders,
  summarizeDhakaZoneRiderCoverage,
  buildDhakaZoneMapOverlays,
  findZoneAtCoordinates,
  rankNearbyRestaurants,
  deleteCustomZoneFromFinancialConfig,
  resolveRiderAssignedZoneOverlay,
  resolveRestaurantDeliveryZone,
  buildRestaurantZoneMapOverlay,
  buildRiderAssignedAreaOverlay,
  sanitizeRiderAssignedAreaInput,
  evaluateDeliveryOnlineConversion,
  canActorDeleteUserAccount,
  sanitizeCouponPatch,
  recalculateAdminOrderTotals,
  buildUpdatedRestaurantRatingSummary,
  formatMapRestaurantOfferBadge,
  doesRestaurantHaveActiveOffer,
  filterRankedRestaurantsByOffer,
  canActorManageRestaurantOffer,
  evaluateRestaurantLocationAvailability,
  summarizeCustomerLocationOffers,
} from './marketplace-logic';
import { DEFAULT_STOREFRONT_CONFIG, mergeStorefrontConfig } from './storefront-config';
import { BANGLADESH_AREAS, BANGLADESH_SEARCH_PLACES, DHAKA_DELIVERY_ZONES } from './i18n';

test('cart unit price and subtotal include discount price, variation delta, and add-ons', () => {
  const item = {
    foodItemId: 1,
    restaurantId: 10,
    name: 'Mutton Kacchi',
    nameBn: 'মাটন কাচ্চি',
    imageUrl: '/img.jpg',
    basePrice: 450,
    discountPrice: 400,
    variationName: 'Full',
    variationDelta: 150,
    addons: [
      { name: 'Borhani', price: 60 },
      { name: 'Jali Kabab', price: 80 },
    ],
    quantity: 2,
  };

  // (400 + 150 + 60 + 80) = 690 per unit; * 2 = 1380
  assert.equal(calculateCartItemUnitPrice(item), 690);
  assert.equal(calculateCartSubtotal([item]), 1380);
});

test('single-restaurant cart constraint blocks mixing different restaurants', () => {
  assert.equal(canAddToSingleRestaurantCart([], 5), true);
  assert.equal(canAddToSingleRestaurantCart([{ restaurantId: 5 }], 5), true);
  assert.equal(canAddToSingleRestaurantCart([{ restaurantId: 5 }], 9), false);
  assert.equal(canAddToSingleRestaurantCart([{ restaurantId: '5' as any }], 5), true);
});

test('coupon evaluation handles percentage cap, minimum order, and free delivery', () => {
  const pctCoupon = {
    code: 'FOODORA50',
    type: 'percentage' as const,
    value: 50,
    minOrder: 300,
    maxDiscount: 150,
    restaurantId: null,
    isActive: true,
    usedCount: 10,
    usageLimit: 100,
  };

  const underMin = evaluateCoupon(pctCoupon, 250, 49, 1);
  assert.equal(underMin.valid, false);
  assert.equal(underMin.discountAmount, 0);

  const validOrder = evaluateCoupon(pctCoupon, 600, 49, 1);
  assert.equal(validOrder.valid, true);
  assert.equal(validOrder.discountAmount, 150); // capped at maxDiscount 150
  assert.equal(validOrder.deliveryFeeAfterCoupon, 49);

  const freeDel = evaluateCoupon(
    { ...pctCoupon, code: 'FREEDEL', type: 'free_delivery', value: 0, minOrder: 200 },
    400,
    59,
    1
  );
  assert.equal(freeDel.valid, true);
  assert.equal(freeDel.deliveryFeeAfterCoupon, 0);
});

test('order financial commission calculation isolates food revenue from delivery and service fees', () => {
  // User prompt example: Food subtotal ৳1,000, 15% commission = ৳150, Restaurant = ৳850, Delivery = ৳60, Service = ৳10, Total = ৳1,070
  const result = calculateOrderFinancials({
    subtotal: 1000,
    discountAmount: 0,
    deliveryFee: 60,
    serviceFee: 10,
    commissionType: 'percentage',
    commissionRate: 15,
    fixedCommission: 0,
  });

  assert.equal(result.netFoodRevenue, 1000);
  assert.equal(result.platformCommission, 150);
  assert.equal(result.restaurantEarnings, 850);
  assert.equal(result.totalPayable, 1070);

  // Fixed commission mode
  const fixedResult = calculateOrderFinancials({
    subtotal: 500,
    discountAmount: 50,
    deliveryFee: 45,
    serviceFee: 10,
    commissionType: 'fixed',
    commissionRate: 15,
    fixedCommission: 60,
  });
  assert.equal(fixedResult.netFoodRevenue, 450);
  assert.equal(fixedResult.platformCommission, 60);
  assert.equal(fixedResult.restaurantEarnings, 390);
  assert.equal(fixedResult.totalPayable, 505);
});

test('order status transition state machine prevents illegal jumps', () => {
  assert.equal(canTransitionOrderStatus('confirmed', 'accepted'), true);
  assert.equal(canTransitionOrderStatus('preparing', 'ready'), true);
  assert.equal(canTransitionOrderStatus('delivered', 'cancelled'), false);
  assert.equal(canTransitionOrderStatus('cancelled', 'preparing'), false);
});

test('haversine distance and delivery fee ETA work for Dhaka coordinates', () => {
  // Gulshan 2 to Banani (~1.5 km)
  const km = haversineDistanceKm(23.7949, 90.4144, 23.7937, 90.4066);
  assert.ok(km > 0.5 && km < 2.5);
  const quote = estimateDeliveryFeeAndEta(km, 49, 'platform');
  assert.equal(quote.fee, 49);
  assert.ok(quote.etaMinutes >= 15);
  assert.equal(formatBdt(1070, 'bn'), '৳১,০৭০');
  assert.equal(formatBdt(1070, 'en'), '৳1,070');
});

test('weather mapping and BDT currency conversion behave deterministically', () => {
  const clear = mapOpenMeteoWeather(0, 0);
  assert.equal(clear.isRaining, false);
  assert.equal(clear.rainBufferMin, 0);

  const rainy = mapOpenMeteoWeather(63, 1.4);
  assert.equal(rainy.isRaining, true);
  assert.equal(rainy.rainBufferMin, 7);

  const storm = mapOpenMeteoWeather(95, 4.0);
  assert.equal(storm.isRaining, true);
  assert.equal(storm.rainBufferMin, 12);

  assert.equal(convertBdtToCurrency(1200, 0.00833), 10);
  assert.equal(convertBdtToCurrency(-10, 0.0083), 0);
});

test('vendor analytics aggregates daily/monthly order trends, revenue, and top-selling items', () => {
  const summary = buildVendorAnalytics(
    [
      {
        id: 1,
        status: 'delivered',
        subtotal: 900,
        discountAmount: 100,
        totalAmount: 859,
        restaurantEarnings: 680,
        createdAt: '2026-10-10T12:00:00Z',
        itemsSnapshotJson: [
          { foodItemId: 101, name: 'Kacchi Biryani', nameBn: 'কাচ্চি বিরিয়ানি', quantity: 2, unitPrice: 450, lineTotal: 900 },
        ],
      },
      {
        id: 2,
        status: 'preparing',
        subtotal: 500,
        discountAmount: 0,
        totalAmount: 559,
        restaurantEarnings: 425,
        createdAt: '2026-11-16T14:00:00Z',
        itemsSnapshotJson: [
          { foodItemId: 101, name: 'Kacchi Biryani', nameBn: 'কাচ্চি বিরিয়ানি', quantity: 1, unitPrice: 450, lineTotal: 450 },
          { foodItemId: 102, name: 'Borhani', nameBn: 'বোরহানি', quantity: 1, unitPrice: 50, lineTotal: 50 },
        ],
      },
      {
        id: 3,
        status: 'cancelled',
        subtotal: 700,
        discountAmount: 0,
        totalAmount: 750,
        restaurantEarnings: 595,
        createdAt: '2026-11-16T15:00:00Z',
        itemsSnapshotJson: [
          { foodItemId: 102, name: 'Borhani', nameBn: 'বোরহানি', quantity: 10, unitPrice: 70, lineTotal: 700 },
        ],
      },
    ],
    [],
    [
      { id: 101, name: 'Kacchi Biryani', nameBn: 'কাচ্চি বিরিয়ানি', category: 'Biryani' },
      { id: 102, name: 'Borhani', nameBn: 'বোরহানি', category: 'Drinks' },
    ]
  );

  assert.equal(summary.totalOrders, 2);
  assert.equal(summary.deliveredOrders, 1);
  assert.equal(summary.grossRevenue, 1300);
  assert.equal(summary.netVendorRevenue, 1105);
  assert.equal(summary.avgOrderValue, 650);
  assert.equal(summary.dailySeries.length, 2);
  assert.equal(summary.monthlySeries.length, 2);
  assert.equal(summary.topSellingItems[0].foodItemId, 101);
  assert.equal(summary.topSellingItems[0].quantitySold, 3);
  assert.equal(summary.topSellingItems[0].category, 'Biryani');
  assert.equal(summary.topSellingItems[1].quantitySold, 1);
});

test('mergeStorefrontConfig preserves defaults and applies partial admin overrides safely', () => {
  const baseline = mergeStorefrontConfig(null);
  assert.deepEqual(baseline, DEFAULT_STOREFRONT_CONFIG);

  const custom = mergeStorefrontConfig({
    announcementBarEnabled: true,
    showHero: false,
    accentColor: '#0F766E',
    heroTitleEn: 'Eid Special Dhaka Delivery',
    brandPrefix: '   ', // blank strings fall back to default safely
  });

  assert.equal(custom.announcementBarEnabled, true);
  assert.equal(custom.showHero, false);
  assert.equal(custom.accentColor, '#0F766E');
  assert.equal(custom.heroTitleEn, 'Eid Special Dhaka Delivery');
  assert.equal(custom.brandPrefix, DEFAULT_STOREFRONT_CONFIG.brandPrefix);
  assert.equal(custom.showDailyDeals, true);

  // Legacy Foodora BD DB rows upgrade cleanly to Foodron BD while custom brand names stay untouched
  const upgradedLegacy = mergeStorefrontConfig({
    brandPrefix: 'foodora',
    brandSuffix: 'bd',
    brandLogoUrl: '/foodora-icon.svg',
    footerCopyright: '© 2026 Foodora BD',
    supportEmail: 'support@foodorabd.com',
  });
  assert.equal(upgradedLegacy.brandPrefix, 'foodron');
  assert.equal(upgradedLegacy.brandLogoUrl, '/src/assets/images/foodron_own_fd_crest_1796800110217.jpg');
  assert.equal(upgradedLegacy.footerCopyright, '© 2026 Foodron BD');
  assert.equal(upgradedLegacy.supportEmail, 'support@foodronbd.com');

  const customBrand = mergeStorefrontConfig({
    brandPrefix: 'dhakaeats',
    brandSuffix: 'bd',
    brandLogoUrl: '/uploads/custom-logo.png',
  });
  assert.equal(customBrand.brandPrefix, 'dhakaeats');
  assert.equal(customBrand.brandLogoUrl, '/uploads/custom-logo.png');
});

test('calculateLiveRiderEta and advanceRiderAlongRoute track rider movement accurately', () => {
  // From Banani (23.7937, 90.4066) toward Gulshan 2 (23.7949, 90.4144)
  const initialEta = calculateLiveRiderEta(23.7937, 90.4066, 23.7949, 90.4144, 'on_the_way', 22);
  assert.ok(initialEta.remainingKm > 0.5 && initialEta.remainingKm < 1.5);
  assert.ok(initialEta.etaMinutes >= 2);
  assert.equal(initialEta.arrived, false);

  const stepped = advanceRiderAlongRoute(23.7937, 90.4066, 23.7949, 90.4144, 0.5);
  const nextEta = calculateLiveRiderEta(stepped.lat, stepped.lng, 23.7949, 90.4144, 'on_the_way', 22);
  assert.ok(nextEta.remainingKm < initialEta.remainingKm);

  const deliveredEta = calculateLiveRiderEta(23.7937, 90.4066, 23.7949, 90.4144, 'delivered');
  assert.equal(deliveredEta.remainingKm, 0);
  assert.equal(deliveredEta.etaMinutes, 0);
  assert.equal(deliveredEta.arrived, true);

  const snapped = advanceRiderAlongRoute(23.79485, 90.41435, 23.7949, 90.4144, 0.35);
  assert.equal(snapped.lat, 23.7949);
  assert.equal(snapped.lng, 90.4144);
});

test('canActorModifyUserAccount enforces super admin governance and protects primary owner', () => {
  // Customer/rider/vendor cannot modify roles
  const nonAdmin = canActorModifyUserAccount({
    actorUid: 'u1',
    actorRole: 'customer',
    targetUid: 'u2',
    targetEmail: 'other@foodora.bd',
    currentRole: 'customer',
    nextRole: 'super_admin',
    nextStatus: 'active',
  });
  assert.equal(nonAdmin.allowed, false);

  // Regular admin cannot grant super_admin or touch existing super_admin
  const regularAdminPromote = canActorModifyUserAccount({
    actorUid: 'a1',
    actorRole: 'admin',
    targetUid: 'u2',
    targetEmail: 'other@foodora.bd',
    currentRole: 'customer',
    nextRole: 'super_admin',
    nextStatus: 'active',
  });
  assert.equal(regularAdminPromote.allowed, false);

  // Primary super admin rakibraqkib@gmail.com cannot be demoted or suspended even by another super_admin
  const demotePrimary = canActorModifyUserAccount({
    actorUid: 'demo-admin-uid',
    actorRole: 'super_admin',
    targetUid: 'owner-uid',
    targetEmail: 'rakibraqkib@gmail.com',
    currentRole: 'super_admin',
    nextRole: 'customer',
    nextStatus: 'active',
  });
  assert.equal(demotePrimary.allowed, false);

  // Secondary super admin raqkibrony@gmail.com is also protected from demotion or suspension
  assert.equal(isProtectedSuperAdminEmail('RAQKIBRONY@gmail.com '), true);
  assert.equal(isProtectedSuperAdminEmail('customer@foodora.bd'), false);
  const demoteAdminPinOwner = canActorModifyUserAccount({
    actorUid: 'demo-admin-uid',
    actorRole: 'super_admin',
    targetUid: 'owner-2-uid',
    targetEmail: 'raqkibrony@gmail.com',
    currentRole: 'super_admin',
    nextRole: 'customer',
    nextStatus: 'suspended',
  });
  assert.equal(demoteAdminPinOwner.allowed, false);

  // Super admin can promote/demote other admin accounts
  const superAdminAssign = canActorModifyUserAccount({
    actorUid: 'owner-uid',
    actorRole: 'super_admin',
    targetUid: 'u2',
    targetEmail: 'ops@foodora.bd',
    currentRole: 'customer',
    nextRole: 'admin',
    nextStatus: 'active',
  });
  assert.equal(superAdminAssign.allowed, true);
});

test('validateBroadcastNotification enforces title/message lengths and allowed target roles', () => {
  const badRole = validateBroadcastNotification({
    targetRole: 'invalid_role',
    title: 'System Notice',
    message: 'Scheduled maintenance complete.',
  });
  assert.equal(badRole.valid, false);

  const shortMsg = validateBroadcastNotification({
    targetRole: 'all',
    title: 'Hi',
    message: 'Ok',
  });
  assert.equal(shortMsg.valid, false);

  const valid = validateBroadcastNotification({
    targetRole: 'rider',
    title: '  Eid Bonus Active  ',
    message: '  Earn extra ৳30 per delivery in Gulshan & Banani tonight.  ',
    type: 'promo',
  });
  assert.equal(valid.valid, true);
  if (valid.valid) {
    assert.equal(valid.targetRole, 'rider');
    assert.equal(valid.title, 'Eid Bonus Active');
    assert.equal(valid.type, 'promo');
  }
});

test('filterStorefrontProducts hides admin-hidden items and prioritizes featured in-stock items', () => {
  const sample = [
    {
      id: 1,
      name: 'Hidden Burger',
      nameBn: 'হিডেন বার্গার',
      category: 'Burger',
      price: 300,
      discountPrice: null,
      inStock: true,
      isAvailable: true,
      isPopular: true,
      isVisibleOnStorefront: false,
      restaurantName: 'Chillox',
      restaurantCuisine: 'Burger',
      deliveryMode: 'platform',
    },
    {
      id: 2,
      name: 'Classic Kacchi',
      nameBn: 'ক্লাসিক কাচ্চি',
      category: 'Biriyani',
      price: 450,
      discountPrice: 390,
      inStock: true,
      isAvailable: true,
      isPopular: true,
      isVisibleOnStorefront: true,
      restaurantName: "Sultan's Dine",
      restaurantCuisine: 'Biriyani',
      deliveryMode: 'platform',
    },
    {
      id: 3,
      name: 'Beef Tehari',
      nameBn: 'বিফ তেহারি',
      category: 'Biriyani',
      price: 250,
      discountPrice: null,
      inStock: true,
      isAvailable: true,
      isPopular: false,
      isVisibleOnStorefront: true,
      restaurantName: 'Tehari Ghar',
      restaurantCuisine: 'Biriyani',
      deliveryMode: 'third_party',
    },
  ];

  assert.equal(isProductVisibleToCustomers(sample[0]), false);
  assert.equal(isProductVisibleToCustomers(sample[1]), true);

  const visibleAll = filterStorefrontProducts(sample);
  assert.equal(visibleAll.length, 2);
  assert.equal(visibleAll[0].id, 2);

  const onlyDiscounts = filterStorefrontProducts(sample, { onlyDiscount: true });
  assert.equal(onlyDiscounts.length, 1);
  assert.equal(onlyDiscounts[0].id, 2);

  const thirdPartyOnly = filterStorefrontProducts(sample, { deliveryFleet: 'third_party' });
  assert.equal(thirdPartyOnly.length, 1);
  assert.equal(thirdPartyOnly[0].id, 3);
});

test('normalizePartnerProductInput validates and applies safe defaults for external partner API', () => {
  const invalidPrice = normalizePartnerProductInput({ name: 'Burger', price: 0 }, '/fallback.jpg');
  assert.equal(invalidPrice.valid, false);

  const badDiscount = normalizePartnerProductInput(
    { name: 'Burger', price: 300, discountPrice: 350 },
    '/fallback.jpg'
  );
  assert.equal(badDiscount.valid, false);

  const ok = normalizePartnerProductInput(
    {
      name: 'Smoky Naga Burger',
      category: 'Burger',
      price: 340,
      discountPrice: 290,
      addons: [{ name: 'Extra Cheese', price: 45 }],
    },
    '/fallback.jpg'
  );
  assert.equal(ok.valid, true);
  if (ok.valid) {
    assert.equal(ok.product.nameBn, 'Smoky Naga Burger');
    assert.equal(ok.product.imageUrl, '/fallback.jpg');
    assert.equal(ok.product.variationsJson[0].name, 'Regular');
    assert.equal(ok.product.addonsJson[0].price, 45);
  }
});

test('payment gateway normalization, secret masking, and public/admin view sanitization', () => {
  assert.equal(normalizeGatewayCode('  Rocket MFS! '), 'rocket_mfs');
  assert.equal(maskSecretValue(''), '');
  assert.equal(maskSecretValue('abc'), '••••');
  assert.equal(maskSecretValue('live_secret_9981'), '••••9981');

  const row = {
    code: 'rocket',
    name: 'DBBL Rocket',
    nameBn: 'রকেট',
    providerType: 'mfs',
    mode: 'live',
    isActive: true,
    apiBaseUrl: 'https://api.rocket.example/v1',
    merchantId: 'MRC-101',
    apiKey: 'key_abcdef1234',
    apiSecret: 'sec_super_secret_9876',
    webhookSecret: 'wh_token_5544',
    instructions: 'Enter PIN in Rocket popup',
    sortOrder: 5,
  };

  const pubView = toPublicPaymentGatewayView(row);
  assert.equal('apiKey' in pubView, false);
  assert.equal('apiSecret' in pubView, false);
  assert.equal('webhookSecret' in pubView, false);
  assert.equal(pubView.isConfigured, true);

  const adminView = toAdminPaymentGatewayView(row, 'https://foodorabd.example/');
  assert.equal(adminView.hasApiKey, true);
  assert.equal(adminView.apiKeyPreview, '••••1234');
  assert.equal(adminView.apiSecretPreview, '••••9876');
  assert.equal(adminView.webhookUrl, 'https://foodorabd.example/api/payments/webhook/rocket');
  assert.equal('apiKey' in adminView, false);
  assert.equal('apiSecret' in adminView, false);
});

test('partitionOwnedVsPartnerRestaurants separates owner stores from partners and prioritizes own stores', () => {
  const list = [
    { id: 1, ownerUid: 'partner-uid-1', name: 'Partner Kitchen' },
    { id: 2, ownerUid: 'owner-uid', name: 'My Own Cafe' },
    { id: 3, ownerUid: 'partner-uid-2', name: 'Partner Pizza' },
  ];
  const partitioned = partitionOwnedVsPartnerRestaurants(list, 'owner-uid');
  assert.equal(partitioned.own.length, 1);
  assert.equal(partitioned.own[0].id, 2);
  assert.equal(partitioned.partners.length, 2);
  assert.equal(partitioned.ordered[0].id, 2);
});

test('buildRobotsTxt and buildSitemapXml emit valid SEO crawl files with escaped slugs', () => {
  const robots = buildRobotsTxt('https://foodora.example/');
  assert.ok(robots.includes('User-agent: *'));
  assert.ok(robots.includes('Disallow: /api/admin/'));
  assert.ok(robots.includes('Sitemap: https://foodora.example/sitemap.xml'));

  const xml = buildSitemapXml('https://foodora.example/', [
    { slug: 'sultans-dine', updatedAt: '2026-11-18T10:00:00Z' },
    { slug: 'sultans-dine', updatedAt: '2026-11-18T10:00:00Z' }, // deduplicated
    { slug: 'my-own-kitchen&grill', updatedAt: '2026-11-19T00:00:00Z' },
  ]);
  assert.ok(xml.includes('<loc>https://foodora.example/</loc>'));
  assert.ok(xml.includes('<loc>https://foodora.example/?restaurant=sultans-dine</loc>'));
  assert.ok(xml.includes('%26'));
  assert.equal(xml.match(/sultans-dine/g)?.length, 1);
});

test('isWithinBangladesh and resolveNearestAreaFromList support nationwide BD cities', () => {
  // Dhaka, Sylhet, Chattogram, Cox's Bazar
  assert.equal(isWithinBangladesh(23.7949, 90.4144), true);
  assert.equal(isWithinBangladesh(24.8949, 91.8687), true);
  assert.equal(isWithinBangladesh(22.3569, 91.7832), true);
  assert.equal(isWithinBangladesh(21.4272, 92.0058), true);

  // Outside Bangladesh bounds (London / Singapore / NaN)
  assert.equal(isWithinBangladesh(51.5074, -0.1278), false);
  assert.equal(isWithinBangladesh(1.3521, 103.8198), false);
  assert.equal(isWithinBangladesh(Number.NaN, 90.4), false);

  const bdCities = [
    { name: 'Gulshan 2', lat: 23.7949, lng: 90.4144 },
    { name: 'Sylhet (Zindabazar)', lat: 24.8949, lng: 91.8687 },
    { name: 'Chattogram (GEC / Agrabad)', lat: 22.3569, lng: 91.7832 },
  ];
  const nearSylhet = resolveNearestAreaFromList(24.901, 91.872, bdCities);
  assert.equal(nearSylhet.area?.name, 'Sylhet (Zindabazar)');
  assert.equal(nearSylhet.label, 'Sylhet (Zindabazar)');

  // Far rural coordinate (>18km away from nearest preset) appends coordinate precision
  const farRural = resolveNearestAreaFromList(24.25, 91.4, bdCities);
  assert.ok(farRural.distanceKm > 18);
  assert.ok(farRural.label.includes('('));
});

test('buildOrderTrackingUrl and doesEmailMatchOrder handle tokens and case-insensitive email lookup', () => {
  assert.equal(
    buildOrderTrackingUrl('https://foodorabd1.vercel.app/', 42, 'tok_abc123'),
    'https://foodorabd1.vercel.app/?order=42&token=tok_abc123'
  );
  assert.equal(
    buildOrderTrackingUrl('https://foodorabd1.vercel.app', 42, null),
    'https://foodorabd1.vercel.app/?order=42'
  );

  assert.equal(doesEmailMatchOrder('Customer@Example.com ', 'customer@example.com'), true);
  assert.equal(doesEmailMatchOrder('a@b.com', 'c@b.com'), false);
  assert.equal(doesEmailMatchOrder('', 'c@b.com'), false);
});

test('buildOrderTrackingEmailPayload formats itemized invoice, tracking URL, escaped customer text, and rider info', () => {
  const payload = buildOrderTrackingEmailPayload({
    origin: 'https://foodorabd1.vercel.app/',
    orderId: 99,
    orderNumber: 'FD-2026-9900',
    trackingToken: 'sec_tok_99',
    customerName: 'Nadia <Rahman>',
    customerEmail: 'nadia@example.com',
    restaurantName: 'Panshi & Sons',
    deliveryArea: 'Sylhet (Zindabazar)',
    deliveryAddress: 'House 12, Road 3, Zindabazar',
    subtotal: 720,
    discountAmount: 50,
    couponCode: 'FOODORA50',
    deliveryFee: 49,
    serviceFee: 10,
    taxAmount: 51,
    totalAmount: 780,
    paymentMethod: 'bkash',
    paymentStatus: 'paid',
    status: 'on_the_way',
    statusNote: 'Rider departed kitchen',
    riderName: 'Kamrul Rider',
    riderPhone: '+8801811223344',
    etaMinutes: 14,
    items: [{ name: 'Beef Shatkora', quantity: 2, unitPrice: 360, lineTotal: 720 }],
  });

  assert.equal(payload.subject, 'Foodron BD · Out for Delivery (FD-2026-9900 / INV-FD-2026-9900)');
  assert.equal(payload.trackingUrl, 'https://foodorabd1.vercel.app/?order=99&token=sec_tok_99');
  assert.ok(payload.html.includes('INV-FD-2026-9900'));
  assert.ok(payload.html.includes('Nadia &lt;Rahman&gt;'));
  assert.ok(payload.html.includes('Panshi &amp; Sons'));
  assert.ok(payload.html.includes('Kamrul Rider'));
  assert.ok(payload.html.includes('+8801811223344'));
  assert.ok(payload.html.includes('~14 mins'));
  assert.ok(payload.html.includes('Beef Shatkora'));
  assert.ok(payload.html.includes('@ ৳360'));
  assert.ok(payload.html.includes('Subtotal:'));
  assert.ok(payload.html.includes('FOODORA50'));
  assert.ok(payload.html.includes('VAT / Tax:'));
  assert.ok(payload.html.includes('ডেলিভারির পথে রয়েছে'));
  assert.ok(payload.html.includes('https://foodorabd1.vercel.app/?order=99&amp;token=sec_tok_99'));
  assert.ok(payload.html.includes('TO: CUSTOMER / USER'));
  assert.ok(payload.html.includes('Dear Nadia &lt;Rahman&gt; (Customer),'));
  assert.ok(payload.text.startsWith('Dear Nadia <Rahman> (Customer),'));
  assert.ok(payload.text.includes('INV-FD-2026-9900'));
  assert.ok(payload.text.includes('Sylhet (Zindabazar)'));
  assert.ok(payload.text.includes('+8801811223344'));
});

test('mergeCustomSelectOptions deduplicates case-insensitively and appends saved custom options', () => {
  assert.equal(normalizeCustomOptionValue('  Rampura   Dhaka  '), 'Rampura Dhaka');

  const merged = mergeCustomSelectOptions(
    [
      { value: 'Gulshan 2', label: 'Gulshan 2 — Dhaka' },
      { value: 'Banani', label: 'Banani — Dhaka' },
    ],
    ['  gulshan 2 ', 'Banasree Block C', 'Rampura   Dhaka', 'Banasree Block C'],
    'Khilgaon Taltola'
  );

  assert.equal(merged.length, 5);
  assert.equal(merged[0].value, 'Gulshan 2');
  assert.equal(merged[1].value, 'Banani');
  assert.equal(merged[2].value, 'Banasree Block C');
  assert.equal(merged[2].label, 'Banasree Block C (Custom)');
  assert.equal(merged[3].value, 'Rampura Dhaka');
  assert.equal(merged[4].value, 'Khilgaon Taltola');
});

test('pickNearestStandbyRider prefers nearest online approved rider and falls back safely', () => {
  const riders = [
    {
      uid: 'r-far-online',
      fullName: 'Far Rider',
      phone: '01711000001',
      vehicleType: 'Motorbike',
      zone: 'Uttara',
      isAvailable: true,
      lat: 23.8759,
      lng: 90.3795,
      locationUpdatedAt: '2026-11-20T09:00:00Z',
    },
    {
      uid: 'r-near-offline',
      fullName: 'Offline Rider',
      phone: '01711000002',
      vehicleType: 'Bicycle',
      zone: 'Gulshan 2',
      isAvailable: false,
      lat: 23.7950,
      lng: 90.4140,
      locationUpdatedAt: '2026-11-20T09:00:00Z',
    },
    {
      uid: 'r-near-online',
      fullName: 'Banani Rider',
      phone: '01711000003',
      vehicleType: 'Motorbike',
      zone: 'Banani',
      isAvailable: true,
      lat: 23.7937,
      lng: 90.4066,
      locationUpdatedAt: '2026-11-20T09:00:00Z',
    },
  ];

  const picked = pickNearestStandbyRider(riders, 23.7949, 90.4144);
  assert.ok(picked);
  assert.equal(picked?.rider.uid, 'r-near-online');
  assert.ok((picked?.distanceKm ?? 99) < 2);
  assert.equal(pickNearestStandbyRider([], 23.7949, 90.4144), null);
});

test('computeOrderEtaSummary provides phase-aware ETA and distance across order lifecycle', () => {
  const awaiting = computeOrderEtaSummary({
    status: 'confirmed',
    estimatedMinutes: 28,
    restaurantLat: 23.7949,
    restaurantLng: 90.4144,
    deliveryLat: 23.7808,
    deliveryLng: 90.4193,
    standbyRiderLat: 23.7937,
    standbyRiderLng: 90.4066,
  });
  assert.equal(awaiting.phase, 'awaiting_dispatch');
  assert.ok(awaiting.etaMinutes >= 6);
  assert.ok(awaiting.remainingKm > 1);

  const headingToRest = computeOrderEtaSummary({
    status: 'rider_assigned',
    estimatedMinutes: 25,
    restaurantLat: 23.7949,
    restaurantLng: 90.4144,
    deliveryLat: 23.7808,
    deliveryLng: 90.4193,
    riderLat: 23.7937,
    riderLng: 90.4066,
  });
  assert.equal(headingToRest.phase, 'heading_to_restaurant');
  assert.ok(headingToRest.etaMinutes > 5);

  const onTheWay = computeOrderEtaSummary({
    status: 'on_the_way',
    estimatedMinutes: 25,
    restaurantLat: 23.7949,
    restaurantLng: 90.4144,
    deliveryLat: 23.7808,
    deliveryLng: 90.4193,
    riderLat: 23.785,
    riderLng: 90.417,
  });
  assert.equal(onTheWay.phase, 'heading_to_customer');
  assert.ok(onTheWay.etaMinutes >= 2 && onTheWay.etaMinutes < 15);

  const delivered = computeOrderEtaSummary({
    status: 'delivered',
    estimatedMinutes: 25,
    deliveryLat: 23.7808,
    deliveryLng: 90.4193,
  });
  assert.equal(delivered.phase, 'delivered');
  assert.equal(delivered.etaMinutes, 0);
});

test('buildRestaurantUnavailableMessage explains closed vs pending restaurant states in EN and BN', () => {
  const closedEn = buildRestaurantUnavailableMessage("Sultan's Dine", 'approved', false, 'en');
  assert.ok(closedEn.includes("Sultan's Dine"));
  assert.ok(closedEn.includes('closed'));

  const closedBn = buildRestaurantUnavailableMessage("Sultan's Dine", 'approved', false, 'bn');
  assert.ok(closedBn.includes('বন্ধ'));

  const pendingEn = buildRestaurantUnavailableMessage('New Cafe', 'pending', true, 'en');
  assert.ok(pendingEn.includes('pending'));
  assert.ok(pendingEn.includes('Admin approval'));
});

test('buildAiHelpSystemInstruction configures Bangla/English language modes and marketplace context', () => {
  const bnPrompt = buildAiHelpSystemInstruction({
    langPreference: 'bn',
    area: 'Sylhet',
    activeOrderNumber: 'FD-BD-1001',
  });
  assert.ok(bnPrompt.includes('Bengali'));
  assert.ok(bnPrompt.includes('বাংলা'));
  assert.ok(bnPrompt.includes('Sylhet'));
  assert.ok(bnPrompt.includes('FD-BD-1001'));

  const autoBnUiPrompt = buildAiHelpSystemInstruction({
    langPreference: 'auto',
    uiLang: 'bn',
    area: 'Mirpur 10',
  });
  assert.ok(autoBnUiPrompt.includes('Bangla'));
  assert.ok(autoBnUiPrompt.includes('Banglish'));
  assert.ok(autoBnUiPrompt.includes('Mirpur 10'));

  const autoEnUiPrompt = buildAiHelpSystemInstruction({ langPreference: 'auto', uiLang: 'en' });
  assert.ok(autoEnUiPrompt.includes('Bangla'));
  assert.ok(autoEnUiPrompt.includes('English'));
});

test('parseOrderSoundPreference and getOrderAlertChimeNotes validate chime profile defaults and harmonics', () => {
  // Default enabled when unset or truthy
  assert.equal(parseOrderSoundPreference(null), true);
  assert.equal(parseOrderSoundPreference(undefined), true);
  assert.equal(parseOrderSoundPreference('true'), true);
  assert.equal(parseOrderSoundPreference('1'), true);

  // Disabled only when explicitly turned off
  assert.equal(parseOrderSoundPreference('false'), false);
  assert.equal(parseOrderSoundPreference('0'), false);
  assert.equal(parseOrderSoundPreference('off'), false);

  const newOrderNotes = getOrderAlertChimeNotes('new_order');
  assert.equal(newOrderNotes.length, 4);
  assert.ok(newOrderNotes[3].freq > newOrderNotes[0].freq);
  assert.ok((newOrderNotes[0].harmonicRatio ?? 0) >= 2);
  assert.ok(newOrderNotes[3].durationSec > newOrderNotes[0].durationSec);

  const statusNotes = getOrderAlertChimeNotes('status_update');
  assert.equal(statusNotes.length, 2);
  assert.ok(statusNotes[1].freq > statusNotes[0].freq);
});

test('isSandboxAuthToken and shouldPersistAuthToken separate sbx. sandbox tokens from real fbd. email tokens', () => {
  assert.equal(isSandboxAuthToken('sbx.eyJ1aWQiOiJkZW1vIn0.sig'), true);
  assert.equal(shouldPersistAuthToken('sbx.eyJ1aWQiOiJkZW1vIn0.sig'), false);
  assert.equal(shouldPersistAuthToken(''), false);
  assert.equal(shouldPersistAuthToken(null), false);

  assert.equal(isSandboxAuthToken('fbd.eyJ1aWQiOiJ1c2VyXzEifQ.sig'), false);
  assert.equal(shouldPersistAuthToken('fbd.eyJ1aWQiOiJ1c2VyXzEifQ.sig'), true);
  assert.equal(isSandboxAuthToken('eyJhbGciOiJIUzI1NiJ9.realuser.sig'), false);
  assert.equal(shouldPersistAuthToken('eyJhbGciOiJIUzI1NiJ9.realuser.sig'), true);
});

test('shouldRestoreTrackedOrderShortcut ignores stale demo/sandbox records and keeps real orders', () => {
  assert.equal(shouldRestoreTrackedOrderShortcut(null), false);
  assert.equal(shouldRestoreTrackedOrderShortcut({ orderId: 12, isSandbox: true }), false);
  assert.equal(
    shouldRestoreTrackedOrderShortcut({ orderId: 99, orderNumber: 'FD-BD-48374' }),
    false
  );
  assert.equal(
    shouldRestoreTrackedOrderShortcut({ orderId: 101, orderNumber: 'FD-BD-10041' }),
    false
  );
  assert.equal(
    shouldRestoreTrackedOrderShortcut({ orderId: 505, orderNumber: 'FD-BD-99210', isSandbox: false }),
    true
  );
});

test('formatResolvedMapAddress strips Plus Codes and municipal noise while building concise street addresses', () => {
  assert.equal(
    formatResolvedMapAddress({
      displayName: 'Q9W8+X2, Road 71, Gulshan 2, Ward 19, Dhaka North City Corporation, Dhaka Metropolitan, Dhaka Division, 1212, Bangladesh',
      areaName: 'Gulshan 2',
      lat: 23.7949,
      lng: 90.4144,
    }),
    'Road 71, Gulshan 2, Bangladesh'
  );
  assert.equal(
    formatResolvedMapAddress({
      displayName: '',
      areaName: 'Dhanmondi 27',
      lat: 23.7511,
      lng: 90.3765,
    }),
    'Dhanmondi 27, Bangladesh'
  );
  assert.equal(
    formatResolvedMapAddress({
      displayName: '',
      areaName: 'Pinned (23.7800, 90.4100)',
      lat: 23.78,
      lng: 90.41,
    }),
    'Pinned (23.7800, 90.4100), Bangladesh'
  );
});

test('isGooglePlusCodeSegment, extractCleanGoogleGeocodeAddress, and matchCanonicalAreaFromHints resolve exact street and Dhaka zone without Plus Codes', () => {
  assert.equal(isGooglePlusCodeSegment('Q9R7+M24'), true);
  assert.equal(isGooglePlusCodeSegment('Q9W8+XR Dhaka'), true);
  assert.equal(isGooglePlusCodeSegment('Road 11'), false);
  assert.equal(isAdministrativeNoiseSegment('Dhaka North City Corporation'), true);
  assert.equal(isAdministrativeNoiseSegment('Ward 19'), true);
  assert.equal(isAdministrativeNoiseSegment('Unnamed Road'), true);

  assert.deepEqual(
    cleanMapAddressSegments('Q9R7+M24, House 14, Road 11, Banani, Ward 19, Dhaka North City Corporation, Dhaka 1213, Bangladesh'),
    ['House 14', 'Road 11', 'Banani', 'Dhaka']
  );

  const parsed = extractCleanGoogleGeocodeAddress(
    [
      {
        formatted_address: 'QVR4+26 Dhaka, Bangladesh',
        types: ['plus_code'],
      },
      {
        formatted_address: 'Road 11, Banani Model Town, Dhaka 1213, Bangladesh',
        types: ['route'],
        address_components: [
          { long_name: 'Road 11', types: ['route'] },
          { long_name: 'Banani', types: ['sublocality_level_1', 'sublocality'] },
          { long_name: 'Dhaka', types: ['locality'] },
        ],
      },
    ],
    23.7937,
    90.4066,
    BANGLADESH_AREAS
  );

  assert.equal(parsed.areaName, 'Banani');
  assert.equal(parsed.displayName, 'Road 11, Banani Model Town, Dhaka, Bangladesh');
  assert.equal(
    matchCanonicalAreaFromHints(['Bashundhara Residential Area', 'Dhaka'], 23.8191, 90.4526, BANGLADESH_AREAS),
    'Bashundhara R/A'
  );
});

test('Dhaka Zone 01-12 structure, grouped select options, and storefront Active Delivery Bar config work deterministically', () => {
  assert.equal(DHAKA_DELIVERY_ZONES.length, 12);
  assert.equal(DHAKA_DELIVERY_ZONES[0].code, 'ZONE 01');
  assert.equal(DHAKA_DELIVERY_ZONES[11].code, 'ZONE 12');

  const merged = mergeCustomSelectOptions(
    [{ value: 'Niketan', label: 'Niketan', group: 'ZONE 01 — GULSHAN' }],
    ['Baridhara DOHS']
  );
  assert.equal(merged[0].group, 'ZONE 01 — GULSHAN');
  assert.equal(merged[1].group, 'Saved Custom');

  const scDefault = mergeStorefrontConfig(null);
  assert.equal(scDefault.showActiveDeliveryBar, true);
  assert.equal(scDefault.featuredActiveOrderId, '');

  const scHidden = mergeStorefrontConfig({
    showActiveDeliveryBar: false,
    featuredActiveOrderId: '',
  });
  assert.equal(scHidden.showActiveDeliveryBar, false);
  assert.equal(scHidden.featuredActiveOrderId, '');
});

test('shouldPlayDedupedOrderChime suppresses duplicate event keys inside cooldown window', () => {
  const cache = new Map<string, number>();
  assert.equal(shouldPlayDedupedOrderChime('order:10:confirmed', cache, 1000, 4000), true);
  assert.equal(shouldPlayDedupedOrderChime('order:10:confirmed', cache, 2500, 4000), false);
  assert.equal(shouldPlayDedupedOrderChime('order:10:preparing', cache, 2500, 4000), true);
  assert.equal(shouldPlayDedupedOrderChime('order:10:confirmed', cache, 5500, 4000), true);
  assert.equal(shouldPlayDedupedOrderChime('', cache, 5500, 4000), true);
});

test('collectMerchantOrderAlertRecipients deduplicates restaurant, owner, and admin emails while filtering sandbox domains', () => {
  const recipients = collectMerchantOrderAlertRecipients({
    restaurantEmail: 'Vendor@Example.com',
    ownerEmail: 'vendor@example.com',
    adminNotifyEmail: 'rakibraqkib@gmail.com',
    fallbackAdminEmails: ['rakibraqkib@gmail.com', 'vendor@foodora.bd'],
  });
  assert.deepEqual(recipients, ['vendor@example.com', 'rakibraqkib@gmail.com']);
});

test('buildMerchantOrderAlertEmailPayload generates bilingual new order & status update alerts', () => {
  const alert = buildMerchantOrderAlertEmailPayload({
    origin: 'https://foodora.bd',
    orderId: 88,
    orderNumber: 'FD-BD-88120',
    trackingToken: 'tok-88',
    eventKind: 'new_order',
    restaurantName: "Sultan's Dine",
    customerName: 'Nusrat Jahan',
    customerPhone: '01711223344',
    deliveryArea: 'Banani',
    deliveryAddress: 'Road 11, Banani, Dhaka',
    totalAmount: 920,
    paymentMethod: 'bkash',
    paymentStatus: 'paid',
    status: 'confirmed',
    items: [{ name: 'Mutton Kacchi', quantity: 2, lineTotal: 860 }],
  });
  assert.ok(alert.subject.includes('FD-BD-88120'));
  assert.ok(alert.subject.includes('920'));
  assert.ok(alert.html.includes('নতুন অর্ডার এসেছে'));
  assert.ok(alert.html.includes('2x'));
  assert.ok(alert.html.includes('Mutton Kacchi'));
  assert.ok(alert.trackingUrl.includes('order=88'));
});

test('detectOrderBatchChanges identifies newly arrived orders and status/payment updates', () => {
  const initial = detectOrderBatchChanges(null, [
    { id: 1, status: 'confirmed', paymentStatus: 'pending' },
    { id: 2, status: 'preparing', paymentStatus: 'paid' },
  ]);
  assert.equal(initial.newOrders.length, 0);
  assert.equal(initial.updatedOrders.length, 0);

  const next = detectOrderBatchChanges(initial.nextMap, [
    { id: 3, status: 'confirmed', paymentStatus: 'pending' },
    { id: 1, status: 'accepted', paymentStatus: 'pending' },
    { id: 2, status: 'preparing', paymentStatus: 'paid' },
  ]);
  assert.deepEqual(
    next.newOrders.map((o) => o.id),
    [3]
  );
  assert.deepEqual(
    next.updatedOrders.map((o) => o.id),
    [1]
  );
});

test('findLocalAddressSuggestions and mergeAddressSuggestions rank prefix matches, support Bangla/zone tokens, and deduplicate coordinates', () => {
  const banMatches = findLocalAddressSuggestions('ban', BANGLADESH_AREAS, 5);
  assert.ok(banMatches.length >= 2);
  // Exact prefix match ("Banani" / "Banani DOHS" / "Banasree") ranks first
  assert.ok(banMatches[0].shortName.toLowerCase().startsWith('ban'));

  // Multi-token & Bangla query matching
  const bnMatches = findLocalAddressSuggestions('বনানী', BANGLADESH_AREAS, 4);
  assert.ok(bnMatches.some((m) => m.shortName === 'Banani'));

  const zoneMatches = findLocalAddressSuggestions('ZONE 01', BANGLADESH_AREAS, 5);
  assert.ok(zoneMatches.length >= 1);
  assert.ok(zoneMatches.every((m) => (m.subtitle || '').includes('ZONE 01')));

  const merged = mergeAddressSuggestions(
    [
      {
        shortName: 'Banani',
        displayName: 'Banani, Dhaka, Bangladesh',
        lat: 23.7937,
        lng: 90.4066,
        source: 'area',
      },
    ],
    [
      {
        shortName: 'Banani',
        displayName: 'Banani, Dhaka North, Bangladesh',
        lat: 23.79371,
        lng: 90.40662,
        source: 'map',
      },
      {
        shortName: 'Road 11, Banani',
        displayName: 'Road 11, Banani, Dhaka, Bangladesh',
        lat: 23.7944,
        lng: 90.4048,
        source: 'map',
      },
    ],
    5
  );

  assert.equal(merged.length, 2);
  assert.equal(merged[0].source, 'area');
  assert.equal(merged[1].shortName, 'Road 11, Banani');
});

test('fuzzy address normalization and BANGLADESH_SEARCH_PLACES find misspelled landmarks like sad musa citycenter', () => {
  assert.equal(normalizeFuzzyAddressText('Sad Musa CityCenter'), 'sad musa city center');
  const expanded = expandAddressSearchQueries('sad musa citycenter');
  assert.ok(expanded.includes('sad musa city center'));
  assert.ok(expanded.includes('saad musa city center'));
  assert.ok(expanded.includes('saad musa'));

  const sadMusaHits = findLocalAddressSuggestions('sad musa citycenter', BANGLADESH_SEARCH_PLACES, 8);
  assert.ok(sadMusaHits.length >= 3);
  assert.equal(sadMusaHits[0].shortName, 'Saad Musa City Center');
  assert.ok(sadMusaHits[0].displayName.includes('Pragati Sarani'));
  assert.ok(sadMusaHits.every((h) => !h.shortName.includes('Barishal')));

  // Partial query "sad musa" should surface multiple Bangladesh options (Dhaka + Chattogram)
  const partialHits = findLocalAddressSuggestions('sad musa', BANGLADESH_SEARCH_PLACES, 8);
  assert.ok(partialHits.length >= 3);

  // Remote ranking filters out unrelated loose trigram hits like "Achairja Mura"
  const filteredRemote = filterAndRankRemoteSuggestions(
    'saad musa city center',
    [
      {
        shortName: 'Achairja Mura',
        displayName: 'Achairja Mura, Cumilla, Bangladesh',
        lat: 23.3845,
        lng: 91.2749,
        source: 'map',
      },
      {
        shortName: 'Saad Musa Fabrics LTD',
        displayName: 'Saad Musa Fabrics LTD, Chittagong, Bangladesh',
        lat: 22.4057,
        lng: 91.8256,
        source: 'map',
      },
      {
        shortName: 'Musa Pharmcy',
        displayName: 'Musa Pharmcy, Faridpur, Bangladesh',
        lat: 23.6045,
        lng: 89.8363,
        source: 'map',
      },
    ],
    10
  );
  assert.equal(filteredRemote.length, 2);
  assert.equal(filteredRemote[0].shortName, 'Saad Musa Fabrics LTD');
});

test('resolveMapPinAppearance renders red user pin with You/userName and black vendor pin with restaurantName', () => {
  const defaultUser = resolveMapPinAppearance({});
  assert.equal(defaultUser.primaryRole, 'user');
  assert.equal(defaultUser.primaryPinColor, '#DC2626');
  assert.equal(defaultUser.primaryBorderColor, '#991B1B');
  assert.equal(defaultUser.primaryLabel, 'You');

  const namedUser = resolveMapPinAppearance({
    pinType: 'user',
    userName: 'Tanjim Rahman',
    markerLabel: 'Banani',
    secondaryLabel: "Sultan's Dine",
  });
  assert.equal(namedUser.primaryLabel, 'Tanjim Rahman');
  assert.equal(namedUser.primaryPinColor, '#DC2626');
  assert.equal(namedUser.secondaryLabel, "Sultan's Dine");
  assert.equal(namedUser.secondaryPinColor, '#111827');

  const areaUser = resolveMapPinAppearance({
    pinType: 'user',
    markerLabel: 'Gulshan 2',
  });
  assert.equal(areaUser.primaryLabel, 'You · Gulshan 2');

  const vendorPin = resolveMapPinAppearance({
    pinType: 'vendor',
    restaurantName: 'Kacchi Bhai',
    markerLabel: 'Banani',
  });
  assert.equal(vendorPin.primaryRole, 'vendor');
  assert.equal(vendorPin.primaryLabel, 'Kacchi Bhai');
  assert.equal(vendorPin.primaryPinColor, '#111827');
  assert.equal(vendorPin.primaryBorderColor, '#000000');
});

test('ORDER_EMAIL_TEMPLATE_PRESETS and getOrderEmailTemplatePreview generate bilingual templates for all stages', () => {
  assert.equal(ORDER_EMAIL_TEMPLATE_PRESETS.length, 6);
  for (const preset of ORDER_EMAIL_TEMPLATE_PRESETS) {
    const preview = getOrderEmailTemplatePreview(preset.status, 'https://foodora.bd', 'buyer@gmail.com');
    assert.ok(preview.subject.includes('FD-BD-84210'));
    assert.ok(preview.html.includes('INV-FD-BD-84210'));
    assert.ok(preview.html.includes(preset.badgeColor));
    assert.ok(preview.trackingUrl.includes('order=99999'));
    assert.ok(preview.text.includes('Foodron BD'));
  }
  assert.equal(ROLE_EMAIL_TEMPLATE_PRESETS.length, 9);
  for (const preset of ROLE_EMAIL_TEMPLATE_PRESETS) {
    const preview = getOrderEmailTemplatePreview(preset.id, 'https://foodora.bd', 'buyer@gmail.com');
    assert.ok(preview.subject.includes('FD-BD-84210'));
    assert.ok(preview.html.includes('Dear '));
  }
  assert.equal(resolveEmailLogRecipientRole('admin_alert_new_order', ''), 'admin');
  assert.equal(resolveEmailLogRecipientRole('restaurant_order_new_order', ''), 'restaurant');
  assert.equal(resolveEmailLogRecipientRole('rider_dispatch', ''), 'rider');
  assert.equal(resolveEmailLogRecipientRole('confirmed', ''), 'customer');

  const riderDispatch = buildRiderOrderAssignmentEmailPayload({
    origin: 'https://foodora.bd',
    orderId: 77,
    orderNumber: 'FD-BD-7700',
    trackingToken: 'tok-77',
    riderName: 'Mehedi Hasan',
    riderPhone: '01799-001122',
    restaurantName: "Sultan's Dine — Gulshan",
    restaurantArea: 'Gulshan 2',
    customerName: 'Sadia Afrin',
    customerPhone: '01811-223344',
    deliveryArea: 'Banani',
    deliveryAddress: 'Road 11, Banani',
    paymentMethod: 'bkash',
    paymentSplitMode: 'online_food_cash_delivery',
    totalAmount: 545,
    cashDueToRider: 45,
    riderEarningAmount: 40,
    etaMinutes: 20,
    items: [{ name: 'Mutton Kacchi', quantity: 1, lineTotal: 500 }],
  });
  assert.ok(riderDispatch.subject.includes('[Rider Dispatch]'));
  assert.ok(riderDispatch.html.includes('TO: DELIVERY RIDER'));
  assert.ok(riderDispatch.html.includes('Dear Rider Mehedi Hasan,'));
  assert.ok(riderDispatch.html.includes('৳45'));
  assert.ok(riderDispatch.text.startsWith('Dear Rider Mehedi Hasan,'));

  const paidEmail = buildOrderTrackingEmailPayload({
    origin: 'https://foodora.bd',
    orderId: 501,
    orderNumber: 'FD-BD-501',
    trackingToken: 'tok-501',
    customerName: 'Nusrat',
    customerEmail: 'nusrat@gmail.com',
    restaurantName: 'Chillox',
    deliveryArea: 'Dhanmondi',
    totalAmount: 450,
    paymentMethod: 'bkash',
    paymentStatus: 'paid',
    status: 'payment_verified',
  });
  assert.ok(paidEmail.subject.includes('Payment Confirmed'));
  assert.ok(paidEmail.html.includes('পেমেন্ট সম্পন্ন'));
});

test('resolveOrderEmailImageUrl and invoice email HTML include ordered product thumbnail images', () => {
  assert.equal(
    resolveOrderEmailImageUrl('/src/assets/images/kacchi.jpg', 'https://foodora.bd/'),
    'https://foodora.bd/src/assets/images/kacchi.jpg'
  );
  assert.equal(
    resolveOrderEmailImageUrl('https://cdn.example.com/burger.png', 'https://foodora.bd'),
    'https://cdn.example.com/burger.png'
  );
  assert.equal(resolveOrderEmailImageUrl('', 'https://foodora.bd'), '');

  const preview = getOrderEmailTemplatePreview(
    'confirmed',
    'https://ais-pre-example.run.app',
    'raqkibrony@gmail.com'
  );
  assert.ok(
    preview.html.includes(
      'https://ais-pre-example.run.app/src/assets/images/food_kacchi_biriyani_1794831373742.jpg'
    )
  );
  assert.ok(
    preview.html.includes(
      'https://ais-pre-example.run.app/src/assets/images/food_tandoori_kabab_1794831377175.jpg'
    )
  );
  assert.ok(preview.html.includes('<img src='));
});

test('extractEmailInlineCidPlan converts local/preview image URLs and data URIs into deduplicated cid attachments while preserving external CDNs', () => {
  const sampleHtml = `
    <div>
      <img src="http://ais-dev-demo.run.app/src/assets/images/food_kacchi_biriyani_1794831373742.jpg" />
      <img src="https://ais-pre-demo.run.app/src/assets/images/food_kacchi_biriyani_1794831373742.jpg" />
      <img src="/uploads/dish-special.png" />
      <img src="https://cdn.example.com/public-burger.jpg" />
      <img src="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=" />
    </div>
  `;
  const plan = extractEmailInlineCidPlan(sampleHtml);
  assert.equal(plan.images.length, 3);
  assert.equal(plan.images[0].cid, 'foodora-img-1');
  assert.equal(plan.images[0].localPath, '/src/assets/images/food_kacchi_biriyani_1794831373742.jpg');
  assert.equal(plan.images[1].cid, 'foodora-img-2');
  assert.equal(plan.images[1].localPath, '/uploads/dish-special.png');
  assert.equal(plan.images[2].cid, 'foodora-img-3');
  assert.equal(plan.images[2].kind, 'data');

  // Same local file via two origins shares cid foodora-img-1
  assert.equal((plan.html.match(/src="cid:foodora-img-1"/g) || []).length, 2);
  assert.ok(plan.html.includes('src="cid:foodora-img-2"'));
  assert.ok(plan.html.includes('src="cid:foodora-img-3"'));
  // External CDN URL stays untouched
  assert.ok(plan.html.includes('src="https://cdn.example.com/public-burger.jpg"'));

  // Merchant alert email now embeds product thumbnails too
  const merchantAlert = buildMerchantOrderAlertEmailPayload({
    origin: 'https://ais-pre-demo.run.app',
    orderId: 91,
    orderNumber: 'FD-BD-9911',
    eventKind: 'new_order',
    restaurantName: "Sultan's Dine",
    customerName: 'Rakib',
    deliveryArea: 'Banani',
    totalAmount: 450,
    paymentMethod: 'cod',
    status: 'confirmed',
    items: [{ name: 'Zdf', quantity: 1, lineTotal: 350 }],
  });
  assert.ok(merchantAlert.html.includes(DEFAULT_ORDER_EMAIL_IMAGE_PATH));
  assert.ok(merchantAlert.html.includes('<img src='));

  const alertCidPlan = extractEmailInlineCidPlan(merchantAlert.html);
  assert.equal(alertCidPlan.images.length, 1);
  assert.ok(alertCidPlan.html.includes('src="cid:foodora-img-1"'));
  assert.equal(classifyEmailImageSrcForCid('https://cdn.example.com/photo.jpg'), null);
});

test('filterOrdersByRestaurantOwnership strictly isolates restaurant owners while allowing admins', () => {
  const sampleOrders = [
    { id: 1, restaurantId: 10 },
    { id: 2, restaurantId: 12 },
    { id: 3, restaurantId: 15 },
    { id: 4, restaurantId: 10 },
  ];

  const ownerFiltered = filterOrdersByRestaurantOwnership(sampleOrders, [10], false);
  assert.deepEqual(
    ownerFiltered.map((o) => o.id),
    [1, 4]
  );

  const multiStoreOwner = filterOrdersByRestaurantOwnership(sampleOrders, [10, 15], false);
  assert.deepEqual(
    multiStoreOwner.map((o) => o.id),
    [1, 3, 4]
  );

  const adminView = filterOrdersByRestaurantOwnership(sampleOrders, [10], true);
  assert.equal(adminView.length, 4);
});

test('AI provider views mask secrets and SSRF validator blocks unsafe external AI base URLs', () => {
  assert.equal(isValidExternalAiBaseUrl('https://api.openai.com/v1'), true);
  assert.equal(isValidExternalAiBaseUrl('https://api.groq.com/openai/v1'), true);
  assert.equal(isValidExternalAiBaseUrl('http://api.openai.com/v1'), false);
  assert.equal(isValidExternalAiBaseUrl('https://localhost:8080/v1'), false);
  assert.equal(isValidExternalAiBaseUrl('https://127.0.0.1/v1'), false);
  assert.equal(isValidExternalAiBaseUrl('https://192.168.1.10/v1'), false);
  assert.equal(isValidExternalAiBaseUrl('https://10.0.0.5/v1'), false);
  assert.equal(isValidExternalAiBaseUrl('https://169.254.169.254/latest'), false);

  const openaiRow = {
    code: 'ChatGPT',
    name: 'ChatGPT (OpenAI)',
    providerType: 'openai',
    model: 'gpt-4o-mini',
    apiBaseUrl: 'https://api.openai.com/v1',
    apiKey: 'sk-proj-supersecret-9876',
    isActive: true,
    isDefault: false,
    sortOrder: 2,
  };

  const pubView = toPublicAiProviderView(openaiRow, true);
  assert.equal(pubView.code, 'chatgpt');
  assert.equal(pubView.isConfigured, true);
  assert.equal('apiKey' in pubView, false);

  const adminView = toAdminAiProviderView(openaiRow, true);
  assert.equal(adminView.hasApiKey, true);
  assert.equal(adminView.apiKeyPreview, '••••9876');
  assert.equal('apiKey' in adminView, false);

  const geminiRow = {
    code: 'gemini',
    name: 'Google Gemini',
    providerType: 'gemini',
    model: 'gemini-4-hydrogen',
    apiBaseUrl: '',
    apiKey: '',
    isActive: true,
    isDefault: true,
    sortOrder: 1,
  };
  const geminiAdmin = toAdminAiProviderView(geminiRow, true);
  assert.equal(geminiAdmin.isConfigured, true);
  assert.equal(geminiAdmin.hasApiKey, true);
  assert.equal(geminiAdmin.apiKeyPreview, 'Server Env Configured');
});

test('validateRiderJobPayload validates restaurant job inputs and supports rider_assigned transitions', () => {
  const badRest = validateRiderJobPayload({ restaurantId: 0, title: 'Rider', zone: 'Banani' });
  assert.equal(badRest.valid, false);

  const shortTitle = validateRiderJobPayload({ restaurantId: 5, title: 'Hi', zone: 'Banani' });
  assert.equal(shortTitle.valid, false);

  const valid = validateRiderJobPayload({
    restaurantId: 5,
    title: '  Evening Delivery Rider  ',
    zone: 'Gulshan 2',
    vacancies: 3,
    description: 'Shift benefits: '.repeat(50),
  });
  assert.equal(valid.valid, true);
  if (valid.valid) {
    assert.equal(valid.data.restaurantId, 5);
    assert.equal(valid.data.title, 'Evening Delivery Rider');
    assert.equal(valid.data.titleBn, 'Evening Delivery Rider');
    assert.equal(valid.data.vacancies, 3);
    assert.ok(valid.data.description.length > 600);
  }

  assert.equal(canTransitionOrderStatus('confirmed', 'rider_assigned'), true);
  assert.equal(canTransitionOrderStatus('preparing', 'rider_assigned'), true);
  assert.equal(canTransitionOrderStatus('rider_assigned', 'delivered'), true);
});

test('normalizeVariationsList & normalizeAddonsList clean duplicates, prices, and defaults', () => {
  assert.deepEqual(normalizeVariationsList([]), [{ name: 'Regular', priceDelta: 0 }]);
  assert.deepEqual(normalizeVariationsList([], false), []);

  const vars = normalizeVariationsList([
    { name: '  Half ', priceDelta: -80.4 },
    { name: 'half', priceDelta: 10 },
    { name: 'Full Platter', priceDelta: 180 },
    { name: '', priceDelta: 50 },
  ]);
  assert.deepEqual(vars, [
    { name: 'Half', priceDelta: -80 },
    { name: 'Full Platter', priceDelta: 180 },
  ]);

  const addons = normalizeAddonsList([
    { name: ' Extra Cheese ', price: 65 },
    { name: 'extra cheese', price: 99 },
    { name: 'Free Sauce', price: -20 },
  ]);
  assert.deepEqual(addons, [
    { name: 'Extra Cheese', price: 65 },
    { name: 'Free Sauce', price: 0 },
  ]);
});

test('validateVendorAddRiderPayload validates phone, email, optional password, and store ownership input', () => {
  const badStore = validateVendorAddRiderPayload({
    restaurantId: 0,
    fullName: 'Arif',
    phone: '01712345678',
    email: 'arif@bd.com',
  });
  assert.equal(badStore.valid, false);

  const badPhone = validateVendorAddRiderPayload({
    restaurantId: 1,
    fullName: 'Arif Hasan',
    phone: '12345',
    email: 'arif@bd.com',
  });
  assert.equal(badPhone.valid, false);

  const shortPass = validateVendorAddRiderPayload({
    restaurantId: 1,
    fullName: 'Arif Hasan',
    phone: '01712345678',
    email: 'arif@bd.com',
    password: '123',
  });
  assert.equal(shortPass.valid, false);

  const badNid = validateVendorAddRiderPayload({
    restaurantId: 1,
    fullName: 'Arif Hasan',
    phone: '01712345678',
    email: 'arif@bd.com',
    vehicleType: 'Motorbike',
    nidNumber: 'abcd1234',
  });
  assert.equal(badNid.valid, false);

  const ok = validateVendorAddRiderPayload({
    restaurantId: 2,
    fullName: '  Arif Hasan ',
    phone: '01712345678',
    email: 'ARIF@restaurant.bd',
    password: 'secret123',
    vehicleType: 'Motorbike',
    zone: 'Banani',
    nidNumber: '1995269123456',
  });
  assert.equal(ok.valid, true);
  if (ok.valid) {
    assert.equal(ok.data.restaurantId, 2);
    assert.equal(ok.data.fullName, 'Arif Hasan');
    assert.equal(ok.data.email, 'arif@restaurant.bd');
    assert.equal(ok.data.phone, '+8801712345678');
    assert.equal(ok.data.password, 'secret123');
    assert.equal(ok.data.nidNumber, '1995269123456');
  }
});

test('DEFAULT_AI_PROVIDERS, Foodora Own AI, and OpenRouter views preserve built-in and env-backed config safely', () => {
  assert.equal(DEFAULT_AI_PROVIDERS[0].code, 'foodora');
  assert.equal(DEFAULT_AI_PROVIDERS[0].isDefault, true);
  assert.equal(DEFAULT_AI_PROVIDERS[1].code, 'openrouter');
  assert.equal(DEFAULT_AI_PROVIDERS[1].model, 'google/gemma-4-31b-it:free');

  const foodoraRow = {
    ...DEFAULT_AI_PROVIDERS[0],
    apiKey: '',
  };
  const foodoraPub = toPublicAiProviderView(foodoraRow, { hasGeminiKey: false, hasOpenRouterKey: false });
  assert.equal(foodoraPub.isConfigured, true);
  const foodoraAdmin = toAdminAiProviderView(foodoraRow, { hasGeminiKey: true });
  assert.equal(foodoraAdmin.hasApiKey, true);
  assert.equal(foodoraAdmin.apiKeyPreview, 'Foodron Own AI + Gemini');

  const openRouterEnvRow = {
    ...DEFAULT_AI_PROVIDERS[1],
    apiKey: '',
  };
  const orPubEnv = toPublicAiProviderView(openRouterEnvRow, { hasOpenRouterKey: true });
  assert.equal(orPubEnv.isConfigured, true);
  const orAdminEnv = toAdminAiProviderView(openRouterEnvRow, { hasOpenRouterKey: true });
  assert.equal(orAdminEnv.hasApiKey, true);
  assert.equal(orAdminEnv.apiKeyPreview, 'Server Env Configured');

  const orDbKeyAdmin = toAdminAiProviderView(
    { ...openRouterEnvRow, apiKey: 'sk-or-v1-secret-1234' },
    { hasOpenRouterKey: false }
  );
  assert.equal(orDbKeyAdmin.hasApiKey, true);
  assert.equal(orDbKeyAdmin.apiKeyPreview, '••••1234');
  assert.equal('apiKey' in orDbKeyAdmin, false);
});

test('buildOpenRouterChatPayload configures Gemma 4 reasoning, google-ai-studio provider lock, and preserves reasoning_details', () => {
  const reasoningToken = [{ type: 'reasoning.text', text: 'Count r letters carefully: 3.' }];
  const payload = buildOpenRouterChatPayload({
    model: 'google/gemma-4-31b-it:free',
    systemInstruction: 'You are Foodora BD AI Help.',
    history: [
      { role: 'user', text: "How many r's are in strawberry?" },
      { role: 'model', text: 'There are 3 r letters.', reasoning_details: reasoningToken },
    ],
    message: 'Are you sure? Think carefully.',
  });

  assert.equal(payload.model, 'google/gemma-4-31b-it:free');
  assert.deepEqual(payload.reasoning, { enabled: true });
  assert.deepEqual(payload.provider, {
    only: ['google-ai-studio'],
    allow_fallbacks: false,
  });

  const msgs = payload.messages as Array<{ role: string; content: string; reasoning_details?: unknown }>;
  assert.equal(msgs.length, 4);
  assert.equal(msgs[0].role, 'system');
  assert.equal(msgs[1].role, 'user');
  assert.equal(msgs[2].role, 'assistant');
  assert.deepEqual(msgs[2].reasoning_details, reasoningToken);
  assert.equal(msgs[3].role, 'user');
  assert.equal(msgs[3].content, 'Are you sure? Think carefully.');
});

test('generateFoodoraOwnAiReply answers English, Bangla, and Banglish Foodora queries with live restaurant context', () => {
  const enTrack = generateFoodoraOwnAiReply({
    message: 'How can I track my rider ETA?',
    langPreference: 'auto',
    uiLang: 'en',
    activeOrderNumber: 'FD-BD-5541',
  });
  assert.ok(enTrack.includes('Track Rider'));
  assert.ok(enTrack.includes('FD-BD-5541'));

  const bnPay = generateFoodoraOwnAiReply({
    message: 'বিকাশ বা ক্যাশ অন ডেলিভারি পেমেন্ট করা যাবে?',
    langPreference: 'auto',
    uiLang: 'en',
  });
  assert.ok(bnPay.includes('bKash'));
  assert.ok(bnPay.includes('FOODORA50'));

  const banglishMenu = generateFoodoraOwnAiReply({
    message: 'Amar khuub khabar khawar ichha, kacchi kothay pabo?',
    langPreference: 'auto',
    uiLang: 'en',
    area: 'Gulshan 2',
    openRestaurants: [{ name: "Sultan's Dine", area: 'Gulshan 2', cuisine: 'Biriyani' }],
  });
  assert.ok(banglishMenu.includes('Gulshan 2'));
  assert.ok(banglishMenu.includes("Sultan's Dine"));
});

test('Rider sheet helpers format short order codes, leg ETAs, and COD vs Paid online cash collection', () => {
  assert.equal(formatRiderShortOrderCode('aa98-2442-1639', 12), '1639');
  assert.equal(formatRiderShortOrderCode('FD-BD-8251', 7), '8251');
  assert.equal(formatRiderShortOrderCode('ORD', 42), '0042');

  const legEta = calculateRiderLegEtaMin(23.7949, 90.4144, 23.7808, 90.4193, 2);
  assert.ok(legEta >= 2 && legEta <= 45);
  assert.equal(calculateRiderLegEtaMin(Number.NaN, 90.4, 23.78, 90.41, 4), 4);

  const onlinePay = resolveRiderCashCollectAmount('bkash', 800);
  assert.equal(onlinePay.isCod, false);
  assert.equal(onlinePay.amountToCollect, 0);
  assert.equal(onlinePay.statusLabelEn, 'Paid online');

  const codDefault = resolveRiderCashCollectAmount('cod', 280.95);
  assert.equal(codDefault.isCod, true);
  assert.equal(codDefault.amountToCollect, 280.95);
  assert.equal(codDefault.statusLabelEn, 'Collect cash');

  const codEdited = resolveRiderCashCollectAmount('cod', 280.95, 250);
  assert.equal(codEdited.isCod, true);
  assert.equal(codEdited.amountToCollect, 250);
});

test('parseUploadedImageDataUrl handles image/jpeg, image/jpg, image/pjpeg, whitespace, and octet-stream JPEG magic bytes', () => {
  // Valid minimal JPEG header bytes (FF D8 FF E0)
  const jpegBase64 = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]).toString('base64');

  const stdJpeg = parseUploadedImageDataUrl(`data:image/jpeg;base64,${jpegBase64}`);
  assert.equal(stdJpeg.valid, true);
  if (stdJpeg.valid) {
    assert.equal(stdJpeg.ext, 'jpg');
    assert.equal(stdJpeg.mimeType, 'image/jpeg');
  }

  const pjpeg = parseUploadedImageDataUrl(`data:image/pjpeg;charset=utf-8;base64, ${jpegBase64.slice(0, 4)}\n${jpegBase64.slice(4)}`);
  assert.equal(pjpeg.valid, true);
  if (pjpeg.valid) {
    assert.equal(pjpeg.ext, 'jpg');
    assert.equal(pjpeg.base64Data, jpegBase64);
  }

  const octetJpg = parseUploadedImageDataUrl(`data:application/octet-stream;base64,${jpegBase64}`, 'photo.JPG');
  assert.equal(octetJpg.valid, true);
  if (octetJpg.valid) {
    assert.equal(octetJpg.ext, 'jpg');
  }

  const bad = parseUploadedImageDataUrl('data:application/pdf;base64,JVBERi0xLjQ=');
  assert.equal(bad.valid, false);
});

test('sanitizeRiderProfileUpdate and calculateRiderProfileStats validate edits and compute completion metrics', async () => {
  const logic = await import('./marketplace-logic');
  const ok = logic.sanitizeRiderProfileUpdate({
    fullName: '  Kamrul Hasan  ',
    phone: ' +880 1711-009988 ',
    vehicleType: 'Motorbike',
    zone: 'Banani',
    nidNumber: '1995269123456',
    isAvailable: false,
    avatarUrl: '/uploads/rider-12.jpg',
  });
  assert.equal(ok.valid, true);
  if (ok.valid) {
    assert.equal(ok.data.fullName, 'Kamrul Hasan');
    assert.equal(ok.data.phone, '+880 1711-009988');
    assert.equal(ok.data.isAvailable, false);
    assert.equal(ok.data.avatarUrl, '/uploads/rider-12.jpg');
  }

  const badPhone = logic.sanitizeRiderProfileUpdate({
    fullName: 'Kamrul',
    phone: '123',
    vehicleType: 'Bicycle',
    zone: 'Mirpur 10',
  });
  assert.equal(badPhone.valid, false);

  const badAvatar = logic.sanitizeRiderProfileUpdate({
    fullName: 'Kamrul',
    phone: '01711223344',
    vehicleType: 'Bicycle',
    zone: 'Mirpur 10',
    avatarUrl: 'javascript:alert(1)',
  });
  assert.equal(badAvatar.valid, false);

  const stats = logic.calculateRiderProfileStats(
    { totalDeliveries: 9, totalEarnings: 720 },
    [
      { status: 'delivered', deliveryFee: 80 },
      { status: 'cancelled', deliveryFee: 60 },
      { status: 'picked_up', deliveryFee: 70 },
    ]
  );
  assert.equal(stats.deliveredCount, 9);
  assert.equal(stats.cancelledCount, 1);
  assert.equal(stats.activeCount, 1);
  assert.equal(stats.completionRatePct, 90);
  assert.equal(stats.avgEarningPerOrder, 80);
});

test('isBicycleVehicleType, canOwnerOpenNewRestaurant, and buildBranchRestaurantNames enforce bicycle license exemption and 1-restaurant + multi-branch rules', async () => {
  const logic = await import('./marketplace-logic');
  assert.equal(logic.isBicycleVehicleType('Bicycle'), true);
  assert.equal(logic.isBicycleVehicleType('bycikel'), true);
  assert.equal(logic.isBicycleVehicleType('সাইকেল'), true);
  assert.equal(logic.isBicycleVehicleType('Motorbike'), false);
  assert.equal(logic.isBicycleVehicleType('Scooter'), false);

  assert.equal(logic.canOwnerOpenNewRestaurant(0, 'customer').allowed, true);
  assert.equal(logic.canOwnerOpenNewRestaurant(0, 'restaurant_owner').allowed, true);
  const blocked = logic.canOwnerOpenNewRestaurant(1, 'restaurant_owner');
  assert.equal(blocked.allowed, false);
  assert.ok(blocked.error?.includes('1 restaurant'));
  assert.equal(logic.canOwnerOpenNewRestaurant(5, 'super_admin').allowed, true);

  const branchNames = logic.buildBranchRestaurantNames(
    "Sultan's Dine — Gulshan",
    'সুলতানস ডাইন — গুলশান',
    'Banani Branch',
    'বনানী শাখা'
  );
  assert.equal(branchNames.name, "Sultan's Dine — Banani Branch");
  assert.equal(branchNames.nameBn, 'সুলতানস ডাইন — বনানী শাখা');
});

test('Expanded AI providers include Pollinations keyless AI, OpenRouter retry payload, and multi-provider env detection', () => {
  assert.ok(DEFAULT_AI_PROVIDERS.length >= 16);
  assert.ok(AI_PROVIDER_PRESETS.length >= 12);

  const pollinationsRow = DEFAULT_AI_PROVIDERS.find((p) => p.code === 'pollinations');
  assert.ok(pollinationsRow);
  const pollPub = toPublicAiProviderView({ ...pollinationsRow!, apiKey: '' }, {});
  assert.equal(pollPub.isConfigured, true);

  const mistralRow = DEFAULT_AI_PROVIDERS.find((p) => p.code === 'mistral');
  assert.ok(mistralRow);
  assert.equal(
    toPublicAiProviderView({ ...mistralRow!, apiKey: '' }, { hasMistralKey: true }).isConfigured,
    true
  );
  assert.equal(
    toPublicAiProviderView({ ...mistralRow!, apiKey: '' }, { hasMistralKey: false }).isConfigured,
    false
  );

  const fallbackPayload = buildOpenRouterChatPayload({
    model: 'google/gemma-4-31b-it:free',
    systemInstruction: 'Be helpful.',
    history: [{ role: 'model', text: 'Hi', reasoning_details: { secret: 1 } }],
    message: 'Test',
    strictProvider: false,
    enableReasoning: false,
  });
  assert.equal('provider' in fallbackPayload, false);
  assert.equal('reasoning' in fallbackPayload, false);

  const nvidiaRow = DEFAULT_AI_PROVIDERS.find((p) => p.code === 'nvidia');
  assert.ok(nvidiaRow);
  assert.equal(nvidiaRow?.apiBaseUrl, 'https://integrate.api.nvidia.com/v1');
  assert.equal(nvidiaRow?.model, 'nvidia/nemotron-3.5-lightning-30b-a3b');
  assert.equal(
    toPublicAiProviderView({ ...nvidiaRow!, apiKey: '' }, { hasNvidiaKey: true }).isConfigured,
    true
  );
  assert.equal(
    toPublicAiProviderView({ ...nvidiaRow!, apiKey: '' }, { hasNvidiaKey: false }).isConfigured,
    false
  );
  const nvidiaPreset = AI_PROVIDER_PRESETS.find((p) => p.code === 'nvidia');
  assert.ok(nvidiaPreset);

  assert.equal(
    resolveNvidiaActiveModel('meta/llama-3.3-70b-instruct'),
    'nvidia/nemotron-3.5-lightning-30b-a3b'
  );
  assert.equal(resolveNvidiaActiveModel('google/gemma-3-12b-it'), 'google/gemma-3-12b-it');
  const candidates = getNvidiaCandidateModels('nvidia/llama-3.1-nemotron-70b-instruct');
  assert.equal(candidates[0], 'nvidia/nemotron-3.5-lightning-30b-a3b');
  assert.ok(candidates.includes('google/gemma-3-12b-it'));

  assert.equal(
    coerceSafeErrorText(
      {
        type: 'about:blank',
        title: 'Gone',
        status: 410,
        detail: "The model 'meta/llama-3.3-70b-instruct' has reached its end of life.",
      },
      'AI API failed (410)'
    ),
    "The model 'meta/llama-3.3-70b-instruct' has reached its end of life."
  );
});

test('buildMessengerUrl, buildWhatsAppSupportUrl, and StorefrontConfig defaults support Messenger & WhatsApp contact channels', () => {
  assert.equal(
    buildMessengerUrl(DEFAULT_STOREFRONT_CONFIG.messengerUrl),
    'https://www.facebook.com/messages/t/mdrakib.roni.1'
  );
  assert.equal(
    buildMessengerUrl(''),
    'https://www.facebook.com/messages/t/mdrakib.roni.1'
  );
  assert.equal(
    buildMessengerUrl('mdrakib.roni.1'),
    'https://www.facebook.com/messages/t/mdrakib.roni.1'
  );

  assert.equal(
    buildWhatsAppSupportUrl('01712345678'),
    'https://wa.me/8801712345678'
  );
  assert.equal(
    buildWhatsAppSupportUrl('+880 1712-345678', 'Hello Foodora'),
    'https://wa.me/8801712345678?text=Hello%20Foodora'
  );

  assert.equal(
    buildXProfileUrl(DEFAULT_STOREFRONT_CONFIG.xUrl),
    'https://x.com/MrRH16400648'
  );
  assert.equal(buildXProfileUrl(''), 'https://x.com/MrRH16400648');
  assert.equal(buildXProfileUrl('@MrRH16400648'), 'https://x.com/MrRH16400648');

  const supportReply = generateFoodoraOwnAiReply({
    message: 'WhatsApp or Messenger support link kothay?',
    langPreference: 'bn',
  });
  assert.ok(supportReply.includes('Messenger'));
  assert.ok(supportReply.includes('WhatsApp'));
});

test('extractAiReplyText, coerceSafeErrorText, sanitizeAiChatHistory, and filterGeminiCandidateModels prevent white-screen crashes', () => {
  assert.equal(extractAiReplyText('  Hello Foodora  '), 'Hello Foodora');
  assert.equal(
    extractAiReplyText([{ type: 'text', text: 'Part 1' }, { content: 'Part 2' }]),
    'Part 1\nPart 2'
  );
  assert.equal(extractAiReplyText({ message: 'Nested message' }), 'Nested message');
  assert.equal(extractAiReplyText(undefined), '');
  assert.equal(extractAiReplyText(null), '');

  assert.equal(coerceSafeErrorText({ error: { message: 'Quota hit' } }), 'Quota hit');
  assert.equal(coerceSafeErrorText(new Error('[object Object]'), 'Fallback'), 'Fallback');
  assert.equal(coerceSafeErrorText('  Bad gateway  '), 'Bad gateway');

  const cleanedHistory = sanitizeAiChatHistory([
    { role: 'user', text: '   ' },
    { role: 'user', text: 'Hi' },
    { role: 'assistant', text: [{ type: 'text', text: 'Hello!' }], reasoningDetails: { step: 1 } },
    { role: 'model', text: null },
  ]);
  assert.equal(cleanedHistory.length, 2);
  assert.deepEqual(cleanedHistory[0], { role: 'user', text: 'Hi' });
  assert.deepEqual(cleanedHistory[1], {
    role: 'model',
    text: 'Hello!',
    reasoning_details: { step: 1 },
  });

  const misconfiguredGeminiModels = filterGeminiCandidateModels('gpt-4o-mini');
  assert.equal(misconfiguredGeminiModels.includes('gpt-4o-mini'), false);
  assert.equal(misconfiguredGeminiModels[0], 'gemini-4-hydrogen');

  const validGeminiModels = filterGeminiCandidateModels('gemini-3.1-flash-lite');
  assert.equal(validGeminiModels[0], 'gemini-3.1-flash-lite');
  assert.equal(validGeminiModels.includes('gemini-4-hydrogen'), true);
});

test('Bangladeshi delivery auto-selection prioritizes Pathao Food & supports Steadfast/RedX/Paperfly and SEO city/cuisine sitemap URLs', () => {
  assert.ok(BANGLADESH_DELIVERY_SERVICES.some((s) => s.code === 'pathao_food'));
  assert.ok(BANGLADESH_DELIVERY_SERVICES.some((s) => s.code === 'steadfast'));
  assert.ok(BANGLADESH_DELIVERY_SERVICES.some((s) => s.code === 'redx'));

  const pathaoDefault = selectAutoBangladeshiDeliveryService({
    restaurantDeliveryMode: 'third_party',
    pathaoEnabled: true,
  });
  assert.equal(pathaoDefault.code, 'pathao_food');
  assert.equal(pathaoDefault.mode, 'third_party');

  const steadfastFallback = selectAutoBangladeshiDeliveryService({
    restaurantDeliveryMode: 'third_party',
    pathaoEnabled: false,
  });
  assert.equal(steadfastFallback.code, 'steadfast');

  const explicitRedx = selectAutoBangladeshiDeliveryService({
    preferredServiceCode: 'redx',
    restaurantDeliveryMode: 'platform',
  });
  assert.equal(explicitRedx.code, 'redx');
  assert.equal(getBangladeshDeliveryServiceMeta('unknown').code, 'pathao_food');

  const seoXml = buildSitemapXml(
    'https://foodorabd.example',
    [{ slug: 'sultans-dine-gulshan' }],
    { areas: ['Gulshan 2', 'Banani'], cuisines: ['Biriyani', 'Burger'] }
  );
  assert.ok(seoXml.includes('?restaurant=sultans-dine-gulshan'));
  assert.ok(seoXml.includes('?area=Gulshan%202'));
  assert.ok(seoXml.includes('?cuisine=Biriyani'));
});

test('computeMapRouteTelemetry calculates live distance km and arrival minutes for rider and route pins', () => {
  // Single pin without rider or secondary point returns null
  assert.equal(
    computeMapRouteTelemetry({ center: { lat: 23.7937, lng: 90.4066 } }),
    null
  );

  // Restaurant -> customer route mode
  const routeOnly = computeMapRouteTelemetry({
    center: { lat: 23.7937, lng: 90.4066 },
    secondaryPoint: { lat: 23.7465, lng: 90.376 },
  });
  assert.ok(routeOnly);
  assert.equal(routeOnly.mode, 'route');
  assert.ok(routeOnly.distanceKm > 4);
  assert.ok(routeOnly.etaMinutes >= 10);

  // Live rider -> active target mode
  const liveRider = computeMapRouteTelemetry({
    center: { lat: 23.7937, lng: 90.4066 },
    riderPoint: { lat: 23.798, lng: 90.412 },
    riderTarget: { lat: 23.7937, lng: 90.4066 },
    status: 'on_the_way',
  });
  assert.ok(liveRider);
  assert.equal(liveRider.mode, 'rider');
  assert.ok(liveRider.distanceKm > 0 && liveRider.distanceKm < 2);
  assert.ok(liveRider.etaMinutes >= 2);

  // Explicit server/order ETA overrides take precedence cleanly
  const overridden = computeMapRouteTelemetry({
    center: { lat: 23.7937, lng: 90.4066 },
    riderPoint: { lat: 23.798, lng: 90.412 },
    liveDistanceKm: 1.45,
    liveEtaMinutes: 11,
  });
  assert.deepEqual(overridden, {
    distanceKm: 1.45,
    etaMinutes: 11,
    mode: 'rider',
  });
});

test('summarizeTrafficCongestion classifies clear, slow, and heavy jam routes with delay minutes and Bengali/English labels', () => {
  const heavy = summarizeTrafficCongestion({
    distanceMeters: 4200,
    durationSeconds: 1320, // 22 min live
    staticDurationSeconds: 780, // 13 min free-flow
    speedLevels: ['NORMAL', 'SLOW', 'TRAFFIC_JAM', 'NORMAL'],
    steps: [
      { instruction: 'Head south on Kemal Ataturk Ave', distanceMeters: 1200, durationSeconds: 300 },
      { instruction: 'Turn left at Gulshan 1 Circle', distanceMeters: 3000, durationSeconds: 1020 },
    ],
    source: 'google_routes',
  });

  assert.equal(heavy.distanceKm, 4.2);
  assert.equal(heavy.etaMinutes, 22);
  assert.equal(heavy.staticMinutes, 13);
  assert.equal(heavy.delayMinutes, 9);
  assert.equal(heavy.trafficSeverity, 'heavy');
  assert.ok(heavy.trafficLabelEn.includes('Heavy Jam'));
  assert.ok(heavy.trafficLabelBn.includes('ভারী জ্যাম'));
  assert.equal(heavy.speedSegments.jamCount, 1);
  assert.equal(heavy.speedSegments.slowCount, 1);
  assert.equal(heavy.speedSegments.normalCount, 2);
  assert.equal(heavy.steps.length, 2);

  const moderate = summarizeTrafficCongestion({
    distanceMeters: 2500,
    durationSeconds: 510,
    staticDurationSeconds: 420,
    speedLevels: ['NORMAL', 'SLOW'],
    source: 'google_routes',
  });
  assert.equal(moderate.trafficSeverity, 'moderate');
  assert.equal(moderate.delayMinutes, 2);
  assert.ok(moderate.trafficLabelBn.includes('মাঝারি যানজট'));

  const clear = summarizeTrafficCongestion({
    distanceMeters: 1800,
    durationSeconds: 300,
    staticDurationSeconds: 300,
    speedLevels: ['NORMAL'],
    source: 'google_routes',
  });
  assert.equal(clear.trafficSeverity, 'clear');
  assert.equal(clear.delayMinutes, 0);
  assert.equal(clear.trafficLabelEn, 'Traffic Clear');
  assert.equal(clear.trafficLabelBn, 'যানজট নেই (ফাঁকা)');

  // OSRM peak hour adjustment when static == duration
  const osrmPeak = summarizeTrafficCongestion({
    distanceMeters: 5000,
    durationSeconds: 900,
    staticDurationSeconds: 900,
    source: 'osrm',
    peakFactorOverride: 1.4,
  });
  assert.equal(osrmPeak.etaMinutes, 21);
  assert.equal(osrmPeak.delayMinutes, 6);
  assert.equal(osrmPeak.trafficSeverity, 'heavy');
});

test('formatDirectionStepDistance, estimateDhakaPeakTrafficFactor, and buildOsrmDirectionInstruction produce clean step outputs', () => {
  assert.equal(formatDirectionStepDistance(450, 'en'), '450 m');
  assert.equal(formatDirectionStepDistance(450, 'bn'), '450 মি');
  assert.equal(formatDirectionStepDistance(1500, 'en'), '1.5 km');
  assert.equal(formatDirectionStepDistance(1500, 'bn'), '1.5 কিমি');

  assert.equal(estimateDhakaPeakTrafficFactor(9), 1.38);
  assert.equal(estimateDhakaPeakTrafficFactor(19), 1.38);
  assert.equal(estimateDhakaPeakTrafficFactor(14), 1.2);
  assert.equal(estimateDhakaPeakTrafficFactor(2), 1.06);

  assert.equal(
    buildOsrmDirectionInstruction({ type: 'depart', modifier: 'right', roadName: 'Road 11' }),
    'Head right on Road 11'
  );
  assert.equal(
    buildOsrmDirectionInstruction({ type: 'turn', modifier: 'left', roadName: 'Kemal Ataturk Ave' }),
    'Turn left onto Kemal Ataturk Ave'
  );
  assert.equal(
    buildOsrmDirectionInstruction({ type: 'arrive' }),
    'Arrive at destination'
  );
});

test('normalizeDeliveryVehicleMode and vehicle-calibrated traffic routing match Bicycle, Motorbike, Auto/CNG, and Car', () => {
  assert.equal(normalizeDeliveryVehicleMode('Bicycle'), 'bicycle');
  assert.equal(normalizeDeliveryVehicleMode('সাইকেল রাইডার'), 'bicycle');
  assert.equal(normalizeDeliveryVehicleMode('Motorbike'), 'motorbike');
  assert.equal(normalizeDeliveryVehicleMode('CNG Auto Rickshaw'), 'auto');
  assert.equal(normalizeDeliveryVehicleMode('অটো / সিএনজি'), 'auto');
  assert.equal(normalizeDeliveryVehicleMode('Sedan Car'), 'car');
  assert.equal(normalizeDeliveryVehicleMode('Walking Courier'), 'walking');
  assert.equal(normalizeDeliveryVehicleMode(undefined), 'motorbike');

  assert.equal(getDeliveryVehicleMeta('bicycle').googleTravelMode, 'BICYCLING');
  assert.equal(getDeliveryVehicleMeta('bicycle').labelBn, 'সাইকেল');
  assert.equal(getDeliveryVehicleMeta('auto').labelBn, 'অটো / সিএনজি');
  assert.equal(getDeliveryVehicleMeta('car').labelBn, 'গাড়ি');

  // Same 5km route under Dhaka jam: bicycle stays at ~14.5km/h (~21-24m), motorbike filters jam faster than car
  const bikeRoute = summarizeTrafficCongestion({
    distanceMeters: 5000,
    durationSeconds: 1200, // 20m car jam
    staticDurationSeconds: 600, // 10m car free-flow (highway)
    speedLevels: ['NORMAL', 'TRAFFIC_JAM'],
    source: 'google_routes',
    vehicleMode: 'bicycle',
    routeMatchesVehicle: false, // driving fallback path used for street jam visualization
  });
  const motoRoute = summarizeTrafficCongestion({
    distanceMeters: 5000,
    durationSeconds: 1200,
    staticDurationSeconds: 600,
    speedLevels: ['NORMAL', 'TRAFFIC_JAM'],
    source: 'google_routes',
    vehicleMode: 'motorbike',
  });
  const carRoute = summarizeTrafficCongestion({
    distanceMeters: 5000,
    durationSeconds: 1200,
    staticDurationSeconds: 600,
    speedLevels: ['NORMAL', 'TRAFFIC_JAM'],
    source: 'google_routes',
    vehicleMode: 'car',
  });
  const autoRoute = summarizeTrafficCongestion({
    distanceMeters: 5000,
    durationSeconds: 1200,
    staticDurationSeconds: 600,
    speedLevels: ['NORMAL', 'TRAFFIC_JAM'],
    source: 'google_routes',
    vehicleMode: 'auto',
  });

  assert.equal(bikeRoute.vehicleMode, 'bicycle');
  assert.ok(bikeRoute.etaMinutes >= 20); // Never unrealistically fast 10m highway car ETA
  assert.ok(motoRoute.etaMinutes < carRoute.etaMinutes); // Two-wheeler filters Dhaka jam faster than Car
  assert.ok(autoRoute.etaMinutes >= carRoute.etaMinutes); // Auto/CNG slower than open Car
});

test('formatDurationEstimate converts 60+ minutes into clean hours+minutes in English and Bengali', () => {
  assert.equal(formatDurationEstimate(0, 'en'), '0 mins');
  assert.equal(formatDurationEstimate(0, 'en', 'compact'), '0 min');
  assert.equal(formatDurationEstimate(0, 'bn'), '০ মিনিট');
  assert.equal(formatDurationEstimate(1, 'en'), '1 min');
  assert.equal(formatDurationEstimate(28, 'en'), '28 mins');
  assert.equal(formatDurationEstimate(28, 'en', 'compact'), '28 min');
  assert.equal(formatDurationEstimate(28, 'bn'), '২৮ মিনিট');
  assert.equal(formatDurationEstimate(60, 'en'), '1 hr');
  assert.equal(formatDurationEstimate(60, 'bn'), '১ ঘণ্টা');
  assert.equal(formatDurationEstimate(417, 'en'), '6 hr 57 min');
  assert.equal(formatDurationEstimate(417, 'bn'), '৬ ঘণ্টা ৫৭ মিনিট');
  assert.equal(formatDurationEstimate(125, 'en'), '2 hr 5 min');
  assert.equal(formatDurationEstimate(125, 'bn'), '২ ঘণ্টা ৫ মিনিট');
  assert.equal(formatDurationEstimate(1440, 'en'), '1d');
  assert.equal(formatDurationEstimate(1440, 'bn'), '১ দিন');
  assert.equal(formatDurationEstimate(1500, 'en'), '1d 1 hr');
  assert.equal(formatDurationEstimate(1500, 'bn'), '১ দিন ১ ঘণ্টা');
  assert.equal(formatDurationEstimate(1525, 'en', 'default'), '1d 1 hr 25 min');
  assert.equal(formatDurationEstimate(1525, 'en', 'compact'), '1d 1 hr');
});

test('summarizeTrafficCongestion and email payload format multi-hour ETAs and delays using hours+minutes', () => {
  const interCityJam = summarizeTrafficCongestion({
    distanceMeters: 245000,
    durationSeconds: 417 * 60,
    staticDurationSeconds: 322 * 60,
    speedLevels: [],
    source: 'google_routes',
    vehicleMode: 'car',
  });
  assert.equal(interCityJam.delayMinutes, 95);
  assert.ok(interCityJam.trafficLabelEn.includes('1 hr 35 min delay'));
  assert.ok(interCityJam.trafficLabelBn.includes('১ ঘণ্টা ৩৫ মিনিট দেরি'));

  const emailPayload = buildOrderTrackingEmailPayload({
    origin: 'https://foodorabd.com',
    orderId: 501,
    orderNumber: 'FD-501',
    trackingToken: 'tok-501',
    status: 'on_the_way',
    customerName: 'Nadia Islam',
    customerEmail: 'nadia@example.com',
    restaurantName: 'Sultan Dine',
    deliveryArea: 'Chattogram',
    totalAmount: 950,
    paymentMethod: 'cod',
    etaMinutes: 417,
  });
  assert.ok(emailPayload.html.includes('~6 hr 57 min'));
  assert.ok(emailPayload.text.includes('~6 hr 57 min'));

  const bikeTelemetry = computeMapRouteTelemetry({
    center: { lat: 23.7336, lng: 90.3847 },
    secondaryPoint: { lat: 23.7949, lng: 90.4144 },
    vehicleMode: 'bicycle',
  });
  const motoTelemetry = computeMapRouteTelemetry({
    center: { lat: 23.7336, lng: 90.3847 },
    secondaryPoint: { lat: 23.7949, lng: 90.4144 },
    vehicleMode: 'motorbike',
  });
  assert.ok(bikeTelemetry && motoTelemetry);
  assert.ok(bikeTelemetry.etaMinutes > motoTelemetry.etaMinutes);
});

test('calculateSplitOrderFinancials splits food payment online and delivery charge cash to rider (500 + 60 -> 45/15)', () => {
  const split = calculateSplitOrderFinancials({
    subtotal: 500,
    discountAmount: 0,
    deliveryFee: 60,
    serviceFee: 0,
    taxAmount: 0,
    commissionType: 'percentage',
    commissionRate: 15,
    fixedCommission: 0,
    paymentMethod: 'bkash',
    riderEarningRule: { mode: 'percentage', value: 75 },
  });

  assert.equal(split.paymentSplitMode, 'online_food_cash_delivery');
  assert.equal(split.onlineFoodPayable, 500);
  assert.equal(split.cashDueToRider, 60);
  assert.equal(split.customerTotalCost, 560);
  assert.equal(split.riderEarningAmount, 45);
  assert.equal(split.foodoraDeliveryCommission, 15);
  assert.equal(split.platformCommission, 75);
  assert.equal(split.restaurantEarnings, 425);

  // Free delivery coupon leaves 0 cash due to rider & 0 rider/commission split
  const freeDel = calculateSplitOrderFinancials({
    subtotal: 500,
    discountAmount: 0,
    deliveryFee: 0,
    serviceFee: 10,
    taxAmount: 0,
    commissionType: 'percentage',
    commissionRate: 15,
    fixedCommission: 0,
    paymentMethod: 'nagad',
    riderEarningRule: { mode: 'fixed', value: 45 },
  });
  assert.equal(freeDel.onlineFoodPayable, 510);
  assert.equal(freeDel.cashDueToRider, 0);
  assert.equal(freeDel.riderEarningAmount, 0);
  assert.equal(freeDel.foodoraDeliveryCommission, 0);

  // resolveRiderCashCollectAmount collects ONLY delivery charge for split orders
  const riderCollect = resolveRiderCashCollectAmount('bkash', 560, null, {
    paymentSplitMode: 'online_food_cash_delivery',
    cashDueToRider: 60,
  });
  assert.equal(riderCollect.isCod, true);
  assert.equal(riderCollect.isDeliveryCashOnly, true);
  assert.equal(riderCollect.amountToCollect, 60);

  // Normal Total Pay (full_online) charges Food + Delivery together online and ৳0 cash to rider
  const fullOnline = calculateSplitOrderFinancials({
    subtotal: 500,
    discountAmount: 0,
    deliveryFee: 60,
    serviceFee: 0,
    taxAmount: 0,
    commissionType: 'percentage',
    commissionRate: 15,
    fixedCommission: 0,
    paymentMethod: 'bkash',
    paymentSplitMode: 'full_online',
    riderEarningRule: { mode: 'percentage', value: 75 },
  });
  assert.equal(fullOnline.paymentSplitMode, 'full_online');
  assert.equal(fullOnline.onlineFoodPayable, 560);
  assert.equal(fullOnline.cashDueToRider, 0);
  assert.equal(fullOnline.customerTotalCost, 560);
  assert.equal(fullOnline.riderEarningAmount, 45);

  const riderFullOnline = resolveRiderCashCollectAmount('bkash', 560, null, {
    paymentSplitMode: 'full_online',
    cashDueToRider: 0,
  });
  assert.equal(riderFullOnline.isCod, false);
  assert.equal(riderFullOnline.amountToCollect, 0);
});

test('calculateZoneDistanceDeliveryFee applies Admin Dhaka zone rates and distance pricing rules', () => {
  const cfg = mergeDeliveryFinancialConfig({
    zoneFees: { 'ZONE 01': 55, 'ZONE 05': 75 },
    distancePricing: { enabled: true, baseDistanceKm: 3, baseFee: 60, perKmFee: 12, minFee: 40, maxFee: 180 },
  });
  const gulshanShort = calculateZoneDistanceDeliveryFee({
    area: 'Gulshan 2',
    distanceKm: 2.1,
    config: cfg,
  });
  assert.equal(gulshanShort.zoneCode, 'ZONE 01');
  assert.equal(gulshanShort.deliveryFee, 55);

  const uttaraFar = calculateZoneDistanceDeliveryFee({
    area: 'Uttara Sector 7',
    distanceKm: 6,
    config: cfg,
  });
  assert.equal(uttaraFar.zoneCode, 'ZONE 05');
  assert.equal(uttaraFar.deliveryFee, 75 + 3 * 12);
});

test('canVendorProcessPrepaidOrder locks restaurant processing until online food payment is paid', () => {
  const pendingBkash = canVendorProcessPrepaidOrder({
    paymentMethod: 'bkash',
    paymentStatus: 'pending',
    nextStatus: 'accepted',
  });
  assert.equal(pendingBkash.allowed, false);

  const cancelPending = canVendorProcessPrepaidOrder({
    paymentMethod: 'bkash',
    paymentStatus: 'pending',
    nextStatus: 'cancelled',
  });
  assert.equal(cancelPending.allowed, true);

  const paidBkash = canVendorProcessPrepaidOrder({
    paymentMethod: 'bkash',
    paymentStatus: 'paid',
    nextStatus: 'accepted',
  });
  assert.equal(paidBkash.allowed, true);
});

test('summarizeRiderWalletLedger, canRiderAcceptOrders, and summarizeDhakaZoneRiderCoverage enforce approvals and 12-zone matrix', () => {
  const summary = summarizeRiderWalletLedger([
    {
      entryType: 'delivery_earning',
      cashCollected: 60,
      riderEarningDelta: 45,
      commissionOwedDelta: 0,
      commissionSettledDelta: 0,
    },
    {
      entryType: 'commission_owed',
      cashCollected: 0,
      riderEarningDelta: 0,
      commissionOwedDelta: 15,
      commissionSettledDelta: 0,
    },
    {
      entryType: 'commission_settled',
      cashCollected: 0,
      riderEarningDelta: 0,
      commissionOwedDelta: 0,
      commissionSettledDelta: 10,
    },
  ]);
  assert.equal(summary.totalCashCollected, 60);
  assert.equal(summary.totalRiderEarnings, 45);
  assert.equal(summary.totalCommissionOwed, 15);
  assert.equal(summary.totalCommissionSettled, 10);
  assert.equal(summary.outstandingCommission, 5);
  assert.equal(summary.deliveredCountFromLedger, 1);

  assert.equal(
    canRiderAcceptOrders({ riderStatus: 'pending', outstandingCommission: 0 }).allowed,
    false
  );
  assert.equal(
    canRiderAcceptOrders({
      riderStatus: 'approved',
      outstandingCommission: 600,
      settlementRules: {
        ...DEFAULT_DELIVERY_FINANCIAL_CONFIG.settlementRules,
        maxOutstandingLimit: 500,
        autoBlockDispatchAboveLimit: true,
      },
    }).allowed,
    false
  );
  assert.equal(
    canRiderAcceptOrders({
      riderStatus: 'approved',
      outstandingCommission: 15,
      settlementRules: DEFAULT_DELIVERY_FINANCIAL_CONFIG.settlementRules,
    }).allowed,
    true
  );

  const coverage = summarizeDhakaZoneRiderCoverage([
    { zone: 'ZONE 01 — GULSHAN', status: 'approved', isAvailable: true },
    { zone: 'Mirpur 10', status: 'pending', isAvailable: false },
    { zone: 'Dhanmondi 27', status: 'approved', isAvailable: false },
  ]);
  assert.equal(coverage.length, 12);
  const z1 = coverage.find((z) => z.zoneCode === 'ZONE 01');
  const z3 = coverage.find((z) => z.zoneCode === 'ZONE 03');
  const z4 = coverage.find((z) => z.zoneCode === 'ZONE 04');
  assert.equal(z1?.onlineCount, 1);
  assert.equal(z1?.hasActiveCoverage, true);
  assert.equal(z3?.approvedCount, 1);
  assert.equal(z3?.onlineCount, 0);
  assert.equal(z4?.pendingCount, 1);
  assert.equal(z4?.hasActiveCoverage, false);

  const emailSplit = buildOrderTrackingEmailPayload({
    origin: 'https://foodorabd.com',
    orderId: 777,
    orderNumber: 'FD-777',
    status: 'confirmed',
    customerName: 'Amina',
    customerEmail: 'amina@example.com',
    restaurantName: 'Kacchi Bhai',
    deliveryArea: 'Gulshan 2',
    subtotal: 500,
    deliveryFee: 60,
    serviceFee: 0,
    totalAmount: 560,
    paymentMethod: 'bkash',
    paymentStatus: 'paid',
    paymentSplitMode: 'online_food_cash_delivery',
    onlineFoodPaidAmount: 500,
    cashDueToRider: 60,
    items: [{ name: 'Chicken Biryani', quantity: 1, lineTotal: 500 }],
  });
  assert.ok(emailSplit.html.includes('Online Food Payment'));
  assert.ok(emailSplit.html.includes('Pay Cash to Rider (Delivery Charge)'));
  assert.ok(emailSplit.text.includes('Cash to Rider (Delivery Charge): BDT 60'));

  const emailFull = buildOrderTrackingEmailPayload({
    origin: 'https://foodorabd.example',
    orderId: 902,
    orderNumber: 'FD-BD-99002',
    trackingToken: 'tok992',
    customerName: 'Nadia',
    customerEmail: 'nadia@example.com',
    restaurantName: 'Kacchi Bhai',
    deliveryArea: 'Gulshan 2',
    deliveryAddress: 'Road 44, Gulshan 2',
    subtotal: 500,
    deliveryFee: 60,
    serviceFee: 0,
    totalAmount: 560,
    paymentMethod: 'bkash',
    paymentStatus: 'paid',
    status: 'confirmed',
    paymentSplitMode: 'full_online',
    onlineFoodPaidAmount: 560,
    cashDueToRider: 0,
    items: [{ name: 'Chicken Biryani', quantity: 1, lineTotal: 500 }],
  });
  assert.ok(emailFull.html.includes('Full Total Online'));
  assert.ok(emailFull.html.includes('Cash to Rider on Delivery:</span> <strong style="float:right;">৳0'));
});

test('Dhaka Rider Zone map overlays support Admin map edits, custom zones, coordinate lookup, and nearby restaurant ranking', () => {
  const editedCfg = mergeDeliveryFinancialConfig({
    zoneFees: { 'ZONE 01': 75, 'ZONE 13': 90 },
    zoneMapAreas: {
      'ZONE 01': {
        code: 'ZONE 01',
        name: 'GULSHAN VIP',
        nameBn: 'গুলশান ভিআইপি',
        lat: 23.792,
        lng: 90.417,
        radiusMeters: 3100,
        isEnabled: true,
      },
      'ZONE 13': {
        code: 'ZONE 13',
        name: 'BARIDHARA DOHS',
        nameBn: 'বারিধারা ডিওএইচএস',
        lat: 23.812,
        lng: 90.413,
        radiusMeters: 1800,
        isEnabled: true,
        isCustom: true,
      },
      'ZONE 12': {
        code: 'ZONE 12',
        name: 'KHILGAON',
        nameBn: 'খিলগাঁও',
        lat: 23.7506,
        lng: 90.4242,
        radiusMeters: 2050,
        isEnabled: false,
      },
    },
  });

  const cov = summarizeDhakaZoneRiderCoverage(
    [
      { zone: 'ZONE 01 — GULSHAN VIP', status: 'approved', isAvailable: true },
      { zone: 'ZONE 13 — BARIDHARA DOHS', status: 'approved', isAvailable: true },
    ],
    editedCfg
  );
  assert.equal(cov.length, 13);
  const z13Cov = cov.find((z) => z.zoneCode === 'ZONE 13');
  assert.equal(z13Cov?.onlineCount, 1);
  assert.equal(z13Cov?.deliveryFee, 90);

  const visibleOverlays = buildDhakaZoneMapOverlays(cov, editedCfg);
  assert.equal(visibleOverlays.length, 12); // ZONE 12 disabled, ZONE 13 custom added
  assert.equal(visibleOverlays.some((z) => z.zoneCode === 'ZONE 12'), false);
  const z1Overlay = visibleOverlays.find((z) => z.zoneCode === 'ZONE 01');
  assert.equal(z1Overlay?.zoneName, 'GULSHAN VIP');
  assert.equal(z1Overlay?.radiusMeters, 3100);
  assert.equal(z1Overlay?.deliveryFee, 75);

  const allAdminOverlays = buildDhakaZoneMapOverlays(cov, editedCfg, { includeDisabled: true });
  assert.equal(allAdminOverlays.length, 13);

  const foundZone = findZoneAtCoordinates(23.7925, 90.4171, visibleOverlays);
  assert.equal(foundZone?.zoneCode, 'ZONE 01');

  const outsideZone = findZoneAtCoordinates(22.3569, 91.7832, visibleOverlays);
  assert.equal(outsideZone, null);

  const sampleRestaurants = [
    {
      id: 1,
      name: "Sultan's Dine Gulshan",
      nameBn: 'সুলতানস ডাইন গুলশান',
      slug: 'sultans-dine-gulshan',
      cuisine: 'Biriyani',
      area: 'Gulshan 2',
      lat: 23.7949,
      lng: 90.4144,
      deliveryTimeMin: 25,
      deliveryFee: 60,
      minOrder: 150,
      rating: '4.8',
      reviewCount: 220,
      discountPct: 10,
      isOpen: true,
      deliveryMode: 'platform',
    },
    {
      id: 2,
      name: 'Kacchi Bhai Dhanmondi',
      nameBn: 'কাচ্চি ভাই ধানমন্ডি',
      slug: 'kacchi-bhai-dhanmondi',
      cuisine: 'Biriyani',
      area: 'Dhanmondi 27',
      lat: 23.7518,
      lng: 90.3712,
      deliveryTimeMin: 30,
      deliveryFee: 60,
      minOrder: 150,
      rating: '4.7',
      reviewCount: 180,
      discountPct: 0,
      isOpen: true,
      deliveryMode: 'platform',
    },
    {
      id: 3,
      name: 'Closed Cafe Gulshan',
      nameBn: 'বন্ধ ক্যাফে',
      slug: 'closed-cafe',
      cuisine: 'Cafe',
      area: 'Gulshan 2',
      lat: 23.793,
      lng: 90.416,
      deliveryTimeMin: 20,
      deliveryFee: 50,
      minOrder: 100,
      rating: '4.9',
      reviewCount: 50,
      discountPct: 0,
      isOpen: false,
      deliveryMode: 'platform',
    },
  ];

  // From Gulshan center, open Gulshan restaurant ranks first inside 5 km, Dhanmondi is outside 5 km
  const rankedGulshan = rankNearbyRestaurants(sampleRestaurants, 23.7925, 90.4171, {
    radiusKm: 5,
    zoneOverlays: visibleOverlays,
    deliveryFinancialConfig: editedCfg,
  });
  assert.equal(rankedGulshan.activeUserZone?.zoneCode, 'ZONE 01');
  assert.equal(rankedGulshan.items.length, 2); // Gulshan open + Gulshan closed (sorted open first)
  assert.equal(rankedGulshan.items[0].restaurant.id, 1);
  assert.equal(rankedGulshan.items[0].hasActiveRiderZone, true);
  assert.equal(rankedGulshan.items[1].restaurant.id, 3);
  assert.equal(rankedGulshan.nearestOutsideRadius.length, 1);
  assert.equal(rankedGulshan.nearestOutsideRadius[0].restaurant.id, 2);

  // Moving user pin to Dhanmondi puts Kacchi Bhai Dhanmondi first
  const rankedDhanmondi = rankNearbyRestaurants(sampleRestaurants, 23.751, 90.372, {
    radiusKm: 5,
    zoneOverlays: visibleOverlays,
    deliveryFinancialConfig: editedCfg,
  });
  assert.equal(rankedDhanmondi.items[0].restaurant.id, 2);
});

test('Restaurant owner custom zone overrides, rider assigned zone lookup, and custom zone deletion work across roles', () => {
  const cfg = mergeDeliveryFinancialConfig({
    zoneFees: { 'ZONE 01': 65, 'ZONE 13': 85 },
    zoneMapAreas: {
      'ZONE 13': {
        code: 'ZONE 13',
        name: 'BARIDHARA SPECIAL',
        nameBn: 'বারিধারা স্পেশাল',
        lat: 23.811,
        lng: 90.414,
        radiusMeters: 2000,
        isEnabled: true,
        isCustom: true,
      },
    },
    restaurantZoneOverrides: {
      '10': {
        restaurantId: 10,
        zoneName: 'Dhanmondi Express Zone',
        zoneNameBn: 'ধানমন্ডি এক্সপ্রেস জোন',
        lat: 23.7465,
        lng: 90.3742,
        radiusMeters: 3000,
        deliveryFee: 45,
        isEnabled: true,
      },
    },
  });

  // 1. Admin custom zone deletion removes ZONE 13 but protects preset ZONE 01
  const afterDeleteCustom = deleteCustomZoneFromFinancialConfig(cfg, 'ZONE 13');
  assert.equal(Boolean(afterDeleteCustom.zoneMapAreas?.['ZONE 13']), false);
  const afterTryDeletePreset = deleteCustomZoneFromFinancialConfig(cfg, 'ZONE 01');
  assert.equal(afterTryDeletePreset.zoneFees['ZONE 01'], 65);

  // 2. Rider sees their exact assigned zone overlay
  const cov = summarizeDhakaZoneRiderCoverage(
    [{ zone: 'ZONE 13 — BARIDHARA SPECIAL', status: 'approved', isAvailable: true }],
    cfg
  );
  const riderOverlay = resolveRiderAssignedZoneOverlay('ZONE 13 — BARIDHARA SPECIAL', cov, cfg);
  assert.ok(riderOverlay);
  assert.equal(riderOverlay.zoneCode, 'ZONE 13');
  assert.equal(riderOverlay.zoneName, 'BARIDHARA SPECIAL');
  assert.equal(riderOverlay.deliveryFee, 85);

  // 3. Restaurant Owner custom delivery zone governs fee & coverage for own restaurant
  const restFeeInside = calculateZoneDistanceDeliveryFee({
    area: 'Dhanmondi 27',
    distanceKm: 2.2,
    restaurantId: 10,
    config: cfg,
  });
  assert.equal(restFeeInside.pricingSource, 'restaurant_zone');
  assert.equal(restFeeInside.deliveryFee, 45);

  const restFeeOutside = calculateZoneDistanceDeliveryFee({
    area: 'Dhanmondi 27',
    distanceKm: 5.0,
    restaurantId: 10,
    config: cfg,
  });
  assert.equal(restFeeOutside.deliveryFee, 45 + 2 * 10);

  const resolvedRest = resolveRestaurantDeliveryZone(
    {
      id: 10,
      name: 'Kacchi Dine',
      nameBn: 'কাচ্চি ডাইন',
      area: 'Dhanmondi',
      lat: 23.7465,
      lng: 90.3742,
      deliveryFee: 60,
    },
    23.748,
    90.375,
    cfg
  );
  assert.equal(resolvedRest.hasCustomZone, true);
  assert.equal(resolvedRest.isWithinRestaurantZone, true);
  assert.equal(resolvedRest.deliveryFee, 45);

  const overlay = buildRestaurantZoneMapOverlay(
    {
      id: 10,
      name: 'Kacchi Dine',
      nameBn: 'কাচ্চি ডাইন',
      area: 'Dhanmondi',
      lat: 23.7465,
      lng: 90.3742,
      deliveryFee: 60,
    },
    cfg.restaurantZoneOverrides?.['10']
  );
  assert.equal(overlay.zoneCode, 'REST-10');
  assert.equal(overlay.radiusMeters, 3000);
});

test('Per-rider map area assignment isolates each rider operating circle while keeping config intact', () => {
  const sanitized = sanitizeRiderAssignedAreaInput('rider-uid-1', {
    areaName: 'Mirpur 10 Special Beat',
    areaNameBn: 'মিরপুর ১০ স্পেশাল বিট',
    lat: 23.8071234,
    lng: 90.3685678,
    radiusMeters: 3200,
    assignedByUid: 'owner-uid-1',
    assignedByRole: 'restaurant_owner',
  });
  assert.equal(sanitized.valid, true);
  if (!sanitized.valid) return;
  assert.equal(sanitized.data.lat, 23.807123);
  assert.equal(sanitized.data.radiusMeters, 3200);

  const invalid = sanitizeRiderAssignedAreaInput('', {
    lat: 999,
    lng: 90.4,
  });
  assert.equal(invalid.valid, false);

  const cfgWithRiderArea = mergeDeliveryFinancialConfig({
    zoneFees: { 'ZONE 01': 70 },
    riderAssignedAreas: {
      'rider-uid-1': sanitized.data,
    },
  });

  // Preserve riderAssignedAreas on unrelated merges
  const preservedCfg = mergeDeliveryFinancialConfig({
    ...cfgWithRiderArea,
    distancePricing: { ...cfgWithRiderArea.distancePricing, baseFee: 55 },
  });
  assert.equal(preservedCfg.riderAssignedAreas?.['rider-uid-1']?.areaName, 'Mirpur 10 Special Beat');

  // Rider 1 resolves their own explicit assigned map area
  const r1Overlay = resolveRiderAssignedZoneOverlay('Gulshan', [], preservedCfg, 'rider-uid-1');
  assert.ok(r1Overlay);
  assert.equal(r1Overlay.zoneCode, 'RIDER-rider-uid-1');
  assert.equal(r1Overlay.zoneName, 'Mirpur 10 Special Beat');
  assert.equal(r1Overlay.radiusMeters, 3200);

  // Rider 2 without custom override falls back to their zone preset
  const r2Overlay = resolveRiderAssignedZoneOverlay('ZONE 01 — GULSHAN', [], preservedCfg, 'rider-uid-2');
  assert.ok(r2Overlay);
  assert.equal(r2Overlay.zoneCode, 'ZONE 01');

  const built = buildRiderAssignedAreaOverlay(
    { uid: 'rider-uid-1', fullName: 'Karim', zone: 'Mirpur' },
    preservedCfg
  );
  assert.equal(built.lat, 23.807123);
  assert.equal(built.zoneCode, 'RIDER-rider-uid-1');
});

test('evaluateDeliveryOnlineConversion handles pending Online+Cash, paid Online+Cash delivery-only, COD conversion, and rejection guards', () => {
  // State A: Online+Cash with food payment still pending -> merge into full_online pending
  const stateA = evaluateDeliveryOnlineConversion({
    status: 'confirmed',
    paymentMethod: 'bkash',
    paymentStatus: 'pending',
    paymentSplitMode: 'online_food_cash_delivery',
    cashCollectionStatus: 'pending',
    totalAmount: 560,
    deliveryFee: 60,
    onlineFoodPaidAmount: 500,
    cashDueToRider: 60,
  });
  assert.equal(stateA.eligible, true);
  assert.equal(stateA.conversionKind, 'merge_pending_to_full_online');
  assert.equal(stateA.chargeAmount, 560);
  assert.equal(stateA.nextOnlineFoodPaidAmount, 560);
  assert.equal(stateA.nextCashDueToRider, 0);
  assert.equal(stateA.nextPaymentStatus, 'pending');

  // State B: Online+Cash with food already paid -> charge only remaining delivery fee (৳60)
  const stateB = evaluateDeliveryOnlineConversion({
    status: 'preparing',
    paymentMethod: 'bkash',
    paymentStatus: 'paid',
    paymentSplitMode: 'online_food_cash_delivery',
    cashCollectionStatus: 'pending',
    totalAmount: 560,
    deliveryFee: 60,
    onlineFoodPaidAmount: 500,
    cashDueToRider: 60,
  });
  assert.equal(stateB.eligible, true);
  assert.equal(stateB.conversionKind, 'charge_delivery_fee_only');
  assert.equal(stateB.chargeAmount, 60);
  assert.equal(stateB.nextOnlineFoodPaidAmount, 560);
  assert.equal(stateB.nextCashDueToRider, 0);
  assert.equal(stateB.nextPaymentStatus, 'paid');

  // State C: COD order converted later to full online payment
  const stateC = evaluateDeliveryOnlineConversion({
    status: 'accepted',
    paymentMethod: 'cod',
    paymentStatus: 'pending',
    paymentSplitMode: 'legacy_cod',
    cashCollectionStatus: 'pending',
    totalAmount: 560,
    deliveryFee: 60,
    onlineFoodPaidAmount: 0,
    cashDueToRider: 560,
  });
  assert.equal(stateC.eligible, true);
  assert.equal(stateC.conversionKind, 'convert_cod_to_full_online');
  assert.equal(stateC.chargeAmount, 560);
  assert.equal(stateC.nextPaymentStatus, 'paid');

  // Rejections: delivered, cancelled, already full_online paid
  assert.equal(
    evaluateDeliveryOnlineConversion({
      status: 'delivered',
      paymentMethod: 'bkash',
      paymentStatus: 'paid',
      paymentSplitMode: 'online_food_cash_delivery',
      cashDueToRider: 60,
    }).eligible,
    false
  );
  assert.equal(
    evaluateDeliveryOnlineConversion({
      status: 'cancelled',
      paymentMethod: 'bkash',
      paymentStatus: 'pending',
      paymentSplitMode: 'online_food_cash_delivery',
      cashDueToRider: 60,
    }).eligible,
    false
  );
  assert.equal(
    evaluateDeliveryOnlineConversion({
      status: 'on_the_way',
      paymentMethod: 'bkash',
      paymentStatus: 'paid',
      paymentSplitMode: 'full_online',
      cashDueToRider: 0,
    }).eligible,
    false
  );
  assert.equal(
    evaluateDeliveryOnlineConversion({
      status: 'pending_confirmation',
      paymentMethod: 'bkash',
      paymentStatus: 'pending',
      paymentSplitMode: 'pay_after_delivery_bkash',
      totalAmount: 1194,
      deliveryFee: 65,
      cashDueToRider: 0,
    }).eligible,
    false
  );
});

test('canActorDeleteUserAccount enforces strict primary super admin, self, and role-level deletion rules', () => {
  assert.equal(
    canActorDeleteUserAccount({
      actorUid: 'u-admin',
      actorRole: 'super_admin',
      targetUid: 'u-owner',
      targetEmail: 'rakibraqkib@gmail.com',
      targetRole: 'super_admin',
    }).allowed,
    false
  );
  assert.equal(
    canActorDeleteUserAccount({
      actorUid: 'u-admin',
      actorRole: 'super_admin',
      targetUid: 'u-admin',
      targetEmail: 'other@example.com',
      targetRole: 'super_admin',
    }).allowed,
    false
  );
  assert.equal(
    canActorDeleteUserAccount({
      actorUid: 'u-admin',
      actorRole: 'admin',
      targetUid: 'u-other-admin',
      targetEmail: 'admin2@example.com',
      targetRole: 'admin',
    }).allowed,
    false
  );
  assert.equal(
    canActorDeleteUserAccount({
      actorUid: 'u-admin',
      actorRole: 'super_admin',
      targetUid: 'u-cust',
      targetEmail: 'cust@example.com',
      targetRole: 'customer',
    }).allowed,
    true
  );
});

test('sanitizeCouponPatch normalizes codes, validates bounds, and supports optional restaurant scope', () => {
  const ok = sanitizeCouponPatch({
    code: ' eid_200 ',
    title: 'Eid Special Offer',
    type: 'percentage',
    value: 25,
    minOrder: 300,
    maxDiscount: 150,
    usageLimit: 500,
    restaurantId: 12,
    isActive: true,
  });
  assert.equal(ok.valid, true);
  if (!ok.valid) return;
  assert.equal(ok.data.code, 'EID_200');
  assert.equal(ok.data.value, 25);
  assert.equal(ok.data.restaurantId, 12);

  const badPct = sanitizeCouponPatch({ type: 'percentage', value: 120 });
  assert.equal(badPct.valid, false);
});

test('recalculateAdminOrderTotals recomputes split payment totals, commission, and cash due when admin edits fees', () => {
  const updated = recalculateAdminOrderTotals(
    {
      subtotal: 500,
      discountAmount: 50,
      deliveryFee: 60,
      serviceFee: 10,
      taxAmount: 0,
      commissionRate: '15.00',
      paymentMethod: 'bkash',
      paymentStatus: 'paid',
      paymentSplitMode: 'online_food_cash_delivery',
      cashCollectionStatus: 'pending',
    },
    {
      deliveryFee: 80,
      discountAmount: 0,
    }
  );
  assert.equal(updated.totalAmount, 590);
  assert.equal(updated.onlineFoodPaidAmount, 510);
  assert.equal(updated.cashDueToRider, 80);
  assert.equal(updated.platformCommission, 75);
  assert.equal(updated.restaurantEarnings, 425);
});

test('buildUpdatedRestaurantRatingSummary recalculates rating accurately after review edit or removal', () => {
  assert.deepEqual(buildUpdatedRestaurantRatingSummary([]), { rating: '4.7', reviewCount: 0 });
  assert.deepEqual(
    buildUpdatedRestaurantRatingSummary([{ rating: 5 }, { rating: 4 }, { rating: 4 }]),
    { rating: '4.3', reviewCount: 3 }
  );
});

test('formatMapRestaurantOfferBadge, filterRankedRestaurantsByOffer, and canActorManageRestaurantOffer handle store offers and ownership', () => {
  const sampleCoupons = [
    {
      id: 1,
      code: 'SULTAN100',
      title: '৳100 Off Kacchi',
      type: 'fixed',
      value: 100,
      minOrder: 500,
      maxDiscount: 100,
      restaurantId: 10,
      usageLimit: 100,
      usedCount: 5,
      isActive: true,
    },
    {
      id: 2,
      code: 'PAUSED50',
      title: 'Paused Promo',
      type: 'percentage',
      value: 50,
      minOrder: 200,
      maxDiscount: 200,
      restaurantId: 20,
      usageLimit: 100,
      usedCount: 0,
      isActive: false,
    },
    {
      id: 3,
      code: 'FREEDEL21',
      title: 'Free Delivery Today',
      type: 'free_delivery',
      value: 0,
      minOrder: 250,
      maxDiscount: 80,
      restaurantId: 30,
      usageLimit: 50,
      usedCount: 1,
      isActive: true,
    },
  ];

  // Store with both % OFF and active coupon
  const combined = formatMapRestaurantOfferBadge({
    restaurantId: 10,
    discountPct: 15,
    coupons: sampleCoupons,
    lang: 'en',
  });
  assert.equal(combined.hasOffer, true);
  assert.equal(combined.badgeShortText, '15% OFF');
  assert.equal(combined.badgeText, '15% OFF · SULTAN100');
  assert.equal(combined.couponCode, 'SULTAN100');

  // Store with only free_delivery coupon
  const freeDel = formatMapRestaurantOfferBadge({
    restaurantId: 30,
    discountPct: 0,
    coupons: sampleCoupons,
    lang: 'bn',
  });
  assert.equal(freeDel.hasOffer, true);
  assert.equal(freeDel.badgeShortText, 'ফ্রি ডেলিভারি');
  assert.equal(freeDel.couponCode, 'FREEDEL21');

  // Store with paused coupon only has no active offer
  const paused = formatMapRestaurantOfferBadge({
    restaurantId: 20,
    discountPct: 0,
    coupons: sampleCoupons,
    lang: 'en',
  });
  assert.equal(paused.hasOffer, false);
  assert.equal(paused.badgeText, null);

  // Filter nearby ranked entries by Offers Only
  const rankedMock = [
    { restaurant: { id: 10, discountPct: 15 }, distanceKm: 1.1 },
    { restaurant: { id: 20, discountPct: 0 }, distanceKm: 0.9 },
    { restaurant: { id: 30, discountPct: 0 }, distanceKm: 1.5 },
  ];
  assert.equal(doesRestaurantHaveActiveOffer(rankedMock[1].restaurant, sampleCoupons), false);
  assert.equal(doesRestaurantHaveActiveOffer(rankedMock[2].restaurant, sampleCoupons), true);
  assert.equal(
    doesRestaurantHaveActiveOffer({ id: 2, discountPct: 15, orderingEnabled: false }, sampleCoupons),
    false
  );
  assert.equal(
    formatMapRestaurantOfferBadge({ restaurantId: 2, discountPct: 15, orderingEnabled: false, coupons: sampleCoupons }).hasOffer,
    false
  );
  const onlyOffersList = filterRankedRestaurantsByOffer(rankedMock, true, sampleCoupons);
  assert.deepEqual(
    onlyOffersList.map((i) => i.restaurant.id),
    [10, 30]
  );

  // Offer management RBAC + ownership checks
  assert.equal(
    canActorManageRestaurantOffer({
      actorUid: 'owner-1',
      actorRole: 'restaurant_owner',
      restaurantOwnerUid: 'owner-1',
    }),
    true
  );
  assert.equal(
    canActorManageRestaurantOffer({
      actorUid: 'owner-2',
      actorRole: 'restaurant_owner',
      restaurantOwnerUid: 'owner-1',
    }),
    false
  );
  assert.equal(
    canActorManageRestaurantOffer({
      actorUid: 'admin-1',
      actorRole: 'admin',
      restaurantOwnerUid: 'owner-1',
    }),
    true
  );
});

test('evaluateRestaurantLocationAvailability and summarizeCustomerLocationOffers show available stores and offers at customer location', () => {
  const gulshanLat = 23.7949;
  const gulshanLng = 90.4144;

  const sampleRestaurants = [
    {
      id: 1,
      name: "Sultan's Dine — Gulshan",
      nameBn: 'সুলতানস ডাইন',
      slug: 'sultans-dine',
      area: 'Gulshan 2',
      lat: 23.7962,
      lng: 90.4158,
      deliveryTimeMin: 25,
      deliveryFee: 55,
      discountPct: 0,
      isOpen: true,
      rating: '4.9',
    },
    {
      id: 2,
      name: 'Burger Xpress — Banani',
      nameBn: 'বার্গার এক্সপ্রেস',
      slug: 'burger-xpress',
      area: 'Banani',
      lat: 23.7924,
      lng: 90.4079,
      deliveryTimeMin: 25,
      deliveryFee: 60,
      discountPct: 15,
      isOpen: true,
      rating: '4.8',
    },
    {
      id: 3,
      name: 'Uttara Feast (Far)',
      nameBn: 'উত্তরা ফিস্ট',
      slug: 'uttara-feast',
      area: 'Uttara',
      lat: 23.8759,
      lng: 90.3795,
      deliveryTimeMin: 40,
      deliveryFee: 80,
      discountPct: 25,
      isOpen: true,
      rating: '4.7',
    },
    {
      id: 4,
      name: 'Closed Gulshan Grill',
      nameBn: 'ক্লোজড গ্রিল',
      slug: 'closed-grill',
      area: 'Gulshan 2',
      lat: 23.795,
      lng: 90.414,
      deliveryTimeMin: 20,
      deliveryFee: 50,
      discountPct: 20,
      isOpen: false,
      rating: '4.5',
    },
  ];

  const sampleCoupons = [
    {
      id: 101,
      code: 'SULTAN50',
      title: '৳50 Off Kacchi',
      type: 'fixed',
      value: 50,
      minOrder: 300,
      maxDiscount: 50,
      restaurantId: 1,
      usageLimit: 100,
      usedCount: 0,
      isActive: true,
    },
    {
      id: 102,
      code: 'UTTARA25',
      title: '25% Off Uttara',
      type: 'percentage',
      value: 25,
      minOrder: 200,
      maxDiscount: 150,
      restaurantId: 3,
      usageLimit: 100,
      usedCount: 0,
      isActive: true,
    },
  ];

  // Delivery mode with 8 km default radius from Gulshan 2:
  // #1 (0.2 km, open, coupon SULTAN50) -> available + offer
  // #2 (0.7 km, open, 15% OFF) -> available + offer
  // #3 (~9.7 km, open, 25% OFF) -> outside_zone
  // #4 (0.04 km, closed, 20% OFF) -> closed
  const summary = summarizeCustomerLocationOffers(
    sampleRestaurants,
    sampleCoupons,
    gulshanLat,
    gulshanLng,
    { maxDeliveryRadiusKm: 8, fulfillmentTab: 'delivery', lang: 'en' }
  );

  assert.equal(summary.availableCount, 2);
  assert.equal(summary.availableOfferCount, 2);
  assert.equal(summary.outsideZoneCount, 1);
  assert.equal(summary.closedCount, 1);
  assert.deepEqual(
    summary.availableOfferRestaurants.map((x) => x.restaurant.id),
    [1, 2]
  );
  assert.equal(summary.evaluationsById[3].availabilityStatus, 'outside_zone');
  assert.equal(summary.evaluationsById[4].availabilityStatus, 'closed');

  // Custom restaurant delivery zone override restricts #1 when user is outside 1 km
  const restricted = evaluateRestaurantLocationAvailability(
    sampleRestaurants[0],
    23.7518,
    90.3712,
    {
      deliveryFinancialConfig: {
        restaurantZoneOverrides: {
          '1': {
            lat: 23.7962,
            lng: 90.4158,
            radiusMeters: 1000,
            isEnabled: true,
            zoneName: 'Gulshan 1km',
          },
        },
      } as any,
    }
  );
  assert.equal(restricted.hasCustomRestaurantZone, true);
  assert.equal(restricted.isWithinRestaurantZone, false);
  assert.equal(restricted.availabilityStatus, 'outside_zone');

  // Pickup mode makes #3 available regardless of delivery radius
  const pickupSummary = summarizeCustomerLocationOffers(
    sampleRestaurants,
    sampleCoupons,
    gulshanLat,
    gulshanLng,
    { maxDeliveryRadiusKm: 8, fulfillmentTab: 'pickup', lang: 'en' }
  );
  assert.equal(pickupSummary.availableCount, 3);
  assert.equal(pickupSummary.outsideZoneCount, 0);
});

test('getDishStockStatusMeta returns consistent bilingual available and sold-out labels', async () => {
  const { getDishStockStatusMeta } = await import('./marketplace-logic');

  const bnAvailable = getDishStockStatusMeta(true, true, 'bn');
  assert.equal(bnAvailable.status, 'available');
  assert.equal(bnAvailable.isOrderable, true);
  assert.equal(bnAvailable.label, 'খাবার আছে');
  assert.equal(bnAvailable.labelEn, 'Available');
  assert.equal(bnAvailable.labelBn, 'খাবার আছে');

  const bnSoldOut = getDishStockStatusMeta(false, true, 'bn');
  assert.equal(bnSoldOut.status, 'sold_out');
  assert.equal(bnSoldOut.isOrderable, false);
  assert.equal(bnSoldOut.label, 'খাবার শেষ');

  const enHidden = getDishStockStatusMeta(true, false, 'en');
  assert.equal(enHidden.status, 'sold_out');
  assert.equal(enHidden.isOrderable, false);
  assert.equal(enHidden.label, 'Sold Out');

  const enAvailable = getDishStockStatusMeta(true, true, 'en');
  assert.equal(enAvailable.status, 'available');
  assert.equal(enAvailable.label, 'Available');
});

test('summarizeRestaurantsByLocation maps where each restaurant is located and groups counts by area', async () => {
  const { summarizeRestaurantsByLocation } = await import('./marketplace-logic');

  const sampleRestaurants = [
    {
      id: 1,
      name: 'Kacchi Bhai',
      nameBn: 'কাচ্চি ভাই',
      slug: 'kacchi-bhai',
      area: 'Gulshan 2',
      lat: 23.7949,
      lng: 90.4144,
      deliveryTimeMin: 30,
      deliveryFee: 45,
      discountPct: 15,
      isOpen: true,
      rating: 4.8,
    },
    {
      id: 2,
      name: 'Takeout Banani',
      nameBn: 'টেকআউট বনানী',
      slug: 'takeout-banani',
      area: 'Banani',
      lat: 23.7937,
      lng: 90.4066,
      deliveryTimeMin: 28,
      deliveryFee: 40,
      discountPct: 0,
      isOpen: true,
      rating: 4.6,
    },
    {
      id: 3,
      name: 'Dhanmondi Kebab',
      nameBn: 'ধানমন্ডি কাবাব',
      slug: 'dhanmondi-kebab',
      area: 'Dhanmondi',
      lat: 23.7465,
      lng: 90.376,
      deliveryTimeMin: 45,
      deliveryFee: 70,
      discountPct: 10,
      isOpen: true,
      rating: 4.5,
    },
    {
      id: 4,
      name: "Sultan's Dine",
      nameBn: 'সুলতানস ডাইন',
      slug: 'sultans-dine',
      area: 'Gulshan 2',
      lat: 23.7955,
      lng: 90.415,
      deliveryTimeMin: 32,
      deliveryFee: 50,
      discountPct: 0,
      isOpen: false,
      rating: 4.9,
    },
  ];

  const dir = summarizeRestaurantsByLocation(sampleRestaurants, [], 23.7949, 90.4144, {
    maxDeliveryRadiusKm: 5,
    lang: 'en',
  });

  // Available restaurants come before closed/outside_zone, sorted nearest-first
  assert.equal(dir.entries.length, 4);
  assert.equal(dir.entries[0].restaurant.name, 'Kacchi Bhai');
  assert.equal(dir.entries[0].locationEval.isAvailableAtLocation, true);
  assert.equal(dir.entries[1].restaurant.name, 'Takeout Banani');
  assert.equal(dir.entries[1].locationEval.isAvailableAtLocation, true);

  // Area counts track all restaurants per area
  assert.equal(dir.countsByArea['gulshan 2'], 2);
  assert.equal(dir.countsByArea['banani'], 1);
  assert.equal(dir.countsByArea['dhanmondi'], 1);

  const gulshanGroup = dir.areas.find((a) => a.area === 'Gulshan 2');
  assert.ok(gulshanGroup);
  assert.equal(gulshanGroup.count, 2);
  assert.equal(gulshanGroup.availableCount, 1);
  assert.equal(gulshanGroup.offerCount, 1);

  // Nearest area is Gulshan 2
  assert.equal(dir.areas[0].area, 'Gulshan 2');
});

test('formatCompactPinOfferTag produces ultra-compact map pin tags so restaurant labels never obscure the map', async () => {
  const { formatCompactPinOfferTag } = await import('./marketplace-logic');

  assert.equal(formatCompactPinOfferTag('15% OFF', 15, 'en'), '15%');
  assert.equal(formatCompactPinOfferTag('১৫% ছাড়', 15, 'bn'), '১৫%');
  assert.equal(formatCompactPinOfferTag('৳100 OFF', 0, 'en'), '৳100');
  assert.equal(formatCompactPinOfferTag('FREE DEL', 0, 'en'), 'FREE');
  assert.equal(formatCompactPinOfferTag('ফ্রি ডেলিভারি', 0, 'bn'), 'ফ্রি');
  assert.equal(formatCompactPinOfferTag(null, 0, 'en'), '');
});

test('resolveRestaurantSlugById resolves clicked map pin to restaurant slug safely', async () => {
  const { resolveRestaurantSlugById } = await import('./marketplace-logic');
  const list = [
    { id: 101, slug: 'kacchi-bhai-gulshan' },
    { id: 205, slug: 'chillox-banani' },
  ];
  assert.equal(resolveRestaurantSlugById(list, 101), 'kacchi-bhai-gulshan');
  assert.equal(resolveRestaurantSlugById(list, 205), 'chillox-banani');
  assert.equal(resolveRestaurantSlugById(list, 999), null);
  assert.equal(resolveRestaurantSlugById(list, null), null);
});

test('classifyGoogleMapsErrorMessage and isGoogleMapsCooldownActive handle OverQuotaMapError safely', async () => {
  const {
    classifyGoogleMapsErrorMessage,
    hashMapKeyFingerprint,
    isGoogleMapsCooldownActive,
  } = await import('./marketplace-logic');

  assert.equal(
    classifyGoogleMapsErrorMessage(
      'Google Maps JavaScript API error: OverQuotaMapError https://developers.google.com/maps/documentation/javascript/error-messages#over-quota-map-error'
    ),
    'quota'
  );
  assert.equal(classifyGoogleMapsErrorMessage('computeRoutes failed: 429 RESOURCE_EXHAUSTED'), 'quota');
  assert.equal(classifyGoogleMapsErrorMessage('Google Maps JavaScript API error: RefererNotAllowedMapError'), 'auth');
  assert.equal(classifyGoogleMapsErrorMessage('No places found for empty query'), null);

  const hashA = hashMapKeyFingerprint('AIzaSyExampleKeyA');
  const hashB = hashMapKeyFingerprint('AIzaSyExampleKeyB');
  assert.ok(hashA.length > 0 && hashA !== hashB);
  assert.equal(hashA.includes('AIza'), false);

  const now = 1_700_000_000_000;
  assert.equal(
    isGoogleMapsCooldownActive({
      blockedUntil: now + 60_000,
      storedKeyHash: hashA,
      currentKeyHash: hashA,
      now,
    }),
    true
  );
  // Automatically resets if the owner replaces the API key
  assert.equal(
    isGoogleMapsCooldownActive({
      blockedUntil: now + 60_000,
      storedKeyHash: hashA,
      currentKeyHash: hashB,
      now,
    }),
    false
  );
  // Expires cleanly once past deadline
  assert.equal(
    isGoogleMapsCooldownActive({
      blockedUntil: now - 1000,
      storedKeyHash: hashA,
      currentKeyHash: hashA,
      now,
    }),
    false
  );
});

test('normalizeGoogleSiteVerificationToken and injectGoogleSiteVerificationMeta support raw tokens and full meta snippets', async () => {
  const {
    normalizeGoogleSiteVerificationToken,
    injectGoogleSiteVerificationMeta,
  } = await import('./marketplace-logic');

  assert.equal(normalizeGoogleSiteVerificationToken('  abc123XYZ  '), 'abc123XYZ');
  assert.equal(
    normalizeGoogleSiteVerificationToken(
      '<meta name="google-site-verification" content="verify_token_9988" />'
    ),
    'verify_token_9988'
  );
  assert.equal(
    normalizeGoogleSiteVerificationToken('google-site-verification: googleabcdef1234.html'),
    'googleabcdef1234.html'
  );

  const baseHtml = '<html><head><title>Foodron BD</title></head><body></body></html>';
  const injected = injectGoogleSiteVerificationMeta(
    baseHtml,
    '<meta name="google-site-verification" content="verify_token_9988" />'
  );
  assert.ok(injected.includes('<meta name="google-site-verification" content="verify_token_9988" />'));
  assert.ok(injected.indexOf('google-site-verification') < injected.indexOf('</head>'));

  // Updating an existing tag replaces content cleanly without duplicating
  const updated = injectGoogleSiteVerificationMeta(injected, 'new_token_777');
  assert.equal((updated.match(/google-site-verification/g) || []).length, 1);
  assert.ok(updated.includes('content="new_token_777"'));
});

test('parseApiJsonResponse rejects non-JSON 200 HTML payloads and extracts API errors cleanly', async () => {
  const { parseApiJsonResponse } = await import('./marketplace-logic');

  assert.deepEqual(parseApiJsonResponse('{"riders":[{"id":1}]}', true, 200), {
    riders: [{ id: 1 }],
  });
  assert.deepEqual(parseApiJsonResponse('', true, 204), {});

  assert.throws(
    () => parseApiJsonResponse('<!doctype html><html><body>Restarting...</body></html>', true, 200),
    /Unexpected non-JSON server response/
  );
  assert.throws(
    () => parseApiJsonResponse('{"error":"Unauthorized access"}', false, 401),
    /Unauthorized access/
  );
});

test('resolveAbsoluteSeoUrl, buildDefaultSeoJsonLdGraph, and injectDynamicSeoHead produce valid absolute SEO metadata and JSON-LD', async () => {
  const {
    resolveAbsoluteSeoUrl,
    buildDefaultSeoJsonLdGraph,
    buildProductRichJsonLdNode,
    injectDynamicSeoHead,
  } = await import('./marketplace-logic');

  assert.equal(
    resolveAbsoluteSeoUrl('https://foodron.vercel.app/', '/src/assets/images/hero.jpg'),
    'https://foodron.vercel.app/og-banner.jpg'
  );
  assert.equal(
    resolveAbsoluteSeoUrl('https://foodron.vercel.app', 'data:image/png;base64,AAA'),
    'https://foodron.vercel.app/og-banner.jpg'
  );
  assert.equal(
    resolveAbsoluteSeoUrl('https://foodron.vercel.app', 'https://cdn.example.com/photo.jpg'),
    'https://cdn.example.com/photo.jpg'
  );

  const graph = buildDefaultSeoJsonLdGraph({
    origin: 'https://foodron.vercel.app',
    brandName: 'Foodron BD',
    description: 'Order food online in Dhaka',
    ogImageUrl: 'https://foodron.vercel.app/og-banner.jpg',
    restaurants: [
      {
        name: "Sultan's Dine",
        slug: 'sultans-dine-gulshan',
        cuisine: 'Biriyani',
        area: 'Gulshan 2',
        address: 'Road 71, Gulshan 2',
        phone: '+8801711111111',
        priceTier: '৳৳',
        rating: 4.9,
        reviewCount: 42,
      },
    ],
  });
  assert.ok(graph.some((n) => n['@type'] === 'WebSite'));
  const orgNode = graph.find((n) => n['@type'] === 'Organization') as Record<string, unknown>;
  assert.equal(orgNode.logo, 'https://foodron.vercel.app/foodron-logo-crest.jpg');
  const restNode = graph.find((n) => n['@type'] === 'Restaurant' && n.name === "Sultan's Dine") as Record<string, unknown>;
  assert.ok(restNode);
  assert.equal(restNode.telephone, '+8801711111111');
  assert.equal(restNode.priceRange, '৳৳');

  const productNode = buildProductRichJsonLdNode({
    origin: 'https://foodron.vercel.app',
    id: 101,
    name: 'Kacchi Biriyani',
    category: 'Biriyani',
    imageUrl: '/uploads/kacchi.jpg',
    price: 499,
    discountPrice: 449,
    inStock: true,
    isAvailable: true,
    deliveryFee: 45,
    restaurantName: "Sultan's Dine",
    restaurantSlug: 'sultans-dine-gulshan',
    restaurantCuisine: 'Biriyani',
    rating: 4.9,
    reviewCount: 42,
  }) as {
    image: string[];
    aggregateRating: { ratingValue: number; bestRating: number };
    offers: {
      price: string;
      priceValidUntil: string;
      shippingDetails: { shippingDestination: { addressCountry: string } };
      hasMerchantReturnPolicy: { applicableCountry: string };
    };
  };
  assert.equal(productNode.image[0], 'https://foodron.vercel.app/uploads/kacchi.jpg');
  assert.equal(productNode.offers.price, '449');
  assert.equal(productNode.offers.priceValidUntil, '2027-12-31');
  assert.equal(productNode.offers.shippingDetails.shippingDestination.addressCountry, 'BD');
  assert.equal(productNode.offers.hasMerchantReturnPolicy.applicableCountry, 'BD');
  assert.equal(productNode.aggregateRating.bestRating, 5);

  const base =
    '<html><head><title>Old</title><meta name="description" content="Old" /><link rel="canonical" href="http://old" /><meta property="og:title" content="Old" /><meta property="og:image" content="/bad" /><script type="application/ld+json">{}</script></head><body></body></html>';
  const updated = injectDynamicSeoHead(base, {
    title: 'Kacchi Bhai — Menu & Order | Foodron BD',
    description: 'Order Kacchi Biriyani online in Banani, Dhaka.',
    canonicalUrl: 'https://foodron.vercel.app/?restaurant=kacchi-bhai-banani',
    ogImageUrl: 'https://foodron.vercel.app/og-banner.jpg',
    googleSiteVerification: 'EE0dm3j6bGeP23OoYLmpli2U62IyimH9ebYM4euKACU',
    jsonLdGraph: graph,
  });

  assert.ok(updated.includes('<title>Kacchi Bhai — Menu &amp; Order | Foodron BD</title>'));
  assert.ok(updated.includes('href="https://foodron.vercel.app/?restaurant=kacchi-bhai-banani"'));
  assert.ok(updated.includes('property="og:image" content="https://foodron.vercel.app/og-banner.jpg"'));
  assert.ok(updated.includes('content="EE0dm3j6bGeP23OoYLmpli2U62IyimH9ebYM4euKACU"'));
  assert.ok(updated.includes('"@type":"WebSite"'));
});

test('normalizeGoogleAnalyticsId, normalizeGoogleTagManagerId, normalizeMetaPixelId, and buildAnalyticsHeadSnippets sanitize pasted scripts safely', async () => {
  const {
    normalizeGoogleAnalyticsId,
    normalizeGoogleTagManagerId,
    normalizeMetaPixelId,
    buildAnalyticsHeadSnippets,
    injectDynamicSeoHead,
  } = await import('./marketplace-logic');

  assert.equal(normalizeGoogleAnalyticsId('g-abc1234xyz'), 'G-ABC1234XYZ');
  assert.equal(
    normalizeGoogleAnalyticsId(
      '<script async src="https://www.googletagmanager.com/gtag/js?id=G-9876ZYXW"></script>'
    ),
    'G-9876ZYXW'
  );
  assert.equal(normalizeGoogleAnalyticsId('<script>alert(1)</script>'), '');

  assert.equal(normalizeGoogleTagManagerId('gtm-ab12cd3'), 'GTM-AB12CD3');
  assert.equal(
    normalizeGoogleTagManagerId(
      "<!-- Google Tag Manager --><script>(w,d,s,l,i){...}(window,document,'script','dataLayer','GTM-N998877');</script>"
    ),
    'GTM-N998877'
  );
  assert.equal(normalizeGoogleTagManagerId('javascript:alert(1)'), '');

  assert.equal(normalizeMetaPixelId('123456789012345'), '123456789012345');
  assert.equal(
    normalizeMetaPixelId("fbq('init', '99887766554433'); fbq('track', 'PageView');"),
    '99887766554433'
  );
  assert.equal(normalizeMetaPixelId('bad_xss_<script>'), '');

  const snippets = buildAnalyticsHeadSnippets({
    googleAnalyticsId: 'G-TEST1234',
    googleTagManagerId: 'GTM-TEST567',
    metaPixelId: '112233445566',
  });
  assert.ok(snippets.includes('https://www.googletagmanager.com/gtag/js?id=G-TEST1234'));
  assert.ok(snippets.includes("'GTM-TEST567'"));
  assert.ok(snippets.includes("fbq('init','112233445566')"));

  const injected = injectDynamicSeoHead('<html><head><title>Test</title></head><body></body></html>', {
    title: 'Foodron BD',
    description: 'Order food',
    canonicalUrl: 'https://foodron.vercel.app/',
    ogImageUrl: 'https://foodron.vercel.app/og-banner.jpg',
    trackingTags: {
      googleAnalyticsId: 'G-TEST1234',
      googleTagManagerId: 'GTM-TEST567',
      metaPixelId: '112233445566',
    },
  });
  assert.ok(injected.includes('id=G-TEST1234'));
  assert.ok(injected.includes('GTM-TEST567'));
  assert.ok(injected.includes("fbq('init','112233445566')"));
});

test('buildReorderCartPayload populates CartItemInput[] with live menu pricing, preserves addons, and skips out-of-stock dishes', async () => {
  const { buildReorderCartPayload, calculateCartItemUnitPrice } = await import('./marketplace-logic');
  const restaurants = [
    { id: 1, name: "Sultan's Dine — Gulshan", status: 'approved', isOpen: true, coverUrl: '/cover.jpg' },
    { id: 2, name: 'Suspended Place', status: 'suspended', isOpen: false },
  ];
  const liveProducts = [
    {
      id: 101,
      restaurantId: 1,
      name: 'Bashmati Mutton Kacchi',
      nameBn: 'বাসমতি খাসির কাচ্চি',
      imageUrl: '/kacchi.jpg',
      price: 400,
      discountPrice: 360,
      inStock: true,
      isAvailable: true,
      variationsJson: [{ name: 'Full', priceDelta: 150 }],
      addonsJson: [{ name: 'Borhani', price: 65 }],
    },
    {
      id: 102,
      restaurantId: 1,
      name: 'Out of Stock Firni',
      nameBn: 'ফিরনি',
      imageUrl: '/firni.jpg',
      price: 90,
      discountPrice: null,
      inStock: false,
      isAvailable: true,
    },
  ];

  const res = buildReorderCartPayload(
    {
      restaurantId: 1,
      restaurantName: "Sultan's Dine — Gulshan",
      itemsSnapshotJson: [
        {
          foodItemId: 101,
          name: 'Bashmati Mutton Kacchi',
          nameBn: 'বাসমতি খাসির কাচ্চি',
          quantity: 2,
          unitPrice: 550,
          variation: 'Full',
          addons: [{ name: 'Borhani', price: 65 }],
          specialInstructions: 'Less oil',
        },
        {
          foodItemId: 102,
          name: 'Out of Stock Firni',
          nameBn: 'ফিরনি',
          quantity: 1,
          unitPrice: 90,
          addons: [],
        },
      ],
    },
    restaurants,
    liveProducts
  );

  assert.equal(res.ok, true);
  if (res.ok) {
    assert.equal(res.items.length, 1);
    assert.equal(res.items[0].quantity, 2);
    assert.equal(res.items[0].variationName, 'Full');
    assert.equal(res.items[0].variationDelta, 150);
    assert.equal(res.items[0].addons[0].price, 65);
    assert.equal(calculateCartItemUnitPrice(res.items[0]), 360 + 150 + 65);
    assert.deepEqual(res.skippedOutOfStockNames, ['Out of Stock Firni']);
  }

  // Fallback snapshot pricing (when live product list doesn't include historical dish)
  const fallbackRes = buildReorderCartPayload(
    {
      restaurantId: 1,
      restaurantName: "Sultan's Dine — Gulshan",
      itemsSnapshotJson: [
        {
          foodItemId: 999,
          name: 'Special Platter',
          nameBn: 'স্পেশাল প্ল্যাটার',
          quantity: 1,
          unitPrice: 520,
          addons: [{ name: 'Chutney', price: 40 }],
        },
      ],
    },
    restaurants,
    liveProducts
  );
  assert.equal(fallbackRes.ok, true);
  if (fallbackRes.ok) {
    assert.equal(calculateCartItemUnitPrice(fallbackRes.items[0]), 520);
  }

  // Suspended restaurant blocked
  const blocked = buildReorderCartPayload(
    {
      restaurantId: 2,
      restaurantName: 'Suspended Place',
      itemsSnapshotJson: [{ foodItemId: 201, name: 'Test', nameBn: 'টেস্ট', quantity: 1, unitPrice: 100 }],
    },
    restaurants,
    liveProducts
  );
  assert.equal(blocked.ok, false);
});

test('buildSitemapXml with Shops, GroceryStore JSON-LD, hreflang injection, and buildSeoAuditReport work end-to-end', async () => {
  const {
    buildSitemapXml,
    buildRobotsTxt,
    buildDefaultSeoJsonLdGraph,
    injectDynamicSeoHead,
    buildSeoAuditReport,
    RECOMMENDED_BANGLADESH_SEO_PRESET,
  } = await import('./marketplace-logic');

  const robots = buildRobotsTxt('https://foodronbd.com');
  assert.ok(robots.includes('Disallow: /*?order=*'));
  assert.ok(robots.includes('Disallow: /*token=*'));
  assert.ok(robots.includes('Sitemap: https://foodronbd.com/sitemap.xml'));

  const xml = buildSitemapXml(
    'https://foodronbd.com/',
    [
      { slug: 'sultans-dine', updatedAt: '2026-12-01T00:00:00Z' },
      { slug: 'mohakhali-kacha-bazar', updatedAt: '2026-12-02T00:00:00Z' },
    ],
    {
      areas: ['Gulshan 2'],
      cuisines: ['Biriyani'],
      includeShops: true,
      shopCategories: ['Kacha Bazar', 'Pharmacy'],
    }
  );
  assert.ok(xml.includes('<loc>https://foodronbd.com/?tab=shops</loc>'));
  assert.ok(xml.includes('<loc>https://foodronbd.com/?tab=shops&amp;cuisine=Kacha%20Bazar</loc>'));
  assert.ok(xml.includes('<loc>https://foodronbd.com/?restaurant=mohakhali-kacha-bazar</loc>'));

  const graph = buildDefaultSeoJsonLdGraph({
    origin: 'https://foodronbd.com',
    brandName: 'Foodron BD',
    description: RECOMMENDED_BANGLADESH_SEO_PRESET.seoDescriptionEn,
    ogImageUrl: 'https://foodronbd.com/og-banner.jpg',
    restaurants: [
      {
        name: 'Mohakhali Kacha Bazar',
        slug: 'mohakhali-kacha-bazar',
        storeType: 'shop',
        cuisine: 'Kacha Bazar',
        area: 'Gulshan 2',
      },
    ],
  });
  assert.ok(graph.some((n) => n['@type'] === 'GroceryStore' && n.name === 'Mohakhali Kacha Bazar'));

  const headHtml = injectDynamicSeoHead(
    '<html><head><title>Old</title></head><body></body></html>',
    {
      title: RECOMMENDED_BANGLADESH_SEO_PRESET.seoTitleEn,
      description: RECOMMENDED_BANGLADESH_SEO_PRESET.seoDescriptionEn,
      canonicalUrl: 'https://foodronbd.com/?tab=shops',
      ogImageUrl: 'https://foodronbd.com/og-banner.jpg',
    }
  );
  assert.ok(headHtml.includes('hreflang="en-BD" href="https://foodronbd.com/?tab=shops"'));
  assert.ok(headHtml.includes('hreflang="bn-BD"'));
  assert.ok(headHtml.includes('property="og:image:width" content="1200"'));

  const strongAudit = buildSeoAuditReport({
    origin: 'https://foodronbd.com',
    titleEn: RECOMMENDED_BANGLADESH_SEO_PRESET.seoTitleEn,
    descriptionEn: RECOMMENDED_BANGLADESH_SEO_PRESET.seoDescriptionEn,
    keywords: RECOMMENDED_BANGLADESH_SEO_PRESET.seoKeywords,
    indexedUrls: 36,
    robotsOk: true,
    googleVerificationConfigured: true,
    googleAnalyticsId: 'G-ABC123456',
    approvedStoresCount: 24,
    menuItemsCount: 160,
  });
  assert.equal(strongAudit.score, 100);
  assert.equal(strongAudit.grade, 'Excellent');

  const weakAudit = buildSeoAuditReport({
    origin: 'http://localhost:3000',
    titleEn: 'Short',
    descriptionEn: 'Too short',
    keywords: 'food',
    indexedUrls: 1,
    robotsOk: false,
    googleVerificationConfigured: false,
    approvedStoresCount: 0,
    menuItemsCount: 0,
  });
  assert.ok(weakAudit.score < 50);
  assert.equal(weakAudit.grade, 'Needs Attention');
});





