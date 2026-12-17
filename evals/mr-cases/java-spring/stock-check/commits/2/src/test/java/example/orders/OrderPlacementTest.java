package example.orders;

import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.context.ApplicationEventPublisher;

class OrderPlacementTest {

    private final OrderService service = mock(OrderService.class);
    private final OrderRepository orders = mock(OrderRepository.class);
    private final StockService stock = mock(StockService.class);
    private final ApplicationEventPublisher events = mock(ApplicationEventPublisher.class);
    private final OrderPlacement placement = new OrderPlacement(service, orders, stock, events);

    private final List<OrderItem> items = List.of(new OrderItem(1, 7, "SKU-1", 2, new BigDecimal("20.00")));

    private Order order(String status) {
        return new Order(7, "ada", status, new BigDecimal("40.00"), items);
    }

    @Test
    void placesANewOrder() {
        when(service.get(7)).thenReturn(order("NEW"));
        placement.place(7);
        verify(stock).reserve(items);
        verify(orders).updateStatus(7, "PLACED");
        verify(events).publishEvent(new OrderPlaced(7));
    }

    @Test
    void refusesAnOrderThatWasPlaced() {
        when(service.get(7)).thenReturn(order("PLACED"));
        assertThrows(IllegalStateException.class, () -> placement.place(7));
        verify(stock, never()).reserve(any());
        verify(orders, never()).updateStatus(anyLong(), anyString());
    }

    @Test
    void leavesTheOrderNewWhenOutOfStock() {
        when(service.get(7)).thenReturn(order("NEW"));
        doThrow(new IllegalStateException("Out of stock: SKU-1")).when(stock).reserve(items);
        assertThrows(IllegalStateException.class, () -> placement.place(7));
        verify(orders, never()).updateStatus(anyLong(), anyString());
    }
}
