import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildAffiliateMerchantOrderTemplate,
  computeAffiliateMarkedUpPrice,
  deriveBasePriceFromSitePrice,
  isSafeExternalMenuUrl,
  matchPartnerWebsiteFeedFallback,
  parseRestaurantWebsiteMenu,
} from './affiliate-restaurant-logic.ts';

test('computeAffiliateMarkedUpPrice adds commission markup on top of restaurant base price', () => {
  const pctRes = computeAffiliateMarkedUpPrice({
    basePrice: 300,
    pricingMode: 'affiliate_markup',
    commissionType: 'percentage',
    commissionRate: 15,
  });
  assert.equal(pctRes.basePrice, 300);
  assert.equal(pctRes.affiliateCommission, 45);
  assert.equal(pctRes.customerPrice, 345);

  const fixedRes = computeAffiliateMarkedUpPrice({
    basePrice: 400,
    pricingMode: 'affiliate_markup',
    commissionType: 'fixed',
    fixedCommission: 60,
  });
  assert.equal(fixedRes.customerPrice, 460);
  assert.equal(fixedRes.affiliateCommission, 60);

  const standardRes = computeAffiliateMarkedUpPrice({
    basePrice: 400,
    pricingMode: 'commission_deduct',
    commissionType: 'percentage',
    commissionRate: 15,
  });
  assert.equal(standardRes.customerPrice, 400);
  assert.equal(standardRes.affiliateCommission, 0);
});

test('deriveBasePriceFromSitePrice recovers base menu price cleanly', () => {
  assert.equal(
    deriveBasePriceFromSitePrice({
      sitePrice: 345,
      commissionType: 'percentage',
      commissionRate: 15,
    }),
    300
  );
  assert.equal(
    deriveBasePriceFromSitePrice({
      sitePrice: 460,
      commissionType: 'fixed',
      fixedCommission: 60,
    }),
    400
  );
});

test('isSafeExternalMenuUrl blocks loopback, link-local, metadata, and private IPs', () => {
  assert.equal(isSafeExternalMenuUrl('https://kacchibhai.com/menu'), true);
  assert.equal(isSafeExternalMenuUrl('http://sultansdinebd.com/api/menu.json'), true);

  assert.equal(isSafeExternalMenuUrl('http://localhost:3000/api'), false);
  assert.equal(isSafeExternalMenuUrl('http://127.0.0.1:8080/menu'), false);
  assert.equal(isSafeExternalMenuUrl('http://169.254.169.254/latest/meta-data/'), false);
  assert.equal(isSafeExternalMenuUrl('http://192.168.1.10/menu'), false);
  assert.equal(isSafeExternalMenuUrl('http://10.0.0.5/menu'), false);
  assert.equal(isSafeExternalMenuUrl('file:///etc/passwd'), false);
  assert.equal(isSafeExternalMenuUrl('https://user:pass@example.com/menu'), false);
});

test('parseRestaurantWebsiteMenu extracts JSON feed, JSON-LD Menu, and HTML cards', () => {
  const jsonFeed = JSON.stringify({
    items: [
      {
        name: 'Basmati Mutton Kacchi (Half)',
        nameBn: 'বাসমতি খাসির কাচ্চি (হাফ)',
        category: 'Biriyani',
        price: 300,
        description: 'Classic Kacchi Bhai basmati mutton kacchi.',
        imageUrl: '/images/kacchi.jpg',
      },
      {
        name: 'Shahi Borhani',
        price: '৳70',
        category: 'Drinks',
      },
    ],
  });
  const parsedJson = parseRestaurantWebsiteMenu(jsonFeed, {
    sourceUrl: 'https://kacchibhai.com/menu',
  });
  assert.equal(parsedJson.length, 2);
  assert.equal(parsedJson[0].basePrice, 300);
  assert.equal(parsedJson[0].imageUrl, 'https://kacchibhai.com/images/kacchi.jpg');
  assert.equal(parsedJson[1].basePrice, 70);

  const jsonLdHtml = `<!doctype html><html><head><script type="application/ld+json">${JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'Menu',
    hasMenuSection: [
      {
        '@type': 'MenuSection',
        name: 'Kacchi Platters',
        hasMenuItem: [
          {
            '@type': 'MenuItem',
            name: 'Kacchi Khadok Platter',
            description: 'Includes borhani and firni',
            offers: { '@type': 'Offer', price: 440, availability: 'https://schema.org/InStock' },
          },
        ],
      },
    ],
  })}</script></head><body></body></html>`;
  const parsedLd = parseRestaurantWebsiteMenu(jsonLdHtml, {
    sourceUrl: 'https://kacchibhai.com',
  });
  assert.equal(parsedLd.length, 1);
  assert.equal(parsedLd[0].name, 'Kacchi Khadok Platter');
  assert.equal(parsedLd[0].category, 'Kacchi Platters');
  assert.equal(parsedLd[0].basePrice, 440);

  const rawHtmlCards = `<section>
    <article class="menu-card">
      <h3>Beef Jali Kabab</h3>
      <p>Spiced fried kabab</p>
      <span class="price">৳ 140</span>
    </article>
    <article class="menu-card">
      <h3>Badam Sharbat</h3>
      <span class="price">110 BDT</span>
    </article>
  </section>`;
  const parsedCards = parseRestaurantWebsiteMenu(rawHtmlCards, {
    sourceUrl: 'https://kacchibhai.com/menu',
    defaultCategory: 'Biriyani',
  });
  assert.equal(parsedCards.length, 2);
  assert.equal(parsedCards[0].basePrice, 140);
  assert.equal(parsedCards[1].basePrice, 110);
});

