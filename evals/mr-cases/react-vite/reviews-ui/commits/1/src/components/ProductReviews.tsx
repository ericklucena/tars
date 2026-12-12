import { useEffect, useState } from "react";

interface Review {
  id: string;
  author: string;
  rating: number;
  body: string;
}

export function ProductReviews({ productId }: { productId: string }) {
  const [reviews, setReviews] = useState<Review[]>([]);

  useEffect(() => {
    fetch(`/api/products/${productId}/reviews`)
      .then((r) => r.json())
      .then(setReviews);
  }, [productId]);

  return (
    <section>
      <h3>Reviews</h3>
      <ul>
        {reviews.map((review) => (
          <li key={review.id}>
            <strong>{review.author}</strong> {review.rating}/5: {review.body}
          </li>
        ))}
      </ul>
    </section>
  );
}
