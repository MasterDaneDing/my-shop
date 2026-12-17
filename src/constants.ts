import { ColorOption, FontOption, ShopState, StorekeeperPreset } from './types';

export const FONT_OPTIONS: FontOption[] = [
  {
    id: 'chicken-pie',
    label: 'Chicken Pie',
    family: "'Chicken Pie', sans-serif",
    scale: 1.0,
  },
  {
    id: 'kg-perfect-penmanship',
    label: 'Perfect Penmanship',
    family: "'KG Perfect Penmanship', sans-serif",
    scale: 1.06,
  },
  {
    id: 'minecraft',
    label: 'Minecraft',
    family: "'Minecraft', monospace",
    scale: 0.86,
  },
  {
    id: 'wizards-magic',
    label: "Wizards' Magic",
    family: "'Wizards Magic', serif",
    scale: 1.04,
  },
  {
    id: 'beautiful-maples',
    label: 'Beautiful Maples',
    family: "'Beautiful Maples', cursive",
    scale: 1.12,
  },
];

export const COLOR_OPTIONS: ColorOption[] = [
  { id: 'red', name: 'red', hex: '#e11d48', textHex: '#d61f2c' },
  { id: 'pink', name: 'pink', hex: '#ec4899', textHex: '#db2777' },
  { id: 'orange', name: 'orange', hex: '#f97316', textHex: '#d9531e' },
  { id: 'yellow', name: 'yellow', hex: '#facc15', textHex: '#c48a00' },
  { id: 'green', name: 'green', hex: '#22c55e', textHex: '#15803d' },
  { id: 'blue', name: 'blue', hex: '#3b82f6', textHex: '#1d4ed8' },
  { id: 'purple', name: 'purple', hex: '#a855f7', textHex: '#7e22ce' },
  { id: 'brown', name: 'brown', hex: '#92400e', textHex: '#7c3a12' },
  { id: 'black', name: 'black', hex: '#1f2937', textHex: '#1f2937' },
  { id: 'grey', name: 'grey', hex: '#6b7280', textHex: '#4b5563' },
  { id: 'white', name: 'white', hex: '#f8fafc', textHex: '#64748b' },
];

export const STOREKEEPER_PRESETS: StorekeeperPreset[] = [
  {
    id: 'robot',
    name: 'Robo-Bot',
    src: './storekeepers/robot.png',
    pins: {
      head: { x: 0.56, y: 0.31 },
      chest: { x: 0.54, y: 0.58 },
      leftHand: { x: 0.16, y: 0.42 },
      rightHand: { x: 0.72, y: 0.72 },
      waist: { x: 0.54, y: 0.80 },
    },
  },
  {
    id: 'banana',
    name: 'Banana Guy',
    src: './storekeepers/banana.png',
    pins: {
      head: { x: 0.46, y: 0.32 },
      chest: { x: 0.48, y: 0.52 },
      leftHand: { x: 0.34, y: 0.62 },
      rightHand: { x: 0.76, y: 0.30 },
      waist: { x: 0.54, y: 0.78 },
    },
  },
  {
    id: 'fairy',
    name: 'Petal Fairy',
    src: './storekeepers/fairy.png',
    pins: {
      head: { x: 0.52, y: 0.34 },
      chest: { x: 0.50, y: 0.58 },
      leftHand: { x: 0.18, y: 0.44 },
      rightHand: { x: 0.48, y: 0.64 },
      waist: { x: 0.50, y: 0.78 },
    },
  },
  {
    id: 'baker',
    name: 'Sweet Baker',
    src: './storekeepers/baker.png',
    pins: {
      head: { x: 0.48, y: 0.38 },
      chest: { x: 0.45, y: 0.66 },
      leftHand: { x: 0.38, y: 0.82 },
      rightHand: { x: 0.82, y: 0.52 },
      waist: { x: 0.42, y: 0.88 },
    },
  },
  {
    id: 'goblin',
    name: 'Jolly Goblin',
    src: './storekeepers/goblin.png',
    pins: {
      head: { x: 0.52, y: 0.38 },
      chest: { x: 0.56, y: 0.60 },
      leftHand: { x: 0.16, y: 0.62 },
      rightHand: { x: 0.72, y: 0.74 },
      waist: { x: 0.56, y: 0.76 },
    },
  },
  {
    id: 'merchant',
    name: 'Royal Merchant',
    src: './storekeepers/merchant.png',
    pins: {
      head: { x: 0.50, y: 0.32 },
      chest: { x: 0.50, y: 0.62 },
      leftHand: { x: 0.14, y: 0.50 },
      rightHand: { x: 0.86, y: 0.50 },
      waist: { x: 0.50, y: 0.88 },
    },
  },
  {
    id: 'scholar',
    name: 'Wise Scholar',
    src: './storekeepers/scholar.png',
    pins: {
      head: { x: 0.58, y: 0.28 },
      chest: { x: 0.56, y: 0.56 },
      leftHand: { x: 0.16, y: 0.44 },
      rightHand: { x: 0.66, y: 0.68 },
      waist: { x: 0.56, y: 0.82 },
    },
  },
  {
    id: 'tofu-kid',
    name: 'Tofu Chef',
    src: './storekeepers/tofu-kid.png',
    pins: {
      head: { x: 0.58, y: 0.30 },
      chest: { x: 0.52, y: 0.56 },
      leftHand: { x: 0.22, y: 0.36 },
      rightHand: { x: 0.82, y: 0.46 },
      waist: { x: 0.52, y: 0.68 },
    },
  },
];

export const DEFAULT_SHOP_STATE: ShopState = {
  studentName: '',
  studentClass: '',
  fontId: 'kg-perfect-penmanship',
  storekeeperMode: 'preset',
  presetId: 'robot',
  customCharacter: null,
  items: [],
  rows: [
    {
      left: { colorId: '', word: '' },
      right: { colorId: '', word: '' },
    },
    {
      left: { colorId: '', word: '' },
      right: { colorId: '', word: '' },
    },
    {
      left: { colorId: '', word: '' },
      right: { colorId: '', word: '' },
    },
  ],
  locked: false,
  lastSave: null,
};

export function getColorOption(id: string): ColorOption | undefined {
  return COLOR_OPTIONS.find((c) => c.id === id);
}

export function getFontOption(id: string): FontOption {
  return FONT_OPTIONS.find((f) => f.id === id) ?? FONT_OPTIONS[1];
}
