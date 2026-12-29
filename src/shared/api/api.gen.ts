/* eslint-disable */
/* tslint:disable */
// @ts-nocheck
/*
 * ---------------------------------------------------------------
 * ## THIS FILE WAS GENERATED VIA SWAGGER-TYPESCRIPT-API        ##
 * ##                                                           ##
 * ## AUTHOR: acacode                                           ##
 * ## SOURCE: https://github.com/acacode/swagger-typescript-api ##
 * ---------------------------------------------------------------
 */

/** Список менеджеров модерации целиком: кого нет в списке — заявки ему больше не приходят */
export interface ModeratorsUpdateRequestDTO {
  /**
   * Ники Telegram, можно с @; в одной строке — несколько через пробел или запятую
   * @maxItems 500
   * @minItems 0
   * @example ["@ivan_moder","@maria_check"]
   */
  usernames: string[];
}

/** Менеджер модерации в Telegram */
export interface ModeratorDTO {
  /** Ник Telegram без @ */
  username?: string;
  /** false — убран из списка, остался ради истории */
  enabled?: boolean;
  /** Уже заходил в бота */
  linked?: boolean;
  /** Имя в Telegram */
  displayName?: string;
  /** Часы приёма, например «10:00–19:00 (UTC+3)» */
  schedule?: string;
  /** Активен: получает заявки в свои часы. Неактивен — выключился сам, выключил админ или пропустил заявки подряд */
  active?: boolean;
  /** Прямо сейчас может получать заявки */
  available?: boolean;
  /** Номер ролика, который сейчас у менеджера */
  activeApplication?: string;
  /**
   * До когда заявка у менеджера, ISO-8601
   * @format date-time
   */
  activeUntil?: string;
  /**
   * Принято за всё время
   * @format int64
   */
  approved?: number;
  /**
   * Отклонено за всё время
   * @format int64
   */
  rejected?: number;
  /**
   * Пропущено (время вышло) за всё время
   * @format int64
   */
  missed?: number;
  /**
   * Решено за последние сутки
   * @format int64
   */
  decidedLastDay?: number;
  /**
   * Последний раз писал боту или решал заявку
   * @format date-time
   */
  lastSeenAt?: string;
}

/** Менеджеры модерации и состояние очереди */
export interface ModeratorsDTO {
  /** Бот модерации настроен (есть токен) */
  botEnabled?: boolean;
  /** Ник бота без @, куда заходят менеджеры */
  botUsername?: string;
  /**
   * Сколько минут заявка висит у менеджера
   * @format int32
   */
  holdMinutes?: number;
  /**
   * Роликов на модерации, которые ни у кого сейчас не висят
   * @format int64
   */
  waiting?: number;
  moderators?: ModeratorDTO[];
}

export interface StudioSettings {
  mode?: string;
  place?: string;
  align?: string;
  /** @format double */
  bannerX?: number;
  /** @format double */
  bannerY?: number;
  /** @format double */
  start?: number;
  /** @format double */
  duration?: number;
  /** @format double */
  size?: number;
  /** @format double */
  opacity?: number;
  /** @format double */
  overlayDim?: number;
  /** @format double */
  overlayDuck?: number;
  green?: boolean;
  bannerAudio?: boolean;
  bannerLoop?: boolean;
  stripColor?: string;
  background?: string;
  preset?: string;
  color?: string;
  shape?: string;
  /** @format double */
  scale?: number;
  splitPlace?: string;
  /** @format double */
  splitShare?: number;
  splitFit?: string;
  format?: string;
  quality?: string;
  /** @format int32 */
  sizeLimit?: number;
  exportProfile?: string;
  captionPosition?: string;
  captionScope?: string;
  captionClock?: string;
  captionStyle?: string;
  captionSize?: string;
  /** @format double */
  sourceStart?: number;
  /** @format double */
  sourceEnd?: number;
  /** @format double */
  sourceVolume?: number;
  keepSource?: boolean;
}

export interface StudioTemplateRequestDTO {
  /**
   * @minLength 0
   * @maxLength 80
   */
  name: string;
  settings: StudioSettings;
  captions?: string;
  /** @format uuid */
  bannerAssetId?: string;
  /** @format uuid */
  backgroundAssetId?: string;
}

export interface StudioTemplateDTO {
  /** @format uuid */
  id?: string;
  name?: string;
  settings?: StudioSettings;
  captions?: string;
  /** @format uuid */
  bannerAssetId?: string;
  bannerName?: string;
  /** @format uuid */
  backgroundAssetId?: string;
  backgroundName?: string;
  active?: boolean;
  favorite?: boolean;
  /** @format date-time */
  updatedAt?: string;
}

/** Сохранение профиля заказчика */
export interface CustomerProfileRequestDTO {
  /**
   * Название компании — оно видно на карточке объявления
   * @minLength 0
   * @maxLength 255
   * @example "Демо Бренд"
   */
  company?: string;
  /** О компании: чем занимаетесь, что рекламируете */
  about?: string;
  /**
   * Telegram для связи с креаторами
   * @minLength 0
   * @maxLength 255
   * @example "@demo_brand"
   */
  telegram?: string;
  /**
   * Сайт компании
   * @minLength 0
   * @maxLength 255
   * @example "https://example.ru"
   */
  website?: string;
}

/** Профиль заказчика */
export interface CustomerProfileDTO {
  /** @format uuid */
  id?: string;
  /**
   * ID пользователя-заказчика
   * @format int64
   */
  userId?: number;
  /** Имя из учётной записи */
  name?: string;
  company?: string;
  about?: string;
  telegram?: string;
  website?: string;
  /** Когда профиль правили в последний раз, ISO-8601 */
  updatedAt?: string;
}

/** Сохранение профиля креатора */
export interface CreatorProfileRequestDTO {
  /**
   * Как показывать креатора заказчику; пусто — имя из учётки
   * @minLength 0
   * @maxLength 255
   * @example "аня снимает"
   */
  displayName?: string;
  /** О себе: формат роликов, аудитория, чем берёшь */
  bio?: string;
  /**
   * Telegram для связи; null — оставить как есть
   * @minLength 0
   * @maxLength 255
   * @example "@anya"
   */
  telegram?: string;
}

/** Профиль креатора */
export interface CreatorProfileDTO {
  /** @format uuid */
  id?: string;
  /**
   * ID пользователя-креатора
   * @format int64
   */
  userId?: number;
  /** Имя из учётной записи */
  name?: string;
  /** Отображаемое имя; может быть null */
  displayName?: string;
  bio?: string;
  telegram?: string;
  instagram?: string;
  tiktok?: string;
  youtubeShorts?: string;
  /** Когда профиль правили в последний раз, ISO-8601 */
  updatedAt?: string;
}

/** Сохранение аватарки */
export interface AvatarRequestDTO {
  /**
   * key из ответа POST /api/profile/avatar/presign
   * @minLength 0
   * @maxLength 255
   */
  key: string;
}

/** Аватарка текущего пользователя */
export interface AvatarDTO {
  /** Временная ссылка на картинку; null — аватарки нет */
  avatarUrl?: string;
}

/** Тематика ролика со своей ставкой */
export interface CampaignContentRateDTO {
  /**
   * Тематика ролика, как её назвал заказчик
   * @minLength 0
   * @maxLength 64
   * @example "CS и Dota 2"
   */
  name: string;
  /**
   * Ставка за 1000 просмотров, в центах
   * @format int64
   * @example 11500
   */
  ratePerThousandKopecks: number;
  /**
   * Код тематики из /api/campaigns/topics; если задан, название берётся из справочника. null — тематика названа от руки
   * @minLength 0
   * @maxLength 32
   * @example "GAMING"
   */
  topicCode?: string;
}

/** Создание/обновление объявления. Черновик можно сохранять частично: пустые поля остаются незаполненными. Запустить объявление можно, только когда заполнены заголовок, описание, фотография, тематика, площадки, ставка и бюджет */
export interface CampaignCreateUpdateRequestDTO {
  /**
   * Заголовок объявления; обязателен для запуска
   * @minLength 0
   * @maxLength 255
   * @example "Обзор приложения для доставки еды"
   */
  title?: string;
  /**
   * Публичное название организации для этого оффера. При обновлении null сохраняет название, пустая строка сбрасывает его
   * @maxLength 100
   */
  organizationName?: string;
  /** Что нужно снять: формат, хронометраж, требования; обязательно для запуска */
  description?: string;
  /**
   * Правила для креаторов по порядку. При обновлении null сохраняет список, [] очищает
   * @maxItems 20
   */
  creatorRules?: string[];
  /**
   * Ключ загруженной фотографии из /api/files/campaign-photo/presign; обязателен для запуска
   * @minLength 0
   * @maxLength 512
   */
  photoKey?: string;
  /**
   * Код основной тематики из /api/campaigns/topics; обязательна для запуска. Если тематик несколько, это первая из contentRates
   * @example "TECH"
   */
  topic?: string;
  /**
   * Ставка за 1000 просмотров, в центах; обязательна для запуска
   * @format int64
   * @example 35000
   */
  ratePerThousandKopecks?: number;
  /**
   * Несколько тематик со своими ставками: креатор при подаче выбирает тематику, ролик считается по её ставке. Пусто или null — одна ставка ratePerThousandKopecks на все ролики; если задано, ratePerThousandKopecks становится наибольшей из ставок
   * @maxItems 20
   * @minItems 0
   */
  contentRates?: CampaignContentRateDTO[];
  /**
   * Выделенный бюджет, в центах; обязателен для запуска
   * @format int64
   * @example 5000000
   */
  budgetKopecks?: number;
  /**
   * Площадки, с которых заказчик принимает ролики: INSTAGRAM, TIKTOK, YOUTUBE_SHORTS; для запуска нужна хотя бы одна
   * @uniqueItems true
   * @example ["TIKTOK","YOUTUBE_SHORTS"]
   */
  platforms?: ("TELEGRAM" | "INSTAGRAM" | "TIKTOK" | "YOUTUBE_SHORTS")[];
  /**
   * На какую аудиторию рассчитан оффер: CIS (СНГ), WORLD (весь мир); null — весь мир. Ориентир для креаторов: при подаче и в расчёте не проверяется, оплачиваются все просмотры
   * @example "CIS"
   */
  viewRegion?: "CIS" | "WORLD";
  /**
   * Минимальная длина ролика в секундах; null — без ограничения
   * @format int32
   * @example 30
   */
  minVideoSeconds?: number;
  /**
   * Сколько просмотров должен набрать ролик, чтобы его оплатили; ниже порога начислений нет, null — оплачиваются все просмотры
   * @format int64
   * @example 1000
   */
  minPaidViews?: number;
  /**
   * Сколько просмотров одного ролика оплачивается максимум; сверх потолка начислений нет, null — без потолка
   * @format int64
   * @example 1000000
   */
  maxPaidViews?: number;
  /**
   * Сколько роликов может подать один креатор; null — без ограничения
   * @format int32
   * @example 3
   */
  maxVideosPerCreator?: number;
  /**
   * С какого момента объявление принимает отклики, ISO-8601; null — сразу
   * @format date-time
   * @example "2026-09-20T00:00:00Z"
   */
  startsAt?: string;
  /**
   * До какого момента объявление принимает отклики, ISO-8601; null — бессрочно
   * @format date-time
   * @example "2026-10-20T20:59:59.999Z"
   */
  endsAt?: string;
  /**
   * Как платить за просмотры: CONTINUOUS — за просмотры на момент подачи ролика (по умолчанию), SNAPSHOT — «ссылка и промокод»: по снимку при подаче, база ставки плюс надбавки
   * @example "SNAPSHOT"
   */
  paymentModel?: "CONTINUOUS" | "SNAPSHOT";
  /**
   * SNAPSHOT: общая рекламная HTTPS-ссылка, которую креаторы ставят в ссылки профиля; обязательна, если есть надбавка за ссылку
   * @minLength 0
   * @maxLength 1024
   * @example "https://example.com/app?utm_source=offer"
   */
  promoUrl?: string;
  /**
   * SNAPSHOT: общий многоразовый промокод для закреплённого комментария; обязателен, если есть надбавка за промокод
   * @minLength 0
   * @maxLength 64
   * @example "OFFER20"
   */
  promoCode?: string;
  /**
   * SNAPSHOT: что даёт промокод и на каких условиях — попадёт в шаблон комментария
   * @minLength 0
   * @maxLength 2000
   * @example "−20% на первый месяц, до 31 декабря"
   */
  promoBenefit?: string;
  /**
   * SNAPSHOT: надбавка к базовой ставке за ссылку в профиле, в центах за 1000 просмотров; 0 или null — не предлагается
   * @format int64
   * @example 30000
   */
  linkBonusPerThousandKopecks?: number;
  /**
   * SNAPSHOT: надбавка к базовой ставке за промокод в закрепе, в центах за 1000 просмотров; 0 или null — не предлагается
   * @format int64
   * @example 20000
   */
  promoBonusPerThousandKopecks?: number;
  /**
   * SNAPSHOT: сколько дней после подачи держать ссылку и закреп; null — 7
   * @format int32
   * @min 1
   * @max 90
   * @example 7
   */
  placementRetentionDays?: number;
  /**
   * SNAPSHOT: потолок вознаграждения за один ролик, в центах; null — без потолка
   * @format int64
   * @example 1000000
   */
  maxRewardPerVideoKopecks?: number;
  /**
   * Материалы для креатора: файлы и ссылки, в порядке показа; null — без материалов
   * @maxItems 10
   * @minItems 0
   */
  materials?: CampaignMaterialRequestDTO[];
  /**
   * Статус; null — не менять (при создании DRAFT)
   * @example "ACTIVE"
   */
  status?: "DRAFT" | "ACTIVE" | "PAUSED" | "COMPLETED";
}

/** Материал для креатора: загруженный файл или ссылка */
export interface CampaignMaterialRequestDTO {
  /**
   * FILE — файл из /api/files/campaign-material/presign, LINK — внешняя ссылка
   * @example "LINK"
   */
  kind: "FILE" | "LINK";
  /**
   * Подпись; для файла по умолчанию — имя файла, для ссылки — сама ссылка
   * @minLength 0
   * @maxLength 255
   * @example "Референсы"
   */
  title?: string;
  /**
   * Адрес (только для LINK)
   * @minLength 0
   * @maxLength 2048
   * @example "https://disk.yandex.ru/d/abc"
   */
  url?: string;
  /**
   * Ключ загруженного файла (только для FILE)
   * @minLength 0
   * @maxLength 512
   */
  fileKey?: string;
  /**
   * MIME-тип файла (только для FILE)
   * @minLength 0
   * @maxLength 255
   * @example "application/pdf"
   */
  contentType?: string;
  /**
   * Размер файла в байтах (только для FILE)
   * @format int64
   * @example 1048576
   */
  sizeBytes?: number;
}

/** Строка списка для предпросмотра всех офферов супер-администратором. */
export interface SuperAdminCampaignDTO {
  /** @format uuid */
  id: string;
  publicId: string;
  title?: string | null;
  organizationName?: string | null;
  customerName?: string | null;
  status: string;
  statusDescription?: string;
  remainingKopecks?: number | null;
  budgetExhausted: boolean;
}

/** Объявление целиком: карточка заказчика и публичная страница */
export interface CampaignDTO {
  /** @format uuid */
  id?: string;
  /** Короткий номер для публичных ссылок */
  publicId?: string;
  title?: string;
  /**
   * Публичное название организации для этого оффера
   * @maxLength 100
   */
  organizationName?: string;
  description?: string;
  /** Публичные правила для креаторов в порядке показа */
  creatorRules?: string[];
  /** Временная ссылка на фотографию; null — фото не загружено */
  photoUrl?: string;
  /** Ключ фотографии в хранилище; отправляется обратно при обновлении */
  photoKey?: string;
  /** Тематика; null — не выбрана */
  topic?: string;
  /**
   * Человекочитаемая тематика
   * @example "Технологии и гаджеты"
   */
  topicDescription?: string;
  /**
   * Средняя ставка за 1000 просмотров по тематике, в центах; null — неизвестна
   * @format int64
   */
  topicAverageRatePerThousandKopecks?: number;
  /**
   * Ставка за 1000 просмотров, в центах; при ставках по тематикам — наибольшая из них
   * @format int64
   */
  ratePerThousandKopecks?: number;
  /** Ставки по тематикам роликов; пусто — одна ставка на все ролики */
  contentRates?: CampaignContentRateDTO[];
  /**
   * Выделенный бюджет, в центах
   * @format int64
   */
  budgetKopecks?: number;
  /**
   * Уже начислено креаторам, в центах
   * @format int64
   */
  spentKopecks?: number;
  /**
   * Остаток бюджета, в центах
   * @format int64
   */
  remainingKopecks?: number;
  /** У активного оффера закончился бюджет. */
  budgetExhausted?: boolean;
  /** Нижняя граница бюджета после передачи кампании, в центах. @format int64 */
  transferredBudgetKopecks?: number;
  /** Кампания уже передавалась с историей, в том числе при нулевом лимите. */
  handedOff?: boolean;
  /** Версия кампании для проверки перед сменой владельца. @format int64 */
  version?: number;
  /** Статус: DRAFT, ACTIVE, PAUSED, COMPLETED */
  status?: string;
  /**
   * Человекочитаемый статус; пауза без бюджета — «На паузе — ждёт бюджета»
   * @example "Активно"
   */
  statusDescription?: string;
  /** Площадки, с которых принимаются ролики: INSTAGRAM, TIKTOK, YOUTUBE_SHORTS */
  platforms?: string[];
  /** На какую аудиторию рассчитан оффер: CIS, WORLD; на оплату не влияет */
  viewRegion?: string;
  /**
   * Человекочитаемый регион аудитории
   * @example "СНГ"
   */
  viewRegionDescription?: string;
  /**
   * Минимальная длина ролика в секундах; null — без ограничения
   * @format int32
   */
  minVideoSeconds?: number;
  /**
   * Сколько просмотров должен набрать ролик, чтобы его оплатили; null — оплачиваются все
   * @format int64
   */
  minPaidViews?: number;
  /**
   * Сколько просмотров одного ролика оплачивается максимум; null — без потолка
   * @format int64
   */
  maxPaidViews?: number;
  /**
   * Сколько роликов может подать один креатор; null — без ограничения
   * @format int32
   */
  maxVideosPerCreator?: number;
  /** С какого момента принимаются отклики, ISO-8601; null — сразу */
  startsAt?: string;
  /** До какого момента принимаются отклики, ISO-8601; null — бессрочно */
  endsAt?: string;
  /** Принимает ли объявление отклики прямо сейчас с учётом статуса, срока и остатка бюджета. */
  acceptingApplications?: boolean;
  /** Материалы для креатора в порядке показа */
  materials?: CampaignMaterialDTO[];
  /** Как платит объявление: CONTINUOUS — за просмотры на момент подачи ролика, SNAPSHOT — «ссылка и промокод» */
  paymentModel?: string;
  /** Человекочитаемый способ оплаты */
  paymentModelDescription?: string;
  /** Общая рекламная ссылка; на публичной странице скрыта до взятия оффера */
  promoUrl?: string;
  /** Общий промокод; на публичной странице скрыт до взятия оффера */
  promoCode?: string;
  /** Что даёт промокод зрителю */
  promoBenefit?: string;
  /**
   * Надбавка за ссылку в профиле, в центах за 1000 просмотров
   * @format int64
   */
  linkBonusPerThousandKopecks?: number;
  /**
   * Надбавка за промокод в закрепе, в центах за 1000 просмотров
   * @format int64
   */
  promoBonusPerThousandKopecks?: number;
  /** Предлагает ли объявление надбавку за ссылку */
  offersLink?: boolean;
  /** Предлагает ли объявление надбавку за промокод */
  offersPromo?: boolean;
  /**
   * Сколько дней после подачи держать ссылку и закреп
   * @format int32
   */
  placementRetentionDays?: number;
  /**
   * Потолок вознаграждения за ролик, в центах; null — без потолка
   * @format int64
   */
  maxRewardPerVideoKopecks?: number;
  /** @format int64 */
  customerId?: number;
  customerName?: string;
  /** Компания заказчика; null — профиль не заполнен */
  customerCompany?: string;
  /**
   * Всего откликов по объявлению
   * @format int32
   */
  applicationsCount?: number;
  /**
   * Сумма просмотров по одобренным откликам
   * @format int64
   */
  totalViews?: number;
  createdAt?: string;
  updatedAt?: string;
}

/** Материал для креатора: файл со временной ссылкой на скачивание или внешняя ссылка */
export interface CampaignMaterialDTO {
  /** FILE или LINK */
  kind?: string;
  /** Подпись: имя файла или название ссылки */
  title?: string;
  /** Куда вести: для файла — временная ссылка на хранилище, для ссылки — сам адрес */
  url?: string;
  /** Ключ файла в хранилище; отправляется обратно при обновлении объявления */
  fileKey?: string;
  /** MIME-тип файла; null у ссылки */
  contentType?: string;
  /**
   * Размер файла в байтах; null у ссылки
   * @format int64
   */
  sizeBytes?: number;
  /** Файл откроется во вкладке браузера (картинка, PDF, видео), а не скачается */
  opensInBrowser?: boolean;
}

/** Ролик к взятому в работу офферу */
export interface ApplicationVideoRequestDTO {
  /**
   * Ссылка на выложенный ролик; площадка определяется по ней: YouTube, TikTok или Instagram
   * @minLength 0
   * @maxLength 1024
   * @example "https://www.tiktok.com/@demo/video/123"
   */
  videoUrl: string;
  /** Комментарий заказчику: что сняли и почему так */
  comment?: string;
  /**
   * Тематика ролика из contentRates объявления; обязательна, если заказчик задал ставки по тематикам
   * @minLength 0
   * @maxLength 64
   * @example "CS и Dota 2"
   */
  contentTopic?: string;
  /**
   * Запись экрана со статистикой ролика из /api/files/stats-recording/presign: просмотры, география и возраст аудитории; обязательна при подаче ролика
   * @minLength 0
   * @maxLength 512
   */
  statsRecordingKey?: string;
}

/** Загрузка новой записи статистики для текущей доработки */
export interface ApplicationRevisionUploadRequestDTO {
  filename: string;
  contentType: string;
  revisionCount: number;
}

/** Исправление статистики без повторной подачи ролика */
export interface ApplicationRevisionRequestDTO {
  statsRecordingKey: string;
  revisionCount: number;
}

