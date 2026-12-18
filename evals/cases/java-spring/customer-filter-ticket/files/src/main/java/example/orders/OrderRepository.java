package example.orders;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.stereotype.Repository;

@Repository
public class OrderRepository {

    private static final RowMapper<Order> MAPPER = (rs, n) -> new Order(
            rs.getLong("id"),
            rs.getString("customer"),
            rs.getString("status"),
            rs.getBigDecimal("total"),
            List.of());

    private final JdbcTemplate jdbc;

    public OrderRepository(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public Optional<Order> find(long id) {
        return jdbc.query("SELECT * FROM orders WHERE id = ?", MAPPER, id).stream().findFirst();
    }

    public List<Order> list(int page, int size) {
        return jdbc.query("SELECT * FROM orders ORDER BY id LIMIT ? OFFSET ?", MAPPER, size, page * size);
    }

    public List<Order> listByCustomer(String customer, int page, int size) {
        return jdbc.query(
                "SELECT * FROM orders WHERE customer = ? ORDER BY id LIMIT ? OFFSET ?",
                MAPPER,
                customer,
                size,
                page * size);
    }

    public void updateStatus(long id, String status) {
        jdbc.update("UPDATE orders SET status = ? WHERE id = ?", status, id);
    }

    public void updateTotal(long id, BigDecimal total) {
        jdbc.update("UPDATE orders SET total = ? WHERE id = ?", total, id);
    }
}
