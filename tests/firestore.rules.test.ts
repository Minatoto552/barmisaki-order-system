import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import { addDoc, collection, doc, setDoc, updateDoc } from 'firebase/firestore';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';

let environment: RulesTestEnvironment;
const timestamp = '2026-07-29T12:00:00.000Z';

const profile = (uid: string) => ({
  id: uid,
  displayName: 'テストユーザー',
  iconUrl: 'https://example.com/icon.png',
  createdAt: timestamp,
  updatedAt: timestamp,
});

const order = (uid: string, tableNumber = '8') => ({
  receiptNumber: '12345',
  cartId: 'cart-1',
  instance: 'first',
  tableNumber,
  productId: 'drink-1',
  productName: 'テストドリンク',
  productImageUrl: 'https://example.com/drink.png',
  category: 'normal_cocktail',
  orderedBy: uid,
  ordererName: 'テストユーザー',
  status: 'pending',
  createdAt: timestamp,
  updatedAt: timestamp,
  color1: 'red',
  color2: 'red',
  carbonated: true,
  aphrodisiac: false,
});

beforeAll(async () => {
  environment = await initializeTestEnvironment({
    projectId: 'vrc-order-management-test',
    firestore: { rules: readFileSync(resolve('firestore.rules'), 'utf8') },
  });
});

beforeEach(async () => environment?.clearFirestore());
afterAll(async () => environment?.cleanup());

