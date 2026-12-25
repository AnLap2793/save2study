import { defineConfig } from 'wxt';
import preact from '@preact/preset-vite';

export default defineConfig({
  srcDir: '.',
  vite: () => ({
    plugins: [preact()],
  }),
  manifest: {
    name: 'save2study',
    description: 'Bôi đen để dịch và lưu từ mới kèm ngữ cảnh để học.',
    permissions: ['storage', 'unlimitedStorage', 'alarms', 'contextMenus'],
    // Host cố định của provider mặc định; base URL tùy chỉnh xin quyền lúc chạy.
    host_permissions: ['https://translate.googleapis.com/*', 'https://api.openai.com/*'],
    optional_host_permissions: ['<all_urls>'],
    commands: {
      'translate-selection': {
        suggested_key: { default: 'Alt+S' },
        description: 'Dịch và lưu vùng đang bôi đen',
      },
    },
    action: { default_title: 'save2study — từ đã lưu' },
  },
});
