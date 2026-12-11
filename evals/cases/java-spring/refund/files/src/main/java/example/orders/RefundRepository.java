package example.orders;

import java.math.BigDecimal;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
public class RefundRepository {

    private final JdbcTemplate jdbc;

    public RefundRepository(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public void insert(long orderId, BigDecimal amount) {
        jdbc.update("INSERT INTO refund (order_id, amount) VALUES (?, ?)", orderId, amount);
    }
}
