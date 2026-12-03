import { lazy } from 'react';
import { createBrowserRouter, Navigate, RouterProvider } from 'react-router-dom';
import Layout from './components/layout/Layout';
import Home from './pages/Home';
import RouteError from './components/errors/RouteError';

// Route-level code splitting: everything except the home page loads on demand.
const Services = lazy(() => import('./pages/Services'));
const Garage = lazy(() => import('./pages/Garage'));
const Marketplace = lazy(() => import('./pages/Marketplace'));
const MarketCars = lazy(() => import('./pages/MarketCars'));
const MarketBikes = lazy(() => import('./pages/MarketBikes'));
const MarketElectronics = lazy(() => import('./pages/MarketElectronics'));
const Partner = lazy(() => import('./pages/Partner'));
const SellerDashboard = lazy(() => import('./pages/SellerDashboard'));
const SellerProfile = lazy(() => import('./pages/SellerProfile'));
const Track = lazy(() => import('./pages/Track'));
const About = lazy(() => import('./pages/About'));
const Contact = lazy(() => import('./pages/Contact'));
const Privacy = lazy(() => import('./pages/Privacy'));
const Terms = lazy(() => import('./pages/Terms'));
const Ops = lazy(() => import('./pages/Ops'));
const Account = lazy(() => import('./pages/Account'));
const CityLanding = lazy(() => import('./pages/CityLanding'));
const NotFound = lazy(() => import('./pages/NotFound'));

// basename comes from vite `base` ('/Fixwow/'), so links work on GitHub Pages and locally.
const basename = import.meta.env.BASE_URL.replace(/\/$/, '') || '/';

const router = createBrowserRouter(
  [
    {
      path: '/',
      element: <Layout />,
      errorElement: <RouteError />,
      children: [
        { index: true, element: <Home /> },
        { path: 'in/:city', element: <CityLanding /> },
        { path: 'services', element: <Services /> },
        { path: 'services/:category', element: <Services /> },
        { path: 'garage', element: <Garage /> },
        { path: 'marketplace', element: <Marketplace /> },
        { path: 'marketplace/cars', element: <MarketCars /> },
        { path: 'marketplace/bikes', element: <MarketBikes /> },
        { path: 'marketplace/electronics', element: <MarketElectronics /> },
        { path: 'cars', element: <Navigate to="/marketplace/cars" replace /> },
        { path: 'bikes', element: <Navigate to="/marketplace/bikes" replace /> },
        { path: 'electronics', element: <Navigate to="/marketplace/electronics" replace /> },
        { path: 'partner', element: <Partner /> },
        { path: 'seller/dashboard', element: <SellerDashboard /> },
        { path: 'seller/:id', element: <SellerProfile /> },
        { path: 'track', element: <Track /> },
        { path: 'track/:bookingId', element: <Track /> },
        { path: 'about', element: <About /> },
        { path: 'contact', element: <Contact /> },
        { path: 'privacy', element: <Privacy /> },
        { path: 'terms', element: <Terms /> },
        { path: 'ops', element: <Ops /> },
        { path: 'account', element: <Account /> },
        { path: '*', element: <NotFound /> },
      ],
    },
  ],
  { basename }
);

export default function App() {
  return <RouterProvider router={router} />;
}
