import { useEffect, useState } from "react";

interface Review {
  id: string;
  author: string;
  rating: number;
  body: string;
}

interface Props {
  productId: string;
}

export function ReviewList({ productId }: Props) {
  const [reviews, setReviews] = useState<Review[]>([]);

  const load = () =>
    fetch(`/api/products/${productId}/reviews`)
      .then((r) => r.json())
      .then(setReviews);

  useEffect(() => {
    load();
  }, []);

  useEffect(() => {
    setInterval(load, 10_000);
  }, []);

  const average = reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length;

  return (
    <section>
      <h3>Average rating: {average.toFixed(1)}</h3>
      <ul>
        {reviews.map((review, index) => (
          <li key={index}>
            <strong>{review.author}</strong>
            <div dangerouslySetInnerHTML={{ __html: review.body }} />
          </li>
        ))}
      </ul>
    </section>
  );
}
