import React from 'react';
import type { Metadata } from 'next';
import '../styles/globals.css';
import '../styles/admin.css';
import { ProviderAuth } from '../hooks/useAuth';
import ToasterProvider from '../hooks/toastProvider';
import ProgressBarProvider from '../hooks/progressBar';
import Providers from '../redux/providers';
import { BoldFont, MontserratFont, LoraFont, RalewayFont } from '../utils/customFonts';
import { SpeedInsights } from '@vercel/speed-insights/next';
import { Analytics } from '@vercel/analytics/react';
import OnboardingChecker from '../components/OnboardingChecker';
import WeeklyPathNavigator from '../components/WeeklyPathNavigator/WeeklyPathNavigator';
import PostHogProvider from '../components/analytics/PostHogProvider';
import { globalSiteMetadata } from '../lib/siteMetadata';
import OAuthSessionBridge from '../components/auth/OAuthSessionBridge';

export const metadata: Metadata = globalSiteMetadata;

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="es">
      <head>
        <link rel="preconnect" href="https://res.cloudinary.com" crossOrigin="anonymous" />
        <link rel="dns-prefetch" href="https://res.cloudinary.com" />
        <link rel="preconnect" href="https://i.vimeocdn.com" crossOrigin="anonymous" />
        <link rel="dns-prefetch" href="https://i.vimeocdn.com" />
      </head>
      <body
        className={`${BoldFont.variable} ${MontserratFont.variable} ${LoraFont.variable} ${RalewayFont.variable}`}
      >
        <ProviderAuth>
          <OAuthSessionBridge />
          <Providers>
            <ToasterProvider>
              <ProgressBarProvider>
                <PostHogProvider>
                  <OnboardingChecker />
                  {children}
                  <WeeklyPathNavigator />
                </PostHogProvider>
              </ProgressBarProvider>
            </ToasterProvider>
          </Providers>
        </ProviderAuth>
        <SpeedInsights />
        <Analytics />
      </body>
    </html>
  );
}
