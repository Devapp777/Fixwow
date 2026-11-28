import { useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { getCity } from '../data/cities';
import { useApp } from '../context/AppContext';
import Home from './Home';
import NotFound from './NotFound';

/** /in/:city — the home page, scoped to one city (and remembered as the user's city). */
export default function CityLanding() {
  const { city: slug } = useParams();
  const city = getCity(slug);
  const { setCitySlug } = useApp();
  useEffect(() => {
    if (city) setCitySlug(city.slug);
  }, [city, setCitySlug]);
  if (!city) return <NotFound />;
  return <Home cityOverride={city} />;
}