/** Отклик креатора: и в списке заказчика, и в списке креатора */
export interface ApplicationDTO {
  /** @format uuid */
  id?: string;
  /** Короткий номер отклика */
  publicId?: string;
  /** @format uuid */
  campaignId?: string;
  /** Короткий номер объявления для ссылки на него */
  campaignPublicId?: string;
  campaignTitle?: string;
  /** Когда объявление перестаёт принимать отклики и ролики, ISO-8601; null — бессрочно */
  campaignEndsAt?: string;
  /** Взятую в работу заявку пока нельзя подать из-за исчерпанного бюджета. */
  campaignBudgetExhausted?: boolean;
  /**
   * Ставка ролика за 1000 просмотров, в центах: по выбранной тематике или общая ставка объявления
   * @format int64
   */
  ratePerThousandKopecks?: number;
  /** Тематика ролика, выбранная при подаче; null — объявление без ставок по тематикам */
  contentTopic?: string;
  /** @format int64 */
  creatorId?: number;
  creatorName?: string;
  /** Telegram креатора из профиля; null — не заполнен */
  creatorTelegram?: string;
  /** Площадка: TELEGRAM, INSTAGRAM, TIKTOK, YOUTUBE_SHORTS */
  platform?: string;
  /**
   * Человекочитаемая площадка
   * @example "TikTok"
   */
  platformDescription?: string;
  videoUrl?: string;
  /** Временная ссылка на запись экрана со статистикой ролика; null — не приложена */
  statsRecordingUrl?: string;
  comment?: string;
  /** Статус: IN_PROGRESS (взят в работу, ролика ещё нет), PENDING, APPROVED, REJECTED, COMPLETED */
  status?: string;
  /**
   * Человекочитаемый статус
   * @example "Одобрен"
   */
  statusDescription?: string;
  /**
   * Набранные просмотры
   * @format int64
   */
  views?: number;
  /**
   * Начислено креатору, в центах
   * @format int64
   */
  accruedKopecks?: number;
  /** Когда просмотры обновлялись в последний раз, ISO-8601 */
  viewsSyncedAt?: string;
  /**
   * Уже зачислено в кошелёк креатора, в центах
   * @format int64
   */
  creditedKopecks?: number;
  /** Когда ролик опубликован на площадке, ISO-8601; null — неизвестно */
  videoPublishedAt?: string;
  /** Вердикт антифрода: CLEAN, SUSPICIOUS, FRAUD, VERIFIED */
  fraudStatus?: string;
  /**
   * Человекочитаемый вердикт
   * @example "Чисто"
   */
  fraudStatusDescription?: string;
  /**
   * Баллы скоринга 0–100; креатору не показываются
   * @format int32
   */
  fraudScore?: number;
  /** Сработавшие правила; креатору не показываются */
  fraudFlags?: FraudFlagDTO[];
  /** Репутация креатора: NEW, TRUSTED, RESTRICTED, BLOCKED */
  creatorTrustLevel?: string;
  /**
   * Человекочитаемая репутация
   * @example "Новичок"
   */
  creatorTrustLevelDescription?: string;
  /** Когда отклик прошёл модерацию, ISO-8601; null — ещё не проверен */
  moderatedAt?: string;
  /** Кто решил ролик: менеджер из Telegram-бота («@ivan_moder (Иван)») или пользователь сайта; только для админов, креатору и заказчику — null */
  moderatedByName?: string;
  /** Причина отказа; есть только у REJECTED */
  rejectionReason?: string;
  /** Когда запросили новую запись статистики, ISO-8601. null после исправления */
  revisionRequestedAt?: string | null;
  /** Замечание для креатора */
  revisionReason?: string | null;
  /** Номер последнего запроса исправлений, 0 до первого запроса */
  revisionCount?: number;
  /**
   * На сколько процентов снижена выплата (1–99), иначе null
   * @format int32
   */
  payoutReductionPercent?: number;
  /** Причина снижения для креатора */
  payoutReductionReason?: string;
  /** Как платит объявление: CONTINUOUS или SNAPSHOT («ссылка и промокод») */
  paymentModel?: string;
  /** Условия и состояние работы «ссылка и промокод»: ставки, снимок при подаче, материалы, надбавки */
  placement?: ApplicationPlacementDTO;
  createdAt?: string;
  updatedAt?: string;
}

/** Условия и состояние работы «ссылка и промокод»: ставки, снимок при подаче, материалы, надбавки */
export interface ApplicationPlacementDTO {
  /**
   * Базовая ставка за 1000 просмотров на момент взятия оффера, в центах
   * @format int64
   */
  baseRatePerThousandKopecks?: number;
  /**
   * Надбавка за ссылку в профиле, в центах за 1000 просмотров; 0 — не предлагается
   * @format int64
   */
  linkBonusPerThousandKopecks?: number;
  /**
   * Надбавка за промокод в закрепе, в центах за 1000 просмотров; 0 — не предлагается
   * @format int64
   */
  promoBonusPerThousandKopecks?: number;
  /**
   * Ставка выбранного варианта: база и выбранные надбавки
   * @format int64
   */
  selectedRatePerThousandKopecks?: number;
  /**
   * Ставка, под которую занят бюджет: база и надбавки без отказа
   * @format int64
   */
  reservedRatePerThousandKopecks?: number;
  /**
   * Ставка, которая уже уходит в кошелёк: база и засчитанные надбавки
   * @format int64
   */
  creditableRatePerThousandKopecks?: number;
  /**
   * Оплачиваемые просмотры из снимка при подаче; null — работа ещё не подана
   * @format int64
   */
  billingViews?: number;
  /** Когда снят снимок при подаче, ISO-8601 */
  billingCapturedAt?: string;
  /**
   * Откуда снимок
   * @example "ScrapeCreators"
   */
  billingSource?: string;
  /** Когда работа подана, ISO-8601; null — ещё не подана */
  submittedAt?: string;
  /** До какого момента держать ссылку и закреп, ISO-8601; null — работа ещё не подана */
  retainUntil?: string;
  /**
   * Сколько дней после подачи держать ссылку и закреп
   * @format int32
   */
  retentionDays?: number;
  /**
   * Потолок вознаграждения за ролик, в центах; null — без потолка
   * @format int64
   */
  maxRewardPerVideoKopecks?: number;
  /** Общая рекламная ссылка кампании */
  promoUrl?: string;
  /** Общий промокод кампании */
  promoCode?: string;
  /** Что даёт промокод зрителю */
  promoBenefit?: string;
  /** Одна надбавка работы «ссылка и промокод»: состояние, доказательство, автопроверка, решение */
  link?: PlacementDTO;
  /** Одна надбавка работы «ссылка и промокод»: состояние, доказательство, автопроверка, решение */
  promo?: PlacementDTO;
}

/** Сработавшее правило антифрода */
export interface FraudFlagDTO {
  /**
   * Код правила
   * @example "LOW_ENGAGEMENT"
   */
  code?: string;
  /**
   * Название правила
   * @example "Слишком мало лайков"
   */
  title?: string;
  /**
   * Сколько баллов добавило
   * @format int32
   */
  points?: number;
  /** Пояснение с цифрами */
  detail?: string;
}

/** Одна надбавка работы «ссылка и промокод»: состояние, доказательство, автопроверка, решение */
export interface PlacementDTO {
  /** LINK — ссылка в профиле, PROMO — промокод в закрепе */
  kind?: string;
  /**
   * Человекочитаемая надбавка
   * @example "Ссылка в профиле"
   */
  kindDescription?: string;
  /** Предлагает ли объявление эту надбавку */
  offered?: boolean;
  /** NOT_SELECTED, PENDING, VERIFIED, EARNED, REJECTED */
  state?: string;
  /**
   * Человекочитаемое состояние
   * @example "Ждёт проверки"
   */
  stateDescription?: string;
  /** Временная ссылка на скриншот или запись экрана; null — не приложено */
  proofFileUrl?: string;
  /** Ключ доказательства в хранилище */
  proofKey?: string;
  /** Ссылка от креатора: на закреплённый комментарий или профиль */
  proofUrl?: string;
  /** Автопроверка: FOUND, MISSING, UNKNOWN; null — не проводилась */
  checkState?: string;
  /** Человекочитаемый итог автопроверки */
  checkStateDescription?: string;
  /** Что увидела автопроверка */
  checkDetail?: string;
  /** Когда прошла автопроверка, ISO-8601 */
  checkedAt?: string;
  /** Причина отказа или пометка системы */
  note?: string;
  /** Когда принято решение, ISO-8601 */
  decidedAt?: string;
}

/** Вариант участия «ссылка и промокод»: какие надбавки креатор берёт на себя */
export interface PlacementChoiceRequestDTO {
  /** Поставлю рекламную ссылку в профиль */
  withLink?: boolean;
  /** Закреплю комментарий с промокодом под роликом */
  withPromo?: boolean;
}

/** Исправление надбавки: новое доказательство после отказа или вместо старого */
export interface PlacementProofRequestDTO {
  /**
   * Ключ скриншота или записи экрана из /api/files/placement-proof/presign
   * @minLength 0
   * @maxLength 512
   */
  proofKey?: string;
  /**
   * Ссылка на закреплённый комментарий или профиль
   * @minLength 0
   * @maxLength 1024
   */
  proofUrl?: string;
}

/** Внутренняя памятка по проверке роликов объявления */
export interface ModerationMemoDTO {
  /**
   * Краткие правила для менеджера. Пустая строка или null очищает памятку
   * @minLength 0
   * @maxLength 500
   */
  memo: string;
}

/** Льгота на комиссию платформы в личном кошельке. */
export interface MyPromoDTO {
  code: string | null;
  role: "CREATOR" | "CUSTOMER";
  state: "NONE" | "WAITING" | "ACTIVE" | "RESERVED" | "USED" | "EXPIRED" | "REVIEW" | "DECLINED";
  days: number | null;
  limitKopecks: number | null;
  remainingKopecks: number | null;
  usedKopecks: number;
  reservedKopecks: number;
  startsAt: string | null;
  expiresAt: string | null;
}

export interface ApplyPromoRequestDTO {
  code: string;
  fromLink: boolean;
}

/** Заявка заказчика на пополнение: сколько он собирается перевести */
export interface TopUpCreateRequestDTO {
  /**
   * Сумма в центах
   * @format int64
   * @example 5000000
   */
  amountKopecks: number;
  /** Комиссия после скидки, показанная перед подтверждением заявки, в центах */
  expectedCommissionKopecks?: number;
  /** Адрес из загруженного кошелька, сверяется при создании новой заявки */
  expectedTronAddress?: string;
}

export interface TopUpAddressDTO {
  address: string | null;
  version: number;
  updatedAt: string | null;
  history: {
    version: number;
    previousAddress: string | null;
    address: string;
    changedAt: string;
    changedByName: string;
  }[];
}

export interface TopUpAddressRequestDTO {
  address: string;
  expectedVersion: number;
}

export interface TopUpAddressChallengeDTO {
  challengeId: string;
  expiresAt: string;
}

export interface TopUpAddressConfirmDTO extends TopUpAddressRequestDTO {
  challengeId: string;
  code: string;
}

/** Одна сторона движения денег: откуда они ушли или куда пришли */
export interface FlowPointDTO {
  /** EXTERNAL, CUSTOMER_WALLET, CAMPAIGN, CREATOR_WALLET, TRON, BEP20, TON, PARTNER_PROGRAM или ADMIN */
  kind?: string;
  /**
   * Подпись для человека
   * @example "Кошелёк заказчика · Иван"
   */
  label?: string;
  /**
   * Владелец кошелька, если сторона — кошелёк
   * @format int64
   */
  userId?: number;
  /**
   * Объявление, если сторона — бюджет объявления
   * @format uuid
   */
  campaignId?: string;
  campaignPublicId?: string;
}

/** Операция целиком: сама проводка и, если деньги ходили вне платформы, перевод со скриншотами и подтверждениями */
export interface OperationDetailDTO {
  /** Операция по кошельку; сумма со знаком относительно свободных средств */
  transaction?: WalletTransactionDTO;
  /** Перевод вне платформы по операции: сеть и адрес, номер транзакции, скриншоты, кто и когда */
  transfer?: TransferDTO;
}

/** Скриншоты перевода: ключ и временная ссылка */
export interface ProofDTO {
  key?: string;
  url?: string;
}

/** Перевод вне платформы по операции: сеть и адрес, номер транзакции, скриншоты, кто и когда */
export interface TransferDTO {
  /** Адрес для старых клиентов, заполнен только для TRC-20 */
  tronAddress?: string;
  network?: "TRC20" | "BEP20" | "TON";
  /** Адрес назначения в выбранной сети */
  walletAddress?: string;
  /**
   * Сбор за вывод на момент подачи в центах
   * @format int64
   */
  networkFeeKopecks?: number;
  /** Курс USDT/USD, зафиксированный при создании заявки (1); null у заявок, созданных до фиксации курса */
  usdtRate?: number;
  /**
   * Комиссия платформы, в центах: у пополнения платится сверху, у выводов удерживается из суммы
   * @format int64
   */
  commissionKopecks?: number;
  /**
   * Сумма перевода в центах с учётом всех комиссий
   * @format int64
   */
  transferKopecks?: number;
  /** Идентификатор транзакции в выбранной сети */
  txId?: string;
  /** Комментарий финансиста */
  financeComment?: string;
  /** Почему операция отклонена; null — не отклонена */
  rejectReason?: string;
  /** Скриншоты перевода: ключ и временная ссылка */
  proofs?: ProofDTO[];
  /** Финансист, который провёл или отклонил */
  processedByName?: string;
  /**
   * Владелец кошелька: креатор для выплаты, заказчик для пополнения и вывода
   * @format int64
   */
  ownerId?: number;
  ownerName?: string;
  ownerEmail?: string;
  /** @format int64 */
  claimedById?: number;
  claimedByName?: string;
  claimedAt?: string;
  trial?: boolean;
  /** Самое раннее одобрение ролика в выплате, ISO-8601 */
  approvedAt?: string;
  /** Крайний срок отправки выплаты креатору, ISO-8601 */
  dueAt?: string;
  sentAt?: string;
  confirmedAt?: string;
  closedAt?: string;
  /** До какого момента заявку на пополнение нужно оплатить, ISO-8601; null — срока нет */
  expiresAt?: string;
}

/** Операция по кошельку; сумма со знаком относительно свободных средств */
export interface WalletTransactionDTO {
  /**
   * Публичный номер операции для ссылок
   * @example "K7Q2M9XA"
   */
  publicId?: string;
  /** Тип: TOP_UP, WITHDRAWAL, ALLOCATION, RELEASE, EARNING, PAYOUT, REFERRAL_REWARD, ADMIN_CREDIT */
  type?: string;
  /**
   * Человекочитаемый тип
   * @example "Пополнение"
   */
  typeDescription?: string;
  /**
   * Сумма в центах: плюс — деньги пришли в кошелёк, минус — ушли
   * @format int64
   */
  amountKopecks?: number;
  /**
   * Свободный остаток после операции, в центах
   * @format int64
   */
  balanceAfterKopecks?: number;
  /** Статус: DONE, PENDING, SENT, CONFIRMED, REJECTED, CANCELLED */
  status?: string;
  /**
   * Человекочитаемый статус
   * @example "Проведена"
   */
  statusDescription?: string;
  /** Чей кошелёк */
  ownerName?: string;
  /** @format int64 */
  ownerId?: number;
  /** Одна сторона движения денег: откуда они ушли или куда пришли */
  source?: FlowPointDTO;
  /** Одна сторона движения денег: откуда они ушли или куда пришли */
  destination?: FlowPointDTO;
  /**
   * Объявление, если операция про него; null — объявление удалено или операция общая
   * @format uuid
   */
  campaignId?: string;
  campaignTitle?: string;
  campaignPublicId?: string;
  /** Кто провёл операцию; null — учётка удалена или операция автоматическая */
  actorName?: string;
  comment?: string;
  createdAt?: string;
}

/** Заказчик перевёл USDT по заявке: скриншоты или файлы перевода и, если есть, номер транзакции */
export interface TopUpPaidRequestDTO {
  /**
   * Номер (хеш) транзакции в сети TRON; необязателен, но ускоряет проверку
   * @minLength 0
   * @maxLength 255
   * @example "7c1e0f…9a2b"
   */
  txId?: string;
  /**
   * Ключи файлов из /api/files/transfer-proof/presign
   * @maxItems 10
   * @minItems 0
   */
  proofKeys: string[];
}

/** Проверка отправки и приёмки видео без создания оплачиваемого отклика */
export interface ModerationTrialRequest {
  /**
   * @minLength 0
   * @maxLength 64
   */
  moderatorUsername: string;
  /**
   * @minLength 0
   * @maxLength 1024
   */
  videoUrl: string;
  /**
   * Без оффера используем тестовую ставку 1 $ за 1 000 просмотров
   * @format uuid
   */
  campaignId?: string;
  /**
   * @minLength 0
   * @maxLength 64
   */
  contentTopic?: string;
  /**
   * Не задано — попытаться получить просмотры с площадки
   * @format int64
   * @min 0
   * @max 10000000000
   */
  views?: number;
  /**
   * @minLength 0
   * @maxLength 1024
   */
  statsRecordingKey?: string;
}

/** Статус тестовой заявки. Все суммы расчётные, деньги не перемещаются */
export interface ModerationTrialDTO {
  /** @format int64 */
  id?: number;
  publicId?: string;
  moderatorUsername?: string;
  campaignTitle?: string;
  videoUrl?: string;
  /** @format int64 */
  views?: number;
  /** @format int64 */
  payoutKopecks?: number;
  status?: string;
  /** @format int32 */
  payoutReductionPercent?: number;
  reason?: string;
  /** @format date-time */
  createdAt?: string;
}

export interface StudioPresignRequestDTO {
  /**
   * @minLength 0
   * @maxLength 160
   */
  filename: string;
  /**
   * @minLength 0
   * @maxLength 128
   */
  contentType: string;
  purpose: string;
  /** @format int64 */
  size: number;
}

export interface StudioPresignResponseDTO {
  uploadUrl?: string;
  key?: string;
}

export interface StudioActiveTemplateRequestDTO {
  /** @format uuid */
  templateId?: string;
  favorite?: boolean;
}

export interface StudioTelegramLinkDTO {
  url?: string;
  /** @format date-time */
  expiresAt?: string;
}

export interface StudioJobRequestDTO {
  sourceKey: string;
  /**
   * @minLength 0
   * @maxLength 160
   */
  filename: string;
  settings: StudioSettings;
  captions?: string;
  bannerKey?: string;
  /** @format uuid */
  bannerAssetId?: string;
  backgroundKey?: string;
  /** @format uuid */
  backgroundAssetId?: string;
}

export interface StudioJobDTO {
  /** @format uuid */
  id?: string;
  status?: string;
  origin?: string;
  filename?: string;
  /** @format int32 */
  progress?: number;
  /** @format int64 */
  queuePosition?: number;
  error?: string;
  settings?: StudioSettings;
  preset?: string;
  presetName?: string;
  /** @format uuid */
  batchId?: string;
  /** @format int64 */
  resultSize?: number;
  downloadUrl?: string;
  previewUrl?: string;
  /** @format date-time */
  retryUntil?: string;
  /** @format date-time */
  availableUntil?: string;
  canSendToTelegram?: boolean;
  /** @format date-time */
  createdAt?: string;
  /** @format date-time */
  startedAt?: string;
  /** @format date-time */
  finishedAt?: string;
}

export interface StudioRetryRequestDTO {
  quality?: string;
}

export interface StudioAssetRequestDTO {
  key: string;
  kind: string;
  /**
   * @minLength 0
   * @maxLength 120
   */
  name: string;
  shared?: boolean;
}

export interface StudioAssetDTO {
  /** @format uuid */
  id?: string;
  kind?: string;
  name?: string;
  shared?: boolean;
  own?: boolean;
  video?: boolean;
  /** @format int64 */
  sizeBytes?: number;
  url?: string;
  /** @format date-time */
  createdAt?: string;
}

/** Аккаунт, который креатор хочет привязать по проверочному коду */
export interface SocialVerificationRequestDTO {
  /**
   * Ник (с @ или без) или ссылка на профиль; для YouTube ещё id канала UC…
   * @minLength 0
   * @maxLength 300
   * @example "@my_channel"
   */
  account: string;
}

/** Найденный профиль и код, который креатор добавляет в его описание */
export interface SocialVerificationDTO {
  /**
   * Площадка
   * @example "TIKTOK"
   */
  platform?: string;
  /**
   * Название площадки для интерфейса
   * @example "TikTok"
   */
  platformLabel?: string;
  /** Идентификатор аккаунта на стороне площадки */
  externalId?: string;
  /** Ник; у YouTube может быть null */
  username?: string;
  displayName?: string;
  avatarUrl?: string;
  /** @format int64 */
  followers?: number;
  /**
   * Код для описания профиля
   * @example "OFFER-7KQ2PX"
   */
  code?: string;
  /** Куда вставить код, для подсказки в интерфейсе */
  codePlacement?: string;
  /** Код уже стоит в описании — можно сразу подтверждать */
  codeFound?: boolean;
  /** Аккаунт уже привязан к этому креатору */
  alreadyConnected?: boolean;
}

/** Привязанный аккаунт соцсети */
export interface SocialAccountDTO {
  /** @format uuid */
  id?: string;
  /**
   * Площадка
   * @example "TIKTOK"
   */
  platform?: string;
  /**
   * Название площадки для интерфейса
   * @example "TikTok"
   */
  platformLabel?: string;
  /** Идентификатор аккаунта на стороне площадки */
  externalId?: string;
  /** Ник аккаунта; может быть null */
  username?: string;
  displayName?: string;
  avatarUrl?: string;
  /** @format int64 */
  followers?: number;
  /** ACTIVE — аккаунт в работе, EXPIRED — нужна повторная привязка */
  status?: string;
  /** Когда аккаунт привязали, ISO-8601 */
  connectedAt?: string;
  /** До какого момента живёт токен, ISO-8601 */
  tokenExpiresAt?: string;
  /**
   * Как привязан: OAUTH — вход на площадке, SCRAPE — код в описании профиля
   * @example "SCRAPE"
   */
  linkMethod?: string;
}

/** Ссылка, по которой креатора отправляют на страницу согласия площадки */
export interface SocialAuthorizeResponseDTO {
  /**
   * Площадка
   * @example "TIKTOK"
   */
  platform?: string;
  /** Адрес страницы согласия */
  authorizationUrl?: string;
}

export interface TrafficVisitRequest {
  /** @format uuid */
  eventId: string;
}

/** Запрос ссылки на прямую загрузку файла в хранилище */
export interface PresignUploadRequestDTO {
  /**
   * Имя файла — из него берётся только расширение
   * @minLength 0
   * @maxLength 255
   * @example "photo.jpg"
   */
  filename: string;
  /**
   * MIME-тип файла, допускаются только изображения
   * @example "image/jpeg"
   */
  contentType: string;
}

/** Ссылка на прямую загрузку файла в хранилище */
export interface PresignUploadResponseDTO {
  /** Куда отправить PUT с телом файла и тем же Content-Type */
  uploadUrl?: string;
  /** Ключ файла — его передают при сохранении объявления */
  key?: string;
}

