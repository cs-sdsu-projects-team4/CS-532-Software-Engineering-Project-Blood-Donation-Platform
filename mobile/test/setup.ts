// api.ts reads EXPO_PUBLIC_API_BASE_URL at import time, so it must be set before
// any test module is imported. This setup file runs first.
process.env.EXPO_PUBLIC_API_BASE_URL = "http://test.local/api";
