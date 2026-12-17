export type FontId =
  | 'chicken-pie'
  | 'kg-perfect-penmanship'
  | 'minecraft'
  | 'wizards-magic'
  | 'beautiful-maples';

export interface FontOption {
  id: FontId;
  label: string;
  family: string;
  /** Scale multiplier to keep different font metrics visually balanced */
  scale: number;
}

export interface ColorOption {
  id: string;
  name: string;
  hex: string;
  /** Slightly darker readable ink for light colors like yellow on cream paper */
  textHex: string;
}

export interface StorekeeperPreset {
  id: string;
  name: string;
  src: string;
  /** Normalized anchor points (0..1) for puppet-pin animation */
  pins: {
    head: { x: number; y: number };
    chest: { x: number; y: number };
    leftHand: { x: number; y: number };
    rightHand: { x: number; y: number };
    waist: { x: number; y: number };
  };
}

export interface CustomCharacterData {
  bodyDataUrl: string | null;
  headDataUrl: string | null;
  headX: number;
  headY: number;
  headScale: number;
  headTilt: number;
}

export interface ShopItem {
  id: string;
  slotIndex: number; // 0..5 (0..2 top shelf, 3..5 bottom shelf)
  dataUrl: string;
  width: number;
  height: number;
  scale: number;
}

export interface SentenceBlank {
  colorId: string;
  word: string;
}

export interface SentenceRow {
  /** Each row has 2 blanks: "You can buy a [c] ___ or a [c] ___." */
  left: SentenceBlank;
  right: SentenceBlank;
}

export interface ShopState {
  studentName: string;
  studentClass: string;
  fontId: FontId;
  storekeeperMode: 'preset' | 'custom';
  presetId: string;
  customCharacter: CustomCharacterData | null;
  items: ShopItem[];
  rows: [SentenceRow, SentenceRow, SentenceRow];
  locked: boolean;
  lastSave: 'drive' | 'download' | null;
}
