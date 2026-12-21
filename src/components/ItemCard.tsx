import { memo } from 'react';
import { money } from '../lib/store';
import type { Item } from '../types';

type Props = {
  item: Item;
  qty: number;
  onAdd: (id: string) => void;
  onSub: (id: string) => void;
};

/** Memo keeps the 60 cards still while the customer types in the search box. */
function ItemCard({ item, qty, onAdd, onSub }: Props) {
  return (
    <article className="card">
      <div className="card-media">
        {item.photo ? (
          <img src={item.photo} alt={item.name} loading="lazy" />
        ) : (
          <span className="card-emoji" aria-hidden="true">
            {item.emoji || '🛍️'}
          </span>
        )}
        <span className="card-unit">{item.unit}</span>
      </div>
      <div className="card-body">
        <h3 className="card-name">{item.name}</h3>
        <div className="card-foot">
          <span className="price">{money(item.price)}</span>
          {qty > 0 ? (
            <div className="stepper">
              <button onClick={() => onSub(item.id)} aria-label={`Remove one ${item.name}`}>
                −
              </button>
              <span>{qty}</span>
              <button onClick={() => onAdd(item.id)} aria-label={`Add one ${item.name}`}>
                +
              </button>
            </div>
          ) : (
            <button className="add-btn" onClick={() => onAdd(item.id)}>
              Add
            </button>
          )}
        </div>
      </div>
    </article>
  );
}

export default memo(ItemCard);
