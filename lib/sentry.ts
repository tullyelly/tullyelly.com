import { withoutStoneReport } from "./stone-privacy";
import { buildInfo } from "@/lib/build-info";
import { getSentry, isSentryEnabled } from "@/lib/safeSentry";

export async function initSentry() {
  if (!isSentryEnabled) return;
  const Sentry = await getSentry();
  if (!Sentry) return;
  Sentry.init({
    dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
    tracesSampleRate: 1,
    beforeSend: withoutStoneReport,
    beforeSendTransaction: withoutStoneReport,
    beforeBreadcrumb: withoutStoneReport,
    release: buildInfo.commit,
    environment: process.env.VERCEL_ENV || process.env.NODE_ENV,
    integrations: (integrations: Array<{ name?: string }>) =>
      integrations.filter((i) => i.name !== "Prisma"),
  });
}

export const captureException = (...args: any[]) => {
  if (!isSentryEnabled) return;
  getSentry().then((S) => S?.captureException(...args));
};
