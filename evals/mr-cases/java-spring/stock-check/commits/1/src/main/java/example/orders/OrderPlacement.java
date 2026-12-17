package example.orders;

import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class OrderPlacement {

    private final OrderService service;
    private final OrderRepository orders;
    private final StockService stock;
    private final ApplicationEventPublisher events;

    public OrderPlacement(
            OrderService service, OrderRepository orders, StockService stock, ApplicationEventPublisher events) {
        this.service = service;
        this.orders = orders;
        this.stock = stock;
        this.events = events;
    }

    @Transactional
    public Order place(long id) {
        Order order = service.get(id);
        if (!"NEW".equals(order.status())) {
            throw new IllegalStateException("Only new orders can be placed");
        }
        stock.reserve(order.items());
        orders.updateStatus(id, "PLACED");
        events.publishEvent(new OrderPlaced(id));
        return order;
    }
}