/** Партнёрская программа рекламодателя: условия, код приглашения и что принесли приглашённые */
export interface PartnerDTO {
  /** Подключена ли программа */
  active?: boolean;
  /**
   * Код приглашения для ссылки на лендинг; null — программа не подключена
   * @example "K7Q2M9XA"
   */
  code?: string;
  /** Когда подключена, ISO-8601; null — не подключена */
  joinedAt?: string;
  /**
   * Комиссия платформы с пополнений и выводов, %
   * @example 10
   */
  commissionPercent?: number;
  /**
   * Доля партнёра от комиссии платформы с приглашённых, %
   * @example 10
   */
  partnerSharePercent?: number;
  /**
   * Сколько рекламодателей зарегистрировалось по приглашению
   * @format int32
   */
  invitedCount?: number;
  /**
   * Сколько из них уже принесли вознаграждение
   * @format int32
   */
  activeCount?: number;
  /**
   * Заработано за всё время, в центах
   * @format int64
   */
  earnedKopecks?: number;
  /** Приглашённые рекламодатели, новые сверху */
  referrals?: PartnerReferralDTO[];
  /** Последние начисления, новые сверху */
  rewards?: PartnerRewardDTO[];
}

/** Рекламодатель, зарегистрированный по приглашению партнёра */
export interface PartnerReferralDTO {
  /** Имя рекламодателя */
  name?: string;
  /** Когда зарегистрировался, ISO-8601 */
  joinedAt?: string;
  /**
   * Сколько партнёр заработал на нём, в центах
   * @format int64
   */
  earnedKopecks?: number;
  /**
   * Сколько начислений он принёс
   * @format int32
   */
  rewardsCount?: number;
}

/** Начисление партнёру с комиссии платформы по операции приглашённого */
export interface PartnerRewardDTO {
  /**
   * Публичный номер начисления в кошельке партнёра
   * @example "K7Q2M9XA"
   */
  publicId?: string;
  /** Кто из приглашённых принёс начисление */
  referralName?: string;
  /** Операция приглашённого: TOP_UP или WITHDRAWAL */
  sourceType?: string;
  /**
   * Человекочитаемая операция
   * @example "Пополнение"
   */
  sourceTypeDescription?: string;
  /**
   * Комиссия платформы с операции, в центах
   * @format int64
   */
  commissionKopecks?: number;
  /**
   * Доля партнёра, в центах
   * @format int64
   */
  rewardKopecks?: number;
  createdAt?: string;
}

export interface PayoutReleaseRequestDTO {
  /** @format date-time */
  claimedAt: string;
}

/** Финансист отметил, что USDT отправлены: номер транзакции и скриншоты */
export interface TransferSentRequestDTO {
  /**
   * Номер (хеш) транзакции в выбранной сети
   * @minLength 0
   * @maxLength 255
   * @example "7c1e0f…9a2b"
   */
  txId: string;
  /**
   * Ключи скриншотов из /api/files/transfer-proof/presign
   * @maxItems 10
   * @minItems 0
   */
  proofKeys: string[];
  /**
   * Ссылка на транзакцию в обозревателе, пояснение
   * @minLength 0
   * @maxLength 2000
   * @example "https://tronscan.org/#/transaction/…"
   */
  comment?: string;
  /**
   * Момент взятия заявки из карточки без округления
   * @format date-time
   */
  claimedAt: string;
}

/** Отклонение операции: деньги возвращаются туда, откуда ушли */
export interface TransferRejectRequestDTO {
  /**
   * Причина, которую увидит владелец кошелька
   * @minLength 0
   * @maxLength 1000
   * @example "Адрес не похож на TRC-20, уточните кошелёк"
   */
  reason: string;
}

export interface PayoutTrialRequestDTO {
  network: "TRC20" | "BEP20" | "TON";
}

/** Вывод из кошелька заказчика: USDT уже отправлены, финансист прикладывает документы */
export interface WalletOperationRequestDTO {
  /**
   * Сумма в центах
   * @format int64
   * @example 5000000
   */
  amountKopecks: number;
  /**
   * Номер (хеш) транзакции в сети TRON
   * @minLength 0
   * @maxLength 255
   * @example "7c1e0f…9a2b"
   */
  txId: string;
  /**
   * Ключи скриншотов из /api/files/transfer-proof/presign
   * @maxItems 10
   * @minItems 0
   */
  proofKeys: string[];
  /**
   * Адрес TRON заказчика, куда ушли USDT
   * @minLength 0
   * @maxLength 64
   * @example "TQn9Y2khEsLJW1ChVWFMSMeRDow5KcbLSE"
   */
  tronAddress?: string;
  /**
   * Основание: номер счёта, договор, пояснение
   * @minLength 0
   * @maxLength 500
   * @example "Счёт №14 от 01.09"
   */
  comment?: string;
}

/** Заявка креатора на вывод USDT */
export interface PayoutCreateRequestDTO {
  /**
   * Сколько вывести, в центах; не больше доступного
   * @format int64
   * @example 300000
   */
  amountKopecks: number;
  network: "TRC20" | "BEP20" | "TON";
  /**
   * Адрес в выбранной сети USDT
   * @minLength 0
   * @maxLength 64
   * @example "TQn9Y2khEsLJW1ChVWFMSMeRDow5KcbLSE"
   */
  walletAddress: string;
  /**
   * Сумма к получению после обеих комиссий в центах, показанная креатору
   * @format int64
   * @example 269450
   */
  expectedTransferKopecks: number;
}

/** Новая тематика, если подходящей не нашлось */
export interface CampaignTopicCreateRequestDTO {
  /**
   * Название: от 2 до 48 символов — буквы, цифры, пробелы и знаки . , - & + / ( ) « » ' "
   * @minLength 0
   * @maxLength 48
   * @example "Кулинария"
   */
  name: string;
}

/** Тематика объявления со средней ставкой по ней и рекомендованной ставкой */
export interface CampaignTopicDTO {
  /**
   * Код тематики; его передают в topic при сохранении объявления
   * @example "TECH"
   */
  code?: string;
  /**
   * Название тематики
   * @example "Технологии и гаджеты"
   */
  description?: string;
  /**
   * Средняя ставка за 1000 просмотров по тематике, в центах: по ставкам других заказчиков, если их хотя бы три, иначе — оценка рынка из справочника. null — неизвестна
   * @format int64
   * @example 20000
   */
  averageRatePerThousandKopecks?: number;
  /**
   * Сколько объявлений легли в среднюю; 0 — средняя взята из справочника
   * @format int64
   * @example 12
   */
  ratedCampaigns?: number;
  /**
   * Рекомендованная ставка: средняя + 5%, округлённая до цента, в центах; null — средней нет
   * @format int64
   * @example 21000
   */
  recommendedRatePerThousandKopecks?: number;
}

/** Обмен кода из письма на JWT */
export interface VerifyCodeDTO {
  /** Для первой регистрации, после согласия на привязку источника */
  trafficEventId?: string;
  /** Явный отказ от привязки */
  trafficDeclined?: boolean;
  /**
   * Почта, на которую приходил код
   * @example "demo-creator@traffic.ru"
   */
  email: string;
  /**
   * Шестизначный код из письма
   * @example "123456"
   */
  code: string;
}

/** Результат входа */
export interface AuthResponseDTO {
  /** JWT для заголовка Authorization: Bearer */
  token?: string;
  /** Роль: CUSTOMER, CREATOR, FINANCE_MANAGER, ADMIN или SUPER_ADMIN */
  role?: string;
  /** Почта, она же логин */
  email?: string;
  name?: string;
}

/** Вход из мини-приложения Telegram */
export interface TelegramWebAppRequestDTO {
  /** Telegram.WebApp.initData как есть */
  initData: string;
  /**
   * Для Telegram без учётки: cr — новый креатор, cu — новый рекламодатель, have — есть учётка с почтой
   * @pattern cr|cu|have
   */
  action?: string;
  referralCode?: string;
  /** UUID перехода по ссылке источника. Учитывается только для новой учётки в течение 30 дней */
  trafficEventId?: string;
}

/** Результат входа из мини-приложения Telegram */
export interface TelegramWebAppDTO {
  /** DONE — вход выполнен, токен в auth; NEED_ACCOUNT — Telegram ни к чему не привязан, нужно выбрать action; NEED_EMAIL — войдите по почте и передайте secret в /telegram/attach */
  status?: string;
  /** Результат входа */
  auth?: AuthResponseDTO;
  /** Имя или @ник Telegram для подсказки */
  telegram?: string;
  /** Секрет для /telegram/attach при NEED_EMAIL */
  secret?: string;
  /** start_param из ссылки t.me/бот/app?startapp=… */
  startParam?: string;
}

/** Начало входа через Telegram. Роль — только со страницы регистрации */
export interface TelegramAuthStartRequestDTO {
  /** CUSTOMER или CREATOR для новой учётки; пусто — бот спросит сам */
  role?:
    | "CUSTOMER"
    | "CREATOR"
    | "FINANCE_MANAGER"
    | "ADMIN"
    | "SUPER_ADMIN"
    | "SERVICE";
  /**
   * @minLength 0
   * @maxLength 64
   */
  referralCode?: string;
  /** UUID перехода по ссылке источника. Учитывается только для новой учётки в течение 30 дней */
  trafficEventId?: string;
}

/** Попытка входа через Telegram: ссылка в бота и секрет, по которому браузер ждёт результат */
export interface TelegramAuthStartDTO {
  /** Ссылка t.me на бота с кодом входа */
  url?: string;
  /** Секрет попытки — хранится только в этом браузере */
  secret?: string;
  /** @format date-time */
  expiresAt?: string;
}

export interface TelegramAuthPollRequestDTO extends TelegramAuthSecretDTO {
  /** Для незавершённой попытки входа с сайта */
  trafficEventId?: string;
  trafficDeclined?: boolean;
}

export interface TelegramAuthSecretDTO {
  /**
   * @minLength 0
   * @maxLength 128
   */
  secret: string;
}

/** Состояние входа через Telegram */
export interface TelegramAuthPollDTO {
  /** PENDING — ждём бота; DONE — вход выполнен, токен в auth; NEED_EMAIL — Telegram подтверждён, но учётки нет: войдите по почте, и он привяжется; CANCELLED — отменено в боте; EXPIRED — попытка устарела */
  status?: string;
  /** Результат входа */
  auth?: AuthResponseDTO;
  /** Имя или @ник Telegram для подсказки */
  telegram?: string;
}

/** Запрос кода входа на почту */
export interface RequestCodeDTO {
  /**
   * Почта, на которую придёт код
   * @example "demo-creator@traffic.ru"
   */
  email: string;
}

/** Запрос на регистрацию */
export interface RegisterRequestDTO {
  /** Явный отказ от привязки */
  trafficDeclined?: boolean;
  /**
   * Почта, она же логин
   * @minLength 0
   * @maxLength 255
   * @example "creator@traffic.ru"
   */
  email: string;
  /**
   * Имя (как обращаться к человеку)
   * @minLength 1
   * @maxLength 255
   * @example "Аня"
   */
  name: string;
  /**
   * Роль: CUSTOMER (заказчик) или CREATOR (креатор)
   * @example "CREATOR"
   */
  role:
    | "CUSTOMER"
    | "CREATOR"
    | "FINANCE_MANAGER"
    | "ADMIN"
    | "SUPER_ADMIN"
    | "SERVICE";
  /**
   * Код приглашения партнёра из ссылки; неизвестный код не мешает регистрации
   * @minLength 0
   * @maxLength 64
   * @example "K7Q2M9XA"
   */
  referralCode?: string;
  /** UUID перехода по ссылке источника. Учитывается только для новой учётки в течение 30 дней */
  trafficEventId?: string;
}

export interface EmailCodeDTO {
  /**
   * @minLength 0
   * @maxLength 255
   */
  email: string;
  /**
   * @minLength 0
   * @maxLength 16
   */
  code?: string;
}

/** Отклик креатора на объявление */
export interface ApplicationCreateRequestDTO {
  /**
   * ID объявления
   * @format uuid
   */
  campaignId: string;
  /**
   * Ссылка на выложенный ролик; площадка определяется по ней: YouTube, TikTok или Instagram. Без ссылки оффер берётся в работу (IN_PROGRESS), ролик прикладывается позже
   * @minLength 0
   * @maxLength 1024
   * @example "https://www.tiktok.com/@demo/video/123"
   */
  videoUrl?: string;
  /** Комментарий заказчику: что сняли и почему так */
  comment?: string;
  /** Объявление «ссылка и промокод»: беру надбавку за рекламную ссылку в профиле */
  withLink?: boolean;
  /** Объявление «ссылка и промокод»: беру надбавку за промокод в закреплённом комментарии */
  withPromo?: boolean;
  /**
   * Тематика ролика из contentRates объявления; обязательна, если заказчик задал ставки по тематикам
   * @minLength 0
   * @maxLength 64
   * @example "CS и Dota 2"
   */
  contentTopic?: string;
  /**
   * Запись экрана со статистикой ролика из /api/files/stats-recording/presign: просмотры, география и возраст аудитории; обязательна при подаче ролика
   * @minLength 0
   * @maxLength 512
   */
  statsRecordingKey?: string;
}

/** Подтверждение расчёта и подача работы «ссылка и промокод» */
export interface SnapshotSubmitRequestDTO {
  /**
   * snapshotId из расчёта, который креатор видел и подтверждает
   * @format int64
   */
  snapshotId: number;
  /** Вариант из расчёта: ссылка в профиле; должен совпасть с текущим выбором */
  withLink?: boolean;
  /** Вариант из расчёта: промокод в закрепе; должен совпасть с текущим выбором */
  withPromo?: boolean;
  /**
   * Скриншот профиля со ссылкой из /api/files/placement-proof/presign; обязателен, если автопроверка ссылку не нашла
   * @minLength 0
   * @maxLength 512
   */
  linkProofKey?: string;
  /**
   * Скриншот или запись экрана с закреплённым комментарием; обязателен для надбавки за промокод
   * @minLength 0
   * @maxLength 512
   */
  promoProofKey?: string;
  /**
   * Ссылка на сам закреплённый комментарий, если площадка её даёт
   * @minLength 0
   * @maxLength 1024
   */
  promoCommentUrl?: string;
  /**
   * Запись экрана со статистикой ролика из /api/files/stats-recording/presign: просмотры, география и возраст аудитории; обязательна при подаче ролика
   * @minLength 0
   * @maxLength 512
   */
  statsRecordingKey?: string;
  /** Комментарий заказчику */
  comment?: string;
}

/** Ролик для расчёта работы «ссылка и промокод» */
export interface SnapshotQuoteRequestDTO {
  /**
   * Ссылка на выложенный ролик: YouTube, TikTok или Instagram
   * @minLength 0
   * @maxLength 1024
   * @example "https://www.tiktok.com/@demo/video/123"
   */
  videoUrl: string;
  /**
   * Тематика ролика из contentRates объявления; обязательна, если заказчик задал ставки по тематикам
   * @minLength 0
   * @maxLength 64
   * @example "CS и Dota 2"
   */
  contentTopic?: string;
}

/** Предварительный расчёт работы «ссылка и промокод» по свежему снимку просмотров. Подтверждается подачей с тем же snapshotId, пока не истёк expiresAt */
export interface SnapshotQuoteDTO {
  /**
   * Номер снимка: его подтверждает подача
   * @format int64
   */
  snapshotId?: number;
  /** Когда сняты просмотры, ISO-8601 */
  capturedAt?: string;
  /** До какого момента расчёт можно подтвердить, ISO-8601 */
  expiresAt?: string;
  /**
   * Откуда просмотры
   * @example "ScrapeCreators"
   */
  source?: string;
  /** Ссылка на ролик, развёрнутая до полной */
  videoUrl?: string;
  /**
   * Площадка ролика
   * @example "TikTok"
   */
  platformDescription?: string;
  /** Когда ролик опубликован, ISO-8601; null — площадка не отдала */
  videoPublishedAt?: string;
  /**
   * Все просмотры ролика на момент снимка
   * @format int64
   */
  views?: number;
  /**
   * Оплачиваемые просмотры: с учётом ограничений по репутации, округлены вниз до сотен
   * @format int64
   */
  billableViews?: number;
  /** Сработал лимит для креатора со статусом RESTRICTED */
  cappedForNewCreator?: boolean;
  /**
   * Порог оплаты объявления; null — без порога
   * @format int64
   */
  minPaidViews?: number;
  /** Ролик не дотянул до порога оплаты: сумма 0 */
  belowMinPaidViews?: boolean;
  /**
   * Потолок оплачиваемых просмотров за ролик; null — без потолка
   * @format int64
   */
  maxPaidViews?: number;
  /**
   * Просмотры, за которые платят: оплачиваемые, срезанные потолком объявления
   * @format int64
   */
  paidViews?: number;
  /** Просмотры урезаны потолком объявления за ролик */
  cappedByMaxPaidViews?: boolean;
  /**
   * Ставка за 1000 просмотров, в центах: база
   * @format int64
   */
  baseRatePerThousandKopecks?: number;
  /**
   * Надбавка за ссылку, в центах за 1000 просмотров
   * @format int64
   */
  linkBonusPerThousandKopecks?: number;
  /**
   * Надбавка за промокод, в центах за 1000 просмотров
   * @format int64
   */
  promoBonusPerThousandKopecks?: number;
  /**
   * Ставка выбранного варианта
   * @format int64
   */
  rateKopecks?: number;
  /** Выбрана надбавка за ссылку */
  withLink?: boolean;
  /** Выбрана надбавка за промокод */
  withPromo?: boolean;
  /**
   * База, в центах
   * @format int64
   */
  baseKopecks?: number;
  /**
   * Надбавка за ссылку, в центах; 0 — не выбрана
   * @format int64
   */
  linkKopecks?: number;
  /**
   * Надбавка за промокод, в центах; 0 — не выбрана
   * @format int64
   */
  promoKopecks?: number;
  /**
   * База и надбавки до потолка на ролик и остатка бюджета
   * @format int64
   */
  grossKopecks?: number;
  /**
   * Потолок вознаграждения за ролик; null — без потолка
   * @format int64
   */
  maxRewardPerVideoKopecks?: number;
  /**
   * Остаток бюджета объявления
   * @format int64
   */
  budgetRemainingKopecks?: number;
  /** Сумма упёрлась в потолок на ролик или остаток бюджета */
  limited?: boolean;
  /**
   * Сумма работы при подтверждении всех выбранных надбавок
   * @format int64
   */
  totalKopecks?: number;
  /**
   * Сумма, если ни одну надбавку не подтвердят: только база
   * @format int64
   */
  baseOnlyKopecks?: number;
  /** Комиссия платформы при выводе, % */
  commissionPercent?: number;
  /**
   * Комиссия с totalKopecks
   * @format int64
   */
  commissionKopecks?: number;
  /**
   * totalKopecks после комиссии
   * @format int64
   */
  netKopecks?: number;
  /** Автопроверка ссылки в профиле: FOUND, MISSING, UNKNOWN; null — ссылка не выбрана */
  linkCheckState?: string;
  /** Человекочитаемый итог автопроверки */
  linkCheckStateDescription?: string;
  /** Что увидела автопроверка */
  linkCheckDetail?: string;
  /**
   * Сколько дней держать ссылку и закреп после подачи
   * @format int32
   */
  retentionDays?: number;
  /** До какого момента держать ссылку и закреп, если подать сейчас, ISO-8601 */
  retainUntil?: string;
}

export interface CreateTrafficLinkRequest {
  name?: string;
}

export interface TrafficFunnel {
  /** @format int64 */
  creatorRegistrations?: number;
  /** @format int64 */
  advertiserRegistrations?: number;
  /** @format int64 */
  telegramCreators?: number;
  /** @format int64 */
  telegramAdvertisers?: number;
  /** @format int64 */
  returnedCreators?: number;
  /** @format int64 */
  returnedAdvertisers?: number;
  /** @format int64 */
  creatorsWithAccounts?: number;
  /** @format int64 */
  creatorsWithApplications?: number;
  /** @format int64 */
  creatorsWithVideos?: number;
  /** @format int64 */
  creatorsWithApprovedVideos?: number;
  /** @format int64 */
  submittedVideos?: number;
  /** @format int64 */
  approvedVideos?: number;
  /** @format int64 */
  videoViews?: number;
  /** @format int64 */
  advertisersWithCampaigns?: number;
  /** @format int64 */
  advertisersWithActiveCampaigns?: number;
  /** @format int64 */
  campaigns?: number;
  /** @format int64 */
  activeCampaigns?: number;
  /** @format int64 */
  campaignVideos?: number;
  /** @format int64 */
  campaignViews?: number;
}

export interface TrafficLinkDTO {
  code?: string;
  name?: string;
  enabled?: boolean;
  /** @format date-time */
  createdAt?: string;
  /** @format int64 */
  totalVisits?: number;
  /** @format int64 */
  periodVisits?: number;
  funnel?: TrafficFunnel;
  telegramUrl?: string;
}

/** Отклик в очереди антифрода: сам отклик, последний замер и решение админа */
export interface FraudApplicationDTO {
  /** Отклик креатора: и в списке заказчика, и в списке креатора */
  application?: ApplicationDTO;
  creatorEmail?: string;
  /**
   * Подписчики аккаунта креатора на площадке ролика; null — неизвестно
   * @format int64
   */
  creatorFollowers?: number;
  /** Замер просмотров ролика в конкретный момент */
  latestSnapshot?: ViewSnapshotDTO;
  /**
   * Начислено, но ещё не зачислено в кошелёк, в центах
   * @format int64
   */
  uncreditedKopecks?: number;
  fraudCheckedAt?: string;
  fraudReviewedAt?: string;
  /** Имя админа, принявшего решение */
  fraudReviewedBy?: string;
  fraudReviewComment?: string;
}

/** Замер просмотров ролика в конкретный момент */
export interface ViewSnapshotDTO {
  /** Когда сняли замер, ISO-8601 */
  capturedAt?: string;
  /**
   * Просмотры на момент замера
   * @format int64
   */
  views?: number;
  /** Просмотры по странам (ISO 3166-1 alpha-2); null — площадка географию не отдала */
  countryViews?: Record<string, number>;
  /** Откуда взяли: YOUTUBE_API, TIKTOK_API, INSTAGRAM_API, MANUAL */
  source?: string;
  /** Человекочитаемый источник */
  sourceDescription?: string;
  /**
   * Лайки; null — площадка не отдала
   * @format int64
   */
  likes?: number;
  /** @format int64 */
  comments?: number;
  /** @format int64 */
  shares?: number;
  /** @format int64 */
  saves?: number;
  /**
   * Охват — уникальные аккаунты (Instagram)
   * @format int64
   */
  reach?: number;
  /**
   * Просмотры с досмотром (YouTube engagedViews)
   * @format int64
   */
  engagedViews?: number;
  /**
   * Среднее время просмотра, секунды
   * @format double
   */
  avgWatchSeconds?: number;
  /**
   * Средний процент досмотра (YouTube)
   * @format double
   */
  avgViewPercentage?: number;
  /** Просмотры по источникам трафика (YouTube) */
  trafficSources?: Record<string, number>;
}

export interface DigestInviteDTO {
  url?: string;
  /** @format date-time */
  expiresAt?: string;
}

export interface SendDigestRequest {
  /** @format date */
  from?: string;
  /** @format date */
  to?: string;
}

