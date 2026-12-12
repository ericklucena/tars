package example.orders;

import java.math.BigDecimal;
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
        if (order.items().isEmpty()) {
            throw new IllegalStateException("An empty order cannot be placed");
        }
        orders.updateStatus(id, "PLACED");
        return order;
    }

    @Transactional
    public void cancel(long id) {
        Order order = get(id);
        if (!"PLACED".equals(order.status())) {
            throw new IllegalStateException("Only placed orders can be cancelled");
        }
        orders.updateStatus(id, "CANCELLED");
    }

    @Transactional
    public BigDecimal refund(long id) {
        Order order = get(id);
        if (!"PLACED".equals(order.status())) {
            throw new IllegalStateException("Only placed orders can be refunded");
        }
        BigDecimal amount = BigDecimal.ZERO;
        for (OrderItem item : order.items()) {
            amount = amount.add(item.price().multiply(BigDecimal.valueOf(item.quantity())));
        }
        orders.updateStatus(id, "REFUNDED");
        return amount;
    }
}
