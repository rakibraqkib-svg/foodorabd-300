import { and, count, eq, inArray, isNull } from 'drizzle-orm';
import { db, isTransientDbError, withDbRetry } from './index.ts';
import { ensureSchemaTables } from './ensure-schema.ts';
import {
  commissionLedger,
  coupons,
  customerAddresses,
  foodItems,
  notifications,
  orders,
  orderStatusHistory,
  platformSettings,
  restaurants,
  riders,
  serviceAreas,
  users,
} from './schema.ts';
import {
  FOODRON_15_RESTAURANTS,
  FOODRON_SERVICE_AREAS,
} from '../lib/foodron-directory-logic.ts';
import { FOODRON_12_SHOPS, LEGACY_SHOP_IMAGE_URLS } from '../lib/foodron-shops-logic.ts';
import { inferProductPackMeta } from '../lib/product-stock-logic.ts';

let seedPromise: Promise<void> | null = null;

export const IMG_HERO = '/src/assets/images/hero_dhaka_feast_1794831374659.jpg';
export const IMG_BIRIYANI = '/src/assets/images/food_kacchi_biriyani_1794831373742.jpg';
export const IMG_BURGER = '/src/assets/images/food_gourmet_burger_1794831375029.jpg';
export const IMG_PIZZA = '/src/assets/images/food_artisan_pizza_1794831375026.jpg';
export const IMG_ASIAN = '/src/assets/images/food_asian_momos_1794831375934.jpg';
export const IMG_DESSERT = '/src/assets/images/food_cafe_dessert_1794831375892.jpg';
export const IMG_BANGLA = '/src/assets/images/food_bangla_platter_1794831377030.jpg';
export const IMG_KABAB = '/src/assets/images/food_tandoori_kabab_1794831377175.jpg';

const LEGACY_NON_FOODRON_DEMO_SLUGS = [
  'burger-xpress-banani',
  'pizza-squad-dhanmondi',
  'panda-dumplings-gulshan',
  'holey-bakery-gulshan',
  'star-kabab-banani',
  'ghoroa-hotel-motijheel',
  'cheez-banani',
  'mezzan-haile-aaiun',
  'north-end-gulshan',
  'dhaka-spice-house-uttara',
  'rakib-restaurant-qag6',
];

export async function ensureDatabaseSeeded(): Promise<void> {
  if (!seedPromise) {
    seedPromise = runSeedIfEmpty().catch((err) => {
      seedPromise = null;
      throw err;
    });
  }
  return seedPromise;
}

