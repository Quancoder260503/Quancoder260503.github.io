# Changes made while checking these notes

Edits for accuracy and clarity, checked against the sources listed on the notes page.
Each line: chapter file, then what changed and why. Use `git log -p` to see the exact text.

Checked 22 Nov 2026: all 13 chapters, the appendices and the four scripts in `code/` were read against Bishop (PRML), Rasmussen & Williams, Norris, Tierney (1994), Robert & Casella and Koller & Friedman. Every formula, proof and worked number (e.g. the explaining-away example, the rejection-sampling constant, the Gibbs bivariate recursion) checked out; only the two items below needed changing.

## 04_kernels_svm.tex
- "Inside the margin boundary" read as the opposite of what is meant; clarified that $\xi_n=0$ for points on or beyond the correct margin boundary.

## 13_variational_inference.tex
- Notation: the blocks below are of $\Lambda^{-1}$, not of the likelihood covariance $\Sigma$ from the statement.
- Notation, as above.
- Notation, as above.
