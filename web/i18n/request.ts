import { getRequestConfig } from 'next-intl/server';
import { cookies } from 'next/headers';

export default getRequestConfig(async () => {
  const cookieStore = await cookies();
  // Bangla first: most of our users read Bangla; English is one tap away.
  const rawLocale = cookieStore.get('NEXT_LOCALE')?.value;
  const locale = rawLocale === 'en' ? 'en' : 'bn';

  return {
    locale,
    messages: (await import(`../messages/${locale}.json`)).default,
    timeZone: 'Asia/Dhaka', // Default timezone for formatting
  };
});
