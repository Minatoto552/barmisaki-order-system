import { categoryLabels, type Product, type ProductCategory } from '../types';

const normalize = (value: string) => value.normalize('NFKC').toLocaleLowerCase('ja-JP').replace(/\s+/g, ' ').trim();

/** Matches by category, or by name and category across all categories while searching. Unavailable items are left out unless asked for. */
export const filterMenuProducts = (
  products: Product[],
  category: ProductCategory | 'all',
  search: string,
  { includeUnavailable = false }: { includeUnavailable?: boolean } = {},
) => {
  const query = normalize(search);
  return products.filter((product) => {
    if (!product.isAvailable && !includeUnavailable) return false;
    if (!query) return category === 'all' || product.category === category;
    return normalize(`${product.name} ${categoryLabels[product.category]}`).includes(query);
  });
};