export interface DigestStatusDTO {
  botUsername?: string;
  recipient?: string;
  pendingRecipient?: string;
  /** @format uuid */
  pendingId?: string;
  /** @format date-time */
  expiresAt?: string;
  connected?: boolean;
  /** @format date */
  reportDay?: string;
  deliveryStatus?: "NONE" | "SENT" | "UNCONFIRMED" | "UNKNOWN";
  /** @format int32 */
  attempts?: number;
  /** @format date-time */
  retryAt?: string;
}

/** Просмотры ролика от внешнего анализатора */
export interface ViewsUpdateRequestDTO {
  /**
   * Накопленное число просмотров ролика
   * @format int64
   * @example 12400
   */
  views: number;
  /** Просмотры по странам, коды ISO 3166-1 alpha-2, например {"RU": 12000, "KZ": 300}; null — география неизвестна */
  countryViews?: Record<string, number>;
}

/** Статус менеджера модерации */
export interface ModeratorActiveRequestDTO {
  /** true — активен, получает заявки; false — неактивен */
  active?: boolean;
}

/** Смена статуса объявления */
export interface CampaignStatusUpdateRequestDTO {
  /**
   * Новый статус: DRAFT, ACTIVE, PAUSED или COMPLETED
   * @example "ACTIVE"
   */
  status: "DRAFT" | "ACTIVE" | "PAUSED" | "COMPLETED";
}

/** Решение по отклику: заказчика или менеджера на модерации */
export interface ApplicationStatusUpdateRequestDTO {
  /**
   * Новый статус: APPROVED, REJECTED или COMPLETED
   * @example "APPROVED"
   */
  status: "IN_PROGRESS" | "PENDING" | "APPROVED" | "REJECTED" | "COMPLETED";
  /**
   * Причина отказа: обязательна для REJECTED, её видит креатор
   * @minLength 0
   * @maxLength 2000
   * @example "Ролик не по брифу"
   */
  reason?: string;
  /** Номер доработки в просмотренной карточке. До первого запроса передаём 0 */
  revisionCount?: number;
}

/** Решение модератора или заказчика по одной надбавке */
export interface PlacementDecisionRequestDTO {
  /** VERIFIED — подтвердить, REJECTED — не подтверждать (нужна причина) */
  decision: "NOT_SELECTED" | "PENDING" | "VERIFIED" | "EARNED" | "REJECTED";
  /** Причина отказа; её увидит креатор */
  reason?: string;
}

export interface SetTrafficLinkEnabledRequest {
  enabled: boolean;
}

/** Ручная смена репутации креатора */
export interface TrustUpdateRequestDTO {
  /** NEW, TRUSTED, RESTRICTED, BLOCKED; null — снять ручную отметку и вернуть автоматике */
  trustLevel?: "NEW" | "TRUSTED" | "RESTRICTED" | "BLOCKED";
  /**
   * @minLength 0
   * @maxLength 2000
   */
  note?: string;
}

/** Креатор с репутацией и историей проверок */
export interface CreatorTrustDTO {
  /** @format int64 */
  userId?: number;
  name?: string;
  email?: string;
  /** NEW, TRUSTED, RESTRICTED, BLOCKED */
  trustLevel?: string;
  trustLevelDescription?: string;
  /** Уровень выставлен админом руками */
  manual?: boolean;
  note?: string;
  updatedAt?: string;
  /** Кто менял; null — автоматика */
  updatedBy?: string;
  /**
   * Подтверждённых накруток
   * @format int32
   */
  strikes?: number;
  /**
   * Роликов на проверке
   * @format int32
   */
  suspicious?: number;
  /**
   * Чистых оплаченных роликов
   * @format int32
   */
  cleanPaid?: number;
  /**
   * Всего откликов
   * @format int32
   */
  totalApplications?: number;
  registeredAt?: string;
}

/** Решение админа по отклику */
export interface FraudReviewRequestDTO {
  /** VERIFIED — честно, FRAUD — накрутка, AUTO — вернуть автоматике */
  decision: "VERIFIED" | "FRAUD" | "AUTO";
  /**
   * @minLength 0
   * @maxLength 2000
   */
  comment?: string;
}

/** Кошелёк заказчика: свободные деньги и сколько уже распределено по объявлениям */
export interface WalletDTO {
  /**
   * ID пользователя-заказчика
   * @format int64
   */
  userId?: number;
  customerName?: string;
  /** Почта заказчика, она же логин */
  customerEmail?: string;
  /** Компания заказчика; null — профиль не заполнен */
  customerCompany?: string;
  /**
   * Свободные средства, в центах
   * @format int64
   */
  balanceKopecks?: number;
  /**
   * Сумма бюджетов всех объявлений заказчика, в центах
   * @format int64
   */
  allocatedKopecks?: number;
  /**
   * Уже начислено креаторам по всем объявлениям, в центах
   * @format int64
   */
  spentKopecks?: number;
  /** Адрес TRON платформы для пополнения USDT (TRC-20); null — не настроен */
  topUpTronAddress?: string;
  /**
   * Комиссия платформы, %: при пополнении платится сверху суммы, при выводе удерживается
   * @example 10
   */
  commissionPercent?: number;
  updatedAt?: string;
}

/** Строка списка операций: суть, откуда → куда и статус; подробности — отдельной ручкой по publicId */
export interface OperationRowDTO {
  /**
   * Публичный номер операции для ссылок
   * @example "K7Q2M9XA"
   */
  publicId?: string;
  /** Тип: TOP_UP, WITHDRAWAL, ALLOCATION, RELEASE, EARNING, PAYOUT, REFERRAL_REWARD, ADMIN_CREDIT */
  type?: string;
  /**
   * Что за операция
   * @example "Начисление за просмотры"
   */
  title?: string;
  /** Уточнение: объявление или комментарий; может быть null */
  subtitle?: string;
  /**
   * Сумма в центах со знаком относительно кошелька
   * @format int64
   */
  amountKopecks?: number;
  /** Статус: DONE, PENDING, SENT, CONFIRMED, REJECTED, CANCELLED */
  status?: string;
  statusDescription?: string;
  /** Чей кошелёк */
  ownerName?: string;
  /** Одна сторона движения денег: откуда они ушли или куда пришли */
  source?: FlowPointDTO;
  /** Одна сторона движения денег: откуда они ушли или куда пришли */
  destination?: FlowPointDTO;
  createdAt?: string;
  network?: "TRC20" | "BEP20" | "TON";
  /**
   * Сумма к отправке после комиссий в центах
   * @format int64
   */
  transferKopecks?: number;
  /** @format int64 */
  networkFeeKopecks?: number;
  /** @format int64 */
  claimedById?: number;
  claimedByName?: string;
  claimedAt?: string;
  trial?: boolean;
  /** Самое раннее одобрение ролика в выплате, ISO-8601 */
  approvedAt?: string;
  /** Крайний срок отправки выплаты креатору, ISO-8601 */
  dueAt?: string;
}

/** Решение менеджера по ролику в боте модерации */
export interface ModerationDecisionDTO {
  /** @format int64 */
  id?: number;
  /**
   * id отклика; null — креатор его потом удалил
   * @format uuid
   */
  applicationId?: string;
  applicationPublicId?: string;
  campaignTitle?: string;
  creatorName?: string;
  videoUrl?: string;
  /** Текущий статус отклика: решение могли потом поменять на сайте */
  applicationStatus?: string;
  /** Ник менеджера без @ */
  moderatorUsername?: string;
  /** «@ivan_moder (Иван)» */
  moderatorLabel?: string;
  /** APPROVED или REJECTED */
  decision?: string;
  /** Причина отказа или снижения выплаты */
  reason?: string;
  /**
   * Процент снижения при одобрении
   * @format int32
   */
  payoutReductionPercent?: number;
  /**
   * Когда заявка пришла менеджеру
   * @format date-time
   */
  assignedAt?: string;
  /**
   * Когда менеджер нажал кнопку
   * @format date-time
   */
  decidedAt?: string;
}

export interface Telegram {
  botEnabled?: boolean;
  botUsername?: string;
  botUrl?: string;
  linked?: boolean;
  telegramUsername?: string;
  /** @format date-time */
  linkedAt?: string;
}

export interface Preset {
  id?: string;
  name?: string;
  url?: string;
}

export interface StudioOverviewDTO {
  admin?: boolean;
  unlimited?: boolean;
  /** @format int32 */
  dailyLimit?: number;
  /** @format int32 */
  remaining?: number;
  /** @format int32 */
  maxActive?: number;
  /** @format int32 */
  active?: number;
  /** @format date-time */
  quotaResetsAt?: string;
  /** @format int64 */
  sourceMaxBytes?: number;
  /** @format int64 */
  bannerMaxBytes?: number;
  /** @format int64 */
  backgroundMaxBytes?: number;
  rendererAvailable?: boolean;
  /** @format uuid */
  activeTemplateId?: string;
  /** @format uuid */
  favoriteTemplateId?: string;
  telegram?: Telegram;
  presets?: Preset[];
}

/** Как сейчас привязываются аккаунты соцсетей */
export interface SocialModeDTO {
  /**
   * OAUTH — вход на площадке (/authorize), SCRAPE — ник и код в описании профиля (/verification)
   * @example "SCRAPE"
   */
  mode?: string;
  /** Привязка настроена на сервере; false — ручки отвечают 503 */
  available?: boolean;
}

/** Страница рейтинга креаторов */
export interface CreatorRatingPageDTO {
  items?: CreatorRatingRowDTO[];
  /**
   * Номер страницы, с нуля
   * @format int32
   */
  page?: number;
  /**
   * Размер страницы
   * @format int32
   */
  size?: number;
  /**
   * Креаторов в рейтинге всего
   * @format int32
   */
  totalItems?: number;
  /**
   * Страниц всего
   * @format int32
   */
  totalPages?: number;
  /** Когда рейтинг пересчитан, ISO-8601 */
  updatedAt?: string;
}

/** Строка рейтинга креаторов */
export interface CreatorRatingRowDTO {
  /**
   * Место, с единицы
   * @format int32
   */
  place?: number;
  /**
   * ID пользователя-креатора: ведёт на его страницу в рейтинге
   * @format int64
   */
  userId?: number;
  /** Отображаемое имя из профиля, иначе имя учётной записи */
  name?: string;
  /**
   * Заработано за просмотры всего, центы
   * @format int64
   */
  earnedKopecks?: number;
  /**
   * По скольким объявлениям были начисления
   * @format int32
   */
  campaignsCount?: number;
}

/** Верх рейтинга для плашки на главной */
export interface CreatorRatingTopDTO {
  creators?: CreatorRatingRowDTO[];
  /**
   * Сколько креаторов в рейтинге всего
   * @format int32
   */
  totalCreators?: number;
  /** Когда рейтинг пересчитан, ISO-8601 */
  updatedAt?: string;
}

/** Сколько креатор заработал на одном объявлении */
export interface CreatorCampaignEarningDTO {
  /** Публичный номер объявления; null — объявление удалено */
  campaignPublicId?: string;
  campaignTitle?: string;
  /**
   * Заработано по объявлению, центы
   * @format int64
   */
  earnedKopecks?: number;
  /**
   * Сколько было начислений
   * @format int32
   */
  accruals?: number;
  /** Последнее начисление, ISO-8601 */
  lastEarningAt?: string;
}

/** Креатор в рейтинге: место и заработок по объявлениям */
export interface CreatorRatingDetailDTO {
  /** @format int32 */
  place?: number;
  /** @format int64 */
  userId?: number;
  name?: string;
  /**
   * Заработано за просмотры всего, центы
   * @format int64
   */
  earnedKopecks?: number;
  /**
   * Креаторов в рейтинге всего
   * @format int32
   */
  totalCreators?: number;
  /** Последнее начисление, ISO-8601 */
  lastEarningAt?: string;
  /** Заработок по объявлениям, больший сверху */
  campaigns?: CreatorCampaignEarningDTO[];
  /** Когда рейтинг пересчитан, ISO-8601 */
  updatedAt?: string;
}

/** Курс USDT/USD: сколько долларов стоит 1 USDT; суммы платформы в долларах, USDT идёт по номиналу */
export interface UsdtRateDTO {
  /**
   * Цена покупки 1 USDT в долларах
   * @example 1
   */
  askPrice?: number;
  /**
   * Цена продажи 1 USDT в долларах
   * @example 1
   */
  bidPrice?: number;
  /** Когда курс получен с биржи, ISO-8601 */
  fetchedAt?: string;
  /**
   * Источник курса
   * @example "fixed"
   */
  source?: string;
}

/** Кто пригласил: показывается на лендинге рекламодателя по коду из ссылки */
export interface PartnerInviteDTO {
  /**
   * Код приглашения
   * @example "K7Q2M9XA"
   */
  code?: string;
  /** Имя партнёра */
  name?: string;
  /** Компания партнёра; null — не указана в профиле */
  company?: string;
}

/** Карточка объявления на публичной доске */
export interface CampaignBoardDTO {
  /** @format uuid */
  id?: string;
  /** Короткий номер для публичных ссылок */
  publicId?: string;
  title?: string;
  /**
   * Публичное название организации для этого оффера
   * @maxLength 100
   */
  organizationName?: string;
  /** Временная ссылка на фотографию; null — фото не загружено */
  photoUrl?: string;
  /**
   * Ставка за 1000 просмотров, в центах; при ставках по тематикам — наибольшая из них
   * @format int64
   */
  ratePerThousandKopecks?: number;
  /** Ставки по тематикам роликов; пусто — одна ставка на все ролики */
  contentRates?: CampaignContentRateDTO[];
  /**
   * Выделенный бюджет, в центах
   * @format int64
   */
  budgetKopecks?: number;
  /**
   * Уже начислено креаторам, в центах
   * @format int64
   */
  spentKopecks?: number;
  /**
   * Остаток бюджета, в центах
   * @format int64
   */
  remainingKopecks?: number;
  /** У активного оффера закончился бюджет. */
  budgetExhausted?: boolean;
  /** Площадки, с которых принимаются ролики: INSTAGRAM, TIKTOK, YOUTUBE_SHORTS */
  platforms?: string[];
  /** На какую аудиторию рассчитан оффер: CIS, WORLD; на оплату не влияет */
  viewRegion?: string;
  /**
   * Человекочитаемый регион аудитории
   * @example "СНГ"
   */
  viewRegionDescription?: string;
  /**
   * Минимальная длина ролика в секундах; null — без ограничения
   * @format int32
   */
  minVideoSeconds?: number;
  /**
   * Сколько просмотров должен набрать ролик, чтобы его оплатили; null — оплачиваются все
   * @format int64
   */
  minPaidViews?: number;
  /**
   * Сколько просмотров одного ролика оплачивается максимум; null — без потолка
   * @format int64
   */
  maxPaidViews?: number;
  /**
   * Сколько роликов может подать один креатор; null — без ограничения
   * @format int32
   */
  maxVideosPerCreator?: number;
  /** С какого момента принимаются отклики, ISO-8601; null — сразу */
  startsAt?: string;
  /** До какого момента принимаются отклики, ISO-8601; null — бессрочно */
  endsAt?: string;
  /**
   * Сколько материалов приложил заказчик
   * @format int32
   */
  materialsCount?: number;
  /** Как платит объявление: CONTINUOUS или SNAPSHOT («ссылка и промокод») */
  paymentModel?: string;
  /**
   * Надбавка за ссылку в профиле, в центах за 1000 просмотров; 0 — нет
   * @format int64
   */
  linkBonusPerThousandKopecks?: number;
  /**
   * Надбавка за промокод в закрепе, в центах за 1000 просмотров; 0 — нет
   * @format int64
   */
  promoBonusPerThousandKopecks?: number;
  customerName?: string;
  /** Компания заказчика; null — профиль не заполнен */
  customerCompany?: string;
  /**
   * Всего откликов по объявлению
   * @format int32
   */
  applicationsCount?: number;
  createdAt?: string;
}

/** Объявление в своём сегменте — среди других запущенных объявлений той же тематики */
export interface CampaignSegmentDTO {
  /**
   * Код тематики; null — тематика не выбрана, сегмента нет
   * @example "TECH"
   */
  topic?: string;
  /**
   * Название тематики
   * @example "Технологии и гаджеты"
   */
  topicDescription?: string;
  /**
   * Сколько других запущенных объявлений в тематике
   * @format int64
   * @example 12
   */
  campaignsCount?: number;
  /** Хватает ли объявлений для сравнения; если нет — медианы и проценты пустые */
  comparable?: boolean;
  /**
   * С какого числа других объявлений тематики сравниваем
   * @format int32
   * @example 3
   */
  minCampaignsCount?: number;
  /** Ставка или бюджет объявления против других объявлений его тематики */
  rate?: CampaignSegmentMetricDTO;
  /** Ставка или бюджет объявления против других объявлений его тематики */
  budget?: CampaignSegmentMetricDTO;
  /**
   * Средняя рыночная ставка за 1000 просмотров по тематике, в центах; null — неизвестна: тематику добавил заказчик
   * @format int64
   * @example 20000
   */
  marketRatePerThousandKopecks?: number;
  /**
   * На сколько процентов ставка выше рыночной по тематике, со знаком; null — не с чем сравнить
   * @format int32
   * @example -10
   */
  marketRateDiffPercent?: number;
}

/** Ставка или бюджет объявления против других объявлений его тематики */
export interface CampaignSegmentMetricDTO {
  /**
   * Значение у этого объявления, в центах; null — не заполнено
   * @format int64
   * @example 18000
   */
  kopecks?: number;
  /**
   * Медиана по другим объявлениям тематики, в центах; null — сравнивать не с чем
   * @format int64
   * @example 15000
   */
  medianKopecks?: number;
  /**
   * На сколько процентов значение выше медианы, со знаком: −20 — ниже на 20%; null — сравнивать не с чем
   * @format int32
   * @example 20
   */
  diffPercent?: number;
  /**
   * У какой доли других объявлений тематики значение ниже, в процентах; null — сравнивать не с чем
   * @format int32
   * @example 75
   */
  higherThanPercent?: number;
}

export interface PayoutBotDTO {
  botUsername?: string;
  linked?: boolean;
  trialEnabled?: boolean;
  awaitingCode?: boolean;
}

/** Кошелёк креатора: сколько доступно к выводу и что уже было */
export interface CreatorWalletDTO {
  /** @format int64 */
  userId?: number;
  /**
   * Доступно к выводу, в центах
   * @format int64
   */
  balanceKopecks?: number;
  /**
   * Зарезервировано в незакрытых заявках на вывод, в центах
   * @format int64
   */
  reservedKopecks?: number;
  /**
   * Выведено по подтверждённым заявкам, в центах
   * @format int64
   */
  paidOutKopecks?: number;
  /**
   * Всего зачислено в кошелёк за просмотры, в центах
   * @format int64
   */
  earnedKopecks?: number;
  /**
   * Начислено по откликам, но ещё не зачислено в кошелёк, в центах
   * @format int64
   */
  pendingKopecks?: number;
  /** Зачислено за приглашения за всё время. Уже учтено в кошельке. */
  referralEarnedKopecks?: number;
  /** Только заявки с полностью подтверждённым составом до комиссий. */
  payoutReferrals?: { publicId: string; grossKopecks: number; referralKopecks: number }[];
  /** Только незачисленная часть своих работ. availableFrom — конец ожидания, если известен. */
  holds?: {
    publicId?: string;
    campaignTitle?: string;
    platform?: string;
    amountKopecks: number;
    approvedAt?: string | null;
    availableFrom?: string | null;
    payoutReductionPercent?: number | null;
    payoutReductionReason?: string | null;
    accruedKopecks?: number;
    creditedKopecks?: number;
  }[];
  /** Можно подать заявку хотя бы в одной сети с учётом минимума, комиссий и ограничений */
  payoutAvailable?: boolean;
  /**
   * Минимальная сумма заявки на вывод, в центах
   * @format int64
   * @example 1000
   */
  minPayoutKopecks?: number;
  /**
   * Комиссия платформы с вывода, %: удерживается из суммы заявки
   * @example 10
   */
  commissionPercent?: number;
  /** Сети вывода и дополнительный фиксированный сбор в центах */
  payoutNetworks?: NetworkFee[];
  updatedAt?: string;
}

/** Сети вывода и дополнительный фиксированный сбор в центах */
export interface NetworkFee {
  network?: "TRC20" | "BEP20" | "TON";
  /** @format int64 */
  networkFeeKopecks?: number;
}

/** Медианы по запущенным объявлениям площадки; пока объявлений нет — базовые значения */
export interface CampaignBenchmarkDTO {
  /**
   * Медианная ставка за 1000 просмотров, в центах
   * @format int64
   * @example 15000
   */
  medianRatePerThousandKopecks?: number;
  /**
   * Медианный бюджет объявления, в центах
   * @format int64
   * @example 10000000
   */
  medianBudgetKopecks?: number;
  /**
   * Минимальный бюджет, с которым объявление можно запустить, в центах
   * @format int64
   * @example 1000000
   */
  minBudgetKopecks?: number;
  /** Самые популярные тематики, до 10, со средними ставками за 1000 просмотров, в порядке показа; остальные — поиском в /api/campaigns/topics */
  topics?: CampaignTopicDTO[];
}

/** Вкладка левого меню личного кабинета */
export interface CabinetTabDTO {
  /** Код вкладки, по нему фронт закрывает страницы раздела */
  key?: string;
  /** Адрес раздела во фронте */
  path?: string;
  /** Название в боковом меню */
  label?: string;
  /** Короткое название для нижней панели на телефоне */
  shortLabel?: string;
  /** Имя иконки из набора фронта */
  icon?: string;
  /** Подсвечивать только на точном совпадении адреса, без вложенных страниц */
  exact?: boolean;
}

/** Текущий пользователь */
export interface CurrentUserDTO {
  /** @format int64 */
  id?: number;
  /** Логин (e-mail) */
  username?: string;
  name?: string;
  /** Роль: CUSTOMER, CREATOR, FINANCE_MANAGER, ADMIN или SUPER_ADMIN */
  role?: string;
  /** Вкладки кабинета в порядке меню */
  tabs?: CabinetTabDTO[];
  /** Временная ссылка на аватарку; null — аватарки нет */
  avatarUrl?: string;
  /** Почта для входа; null — учётка заведена через Telegram и почты пока нет */
  email?: string;
  /** true — войти можно только через Telegram */
  telegramOnly?: boolean;
}

/** Доступ к тестовой подаче и подключённые получатели без данных рабочих заявок */
export interface ModerationTrialOptions {
  allowed?: boolean;
  botEnabled?: boolean;
  botUsername?: string;
  moderators?: Recipient[];
}

export interface Recipient {
  username?: string;
  busy?: boolean;
}

export interface CampaignRow {
  /** @format uuid */
  campaignId?: string;
  title?: string;
  status?: "DRAFT" | "ACTIVE" | "PAUSED" | "COMPLETED";
  /** Ролики по времени отправки на модерацию. Статусы, просмотры и начисления на момент отчёта */
  metrics?: VideoMetrics;
}

