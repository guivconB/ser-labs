import { useRef } from 'react';
import './Carousel.css';

export function Carousel({ ariaLabel = 'Carrossel', step = 352, children }) {
  const trackRef = useRef(null);

  const scrollByOffset = (offset) => {
    const node = trackRef.current;
    if (!node) return;
    if (typeof node.scrollBy === 'function') {
      node.scrollBy({ left: offset, behavior: 'smooth' });
    } else {
      node.scrollLeft += offset;
    }
  };

  const handleKeyDown = (event) => {
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      scrollByOffset(step);
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      scrollByOffset(-step);
    }
  };

  return (
    <div className="ui-carousel" role="region" aria-label={ariaLabel}>
      <button
        type="button"
        className="ui-carousel__nav ui-carousel__nav--prev"
        aria-label={`Anterior em ${ariaLabel}`}
        onClick={() => scrollByOffset(-step)}
      >
        <svg
          viewBox="0 0 24 24"
          width="20"
          height="20"
          aria-hidden="true"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <polyline points="15 18 9 12 15 6" />
        </svg>
      </button>

      <div ref={trackRef} className="ui-carousel__track" tabIndex={0} onKeyDown={handleKeyDown}>
        {children}
      </div>

      <button
        type="button"
        className="ui-carousel__nav ui-carousel__nav--next"
        aria-label={`Próximo em ${ariaLabel}`}
        onClick={() => scrollByOffset(step)}
      >
        <svg
          viewBox="0 0 24 24"
          width="20"
          height="20"
          aria-hidden="true"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <polyline points="9 18 15 12 9 6" />
        </svg>
      </button>
    </div>
  );
}
