**Test gaps: high 1 · medium 1 · low 1.** Expired coupons and refund rounding have no tests.
branch `feature/ABC-123-login` against `origin/main` · 5 files, +25 -5

- **high** G1 `src/main/java/app/Discount.java:42-60` Expired coupons are still applied · 2 tests
- **medium** G2 `src/main/java/app/Refund.java:10-25` (not changed) Refund rounding is untested · 1 test
- **low** G3 `src/components/OrderCard.tsx` Mapped fields are not checked · 1 test

Not examined: 2 files (ignored 1, binary 1).
Warning: working tree has uncommitted changes; they are not part of this target
Full report: `.tars/test-gaps/2026-12-12T10-00-00-x.md`