export async function syncFoodronServiceAreasAndDirectory(): Promise<void> {
  // Ensure the 3 allowed FOODRON Dhaka service areas exist without overwriting admin toggles
  await db
    .insert(serviceAreas)
    .values(
      FOODRON_SERVICE_AREAS.map((area) => ({
        code: area.code,
        name: area.name,
        nameBn: area.nameBn,
        isActive: true,
        deliveryFee: area.defaultDeliveryFee,
        minOrder: area.defaultMinOrder,
        lat: area.lat,
        lng: area.lng,
      }))
    )
    .onConflictDoNothing({ target: serviceAreas.code });

  const existingRestaurants = await db
    .select({
      id: restaurants.id,
      slug: restaurants.slug,
      storeType: restaurants.storeType,
      ownerUid: restaurants.ownerUid,
      email: restaurants.email,
      address: restaurants.address,
      phone: restaurants.phone,
      openingHours: restaurants.openingHours,
      status: restaurants.status,
      tradeLicense: restaurants.tradeLicense,
      orderingEnabled: restaurants.orderingEnabled,
      availabilityOverride: restaurants.availabilityOverride,
    })
    .from(restaurants);

  const bySlug = new Map(existingRestaurants.map((r) => [r.slug, r]));
  const hasActiveLegacyDemo = existingRestaurants.some(
    (r) => LEGACY_NON_FOODRON_DEMO_SLUGS.includes(r.slug) && r.status === 'approved'
  );

  // Archive pre-FOODRON legacy demo stores so the 15 FOODRON directory listings appear cleanly
  if (hasActiveLegacyDemo) {
    await db
      .update(restaurants)
      .set({ status: 'suspended', isSponsored: false, updatedAt: new Date() })
      .where(inArray(restaurants.slug, LEGACY_NON_FOODRON_DEMO_SLUGS));
  }

  for (const seed of FOODRON_15_RESTAURANTS) {
    const existing = bySlug.get(seed.slug);
    let restaurantId: number;

    if (!existing) {
      const [inserted] = await db
        .insert(restaurants)
        .values({
          ownerUid: seed.ownerUid,
          name: seed.name,
          nameBn: seed.nameBn,
          slug: seed.slug,
          description: seed.description,
          cuisine: seed.cuisine,
          area: seed.area,
          address: seed.address,
          lat: seed.lat,
          lng: seed.lng,
          phone: seed.phone,
          email: seed.email,
          coverUrl: seed.coverUrl,
          tradeLicense: 'FOODRON-VERIFIED',
          nidNumber: '',
          payoutMethod: 'bkash',
          payoutAccount: '',
          deliveryTimeMin: seed.deliveryTimeMin,
          deliveryFee: seed.deliveryFee,
          minOrder: seed.minOrder,
          priceTier: seed.priceTier,
          rating: seed.rating,
          reviewCount: seed.reviewCount,
          discountPct: seed.discountPct,
          isSponsored: false,
          isNew: false,
          isOpen: true,
          orderingEnabled: true,
          availabilityOverride: 'open_now',
          openingTime: seed.openingTime,
          closingTime: seed.closingTime,
          menuVerifiedAt: new Date(seed.menuVerifiedAt),
          status: 'approved',
          commissionRate: '15.00',
          commissionType: 'percentage',
          fixedCommission: 0,
          subscriptionPlan: 'free',
          deliveryMode: 'restaurant',
          openingHours: seed.openingHours,
        })
        .returning({ id: restaurants.id });
      restaurantId = inserted.id;
    } else {
      restaurantId = existing.id;
      const isLegacyRow =
        existing.status !== 'approved' ||
        !existing.ownerUid.startsWith('owner-') ||
        existing.email === 'banani@takeout.bd';

      const needsOrderingMigration =
        existing.tradeLicense !== 'FOODRON-VERIFIED' && !existing.orderingEnabled;
      const needsAvailabilityMigration = existing.availabilityOverride === 'auto';

      const needsVerifiedSync =
        isLegacyRow ||
        needsOrderingMigration ||
        needsAvailabilityMigration ||
        existing.address !== seed.address ||
        existing.phone !== seed.phone ||
        existing.openingHours !== seed.openingHours;

      if (needsVerifiedSync) {
        await db
          .update(restaurants)
          .set({
            ownerUid: isLegacyRow ? seed.ownerUid : existing.ownerUid,
            name: seed.name,
            nameBn: seed.nameBn,
            description: seed.description,
            cuisine: seed.cuisine,
            area: seed.area,
            address: seed.address,
            lat: seed.lat,
            lng: seed.lng,
            phone: seed.phone,
            email: isLegacyRow ? seed.email : existing.email,
            tradeLicense: needsOrderingMigration ? 'FOODRON-VERIFIED' : existing.tradeLicense,
            deliveryFee: seed.deliveryFee,
            minOrder: seed.minOrder,
            isSponsored: false,
            isOpen: true,
            orderingEnabled: needsOrderingMigration ? true : existing.orderingEnabled,
            availabilityOverride:
              isLegacyRow || needsAvailabilityMigration ? 'open_now' : existing.availabilityOverride,
            openingHours: seed.openingHours,
            openingTime: seed.openingTime,
            closingTime: seed.closingTime,
            menuVerifiedAt: new Date(seed.menuVerifiedAt),
            deliveryMode: 'restaurant',
            status: 'approved',
            updatedAt: new Date(),
          })
          .where(eq(restaurants.id, existing.id));
      }
    }

    const existingItems = await db
      .select({ total: count() })
      .from(foodItems)
      .where(eq(foodItems.restaurantId, restaurantId));

    if (Number(existingItems[0]?.total ?? 0) === 0 && seed.menuItems.length > 0) {
      await db.insert(foodItems).values(
        seed.menuItems.map((item) => ({
          restaurantId,
          category: item.category,
          name: item.name,
          nameBn: item.nameBn,
          description: item.description,
          imageUrl: item.imageUrl,
          price: item.price,
          discountPrice: item.discountPrice ?? null,
          variationsJson: item.variationsJson,
          addonsJson: item.addonsJson,
          inStock: true,
          isAvailable: item.isAvailable,
          isVisibleOnStorefront: true,
          isPopular: item.isPopular,
          menuVerifiedAt: new Date(seed.menuVerifiedAt),
        }))
      );
    }
  }

  for (const shop of FOODRON_12_SHOPS) {
    const existing = bySlug.get(shop.slug);
    let shopId: number;

    if (!existing) {
      const [inserted] = await db
        .insert(restaurants)
        .values({
          ownerUid: shop.ownerUid,
          name: shop.name,
          nameBn: shop.nameBn,
          slug: shop.slug,
          storeType: 'shop',
          description: shop.description,
          cuisine: shop.cuisine,
          area: shop.area,
          address: shop.address,
          lat: shop.lat,
          lng: shop.lng,
          phone: shop.phone,
          email: shop.email,
          coverUrl: shop.coverUrl,
          tradeLicense: 'PUBLIC-SHOP',
          nidNumber: '',
          payoutMethod: 'bkash',
          payoutAccount: '',
          deliveryTimeMin: shop.deliveryTimeMin,
          deliveryFee: shop.deliveryFee,
          minOrder: shop.minOrder,
          priceTier: shop.priceTier,
          rating: shop.rating,
          reviewCount: shop.reviewCount,
          discountPct: shop.discountPct,
          isSponsored: false,
          isNew: false,
          isOpen: true,
          orderingEnabled: shop.orderingEnabled,
          availabilityOverride: 'open_now',
          openingTime: shop.openingTime,
          closingTime: shop.closingTime,
          menuVerifiedAt: new Date(shop.menuVerifiedAt),
          status: 'approved',
          commissionRate: '10.00',
          commissionType: 'percentage',
          fixedCommission: 0,
          subscriptionPlan: 'free',
          deliveryMode: 'platform',
          openingHours: shop.openingHours,
        })
        .returning({ id: restaurants.id });
      shopId = inserted.id;
    } else {
      shopId = existing.id;
      const needsShopOpenMigration =
        existing.storeType !== 'shop' ||
        existing.status !== 'approved' ||
        !existing.orderingEnabled ||
        existing.availabilityOverride === 'auto';
      if (needsShopOpenMigration) {
        await db
          .update(restaurants)
          .set({
            storeType: 'shop',
            status: 'approved',
            orderingEnabled: true,
            availabilityOverride:
              existing.availabilityOverride === 'auto' ? 'open_now' : existing.availabilityOverride,
            updatedAt: new Date(),
          })
          .where(eq(restaurants.id, existing.id));
      }
    }

    const existingShopItems = await db
      .select({
        id: foodItems.id,
        name: foodItems.name,
        imageUrl: foodItems.imageUrl,
        stockUnit: foodItems.stockUnit,
        unitMeasure: foodItems.unitMeasure,
        stockQuantity: foodItems.stockQuantity,
        createdAt: foodItems.createdAt,
        updatedAt: foodItems.updatedAt,
      })
      .from(foodItems)
      .where(eq(foodItems.restaurantId, shopId));

    if (existingShopItems.length === 0 && shop.menuItems.length > 0) {
      await db.insert(foodItems).values(
        shop.menuItems.map((item) => {
          const pack = inferProductPackMeta(item.name);
          const initialQty =
            pack.stockUnit === 'g' || pack.stockUnit === 'ml' ? 2500 : 25;
          return {
            restaurantId: shopId,
            category: item.category,
            name: item.name,
            nameBn: item.nameBn,
            description: item.description,
            imageUrl: item.imageUrl,
            price: item.price,
            basePrice: item.basePrice ?? item.price,
            discountPrice: item.discountPrice ?? null,
            variationsJson: item.variationsJson,
            addonsJson: item.addonsJson,
            inStock: true,
            stockUnit: pack.stockUnit,
            unitMeasure: pack.unitMeasure,
            stockQuantity: initialQty,
            isAvailable: item.isAvailable,
            isVisibleOnStorefront: true,
            isPopular: item.isPopular,
            menuVerifiedAt: new Date(shop.menuVerifiedAt),
          };
        })
      );
    } else {
      const seedImgByName = new Map(
        shop.menuItems.map((item) => [item.name.trim().toLowerCase(), item.imageUrl])
      );
      for (const existingItem of existingShopItems) {
        const isUntouchedLegacyRow =
          existingItem.stockUnit === 'pcs' &&
          existingItem.unitMeasure === null &&
          existingItem.stockQuantity === null &&
          Math.abs(existingItem.updatedAt.getTime() - existingItem.createdAt.getTime()) < 2000;
        const nextSeedImg = seedImgByName.get(existingItem.name.trim().toLowerCase());
        const shouldUpgradeImg =
          Boolean(nextSeedImg) &&
          nextSeedImg !== existingItem.imageUrl &&
          LEGACY_SHOP_IMAGE_URLS.has(existingItem.imageUrl || '');

        if (isUntouchedLegacyRow) {
          const pack = inferProductPackMeta(existingItem.name);
          const initialQty =
            pack.stockUnit === 'g' || pack.stockUnit === 'ml' ? 2500 : 25;
          await db
            .update(foodItems)
            .set({
              stockUnit: pack.stockUnit,
              unitMeasure: pack.unitMeasure,
              stockQuantity: initialQty,
              ...(shouldUpgradeImg && nextSeedImg ? { imageUrl: nextSeedImg } : {}),
              updatedAt: new Date(),
            })
            .where(
              and(
                eq(foodItems.id, existingItem.id),
                isNull(foodItems.unitMeasure),
                isNull(foodItems.stockQuantity)
              )
            );
        } else if (shouldUpgradeImg && nextSeedImg) {
          await db
            .update(foodItems)
            .set({
              imageUrl: nextSeedImg,
              updatedAt: new Date(),
            })
            .where(
              and(
                eq(foodItems.id, existingItem.id),
                eq(foodItems.imageUrl, existingItem.imageUrl || '')
              )
            );
        }
      }
    }
  }
}

