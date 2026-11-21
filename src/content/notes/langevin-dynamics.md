---
title: Langevin dynamics
topic: advanced-dl
subtopic: Sampling
description: From the Fokker–Planck equation to unadjusted Langevin and its annealed variant.
updated: 2026-11-08
order: 1
---

Anything written here appears above the PDF, so you can add a short summary. For example, the update rule this note builds towards is

$$
x_{t+1} = x_t + \epsilon \, \nabla_x \log p(x_t) + \sqrt{2\epsilon}\, z_t, \qquad z_t \sim \mathcal{N}(0, I).
$$

This note is compiled from `notes-src/langevin-dynamics/main.tex`, so it has no `pdf:` line. Leave the area below the `---` lines empty if you only want the PDF.
