import type { Lang } from '../types/marketplace';

export type ActiveBannerStepState = 'done' | 'active' | 'pending';

export interface ActiveBannerStep {
  label: string;
  state: ActiveBannerStepState;
}

export interface ActiveOrderBannerState {
  status: string;
  progressPercent: number;
  headline: string;
  etaMinutes: number | null;
  etaSubLabel: string;
  steps: [ActiveBannerStep, ActiveBannerStep, ActiveBannerStep];
}

export interface UnifiedOrderEtaBreakdown {
  totalMinutes: number;
  prepMinutes: number;
  deliveryMinutes: number;
  includesPrep: boolean;
}

export function computeUnifiedOrderEtaBreakdown(params: {
  status?: string | null;
  storedEstimatedMinutes?: number | null;
  routeDrivingMinutes?: number | null;
  fallbackEtaMinutes?: number | null;
}): UnifiedOrderEtaBreakdown {
  const status = String(params.status || '').trim().toLowerCase() || 'pending_confirmation';
  if (status === 'delivered' || status === 'cancelled' || status === 'rejected') {
    return {
      totalMinutes: 0,
      prepMinutes: 0,
      deliveryMinutes: 0,
      includesPrep: false,
    };
  }

  const routeMins =
    typeof params.routeDrivingMinutes === 'number' &&
    Number.isFinite(params.routeDrivingMinutes) &&
    params.routeDrivingMinutes > 0
      ? Math.max(1, Math.round(params.routeDrivingMinutes))
      : null;

  const fallbackMins =
    typeof params.fallbackEtaMinutes === 'number' &&
    Number.isFinite(params.fallbackEtaMinutes) &&
    params.fallbackEtaMinutes > 0
      ? Math.max(1, Math.round(params.fallbackEtaMinutes))
      : null;

  const storedMins =
    typeof params.storedEstimatedMinutes === 'number' &&
    Number.isFinite(params.storedEstimatedMinutes) &&
    params.storedEstimatedMinutes > 0
      ? Math.max(1, Math.round(params.storedEstimatedMinutes))
      : null;

  const deliveryMinutes = routeMins ?? fallbackMins ?? Math.min(8, storedMins ?? 6);

  if (status === 'picked_up' || status === 'on_the_way') {
    return {
      totalMinutes: deliveryMinutes,
      prepMinutes: 0,
      deliveryMinutes,
      includesPrep: false,
    };
  }

  const baselineTotal = storedMins ?? Math.max(deliveryMinutes + 12, fallbackMins ?? 17);
  const rawPrepGap = Math.max(0, baselineTotal - deliveryMinutes);

  let prepMinutes: number;
  if (status === 'ready' || status === 'rider_assigned') {
    prepMinutes = rawPrepGap > 0 ? Math.min(rawPrepGap, 4) : 4;
  } else if (status === 'preparing') {
    prepMinutes = rawPrepGap > 0 ? Math.min(rawPrepGap, 9) : 9;
  } else if (status === 'accepted') {
    prepMinutes = rawPrepGap > 0 ? Math.min(rawPrepGap, 12) : 12;
  } else {
    prepMinutes = rawPrepGap > 0 ? rawPrepGap : 14;
  }

  return {
    totalMinutes: prepMinutes + deliveryMinutes,
    prepMinutes,
    deliveryMinutes,
    includesPrep: prepMinutes > 0,
  };
}

