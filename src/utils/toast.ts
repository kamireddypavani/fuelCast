// src/utils/toast.ts
import { message, notification } from 'antd';

message.config({
  top: 72,
  duration: 3.5,
  maxCount: 4,
});

export const showToast = {
  success(text: string, description?: string) {
    if (description) {
      notification.success({ message: text, description, placement: 'topRight', duration: 4 });
    } else {
      void message.success(text);
    }
  },
  error(text: string, description?: string) {
    if (description) {
      notification.error({ message: text, description, placement: 'topRight', duration: 5 });
    } else {
      void message.error(text);
    }
  },
  warning(text: string, description?: string) {
    if (description) {
      notification.warning({ message: text, description, placement: 'topRight', duration: 4.5 });
    } else {
      void message.warning(text);
    }
  },
  info(text: string, description?: string) {
    if (description) {
      notification.info({ message: text, description, placement: 'topRight', duration: 4 });
    } else {
      void message.info(text);
    }
  },
};

