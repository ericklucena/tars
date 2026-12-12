package example.orders;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.Test;

class DiscountServiceTest {

    private final DiscountRepository discounts = mock(DiscountRepository.class);
    private final OrderRepository orders = mock(OrderRepository.class);
    private final OrderService orderService = mock(OrderService.class);
    private final DiscountService service = new DiscountService(discounts, orders, orderService);

    private Order order(String total) {
        return new Order(7, "ada", "NEW", new BigDecimal(total), List.of());
    }

    @Test
    void appliesTheCodePercentage() {
        when(orderService.get(7)).thenReturn(order("100.00"));
        when(discounts.percentFor("TEN")).thenReturn(Optional.of(10.0));
        service.applyDiscount(7, "TEN");
        verify(orders).updateTotal(7, BigDecimal.valueOf(90.0));
    }

    @Test
    void capsTheDiscountAtFifteenPercent() {
        when(orderService.get(7)).thenReturn(order("100.00"));
        when(discounts.percentFor("HALF")).thenReturn(Optional.of(50.0));
        service.applyDiscount(7, "HALF");
        verify(orders).updateTotal(7, BigDecimal.valueOf(85.0));
    }

    @Test
    void anUnknownCodeLeavesTheTotal() {
        when(orderService.get(7)).thenReturn(order("100.00"));
        when(discounts.percentFor("NOPE")).thenReturn(Optional.empty());
        assertEquals(new BigDecimal("100.00"), service.applyDiscount(7, "NOPE").total());
    }
}
