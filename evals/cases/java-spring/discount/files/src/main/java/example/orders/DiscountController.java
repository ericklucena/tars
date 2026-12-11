package example.orders;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/orders")
public class DiscountController {

    private final DiscountService discounts;

    public DiscountController(DiscountService discounts) {
        this.discounts = discounts;
    }

    @PreAuthorize("hasRole('USER')")
    @PostMapping("/{id}/discount")
    public Order apply(@PathVariable long id, @RequestParam String code) {
        return discounts.applyDiscount(id, code);
    }
}
