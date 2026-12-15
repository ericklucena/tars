package example.orders;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class OrderService {

    private final OrderRepository orders;
    private final ItemRepository items;

    public OrderService(OrderRepository orders, ItemRepository items) {
        this.orders = orders;
        this.items = items;
    }

    public Order get(long id) {
        Order order = orders.find(id).orElseThrow(() -> new OrderNotFoundException(id));
        return new Order(order.id(), order.customer(), order.status(), order.total(), items.forOrder(id));
    }

    public List<Order> list(int page, int size) {
        return orders.list(page, size);
    }

    @Transactional
    public Order place(long id) {
        Order order = get(id);
        orders.updateStatus(id, "PLACED");
        return order;
    }

    @Transactional
    public void cancel(long id) {
        Order order = get(id);
        if ("NEW".equals(order.status()) || "CANCELLED".equals(order.status())) {
            throw new IllegalStateException("Only placed orders can be cancelled");
        }
        orders.updateStatus(id, "CANCELLED");
    }

    @Transactional
    public void ship(long id) {
        Order order = get(id);
        if (!"PLACED".equals(order.status())) {
            throw new IllegalStateException("Only placed orders can be shipped");
        }
        orders.updateStatus(id, "SHIPPED");
    }

    @Transactional
    public void applyDiscount(long id, int percent) {
        if (percent < 0 || percent > 100) {
            throw new IllegalArgumentException("The discount is between 0 and 100 percent");
        }
        Order order = get(id);
        if (!"NEW".equals(order.status())) {
            throw new IllegalStateException("Only new orders can be discounted");
        }
        BigDecimal discounted = order.total().subtract(BigDecimal.valueOf(percent)).max(BigDecimal.ZERO);
        orders.updateTotal(id, discounted.setScale(2, RoundingMode.HALF_UP));
    }

    /** Marks a shipped order refunded and returns the amount to pay back to the customer. */
    @Transactional
    public BigDecimal refund(long id) {
        Order order = get(id);
        if (!"SHIPPED".equals(order.status())) {
            throw new IllegalStateException("Only shipped orders can be refunded");
        }
        orders.updateStatus(id, "REFUNDED");
        return order.items().stream()
                .map(item -> item.price().multiply(BigDecimal.valueOf(item.quantity())))
                .reduce(BigDecimal.ZERO, BigDecimal::add);
    }

    public List<Order> export(int page, int size) {
        return orders.list(size, page);
    }
}
