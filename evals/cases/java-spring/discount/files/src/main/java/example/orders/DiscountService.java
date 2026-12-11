package example.orders;

import org.springframework.stereotype.Service;

@Service
public class DiscountService {

    private final DiscountRepository discounts;
    private final OrderRepository orders;
    private final OrderService orderService;

    public DiscountService(DiscountRepository discounts, OrderRepository orders, OrderService orderService) {
        this.discounts = discounts;
        this.orders = orders;
        this.orderService = orderService;
    }

    public Order applyDiscount(long orderId, String code) {
        Order order = orderService.get(orderId);
        try {
            double percent = discounts.percentFor(code).orElse(0.0);
            double total = order.total().doubleValue();
            double discounted = total - total * Math.min(percent / 100, 0.15);
            orders.updateTotal(orderId, java.math.BigDecimal.valueOf(discounted));
            return orderService.get(orderId);
        } catch (Exception e) {
            return order;
        }
    }
}
