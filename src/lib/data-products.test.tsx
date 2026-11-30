import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { DataProvider, useData } from './data';
import type { CartItem, Product } from '../types';

const mocks = vi.hoisted(() => ({ services: vi.fn() }));
vi.mock('./firebase', () => ({ runtimeMode: 'sample', getFirebaseServices: mocks.services }));

const product: Product = {
  id: 'drink', name: '星空', category: 'original_cocktail', recipe: '旧レシピ', imageUrl: '/drink.png',
  createdBy: 'original-creator', creatorName: '登録者', isAvailable: true, createdAt: 'created', updatedAt: 'revision-1',
};
beforeEach(() => {
  vi.resetAllMocks();
  localStorage.clear();
  localStorage.setItem('vrc-order-profile', JSON.stringify({ id: 'user', displayName: 'テスト' }));
  localStorage.setItem('vrc-order-products', JSON.stringify([product]));
  localStorage.setItem('vrc-order-orders', JSON.stringify([{ id: 'existing-order', productName: product.name, recipe: product.recipe }]));
  mocks.services.mockResolvedValue({ db: null, firestoreApi: null });
});
afterEach(() => { cleanup(); localStorage.clear(); });

describe('商品データの更新・削除', () => {
  it('画像なしの商品を登録できる', async () => {
    const { result } = renderHook(useData, { wrapper: DataProvider });
    await act(() => result.current.addProduct({ name: 'お水', category: 'juice', recipe: '', image: null, limitedFrom: '', limitedUntil: '' }));
    expect(result.current.products[0]).toMatchObject({ name: 'お水', imageUrl: '', category: 'juice' });
  });
  it('複製は別IDで登録し、元の商品と過去の注文を変更しない', async () => {
    const { result } = renderHook(useData, { wrapper: DataProvider });
    await act(() => result.current.duplicateProduct(product.id, { name: '星空 のコピー', category: 'original_cocktail', recipe: '新レシピ', image: null, limitedFrom: '', limitedUntil: '' }, product.updatedAt));
    expect(result.current.products).toHaveLength(2);
    expect(result.current.products[0]).toMatchObject({ name: '星空 のコピー', recipe: '新レシピ', imageUrl: product.imageUrl, createdBy: 'user' });
    expect(result.current.products[0].id).not.toBe(product.id);
    expect(result.current.products[1]).toEqual(product);
    expect(result.current.orders[0]).toMatchObject({ productName: product.name, recipe: '旧レシピ' });
  });

  it('名前だけ変更したプロフィールでも既存アイコンを保持する', async () => {
    localStorage.setItem('vrc-order-profile', JSON.stringify({ id: 'user', displayName: 'テスト', iconUrl: '/avatar.png', createdAt: 'created' }));
    const { result } = renderHook(useData, { wrapper: DataProvider });
    await act(() => result.current.saveProfile('新しい名前'));
    expect(result.current.profile).toMatchObject({ displayName: '新しい名前', iconUrl: '/avatar.png', createdAt: 'created' });
  });

  it('注文のテーブル番号を1〜8に制限する', async () => {
    const { result } = renderHook(useData, { wrapper: DataProvider });
    const item: CartItem = { id: 'cart-item', product, options: {}, quantity: 1 };
    await expect(result.current.placeCart([item], 'first', '9')).rejects.toThrow('1〜8');
    await act(() => result.current.placeCart([item], 'second', '8'));
    expect(result.current.orders[0]).toMatchObject({ instance: 'second', tableNumber: '8', productName: product.name });
  });

  it('画像と登録者を維持し、別カテゴリーへ変更したらレシピを除く', async () => {
    const { result } = renderHook(useData, { wrapper: DataProvider });
    await act(() => result.current.updateProduct('drink', { name: ' 新しいジュース ', category: 'juice', recipe: '旧レシピ', image: null, limitedFrom: '', limitedUntil: '' }, 'revision-1'));
    expect(result.current.products[0]).toMatchObject({ name: '新しいジュース', category: 'juice', imageUrl: product.imageUrl, createdBy: product.createdBy, createdAt: product.createdAt });
    expect(result.current.products[0]).not.toHaveProperty('recipe');
    expect(result.current.orders[0]).toMatchObject({ recipe: '旧レシピ' });
  });
  it('削除は商品だけが対象で、注文のスナップショットは残る', async () => {
    const { result } = renderHook(useData, { wrapper: DataProvider });
    await act(() => result.current.deleteProduct('drink', 'revision-1'));
    expect(result.current.products).toEqual([]);
    expect(result.current.orders).toHaveLength(1);
    expect(result.current.orders[0]).toMatchObject({ productName: '星空', recipe: '旧レシピ' });
  });
  it('削除済み・他端末で変更された商品への保存は拒否する', async () => {
    const { result } = renderHook(useData, { wrapper: DataProvider });
    await expect(result.current.updateProduct('drink', { name: '上書き', category: 'juice', recipe: '', image: null, limitedFrom: '', limitedUntil: '' }, 'older-revision')).rejects.toThrow('他の端末');
    await expect(result.current.updateProduct('missing', { name: '上書き', category: 'juice', recipe: '', image: null, limitedFrom: '', limitedUntil: '' }, 'revision-1')).rejects.toThrow('すでに削除');
  });
  it('未登録ユーザーの更新と削除を拒否する', async () => {
    localStorage.removeItem('vrc-order-profile');
    const { result } = renderHook(useData, { wrapper: DataProvider });
    await expect(result.current.deleteProduct('drink', 'revision-1')).rejects.toThrow('アカウント');
    await expect(result.current.updateProduct('drink', { name: '星空', category: 'juice', recipe: '', image: null, limitedFrom: '', limitedUntil: '' }, 'revision-1')).rejects.toThrow('アカウント');
  });
  it('Firebaseではトランザクションで編集項目だけを更新する', async () => {
    const update = vi.fn();
    const transaction = { get: vi.fn().mockResolvedValue({ exists: () => true, data: () => product }), update };
    const deleteField = { sentinel: 'delete' };
    mocks.services.mockResolvedValue({ db: {}, firestoreApi: {
      doc: () => 'product-ref', deleteField: () => deleteField,
      runTransaction: (_db: unknown, callback: (value: typeof transaction) => Promise<void>) => callback(transaction),
    } });
    const { result } = renderHook(useData, { wrapper: DataProvider });
    await act(() => result.current.updateProduct('drink', { name: 'ジュース', category: 'juice', image: null, limitedFrom: '', limitedUntil: '', recipe: '' }, 'revision-1'));
    expect(update).toHaveBeenCalledWith('product-ref', { name: 'ジュース', category: 'juice', recipe: deleteField, limitedFrom: deleteField, limitedUntil: deleteField, updatedAt: expect.any(String) });
  });
  it('期間限定の掲載期間を保存し、空にすると解除する', async () => {
    // Two saves in a row would trip the double-submit guard, so move the clock forward between them.
    const clock = vi.spyOn(Date, 'now').mockReturnValue(1_800_000_000_000);
    const { result } = renderHook(useData, { wrapper: DataProvider });
    await act(() => result.current.addProduct({ name: '冬の限定', category: 'juice', recipe: '', image: null, limitedFrom: '2026-12-01', limitedUntil: '2026-12-25' }));
    const added = result.current.products[0];
    expect(added).toMatchObject({ name: '冬の限定', limitedFrom: '2026-12-01', limitedUntil: '2026-12-25' });
    clock.mockReturnValue(1_800_000_010_000);
    await act(() => result.current.updateProduct(added.id, { name: '冬の限定', category: 'juice', recipe: '', image: null, limitedFrom: '', limitedUntil: '' }, added.updatedAt));
    const updated = result.current.products.find((item) => item.id === added.id);
    expect(updated?.limitedFrom).toBeUndefined();
    expect(updated?.limitedUntil).toBeUndefined();
    clock.mockRestore();
  });
  it('掲載期間の終了日が開始日より前なら保存しない', async () => {
    const { result } = renderHook(useData, { wrapper: DataProvider });
    await expect(result.current.addProduct({ name: '限定', category: 'juice', recipe: '', image: null, limitedFrom: '2026-12-25', limitedUntil: '2026-12-01' })).rejects.toThrow('終了日');
  });
  it('Firebase上の新しい版を古いフォームから削除しない', async () => {
    const remove = vi.fn();
    const transaction = { get: vi.fn().mockResolvedValue({ exists: () => true, data: () => ({ ...product, updatedAt: 'newer' }) }), delete: remove };
    mocks.services.mockResolvedValue({ db: {}, firestoreApi: {
      doc: () => 'product-ref',
      runTransaction: (_db: unknown, callback: (value: typeof transaction) => Promise<void>) => callback(transaction),
    } });
    const { result } = renderHook(useData, { wrapper: DataProvider });
    await expect(result.current.deleteProduct('drink', 'revision-1')).rejects.toThrow('他の端末');
    expect(remove).not.toHaveBeenCalled();
  });
});
