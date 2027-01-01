import {
  toAsciiDigits,
  validateBangladeshNid,
  validateBangladeshPhone,
} from './order-security';

export type GuideLang = 'en' | 'bn';

export type FieldGuideTone = 'guide' | 'valid' | 'warning' | 'error';

export type FieldGuideKind =
  | 'name'
  | 'phone'
  | 'email'
  | 'password'
  | 'nid'
  | 'address'
  | 'zone'
  | 'vehicle'
  | 'shopName'
  | 'itemName'
  | 'price'
  | 'discount'
  | 'percent'
  | 'coupon'
  | 'url'
  | 'number'
  | 'search'
  | 'note'
  | 'generic';

export interface FieldGuideFeedback {
  tone: FieldGuideTone;
  badge: string;
  message: string;
  fixHint?: string;
}

export interface StepGuideItem {
  id: string;
  stepNumber: number;
  title: string;
  hint: string;
  status: 'pending' | 'active' | 'done' | 'error';
  errorMessage?: string;
  targetId?: string;
}

export interface GuideProgressSummary {
  completedCount: number;
  errorCount: number;
  totalCount: number;
  percent: number;
  activeStep: StepGuideItem | null;
}

const COMMON_EMAIL_DOMAIN_TYPOS: Record<string, string> = {
  'gmial.com': 'gmail.com',
  'gamil.com': 'gmail.com',
  'gmal.com': 'gmail.com',
  'gnail.com': 'gmail.com',
  'gmail.co': 'gmail.com',
  'gmail.con': 'gmail.com',
  'yaho.com': 'yahoo.com',
  'yahooo.com': 'yahoo.com',
  'hotmial.com': 'hotmail.com',
  'outlok.com': 'outlook.com',
};

