import type { ErrorCode } from '../constants/errors.js';

export type Locale = 'uz' | 'ru' | 'en';
export const LOCALES: readonly Locale[] = ['uz', 'ru', 'en'];

/** Error messages per locale. Same keys and texts in the FastAPI twin. */
export const ERROR_MESSAGES: Record<ErrorCode, Record<Locale, string>> = {
  VALIDATION_FAILED: {
    uz: "Ma'lumotlar noto'g'ri kiritilgan",
    ru: 'Данные заполнены неверно',
    en: 'The data is invalid',
  },
  AUTH_REQUIRED: {
    uz: 'Tizimga kirish talab qilinadi',
    ru: 'Требуется вход в систему',
    en: 'Sign-in is required',
  },
  PERMISSION_DENIED: {
    uz: "Bu amal uchun ruxsat yo'q",
    ru: 'Нет прав на это действие',
    en: 'You do not have permission for this action',
  },
  NOT_FOUND: { uz: 'Topilmadi', ru: 'Не найдено', en: 'Not found' },
  VERSION_CONFLICT: {
    uz: "Ma'lumot boshqa foydalanuvchi tomonidan o'zgartirilgan. Sahifani yangilang",
    ru: 'Данные изменены другим пользователем. Обновите страницу',
    en: 'Someone else changed this record. Reload the page',
  },
  RATE_LIMITED: {
    uz: "Juda ko'p so'rov. Birozdan keyin urinib ko'ring",
    ru: 'Слишком много запросов. Повторите позже',
    en: 'Too many requests. Try again later',
  },
  INTERNAL_ERROR: {
    uz: 'Ichki xatolik yuz berdi',
    ru: 'Произошла внутренняя ошибка',
    en: 'An internal error occurred',
  },
  FILE_TOO_LARGE: {
    uz: 'Fayl hajmi juda katta',
    ru: 'Файл слишком большой',
    en: 'The file is too large',
  },
  FILE_TYPE_NOT_ALLOWED: {
    uz: "Bu turdagi faylga ruxsat yo'q",
    ru: 'Этот тип файла не разрешён',
    en: 'This file type is not allowed',
  },
  FILE_REQUIRED: {
    uz: 'Fayl yuborilmadi',
    ru: 'Файл не передан',
    en: 'No file was provided',
  },
  AUTH_INVALID_CREDENTIALS: {
    uz: "Login yoki parol noto'g'ri",
    ru: 'Неверный логин или пароль',
    en: 'Invalid user ID or password',
  },
  ACCOUNT_LOCKED: {
    uz: "Hisob vaqtincha bloklangan. Birozdan keyin urinib ko'ring",
    ru: 'Учётная запись временно заблокирована. Повторите позже',
    en: 'The account is temporarily locked. Try again later',
  },
  ACCOUNT_INACTIVE: {
    uz: 'Hisob faol emas',
    ru: 'Учётная запись неактивна',
    en: 'The account is inactive',
  },
  TEMP_PASSWORD_EXPIRED: {
    uz: 'Vaqtinchalik parol muddati tugagan',
    ru: 'Срок действия временного пароля истёк',
    en: 'The temporary password has expired',
  },
  PASSWORD_CHANGE_REQUIRED: {
    uz: "Davom etishdan oldin parolni o'zgartiring",
    ru: 'Смените пароль, прежде чем продолжить',
    en: 'Change your password before continuing',
  },
  AUTH_REFRESH_INVALID: {
    uz: 'Sessiya yaroqsiz. Qaytadan kiring',
    ru: 'Сессия недействительна. Войдите снова',
    en: 'The session is invalid. Sign in again',
  },
  AUTH_REFRESH_REUSED: {
    uz: 'Sessiya buzilgan. Qaytadan kiring',
    ru: 'Сессия скомпрометирована. Войдите снова',
    en: 'The session was compromised. Sign in again',
  },
  PASSWORD_WRONG_CURRENT: {
    uz: "Joriy parol noto'g'ri",
    ru: 'Текущий пароль неверен',
    en: 'The current password is wrong',
  },
  PASSWORD_TOO_WEAK: {
    uz: 'Parol talablarga javob bermaydi',
    ru: 'Пароль не соответствует требованиям',
    en: 'The password does not meet the requirements',
  },
  PASSWORD_REUSED: {
    uz: "Bu paroldan yaqinda foydalanilgan. Boshqa parol tanlang",
    ru: 'Этот пароль недавно использовался. Выберите другой',
    en: 'This password was used recently. Choose a different one',
  },
  USER_NOT_FOUND: {
    uz: 'Foydalanuvchi topilmadi',
    ru: 'Пользователь не найден',
    en: 'User not found',
  },
  ROLE_NOT_FOUND: {
    uz: 'Rol topilmadi',
    ru: 'Роль не найдена',
    en: 'Role not found',
  },
  PERMISSION_NOT_FOUND: {
    uz: 'Ruxsat topilmadi',
    ru: 'Разрешение не найдено',
    en: 'Permission not found',
  },
  REASON_REQUIRED: {
    uz: "Sabab ko'rsatilishi shart",
    ru: 'Необходимо указать причину',
    en: 'A reason is required',
  },
  CANNOT_DEACTIVATE_SELF: {
    uz: "O'zingizni faolsizlantira olmaysiz",
    ru: 'Нельзя деактивировать самого себя',
    en: 'You cannot deactivate yourself',
  },
  LAST_ADMIN: {
    uz: "Oxirgi administratorni o'chirib bo'lmaydi",
    ru: 'Нельзя удалить последнего администратора',
    en: 'The last administrator cannot be removed',
  },
  ROLE_CODE_TAKEN: {
    uz: 'Bu rol kodi band',
    ru: 'Код роли уже занят',
    en: 'This role code is taken',
  },
  ROLE_IS_SYSTEM: {
    uz: "Tizim rolini bunday o'zgartirib bo'lmaydi",
    ru: 'Системную роль так изменить нельзя',
    en: 'A system role cannot be changed this way',
  },
  ROLE_IN_USE: {
    uz: 'Rol foydalanuvchilarga biriktirilgan',
    ru: 'Роль назначена пользователям',
    en: 'The role is assigned to users',
  },
  PERMISSION_LOCKED: {
    uz: "Bu ruxsatni olib bo'lmaydi",
    ru: 'Это разрешение нельзя снять',
    en: 'This grant cannot be removed',
  },
  DELEGATION_OVERLAP: {
    uz: "Bu davr uchun o'rinbosar allaqachon mavjud",
    ru: 'На этот период уже есть замещение',
    en: 'A delegation already exists for this period',
  },
  DELEGATION_NOT_FOUND: {
    uz: "O'rinbosarlik topilmadi",
    ru: 'Замещение не найдено',
    en: 'Delegation not found',
  },
  DEPARTMENT_NOT_FOUND: {
    uz: "Bo'lim topilmadi",
    ru: 'Подразделение не найдено',
    en: 'Department not found',
  },
  DEPARTMENT_HAS_ACTIVE_USERS: {
    uz: "Bo'limda faol xodimlar bor",
    ru: 'В подразделении есть активные сотрудники',
    en: 'The department has active users',
  },
  DEPARTMENT_HEAD_EXISTS: {
    uz: "Bo'limda allaqachon rahbar lavozimi bor",
    ru: 'В подразделении уже есть должность руководителя',
    en: 'The department already has a head position',
  },
  POSITION_NOT_FOUND: {
    uz: 'Lavozim topilmadi',
    ru: 'Должность не найдена',
    en: 'Position not found',
  },
  POSITION_IN_USE: {
    uz: 'Lavozimni faol xodim egallab turibdi',
    ru: 'Должность занята активным сотрудником',
    en: 'The position is held by an active user',
  },
  POSITION_INACTIVE: {
    uz: 'Lavozim faol emas',
    ru: 'Должность неактивна',
    en: 'The position is inactive',
  },
  POSITION_HEAD_OCCUPIED: {
    uz: 'Rahbar lavozimini boshqa xodim egallab turibdi',
    ru: 'Должность руководителя уже занята',
    en: 'The head position is already held by another user',
  },
  ROLE_REQUIRES_HEAD_POSITION: {
    uz: 'Bu rol faqat rahbar lavozimidagi xodimga beriladi',
    ru: 'Эта роль доступна только сотруднику на должности руководителя',
    en: 'This role can only be given to a user in a head position',
  },
  CODE_TAKEN: {
    uz: 'Bu kod band',
    ru: 'Этот код уже занят',
    en: 'This code is taken',
  },
  CALENDAR_DAY_NOT_FOUND: {
    uz: 'Kalendar kuni topilmadi',
    ru: 'День календаря не найден',
    en: 'Calendar day not found',
  },
  AUDIT_LOG_NOT_FOUND: {
    uz: 'Audit yozuvi topilmadi',
    ru: 'Запись аудита не найдена',
    en: 'Audit log entry not found',
  },
  NOTIFICATION_NOT_FOUND: {
    uz: 'Bildirishnoma topilmadi',
    ru: 'Уведомление не найдено',
    en: 'Notification not found',
  },
  PLAN_YEAR_EXISTS: {
    uz: 'Bu yil uchun reja allaqachon mavjud',
    ru: 'План на этот год уже существует',
    en: 'A plan year already exists for this year',
  },
  PLAN_YEAR_NOT_FOUND: {
    uz: 'Reja yili topilmadi',
    ru: 'План-год не найден',
    en: 'Plan year not found',
  },
  PLAN_YEAR_NOT_COLLECTING: {
    uz: "Reja yili yig'ish holatida emas",
    ru: 'План-год не в статусе сбора',
    en: 'The plan year is not collecting',
  },
  PLAN_YEAR_NOT_APPROVED: {
    uz: 'Reja yili tasdiqlanmagan',
    ru: 'План-год не утверждён',
    en: 'The plan year is not approved',
  },
  PLAN_YEAR_CLOSED: {
    uz: 'Reja yili yopilgan',
    ru: 'План-год закрыт',
    en: 'The plan year is closed',
  },
  PLAN_POSITION_NOT_FOUND: {
    uz: 'Reja pozitsiyasi topilmadi',
    ru: 'Позиция плана не найдена',
    en: 'Plan position not found',
  },
  PLAN_POSITION_NOT_DRAFT: {
    uz: 'Reja pozitsiyasi qoralama emas',
    ru: 'Позиция плана не в черновике',
    en: 'The plan position is not a draft',
  },
  QUARTERS_SUM_MISMATCH: {
    uz: "Choraklar yig'indisi pozitsiya summasiga teng emas",
    ru: 'Сумма кварталов не равна сумме позиции',
    en: 'The quarterly amounts must sum to the position amount',
  },
  PLAN_ITEM_NOT_FOUND: { uz: 'Reja band topilmadi', ru: 'Пункт плана не найден', en: 'Plan item not found' },
  PLAN_ITEM_TAKEN: { uz: 'Bu reja band uchun xarid allaqachon mavjud', ru: 'По этому пункту плана уже есть закупка', en: 'This plan item already has a purchase' },
  PLAN_ITEM_NOT_OVERDUE: { uz: 'Bu reja band kechikkan emas', ru: 'Этот пункт плана не просрочен', en: 'This plan item is not overdue' },
  PLAN_ITEM_CANCELLED: { uz: 'Bu reja band bekor qilingan', ru: 'Этот пункт плана отменён', en: 'This plan item is cancelled' },
  PLAN_ITEM_OVERDUE: { uz: 'Bu reja band choragi tugagan: avval Bosh direktor qarori kerak', ru: 'Квартал этого пункта плана истёк: сначала нужно решение Генерального директора', en: 'This plan item\'s quarter has ended: a General Director decision is needed first' },
  PLAN_DECISION_PENDING: { uz: 'Bu reja band bo\'yicha taklif allaqachon ko\'rib chiqilmoqda', ru: 'По этому пункту плана уже есть предложение на рассмотрении', en: 'A proposal for this plan item is already waiting for a decision' },
  PLAN_DECISION_NOT_FOUND: { uz: 'Taklif topilmadi', ru: 'Предложение не найдено', en: 'Proposal not found' },
  PLAN_DECISION_NOT_PROPOSED: { uz: 'Bu taklif bo\'yicha qaror allaqachon qabul qilingan', ru: 'По этому предложению решение уже принято', en: 'This proposal has already been decided' },
  PLAN_DECISION_BAD_QUARTER: { uz: 'Faqat joriy yoki keyingi chorakka ko\'chirish mumkin (band yo\'q chorak)', ru: 'Перенос возможен только на текущий или следующий квартал без другого пункта', en: 'Move only to the current or a later quarter that has no other item' },
  PLAN_NOT_APPROVED: { uz: 'Reja tasdiqlanmagan', ru: 'План не утверждён', en: 'The plan is not approved' },
  PURCHASE_NOT_FOUND: { uz: 'Xarid topilmadi', ru: 'Закупка не найдена', en: 'Purchase not found' },
  STAGE_NOT_CURRENT: { uz: 'Bosqich joriy emas', ru: 'Этап не текущий', en: 'The stage is not current' },
  STAGE_DEFINITION_NOT_FOUND: { uz: 'Bosqich topilmadi', ru: 'Этап не найден', en: 'Stage not found' },
  START_DOCUMENTS_REQUIRED: {
    uz: "Xaridni boshlash uchun bo'lim hisoboti va spetsifikatsiyasini yuklang",
    ru: 'Чтобы начать закупку, загрузите отчёт и спецификацию отдела',
    en: "Attach the department's report and specification to start the purchase",
  },
  REFERENCES_REQUIRED: { uz: 'Narx manbalari talab qilinadi', ru: 'Требуются референсные цены', en: 'Price references are required' },
  OVER_BUDGET_NEEDS_COMMENT: { uz: 'Byudjetdan oshsa izoh kerak', ru: 'Превышение бюджета требует комментария', en: 'Over-budget approval needs a comment' },
  CONTRACT_PRICE_EXCEEDS_MAX: { uz: 'Shartnoma narxi maksimaldan oshib ketdi', ru: 'Цена договора превышает максимум', en: 'The contract price exceeds the maximum' },
  CHECKPOINT_REQUIREMENTS_UNMET: { uz: 'Nazorat nuqtasi talablari bajarilmagan', ru: 'Требования контрольной точки не выполнены', en: "The checkpoint's requirements are not met" },
  CHECKPOINT_LOCKED: { uz: "Bosqich yakunlangan, o'zgartirib bo'lmaydi", ru: 'Этап завершён, изменить нельзя', en: 'The stage is done and cannot be changed' },
  EXCHANGE_UNBALANCED: { uz: 'Birja hisob-kitobi muvozanatlashmagan', ru: 'Биржевой расчёт не сбалансирован', en: 'The exchange movements do not balance' },
  ALREADY_PAID: { uz: "To'lov amalga oshirilgan", ru: 'Оплата уже произведена', en: 'Payment has already been made' },
  REPEAT_TRADE_WRONG_STAGE: { uz: 'Qayta savdo faqat 3-5 bosqichlarda', ru: 'Повтор торгов только на этапах 3–5', en: 'Repeat trade is only allowed in stages 3–5' },
  ISSUE_NOT_FOUND: { uz: 'Muammo topilmadi', ru: 'Проблема не найдена', en: 'Issue not found' },
  ISSUE_PURCHASE_CLOSED: { uz: "To'xtatilgan yoki yakunlangan xaridga muammo qo'yib bo'lmaydi", ru: 'Нельзя создать проблему по остановленной или завершённой закупке', en: 'Cannot raise an issue on a stopped or completed purchase' },
  ISSUE_ALREADY_PICKED: { uz: 'Muammo allaqachon ishga olingan', ru: 'Проблема уже взята в работу', en: 'The issue has already been picked' },
  ISSUE_NOT_PICKABLE: { uz: "Muammoni ishga olib bo'lmaydi", ru: 'Проблему нельзя взять в работу', en: 'The issue cannot be picked' },
  ISSUE_NOT_ANSWERABLE: { uz: "Muammoga javob berib bo'lmaydi", ru: 'На проблему нельзя ответить', en: 'The issue cannot be answered' },
  NOT_ISSUE_RAISER: { uz: "Faqat muammoni ko'targan uni yopishi mumkin", ru: 'Только автор может закрыть свою проблему', en: 'Only the raiser may close their issue' },
  ISSUE_NOT_CLOSEABLE: { uz: "Muammoni yopib bo'lmaydi", ru: 'Проблему нельзя закрыть', en: 'The issue cannot be closed' },
  COMMENT_REQUIRED: { uz: 'Izoh talab qilinadi', ru: 'Требуется комментарий', en: 'A comment is required' },
  ISSUE_CLOSED: { uz: 'Muammo yopilgan', ru: 'Проблема закрыта', en: 'The issue is closed' },
};

/** Pick uz/ru/en from an Accept-Language header; falls back to the default. */
export function resolveLocale(
  header: string | undefined,
  fallback: Locale = 'uz',
): Locale {
  if (!header) return fallback;
  for (const part of header.split(',')) {
    const tag = part.trim().split(';')[0].toLowerCase().slice(0, 2);
    if ((LOCALES as readonly string[]).includes(tag)) return tag as Locale;
  }
  return fallback;
}

export function translateError(code: ErrorCode, locale: Locale): string {
  return ERROR_MESSAGES[code][locale];
}
