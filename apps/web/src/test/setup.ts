import { afterEach } from 'vitest';
import { cleanup } from '@testing-library/react';
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from '../i18n/en.json';
import fr from '../i18n/fr.json';
import ar from '../i18n/ar.json';

// Initialize i18n for tests with real resources (deterministic, no browser detector).
void i18n.use(initReactI18next).init({
  resources: {
    en: { translation: en },
    fr: { translation: fr },
    ar: { translation: ar },
  },
  lng: 'en',
  fallbackLng: 'en',
  supportedLngs: ['fr', 'en', 'ar'],
  interpolation: { escapeValue: false },
} as never);

// Without Vitest's globals, Testing Library cannot register its own
// automatic cleanup; do it explicitly so each test starts from an
// empty document.
afterEach(() => {
  cleanup();
});

// jsdom does not implement the native dialog methods used by ConfirmDialog.
if (typeof HTMLDialogElement !== 'undefined') {
  if (!HTMLDialogElement.prototype.showModal) {
    HTMLDialogElement.prototype.showModal = function showModal() {
      this.open = true;
    };
  }
  if (!HTMLDialogElement.prototype.close) {
    HTMLDialogElement.prototype.close = function close() {
      this.open = false;
    };
  }
}
