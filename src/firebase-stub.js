// Пустышка вместо JS-SDK Firebase: веб-реализация @capacitor-firebase/analytics импортирует 'firebase/analytics',
// но аналитика у нас только в Android-приложении (нативный Firebase), поэтому тяжёлый пакет firebase не ставим.
export const getAnalytics = () => null;
export const logEvent = () => {};
export const setAnalyticsCollectionEnabled = () => {};
export const setConsent = () => {};
export const setUserId = () => {};
export const setUserProperties = () => {};
export const setCurrentScreen = () => {};
export const setDefaultEventParameters = () => {};
export default {};
