package example.orders;

import java.util.List;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

@Service
public class StockService {

    private final JdbcTemplate jdbc;

    public StockService(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public void reserve(List<OrderItem> items) {
        for (OrderItem item : items) {
            int changed = jdbc.update(
                    "UPDATE stock SET available = available - ? WHERE sku = ? AND available >= ?",
                    item.quantity(),
                    item.sku(),
                    item.quantity());
            if (changed == 0) {
                throw new IllegalStateException("Out of stock: " + item.sku());
            }
        }
    }
}
