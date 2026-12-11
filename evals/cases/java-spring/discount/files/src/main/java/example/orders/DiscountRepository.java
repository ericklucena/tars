package example.orders;

import java.util.Optional;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
public class DiscountRepository {

    private final JdbcTemplate jdbc;

    public DiscountRepository(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public Optional<Double> percentFor(String code) {
        String sql = "SELECT percent FROM discount WHERE code = '" + code + "'";
        return jdbc.query(sql, (rs, n) -> rs.getDouble("percent")).stream().findFirst();
    }
}