export interface PlatformRow {
  platform?: "TELEGRAM" | "INSTAGRAM" | "TIKTOK" | "YOUTUBE_SHORTS";
  /** @format int64 */
  activeAccounts?: number;
  /** @format int64 */
  newAccounts?: number;
  /** @format int64 */
  activeOwners?: number;
  /** Ролики по времени отправки на модерацию. Статусы, просмотры и начисления на момент отчёта */
  metrics?: VideoMetrics;
}

export interface VideoAnalyticsDTO {
  /** Начало периода включительно. Отсутствует для всего времени */
  from?: string;
  /** Конец периода не включительно */
  to?: string;
  timeZone?: string;
  step?: "DAY" | "WEEK" | "MONTH";
  /**
   * Активные привязки сейчас в текущем режиме интеграции
   * @format int64
   */
  activeAccounts?: number;
  /**
   * Из активных привязок впервые подключены в выбранном периоде
   * @format int64
   */
  newAccounts?: number;
  /**
   * Уникальные владельцы активных привязок на всех площадках
   * @format int64
   */
  activeOwners?: number;
  /** @format int64 */
  activeCampaigns?: number;
  /** Ролики по времени отправки на модерацию. Статусы, просмотры и начисления на момент отчёта */
  total?: VideoMetrics;
  platforms?: PlatformRow[];
  campaigns?: CampaignRow[];
  points?: VideoPoint[];
}

/** Ролики по времени отправки на модерацию. Статусы, просмотры и начисления на момент отчёта */
export interface VideoMetrics {
  /** @format int64 */
  submitted?: number;
  /** @format int64 */
  creators?: number;
  /** @format int64 */
  pending?: number;
  /**
   * Одобрены и завершены, включая одобренные со снижением
   * @format int64
   */
  approved?: number;
  /**
   * Из одобренных со снижением выплаты
   * @format int64
   */
  reduced?: number;
  /** @format int64 */
  rejected?: number;
  /**
   * Суммарные просмотры всех поданных роликов
   * @format int64
   */
  views?: number;
  /** @format int64 */
  approvedViews?: number;
  /**
   * Начислено по этим роликам в центах USD
   * @format int64
   */
  accruedKopecks?: number;
}

export interface VideoPoint {
  from?: string;
  to?: string;
  /** Ролики по времени отправки на модерацию. Статусы, просмотры и начисления на момент отчёта */
  metrics?: VideoMetrics;
}

import type {
  AxiosInstance,
  AxiosRequestConfig,
  AxiosResponse,
  HeadersDefaults,
  ResponseType,
} from "axios";
import axios from "axios";

export type QueryParamsType = Record<string | number, any>;

export interface FullRequestParams
  extends Omit<AxiosRequestConfig, "data" | "params" | "url" | "responseType"> {
  /** set parameter to `true` for call `securityWorker` for this request */
  secure?: boolean;
  /** request path */
  path: string;
  /** content type of request body */
  type?: ContentType;
  /** query params */
  query?: QueryParamsType;
  /** format of response (i.e. response.json() -> format: "json") */
  format?: ResponseType;
  /** request body */
  body?: unknown;
}

export type RequestParams = Omit<
  FullRequestParams,
  "body" | "method" | "query" | "path"
>;

export interface ApiConfig<SecurityDataType = unknown>
  extends Omit<AxiosRequestConfig, "data" | "cancelToken"> {
  securityWorker?: (
    securityData: SecurityDataType | null,
  ) => Promise<AxiosRequestConfig | void> | AxiosRequestConfig | void;
  secure?: boolean;
  format?: ResponseType;
}

export enum ContentType {
  Json = "application/json",
  JsonApi = "application/vnd.api+json",
  FormData = "multipart/form-data",
  UrlEncoded = "application/x-www-form-urlencoded",
  Text = "text/plain",
}

export class HttpClient<SecurityDataType = unknown> {
  public instance: AxiosInstance;
  private securityData: SecurityDataType | null = null;
  private securityWorker?: ApiConfig<SecurityDataType>["securityWorker"];
  private secure?: boolean;
  private format?: ResponseType;

  constructor({
    securityWorker,
    secure,
    format,
    ...axiosConfig
  }: ApiConfig<SecurityDataType> = {}) {
    this.instance = axios.create({
      ...axiosConfig,
      baseURL: axiosConfig.baseURL || "https://dev.getoffer.now",
    });
    this.secure = secure;
    this.format = format;
    this.securityWorker = securityWorker;
  }

  public setSecurityData = (data: SecurityDataType | null) => {
    this.securityData = data;
  };

  protected mergeRequestParams(
    params1: AxiosRequestConfig,
    params2?: AxiosRequestConfig,
  ): AxiosRequestConfig {
    const method = params1.method || (params2 && params2.method);

    return {
      ...this.instance.defaults,
      ...params1,
      ...(params2 || {}),
      headers: {
        ...((method &&
          this.instance.defaults.headers[
            method.toLowerCase() as keyof HeadersDefaults
          ]) ||
          {}),
        ...(params1.headers || {}),
        ...((params2 && params2.headers) || {}),
      },
    };
  }

  protected stringifyFormItem(formItem: unknown) {
    if (typeof formItem === "object" && formItem !== null) {
      return JSON.stringify(formItem);
    } else {
      return `${formItem}`;
    }
  }

  protected createFormData(input: Record<string, unknown>): FormData {
    if (input instanceof FormData) {
      return input;
    }
    return Object.keys(input || {}).reduce((formData, key) => {
      const property = input[key];
      const propertyContent: any[] =
        property instanceof Array ? property : [property];

      for (const formItem of propertyContent) {
        const isFileType = formItem instanceof Blob || formItem instanceof File;
        formData.append(
          key,
          isFileType ? formItem : this.stringifyFormItem(formItem),
        );
      }

      return formData;
    }, new FormData());
  }

  public request = async <T = any, _E = any>({
    secure,
    path,
    type,
    query,
    format,
    body,
    ...params
  }: FullRequestParams): Promise<AxiosResponse<T>> => {
    const secureParams =
      ((typeof secure === "boolean" ? secure : this.secure) &&
        this.securityWorker &&
        (await this.securityWorker(this.securityData))) ||
      {};
    const requestParams = this.mergeRequestParams(params, secureParams);
    const responseFormat = format || this.format || undefined;

    if (
      type === ContentType.FormData &&
      body &&
      body !== null &&
      typeof body === "object"
    ) {
      body = this.createFormData(body as Record<string, unknown>);
    }

    if (
      type === ContentType.Text &&
      body &&
      body !== null &&
      typeof body !== "string"
    ) {
      body = JSON.stringify(body);
    }

    return this.instance.request({
      ...requestParams,
      headers: {
        ...(requestParams.headers || {}),
        ...(type ? { "Content-Type": type } : {}),
      },
      params: query,
      responseType: responseFormat,
      data: body,
      url: path,
    });
  };
}

/**
 * @title traffic markering
 * @version 1.0.0
 * @baseUrl https://dev.getoffer.now
 *
 * Документация API
 */
export class Api<
  SecurityDataType extends unknown,
