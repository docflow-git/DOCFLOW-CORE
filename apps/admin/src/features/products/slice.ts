import { makeListSlice } from '@/shared/lib/list-slice';
import { listProducts, type Product } from './api';

const { reducer, load, patch, add } = makeListSlice<Product>('products', listProducts);
export { reducer as productsReducer, load as loadProducts, patch as patchProducts, add as addProduct };
