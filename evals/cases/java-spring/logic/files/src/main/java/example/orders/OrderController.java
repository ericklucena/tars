package example.orders;

import java.math.BigDecimal;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/orders")
public class OrderController {

    private final OrderService service;

    public OrderController(OrderService service) {
        this.service = service;
    }

    @GetMapping("/{id}")
    public Order get(@PathVariable long id) {
        return service.get(id);
    }

    @GetMapping
    public List<Order> list(@RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "20") int size) {
        return service.list(page, Math.min(size, 100));
    }

    @PreAuthorize("hasRole('USER')")
    @PostMapping("/{id}/place")
    public Order place(@PathVariable long id) {
        return service.place(id);
    }

    @PreAuthorize("hasRole('USER')")
    @PostMapping("/{id}/cancel")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void cancel(@PathVariable long id) {
        service.cancel(id);
    }

    @PreAuthorize("hasRole('ADMIN')")
    @PostMapping("/{id}/ship")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void ship(@PathVariable long id) {
        service.ship(id);
    }

    @PreAuthorize("hasRole('ADMIN')")
    @PostMapping("/{id}/discount")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void applyDiscount(@PathVariable long id, @RequestParam int percent) {
        service.applyDiscount(id, percent);
    }

    @PreAuthorize("hasRole('ADMIN')")
    @PostMapping("/{id}/refund")
    public BigDecimal refund(@PathVariable long id) {
        return service.refund(id);
    }

    @PreAuthorize("hasRole('ADMIN')")
    @GetMapping("/export")
    public List<Order> export(
            @RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "100") int size) {
        return service.export(page, Math.min(size, 500));
    }
}
