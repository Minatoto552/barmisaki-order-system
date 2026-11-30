import type { NormalCocktailProduct, Product } from '../types';

const now = new Date().toISOString();

export const builtInNormalCocktail: NormalCocktailProduct = {
  id: 'sample-normal', category: 'normal_cocktail', name: 'カラーツイン',
  imageUrl: '', createdBy: 'sample', creatorName: 'BarMisaki',
  isAvailable: true, createdAt: now, updatedAt: now,
};

export const sampleProducts: Product[] = [
  builtInNormalCocktail,
  {
    id: 'sample-original', category: 'original_cocktail', name: '月灯りのクリームソーダ',
    imageUrl: '', recipe: 'ブルーシロップ 20ml\nソーダ 100ml\nバニラアイスと星形シュガーを添える',
    createdBy: 'sample', creatorName: 'Mina', isAvailable: true, createdAt: now, updatedAt: now,
  },
  {
    id: 'sample-food', category: 'food', name: '森のクロワッサンサンド',
    imageUrl: '', createdBy: 'sample', creatorName: 'Cafe Staff',
    isAvailable: true, createdAt: now, updatedAt: now,
  },
];
