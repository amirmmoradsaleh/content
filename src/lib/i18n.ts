export type Language = 'en' | 'fa';

export interface Translations {
  appTitle: string;
  breadcrumbAria: string;
  newChannel: string;
  allChannels: string;
  switchToPersian: string;
  switchToEnglish: string;
  enableDarkMode: string;
  enableLightMode: string;
  storageAccessError: string;
  calendarReadError: string;
  // Home
  emptyTitle: string;
  emptyDescription: string;
  createFirstChannel: string;
  myChannels: string;
  homeSubtitle: string;
  registeredChannelsCount: (count: number) => string;
  plannedVideosCount: (count: number) => string;
  emptyCalendar: string;
  deleteChannelConfirm: string;
  cancel: string;
  confirmDelete: string;
  deleting: string;
  openCalendar: string;
  editLabel: (name: string) => string;
  deleteLabel: (name: string) => string;
  // Modal
  editChannelTitle: string;
  createChannelTitle: string;
  close: string;
  channelLogo: string;
  logoPreviewAlt: string;
  changeLogo: string;
  uploadLogo: string;
  removeLogo: string;
  remove: string;
  channelName: string;
  channelNamePlaceholder: string;
  invalidLogoError: string;
  logoReadError: string;
  channelNameRequired: string;
  channelSaveError: string;
  saving: string;
  saveChanges: string;
  createChannel: string;
  // Calendar
  gregorianContentCalendar: string;
  monthContentCount: (count: number) => string;
  noContentThisMonth: string;
  prevMonth: string;
  nextMonth: string;
  today: string;
  untitled: string;
  scriptAttached: string;
  addContent: string;
  scheduledThisMonth: string;
  tapDayToAdd: string;
  // Day Editor
  backToCalendar: string;
  uploadScript: string;
  save: string;
  videoScript: string;
  hidePreview: string;
  previewText: string;
  download: string;
  removeScriptLabel: string;
  videoThumbnail: string;
  thumbnailPreviewAlt: string;
  changeThumbnail: string;
  removeThumbnail: string;
  uploadThumbnail: string;
  uploadThumbnailHint: string;
  titleLabel: string;
  titlePlaceholder: string;
  addTitle: string;
  addTitleLabel: string;
  removeTitleLabel: string;
  titleNumberLabel: (index: number) => string;
  descriptionLabel: string;
  descriptionPlaceholder: string;
  tagsLabel: string;
  tagsHint: string;
  tagsPlaceholder: string;
  removeTagTitle: string;
  copy: string;
  copied: string;
  copyTitleLabel: string;
  copyDescriptionLabel: string;
  copyTagsLabel: string;
  copyScriptLabel: string;
  scriptReadError: string;
  invalidThumbError: string;
  thumbReadError: string;
  emptyEntryError: string;
  entrySaveError: string;
  entryDeleteError: string;
  deleteEntryConfirm: string;
  deleteEntryButton: string;
  dateLabel: string;
  swapDateConfirm: (targetDate: string) => string;
  swapAndSave: string;
  // Toasts
  channelUpdatedToast: string;
  channelCreatedToast: string;
  channelDeletedToast: string;
  entrySavedToast: string;
  entryDeletedToast: string;
  entryMovedToast: (targetDate: string) => string;
  entrySwappedToast: (fromDate: string, targetDate: string) => string;
  entryMoveFailedToast: string;
  copyFailedToast: string;
}

