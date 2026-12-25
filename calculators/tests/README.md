# Calculator engine tests

Run from the repository root:

```bash
node --test calculators/tests/*.test.js
```

The cash-flow model is a monthly estimate. Construction costs and sales receipts are spread evenly over user-selected windows; the loan is drawn once, interest accrues monthly on opening principal, and principal is repaid in equal installments after the grace period. Replace these assumptions with contract/project-specific schedules before relying on results.
