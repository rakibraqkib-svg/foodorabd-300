import type { Lang, NotificationItem } from '../types/marketplace';

export type NotificationFilterTab = 'all' | 'unread' | 'order' | 'system';

export const BROWSER_PUSH_STORAGE_KEY = 'foodora_bd_browser_push_v1';

export function filterNotificationsByTab(
  items: NotificationItem[],
  tab: NotificationFilterTab
): NotificationItem[] {
  if (!Array.isArray(items)) return [];
  switch (tab) {
    case 'unread':
      return items.filter((n) => !n.isRead);
    case 'order':
      return items.filter((n) => n.type === 'order');
    case 'system':
      return items.filter((n) => n.type !== 'order');
    case 'all':
    default:
      return items;
  }
}

export function getNotificationTypeLabel(type: NotificationItem['type'] | string, lang: Lang): string {
  switch (type) {
    case 'order':
      return lang === 'bn' ? 'অর্ডার' : 'Order';
    case 'promo':
      return lang === 'bn' ? 'অফার' : 'Offer';
    case 'system':
    default:
      return lang === 'bn' ? 'সিস্টেম' : 'System';
  }
}

export function parseBrowserPushPreference(raw: string | null | undefined): boolean {
  return raw === 'true';
}

export function buildRestaurantStatusNotification(opts: {
  restaurantName: string;
  nextStatus: string;
  previousStatus: string;
}): { title: string; message: string } | null {
  const next = String(opts.nextStatus || '').trim().toLowerCase();
  const prev = String(opts.previousStatus || '').trim().toLowerCase();
  if (!next || next === prev) return null;

  if (next === 'approved') {
    return {
      title: `Restaurant Approved · ${opts.restaurantName}`,
      message: `${opts.restaurantName} is now approved and live on Foodron BD! Upload menu items and keep your store Open to receive orders.`,
    };
  }
  if (next === 'rejected') {
    return {
      title: `Application Update · ${opts.restaurantName}`,
      message: `Your restaurant application for ${opts.restaurantName} was rejected. Please contact Admin via Message Admin for details.`,
    };
  }
  if (next === 'suspended') {
    return {
      title: `Store Suspended · ${opts.restaurantName}`,
      message: `${opts.restaurantName} has been temporarily suspended by Admin. Check Message Admin for resolution steps.`,
    };
  }
  if (next === 'pending') {
    return {
      title: `Store Under Review · ${opts.restaurantName}`,
      message: `${opts.restaurantName} status was set back to Pending review by Admin.`,
    };
  }
  return null;
}

export function buildPayoutNotificationForOwner(opts: {
  restaurantName: string;
  amount: number;
  status: 'paid' | 'rejected';
  referenceId?: string;
}): { title: string; message: string } {
  const formattedAmt = `৳${Number(opts.amount || 0).toLocaleString('en-US')}`;
  if (opts.status === 'paid') {
    const refPart = opts.referenceId ? ` (Ref: ${opts.referenceId})` : '';
    return {
      title: `Payout Sent · ${formattedAmt}`,
      message: `Admin approved and disbursed ${formattedAmt} for ${opts.restaurantName}${refPart}.`,
    };
  }
  return {
    title: `Payout Rejected · ${formattedAmt}`,
    message: `Your payout request of ${formattedAmt} for ${opts.restaurantName} was rejected. Message Admin for details.`,
  };
}

export function buildReviewNotificationForOwner(opts: {
  restaurantName: string;
  customerName: string;
  rating: number;
  comment: string;
}): { title: string; message: string } {
  const snippet = String(opts.comment || '').trim().slice(0, 100);
  return {
    title: `New ${opts.rating}★ Review · ${opts.restaurantName}`,
    message: `${opts.customerName || 'A customer'} rated ${opts.rating}/5: "${snippet}"`,
  };
}
