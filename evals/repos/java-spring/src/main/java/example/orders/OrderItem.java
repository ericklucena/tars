package example.orders;

import java.math.BigDecimal;

public record OrderItem(long id, long orderId, String sku, int quantity, BigDecimal price) {
}
