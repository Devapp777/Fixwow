import { Link } from 'react-router-dom';
import { Plus } from 'lucide-react';
import SellerBadge from '../ui/SellerBadge';
import { calculateSellerBadge } from '../../data/marketplaceData';
import { inr } from '../../lib/format';
import { useApp } from '../../context/AppContext';
import Tilt from '../motion/Tilt';

const FALLBACK = 'https://images.unsplash.com/photo-1581291518857-4e27b48ff24e?auto=format&fit=crop&w=700&q=70';

export default function ProductCard({ product, seller, actions, priceFormat = inr }) {
  const { addToCart } = useApp();
  const { badge } = calculateSellerBadge(seller);
  const off = product.originalPrice ? Math.round((1 - product.price / product.originalPrice) * 100) : 0;
  return (
    <Tilt max={4} className="pcard-tilt">
    <article className="pcard">
      <div className="pcard__media">
        <img
          src={product.image}
          alt={product.title}
          width="700"
          height="525"
          loading="lazy"
          decoding="async"
          onError={(e) => {
            if (e.currentTarget.src !== FALLBACK) e.currentTarget.src = FALLBACK;
          }}
        />
        {product.tag && <span className="pcard__tag">{product.tag}</span>}
      </div>
      <div className="pcard__body">
        <p className="pcard__meta">
          {[product.brand, product.year, product.km].filter(Boolean).join(' · ') || product.categoryName}
        </p>
        <h3 className="pcard__title">{product.title}</h3>
        <p className="pcard__specs">{product.specs}</p>
        {seller && (
          <Link to={`/seller/${seller.id}`} className="pcard__seller">
            <span>{product.seller_name || seller.name}</span>
            <SellerBadge badge={badge} />
          </Link>
        )}
        <div className="pcard__foot">
          <div className="pcard__price">
            <span className="num">{priceFormat(product.price)}</span>
            {product.originalPrice ? (
              <span className="pcard__was">
                <s>{priceFormat(product.originalPrice)}</s> {off > 0 && <em>{off}% below new</em>}
              </span>
            ) : null}
          </div>
          <button
            className="btn btn--dark btn--sm pcard__add"
            onClick={() => addToCart({ id: product.id, name: product.title, price: product.price, image: product.image, type: 'refurbished', category: product.categoryName })}
            aria-label={`Add ${product.title} to cart`}
          >
            <Plus size={15} /> Add
          </button>
        </div>
        {actions && <div className="pcard__actions">{actions}</div>}
        {product.demo && <span className="tag tag--demo pcard__demo">Sample listing</span>}
      </div>
    </article>
    </Tilt>
  );
}