> extends HttpClient<SecurityDataType> {
  api = {
    /**
     * @description Список, часы приёма, текущая заявка и счётчики решений; плюс сколько роликов ждёт в очереди
     *
     * @tags SuperAdminModerators
     * @name List
     * @summary Менеджеры модерации
     * @request GET:/api/superadmin/moderators
     * @secure
     */
    list: (params: RequestParams = {}) =>
      this.request<ModeratorsDTO, any>({
        path: `/api/superadmin/moderators`,
        method: "GET",
        secure: true,
        ...params,
      }),

    /**
     * @description Список ников целиком. Новых бот пустит по нику, убранным заявки больше не приходят, а их текущая заявка возвращается в очередь
     *
     * @tags SuperAdminModerators
     * @name Replace
     * @summary Задать список менеджеров
     * @request PUT:/api/superadmin/moderators
     * @secure
     */
    replace: (data: ModeratorsUpdateRequestDTO, params: RequestParams = {}) =>
      this.request<ModeratorsDTO, any>({
        path: `/api/superadmin/moderators`,
        method: "PUT",
        body: data,
        secure: true,
        type: ContentType.Json,
        ...params,
      }),

    /**
     * No description
     *
     * @tags Studio
     * @name UpdateTemplate
     * @summary Изменить шаблон
     * @request PUT:/api/studio/templates/{id}
     * @secure
     */
    updateTemplate: (
      id: string,
      data: StudioTemplateRequestDTO,
      params: RequestParams = {},
    ) =>
      this.request<StudioTemplateDTO, any>({
        path: `/api/studio/templates/${id}`,
        method: "PUT",
        body: data,
        secure: true,
        type: ContentType.Json,
        ...params,
      }),

    /**
     * No description
     *
     * @tags Studio
     * @name DeleteTemplate
     * @summary Удалить шаблон
     * @request DELETE:/api/studio/templates/{id}
     * @secure
     */
    deleteTemplate: (id: string, params: RequestParams = {}) =>
      this.request<void, any>({
        path: `/api/studio/templates/${id}`,
        method: "DELETE",
        secure: true,
        ...params,
      }),

    /**
     * @description Профиль текущего заказчика; если его почему-то нет — заводится пустой, а не 404
     *
     * @tags Profile
     * @name GetCustomerProfile
     * @summary Мой профиль заказчика
     * @request GET:/api/profile/customer
     * @secure
     */
    getCustomerProfile: (params: RequestParams = {}) =>
      this.request<CustomerProfileDTO, any>({
        path: `/api/profile/customer`,
        method: "GET",
        secure: true,
        ...params,
      }),

    /**
     * @description Полное обновление полей; название компании попадает на карточку объявления
     *
     * @tags Profile
     * @name UpdateCustomerProfile
     * @summary Сохранить профиль заказчика
     * @request PUT:/api/profile/customer
     * @secure
     */
    updateCustomerProfile: (
      data: CustomerProfileRequestDTO,
      params: RequestParams = {},
    ) =>
      this.request<CustomerProfileDTO, any>({
        path: `/api/profile/customer`,
        method: "PUT",
        body: data,
        secure: true,
        type: ContentType.Json,
        ...params,
      }),

    /**
     * @description Профиль текущего креатора; если его почему-то нет — заводится пустой, а не 404
     *
     * @tags Profile
     * @name GetCreatorProfile
     * @summary Мой профиль креатора
     * @request GET:/api/profile/creator
     * @secure
     */
    getCreatorProfile: (params: RequestParams = {}) =>
      this.request<CreatorProfileDTO, any>({
        path: `/api/profile/creator`,
        method: "GET",
        secure: true,
        ...params,
      }),

    /**
     * @description Полное обновление полей; пустые строки сохраняются как «не заполнено». Ссылки на площадки видит заказчик при разборе откликов
     *
     * @tags Profile
     * @name UpdateCreatorProfile
     * @summary Сохранить профиль креатора
     * @request PUT:/api/profile/creator
     * @secure
     */
    updateCreatorProfile: (
      data: CreatorProfileRequestDTO,
      params: RequestParams = {},
    ) =>
      this.request<CreatorProfileDTO, any>({
        path: `/api/profile/creator`,
        method: "PUT",
        body: data,
        secure: true,
        type: ContentType.Json,
        ...params,
      }),

    /**
     * @description Привязывает загруженную картинку к учётной записи; прежняя аватарка заменяется
     *
     * @tags Profile
     * @name SetAvatar
     * @summary Сохранить аватарку
     * @request PUT:/api/profile/avatar
     * @secure
     */
    setAvatar: (data: AvatarRequestDTO, params: RequestParams = {}) =>
      this.request<AvatarDTO, any>({
        path: `/api/profile/avatar`,
        method: "PUT",
        body: data,
        secure: true,
        type: ContentType.Json,
        ...params,
      }),

    /**
     * @description В кабинете снова показывается первая буква имени
     *
     * @tags Profile
     * @name RemoveAvatar
     * @summary Убрать аватарку
     * @request DELETE:/api/profile/avatar
     * @secure
     */
    removeAvatar: (params: RequestParams = {}) =>
      this.request<AvatarDTO, any>({
        path: `/api/profile/avatar`,
        method: "DELETE",
        secure: true,
        ...params,
      }),

    /**
     * @description Только своё объявление; админ видит любое
     *
     * @tags Campaign
     * @name GetCampaign
     * @summary Объявление по id
     * @request GET:/api/campaigns/{id}
     * @secure
     */
    getCampaign: (id: string, params: RequestParams = {}) =>
      this.request<CampaignDTO, any>({
        path: `/api/campaigns/${id}`,
        method: "GET",
        secure: true,
        ...params,
      }),

    /**
     * @description Полное обновление полей: пустое поле в запросе очищает его. Черновик можно сохранять частично, остальные статусы требуют заполненного объявления, а запущенное нельзя вернуть в черновик; смена ставки или бюджета пересчитывает начисления по откликам
     *
     * @tags Campaign
     * @name UpdateCampaign
     * @summary Обновить объявление
     * @request PUT:/api/campaigns/{id}
     * @secure
     */
    updateCampaign: (
      id: string,
      data: CampaignCreateUpdateRequestDTO,
      params: RequestParams = {},
    ) =>
      this.request<CampaignDTO, any>({
        path: `/api/campaigns/${id}`,
        method: "PUT",
        body: data,
        secure: true,
        type: ContentType.Json,
        ...params,
      }),

    /**
     * @description Только пока по объявлению нет откликов, иначе 409: удаление стёрло бы историю начислений креаторам
     *
     * @tags Campaign
     * @name DeleteCampaign
     * @summary Удалить объявление
     * @request DELETE:/api/campaigns/{id}
     * @secure
     */
    deleteCampaign: (id: string, params: RequestParams = {}) =>
      this.request<void, any>({
        path: `/api/campaigns/${id}`,
        method: "DELETE",
        secure: true,
        ...params,
      }),

    /**
     * @description Ролик к отклику в статусе IN_PROGRESS: те же проверки площадки, аккаунта и дублей, что и при отклике со ссылкой. После этого отклик уходит заказчику на рассмотрение (PENDING)
     *
     * @tags Application
     * @name AttachVideo
     * @summary Приложить ролик к работе
     * @request PUT:/api/applications/{id}/video
     * @secure
     */
    attachVideo: (
      id: string,
      data: ApplicationVideoRequestDTO,
      params: RequestParams = {},
    ) =>
      this.request<ApplicationDTO, any>({
        path: `/api/applications/${id}/video`,
        method: "PUT",
        body: data,
        secure: true,
        type: ContentType.Json,
        ...params,
      }),

    /** Получить ссылку для загрузки новой записи статистики */
    presignRevision: (
      id: string,
      data: ApplicationRevisionUploadRequestDTO,
      params: RequestParams = {},
    ) =>
      this.request<PresignUploadResponseDTO, any>({
        path: `/api/applications/${id}/revision/presign`,
        method: "POST",
        body: data,
        secure: true,
        type: ContentType.Json,
        ...params,
      }),

    /** Отправить исправленную статистику на повторную проверку */
    submitRevision: (
      id: string,
      data: ApplicationRevisionRequestDTO,
      params: RequestParams = {},
    ) =>
      this.request<ApplicationDTO, any>({
        path: `/api/applications/${id}/revision`,
        method: "PUT",
        body: data,
        secure: true,
        type: ContentType.Json,
        ...params,
      }),

    /**
     * @description Какие надбавки креатор берёт на себя: ссылку в профиле, промокод в закрепе, оба или ни одной. Менять можно, пока работа не подана
     *
     * @tags Application
     * @name ChoosePlacements
     * @summary Вариант участия «ссылка и промокод»
     * @request PUT:/api/applications/{id}/placements
     * @secure
     */
    choosePlacements: (
      id: string,
      data: PlacementChoiceRequestDTO,
      params: RequestParams = {},
    ) =>
      this.request<ApplicationDTO, any>({
        path: `/api/applications/${id}/placements`,
        method: "PUT",
        body: data,
        secure: true,
        type: ContentType.Json,
        ...params,
      }),

    /**
     * @description Новое доказательство по надбавке link или promo после отказа или вместо прежнего: надбавка снова ждёт проверки, снимок просмотров и база не меняются
     *
     * @tags Application
     * @name ResubmitPlacementProof
     * @summary Исправить надбавку
     * @request PUT:/api/applications/{id}/placements/{kind}/proof
     * @secure
     */
    resubmitPlacementProof: (
      id: string,
      kind: string,
      data: PlacementProofRequestDTO,
      params: RequestParams = {},
    ) =>
      this.request<ApplicationDTO, any>({
        path: `/api/applications/${id}/placements/${kind}/proof`,
        method: "PUT",
        body: data,
        secure: true,
        type: ContentType.Json,
        ...params,
      }),

    /**
     * No description
     *
     * @tags AdminModeration
     * @name Memo
     * @summary Памятка для модераторов по объявлению
     * @request GET:/api/admin/moderation/campaigns/{id}/memo
     * @secure
     */
    memo: (id: string, params: RequestParams = {}) =>
      this.request<ModerationMemoDTO, any>({
        path: `/api/admin/moderation/campaigns/${id}/memo`,
        method: "GET",
        secure: true,
        ...params,
      }),

    /**
     * No description
     *
     * @tags AdminModeration
     * @name UpdateMemo
     * @summary Задать или очистить памятку без изменения публичного описания
     * @request PUT:/api/admin/moderation/campaigns/{id}/memo
     * @secure
     */
    updateMemo: (
      id: string,
      data: ModerationMemoDTO,
      params: RequestParams = {},
    ) =>
      this.request<ModerationMemoDTO, any>({
        path: `/api/admin/moderation/campaigns/${id}/memo`,
        method: "PUT",
        body: data,
        secure: true,
        type: ContentType.Json,
        ...params,
      }),

    /** @request GET:/api/superadmin/top-up-address */
    topUpAddress: (params: RequestParams = {}) =>
      this.request<TopUpAddressDTO, any>({
        path: "/api/superadmin/top-up-address",
        method: "GET",
        secure: true,
        ...params,
      }),

    /** @request POST:/api/superadmin/top-up-address/request */
    requestTopUpAddress: (data: TopUpAddressRequestDTO, params: RequestParams = {}) =>
      this.request<TopUpAddressChallengeDTO, any>({
        path: "/api/superadmin/top-up-address/request",
        method: "POST",
        body: data,
        type: ContentType.Json,
        secure: true,
        ...params,
      }),

    /** @request POST:/api/superadmin/top-up-address/confirm */
    confirmTopUpAddress: (data: TopUpAddressConfirmDTO, params: RequestParams = {}) =>
      this.request<TopUpAddressDTO, any>({
        path: "/api/superadmin/top-up-address/confirm",
        method: "POST",
        body: data,
        type: ContentType.Json,
        secure: true,
        ...params,
      }),

    /** @request GET:/api/promos/me */
    myPromo: (params: RequestParams = {}) =>
      this.request<MyPromoDTO, any>({
        path: "/api/promos/me",
        method: "GET",
        secure: true,
        ...params,
      }),

    /** @request POST:/api/promos/apply */
    applyPromo: (data: ApplyPromoRequestDTO, params: RequestParams = {}) =>
      this.request<MyPromoDTO, any>({
        path: "/api/promos/apply",
        method: "POST",
        body: data,
        type: ContentType.Json,
        secure: true,
        ...params,
      }),

    /**
     * @description Заказчик сам заводит пополнение на сумму в центах и получает адрес TRON платформы, куда перевести USDT. Баланс не меняется, пока финансист не подтвердит поступление. 503 — адрес для пополнения не настроен
     *
     * @tags Wallet
     * @name RequestTopUp
     * @summary Заявка на пополнение
     * @request POST:/api/wallet/top-ups
     * @secure
     */
    requestTopUp: (data: TopUpCreateRequestDTO, params: RequestParams = {}) =>
      this.request<OperationDetailDTO, any>({
        path: `/api/wallet/top-ups`,
        method: "POST",
        body: data,
        secure: true,
        type: ContentType.Json,
        ...params,
      }),

    /**
     * @description Только из PENDING: скриншоты или файлы перевода обязательны, номер транзакции — по желанию. Заявка переходит в SENT и ждёт проверки финансиста
     *
     * @tags Wallet
     * @name MarkTopUpPaid
     * @summary Отметить заявку на пополнение оплаченной
     * @request POST:/api/wallet/top-ups/{publicId}/paid
     * @secure
     */
    markTopUpPaid: (
      publicId: string,
      data: TopUpPaidRequestDTO,
      params: RequestParams = {},
    ) =>
      this.request<OperationDetailDTO, any>({
        path: `/api/wallet/top-ups/${publicId}/paid`,
        method: "POST",
        body: data,
        secure: true,
        type: ContentType.Json,
        ...params,
      }),

    /**
     * @description Только пока заявка не оплачена (PENDING)
     *
     * @tags Wallet
     * @name CancelTopUp
     * @summary Отменить заявку на пополнение
     * @request POST:/api/wallet/top-ups/{publicId}/cancel
     * @secure
     */
    cancelTopUp: (publicId: string, params: RequestParams = {}) =>
      this.request<OperationDetailDTO, any>({
        path: `/api/wallet/top-ups/${publicId}/cancel`,
        method: "POST",
        secure: true,
        ...params,
      }),

    /**
     * @description Только для вывода в статусе SENT: заказчик проверил поступление USDT и подтверждает его
     *
     * @tags Wallet
     * @name ConfirmWalletOperation
     * @summary Подтвердить вывод
     * @request POST:/api/wallet/operations/{publicId}/confirm
     * @secure
     */
    confirmWalletOperation: (publicId: string, params: RequestParams = {}) =>
      this.request<OperationDetailDTO, any>({
        path: `/api/wallet/operations/${publicId}/confirm`,
        method: "POST",
        secure: true,
        ...params,
      }),

    /**
     * @description Проверить доступные к зачислению суммы по работам. Ответ — сколько откликов зачислено
     *
     * @tags TechEarnings
     * @name CreditEarnings
     * @summary Начислить накопленное сейчас
     * @request POST:/api/tech/earnings/credit
     * @secure
     */
    creditEarnings: (params: RequestParams = {}) =>
      this.request<Record<string, number>, any>({
        path: `/api/tech/earnings/credit`,
        method: "POST",
        secure: true,
        ...params,
      }),

    /**
     * No description
     *
     * @tags SuperAdminModerators
     * @name ListTrials
     * @summary Последние тестовые заявки текущего пользователя
     * @request GET:/api/superadmin/moderation/tests
     * @secure
     */
    listTrials: (params: RequestParams = {}) =>
      this.request<ModerationTrialDTO[], any>({
        path: `/api/superadmin/moderation/tests`,
        method: "GET",
        secure: true,
        ...params,
      }),

    /**
     * No description
     *
     * @tags SuperAdminModerators
     * @name SubmitTrial
     * @summary Отправить тестовый ролик выбранному менеджеру без начислений
     * @request POST:/api/superadmin/moderation/tests
     * @secure
     */
    submitTrial: (data: ModerationTrialRequest, params: RequestParams = {}) =>
      this.request<ModerationTrialDTO, any>({
        path: `/api/superadmin/moderation/tests`,
        method: "POST",
        body: data,
        secure: true,
        type: ContentType.Json,
        ...params,
      }),

    /**
     * @description Presigned PUT: файл уходит в хранилище напрямую с тем же Content-Type. purpose: SOURCE | BANNER | BACKGROUND
     *
     * @tags Studio
     * @name Presign
     * @summary Ссылка на загрузку файла
     * @request POST:/api/studio/uploads/presign
     * @secure
     */
    presign: (data: StudioPresignRequestDTO, params: RequestParams = {}) =>
      this.request<StudioPresignResponseDTO, any>({
        path: `/api/studio/uploads/presign`,
        method: "POST",
        body: data,
        secure: true,
        type: ContentType.Json,
        ...params,
      }),

    /**
     * No description
     *
     * @tags Studio
     * @name Templates
     * @summary Шаблоны монтажа
     * @request GET:/api/studio/templates
     * @secure
     */
    templates: (params: RequestParams = {}) =>
      this.request<StudioTemplateDTO[], any>({
        path: `/api/studio/templates`,
        method: "GET",
        secure: true,
        ...params,
      }),

    /**
     * No description
     *
     * @tags Studio
     * @name CreateTemplate
     * @summary Новый шаблон
     * @request POST:/api/studio/templates
     * @secure
     */
    createTemplate: (
      data: StudioTemplateRequestDTO,
      params: RequestParams = {},
    ) =>
      this.request<StudioTemplateDTO, any>({
        path: `/api/studio/templates`,
        method: "POST",
        body: data,
        secure: true,
        type: ContentType.Json,
        ...params,
      }),

    /**
     * @description templateId=null — выключить; favorite=true — избранный (первым в списке под видео)
     *
     * @tags Studio
     * @name SetActive
     * @summary Автошаблон или избранный шаблон для Telegram
     * @request POST:/api/studio/templates/active
     * @secure
     */
    setActive: (
      data: StudioActiveTemplateRequestDTO,
      params: RequestParams = {},
    ) =>
      this.request<void, any>({
        path: `/api/studio/templates/active`,
        method: "POST",
        body: data,
        secure: true,
        type: ContentType.Json,
        ...params,
      }),

    /**
     * @description Для всех ролей: через бота приходят уведомления и вход
     *
     * @tags Studio
     * @name TelegramStatus
     * @summary Привязан ли Telegram
     * @request GET:/api/studio/telegram/link
     */
    telegramStatus: (params: RequestParams = {}) =>
      this.request<Telegram, any>({
        path: `/api/studio/telegram/link`,
        method: "GET",
        ...params,
      }),

    /**
     * @description Одноразовая, действует 10 минут
     *
     * @tags Studio
     * @name Link
     * @summary Ссылка для привязки Telegram
     * @request POST:/api/studio/telegram/link
     * @secure
     */
    link: (params: RequestParams = {}) =>
      this.request<StudioTelegramLinkDTO, any>({
        path: `/api/studio/telegram/link`,
        method: "POST",
        secure: true,
        ...params,
      }),

    /**
     * No description
     *
     * @tags Studio
     * @name Unlink
     * @summary Отвязать Telegram
     * @request DELETE:/api/studio/telegram/link
     * @secure
     */
    unlink: (params: RequestParams = {}) =>
      this.request<void, any>({
        path: `/api/studio/telegram/link`,
        method: "DELETE",
        secure: true,
        ...params,
      }),

    /**
     * @description filter: all | active | done | failed
     *
     * @tags Studio
     * @name Jobs
     * @summary Мои видео
     * @request GET:/api/studio/jobs
     * @secure
     */
    jobs: (
      query?: {
        /** @default "all" */
        filter?: string;
        /**
         * @format int32
         * @default 50
         */
        limit?: number;
      },
      params: RequestParams = {},
    ) =>
      this.request<StudioJobDTO[], any>({
        path: `/api/studio/jobs`,
        method: "GET",
        query: query,
        secure: true,
        ...params,
      }),

    /**
     * @description Ставит задачу в очередь; для профиля 9:16 + 1:1 — две задачи одного пакета
     *
     * @tags Studio
     * @name Create
     * @summary Собрать видео
     * @request POST:/api/studio/jobs
     * @secure
     */
    create: (data: StudioJobRequestDTO, params: RequestParams = {}) =>
      this.request<StudioJobDTO[], any>({
        path: `/api/studio/jobs`,
        method: "POST",
        body: data,
        secure: true,
        type: ContentType.Json,
        ...params,
      }),

    /**
     * @description Нужна привязка Telegram; квоту не тратит
     *
     * @tags Studio
     * @name SendToTelegram
     * @summary Прислать готовый MP4 в Telegram
     * @request POST:/api/studio/jobs/{id}/telegram
     * @secure
     */
    sendToTelegram: (id: string, params: RequestParams = {}) =>
      this.request<Record<string, string>, any>({
        path: `/api/studio/jobs/${id}/telegram`,
        method: "POST",
        secure: true,
        ...params,
      }),

    /**
     * @description Нужны сохранённые исходники (keepSource). quality: null или "720"
     *
     * @tags Studio
     * @name Retry
     * @summary Повторить задачу
     * @request POST:/api/studio/jobs/{id}/retry
     * @secure
     */
    retry: (
      id: string,
      data: StudioRetryRequestDTO,
      params: RequestParams = {},
    ) =>
      this.request<StudioJobDTO, any>({
        path: `/api/studio/jobs/${id}/retry`,
        method: "POST",
        body: data,
        secure: true,
        type: ContentType.Json,
        ...params,
      }),

    /**
     * No description
     *
     * @tags Studio
     * @name Cancel
     * @summary Отменить задачу
     * @request POST:/api/studio/jobs/{id}/cancel
     * @secure
     */
    cancel: (id: string, params: RequestParams = {}) =>
      this.request<StudioJobDTO, any>({
        path: `/api/studio/jobs/${id}/cancel`,
        method: "POST",
        secure: true,
        ...params,
      }),

    /**
     * @description Свои баннеры и фоны и общий каталог
     *
     * @tags Studio
     * @name Assets
     * @summary Библиотека
     * @request GET:/api/studio/assets
     * @secure
     */
    assets: (params: RequestParams = {}) =>
      this.request<StudioAssetDTO[], any>({
        path: `/api/studio/assets`,
        method: "GET",
        secure: true,
        ...params,
      }),

    /**
     * @description shared=true — в общий каталог (только админ)
     *
     * @tags Studio
     * @name SaveAsset
     * @summary Сохранить файл в библиотеку
     * @request POST:/api/studio/assets
     * @secure
     */
    saveAsset: (data: StudioAssetRequestDTO, params: RequestParams = {}) =>
      this.request<StudioAssetDTO, any>({
        path: `/api/studio/assets`,
        method: "POST",
        body: data,
        secure: true,
        type: ContentType.Json,
        ...params,
      }),

    /**
     * @description Только в режиме SCRAPE. Ничего не сохраняет: код один и тот же при каждом запросе для пары «креатор — аккаунт». Платформа в пути: instagram, tiktok, youtube
     *
     * @tags SocialAccounts
     * @name StartVerification
     * @summary Найти профиль и получить проверочный код
     * @request POST:/api/social/{platform}/verification
     * @secure
     */
    startVerification: (
      platform: string,
      data: SocialVerificationRequestDTO,
      params: RequestParams = {},
    ) =>
      this.request<SocialVerificationDTO, any>({
        path: `/api/social/${platform}/verification`,
        method: "POST",
        body: data,
        secure: true,
        type: ContentType.Json,
        ...params,
      }),

    /**
     * @description Только в режиме SCRAPE. Перечитывает профиль и привязывает аккаунт, если код на месте; после привязки код из описания можно убрать
     *
     * @tags SocialAccounts
     * @name ConfirmVerification
     * @summary Подтвердить аккаунт кодом в описании профиля
     * @request POST:/api/social/{platform}/verification/confirm
     * @secure
     */
    confirmVerification: (
      platform: string,
      data: SocialVerificationRequestDTO,
      params: RequestParams = {},
    ) =>
      this.request<SocialAccountDTO, any>({
        path: `/api/social/${platform}/verification/confirm`,
        method: "POST",
        body: data,
        secure: true,
        type: ContentType.Json,
        ...params,
      }),

    /**
     * @description Только в режиме OAUTH. Возвращает адрес страницы согласия площадки: фронт открывает его в браузере. Платформа в пути: instagram, tiktok, youtube
     *
     * @tags SocialAccounts
     * @name Authorize
     * @summary Начать привязку аккаунта
     * @request POST:/api/social/{platform}/authorize
     * @secure
     */
    authorize: (platform: string, params: RequestParams = {}) =>
      this.request<SocialAuthorizeResponseDTO, any>({
        path: `/api/social/${platform}/authorize`,
        method: "POST",
        secure: true,
        ...params,
      }),

    /**
     * No description
     *
     * @tags TrafficLinks
     * @name RecordTrafficVisit
     * @summary Отметить открытие страницы, один случайный eventId на открытие
     * @request POST:/api/public/traffic-links/{code}/visit
     */
    recordTrafficVisit: (
      code: string,
      data: TrafficVisitRequest,
      params: RequestParams = {},
    ) =>
      this.request<void, any>({
        path: `/api/public/traffic-links/${code}/visit`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        ...params,
      }),

    /**
     * @description Presigned PUT-ссылка: картинка отправляется в хранилище напрямую, с тем же Content-Type. Полученный key передаётся в PUT /api/profile/avatar
     *
     * @tags Profile
     * @name PresignAvatar
     * @summary Ссылка на загрузку аватарки
     * @request POST:/api/profile/avatar/presign
     * @secure
     */
    presignAvatar: (
      data: PresignUploadRequestDTO,
      params: RequestParams = {},
    ) =>
      this.request<PresignUploadResponseDTO, any>({
        path: `/api/profile/avatar/presign`,
        method: "POST",
        body: data,
        secure: true,
        type: ContentType.Json,
        ...params,
      }),

    /**
     * @description Условия программы, а если она подключена — код приглашения, приглашённые и начисления
     *
     * @tags Partner
     * @name MyPartner
     * @summary Моя партнёрская программа
     * @request GET:/api/partner
     * @secure
     */
    myPartner: (params: RequestParams = {}) =>
      this.request<PartnerDTO, any>({
        path: `/api/partner`,
        method: "GET",
        secure: true,
        ...params,
      }),

    /**
     * @description Заводит партнёра с кодом приглашения и открывает вкладку «Рефералка»; повторный вызов ничего не меняет
     *
     * @tags Partner
     * @name ActivatePartner
     * @summary Стать партнёром
     * @request POST:/api/partner
     * @secure
     */
    activatePartner: (params: RequestParams = {}) =>
      this.request<PartnerDTO, any>({
        path: `/api/partner`,
        method: "POST",
        secure: true,
        ...params,
      }),

    /**
     * @description Пока заявка открыта (PENDING или SENT): USDT пришли на адрес платформы, сумма зачисляется на баланс заказчика, заявка переходит в CONFIRMED
     *
     * @tags Finance
     * @name ConfirmTopUp
     * @summary Подтвердить поступление по заявке на пополнение
     * @request POST:/api/finance/top-ups/{publicId}/confirm
     * @secure
     */
    confirmTopUp: (publicId: string, params: RequestParams = {}) =>
      this.request<OperationDetailDTO, any>({
        path: `/api/finance/top-ups/${publicId}/confirm`,
        method: "POST",
        secure: true,
        ...params,
      }),

    /**
     * No description
     *
     * @tags Finance
     * @name TrialPayoutSent
     * @summary Имитировать отправку тестовой выплаты
     * @request POST:/api/finance/payouts/{publicId}/trial-sent
     * @secure
     */
    trialPayoutSent: (
      publicId: string,
      data: PayoutReleaseRequestDTO,
      params: RequestParams = {},
    ) =>
      this.request<OperationDetailDTO, any>({
        path: `/api/finance/payouts/${publicId}/trial-sent`,
        method: "POST",
        body: data,
        secure: true,
        type: ContentType.Json,
        ...params,
      }),

    /**
     * No description
     *
     * @tags Finance
     * @name ConfirmTrialPayout
     * @summary Завершить тестовую выплату от лица креатора
     * @request POST:/api/finance/payouts/{publicId}/trial-confirm
     * @secure
     */
    confirmTrialPayout: (publicId: string, params: RequestParams = {}) =>
      this.request<OperationDetailDTO, any>({
        path: `/api/finance/payouts/${publicId}/trial-confirm`,
        method: "POST",
        secure: true,
        ...params,
      }),

    /**
     * @description Только из PENDING для исполнителя. Номер транзакции и скриншоты обязательны; заявка переходит в SENT и ждёт подтверждения креатора
     *
     * @tags Finance
     * @name MarkPayoutSent
     * @summary Отметить выплату отправленной
     * @request POST:/api/finance/payouts/{publicId}/sent
     * @secure
     */
    markPayoutSent: (
      publicId: string,
      data: TransferSentRequestDTO,
      params: RequestParams = {},
    ) =>
      this.request<OperationDetailDTO, any>({
        path: `/api/finance/payouts/${publicId}/sent`,
        method: "POST",
        body: data,
        secure: true,
        type: ContentType.Json,
        ...params,
      }),

    /**
     * No description
     *
     * @tags Finance
     * @name ReleasePayout
     * @summary Вернуть заявку в очередь до перевода
     * @request POST:/api/finance/payouts/{publicId}/release
     * @secure
     */
    releasePayout: (
      publicId: string,
      data: PayoutReleaseRequestDTO,
      params: RequestParams = {},
    ) =>
      this.request<OperationDetailDTO, any>({
        path: `/api/finance/payouts/${publicId}/release`,
        method: "POST",
        body: data,
        secure: true,
        type: ContentType.Json,
        ...params,
      }),

    /**
     * No description
     *
     * @tags Finance
     * @name RejectPayout
     * @summary Отклонить свободную заявку на выплату
     * @request POST:/api/finance/payouts/{publicId}/reject
     * @secure
     */
    rejectPayout: (
      publicId: string,
      data: TransferRejectRequestDTO,
      params: RequestParams = {},
    ) =>
      this.request<OperationDetailDTO, any>({
        path: `/api/finance/payouts/${publicId}/reject`,
        method: "POST",
        body: data,
        secure: true,
        type: ContentType.Json,
        ...params,
      }),

    /**
     * No description
     *
     * @tags Finance
     * @name ClaimPayout
     * @summary Взять выплату в работу
     * @request POST:/api/finance/payouts/{publicId}/claim
     * @secure
     */
    claimPayout: (publicId: string, params: RequestParams = {}) =>
      this.request<OperationDetailDTO, any>({
        path: `/api/finance/payouts/${publicId}/claim`,
        method: "POST",
        secure: true,
        ...params,
      }),

    /**
     * No description
     *
     * @tags Finance
     * @name TrialPayout
     * @summary Пробная выплата без движения денег на тестовом сервере
     * @request POST:/api/finance/payouts/trial
     * @secure
     */
    trialPayout: (data: PayoutTrialRequestDTO, params: RequestParams = {}) =>
      this.request<OperationDetailDTO, any>({
        path: `/api/finance/payouts/trial`,
        method: "POST",
        body: data,
        secure: true,
        type: ContentType.Json,
        ...params,
      }),

    /**
     * @description Пока операция открыта (PENDING или SENT): владелец кошелька видит причину. По выводу и выплате деньги возвращаются в кошелёк; по заявке на пополнение ничего не зачислялось, она просто закрывается
     *
     * @tags Finance
     * @name RejectOperation
     * @summary Отклонить пополнение, вывод или выплату
     * @request POST:/api/finance/operations/{publicId}/reject
     * @secure
     */
    rejectOperation: (
      publicId: string,
      data: TransferRejectRequestDTO,
      params: RequestParams = {},
    ) =>
      this.request<OperationDetailDTO, any>({
        path: `/api/finance/operations/${publicId}/reject`,
        method: "POST",
        body: data,
        secure: true,
        type: ContentType.Json,
        ...params,
      }),

    /**
     * @description Только из свободного остатка (409, если не хватает): USDT уже отправлены на адрес TRON заказчика, номер транзакции и скриншоты обязательны. Операция в SENT ждёт подтверждения заказчика
     *
     * @tags Finance
     * @name WithdrawFromWallet
     * @summary Вывести заказчику из кошелька
     * @request POST:/api/finance/customers/{userId}/withdrawal
     * @secure
     */
    withdrawFromWallet: (
      userId: number,
      data: WalletOperationRequestDTO,
      params: RequestParams = {},
    ) =>
      this.request<OperationDetailDTO, any>({
        path: `/api/finance/customers/${userId}/withdrawal`,
        method: "POST",
        body: data,
        secure: true,
        type: ContentType.Json,
        ...params,
      }),

    /**
     * @description Presigned PUT-ссылка на скриншот или PDF перевода USDT. Заказчик прикладывает его к своей заявке на пополнение, менеджер финансов — к выводу заказчику или выплате креатору
     *
     * @tags File
     * @name PresignTransferProof
     * @summary Ссылка на загрузку подтверждения перевода
     * @request POST:/api/files/transfer-proof/presign
     * @secure
     */
    presignTransferProof: (
      data: PresignUploadRequestDTO,
      params: RequestParams = {},
    ) =>
      this.request<PresignUploadResponseDTO, any>({
        path: `/api/files/transfer-proof/presign`,
        method: "POST",
        body: data,
        secure: true,
        type: ContentType.Json,
        ...params,
      }),

    /**
     * @description Presigned PUT-ссылка для креатора: запись экрана из аналитики площадки — просмотры, география и возраст аудитории. Полученный key передаётся при подаче ролика, запись получает менеджер на модерации
     *
     * @tags File
     * @name PresignStatsRecording
     * @summary Ссылка на загрузку записи статистики ролика
     * @request POST:/api/files/stats-recording/presign
     * @secure
     */
    presignStatsRecording: (
      data: PresignUploadRequestDTO,
      params: RequestParams = {},
    ) =>
      this.request<PresignUploadResponseDTO, any>({
        path: `/api/files/stats-recording/presign`,
        method: "POST",
        body: data,
        secure: true,
        type: ContentType.Json,
        ...params,
      }),

    /**
     * @description Presigned PUT-ссылка для креатора: скриншот профиля с рекламной ссылкой или запись экрана с закреплённым комментарием и промокодом. Полученный key передаётся при подаче работы «ссылка и промокод» или при исправлении надбавки
     *
     * @tags File
     * @name PresignPlacementProof
     * @summary Ссылка на загрузку доказательства размещения
     * @request POST:/api/files/placement-proof/presign
     * @secure
     */
    presignPlacementProof: (
      data: PresignUploadRequestDTO,
      params: RequestParams = {},
    ) =>
      this.request<PresignUploadResponseDTO, any>({
        path: `/api/files/placement-proof/presign`,
        method: "POST",
        body: data,
        secure: true,
        type: ContentType.Json,
        ...params,
      }),

    /**
     * @description Возвращает presigned PUT-ссылку: файл отправляется в хранилище напрямую, с тем же Content-Type, что в запросе. Полученный key передаётся при сохранении объявления
     *
     * @tags File
     * @name PresignCampaignPhoto
     * @summary Ссылка на загрузку фото объявления
     * @request POST:/api/files/campaign-photo/presign
     * @secure
     */
    presignCampaignPhoto: (
      data: PresignUploadRequestDTO,
      params: RequestParams = {},
    ) =>
      this.request<PresignUploadResponseDTO, any>({
        path: `/api/files/campaign-photo/presign`,
        method: "POST",
        body: data,
        secure: true,
        type: ContentType.Json,
        ...params,
      }),

    /**
     * @description Presigned PUT-ссылка на файл для креатора: бриф, баннер, референсы. Полученный key передаётся в materials при сохранении объявления вместе с именем, типом и размером файла
     *
     * @tags File
     * @name PresignCampaignMaterial
     * @summary Ссылка на загрузку материала объявления
     * @request POST:/api/files/campaign-material/presign
     * @secure
     */
    presignCampaignMaterial: (
      data: PresignUploadRequestDTO,
      params: RequestParams = {},
    ) =>
      this.request<PresignUploadResponseDTO, any>({
        path: `/api/files/campaign-material/presign`,
        method: "POST",
        body: data,
        secure: true,
        type: ContentType.Json,
        ...params,
      }),

    /**
     * @description Сумма резервируется сразу, заявка уходит финансисту в статусе PENDING; 400 — неверная сеть, адрес или сумма, 409 — не хватает денег или изменились комиссии
     *
     * @tags Earnings
     * @name RequestPayout
     * @summary Заявка на вывод
     * @request POST:/api/earnings/payouts
     * @secure
     */
    requestPayout: (data: PayoutCreateRequestDTO, params: RequestParams = {}) =>
      this.request<OperationDetailDTO, any>({
        path: `/api/earnings/payouts`,
        method: "POST",
        body: data,
        secure: true,
        type: ContentType.Json,
        ...params,
      }),

    /**
     * @description Только для заявки в статусе SENT: креатор увидел USDT на своём кошельке
     *
     * @tags Earnings
     * @name ConfirmPayout
     * @summary Подтвердить получение
     * @request POST:/api/earnings/payouts/{publicId}/confirm
     * @secure
     */
    confirmPayout: (publicId: string, params: RequestParams = {}) =>
      this.request<OperationDetailDTO, any>({
        path: `/api/earnings/payouts/${publicId}/confirm`,
        method: "POST",
        secure: true,
        ...params,
      }),

    /**
     * @description Пока заявка в очереди и финансист не взял её в работу. Весь резерв возвращается на баланс
     *
     * @tags Earnings
     * @name CancelPayout
     * @summary Отменить заявку
     * @request POST:/api/earnings/payouts/{publicId}/cancel
     * @secure
     */
    cancelPayout: (publicId: string, params: RequestParams = {}) =>
      this.request<OperationDetailDTO, any>({
        path: `/api/earnings/payouts/${publicId}/cancel`,
        method: "POST",
        secure: true,
        ...params,
      }),

    /** Список офферов для предпросмотра. Только SUPER_ADMIN. */
    superAdminCampaigns: (params: RequestParams = {}) =>
      this.request<SuperAdminCampaignDTO[], any>({
        path: "/api/superadmin/campaigns",
        method: "GET",
        secure: true,
        ...params,
      }),

    /** Карточка для предпросмотра креатором без смены учётной записи. Только SUPER_ADMIN. */
    creatorCampaignPreview: (id: string, params: RequestParams = {}) =>
      this.request<CampaignDTO, any>({
        path: `/api/superadmin/campaigns/${encodeURIComponent(id)}/creator-preview`,
        method: "GET",
        secure: true,
        ...params,
      }),

    /**
     * @description Объявления текущего заказчика, новые сверху; суммы в центах
     *
     * @tags Campaign
     * @name MyCampaigns
     * @summary Мои объявления
     * @request GET:/api/campaigns
     * @secure
     */
    myCampaigns: (params: RequestParams = {}) =>
      this.request<CampaignDTO[], any>({
        path: `/api/campaigns`,
        method: "GET",
        secure: true,
        ...params,
      }),

    /**
     * @description Ставка и бюджет в центах; platforms — с каких площадок принимаются ролики; статус можно не передавать — тогда объявление создаётся черновиком; второй незаконченный черновик создать нельзя — 409
     *
     * @tags Campaign
     * @name CreateCampaign
     * @summary Создать объявление
     * @request POST:/api/campaigns
     * @secure
     */
    createCampaign: (
      data: CampaignCreateUpdateRequestDTO,
      params: RequestParams = {},
    ) =>
      this.request<CampaignDTO, any>({
        path: `/api/campaigns`,
        method: "POST",
        body: data,
        secure: true,
        type: ContentType.Json,
        ...params,
      }),

    /**
     * @description Тематики, в названии которых есть query, без учёта регистра, «ё» и лишних пробелов: сначала начинающиеся с него, дальше — по числу запущенных объявлений. Без query — самые популярные. limit — от 1 до 20
     *
     * @tags Campaign
     * @name SearchCampaignTopics
     * @summary Поиск тематик
     * @request GET:/api/campaigns/topics
     * @secure
     */
    searchCampaignTopics: (
      query?: {
        query?: string;
        /**
         * @format int32
         * @default 10
         */
        limit?: number;
      },
      params: RequestParams = {},
    ) =>
      this.request<CampaignTopicDTO[], any>({
        path: `/api/campaigns/topics`,
        method: "GET",
        query: query,
        secure: true,
        ...params,
      }),

    /**
     * @description Когда подходящей не нашлось поиском. Если такая уже есть — без учёта регистра, «ё» и лишних пробелов — возвращается она, дубль не заводится. Первая буква становится заглавной; средней ставки у добавленной тематики нет
     *
     * @tags Campaign
     * @name CreateCampaignTopic
     * @summary Добавить тематику
     * @request POST:/api/campaigns/topics
     * @secure
     */
    createCampaignTopic: (
      data: CampaignTopicCreateRequestDTO,
      params: RequestParams = {},
    ) =>
      this.request<CampaignTopicDTO, any>({
        path: `/api/campaigns/topics`,
        method: "POST",
        body: data,
        secure: true,
        type: ContentType.Json,
        ...params,
      }),

    /**
     * @description У заказчика не больше одного незаконченного черновика. Без restart возвращает его, если он есть, иначе создаёт пустой; с restart=true удаляет незаконченный черновик, возвращая его бюджет в кошелёк, и создаёт пустой. Черновик заполняется по шагам через PUT
     *
     * @tags Campaign
     * @name StartCampaignDraft
     * @summary Начать новое объявление
     * @request POST:/api/campaigns/drafts
     * @secure
     */
    startCampaignDraft: (
      query?: {
        /** @default false */
        restart?: boolean;
      },
      params: RequestParams = {},
    ) =>
      this.request<CampaignDTO, any>({
        path: `/api/campaigns/drafts`,
        method: "POST",
        query: query,
        secure: true,
        ...params,
      }),

    /**
     * @description Код живёт 10 минут, не больше 5 попыток ввода. Ответ: token (Bearer), role, email, name
     *
     * @tags Auth
     * @name Verify
     * @summary Обменять код на JWT
     * @request POST:/api/auth/verify
     */
    verify: (data: VerifyCodeDTO, params: RequestParams = {}) =>
      this.request<AuthResponseDTO, any>({
        path: `/api/auth/verify`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        ...params,
      }),

    /**
     * @description Принимает Telegram.WebApp.initData, проверяет подпись бота. Привязанный Telegram — сразу JWT; непривязанный — NEED_ACCOUNT, затем повторный запрос с action cr/cu/have
     *
     * @tags Auth
     * @name TelegramWebApp
     * @summary Вход из мини-приложения Telegram
     * @request POST:/api/auth/telegram/webapp
     */
    telegramWebApp: (
      data: TelegramWebAppRequestDTO,
      params: RequestParams = {},
    ) =>
      this.request<TelegramWebAppDTO, any>({
        path: `/api/auth/telegram/webapp`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        ...params,
      }),

    /**
     * @description Отдаёт ссылку в бота и секрет. Браузер открывает ссылку и опрашивает /telegram/poll. Роль передают только со страницы регистрации — для новой учётки
     *
     * @tags Auth
     * @name TelegramStart
     * @summary Вход через Telegram: начать
     * @request POST:/api/auth/telegram/start
     */
    telegramStart: (
      data: TelegramAuthStartRequestDTO,
      params: RequestParams = {},
    ) =>
      this.request<TelegramAuthStartDTO, any>({
        path: `/api/auth/telegram/start`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        ...params,
      }),

    /**
     * @description PENDING — ждём бота, DONE — в ответе токен (выдаётся один раз), NEED_EMAIL — войдите по почте и вызовите /telegram/attach, CANCELLED, EXPIRED
     *
     * @tags Auth
     * @name TelegramPoll
     * @summary Вход через Telegram: результат
     * @request POST:/api/auth/telegram/poll
     */
    telegramPoll: (data: TelegramAuthPollRequestDTO, params: RequestParams = {}) =>
      this.request<TelegramAuthPollDTO, any>({
        path: `/api/auth/telegram/poll`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        ...params,
      }),

    /**
     * @description Для ответа NEED_EMAIL: человек подтвердил Telegram в боте, но учётки у него не было под этим Telegram — после входа по почте он привязывается к ней
     *
     * @tags Auth
     * @name TelegramAttach
     * @summary Привязать Telegram после входа по почте
     * @request POST:/api/auth/telegram/attach
     * @secure
     */
    telegramAttach: (data: TelegramAuthSecretDTO, params: RequestParams = {}) =>
      this.request<Record<string, string>, any>({
        path: `/api/auth/telegram/attach`,
        method: "POST",
        body: data,
        secure: true,
        type: ContentType.Json,
        ...params,
      }),

    /**
     * @description 404, если учётки с такой почтой нет; 429, если код уже уходил меньше 30 секунд назад
     *
     * @tags Auth
     * @name RequestCode
     * @summary Отправить код входа на почту
     * @request POST:/api/auth/request-code
     */
    requestCode: (data: RequestCodeDTO, params: RequestParams = {}) =>
      this.request<Record<string, string>, any>({
        path: `/api/auth/request-code`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        ...params,
      }),

    /**
     * @description Роль — CUSTOMER (заказчик) или CREATOR (креатор). Заводится учётка с пустым профилем нужного типа и на почту уходит код входа; токен выдаёт verify. 409, если почта уже занята подтверждённой учёткой
     *
     * @tags Auth
     * @name Register
     * @summary Регистрация
     * @request POST:/api/auth/register
     */
    register: (data: RegisterRequestDTO, params: RequestParams = {}) =>
      this.request<Record<string, string>, any>({
        path: `/api/auth/register`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        ...params,
      }),

    /**
     * @description Без code — отправляет письмо с кодом; с code — подтверждает, почта становится логином и в ответе новый токен. 409 — почта занята или у учётки уже есть почта
     *
     * @tags Auth
     * @name AddEmail
     * @summary Добавить почту к учётке из Telegram
     * @request POST:/api/auth/email
     * @secure
     */
    addEmail: (data: EmailCodeDTO, params: RequestParams = {}) =>
      this.request<object, any>({
        path: `/api/auth/email`,
        method: "POST",
        body: data,
        secure: true,
        type: ContentType.Json,
        ...params,
      }),

    /**
     * @description Без ссылки на ролик отклик встаёт в IN_PROGRESS: креатор снимает ролик и прикладывает его позже, повторный вызов возвращает тот же отклик. Со ссылкой площадка определяется по ней, должна быть среди площадок объявления, а аккаунт этой площадки должен быть привязан в профиле. Откликнуться можно только на активное объявление и не на своё, роликов на одно объявление можно подать сколько угодно; тот же ролик повторно — 409
     *
     * @tags Application
     * @name Apply
     * @summary Взять объявление в работу
     * @request POST:/api/applications
     * @secure
     */
    apply: (data: ApplicationCreateRequestDTO, params: RequestParams = {}) =>
      this.request<ApplicationDTO, any>({
        path: `/api/applications`,
        method: "POST",
        body: data,
        secure: true,
        type: ContentType.Json,
        ...params,
      }),

    /**
     * @description Фиксирует просмотры и сумму из расчёта snapshotId; рост просмотров после подачи работу не меняет. Для надбавки за промокод нужен скриншот или запись экрана с закрепом; для ссылки — скриншот, если автопроверка её не нашла. Устаревший расчёт — 409
     *
     * @tags Application
     * @name SubmitWork
     * @summary Подать работу по расчёту
     * @request POST:/api/applications/{id}/submit
     * @secure
     */
    submitWork: (
      id: string,
      data: SnapshotSubmitRequestDTO,
      params: RequestParams = {},
    ) =>
      this.request<ApplicationDTO, any>({
        path: `/api/applications/${id}/submit`,
        method: "POST",
        body: data,
        secure: true,
        type: ContentType.Json,
        ...params,
      }),

    /**
     * @description Проверяет ролик (площадка, аккаунт, дубли, выложен после взятия оффера), снимает свежие просмотры и проверяет ссылку в профиле. Возвращает расчёт: оплачиваемые просмотры, базу, надбавки, комиссию. Расчёт живёт 15 минут и подтверждается подачей
     *
     * @tags Application
     * @name QuoteWork
     * @summary Расчёт работы по снимку просмотров
     * @request POST:/api/applications/{id}/quote
     * @secure
     */
    quoteWork: (
      id: string,
      data: SnapshotQuoteRequestDTO,
      params: RequestParams = {},
    ) =>
      this.request<SnapshotQuoteDTO, any>({
        path: `/api/applications/${id}/quote`,
        method: "POST",
        body: data,
        secure: true,
        type: ContentType.Json,
        ...params,
      }),

    /**
     * @description Автопроверка ссылки по публичному профилю; найденная ссылка подтверждает ожидающую надбавку. Не чаще раза в минуту
     *
     * @tags Application
     * @name RecheckPlacementLink
     * @summary Проверить ссылку в профиле ещё раз
     * @request POST:/api/applications/{id}/placements/link/check
     * @secure
     */
    recheckPlacementLink: (id: string, params: RequestParams = {}) =>
      this.request<ApplicationDTO, any>({
        path: `/api/applications/${id}/placements/link/check`,
        method: "POST",
        secure: true,
        ...params,
      }),

    /**
     * No description
     *
     * @tags TrafficLinks
     * @name ListTrafficLinks
     * @summary Переходы по источникам, подтверждённые регистрации и действия привлечённых пользователей
     * @request GET:/api/admin/traffic-links
     * @secure
     */
    listTrafficLinks: (
      query?: {
        /** @format int32 */
        days?: number;
      },
      params: RequestParams = {},
    ) =>
      this.request<TrafficLinkDTO[], any>({
        path: `/api/admin/traffic-links`,
        method: "GET",
        query: query,
        secure: true,
        ...params,
      }),

    /**
     * No description
     *
     * @tags TrafficLinks
     * @name CreateTrafficLink
     * @summary Создать именную ссылку
     * @request POST:/api/admin/traffic-links
     * @secure
     */
    createTrafficLink: (
      data: CreateTrafficLinkRequest,
      params: RequestParams = {},
    ) =>
      this.request<TrafficLinkDTO, any>({
        path: `/api/admin/traffic-links`,
        method: "POST",
        body: data,
        secure: true,
        type: ContentType.Json,
        ...params,
      }),

    /**
     * No description
     *
     * @tags AdminFraud
     * @name RecheckAll
     * @summary Перепроверить все ролики в работе
     * @request POST:/api/admin/fraud/recheck
     * @secure
     */
    recheckAll: (params: RequestParams = {}) =>
      this.request<Record<string, number>, any>({
        path: `/api/admin/fraud/recheck`,
        method: "POST",
        secure: true,
        ...params,
      }),

    /**
     * No description
     *
     * @tags AdminFraud
     * @name Recheck
     * @summary Перепроверить отклик
     * @request POST:/api/admin/fraud/applications/{id}/recheck
     * @secure
     */
    recheck: (id: string, params: RequestParams = {}) =>
      this.request<FraudApplicationDTO, any>({
        path: `/api/admin/fraud/applications/${id}/recheck`,
        method: "POST",
        secure: true,
        ...params,
      }),

    /**
     * No description
     *
     * @tags AdminDigest
     * @name StartDigest
     * @summary Одноразовая ссылка в бот модерации на 10 минут
     * @request POST:/api/admin/analytics/digest/start
     * @secure
     */
    startDigest: (params: RequestParams = {}) =>
      this.request<DigestInviteDTO, any>({
        path: `/api/admin/analytics/digest/start`,
        method: "POST",
        secure: true,
        ...params,
      }),

    /**
     * No description
     *
     * @tags AdminDigest
     * @name SendDigest
     * @summary Отправить в свой подтверждённый Telegram сводку за 1–365 дней по Москве включительно
     * @request POST:/api/admin/analytics/digest/send
     * @secure
     */
    sendDigest: (data: SendDigestRequest, params: RequestParams = {}) =>
      this.request<void, any>({
        path: `/api/admin/analytics/digest/send`,
        method: "POST",
        body: data,
        secure: true,
        type: ContentType.Json,
        ...params,
      }),

    /**
     * No description
     *
     * @tags AdminDigest
     * @name ConfirmDigest
     * @summary Подтвердить личный чат после проверки получателя
     * @request POST:/api/admin/analytics/digest/confirm/{id}
     * @secure
     */
    confirmDigest: (id: string, params: RequestParams = {}) =>
      this.request<DigestStatusDTO, any>({
        path: `/api/admin/analytics/digest/confirm/${id}`,
        method: "POST",
        secure: true,
        ...params,
      }),

    /**
     * @description Записывает накопленное число просмотров и время синхронизации, после чего пересчитывает начисления по всему объявлению: остаток бюджета режет выплату
     *
     * @tags TechViews
     * @name UpdateViews
     * @summary Проставить просмотры отклику
     * @request PATCH:/api/tech/applications/{id}/views
     * @secure
     */
    updateViews: (
      id: string,
      data: ViewsUpdateRequestDTO,
      params: RequestParams = {},
    ) =>
      this.request<ApplicationDTO, any>({
        path: `/api/tech/applications/${id}/views`,
        method: "PATCH",
        body: data,
        secure: true,
        type: ContentType.Json,
        ...params,
      }),

    /**
     * @description Неактивному заявки не приходят (текущую он ещё может решить); менеджеру приходит сообщение в бота
     *
     * @tags SuperAdminModerators
     * @name SetActive1
     * @summary Сделать менеджера активным или неактивным
     * @request PATCH:/api/superadmin/moderators/{username}
     * @secure
     */
    setActive1: (
      username: string,
      data: ModeratorActiveRequestDTO,
      params: RequestParams = {},
    ) =>
      this.request<ModeratorsDTO, any>({
        path: `/api/superadmin/moderators/${username}`,
        method: "PATCH",
        body: data,
        secure: true,
        type: ContentType.Json,
        ...params,
      }),

    /**
     * @description На публичной доске показываются только объявления в статусе ACTIVE; из черновика можно выйти, только когда объявление заполнено, а вернуться в него нельзя
     *
     * @tags Campaign
     * @name UpdateCampaignStatus
     * @summary Сменить статус объявления
     * @request PATCH:/api/campaigns/{id}/status
     * @secure
     */
    updateCampaignStatus: (
      id: string,
      data: CampaignStatusUpdateRequestDTO,
      params: RequestParams = {},
    ) =>
      this.request<CampaignDTO, any>({
        path: `/api/campaigns/${id}/status`,
        method: "PATCH",
        body: data,
        secure: true,
        type: ContentType.Json,
        ...params,
      }),

    /**
     * @description Заказчик объявления одобряет (APPROVED), отклоняет (REJECTED, причина обязательна) или завершает (COMPLETED) отклик. После смены статуса начисления по объявлению пересчитываются целиком
     *
     * @tags Application
     * @name UpdateApplicationStatus
     * @summary Решение по отклику
     * @request PATCH:/api/applications/{id}/status
     * @secure
     */
    updateApplicationStatus: (
      id: string,
      data: ApplicationStatusUpdateRequestDTO,
      params: RequestParams = {},
    ) =>
      this.request<ApplicationDTO, any>({
        path: `/api/applications/${id}/status`,
        method: "PATCH",
        body: data,
        secure: true,
        type: ContentType.Json,
        ...params,
      }),

    /**
     * @description Заказчик объявления или модератор подтверждает (VERIFIED) или отклоняет (REJECTED, с причиной) надбавку link или promo. Отказ по надбавке не отклоняет ролик. Засчитанную надбавку не изменить
     *
     * @tags Application
     * @name DecidePlacement
     * @summary Решение по надбавке
     * @request PATCH:/api/applications/{id}/placements/{kind}/decision
     * @secure
     */
    decidePlacement: (
      id: string,
      kind: string,
      data: PlacementDecisionRequestDTO,
      params: RequestParams = {},
    ) =>
      this.request<ApplicationDTO, any>({
        path: `/api/applications/${id}/placements/${kind}/decision`,
        method: "PATCH",
        body: data,
        secure: true,
        type: ContentType.Json,
        ...params,
      }),

    /**
     * No description
     *
     * @tags TrafficLinks
     * @name SetTrafficLinkEnabled
     * @summary Приостановить или возобновить подсчёт переходов
     * @request PATCH:/api/admin/traffic-links/{code}
     * @secure
     */
    setTrafficLinkEnabled: (
      code: string,
      data: SetTrafficLinkEnabledRequest,
      params: RequestParams = {},
    ) =>
      this.request<void, any>({
        path: `/api/admin/traffic-links/${code}`,
        method: "PATCH",
        body: data,
        secure: true,
        type: ContentType.Json,
        ...params,
      }),

    /**
     * @description APPROVED — ролик принят, по нему начинают капать деньги; REJECTED — отказ с обязательной причиной, её видит креатор. Решить можно только отклик в статусе PENDING, иначе 409
     *
     * @tags AdminModeration
     * @name Moderate
     * @summary Решение модерации
     * @request PATCH:/api/admin/moderation/applications/{id}
     * @secure
     */
    moderate: (
      id: string,
      data: ApplicationStatusUpdateRequestDTO,
      params: RequestParams = {},
    ) =>
      this.request<ApplicationDTO, any>({
        path: `/api/admin/moderation/applications/${id}`,
        method: "PATCH",
        body: data,
        secure: true,
        type: ContentType.Json,
        ...params,
      }),

    /**
     * @description Уровень выставляется руками и автоматикой больше не пересчитывается; trustLevel=null снимает ручную отметку
     *
     * @tags AdminFraud
     * @name UpdateTrust
     * @summary Сменить репутацию креатора
     * @request PATCH:/api/admin/fraud/creators/{userId}/trust
     * @secure
     */
    updateTrust: (
      userId: number,
      data: TrustUpdateRequestDTO,
      params: RequestParams = {},
    ) =>
      this.request<CreatorTrustDTO, any>({
        path: `/api/admin/fraud/creators/${userId}/trust`,
        method: "PATCH",
        body: data,
        secure: true,
        type: ContentType.Json,
        ...params,
      }),

    /**
     * @description VERIFIED размораживает зачисление, FRAUD обнуляет начисление и даёт креатору страйк, AUTO возвращает отклик автоматике. Репутация креатора пересчитывается
     *
     * @tags AdminFraud
     * @name Review
     * @summary Решение по отклику
     * @request PATCH:/api/admin/fraud/applications/{id}/review
     * @secure
     */
    review: (
      id: string,
      data: FraudReviewRequestDTO,
      params: RequestParams = {},
    ) =>
      this.request<FraudApplicationDTO, any>({
        path: `/api/admin/fraud/applications/${id}/review`,
        method: "PATCH",
        body: data,
        secure: true,
        type: ContentType.Json,
        ...params,
      }),

    /**
     * @description Свободный остаток, сумма бюджетов объявлений и сколько уже начислено креаторам; суммы в центах
     *
     * @tags Wallet
     * @name MyWallet
     * @summary Мой кошелёк
     * @request GET:/api/wallet
     * @secure
     */
    myWallet: (params: RequestParams = {}) =>
      this.request<WalletDTO, any>({
        path: `/api/wallet`,
        method: "GET",
        secure: true,
        ...params,
      }),

    /**
     * @description Короткие строки: что за операция, откуда → куда, сумма и статус; подробности — по publicId
     *
     * @tags Wallet
     * @name MyWalletOperations
     * @summary Операции по моему кошельку
     * @request GET:/api/wallet/operations
     * @secure
     */
    myWalletOperations: (params: RequestParams = {}) =>
      this.request<OperationRowDTO[], any>({
        path: `/api/wallet/operations`,
        method: "GET",
        secure: true,
        ...params,
      }),

    /**
     * @description Проводка с объявлением, комментарием, кто провёл и остатком после; для пополнения и вывода — ещё перевод: адрес TRON, номер транзакции, скриншоты и файлы
     *
     * @tags Wallet
     * @name MyWalletOperation
     * @summary Операция по моему кошельку целиком
     * @request GET:/api/wallet/operations/{publicId}
     * @secure
     */
    myWalletOperation: (publicId: string, params: RequestParams = {}) =>
      this.request<OperationDetailDTO, any>({
        path: `/api/wallet/operations/${publicId}`,
        method: "GET",
        secure: true,
        ...params,
      }),

    /**
     * @description Кто какой ролик принял или отклонил, свежие сверху — для выборочной перепроверки
     *
     * @tags SuperAdminModerators
     * @name Decisions
     * @summary Журнал решений менеджеров
     * @request GET:/api/superadmin/moderators/decisions
     * @secure
     */
    decisions: (
      query?: {
        username?: string;
        /**
         * @format int32
         * @default 100
         */
        limit?: number;
      },
      params: RequestParams = {},
    ) =>
      this.request<ModerationDecisionDTO[], any>({
        path: `/api/superadmin/moderators/decisions`,
        method: "GET",
        query: query,
        secure: true,
        ...params,
      }),

    /**
     * @description Лимиты, привязка Telegram, встроенные фоны
     *
     * @tags Studio
     * @name Overview
     * @summary Обзор студии
     * @request GET:/api/studio/overview
     * @secure
     */
    overview: (params: RequestParams = {}) =>
      this.request<StudioOverviewDTO, any>({
        path: `/api/studio/overview`,
        method: "GET",
        secure: true,
        ...params,
      }),

    /**
     * No description
     *
     * @tags Studio
     * @name Job
     * @summary Задача
     * @request GET:/api/studio/jobs/{id}
     * @secure
     */
    job: (id: string, params: RequestParams = {}) =>
      this.request<StudioJobDTO, any>({
        path: `/api/studio/jobs/${id}`,
        method: "GET",
        secure: true,
        ...params,
      }),

    /**
     * @description OAUTH — кнопка ведёт на /{platform}/authorize; SCRAPE — креатор вводит ник, получает код через /{platform}/verification и подтверждает через /{platform}/verification/confirm
     *
     * @tags SocialAccounts
     * @name Mode
     * @summary Способ привязки аккаунтов
     * @request GET:/api/social/mode
     * @secure
     */
    mode: (params: RequestParams = {}) =>
      this.request<SocialModeDTO, any>({
        path: `/api/social/mode`,
        method: "GET",
        secure: true,
        ...params,
      }),

    /**
     * @description Сюда браузер приходит редиректом от площадки. Ручка открыта: пользователя опознаём по подписанному state, а не по заголовку авторизации
     *
     * @tags SocialAccounts
     * @name Callback
     * @summary Возврат с площадки после согласия
     * @request GET:/api/social/callback/{platform}
     */
    callback: (
      platform: string,
      query?: {
        code?: string;
        state?: string;
        error?: string;
      },
      params: RequestParams = {},
    ) =>
      this.request<void, any>({
        path: `/api/social/callback/${platform}`,
        method: "GET",
        query: query,
        ...params,
      }),

    /**
     * @description Все площадки одним списком; ограничения на количество нет
     *
     * @tags SocialAccounts
     * @name ListAccounts
     * @summary Мои привязанные аккаунты
     * @request GET:/api/social/accounts
     * @secure
     */
    listAccounts: (params: RequestParams = {}) =>
      this.request<SocialAccountDTO[], any>({
        path: `/api/social/accounts`,
        method: "GET",
        secure: true,
        ...params,
      }),

    /**
     * @description Постранично, по убыванию заработка; page с нуля, size от 1 до 100
     *
     * @tags CreatorRating
     * @name RatingPage
     * @summary Рейтинг креаторов
     * @request GET:/api/rating
     * @secure
     */
    ratingPage: (
      query?: {
        /**
         * @format int32
         * @default 0
         */
        page?: number;
        /**
         * @format int32
         * @default 20
         */
        size?: number;
      },
      params: RequestParams = {},
    ) =>
      this.request<CreatorRatingPageDTO, any>({
        path: `/api/rating`,
        method: "GET",
        query: query,
        secure: true,
        ...params,
      }),

    /**
     * @description Первые места рейтинга для плашки на главной; limit от 1 до 10, суммы в центах
     *
     * @tags CreatorRating
     * @name RatingTop
     * @summary Топ креаторов
     * @request GET:/api/rating/top
     * @secure
     */
    ratingTop: (
      query?: {
        /**
         * @format int32
         * @default 3
         */
        limit?: number;
      },
      params: RequestParams = {},
    ) =>
      this.request<CreatorRatingTopDTO, any>({
        path: `/api/rating/top`,
        method: "GET",
        query: query,
        secure: true,
        ...params,
      }),

    /**
     * @description Место и сколько креатор получил по каждому объявлению; 404 — начислений у него нет
     *
     * @tags CreatorRating
     * @name RatingCreator
     * @summary Креатор в рейтинге
     * @request GET:/api/rating/creators/{userId}
     * @secure
     */
    ratingCreator: (userId: number, params: RequestParams = {}) =>
      this.request<CreatorRatingDetailDTO, any>({
        path: `/api/rating/creators/${userId}`,
        method: "GET",
        secure: true,
        ...params,
      }),

    /**
     * No description
     *
     * @tags Studio
     * @name Preset
     * @summary Картинка встроенного фона
     * @request GET:/api/public/studio/presets/{id}.jpg
     */
    preset: (id: string, params: RequestParams = {}) =>
      this.request<Blob, any>({
        path: `/api/public/studio/presets/${id}.jpg`,
        method: "GET",
        format: "blob",
        ...params,
      }),

    /**
     * @description Суммы платформы в долларах, USDT считается по номиналу: курс всегда 1
     *
     * @tags Rates
     * @name Usdt
     * @summary Курс USDT/USD
     * @request GET:/api/public/rates/usdt
     */
    usdt: (params: RequestParams = {}) =>
      this.request<UsdtRateDTO, any>({
        path: `/api/public/rates/usdt`,
        method: "GET",
        ...params,
      }),

    /**
     * @description Имя и компания партнёра по коду из ссылки-приглашения; 404 — код не найден
     *
     * @tags Partner
     * @name PartnerInvite
     * @summary Кто пригласил
     * @request GET:/api/public/partners/{code}
     */
    partnerInvite: (code: string, params: RequestParams = {}) =>
      this.request<PartnerInviteDTO, any>({
        path: `/api/public/partners/${code}`,
        method: "GET",
        ...params,
      }),

    /**
     * @description Витрина креатора: отображаемое имя, «о себе» и соцсети — заказчик смотрит, кому отдаёт заказ
     *
     * @tags PublicBoard
     * @name PublicCreator
     * @summary Профиль креатора
     * @request GET:/api/public/creators/{userId}
     */
    publicCreator: (userId: number, params: RequestParams = {}) =>
      this.request<CreatorProfileDTO, any>({
        path: `/api/public/creators/${userId}`,
        method: "GET",
        ...params,
      }),

    /**
     * @description Только объявления в статусе ACTIVE, новые сверху; описание урезано до 180 символов
     *
     * @tags PublicBoard
     * @name BoardCampaigns
     * @summary Доска объявлений
     * @request GET:/api/public/campaigns
     */
    boardCampaigns: (params: RequestParams = {}) =>
      this.request<CampaignBoardDTO[], any>({
        path: `/api/public/campaigns`,
        method: "GET",
        ...params,
      }),

    /**
     * @description Полная карточка объявления для страницы отклика; суммы в центах
     *
     * @tags PublicBoard
     * @name BoardCampaign
     * @summary Объявление по публичному номеру
     * @request GET:/api/public/campaigns/{publicId}
     */
    boardCampaign: (publicId: string, params: RequestParams = {}) =>
      this.request<CampaignDTO, any>({
        path: `/api/public/campaigns/${publicId}`,
        method: "GET",
        ...params,
      }),

    /**
     * @description Сегмент — тематика объявления. Ставка и бюджет против других запущенных объявлений тематики: медианы, на сколько процентов выше или ниже и у какой доли объявлений меньше. Пока других объявлений меньше трёх, сравнения нет — только средняя рыночная ставка по тематике
     *
     * @tags PublicBoard
     * @name BoardCampaignSegment
     * @summary Объявление в своём сегменте
     * @request GET:/api/public/campaigns/{publicId}/segment
     */
    boardCampaignSegment: (publicId: string, params: RequestParams = {}) =>
      this.request<CampaignSegmentDTO, any>({
        path: `/api/public/campaigns/${publicId}/segment`,
        method: "GET",
        ...params,
      }),

    /**
     * No description
     *
     * @tags SourceAnalytics
     * @name SourceAnalyticsEnabled
     * @summary Учитывается ли моя регистрация в статистике источника
     * @request GET:/api/profile/source-analytics
     * @secure
     */
    sourceAnalyticsEnabled: (params: RequestParams = {}) =>
      this.request<boolean, any>({
        path: `/api/profile/source-analytics`,
        method: "GET",
        secure: true,
        ...params,
      }),

    /**
     * No description
     *
     * @tags SourceAnalytics
     * @name RevokeSourceAnalytics
     * @summary Отозвать согласие и удалить связь аккаунта с источником
     * @request DELETE:/api/profile/source-analytics
     * @secure
     */
    revokeSourceAnalytics: (params: RequestParams = {}) =>
      this.request<void, any>({
        path: `/api/profile/source-analytics`,
        method: "DELETE",
        secure: true,
        ...params,
      }),

    /**
     * @description Короткие строки: кто, сколько, статус; открытые (PENDING, SENT) сверху
     *
     * @tags Finance
     * @name FinanceTopUps
     * @summary Заявки заказчиков на пополнение
     * @request GET:/api/finance/top-ups
     * @secure
     */
    financeTopUps: (params: RequestParams = {}) =>
      this.request<OperationRowDTO[], any>({
        path: `/api/finance/top-ups`,
        method: "GET",
        secure: true,
        ...params,
      }),

    /**
     * @description Короткие строки: кто, сколько, статус; открытые (PENDING, SENT) сверху
     *
     * @tags Finance
     * @name FinancePayouts
     * @summary Заявки креаторов на выплату
     * @request GET:/api/finance/payouts
     * @secure
     */
    financePayouts: (params: RequestParams = {}) =>
      this.request<OperationRowDTO[], any>({
        path: `/api/finance/payouts`,
        method: "GET",
        secure: true,
        ...params,
      }),

    /**
     * No description
     *
     * @tags Finance
     * @name FinancePayout
     * @summary Выплата креатору
     * @request GET:/api/finance/payouts/{publicId}
     * @secure
     */
    financePayout: (publicId: string, params: RequestParams = {}) =>
      this.request<OperationDetailDTO, any>({
        path: `/api/finance/payouts/${publicId}`,
        method: "GET",
        secure: true,
        ...params,
      }),

    /** @request POST:/api/finance/payout-bot/link */
    connectPayoutChat: (params: RequestParams = {}) =>
      this.request<{ start: string }, any>({
        path: "/api/finance/payout-bot/link",
        method: "POST",
        secure: true,
        ...params,
      }),

    confirmPayoutChat: (data: { code: string }, params: RequestParams = {}) =>
      this.request<PayoutBotDTO, any>({
        path: "/api/finance/payout-bot/confirm",
        method: "POST",
        body: data,
        type: ContentType.Json,
        secure: true,
        ...params,
      }),

    disconnectPayoutChat: (params: RequestParams = {}) =>
      this.request<PayoutBotDTO, any>({
        path: "/api/finance/payout-bot/link",
        method: "DELETE",
        secure: true,
        ...params,
      }),

    /**
     * No description
     *
     * @tags Finance
     * @name PayoutBot
     * @summary Привязка Telegram для выплат
     * @request GET:/api/finance/payout-bot
     * @secure
     */
    payoutBot: (params: RequestParams = {}) =>
      this.request<PayoutBotDTO, any>({
        path: `/api/finance/payout-bot`,
        method: "GET",
        secure: true,
        ...params,
      }),

    /**
     * @description Одна таблица: пополнения, резервы, начисления креаторам и выводы; у каждой строки откуда → куда, сумма и статус. Фильтры необязательны; новые сверху
     *
     * @tags Finance
     * @name FinanceOperations
     * @summary Все операции по всем кошелькам
     * @request GET:/api/finance/operations
     * @secure
     */
    financeOperations: (
      query?: {
        /** @format int64 */
        userId?: number;
        type?:
          | "TOP_UP"
          | "WITHDRAWAL"
          | "ALLOCATION"
          | "RELEASE"
          | "EARNING"
          | "PAYOUT"
          | "REFERRAL_REWARD"
          | "ADMIN_CREDIT";
        status?:
          | "DONE"
          | "PENDING"
          | "SENT"
          | "CONFIRMED"
          | "REJECTED"
          | "CANCELLED"
          | "EXPIRED";
      },
      params: RequestParams = {},
    ) =>
      this.request<OperationRowDTO[], any>({
        path: `/api/finance/operations`,
        method: "GET",
        query: query,
        secure: true,
        ...params,
      }),

    /**
     * @description Любая проводка любого кошелька; для пополнения, вывода и выплаты — ещё перевод: сеть и адрес, номер транзакции, скриншоты и комментарии
     *
     * @tags Finance
     * @name FinanceOperation
     * @summary Операция целиком
     * @request GET:/api/finance/operations/{publicId}
     * @secure
     */
    financeOperation: (publicId: string, params: RequestParams = {}) =>
      this.request<OperationDetailDTO, any>({
        path: `/api/finance/operations/${publicId}`,
        method: "GET",
        secure: true,
        ...params,
      }),

    /**
     * @description Все заказчики с кошельком: свободный остаток, сумма бюджетов объявлений и начислено креаторам
     *
     * @tags Finance
     * @name FinanceCustomers
     * @summary Кошельки заказчиков
     * @request GET:/api/finance/customers
     * @secure
     */
    financeCustomers: (params: RequestParams = {}) =>
      this.request<WalletDTO[], any>({
        path: `/api/finance/customers`,
        method: "GET",
        secure: true,
        ...params,
      }),

    /**
     * @description 404 — учётки нет; 400 — у пользователя роль без кошелька
     *
     * @tags Finance
     * @name FinanceCustomer
     * @summary Кошелёк заказчика
     * @request GET:/api/finance/customers/{userId}
     * @secure
     */
    financeCustomer: (userId: number, params: RequestParams = {}) =>
      this.request<WalletDTO, any>({
        path: `/api/finance/customers/${userId}`,
        method: "GET",
        secure: true,
        ...params,
      }),

    /**
     * @description Доступно к выводу, зарезервировано в заявках, выведено, зачислено всего и сколько ещё ждёт зачисления
     *
     * @tags Earnings
     * @name MyEarnings
     * @summary Мой заработок
     * @request GET:/api/earnings
     * @secure
     */
    myEarnings: (params: RequestParams = {}) =>
      this.request<CreatorWalletDTO, any>({
        path: `/api/earnings`,
        method: "GET",
        secure: true,
        ...params,
      }),

    /**
     * @description Короткие строки: что за операция, сумма и статус; подробности — по publicId
     *
     * @tags Earnings
     * @name MyOperations
     * @summary Мои операции
     * @request GET:/api/earnings/operations
     * @secure
     */
    myOperations: (params: RequestParams = {}) =>
      this.request<OperationRowDTO[], any>({
        path: `/api/earnings/operations`,
        method: "GET",
        secure: true,
        ...params,
      }),

    /**
     * @description Проводка и, для вывода, заявка: адрес, скриншоты и комментарий финансиста, причина отказа
     *
     * @tags Earnings
     * @name MyOperation
     * @summary Операция целиком
     * @request GET:/api/earnings/operations/{publicId}
     * @secure
     */
    myOperation: (publicId: string, params: RequestParams = {}) =>
      this.request<OperationDetailDTO, any>({
        path: `/api/earnings/operations/${publicId}`,
        method: "GET",
        secure: true,
        ...params,
      }),

    /**
     * @description Креаторы, ссылки на ролики, просмотры и начисленные суммы; старые сверху
     *
     * @tags Campaign
     * @name CampaignApplications
     * @summary Отклики по объявлению
     * @request GET:/api/campaigns/{id}/applications
     * @secure
     */
    campaignApplications: (id: string, params: RequestParams = {}) =>
      this.request<ApplicationDTO[], any>({
        path: `/api/campaigns/${id}/applications`,
        method: "GET",
        secure: true,
        ...params,
      }),

    /**
     * @description Медианная ставка за 1000 просмотров и медианный бюджет по всем запущенным объявлениям, в центах; пока таких объявлений нет — 1,75 $ и 1 000 $. Минимальный бюджет для запуска объявления, в центах (настройка CAMPAIGN_MIN_BUDGET_USD). Плюс до 10 самых популярных тематик со средней ставкой за 1000 просмотров по каждой
     *
     * @tags Campaign
     * @name CampaignBenchmarks
     * @summary Медианы ставки и бюджета, минимальный бюджет, тематики
     * @request GET:/api/campaigns/benchmarks
     * @secure
     */
    campaignBenchmarks: (params: RequestParams = {}) =>
      this.request<CampaignBenchmarkDTO, any>({
        path: `/api/campaigns/benchmarks`,
        method: "GET",
        secure: true,
        ...params,
      }),

    /**
     * @description Кто пришёл с токеном: id, логин, имя, роль и вкладки кабинета, доступные этой роли
     *
     * @tags Auth
     * @name Me
     * @summary Текущий пользователь
     * @request GET:/api/auth/me
     * @secure
     */
    me: (params: RequestParams = {}) =>
      this.request<CurrentUserDTO, any>({
        path: `/api/auth/me`,
        method: "GET",
        secure: true,
        ...params,
      }),

    /**
     * @description Замеры просмотров с таймстемпами, свежие сверху — по ним видно динамику ролика. Доступна креатору отклика, заказчику объявления и админу
     *
     * @tags Application
     * @name ViewHistory
     * @summary История просмотров ролика
     * @request GET:/api/applications/{id}/views/history
     * @secure
     */
    viewHistory: (id: string, params: RequestParams = {}) =>
      this.request<ViewSnapshotDTO[], any>({
        path: `/api/applications/${id}/views/history`,
        method: "GET",
        secure: true,
        ...params,
      }),

    /**
     * @description Отклики текущего креатора со ставкой объявления, просмотрами и начислением. Новые сверху
     *
     * @tags Application
     * @name MyApplications
     * @summary Мои отклики
     * @request GET:/api/applications/my
     * @secure
     */
    myApplications: (params: RequestParams = {}) =>
      this.request<ApplicationDTO[], any>({
        path: `/api/applications/my`,
        method: "GET",
        secure: true,
        ...params,
      }),

    /**
     * No description
     *
     * @tags AdminModeration
     * @name TrialOptions
     * @summary Доступ к тестовой подаче и получатели в Telegram
     * @request GET:/api/admin/moderation/trial-options
     * @secure
     */
    trialOptions: (params: RequestParams = {}) =>
      this.request<ModerationTrialOptions, any>({
        path: `/api/admin/moderation/trial-options`,
        method: "GET",
        secure: true,
        ...params,
      }),

    /**
     * @description Отклики с приложенным роликом, по которым ещё нет решения. Старые сверху
     *
     * @tags AdminModeration
     * @name ModerationQueue
     * @summary Очередь модерации
     * @request GET:/api/admin/moderation/applications
     * @secure
     */
    moderationQueue: (params: RequestParams = {}) =>
      this.request<ApplicationDTO[], any>({
        path: `/api/admin/moderation/applications`,
        method: "GET",
        secure: true,
        ...params,
      }),

    /**
     * No description
     *
     * @tags AdminFraud
     * @name Creators
     * @summary Креаторы с репутацией
     * @request GET:/api/admin/fraud/creators
     * @secure
     */
    creators: (params: RequestParams = {}) =>
      this.request<CreatorTrustDTO[], any>({
        path: `/api/admin/fraud/creators`,
        method: "GET",
        secure: true,
        ...params,
      }),

    /**
     * @description По умолчанию отклики со статусами SUSPICIOUS и FRAUD, самые подозрительные сверху. filter=all — все, filter=<статус> — один статус
     *
     * @tags AdminFraud
     * @name Applications
     * @summary Очередь подозрительных роликов
     * @request GET:/api/admin/fraud/applications
     * @secure
     */
    applications: (
      query?: {
        filter?: string;
      },
      params: RequestParams = {},
    ) =>
      this.request<FraudApplicationDTO[], any>({
        path: `/api/admin/fraud/applications`,
        method: "GET",
        query: query,
        secure: true,
        ...params,
      }),

    /**
     * No description
     *
     * @tags AdminFraud
     * @name Application
     * @summary Отклик с метриками и решением
     * @request GET:/api/admin/fraud/applications/{id}
     * @secure
     */
    application: (id: string, params: RequestParams = {}) =>
      this.request<FraudApplicationDTO, any>({
        path: `/api/admin/fraud/applications/${id}`,
        method: "GET",
        secure: true,
        ...params,
      }),

    /**
     * @description Последние 1–365 суток или всё время без days. Даты группируются в часовом поясе tz.
     *
     * @tags video-analytics-controller
     * @name VideoAnalytics
     * @summary Привязки и подача роликов по офферам, площадкам и периодам
     * @request GET:/api/admin/analytics/videos
     * @secure
     */
    videoAnalytics: (
      query?: {
        /** @format int32 */
        days?: number;
        /** @default "DAY" */
        step?: "DAY" | "WEEK" | "MONTH";
        /** @default "UTC" */
        tz?: string;
      },
      params: RequestParams = {},
    ) =>
      this.request<VideoAnalyticsDTO, any>({
        path: `/api/admin/analytics/videos`,
        method: "GET",
        query: query,
        secure: true,
        ...params,
      }),

    /**
     * No description
     *
     * @tags AdminDigest
     * @name DigestStatus
     * @summary Получатель ежедневной сводки текущего администратора
     * @request GET:/api/admin/analytics/digest
     * @secure
     */
    digestStatus: (params: RequestParams = {}) =>
      this.request<DigestStatusDTO, any>({
        path: `/api/admin/analytics/digest`,
        method: "GET",
        secure: true,
        ...params,
      }),

    /**
     * No description
     *
     * @tags AdminDigest
     * @name DisableDigest
     * @summary Отключить свою сводку или отменить привязку
     * @request DELETE:/api/admin/analytics/digest
     * @secure
     */
    disableDigest: (params: RequestParams = {}) =>
      this.request<void, any>({
        path: `/api/admin/analytics/digest`,
        method: "DELETE",
        secure: true,
        ...params,
      }),

    /**
     * No description
     *
     * @tags SuperAdminModerators
     * @name CancelTrial
     * @summary Отозвать свою активную тестовую заявку
     * @request DELETE:/api/superadmin/moderation/tests/{id}
     * @secure
     */
    cancelTrial: (id: number, params: RequestParams = {}) =>
      this.request<void, any>({
        path: `/api/superadmin/moderation/tests/${id}`,
        method: "DELETE",
        secure: true,
        ...params,
      }),

    /**
     * No description
     *
     * @tags Studio
     * @name DeleteAsset
     * @summary Удалить файл из библиотеки
     * @request DELETE:/api/studio/assets/{id}
     * @secure
     */
    deleteAsset: (id: string, params: RequestParams = {}) =>
      this.request<void, any>({
        path: `/api/studio/assets/${id}`,
        method: "DELETE",
        secure: true,
        ...params,
      }),

    /**
     * No description
     *
     * @tags SocialAccounts
     * @name Disconnect
     * @summary Отвязать аккаунт
     * @request DELETE:/api/social/accounts/{id}
     * @secure
     */
    disconnect: (id: string, params: RequestParams = {}) =>
      this.request<void, any>({
        path: `/api/social/accounts/${id}`,
        method: "DELETE",
        secure: true,
        ...params,
      }),

    /**
     * @description Креатор убирает свой отклик или отказывается от взятой работы, пока заказчик не принял решение: после решения — 409
     *
     * @tags Application
     * @name DeleteApplication
     * @summary Отозвать отклик
     * @request DELETE:/api/applications/{id}
     * @secure
     */
    deleteApplication: (id: string, params: RequestParams = {}) =>
      this.request<void, any>({
        path: `/api/applications/${id}`,
        method: "DELETE",
        secure: true,
        ...params,
      }),

    /**
     * @description Креатор продолжает без надбавки link или promo по меньшей ставке; база и другая надбавка остаются
     *
     * @tags Application
     * @name DeclinePlacement
     * @summary Отказаться от надбавки
     * @request DELETE:/api/applications/{id}/placements/{kind}
     * @secure
     */
    declinePlacement: (id: string, kind: string, params: RequestParams = {}) =>
      this.request<ApplicationDTO, any>({
        path: `/api/applications/${id}/placements/${kind}`,
        method: "DELETE",
        secure: true,
        ...params,
      }),
  };
}
