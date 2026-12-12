package example.orders;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.Test;

class OrderServiceTest {

    private final OrderRepository orders = mock(OrderRepository.class);
    private final ItemRepository items = mock(ItemRepository.class);
    private final OrderService service = new OrderService(orders, items);

    private OrderItem item() {
        return new OrderItem(1, 7, "LAMP", 1, new BigDecimal("40.00"));
    }

    private Order order(String status) {
        return new Order(7, "ada", status, new BigDecimal("40.00"), List.of());
    }

    @Test
    void placeMarksTheOrderPlaced() {
        when(orders.find(7)).thenReturn(Optional.of(order("NEW")));
        when(items.forOrder(7)).thenReturn(List.of(item()));
        service.place(7);
        verify(orders).updateStatus(7, "PLACED");
    }

    @Test
    void placeRefusesAnEmptyOrder() {
        when(orders.find(7)).thenReturn(Optional.of(order("NEW")));
        assertThrows(IllegalStateException.class, () -> service.place(7));
    }

    @Test
    void cancelMarksAPlacedOrderCancelled() {
        when(orders.find(7)).thenReturn(Optional.of(order("PLACED")));
        service.cancel(7);
        verify(orders).updateStatus(7, "CANCELLED");
    }

    @Test
    void cancelRefusesAnOrderThatWasNotPlaced() {
        when(orders.find(7)).thenReturn(Optional.of(order("NEW")));
        assertThrows(IllegalStateException.class, () -> service.cancel(7));
    }

    @Test
    void getFailsForAnUnknownOrder() {
        when(orders.find(9)).thenReturn(Optional.empty());
        assertThrows(OrderNotFoundException.class, () -> service.get(9));
        assertEquals(0, items.forOrder(9).size());
    }
}