export function getActiveOrderBannerState(params: {
  status?: string | null;
  estimatedMinutes?: number | null;
  lang: Lang;
}): ActiveOrderBannerState {
  const { lang } = params;
  const rawStatus = String(params.status || '').trim().toLowerCase();
  const status = rawStatus || 'pending_confirmation';

  const rawEta =
    typeof params.estimatedMinutes === 'number' &&
    Number.isFinite(params.estimatedMinutes) &&
    params.estimatedMinutes > 0
      ? Math.max(1, Math.round(params.estimatedMinutes))
      : null;

  const prepAndDeliverySub =
    lang === 'bn' ? 'রান্না ও ডেলিভারি সহ' : 'Prep + delivery est.';
  const rideOnlySub =
    lang === 'bn' ? 'রাইডার ডেলিভারি সময়' : 'Live rider ETA';

  if (status === 'delivered') {
    return {
      status,
      progressPercent: 100,
      headline: lang === 'bn' ? 'অর্ডার ডেলিভারি সম্পন্ন' : 'Order Delivered',
      etaMinutes: null,
      etaSubLabel: lang === 'bn' ? 'সম্পন্ন' : 'Completed',
      steps: [
        { label: lang === 'bn' ? 'নিশ্চিত' : 'Confirmed', state: 'done' },
        { label: lang === 'bn' ? 'রাইডার পথে' : 'On the way', state: 'done' },
        { label: lang === 'bn' ? 'ডেলিভার্ড' : 'Delivered', state: 'done' },
      ],
    };
  }

  if (status === 'picked_up' || status === 'on_the_way') {
    return {
      status,
      progressPercent: 78,
      headline: lang === 'bn' ? 'রাইডার ডেলিভারির পথে' : 'Rider on the Way',
      etaMinutes: rawEta,
      etaSubLabel: rideOnlySub,
      steps: [
        { label: lang === 'bn' ? 'নিশ্চিত' : 'Confirmed', state: 'done' },
        { label: lang === 'bn' ? 'রাইডার পথে' : 'On the way', state: 'active' },
        { label: lang === 'bn' ? 'ডেলিভার্ড' : 'Delivered', state: 'pending' },
      ],
    };
  }

  if (status === 'ready' || status === 'rider_assigned') {
    return {
      status,
      progressPercent: 60,
      headline: lang === 'bn' ? 'পিকআপের জন্য প্রস্তুত' : 'Ready for Rider Pickup',
      etaMinutes: rawEta,
      etaSubLabel: prepAndDeliverySub,
      steps: [
        { label: lang === 'bn' ? 'নিশ্চিত' : 'Confirmed', state: 'done' },
        { label: lang === 'bn' ? 'পিকআপ প্রস্তুত' : 'Ready', state: 'active' },
        { label: lang === 'bn' ? 'ডেলিভার্ড' : 'Delivered', state: 'pending' },
      ],
    };
  }

  if (status === 'preparing') {
    return {
      status,
      progressPercent: 46,
      headline: lang === 'bn' ? 'আপনার খাবার প্রস্তুত হচ্ছে' : 'Preparing Your Order',
      etaMinutes: rawEta,
      etaSubLabel: prepAndDeliverySub,
      steps: [
        { label: lang === 'bn' ? 'নিশ্চিত' : 'Confirmed', state: 'done' },
        { label: lang === 'bn' ? 'প্রস্তুত হচ্ছে' : 'Preparing', state: 'active' },
        { label: lang === 'bn' ? 'ডেলিভার্ড' : 'Delivered', state: 'pending' },
      ],
    };
  }

  if (status === 'confirmed' || status === 'accepted') {
    return {
      status,
      progressPercent: 32,
      headline: lang === 'bn' ? 'অর্ডার নিশ্চিত হয়েছে' : 'Order Confirmed',
      etaMinutes: rawEta,
      etaSubLabel: prepAndDeliverySub,
      steps: [
        { label: lang === 'bn' ? 'নিশ্চিত' : 'Confirmed', state: 'active' },
        { label: lang === 'bn' ? 'রাইডার পথে' : 'On the way', state: 'pending' },
        { label: lang === 'bn' ? 'ডেলিভার্ড' : 'Delivered', state: 'pending' },
      ],
    };
  }

  // pending_confirmation or default fallback
  return {
    status,
    progressPercent: 16,
    headline: lang === 'bn' ? 'অর্ডার অনুমোদনের অপেক্ষায়' : 'Awaiting Confirmation',
    etaMinutes: rawEta,
    etaSubLabel: prepAndDeliverySub,
    steps: [
      { label: lang === 'bn' ? 'অর্ডার হয়েছে' : 'Placed', state: 'active' },
      { label: lang === 'bn' ? 'রাইডার পথে' : 'On the way', state: 'pending' },
      { label: lang === 'bn' ? 'ডেলিভার্ড' : 'Delivered', state: 'pending' },
    ],
  };
}
