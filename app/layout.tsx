import type { Metadata } from "next";
import {
  Anton,
  Space_Mono,
  Space_Grotesk,
} from "next/font/google";
import "./globals.css";
import { Navbar, MobileTabBar, Footer, MobileActionProvider } from "@/src/core/components/layout";
import { getDemoCredentials } from "@/src/core/auth/demo-account";
import { HideOnAdmin } from "@/src/core/components/layout/HideOnAdmin";
import { SkipLink, SKIP_TARGET_ID } from "@/src/core/components/layout/SkipLink";
import { I18nProvider } from "@/src/core/i18n";
import { getLocale } from "@/src/core/i18n/server";
import { Analytics } from "@vercel/analytics/next";

const anton = Anton({ variable: "--font-anton", weight: "400", subsets: ["latin"], display: "swap" });
const spaceMono = Space_Mono({ variable: "--font-space-mono", weight: ["400", "700"], subsets: ["latin"], display: "swap" });
const spaceGrotesk = Space_Grotesk({ variable: "--font-space-grotesk", weight: ["400", "500", "600", "700"], subsets: ["latin"], display: "swap" });

const fontVariables = [
  anton.variable,
  spaceMono.variable,
  spaceGrotesk.variable,
].join(" ");

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const isEn = locale === "en";
  const title = isEn
    ? "RITUAL — Your concert logbook"
    : "RITUAL — Tu agenda de recitales";
  const description = isEn
    ? "Concert logbook platform: schedules, tours, ticket stubs, and live memories."
    : "Plataforma de gestión de recitales: itinerarios, giras y memoria en vivo.";

  return {
    metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"),
    title: {
      default: title,
      template: "%s | RITUAL",
    },
    description,
    applicationName: "RITUAL",
    appleWebApp: { capable: true, statusBarStyle: "black-translucent", title: "RITUAL" },
    icons: { apple: "/icons/apple-touch-icon.png" },
    openGraph: {
      title,
      description,
      type: "website",
      siteName: "RITUAL",
      locale: isEn ? "en_US" : "es_AR",
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
    },
  };
}

import { getViewer } from "@/src/core/auth/session";
import { shouldShowOnboarding } from "@/src/core/auth/onboarding";

import { GraphQLProvider } from "@/src/graphql/provider";
import { findProfile } from "@/src/domains/auth/service";
import dynamic from "next/dynamic";
import { PwaProvider } from "@/src/core/components/pwa/PwaProvider";

const OnboardingTour = dynamic(() =>
  import("@/src/domains/auth/components").then((m) => m.OnboardingTour)
);
const OutboxSync = dynamic(() =>
  import("@/src/domains/expenses/components").then((m) => m.OutboxSync)
);
const DemoBar = dynamic(() =>
  import("@/src/core/components/layout/DemoBar").then((m) => m.DemoBar)
);
import { loadBandaAction } from "@/src/domains/events/show-tonight.server";
import { hasUserAttendedShow } from "@/src/domains/events/attendance-data";
import { countMyUnreadNotifications } from "@/src/domains/notifications/service";
import { PwaInstallNudge } from "@/src/core/components/pwa/PwaInstallNudge";

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const viewer = await getViewer();
  const user = viewer.user;
  const isDemo = viewer.kind === 'anonymous';
  const demoLogin = isDemo && getDemoCredentials() !== null;

  // Resuelto acá, server-side, en vez de que el tour dispare su propia query
  // al montar: evita el flash de "nada" mientras esa query resuelve, y a un
  // visitante sin sesión no le cuesta ni siquiera la consulta a profiles.
  //
  // La banda de "Tu entrada de hoy" (issue #82) se resuelve en paralelo con
  // el mismo user.id ya validado más arriba — loadBandaAction nunca vuelve a
  // llamar a auth.getUser() (R1-002).
  const [profile, bandaAction, unreadNotifications, hasAttendedShow, locale] = await Promise.all([
    user ? findProfile(user.id) : Promise.resolve(null),
    loadBandaAction(user?.id ?? null),
    user ? countMyUnreadNotifications() : Promise.resolve(0),
    user ? hasUserAttendedShow(user.id) : Promise.resolve(false),
    getLocale(),
  ]);
  const showOnboarding = shouldShowOnboarding(user, profile);

  return (
    <html lang={locale} className="dark" data-demo={isDemo ? 'true' : undefined}>
      <body className={`${fontVariables} antialiased font-sans`}>
        <I18nProvider initialLocale={locale}>
        <PwaProvider>
          <GraphQLProvider>
            {user && <OutboxSync userId={user.id} />}
            <MobileActionProvider>
              <SkipLink />
              <HideOnAdmin>
                <Navbar user={user} unreadNotifications={unreadNotifications} />
              </HideOnAdmin>
              <div id={SKIP_TARGET_ID} tabIndex={-1}>{children}</div>
              <HideOnAdmin>
              <Footer />
              {isDemo && (
                <div className="hidden md:block fixed inset-x-0 bottom-0 z-40">
                  <DemoBar demoLogin={demoLogin} />
                </div>
              )}
              <MobileTabBar user={user} bandaAction={bandaAction} demo={isDemo} demoLogin={demoLogin} />
              </HideOnAdmin>
              {showOnboarding && <OnboardingTour />}
              <PwaInstallNudge hasAttendedShow={hasAttendedShow} />
            </MobileActionProvider>
          </GraphQLProvider>
        </PwaProvider>
        </I18nProvider>
        <Analytics />
      </body>
    </html>
  );
}
