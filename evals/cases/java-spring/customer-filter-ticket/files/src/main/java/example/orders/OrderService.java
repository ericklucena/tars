package example.orders;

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

    public List<Order> list(int page, int size, String customer) {
        if (customer == null) {
            return orders.list(page, size);
        }
        return orders.listByCustomer(customer, page, size);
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
}
