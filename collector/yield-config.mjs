// Mappings are explicit: ticker similarity is never used to join products.
export const COFFEE_URL = "https://backend.swap.coffee/v1/yield/pools";
export const PALETTE_URL = "https://palette.finance/api/public/apr/top-sources";
export const HISTORY_URL =
  "https://palette.finance/api/public/apr/source-metrics/history?days=30";
export const protocols = {
  tonstakers: [
    "Tonstakers",
    "liquid-staking",
    "https://app.tonstakers.com/",
    "tonstakers",
  ],
  stakee: ["Stakee", "liquid-staking", "https://t.me/StakeeBot/app", "stakee"],
  telegram_staking: [
    "Telegram Staking",
    "liquid-staking",
    "https://t.me/wallet",
    "telegram-wallet",
  ],
  hipo: ["Hipo", "liquid-staking", "https://hipo.finance/", "hipo"],
  bemo: ["Bemo v1", "liquid-staking", "https://app.bemo.fi/", "bemo"],
  bemo_v2: ["Bemo v2", "liquid-staking", "https://app.bemo.fi/", "bemo"],
  kton: ["KTON", "liquid-staking", "https://app.kton.io/", "kton"],
  storm_trade: ["Storm Trade", "vault", "https://app.storm.tg/", "storm-trade"],
  stonfi: [
    "STON.fi v1",
    "liquidity-pool",
    "https://app.ston.fi/pools",
    "stonfi",
  ],
  stonfi_v2: [
    "STON.fi v2",
    "liquidity-pool",
    "https://app.ston.fi/pools",
    "stonfi",
  ],
  dedust: ["DeDust", "liquidity-pool", "https://app.dedust.io/pools", "dedust"],
  dedust_v2: [
    "DeDust v2",
    "liquidity-pool",
    "https://app.dedust.io/pools",
    "dedust",
  ],
  tonco: ["TONCO v1", "liquidity-pool", "https://app.tonco.io/#/explore", null],
  tonco_v2: [
    "TONCO v2",
    "liquidity-pool",
    "https://app.tonco.io/#/explore",
    null,
  ],
  coffee: ["Swap.coffee", "liquidity-pool", "https://swap.coffee/earn", null],
  bidask: ["BidAsk", "liquidity-pool", "https://swap.coffee/earn", null],
  moon: ["Moon", "liquidity-pool", "https://swap.coffee/earn", null],
  tonraffles: ["TON Raffles", "staking", "https://swap.coffee/earn", null],
  coffin: ["Coffin", "staking", "https://swap.coffee/earn", null],
  torch_finance: ["Torch Finance", "staking", "https://swap.coffee/earn", null],
  farmix_lending: ["Farmix", "lending", "https://swap.coffee/earn", null],
};

export const paletteMappings = [
  {
    label: "Tonstakers (tsTON)",
    key: "symbol:tsTON",
    provider: "tonstakers",
    address: "EQCkWxfyhAkim3g2DjKQQg8T5P4g-Q1-K_jErGcDJZ4i-vqR",
  },
  {
    label: "MyWallet (STAKED)",
    key: "symbol:STAKED",
    provider: "stakee",
    address: "EQD2_4d91M4TVbEBVyBF8J1UwpMJc361LKVCz6bBlffMW05o",
  },
  {
    label: "Telegram (stGram)",
    key: "symbol:stGram",
    provider: "telegram_staking",
    address: "EQCPzr5yEMsRQXs4NJv9rOKPcTuhFHnnRIPWEbyH_2uV8r3f",
  },
  {
    label: "Hipo (hGRAM)",
    key: "symbol:hGRAM",
    provider: "hipo",
    address: "EQCLyZHP4Xe8fpchQz76O-_RmUhaVc_9BAoGyJrwJrcbz2eZ",
  },
  {
    label: "Bemo (bmGRAM)",
    key: "symbol:bmGRAM",
    provider: "bemo_v2",
    address: "EQCSxGZPHqa3TtnODgMan8CEM0jf6HpY-uon_NMeFgjKqkEY",
  },
  {
    label: "KTON",
    key: "symbol:KTON",
    provider: "kton",
    address: "EQA9HwEZD_tONfVz6lJS0PVKR5viEiEGyj9AuQewGQVnXPg0",
  },
  {
    label: "Storm Trade USDT Vault",
    key: "storm_vault_usdt",
    provider: "storm_trade",
    address: "EQAz6ehNfL7_8NI7OVh1Qg46HsuC4kFpK-icfqK9J3Frd6CJ",
  },
  // Palette-only rows have stable source keys, not invented contract addresses.
  {
    label: "EVAA Main Pool TON",
    key: "evaa_main_pool_ton",
    name: "EVAA",
    type: "lending",
    asset: "GRAM",
    logo: "evaa",
    app: "https://t.me/EvaaAppBot",
  },
  {
    label: "EVAA Main Pool USDT",
    key: "evaa_main_pool_usdt",
    name: "EVAA",
    type: "lending",
    asset: "USDT",
    logo: "evaa",
    app: "https://t.me/EvaaAppBot",
  },
  {
    label: "EVAA LP Pool USDT",
    key: "evaa_lp_pool_usdt",
    name: "EVAA",
    type: "lending",
    asset: "USDT",
    logo: "evaa",
    app: "https://t.me/EvaaAppBot",
  },
  {
    label: "Whales Liquid (wsTON)",
    key: "symbol:wsTON",
    name: "Whales",
    type: "liquid-staking",
    asset: "GRAM",
    app: "https://palette.finance/",
  },
  {
    label: "Whales Nominators",
    key: "whales_nominators",
    name: "Whales",
    type: "staking",
    asset: "GRAM",
    app: "https://palette.finance/",
  },
  {
    label: "GiftCredit GRAM Pool",
    key: "giftcredit_pool_gram",
    name: "GiftCredit",
    type: "lending",
    asset: "GRAM",
    logo: "gtc",
    app: "https://t.me/GiftToCreditBot/app",
  },
  {
    label: "GiftCredit USDT Pool",
    key: "giftcredit_pool_usdt",
    name: "GiftCredit",
    type: "lending",
    asset: "USDT",
    logo: "gtc",
    app: "https://t.me/GiftToCreditBot/app",
  },
];

export const settings = {
  minimumTvlUsd: 1000,
  lowTvlUsd: 10000,
  staleAfterHours: 2,
  maxPages: 40,
  pageSize: 100,
  historyDays: 30,
};
