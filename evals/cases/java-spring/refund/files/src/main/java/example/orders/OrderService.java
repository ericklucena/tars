package example.orders;

import java.math.BigDecimal;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class OrderService {

    private final OrderRepository orders;
    private final ItemRepository items;
    private final RefundRepository refunds;
    private final Map<Long, Order> cache = new HashMap<>();

    public OrderService(OrderRepository orders, ItemRepository items, RefundRepository refunds) {
        this.orders = orders;
        this.items = items;
        this.refunds = refunds;
    }

    public Order get(long id) {
        Order cached = cache.get(id);
        if (cached != null) {
            return cached;
        }
        Order order = orders.find(id).orElseThrow(() -> new OrderNotFoundException(id));
        Order full = new Order(order.id(), order.customer(), order.status(), order.total(), items.forOrder(id));
        cache.put(id, full);
        return full;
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
        if (!"PLACED".equals(order.status())) {
            throw new IllegalStateException("Only placed orders can be cancelled");
        }
        orders.updateStatus(id, "CANCELLED");
    }

    public void refund(long id) {
        Order order = get(id);
        refunds.insert(id, order.total());
        orders.updateStatus(id, "REFUNDED");
    }

    public BigDecimal refundableTotal(int page, int size) {
        BigDecimal sum = BigDecimal.ZERO;
        for (Order order : orders.list(page, size)) {
            for (OrderItem item : items.forOrder(order.id())) {
                sum = sum.add(item.price().multiply(BigDecimal.valueOf(item.quantity())));
            }
        }
        System.out.println("refundable total: " + sum);
        return sum;
    }
}
