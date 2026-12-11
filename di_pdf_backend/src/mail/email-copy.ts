import { EmailLanguage } from './email.types';

/** Words for one access level, inside a sentence ("edit") and on a badge ("Can edit"). */
interface AccessWords {
  verb: string;
  label: string;
}

/** Everything the notification emails say, per language. Names are escaped by the templates, not here. */
export interface EmailCopy {
  locale: string;
  hello: (name: string) => string;
  someone: string;
  formerUser: string;
  andOthers: (name: string, others: number) => string;
  document: string;
  access: Record<string, AccessWords>;
  page: (page: number) => string;
  fallback: string;
  footer: { notifications: string; settings: string; unsubscribe: string };
  buttons: {
    open: string;
    openNote: string;
    reviewTrash: string;
    changePassword: string;
    resetPassword: string;
    viewAll: string;
  };
  reasons: {
    shared: string;
    access: string;
    mention: string;
    activity: string;
    trash: string;
    security: string;
    summary: string;
  };
  shared: { subject: (actor: string, file: string) => string; headline: (actor: string, verb: string) => string };
  accessChanged: {
    subject: (actor: string, file: string) => string;
    headline: (actor: string) => string;
    label: string;
  };
  accessRemoved: { subject: (actor: string, file: string) => string; headline: (actor: string) => string };
  mention: { subject: (actor: string, file: string) => string; headline: (actor: string) => string };
  activity: { subject: (actor: string, file: string) => string; headline: (actor: string, count: number) => string };
  firstOpen: { subject: (actor: string, file: string) => string; headline: (actor: string) => string };
  trashExpiring: { subject: (count: number, date: string) => string; more: (count: number) => string };
  signIn: {
    subject: string;
    headline: string;
    device: string;
    method: string;
    methods: Record<string, string>;
    time: string;
    advice: string;
  };
  passwordChanged: { subject: string; headline: string; advice: string };
  summary: {
    subject: (weekly: boolean) => string;
    headline: (since: string) => string;
    activity: (actor: string, count: number) => string;
    firstOpen: (actor: string) => string;
    moreLines: (count: number) => string;
    moreFiles: (count: number) => string;
  };
}

const plural = (count: number, one: string, other: string) => (count === 1 ? one : other);

const EN: EmailCopy = {
  locale: 'en-GB',
  hello: (name) => `Hello ${name},`,
  someone: 'Someone',
  formerUser: 'A former user',
  andOthers: (name, others) => `${name} and ${others} ${plural(others, 'other', 'others')}`,
  document: 'Document',
  access: { Edit: { verb: 'edit', label: 'Can edit' }, View: { verb: 'view', label: 'Can view' } },
  page: (page) => `Page ${page}`,
  fallback: 'If the button does not work, paste this link into your browser:',
  footer: { notifications: 'Your notifications', settings: 'Notification settings', unsubscribe: 'Unsubscribe' },
  buttons: {
    open: 'Open in DI-PDF',
    openNote: 'Open the note',
    reviewTrash: 'Review Trash',
    changePassword: 'Change password',
    resetPassword: 'Reset password',
    viewAll: 'View all notifications',
  },
  reasons: {
    shared: 'You received this email because someone shared a document with you on DI-PDF.',
    access: 'You received this email because your access to a document on DI-PDF changed.',
    mention: 'You received this email because someone mentioned you in a note on DI-PDF.',
    activity: 'You received this email because of activity on a document you shared on DI-PDF.',
    trash: 'You received this email because files in your DI-PDF Trash will be deleted soon.',
    security: "We send this email to keep your DI-PDF account safe. It can't be turned off.",
    summary: 'You received this summary because you chose summary emails in your DI-PDF notification settings.',
  },
  shared: {
    subject: (actor, file) => `${actor} shared "${file}" with you on DI-PDF`,
    headline: (actor, verb) => `${actor} invited you to ${verb} a document`,
  },
  accessChanged: {
    subject: (actor, file) => `${actor} changed your access to "${file}"`,
    headline: (actor) => `${actor} changed your access`,
    label: 'Access',
  },
  accessRemoved: {
    subject: (actor, file) => `${actor} removed your access to "${file}"`,
    headline: (actor) => `${actor} removed your access to a document`,
  },
  mention: {
    subject: (actor, file) => `${actor} mentioned you in "${file}"`,
    headline: (actor) => `${actor} mentioned you in a note`,
  },
  activity: {
    subject: (actor, file) => `${actor} added annotations to "${file}"`,
    headline: (actor, count) => `${actor} added ${count} ${plural(count, 'annotation', 'annotations')}`,
  },
  firstOpen: {
    subject: (actor, file) => `${actor} opened "${file}"`,
    headline: (actor) => `${actor} opened a document you shared`,
  },
  trashExpiring: {
    subject: (count, date) => `${count} ${plural(count, 'file', 'files')} will be deleted permanently on ${date}`,
    more: (count) => `and ${count} more`,
  },
  signIn: {
    subject: 'New sign-in to your DI-PDF account',
    headline: 'Someone signed in to your account',
    device: 'Device',
    method: 'Method',
    methods: { password: 'Email and password', google: 'Google' },
    time: 'Time',
    advice: "If this was you, there's nothing to do. If it wasn't, change your password now.",
  },
  passwordChanged: {
    subject: 'Your DI-PDF password was changed',
    headline: 'Your password was changed',
    advice: "If you did this, there's nothing to do. If you didn't, reset your password now.",
  },
  summary: {
    subject: (weekly) => (weekly ? 'Your weekly DI-PDF summary' : 'Your daily DI-PDF summary'),
    headline: (since) => `Here's what happened since ${since}`,
    activity: (actor, count) => `${actor} added ${count} ${plural(count, 'annotation', 'annotations')}`,
    firstOpen: (actor) => `${actor} opened it`,
    moreLines: (count) => `and ${count} more`,
    moreFiles: (count) => `and ${count} more ${plural(count, 'file', 'files')}`,
  },
};