test('matchPartnerWebsiteFeedFallback returns updated items for Kacchi Bhai & builds merchant action email', () => {
  const feed = matchPartnerWebsiteFeedFallback('Kacchi Bhai — Banani');
  assert.ok(feed);
  assert.ok(feed.items.length >= 3);

  const pendingEmail = buildAffiliateMerchantOrderTemplate({
    origin: 'https://foodron.bd',
    orderId: 55,
    orderNumber: 'FD-1001',
    trackingUrl: 'https://foodron.bd/?track=FD-1001',
    acceptOrderUrl: 'https://foodron.bd/api/affiliate/order-action?token=abc',
    rejectOrderUrl: 'https://foodron.bd/api/affiliate/order-action?token=rej',
    dispatchDeliveryUrl: 'https://foodron.bd/api/affiliate/order-action?token=def',
    deliverOrderUrl: 'https://foodron.bd/api/affiliate/order-action?token=ghi',
    eventKind: 'new_order',
    restaurantName: 'Kacchi Bhai – Banani',
    customerName: 'Tanvir Ahmed',
    customerPhone: '+8801711112233',
    customerEmail: 'tanvir@example.com',
    deliveryArea: 'Banani',
    deliveryAddress: 'Road 11, Banani, Dhaka',
    specialInstructions: 'Extra borhani cup please',
    totalAmount: 390,
    subtotal: 345,
    deliveryFee: 45,
    affiliateBaseSubtotal: 300,
    platformCommission: 45,
    restaurantEarnings: 300,
    pricingMode: 'affiliate_markup',
    deliveryMode: 'restaurant',
    paymentMethod: 'bkash',
    paymentStatus: 'pending',
    paymentSplitMode: 'pay_after_delivery_bkash',
    status: 'pending_confirmation',
    items: [
      {
        name: 'Basmati Mutton Kacchi (Half)',
        quantity: 1,
        unitPrice: 345,
        basePrice: 300,
        lineTotal: 345,
      },
    ],
  });

  assert.equal(pendingEmail.subject, 'New FOODRON Customer Order – #FD-1001');
  assert.match(pendingEmail.html, /Accept Order/);
  assert.match(pendingEmail.html, /Reject Order/);
  assert.match(pendingEmail.html, /tanvir@example\.com/);
  assert.match(pendingEmail.html, /Extra borhani cup please/);
  assert.match(pendingEmail.html, /৳300/);
  assert.match(pendingEmail.html, /৳45/);
  assert.match(pendingEmail.html, /bKash/i);
  assert.match(pendingEmail.html, /Restaurant Own Delivery/i);

  const acceptedEmail = buildAffiliateMerchantOrderTemplate({
    origin: 'https://foodron.bd',
    orderId: 55,
    orderNumber: 'FD-1001',
    trackingUrl: 'https://foodron.bd/?track=FD-1001',
    dispatchDeliveryUrl: 'https://foodron.bd/api/affiliate/order-action?token=def',
    deliverOrderUrl: 'https://foodron.bd/api/affiliate/order-action?token=ghi',
    eventKind: 'status_update',
    restaurantName: 'Kacchi Bhai – Banani',
    customerName: 'Tanvir Ahmed',
    customerPhone: '+8801711112233',
    deliveryArea: 'Banani',
    deliveryAddress: 'Road 11, Banani, Dhaka',
    paymentMethod: 'bkash',
    totalAmount: 390,
    status: 'accepted',
  });

  assert.match(acceptedEmail.html, /Out for Delivery/);
  assert.match(acceptedEmail.html, /Mark Delivered/);
  assert.match(acceptedEmail.html, /TO: RESTAURANT OWNER/);
  assert.match(acceptedEmail.html, /Dear Kacchi Bhai – Banani Partner \(Restaurant Owner\),/);

  const adminAlertEmail = buildAffiliateMerchantOrderTemplate({
    origin: 'https://foodron.bd',
    orderId: 55,
    orderNumber: 'FD-1001',
    trackingUrl: 'https://foodron.bd/?track=FD-1001',
    eventKind: 'new_order',
    recipientRole: 'admin',
    restaurantName: 'Kacchi Bhai – Banani',
    customerName: 'Tanvir Ahmed',
    deliveryArea: 'Banani',
    paymentMethod: 'bkash',
    totalAmount: 390,
    status: 'confirmed',
  });
  assert.match(adminAlertEmail.subject, /^\[Admin Alert\] New FOODRON Customer Order – #FD-1001/);
  assert.match(adminAlertEmail.html, /TO: PLATFORM ADMIN/);
  assert.match(adminAlertEmail.html, /Dear Admin \(Foodron BD Operations\),/);
});
