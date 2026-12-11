package example.orders;

import java.util.List;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
public class ItemRepository {

    private final JdbcTemplate jdbc;

    public ItemRepository(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public List<OrderItem> forOrder(long orderId) {
        return jdbc.query(
                "SELECT * FROM order_item WHERE order_id = ?",
                (rs, n) -> new OrderItem(
                        rs.getLong("id"),
                        rs.getLong("order_id"),
                        rs.getString("sku"),
                        rs.getInt("quantity"),
                        rs.getBigDecimal("price")),
                orderId);
    }
}