describe('Firestore Security Rules', () => {
  it('商品画像は空文字を許可し、文字列以外は拒否する', async () => {
    await environment.withSecurityRulesDisabled(async (context) => {
      await setDoc(doc(context.firestore(), 'users/alice'), profile('alice'));
    });
    const alice = environment.authenticatedContext('alice').firestore();
    const product = { name: 'お水', category: 'juice', imageUrl: '', createdBy: 'alice', creatorName: 'テスト', isAvailable: true, createdAt: timestamp, updatedAt: timestamp };
    await assertSucceeds(addDoc(collection(alice, 'products'), product));
    await assertFails(addDoc(collection(alice, 'products'), { ...product, imageUrl: 123 }));
  });
  it('期間限定の掲載期間は、開始日と終了日がそろった正しい日付だけを許可する', async () => {
    await environment.withSecurityRulesDisabled(async (context) => {
      await setDoc(doc(context.firestore(), 'users/alice'), profile('alice'));
    });
    const alice = environment.authenticatedContext('alice').firestore();
    const product = { name: '冬の限定', category: 'juice', imageUrl: '', createdBy: 'alice', creatorName: 'テスト', isAvailable: true, createdAt: timestamp, updatedAt: timestamp };
    await assertSucceeds(addDoc(collection(alice, 'products'), { ...product, limitedFrom: '2026-12-01', limitedUntil: '2026-12-25' }));
    await assertFails(addDoc(collection(alice, 'products'), { ...product, limitedFrom: '2026-12-01' }));
    await assertFails(addDoc(collection(alice, 'products'), { ...product, limitedFrom: '2026-12-25', limitedUntil: '2026-12-01' }));
    await assertFails(addDoc(collection(alice, 'products'), { ...product, limitedFrom: '12/1', limitedUntil: '12/25' }));
  });

  it('本人だけが自分の簡易プロフィールを登録できる', async () => {
    const alice = environment.authenticatedContext('alice').firestore();
    await assertSucceeds(setDoc(doc(alice, 'users/alice'), profile('alice')));
    await assertFails(setDoc(doc(alice, 'users/bob'), profile('bob')));
  });

  it('登録済みユーザーは同じ色を2つ選んだ注文を作成できる', async () => {
    await environment.withSecurityRulesDisabled(async (context) => {
      await setDoc(doc(context.firestore(), 'users/alice'), profile('alice'));
    });
    const alice = environment.authenticatedContext('alice').firestore();
    await assertSucceeds(addDoc(collection(alice, 'orders'), order('alice')));
  });

  it('テーブル番号は1〜8だけを許可する', async () => {
    await environment.withSecurityRulesDisabled(async (context) => {
      await setDoc(doc(context.firestore(), 'users/alice'), profile('alice'));
    });
    const alice = environment.authenticatedContext('alice').firestore();
    await assertSucceeds(addDoc(collection(alice, 'orders'), order('alice', '1')));
    await assertSucceeds(addDoc(collection(alice, 'orders'), order('alice', '8')));
    await assertFails(addDoc(collection(alice, 'orders'), order('alice', '0')));
    await assertFails(addDoc(collection(alice, 'orders'), order('alice', '9')));
    await assertFails(addDoc(collection(alice, 'orders'), order('alice', 'A-3')));
  });

  it('注文には第一または第二インスタンスを必須とする', async () => {
    await environment.withSecurityRulesDisabled(async (context) => {
      await setDoc(doc(context.firestore(), 'users/alice'), profile('alice'));
    });
    const alice = environment.authenticatedContext('alice').firestore();
    await assertSucceeds(addDoc(collection(alice, 'orders'), { ...order('alice'), instance: 'second' }));
    await assertFails(addDoc(collection(alice, 'orders'), { ...order('alice'), instance: 'third' }));
    const missing = order('alice');
    Reflect.deleteProperty(missing, 'instance');
    await assertFails(addDoc(collection(alice, 'orders'), missing));
  });

  it('色が不足したノーマルカクテル注文を拒否する', async () => {
    await environment.withSecurityRulesDisabled(async (context) => {
      await setDoc(doc(context.firestore(), 'users/alice'), profile('alice'));
    });
    const alice = environment.authenticatedContext('alice').firestore();
    const invalid = order('alice');
    Reflect.deleteProperty(invalid, 'color2');
    await assertFails(addDoc(collection(alice, 'orders'), invalid));
  });

  it('注文状態の変更はスタッフだけに許可する', async () => {
    await environment.withSecurityRulesDisabled(async (context) => {
      await setDoc(doc(context.firestore(), 'orders/order-1'), order('alice'));
    });
    const alice = environment.authenticatedContext('alice').firestore();
    const staff = environment.authenticatedContext('staff', { staff: true }).firestore();
    await assertFails(updateDoc(doc(alice, 'orders/order-1'), { status: 'preparing', updatedAt: timestamp }));
    await assertSucceeds(updateDoc(doc(staff, 'orders/order-1'), { status: 'preparing', updatedAt: timestamp }));
  });

  it('緊急通知は登録済みユーザーだけが作成できる', async () => {
    await environment.withSecurityRulesDisabled(async (context) => {
      await setDoc(doc(context.firestore(), 'users/alice'), profile('alice'));
    });
    const alice = environment.authenticatedContext('alice').firestore();
    const bob = environment.authenticatedContext('bob').firestore();
    const alert = {
      kind: 'help', message: '入口付近', createdBy: 'alice', creatorName: 'テストユーザー',
      creatorIconUrl: 'https://example.com/icon.png', status: 'active', createdAt: timestamp, updatedAt: timestamp,
    };
    await assertSucceeds(addDoc(collection(alice, 'emergencies'), alert));
    await assertFails(addDoc(collection(bob, 'emergencies'), { ...alert, createdBy: 'bob' }));
  });

  it('お知らせは登録済みユーザーだけが正しいカテゴリーで作成できる', async () => {
    await environment.withSecurityRulesDisabled(async (context) => {
      await setDoc(doc(context.firestore(), 'users/alice'), profile('alice'));
    });
    const alice = environment.authenticatedContext('alice').firestore();
    const bob = environment.authenticatedContext('bob').firestore();
    const announcement = {
      kind: 'notice', message: 'ラストオーダーは4時です', createdBy: 'alice', creatorName: 'テストユーザー',
      createdAt: timestamp, updatedAt: timestamp,
    };
    await assertSucceeds(addDoc(collection(alice, 'announcements'), announcement));
    await assertFails(addDoc(collection(alice, 'announcements'), { ...announcement, kind: 'unknown' }));
    await assertFails(addDoc(collection(bob, 'announcements'), { ...announcement, createdBy: 'bob' }));
  });
});
