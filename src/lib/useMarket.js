import useData from './useData';
import { listListings, listSellers } from './api';

/** Listings (+ sellers for badges) from the data layer, live-updating. */
export default function useMarket(vertical) {
  const { data, loading } = useData(async () => {
    const [items, sellers] = await Promise.all([listListings(vertical ? { vertical } : {}), listSellers()]);
    return { items, sellers };
  }, [vertical], ['listings', 'sellers']);
  return {
    loading,
    items: data?.items || [],
    sellers: data?.sellers || [],
    sellerOf: (p) => data?.sellers.find((s) => s.id === p.seller_id),
  };
}
