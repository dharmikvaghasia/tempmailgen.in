declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

const GA4_ID_RE = /^G-[A-Z0-9]{6,14}$/;
const DEFAULT_GA4_MEASUREMENT_ID = 'G-3C5D5CHW62';
let initialized = false;

export function getGa4MeasurementId(): string | null {
  const raw = (
    import.meta.env.VITE_GA4_MEASUREMENT_ID ||
    DEFAULT_GA4_MEASUREMENT_ID
  ).trim().toUpperCase();
  return GA4_ID_RE.test(raw) ? raw : null;
}

export function initGa4(): void {
  if (initialized || typeof window === 'undefined') return;
  const measurementId = getGa4MeasurementId();
  if (!measurementId) return;

  initialized = true;
  window.dataLayer = window.dataLayer || [];
  window.gtag = function gtag(...args: unknown[]) {
    window.dataLayer?.push(args);
  };
  window.gtag('js', new Date());
  window.gtag('config', measurementId, {
    send_page_view: false,
    anonymize_ip: true,
  });

  const script = document.createElement('script');
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(measurementId)}`;
  script.referrerPolicy = 'strict-origin-when-cross-origin';
  document.head.appendChild(script);
}

export function trackPageView(path: string, title: string): void {
  if (typeof window === 'undefined' || !window.gtag) return;
  const measurementId = getGa4MeasurementId();
  if (!measurementId) return;
  window.gtag('event', 'page_view', {
    page_path: path,
    page_title: title,
    page_location: window.location.href,
  });
}