export function inferFieldGuideKind(meta: {
  type?: string | null;
  name?: string | null;
  id?: string | null;
  placeholder?: string | null;
  ariaLabel?: string | null;
  labelText?: string | null;
  inputMode?: string | null;
}): FieldGuideKind {
  const type = String(meta.type || '').toLowerCase();
  const hay = [
    meta.name,
    meta.id,
    meta.placeholder,
    meta.ariaLabel,
    meta.labelText,
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();

  if (type === 'password' || /password|পাসওয়ার্ড|পাসওয়ার্ড/.test(hay)) return 'password';
  if (type === 'email' || /email|e-mail|ইমেইল/.test(hay)) return 'email';
  if (type === 'search' || /\bsearch\b|খুঁজুন|খুজুন/.test(hay)) return 'search';
  if (type === 'url' || /website|http|logo url|image url|photo url|link/.test(hay)) return 'url';
  if (/nid|national id|পরিচয়পত্র|পরিচয়পত্র|driving license/.test(hay)) return 'nid';
  if (
    type === 'tel' ||
    /phone|mobile|contact number|মোবাইল|ফোন|01[3-9][0-9x]{4,}|\+8801/.test(hay)
  ) {
    return 'phone';
  }
  if (/coupon|promo code|voucher|কুপন|প্রোমো/.test(hay)) return 'coupon';
  if (/discount|percent|commission|vat|tax|rate\s*%|ছাড়|ছাড়|কমিশন/.test(hay)) {
    return /%|percent|rate|কমিশন/.test(hay) ? 'percent' : 'discount';
  }
  if (/price|amount|fee|budget|salary|bdt|taka|দাম|মূল্য|ফি|৳/.test(hay)) return 'price';
  if (/vehicle|bike|cycle|যানবাহন/.test(hay)) return 'vehicle';
  if (/zone|area|city|thana|জোন|এলাকা|শহর/.test(hay)) return 'zone';
  if (/address|street|road|house|flat|ঠিকানা|বাড়ি|রোড|বাসা/.test(hay)) return 'address';
  if (/restaurant name|shop name|store name|kitchen|ব্যবসার নাম|রেস্টুরেন্টের নাম|দোকানের নাম/.test(hay)) {
    return 'shopName';
  }
  if (/item name|dish name|product name|food name|খাবারের নাম|পণ্যের নাম/.test(hay)) {
    return 'itemName';
  }
  if (/full name|your name|owner name|customer name|পুরো নাম|আপনার নাম|নাম/.test(hay)) {
    return 'name';
  }
  if (/note|description|message|bio|comment|review|instruction|নোট|মন্তব্য|বিস্তারিত|নির্দেশনা/.test(hay)) {
    return 'note';
  }
  if (type === 'number' || meta.inputMode === 'numeric' || meta.inputMode === 'decimal') {
    return 'number';
  }
  return 'generic';
}

export function evaluateEmailGuide(
  rawValue: string,
  lang: GuideLang,
  required = true
): FieldGuideFeedback {
  const val = rawValue.trim();
  if (!val) {
    return {
      tone: 'guide',
      badge: lang === 'bn' ? 'ইমেইল গাইড' : 'Email Guide',
      message: required
        ? lang === 'bn'
          ? 'আপনার সচল ইমেইল লিখুন (যেমন: name@gmail.com)। লগইন ও রসিদ এখানে পাঠানো হবে।'
          : 'Enter your active email (e.g. name@gmail.com) for login and order updates.'
        : lang === 'bn'
        ? 'ঐচ্ছিক: ইমেইল দিলে অর্ডার বা আপডেট পাবেন।'
        : 'Optional: add an email to receive receipts and updates.',
    };
  }
  if (/\s/.test(val)) {
    return {
      tone: 'error',
      badge: lang === 'bn' ? 'ভুল ফরম্যাট' : 'Fix Needed',
      message:
        lang === 'bn'
          ? 'ইমেইলে স্পেস থাকতে পারবে না।'
          : 'Email addresses cannot contain spaces.',
      fixHint:
        lang === 'bn'
          ? `সঠিক উদাহরণ: ${val.replace(/\s+/g, '')}`
          : `Try removing spaces: ${val.replace(/\s+/g, '')}`,
    };
  }
  const atIdx = val.indexOf('@');
  if (atIdx === -1) {
    return {
      tone: 'error',
      badge: lang === 'bn' ? 'সঠিক করুন' : 'Fix Needed',
      message:
        lang === 'bn'
          ? 'ইমেইলে "@" চিহ্ন দিতে ভুলে গেছেন।'
          : 'Missing "@" symbol in your email address.',
      fixHint:
        lang === 'bn'
          ? `যেমন: ${val}@gmail.com`
          : `Example: ${val}@gmail.com`,
    };
  }
  const domain = val.slice(atIdx + 1).toLowerCase();
  if (!domain || !domain.includes('.') || domain.endsWith('.')) {
    return {
      tone: 'error',
      badge: lang === 'bn' ? 'সঠিক করুন' : 'Fix Needed',
      message:
        lang === 'bn'
          ? 'ইমেইলের ডোমেইন অংশটি অসম্পূর্ণ।'
          : 'The domain part after "@" looks incomplete.',
      fixHint:
        lang === 'bn'
          ? 'সঠিক উদাহরণ: name@gmail.com'
          : 'Example: name@gmail.com',
    };
  }
  if (COMMON_EMAIL_DOMAIN_TYPOS[domain]) {
    const corrected = `${val.slice(0, atIdx + 1)}${COMMON_EMAIL_DOMAIN_TYPOS[domain]}`;
    return {
      tone: 'warning',
      badge: lang === 'bn' ? 'বানান চেক করুন' : 'Check Spelling',
      message:
        lang === 'bn'
          ? `সম্ভবত ডোমেইনে বানান ভুল আছে (${domain})।`
          : `Possible typo in "${domain}".`,
      fixHint:
        lang === 'bn'
          ? `আপনি কি "${corrected}" বোঝাতে চেয়েছেন?`
          : `Did you mean "${corrected}"?`,
    };
  }
  const valid = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(val);
  if (!valid) {
    return {
      tone: 'error',
      badge: lang === 'bn' ? 'সঠিক করুন' : 'Fix Needed',
      message:
        lang === 'bn'
          ? 'সঠিক ইমেইল ফরম্যাট নয়।'
          : 'Please enter a valid email address.',
      fixHint:
        lang === 'bn'
          ? 'সঠিক উদাহরণ: tanvir@gmail.com'
          : 'Example: tanvir@gmail.com',
    };
  }
  return {
    tone: 'valid',
    badge: lang === 'bn' ? 'সঠিক আছে' : 'Looks Good',
    message:
      lang === 'bn'
        ? '✓ সঠিক ইমেইল ফরম্যাট দেওয়া হয়েছে।'
        : '✓ Valid email address.',
  };
}

export function evaluatePhoneGuide(
  rawValue: string,
  lang: GuideLang,
  required = true
): FieldGuideFeedback {
  const val = rawValue.trim();
  if (!val) {
    return {
      tone: 'guide',
      badge: lang === 'bn' ? 'ফোন গাইড' : 'Phone Guide',
      message: required
        ? lang === 'bn'
          ? '১১ সংখ্যার সচল বাংলাদেশি মোবাইল নম্বর দিন (যেমন: 01712345678)।'
          : 'Enter an 11-digit Bangladesh mobile number (e.g. 01712345678).'
        : lang === 'bn'
        ? 'ঐচ্ছিক: যোগাযোগের জন্য সচল নম্বর দিন।'
        : 'Optional: enter an active mobile number.',
    };
  }
  const check = validateBangladeshPhone(val);
  if (check.valid === false) {
    const digits = toAsciiDigits(val).replace(/\D/g, '');
    let fixHint =
      lang === 'bn'
        ? 'সঠিক ফরম্যাট: 017XXXXXXXX বা +88017XXXXXXXX'
        : 'Correct format: 017XXXXXXXX or +88017XXXXXXXX';
    if (digits.length > 0 && digits.length < 11) {
      fixHint =
        lang === 'bn'
          ? `এখন ${digits.length} সংখ্যা হয়েছে — আরও ${11 - digits.length}টি সংখ্যা দিন।`
          : `${digits.length} digits entered — add ${11 - digits.length} more digit${11 - digits.length === 1 ? '' : 's'}.`;
    } else if (!digits.startsWith('01') && !digits.startsWith('8801')) {
      fixHint =
        lang === 'bn'
          ? 'নম্বরটি 013, 014, 015, 016, 017, 018 বা 019 দিয়ে শুরু হতে হবে।'
          : 'Must start with 013, 014, 015, 016, 017, 018, or 019.';
    }
    return {
      tone: 'error',
      badge: lang === 'bn' ? 'সঠিক করুন' : 'Fix Needed',
      message:
        lang === 'bn'
          ? 'মোবাইল নম্বরটি সঠিক নয়।'
          : check.reason,
      fixHint,
    };
  }
  return {
    tone: 'valid',
    badge: lang === 'bn' ? 'সঠিক নম্বর' : 'Valid Phone',
    message:
      lang === 'bn'
        ? '✓ সচল বাংলাদেশি মোবাইল নম্বর।'
        : '✓ Valid Bangladesh mobile number.',
  };
}

export function evaluateNidGuide(
  rawValue: string,
  lang: GuideLang,
  required = true
): FieldGuideFeedback {
  const val = rawValue.trim();
  if (!val) {
    return {
      tone: 'guide',
      badge: lang === 'bn' ? 'NID গাইড' : 'NID Guide',
      message: required
        ? lang === 'bn'
          ? 'আপনার ১০, ১৩ অথবা ১৭ সংখ্যার বৈধ জাতীয় পরিচয়পত্র (NID) নম্বর লিখুন।'
          : 'Enter your 10, 13, or 17-digit Bangladesh NID number.'
        : lang === 'bn'
        ? 'ঐচ্ছিক: ১০, ১৩ বা ১৭ সংখ্যার NID নম্বর দিন।'
        : 'Optional: 10, 13, or 17-digit NID number.',
    };
  }
  const digits = toAsciiDigits(val).replace(/\D/g, '');
  const check = validateBangladeshNid(val, { required });
  if (check.valid === false) {
    const nextLen = digits.length < 10 ? 10 : digits.length < 13 ? 13 : 17;
    const fixHint =
      digits.length > 17
        ? lang === 'bn'
          ? `এখন ${digits.length} সংখ্যা হয়েছে — সর্বোচ্চ ১৭ সংখ্যা হতে পারবে।`
          : `${digits.length} digits entered — maximum is 17 digits.`
        : digits.length < 17
        ? lang === 'bn'
          ? `এখন ${digits.length} সংখ্যা হয়েছে — ${nextLen} সংখ্যার হতে আরও ${nextLen - digits.length}টি সংখ্যা লিখুন।`
          : `${digits.length} digits entered — add ${nextLen - digits.length} more for a ${nextLen}-digit NID.`
        : lang === 'bn'
        ? 'ভুল বা একই সংখ্যা বারবার ব্যবহার করা যাবে না।'
        : 'Avoid repeated or sequential dummy digits.';
    return {
      tone: 'error',
      badge: lang === 'bn' ? 'NID সঠিক করুন' : 'Fix NID',
      message: lang === 'bn' ? 'বৈধ NID নম্বর নয়।' : check.reason,
      fixHint,
    };
  }
  return {
    tone: 'valid',
    badge: lang === 'bn' ? 'বৈধ NID' : 'Valid NID',
    message:
      lang === 'bn'
        ? `✓ বৈধ ${digits.length} সংখ্যার NID নম্বর।`
        : `✓ Valid ${digits.length}-digit Bangladesh NID.`,
  };
}

export function evaluatePasswordGuide(
  rawValue: string,
  lang: GuideLang,
  required = false
): FieldGuideFeedback {
  const val = rawValue;
  if (!val) {
    return {
      tone: 'guide',
      badge: lang === 'bn' ? 'পাসওয়ার্ড গাইড' : 'Password Guide',
      message: required
        ? lang === 'bn'
          ? 'কমপক্ষে ৬ অক্ষরের পাসওয়ার্ড দিন (অক্ষর + সংখ্যা হলে নিরাপদ)।'
          : 'Use at least 6 characters (mix letters and numbers for safety).'
        : lang === 'bn'
        ? 'ঐচ্ছিক: কমপক্ষে ৬ অক্ষরের পাসওয়ার্ড সেট করতে পারেন।'
        : 'Optional: set at least 6 characters to secure your login.',
    };
  }
  if (val.length < 6) {
    const left = 6 - val.length;
    return {
      tone: 'error',
      badge: lang === 'bn' ? 'খুব ছোট' : 'Too Short',
      message:
        lang === 'bn'
          ? `আরও ${left}টি অক্ষর লিখুন (কমপক্ষে ৬ অক্ষর প্রয়োজন)।`
          : `Add ${left} more character${left === 1 ? '' : 's'} (minimum 6 required).`,
      fixHint:
        lang === 'bn'
          ? 'উদাহরণ: Foodron2026'
          : 'Example: Foodron2026',
    };
  }
  const hasDigit = /\d/.test(val);
  const hasLetter = /[a-zA-Z]/.test(val);
  if (!hasDigit || !hasLetter) {
    return {
      tone: 'warning',
      badge: lang === 'bn' ? 'মাঝারি নিরাপত্তা' : 'Fair Strength',
      message:
        lang === 'bn'
          ? 'পাসওয়ার্ড কাজ করবে, তবে অক্ষর ও সংখ্যা একসাথে দিলে আরও নিরাপদ।'
          : 'Accepted, though mixing letters and numbers is safer.',
    };
  }
  return {
    tone: 'valid',
    badge: lang === 'bn' ? 'নিরাপদ পাসওয়ার্ড' : 'Strong Password',
    message:
      lang === 'bn'
        ? '✓ ভালো ও নিরাপদ পাসওয়ার্ড।'
        : '✓ Strong and valid password.',
  };
}

export function evaluateDynamicFieldGuide(input: {
  kind: FieldGuideKind;
  value: string;
  lang: GuideLang;
  required?: boolean;
  label?: string;
  customHint?: string;
  customError?: string | null;
  customSuccess?: string | null;
  minLength?: number;
  min?: number;
  max?: number;
}): FieldGuideFeedback {
  const { kind, value, lang, required = false, label, customHint, customError, customSuccess } = input;
  const trimmed = String(value || '').trim();

  if (customError) {
    return {
      tone: 'error',
      badge: lang === 'bn' ? 'সঠিক করুন' : 'Fix Needed',
      message: customError,
    };
  }
  if (customSuccess) {
    return {
      tone: 'valid',
      badge: lang === 'bn' ? 'সঠিক আছে' : 'Ready',
      message: customSuccess,
    };
  }

  switch (kind) {
    case 'email':
      return evaluateEmailGuide(value, lang, required);
    case 'phone':
      return evaluatePhoneGuide(value, lang, required);
    case 'nid':
      return evaluateNidGuide(value, lang, required);
    case 'password':
      return evaluatePasswordGuide(value, lang, required);
    case 'name': {
      if (!trimmed) {
        return {
          tone: 'guide',
          badge: lang === 'bn' ? 'নাম গাইড' : 'Name Guide',
          message:
            customHint ||
            (lang === 'bn'
              ? 'আপনার আসল পুরো নাম লিখুন (যেমন: তানভীর আহমেদ)।'
              : 'Enter your real full name (e.g. Tanvir Ahmed).'),
        };
      }
      if (trimmed.length < 2) {
        return {
          tone: 'error',
          badge: lang === 'bn' ? 'আরও লিখুন' : 'Too Short',
          message:
            lang === 'bn'
              ? 'নামটি কমপক্ষে ২ অক্ষরের হতে হবে।'
              : 'Please enter at least 2 characters for the name.',
        };
      }
      if (/^\d+$/.test(trimmed)) {
        return {
          tone: 'error',
          badge: lang === 'bn' ? 'সঠিক করুন' : 'Fix Needed',
          message:
            lang === 'bn'
              ? 'নামে শুধু সংখ্যা দেওয়া যাবে না।'
              : 'Name cannot contain only numbers.',
          fixHint: lang === 'bn' ? 'যেমন: Tanvir Ahmed' : 'Example: Tanvir Ahmed',
        };
      }
      return {
        tone: 'valid',
        badge: lang === 'bn' ? 'সঠিক আছে' : 'Looks Good',
        message: lang === 'bn' ? '✓ নাম ঠিক আছে।' : '✓ Name looks good.',
      };
    }
    case 'address': {
      const minLen = input.minLength ?? 6;
      if (!trimmed) {
        return {
          tone: 'guide',
          badge: lang === 'bn' ? 'ঠিকানা গাইড' : 'Address Guide',
          message:
            customHint ||
            (lang === 'bn'
              ? 'বাড়ি, রোড, ফ্ল্যাট ও কাছের পরিচিত জায়গার নাম লিখুন।'
              : 'Include House, Road, Flat, and a nearby landmark for fast delivery.'),
        };
      }
      if (trimmed.length < minLen) {
        return {
          tone: 'error',
          badge: lang === 'bn' ? 'আরও বিস্তারিত দিন' : 'Add Details',
          message:
            lang === 'bn'
              ? 'রাইডারের খুঁজতে সুবিধার জন্য আরও স্পষ্ট ঠিকানা লিখুন।'
              : 'Add a bit more detail (house/road/area) so the rider finds you easily.',
          fixHint:
            lang === 'bn'
              ? 'উদাহরণ: বাসা ১২, রোড ৫, ধানমন্ডি'
              : 'Example: House 12, Road 5, Dhanmondi',
        };
      }
      return {
        tone: 'valid',
        badge: lang === 'bn' ? 'সঠিক ঠিকানা' : 'Ready',
        message: lang === 'bn' ? '✓ ঠিকানা পরিষ্কার আছে।' : '✓ Delivery address looks clear.',
      };
    }
    case 'price':
    case 'discount':
    case 'percent':
    case 'number': {
      if (!trimmed) {
        const msg =
          customHint ||
          (kind === 'percent'
            ? lang === 'bn'
              ? '০ থেকে ১০০ এর মধ্যে সংখ্যা দিন (যেমন: 15)।'
              : 'Enter a number between 0 and 100 (e.g. 15).'
            : kind === 'price'
            ? lang === 'bn'
              ? 'সঠিক টাকার পরিমাণ লিখুন (শুধু সংখ্যা, যেমন: 250)।'
              : 'Enter a valid amount in BDT (numbers only, e.g. 250).'
            : lang === 'bn'
            ? 'সঠিক সংখ্যা লিখুন।'
            : 'Enter a valid number.');
        return {
          tone: 'guide',
          badge: lang === 'bn' ? 'সংখ্যা গাইড' : 'Number Guide',
          message: msg,
        };
      }
      const num = Number(toAsciiDigits(trimmed));
      if (!Number.isFinite(num)) {
        return {
          tone: 'error',
          badge: lang === 'bn' ? 'সঠিক করুন' : 'Fix Needed',
          message:
            lang === 'bn'
              ? 'শুধু সংখ্যা লিখুন (কোনো অক্ষর নয়)।'
              : 'Please enter digits only (no letters or symbols).',
        };
      }
      const min = input.min ?? 0;
      const max = input.max ?? (kind === 'percent' ? 100 : undefined);
      if (num < min) {
        return {
          tone: 'error',
          badge: lang === 'bn' ? 'সঠিক করুন' : 'Too Low',
          message:
            lang === 'bn'
              ? `মানটি কমপক্ষে ${min} হতে হবে।`
              : `Value must be at least ${min}.`,
        };
      }
      if (max !== undefined && num > max) {
        return {
          tone: 'error',
          badge: lang === 'bn' ? 'বেশি হয়ে গেছে' : 'Too High',
          message:
            lang === 'bn'
              ? `মানটি সর্বোচ্চ ${max} হতে পারবে।`
              : `Value cannot exceed ${max}.`,
        };
      }
      return {
        tone: 'valid',
        badge: lang === 'bn' ? 'সঠিক আছে' : 'Valid',
        message: lang === 'bn' ? '✓ সঠিক সংখ্যা দেওয়া হয়েছে।' : '✓ Valid number.',
      };
    }
    case 'url': {
      if (!trimmed) {
        return {
          tone: 'guide',
          badge: lang === 'bn' ? 'লিঙ্ক গাইড' : 'Link Guide',
          message:
            customHint ||
            (lang === 'bn'
              ? 'https:// দিয়ে শুরু হওয়া সম্পূর্ণ লিঙ্ক দিন।'
              : 'Paste a full URL starting with https://.'),
        };
      }
      if (!/^(https?:\/\/|\/|data:image\/)/i.test(trimmed)) {
        return {
          tone: 'error',
          badge: lang === 'bn' ? 'লিঙ্ক ঠিক করুন' : 'Fix URL',
          message:
            lang === 'bn'
              ? 'লিঙ্কটি https:// অথবা / দিয়ে শুরু হতে হবে।'
              : 'URL should start with https:// or /.',
          fixHint:
            lang === 'bn'
              ? `উদাহরণ: https://${trimmed.replace(/^\/+/, '')}`
              : `Try: https://${trimmed.replace(/^\/+/, '')}`,
        };
      }
      return {
        tone: 'valid',
        badge: lang === 'bn' ? 'সঠিক লিঙ্ক' : 'Valid Link',
        message: lang === 'bn' ? '✓ লিঙ্কটি সঠিক ফরম্যাটে আছে।' : '✓ URL format looks good.',
      };
    }
    case 'coupon': {
      if (!trimmed) {
        return {
          tone: 'guide',
          badge: lang === 'bn' ? 'কুপন গাইড' : 'Coupon Guide',
          message:
            customHint ||
            (lang === 'bn'
              ? 'বড় হাতের কোড লিখুন, কোনো স্পেস ছাড়া (যেমন: SAVE50)।'
              : 'Use uppercase letters/numbers without spaces (e.g. SAVE50).'),
        };
      }
      if (/\s/.test(trimmed)) {
        return {
          tone: 'error',
          badge: lang === 'bn' ? 'স্পেস বাদ দিন' : 'No Spaces',
          message:
            lang === 'bn'
              ? 'কুপন কোডে স্পেস দেওয়া যাবে না।'
              : 'Coupon codes cannot contain spaces.',
          fixHint:
            lang === 'bn'
              ? `ব্যবহার করুন: ${trimmed.replace(/\s+/g, '').toUpperCase()}`
              : `Use: ${trimmed.replace(/\s+/g, '').toUpperCase()}`,
        };
      }
      return {
        tone: 'valid',
        badge: lang === 'bn' ? 'সঠিক কোড' : 'Valid Code',
        message: lang === 'bn' ? '✓ কুপন কোড ব্যবহারের জন্য প্রস্তুত।' : '✓ Coupon code is ready.',
      };
    }
    case 'shopName':
    case 'itemName': {
      if (!trimmed) {
        return {
          tone: 'guide',
          badge: kind === 'shopName'
            ? lang === 'bn' ? 'দোকানের নাম' : 'Shop Name'
            : lang === 'bn' ? 'পণ্যের নাম' : 'Item Name',
          message:
            customHint ||
            (kind === 'shopName'
              ? lang === 'bn'
                ? 'কাস্টমাররা যে নামে আপনার দোকান দেখবে সেটি লিখুন।'
                : 'Enter the public store or restaurant name customers will see.'
              : lang === 'bn'
              ? 'খাবার বা পণ্যের স্পষ্ট নাম লিখুন (যেমন: Kacchi Biryani)।'
              : 'Enter a clear dish or item name (e.g. Kacchi Biryani).'),
        };
      }
      if (trimmed.length < 2) {
        return {
          tone: 'error',
          badge: lang === 'bn' ? 'খুব ছোট' : 'Too Short',
          message: lang === 'bn' ? 'কমপক্ষে ২ অক্ষর লিখুন।' : 'Please enter at least 2 characters.',
        };
      }
      return {
        tone: 'valid',
        badge: lang === 'bn' ? 'সঠিক আছে' : 'Ready',
        message: lang === 'bn' ? '✓ নামটি প্রস্তুত।' : '✓ Looks clear and ready.',
      };
    }
    case 'search':
      return {
        tone: 'guide',
        badge: lang === 'bn' ? 'সার্চ গাইড' : 'Search Tip',
        message:
          customHint ||
          (lang === 'bn'
            ? 'নাম, এলাকা বা খাবারের ধরন লিখে দ্রুত খুঁজুন।'
            : 'Type a name, area, or dish keyword to filter instantly.'),
      };
    case 'zone':
      return trimmed
        ? {
            tone: 'valid',
            badge: lang === 'bn' ? 'জোন সেট' : 'Zone Set',
            message:
              lang === 'bn'
                ? `✓ নির্বাচিত এলাকা: ${trimmed}`
                : `✓ Selected zone: ${trimmed}`,
          }
        : {
            tone: 'guide',
            badge: lang === 'bn' ? 'জোন গাইড' : 'Zone Guide',
            message:
              customHint ||
              (lang === 'bn'
                ? 'আপনার কাজের এলাকা নির্বাচন করুন বা ম্যাপে পিন করুন।'
                : 'Pick your operating area from the list or pin on the map.'),
          };
    case 'vehicle':
      return trimmed
        ? {
            tone: 'valid',
            badge: lang === 'bn' ? 'সিলেক্টেড' : 'Selected',
            message:
              lang === 'bn'
                ? `✓ যানবাহন: ${trimmed}`
                : `✓ Vehicle: ${trimmed}`,
          }
        : {
            tone: 'guide',
            badge: lang === 'bn' ? 'যানবাহন গাইড' : 'Vehicle Guide',
            message:
              customHint ||
              (lang === 'bn'
                ? 'ডেলিভারির জন্য আপনার যানবাহন (Cycle/Motorbike) নির্বাচন করুন।'
                : 'Select your delivery vehicle (Cycle, Motorbike, etc.).'),
          };
    default:
      if (customHint) {
        return {
          tone: trimmed ? 'valid' : 'guide',
          badge: label || (lang === 'bn' ? 'সহায়তা নোট' : 'Quick Guide'),
          message: trimmed
            ? lang === 'bn'
              ? `✓ পূরণ করা হয়েছে। ${customHint}`
              : `✓ Filled. ${customHint}`
            : customHint,
        };
      }
      return {
        tone: required && !trimmed ? 'guide' : trimmed ? 'valid' : 'guide',
        badge: label || (lang === 'bn' ? 'ফিল্ড গাইড' : 'Field Guide'),
        message: trimmed
          ? lang === 'bn'
            ? '✓ তথ্য দেওয়া হয়েছে। পরের ধাপে যেতে পারেন।'
            : '✓ Value entered. Move to the next step.'
          : required
          ? lang === 'bn'
            ? 'এই ঘরটি পূরণ করা আবশ্যক।'
            : 'This field is required before continuing.'
          : lang === 'bn'
          ? 'প্রয়োজন অনুযায়ী তথ্য লিখুন (ঐচ্ছিক)।'
          : 'Optional field — fill in if needed.',
      };
  }
}

export function computeGuideProgress(steps: readonly StepGuideItem[]): GuideProgressSummary {
  const totalCount = steps.length;
  if (totalCount === 0) {
    return { completedCount: 0, errorCount: 0, totalCount: 0, percent: 0, activeStep: null };
  }
  const completedCount = steps.filter((s) => s.status === 'done').length;
  const errorCount = steps.filter((s) => s.status === 'error').length;
  const activeStep =
    steps.find((s) => s.status === 'error') ||
    steps.find((s) => s.status === 'active') ||
    steps.find((s) => s.status === 'pending') ||
    null;
  const percent = Math.round((completedCount / totalCount) * 100);
  return { completedCount, errorCount, totalCount, percent, activeStep };
}

export function formatStepLabel(stepNumber: number, lang: GuideLang): string {
  if (lang === 'bn') {
    const bnDigits = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
    const converted = String(stepNumber)
      .split('')
      .map((ch) => bnDigits[Number(ch)] ?? ch)
      .join('');
    return `ধাপ ${converted}`;
  }
  return `STEP ${stepNumber}`;
}