async function runSeedIfEmpty(): Promise<void> {
  try {
    await withDbRetry(() => ensureSchemaTables());
    const existing = await withDbRetry(() => db.select({ total: count() }).from(restaurants));
    if (Number(existing[0]?.total ?? 0) > 0) {
      await withDbRetry(() => syncFoodronServiceAreasAndDirectory());
      return;
    }
  } catch (err) {
    if (isTransientDbError(err)) {
      throw err;
    }
    await withDbRetry(() => ensureSchemaTables());
  }

  const existing = await db.select({ total: count() }).from(restaurants);
  if (Number(existing[0]?.total ?? 0) > 0) {
    await syncFoodronServiceAreasAndDirectory();
    return;
  }

  // 1. Platform Settings
  await db.insert(platformSettings).values({
    platformName: 'FOODRON',
    defaultCommissionPct: '15.00',
    defaultDeliveryFee: 60,
    serviceFee: 10,
    minOrderDefault: 250,
    pathaoEnabled: true,
    pathaoSandbox: true,
    bkashEnabled: true,
    bkashSandbox: true,
    sslcommerzEnabled: true,
    sslcommerzSandbox: true,
  });

  // 2. Demo Persona Users
  await db
    .insert(users)
    .values([
      {
        uid: 'demo-customer-uid',
        email: 'customer@foodora.bd',
        fullName: 'Rahim Uddin',
        phone: '+8801711000001',
        role: 'customer',
      },
      {
        uid: 'demo-vendor-uid',
        email: 'partner@sultansdine.bd',
        fullName: 'Tariqul Islam (Sultan’s Dine)',
        phone: '+8801711000002',
        role: 'restaurant_owner',
      },
      {
        uid: 'owner-shop-meenabazar-bashundhara',
        email: 'shop.partner@foodora.bd',
        fullName: 'Meena Bazar (Demo Shop Partner)',
        phone: '+8801711000004',
        role: 'restaurant_owner',
      },
      {
        uid: 'demo-rider-uid',
        email: 'rider@foodora.bd',
        fullName: 'Kamrul Hasan',
        phone: '+8801711000003',
        role: 'rider',
      },
      {
        uid: 'demo-admin-uid',
        email: 'admin@foodora.bd',
        fullName: 'FOODRON Platform Admin',
        phone: '+8801711000000',
        role: 'super_admin',
      },
    ])
    .onConflictDoNothing();

  // 3. Customer Addresses (Gulshan & Banani)
  await db.insert(customerAddresses).values([
    {
      userUid: 'demo-customer-uid',
      label: 'Home — Gulshan',
      area: 'Gulshan',
      addressLine: 'House 24, Road 71, Gulshan 2, Dhaka 1212',
      lat: 23.7949,
      lng: 90.4144,
      instructions: 'Call upon arrival at main gate',
      isDefault: true,
    },
    {
      userUid: 'demo-customer-uid',
      label: 'Office — Banani',
      area: 'Banani',
      addressLine: 'Level 6, Kemal Ataturk Avenue, Banani, Dhaka 1213',
      lat: 23.7937,
      lng: 90.4066,
      instructions: 'Leave at reception desk',
      isDefault: false,
    },
  ]);

  // 4. Riders
  await db
    .insert(riders)
    .values([
      {
        uid: 'demo-rider-uid',
        fullName: 'Kamrul Hasan',
        phone: '+8801711000003',
        email: 'rider@foodora.bd',
        vehicleType: 'Motorbike',
        nidNumber: '1994261882910',
        zone: 'Gulshan / Banani',
        isAvailable: true,
        status: 'approved',
        currentLat: 23.7939,
        currentLng: 90.4112,
        totalDeliveries: 148,
        totalEarnings: 18450,
      },
      {
        uid: 'rider-mehedi-uid',
        fullName: 'Mehedi Rahman',
        phone: '+8801819223344',
        email: 'mehedi.rider@foodora.bd',
        vehicleType: 'Bicycle',
        nidNumber: '1997261445512',
        zone: 'Bashundhara R/A',
        isAvailable: true,
        status: 'approved',
        currentLat: 23.8151,
        currentLng: 90.4255,
        totalDeliveries: 92,
        totalEarnings: 11200,
      },
    ])
    .onConflictDoNothing();

  // 5. Seed Service Areas + 10 FOODRON Directory Restaurants & Menus
  await syncFoodronServiceAreasAndDirectory();

  await db
    .insert(coupons)
    .values([
      {
        code: 'FOODRON15',
        title: '১৫% ছাড় (Gulshan, Banani, Bashundhara R/A)',
        type: 'percentage',
        value: 15,
        minOrder: 300,
        maxDiscount: 200,
        usageLimit: 5000,
        usedCount: 0,
        isActive: true,
      },
      {
        code: 'FREEDEL',
        title: 'ফ্রি ডেলিভারি (ন্যূনতম অর্ডার ৳২৫০)',
        type: 'free_delivery',
        value: 0,
        minOrder: 250,
        maxDiscount: 80,
        usageLimit: 5000,
        usedCount: 0,
        isActive: true,
      },
    ])
    .onConflictDoNothing();

  const insertedRestaurants = await db.select().from(restaurants);
  const firstDirRest =
    insertedRestaurants.find((r) => r.slug === 'sultans-dine-bashundhara') || insertedRestaurants[0];
  if (firstDirRest) {
    const sultans = firstDirRest;
    const insertedOrders = await db
      .insert(orders)
      .values([
        {
          orderNumber: 'FD-1001',
          customerUid: 'demo-customer-uid',
          customerName: 'Rahim Uddin',
          customerPhone: '+8801711000001',
          restaurantId: sultans.id,
          restaurantName: sultans.name,
          deliveryAddress: 'House 24, Road 71, Gulshan 2, Dhaka',
          deliveryArea: 'Gulshan',
          deliveryLat: 23.7949,
          deliveryLng: 90.4144,
          deliveryMode: 'restaurant',
          deliveryProvider: 'Restaurant Self-Delivery',
          consignmentId: 'FDR-FD-1001',
          paymentMethod: 'bkash',
          paymentStatus: 'paid',
          paymentTxId: 'BKS-9821AA-1001',
          subtotal: 1040,
          discountAmount: 0,
          couponCode: '',
          deliveryFee: 60,
          serviceFee: 10,
          taxAmount: 0,
          totalAmount: 1110,
          commissionRate: '15.00',
          platformCommission: 156,
          restaurantEarnings: 884,
          status: 'delivered',
          riderUid: 'demo-rider-uid',
          riderName: 'Kamrul Hasan',
          estimatedMinutes: 25,
          itemsSnapshotJson: [
            {
              foodItemId: 1,
              name: 'Traditional Mutton Kacchi (Half)',
              nameBn: 'ঐতিহ্যবাহী মাটন কাচ্চি (হাফ)',
              quantity: 2,
              unitPrice: 520,
              variation: 'Half (1 Person)',
              addons: [],
              lineTotal: 1040,
            },
          ],
        },
        {
          orderNumber: 'FD-1002',
          customerUid: 'demo-customer-uid',
          customerName: 'Rahim Uddin',
          customerPhone: '+8801711000001',
          restaurantId: sultans.id,
          restaurantName: sultans.name,
          deliveryAddress: 'Level 6, Kemal Ataturk Avenue, Banani, Dhaka',
          deliveryArea: 'Banani',
          deliveryLat: 23.7937,
          deliveryLng: 90.4066,
          deliveryMode: 'restaurant',
          deliveryProvider: 'Restaurant Self-Delivery',
          consignmentId: 'FDR-FD-1002',
          paymentMethod: 'cod',
          paymentStatus: 'pending',
          paymentTxId: 'COD-FD-1002',
          subtotal: 680,
          discountAmount: 0,
          couponCode: '',
          deliveryFee: 60,
          serviceFee: 10,
          taxAmount: 0,
          totalAmount: 750,
          commissionRate: '15.00',
          platformCommission: 102,
          restaurantEarnings: 578,
          status: 'pending_confirmation',
          riderUid: '',
          riderName: '',
          estimatedMinutes: 30,
          itemsSnapshotJson: [
            {
              foodItemId: 2,
              name: 'Kacchi Khadok Combo (With Roast & Borhani)',
              nameBn: 'কাচ্চি খাদক কম্বো',
              quantity: 1,
              unitPrice: 680,
              variation: 'Single Box',
              addons: [],
              lineTotal: 680,
            },
          ],
        },
      ])
      .returning();

    if (insertedOrders[0]) {
      await db.insert(orderStatusHistory).values([
        { orderId: insertedOrders[0].id, status: 'pending_confirmation', note: 'Order saved in FOODRON' },
        { orderId: insertedOrders[0].id, status: 'accepted', note: "Sultan's Dine accepted order" },
        { orderId: insertedOrders[0].id, status: 'preparing', note: 'Kitchen started preparing Mutton Kacchi' },
        { orderId: insertedOrders[0].id, status: 'on_the_way', note: 'Out for delivery to Gulshan' },
        { orderId: insertedOrders[0].id, status: 'delivered', note: 'Delivered to Gulshan' },
      ]);

      await db.insert(commissionLedger).values({
        orderId: insertedOrders[0].id,
        restaurantId: sultans.id,
        entryType: 'commission_earned',
        grossAmount: 1040,
        commissionAmount: 156,
        netRestaurantAmount: 884,
        deliveryFeeAmount: 60,
        note: '15% FOODRON commission settled for FD-1001',
      });
    }

    if (insertedOrders[1]) {
      await db.insert(orderStatusHistory).values([
        { orderId: insertedOrders[1].id, status: 'pending_confirmation', note: 'Pending Restaurant Confirmation' },
      ]);
    }

    await db.insert(notifications).values([
      {
        recipientUid: 'demo-admin-uid',
        roleTarget: 'super_admin',
        title: 'FOODRON Directory Ready',
        message: '10 Dhaka restaurants across Gulshan, Banani & Bashundhara R/A loaded. Enable ordering per restaurant in Admin.',
        type: 'system',
      },
    ]);
  }
}
