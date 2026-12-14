import { defineConfig } from 'wxt';
export default defineConfig({
  modules: ['@wxt-dev/module-vue'],
  srcDir: '.',
  manifest: {
    name: 'Sensorin',
    description:
      'Deteksi & sensor otomatis NIK, KK, kredensial, dan data sensitif pada screenshot secara lokal di browser.',
    icons: {
      16: 'icon/16.png',
      32: 'icon/32.png',
      48: 'icon/48.png',
      128: 'icon/128.png',
    },
    options_ui: {
      open_in_tab: true,
    },
    permissions: [
      'storage',
      'unlimitedStorage',
      'offscreen',
      'notifications',
      'activeTab',
    ],
    content_security_policy: {
      extension_pages: "script-src 'self' 'wasm-unsafe-eval'; object-src 'self';",
    },
    web_accessible_resources: [
      {
        resources: ['ocr/*', 'qr/*', 'fonts/*', 'vision/*'],
        matches: ['<all_urls>'],
      },
    ],
  },
});
