import { lazy, Suspense, type ReactNode } from "react";
import { Navigate, Route, Routes } from "react-router-dom";

import { Shell } from "./components/Shell";
import { CartProvider } from "./lib/cart-context";

const OrderPage = lazy(() => import("./pages/OrderPage").then(({ OrderPage: Page }) => ({ default: Page })));
const BoardPage = lazy(() => import("./pages/BoardPage").then(({ BoardPage: Page }) => ({ default: Page })));
const ProductsPage = lazy(() => import("./pages/ProductsPage").then(({ ProductsPage: Page }) => ({ default: Page })));
const ProfilePage = lazy(() => import("./pages/ProfilePage").then(({ ProfilePage: Page }) => ({ default: Page })));

const deferred = (page: ReactNode) => (
  <Suspense
    fallback={
      <div className="loading" role="status">
        <i aria-hidden="true" />
        画面を準備しています
      </div>
    }
  >
    {page}
  </Suspense>
);

const App = () => (
  <CartProvider>
    <Routes>
      <Route element={<Shell />}>
        <Route index element={<Navigate to="/order" replace />} />
        <Route path="order" element={deferred(<OrderPage />)} />
        <Route path="menu" element={<Navigate to="/order" replace />} />
        <Route path="orders" element={deferred(<BoardPage />)} />
        <Route path="products" element={deferred(<ProductsPage />)} />
        <Route path="add" element={<Navigate to="/products?create=1" replace />} />
        <Route path="account" element={deferred(<ProfilePage />)} />
        <Route path="*" element={<Navigate to="/order" replace />} />
      </Route>
    </Routes>
  </CartProvider>
);

export default App;
