import { render, type RenderOptions } from "@testing-library/react";
import { createInstance } from "i18next";
import { I18nextProvider, initReactI18next } from "react-i18next";
import type { ReactElement, ReactNode } from "react";

import en from "../i18n/locales/en.json";

// A standalone i18n instance for tests: English resources, initialised
// synchronously, and without the browser language detector so tests don't
// depend on localStorage or navigator language. Components that call
// useTranslation() get the real English strings.
const testI18n = createInstance();
void testI18n.use(initReactI18next).init({
  lng: "en",
  fallbackLng: "en",
  resources: { en: { translation: en } },
  interpolation: { escapeValue: false },
});

function Providers({ children }: { children: ReactNode }) {
  return <I18nextProvider i18n={testI18n}>{children}</I18nextProvider>;
}

/** render() wrapped in the app's i18n provider, for component tests. */
export function renderWithProviders(ui: ReactElement, options?: RenderOptions) {
  return render(ui, { wrapper: Providers, ...options });
}

export { testI18n };