const VI: EmailCopy = {
  locale: 'vi-VN',
  hello: (name) => `Xin chào ${name},`,
  someone: 'Ai đó',
  formerUser: 'Một người dùng cũ',
  andOthers: (name, others) => `${name} và ${others} người khác`,
  document: 'Tài liệu',
  access: { Edit: { verb: 'chỉnh sửa', label: 'Có thể chỉnh sửa' }, View: { verb: 'xem', label: 'Có thể xem' } },
  page: (page) => `Trang ${page}`,
  fallback: 'Nếu nút không hoạt động, hãy dán liên kết này vào trình duyệt:',
  footer: { notifications: 'Thông báo của bạn', settings: 'Cài đặt thông báo', unsubscribe: 'Huỷ đăng ký' },
  buttons: {
    open: 'Mở trong DI-PDF',
    openNote: 'Mở ghi chú',
    reviewTrash: 'Xem Thùng rác',
    changePassword: 'Đổi mật khẩu',
    resetPassword: 'Đặt lại mật khẩu',
    viewAll: 'Xem tất cả thông báo',
  },
  reasons: {
    shared: 'Bạn nhận được email này vì có người đã chia sẻ tài liệu với bạn trên DI-PDF.',
    access: 'Bạn nhận được email này vì quyền truy cập tài liệu của bạn trên DI-PDF đã thay đổi.',
    mention: 'Bạn nhận được email này vì có người đã nhắc đến bạn trong một ghi chú trên DI-PDF.',
    activity: 'Bạn nhận được email này vì có hoạt động trên tài liệu bạn đã chia sẻ trên DI-PDF.',
    trash: 'Bạn nhận được email này vì các tệp trong Thùng rác DI-PDF của bạn sắp bị xoá.',
    security: 'Chúng tôi gửi email này để giữ an toàn cho tài khoản DI-PDF của bạn. Không thể tắt email này.',
    summary: 'Bạn nhận được bản tóm tắt này vì đã chọn email tóm tắt trong cài đặt thông báo DI-PDF.',
  },
  shared: {
    subject: (actor, file) => `${actor} đã chia sẻ "${file}" với bạn trên DI-PDF`,
    headline: (actor, verb) => `${actor} đã mời bạn ${verb} một tài liệu`,
  },
  accessChanged: {
    subject: (actor, file) => `${actor} đã đổi quyền của bạn trên "${file}"`,
    headline: (actor) => `${actor} đã đổi quyền truy cập của bạn`,
    label: 'Quyền',
  },
  accessRemoved: {
    subject: (actor, file) => `${actor} đã xoá quyền truy cập của bạn vào "${file}"`,
    headline: (actor) => `${actor} đã xoá quyền truy cập của bạn vào một tài liệu`,
  },
  mention: {
    subject: (actor, file) => `${actor} đã nhắc đến bạn trong "${file}"`,
    headline: (actor) => `${actor} đã nhắc đến bạn trong một ghi chú`,
  },
  activity: {
    subject: (actor, file) => `${actor} đã thêm chú thích vào "${file}"`,
    headline: (actor, count) => `${actor} đã thêm ${count} chú thích`,
  },
  firstOpen: {
    subject: (actor, file) => `${actor} đã mở "${file}"`,
    headline: (actor) => `${actor} đã mở tài liệu bạn chia sẻ`,
  },
  trashExpiring: {
    subject: (count, date) => `${count} tệp sẽ bị xoá vĩnh viễn vào ${date}`,
    more: (count) => `và ${count} tệp khác`,
  },
  signIn: {
    subject: 'Đăng nhập mới vào tài khoản DI-PDF của bạn',
    headline: 'Có người vừa đăng nhập vào tài khoản của bạn',
    device: 'Thiết bị',
    method: 'Cách đăng nhập',
    methods: { password: 'Email và mật khẩu', google: 'Google' },
    time: 'Thời gian',
    advice: 'Nếu đó là bạn, bạn không cần làm gì. Nếu không, hãy đổi mật khẩu ngay.',
  },
  passwordChanged: {
    subject: 'Mật khẩu DI-PDF của bạn đã được đổi',
    headline: 'Mật khẩu của bạn đã được đổi',
    advice: 'Nếu đó là bạn, bạn không cần làm gì. Nếu không, hãy đặt lại mật khẩu ngay.',
  },
  summary: {
    subject: (weekly) => (weekly ? 'Tóm tắt hằng tuần từ DI-PDF' : 'Tóm tắt hằng ngày từ DI-PDF'),
    headline: (since) => `Những gì đã diễn ra từ ${since}`,
    activity: (actor, count) => `${actor} đã thêm ${count} chú thích`,
    firstOpen: (actor) => `${actor} đã mở tài liệu`,
    moreLines: (count) => `và ${count} hoạt động khác`,
    moreFiles: (count) => `và ${count} tệp khác`,
  },
};

const COPY: Record<EmailLanguage, EmailCopy> = { en: EN, vi: VI };

export const emailCopy = (language: string | undefined): EmailCopy => COPY[language as EmailLanguage] ?? EN;