export const TRANSLATIONS: Record<Language, Translations> = {
  en: {
    appTitle: 'MoBros Gostar Pars',
    breadcrumbAria: 'Breadcrumb',
    newChannel: 'New Channel',
    allChannels: 'All Channels',
    switchToPersian: 'Switch language to Persian',
    switchToEnglish: 'Switch language to English',
    enableDarkMode: 'Switch to dark mode',
    enableLightMode: 'Switch to light mode',
    storageAccessError: 'Could not access browser local storage.',
    calendarReadError: 'Could not load calendar entries.',
    emptyTitle: 'No channels yet',
    emptyDescription:
      'Add your first YouTube channel with a name and logo to start planning your Gregorian content calendar.',
    createFirstChannel: 'Create First Channel',
    myChannels: 'My Channels',
    homeSubtitle: 'Click any channel to open and edit its Gregorian content calendar.',
    registeredChannelsCount: (count) => `${count} ${count === 1 ? 'channel' : 'channels'}`,
    plannedVideosCount: (count) => `${count} planned ${count === 1 ? 'video' : 'videos'}`,
    emptyCalendar: 'Empty calendar',
    deleteChannelConfirm: 'Delete channel and all content?',
    cancel: 'Cancel',
    confirmDelete: 'Delete',
    deleting: 'Deleting...',
    openCalendar: 'Open Calendar',
    editLabel: (name) => `Edit ${name}`,
    deleteLabel: (name) => `Delete ${name}`,
    editChannelTitle: 'Edit Channel',
    createChannelTitle: 'New Channel',
    close: 'Close',
    channelLogo: 'Channel Logo',
    logoPreviewAlt: 'Logo preview',
    changeLogo: 'Change Logo',
    uploadLogo: 'Upload Logo',
    removeLogo: 'Remove logo',
    remove: 'Remove',
    channelName: 'Channel Name',
    channelNamePlaceholder: 'e.g. Design Studio',
    invalidLogoError: 'Please select a valid image file for the logo.',
    logoReadError: 'Failed to read the logo file.',
    channelNameRequired: 'Channel name is required.',
    channelSaveError: 'Failed to save channel. Please try again.',
    saving: 'Saving...',
    saveChanges: 'Save Changes',
    createChannel: 'Create Channel',
    gregorianContentCalendar: 'Gregorian Content Calendar',
    monthContentCount: (count) => `${count} ${count === 1 ? 'video' : 'videos'} this month`,
    noContentThisMonth: 'No content this month',
    prevMonth: 'Previous month',
    nextMonth: 'Next month',
    today: 'Today',
    untitled: 'Untitled',
    scriptAttached: 'Script attached',
    addContent: 'Add content',
    scheduledThisMonth: 'Scheduled this month',
    tapDayToAdd: 'Tap any day above to add a video.',
    backToCalendar: 'Back to Calendar',
    uploadScript: 'Upload Script',
    save: 'Save',
    videoScript: 'Video Script',
    hidePreview: 'Hide Preview',
    previewText: 'Preview Text',
    download: 'Download',
    removeScriptLabel: 'Remove script file',
    videoThumbnail: 'Thumbnail',
    thumbnailPreviewAlt: 'Thumbnail preview',
    changeThumbnail: 'Change Thumbnail',
    removeThumbnail: 'Remove Thumbnail',
    uploadThumbnail: 'Upload Thumbnail',
    uploadThumbnailHint: 'Click or drag an image here (recommended 16:9)',
    titleLabel: 'Title',
    titlePlaceholder: 'Enter video title...',
    addTitle: 'Add title',
    addTitleLabel: 'Add another title',
    removeTitleLabel: 'Remove title',
    titleNumberLabel: (index) => `Title ${index}`,
    descriptionLabel: 'Description',
    descriptionPlaceholder: 'Enter video description, links, and timestamps...',
    tagsLabel: 'Tags',
    tagsHint: 'Separate with Enter or comma',
    tagsPlaceholder: 'Type a tag and press Enter...',
    removeTagTitle: 'Remove tag',
    copy: 'Copy',
    copied: 'Copied',
    copyTitleLabel: 'Copy title',
    copyDescriptionLabel: 'Copy description',
    copyTagsLabel: 'Copy tags',
    copyScriptLabel: 'Copy video script',
    scriptReadError: 'Failed to read the video script file.',
    invalidThumbError: 'Please select a valid image file for the thumbnail.',
    thumbReadError: 'Failed to read the thumbnail file.',
    emptyEntryError:
      'Please add at least one item (script, thumbnail, title, description, or tag) before saving.',
    entrySaveError: 'Failed to save this day’s content. Please try again.',
    entryDeleteError: 'Failed to delete this day’s content.',
    deleteEntryConfirm: 'Delete content for this day?',
    deleteEntryButton: 'Delete Entry',
    dateLabel: 'Publish Date',
    swapDateConfirm: (targetDate) => `${targetDate} already has content. Swap the two dates?`,
    swapAndSave: 'Swap & Save',
    channelUpdatedToast: 'Channel updated.',
    channelCreatedToast: 'Channel created.',
    channelDeletedToast: 'Channel deleted.',
    entrySavedToast: 'Entry saved.',
    entryDeletedToast: 'Entry deleted.',
    entryMovedToast: (targetDate) => `Moved to ${targetDate}.`,
    entrySwappedToast: (fromDate, targetDate) => `Swapped ${fromDate} and ${targetDate}.`,
    entryMoveFailedToast: 'Could not move entry.',
    copyFailedToast: 'Could not copy to clipboard.',
  },
  fa: {
    appTitle: 'MoBros Gostar Pars',
    breadcrumbAria: 'مسیر',
    newChannel: 'کانال جدید',
    allChannels: 'همه کانال‌ها',
    switchToPersian: 'تغییر زبان به فارسی',
    switchToEnglish: 'تغییر زبان به انگلیسی',
    enableDarkMode: 'فعال‌سازی حالت تاریک',
    enableLightMode: 'فعال‌سازی حالت روشن',
    storageAccessError: 'دسترسی به حافظه محلی مرورگر با خطا مواجه شد.',
    calendarReadError: 'خواندن محتوای تقویم با خطا مواجه شد.',
    emptyTitle: 'هنوز کانالی تعریف نشده است',
    emptyDescription:
      'برای شروع برنامه‌ریزی تقویم محتوایی میلادی، اولین کانال یوتیوب خود را با نام و لوگو ثبت کنید.',
    createFirstChannel: 'تعریف اولین کانال',
    myChannels: 'کانال‌های من',
    homeSubtitle: 'برای مشاهده و ویرایش تقویم محتوایی میلادی، روی هر کانال کلیک کنید.',
    registeredChannelsCount: (count) => `${count} کانال ثبت‌شده`,
    plannedVideosCount: (count) => `${count} ویدیو برنامه‌ریزی‌شده`,
    emptyCalendar: 'تقویم خالی',
    deleteChannelConfirm: 'حذف کانال و محتوای آن؟',
    cancel: 'انصراف',
    confirmDelete: 'تأیید حذف',
    deleting: 'در حال حذف...',
    openCalendar: 'باز کردن تقویم',
    editLabel: (name) => `ویرایش ${name}`,
    deleteLabel: (name) => `حذف ${name}`,
    editChannelTitle: 'ویرایش کانال',
    createChannelTitle: 'تعریف کانال جدید',
    close: 'بستن',
    channelLogo: 'لوگوی کانال',
    logoPreviewAlt: 'پیش‌نمایش لوگو',
    changeLogo: 'تغییر لوگو',
    uploadLogo: 'آپلود لوگو',
    removeLogo: 'حذف لوگو',
    remove: 'حذف',
    channelName: 'نام کانال',
    channelNamePlaceholder: 'مثال: استودیو طراحی',
    invalidLogoError: 'لطفاً یک فایل تصویری معتبر برای لوگو انتخاب کنید.',
    logoReadError: 'خواندن فایل لوگو ناموفق بود.',
    channelNameRequired: 'وارد کردن نام کانال الزامی است.',
    channelSaveError: 'ذخیره اطلاعات کانال ناموفق بود. لطفاً دوباره تلاش کنید.',
    saving: 'در حال ذخیره...',
    saveChanges: 'ذخیره تغییرات',
    createChannel: 'ساخت کانال',
    gregorianContentCalendar: 'تقویم محتوایی میلادی',
    monthContentCount: (count) => `${count} محتوا در این ماه`,
    noContentThisMonth: 'بدون محتوا در این ماه',
    prevMonth: 'ماه قبل',
    nextMonth: 'ماه بعد',
    today: 'امروز',
    untitled: 'بدون تایتل',
    scriptAttached: 'متن پیوست‌شده',
    addContent: 'افزودن محتوا',
    scheduledThisMonth: 'ویدیوهای این ماه',
    tapDayToAdd: 'برای افزودن ویدیو، روی هر روز بالا بزنید.',
    backToCalendar: 'بازگشت به تقویم',
    uploadScript: 'آپلود متن ویدیو',
    save: 'ذخیره',
    videoScript: 'متن ویدیو',
    hidePreview: 'بستن پیش‌نمایش',
    previewText: 'مشاهده متن',
    download: 'دانلود',
    removeScriptLabel: 'حذف فایل متن ویدیو',
    videoThumbnail: 'تامنیل ویدیو',
    thumbnailPreviewAlt: 'پیش‌نمایش تامنیل',
    changeThumbnail: 'تغییر تامنیل',
    removeThumbnail: 'حذف تامنیل',
    uploadThumbnail: 'آپلود تامنیل',
    uploadThumbnailHint: 'کلیک کنید یا تصویر را اینجا رها کنید (نسبت پیشنهادی ۱۶:۹)',
    titleLabel: 'تایتل',
    titlePlaceholder: 'عنوان ویدیو را وارد کنید...',
    addTitle: 'افزودن تایتل',
    addTitleLabel: 'افزودن تایتل جدید',
    removeTitleLabel: 'حذف تایتل',
    titleNumberLabel: (index) => `تایتل ${index}`,
    descriptionLabel: 'دیسکریپشن',
    descriptionPlaceholder: 'توضیحات ویدیو، لینک‌ها و تایم‌استمپ‌ها را وارد کنید...',
    tagsLabel: 'تگ‌ها',
    tagsHint: 'با Enter یا کاما جدا کنید',
    tagsPlaceholder: 'تگ جدید بنویسید و Enter بزنید...',
    removeTagTitle: 'حذف تگ',
    copy: 'کپی',
    copied: 'کپی شد',
    copyTitleLabel: 'کپی تایتل',
    copyDescriptionLabel: 'کپی دیسکریپشن',
    copyTagsLabel: 'کپی تگ‌ها',
    copyScriptLabel: 'کپی متن ویدیو',
    scriptReadError: 'خواندن فایل متن ویدیو ناموفق بود.',
    invalidThumbError: 'لطفاً یک فایل تصویری معتبر برای تامنیل انتخاب کنید.',
    thumbReadError: 'خواندن فایل تامنیل ناموفق بود.',
    emptyEntryError:
      'لطفاً حداقل یکی از بخش‌ها (متن ویدیو، تامنیل، تایتل، دیسکریپشن یا تگ) را وارد کنید.',
    entrySaveError: 'ذخیره محتوای این روز ناموفق بود. لطفاً دوباره تلاش کنید.',
    entryDeleteError: 'حذف محتوا ناموفق بود.',
    deleteEntryConfirm: 'محتوای این روز حذف شود؟',
    deleteEntryButton: 'حذف محتوای این روز',
    dateLabel: 'تاریخ انتشار',
    swapDateConfirm: (targetDate) =>
      `در تاریخ ${targetDate} محتوا وجود دارد. جای دو تاریخ عوض شود؟`,
    swapAndSave: 'جابه‌جایی و ذخیره',
    channelUpdatedToast: 'تغییرات کانال ذخیره شد.',
    channelCreatedToast: 'کانال جدید ساخته شد.',
    channelDeletedToast: 'کانال حذف شد.',
    entrySavedToast: 'محتوای این روز ذخیره شد.',
    entryDeletedToast: 'محتوای این روز حذف شد.',
    entryMovedToast: (targetDate) => `به تاریخ ${targetDate} منتقل شد.`,
    entrySwappedToast: (fromDate, targetDate) =>
      `محتوای ${fromDate} و ${targetDate} جابه‌جا شد.`,
    entryMoveFailedToast: 'جابه‌جایی تاریخ انجام نشد.',
    copyFailedToast: 'کپی در حافظه انجام نشد.',
  },
};

export async function copyTextToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall through to legacy copy method
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    textarea.style.pointerEvents = 'none';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}
