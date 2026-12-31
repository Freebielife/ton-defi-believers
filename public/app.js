"use strict";
(() => {
  const $ = (id) => document.getElementById(id);
  const assetUrl = (path) => window.__TON_ASSETS__?.[path] || path;
  const escape = (v) =>
    String(v ?? "").replace(
      /[&<>"']/g,
      (c) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[c],
    );
  const safeUrl = (value) => {
    try {
      const u = new URL(value);
      return u.protocol === "https:" ? u.href : "#";
    } catch {
      return "#";
    }
  };
  const external = (url, text, cls = "") =>
    `<a class="${cls}" href="${escape(safeUrl(url))}" target="_blank" rel="noopener noreferrer">${escape(text)}</a>`;
  function stored(key, fallback) {
    try {
      return JSON.parse(localStorage.getItem(key)) ?? fallback;
    } catch {
      return fallback;
    }
  }
  function save(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      /* Browsing remains usable when storage is disabled. */
    }
  }
  const translations = {
    ru: {
      catalog: "Каталог",
      method: "Методология",
      title: "Твои активы.<br><em>Больше возможностей.</em>",
      subtitle:
        "Находи и сравнивай доходность в TON. Стейкинг, кредитование и пулы — в одном месте.",
      explore: "Найти стратегию",
      favorites: "Избранное",
      opportunities: "Возможностей",
      acrossTon: "в каталоге TON DeFi",
      protocols: "Сервисов",
      differentStrategies: "разные стратегии доходности",
      snapshot: "Снимок каталога",
      offlineReady: "Автономный снимок",
      refresh: "Обновить",
      discover: "ОБЗОР ВОЗМОЖНОСТЕЙ",
      choose: "Найди свою стратегию",
      sort: "Сортировка",
      sortTvl: "По ликвидности",
      sortYield: "По текущему APR",
      sortAverage: "По среднему за 7 дней",
      sortName: "По названию",
      liquidityFloor: "TVL от $10 000",
      product: "Сервис / продукт",
      current: "Текущий APR",
      average7d: "Среднее за 7 дн.",
      actions: "Действия",
      emptyTitle: "Пока ничего не нашлось",
      emptyText: "Измени фильтры или добавь стратегии в избранное.",
      reset: "Сбросить фильтры",
      more: "Показать ещё",
      catalogNote:
        "APR — годовая ставка без капитализации. Ставки меняются; высокая доходность сама по себе не означает надёжность.",
      transparent: "Понятные цифры. Осознанный выбор.",
      methodPreview:
        "Сравнивай тип стратегии, историю ставки и ликвидность. В подробностях каждой возможности доступны источник и время получения данных.",
      howItWorks: "Как это работает ↗",
      disclaimer:
        "Информационный каталог. Доход не гарантирован. Учитывай риски контрактов, ликвидности и изменения стоимости активов.",
      all: "Все стратегии",
      staking: "Стейкинг",
      "liquid-staking": "Ликвидный стейкинг",
      lending: "Кредитование",
      "liquidity-pool": "Пулы",
      vault: "Хранилища",
      allAssets: "Все активы",
      native: "GRAM",
      stable: "Стейблкоины",
      "native-usd": "GRAM / USD",
      tokens: "Токены",
      btc: "BTC",
      eth: "ETH",
      details: "Подробнее ↗",
      found: "Показано",
      of: "из",
      noAverage: "Нет данных",
      received: "Получено",
      asOf: "Снимок источника",
      stale: "Данные устарели",
      sourceError: "Источник недоступен",
      lowTvl: "Низкая ликвидность",
      search: "Токен, сервис или адрес пула",
      favoriteAdd: "В избранное",
      favoriteRemove: "Удалить из избранного",
      openPool: "Открыть пул ↗",
      openService: "Открыть сервис ↗",
      history: "История ставки",
      historyEmpty:
        "История накапливается. Для графика нужны минимум два наблюдения.",
      observations: "наблюдений",
      daily: "Дневные наблюдения, APR",
      conditions: "Условия и особенности",
      sources: "Источники и время",
      source: "Поставщик данных",
      metric: "Метрика",
      reported: "Заявленная годовая ставка APR",
      address: "Адрес / ID продукта",
      addressMissing: "Не предоставлен источником",
      averageSource: "Среднее предоставлено",
      fees: "Комиссии и сроки выхода проверяй в приложении сервиса перед внесением средств.",
      lpRisk:
        "Доход LP зависит от комиссий, вознаграждений и цен обоих активов. Возможны непостоянные потери.",
      clRisk:
        "Концентрированная ликвидность: доход отдельной позиции зависит от выбранного диапазона и нахождения цены внутри него.",
      vaultRisk:
        "Доход хранилища зависит от стратегии и может быть отрицательным.",
      lendingRisk:
        "Вывод зависит от доступной ликвидности рынка. Условия и ограничения устанавливает протокол.",
      stakingRisk:
        "Ставка меняется по циклам. Обмен производного токена и ожидание вывода могут влиять на результат.",
      notVerified:
        "Данные агрегатора; независимая проверка каждого значения в блокчейне не выполнена.",
      alternative: "Другой ответ агрегатора",
      notIndependent:
        "Это сравнение поставщиков, а не независимое подтверждение.",
      depositPaused: "Внесение средств приостановлено по ответу источника.",
      depositAvailable:
        "Источник сообщает, что внесение средств доступно. Состояние может измениться.",
      depositUnknown: "Доступность внесения не подтверждена.",
      capacity: "Остаток лимита внесения",
      unavailable: "Нет данных",
      close: "Закрыть",
      refreshFailed:
        "Не удалось получить обновление. Сохранён последний загруженный снимок.",
      updated: "Получен новый снимок",
      unchanged: "Новых данных нет",
      staleReceived: "Источник вернул устаревший снимок",
      liveFeedUnavailable: "Сетевое обновление недоступно. Сохранён последний снимок.",
      olderResponse: "Ответ старее загруженного снимка. Сохранены прежние данные.",
      allStale: "Все данные устарели или источник недоступен.",
      partialStale: "Часть данных устарела или источник недоступен.",
      freshCount: "Свежих записей",
      staleCount: "Требуют обновления",
      showUnavailable: "Архив и ограничения",
      archived: "Архив: источник больше не подтверждает продукт",
      restricted: "Операции ограничены; ставка не является доступным предложением",
      unverified: "Доступность операций не проверена",
      notListed: "Адрес не найден в списке ограничений. Это не подтверждение доступности операций.",
      statusUnavailable: "Список ограничений недоступен или требует проверки. Доступность операций не подтверждена.",
      restrictionStale: "Ограничение сохранено по последним известным данным; снятие не подтверждено.",
      lastApr: "Последний известный APR",
      lastTvl: "Последний известный TVL",
      statusChecked: "Проверка ограничений",
      unavailableCount: "В архиве или с ограничениями",
      updating: "Проверяю…",
      sourcePartial:
        "Часть источников недоступна. Для затронутых продуктов сохранены прежние значения с прежними датами.",
      timeNote:
        "Время получения не доказывает свежесть расчёта у поставщика. Дата снимка показана, если источник её предоставляет.",
      methodBody:
        "Сайт собирает структурированные данные Palette Finance и Swap.coffee. Каталог включает поддерживаемые доверенные пулы Swap.coffee и явно сопоставленные продукты Palette. В каталог включаются продукты с TVL от $1 000. Это не полный перечень TON DeFi и не оценка безопасности протоколов.",
      methodMetrics:
        "APR сохраняется без переименования в APY. Средние значения Palette помечены его именем; собственное среднее появляется после семи полных предыдущих календарных дней наблюдений. Пропущенные значения не заменяются текущей ставкой.",
      methodHistory:
        "История содержит фактические дневные наблюдения. При смене поставщика или метрики история не смешивается. При сбое сохраняются исходные даты. Значения старше двух часов отмечаются как устаревшие.",
      methodTvl:
        "TVL разных стратегий не суммируется в «общий TVL сети»: один актив может учитываться в нескольких протоколах. Фильтр $10 000 — фильтр ликвидности, а не гарантия безопасности.",
      methodOffline:
        "Страница включает автономный снимок и локальные изображения. При наличии сети проверяются обновления каталога. Избранное хранится в этом браузере.",
      methodSource: "Документация поставщиков",
      methodAttribution:
        "Исходный ton-yields-bot Руслана изучен как технический ориентир. Новый сборщик написан отдельно; парсинг Telegram-канала в обновлении не используется.",
      added: "Добавлено в избранное",
      removed: "Удалено из избранного",
      errorCatalog:
        "Каталог временно недоступен. Попробуй обновить страницу позже.",
      tooHigh: "Высокая ставка: проверь условия",
      type: "Тип стратегии",
      window: "Окно расчёта",
      unknownWindow: "Не раскрыто в ответе",
      ownHistory: "TON DeFi Believers",
    },
    en: {
      catalog: "Explore",
      method: "Methodology",
      title: "Your assets.<br><em>More possibilities.</em>",
      subtitle:
        "Discover and compare yield on TON. Staking, lending and liquidity pools — together in one place.",
      explore: "Explore strategies",
      favorites: "Favorites",
      opportunities: "Opportunities",
      acrossTon: "in the TON DeFi catalog",
      protocols: "Services",
      differentStrategies: "different yield strategies",
      snapshot: "Catalog snapshot",
      offlineReady: "Offline snapshot",
      refresh: "Refresh",
      discover: "EXPLORE OPPORTUNITIES",
      choose: "Find your next strategy",
      sort: "Sort",
      sortTvl: "By liquidity",
      sortYield: "By current APR",
      sortAverage: "By 7-day average",
      sortName: "By name",
      liquidityFloor: "TVL above $10,000",
      product: "Service / product",
      current: "Current APR",
      average7d: "7-day average",
      actions: "Actions",
      emptyTitle: "No matches yet",
      emptyText: "Try other filters or save strategies to your favorites.",
      reset: "Reset filters",
      more: "Show more",
      catalogNote:
        "APR is an annual rate without compounding. Rates change; a high yield alone does not imply safety.",
      transparent: "Clear numbers. Informed choices.",
      methodPreview:
        "Compare strategy type, rate history and liquidity. Every opportunity includes its data provider and retrieval time.",
      howItWorks: "How it works ↗",
      disclaimer:
        "Information only. Returns are not guaranteed. Consider smart contract, liquidity and asset price risks.",
      all: "All strategies",
      staking: "Staking",
      "liquid-staking": "Liquid staking",
      lending: "Lending",
      "liquidity-pool": "Pools",
      vault: "Vaults",
      allAssets: "All assets",
      native: "GRAM",
      stable: "Stablecoins",
      "native-usd": "GRAM / USD",
      tokens: "Tokens",
      btc: "BTC",
      eth: "ETH",
      details: "Details ↗",
      found: "Showing",
      of: "of",
      noAverage: "No data",
      received: "Retrieved",
      asOf: "Provider snapshot",
      stale: "Stale data",
      sourceError: "Source unavailable",
      lowTvl: "Low liquidity",
      search: "Token, service or pool address",
      favoriteAdd: "Add to favorites",
      favoriteRemove: "Remove from favorites",
      openPool: "Open pool ↗",
      openService: "Open service ↗",
      history: "Rate history",
      historyEmpty:
        "History is accumulating. At least two observations are needed for a chart.",
      observations: "observations",
      daily: "Daily observations, APR",
      conditions: "Conditions and considerations",
      sources: "Sources and time",
      source: "Data provider",
      metric: "Metric",
      reported: "Reported annual APR",
      address: "Address / product ID",
      addressMissing: "Not provided by source",
      averageSource: "Average provided by",
      fees: "Check fees and withdrawal terms in the service app before depositing.",
      lpRisk:
        "LP returns depend on fees, incentives and both asset prices. Impermanent loss is possible.",
      clRisk:
        "Concentrated liquidity: position returns depend on the chosen range and whether the market price remains inside it.",
      vaultRisk: "Vault returns depend on the strategy and can be negative.",
      lendingRisk:
        "Withdrawals depend on available market liquidity. The protocol defines terms and limits.",
      stakingRisk:
        "Rates change between cycles. Derivative token pricing and withdrawal delays can affect returns.",
      notVerified:
        "Aggregator data; every value has not been independently checked on-chain.",
      alternative: "Another aggregator response",
      notIndependent: "A provider comparison, not independent verification.",
      depositPaused: "Deposits are paused according to the source.",
      depositAvailable:
        "The source reports deposits are enabled. Availability can change.",
      depositUnknown: "Deposit availability is unconfirmed.",
      capacity: "Remaining deposit capacity",
      unavailable: "No data",
      close: "Close",
      refreshFailed:
        "Could not retrieve an update. The last loaded snapshot is retained.",
      updated: "New snapshot received",
      unchanged: "No new data",
      staleReceived: "The source returned a stale snapshot",
      liveFeedUnavailable: "Live updates are unavailable. The last loaded snapshot is retained.",
      olderResponse: "The response is older. The loaded snapshot is retained.",
      allStale: "All data is stale or its source is unavailable.",
      partialStale: "Some data is stale or its source is unavailable.",
      freshCount: "Fresh records",
      staleCount: "Need an update",
      showUnavailable: "Archive and restrictions",
      archived: "Archived: the source no longer confirms this product",
      restricted: "Operations restricted; this rate is not an available offer",
      unverified: "Operational availability has not been verified",
      notListed: "The address is not on the restriction list. This does not confirm operational availability.",
      statusUnavailable: "The restriction list is unavailable or requires review. Operations are unverified.",
      restrictionStale: "The last known restriction is retained; recovery has not been confirmed.",
      lastApr: "Last known APR",
      lastTvl: "Last known TVL",
      statusChecked: "Restriction check",
      unavailableCount: "Archived or restricted",
      updating: "Checking…",
      sourcePartial:
        "Some sources are unavailable. Affected products retain their previous values and timestamps.",
      timeNote:
        "Retrieval time does not prove the provider calculation is current. The snapshot date is shown when supplied.",
      methodBody:
        "The site collects structured data from Palette Finance and Swap.coffee. Coverage includes supported trusted Swap.coffee pools and explicitly mapped Palette products. Products require at least $1,000 TVL. It is not all of TON DeFi or a protocol safety assessment.",
      methodMetrics:
        "APR is preserved without renaming it APY. Palette averages are labeled accordingly; our own mean requires seven complete preceding calendar days. Missing values are never replaced by the current rate.",
      methodHistory:
        "History contains actual daily observations. Different providers and metrics are not mixed. Failures preserve original timestamps. Data older than two hours is marked stale.",
      methodTvl:
        "Strategy TVLs are not summed into a network TVL: the same underlying asset can appear in several protocols. The $10,000 filter is a liquidity filter, not a safety guarantee.",
      methodOffline:
        "An offline snapshot and local images are bundled with the page. Catalog updates are checked when online. Favorites stay in this browser.",
      methodSource: "Provider documentation",
      methodAttribution:
        "Ruslan’s ton-yields-bot was studied as a technical reference. The new collector is written separately and does not parse the Telegram channel.",
      added: "Added to favorites",
      removed: "Removed from favorites",
      errorCatalog:
        "The catalog is temporarily unavailable. Try refreshing later.",
      tooHigh: "High rate: check the terms",
      type: "Strategy type",
      window: "Calculation window",
      unknownWindow: "Not disclosed in response",
      ownHistory: "TON DeFi Believers",
    },
  };
  const state = {
    language: stored("tdb-language", "ru") === "en" ? "en" : "ru",
    favorites: new Set(
      stored("tdb-favorites", []).filter?.((x) => typeof x === "string") || [],
    ),
    data: null,
    strategy: "all",
    asset: "all",
    search: "",
    sort: "tvl",
    favoritesOnly: false,
    limit: 20,
    dialogItem: null,
    refreshResult: "offlineReady",
    refreshing: false,
  };
  const t = (key) => translations[state.language][key] || key;
  const locale = () => (state.language === "ru" ? "ru-RU" : "en-US");
  const finite = (v) => typeof v === "number" && Number.isFinite(v);
  const percent = (v) =>
    finite(v)
      ? `${new Intl.NumberFormat(locale(), { maximumFractionDigits: 2 }).format(v)}%`
      : "—";
  const money = (v) =>
    finite(v)
      ? new Intl.NumberFormat(locale(), {
          style: "currency",
          currency: "USD",
          notation: "compact",
          maximumFractionDigits: 1,
        }).format(v)
      : "—";
  const dateTime = (v) =>
    Number.isFinite(Date.parse(v))
      ? new Date(v).toLocaleString(locale(), {
          day: "2-digit",
          month: "short",
          hour: "2-digit",
          minute: "2-digit",
        })
      : "—";
  const stale = (item) => {
    const observed = Date.parse(item.source.observedAt || item.source.fetchedAt);
    const hours = state.data?.settings?.staleAfterHours;
    const maxAge = (finite(hours) && hours > 0 ? hours : 2) * 3600000;
    return Boolean(item.sourceError) || !Number.isFinite(observed) ||
      observed > Date.now() + 60000 || Date.now() - observed > maxAge;
  };
  const unavailable = (item) => item.archived || item.availability?.status === "restricted";
  function freshness(data = state.data) {
    const total = data?.opportunities.length || 0;
    const old = data?.opportunities.filter(stale).length || 0;
    return { total, stale: old, fresh: total - old };
  }
  function renderStatus() {
    $("dataStatus").textContent = t(state.refreshing ? "updating" : state.refreshResult);
    const summary = freshness();
    $("dataStatus").dataset.freshness = !summary.total ? "empty" :
      summary.stale === summary.total ? "stale" : summary.stale ? "partial" : "fresh";
    $("freshnessNotice").hidden = !summary.stale;
    $("freshnessNotice").textContent = summary.stale ?
      `${t(summary.stale === summary.total ? "allStale" : "partialStale")} ${t("freshCount")}: ${summary.fresh}/${summary.total}. ${t("staleCount")}: ${summary.stale}.` : "";
  }
  const linkIcon = (flag, logo) => {
    if (flag && !matchMedia("(prefers-reduced-motion: reduce)").matches)
      return `<img class="animated-flag" src="${assetUrl(`./assets/flags/${escape(flag)}.webp`)}" alt="" loading="lazy">`;
    if (logo)
      return `<img src="${assetUrl(`./assets/protocols/${escape(logo)}.svg`)}" alt="" loading="lazy">`;
    return '<span aria-hidden="true">◈</span>';
  };
  const strategyDefs = [
    ["all", "◈"],
    ["liquid-staking", "◇"],
    ["lending", "↗"],
    ["liquidity-pool", "⇄"],
    ["vault", "▣"],
    ["staking", "✦"],
  ];
  const assetDefs = [
    ["all", "allAssets"],
    ["native", "native", "ton"],
    ["stable", "stable", "usdt"],
    ["native-usd", "native-usd"],
    ["tokens", "tokens"],
    ["btc", "btc"],
    ["eth", "eth"],
  ];

  function translate() {
    document.documentElement.lang = state.language;
    document.title =
      state.language === "ru"
        ? "TON DeFi Believers · Доходность TON"
        : "TON DeFi Believers · Explore yield";
    document.querySelectorAll("[data-i18n]").forEach((el) => {
      const value = t(el.dataset.i18n);
      if (el.dataset.i18n === "title") el.innerHTML = value;
      else el.textContent = value;
    });
    $("searchInput").placeholder = t("search");
    $("searchInput").setAttribute("aria-label", t("search"));
    $("closeDialog").setAttribute("aria-label", t("close"));
    $("languageButton").textContent = state.language === "ru" ? "EN" : "RU";
    $("strategyFilters").innerHTML = strategyDefs
      .map(
        ([key, icon]) =>
          `<button type="button" class="strategy-button" data-strategy="${key}" aria-pressed="${state.strategy === key}"><span class="icon" aria-hidden="true">${icon}</span>${t(key)}</button>`,
      )
      .join("");
    $("assetFilters").innerHTML = assetDefs
      .map(
        ([key, label, flag]) =>
          `<button type="button" class="asset-button" data-asset="${key}" aria-pressed="${state.asset === key}">${flag && !matchMedia("(prefers-reduced-motion: reduce)").matches ? `<img class="animated-flag" src="${assetUrl(`./assets/flags/${flag}.webp`)}" alt="">` : ""}${t(label)}</button>`,
      )
      .join("");
    render();
  }
  function filtered() {
    if (!state.data) return [];
    const search = state.search.trim().toLocaleLowerCase();
    const rows = state.data.opportunities.filter(
      (item) =>
        (state.strategy === "all" || item.type === state.strategy) &&
        (state.asset === "all" || item.category === state.asset) &&
        (!state.favoritesOnly || state.favorites.has(item.id)) &&
        ($("unavailableToggle").checked || !unavailable(item)) &&
        (!$("liquidityToggle").checked || item.tvlUsd >= 10000) &&
        (!search ||
          [
            item.protocol,
            item.product,
            item.address,
            ...item.tokens.map((x) => x.symbol),
            ...item.tokens.map((x) => x.address),
          ]
            .filter(Boolean)
            .join(" ")
            .toLocaleLowerCase()
            .includes(search)),
    );
    rows.sort((a, b) =>
      state.sort === "yield"
        ? b.yield.value - a.yield.value
        : state.sort === "average"
          ? (b.yield.average7d ?? -Infinity) - (a.yield.average7d ?? -Infinity)
          : state.sort === "name"
            ? a.protocol.localeCompare(b.protocol)
            : b.tvlUsd - a.tvlUsd,
    );
    return rows;
  }
  function render() {
    renderStatus();
    $("favoriteCount").textContent = state.favorites.size;
    $("favoritesButton").setAttribute(
      "aria-pressed",
      String(state.favoritesOnly),
    );
    if (!state.data) return;
    const all = filtered(),
      rows = all.slice(0, state.limit);
    $("opportunityCount").textContent = state.data.opportunities.length;
    $("protocolCount").textContent = new Set(
      state.data.opportunities.map((i) => i.protocol.replace(/ v[12]$/, "")),
    ).size;
    $("snapshotTime").textContent = new Date(
      state.data.generatedAt,
    ).toLocaleTimeString(locale(), { hour: "2-digit", minute: "2-digit" });
    $("snapshotDate").textContent = new Date(
      state.data.generatedAt,
    ).toLocaleDateString(locale(), {
      day: "numeric",
      month: "long",
      year: "numeric",
    });
    const unavailableCount = state.data.opportunities.filter(unavailable).length;
    $("resultCount").textContent =
      `${t("found")} ${rows.length} ${t("of")} ${all.length}` +
      (unavailableCount ? ` · ${t("unavailableCount")}: ${unavailableCount}` : "");
    const partial =
      state.data.coverage?.coffee !== "ok" ||
      state.data.coverage?.palette !== "ok";
    $("sourceNotice").hidden = !partial;
    $("sourceNotice").textContent = t("sourcePartial");
    $("emptyState").hidden = rows.length > 0;
    $("marketRows").hidden = rows.length === 0;
    $("moreButton").hidden = rows.length >= all.length;
    $("marketRows").innerHTML = rows
      .map((item) => {
        const warning = item.availability?.status === "restricted" ? t("restricted") : item.archived ? t("archived") : item.sourceError
          ? t("sourceError")
          : stale(item)
            ? t("stale")
            : item.lowTvl
              ? t("lowTvl")
              : item.yield.value > 100
                ? t("tooHigh")
                : "";
        const favorite = state.favorites.has(item.id);
        return `<article class="market-row${unavailable(item) || stale(item) ? " historical-row" : ""}" data-id="${escape(item.id)}"><div class="product-cell"><span class="protocol-art">${linkIcon(item.flag, item.logo)}</span><div class="product-info"><strong class="protocol-name">${escape(item.protocol)}</strong><span class="product-name">${escape(item.product)}</span><span class="product-type">${escape(t(item.type))}${item.concentrated ? " · CL" : ""}</span></div></div><div class="yield-cell"><span class="cell-label">${t(unavailable(item) || stale(item) ? "lastApr" : "current")}</span><strong class="yield-number">${percent(item.yield.value)}</strong><span class="metric">${escape(item.yield.metric.toUpperCase())}</span><small class="cell-note ${warning ? "warning-note" : ""}">${escape(warning || t("reported"))}</small></div><div class="average-cell"><span class="cell-label">${t("average7d")}</span><span class="secondary-number">${percent(item.yield.average7d)}</span><small class="cell-note">${escape(finite(item.yield.average7d) ? item.yield.averageSource : t("noAverage"))}</small></div><div class="tvl-cell"><span class="cell-label">${stale(item) ? t("lastTvl") : "TVL"}</span><span class="secondary-number">${money(item.tvlUsd)}</span><small class="cell-note">${escape(dateTime(item.source.observedAt || item.source.fetchedAt))}</small></div><div class="row-actions"><button type="button" class="details-button" data-details="${escape(item.id)}">${t("details")}</button><button type="button" class="favorite-button" data-favorite="${escape(item.id)}" aria-pressed="${favorite}" aria-label="${escape(t(favorite ? "favoriteRemove" : "favoriteAdd") + " " + item.protocol + " " + item.product)}">${favorite ? "★" : "☆"}</button></div></article>`;
      })
      .join("");
  }
  function toggleFavorite(id) {
    const exists = state.favorites.has(id);
    if (exists) state.favorites.delete(id);
    else state.favorites.add(id);
    save("tdb-favorites", [...state.favorites]);
    $("announcement").textContent = t(exists ? "removed" : "added");
    const focusId = document.activeElement?.dataset?.favorite;
    render();
    if (focusId)
      document.querySelectorAll("[data-favorite]").forEach((el) => {
        if (el.dataset.favorite === focusId) el.focus();
      });
    if ($("detailsDialog").open && state.dialogItem)
      renderDetails(state.dialogItem);
  }
  function chart(item) {
    const points = (item.history || []).filter((p) => finite(p.value));
    if (points.length < 2)
      return `<div class="chart-empty">${t("historyEmpty")}</div>`;
    const width = 540,
      height = 130,
      pad = 10,
      values = points.map((p) => p.value),
      min = Math.min(...values),
      max = Math.max(...values),
      range = max - min || 1;
    const start = Date.parse(points[0].date),
      end = Date.parse(points.at(-1).date),
      span = end - start || 1;
    const xy = (p) => [
      pad + ((Date.parse(p.date) - start) / span) * (width - pad * 2),
      height - pad - ((p.value - min) / range) * (height - pad * 2),
    ];
    const segments = [];
    let segment = [];
    for (let i = 0; i < points.length; i++) {
      if (
        i &&
        Date.parse(points[i].date) - Date.parse(points[i - 1].date) >
          1.5 * 86400000
      ) {
        segments.push(segment);
        segment = [];
      }
      segment.push(points[i]);
    }
    segments.push(segment);
    return `<svg class="chart" viewBox="0 0 ${width} ${height}" role="img" aria-label="${escape(t("history") + " " + percent(min) + " – " + percent(max))}"><line x1="0" y1="${height - 1}" x2="${width}" y2="${height - 1}"/>${segments
      .filter((s) => s.length > 1)
      .map(
        (s) =>
          `<polyline points="${s.map((p) => xy(p).join(",")).join(" ")}"/>`,
      )
      .join("")}${points
      .map((p) => {
        const [x, y] = xy(p);
        return `<circle cx="${x}" cy="${y}" r="2"><title>${escape(p.date + " · " + percent(p.value))}</title></circle>`;
      })
      .join(
        "",
      )}</svg><div class="chart-caption"><span>${escape(points[0].date)} — ${escape(points.at(-1).date)}</span><span>${points.length} ${t("observations")} · ${percent(min)}–${percent(max)}</span></div><p>${t("daily")} · ${escape(item.source.provider)}</p>`;
  }
  function detailLine(label, value) {
    return `<dt>${escape(label)}</dt><dd>${value}</dd>`;
  }
  function renderDetails(item) {
    const condition =
      item.type === "liquidity-pool"
        ? "lpRisk"
        : item.type === "lending"
          ? "lendingRisk"
          : item.type === "vault"
            ? "vaultRisk"
            : "stakingRisk";
    const availability = item.availability;
    const restricted = availability?.status === "restricted";
    const statusOld = availability?.stale || !Number.isFinite(Date.parse(availability?.observedAt)) ||
      Date.now() - Date.parse(availability?.observedAt) > 2 * 3600000;
    const operationNote = restricted ? t("restricted") + (statusOld ? " " + t("restrictionStale") : "") :
      item.archived ? t("archived") : item.provider.startsWith("dedust") ?
        t(availability?.reason === "not-listed" && !statusOld ? "notListed" : "statusUnavailable") : "";
    const deposit = item.deposit;
    const depositText = deposit
      ? t(
          deposit.unknown
            ? "depositUnknown"
            : deposit.halted || !deposit.supplyEnabled
              ? "depositPaused"
              : "depositAvailable",
        )
      : "";
    const capacity =
      deposit && /^\d+$/.test(deposit.remainingSupplyNano || "")
        ? new Intl.NumberFormat(locale(), { maximumFractionDigits: 3 }).format(
            Number(deposit.remainingSupplyNano) /
              (item.tokens[0].symbol === "USDT" ? 1e6 : 1e9),
          ) +
          " " +
          item.tokens[0].symbol
        : null;
    $("dialogContent").innerHTML =
      `<h2 id="dialogTitle" class="dialog-title">${escape(item.protocol)}</h2><p class="dialog-subtitle">${escape(item.product)} · ${t(item.type)}</p><div class="detail-metrics"><div class="detail-metric"><span>${item.yield.metric.toUpperCase()}</span><strong>${percent(item.yield.value)}</strong></div><div class="detail-metric"><span>${t("average7d")}</span><strong>${percent(item.yield.average7d)}</strong></div><div class="detail-metric"><span>TVL</span><strong>${money(item.tvlUsd)}</strong></div></div>${operationNote ? `<p class="detail-alert">${escape(operationNote)}</p>` : ""}${stale(item) ? `<p class="detail-alert">${t(item.sourceError ? "sourceError" : "stale")}</p>` : ""}<section class="detail-section"><h3>${t("history")}</h3>${chart(item)}</section><section class="detail-section"><h3>${t("conditions")}</h3><ul><li>${t(condition)}</li>${item.concentrated ? `<li>${t("clRisk")}</li>` : ""}<li>${t("fees")}</li></ul>${depositText ? `<p class="detail-alert">${depositText}${capacity ? ` ${t("capacity")}: ${escape(capacity)}.` : ""}</p>` : ""}</section><section class="detail-section"><h3>${t("sources")}</h3><dl class="detail-list">${detailLine(t("source"), external(item.source.url, item.source.provider + " ↗"))}${detailLine(t("received"), escape(dateTime(item.source.fetchedAt)))}${item.source.observedAt ? detailLine(t("asOf"), escape(dateTime(item.source.observedAt))) : ""}${availability?.url ? detailLine(t("statusChecked"), external(availability.url, dateTime(availability.observedAt))) : ""}${detailLine(t("metric"), escape(item.yield.metric.toUpperCase()))}${detailLine(t("window"), t("unknownWindow"))}${finite(item.yield.average7d) ? detailLine(t("averageSource"), escape(item.yield.averageSource)) : ""}${detailLine(t("address"), escape(item.address || item.source.key || t("addressMissing")))}</dl><p>${t("notVerified")}</p><p>${t("timeNote")}</p></section>${item.alternatives?.length ? `<section class="detail-section"><h3>${t("alternative")}</h3>${item.alternatives.map((x) => `<p>${escape(x.source.provider)}: ${percent(x.value)} ${escape(x.metric.toUpperCase())} · TVL ${money(x.tvlUsd)} · ${escape(dateTime(x.source.fetchedAt))}</p>`).join("")}<p>${t("notIndependent")}</p></section>` : ""}<div class="detail-actions">${unavailable(item) ? "" : external(item.links.app, t(item.links.exactPool ? "openPool" : "openService"), "button primary")}<button type="button" class="button" data-favorite="${escape(item.id)}">${t(state.favorites.has(item.id) ? "favoriteRemove" : "favoriteAdd")}</button></div>`;
  }
  function openDetails(id) {
    const item = state.data?.opportunities.find((x) => x.id === id);
    if (!item) return;
    state.dialogItem = item;
    renderDetails(item);
    $("detailsDialog").showModal();
    $("detailsDialog").scrollTop = 0;
  }
  function openMethod() {
    state.dialogItem = null;
    $("dialogContent").innerHTML =
      `<h2 class="dialog-title" id="dialogTitle">${t("method")}</h2><section class="detail-section"><p>${t("methodBody")}</p><p>${t("methodMetrics")}</p><p>${t("methodHistory")}</p><p>${t("methodTvl")}</p><p>${t("timeNote")}</p><p>${t("methodOffline")}</p></section><section class="detail-section"><h3>${t("methodSource")}</h3><p>${external("https://palette.finance/agents", "Palette Finance ↗")} · ${external("https://docs.swap.coffee/technical-guides/aggregator-api/yield-internals", "Swap.coffee ↗")}</p><p>${t("methodAttribution")}</p></section>`;
    $("detailsDialog").showModal();
    $("detailsDialog").scrollTop = 0;
  }
  function validCatalog(data) {
    return (
      data?.schemaVersion === "3.0" &&
      Array.isArray(data.opportunities) &&
      data.opportunities.length > 0 &&
      Number.isFinite(Date.parse(data.generatedAt)) &&
      Date.parse(data.generatedAt) <= Date.now() + 60000 &&
      data.opportunities.every(
        (i) =>
          i.id &&
          finite(i.yield?.value) &&
          i.source &&
          Number.isFinite(Date.parse(i.source.observedAt || i.source.fetchedAt)) &&
          Date.parse(i.source.observedAt || i.source.fetchedAt) <= Date.now() + 60000 &&
          i.links &&
          Array.isArray(i.tokens),
      )
    );
  }
  async function refresh() {
    if ($("refreshButton").disabled) return;
    $("refreshButton").disabled = true;
    state.refreshing = true;
    renderStatus();
    try {
      // Only the standalone TON package opts into a public live feed.
      // Public/branch previews keep their own same-origin catalog.
      const liveFeeds = window.__YIELD_FEED_URLS__ || [];
      const sources = [...liveFeeds, "./data/market-catalog.json"];
      const results = await Promise.allSettled(sources.map(async (url, index) => {
        const separator = url.includes("?") ? "&" : "?";
        const response = await fetch(`${url}${separator}t=${Date.now()}`, {
          cache: "no-store", credentials: "omit", referrerPolicy: "no-referrer",
          signal: AbortSignal.timeout(10000),
        });
        if (!response.ok) throw new Error("HTTP");
        const data = await response.json();
        if (!validCatalog(data)) throw new Error("Invalid catalog");
        return { data, live: index < liveFeeds.length };
      }));
      const liveUnavailable = liveFeeds.length > 0 &&
        !results.some((result) => result.status === "fulfilled" && result.value.live);
      const candidates = results.filter((r) => r.status === "fulfilled")
        .map((r) => r.value.data)
        .sort((a, b) => Date.parse(b.generatedAt) - Date.parse(a.generatedAt));
      const data = candidates[0];
      if (!data) throw new Error("No valid catalog");
      const previousTime = state.data ? Date.parse(state.data.generatedAt) : -Infinity;
      const nextTime = Date.parse(data.generatedAt);
      if (nextTime < previousTime) {
        state.refreshResult = liveUnavailable ? "liveFeedUnavailable" : "olderResponse";
      } else {
        // An identical build timestamp is a no-op, never a new observation.
        if (nextTime > previousTime) state.data = data;
        const summary = freshness();
        state.refreshResult = liveUnavailable ? "liveFeedUnavailable" : summary.fresh === 0 ? "staleReceived" :
          nextTime > previousTime ? "updated" : "unchanged";
      }
    } catch {
      state.refreshResult = window.__YIELD_FEED_URLS__?.length ? "liveFeedUnavailable" : "refreshFailed";
    } finally {
      state.refreshing = false;
      $("refreshButton").disabled = false;
      render();
      if ($("detailsDialog").open && state.dialogItem) {
        const item = state.data?.opportunities.find((x) => x.id === state.dialogItem.id);
        if (item) {
          state.dialogItem = item;
          renderDetails(item);
        } else $("detailsDialog").close();
      }
    }
  }
  document.addEventListener("click", (event) => {
    const el = event.target.closest("button");
    if (!el) return;
    if (el.dataset.details) openDetails(el.dataset.details);
    else if (el.dataset.favorite) toggleFavorite(el.dataset.favorite);
    else if (el.dataset.strategy) {
      state.strategy = el.dataset.strategy;
      state.limit = 20;
      translate();
      document.querySelector(`[data-strategy="${state.strategy}"]`)?.focus();
    } else if (el.dataset.asset) {
      state.asset = el.dataset.asset;
      state.limit = 20;
      translate();
      document.querySelector(`[data-asset="${state.asset}"]`)?.focus();
    }
  });
  $("searchInput").addEventListener("input", (e) => {
    state.search = e.target.value;
    state.limit = 20;
    render();
  });
  $("sortSelect").addEventListener("change", (e) => {
    state.sort = e.target.value;
    render();
  });
  $("unavailableToggle").addEventListener("change", () => { state.limit = 20; render(); });
  $("liquidityToggle").addEventListener("change", () => {
    state.limit = 20;
    render();
  });
  function showFavorites() {
    state.favoritesOnly = !state.favoritesOnly;
    state.limit = 20;
    render();
  }
  $("favoritesButton").addEventListener("click", showFavorites);
  $("heroFavorites").addEventListener("click", () => {
    state.favoritesOnly = true;
    render();
    $("catalog").scrollIntoView();
  });
  $("moreButton").addEventListener("click", () => {
    state.limit += 20;
    render();
  });
  $("resetButton").addEventListener("click", () => {
    state.strategy = "all";
    state.asset = "all";
    state.search = "";
    state.favoritesOnly = false;
    state.limit = 20;
    $("searchInput").value = "";
    $("liquidityToggle").checked = true;
    $("unavailableToggle").checked = false;
    translate();
  });
  $("languageButton").addEventListener("click", () => {
    state.language = state.language === "ru" ? "en" : "ru";
    save("tdb-language", state.language);
    translate();
  });
  $("refreshButton").addEventListener("click", refresh);
  ["methodButton", "bottomMethod"].forEach((id) =>
    $(id).addEventListener("click", openMethod),
  );
  $("closeDialog").addEventListener("click", () => $("detailsDialog").close());
  $("detailsDialog").addEventListener("click", (e) => {
    if (e.target === $("detailsDialog")) {
      const r = e.target.getBoundingClientRect();
      if (
        e.clientX < r.left ||
        e.clientX > r.right ||
        e.clientY < r.top ||
        e.clientY > r.bottom
      )
        e.target.close();
    }
  });
  if (validCatalog(window.__YIELD_SNAPSHOT__))
    state.data = window.__YIELD_SNAPSHOT__;
  translate();
  // Expiration is based on observation time, including offline/file:// use.
  let lastStaleCount = freshness().stale;
  setInterval(() => {
    if (document.visibilityState !== "visible") return;
    const count = freshness().stale;
    if (count !== lastStaleCount) {
      lastStaleCount = count;
      render();
      if ($("detailsDialog").open && state.dialogItem) renderDetails(state.dialogItem);
    }
  }, 60000);
  if (["http:", "https:", "tonsite:"].includes(location.protocol)) {
    refresh();
    setInterval(() => {
      if (document.visibilityState === "visible") refresh();
    }, 10 * 60 * 1000);
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") { render(); refresh(); }
    });
    window.addEventListener("online", refresh);
  } else if (!state.data) { state.refreshResult = "errorCatalog"; renderStatus(); }
})();
