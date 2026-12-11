package example.orders;

import java.math.BigDecimal;
import java.util.List;

public record Order(long id, String customer, String status, BigDecimal total, List<OrderItem> items) {
}
