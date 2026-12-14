import { createApp } from 'vue';
import { createShadowRootUi } from 'wxt/utils/content-script-ui/shadow-root';
import { logger } from '@/src/shared/logger';
import { SensorinPortClient } from '@/src/shared/messaging';
import '@/src/styles/base.css';
import { startContentInterceptor } from './interceptor';
import OverlayRoot from './ui/OverlayRoot.vue';

export default defineContentScript({
  matches: ['<all_urls>'],
  runAt: 'document_start',
  cssInjectionMode: 'ui',

  async main(ctx) {
    const client = new SensorinPortClient();
    const stopInterceptor = startContentInterceptor(client);

    const ui = await createShadowRootUi(ctx, {
      name: 'sensorin-overlay',
      position: 'overlay',
      zIndex: 2147483647,
      onMount(container) {
        const app = createApp(OverlayRoot);
        app.mount(container);
        return app;
      },
      onRemove(app) {
        app?.unmount();
      },
    });

    ui.mount();

    ctx.onInvalidated(() => {
      stopInterceptor();
      client.disconnect();
    });

    logger.info('Content', 'Sensorin Content Interceptor & Shadow UI aktif.');
  },
});
